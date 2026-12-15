// Cheap, read-only API checks used by `doctor` and the wizard. Each returns { ok, detail }.
// Tokens are never printed: error text is scrubbed before it is returned.

const TIMEOUT_MS = 10000;

function scrub(text, secrets) {
  let out = String(text || '');
  for (const s of secrets) if (s) out = out.split(s).join('***');
  return out;
}

async function getJson(url, init, secrets) {
  try {
    const res = await fetch(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });
    let body = null;
    try {
      body = await res.json();
    } catch {
      body = null;
    }
    return { status: res.status, body };
  } catch (err) {
    const cause = err && err.cause && err.cause.code ? ` (${err.cause.code})` : '';
    return { error: scrub(`${err.name === 'TimeoutError' ? 'timed out' : err.message}${cause}`, secrets) };
  }
}

async function telegram(token) {
  const r = await getJson(`https://api.telegram.org/bot${token}/getMe`, {}, [token]);
  if (r.error) return { ok: false, detail: `cannot reach api.telegram.org: ${r.error}` };
  if (r.status === 200 && r.body && r.body.ok) {
    return { ok: true, detail: `@${r.body.result.username}`, username: r.body.result.username };
  }
  return { ok: false, detail: r.status === 401 || r.status === 404 ? 'token rejected' : `HTTP ${r.status}` };
}

async function discord(token) {
  const r = await getJson('https://discord.com/api/v10/users/@me', { headers: { Authorization: `Bot ${token}` } }, [token]);
  if (r.error) return { ok: false, detail: `cannot reach discord.com: ${r.error}` };
  if (r.status === 200 && r.body) return { ok: true, detail: r.body.username, id: r.body.id };
  return { ok: false, detail: r.status === 401 ? 'token rejected' : `HTTP ${r.status}` };
}

async function slack(token) {
  const r = await getJson(
    'https://slack.com/api/auth.test',
    { method: 'POST', headers: { Authorization: `Bearer ${token}` } },
    [token]
  );
  if (r.error) return { ok: false, detail: `cannot reach slack.com: ${r.error}` };
  if (r.body && r.body.ok) return { ok: true, detail: `${r.body.user} in ${r.body.team}` };
  return { ok: false, detail: (r.body && r.body.error) || `HTTP ${r.status}` };
}

async function openrouter(key) {
  const r = await getJson('https://openrouter.ai/api/v1/key', { headers: { Authorization: `Bearer ${key}` } }, [key]);
  if (r.error) return { ok: false, detail: `cannot reach openrouter.ai: ${r.error}` };
  if (r.status === 200 && r.body && r.body.data) {
    const d = r.body.data;
    const usage = typeof d.usage === 'number' ? `used $${d.usage.toFixed(2)}` : 'key valid';
    const limit = d.limit === null || d.limit === undefined ? '' : ` of $${d.limit}`;
    return { ok: true, detail: `${usage}${limit}` };
  }
  return { ok: false, detail: r.status === 401 ? 'key rejected' : `HTTP ${r.status}` };
}

/** Adaption Labs: the key lists the hosted models it can use. */
async function adaption(key, baseURL = process.env.ADAPTION_BASE_URL || 'https://api.prod.adaptionlabs.ai/api/v1') {
  const host = new URL(baseURL).host;
  const r = await getJson(`${baseURL}/models`, { headers: { Authorization: `Bearer ${key}` } }, [key]);
  if (r.error) return { ok: false, detail: `cannot reach ${host}: ${r.error}` };
  if (r.status === 200 && r.body && Array.isArray(r.body.data)) {
    return { ok: true, detail: `key valid, ${r.body.data.length} models`, models: r.body.data.map((m) => m.id) };
  }
  return { ok: false, detail: r.status === 401 || r.status === 403 ? 'key rejected' : `HTTP ${r.status}` };
}

/** Tables the bot reads and writes (database/migration). */
const TABLES = [
  'user_preferences',
  'command_logs',
  'ai_logs',
  'api_quotas',
  'finance',
  'reminders',
  'chat_buffer',
  'user_summarize_settings',
];

function withTimeout(promise) {
  return Promise.race([
    promise,
    new Promise((resolve) => setTimeout(() => resolve({ error: { message: 'timed out' } }), TIMEOUT_MS).unref()),
  ]);
}

/** Check that Supabase answers and each table exists, through the REST API (no DATABASE_URL). */
async function supabaseTables(url, key) {
  const { createClient } = require('@supabase/supabase-js');
  let client;
  try {
    client = createClient(url, key, { auth: { persistSession: false } });
  } catch (err) {
    return { ok: false, detail: scrub(err.message, [key]), missing: [] };
  }
  const missing = [];
  for (const table of TABLES) {
    let res;
    try {
      res = await withTimeout(client.from(table).select('*', { head: true, count: 'exact' }).limit(1));
    } catch (err) {
      res = { error: { message: err.message } };
    }
    const e = res && res.error;
    if (!e) continue;
    const msg = `${e.code || ''} ${e.message || ''}`;
    if (/42P01|PGRST205|does not exist|Could not find the table/i.test(msg)) {
      missing.push(table);
    } else {
      return {
        ok: false,
        detail: scrub(`Supabase error on ${table}: ${e.message || e.code || 'unknown'}`, [key]),
        missing,
      };
    }
  }
  if (missing.length) return { ok: false, detail: `missing tables: ${missing.join(', ')}`, missing };
  return { ok: true, detail: `${TABLES.length} tables found`, missing };
}

module.exports = { telegram, discord, slack, openrouter, adaption, supabaseTables, TABLES, scrub };
