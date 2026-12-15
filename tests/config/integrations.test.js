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
    if (!connected) {
      console.error(JSON.stringify({ error: 'end user "' + tenant + '" has not connected github yet', category: 'tenant_not_connected' }));
      process.exit(3);
    }
    if (b.endsWith('.list')) console.log(JSON.stringify([{ number: 1 }, { number: 2 }]));
    else console.log(JSON.stringify({ number: 12, title: JSON.parse(input).body.title, html_url: 'https://github.com/o/r/issues/12', node_id: 'x' }));
  } else if (a === 'auth' && b === 'status') {
    console.log(connected ? 'Connected accounts for ' + tenant + ':\\n  github (oauth2)' : 'Tenant ' + tenant + ' has no connected accounts');
  } else if (a === 'auth' && b === 'connect') {
    console.log(JSON.stringify({ authorization_url: 'https://auth.swytchcode.com/?state=abc', provider_slug: c, tenant_id: tenant }));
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
const { handleIntegrationsCommand } = require('../../src/commands/integrations/index');

const calls = () => fs.readFileSync(log, 'utf8').trim().split('\n').map((l) => JSON.parse(l));

function reset(mode = 'admin') {
  process.env.SWYTCHCODE_ACCESS = mode;
  process.env.SWYTCHCODE_MAX_USERS = '2';
  fs.rmSync(path.join(project, 'tenants.json'), { force: true });
  fs.writeFileSync(log, '');
  swy._reset();
  approval.clear();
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
  assert.deepStrictEqual(exec.args.slice(2), ['--json', '--tenant', 'tg:5']);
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
