// Every filesystem location the bot and the CLI use.
//
// Layout (docs/PLANNING.md §11.5):
// - Home dir: $FUENZER_BOT_HOME, default ~/.fuenzer-bot. Holds .env (secrets, mode 600),
//   config.json (settings), auth/whatsapp, credentials/ and temp/.
// - Legacy mode: when FUENZER_BOT_HOME is not set, ~/.fuenzer-bot/.env does not exist and the
//   app folder has a .env, the old layout is used unchanged (data next to the code), so an
//   existing git-checkout install keeps working until it is migrated.
//
// All functions read the environment when called, never at require time.

const fs = require('fs');
const os = require('os');
const path = require('path');

const APP_ROOT = path.resolve(__dirname, '..', '..');

function appRoot() {
  return APP_ROOT;
}

function homeDir() {
  const custom = process.env.FUENZER_BOT_HOME && process.env.FUENZER_BOT_HOME.trim();
  return custom ? path.resolve(custom) : path.join(os.homedir(), '.fuenzer-bot');
}

/** Pure legacy check, exported for tests. */
function detectLegacy({ homeOverride, home, root, exists = fs.existsSync }) {
  if (homeOverride && homeOverride.trim()) return false;
  return !exists(path.join(home, '.env')) && exists(path.join(root, '.env'));
}

function isLegacy() {
  return detectLegacy({ homeOverride: process.env.FUENZER_BOT_HOME, home: homeDir(), root: APP_ROOT });
}

/** Where .env and the runtime data (auth/, credentials/, temp/) live. */
function dataDir() {
  return isLegacy() ? APP_ROOT : homeDir();
}

/** Resolve a path from the config: absolute as is, relative against the data dir. */
function resolveDataPath(p) {
  return path.isAbsolute(p) ? p : path.resolve(dataDir(), p);
}

function envFile() {
  return path.join(dataDir(), '.env');
}

/** config.json always lives in the home dir, also in legacy mode. */
function configFile() {
  return path.join(homeDir(), 'config.json');
}

function waSession() {
  const fromEnv = process.env.WA_SESSION_DIR && process.env.WA_SESSION_DIR.trim();
  return resolveDataPath(fromEnv || path.join('auth', 'whatsapp'));
}

function credentials() {
  return path.join(dataDir(), 'credentials');
}

function temp() {
  return path.join(dataDir(), 'temp');
}

/** Swytchcode project folder (.swytchcode/tooling.json) and tenants.json (PLANNING §13.9a). */
function swytchcode() {
  const fromEnv = process.env.SWYTCHCODE_PROJECT_DIR && process.env.SWYTCHCODE_PROJECT_DIR.trim();
  return fromEnv ? resolveDataPath(fromEnv) : path.join(dataDir(), 'swytchcode');
}

function downloads() {
  return path.join(temp(), 'downloads');
}

module.exports = {
  swytchcode,
  appRoot,
  homeDir,
  isLegacy,
  detectLegacy,
  dataDir,
  resolveDataPath,
  envFile,
  configFile,
  waSession,
  credentials,
  temp,
  downloads,
};
