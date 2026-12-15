// App integrations through Swytchcode (PLANNING §13.6–13.7).
// /integrations [page|word] (/integrasi), /connect <app> (/hubungkan), /disconnect <app> (/putuskan),
// admin: /integrations users | /integrations remove <tenant>.
//
// Buttons (Telegram, Discord, Slack) use the "int:" prefix through messengerService:
//   int:pg:<page>:<query>  page of /integrations (edits the same message)
//   int:con:<slug>         "which app did you mean?" answer for /connect
//   int:chk:<slug>         "I've signed in": checks the connection
// WhatsApp has no buttons: "/integrations 2", "/connect <slug>" and a "sudah"/"done" reply.
const swy = require('../../services/swytchcodeService');
const messenger = require('../../services/messengerService');
const { isAdmin } = require('../../utils/auth');
const { t } = require('../../utils/i18n');

const PAGE_SIZE = 10;
// Handled, nothing more to reply (the bot already sent its own message). Handlers treat null as
// "unknown command", so commands return an empty string instead.
const HANDLED = '';
const CHECK_TTL_MS = 10 * 60 * 1000; // sign-in links are valid for 10 minutes
const DONE_WORDS = new Set(['sudah', 'udah', 'sdh', 'done', 'sudah login', 'udah login', 'done login', 'signed in', 'selesai']);
const ADMIN_ENV = { whatsapp: 'ADMIN_WA_NUMBERS', telegram: 'ADMIN_TELE_IDS', discord: 'ADMIN_DISCORD_IDS', slack: 'ADMIN_SLACK_IDS' };

// "sudah" replies on WhatsApp: `${platform}|${id}` → { slug, name, tenant, lang, to, expiresAt }
const pendingChecks = new Map();

// ---------- who and where ----------

/** True when the command came from a group or channel (links and results then go to DM). */
function isGroupChat(platform, userId, context = {}) {
  if (typeof context.isGroup === 'boolean') return context.isGroup;
  const chatId = String(context.chatId || '');
  if (platform === 'whatsapp') return chatId.endsWith('@g.us');
  if (platform === 'telegram') return Boolean(chatId) && chatId !== String(userId);
  return false;
}

/**
 * Every id this person has here. WhatsApp: the phone JID (userId, may be empty when Baileys only
 * gives a LID) and the sender JID (LID or phone), so a reply from either matches.
 */
function idsOf(platform, userId, context = {}) {
  const ids = [userId, platform === 'whatsapp' ? context.senderJid : null].filter(Boolean).map(String);
  return [...new Set(ids)];
}

/** The id used for access checks and the tenant: the phone JID when known, else the sender JID. */
function mainId(platform, userId, context = {}) {
  return idsOf(platform, userId, context)[0] || String(userId || '');
}

/** Where private messages go: the user's DM. WhatsApp: the private chat, or the sender's JID from a group. */
function dmTarget(platform, userId, context = {}) {
  if (platform === 'whatsapp') {
    if (!isGroupChat(platform, userId, context)) return String(context.chatId || userId);
    return mainId(platform, userId, context) || null;
  }
  return String(userId);
}

/** Where a reply to this chat goes (for messages with buttons we send ourselves). */
function chatTarget(platform, userId, context = {}) {
  return String(context.chatId || dmTarget(platform, userId, context) || userId);
}

function fmt(platform) {
  const b = (s) => (platform === 'telegram' ? `<b>${messenger.escapeHtml(s)}</b>` : platform === 'discord' ? `**${s}**` : `*${s}*`);
  const p = (s) => (platform === 'telegram' ? messenger.escapeHtml(s) : String(s));
  return { b, p };
}

async function safeSend(platform, to, text, choices) {
  try {
    return (await messenger.send(platform, to, text, choices)) || (messenger.has(platform) ? {} : null);
  } catch (err) {
    console.warn(`[integrations] send to ${platform} failed: ${err.message}`);
    return null;
  }
}

/** Sends a private message; WhatsApp falls back from one JID to the other. Resolves to true when sent. */
async function sendPrivate(platform, userId, context, text, choices) {
  const targets = platform === 'whatsapp' && isGroupChat(platform, userId, context) ? idsOf(platform, userId, context) : [dmTarget(platform, userId, context)];
  for (const to of targets.filter(Boolean)) {
    if (messenger.has(platform)) {
      if (await safeSend(platform, to, text, choices)) return true;
    } else if (typeof context.sendToUser === 'function') {
      try {
        await context.sendToUser(to, text);
        return true;
      } catch {
        // try the next id
      }
    }
  }
  return false;
}

/** Decision §13.6 (A): the admins of the platform where the request came from, once a day. */
async function notifyPlatformAdmins(platform, text) {
  const raw = String(process.env[ADMIN_ENV[platform]] || '');
  const ids = raw.split(/[\s,;|]+/).map((s) => s.replace(/^["']|["']$/g, '')).filter(Boolean);
  for (const id of ids) {
    const to = platform === 'whatsapp' ? `${id.replace(/\D/g, '')}@s.whatsapp.net` : id;
    await safeSend(platform, to, text);
  }
  return ids.length;
}

// ---------- /integrations ----------

async function renderList(platform, tenant, arg, page, lang) {
  const { b, p } = fmt(platform);
  const apps = swy.enabledApps();
  if (!apps.length) return { text: t('integrations.none_enabled', {}, lang), page: 1, pages: 1 };

  const status = await swy.connectedProviders(tenant);
  const connected = new Set(status.providers);
  let filtered = apps;
  if (arg) {
    filtered = swy.matchApps(arg);
    if (!filtered.length) return { text: t('integrations.no_match', { query: arg }, lang), page: 1, pages: 1 };
  }
  filtered = [...filtered].sort((a, c) => Number(connected.has(c.slug)) - Number(connected.has(a.slug)) || a.name.localeCompare(c.name));
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(Math.max(1, page), pages);
  const rows = filtered
    .slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE)
    .map((a) => `${connected.has(a.slug) ? '✅' : '❌'} ${p(a.name)} (${a.tools} ${t('integrations.tools', {}, lang)})`);

  const lines = [b(t('integrations.title', {}, lang)), '', ...rows, ''];
  lines.push(p(t('integrations.footer', { total: apps.length, page: current, pages }, lang)));
  if (current < pages && !messenger.get(platform)?.buttons) lines.push(p(t('integrations.more', { next: current + 1 }, lang)));
  lines.push(p(t('integrations.how_connect', {}, lang)));
  if (!status.ok) lines.push(p(t('integrations.status_unknown', {}, lang)));
  return { text: lines.join('\n'), page: current, pages };
}

function pageChoices(page, pages, query, lang) {
  const q = String(query || '').slice(0, 30).replace(/:/g, ' ');
  const out = [];
  if (page > 1) out.push({ id: `int:pg:${page - 1}:${q}`, label: t('integrations.button_prev', {}, lang) });
  if (page < pages) out.push({ id: `int:pg:${page + 1}:${q}`, label: t('integrations.button_next', {}, lang) });
  return out;
}

async function listApps(args, userId, platform, context, lang) {
  const arg = args.join(' ').trim();
  const page = /^\d+$/.test(arg) ? parseInt(arg, 10) : 1;
  const query = /^\d+$/.test(arg) ? '' : arg;
  const tenant = swy.tenantFor(platform, mainId(platform, userId, context));
  const view = await renderList(platform, tenant, query, page, lang);
  const choices = pageChoices(view.page, view.pages, query, lang);
  if (choices.length && messenger.get(platform)?.buttons) {
    if (await safeSend(platform, chatTarget(platform, userId, context), view.text, choices)) return HANDLED;
  }
  return view.text;
}

// ---------- /connect, /disconnect ----------

/** Sends the sign-in link (DM in groups) with an "I've signed in" button or a "sudah" hint. */
async function startConnect(app, ids, platform, context, lang) {
  const { b, p } = fmt(platform);
  const mainUser = ids[0];
  const tenant = swy.tenantFor(platform, mainUser);
  const r = await swy.connect(app.slug, tenant, { platform, userId: mainUser, name: context.senderName });
  if (!r.ok && r.reason === 'full') {
    const notice = t('integrations.full_admin', { max: swy.maxUsers() }, 'en');
    console.warn(`[integrations] user limit reached (${swy.maxUsers()}), ${platform}:${mainUser} asked to connect ${app.slug}`);
    if (swy.shouldNotifyFull()) notifyPlatformAdmins(platform, notice).catch(() => {});
    return { text: t('integrations.full', { used: r.used ?? swy.maxUsers(), max: swy.maxUsers() }, lang) };
  }
  if (!r.ok && (r.reason === 'api_key' || r.reason === 'setup')) {
    console.warn(`[integrations] ${app.name} cannot be connected from a chat (${r.reason}): ${r.error?.error || ''}`);
    return { text: t(`integrations.connect_${r.reason}`, { app: app.name }, lang) };
  }
  if (!r.ok) return { text: t('integrations.connect_failed', { app: app.name, error: r.error?.error || '' }, lang) };

  const buttons = Boolean(messenger.get(platform)?.buttons);
  const text = [
    b(t('integrations.connect_title', { app: app.name }, lang)),
    '',
    p(t('integrations.connect_body', {}, lang)),
    platform === 'telegram' ? `<a href="${messenger.escapeHtml(r.url)}">${messenger.escapeHtml(t('integrations.connect_link', { app: app.name }, lang))}</a>` : r.url,
    '',
    p(t(buttons ? 'integrations.connect_after_button' : 'integrations.connect_after_text', {}, lang)),
  ].join('\n');
  const choices = buttons ? [{ id: `int:chk:${app.slug}`, label: t('integrations.button_signed_in', {}, lang), style: 'primary' }] : undefined;

  const group = isGroupChat(platform, mainUser, context);
  const sent = await sendPrivate(platform, mainUser, context, text, choices);
  if (!sent && group) return { text: t(platform === 'whatsapp' ? 'integrations.private_only' : 'approval.dm_failed', {}, lang) };
  if (!buttons) {
    const to = group ? null : String(context.chatId || mainUser);
    for (const id of ids) pendingChecks.set(`${platform}|${id}`, { slug: app.slug, name: app.name, tenant, lang, to, expiresAt: Date.now() + CHECK_TTL_MS });
  }
  if (!sent) return { text }; // private chat without a messenger: reply in place
  return { text: group ? t('approval.sent_to_dm', {}, lang) : HANDLED };
}

async function connectApp(args, userId, platform, context, lang) {
  const { p } = fmt(platform);
  if (!args.length) return t('integrations.connect_usage', {}, lang);
  const query = args.join(' ');
  const { app, candidates } = swy.resolveApp(query);
  if (!app && !candidates.length) return t('integrations.unknown_app', { app: query }, lang);
  if (!app) {
    // Several apps match ("cal": Cal.com and Google Calendar): ask, never guess.
    const shown = candidates.slice(0, 5);
    const question = p(t('integrations.which_app', { query }, lang));
    if (messenger.get(platform)?.buttons) {
      const choices = shown.map((a) => ({ id: `int:con:${a.slug}`, label: a.name }));
      if (await safeSend(platform, chatTarget(platform, userId, context), question, choices)) return HANDLED;
    }
    return `${question}\n${shown.map((a) => `- /connect ${a.slug} (${p(a.name)})`).join('\n')}`;
  }
  const r = await startConnect(app, idsOf(platform, userId, context), platform, context, lang);
  return r.text;
}

async function disconnectApp(args, userId, platform, context, lang) {
  if (!args.length) return t('integrations.disconnect_usage', {}, lang);
  const { app, candidates } = swy.resolveApp(args.join(' '));
  if (!app) {
    if (!candidates.length) return t('integrations.unknown_app', { app: args.join(' ') }, lang);
    return `${t('integrations.which_app', { query: args.join(' ') }, lang)}\n${candidates.slice(0, 5).map((a) => `- /disconnect ${a.slug} (${a.name})`).join('\n')}`;
  }
  const r = await swy.disconnect(app.slug, swy.tenantFor(platform, mainId(platform, userId, context)));
  return r.ok ? t('integrations.disconnected', { app: app.name }, lang) : t('integrations.disconnect_failed', { app: app.name, error: r.error?.error || '' }, lang);
}

async function checkConnected(slug, name, tenant, lang) {
  const ok = await swy.isConnected(slug, tenant);
  return t(ok ? 'integrations.connected' : 'integrations.not_yet', { app: name }, lang);
}

/** WhatsApp: "sudah"/"done" after a sign-in link. Resolves to true when it was such a reply. */
async function handleTextReply(platform, ids, text) {
  const word = String(text || '').trim().toLowerCase().replace(/[.!]+$/, '');
  if (!DONE_WORDS.has(word)) return false;
  const now = Date.now();
  const key = (Array.isArray(ids) ? ids : [ids]).filter(Boolean).map((id) => `${platform}|${id}`).find((k) => pendingChecks.get(k)?.expiresAt > now);
  if (!key) return false;
  const check = pendingChecks.get(key);
  const reply = await checkConnected(check.slug, check.name, check.tenant, check.lang);
  if (reply.startsWith('✅')) for (const [k, v] of pendingChecks) if (v === check) pendingChecks.delete(k);
  await safeSend(platform, check.to || key.split('|')[1], reply);
  return true;
}

// ---------- buttons ----------

messenger.onChoice('int', async ({ platform, userId, data, handle, to }) => {
  const [, action, arg, ...rest] = String(data).split(':');
  const { getUserLanguage } = require('../../services/languageService');
  const lang = await getUserLanguage(userId, platform).catch(() => 'en');
  const access = swy.canUse(platform, userId);
  if (!access.ok) return { toast: t(access.reason === 'disabled' ? 'integrations.disabled' : 'integrations.not_available', {}, lang) };
  const tenant = swy.tenantFor(platform, userId);

  if (action === 'pg') {
    const query = rest.join(':');
    const view = await renderList(platform, tenant, query, parseInt(arg, 10) || 1, lang);
    await messenger.update(platform, handle, to, view.text, pageChoices(view.page, view.pages, query, lang));
    return {};
  }
  const app = swy.enabledApps().find((a) => a.slug === arg);
  if (!app) return { toast: t('integrations.unknown_app', { app: arg }, lang) };
  if (action === 'con') {
    await messenger.update(platform, handle, to, fmt(platform).p(t('integrations.chosen_app', { app: app.name }, lang)));
    // Telegram: a group chat id differs from the user id. Discord/Slack: always send the link by DM.
    const isGroup = platform === 'telegram' ? String(to) !== String(userId) : true;
    const r = await startConnect(app, [String(userId)], platform, { chatId: to, isGroup }, lang);
    if (r.text) await safeSend(platform, to, r.text);
    return {};
  }
  if (action === 'chk') {
    const reply = await checkConnected(app.slug, app.name, tenant, lang);
    await safeSend(platform, to, reply);
    return { toast: reply };
  }
  return {};
});

// ---------- admin ----------

async function adminCommand(sub, args, userId, platform, lang) {
  const { b, p } = fmt(platform);
  if (!isAdmin(userId, platform)) return t('integrations.admin_only', {}, lang);
  if (sub === 'users') {
    const list = swy.listTenants();
    const head = b(t('integrations.users_title', { used: list.length, max: swy.accessMode() === 'users' ? swy.maxUsers() : '-' }, lang));
    if (!list.length) return `${head}\n\n${p(t('integrations.users_none', {}, lang))}`;
    const rows = list.map((u) => p(`• ${u.tenant}${u.name ? ` (${u.name})` : ''}: ${(u.apps || []).join(', ') || '-'} · ${String(u.lastUsed || '').slice(0, 10)}`));
    return [head, '', ...rows, '', p(t('integrations.users_remove_hint', {}, lang))].join('\n');
  }
  const tenant = args[0];
  if (!tenant) return t('integrations.remove_usage', {}, lang);
  const r = await swy.removeTenant(tenant);
  return r.ok ? t('integrations.removed', { tenant }, lang) : t('integrations.remove_failed', { tenant, error: r.errors.join('; ') }, lang);
}

/**
 * Text returned to a handler: the Telegram handler escapes HTML itself (keeping <b>), so undo our
 * own escaping there, else "<app>" shows up as "&lt;app&gt;". Messages we send ourselves stay escaped.
 */
function forHandler(platform, text) {
  if (platform !== 'telegram' || typeof text !== 'string') return text;
  return text.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
}

async function handleIntegrationsCommand(command, args = [], userId = '', platform = 'telegram', context = {}) {
  return forHandler(platform, await runIntegrationsCommand(command, args, userId, platform, context));
}

async function runIntegrationsCommand(command, args = [], userId = '', platform = 'telegram', context = {}) {
  const lang = context.lang || 'en';
  const cmd = String(command || '').toLowerCase();
  const who = mainId(platform, userId, context);
  const access = swy.canUse(platform, who);
  if (!access.ok) return t(access.reason === 'disabled' ? 'integrations.disabled' : 'integrations.not_available', {}, lang);

  try {
    if (cmd === '/connect' || cmd === '/hubungkan') return await connectApp(args, userId, platform, context, lang);
    if (cmd === '/disconnect' || cmd === '/putuskan') return await disconnectApp(args, userId, platform, context, lang);
    const sub = String(args[0] || '').toLowerCase();
    if (sub === 'users' || sub === 'pengguna') return await adminCommand('users', [], who, platform, lang);
    if (sub === 'remove' || sub === 'hapus') return await adminCommand('remove', args.slice(1), who, platform, lang);
    return await listApps(args, userId, platform, context, lang);
  } catch (err) {
    console.error('[integrations] command failed:', err.message);
    return t('integrations.error', { error: err.message }, lang);
  }
}

function _reset() {
  pendingChecks.clear();
}

module.exports = { handleIntegrationsCommand, handleTextReply, isGroupChat, dmTarget, idsOf, sendPrivate, notifyPlatformAdmins, _reset };
