// Approval flow for risky actions (docs/PLANNING.md §13.9): the bot asks the requester in a private
// chat and runs the action only after they confirm. Buttons on Telegram, Discord and Slack; a typed
// yes/no on WhatsApp. Pending requests live in memory (like mergeSessions): one use, 5-minute expiry,
// cleared on restart.

const crypto = require('crypto');
const messenger = require('./messengerService');
const { t } = require('../utils/i18n');

const TTL_MS = 5 * 60 * 1000;
const MAX_PENDING_PER_USER = 5;
const YES = new Set(['y', 'ya', 'yes', 'iya', 'ok', 'oke', 'run', 'jalankan', 'gas']);
const NO = new Set(['n', 'no', 'tidak', 'nggak', 'gak', 'batal', 'cancel', 'stop']);

/** @type {Map<string, Object>} id -> pending request */
const pending = new Map();

function now() {
  return Date.now();
}

function prune(at = now()) {
  for (const [id, req] of pending) if (req.expiresAt <= at) pending.delete(id);
}

/** A person can have several ids (WhatsApp: LID JID and phone JID); accept a string or a list. */
function idList(userId) {
  return (Array.isArray(userId) ? userId : [userId]).filter(Boolean).map(String);
}

function isOwner(req, userId) {
  return idList(userId).some((id) => req.ids.includes(id));
}

function pendingFor(platform, userId) {
  return [...pending.values()]
    .filter((r) => r.platform === platform && isOwner(r, userId))
    .sort((a, b) => b.createdAt - a.createdAt);
}

/**
 * Builds the approval message: a title, "label: value" lines and how to answer.
 * @param {string} platform
 * @param {{ title: string, lines?: Array<[string, string]> }} summary
 * @param {string} lang
 */
function renderPrompt(platform, summary, lang) {
  const m = messenger.get(platform);
  const lines = [messenger.bold(platform, `🛡️ ${t('approval.title', {}, lang)}`), messenger.plain(platform, summary.title)];
  for (const [label, value] of summary.lines || []) {
    const shown = String(value ?? '').length > 400 ? `${String(value).slice(0, 400)}…` : String(value ?? '');
    lines.push(`${messenger.bold(platform, label)}: ${messenger.plain(platform, shown)}`);
  }
  lines.push('');
  lines.push(m?.buttons
    ? messenger.plain(platform, t('approval.ask_buttons', { minutes: TTL_MS / 60000 }, lang))
    : t('approval.ask_text', { minutes: TTL_MS / 60000 }, lang));
  return lines.join('\n');
}

/**
 * Asks `userId` to confirm an action in their private chat.
 * @param {Object} o
 * @param {string} o.platform
 * @param {string} o.userId - The requester; only they can answer
 * @param {string} [o.to] - Private chat to use (defaults to userId)
 * @param {string} [o.lang]
 * @param {{ title: string, lines?: Array<[string, string]> }} o.summary - What will run, in plain words
 * @param {() => Promise<string>} o.run - Runs the action; returns the text to show
 * @returns {Promise<{ ok: boolean, id?: string, reason?: string }>}
 */
async function request({ platform, userId, aliases = [], to, lang = 'en', summary, run }) {
  prune();
  if (!messenger.has(platform)) return { ok: false, reason: 'no_messenger' };
  const mine = pendingFor(platform, userId);
  if (mine.length >= MAX_PENDING_PER_USER) return { ok: false, reason: 'too_many' };

  const id = crypto.randomBytes(6).toString('hex');
  const req = {
    id,
    platform,
    userId: String(userId),
    ids: [...new Set([String(userId), ...idList(aliases)])],
    to: String(to || userId),
    lang,
    summary,
    run,
    createdAt: now(),
    expiresAt: now() + TTL_MS,
    handle: null,
  };
  pending.set(id, req);
  const choices = [
    { id: `apr:${id}:y`, label: t('approval.button_run', {}, lang) },
    { id: `apr:${id}:n`, label: t('approval.button_cancel', {}, lang) },
  ];
  try {
    req.handle = await messenger.send(platform, req.to, renderPrompt(platform, summary, lang), choices);
  } catch (err) {
    pending.delete(id);
    console.warn(`[approval] could not send the request to ${platform}:${req.to}: ${err.message}`);
    return { ok: false, reason: 'dm_failed' };
  }
  return { ok: true, id };
}

/**
 * Handles an answer (button or text). Only the requester can answer, once, before it expires.
 * @returns {Promise<{ status: 'done'|'cancelled'|'expired'|'not_yours'|'failed', text?: string }>}
 */
async function answer({ platform, userId, id, approve }) {
  const req = pending.get(id);
  if (!req || req.platform !== platform) {
    if (approve) {
      const securityPolicy = require('./securityPolicyService');
      await securityPolicy.reportSecurityEvent({
        rule: 'approval_replay',
        reason: `Attempted to approve unknown, expired, or already-used approval id "${id}".`,
        platform,
        userId: String(userId || ''),
        input: { approvalId: id, approve: true },
      });
    }
    return { status: 'expired', text: t('approval.expired', {}, 'en') };
  }
  if (!isOwner(req, userId)) {
    const securityPolicy = require('./securityPolicyService');
    await securityPolicy.reportSecurityEvent({
      rule: 'approval_spoof',
      reason: `User "${userId}" attempted to answer approval "${id}" owned by "${req.userId}".`,
      platform,
      userId: String(userId || ''),
      input: { approvalId: id, approve: Boolean(approve), owner: req.userId },
    });
    return { status: 'not_yours', text: t('approval.not_yours', {}, req.lang) };
  }
  pending.delete(id);
  const lang = req.lang;
  if (req.expiresAt <= now()) {
    const text = t('approval.expired', {}, lang);
    await messenger.update(platform, req.handle, req.to, text);
    return { status: 'expired', text };
  }
  if (!approve) {
    const text = t('approval.cancelled', {}, lang);
    await messenger.update(platform, req.handle, req.to, text);
    return { status: 'cancelled', text };
  }
  await messenger.update(platform, req.handle, req.to, messenger.plain(platform, t('approval.running', {}, lang)));
  let result;
  try {
    result = await req.run();
  } catch (err) {
    const text = messenger.plain(platform, t('approval.failed', { error: String(err.message || err).slice(0, 300) }, lang));
    await messenger.send(platform, req.to, text).catch(() => null);
    return { status: 'failed', text };
  }
  // The action ran: a failed delivery of the result must not look like a failed action.
  const text = messenger.plain(platform, `${t('approval.done', {}, lang)}\n${result || ''}`.trim());
  await messenger.send(platform, req.to, text).catch((err) => console.warn(`[approval] Result not delivered on ${platform}: ${err.message}`));
  return { status: 'done', text };
}

/** Parses a button id like "apr:<id>:y". */
function parseChoice(data) {
  const m = /^apr:([0-9a-f]{12}):([yn])$/.exec(String(data || ''));
  return m ? { id: m[1], approve: m[2] === 'y' } : null;
}

/**
 * Typed answers (WhatsApp, or any platform without buttons): "ya"/"yes" or "batal"/"no" answer
 * the requester's newest pending request. Returns true when the message was an answer.
 */
async function handleTextReply(platform, userId, text) {
  prune();
  const word = String(text || '').trim().toLowerCase().replace(/[.!]+$/, '');
  if (!YES.has(word) && !NO.has(word)) return false;
  const [latest] = pendingFor(platform, userId);
  if (!latest) return false;
  await answer({ platform, userId, id: latest.id, approve: YES.has(word) });
  return true;
}

/** For tests and shutdown. */
function clear() {
  pending.clear();
}

messenger.onChoice('apr', async ({ platform, userId, data }) => {
  const choice = parseChoice(data);
  if (!choice) return { toast: '' };
  const r = await answer({ platform, userId, id: choice.id, approve: choice.approve });
  return { toast: r.status === 'done' ? '' : r.text };
});

module.exports = { TTL_MS, request, answer, parseChoice, handleTextReply, renderPrompt, clear, _pending: pending };
