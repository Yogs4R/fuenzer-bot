// `fuenzer-bot doctor [--quick]`: one ✔/✖/! line per check, with the fix under each problem.
// --quick skips every network call. Paid or slow APIs (ElevenLabs, Browserbase) are never called.
const fs = require('fs');
const net = require('net');
const paths = require('../config/paths');
const { loadEnvironment, platformEnabled } = require('../config/store');
const { PLATFORMS } = require('../config/schema');
const { BACKENDS } = require('../service');
const { which } = require('../service/run');
const { installKind } = require('./install-kind');
const { lockedPid } = require('./guard');
const { linkedAccount, accountNumber } = require('./wa');
const validate = require('./validate');
const verify = require('./verify');
const { pc } = require('./ui');

const NODE_MIN = '22.12.0';

function versionAtLeast(have, min) {
  const a = have.split('.').map(Number);
  const b = min.split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) > (b[i] || 0);
  }
  return true;
}

const pass = (detail) => ({ status: 'ok', detail });
const failed = (detail, fix) => ({ status: 'fail', detail, fix });
const warned = (detail, fix) => ({ status: 'warn', detail, fix });
const skipped = (detail) => ({ status: 'skip', detail });

function has(env, key) {
  return Boolean(env[key] && String(env[key]).trim() && !validate.isPlaceholder(env[key]));
}

/**
 * Checks that need no network. `ctx` = { env, config, legacy, envFile, kind, nodeVersion,
 * sessionLinked, ffmpeg, envMode }. Pure, so it can be tested with a fake context.
 */
/** AI settings that point to a provider without a key, or are not valid values (docs/PLANNING.md §13.4). */
function aiSettingProblems(env) {
  const { resolveModelId, providerOfModel } = require('../services/aiPreferenceService');
  const keyFor = { openrouter: 'OPENROUTER_API_KEY', adaption: 'ADAPTION_API_KEY' };
  const problems = [];
  const provider = String(env.AI_PROVIDER || '').trim().toLowerCase();
  if (provider && !keyFor[provider]) {
    problems.push(`AI_PROVIDER=${env.AI_PROVIDER} is not a provider (openrouter or adaption)`);
  } else if (provider && !has(env, keyFor[provider])) {
    problems.push(`AI_PROVIDER=${provider} but ${keyFor[provider]} is not set: the other provider is used`);
  }
  for (const key of ['AI_DEFAULT_MODEL', 'AI_HARNESS_MODEL', 'GEMMA_MODEL']) {
    const value = String(env[key] || '').trim();
    if (!value) continue;
    const runsOn = providerOfModel(resolveModelId(value));
    if (!has(env, keyFor[runsOn])) {
      problems.push(`${key}=${value} runs on ${runsOn} but ${keyFor[runsOn]} is not set${key === 'GEMMA_MODEL' ? '' : ': the default is used'}`);
    }
  }
  const fallback = String(env.AI_FALLBACK || '').trim().toLowerCase();
  if (fallback && !['on', 'off'].includes(fallback)) problems.push(`AI_FALLBACK must be on or off (is ${env.AI_FALLBACK})`);
  return problems;
}

function localChecks(ctx) {
  const { env, config } = ctx;
  const on = (p) => platformEnabled(p, config, env);
  const out = [];
  const add = (label, result) => out.push({ label, ...result });

  add(
    'Node.js',
    versionAtLeast(ctx.nodeVersion, NODE_MIN)
      ? pass(`v${ctx.nodeVersion}`)
      : failed(`v${ctx.nodeVersion} is too old (need ${NODE_MIN}+)`, 'Install Node.js 22 LTS, e.g. with the installer: install.sh')
  );

  if (ctx.kind.npx) {
    add('Install', warned('running from the npx cache', 'Install permanently before `service install`: npm i -g fuenzer-bot'));
  } else {
    add('Install', pass(ctx.kind.git ? `git checkout (${ctx.kind.root})` : `npm (${ctx.kind.root})`));
  }

  if (ctx.envMode === null) {
    add('Config file', failed(`${ctx.envFile} not found`, 'Run: fuenzer-bot onboard'));
  } else if (ctx.envMode & 0o077) {
    add(
      'Config file',
      warned(`${ctx.envFile} is readable by other users (mode ${(ctx.envMode & 0o777).toString(8)})`, `chmod 600 ${ctx.envFile}`)
    );
  } else {
    add('Config file', pass(`${ctx.envFile}${ctx.legacy ? ' (old layout in the app folder)' : ''}`));
  }

  const enabled = PLATFORMS.filter(on);
  add(
    'Platforms',
    enabled.length ? pass(enabled.join(', ')) : failed('no platform enabled', 'Run: fuenzer-bot onboard --section platforms')
  );

  if (on('whatsapp')) {
    add(
      'WhatsApp session',
      ctx.sessionLinked
        ? pass(`linked (${ctx.sessionLinked})`)
        : failed(`not linked (${ctx.sessionDir})`, 'Stop the bot, then run: fuenzer-bot wa login')
    );
    if (!has(env, 'ADMIN_WA_NUMBERS')) {
      add('WhatsApp admins', warned('ADMIN_WA_NUMBERS is empty: nobody can use admin commands', 'fuenzer-bot onboard --section whatsapp'));
    }
  }
  if (on('telegram')) {
    if (!has(env, 'TELEGRAM_BOT_TOKEN')) {
      add('Telegram token', failed('TELEGRAM_BOT_TOKEN is not set', 'fuenzer-bot onboard --section telegram'));
    } else if (validate.telegramToken(env.TELEGRAM_BOT_TOKEN)) {
      add('Telegram token', failed('TELEGRAM_BOT_TOKEN does not look like a BotFather token', 'fuenzer-bot onboard --section telegram'));
    } else {
      add('Telegram token', pass('set'));
    }
    if (!has(env, 'ADMIN_TELE_IDS')) add('Telegram admins', warned('ADMIN_TELE_IDS is empty', 'fuenzer-bot onboard --section telegram'));
  }
  if (on('discord')) {
    add(
      'Discord token',
      has(env, 'DISCORD_BOT_TOKEN') ? pass('set') : failed('DISCORD_BOT_TOKEN is not set', 'fuenzer-bot onboard --section discord')
    );
    if (!has(env, 'ADMIN_DISCORD_IDS')) add('Discord admins', warned('ADMIN_DISCORD_IDS is empty', 'fuenzer-bot onboard --section discord'));
  }
  if (on('slack')) {
    const missing = ['SLACK_BOT_TOKEN', 'SLACK_APP_TOKEN'].filter((k) => !has(env, k));
    add(
      'Slack tokens',
      missing.length ? failed(`${missing.join(', ')} not set`, 'fuenzer-bot onboard --section slack') : pass('set')
    );
    if (!has(env, 'ADMIN_SLACK_IDS')) add('Slack admins', warned('ADMIN_SLACK_IDS is empty', 'fuenzer-bot onboard --section slack'));
  }

  const db = ['SUPABASE_URL', 'SUPABASE_SECRET_KEY'].filter((k) => !has(env, k));
  add(
    'Supabase keys',
    db.length
      ? failed(`${db.join(', ')} not set: finance, reminders, briefings and logs are off`, 'fuenzer-bot onboard --section database')
      : pass('set')
  );

  if (!has(env, 'ENCRYPTION_KEY')) {
    add('Encryption key', failed('ENCRYPTION_KEY is not set: encrypted features refuse to run', 'fuenzer-bot onboard --section security'));
  } else if (!validate.strongEncryptionKey(env.ENCRYPTION_KEY)) {
    add(
      'Encryption key',
      warned(
        'ENCRYPTION_KEY is a passphrase, not a 32-byte key',
        'Keep it (changing it makes stored data unreadable); new installs get a random key from onboard'
      )
    );
  } else {
    add('Encryption key', pass('set'));
  }

  if (!has(env, 'OPENROUTER_API_KEY') && !has(env, 'ADAPTION_API_KEY')) {
    add('AI key', warned('Neither OPENROUTER_API_KEY nor ADAPTION_API_KEY is set: AI chat and summaries are off', 'fuenzer-bot onboard --section ai'));
  }
  for (const problem of aiSettingProblems(env)) {
    add('AI settings', warned(problem, 'fuenzer-bot onboard --section ai'));
  }
  if (!has(env, 'BOT_OWNER_NAME')) {
    add('Owner name', warned('BOT_OWNER_NAME is not set: the AI names no owner', 'fuenzer-bot onboard --section general'));
  }
  if (!has(env, 'AUTO_BROADCAST_RELEASE')) {
    add('Release webhook', warned('AUTO_BROADCAST_RELEASE is not set: POST /webhook-release is closed', 'fuenzer-bot onboard --section security'));
  }

  if (has(env, 'MONITOR_LABELS')) {
    const count = (v) => String(v || '').split(',').filter((x) => x.trim()).length;
    const labels = String(env.MONITOR_LABELS).split(',').length;
    const urls = count(env.MONITOR_URLS);
    if (labels > urls) {
      add('Monitor labels', warned(`MONITOR_LABELS has ${labels} names for ${urls} URL(s): the extra names are unused`, 'fuenzer-bot onboard --section extras'));
    }
  }
  if (has(env, 'MONITOR_CRON') && validate.cronExpression(env.MONITOR_CRON)) {
    add('Monitor schedule', warned(`MONITOR_CRON "${env.MONITOR_CRON}" is not valid: the monitor uses 0 6 * * *`, 'fuenzer-bot onboard --section extras'));
  }
  if (has(env, 'MONITOR_TZ') && validate.timeZone(env.MONITOR_TZ)) {
    add('Monitor time zone', warned(`MONITOR_TZ "${env.MONITOR_TZ}" is not a known time zone: the monitor uses the server time`, 'fuenzer-bot onboard --section extras'));
  }

  add(
    'ffmpeg',
    ctx.ffmpeg
      ? pass(ctx.ffmpeg)
      : warned('not found: stickers and audio/video conversion fail', 'sudo apt-get install -y ffmpeg   (or install.sh --provision)')
  );
  return out;
}

/** Whether a TCP port is free on this machine. */
function portFree(port) {
  return new Promise((resolve) => {
    const srv = net.createServer();
    srv.once('error', (err) => resolve(err.code === 'EADDRINUSE' ? false : null));
    srv.once('listening', () => srv.close(() => resolve(true)));
    srv.listen(port);
  });
}

async function botRunning() {
  if (lockedPid()) return true;
  for (const b of Object.values(BACKENDS)) {
    try {
      if ((await b.unavailable()) === null && (await b.status()).running) return true;
    } catch {
      // ignore
    }
  }
  return false;
}

async function networkChecks(env, config) {
  const on = (p) => platformEnabled(p, config, env);
  const out = [];
  const run = async (label, cond, fn, fix) => {
    if (!cond) return;
    const r = await fn();
    out.push({ label, ...(r.ok ? pass(r.detail) : failed(r.detail, fix)) });
  };
  await run('Telegram API', on('telegram') && has(env, 'TELEGRAM_BOT_TOKEN'), () => verify.telegram(env.TELEGRAM_BOT_TOKEN), 'Check the token with @BotFather, then: fuenzer-bot onboard --section telegram');
  await run('Discord API', on('discord') && has(env, 'DISCORD_BOT_TOKEN'), () => verify.discord(env.DISCORD_BOT_TOKEN), 'Reset the token in the Discord Developer Portal → Bot, then: fuenzer-bot onboard --section discord');
  await run('Slack API', on('slack') && has(env, 'SLACK_BOT_TOKEN'), () => verify.slack(env.SLACK_BOT_TOKEN), 'Reinstall the Slack app and copy the xoxb- token: fuenzer-bot onboard --section slack');
  await run(
    'Supabase',
    has(env, 'SUPABASE_URL') && has(env, 'SUPABASE_SECRET_KEY'),
    () => verify.supabaseTables(env.SUPABASE_URL, env.SUPABASE_SECRET_KEY),
    'Check the URL and secret key (Supabase → Project Settings → API); create missing tables: fuenzer-bot db migrate (or paste: fuenzer-bot db sql)'
  );
  await run('OpenRouter', has(env, 'OPENROUTER_API_KEY'), () => verify.openrouter(env.OPENROUTER_API_KEY), 'Create a key at https://openrouter.ai/keys, then: fuenzer-bot onboard --section ai');
  await run('Adaption', has(env, 'ADAPTION_API_KEY'), () => verify.adaption(env.ADAPTION_API_KEY), 'Create a key in the Adaption app (API keys), then: fuenzer-bot onboard --section ai');
  await run('Swytchcode', has(env, 'SWYTCHCODE_TOKEN'), () => require('../services/swytchcodeService').verifyToken(env.SWYTCHCODE_TOKEN), 'Create an API key at swytchcode.com (Settings → API keys), then: fuenzer-bot onboard --section integrations');
  return out;
}

/** Local: how many integration tools the owner enabled (no network). */
function integrationCheck() {
  const swy = require('../services/swytchcodeService');
  const apps = swy.enabledApps();
  if (!apps.length) return { label: 'Integrations', ...warned('no apps enabled', 'Add one: fuenzer-bot integrations add github') };
  const detail = `${apps.map((a) => `${a.name} (${a.tools})`).join(', ')}; access: ${swy.accessMode()}`;
  return { label: 'Integrations', ...pass(detail) };
}

function printResults(results) {
  const icon = { ok: pc.green('✔'), fail: pc.red('✖'), warn: pc.yellow('!'), skip: pc.dim('-') };
  for (const r of results) {
    console.log(`${icon[r.status]} ${r.label}: ${r.status === 'skip' ? pc.dim(r.detail) : r.detail}`);
    if (r.fix && r.status !== 'ok') console.log(`  ${pc.dim('→')} ${r.fix}`);
  }
}

/** Run all checks, print them, and return { results, failed }. */
async function runDoctor({ quick = false, print = true } = {}) {
  const env = loadEnvironment({ force: true });
  const envFile = paths.envFile();
  let envMode = null;
  try {
    envMode = fs.statSync(envFile).mode;
  } catch {
    envMode = null;
  }
  const sessionDir = paths.waSession();
  const ffmpeg = which('ffmpeg');
  const ctx = {
    env: process.env,
    config: env.config,
    legacy: env.legacy,
    envFile,
    envMode,
    kind: installKind(),
    nodeVersion: process.versions.node,
    sessionDir,
    sessionLinked: accountNumber(linkedAccount(sessionDir)) || null,
    ffmpeg: ffmpeg || null,
  };
  const results = localChecks(ctx);
  if (has(process.env, 'SWYTCHCODE_TOKEN')) results.push(integrationCheck());

  const port = Number(process.env.PORT) || 3000;
  const free = await portFree(port);
  if (free === true) results.push({ label: 'Webhook port', ...pass(`${port} is free`) });
  else if (free === false && (await botRunning())) results.push({ label: 'Webhook port', ...pass(`${port} (used by the running bot)`) });
  else if (free === false) {
    results.push({ label: 'Webhook port', ...failed(`${port} is used by another program`, `Free it or choose another: fuenzer-bot onboard --section general`) });
  }

  if (quick) results.push({ label: 'API checks', ...skipped('skipped (--quick)') });
  else results.push(...(await networkChecks(process.env, env.config)));

  if (print) {
    printResults(results);
    const nFail = results.filter((r) => r.status === 'fail').length;
    const nWarn = results.filter((r) => r.status === 'warn').length;
    console.log(
      nFail
        ? pc.red(`\n${nFail} problem(s), ${nWarn} warning(s).`)
        : pc.green(`\nAll required checks passed${nWarn ? ` (${nWarn} warning(s))` : ''}.`)
    );
  }
  return { results, failed: results.some((r) => r.status === 'fail') };
}

module.exports = { runDoctor, localChecks, aiSettingProblems, versionAtLeast, printResults };
