// `fuenzer-bot onboard [--section <name>]`: the setup wizard.
// Every section can be re-run alone. Enter keeps a saved value; secrets use masked input and
// are written only to ~/.fuenzer-bot/.env (mode 600). Settings go to config.json.
const fs = require('fs');
const path = require('path');
const paths = require('../config/paths');
const store = require('../config/store');
const { PLATFORMS, keysFor, OBSOLETE_KEYS } = require('../config/schema');
const validate = require('./validate');
const verify = require('./verify');
const { pc } = require('./ui');

const SECTIONS = [
  'platforms',
  'general',
  'whatsapp',
  'telegram',
  'discord',
  'slack',
  'database',
  'security',
  'ai',
  'integrations',
  'extras',
  'service',
];

const EXTRA_GROUPS = [
  { value: 'voice', label: 'ElevenLabs voice notes', hint: 'morning briefing audio' },
  { value: 'browser', label: 'Browserbase cloud browser', hint: '/browse' },
  { value: 'google', label: 'Google Apps Script', hint: 'customer service sheet: /ask, /feedback' },
  { value: 'converters', label: 'Converters', hint: 'remove.bg, HCTI, CloudConvert' },
  { value: 'utilities', label: 'Weather', hint: 'OpenWeather' },
  { value: 'monitor', label: 'Server monitor', hint: 'URLs to ping' },
];

/** Prompts with a hint and a check, for extras keys that have a format. */
const EXTRA_PROMPTS = {
  MONITOR_URLS: { message: 'Websites to check, comma separated', placeholder: 'https://example.com,https://api.example.com' },
  MONITOR_LABELS: {
    message: 'Names for those websites, same order, comma separated (optional; empty = the domain)',
    placeholder: 'My Shop,API,Portfolio',
  },
  MONITOR_CRON: {
    message: 'When to check them, as cron (optional; empty = 0 6 * * *, daily 06:00; */5 * * * * = every 5 minutes)',
    placeholder: '0 6 * * *',
    check: validate.cronExpression,
  },
};

/** Shortlist for MONITOR_TZ; any other IANA zone can be typed in. */
const COMMON_TIME_ZONES = [
  { value: 'Asia/Jakarta', label: 'WIB', hint: 'Asia/Jakarta, UTC+7' },
  { value: 'Asia/Makassar', label: 'WITA', hint: 'Asia/Makassar, UTC+8' },
  { value: 'Asia/Jayapura', label: 'WIT', hint: 'Asia/Jayapura, UTC+9' },
  { value: 'UTC', label: 'UTC' },
];

const PLATFORM_LABELS = {
  whatsapp: { label: 'WhatsApp', hint: 'linked device, QR or pairing code' },
  telegram: { label: 'Telegram', hint: 'bot token from @BotFather' },
  discord: { label: 'Discord', hint: 'bot token, Message Content intent' },
  slack: { label: 'Slack', hint: 'Socket Mode: xoxb- and xapp- tokens' },
};

/** Files the wizard writes: always the home dir, also when the app runs in the old layout. */
function targets() {
  const home = paths.homeDir();
  return { envFile: path.join(home, '.env'), configFile: path.join(home, 'config.json') };
}

function currentValues(t = targets()) {
  return { ...(store.readConfig(t.configFile).env || {}), ...store.readEnvFile(t.envFile) };
}

/** Values worth importing from an old .env (placeholders from .env.example are skipped). */
function importableValues(oldEnv) {
  const out = {};
  for (const [k, v] of Object.entries(oldEnv)) {
    if (k === 'NODE_ENV' || OBSOLETE_KEYS.includes(k)) continue;
    if (!validate.isPlaceholder(v)) out[k] = v;
  }
  return out;
}

async function createWizard() {
  const p = await import('@clack/prompts');
  const t = targets();

  const bail = (v) => {
    if (p.isCancel(v)) {
      p.cancel('Setup stopped. Sections you finished are saved; run `fuenzer-bot onboard` to continue.');
      process.exit(0);
    }
    return v;
  };

  const values = () => currentValues(t);
  const save = (obj) => store.saveValues(obj, t);
  const saveConfigPart = (patch) => store.writeConfig({ ...store.readConfig(t.configFile), ...patch }, t.configFile);

  /** Ask a secret; Enter keeps the saved one. */
  async function secret(key, message, { optional = false, check } = {}) {
    const current = values()[key];
    const keep = current && !validate.isPlaceholder(current);
    const v = bail(
      await p.password({
        message: `${message}${keep ? pc.dim(' (Enter keeps the saved one)') : optional ? pc.dim(' (optional, Enter skips)') : ''}`,
        mask: '•',
        validate: (x) => {
          const s = String(x || '').trim();
          if (!s) return keep || optional ? undefined : 'Required';
          return check ? check(s) : undefined;
        },
      })
    );
    const s = String(v || '').trim();
    return s || (keep ? current : '');
  }

  /** Ask a plain setting with the saved value as the default. */
  async function text(key, message, { placeholder, optional = true, check, fallback } = {}) {
    const current = values()[key];
    const v = bail(
      await p.text({
        message,
        placeholder,
        initialValue: current && !validate.isPlaceholder(current) ? current : fallback || '',
        validate: (x) => {
          const s = String(x || '').trim();
          if (!s) return optional ? undefined : 'Required';
          return check ? check(s) : undefined;
        },
      })
    );
    return String(v || '').trim();
  }

  /** MONITOR_TZ: server time, a short list, the zone already saved, or any IANA name. */
  async function timeZone(key) {
    const current = values()[key];
    const serverZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    const options = [
      { value: '', label: 'Server time', hint: `no MONITOR_TZ; this machine is on ${serverZone}` },
      ...COMMON_TIME_ZONES,
    ];
    if (current && !options.some((o) => o.value === current) && !validate.timeZone(current)) {
      options.push({ value: current, label: current, hint: 'saved' });
    }
    options.push({ value: '__other', label: 'Other…', hint: 'type a name such as Europe/Berlin or America/New_York' });
    const pick = bail(
      await p.select({
        message: 'Time zone for the monitor schedule',
        options,
        initialValue: options.some((o) => o.value === current) ? current : '',
      })
    );
    if (pick !== '__other') return pick;
    return text(key, 'Time zone (IANA name, e.g. Europe/Berlin)', {
      optional: false,
      check: validate.timeZone,
      placeholder: 'Europe/Berlin',
    });
  }

  /** Verify with a spinner; on failure offer to type it again. Returns the result. */
  async function verifyLoop(label, ask, check) {
    for (;;) {
      const value = await ask();
      if (!value) return { value: '', result: null };
      const s = p.spinner();
      s.start(`Checking ${label}…`);
      const r = await check(value);
      if (r.ok) {
        s.stop(`${pc.green('✔')} ${label}: ${r.detail}`);
        return { value, result: r };
      }
      s.stop(`${pc.red('✖')} ${label}: ${r.detail}`);
      const again = bail(await p.confirm({ message: 'Enter it again?', initialValue: true }));
      if (!again) return { value, result: r };
    }
  }

  /** Offer to create or record the tables through DATABASE_URL. Never drops anything. */
  async function migrateStep(dbUrl) {
    const db = require('../db/migrate');
    const s = p.spinner();
    s.start('Connecting to the database…');
    let client;
    try {
      client = await db.connect(dbUrl);
      const st = await db.status(client);
      s.stop(`${pc.green('✔')} Database reachable: ${st.applied.length}/${st.files.length} migrations applied`);
      if (st.tables.foreign.length) {
        const list = st.tables.foreign.map((f) => `${f.table} (missing ${f.missing.join(', ')})`).join('\n');
        p.log.warn(`These tables exist but look like another app's:\n${list}\nNothing is changed. Use a separate Supabase project for the bot.`);
        return;
      }
      if (!st.pending.length) return;
      const handMade = st.tables.present.length > 0 && st.applied.length === 0;
      const action = bail(
        await p.select({
          message: handMade
            ? `The bot tables already exist (${st.tables.present.length}/${Object.keys(db.EXPECTED_COLUMNS).length}) but no migration is recorded.`
            : `${st.pending.length} migration(s) pending. Run them now?`,
          options: handMade
            ? st.tables.absent.length
              ? [
                  { value: 'migrate', label: 'Run the migrations', hint: `creates ${st.tables.absent.join(', ')}; keeps rows, turns on RLS for the bot's tables` },
                  { value: 'baseline', label: 'Record them as applied (runs no SQL)', hint: 'missing tables stay missing' },
                  { value: 'skip', label: 'Skip' },
                ]
              : [
                  { value: 'baseline', label: 'Record them as applied (runs no SQL)', hint: 'tables made by hand from the README' },
                  { value: 'migrate', label: 'Run the migrations', hint: 'adds only what is missing; keeps rows, turns on RLS for the bot tables' },
                  { value: 'skip', label: 'Skip' },
                ]
            : [
                { value: 'migrate', label: 'Run them now' },
                { value: 'skip', label: 'Skip (fuenzer-bot db migrate later)' },
              ],
        })
      );
      if (action === 'skip') return;
      const r = await db.migrate(client, { baseline: action === 'baseline' });
      p.log.success(action === 'baseline' ? `Recorded ${r.recorded.length} migration(s); no SQL was run.` : `Applied: ${r.ran.join(', ')}`);
    } catch (err) {
      if (client) p.log.error(err.message);
      else s.stop(`${pc.red('✖')} ${err.message}`);
      p.log.info('Try again later with: fuenzer-bot db migrate (or paste the SQL: fuenzer-bot db sql)');
    } finally {
      if (client) await client.end().catch(() => {});
    }
  }

  const sections = {
    async platforms() {
      const config = store.readConfig(t.configFile);
      const env = values();
      const initial = PLATFORMS.filter((name) => store.platformEnabled(name, config, env));
      const chosen = bail(
        await p.multiselect({
          message: 'Which chat platforms should the bot use? (space to toggle)',
          options: PLATFORMS.map((value) => ({ value, ...PLATFORM_LABELS[value] })),
          initialValues: initial.length ? initial : ['telegram'],
          required: true,
        })
      );
      saveConfigPart({ platforms: Object.fromEntries(PLATFORMS.map((name) => [name, chosen.includes(name)])) });
    },

    async general() {
      const owner = await text('BOT_OWNER_NAME', 'Your name (the AI introduces itself as your assistant; shown in /about)', {
        placeholder: 'e.g. Sam',
      });
      const lang = bail(
        await p.select({
          message: 'Default language for new users',
          options: [
            { value: 'en', label: 'English' },
            { value: 'id', label: 'Bahasa Indonesia' },
          ],
          initialValue: values().DEFAULT_LANGUAGE === 'id' ? 'id' : 'en',
        })
      );
      const port = await text('PORT', 'Port for the release webhook (POST /webhook-release)', {
        fallback: '3000',
        optional: false,
        check: validate.port,
      });
      save({ BOT_OWNER_NAME: owner || null, DEFAULT_LANGUAGE: lang, PORT: port });
    },

    async whatsapp() {
      p.note(
        'The bot runs as a linked device of a WhatsApp number (best: a separate number for the bot).',
        'WhatsApp'
      );
      const phone = validate.normalizePhone(
        await text('WA_PHONE_NUMBER', 'Bot WhatsApp number (country code, digits only)', {
          placeholder: '6281234567890',
          check: (s) => validate.phone(validate.normalizePhone(s)),
        })
      );
      const admins = await text('ADMIN_WA_NUMBERS', 'Admin WhatsApp numbers (yours), comma-separated', {
        placeholder: '6281234567890',
      });
      save({
        WA_PHONE_NUMBER: phone || null,
        ADMIN_WA_NUMBERS: admins ? validate.normalizeIdList(admins.replace(/\+/g, '')) : null,
      });

      const { linkedAccount, accountNumber, waLogin } = require('./wa');
      const me = linkedAccount(paths.waSession());
      if (me) {
        p.log.success(`WhatsApp is already linked (${accountNumber(me)}).`);
        return;
      }
      const how = bail(
        await p.select({
          message: 'Link WhatsApp now?',
          options: [
            { value: 'qr', label: 'Scan a QR code', hint: 'needs a phone with the camera' },
            { value: 'pairing', label: 'Enter a pairing code', hint: phone ? `for ${phone}` : 'needs the bot number', disabled: !phone },
            { value: 'later', label: 'Later', hint: 'fuenzer-bot wa login' },
          ],
          initialValue: 'qr',
        })
      );
      if (how === 'later') return;
      try {
        await waLogin({ pairing: how === 'pairing', phone });
      } catch (err) {
        p.log.error(`${err.message}\nYou can retry later: fuenzer-bot wa login${how === 'pairing' ? ' --pairing' : ''}`);
      }
    },

    async telegram() {
      p.note('Create a bot with @BotFather (/newbot) and copy its token.', 'Telegram');
      const { value, result } = await verifyLoop(
        'Telegram token',
        () => secret('TELEGRAM_BOT_TOKEN', 'Telegram bot token', { check: validate.telegramToken }),
        verify.telegram
      );
      const admins = await text('ADMIN_TELE_IDS', 'Admin Telegram user IDs, comma-separated (get yours from @userinfobot)', {
        check: (s) => validate.idList(s, { digits: true }),
      });
      save({
        TELEGRAM_BOT_TOKEN: value || null,
        TELEGRAM_BOT_USERNAME: result && result.ok ? result.username : values().TELEGRAM_BOT_USERNAME || null,
        ADMIN_TELE_IDS: admins ? validate.normalizeIdList(admins) : null,
      });
    },

    async discord() {
      p.note(
        'Discord Developer Portal → your app → Bot: copy the token and enable "Message Content Intent".',
        'Discord'
      );
      const { value } = await verifyLoop(
        'Discord token',
        () => secret('DISCORD_BOT_TOKEN', 'Discord bot token'),
        verify.discord
      );
      const admins = await text('ADMIN_DISCORD_IDS', 'Admin Discord user IDs, comma-separated', {
        check: (s) => validate.idList(s, { digits: true }),
      });
      const channels = await text('DISCORD_MONITOR_CHANNELS', 'Channel IDs to buffer for briefings (optional)');
      save({
        DISCORD_BOT_TOKEN: value || null,
        ADMIN_DISCORD_IDS: admins ? validate.normalizeIdList(admins) : null,
        DISCORD_MONITOR_CHANNELS: channels ? validate.normalizeIdList(channels) : null,
      });
    },

    async slack() {
      p.note('Slack app with Socket Mode: a bot token (xoxb-) and an app-level token (xapp-, connections:write).', 'Slack');
      const { value } = await verifyLoop(
        'Slack bot token',
        () => secret('SLACK_BOT_TOKEN', 'Slack bot token (xoxb-…)', { check: validate.slackBotToken }),
        verify.slack
      );
      const appToken = await secret('SLACK_APP_TOKEN', 'Slack app-level token (xapp-…)', { check: validate.slackAppToken });
      const signing = await secret('SLACK_SIGNING_SECRET', 'Slack signing secret', { optional: true });
      const admins = await text('ADMIN_SLACK_IDS', 'Admin Slack member IDs, comma-separated (U0123…)');
      const channels = await text('SLACK_MONITOR_CHANNELS', 'Channel IDs to buffer for briefings (optional)');
      save({
        SLACK_BOT_TOKEN: value || null,
        SLACK_APP_TOKEN: appToken || null,
        SLACK_SIGNING_SECRET: signing || null,
        ADMIN_SLACK_IDS: admins ? validate.normalizeIdList(admins) : null,
        SLACK_MONITOR_CHANNELS: channels ? validate.normalizeIdList(channels) : null,
      });
    },

    async database() {
      p.note('Supabase → Project Settings → API: the project URL and the secret (service role) key.', 'Supabase');
      const url = await text('SUPABASE_URL', 'Supabase project URL', {
        placeholder: 'https://abcd1234.supabase.co',
        optional: false,
        check: validate.httpUrl,
      });
      const { value, result } = await verifyLoop(
        'Supabase',
        () => secret('SUPABASE_SECRET_KEY', 'Supabase secret key'),
        (key) => verify.supabaseTables(url, key).then((r) => (r.missing && r.missing.length ? { ...r, ok: true } : r))
      );
      save({ SUPABASE_URL: url, SUPABASE_SECRET_KEY: value || null });
      if (result && result.missing && result.missing.length) {
        p.log.warn(`Missing tables: ${result.missing.join(', ')}.`);
      }

      p.note(
        'Optional: lets the wizard create the tables for you.\n' +
          'Supabase → Connect → Session pooler → URI (works over IPv4),\n' +
          'with [YOUR-PASSWORD] replaced by the database password.\n' +
          'Skip it to paste the SQL yourself: fuenzer-bot db sql',
        'DATABASE_URL'
      );
      const dbUrl = await secret('DATABASE_URL', 'DATABASE_URL (postgresql://…)', {
        optional: true,
        check: validate.postgresUrl,
      });
      save({ DATABASE_URL: dbUrl || null });
      if (!dbUrl) {
        if (result && result.missing && result.missing.length) {
          p.log.info('Create the tables later: fuenzer-bot db sql, then paste it in Supabase → SQL Editor.');
        }
        return;
      }
      await migrateStep(dbUrl);
    },

    async security() {
      const env = values();
      if (env.ENCRYPTION_KEY && !validate.isPlaceholder(env.ENCRYPTION_KEY)) {
        p.log.info('ENCRYPTION_KEY is kept. It is never changed: that would make stored encrypted data unreadable.');
      } else {
        save({ ENCRYPTION_KEY: validate.generateSecret(32) });
        p.log.success(`ENCRYPTION_KEY generated and saved in ${t.envFile}. Back up this file: without the key, encrypted data cannot be read.`);
      }

      const hasSecret = env.AUTO_BROADCAST_RELEASE && !validate.isPlaceholder(env.AUTO_BROADCAST_RELEASE);
      const choice = bail(
        await p.select({
          message: 'Release webhook secret (AUTO_BROADCAST_RELEASE, used by GitHub Actions to announce releases)',
          options: [
            ...(hasSecret ? [{ value: 'keep', label: 'Keep the saved secret' }] : []),
            { value: 'generate', label: 'Generate a new secret' },
            { value: 'paste', label: 'Enter my own' },
            { value: 'skip', label: hasSecret ? 'Remove it (webhook closed)' : 'Skip (webhook closed)' },
          ],
          initialValue: hasSecret ? 'keep' : 'skip',
        })
      );
      if (choice === 'generate') {
        const s = validate.generateSecret(24);
        save({ AUTO_BROADCAST_RELEASE: s });
        p.note(`${s}\n\nStore it as the GitHub Actions secret AUTO_BROADCAST_RELEASE.\nIt is shown only now.`, 'Webhook secret');
      } else if (choice === 'paste') {
        const s = await secret('AUTO_BROADCAST_RELEASE', 'Webhook secret');
        save({ AUTO_BROADCAST_RELEASE: s || null });
      } else if (choice === 'skip') {
        save({ AUTO_BROADCAST_RELEASE: null });
      }
    },

    async ai() {
      const { AI_MODELS } = require('../services/aiPreferenceService');
      p.note(
        [
          'AI chat, natural-language actions and briefings use one or both providers:',
          '  OpenRouter  https://openrouter.ai/keys',
          '  Adaption    https://adaptionlabs.ai (hosted open-weight models: DeepSeek, GLM, SEA-LION)',
          'With an Adaption key, Adaption drives the AI Harness (tool calls); OpenRouter stays the default chat.',
        ].join('\n'),
        'AI'
      );
      const { value: openrouterKey } = await verifyLoop(
        'OpenRouter key',
        () => secret('OPENROUTER_API_KEY', 'OpenRouter API key', { optional: true }),
        verify.openrouter
      );
      const { value: adaptionKey } = await verifyLoop(
        'Adaption key',
        () => secret('ADAPTION_API_KEY', 'Adaption API key (pt_live_…)', { optional: true }),
        (k) => verify.adaption(k)
      );
      const providers = [openrouterKey && 'openrouter', adaptionKey && 'adaption'].filter(Boolean);
      const modelsOf = (provider) =>
        Object.entries(AI_MODELS)
          .filter(([, m]) => m.provider === provider)
          .map(([alias, m]) => ({ value: alias, label: `${alias}`, hint: m.name }));
      const current = values();
      const pick = async (message, options, saved) =>
        bail(await p.select({ message, options, initialValue: options.some((o) => o.value === saved) ? saved : options[0].value }));

      let provider = providers[0] || '';
      if (providers.length === 2) {
        provider = await pick(
          'Default provider for chat and background jobs',
          [
            { value: 'openrouter', label: 'OpenRouter', hint: 'recommended' },
            { value: 'adaption', label: 'Adaption' },
          ],
          current.AI_PROVIDER || 'openrouter'
        );
      }
      const changes = {
        OPENROUTER_API_KEY: openrouterKey || null,
        ADAPTION_API_KEY: adaptionKey || null,
        AI_PROVIDER: providers.length === 2 && provider !== 'openrouter' ? provider : null,
      };
      if (providers.length) {
        const usable = providers.flatMap(modelsOf);
        changes.AI_DEFAULT_MODEL =
          (await pick('Default chat model (users can still /switch)', [{ value: '', label: 'Provider default', hint: provider === 'adaption' ? 'deepseek' : 'gpt-oss' }, ...usable], current.AI_DEFAULT_MODEL || '')) || null;
      }
      if (adaptionKey) {
        changes.AI_HARNESS_MODEL =
          (await pick('Model that drives the AI Harness (tool calls, integrations)', [{ value: '', label: 'deepseek', hint: 'default: cheap, 1M context' }, ...modelsOf('adaption').filter((o) => o.value !== 'deepseek'), ...(openrouterKey ? modelsOf('openrouter') : [])], current.AI_HARNESS_MODEL || '')) || null;
      } else {
        changes.AI_HARNESS_MODEL = null;
      }
      if (providers.length === 2) {
        const fallback = bail(await p.confirm({ message: 'If one provider fails, retry once on the other?', initialValue: current.AI_FALLBACK !== 'off' }));
        changes.AI_FALLBACK = fallback ? null : 'off';
      }
      const gemma = await text('GEMMA_MODEL', 'Model for briefings (optional: alias or model ID)', {
        placeholder: 'google/gemma-4-26b-a4b-it',
      });
      changes.GEMMA_MODEL = gemma || null;
      save(changes);
    },

    async integrations() {
      await require('./integrations').wizardSection({ p, bail, secret, text, verifyLoop, values, save });
    },

    async extras() {
      const env = values();
      const initial = EXTRA_GROUPS.filter((g) =>
        keysFor(g.value).some((k) => env[k.key] && !validate.isPlaceholder(env[k.key]))
      ).map((g) => g.value);
      const groups = bail(
        await p.multiselect({
          message: 'Optional features to set up now (space to toggle, Enter to continue)',
          options: EXTRA_GROUPS,
          initialValues: initial,
          required: false,
        })
      );
      for (const group of groups) {
        p.log.step(EXTRA_GROUPS.find((g) => g.value === group).label);
        const out = {};
        for (const k of keysFor(group)) {
          const prompt = EXTRA_PROMPTS[k.key] || {};
          if (k.key === 'MONITOR_TZ') {
            out[k.key] = (await timeZone(k.key)) || null;
            continue;
          }
          out[k.key] = k.secret
            ? (await secret(k.key, k.key, { optional: true })) || null
            : (await text(k.key, prompt.message || `${k.key} (optional)`, prompt)) || null;
        }
        save(out);
      }
    },

    async service() {
      const { installKind, inDocker } = require('./install-kind');
      const { availableBackends, installService, currentBackend } = require('./service');
      if (inDocker()) {
        p.note('In Docker the container is the service. On the host:\n  docker compose up -d\n  docker compose logs -f', 'Background service');
        return;
      }
      if (installKind().npx) {
        p.note('This copy runs from the npx cache. Install it permanently, then run:\n  npm i -g fuenzer-bot\n  fuenzer-bot service install', 'Background service');
        return;
      }
      const { backend } = await currentBackend();
      if (backend) {
        const st = await backend.status();
        if (st.running) {
          const again = bail(await p.confirm({ message: `The bot runs as a ${backend.name} service. Restart it to apply the changes?`, initialValue: true }));
          if (again) await backend.restart();
          return;
        }
      }
      const options = await availableBackends();
      const pick = bail(
        await p.select({
          message: 'Run the bot in the background and start it on boot?',
          options: [
            ...options.map((value) => ({
              value,
              label: value === 'pm2' ? 'Yes, with PM2' : 'Yes, with systemd',
              hint: value === 'pm2' ? 'recommended' : 'needs sudo',
            })),
            { value: 'no', label: 'Not now', hint: 'fuenzer-bot start (foreground) or service install later' },
          ],
          initialValue: options[0] || 'no',
        })
      );
      if (!options.length) p.log.warn('Neither PM2 nor systemd is available. Install PM2: npm i -g pm2');
      if (pick !== 'no') await installService(pick);
    },
  };

  return { p, t, bail, sections };
}

async function runOnboard({ section } = {}) {
  if (section && !SECTIONS.includes(section)) {
    throw new Error(`Unknown section "${section}". Sections: ${SECTIONS.join(', ')}`);
  }
  if (!process.stdin.isTTY) throw new Error('The wizard needs an interactive terminal.');
  const { p, t, bail, sections } = await createWizard();
  p.intro(pc.bold(' Fuenzer Bot setup '));

  // Old layout: offer to import its .env into ~/.fuenzer-bot.
  const oldEnvFile = path.join(paths.appRoot(), '.env');
  if (!fs.existsSync(t.envFile) && fs.existsSync(oldEnvFile) && !process.env.FUENZER_BOT_HOME) {
    p.note(
      `Found an existing setup in ${oldEnvFile}.\nThe wizard saves to ${paths.homeDir()}; once that has a .env, the bot uses it.`,
      'Existing setup'
    );
    const imp = bail(await p.confirm({ message: 'Import the values from the existing .env?', initialValue: true }));
    if (imp) {
      store.saveValues(importableValues(store.readEnvFile(oldEnvFile)), t);
      p.log.success('Imported. Secrets went to .env (mode 600), settings to config.json.');
    }
    const oldSession = path.join(paths.appRoot(), 'auth', 'whatsapp');
    if (fs.existsSync(path.join(oldSession, 'creds.json'))) {
      p.log.warn(
        'The WhatsApp session is not copied automatically. With the bot stopped, run:\n' +
          `  mkdir -p ${paths.homeDir()}/auth && cp -a ${oldSession} ${paths.homeDir()}/auth/`
      );
    }
  }

  if (section) {
    await sections[section]();
  } else {
    for (const name of SECTIONS) {
      if (PLATFORMS.includes(name)) {
        const config = store.readConfig(t.configFile);
        if (!store.platformEnabled(name, config, currentValues(t))) continue;
      }
      if (name === 'service') {
        p.log.step('Quick check');
        const { runDoctor } = require('./doctor');
        await runDoctor({ quick: true });
      }
      p.log.step(name[0].toUpperCase() + name.slice(1));
      await sections[name]();
    }
  }
  p.outro(`Saved to ${paths.homeDir()}. Check everything with: fuenzer-bot doctor`);
}

module.exports = { runOnboard, SECTIONS, importableValues, currentValues };
