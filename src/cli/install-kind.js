// Where this CLI runs from: a git checkout, a global npm install, or the npx cache.
const fs = require('fs');
const path = require('path');

const BIN_RE = /[/\\]bin[/\\]fuenzer-bot(\.js)?$/;
const NPX_RE = /[/\\]_npx[/\\]/;

/** Pure classification of a resolved CLI path. */
function classifyCliPath(cliPath, exists = fs.existsSync) {
  if (!BIN_RE.test(cliPath)) {
    return { cliPath, root: null, git: false, npx: false, valid: false };
  }
  const root = path.dirname(path.dirname(cliPath));
  return {
    cliPath,
    root,
    git: exists(path.join(root, '.git')),
    npx: NPX_RE.test(cliPath),
    valid: true,
  };
}

/** The real path of bin/fuenzer-bot.js of the running CLI (resolves npm's bin symlink). */
function currentCliPath() {
  const fromArgv = process.argv[1] ? path.resolve(process.argv[1]) : '';
  try {
    const real = fs.realpathSync(fromArgv);
    if (BIN_RE.test(real)) return real;
  } catch {
    // fall through
  }
  return path.resolve(__dirname, '..', '..', 'bin', 'fuenzer-bot.js');
}

function installKind() {
  return classifyCliPath(currentCliPath());
}

/**
 * The CLI path a service may point at: a permanent install, never the npx cache
 * (it can be cleared at any time).
 */
function permanentCliPath() {
  const kind = installKind();
  if (kind.npx) {
    throw new Error('This copy runs from the npx cache, which can be cleared. Install it first: npm i -g fuenzer-bot');
  }
  return kind.cliPath;
}

function packageVersion(root) {
  try {
    return JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version;
  } catch {
    return '?';
  }
}

/** Running inside the fuenzer-bot Docker image (set in the Dockerfile). */
function inDocker(env = process.env) {
  return env.FUENZER_BOT_DOCKER === '1';
}

module.exports = { classifyCliPath, currentCliPath, installKind, inDocker, permanentCliPath, packageVersion };
