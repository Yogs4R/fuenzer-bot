const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const { withHome } = require('../config/helpers');
const guard = require('../../src/cli/guard');
const { linkedAccount, accountNumber, backupSession } = require('../../src/cli/wa');
const { localChecks, versionAtLeast } = require('../../src/cli/doctor');

// Built at runtime so secret scanners do not report a token-shaped literal (not a real token).
const FAKE_TELEGRAM_TOKEN = ['123456789', 'A'.repeat(35)].join(':');

test('lock file: own PID is not "another bot", a live PID blocks, a dead PID is stale', () =>
  withHome({}, async (home) => {
    const file = path.join(home, 'bot.pid');
    assert.strictEqual(guard.lockFile(), file);
    guard.acquireLock(file);
    assert.strictEqual(fs.readFileSync(file, 'utf8').trim(), `${process.pid} ${require('os').hostname()}`);
    assert.strictEqual(guard.lockedPid(file), null, 'our own lock');

    const child = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 30000)']);
    try {
      fs.writeFileSync(file, `${child.pid}\n`);
      assert.strictEqual(guard.lockedPid(file), child.pid);
      assert.throws(() => guard.acquireLock(file), /already running/);
      await assert.rejects(guard.assertNotRunning({}), /already running/);
    } finally {
      child.kill();
      await new Promise((r) => child.once('exit', r));
    }
    assert.strictEqual(guard.lockedPid(file), null, 'dead PID = stale lock');
    fs.writeFileSync(file, 'garbage');
    assert.strictEqual(guard.lockedPid(file), null);
  }));

test('lock file from another host (Docker container): held while its heartbeat is fresh', () =>
  withHome({}, async (home) => {
    const file = path.join(home, 'bot.pid');
    fs.writeFileSync(file, '1 other-container\n');
    assert.strictEqual(guard.lockedPid(file, { host: 'this-container' }), 1, 'PID not visible here, but fresh');
    const old = (Date.now() - guard.STALE_MS - 1000) / 1000;
    fs.utimesSync(file, old, old);
    assert.strictEqual(guard.lockedPid(file, { host: 'this-container' }), null, 'no heartbeat = stale');
  }));

test('assertNotRunning: a running service blocks, except the service itself', () =>
  withHome({}, async () => {
    const services = {
      pm2: { name: 'pm2', status: async () => ({ running: true, pid: 7 }) },
      systemd: { name: 'systemd', status: async () => ({ running: false }) },
    };
    await assert.rejects(guard.assertNotRunning(services, { self: undefined }), /pm2 service \(PID 7\)/);
    await guard.assertNotRunning(services, { self: 'pm2' });
    const broken = { pm2: { name: 'pm2', status: async () => { throw new Error('pm2 missing'); } } };
    await guard.assertNotRunning(broken, { self: undefined });
  }));

test('WhatsApp session helpers', () =>
  withHome({}, (home) => {
    const dir = path.join(home, 'auth', 'whatsapp');
    assert.strictEqual(linkedAccount(dir), null);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'creds.json'), JSON.stringify({ registered: false }));
    assert.strictEqual(linkedAccount(dir), null, 'creds without "me" are not linked');
    fs.writeFileSync(path.join(dir, 'creds.json'), JSON.stringify({ me: { id: '6281234567890:12@s.whatsapp.net' } }));
    assert.strictEqual(accountNumber(linkedAccount(dir)), '6281234567890');
    const moved = backupSession(dir);
    assert.ok(moved.startsWith(`${dir}.bak-`));
    assert.ok(!fs.existsSync(dir));
    assert.ok(fs.existsSync(path.join(moved, 'creds.json')), 'the old session is kept, never deleted');
    assert.strictEqual(backupSession(dir), null);
  }));

function ctx(over = {}) {
  return {
    env: {},
    config: { platforms: { whatsapp: false, telegram: true, discord: false, slack: false } },
    legacy: false,
    envFile: '/home/bot/.fuenzer-bot/.env',
    envMode: 0o100600,
    kind: { git: false, npx: false, root: '/usr/lib/node_modules/fuenzer-bot' },
    nodeVersion: '22.23.5',
    sessionDir: '/home/bot/.fuenzer-bot/auth/whatsapp',
    sessionLinked: null,
    ffmpeg: '/usr/bin/ffmpeg',
    ...over,
  };
}
const byLabel = (results) => Object.fromEntries(results.map((r) => [r.label, r]));

test('doctor: a complete Telegram-only setup passes', () => {
  const r = byLabel(
    localChecks(
      ctx({
        env: {
          TELEGRAM_BOT_TOKEN: FAKE_TELEGRAM_TOKEN,
          ADMIN_TELE_IDS: '1',
          SUPABASE_URL: 'https://x.supabase.co',
          SUPABASE_SECRET_KEY: 'k',
          ENCRYPTION_KEY: 'a'.repeat(64),
          OPENROUTER_API_KEY: 'k',
          BOT_OWNER_NAME: 'Dewi',
          AUTO_BROADCAST_RELEASE: 's',
        },
      })
    )
  );
  for (const res of Object.values(r)) assert.strictEqual(res.status, 'ok', `${res.label}: ${res.detail}`);
  assert.ok(!('WhatsApp session' in r), 'disabled platforms are not checked');
});

test('doctor: failures and warnings carry a fix', () => {
  const results = localChecks(
    ctx({
      env: { TELEGRAM_BOT_TOKEN: 'YOUR_TELEGRAM_BOT_TOKEN', ENCRYPTION_KEY: 'weak passphrase' },
      config: { platforms: { whatsapp: true, telegram: true } },
      envMode: 0o100644,
      kind: { npx: true },
      nodeVersion: '20.11.0',
      ffmpeg: null,
    })
  );
  const r = byLabel(results);
  assert.strictEqual(r['Node.js'].status, 'fail');
  assert.strictEqual(r.Install.status, 'warn');
  assert.strictEqual(r['Config file'].status, 'warn');
  assert.match(r['Config file'].fix, /chmod 600/);
  assert.strictEqual(r['WhatsApp session'].status, 'fail');
  assert.match(r['WhatsApp session'].fix, /wa login/);
  assert.strictEqual(r['Telegram token'].status, 'fail', 'placeholder counts as missing');
  assert.strictEqual(r['Supabase keys'].status, 'fail');
  assert.strictEqual(r['Encryption key'].status, 'warn');
  assert.strictEqual(r.ffmpeg.status, 'warn');
  for (const res of results) if (res.status !== 'ok') assert.ok(res.fix, `${res.label} has a fix`);

  const none = byLabel(localChecks(ctx({ envMode: null, config: { platforms: { whatsapp: false, telegram: false } } })));
  assert.strictEqual(none['Config file'].status, 'fail');
  assert.strictEqual(none.Platforms.status, 'fail');
});

test('version comparison', () => {
  assert.strictEqual(versionAtLeast('22.12.0', '22.12.0'), true);
  assert.strictEqual(versionAtLeast('22.23.5', '22.12.0'), true);
  assert.strictEqual(versionAtLeast('24.0.0', '22.12.0'), true);
  assert.strictEqual(versionAtLeast('22.11.9', '22.12.0'), false);
  assert.strictEqual(versionAtLeast('20.18.1', '22.12.0'), false);
});
