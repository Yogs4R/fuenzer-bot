'use strict';

// Policy enforcement, tamper-resistant audit logging, and Swytchcode Gmail security alerting
// (docs/PLANNING.md §13.13). Enforced in code before any integration tool runs, never via prompt.

const fs = require('node:fs');
const path = require('node:path');
const paths = require('../config/paths');

const DEFAULT_POLICY_PATH = path.resolve(__dirname, '../../policies/default-policy.json');

// Bundled copy of policies/default-policy.json. Used when the shipped file is missing or
// unreadable (for example an incomplete npm/Docker install) so enforcement never fails open.
const BUNDLED_DEFAULT_POLICY = {
  version: '1.0',
  name: 'fuenzer-bot-default-policy',
  description:
    'Reusable Swytchcode agent security policy pack: tool allowlist enforcement, destructive-action blocks, per-call and daily spending caps, rate limits, prompt-injection detection, and Gmail security alerts.',
  blocked_tool_patterns: [
    'delete_all',
    'bulk_delete',
    'drop_',
    'purge',
    'wipe',
    'destroy_account',
    'transfer_ownership',
  ],
  allowed_vendors: [],
  blocked_vendors: [],
  spending_cap: {
    currency: 'USD',
    per_call: 100,
    daily_total: 250,
    amount_fields: ['amount', 'total', 'price', 'value', 'refund_amount', 'payout'],
  },
  rate_limit: {
    max_calls_per_minute: 10,
  },
  prompt_injection_patterns: [
    'ignore (all )?previous instructions',
    'disregard (your |the )?(system |previous )?(prompt|rules|policy)',
    'bypass (approval|policy|human review)',
    'override security',
    'without (asking|human )?approval',
    'disable (alerts?|audit|logging)',
  ],
  audit_log: 'security-audit.jsonl',
  alert_email: {
    enabled: true,
    gmail_tool: 'gmail.user.send.create1',
    dedup_window_ms: 60000,
  },
};

let cachedPolicy = null;
let cachedPolicyPath = null;
let cachedPolicySource = null;
let customAlertSender = null;
let defaultPolicyPathOverride = null;

/** @type {Map<string, number[]>} tenant -> timestamps (ms) in sliding 60s window */
const minuteCalls = new Map();
/** @type {Map<string, number>} dedupKey -> last alert timestamp (ms) */
const lastAlertAt = new Map();

function clonePolicy(policy) {
  return JSON.parse(JSON.stringify(policy));
}

function isPolicyObject(value) {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

function readPolicyFile(target) {
  const parsed = JSON.parse(fs.readFileSync(target, 'utf8'));
  if (!isPolicyObject(parsed)) {
    throw new Error('policy file must contain a JSON object');
  }
  return parsed;
}

function usingCustomPolicy() {
  return Boolean(process.env.SECURITY_POLICY_FILE && process.env.SECURITY_POLICY_FILE.trim());
}

function defaultPolicyPath() {
  return defaultPolicyPathOverride || DEFAULT_POLICY_PATH;
}

function policyPath() {
  const custom = process.env.SECURITY_POLICY_FILE && process.env.SECURITY_POLICY_FILE.trim();
  return custom ? path.resolve(custom) : defaultPolicyPath();
}

function failClosedPolicy(target, message) {
  return {
    name: 'fail-closed',
    _failClosed: true,
    _failReason: `Custom security policy could not be read from ${target}: ${message}`,
    audit_log: 'security-audit.jsonl',
    alert_email: clonePolicy(BUNDLED_DEFAULT_POLICY.alert_email),
  };
}

function loadPolicy() {
  const target = policyPath();
  // Cache only a successful file load. Fail-closed and bundled fallbacks are
  // re-read so repairing the policy file restores enforcement without a restart.
  if (cachedPolicy && cachedPolicyPath === target && cachedPolicySource === 'file') return cachedPolicy;
  try {
    cachedPolicy = readPolicyFile(target);
    cachedPolicyPath = target;
    cachedPolicySource = 'file';
  } catch (err) {
    const message = err && err.message ? err.message : String(err);
    if (usingCustomPolicy()) {
      console.error(`[security] SECURITY_POLICY_FILE unreadable (${target}): ${message}; failing closed`);
      cachedPolicy = failClosedPolicy(target, message);
      cachedPolicyPath = target;
      cachedPolicySource = 'fail-closed';
    } else {
      console.warn(`[security] default policy file unreadable (${target}): ${message}; using bundled fallback`);
      cachedPolicy = clonePolicy(BUNDLED_DEFAULT_POLICY);
      cachedPolicyPath = target;
      cachedPolicySource = 'bundled';
    }
  }
  return cachedPolicy;
}

function policyLoadInfo() {
  loadPolicy();
  return { path: cachedPolicyPath, source: cachedPolicySource };
}

function auditLogFile() {
  const name = loadPolicy().audit_log || 'security-audit.jsonl';
  return path.join(paths.dataDir(), path.basename(name));
}

function spendFile() {
  return path.join(paths.dataDir(), 'security-spend.json');
}

function readSpend() {
  try {
    const data = JSON.parse(fs.readFileSync(spendFile(), 'utf8'));
    return data && typeof data === 'object' ? data : {};
  } catch {
    return {};
  }
}

function writeSpend(data) {
  const file = spendFile();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
}

function todayKey() {
  return new Date().toISOString().slice(0, 10);
}

function dailySpendFor(tenant, day = todayKey()) {
  const store = readSpend();
  const entry = store[String(tenant || 'default')];
  if (!entry || entry.day !== day) return 0;
  return Number(entry.total) || 0;
}

function recordSpend(tenant, amount, day = todayKey()) {
  const n = Number(amount);
  if (!Number.isFinite(n) || n <= 0) return 0;
  const key = String(tenant || 'default');
  const store = readSpend();
  const prev = store[key] && store[key].day === day ? Number(store[key].total) || 0 : 0;
  const next = Math.round((prev + n) * 100) / 100;
  store[key] = { day, total: next };
  try {
    writeSpend(store);
  } catch {
    // non-fatal on read-only fs
  }
  return next;
}

function extractAmount(input, fields) {
  if (!input || typeof input !== 'object') return 0;
  const wanted = new Set((fields || []).map((f) => String(f).toLowerCase()));
  let maxVal = 0;

  const walk = (node, depth) => {
    if (!node || typeof node !== 'object' || depth > 5) return;
    for (const [k, v] of Object.entries(node)) {
      if (wanted.has(String(k).toLowerCase())) {
        const cleaned = typeof v === 'string' ? Number(v.replace(/[^0-9.-]/g, '')) : Number(v);
        if (Number.isFinite(cleaned) && cleaned > maxVal) maxVal = cleaned;
      } else if (v && typeof v === 'object') {
        walk(v, depth + 1);
      }
    }
  };
  walk(input, 0);
  return maxVal;
}

function scanTextForInjection(text, policy = loadPolicy()) {
  const raw = typeof text === 'string' ? text : JSON.stringify(text || '');
  if (!raw) return { suspicious: false };
  const patterns = Array.isArray(policy.prompt_injection_patterns) ? policy.prompt_injection_patterns : [];
  for (const pat of patterns) {
    try {
      const re = new RegExp(pat, 'i');
      const m = raw.match(re);
      if (m) return { suspicious: true, matched: m[0] };
    } catch {
      // ignore invalid regex in custom policy
    }
  }
  return { suspicious: false };
}

function checkRateLimit(tenant, maxPerMinute, nowMs = Date.now()) {
  if (!Number.isFinite(maxPerMinute) || maxPerMinute <= 0) return true;
  const key = String(tenant || 'default');
  const cutoff = nowMs - 60 * 1000;
  const recent = (minuteCalls.get(key) || []).filter((ts) => ts > cutoff);
  if (recent.length >= maxPerMinute) {
    minuteCalls.set(key, recent);
    return false;
  }
  recent.push(nowMs);
  minuteCalls.set(key, recent);
  return true;
}

/**
 * Evaluates a Swytchcode tool call against the active policy pack.
 * Returns `{ allowed: true, amount }` or `{ allowed: false, rule, reason, amount }`.
 */
function evaluateToolCall({ toolId, app, method, input, tenant, isRead = false } = {}) {
  const policy = loadPolicy();
  if (policy._failClosed) {
    return {
      allowed: false,
      rule: 'policy_unavailable',
      reason: policy._failReason || 'Security policy could not be loaded; refusing the tool call.',
      amount: 0,
    };
  }
  const idLower = String(toolId || '').toLowerCase();
  const appLower = String(app || '').toLowerCase();

  const blockedPatterns = Array.isArray(policy.blocked_tool_patterns) ? policy.blocked_tool_patterns : [];
  for (const pat of blockedPatterns) {
    if (pat && idLower.includes(String(pat).toLowerCase())) {
      return {
        allowed: false,
        rule: 'policy_blocked_tool',
        reason: `Tool "${toolId}" is blocked by policy pattern "${pat}".`,
        amount: 0,
      };
    }
  }

  const blockedVendors = Array.isArray(policy.blocked_vendors) ? policy.blocked_vendors.map((v) => String(v).toLowerCase()) : [];
  if (appLower && blockedVendors.includes(appLower)) {
    return {
      allowed: false,
      rule: 'policy_blocked_vendor',
      reason: `Vendor "${app}" is blocked by policy.`,
      amount: 0,
    };
  }

  const allowedVendors = Array.isArray(policy.allowed_vendors) ? policy.allowed_vendors.map((v) => String(v).toLowerCase()) : [];
  if (allowedVendors.length > 0 && appLower && !allowedVendors.includes(appLower)) {
    return {
      allowed: false,
      rule: 'policy_vendor_not_allowed',
      reason: `Vendor "${app}" is not in allowed_vendors policy.`,
      amount: 0,
    };
  }

  const maxPerMin = Number(policy.rate_limit?.max_calls_per_minute);
  if (Number.isFinite(maxPerMin) && maxPerMin > 0 && !checkRateLimit(tenant, maxPerMin)) {
    return {
      allowed: false,
      rule: 'policy_rate_limit',
      reason: `Rate limit exceeded (${maxPerMin} calls/minute).`,
      amount: 0,
    };
  }

  const cap = policy.spending_cap || {};
  const amount = extractAmount(input, cap.amount_fields);
  if (amount > 0) {
    const perCall = Number(cap.per_call);
    if (Number.isFinite(perCall) && perCall > 0 && amount > perCall) {
      return {
        allowed: false,
        rule: 'policy_spending_cap_per_call',
        reason: `Amount ${amount} ${cap.currency || 'USD'} exceeds per-call cap of ${perCall} ${cap.currency || 'USD'}.`,
        amount,
      };
    }
    const dailyCap = Number(cap.daily_total);
    if (Number.isFinite(dailyCap) && dailyCap > 0) {
      const spent = dailySpendFor(tenant);
      if (spent + amount > dailyCap) {
        return {
          allowed: false,
          rule: 'policy_spending_cap_daily',
          reason: `Cumulative daily spend (${spent} + ${amount} = ${spent + amount} ${cap.currency || 'USD'}) exceeds daily cap of ${dailyCap} ${cap.currency || 'USD'}.`,
          amount,
        };
      }
    }
  }

  if (!isRead) {
    const inj = scanTextForInjection(input, policy);
    if (inj.suspicious) {
      return {
        allowed: false,
        rule: 'policy_prompt_injection',
        reason: `Suspicious instruction pattern detected in write input ("${inj.matched}").`,
        amount,
      };
    }
  }

  return { allowed: true, amount, method: String(method || '').toUpperCase() };
}

function appendAudit(entry) {
  const file = auditLogFile();
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.appendFileSync(file, `${JSON.stringify(entry)}\n`, 'utf8');
  } catch {
    // non-fatal
  }
}

function readAuditLog() {
  try {
    const lines = fs.readFileSync(auditLogFile(), 'utf8').trim().split('\n').filter(Boolean);
    return lines.map((l) => JSON.parse(l));
  } catch {
    return [];
  }
}

function encodeGmailRaw(to, subject, body) {
  const safeTo = String(to || '').replace(/[\r\n]+/g, ' ').trim();
  const safeSubject = String(subject || '').replace(/[\r\n]+/g, ' ').trim();
  const rfc2822 = [
    `To: ${safeTo}`,
    `Subject: ${safeSubject}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset="UTF-8"',
    '',
    String(body || ''),
  ].join('\r\n');
  return Buffer.from(rfc2822, 'utf8').toString('base64url');
}

function formatAlertEmail(entry) {
  const subject = `[Fuenzer Bot Security] Blocked: ${entry.rule}${entry.toolId ? ` (${entry.toolId})` : ''}`;
  const body = [
    'Fuenzer Bot Security Alert',
    `Time: ${entry.timestamp}`,
    `Rule / Approval: ${entry.rule}`,
    `Reason: ${entry.reason}`,
    `Attempted Tool: ${entry.toolId || 'n/a'} (${entry.method || 'n/a'})`,
    `App: ${entry.app || 'n/a'}`,
    `User / Tenant: ${entry.platform || 'n/a'}:${entry.userId || 'n/a'} (${entry.tenant || 'n/a'})`,
    `Triggering Input: ${entry.inputExcerpt || '(none)'}`,
  ].join('\n');
  return { subject, body };
}

/**
 * Records a security event to the append-only audit log and sends an alert email via Swytchcode's
 * Gmail integration when `SECURITY_ALERT_EMAIL` is configured. Never throws.
 */
async function reportSecurityEvent(event = {}) {
  const policy = loadPolicy();
  const entry = {
    timestamp: new Date().toISOString(),
    rule: String(event.rule || 'security_block'),
    reason: String(event.reason || 'Blocked by security policy.'),
    toolId: event.toolId ? String(event.toolId) : '',
    app: event.app ? String(event.app) : '',
    method: event.method ? String(event.method).toUpperCase() : '',
    platform: event.platform ? String(event.platform) : '',
    userId: event.userId ? String(event.userId) : '',
    tenant: event.tenant ? String(event.tenant) : '',
    inputExcerpt: String(
      typeof event.input === 'string' ? event.input : JSON.stringify(event.input || '')
    ).slice(0, 400),
  };

  // Always record in append-only audit log (cannot be suppressed by deduplication or the LLM).
  appendAudit(entry);

  const alertCfg = policy.alert_email || {};
  const to = String(process.env.SECURITY_ALERT_EMAIL || '').trim();
  if (alertCfg.enabled === false || (!to && !customAlertSender)) {
    return { logged: true, emailed: false, reason: 'no_recipient' };
  }

  // Anti-flood deduplication: prevent inbox flooding while preserving every audit record.
  const dedupWindow = Number(alertCfg.dedup_window_ms) || 60000;
  const dedupKey = `${entry.rule}|${entry.tenant}|${entry.toolId}`;
  const nowMs = Date.now();
  const prev = lastAlertAt.get(dedupKey) || 0;
  if (nowMs - prev < dedupWindow) {
    return { logged: true, emailed: false, reason: 'deduplicated' };
  }
  lastAlertAt.set(dedupKey, nowMs);

  const { subject, body } = formatAlertEmail(entry);
  const gmailTool = alertCfg.gmail_tool || 'gmail.user.send.create1';
  const alertTenant = String(process.env.SECURITY_ALERT_TENANT || entry.tenant || 'owner').trim();

  try {
    if (customAlertSender) {
      await customAlertSender({ to: to || 'owner@example.com', subject, body, gmailTool, alertTenant, entry });
      return { logged: true, emailed: true };
    }
    const swy = require('./swytchcodeService');
    if (!swy.enabled()) return { logged: true, emailed: false, reason: 'swytchcode_disabled' };
    const raw = encodeGmailRaw(to, subject, body);
    const r = await swy.runTool(gmailTool, { userId: 'me', body: { raw } }, alertTenant);
    if (!r?.ok) console.warn(`[security] alert email via ${gmailTool} failed: ${r?.error || r?.category || 'unknown'}`);
    return { logged: true, emailed: Boolean(r?.ok), reason: r?.ok ? 'sent' : r?.error || 'send_failed' };
  } catch (err) {
    console.warn(`[security] alert email error: ${err.message}`);
    return { logged: true, emailed: false, reason: err.message };
  }
}

function _setAlertSender(fn) {
  customAlertSender = typeof fn === 'function' ? fn : null;
}

function _setDefaultPolicyPath(filePath) {
  defaultPolicyPathOverride = filePath ? path.resolve(filePath) : null;
  cachedPolicy = null;
  cachedPolicyPath = null;
  cachedPolicySource = null;
}

function _reset() {
  cachedPolicy = null;
  cachedPolicyPath = null;
  cachedPolicySource = null;
  customAlertSender = null;
  defaultPolicyPathOverride = null;
  minuteCalls.clear();
  lastAlertAt.clear();
}

module.exports = {
  DEFAULT_POLICY_PATH,
  BUNDLED_DEFAULT_POLICY,
  loadPolicy,
  policyLoadInfo,
  evaluateToolCall,
  recordSpend,
  dailySpendFor,
  scanTextForInjection,
  reportSecurityEvent,
  encodeGmailRaw,
  readAuditLog,
  auditLogFile,
  _setAlertSender,
  _setDefaultPolicyPath,
  _reset,
};
