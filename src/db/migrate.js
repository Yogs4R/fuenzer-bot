// SQL migrations for the Supabase (PostgreSQL) database, run through `pg` with DATABASE_URL.
// Files in database/migration/ run in name order, each in its own transaction, and are recorded
// in fuenzer_bot_migrations. Nothing here drops, truncates or resets a table.
const fs = require('fs');
const path = require('path');
const paths = require('../config/paths');

// Not the common name schema_migrations: Rails, golang-migrate, dbmate and Supabase itself use that,
// and a shared Supabase project may hold other apps' tables.
const MIGRATIONS_TABLE = 'fuenzer_bot_migrations';
const LOCK_ID = 727_431_001; // pg_advisory_lock key: one migration run at a time

/** Columns the bot needs in each table. A table with our name but without these belongs to something else. */
const EXPECTED_COLUMNS = {
  command_logs: ['id', 'user_id', 'platform', 'command', 'created_at'],
  user_preferences: ['user_id', 'platform', 'active_model', 'updated_at'],
  ai_logs: ['id', 'user_id', 'platform', 'model', 'input_tokens', 'output_tokens', 'created_at'],
  api_quotas: ['service', 'usage', 'limit', 'updated_at'],
  finance: ['id', 'user_id', 'amount', 'type', 'description', 'created_at'],
  reminders: ['id', 'user_id', 'message', 'trigger_time', 'is_loop', 'loop_interval'],
  chat_buffer: ['id', 'platform', 'chat_id', 'message_text', 'is_summarized', 'created_at'],
  user_summarize_settings: ['user_id', 'platform', 'is_active', 'schedule_time', 'voice_note_enabled'],
};

function migrationsDir() {
  return path.join(paths.appRoot(), 'database', 'migration');
}

/** Migration files in run order: [{ name, file }]. */
function listMigrations(dir = migrationsDir()) {
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.sql'))
    .sort()
    .map((name) => ({ name, file: path.join(dir, name) }));
}

/** All migration SQL with a header per file, for the Supabase SQL Editor (`db sql`). */
function combinedSql(dir = migrationsDir()) {
  return listMigrations(dir)
    .map((m) => `-- ===== ${m.name} =====\n${fs.readFileSync(m.file, 'utf8').trim()}\n`)
    .join('\n');
}

function isLocalHost(host) {
  return ['localhost', '127.0.0.1', '::1', ''].includes(host) || host.startsWith('/');
}

/**
 * pg client options for a DATABASE_URL. Remote hosts always use TLS. Supabase certificates are not in
 * Node's CA store, so the certificate is only verified when DATABASE_CA_CERT points to the CA file
 * (Supabase → Database → SSL Configuration).
 */
function clientOptions(url, env = process.env) {
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error('DATABASE_URL is not a valid postgresql:// URL.');
  }
  if (!/^postgres(ql)?:$/.test(parsed.protocol)) throw new Error('DATABASE_URL must start with postgresql://');
  const sslmode = parsed.searchParams.get('sslmode');
  parsed.searchParams.delete('sslmode'); // TLS is set below; pg would otherwise reinterpret it
  let ssl;
  if (sslmode === 'disable' || (isLocalHost(parsed.hostname) && !sslmode)) ssl = false;
  else if (env.DATABASE_CA_CERT) ssl = { ca: fs.readFileSync(env.DATABASE_CA_CERT, 'utf8'), rejectUnauthorized: true };
  else ssl = { rejectUnauthorized: false };
  return { connectionString: parsed.toString(), ssl, connectionTimeoutMillis: 15_000, application_name: 'fuenzer-bot-migrate' };
}

/** Connect with DATABASE_URL. The password never appears in errors. */
async function connect(url = process.env.DATABASE_URL) {
  if (!url) {
    throw new Error(
      'DATABASE_URL is not set. Add it with: fuenzer-bot onboard --section database (or print the SQL: fuenzer-bot db sql)'
    );
  }
  const { Client } = require('pg');
  const client = new Client(clientOptions(url));
  try {
    await client.connect();
  } catch (err) {
    throw new Error(`Cannot connect to the database: ${scrub(err.message, url)}`);
  }
  return client;
}

function scrub(message, url) {
  let out = String(message || '');
  try {
    const pw = decodeURIComponent(new URL(url).password || '');
    if (pw) out = out.split(pw).join('***');
  } catch {
    /* not a URL */
  }
  return out.replace(/(postgres(?:ql)?:\/\/[^:/@\s]+:)[^@\s]+@/g, '$1***@');
}

async function ensureMigrationsTable(client) {
  await client.query(
    `CREATE TABLE IF NOT EXISTS ${MIGRATIONS_TABLE} (name TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`
  );
}

async function appliedNames(client) {
  const exists = await client.query(
    `SELECT 1 FROM information_schema.tables WHERE table_schema = current_schema() AND table_name = $1`,
    [MIGRATIONS_TABLE]
  );
  if (!exists.rowCount) return new Set();
  const res = await client.query(`SELECT name FROM ${MIGRATIONS_TABLE}`);
  return new Set(res.rows.map((r) => r.name));
}

/**
 * Compare our tables with what the database has.
 * Returns { present: [table], absent: [table], foreign: [{ table, missing: [column] }] }.
 * `foreign` lists tables with our name that lack columns we need: likely another app's table.
 */
async function checkTables(client) {
  const names = Object.keys(EXPECTED_COLUMNS);
  const res = await client.query(
    `SELECT table_name, column_name FROM information_schema.columns
      WHERE table_schema = current_schema() AND table_name = ANY($1)`,
    [names]
  );
  const columns = {};
  for (const r of res.rows) (columns[r.table_name] ||= new Set()).add(r.column_name);
  const out = { present: [], absent: [], foreign: [] };
  for (const table of names) {
    if (!columns[table]) {
      out.absent.push(table);
      continue;
    }
    out.present.push(table);
    const missing = EXPECTED_COLUMNS[table].filter((c) => !columns[table].has(c));
    if (missing.length) out.foreign.push({ table, missing });
  }
  return out;
}

/** { files, applied: [name], pending: [name], tables } */
async function status(client, dir = migrationsDir()) {
  const files = listMigrations(dir);
  const applied = await appliedNames(client);
  return {
    files: files.map((f) => f.name),
    applied: files.filter((f) => applied.has(f.name)).map((f) => f.name),
    pending: files.filter((f) => !applied.has(f.name)).map((f) => f.name),
    tables: await checkTables(client),
  };
}

/**
 * Apply pending migrations.
 * - baseline: record every pending file as applied without running it (database created by hand).
 * - dryRun: change nothing, only report what would run.
 * Refuses when a table with our name looks like another app's (shared Supabase projects).
 * Returns { ran: [name], recorded: [name], pending: [name], foreign, absent: [table] }.
 */
async function migrate(client, { baseline = false, dryRun = false, dir = migrationsDir(), log = () => {} } = {}) {
  const files = listMigrations(dir);
  const tables = await checkTables(client);
  if (tables.foreign.length && !baseline) {
    const list = tables.foreign.map((f) => `${f.table} (missing: ${f.missing.join(', ')})`).join('; ');
    const err = new Error(
      `These tables exist but do not look like fuenzer-bot's: ${list}. ` +
        'Nothing was changed. Use a separate Supabase project (or schema) for the bot.'
    );
    err.foreign = tables.foreign;
    throw err;
  }

  const applied = await appliedNames(client);
  const pending = files.filter((f) => !applied.has(f.name));
  const result = {
    ran: [],
    recorded: [],
    pending: pending.map((f) => f.name),
    foreign: tables.foreign,
    absent: tables.absent,
  };
  if (dryRun || !pending.length) return result;

  await client.query('SELECT pg_advisory_lock($1)', [LOCK_ID]);
  try {
    await ensureMigrationsTable(client);
    const again = await appliedNames(client); // another run may have finished while we waited
    for (const m of pending) {
      if (again.has(m.name)) continue;
      const sql = baseline ? null : fs.readFileSync(m.file, 'utf8');
      await client.query('BEGIN');
      try {
        if (sql) await client.query(sql);
        await client.query(`INSERT INTO ${MIGRATIONS_TABLE} (name) VALUES ($1)`, [m.name]);
        await client.query('COMMIT');
      } catch (err) {
        await client.query('ROLLBACK').catch(() => {});
        const e = new Error(`${m.name} failed and was rolled back: ${err.message}`);
        e.migration = m.name;
        throw e;
      }
      (baseline ? result.recorded : result.ran).push(m.name);
      log(baseline ? `recorded ${m.name} (not run)` : `applied ${m.name}`);
    }
  } finally {
    await client.query('SELECT pg_advisory_unlock($1)', [LOCK_ID]).catch(() => {});
  }
  return result;
}

module.exports = {
  EXPECTED_COLUMNS,
  MIGRATIONS_TABLE,
  migrationsDir,
  listMigrations,
  combinedSql,
  clientOptions,
  connect,
  scrub,
  checkTables,
  status,
  migrate,
};
