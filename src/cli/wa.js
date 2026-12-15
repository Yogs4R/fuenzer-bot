// `fuenzer-bot wa login`: link the bot's WhatsApp account with a QR or a pairing code.
// Runs only while the bot is stopped: two sockets on one session corrupt the Signal keys.
const fs = require('fs');
const path = require('path');
const paths = require('../config/paths');
const { BACKENDS } = require('../service');
const { assertNotRunning, acquireLock } = require('./guard');
const { pc, ok, warn, info } = require('./ui');

/** The linked account (creds.json "me"), or null when the session is not linked. */
function linkedAccount(sessionDir = paths.waSession()) {
  try {
    const creds = JSON.parse(fs.readFileSync(path.join(sessionDir, 'creds.json'), 'utf8'));
    return creds && creds.me && creds.me.id ? creds.me : null;
  } catch {
    return null;
  }
}

/** "6281234567890:12@s.whatsapp.net" → "6281234567890" */
function accountNumber(me) {
  return me ? String(me.id).split('@')[0].split(':')[0] : '';
}

/** Move a session folder aside (never deleted) so a new login starts clean. */
function backupSession(sessionDir) {
  if (!fs.existsSync(sessionDir)) return null;
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const target = `${sessionDir}.bak-${stamp}`;
  fs.renameSync(sessionDir, target);
  return target;
}

function printQr(qr) {
  const qrcode = require('qrcode-terminal');
  console.log(pc.bold('\nScan this QR in WhatsApp → Linked devices → Link a device (it refreshes every ~20 s):'));
  qrcode.generate(qr, { small: true });
}

/**
 * Link WhatsApp. Returns { linked: true, number } or throws.
 * opts: { pairing: boolean, phone: digits, reset: boolean }
 */
async function waLogin(opts = {}) {
  await assertNotRunning(BACKENDS);
  acquireLock();
  const sessionDir = paths.waSession();

  let me = linkedAccount(sessionDir);
  if (me && !opts.reset) {
    ok(`WhatsApp is already linked (${accountNumber(me)}). Session: ${sessionDir}`);
    info('To link another number: fuenzer-bot wa login --reset (the old session is kept as a backup).');
    return { linked: true, number: accountNumber(me), already: true };
  }
  if (opts.reset) {
    const moved = backupSession(sessionDir);
    if (moved) warn(`Old session moved to ${moved}. Remove the old device in WhatsApp → Linked devices.`);
  }
  if (opts.pairing && !opts.phone) {
    throw new Error('A pairing code needs the bot number: --phone 6281234567890 (or set WA_PHONE_NUMBER).');
  }

  const { connectToWhatsApp, destroyWhatsAppSocket } = require('../lib/waClient');
  let lastError = null;
  for (let attempt = 1; attempt <= 4; attempt++) {
    me = linkedAccount(sessionDir);
    let sock = null;
    try {
      sock = await connectToWhatsApp({
        sessionDir,
        quiet: true,
        pairingPhone: !me && opts.pairing ? opts.phone : undefined,
        onQr: printQr,
        onPairingCode: (code) => {
          const pretty = String(code).replace(/^(.{4})(.{4})$/, '$1-$2');
          console.log(
            `\n${pc.bold('Pairing code:')} ${pc.cyan(pc.bold(pretty))}\n` +
              'On the bot phone: WhatsApp → Linked devices → Link a device → Link with phone number instead.\n'
          );
        },
      });
      // Let Baileys flush the credentials to disk before closing.
      await new Promise((r) => setTimeout(r, 3000));
      me = linkedAccount(sessionDir) || (sock.user ? { id: sock.user.id } : null);
      destroyWhatsAppSocket(sock);
      ok(`WhatsApp linked${me ? ` (${accountNumber(me)})` : ''}. Session: ${sessionDir}`);
      return { linked: true, number: accountNumber(me) };
    } catch (err) {
      lastError = err;
      if (sock) destroyWhatsAppSocket(sock);
      if (err && (err.isLoggedOut || err.message === 'Logged out')) {
        throw new Error('WhatsApp rejected the session (logged out). Run: fuenzer-bot wa login --reset');
      }
      // After a successful scan/pairing WhatsApp closes the socket once (restart required).
      if (linkedAccount(sessionDir)) {
        info('Linked. Reconnecting once to finish…');
        continue;
      }
      if (/timeout/i.test(err.message) && attempt < 4) {
        warn(`${err.message}. Trying again (${attempt}/3)…`);
        continue;
      }
      if (attempt < 4) continue;
    }
  }
  throw new Error(`WhatsApp login failed: ${lastError ? lastError.message : 'unknown error'}`);
}

module.exports = { waLogin, linkedAccount, accountNumber, backupSession };
