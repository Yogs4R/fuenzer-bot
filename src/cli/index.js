// fuenzer-bot command-line interface. Modules are required inside each action so that
// `--help`, `doctor --quick` and the wizard start fast (the bot itself loads only on `start`).
const fs = require('fs');
const pkg = require('../../package.json');

function collect(program) {
  program
    .name('fuenzer-bot')
    .description('Self-hosted Fuenzer Bot for WhatsApp, Telegram, Discord and Slack')
    .version(pkg.version, '-v, --version', 'print the version')
    .helpOption('-h, --help', 'show help')
    .showHelpAfterError('(run fuenzer-bot --help for usage)');

  program
    .command('onboard')
    .description('setup wizard: platforms, keys, WhatsApp login, background service')
    .option('-s, --section <name>', 'run one section only (platforms, general, whatsapp, telegram, discord, slack, database, security, ai, extras, service)')
    .action(async (o) => {
      await require('./onboard').runOnboard({ section: o.section });
    });

  program
    .command('doctor')
    .description('check the setup and print a fix for each problem')
    .option('-q, --quick', 'skip every network call')
    .action(async (o) => {
      const { failed } = await require('./doctor').runDoctor({ quick: Boolean(o.quick) });
      process.exitCode = failed ? 1 : 0;
    });

  program
    .command('start')
    .description('run the bot in the foreground (services run this too)')
    .action(async () => {
      await require('./service').start();
    });

  program
    .command('status')
    .description('version, data folder, platforms and service state')
    .action(async () => {
      await require('./service').status();
    });

  program
    .command('logs')
    .description('show the bot logs')
    .option('-f, --follow', 'keep streaming')
    .option('-n, --lines <n>', 'how many lines', '100')
    .action(async (o) => {
      await require('./service').logs({ follow: o.follow, lines: o.lines });
    });

  program
    .command('restart')
    .description('restart the background bot (after changing config or keys)')
    .action(async () => {
      await require('./service').restart();
    });

  program
    .command('stop')
    .description('stop the background bot')
    .action(async () => {
      await require('./service').stop();
    });

  program
    .command('update')
    .description('update (git checkout: pull + npm ci; npm: latest) and restart')
    .option('--no-restart', 'do not restart the service')
    .option('--hard', 'git checkout: discard local changes (fetch + reset --hard)')
    .action(async (o) => {
      await require('./service').update({ restart: o.restart, hard: Boolean(o.hard) });
    });

  const service = program.command('service').description('run the bot in the background (PM2 or systemd)');
  service
    .command('install')
    .description('install and start the background service (PM2 by default)')
    .option('--pm2', 'use PM2 (npm i -g pm2)')
    .option('--systemd', 'use systemd (Linux, needs sudo)')
    .option('--no-boot', 'do not start on boot')
    .action(async (o) => {
      const svc = require('./service');
      svc.notInDocker('install');
      let name = o.systemd ? 'systemd' : o.pm2 ? 'pm2' : null;
      if (!name) {
        const options = await svc.availableBackends();
        if (!options.length) throw new Error('Neither PM2 nor systemd is available. Install PM2: npm i -g pm2');
        name = options.includes('pm2') ? 'pm2' : options[0];
      }
      await svc.installService(name, { boot: o.boot });
    });
  service
    .command('uninstall')
    .description('stop and remove the service (config and WhatsApp session are kept)')
    .action(async () => {
      await require('./service').uninstallService();
    });

  const dbCmd = program.command('db').description('database schema (Supabase, through DATABASE_URL)');
  dbCmd
    .command('migrate')
    .description('create or update the bot tables (never drops anything)')
    .option('--baseline', 'record every migration as applied without running it (tables made by hand)')
    .option('--dry-run', 'only list what would run')
    .action(async (o) => {
      await require('./db').dbMigrate({ baseline: Boolean(o.baseline), dryRun: Boolean(o.dryRun) });
    });
  dbCmd
    .command('status')
    .description('applied and pending migrations, and a check of the tables')
    .action(async () => {
      await require('./db').dbStatus();
    });
  dbCmd
    .command('sql')
    .description('print all migration SQL (paste it in Supabase → SQL Editor)')
    .action(() => {
      require('./db').dbSql();
    });

  const integ = program.command('integrations').description('app integrations (Swytchcode): which apps and tools the bot may use');
  integ
    .command('list')
    .description('list enabled apps and tools')
    .action(async () => {
      await require('./integrations').list();
    });
  integ
    .command('add <app> [tools...]')
    .description('fetch an app and enable tools (asks which ones when no tool ids are given)')
    .option('--search <word>', 'only list the methods that match a word')
    .action(async (app, tools, o) => {
      await require('./integrations').add(app, { tools, search: o.search });
    });
  integ
    .command('remove <app> [tools...]')
    .description('disable an app, or only the given tools')
    .action(async (app, tools) => {
      await require('./integrations').remove(app, { tools });
    });

  const menus = program.command('menus').description('the "/" command menus (Telegram and Discord set them at start; Slack needs its manifest)');
  menus
    .command('slack')
    .description('print the slash_commands list for the Slack app manifest')
    .action(() => {
      console.log(JSON.stringify({ slash_commands: require('../commands/catalog').slackManifestCommands() }, null, 2));
    });
  menus
    .command('telegram')
    .description('print the command list in BotFather /setcommands format')
    .option('--admin', 'include admin commands')
    .action((o) => {
      console.log(require('../commands/catalog').botFatherList({ admin: Boolean(o.admin) }));
    });

  const wa = program.command('wa').description('WhatsApp');
  wa.command('login')
    .description('link the bot WhatsApp number (QR or pairing code); the bot must be stopped')
    .option('-p, --pairing', 'use a pairing code instead of a QR')
    .option('--phone <number>', 'bot number with country code (default: WA_PHONE_NUMBER)')
    .option('--reset', 'start over: move the current session aside as a backup')
    .action(async (o) => {
      require('../config/store').loadEnvironment();
      const { normalizePhone } = require('./validate');
      await require('./wa').waLogin({
        pairing: Boolean(o.pairing),
        phone: normalizePhone(o.phone || process.env.WA_PHONE_NUMBER || ''),
        reset: Boolean(o.reset),
      });
      process.exit(0); // Baileys keeps timers alive after the socket closes
    });

  // No command: first run → wizard, otherwise help.
  program.action(async () => {
    const paths = require('../config/paths');
    const firstRun = !fs.existsSync(paths.envFile()) && !fs.existsSync(paths.configFile());
    if (firstRun && process.stdin.isTTY) await require('./onboard').runOnboard();
    else program.help();
  });
  return program;
}

async function main(argv = process.argv) {
  const { Command } = await import('commander');
  const program = collect(new Command());
  try {
    await program.parseAsync(argv);
  } catch (err) {
    const pc = require('picocolors');
    console.error(pc.red(`✖ ${err && err.message ? err.message : err}`));
    if (process.env.FUENZER_BOT_DEBUG) console.error(err);
    process.exit(1);
  }
}

module.exports = { main, collect };
