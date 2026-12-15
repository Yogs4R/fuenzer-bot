// Migration runner. Pure tests always run. Database tests run only with FZ_TEST_DATABASE_URL set to a
// throwaway PostgreSQL server (e.g. a local postgres:16); each test creates and drops its own database.
// Never point it at a real Supabase project.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const db = require('../../src/db/migrate');
const { postgresUrl } = require('../../src/cli/validate');

test('migration files run in name order, base schema first', () => {
  const names = db.listMigrations().map((m) => m.name);
  assert.strictEqual(names[0], '00000000_base_schema.sql');
  assert.deepStrictEqual(names, [...names].sort());
  assert.match(db.combinedSql(), /===== 00000000_base_schema\.sql =====/);
});

test('migration SQL never drops, truncates or deletes', () => {
  for (const m of db.listMigrations()) {
    const sql = fs.readFileSync(m.file, 'utf8').replace(/--.*$/gm, '');
    assert.doesNotMatch(sql, /\b(DROP|TRUNCATE|DELETE)\b/i, m.name);
    assert.doesNotMatch(sql, /\bUPDATE\b/i, `${m.name}: no UPDATE that could reset live data`);
  }
});

test('clientOptions: TLS for remote hosts, none for local', () => {
  const remote = db.clientOptions('postgresql://u:p@aws-0-x.pooler.supabase.com:5432/postgres?sslmode=require', {});
  assert.deepStrictEqual(remote.ssl, { rejectUnauthorized: false });
  assert.doesNotMatch(remote.connectionString, /sslmode/);
  assert.strictEqual(db.clientOptions('postgresql://u:p@127.0.0.1:5432/x', {}).ssl, false);
  assert.strictEqual(db.clientOptions('postgresql://u:p@db.example.com/x?sslmode=disable', {}).ssl, false);
  assert.throws(() => db.clientOptions('mysql://u:p@h/x', {}), /postgresql:\/\//);
  assert.throws(() => db.clientOptions('not a url', {}), /valid/);
});

test('clientOptions: verifies the certificate when DATABASE_CA_CERT is set', () => {
  const ca = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'fzbot-ca-')), 'ca.crt');
  fs.writeFileSync(ca, 'CERT');
  const o = db.clientOptions('postgresql://u:p@db.example.com/x', { DATABASE_CA_CERT: ca });
  assert.deepStrictEqual(o.ssl, { ca: 'CERT', rejectUnauthorized: true });
});

test('scrub hides the password in error messages', () => {
  const url = 'postgresql://postgres.abc:s3cr%40t@h:5432/postgres';
  const out = db.scrub('password authentication failed for s3cr@t at postgresql://postgres.abc:s3cr%40t@h:5432', url);
  assert.doesNotMatch(out, /s3cr/);
});

test('postgresUrl validator', () => {
  assert.strictEqual(postgresUrl('postgresql://postgres.abc:pw@aws-0-ap.pooler.supabase.com:5432/postgres'), undefined);
  assert.match(postgresUrl('https://abc.supabase.co'), /postgresql:\/\//);
  assert.match(postgresUrl('postgresql://postgres@host/db'), /password/);
  assert.match(postgresUrl('postgresql://postgres:[YOUR-PASSWORD]@host/db'), /YOUR-PASSWORD/);
  assert.match(postgresUrl('nope'), /valid/);
});

test('connect without DATABASE_URL points to the wizard and db sql', async () => {
  await assert.rejects(db.connect(''), /onboard --section database.*db sql/);
});

// ---------- against a real PostgreSQL (opt-in) ----------
const BASE_URL = process.env.FZ_TEST_DATABASE_URL;
const pgTest = BASE_URL ? test : test.skip;

async function withDatabase(fn) {
  const { Client } = require('pg');
  const admin = new Client({ connectionString: BASE_URL });
  await admin.connect();
  const name = `fzbot_test_${process.pid}_${Date.now()}`;
  await admin.query(`CREATE DATABASE ${name}`);
  const url = new URL(BASE_URL);
  url.pathname = `/${name}`;
  const client = await db.connect(url.toString());
  try {
    await fn(client);
  } finally {
    await client.end();
    await admin.query(`DROP DATABASE ${name}`);
    await admin.end();
  }
}

const tableNames = async (c) =>
  (await c.query(`SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY 1`)).rows.map(
    (r) => r.table_name
  );

pgTest('fresh database: migrate creates every table, then is a no-op', () =>
  withDatabase(async (c) => {
    const dry = await db.migrate(c, { dryRun: true });
    assert.strictEqual(dry.pending.length, db.listMigrations().length);
    assert.deepStrictEqual(await tableNames(c), [], 'dry run changes nothing');

    const r = await db.migrate(c);
    assert.deepStrictEqual(r.ran, db.listMigrations().map((m) => m.name));
    const st = await db.status(c);
    assert.deepStrictEqual(st.pending, []);
    assert.deepStrictEqual(st.tables.absent, []);
    assert.deepStrictEqual(st.tables.foreign, []);
    const quotas = await c.query(`SELECT service, "limit" FROM api_quotas ORDER BY 1`);
    assert.deepStrictEqual(quotas.rows, [
      { service: 'cloudconvert', limit: 10 },
      { service: 'html2img', limit: 50 },
      { service: 'removebg', limit: 50 },
    ]);
    const rls = await c.query(`SELECT relrowsecurity FROM pg_class WHERE relname = 'finance'`);
    assert.strictEqual(rls.rows[0].relrowsecurity, true);

    const again = await db.migrate(c);
    assert.deepStrictEqual(again.ran, []);
  }));

const README_SCHEMA = `
  CREATE TABLE command_logs (id UUID DEFAULT gen_random_uuid() PRIMARY KEY, user_id TEXT NOT NULL, platform TEXT NOT NULL, command TEXT NOT NULL, created_at TIMESTAMPTZ DEFAULT NOW());
  CREATE TABLE user_preferences (user_id TEXT PRIMARY KEY, platform TEXT, active_model TEXT, language VARCHAR(5) DEFAULT 'en', updated_at TIMESTAMPTZ DEFAULT NOW());
  CREATE TABLE ai_logs (id UUID DEFAULT gen_random_uuid() PRIMARY KEY, user_id TEXT NOT NULL, platform TEXT NOT NULL, model TEXT NOT NULL, prompt TEXT, input_tokens INT, output_tokens INT, created_at TIMESTAMPTZ DEFAULT NOW());
  CREATE TABLE public.api_quotas (service text not null primary key, usage integer default 0, updated_at timestamptz default now(), "limit" integer default 50);
  INSERT INTO api_quotas VALUES ('cloudconvert', 7, now(), 99);
  CREATE TABLE public.finance (id uuid not null default gen_random_uuid() primary key, user_id text, amount bigint, type text, description text, created_at timestamptz default now(), platform text, updated_at timestamptz);
  INSERT INTO finance (user_id, amount, type, description) VALUES ('u1', 25000, 'expense', 'lunch');
  CREATE TABLE reminders (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, message TEXT NOT NULL, trigger_time BIGINT NOT NULL, is_loop BOOLEAN DEFAULT FALSE, loop_interval BIGINT);
`;

pgTest('hand-made database: --baseline records without running any SQL', () =>
  withDatabase(async (c) => {
    await c.query(README_SCHEMA);
    const before = await db.status(c);
    assert.deepStrictEqual(before.tables.absent, ['chat_buffer', 'user_summarize_settings']);
    const r = await db.migrate(c, { baseline: true });
    assert.strictEqual(r.recorded.length, db.listMigrations().length);
    assert.deepStrictEqual(r.ran, []);
    assert.deepStrictEqual(r.absent, ['chat_buffer', 'user_summarize_settings'], 'reported so the CLI can warn');
    assert.ok(!(await tableNames(c)).includes('chat_buffer'), 'baseline runs no SQL');
    assert.strictEqual((await c.query(`SELECT count(*)::int AS n FROM api_quotas`)).rows[0].n, 1, 'no seed rows');
  }));

pgTest('hand-made database: migrate keeps existing rows and live limits', () =>
  withDatabase(async (c) => {
    await c.query(README_SCHEMA);
    await db.migrate(c);
    const q = await c.query(`SELECT usage, "limit" FROM api_quotas WHERE service = 'cloudconvert'`);
    assert.deepStrictEqual(q.rows[0], { usage: 7, limit: 99 });
    assert.strictEqual((await c.query(`SELECT count(*)::int AS n FROM finance`)).rows[0].n, 1);
    assert.ok((await tableNames(c)).includes('chat_buffer'));
  }));

pgTest("another app's table with our name: migrate refuses and changes nothing", () =>
  withDatabase(async (c) => {
    await c.query(`CREATE TABLE finance (id SERIAL PRIMARY KEY, invoice_no TEXT, total NUMERIC)`);
    await assert.rejects(db.migrate(c), (err) => {
      assert.match(err.message, /finance.*missing: .*user_id/);
      assert.match(err.message, /Nothing was changed/);
      return true;
    });
    assert.deepStrictEqual(await tableNames(c), ['finance']);
    const st = await db.status(c);
    assert.deepStrictEqual(st.tables.foreign.map((f) => f.table), ['finance']);
  }));

pgTest('a failing migration is rolled back and not recorded', () =>
  withDatabase(async (c) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fzbot-mig-'));
    fs.writeFileSync(path.join(dir, '001_ok.sql'), 'CREATE TABLE IF NOT EXISTS t_ok (id INT);');
    fs.writeFileSync(path.join(dir, '002_bad.sql'), 'CREATE TABLE t_half (id INT); SELECT no_such_function();');
    await assert.rejects(db.migrate(c, { dir }), /002_bad\.sql failed and was rolled back/);
    assert.deepStrictEqual(await tableNames(c), ['fuenzer_bot_migrations', 't_ok']);
    const st = await db.status(c, dir);
    assert.deepStrictEqual(st.applied, ['001_ok.sql']);
    assert.deepStrictEqual(st.pending, ['002_bad.sql']);
  }));

pgTest("other tools' schema_migrations (Supabase auth/realtime, an app in public) are never touched", () =>
  withDatabase(async (c) => {
    await c.query(`
      CREATE SCHEMA auth; CREATE TABLE auth.schema_migrations (version VARCHAR(255) PRIMARY KEY);
      INSERT INTO auth.schema_migrations VALUES ('20221208132122');
      CREATE SCHEMA realtime; CREATE TABLE realtime.schema_migrations (version BIGINT PRIMARY KEY, inserted_at TIMESTAMP(0));
      CREATE TABLE public.schema_migrations (version BIGINT PRIMARY KEY, dirty BOOLEAN NOT NULL);
      INSERT INTO public.schema_migrations VALUES (7, false);
    `);
    await c.query(README_SCHEMA);
    const r = await db.migrate(c, { baseline: true });
    assert.strictEqual(r.recorded.length, db.listMigrations().length);

    const rows = async (t) => (await c.query(`SELECT * FROM ${t}`)).rows;
    assert.deepStrictEqual(await rows('auth.schema_migrations'), [{ version: '20221208132122' }]);
    assert.deepStrictEqual(await rows('realtime.schema_migrations'), []);
    assert.deepStrictEqual(await rows('public.schema_migrations'), [{ version: '7', dirty: false }]);
    const ours = (await c.query(`SELECT name FROM fuenzer_bot_migrations ORDER BY 1`)).rows.map((x) => x.name);
    assert.deepStrictEqual(ours, db.listMigrations().map((m) => m.name));
    assert.deepStrictEqual((await db.status(c)).pending, []);
  }));
