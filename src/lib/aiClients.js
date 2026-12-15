// AI providers behind one OpenAI-compatible client each (docs/PLANNING.md §13.4).
// Clients are created on first use, so a missing key never crashes the bot at start;
// a call without the key fails with a clear message instead.
const OpenAI = require('openai');

const PROVIDERS = {
  openrouter: {
    label: 'OpenRouter',
    keyEnv: 'OPENROUTER_API_KEY',
    baseURL: () => 'https://openrouter.ai/api/v1',
  },
  adaption: {
    label: 'Adaption',
    keyEnv: 'ADAPTION_API_KEY',
    baseURL: () => process.env.ADAPTION_BASE_URL || 'https://api.prod.adaptionlabs.ai/api/v1',
  },
};

const DEFAULT_PROVIDER = 'openrouter';
const clients = new Map(); // provider -> { key, baseURL, client }

function providerNames() {
  return Object.keys(PROVIDERS);
}

function isProvider(name) {
  return Object.prototype.hasOwnProperty.call(PROVIDERS, name);
}

function providerLabel(name) {
  return PROVIDERS[name]?.label || String(name || '');
}

/** True when the provider's API key is set. */
function hasProvider(name) {
  return isProvider(name) && Boolean(String(process.env[PROVIDERS[name].keyEnv] || '').trim());
}

/** Providers with a key, in a stable order. */
function enabledProviders() {
  return providerNames().filter(hasProvider);
}

/** The provider for new users and background jobs: AI_PROVIDER when it has a key, else the first one that does. */
function defaultProvider() {
  const wanted = String(process.env.AI_PROVIDER || '').trim().toLowerCase();
  if (isProvider(wanted) && hasProvider(wanted)) return wanted;
  if (hasProvider(DEFAULT_PROVIDER)) return DEFAULT_PROVIDER;
  return enabledProviders()[0] || DEFAULT_PROVIDER;
}

/** Retrying on the other provider is on unless AI_FALLBACK=off. */
function fallbackEnabled() {
  return String(process.env.AI_FALLBACK || 'on').trim().toLowerCase() !== 'off';
}

function missingKeyError(name) {
  const p = PROVIDERS[name];
  const err = new Error(`${p.keyEnv} is not set (fuenzer-bot onboard --section ai).`);
  err.code = 'AI_PROVIDER_NO_KEY';
  err.provider = name;
  return err;
}

/** OpenAI client for a provider. Recreated when the key or base URL changes (e.g. after a config reload). */
function clientFor(name) {
  if (!isProvider(name)) throw new Error(`Unknown AI provider: ${name}`);
  const p = PROVIDERS[name];
  const key = String(process.env[p.keyEnv] || '').trim();
  if (!key) throw missingKeyError(name);
  const baseURL = p.baseURL();
  const cached = clients.get(name);
  if (cached && cached.key === key && cached.baseURL === baseURL) return cached.client;
  const client = new OpenAI({ baseURL, apiKey: key });
  clients.set(name, { key, baseURL, client });
  return client;
}

/** For tests: drop cached clients. */
function resetClients() {
  clients.clear();
}

module.exports = {
  PROVIDERS,
  DEFAULT_PROVIDER,
  providerNames,
  isProvider,
  providerLabel,
  hasProvider,
  enabledProviders,
  defaultProvider,
  fallbackEnabled,
  clientFor,
  resetClients,
};
