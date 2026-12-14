// Child-process helpers for the CLI. Never use a shell: arguments are passed as-is.
const { spawn, spawnSync } = require('child_process');

/** Run a command and capture its output. */
function capture(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { encoding: 'utf8', ...opts });
  if (r.error) return { code: 127, out: '', err: r.error.message };
  return { code: r.status === null ? 1 : r.status, out: r.stdout || '', err: r.stderr || '' };
}

/** Run a command with the terminal attached (sudo prompts, `logs -f`). Resolves the exit code. */
function interactive(cmd, args, opts = {}) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { stdio: 'inherit', ...opts });
    p.on('error', reject);
    p.on('exit', (code) => resolve(code === null ? 1 : code));
  });
}

async function mustRun(cmd, args, opts = {}) {
  const code = await interactive(cmd, args, opts);
  if (code !== 0) throw new Error(`\`${[cmd, ...args].join(' ')}\` failed (exit ${code}).`);
}

function isRoot() {
  return typeof process.getuid === 'function' && process.getuid() === 0;
}

/** Prefix with sudo unless already root. */
function sudo(cmd, args) {
  return isRoot() ? [cmd, args] : ['sudo', [cmd, ...args]];
}

function which(cmd) {
  const r = capture('sh', ['-c', 'command -v "$0"', cmd]);
  return r.code === 0 ? r.out.trim() : null;
}

/**
 * The environment handed to a service. Only what the bot needs to find its files:
 * secrets are never passed on the command line or stored by PM2/systemd, the bot reads
 * its .env itself.
 */
function serviceEnv(name, env = process.env) {
  const out = {
    PATH: env.PATH || '/usr/local/bin:/usr/bin:/bin',
    HOME: env.HOME,
    NODE_ENV: 'production',
    FUENZER_BOT_SERVICE: name,
  };
  for (const k of ['USER', 'LANG', 'FUENZER_BOT_HOME']) if (env[k]) out[k] = env[k];
  return out;
}

module.exports = { capture, interactive, mustRun, isRoot, sudo, which, serviceEnv };
