// App integrations through Swytchcode (PLANNING §13.5–13.9a).
//
// We run the `swytchcode` CLI ourselves with an async spawn: the official runtime SDK wraps the
// same CLI with spawnSync, which would block the bot's event loop. The CLI is a static binary
// from the pinned npm package `swytchcode` (override with SWYTCHCODE_BIN). Every call runs with
// the project folder (paths.swytchcode()) as cwd; tooling.json there lists the enabled tools.
//
// Nothing here throws at require time; a missing token or binary shows up as { ok: false }.

const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const paths = require('../config/paths');
const { isAdmin } = require('../utils/auth');

const CLI_TIMEOUT_MS = 60 * 1000;
const RESULT_LIMIT = 6000;
// Only these run without approval (AGENTS.md); anything else, OPTIONS included, asks first.
const READ_METHODS = new Set(['GET', 'HEAD']);
const PLATFORM_PREFIX = { telegram: 'tg', whatsapp: 'wa', discord: 'dc', slack: 'sl' };

// ---------- settings ----------

function enabled() {
  return Boolean(process.env.SWYTCHCODE_TOKEN && process.env.SWYTCHCODE_TOKEN.trim());
}

function accessMode() {
  return String(process.env.SWYTCHCODE_ACCESS || 'admin').trim().toLowerCase() === 'users' ? 'users' : 'admin';
}

function intEnv(name, fallback) {
  const n = parseInt(process.env[name], 10);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

const maxUsers = () => intEnv('SWYTCHCODE_MAX_USERS', 10);
const dailyLimit = () => intEnv('SWYTCHCODE_USER_DAILY_LIMIT', 20);

function binPath() {
  const custom = process.env.SWYTCHCODE_BIN && process.env.SWYTCHCODE_BIN.trim();
  if (custom) return custom;
  // The npm package `swytchcode` ships the native binary in a per-platform optional
  // dependency (swytchcode-cli-<platform>-<arch>); run it directly, not the JS shim.
  const binName = process.platform === 'win32' ? 'swytchcode.exe' : 'swytchcode';
  try {
    return require.resolve(`swytchcode-cli-${process.platform}-${process.arch}/bin/${binName}`);
  } catch {
    // not installed: fall back to PATH
  }
  return 'swytchcode';
}

// ---------- CLI ----------

/**
 * Runs the CLI. Resolves to { code, stdout, stderr, json, error } and never rejects.
 * `error` is the parsed JSON error from stderr ({ error, category, ... }) when there is one.
 */
function runCli(args, { input, timeoutMs = CLI_TIMEOUT_MS, cwd, env } = {}) {
  return new Promise((resolve) => {
    const dir = cwd || paths.swytchcode();
    try {
      fs.mkdirSync(dir, { recursive: true });
    } catch {
      // reported by spawn below
    }
    let child;
    try {
      child = spawn(binPath(), args, { cwd: dir, env: env ? { ...process.env, ...env } : process.env, stdio: ['pipe', 'pipe', 'pipe'] });
    } catch (err) {
      resolve({ code: -1, stdout: '', stderr: err.message, json: null, error: { error: err.message, category: 'cli_missing' } });
      return;
    }
    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => child.kill('SIGKILL'), timeoutMs);
    child.stdout.on('data', (d) => (stdout += d));
    child.stderr.on('data', (d) => (stderr += d));
    child.on('error', (err) => {
      clearTimeout(timer);
      resolve({ code: -1, stdout, stderr: err.message, json: null, error: { error: err.message, category: 'cli_missing' } });
    });
    child.on('close', (code, signal) => {
      clearTimeout(timer);
      const json = parseJson(stdout);
      let error = null;
      if (code !== 0) {
        error = findJsonError(stderr) || findJsonError(stdout) || {
          error: signal === 'SIGKILL' ? 'timed out' : lastLine(stderr) || `exit ${code}`,
          category: signal === 'SIGKILL' ? 'timeout' : 'cli_error',
        };
      }
      resolve({ code, stdout, stderr, json, error });
    });
    child.stdin.on('error', () => {});
    child.stdin.end(input === undefined ? '' : typeof input === 'string' ? input : JSON.stringify(input));
  });
}

function parseJson(text) {
  const s = String(text || '').trim();
  if (!s) return null;
  try {
    return JSON.parse(s);
  } catch {
    return null;
  }
}

function findJsonError(text) {
  for (const line of String(text || '').split('\n').reverse()) {
    const j = parseJson(line);
    if (j && typeof j === 'object' && j.error) return j;
  }
  return null;
}

function lastLine(text) {
  const lines = String(text || '').split('\n').map((l) => l.trim()).filter((l) => l && !/^WARNING:/.test(l));
  return (lines.at(-1) || '').replace(/^\S+ \S+ \[swytchcode[^\]]*\] /, '').slice(0, 300);
}

// ---------- project and tools ----------

function toolingFile() {
  return path.join(paths.swytchcode(), '.swytchcode', 'tooling.json');
}

/** Creates the project folder once (swytchcode init). */
async function ensureProject() {
  if (fs.existsSync(toolingFile())) return { ok: true };
  const r = await runCli(['init', '--project', paths.swytchcode(), '--mode', 'production', '--editor', 'none', '--non-interactive']);
  return r.code === 0 ? { ok: true } : { ok: false, error: r.error };
}

let toolCache = { mtime: 0, tools: [] };

/** Enabled tools from tooling.json: [{ id, app, summary, inputs }]. Cached until the file changes. */
function enabledTools() {
  let stat;
  try {
    stat = fs.statSync(toolingFile());
  } catch {
    return [];
  }
  if (stat.mtimeMs === toolCache.mtime) return toolCache.tools;
  let data = {};
  try {
    data = JSON.parse(fs.readFileSync(toolingFile(), 'utf8'));
  } catch {
    data = {};
  }
  const tools = Object.entries(data.tools || {}).map(([id, t]) => ({
    id,
    app: appName(t.integration || id),
    summary: String(t.summary || firstLine(t.desc) || id).slice(0, 160),
    inputs: Array.isArray(t.inputs) ? t.inputs : [],
  }));
  toolCache = { mtime: stat.mtimeMs, tools };
  return tools;
}

function firstLine(text) {
  return String(text || '').split('\n')[0];
}

/** "GitHub.github@1.1.4" → "GitHub"; "github.issue.create" → "github". */
function appName(integration) {
  // "<Display name>.<slug>@<version>"; the display name may itself contain dots (Cal.com).
  const base = String(integration).split('@')[0];
  const i = base.lastIndexOf('.');
  return i > 0 ? base.slice(0, i) : base;
}

/** True when a and b differ by at most one edit (typo tolerance for short queries). */
function oneEditApart(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  let j = 0;
  let edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i += 1;
      j += 1;
      continue;
    }
    edits += 1;
    if (edits > 1) return false;
    if (a.length > b.length) i += 1;
    else if (b.length > a.length) j += 1;
    else {
      i += 1;
      j += 1;
    }
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
}

/** Provider slug for auth commands ("GitHub.github@1.1.4" → "github"). */
function providerSlug(app) {
  const match = enabledTools().find((t) => t.app.toLowerCase() === String(app).toLowerCase());
  const id = match ? match.id : String(app);
  return id.split('.')[0].toLowerCase();
}

/** Apps with at least one enabled tool: [{ name, slug, tools }]. */
function enabledApps() {
  const apps = new Map();
  for (const t of enabledTools()) {
    const key = t.app.toLowerCase();
    if (!apps.has(key)) apps.set(key, { name: t.app, slug: t.id.split('.')[0].toLowerCase(), tools: 0 });
    apps.get(key).tools += 1;
  }
  return [...apps.values()].sort((a, b) => a.name.localeCompare(b.name));
}

function normName(s) {
  return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
}

/**
 * Enabled apps that match a query, best first: exact name/slug (score 4), name prefix (3),
 * prefix of a word in the name, or a short form like "gcal" (2), anywhere in the name (1).
 */
function matchApps(query) {
  const q = normName(query);
  if (!q) return [];
  const scored = enabledApps().map((app) => {
    const name = normName(app.name);
    const words = String(app.name).toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
    const initials = words.map((w) => w[0]).join('');
    let score = 0;
    if (name === q || app.slug === q) score = 4;
    else if (name.startsWith(q) || app.slug.startsWith(q)) score = 3;
    else if (words.some((w) => w.startsWith(q)) || (q.length > 1 && q.startsWith(initials.slice(0, -1)) && words.at(-1)?.startsWith(q.slice(initials.length - 1)))) score = 2;
    else if (name.includes(q) || app.slug.includes(q)) score = 1;
    else if (q.length >= 4 && words.some((w) => oneEditApart(q, w.slice(0, q.length)))) score = 0.5; // typo: "note" → Notion
    return { app, score };
  });
  const best = Math.max(0, ...scored.map((x) => x.score));
  // Typo matches only count when nothing better matched.
  return scored.filter((x) => x.score > 0 && (x.score >= 1 || best < 2)).sort((a, b) => b.score - a.score || a.app.name.localeCompare(b.app.name)).map((x) => ({ ...x.app, score: x.score }));
}

/**
 * Resolves an app for an action. Returns { app } when it is clear (an exact match, or the only
 * match), else { candidates } (possibly empty) so the caller can ask which one.
 */
function resolveApp(query) {
  const found = matchApps(query);
  const exact = found.filter((a) => a.score === 4);
  if (exact.length === 1) return { app: exact[0], candidates: [] };
  if (found.length === 1) return { app: found[0], candidates: [] };
  return { app: null, candidates: found };
}

function findApp(name) {
  return resolveApp(name).app;
}

/** Best enabled tools for a free-text query (simple word scoring, no network). */
function searchTools(query, limit = 5) {
  const words = String(query || '').toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 1);
  const scored = enabledTools().map((t) => {
    const hay = `${t.id} ${t.app} ${t.summary}`.toLowerCase();
    const score = words.reduce((s, w) => s + (hay.includes(w) ? (t.id.toLowerCase().includes(w) ? 2 : 1) : 0), 0);
    return { t, score };
  });
  return scored
    .filter((x) => x.score > 0 || words.length === 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((x) => x.t);
}

const infoCache = new Map();

/** `info <id> --json`: { id, httpMethod, endpoint, inputs, requiresAccount }. Cached per tool. */
async function toolInfo(id) {
  if (infoCache.has(id)) return infoCache.get(id);
  const r = await runCli(['info', id, '--json']);
  const raw = Array.isArray(r.json) ? r.json[0] : r.json;
  if (!raw) return null;
  const local = enabledTools().find((t) => t.id === id);
  const info = {
    id,
    httpMethod: String(raw.http_method || '').toUpperCase() || guessMethod(id),
    endpoint: raw.endpoint || '',
    summary: raw.summary || local?.summary || id,
    inputs: Array.isArray(raw.inputs) ? raw.inputs : local?.inputs || [],
    requiresAccount: raw.requires_connected_account !== false,
  };
  infoCache.set(id, info);
  return info;
}

function guessMethod(id) {
  return /\.(get|list|search|read|retrieve|find|query)(\.|$)/i.test(id) ? 'GET' : 'POST';
}

function isReadMethod(method) {
  return READ_METHODS.has(String(method || '').toUpperCase());
}

// ---------- inputs ----------

const TYPE_MAP = { STRING: 'string', TIMESTAMP: 'string', INT: 'integer', INTEGER: 'integer', NUMBER: 'number', FLOAT: 'number', BOOL: 'boolean', BOOLEAN: 'boolean', OBJECT: 'object' };

function propSchema(spec, depth = 0) {
  const type = String(spec?.TYPE || spec?.type || 'string');
  if (/^\[\]/.test(type)) return { type: 'array', items: propSchema({ TYPE: type.slice(2) }, depth + 1) };
  const out = { type: TYPE_MAP[type.toUpperCase()] || (type.toLowerCase() in { string: 1, integer: 1, number: 1, boolean: 1, object: 1, array: 1 } ? type.toLowerCase() : 'string') };
  if (Array.isArray(spec?.ENUM)) out.enum = spec.ENUM;
  const nested = spec?.schema?.properties || spec?.properties;
  if (nested && '_COMPOSITION' in nested) return {}; // oneOf variants: accept any value
  if (out.type === 'object' && nested && depth < 2) {
    out.properties = {};
    const required = [];
    for (const [k, v] of Object.entries(nested)) {
      if (k.startsWith('_')) continue;
      out.properties[k] = propSchema(v, depth + 1);
      if (v?.required === true || v?.REQUIRED === true) required.push(k);
    }
    if (required.length) out.required = required;
  }
  return out;
}

/** JSON schema for the LLM from the tool's inputs ([{ name: { LOCATION, REQUIRED, TYPE, schema } }]). */
function inputSchema(inputs) {
  const schema = { type: 'object', properties: {}, required: [] };
  for (const entry of inputs || []) {
    const [name, spec] = Object.entries(entry || {})[0] || [];
    if (!name) continue;
    schema.properties[name] = propSchema(spec);
    if (spec?.REQUIRED) schema.required.push(name);
  }
  return schema;
}

/** Splits flat LLM arguments into { params, body } for `exec`. */
function splitArgs(inputs, args = {}) {
  const params = {};
  let body = {};
  const known = new Map();
  for (const entry of inputs || []) {
    const [name, spec] = Object.entries(entry || {})[0] || [];
    if (name) known.set(name, spec || {});
  }
  for (const [key, value] of Object.entries(args || {})) {
    const spec = known.get(key);
    if (spec && String(spec.LOCATION).toLowerCase() === 'body') {
      if (String(spec.TYPE).toUpperCase() === 'OBJECT' && value && typeof value === 'object' && !Array.isArray(value)) body = { ...body, ...value };
      else body[key] = value;
    } else if (spec) {
      params[key] = value;
    } else {
      body[key] = value; // unknown keys: let Swytchcode validate them
    }
  }
  return { params, body };
}

function missingRequired(inputs, args = {}) {
  return (inputs || [])
    .map((e) => Object.entries(e || {})[0])
    .filter(([name, spec]) => name && spec?.REQUIRED && (args[name] === undefined || args[name] === null || args[name] === ''))
    .map(([name]) => name);
}

// ---------- tenants ----------

function tenantsFile() {
  return path.join(paths.swytchcode(), 'tenants.json');
}

function readTenants() {
  try {
    return JSON.parse(fs.readFileSync(tenantsFile(), 'utf8')) || {};
  } catch {
    return {};
  }
}

function writeTenants(data) {
  fs.mkdirSync(paths.swytchcode(), { recursive: true });
  const tmp = `${tenantsFile()}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), { mode: 0o600 });
  fs.renameSync(tmp, tenantsFile());
}

/** The tenant for a sender (never from message text): `owner` in admin mode, `<tg|wa|dc|sl>:<id>` in users mode. */
function tenantFor(platform, userId) {
  if (accessMode() === 'admin') return 'owner';
  const prefix = PLATFORM_PREFIX[platform] || String(platform).slice(0, 2);
  const id = platform === 'whatsapp' ? String(userId).split('@')[0].split(':')[0] : String(userId);
  return `${prefix}:${id}`;
}

/** Whether this person may use integrations at all. */
function canUse(platform, userId) {
  if (!enabled()) return { ok: false, reason: 'disabled' };
  if (accessMode() === 'admin' && !isAdmin(userId, platform)) return { ok: false, reason: 'admin_only' };
  return { ok: true };
}

function touchTenant(tenant, patch = {}) {
  const all = readTenants();
  const cur = all[tenant] || { createdAt: new Date().toISOString(), apps: [] };
  const apps = new Set(cur.apps || []);
  if (patch.addApp) apps.add(patch.addApp);
  if (patch.removeApp) apps.delete(patch.removeApp);
  all[tenant] = {
    ...cur,
    ...(patch.platform ? { platform: patch.platform } : {}),
    ...(patch.userId ? { userId: String(patch.userId) } : {}),
    ...(patch.name ? { name: String(patch.name).slice(0, 60) } : {}),
    apps: [...apps].sort(),
    lastUsed: new Date().toISOString(),
  };
  if (patch.removeAll || all[tenant].apps.length === 0 && patch.removeApp) delete all[tenant];
  writeTenants(all);
  return all[tenant] || null;
}

/** Slot check before a sign-in link: known tenants always pass; new ones only while below the limit. */
function hasSlot(tenant) {
  if (accessMode() === 'admin') return { ok: true };
  const all = readTenants();
  if (all[tenant]) return { ok: true };
  const used = Object.keys(all).length;
  return used < maxUsers() ? { ok: true } : { ok: false, used, max: maxUsers() };
}

let lastFullNotice = '';
/** True once per day: the caller tells the admins that all slots are used. */
function shouldNotifyFull(day = new Date().toISOString().slice(0, 10)) {
  if (lastFullNotice === day) return false;
  lastFullNotice = day;
  return true;
}

// ---------- daily limit ----------

const usage = new Map();

function takeDailyRun(tenant, day = new Date().toISOString().slice(0, 10)) {
  if (accessMode() === 'admin' || dailyLimit() === 0) return true;
  const key = `${day}|${tenant}`;
  const n = usage.get(key) || 0;
  if (n >= dailyLimit()) return false;
  usage.set(key, n + 1);
  if (usage.size > 5000) for (const k of usage.keys()) if (!k.startsWith(day)) usage.delete(k);
  return true;
}

// ---------- account actions ----------

async function connect(app, tenant, who = {}) {
  const slot = hasSlot(tenant);
  if (!slot.ok) return { ok: false, reason: 'full', ...slot };
  const r = await runCli(['auth', 'connect', providerSlug(app), '--tenant', tenant, '--json']);
  const url = r.json?.authorization_url || r.json?.url;
  if (r.code !== 0 || !url) {
    const limit = /limit|quota|end.?user/i.test(r.error?.error || '') ? 'full' : 'error';
    return { ok: false, reason: limit, error: r.error };
  }
  touchTenant(tenant, { platform: who.platform, userId: who.userId, name: who.name });
  return { ok: true, url };
}

/** Providers the tenant has connected (parsed from `auth status` text). */
async function connectedProviders(tenant) {
  const r = await runCli(['auth', 'status', '--tenant', tenant]);
  if (r.code !== 0) return { ok: false, providers: [], error: r.error };
  const text = r.stdout.toLowerCase();
  if (/no connected accounts/.test(text)) return { ok: true, providers: [] };
  const providers = enabledApps().filter((a) => text.includes(a.slug) || text.includes(a.name.toLowerCase())).map((a) => a.slug);
  return { ok: true, providers };
}

async function isConnected(app, tenant) {
  const st = await connectedProviders(tenant);
  const slug = providerSlug(app);
  const yes = st.providers.includes(slug);
  if (yes) touchTenant(tenant, { addApp: slug });
  return yes;
}

async function disconnect(app, tenant) {
  const slug = providerSlug(app);
  const r = await runCli(['auth', 'disconnect', slug, '--tenant', tenant]);
  if (readTenants()[tenant]) touchTenant(tenant, { removeApp: slug });
  return r.code === 0 ? { ok: true } : { ok: false, error: r.error };
}

/** Admin: disconnects every enabled app for a tenant and frees its slot. */
async function removeTenant(tenant) {
  const errors = [];
  for (const app of enabledApps()) {
    const r = await runCli(['auth', 'disconnect', app.slug, '--tenant', tenant]);
    if (r.code !== 0 && !/not connected|no connected/i.test(r.error?.error || '')) errors.push(`${app.slug}: ${r.error?.error}`);
  }
  const all = readTenants();
  delete all[tenant];
  writeTenants(all);
  return { ok: errors.length === 0, errors };
}

function listTenants() {
  return Object.entries(readTenants()).map(([tenant, v]) => ({ tenant, ...v }));
}

// ---------- run ----------

function trimResult(value) {
  const text = typeof value === 'string' ? value : JSON.stringify(value);
  return text.length > RESULT_LIMIT ? `${text.slice(0, RESULT_LIMIT)}… (truncated)` : text;
}

/**
 * Runs an enabled tool for a tenant. Resolves to
 * { ok: true, result } | { ok: false, category, error, app }.
 */
async function runTool(toolId, args, tenant) {
  const tool = enabledTools().find((t) => t.id === toolId);
  if (!tool) return { ok: false, category: 'unknown_tool', error: `Tool ${toolId} is not enabled.` };
  if (!takeDailyRun(tenant)) return { ok: false, category: 'daily_limit', error: 'daily limit reached' };
  const info = (await toolInfo(toolId)) || { inputs: tool.inputs };
  const missing = missingRequired(info.inputs, args);
  if (missing.length) return { ok: false, category: 'invalid_input', error: `Missing: ${missing.join(', ')}` };
  // --stdin is required: without it the CLI ignores stdin and reports the inputs as missing.
  const r = await runCli(['exec', toolId, '--stdin', '--json', '--tenant', tenant], { input: splitArgs(info.inputs, args) });
  const slug = toolId.split('.')[0];
  console.log(`[swytchcode] exec ${toolId} tenant=${tenant} ${r.code === 0 ? 'ok' : `error=${r.error?.category}`}`);
  if (r.code !== 0) return { ok: false, category: r.error?.category || 'cli_error', error: r.error?.error || 'failed', app: slug };
  if (readTenants()[tenant] || accessMode() === 'admin') touchTenant(tenant, { addApp: slug });
  return { ok: true, result: trimResult(r.json ?? r.stdout.trim()) };
}

// ---------- owner setup (wizard / CLI) ----------

async function addApp(name, { tools = [] } = {}) {
  const init = await ensureProject();
  if (!init.ok) return init;
  const search = await runCli(['search', name, '--json']);
  const found = Array.isArray(search.json) ? search.json : [];
  const provider = found.find((p) => String(p).toLowerCase() === String(name).toLowerCase()) || found[0];
  if (!provider) return { ok: false, error: { error: `No app named "${name}" on Swytchcode.` } };
  const slug = String(provider).toLowerCase().replace(/\s+/g, '');
  const get = await runCli(['get', slug, '--non-interactive', '--yes'], { timeoutMs: 180000 });
  if (get.code !== 0) return { ok: false, error: get.error };
  const added = [];
  for (const id of tools) {
    const r = await runCli(['add', 'method', id]);
    if (r.code !== 0) return { ok: false, error: r.error, added };
    added.push(id);
  }
  return { ok: true, provider, slug, added };
}

async function listMethods(slug) {
  const r = await runCli(['list', 'methods', slug, '--json']);
  return r.json?.methods || [];
}

/** Read methods of an app + the given write tools: a sensible default set for the wizard. */
function suggestedTools(methods, { maxRead = 15 } = {}) {
  const reads = methods.filter((m) => isReadMethod(m.http_method)).slice(0, maxRead);
  return reads.map((m) => m.canonical_id);
}

/** Removes an app's tools (or only the given ones) from tooling.json. Swytchcode has no remove command. */
function removeTools(app, toolIds = []) {
  const file = toolingFile();
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  const slug = providerSlug(app);
  const removed = [];
  for (const id of Object.keys(data.tools || {})) {
    const match = toolIds.length ? toolIds.includes(id) : id.split('.')[0].toLowerCase() === slug;
    if (match) {
      delete data.tools[id];
      removed.push(id);
    }
  }
  if (!toolIds.length) {
    for (const key of Object.keys(data.integrations || {})) {
      if (key.toLowerCase().endsWith(`.${slug}`) || key.toLowerCase() === slug) delete data.integrations[key];
    }
  }
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, `${JSON.stringify(data, null, 2)}\n`);
  fs.renameSync(tmp, file);
  toolCache = { mtime: 0, tools: [] };
  return removed;
}

/** Checks a token with one cheap authenticated call (provider search). */
async function verifyToken(token) {
  const r = await runCli(['search', 'github', '--json'], { env: { SWYTCHCODE_TOKEN: token }, timeoutMs: 30000 });
  if (r.code === 0 && Array.isArray(r.json)) return { ok: true, detail: 'token valid' };
  return { ok: false, detail: r.error?.error || lastLine(r.stderr) || 'token check failed' };
}

function _reset() {
  toolCache = { mtime: 0, tools: [] };
  infoCache.clear();
  usage.clear();
  lastFullNotice = '';
}

module.exports = {
  enabled,
  accessMode,
  maxUsers,
  dailyLimit,
  binPath,
  runCli,
  ensureProject,
  enabledTools,
  enabledApps,
  findApp,
  matchApps,
  resolveApp,
  searchTools,
  toolInfo,
  isReadMethod,
  inputSchema,
  splitArgs,
  missingRequired,
  tenantFor,
  canUse,
  hasSlot,
  shouldNotifyFull,
  takeDailyRun,
  connect,
  connectedProviders,
  isConnected,
  disconnect,
  removeTenant,
  listTenants,
  runTool,
  addApp,
  listMethods,
  suggestedTools,
  removeTools,
  verifyToken,
  toolingFile,
  appName,
  providerSlug,
  _reset,
};
