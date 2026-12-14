// Reading and writing the bot's configuration (docs/PLANNING.md §11.5).
//
// - .env holds secrets only and is always written with mode 600.
// - config.json holds settings: { platforms, service, env: { KEY: value } }.
// - Load order, first wins: real environment → .env → config.json "env" (bridged into
//   process.env, so existing code that reads process.env.X keeps working unchanged).
//
// Never log a value read from either file.

const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');
const paths = require('./paths');
const { PLATFORMS, isSecret } = require('./schema');

const KEY_RE = /^[A-Za-z_][A-Za-z0-9_]*$/;
const BARE_RE = /^[A-Za-z0-9_./:@,+=-]*$/;

/** Quote a value so that dotenv.parse() returns it unchanged. */
function formatEnvValue(value) {
  const v = String(value);
  if (BARE_RE.test(v)) return v;
  if (!v.includes("'")) return `'${v}'`;
  if (!v.includes('"') && !v.includes('\\') && !v.includes('\n')) return `"${v}"`;
  if (!v.includes('`')) return `\`${v}\``;
  throw new Error('This value mixes single quotes, double quotes and backticks; .env cannot store it.');
}

/**
 * Index just past the closing quote `q` in `s`, starting at `from`; -1 when not closed.
 * Like dotenv, a backslash escapes only inside double quotes; single quotes and backticks are literal.
 */
function closingQuote(s, q, from) {
  for (let i = from; i < s.length; i++) {
    if (q === '"' && s[i] === '\\') {
      i++;
      continue;
    }
    if (s[i] === q) return i + 1;
  }
  return -1;
}

/**
 * Apply updates to the text of a .env file, keeping comments, blank lines and unrelated keys.
 * `updates` maps KEY → string (set) or null/undefined (remove). New keys are appended.
 */
function updateEnvText(text, updates) {
  for (const key of Object.keys(updates)) {
    if (!KEY_RE.test(key)) throw new Error(`Invalid variable name: ${key}`);
  }
  const lines = text ? text.replace(/\r\n/g, '\n').split('\n') : [];
  if (lines.length && lines[lines.length - 1] === '') lines.pop();

  const out = [];
  const written = new Set();
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const m = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_.-]*)\s*=(.*)$/.exec(line);
    if (!m) {
      out.push(line);
      continue;
    }
    // Find where this entry ends (quoted values may span several lines).
    let end = i;
    const rest = m[2].trimStart();
    const q = rest[0];
    if (q === '"' || q === "'" || q === '`') {
      let closed = closingQuote(rest, q, 1) !== -1;
      while (!closed && end + 1 < lines.length) {
        end++;
        closed = closingQuote(lines[end], q, 0) !== -1;
      }
    }
    const key = m[1];
    if (Object.prototype.hasOwnProperty.call(updates, key)) {
      const value = updates[key];
      if (value !== null && value !== undefined && !written.has(key)) {
        out.push(`${key}=${formatEnvValue(value)}`);
      }
      written.add(key);
    } else {
      for (let j = i; j <= end; j++) out.push(lines[j]);
    }
    i = end;
  }
  for (const [key, value] of Object.entries(updates)) {
    if (!written.has(key) && value !== null && value !== undefined) {
      out.push(`${key}=${formatEnvValue(value)}`);
    }
  }
  return out.length ? `${out.join('\n')}\n` : '';
}

function writeFileAtomic(file, text) {
  const dir = path.dirname(file);
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const tmp = path.join(dir, `.${path.basename(file)}.${process.pid}.tmp`);
  fs.writeFileSync(tmp, text, { mode: 0o600 });
  fs.renameSync(tmp, file);
  fs.chmodSync(file, 0o600);
}

function readEnvFile(file = paths.envFile()) {
  if (!fs.existsSync(file)) return {};
  return dotenv.parse(fs.readFileSync(file));
}

function writeEnvFile(updates, file = paths.envFile()) {
  const before = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
  writeFileAtomic(file, updateEnvText(before, updates));
}

function readConfig(file = paths.configFile()) {
  if (!fs.existsSync(file)) return {};
  const text = fs.readFileSync(file, 'utf8');
  try {
    const parsed = JSON.parse(text);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('not an object');
    return parsed;
  } catch (err) {
    throw new Error(`${file} is not valid JSON (${err.message}). Fix it or run: fuenzer-bot onboard`);
  }
}

function writeConfig(config, file = paths.configFile()) {
  writeFileAtomic(file, `${JSON.stringify(config, null, 2)}\n`);
}

/**
 * Save settings and secrets in one go: secret keys go to .env, the rest to config.json "env".
 * A null value removes the key from both places.
 */
function saveValues(values, { envFile = paths.envFile(), configFile = paths.configFile() } = {}) {
  const secretUpdates = {};
  const config = readConfig(configFile);
  const env = { ...(config.env || {}) };
  let configChanged = false;
  for (const [key, value] of Object.entries(values)) {
    if (!KEY_RE.test(key)) throw new Error(`Invalid variable name: ${key}`);
    if (isSecret(key)) {
      secretUpdates[key] = value;
      if (key in env) {
        delete env[key];
        configChanged = true;
      }
    } else {
      if (value === null || value === undefined) delete env[key];
      else env[key] = String(value);
      configChanged = true;
      secretUpdates[key] = null; // a setting never stays in .env next to the secrets
    }
  }
  writeEnvFile(secretUpdates, envFile);
  if (configChanged) writeConfig({ ...config, env }, configFile);
}

let loaded = null;
/** Keys this module put into process.env (from the files, not from the real environment). */
const fromFiles = new Set();

/**
 * Load .env and config.json into process.env without overriding variables that are already
 * set. Safe to call more than once; pass { force: true } to read the files again (values that
 * came from the files earlier are dropped first, real environment variables are kept).
 */
function loadEnvironment({ force = false } = {}) {
  if (loaded && !force) return loaded;
  for (const k of fromFiles) delete process.env[k];
  fromFiles.clear();
  const legacy = paths.isLegacy();
  const envFile = paths.envFile();
  const configFile = paths.configFile();

  if (fs.existsSync(envFile)) {
    const parsed = dotenv.parse(fs.readFileSync(envFile));
    for (const [k, v] of Object.entries(parsed)) {
      if (process.env[k] === undefined) {
        process.env[k] = v;
        fromFiles.add(k);
      }
    }
  }

  const config = readConfig(configFile);
  for (const [k, v] of Object.entries(config.env || {})) {
    if (v === null || v === undefined || typeof v === 'object') continue;
    if (process.env[k] === undefined) {
      process.env[k] = String(v);
      fromFiles.add(k);
    }
  }

  loaded = { legacy, envFile, configFile, config };
  return loaded;
}

/**
 * Whether a platform should start. config.json "platforms" decides when it names the platform;
 * otherwise the pre-CLI behaviour applies: WhatsApp always, the others when their token is set.
 */
function platformEnabled(name, config = {}, env = process.env) {
  if (!PLATFORMS.includes(name)) throw new Error(`Unknown platform: ${name}`);
  const chosen = config && config.platforms;
  if (chosen && typeof chosen[name] === 'boolean') return chosen[name];
  switch (name) {
    case 'whatsapp':
      return true;
    case 'telegram':
      return Boolean(env.TELEGRAM_BOT_TOKEN);
    case 'discord':
      return Boolean(env.DISCORD_BOT_TOKEN);
    case 'slack':
      return Boolean(env.SLACK_BOT_TOKEN && env.SLACK_APP_TOKEN);
    default:
      return false;
  }
}

module.exports = {
  formatEnvValue,
  updateEnvText,
  readEnvFile,
  writeEnvFile,
  readConfig,
  writeConfig,
  saveValues,
  loadEnvironment,
  platformEnabled,
};
