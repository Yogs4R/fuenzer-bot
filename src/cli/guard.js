// One running bot per data dir: two instances would share the bot tokens (Telegram polling
// conflicts) and the WhatsApp session (two sockets corrupt the Signal keys).
const fs = require('fs');
const os = require('os');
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

// The running bot refreshes the lock's mtime; a lock written on another host (another Docker
// container sharing the data volume) counts as held while this heartbeat is fresh.
const HEARTBEAT_MS = 30_000;
const STALE_MS = 3 * HEARTBEAT_MS;

/** PID of another bot running from this data dir (from the lock file), or null. */
function lockedPid(file = lockFile(), { host = os.hostname(), now = Date.now() } = {}) {
  try {
    const [pidText, lockHost] = fs.readFileSync(file, 'utf8').trim().split(/\s+/);
    const pid = Number(pidText);
    if (lockHost && lockHost !== host) {
      return now - fs.statSync(file).mtimeMs < STALE_MS ? pid : null;
    }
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
  const content = `${process.pid} ${os.hostname()}`;
  fs.writeFileSync(file, `${content}\n`, { mode: 0o600 });
  const beat = setInterval(() => {
    try {
      const t = new Date();
      fs.utimesSync(file, t, t);
    } catch {
      // the data dir may be read-only for a moment; the next beat tries again
    }
  }, HEARTBEAT_MS);
  beat.unref();
  const release = () => {
    clearInterval(beat);
    try {
      if (fs.readFileSync(file, 'utf8').trim() === content) fs.unlinkSync(file);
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
  if (other) {
    const how = process.env.FUENZER_BOT_DOCKER === '1' ? 'docker compose stop (on the host)' : 'fuenzer-bot stop';
    throw new Error(`Fuenzer Bot is already running (PID ${other}). Stop it first: ${how}`);
  }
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

module.exports = { lockFile, lockedPid, acquireLock, assertNotRunning, isAlive, STALE_MS };
