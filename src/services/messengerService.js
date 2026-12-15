// Messenger registry: lets services (approvals, integrations) send private messages and buttons
// without knowing the platform. Each platform registers itself when its client starts
// (teleHandler, discordHandler, slackHandler, waHandler). Invariant [AD-01]: services stay transport-agnostic.

const messengers = new Map();

/**
 * @typedef {Object} Messenger
 * @property {'whatsapp'|'html'|'markdown'|'slack'} format - Text markup the platform expects
 * @property {boolean} buttons - True when send() can show choice buttons
 * @property {(to: string, text: string, choices?: Array<{id: string, label: string}>) => Promise<Object>} send
 *   Sends a private message to a user id; returns a handle for update()
 * @property {(handle: Object, text: string) => Promise<void>} [update] - Replaces the text and removes the buttons
 */

/** @param {string} platform @param {Messenger} messenger */
function register(platform, messenger) {
  if (!messenger || typeof messenger.send !== 'function') throw new Error(`Messenger for ${platform} needs send()`);
  messengers.set(platform, { format: 'markdown', buttons: false, ...messenger });
}

function unregister(platform) {
  messengers.delete(platform);
}

function get(platform) {
  return messengers.get(platform) || null;
}

function has(platform) {
  return messengers.has(platform);
}

function escapeHtml(text) {
  return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** Bold text in the platform's markup (plain text is escaped for HTML). */
function bold(platform, text) {
  const format = get(platform)?.format || 'markdown';
  if (format === 'html') return `<b>${escapeHtml(text)}</b>`;
  if (format === 'markdown') return `**${text}**`;
  return `*${text}*`; // whatsapp, slack
}

/** Monospace text in the platform's markup. */
function code(platform, text) {
  const format = get(platform)?.format || 'markdown';
  if (format === 'html') return `<code>${escapeHtml(text)}</code>`;
  if (format === 'whatsapp') return `\`\`\`${text}\`\`\``;
  return `\`${text}\``;
}

/** Plain text safe for the platform (HTML escaping only where needed). */
function plain(platform, text) {
  return (get(platform)?.format || 'markdown') === 'html' ? escapeHtml(text) : String(text);
}

/** Send a private message; resolves to the handle, or null when the platform has no messenger. */
async function send(platform, to, text, choices) {
  const m = get(platform);
  if (!m) return null;
  return m.send(to, text, m.buttons ? choices : undefined);
}

/** Replace a sent message's text (and drop its buttons); platforms without edits send a new message. */
async function update(platform, handle, to, text) {
  const m = get(platform);
  if (!m) return;
  if (handle && typeof m.update === 'function') {
    try {
      await m.update(handle, text);
      return;
    } catch (err) {
      console.warn(`[messenger] ${platform} update failed, sending a new message: ${err.message}`);
    }
  }
  await m.send(to, text);
}

module.exports = { register, unregister, get, has, bold, code, plain, escapeHtml, send, update };
