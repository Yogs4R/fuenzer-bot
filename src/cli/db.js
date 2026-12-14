// `fuenzer-bot db migrate | status | sql`: database schema for Supabase through DATABASE_URL.
const { pc, ok, warn, info, hint } = require('./ui');
const db = require('../db/migrate');

function printForeign(foreign) {
  for (const f of foreign) {
    warn(`${f.table} exists but lacks ${f.missing.join(', ')}: it looks like another app's table.`);
  }
  if (foreign.length) hint('Use a separate Supabase project for the bot; the CLI never changes or drops these tables.');
}

async function withClient(fn) {
  require('../config/store').loadEnvironment();
  const client = await db.connect(process.env.DATABASE_URL);
  try {
    return await fn(client);
  } finally {
    await client.end().catch(() => {});
  }
}

async function dbStatus() {
  return withClient(async (client) => {
    const s = await db.status(client);
    for (const name of s.files) {
      if (s.applied.includes(name)) ok(name);
      else console.log(`${pc.yellow('○')} ${name} ${pc.dim('(pending)')}`);
    }
    if (s.tables.absent.length) info(`Tables not created yet: ${s.tables.absent.join(', ')}`);
    printForeign(s.tables.foreign);
    if (s.pending.length && !s.tables.foreign.length) {
      hint(
        s.tables.present.length && !s.applied.length
          ? 'Tables exist but nothing is recorded: if you created them by hand, run fuenzer-bot db migrate --baseline'
          : 'Run: fuenzer-bot db migrate'
      );
    }
    return s;
  });
}

async function dbMigrate({ baseline = false, dryRun = false } = {}) {
  return withClient(async (client) => {
    const r = await db.migrate(client, { baseline, dryRun, log: (m) => ok(m) });
    if (!r.pending.length) ok('Database is up to date.');
    else if (dryRun) {
      info(`${baseline ? 'Would record (without running)' : 'Would apply'}: ${r.pending.join(', ')}`);
    } else if (baseline) {
      ok(`Recorded ${r.recorded.length} migration(s) as applied; no SQL was run.`);
      if (r.absent.length) {
        warn(`Still missing: ${r.absent.join(', ')}. Create them from: fuenzer-bot db sql (Supabase → SQL Editor).`);
      }
    } else {
      ok(`Applied ${r.ran.length} migration(s).`);
    }
    printForeign(r.foreign);
    return r;
  });
}

function dbSql() {
  process.stdout.write(db.combinedSql());
}

module.exports = { dbStatus, dbMigrate, dbSql };
