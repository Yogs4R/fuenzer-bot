// Supabase client, created on first use.
//
// Requiring this module never throws: the bot, its tests and the CLI must start without
// Supabase keys. Using the client while SUPABASE_URL or SUPABASE_SECRET_KEY is missing throws
// a clear error at the call site, where services already handle failures.
//
// The export behaves like the client (`supabase.from('x')`), plus two helpers:
//   supabase.isSupabaseConfigured()  → boolean
//   supabase.getSupabaseClient()     → the real client (throws when not configured)
const { createClient } = require('@supabase/supabase-js');

let client = null;

function isSupabaseConfigured() {
  return Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SECRET_KEY);
}

function getSupabaseClient() {
  if (client) return client;
  if (!isSupabaseConfigured()) {
    throw new Error(
      'Supabase is not configured: set SUPABASE_URL and SUPABASE_SECRET_KEY (fuenzer-bot onboard --section database).'
    );
  }
  client = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY);
  return client;
}

const helpers = { isSupabaseConfigured, getSupabaseClient };

module.exports = new Proxy(
  {},
  {
    get(target, prop) {
      if (Object.prototype.hasOwnProperty.call(helpers, prop)) return helpers[prop];
      // Properties assigned on the export (e.g. test doubles) win over the real client.
      if (Object.prototype.hasOwnProperty.call(target, prop)) return target[prop];
      // Keep `await supabase`, inspection and symbol lookups from creating the client.
      if (prop === 'then' || typeof prop === 'symbol') {
        return client ? Reflect.get(client, prop) : undefined;
      }
      const real = getSupabaseClient();
      const value = Reflect.get(real, prop);
      return typeof value === 'function' ? value.bind(real) : value;
    },
    has(target, prop) {
      if (Object.prototype.hasOwnProperty.call(helpers, prop) || Object.prototype.hasOwnProperty.call(target, prop)) return true;
      return isSupabaseConfigured() ? prop in getSupabaseClient() : false;
    },
  }
);
