// Swytchcode integrations with a fake CLI (SWYTCHCODE_BIN): no network, no real binary.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const home = fs.mkdtempSync(path.join(os.tmpdir(), 'fz-swy-'));
process.env.FUENZER_BOT_HOME = home;
process.env.SWYTCHCODE_TOKEN = 'swy_key_test';
process.env.ADMIN_TELE_IDS = '1';
delete process.env.SWYTCHCODE_PROJECT_DIR;

const project = path.join(home, 'swytchcode');
const log = path.join(home, 'cli.log');
const fake = path.join(home, 'fake-swytchcode.js');
fs.mkdirSync(path.join(project, '.swytchcode'), { recursive: true });
fs.writeFileSync(
  path.join(project, '.swytchcode', 'tooling.json'),
  JSON.stringify({
    tools: {
      'github.issue.create': {
        summary: 'Create an issue',
        integration: 'GitHub.github@1.1.4',
        inputs: [
          { owner: { LOCATION: 'path', REQUIRED: true, TYPE: 'STRING' } },
          { repo: { LOCATION: 'path', REQUIRED: true, TYPE: 'STRING' } },
          { body: { LOCATION: 'body', REQUIRED: true, TYPE: 'OBJECT', schema: { properties: { title: { required: true, type: 'string' }, labels: { type: '[]STRING' } } } } },
        ],
      },
      'github.issue.list': {
        summary: 'List repository issues',
        integration: 'GitHub.github@1.1.4',
        inputs: [{ owner: { LOCATION: 'path', REQUIRED: true, TYPE: 'STRING' } }, { state: { LOCATION: 'query', TYPE: 'STRING', ENUM: ['open', 'closed'] } }],
      },
      'notion.page.create': { summary: 'Create a page', integration: 'Notion.notion@1.0.0', inputs: [] },
    },
  }),
);
// The fake CLI logs argv + stdin and answers like swytchcode 2.28.3.
fs.writeFileSync(
  fake,
  `#!/usr/bin/env node
const fs = require('fs');
const args = process.argv.slice(2);
let input = '';
process.stdin.on('data', (d) => (input += d));
process.stdin.on('end', () => {
  fs.appendFileSync(${JSON.stringify(log)}, JSON.stringify({ args, input, cwd: process.cwd() }) + '\\n');
  const tenant = args[args.indexOf('--tenant') + 1];
  const connected = tenant === 'owner' || tenant === 'tg:5';
  const [a, b, c] = args;
  if (a === 'info') {
    const method = b.endsWith('.list') ? 'GET' : 'POST';
    const tooling = JSON.parse(fs.readFileSync('.swytchcode/tooling.json', 'utf8')).tools[b];
    console.log(JSON.stringify([{ canonical_id: b, http_method: method, endpoint: '/x', inputs: tooling.inputs }]));
  } else if (a === 'exec') {
    if (!args.includes('--stdin')) {
      // Like swytchcode 2.28.3: without --stdin the JSON on stdin is ignored.
      console.error(JSON.stringify({ error: 'input validation failed: missing required field "owner"', category: 'validation' }));
      process.exit(2);
    }
    if (!connected) {
      console.error(JSON.stringify({ error: 'end user "' + tenant + '" has not connected github yet', category: 'tenant_not_connected' }));
      process.exit(3);
    }
    if (b.endsWith('.list')) console.log(JSON.stringify([{ number: 1 }, { number: 2 }]));
    else console.log(JSON.stringify({ number: 12, title: JSON.parse(input).body.title, html_url: 'https://github.com/o/r/issues/12', node_id: 'x' }));
  } else if (a === 'auth' && b === 'status') {
    if (tenant === 'tg:7') console.log('Connected accounts for tg:7:\\n  google-calendar (oauth2)');
    else console.log(connected ? 'Connected accounts for ' + tenant + ':\\n  github (oauth2)' : 'Tenant ' + tenant + ' has no connected accounts');
  } else if (a === 'auth' && b === 'connect') {
    console.log(JSON.stringify({ authorization_url: 'https://auth.swytchcode.com/?state=abc', provider_slug: c, tenant_id: tenant }));
  } else if (a === 'list' && b === 'methods') {
    // Loose match like the real CLI: another app's method about the same thing comes back too.
    console.log(JSON.stringify({ methods: [
      { canonical_id: 'calendar.event.create', integration: 'Google Calendar.calendar@v3', http_method: 'POST' },
      { canonical_id: 'displayvideo.calendar.get', integration: 'Google Ads.displayvideo@v4', http_method: 'GET' },
    ] }));
  } else if (a === 'auth' && b === 'disconnect') {
    console.log('ok');
  } else {
    console.error('unknown'); process.exit(2);
  }
});
`,
  { mode: 0o755 },
);
process.env.SWYTCHCODE_BIN = fake;

const swy = require('../../src/services/swytchcodeService');
const messenger = require('../../src/services/messengerService');
const approval = require('../../src/services/approvalService');
const { buildIntegrationTools } = require('../../src/services/integrationToolsService');
const { handleIntegrationsCommand, handleTextReply, _reset: resetCommands } = require('../../src/commands/integrations/index');

const calls = () => fs.readFileSync(log, 'utf8').trim().split('\n').map((l) => JSON.parse(l));

function reset(mode = 'admin') {
  process.env.SWYTCHCODE_ACCESS = mode;
  process.env.SWYTCHCODE_MAX_USERS = '2';
  fs.rmSync(path.join(project, 'tenants.json'), { force: true });
  fs.writeFileSync(log, '');
  swy._reset();
  approval.clear();
  resetCommands();
}

test('swytchcode: tools, apps, schema and argument split', async () => {
  reset();
  assert.deepStrictEqual(swy.enabledApps().map((a) => `${a.name}/${a.slug}/${a.tools}`), ['GitHub/github/2', 'Notion/notion/1']);
  assert.strictEqual(swy.searchTools('github create issue', 1)[0].id, 'github.issue.create');
  const info = await swy.toolInfo('github.issue.create');
  assert.strictEqual(info.httpMethod, 'POST');
  const schema = swy.inputSchema(info.inputs);
  assert.deepStrictEqual(schema.required, ['owner', 'repo', 'body']);
  assert.deepStrictEqual(schema.properties.body.required, ['title']);
  assert.deepStrictEqual(schema.properties.body.properties.labels, { type: 'array', items: { type: 'string' } });
  assert.deepStrictEqual(swy.splitArgs(info.inputs, { owner: 'o', repo: 'r', body: { title: 't' } }), { params: { owner: 'o', repo: 'r' }, body: { title: 't' } });
  assert.deepStrictEqual(swy.missingRequired(info.inputs, { owner: 'o' }), ['repo', 'body']);
  assert.strictEqual(calls()[0].cwd, fs.realpathSync(project)); // CLI runs in the project folder
});

test('swytchcode: tenants, access mode and the user limit', async () => {
  reset('admin');
  assert.strictEqual(swy.tenantFor('telegram', '5'), 'owner');
  assert.strictEqual(swy.canUse('telegram', '5').reason, 'admin_only');
  assert.ok(swy.canUse('telegram', '1').ok);
  assert.match(await handleIntegrationsCommand('/integrations', [], '5', 'telegram', { lang: 'en' }), /only available to the bot admins/);

  reset('users');
  assert.strictEqual(swy.tenantFor('whatsapp', '628123@s.whatsapp.net'), 'wa:628123');
  assert.ok((await swy.connect('github', 'tg:5', { platform: 'telegram', userId: '5' })).ok);
  assert.ok((await swy.connect('github', 'tg:6')).ok);
  const full = await swy.connect('github', 'tg:7');
  assert.deepStrictEqual([full.ok, full.reason, full.used, full.max], [false, 'full', 2, 2]);
  assert.ok((await swy.connect('notion', 'tg:5')).ok); // a known person can always add apps
  const reply = await handleIntegrationsCommand('/connect', ['github'], '7', 'telegram', { lang: 'id', chatId: '7' });
  assert.match(reply, /Kuota integrasi sedang penuh \(2 dari 2 orang\)/);

  const users = await handleIntegrationsCommand('/integrations', ['users'], '1', 'telegram', { lang: 'en' });
  assert.match(users, /tg:5/);
  assert.match(await handleIntegrationsCommand('/integrations', ['remove', 'tg:6'], '1', 'telegram', { lang: 'en' }), /removed/);
  assert.strictEqual(swy.listTenants().length, 1);
  assert.match(await handleIntegrationsCommand('/integrations', ['users'], '5', 'telegram', { lang: 'en' }), /Only admins/);
});

test('integrations command: list with status, search and connect link', async () => {
  reset('users');
  const list = await handleIntegrationsCommand('/integrasi', [], '5', 'telegram', { lang: 'en', chatId: '5' });
  assert.match(list, /✅ GitHub \(2 tools\)\n❌ Notion/);
  assert.match(list, /2 apps enabled · page 1 of 1/);
  assert.match(await handleIntegrationsCommand('/integrations', ['not'], '5', 'telegram', { lang: 'en' }), /Notion/);
  assert.match(await handleIntegrationsCommand('/integrations', ['zzz'], '5', 'telegram', { lang: 'en' }), /No enabled app/);
  const link = await handleIntegrationsCommand('/connect', ['GitHub'], '9', 'telegram', { lang: 'en', chatId: '9' });
  assert.match(link, /href="https:\/\/auth\.swytchcode\.com\/\?state=abc"/);

  // In a group the link goes to DM.
  const sent = [];
  messenger.register('telegram', { format: 'html', buttons: true, send: async (to, text) => sent.push({ to, text }) });
  const inGroup = await handleIntegrationsCommand('/hubungkan', ['github'], '9', 'telegram', { lang: 'en', chatId: '-100' });
  assert.match(inGroup, /private chat/i);
  assert.strictEqual(sent[0].to, '9');
  assert.match(sent[0].text, /auth\.swytchcode\.com/);
  messenger.unregister('telegram');
});

test('harness tools: search, read runs directly, write asks for approval, not connected', async () => {
  reset('users');
  const sent = [];
  messenger.register('telegram', { format: 'html', buttons: true, send: async (to, text, choices) => (sent.push({ to, text, choices }), { to }) });

  assert.strictEqual(buildIntegrationTools({ platform: 'telegram', userId: '5', lang: 'en' }).extraTools.length, 2);
  const tools = buildIntegrationTools({ platform: 'telegram', userId: '5', lang: 'en' });
  const found = await tools.executeExtraTool('integration_search', { query: 'create github issue' });
  assert.strictEqual(found.tools[0].tool, 'github.issue.create');
  assert.strictEqual(found.tools[0].kind, 'write');

  const read = await tools.executeExtraTool('integration_run', { tool: 'github.issue.list', input: { owner: 'o' } });
  assert.strictEqual(read.status, 'ok');

  assert.strictEqual((await tools.executeExtraTool('integration_run', { tool: 'rm.rf', input: {} })).error, 'unknown_tool');
  assert.deepStrictEqual((await tools.executeExtraTool('integration_run', { tool: 'github.issue.create', input: { owner: 'o' } })).missing, ['repo', 'body']);

  const write = await tools.executeExtraTool('integration_run', { tool: 'github.issue.create', input: { owner: 'o', repo: 'r', body: { title: 'Login broken' } } });
  assert.strictEqual(write.status, 'awaiting_approval');
  assert.ok(!calls().some((c) => c.args[0] === 'exec' && c.args[1] === 'github.issue.create')); // nothing ran yet
  assert.match(sent[0].text, /GitHub: Create an issue/);
  assert.match(sent[0].text, /body\.title<\/b>: Login broken/);
  const id = approval.parseChoice(sent[0].choices[0].id).id;
  const done = await approval.answer({ platform: 'telegram', userId: '5', id, approve: true });
  assert.strictEqual(done.status, 'done');
  assert.match(sent.at(-1).text, /number: 12[\s\S]*html_url: https:\/\/github\.com\/o\/r\/issues\/12/);
  const exec = calls().find((c) => c.args[0] === 'exec' && c.args[1] === 'github.issue.create');
  assert.deepStrictEqual(exec.args.slice(2), ['--stdin', '--json', '--tenant', 'tg:5']);
  assert.deepStrictEqual(JSON.parse(exec.input), { params: { owner: 'o', repo: 'r' }, body: { title: 'Login broken' } });

  const stranger = buildIntegrationTools({ platform: 'telegram', userId: '8', lang: 'en' });
  assert.deepStrictEqual(await stranger.executeExtraTool('integration_run', { tool: 'github.issue.list', input: { owner: 'o' } }), { error: 'not_connected', app: 'GitHub', next_step: '/connect github' });

  // Group: read results go to the requester's DM.
  const group = buildIntegrationTools({ platform: 'telegram', userId: '5', lang: 'en', isGroup: true });
  assert.strictEqual((await group.executeExtraTool('integration_run', { tool: 'github.issue.list', input: { owner: 'o' } })).status, 'sent_to_dm');
  assert.match(sent.at(-1).text, /2 item\(s\)/);

  process.env.SWYTCHCODE_ACCESS = 'admin';
  assert.strictEqual(buildIntegrationTools({ platform: 'telegram', userId: '5', lang: 'en' }), null);
  messenger.unregister('telegram');
});

test('swytchcode: daily limit and missing binary', async () => {
  reset('users');
  process.env.SWYTCHCODE_USER_DAILY_LIMIT = '1';
  assert.ok(swy.takeDailyRun('tg:5', '2026-12-15'));
  assert.ok(!swy.takeDailyRun('tg:5', '2026-12-15'));
  assert.ok(swy.takeDailyRun('tg:5', '2026-12-16'));
  delete process.env.SWYTCHCODE_USER_DAILY_LIMIT;

  process.env.SWYTCHCODE_BIN = path.join(home, 'nope');
  const r = await swy.runCli(['auth', 'status', '--tenant', 'x']);
  assert.strictEqual(r.error.category, 'cli_missing');
  process.env.SWYTCHCODE_BIN = fake;
});

test.after(() => fs.rmSync(home, { recursive: true, force: true }));

test('harness tools: a write for an unconnected app asks to connect instead of approving', async () => {
  reset('users');
  const sent = [];
  messenger.register('telegram', { format: 'html', buttons: true, send: async (to, text) => (sent.push(text), { to }) });
  const tools = buildIntegrationTools({ platform: 'telegram', userId: '8', lang: 'en' });
  const r = await tools.executeExtraTool('integration_run', { tool: 'github.issue.create', input: { owner: 'o', repo: 'r', body: { title: 't' } } });
  assert.deepStrictEqual(r, { error: 'not_connected', app: 'GitHub', next_step: '/connect github' });
  assert.strictEqual(sent.length, 0);
  messenger.unregister('telegram');
});

test('cli integrations: method filter and removing tools from tooling.json', () => {
  reset('admin');
  const { matchMethods } = require('../../src/cli/integrations');
  const methods = [
    { canonical_id: 'github.issue.create', summary: 'Create an issue' },
    { canonical_id: 'github.issue.comments.create', summary: 'Create an issue comment' },
    { canonical_id: 'github.repos.get', summary: 'Get a repository' },
  ];
  assert.deepStrictEqual(matchMethods(methods, 'issue comment').map((m) => m.canonical_id), ['github.issue.comments.create']);
  const file = swy.toolingFile();
  const before = fs.readFileSync(file, 'utf8');
  assert.deepStrictEqual(swy.removeTools('github', ['github.issue.list']), ['github.issue.list']);
  assert.deepStrictEqual(swy.enabledApps().map((a) => `${a.slug}/${a.tools}`), ['github/1', 'notion/1']);
  assert.deepStrictEqual(swy.removeTools('GitHub'), ['github.issue.create']);
  assert.deepStrictEqual(swy.enabledApps().map((a) => a.slug), ['notion']);
  fs.writeFileSync(file, before);
});

// ---------- follow-ups: ambiguous names, buttons, "sudah", admin notice, WhatsApp groups ----------

function withTooling(apps, fn) {
  const file = swy.toolingFile();
  const before = fs.readFileSync(file, 'utf8');
  const tools = {};
  for (const [slug, name] of apps) tools[`${slug}.thing.get`] = { summary: 'x', integration: `${name}.${slug}@1.0.0`, inputs: [] };
  fs.writeFileSync(file, JSON.stringify({ tools }));
  swy._reset();
  return Promise.resolve(fn()).finally(() => {
    fs.writeFileSync(file, before);
    swy._reset();
  });
}

function fakeMessenger(platform, { buttons = true, failFor = [] } = {}) {
  const sent = [];
  const updated = [];
  messenger.register(platform, {
    format: platform === 'telegram' ? 'html' : platform === 'whatsapp' ? 'whatsapp' : 'markdown',
    buttons,
    send: async (to, text, choices) => {
      if (failFor.includes(to)) throw new Error('cannot DM');
      sent.push({ to, text, choices });
      return { to, n: sent.length };
    },
    update: async (handle, text, choices) => updated.push({ handle, text, choices }),
  });
  return { sent, updated };
}

// Real tool prefixes: Cal.com tools are cal_v2.*, Google Calendar tools are calendar.*.
const CAL_APPS = [['cal_v2', 'Cal.com'], ['calendar', 'Google Calendar'], ['notion', 'Notion'], ['onenote', 'OneNote'], ['github', 'GitHub']];

test('app names: exact or single matches resolve, several matches ask', () =>
  withTooling(CAL_APPS, () => {
    const r = (q) => swy.resolveApp(q);
    assert.deepStrictEqual(r('cal').candidates.map((a) => a.name), ['Cal.com', 'Google Calendar']);
    assert.strictEqual(r('cal').app, null);
    assert.strictEqual(r('cal.com').app.name, 'Cal.com');
    assert.strictEqual(r('Google Calendar').app.name, 'Google Calendar');
    assert.strictEqual(r('gcal').app.name, 'Google Calendar');
    assert.strictEqual(r('git').app.name, 'GitHub');
    assert.deepStrictEqual(r('note').candidates.map((a) => a.name).sort(), ['Notion', 'OneNote']);
    assert.deepStrictEqual(swy.matchApps('zzz'), []);
  }));

test('/connect: ambiguous name asks with buttons, or with a list on WhatsApp', () =>
  withTooling(CAL_APPS, async () => {
    reset('admin');
    const tg = fakeMessenger('telegram');
    assert.strictEqual(await handleIntegrationsCommand('/connect', ['cal'], '1', 'telegram', { lang: 'en', chatId: '1' }), '');
    assert.match(tg.sent[0].text, /Several apps match &quot;cal&quot;/);
    assert.deepStrictEqual(tg.sent[0].choices.map((c) => c.id), ['int:con:cal.com', 'int:con:google-calendar']);

    // Pressing a choice sends the sign-in link with an "I've signed in" button.
    await messenger.handleChoice({ platform: 'telegram', userId: '1', data: 'int:con:google-calendar', to: '1', handle: { n: 1 } });
    assert.match(tg.updated[0].text, /Connecting Google Calendar/);
    assert.match(tg.sent.at(-1).text, /auth\.swytchcode\.com/);
    assert.strictEqual(tg.sent.at(-1).choices[0].id, 'int:chk:google-calendar');
    // Swytchcode's CLI is given the display name, which every command accepts.
    assert.deepStrictEqual(calls().find((c) => c.args[0] === 'auth' && c.args[1] === 'connect').args.slice(0, 3), ['auth', 'connect', 'Google Calendar']);
    messenger.unregister('telegram');

    process.env.ADMIN_WA_NUMBERS = '628111';
    fakeMessenger('whatsapp', { buttons: false });
    const wa = await handleIntegrationsCommand('/hubungkan', ['cal'], '628111@s.whatsapp.net', 'whatsapp', { lang: 'id', chatId: '628111@s.whatsapp.net' });
    assert.match(wa, /Maksudnya yang mana\?\n- \/connect cal\.com \(Cal\.com\)\n- \/connect google-calendar/);
    messenger.unregister('whatsapp');
  }));

test('"I\'ve signed in" button and the WhatsApp "sudah" reply check the connection', async () => {
  reset('users');
  const tg = fakeMessenger('telegram');
  assert.strictEqual(await handleIntegrationsCommand('/connect', ['github'], '9', 'telegram', { lang: 'en', chatId: '9' }), '');
  const press = (userId) => messenger.handleChoice({ platform: 'telegram', userId, data: 'int:chk:github', to: userId });
  assert.match((await press('9')).toast, /not connected yet/);
  assert.match((await press('5')).toast, /✅ GitHub is connected/); // tg:5 is connected in the fake CLI
  messenger.unregister('telegram');

  reset('admin'); // admin mode: tenant "owner", connected in the fake CLI
  process.env.ADMIN_WA_NUMBERS = '628111';
  const wa = fakeMessenger('whatsapp', { buttons: false });
  const ctx = { lang: 'id', chatId: '628111@s.whatsapp.net', senderJid: '628111@s.whatsapp.net' };
  assert.strictEqual(await handleIntegrationsCommand('/hubungkan', ['github'], '628111@s.whatsapp.net', 'whatsapp', ctx), '');
  assert.strictEqual(wa.sent[0].choices, undefined);
  assert.match(wa.sent[0].text, /balas \*sudah\*/);
  assert.strictEqual(await handleTextReply('whatsapp', ['someone@s.whatsapp.net'], 'sudah'), false);
  assert.strictEqual(await handleTextReply('whatsapp', ['628111@s.whatsapp.net'], 'halo'), false);
  assert.strictEqual(await handleTextReply('whatsapp', ['123@lid', '628111@s.whatsapp.net'], 'Sudah!'), true);
  assert.match(wa.sent.at(-1).text, /✅ GitHub sudah terhubung/);
  assert.strictEqual(await handleTextReply('whatsapp', ['628111@s.whatsapp.net'], 'sudah'), false); // done, cleared
  messenger.unregister('whatsapp');
});

test('/integrations pages with ◀ ▶ buttons that edit the same message', () =>
  withTooling(Array.from({ length: 12 }, (_, i) => [`app${String(i).padStart(2, '0')}`, `App ${String(i).padStart(2, '0')}`]), async () => {
    reset('admin');
    const tg = fakeMessenger('telegram');
    assert.strictEqual(await handleIntegrationsCommand('/integrations', [], '1', 'telegram', { lang: 'en', chatId: '-100' }), '');
    assert.strictEqual(tg.sent[0].to, '-100');
    assert.match(tg.sent[0].text, /page 1 of 2/);
    assert.doesNotMatch(tg.sent[0].text, /Type \/integrations 2/);
    assert.deepStrictEqual(tg.sent[0].choices.map((c) => c.id), ['int:pg:2:']);
    await messenger.handleChoice({ platform: 'telegram', userId: '1', data: 'int:pg:2:', to: '-100', handle: { n: 1 } });
    assert.match(tg.updated[0].text, /page 2 of 2/);
    assert.deepStrictEqual(tg.updated[0].choices.map((c) => c.id), ['int:pg:1:']);
    const denied = await messenger.handleChoice({ platform: 'telegram', userId: '5', data: 'int:pg:1:', to: '-100', handle: { n: 1 } });
    assert.match(denied.toast, /only available to the bot admins/);
    messenger.unregister('telegram');

    const wa = await handleIntegrationsCommand('/integrasi', [], '628111@s.whatsapp.net', 'whatsapp', { lang: 'id' });
    assert.match(wa, /Ketik \/integrasi 2/);
  }));

test('user limit: the admins of the same platform hear about it once a day', async () => {
  reset('users');
  process.env.SWYTCHCODE_MAX_USERS = '0';
  process.env.ADMIN_TELE_IDS = '1,2';
  const tg = fakeMessenger('telegram');
  const reply = await handleIntegrationsCommand('/connect', ['github'], '7', 'telegram', { lang: 'en', chatId: '7' });
  assert.match(reply, /full right now \(0 of 0 people\)/);
  await new Promise((r) => setImmediate(r));
  assert.deepStrictEqual(tg.sent.map((s) => s.to), ['1', '2']);
  assert.match(tg.sent[0].text, /all 0 slots are used/);
  await handleIntegrationsCommand('/connect', ['github'], '8', 'telegram', { lang: 'en', chatId: '8' });
  await new Promise((r) => setImmediate(r));
  assert.strictEqual(tg.sent.length, 2); // not again today
  process.env.ADMIN_TELE_IDS = '1';
  messenger.unregister('telegram');
});

test('WhatsApp group: the sign-in link goes by DM, from the phone JID to the LID', async () => {
  reset('admin');
  process.env.ADMIN_WA_NUMBERS = '628111';
  const wa = fakeMessenger('whatsapp', { buttons: false, failFor: ['628111@s.whatsapp.net'] });
  const ctx = { lang: 'en', chatId: '1203@g.us', senderJid: '777@lid' };
  const reply = await handleIntegrationsCommand('/connect', ['github'], '628111@s.whatsapp.net', 'whatsapp', ctx);
  assert.match(reply, /private chat/i); // "sent to your private chat"
  assert.strictEqual(wa.sent[0].to, '777@lid');
  assert.match(wa.sent[0].text, /auth\.swytchcode\.com/);
  // The "done" reply may come from either id.
  assert.strictEqual(await handleTextReply('whatsapp', ['777@lid'], 'done'), true);
  assert.strictEqual(wa.sent.at(-1).to, '777@lid');
  messenger.unregister('whatsapp');

  // Both ids fail: the group gets a friendly hint, never the link.
  const wa2 = fakeMessenger('whatsapp', { buttons: false, failFor: ['628111@s.whatsapp.net', '777@lid'] });
  const r2 = await handleIntegrationsCommand('/connect', ['github'], '628111@s.whatsapp.net', 'whatsapp', ctx);
  assert.match(r2, /private chat with me/);
  assert.strictEqual(wa2.sent.length, 0);
  messenger.unregister('whatsapp');
});

test('harness on WhatsApp groups: approval goes by DM and a reply from the phone JID counts', async () => {
  reset('admin');
  process.env.ADMIN_WA_NUMBERS = '628111';
  const wa = fakeMessenger('whatsapp', { buttons: false });
  const tools = buildIntegrationTools({ platform: 'whatsapp', userId: '628111@s.whatsapp.net', lang: 'id', chatId: '1203@g.us', senderJid: '777@lid', isGroup: true });
  const r = await tools.executeExtraTool('integration_run', { tool: 'github.issue.create', input: { owner: 'o', repo: 'r', body: { title: 't' } } });
  assert.strictEqual(r.status, 'awaiting_approval');
  assert.strictEqual(wa.sent[0].to, '777@lid');
  assert.strictEqual(await approval.handleTextReply('whatsapp', ['628111@s.whatsapp.net'], 'ya'), true);
  assert.match(wa.sent.at(-1).text, /Selesai/);
  messenger.unregister('whatsapp');
});

test('harness tools: arguments in the wrong place are fixed, missing ones return the schema', async () => {
  reset('users');
  const sent = [];
  messenger.register('telegram', { format: 'html', buttons: true, send: async (to, text, choices) => (sent.push({ to, text, choices }), { to }) });
  const tools = buildIntegrationTools({ platform: 'telegram', userId: '5', lang: 'en' });
  // Like Gemma: title next to owner/repo, outside "body", and "input" as a JSON string.
  const r = await tools.executeExtraTool('integration_run', { tool: 'github.issue.create', input: JSON.stringify({ owner: 'o', repo: 'r', title: 'Test Holiday Hacks' }) });
  assert.strictEqual(r.status, 'awaiting_approval');
  assert.match(sent[0].text, /body\.title<\/b>: Test Holiday Hacks/);
  // The real Gemma 4 call: owner/repo/title all inside "body".
  const inBody = await tools.executeExtraTool('integration_run', { tool: 'github.issue.create', input: { body: { owner: 'o', repo: 'r', title: 'In body' } } });
  assert.strictEqual(inBody.status, 'awaiting_approval');
  assert.match(sent[1].text, /owner<\/b>: o/);
  assert.match(sent[1].text, /body\.title<\/b>: In body/);
  assert.doesNotMatch(sent[1].text, /body\.owner/);
  const bad = await tools.executeExtraTool('integration_run', { tool: 'github.issue.create', input: { owner: 'o' } });
  assert.deepStrictEqual(bad.missing, ['repo', 'body']);
  assert.ok(bad.input_schema.properties.body);
  messenger.unregister('telegram');
});

test('integrations command: Telegram replies are not escaped twice', async () => {
  reset('admin');
  const list = await handleIntegrationsCommand('/integrations', [], '1', 'telegram', { lang: 'en', chatId: '1' });
  assert.match(list, /\/connect <app>/);
  assert.doesNotMatch(list, /&lt;/);
});

test('apps whose tool ids do not start with the app slug (Google Calendar → calendar.*)', () =>
  withTooling([['calendar', 'Google Calendar'], ['github', 'GitHub']], async () => {
    reset('users');
    const [gcal] = swy.enabledApps().filter((a) => a.name === 'Google Calendar');
    assert.strictEqual(gcal.slug, 'google-calendar');
    assert.deepStrictEqual(gcal.prefixes, ['calendar']);
    assert.strictEqual(swy.appOfTool('calendar.thing.get').slug, 'google-calendar');
    assert.strictEqual(swy.resolveApp('calendar').app.name, 'Google Calendar');
    assert.strictEqual(swy.providerName('google-calendar'), 'Google Calendar');

    // Connection checks see "google-calendar" in `auth status`, not the tool prefix.
    assert.deepStrictEqual((await swy.connectedProviders('tg:7')).providers, ['google-calendar']);
    assert.strictEqual(await swy.isConnected('google-calendar', 'tg:7'), true);

    // Not connected: the next step names the app's slug, and the CLI got the display name.
    const r = await swy.runTool('calendar.thing.get', {}, 'tg:9');
    assert.strictEqual(r.app, 'google-calendar');
    await swy.disconnect('google-calendar', 'tg:7');
    assert.deepStrictEqual(calls().at(-1).args.slice(0, 3), ['auth', 'disconnect', 'Google Calendar']);

    // Methods of another app that the CLI returns for a loose match are dropped.
    assert.deepStrictEqual((await swy.listMethods('Google Calendar')).map((m) => m.canonical_id), ['calendar.event.create']);

    // Removing the app removes its tools and its integration entry, not GitHub's.
    const file = swy.toolingFile();
    const data = JSON.parse(fs.readFileSync(file, 'utf8'));
    data.integrations = { 'Google Calendar.calendar': { version: 'v3' }, 'GitHub.github': { version: '1.1.4' } };
    fs.writeFileSync(file, JSON.stringify(data));
    assert.deepStrictEqual(swy.removeTools('google-calendar'), ['calendar.thing.get']);
    const after = JSON.parse(fs.readFileSync(file, 'utf8'));
    assert.deepStrictEqual(Object.keys(after.tools), ['github.thing.get']);
    assert.deepStrictEqual(Object.keys(after.integrations), ['GitHub.github']);
  }));

test('/connect: apps that need an API key or a workspace setup get a clear answer', async () => {
  reset('users');
  const prevBin = process.env.SWYTCHCODE_BIN;
  const stub = path.join(home, 'fake-connect-errors.js');
  fs.writeFileSync(stub, `#!/usr/bin/env node
const args = process.argv.slice(2);
process.stdin.resume();
process.stdin.on('end', () => {
  const app = args[2];
  if (args[0] === 'auth' && args[1] === 'connect') {
    console.error(app === 'GitHub' ? 'error: API key cannot be empty' : 'error: start connect: notion is not set up for this workspace - run swytchcode auth connect notion once');
    process.exit(1);
  }
  console.log('{}');
});
`, { mode: 0o755 });
  process.env.SWYTCHCODE_BIN = stub;
  try {
    const key = await swy.connect('github', 'owner');
    assert.strictEqual(key.reason, 'api_key');
    const setup = await swy.connect('notion', 'owner');
    assert.strictEqual(setup.reason, 'setup');
    const reply = await handleIntegrationsCommand('/connect', ['github'], '1', 'discord', { lang: 'en', chatId: '1' });
    assert.match(String(reply), /API key/);
  } finally {
    process.env.SWYTCHCODE_BIN = prevBin;
  }
});

