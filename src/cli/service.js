// Service commands: start, status, logs, restart, stop, update, service install|uninstall.
// They work the same under PM2 (default, process `fuenzerbot`) and systemd.
const fs = require('fs');
const os = require('os');
const path = require('path');
const paths = require('../config/paths');
const { readConfig, writeConfig, loadEnvironment, platformEnabled } = require('../config/store');
const { PLATFORMS } = require('../config/schema');
const { BACKENDS, PM2_NAME } = require('../service');
const { capture, mustRun, which } = require('../service/run');
const { installKind, permanentCliPath, packageVersion, inDocker } = require('./install-kind');
const { assertNotRunning, acquireLock, lockedPid } = require('./guard');
const { pc, ok, warn, info, fmtUptime } = require('./ui');

function saveService(name) {
  const file = paths.configFile();
  const config = readConfig(file);
  if (name) config.service = name;
  else delete config.service;
  writeConfig(config, file);
}

/**
 * The backend that runs the bot: the one saved in config.json, else a PM2 process named
 * `fuenzerbot` started before the CLI existed (`pm2 start src/index.js --name fuenzerbot`).
 */
async function currentBackend() {
  const name = readConfig(paths.configFile()).service;
  if (name && BACKENDS[name]) return { backend: BACKENDS[name], source: 'config' };
  if (which('pm2')) {
    const st = await BACKENDS.pm2.status();
    if (st.installed) return { backend: BACKENDS.pm2, source: 'detected' };
  }
  return { backend: null, source: null };
}

async function requireBackend() {
  const { backend } = await currentBackend();
  if (!backend) {
    throw new Error('No service installed. Run `fuenzer-bot service install`, or `fuenzer-bot start` in the foreground.');
  }
  return backend;
}

async function availableBackends() {
  const out = [];
  for (const name of ['pm2', 'systemd']) {
    if (!(await BACKENDS[name].unavailable())) out.push(name);
  }
  return out;
}

/** Install (or switch to) a backend and start the bot in the background. */
/**
 * Node path for the service definition. Under fnm, process.execPath is a versioned folder that
 * disappears when that version is removed; the `default` alias path stays valid across upgrades.
 */
function stableNodePath(execPath = process.execPath) {
  const m = execPath.match(/^(.*)\/node-versions\/[^/]+\/installation\/bin\/node$/);
  if (!m) return execPath;
  const alias = path.join(m[1], 'aliases', 'default', 'bin', 'node');
  try {
    return fs.realpathSync(alias) === fs.realpathSync(execPath) ? alias : execPath;
  } catch {
    return execPath;
  }
}

/** In Docker the container is the service; PM2/systemd and self-update do not apply. */
const DOCKER_COMMANDS = {
  install: 'docker compose up -d',
  uninstall: 'docker compose down',
  logs: 'docker compose logs -f',
  restart: 'docker compose restart',
  stop: 'docker compose stop',
  update: 'docker compose pull && docker compose up -d (built from source: git pull && docker compose up -d --build)',
};
function notInDocker(action) {
  if (inDocker()) {
    throw new Error(`Inside Docker the container is the service. On the host, run: ${DOCKER_COMMANDS[action]}`);
  }
}

async function installService(name, { boot = true } = {}) {
  notInDocker('install');
  const backend = BACKENDS[name];
  if (!backend) throw new Error(`Unknown service type: ${name}`);
  const why = await backend.unavailable();
  if (why) throw new Error(why);
  const cliPath = permanentCliPath();

  const pid = lockedPid();
  if (pid) throw new Error(`The bot is running in the foreground (PID ${pid}). Stop it first (Ctrl+C).`);

  // Only one backend may run the bot: remove the other one first.
  for (const other of Object.values(BACKENDS)) {
    if (other.name === name || (await other.unavailable())) continue;
    const st = await other.status();
    if (st.installed) {
      info(`Removing the ${other.name} service first…`);
      await other.uninstall();
    }
  }

  if (paths.isLegacy()) {
    warn(`Using the old layout in ${paths.appRoot()} (.env there). See docs/DEPLOY.md to move to ${paths.homeDir()}.`);
  }
  const workDir = paths.dataDir();
  fs.mkdirSync(workDir, { recursive: true, mode: 0o700 });
  await backend.install({
    nodePath: stableNodePath(),
    cliPath,
    workDir,
    boot,
    user: os.userInfo().username,
    home: os.homedir(),
  });
  saveService(name);
  await new Promise((r) => setTimeout(r, 3000));
  const st = await backend.status();
  if (st.running) ok(`Fuenzer Bot is running as a ${name} service${boot ? ' and starts on boot' : ''}.`);
  else warn(`The ${name} service was installed but is not running yet. Check: fuenzer-bot logs`);
  info('Manage it with: fuenzer-bot status | logs -f | restart | stop | update');
}

async function uninstallService() {
  notInDocker('uninstall');
  const backend = await requireBackend();
  await backend.uninstall();
  saveService(null);
  ok(`${backend.name} service removed. Your config and WhatsApp session are kept in ${paths.dataDir()}.`);
}

/** Run the bot in the foreground (this is also what the services run). */
async function start() {
  await assertNotRunning(BACKENDS);
  acquireLock();
  require('../index.js');
}

async function status() {
  const env = loadEnvironment();
  const kind = installKind();
  const version = kind.root ? packageVersion(kind.root) : '?';
  const where = kind.npx ? 'npx cache' : kind.git ? `git checkout at ${kind.root}` : `npm install at ${kind.root}`;
  console.log(`Version:   ${version} (${where})`);
  console.log(`Data:      ${paths.dataDir()}${env.legacy ? pc.yellow(' (old layout in the app folder)') : ''}`);
  const enabled = PLATFORMS.filter((p) => platformEnabled(p, env.config));
  console.log(`Platforms: ${enabled.join(', ') || 'none'}`);

  const pid = lockedPid();
  if (inDocker()) {
    console.log(`Service:   docker · ${pid ? pc.green(`running (PID ${pid})`) : 'no bot running for this data volume'}`);
    return { running: Boolean(pid) };
  }
  const { backend, source } = await currentBackend();
  if (!backend) {
    console.log(
      pid
        ? `Service:   none · running in the foreground (PID ${pid})`
        : 'Service:   none (run `fuenzer-bot service install`, or `fuenzer-bot start` in the foreground)'
    );
    return { running: Boolean(pid) };
  }
  const st = await backend.status();
  const state = st.running ? pc.green('running') : st.installed ? pc.red('stopped') : pc.red('not installed');
  const extra = [
    st.running && st.pid ? `PID ${st.pid}` : null,
    st.memoryMB ? `${st.memoryMB} MB` : null,
    st.running ? `up ${fmtUptime(st.uptimeS)}` : null,
    source === 'detected' ? pc.yellow(`pre-CLI PM2 process "${PM2_NAME}"`) : null,
  ].filter(Boolean);
  console.log(`Service:   ${backend.name} · ${state}${extra.length ? ` · ${extra.join(' · ')}` : ''}`);
  return { running: st.running };
}

async function logs({ follow, lines }) {
  notInDocker('logs');
  await (await requireBackend()).logs({ follow: Boolean(follow), lines: Number(lines) || 100 });
}

async function restart() {
  notInDocker('restart');
  const backend = await requireBackend();
  await backend.restart();
  ok(`restarted (${backend.name})`);
}

async function stop() {
  notInDocker('stop');
  const backend = await requireBackend();
  await backend.stop();
  ok(`stopped (${backend.name}). It starts again on boot unless you run: fuenzer-bot service uninstall`);
}

function npmGlobalWritable() {
  const prefix = capture('npm', ['prefix', '-g']).out.trim();
  if (!prefix) return false;
  const dir = process.platform === 'win32' ? prefix : path.join(prefix, 'lib', 'node_modules');
  try {
    fs.accessSync(fs.existsSync(dir) ? dir : prefix, fs.constants.W_OK);
    return true;
  } catch {
    return false;
  }
}

/** Runtime dependencies from package.json that are not in node_modules (an interrupted install). */
function missingDependencies(root) {
  let pkg;
  try {
    pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  } catch {
    return [];
  }
  return Object.keys(pkg.dependencies || {}).filter(
    (name) => !fs.existsSync(path.join(root, 'node_modules', name, 'package.json'))
  );
}

/** Git blob id of package-lock.json at HEAD ('' when unknown). */
function lockfileId(root) {
  return capture('git', ['rev-parse', 'HEAD:package-lock.json'], { cwd: root }).out.trim();
}

/**
 * Update the app and restart the service.
 * git checkout: `git pull --ff-only` (or fetch + reset --hard with { hard }), then `npm ci`.
 * npm install: `npm i -g fuenzer-bot@latest`.
 */
async function update({ restart: doRestart = true, hard = false } = {}) {
  notInDocker('update');
  const kind = installKind();
  if (kind.npx) throw new Error('This copy runs from the npx cache; `npx fuenzer-bot@latest` always runs the latest.');
  const root = kind.root;
  const before = packageVersion(root);

  if (kind.git) {
    info(`Updating the git checkout at ${root}…`);
    const branch = capture('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { cwd: root }).out.trim();
    if (!branch || branch === 'HEAD') throw new Error('The checkout is not on a branch (detached HEAD).');
    const lockBefore = lockfileId(root);
    if (hard) {
      // Same as the pre-CLI deploy: .env, auth/ and credentials/ are git-ignored and untouched.
      await mustRun('git', ['fetch', 'origin', branch], { cwd: root });
      await mustRun('git', ['reset', '--hard', `origin/${branch}`], { cwd: root });
    } else {
      const dirty = capture('git', ['status', '--porcelain', '--untracked-files=no'], { cwd: root }).out.trim();
      if (dirty) {
        throw new Error(
          `Local changes in ${root}:\n${dirty}\nCommit or stash them, or run \`fuenzer-bot update --hard\` to discard them.`
        );
      }
      await mustRun('git', ['pull', '--ff-only', 'origin', branch], { cwd: root });
    }
    // npm ci removes node_modules and installs everything again: minutes on a small VM.
    // Only do it when the lockfile changed or a dependency is missing.
    const lockAfter = lockfileId(root);
    const missing = missingDependencies(root);
    if (!lockBefore || lockBefore !== lockAfter || missing.length) {
      if (missing.length) info(`Missing dependencies: ${missing.slice(0, 5).join(', ')}${missing.length > 5 ? ', …' : ''}`);
      await mustRun('npm', ['ci', '--omit=dev', '--no-audit', '--no-fund'], { cwd: root });
    } else {
      info('Dependencies unchanged: skipping npm ci.');
    }
  } else {
    if (!npmGlobalWritable()) {
      throw new Error(
        'The global npm folder is not writable. Run: sudo npm i -g fuenzer-bot@latest && fuenzer-bot restart'
      );
    }
    await mustRun('npm', ['install', '-g', '--no-audit', '--no-fund', 'fuenzer-bot@latest']);
  }
  ok(`${before} → ${packageVersion(root)}`);

  const { backend } = await currentBackend();
  if (backend && doRestart) {
    await backend.restart();
    ok(`${backend.name} service restarted`);
  } else if (!backend) {
    info('No service installed: restart `fuenzer-bot start` yourself.');
  }
}

module.exports = {
  missingDependencies,
  DOCKER_COMMANDS,
  stableNodePath,
  notInDocker,
  currentBackend,
  availableBackends,
  installService,
  uninstallService,
  start,
  status,
  logs,
  restart,
  stop,
  update,
};
