const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { pm2StartArgs, parseJlist, findProcess } = require('../../src/service/pm2');
const { renderUnit, parseShow } = require('../../src/service/systemd');
const { serviceEnv } = require('../../src/service/run');
const { classifyCliPath } = require('../../src/cli/install-kind');

const opts = {
  nodePath: '/usr/bin/node',
  cliPath: '/usr/lib/node_modules/fuenzer-bot/bin/fuenzer-bot.js',
  workDir: '/home/bot/.fuenzer-bot',
  boot: true,
  user: 'bot',
  home: '/home/bot',
};

test('pm2 start arguments: name, interpreter, cwd, `start`, no secrets', () => {
  const args = pm2StartArgs(opts);
  assert.deepStrictEqual(args.slice(0, 4), ['start', opts.cliPath, '--name', 'fuenzerbot']);
  assert.strictEqual(args[args.indexOf('--interpreter') + 1], opts.nodePath);
  assert.strictEqual(args[args.indexOf('--cwd') + 1], opts.workDir);
  assert.deepStrictEqual(args.slice(-2), ['--', 'start']);
  assert.ok(!args.some((a) => /TOKEN|KEY|SECRET/.test(a)));
});

test('service environment carries no secrets', () => {
  const env = serviceEnv('pm2', {
    PATH: '/usr/bin',
    HOME: '/home/bot',
    USER: 'bot',
    FUENZER_BOT_HOME: '/data',
    TELEGRAM_BOT_TOKEN: '123:secret',
    SUPABASE_SECRET_KEY: 'shh',
  });
  assert.deepStrictEqual(env, {
    PATH: '/usr/bin',
    HOME: '/home/bot',
    NODE_ENV: 'production',
    FUENZER_BOT_SERVICE: 'pm2',
    USER: 'bot',
    FUENZER_BOT_HOME: '/data',
  });
});

test('pm2 jlist parsing tolerates warnings and finds our process', () => {
  const now = Date.now();
  const out = `[PM2] some warning\n${JSON.stringify([
    { name: 'other', pid: 1, pm2_env: { status: 'online' } },
    { name: 'fuenzerbot', pid: 42, monit: { memory: 150e6 }, pm2_env: { status: 'online', pm_uptime: now - 65000, pm_exec_path: '/app/src/index.js' } },
  ])}`;
  const st = findProcess(parseJlist(out));
  assert.strictEqual(st.installed, true);
  assert.strictEqual(st.running, true);
  assert.strictEqual(st.pid, 42);
  assert.strictEqual(st.memoryMB, 150);
  assert.ok(st.uptimeS >= 64 && st.uptimeS <= 70);
  assert.strictEqual(st.script, '/app/src/index.js');
  assert.deepStrictEqual(findProcess(parseJlist('no json here')), { installed: false, running: false });
  assert.deepStrictEqual(findProcess(parseJlist('[{"name":"x"}]')), { installed: false, running: false });
});

test('systemd unit: runs `start` from the permanent install, holds no secrets', () => {
  const unit = renderUnit(opts, { TELEGRAM_BOT_TOKEN: '123:secret', ENCRYPTION_KEY: 'abc' });
  assert.match(unit, /^ExecStart=\/usr\/bin\/node \/usr\/lib\/node_modules\/fuenzer-bot\/bin\/fuenzer-bot\.js start$/m);
  assert.match(unit, /^User=bot$/m);
  assert.match(unit, /^WorkingDirectory=\/home\/bot\/\.fuenzer-bot$/m);
  assert.match(unit, /^Environment=FUENZER_BOT_SERVICE=systemd$/m);
  assert.doesNotMatch(unit, /secret|TOKEN|ENCRYPTION/);
  assert.doesNotMatch(unit, /FUENZER_BOT_HOME/);
  const custom = renderUnit(opts, { FUENZER_BOT_HOME: '/srv/my "bot"' });
  assert.match(custom, /^Environment="FUENZER_BOT_HOME=\/srv\/my \\"bot\\""$/m);
});

test('systemctl show parsing', () => {
  const st = parseShow(
    'LoadState=loaded\nActiveState=active\nMainPID=99\nMemoryCurrent=104857600\nActiveEnterTimestamp=Mon 2026-12-14 10:00:00 UTC\n'
  );
  assert.strictEqual(st.installed, true);
  assert.strictEqual(st.running, true);
  assert.strictEqual(st.pid, 99);
  assert.strictEqual(st.memoryMB, 105);
  const gone = parseShow('LoadState=not-found\nActiveState=inactive\nMainPID=0\nMemoryCurrent=[not set]\n');
  assert.deepStrictEqual(
    { installed: gone.installed, running: gone.running, pid: gone.pid, memoryMB: gone.memoryMB },
    { installed: false, running: false, pid: undefined, memoryMB: undefined }
  );
});

test('install kind: git checkout, npm global, npx cache', () => {
  const exists = (p) => p === '/home/bot/fuenzer-bot/.git';
  assert.deepStrictEqual(classifyCliPath('/home/bot/fuenzer-bot/bin/fuenzer-bot.js', exists), {
    cliPath: '/home/bot/fuenzer-bot/bin/fuenzer-bot.js',
    root: '/home/bot/fuenzer-bot',
    git: true,
    npx: false,
    valid: true,
  });
  const npm = classifyCliPath('/usr/lib/node_modules/fuenzer-bot/bin/fuenzer-bot.js', exists);
  assert.strictEqual(npm.git, false);
  assert.strictEqual(npm.npx, false);
  const npx = classifyCliPath('/home/bot/.npm/_npx/1a2b/node_modules/fuenzer-bot/bin/fuenzer-bot.js', exists);
  assert.strictEqual(npx.npx, true);
  assert.strictEqual(classifyCliPath('/tmp/other.js', exists).valid, false);
});

test('stableNodePath: fnm versioned node → default alias when it points to the same node', () => {
  const os = require('os');
  const { stableNodePath } = require('../../src/cli/service');
  const fnm = fs.mkdtempSync(path.join(os.tmpdir(), 'fzbot-fnm-'));
  const bin = path.join(fnm, 'node-versions', 'v22.24.0', 'installation', 'bin');
  fs.mkdirSync(bin, { recursive: true });
  fs.writeFileSync(path.join(bin, 'node'), '');
  fs.mkdirSync(path.join(fnm, 'aliases'), { recursive: true });
  fs.symlinkSync(path.join(fnm, 'node-versions', 'v22.24.0', 'installation'), path.join(fnm, 'aliases', 'default'));
  const exec = path.join(bin, 'node');
  assert.strictEqual(stableNodePath(exec), path.join(fnm, 'aliases', 'default', 'bin', 'node'));
  fs.rmSync(path.join(fnm, 'aliases', 'default'));
  assert.strictEqual(stableNodePath(exec), exec, 'no alias → keep the real path');
  assert.strictEqual(stableNodePath('/usr/bin/node'), '/usr/bin/node');
});

test('missingDependencies lists runtime dependencies absent from node_modules', () => {
  const { missingDependencies } = require('../../src/cli/service');
  const root = fs.mkdtempSync(path.join(require('os').tmpdir(), 'fzbot-deps-'));
  fs.writeFileSync(path.join(root, 'package.json'), JSON.stringify({ dependencies: { a: '1', '@s/b': '1' }, devDependencies: { c: '1' } }));
  assert.deepStrictEqual(missingDependencies(root), ['a', '@s/b']);
  for (const name of ['a', '@s/b']) {
    fs.mkdirSync(path.join(root, 'node_modules', name), { recursive: true });
    fs.writeFileSync(path.join(root, 'node_modules', name, 'package.json'), '{}');
  }
  assert.deepStrictEqual(missingDependencies(root), []);
  fs.rmSync(root, { recursive: true, force: true });
});
