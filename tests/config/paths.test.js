const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const paths = require('../../src/config/paths');
const { withHome } = require('./helpers');

test('FUENZER_BOT_HOME sets the home dir and disables legacy mode', () =>
  withHome({}, (home) => {
    assert.strictEqual(paths.homeDir(), home);
    assert.strictEqual(paths.isLegacy(), false);
    assert.strictEqual(paths.dataDir(), home);
    assert.strictEqual(paths.envFile(), path.join(home, '.env'));
    assert.strictEqual(paths.configFile(), path.join(home, 'config.json'));
    assert.strictEqual(paths.temp(), path.join(home, 'temp'));
    assert.strictEqual(paths.downloads(), path.join(home, 'temp', 'downloads'));
    assert.strictEqual(paths.credentials(), path.join(home, 'credentials'));
  }));

test('WhatsApp session dir: default, relative and absolute WA_SESSION_DIR', async () => {
  await withHome({ WA_SESSION_DIR: undefined }, (home) => {
    assert.strictEqual(paths.waSession(), path.join(home, 'auth', 'whatsapp'));
  });
  await withHome({ WA_SESSION_DIR: './auth/whatsapp' }, (home) => {
    assert.strictEqual(paths.waSession(), path.join(home, 'auth', 'whatsapp'));
  });
  await withHome({ WA_SESSION_DIR: '/srv/wa-session' }, () => {
    assert.strictEqual(paths.waSession(), '/srv/wa-session');
  });
});

test('legacy detection', () => {
  const files = (list) => (p) => list.includes(p);
  const home = '/home/u/.fuenzer-bot';
  const root = '/home/u/fuenzer-bot';
  // Old checkout with ./.env and no home .env → legacy
  assert.strictEqual(paths.detectLegacy({ home, root, exists: files([`${root}/.env`]) }), true);
  // Migrated: home .env exists → not legacy, even if the old ./.env is still there
  assert.strictEqual(
    paths.detectLegacy({ home, root, exists: files([`${root}/.env`, `${home}/.env`]) }),
    false
  );
  // Fresh install: no .env anywhere → new layout
  assert.strictEqual(paths.detectLegacy({ home, root, exists: files([]) }), false);
  // Explicit FUENZER_BOT_HOME always wins
  assert.strictEqual(
    paths.detectLegacy({ homeOverride: '/data', home, root, exists: files([`${root}/.env`]) }),
    false
  );
});
