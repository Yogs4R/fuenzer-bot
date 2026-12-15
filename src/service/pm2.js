// PM2 backend (default). pm2 itself is not a dependency: it is installed with `npm i -g pm2`.
const { PM2_NAME } = require('./constants');
const { capture, interactive, mustRun, isRoot, which, serviceEnv } = require('./run');

function pm2() {
  const bin = which('pm2');
  if (!bin) throw new Error('pm2 is not installed. Run `npm i -g pm2` (with sudo if needed), or use --systemd.');
  return bin;
}

/** Arguments for `pm2 start`. No secrets: the bot reads its .env itself. */
function pm2StartArgs(o) {
  return [
    'start',
    o.cliPath,
    '--name',
    PM2_NAME,
    '--interpreter',
    o.nodePath,
    '--cwd',
    o.workDir,
    '--kill-timeout',
    '15000',
    '--restart-delay',
    '3000',
    '--time',
    '--',
    'start',
  ];
}

/** Parse `pm2 jlist` output (it may print warnings before the JSON). */
function parseJlist(out) {
  // Warnings such as "[PM2] …" may come first: start at the line that opens the JSON array.
  const m = /^\[\s*(\{|\])/m.exec(String(out || ''));
  if (!m) return [];
  try {
    const list = JSON.parse(out.slice(m.index));
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function findProcess(list) {
  const p = list.find((x) => x && x.name === PM2_NAME);
  if (!p) return { installed: false, running: false };
  const env = p.pm2_env || {};
  const running = env.status === 'online';
  return {
    installed: true,
    running,
    pid: p.pid || undefined,
    memoryMB: p.monit && p.monit.memory ? Math.round(p.monit.memory / 1e6) : undefined,
    uptimeS: running && env.pm_uptime ? Math.round((Date.now() - env.pm_uptime) / 1000) : undefined,
    script: env.pm_exec_path,
  };
}

/** Whether `pm2 startup` already installed its boot unit for this user (systemd only). */
function startupEnabled(user) {
  if (!which('systemctl')) return false;
  return capture('systemctl', ['is-enabled', `pm2-${user}`]).out.trim() === 'enabled';
}

const pm2Backend = {
  name: 'pm2',

  async unavailable() {
    return which('pm2') ? null : 'pm2 is not installed (npm i -g pm2).';
  },

  async install(o) {
    const bin = pm2();
    capture(bin, ['delete', PM2_NAME]); // replaces an older definition, e.g. `pm2 start src/index.js`
    await mustRun(bin, pm2StartArgs(o), { env: serviceEnv('pm2') });
    await mustRun(bin, ['save']);
    if (o.boot && !startupEnabled(o.user)) {
      // `pm2 startup` writes a boot unit that resurrects the saved process list.
      const args = ['startup', 'systemd', '-u', o.user, '--hp', o.home];
      if (isRoot()) await mustRun(bin, args);
      else await mustRun('sudo', ['env', `PATH=${process.env.PATH}`, bin, ...args]);
    }
  },

  async status() {
    if (!which('pm2')) return { installed: false, running: false };
    return findProcess(parseJlist(capture(pm2(), ['jlist']).out));
  },

  async logs({ follow, lines }) {
    await interactive(pm2(), ['logs', PM2_NAME, '--lines', String(lines), ...(follow ? [] : ['--nostream'])]);
  },

  // No --update-env: that would copy the current shell environment into PM2.
  restart: async () => mustRun(pm2(), ['restart', PM2_NAME]),
  stop: async () => mustRun(pm2(), ['stop', PM2_NAME]),

  async uninstall() {
    const bin = pm2();
    await interactive(bin, ['delete', PM2_NAME]);
    await mustRun(bin, ['save', '--force']);
  },
};

module.exports = { pm2Backend, pm2StartArgs, parseJlist, findProcess };
