const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');
const store = require('../../src/config/store');
const { withHome } = require('./helpers');

test('formatEnvValue round-trips through dotenv.parse', () => {
  const values = [
    '',
    'plain-token_123',
    'xoxb-1-2-abc',
    'https://abc.supabase.co',
    'postgresql://u:p@aws-0.pooler.supabase.com:5432/postgres',
    'has spaces',
    'with #hash',
    'single\'quote',
    'double"quote',
    'both\'and"',
    'back\\slash',
    'trailing\\',
    'multi\nline',
    'multi\nline with \'quote',
    '$NOT_EXPANDED',
    '=starts-with-equals',
  ];
  for (const v of values) {
    const parsed = dotenv.parse(`K=${store.formatEnvValue(v)}\n`);
    assert.strictEqual(parsed.K, v, `value ${JSON.stringify(v)}`);
  }
  assert.throws(() => store.formatEnvValue('a\'b"c`d'), /cannot store/);
});

test('updateEnvText keeps comments and unrelated keys, replaces, removes and appends', () => {
  const before = [
    '# Telegram',
    'TELEGRAM_BOT_TOKEN=old',
    '',
    'export OPENROUTER_API_KEY="abc"',
    "MULTI='line one",
    "line two'",
    'KEEP=me',
    'DUP=1',
    'DUP=2',
  ].join('\n');
  const after = store.updateEnvText(before, {
    TELEGRAM_BOT_TOKEN: 'new',
    MULTI: 'single',
    OPENROUTER_API_KEY: null,
    DUP: 'x',
    NEW_KEY: 'added value',
  });
  assert.strictEqual(
    after,
    [
      '# Telegram',
      'TELEGRAM_BOT_TOKEN=new',
      '',
      'MULTI=single',
      'KEEP=me',
      'DUP=x',
      "NEW_KEY='added value'",
      '',
    ].join('\n')
  );
  const parsed = dotenv.parse(after);
  assert.deepStrictEqual(parsed, {
    TELEGRAM_BOT_TOKEN: 'new',
    MULTI: 'single',
    KEEP: 'me',
    DUP: 'x',
    NEW_KEY: 'added value',
  });
  assert.throws(() => store.updateEnvText('', { 'BAD-NAME': 'x' }), /Invalid variable name/);
});

test('writeEnvFile writes mode 600 atomically', () =>
  withHome({}, (home) => {
    const file = path.join(home, '.env');
    store.writeEnvFile({ A: '1' }, file);
    store.writeEnvFile({ B: 'two words' }, file);
    assert.strictEqual(fs.statSync(file).mode & 0o777, 0o600);
    assert.deepStrictEqual(store.readEnvFile(file), { A: '1', B: 'two words' });
    assert.deepStrictEqual(
      fs.readdirSync(home).filter((f) => f.endsWith('.tmp')),
      [],
      'no temp file left behind'
    );
  }));

test('saveValues puts secrets in .env and settings in config.json', () =>
  withHome({}, (home) => {
    const envFile = path.join(home, '.env');
    const configFile = path.join(home, 'config.json');
    // A setting that sits in an old-style .env is moved out of it.
    fs.writeFileSync(envFile, 'ADMIN_TELE_IDS=1\nOTHER_SECRET=keep\n', { mode: 0o600 });
    store.writeConfig({ platforms: { telegram: true } }, configFile);

    store.saveValues({
      TELEGRAM_BOT_TOKEN: '123:abc',
      ADMIN_TELE_IDS: '42,43',
      PORT: 3001,
      SOME_UNKNOWN_KEY: 'treated-as-secret',
    });

    assert.deepStrictEqual(store.readEnvFile(envFile), {
      OTHER_SECRET: 'keep',
      TELEGRAM_BOT_TOKEN: '123:abc',
      SOME_UNKNOWN_KEY: 'treated-as-secret',
    });
    const config = store.readConfig(configFile);
    assert.deepStrictEqual(config.platforms, { telegram: true }, 'other config sections are kept');
    assert.deepStrictEqual(config.env, { ADMIN_TELE_IDS: '42,43', PORT: '3001' });
    assert.ok(!fs.readFileSync(configFile, 'utf8').includes('123:abc'), 'no secret in config.json');

    store.saveValues({ ADMIN_TELE_IDS: null, TELEGRAM_BOT_TOKEN: null });
    assert.deepStrictEqual(store.readConfig(configFile).env, { PORT: '3001' });
    assert.ok(!('TELEGRAM_BOT_TOKEN' in store.readEnvFile(envFile)));
  }));

test('loadEnvironment: real env wins over .env, .env wins over config.json', () =>
  withHome({ FZ_T_REAL: 'real', FZ_T_FILE: undefined, FZ_T_CONF: undefined, FZ_T_BOTH: undefined }, (home) => {
    fs.writeFileSync(path.join(home, '.env'), 'FZ_T_REAL=from-file\nFZ_T_FILE=file\nFZ_T_BOTH=file\n');
    store.writeConfig({
      platforms: { whatsapp: false },
      env: { FZ_T_CONF: 'conf', FZ_T_BOTH: 'conf', FZ_T_REAL: 'conf', FZ_T_OBJ: { a: 1 } },
    });
    const result = store.loadEnvironment({ force: true });
    assert.strictEqual(process.env.FZ_T_REAL, 'real');
    assert.strictEqual(process.env.FZ_T_FILE, 'file');
    assert.strictEqual(process.env.FZ_T_BOTH, 'file');
    assert.strictEqual(process.env.FZ_T_CONF, 'conf');
    assert.strictEqual(process.env.FZ_T_OBJ, undefined, 'objects are not bridged');
    assert.strictEqual(result.legacy, false);
    assert.strictEqual(result.envFile, path.join(home, '.env'));
    assert.deepStrictEqual(result.config.platforms, { whatsapp: false });
  }));

test('readConfig: missing file is empty, invalid JSON is a clear error', () =>
  withHome({}, (home) => {
    assert.deepStrictEqual(store.readConfig(), {});
    fs.writeFileSync(path.join(home, 'config.json'), '{ nope');
    assert.throws(() => store.readConfig(), /config\.json is not valid JSON/);
    fs.writeFileSync(path.join(home, 'config.json'), '[]');
    assert.throws(() => store.readConfig(), /not valid JSON/);
  }));

test('platformEnabled: config decides, otherwise the pre-CLI defaults', () => {
  const noTokens = {};
  const tokens = { TELEGRAM_BOT_TOKEN: 't', DISCORD_BOT_TOKEN: 'd', SLACK_BOT_TOKEN: 's', SLACK_APP_TOKEN: 'a' };
  // No config.json: WhatsApp always, others by token
  assert.strictEqual(store.platformEnabled('whatsapp', {}, noTokens), true);
  assert.strictEqual(store.platformEnabled('telegram', {}, noTokens), false);
  assert.strictEqual(store.platformEnabled('telegram', {}, tokens), true);
  assert.strictEqual(store.platformEnabled('discord', {}, tokens), true);
  assert.strictEqual(store.platformEnabled('slack', {}, { SLACK_BOT_TOKEN: 's' }), false);
  assert.strictEqual(store.platformEnabled('slack', {}, tokens), true);
  // config.json wins, both ways
  const cfg = { platforms: { whatsapp: false, telegram: true } };
  assert.strictEqual(store.platformEnabled('whatsapp', cfg, tokens), false);
  assert.strictEqual(store.platformEnabled('telegram', cfg, noTokens), true);
  assert.strictEqual(store.platformEnabled('discord', cfg, tokens), true, 'unnamed platform falls back');
  assert.throws(() => store.platformEnabled('irc', {}, {}), /Unknown platform/);
});
