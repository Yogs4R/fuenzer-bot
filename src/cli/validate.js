// Input validators for the wizard. Each returns an error message, or undefined when valid
// (the shape @clack/prompts expects from `validate`).
const crypto = require('crypto');

const TELEGRAM_TOKEN_RE = /^\d{5,}:[A-Za-z0-9_-]{30,}$/;

function telegramToken(v) {
  return TELEGRAM_TOKEN_RE.test(String(v || '').trim())
    ? undefined
    : 'Looks wrong: a BotFather token looks like 123456789:AA… (digits, colon, 30+ characters).';
}

function slackBotToken(v) {
  return /^xoxb-[A-Za-z0-9-]+$/.test(String(v || '').trim()) ? undefined : 'A Slack bot token starts with xoxb-.';
}

function slackAppToken(v) {
  return /^xapp-[A-Za-z0-9-]+$/.test(String(v || '').trim())
    ? undefined
    : 'A Slack app-level token (Socket Mode) starts with xapp-.';
}

/** Phone number in international format, digits only (6281234567890). Empty allowed. */
function phone(v) {
  const s = String(v || '').trim();
  if (!s) return undefined;
  return /^\d{8,15}$/.test(s) ? undefined : 'Digits only, with the country code and no +, e.g. 6281234567890.';
}

/** Normalise "+62 812-3456" style input to digits. */
function normalizePhone(v) {
  return String(v || '').replace(/[^\d]/g, '');
}

/** Comma-separated list of IDs; `digits` requires numeric IDs. Empty allowed. */
function idList(v, { digits = false } = {}) {
  const items = String(v || '')
    .split(/[\s,;]+/)
    .filter(Boolean);
  if (digits && items.some((x) => !/^-?\d+$/.test(x))) return 'Numbers only, separated by commas.';
  return undefined;
}

function normalizeIdList(v) {
  return String(v || '')
    .split(/[\s,;]+/)
    .filter(Boolean)
    .join(',');
}

function port(v) {
  const n = Number(String(v || '').trim());
  return Number.isInteger(n) && n >= 1 && n <= 65535 ? undefined : 'A port number from 1 to 65535.';
}

function httpUrl(v) {
  try {
    const u = new URL(String(v || '').trim());
    return u.protocol === 'https:' || u.protocol === 'http:' ? undefined : 'Must start with https://';
  } catch {
    return 'Not a valid URL (e.g. https://abcd1234.supabase.co).';
  }
}

/** Random secret as hex (32 bytes → 64 hex chars, the format ENCRYPTION_KEY prefers). */
function generateSecret(bytes = 32) {
  return crypto.randomBytes(bytes).toString('hex');
}

/** Whether ENCRYPTION_KEY is a full-strength 32-byte key (64 hex or base64), not a passphrase. */
function strongEncryptionKey(v) {
  const s = String(v || '').trim();
  if (/^[0-9a-fA-F]{64}$/.test(s)) return true;
  if (/^[A-Za-z0-9+/=]{43,44}$/.test(s)) return Buffer.from(s, 'base64').length === 32;
  return false;
}

/** Values copied from .env.example that were never filled in. */
function isPlaceholder(v) {
  const s = String(v || '').trim();
  return !s || /^YOUR_/i.test(s) || /your[-_]/i.test(s) || /^https:\/\/your-project-ref/.test(s);
}

/** postgresql://user:password@host:port/db (Supabase → Connect → Session pooler). */
function postgresUrl(v) {
  let u;
  try {
    u = new URL(String(v || '').trim());
  } catch {
    return 'Not a valid URL (postgresql://user:password@host:5432/postgres).';
  }
  if (u.protocol !== 'postgresql:' && u.protocol !== 'postgres:') return 'Must start with postgresql://';
  if (!u.hostname) return 'The URL has no host.';
  if (!u.password) return 'The URL has no password (replace [YOUR-PASSWORD] with the database password).';
  if (/\[.*\]/.test(decodeURIComponent(u.password))) return 'Replace [YOUR-PASSWORD] with the database password.';
  return undefined;
}

/** Cron expression for MONITOR_CRON (5 fields, or 6 with seconds first). */
function cronExpression(v) {
  const { isValidCron } = require('../services/monitorAlertService');
  return isValidCron(v) ? undefined : 'Not a cron expression. Examples: 0 6 * * * (daily 06:00), */5 * * * * (every 5 minutes).';
}

/** IANA time zone for MONITOR_TZ. */
function timeZone(v) {
  const { isValidTimeZone } = require('../services/monitorAlertService');
  return isValidTimeZone(v) ? undefined : 'Not a known time zone. Examples: Asia/Jakarta, Asia/Makassar, UTC.';
}

module.exports = {
  cronExpression,
  timeZone,
  telegramToken,
  postgresUrl,
  slackBotToken,
  slackAppToken,
  phone,
  normalizePhone,
  idList,
  normalizeIdList,
  port,
  httpUrl,
  generateSecret,
  strongEncryptionKey,
  isPlaceholder,
};
