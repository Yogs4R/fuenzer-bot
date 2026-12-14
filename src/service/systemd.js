// systemd backend (optional, Linux): /etc/systemd/system/fuenzer-bot.service
const { SYSTEMD_UNIT } = require('./constants');
const { capture, interactive, mustRun, sudo, which } = require('./run');

const UNIT_PATH = `/etc/systemd/system/${SYSTEMD_UNIT}.service`;

/** systemd quoting for a value inside Environment="...". */
function q(value) {
  return `"${String(value).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}

/** The unit file. It holds no secrets: the bot reads its .env itself. */
function renderUnit(o, env = process.env) {
  const lines = [
    '[Unit]',
    'Description=Fuenzer Bot (WhatsApp, Telegram, Discord, Slack)',
    'After=network-online.target',
    'Wants=network-online.target',
    '',
    '[Service]',
    'Type=simple',
    `User=${o.user}`,
    `Environment=${q(`HOME=${o.home}`)}`,
    'Environment=NODE_ENV=production',
    'Environment=FUENZER_BOT_SERVICE=systemd',
  ];
  if (env.FUENZER_BOT_HOME) lines.push(`Environment=${q(`FUENZER_BOT_HOME=${env.FUENZER_BOT_HOME}`)}`);
  lines.push(
    `WorkingDirectory=${o.workDir}`,
    `ExecStart=${o.nodePath} ${o.cliPath} start`,
    'Restart=always',
    'RestartSec=3',
    'TimeoutStopSec=15',
    'KillSignal=SIGTERM',
    '',
    '[Install]',
    'WantedBy=multi-user.target',
    ''
  );
  return lines.join('\n');
}

function parseShow(out) {
  const kv = {};
  for (const line of out.trim().split('\n')) {
    const i = line.indexOf('=');
    if (i > 0) kv[line.slice(0, i)] = line.slice(i + 1);
  }
  const mem = Number(kv.MemoryCurrent);
  const since = Date.parse(kv.ActiveEnterTimestamp || '');
  const running = kv.ActiveState === 'active';
  return {
    installed: kv.LoadState === 'loaded',
    running,
    pid: Number(kv.MainPID) || undefined,
    memoryMB: Number.isFinite(mem) && mem > 0 && mem < 2 ** 50 ? Math.round(mem / 1e6) : undefined,
    uptimeS: running && Number.isFinite(since) ? Math.round((Date.now() - since) / 1000) : undefined,
  };
}

async function writeUnit(text) {
  const { spawn } = require('child_process');
  const [cmd, args] = sudo('tee', [UNIT_PATH]);
  await new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { stdio: ['pipe', 'ignore', 'inherit'] });
    p.on('error', reject);
    p.on('exit', (code) => (code === 0 ? resolve() : reject(new Error(`writing ${UNIT_PATH} failed`))));
    p.stdin.end(text);
  });
}

const ctl = (...args) => mustRun(...sudo('systemctl', args));

const systemdBackend = {
  name: 'systemd',

  async unavailable() {
    if (process.platform !== 'linux') return 'systemd is Linux-only; use --pm2.';
    if (!which('systemctl')) return 'systemctl not found; use --pm2.';
    const r = capture('systemctl', ['is-system-running']);
    if (/offline|unknown/.test(r.out) || /not been booted with systemd|Failed to connect/i.test(r.err)) {
      return 'systemd is not running on this machine (containers often lack it); use --pm2.';
    }
    return null;
  },

  async install(o) {
    await writeUnit(renderUnit(o));
    await ctl('daemon-reload');
    if (o.boot) await ctl('enable', SYSTEMD_UNIT);
    await ctl('restart', SYSTEMD_UNIT);
  },

  async status() {
    if (!which('systemctl')) return { installed: false, running: false };
    return parseShow(
      capture('systemctl', [
        'show',
        SYSTEMD_UNIT,
        '--property=LoadState,ActiveState,MainPID,MemoryCurrent,ActiveEnterTimestamp',
      ]).out
    );
  },

  async logs({ follow, lines }) {
    await interactive('journalctl', ['-u', SYSTEMD_UNIT, '-n', String(lines), '--no-pager', ...(follow ? ['-f'] : [])]);
  },

  restart: () => ctl('restart', SYSTEMD_UNIT),
  stop: () => ctl('stop', SYSTEMD_UNIT),

  async uninstall() {
    await interactive(...sudo('systemctl', ['disable', '--now', SYSTEMD_UNIT]));
    await mustRun(...sudo('rm', ['-f', UNIT_PATH]));
    await ctl('daemon-reload');
  },
};

module.exports = { systemdBackend, renderUnit, parseShow, UNIT_PATH };
