// Catalogue of the configuration keys the bot reads from process.env.
//
// secret: true  → stored in .env (mode 600)
// secret: false → stored in config.json ("env" map) and bridged into process.env at start
//
// `section` groups keys for the onboard wizard; `required` lists keys a section needs once
// it is enabled. Names are the ones the code actually reads (see docs/PLANNING.md F7).

const PLATFORMS = ['whatsapp', 'telegram', 'discord', 'slack'];

const KEYS = [
  // general
  { key: 'BOT_OWNER_NAME', section: 'general', secret: false },
  { key: 'PORT', section: 'general', secret: false },
  { key: 'NODE_ENV', section: 'general', secret: false },
  { key: 'DEFAULT_LANGUAGE', section: 'general', secret: false },

  // whatsapp
  { key: 'WA_SESSION_DIR', section: 'whatsapp', secret: false },
  { key: 'WA_PHONE_NUMBER', section: 'whatsapp', secret: false },
  { key: 'BOT_WA_LID', section: 'whatsapp', secret: false },
  { key: 'ADMIN_WA_NUMBERS', section: 'whatsapp', secret: false },
  { key: 'BAILEYS_LOG_LEVEL', section: 'whatsapp', secret: false },

  // telegram
  { key: 'TELEGRAM_BOT_TOKEN', section: 'telegram', secret: true, required: true },
  { key: 'TELEGRAM_BOT_USERNAME', section: 'telegram', secret: false },
  { key: 'ADMIN_TELE_IDS', section: 'telegram', secret: false },

  // discord
  { key: 'DISCORD_BOT_TOKEN', section: 'discord', secret: true, required: true },
  { key: 'DISCORD_MONITOR_CHANNELS', section: 'discord', secret: false },
  { key: 'ADMIN_DISCORD_IDS', section: 'discord', secret: false },

  // slack
  { key: 'SLACK_BOT_TOKEN', section: 'slack', secret: true, required: true },
  { key: 'SLACK_APP_TOKEN', section: 'slack', secret: true, required: true },
  { key: 'SLACK_SIGNING_SECRET', section: 'slack', secret: true },
  { key: 'SLACK_MONITOR_CHANNELS', section: 'slack', secret: false },
  { key: 'ADMIN_SLACK_IDS', section: 'slack', secret: false },

  // database
  { key: 'SUPABASE_URL', section: 'database', secret: false, required: true },
  { key: 'SUPABASE_SECRET_KEY', section: 'database', secret: true, required: true },
  { key: 'DATABASE_URL', section: 'database', secret: true },

  // security
  { key: 'ENCRYPTION_KEY', section: 'security', secret: true, required: true },
  { key: 'AUTO_BROADCAST_RELEASE', section: 'security', secret: true },

  // ai
  { key: 'OPENROUTER_API_KEY', section: 'ai', secret: true },
  { key: 'ADAPTION_API_KEY', section: 'ai', secret: true },
  { key: 'AI_PROVIDER', section: 'ai', secret: false },
  { key: 'AI_DEFAULT_MODEL', section: 'ai', secret: false },
  { key: 'AI_HARNESS_MODEL', section: 'ai', secret: false },
  { key: 'AI_FALLBACK', section: 'ai', secret: false },
  { key: 'GEMMA_MODEL', section: 'ai', secret: false },
  { key: 'OPENROUTER_RPM_LIMIT', section: 'ai', secret: false },
  { key: 'GEMINI_RPM_LIMIT', section: 'ai', secret: false },

  // extras (all optional)
  { key: 'SWYTCHCODE_TOKEN', section: 'integrations', secret: true },
  { key: 'SWYTCHCODE_ACCESS', section: 'integrations', secret: false },
  { key: 'SWYTCHCODE_MAX_USERS', section: 'integrations', secret: false },
  { key: 'SWYTCHCODE_USER_DAILY_LIMIT', section: 'integrations', secret: false },
  { key: 'SWYTCHCODE_BIN', section: 'integrations', secret: false },
  { key: 'SWYTCHCODE_PROJECT_DIR', section: 'integrations', secret: false },

  { key: 'ELEVENLABS_API_KEY', section: 'voice', secret: true },
  { key: 'ELEVENLABS_VOICE_ID', section: 'voice', secret: false },
  { key: 'ELEVENLABS_MODEL_ID', section: 'voice', secret: false },
  { key: 'BROWSERBASE_API_KEY', section: 'browser', secret: true },
  { key: 'BROWSERBASE_PROJECT_ID', section: 'browser', secret: false },
  { key: 'GAS_WEBAPP_URL', section: 'google', secret: true },
  { key: 'REMOVEBG_API_KEY', section: 'converters', secret: true },
  { key: 'HCTI_USER_ID', section: 'converters', secret: false },
  { key: 'HCTI_API_KEY', section: 'converters', secret: true },
  { key: 'CLOUDCONVERT_API_KEY', section: 'converters', secret: true },
  { key: 'OPENWEATHER_API_KEY', section: 'utilities', secret: true },
  { key: 'MONITOR_URLS', section: 'monitor', secret: false },
  { key: 'MONITOR_LABELS', section: 'monitor', secret: false },
  { key: 'MONITOR_CRON', section: 'monitor', secret: false },
  { key: 'MONITOR_TZ', section: 'monitor', secret: false },
];

/** Keys older .env files carry that no code reads any more; never imported or asked for. */
const OBSOLETE_KEYS = [
  'TELEGRAM_SESSION_DIR',
  'DISCORD_CLIENT_ID',
  'SUPABASE_PUBLISHABLE_KEY',
  'GEMINI_API_KEY',
  'GOOGLE_CLIENT_ID',
  'GOOGLE_CLIENT_SECRET',
  'GOOGLE_REDIRECT_URI',
  'GOOGLE_API_KEY',
  'FINANCE_API_KEY',
  'MONITOR_INTERVAL',
];

const BY_KEY = new Map(KEYS.map((k) => [k.key, k]));

/**
 * Unknown keys are treated as secrets: when in doubt, a value goes to the 600 file,
 * never to config.json.
 */
function isSecret(key) {
  const k = BY_KEY.get(key);
  return k ? k.secret : true;
}

function keysFor(section) {
  return KEYS.filter((k) => k.section === section);
}

module.exports = { OBSOLETE_KEYS, PLATFORMS, KEYS, isSecret, keysFor };
