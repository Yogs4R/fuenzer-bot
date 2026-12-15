// "/" command menus for Telegram, Discord and Slack: catalog rules and the slash command handlers.
// Fake clients only; no network.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const catalog = require('../../src/commands/catalog');
const { syncTelegramMenu, syncDiscordCommands } = require('../../src/handlers/adapters/commandMenus');

const dispatcherSource = fs.readFileSync(path.join(__dirname, '../../src/commands/index.js'), 'utf8');

test('catalog: every command is handled by dispatchCommand and names are unique', () => {
  const names = catalog.COMMANDS.map((c) => c.name);
  assert.strictEqual(new Set(names).size, names.length);
  for (const name of names) {
    assert.ok(dispatcherSource.includes(`case '/${name}'`), `dispatchCommand has no case for /${name}`);
    assert.match(name, /^[a-z0-9_]{1,32}$/);
  }
});

test('telegram menu: only commands that run without input; admin ones only for admins', () => {
  const everyone = catalog.telegramCommands();
  const admin = catalog.telegramCommands({ admin: true });
  const names = everyone.map((c) => c.command);
  assert.ok(names.includes('balance') && names.includes('sticker_info') && names.includes('integrations'));
  assert.ok(!names.includes('record') && !names.includes('weather'), 'commands that need input stay out');
  assert.ok(!names.includes('admin'));
  assert.ok(admin.some((c) => c.command === 'admin') && admin.some((c) => c.command === 'cmd_usage'));
  assert.ok(!admin.some((c) => c.command === 'broadcast'), 'broadcast needs a message');
  assert.ok(admin.length <= 100);
  for (const c of admin) assert.ok(c.description.length >= 3 && c.description.length <= 256);
  assert.strictEqual(catalog.telegramCommands({ lang: 'id' }).find((c) => c.command === 'balance').description, 'Lihat saldo');
  assert.match(catalog.botFatherList(), /^start - .+\nhelp - /);
});

test('telegram menu: set for everyone and for each admin chat, in en and id', async () => {
  const prev = process.env.ADMIN_TELE_IDS;
  process.env.ADMIN_TELE_IDS = '111, "222"';
  const calls = [];
  const bot = { telegram: { setMyCommands: async (cmds, opts) => calls.push({ cmds, opts }) } };
  assert.strictEqual(await syncTelegramMenu(bot), true);
  assert.strictEqual(calls.length, 6);
  const defaults = calls.filter((c) => c.opts.scope.type === 'default');
  assert.deepStrictEqual(defaults.map((c) => c.opts.language_code), [undefined, 'id']);
  const adminChats = calls.filter((c) => c.opts.scope.type === 'chat').map((c) => c.opts.scope.chat_id);
  assert.deepStrictEqual(adminChats, [111, 222, 111, 222]);
  assert.ok(calls.find((c) => c.opts.scope.chat_id === 111).cmds.some((c) => c.command === 'admin'));
  // A failing API never throws.
  assert.strictEqual(await syncTelegramMenu({ telegram: { setMyCommands: async () => { throw new Error('401'); } } }), false);
  process.env.ADMIN_TELE_IDS = prev ?? '';
});

test('discord commands: valid shapes; input required only when the command needs it', async () => {
  const cmds = catalog.discordCommands();
  assert.ok(cmds.length <= 100);
  for (const c of cmds) {
    assert.ok(c.description.length >= 1 && c.description.length <= 100);
    for (const o of c.options || []) assert.ok(o.description.length <= 100);
  }
  const byName = Object.fromEntries(cmds.map((c) => [c.name, c]));
  assert.strictEqual(byName.ping.options, undefined);
  assert.strictEqual(byName.record.options[0].required, true);
  assert.strictEqual(byName.history.options[0].required, false);
  assert.strictEqual(byName.admin.default_member_permissions, '0');
  assert.strictEqual(byName.balance.description_localizations.id, 'Lihat saldo');

  let registered = null;
  assert.strictEqual(await syncDiscordCommands({ application: { commands: { set: async (list) => (registered = list) } } }), true);
  assert.strictEqual(registered.length, cmds.length);
  assert.strictEqual(await syncDiscordCommands({}), false);
});

test('slack commands: no clash with Slack built-ins, within the app limit', () => {
  const builtIns = ['/me', '/remind', '/feedback', '/browse', '/shrug', '/topic', '/status', '/invite', '/leave', '/msg', '/dm', '/search', '/mute', '/archive', '/gif', '/huddle', '/dnd', '/downloads', '/saved'];
  const list = catalog.slackManifestCommands();
  assert.ok(list.length <= 50);
  for (const c of list) {
    assert.ok(!builtIns.includes(c.command), `${c.command} is a Slack built-in`);
    assert.strictEqual(c.should_escape, false);
  }
  const remind = catalog.slackCommands().find((c) => c.slash === '/reminder');
  assert.strictEqual(remind.command, '/remind');
  assert.strictEqual(list.find((c) => c.command === '/record').usage_hint, '<amount> <description>');
});

test('discord slash command: deferred, answered by editing the reply', async () => {
  const { handleDiscordSlashCommand } = require('../../src/handlers/discordHandler');
  const log = [];
  const interaction = {
    commandName: 'ping',
    options: { getString: () => null },
    user: { id: 'u1' },
    channelId: 'c1',
    guildId: null,
    deferReply: async () => log.push('defer'),
    editReply: async (p) => log.push(['edit', p.content]),
    followUp: async (p) => log.push(['follow', p.content]),
    deleteReply: async () => log.push('delete')
  };
  await handleDiscordSlashCommand({ users: { fetch: async () => null } }, interaction);
  assert.strictEqual(log[0], 'defer');
  assert.strictEqual(log[1][0], 'edit');
  assert.ok(log[1][1].length > 0);
  assert.ok(!log.includes('delete'));
});

test('slack slash command: acked, then answered through response_url', async () => {
  const { handleSlackSlashCommand } = require('../../src/handlers/slackHandler');
  const log = [];
  await handleSlackSlashCommand(
    {
      payload: { user_id: 'U1', channel_id: 'D1', channel_name: 'directmessage', text: '' },
      ack: async () => log.push('ack'),
      respond: async (msg) => log.push(msg),
      client: {}
    },
    '/ping'
  );
  assert.strictEqual(log[0], 'ack');
  assert.strictEqual(log[1].response_type, 'in_channel');
  assert.ok(log[1].text.length > 0);
});

test('cli: fuenzer-bot menus prints the Slack manifest list and the BotFather list', () => {
  const { execFileSync } = require('child_process');
  const os = require('os');
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'fz-menus-'));
  const bin = path.join(__dirname, '../../bin/fuenzer-bot.js');
  const env = { ...process.env, FUENZER_BOT_HOME: home };
  const slack = JSON.parse(execFileSync(process.execPath, [bin, 'menus', 'slack'], { env, encoding: 'utf8' }));
  assert.ok(slack.slash_commands.some((c) => c.command === '/reminder'));
  const tg = execFileSync(process.execPath, [bin, 'menus', 'telegram', '--admin'], { env, encoding: 'utf8' });
  assert.match(tg, /^admin - Admin menu$/m);
  fs.rmSync(home, { recursive: true, force: true });
});
