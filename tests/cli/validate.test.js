const test = require('node:test');
const assert = require('node:assert');
const v = require('../../src/cli/validate');
const { ownerSuffix } = require('../../src/utils/owner');
const { importableValues } = require('../../src/cli/onboard');

// Built at runtime so secret scanners do not report a token-shaped literal (not a real token).
const FAKE_TELEGRAM_TOKEN = ['123456789', 'A'.repeat(35)].join(':');

test('token and id validators', () => {
  assert.strictEqual(v.telegramToken(FAKE_TELEGRAM_TOKEN), undefined);
  assert.match(v.telegramToken('abc'), /BotFather/);
  assert.strictEqual(v.slackBotToken('xoxb-1-2-abc'), undefined);
  assert.ok(v.slackBotToken('xapp-1-2'));
  assert.strictEqual(v.slackAppToken('xapp-1-A0-123-abc'), undefined);
  assert.ok(v.slackAppToken('xoxb-1'));
  assert.strictEqual(v.phone(''), undefined, 'phone is optional');
  assert.strictEqual(v.phone('6281234567890'), undefined);
  assert.ok(v.phone('+62 812'));
  assert.strictEqual(v.normalizePhone('+62 812-3456-7890'), '6281234567890');
  assert.strictEqual(v.idList('1, 2;3', { digits: true }), undefined);
  assert.ok(v.idList('1, abc', { digits: true }));
  assert.strictEqual(v.normalizeIdList(' 1, 2 ;3 '), '1,2,3');
  assert.strictEqual(v.port('3000'), undefined);
  assert.ok(v.port('0'));
  assert.ok(v.port('70000'));
  assert.strictEqual(v.httpUrl('https://abcd.supabase.co'), undefined);
  assert.ok(v.httpUrl('abcd.supabase.co'));
});

test('secrets and placeholders', () => {
  const s = v.generateSecret(32);
  assert.match(s, /^[0-9a-f]{64}$/);
  assert.notStrictEqual(s, v.generateSecret(32));
  assert.strictEqual(v.strongEncryptionKey(s), true);
  assert.strictEqual(v.strongEncryptionKey(Buffer.alloc(32, 7).toString('base64')), true);
  assert.strictEqual(v.strongEncryptionKey('my passphrase'), false);
  for (const p of ['', 'YOUR_TELEGRAM_BOT_TOKEN', 'xoxb-your-bot-token', 'https://your-project-ref.supabase.co']) {
    assert.strictEqual(v.isPlaceholder(p), true, p);
  }
  assert.strictEqual(v.isPlaceholder('123:real'), false);
});

test('importableValues skips placeholders and obsolete keys', () => {
  assert.deepStrictEqual(
    importableValues({
      TELEGRAM_BOT_TOKEN: '123:real',
      DISCORD_BOT_TOKEN: 'YOUR_DISCORD_BOT_TOKEN',
      TELEGRAM_SESSION_DIR: './auth/telegram',
      GEMINI_API_KEY: 'old-unused-key',
      NODE_ENV: 'development',
      EMPTY: '',
      PORT: '3000',
    }),
    { TELEGRAM_BOT_TOKEN: '123:real', PORT: '3000' }
  );
});

test('BOT_OWNER_NAME suffix', () => {
  const saved = process.env.BOT_OWNER_NAME;
  try {
    delete process.env.BOT_OWNER_NAME;
    assert.strictEqual(ownerSuffix('id'), '');
    process.env.BOT_OWNER_NAME = '  Dewi  ';
    assert.strictEqual(ownerSuffix('id'), ' milik Dewi');
    assert.strictEqual(ownerSuffix('en'), ' of Dewi');
  } finally {
    if (saved === undefined) delete process.env.BOT_OWNER_NAME;
    else process.env.BOT_OWNER_NAME = saved;
  }
});
