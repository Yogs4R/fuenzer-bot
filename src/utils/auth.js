const { stripWrappingQuotes } = require('./textFormatter');

function parseCommaSeparatedList(value) {
  return stripWrappingQuotes(value)
    .split(/[\s,;|]+/)
    .map((item) => stripWrappingQuotes(item))
    .filter(Boolean);
}

function normalizeWhatsAppUserId(userId) {
  return stripWrappingQuotes(userId)
    .split('@')[0]
    .split(':')[0]
    .replace(/[^\d]/g, '');
}

function normalizeTelegramUserId(userId) {
  return stripWrappingQuotes(userId).replace(/[^\d-]/g, '');
}

function isAdmin(userId, platform) {
  const platformName = String(platform || '').toLowerCase();

  if (platformName === 'whatsapp') {
    const adminNumbers = parseCommaSeparatedList(process.env.ADMIN_WA_NUMBERS)
      .map((adminNumber) => normalizeWhatsAppUserId(adminNumber));
    const normalizedUserId = normalizeWhatsAppUserId(userId);
    return adminNumbers.includes(normalizedUserId);
  }

  if (platformName === 'telegram') {
    const adminIds = parseCommaSeparatedList(process.env.ADMIN_TELE_IDS)
      .map((adminId) => normalizeTelegramUserId(adminId));
    const normalizedUserId = normalizeTelegramUserId(userId);
    return adminIds.includes(normalizedUserId);
  }

  if (platformName === 'discord') {
    const adminIds = parseCommaSeparatedList(process.env.ADMIN_DISCORD_IDS);
    const cleanUserId = stripWrappingQuotes(userId);
    return adminIds.includes(cleanUserId);
  }

  if (platformName === 'slack') {
    const adminIds = parseCommaSeparatedList(process.env.ADMIN_SLACK_IDS);
    const cleanUserId = stripWrappingQuotes(userId);
    return adminIds.includes(cleanUserId);
  }

  return false;
}

const ADMIN_ENV = { whatsapp: 'ADMIN_WA_NUMBERS', telegram: 'ADMIN_TELE_IDS', discord: 'ADMIN_DISCORD_IDS', slack: 'ADMIN_SLACK_IDS' };

/** Admin ids configured for one platform (raw form; WhatsApp numbers are digits only). */
function adminIds(platform) {
  const name = String(platform || '').toLowerCase();
  const list = parseCommaSeparatedList(process.env[ADMIN_ENV[name]] || '');
  if (name === 'whatsapp') return list.map(normalizeWhatsAppUserId).filter(Boolean);
  if (name === 'telegram') return list.map(normalizeTelegramUserId).filter(Boolean);
  return list;
}

module.exports = {
  isAdmin,
  adminIds
};