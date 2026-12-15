// App integrations through Swytchcode (PLANNING §13.6–13.7).
// /integrations [page|word] (/integrasi), /connect <app> (/hubungkan), /disconnect <app> (/putuskan),
// admin: /integrations users | /integrations remove <tenant>.
const swy = require('../../services/swytchcodeService');
const messenger = require('../../services/messengerService');
const { isAdmin } = require('../../utils/auth');
const { t } = require('../../utils/i18n');

const PAGE_SIZE = 10;

/** True when the command came from a group or channel (links and results then go to DM). */
function isGroupChat(platform, userId, context = {}) {
  if (typeof context.isGroup === 'boolean') return context.isGroup;
  const chatId = String(context.chatId || '');
  if (platform === 'whatsapp') return chatId.endsWith('@g.us');
  if (platform === 'telegram') return Boolean(chatId) && chatId !== String(userId);
  return false;
}

/** Where to send private messages: the user's DM. WhatsApp groups: not supported (ask in a private chat). */
function dmTarget(platform, userId, context = {}) {
  if (platform === 'whatsapp') return isGroupChat(platform, userId, context) ? null : String(context.chatId || userId);
  return String(userId);
}

function fmt(platform) {
  const b = (s) => (platform === 'telegram' ? `<b>${messenger.escapeHtml(s)}</b>` : platform === 'discord' ? `**${s}**` : `*${s}*`);
  const p = (s) => (platform === 'telegram' ? messenger.escapeHtml(s) : String(s));
  return { b, p };
}

async function sendPrivate(platform, userId, context, text) {
  const to = dmTarget(platform, userId, context);
  if (!to) return false;
  if (messenger.has(platform)) {
    try {
      await messenger.send(platform, to, text);
      return true;
    } catch (err) {
      console.warn(`[integrations] DM to ${platform}:${userId} failed: ${err.message}`);
      return false;
    }
  }
  if (typeof context.sendToUser === 'function') {
    try {
      await context.sendToUser(to, text);
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

async function listApps(args, userId, platform, context, lang) {
  const { b, p } = fmt(platform);
  const apps = swy.enabledApps();
  if (!apps.length) return t('integrations.none_enabled', {}, lang);

  const tenant = swy.tenantFor(platform, userId);
  const status = await swy.connectedProviders(tenant);
  const connected = new Set(status.providers);

  let page = 1;
  let filtered = apps;
  const arg = args.join(' ').trim();
  if (/^\d+$/.test(arg)) page = Math.max(1, parseInt(arg, 10));
  else if (arg) {
    const q = arg.toLowerCase();
    filtered = apps.filter((a) => a.name.toLowerCase().includes(q) || a.slug.includes(q));
    if (!filtered.length) return t('integrations.no_match', { query: arg }, lang);
  }
  filtered = [...filtered].sort((a, b2) => Number(connected.has(b2.slug)) - Number(connected.has(a.slug)) || a.name.localeCompare(b2.name));
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  page = Math.min(page, pages);
  const rows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map((a) => `${connected.has(a.slug) ? '✅' : '❌'} ${p(a.name)} (${a.tools} ${t('integrations.tools', {}, lang)})`);

  const lines = [b(t('integrations.title', {}, lang)), '', ...rows, ''];
  lines.push(p(t('integrations.footer', { total: apps.length, page, pages }, lang)));
  if (page < pages) lines.push(p(t('integrations.more', { next: page + 1 }, lang)));
  lines.push(p(t('integrations.how_connect', {}, lang)));
  if (!status.ok) lines.push(p(t('integrations.status_unknown', {}, lang)));
  return lines.join('\n');
}

async function connectApp(args, userId, platform, context, lang) {
  const { b, p } = fmt(platform);
  const app = swy.findApp(args.join(' '));
  if (!args.length) return t('integrations.connect_usage', {}, lang);
  if (!app) return t('integrations.unknown_app', { app: args.join(' ') }, lang);
  const group = isGroupChat(platform, userId, context);
  if (group && !dmTarget(platform, userId, context)) return t('integrations.private_only', {}, lang);

  const tenant = swy.tenantFor(platform, userId);
  const r = await swy.connect(app.slug, tenant, { platform, userId, name: context.senderName });
  if (!r.ok && r.reason === 'full') {
    if (swy.shouldNotifyFull() && typeof context.notifyAdmins === 'function') {
      context.notifyAdmins(t('integrations.full_admin', { max: swy.maxUsers() }, 'en')).catch(() => {});
    }
    console.warn(`[integrations] user limit reached (${swy.maxUsers()}), ${platform}:${userId} asked to connect ${app.slug}`);
    return t('integrations.full', { used: r.used ?? swy.maxUsers(), max: swy.maxUsers() }, lang);
  }
  if (!r.ok) return t('integrations.connect_failed', { app: app.name, error: r.error?.error || '' }, lang);

  const text = [
    b(t('integrations.connect_title', { app: app.name }, lang)),
    '',
    p(t('integrations.connect_body', {}, lang)),
    platform === 'telegram' ? `<a href="${messenger.escapeHtml(r.url)}">${messenger.escapeHtml(t('integrations.connect_link', { app: app.name }, lang))}</a>` : r.url,
    '',
    p(t('integrations.connect_after', {}, lang)),
  ].join('\n');

  if (!group) return text;
  return (await sendPrivate(platform, userId, context, text)) ? t('approval.sent_to_dm', {}, lang) : t('approval.dm_failed', {}, lang);
}

async function disconnectApp(args, userId, platform, context, lang) {
  if (!args.length) return t('integrations.disconnect_usage', {}, lang);
  const app = swy.findApp(args.join(' '));
  if (!app) return t('integrations.unknown_app', { app: args.join(' ') }, lang);
  const r = await swy.disconnect(app.slug, swy.tenantFor(platform, userId));
  return r.ok ? t('integrations.disconnected', { app: app.name }, lang) : t('integrations.disconnect_failed', { app: app.name, error: r.error?.error || '' }, lang);
}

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

async function handleIntegrationsCommand(command, args = [], userId = '', platform = 'telegram', context = {}) {
  const lang = context.lang || 'en';
  const cmd = String(command || '').toLowerCase();
  const access = swy.canUse(platform, userId);
  if (!access.ok) return t(access.reason === 'disabled' ? 'integrations.disabled' : 'integrations.not_available', {}, lang);

  try {
    if (cmd === '/connect' || cmd === '/hubungkan') return await connectApp(args, userId, platform, context, lang);
    if (cmd === '/disconnect' || cmd === '/putuskan') return await disconnectApp(args, userId, platform, context, lang);
    const sub = String(args[0] || '').toLowerCase();
    if (sub === 'users' || sub === 'pengguna') return await adminCommand('users', [], userId, platform, lang);
    if (sub === 'remove' || sub === 'hapus') return await adminCommand('remove', args.slice(1), userId, platform, lang);
    return await listApps(args, userId, platform, context, lang);
  } catch (err) {
    console.error('[integrations] command failed:', err.message);
    return t('integrations.error', { error: err.message }, lang);
  }
}

module.exports = { handleIntegrationsCommand, isGroupChat, dmTarget, sendPrivate };
