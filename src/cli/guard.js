// One running bot per data dir: two instances would share the bot tokens (Telegram polling
// conflicts) and the WhatsApp session (two sockets corrupt the Signal keys).
const fs = require('fs');
const path = require('path');
const paths = require('../config/paths');

function lockFile() {
  return path.join(paths.dataDir(), 'bot.pid');
}

function isAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return err.code === 'EPERM';
  }
}

/** PID of another bot running from this data dir (from the lock file), or null. */
function lockedPid(file = lockFile()) {
  try {
    const pid = Number(fs.readFileSync(file, 'utf8').trim());
    return pid !== process.pid && isAlive(pid) ? pid : null;
  } catch {
    return null;
  }
}

/** Write our PID to the lock file; it is released when the process exits. */
function acquireLock(file = lockFile()) {
  const other = lockedPid(file);
  if (other) throw new Error(`Fuenzer Bot is already running (PID ${other}). See: fuenzer-bot status`);
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  fs.writeFileSync(file, `${process.pid}\n`, { mode: 0o600 });
  const release = () => {
    try {
      if (fs.readFileSync(file, 'utf8').trim() === String(process.pid)) fs.unlinkSync(file);
    } catch {
      // already gone
    }
  };
  process.on('exit', release);
  return release;
}

/**
 * Throw when the bot already runs: as a service (unless we are that service) or from the lock.
 * `services` is { name: backend } as in src/service.
 */
async function assertNotRunning(services, { self = process.env.FUENZER_BOT_SERVICE } = {}) {
  const other = lockedPid();
  if (other) throw new Error(`Fuenzer Bot is already running (PID ${other}). Stop it first: fuenzer-bot stop`);
  for (const backend of Object.values(services)) {
    if (backend.name === self) continue;
    let st;
    try {
      st = await backend.status();
    } catch {
      continue;
    }
    if (st.running) {
      throw new Error(
        `Fuenzer Bot is already running as a ${backend.name} service${st.pid ? ` (PID ${st.pid})` : ''}. ` +
          'Use `fuenzer-bot logs -f`, or `fuenzer-bot stop` first.'
      );
    }
  }
}

module.exports = { lockFile, lockedPid, acquireLock, assertNotRunning, isAlive };
