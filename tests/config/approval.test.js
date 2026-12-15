const test = require('node:test');
const assert = require('node:assert');
const messenger = require('../../src/services/messengerService');
const approval = require('../../src/services/approvalService');

/** A fake platform that records what the bot sent and edited. */
function fakePlatform(name, { format = 'markdown', buttons = true } = {}) {
  const sent = [];
  const updated = [];
  messenger.register(name, {
    format,
    buttons,
    send: async (to, text, choices) => {
      sent.push({ to, text, choices });
      return { to, n: sent.length };
    },
    update: async (handle, text) => {
      updated.push({ handle, text });
    },
  });
  return { sent, updated };
}

function setup() {
  approval.clear();
  for (const p of ['telegram', 'whatsapp', 'discord', 'slack']) messenger.unregister(p);
}

test('approval: buttons, only the requester can answer, runs once', async () => {
  setup();
  const tg = fakePlatform('telegram', { format: 'html' });
  let runs = 0;
  const r = await approval.request({
    platform: 'telegram',
    userId: '42',
    lang: 'en',
    summary: { title: 'GitHub: create an issue <script>', lines: [['Repo', 'Yogs4R/fuenzer-bot']] },
    run: async () => {
      runs += 1;
      return 'Issue #12';
    },
  });
  assert.ok(r.ok);
  assert.strictEqual(tg.sent.length, 1);
  assert.match(tg.sent[0].text, /<b>🛡️ Confirm this action<\/b>/);
  assert.match(tg.sent[0].text, /&lt;script&gt;/); // escaped for HTML
  assert.deepStrictEqual(tg.sent[0].choices.map((c) => c.id), [`apr:${r.id}:y`, `apr:${r.id}:n`]);
  assert.deepStrictEqual(approval.parseChoice(tg.sent[0].choices[0].id), { id: r.id, approve: true });
  assert.strictEqual(approval.parseChoice('apr:zz:y'), null);

  const stranger = await approval.answer({ platform: 'telegram', userId: '7', id: r.id, approve: true });
  assert.strictEqual(stranger.status, 'not_yours');
  assert.strictEqual(runs, 0);

  const ok = await approval.answer({ platform: 'telegram', userId: '42', id: r.id, approve: true });
  assert.strictEqual(ok.status, 'done');
  assert.strictEqual(runs, 1);
  assert.match(tg.sent.at(-1).text, /Done\.\nIssue #12/);

  const again = await approval.answer({ platform: 'telegram', userId: '42', id: r.id, approve: true });
  assert.strictEqual(again.status, 'expired');
  assert.strictEqual(runs, 1);
});

test('approval: WhatsApp answers by text (ya / batal), in the user language', async () => {
  setup();
  const wa = fakePlatform('whatsapp', { format: 'whatsapp', buttons: false });
  let ran = '';
  await approval.request({ platform: 'whatsapp', userId: '628@s.whatsapp.net', lang: 'id', summary: { title: 'Notion: buat halaman' }, run: async () => { ran = 'first'; return 'ok'; } });
  assert.strictEqual(wa.sent[0].choices, undefined); // no buttons on WhatsApp
  assert.match(wa.sent[0].text, /Balas \*ya\*/);

  assert.strictEqual(await approval.handleTextReply('whatsapp', '628@s.whatsapp.net', 'halo'), false);
  assert.strictEqual(await approval.handleTextReply('whatsapp', 'someone-else', 'ya'), false);
  assert.strictEqual(await approval.handleTextReply('whatsapp', '628@s.whatsapp.net', 'Ya!'), true);
  assert.strictEqual(ran, 'first');
  assert.match(wa.sent.at(-1).text, /Selesai/);

  await approval.request({ platform: 'whatsapp', userId: '628@s.whatsapp.net', lang: 'id', summary: { title: 'x' }, run: async () => { ran = 'second'; } });
  assert.strictEqual(await approval.handleTextReply('whatsapp', '628@s.whatsapp.net', 'batal'), true);
  assert.strictEqual(ran, 'first');
  assert.match(wa.updated.at(-1).text, /Dibatalkan/); // the prompt message is updated in place
  assert.strictEqual(await approval.handleTextReply('whatsapp', '628@s.whatsapp.net', 'ya'), false); // nothing pending
});

test('approval: expiry, failures, limits and missing messengers', async () => {
  setup();
  const ds = fakePlatform('discord');
  const r = await approval.request({ platform: 'discord', userId: 'u', summary: { title: 't' }, run: async () => 'x' });
  approval._pending.get(r.id).expiresAt = Date.now() - 1;
  // Expired requests are pruned and answer "expired".
  assert.strictEqual((await approval.answer({ platform: 'discord', userId: 'u', id: r.id, approve: true })).status, 'expired');

  const f = await approval.request({ platform: 'discord', userId: 'u', summary: { title: 't' }, run: async () => { throw new Error('HTTP 404 repo not found'); } });
  const failed = await approval.answer({ platform: 'discord', userId: 'u', id: f.id, approve: true });
  assert.strictEqual(failed.status, 'failed');
  assert.match(ds.sent.at(-1).text, /404 repo not found/);

  for (let i = 0; i < 5; i += 1) assert.ok((await approval.request({ platform: 'discord', userId: 'u', summary: { title: 't' }, run: async () => '' })).ok);
  assert.deepStrictEqual(await approval.request({ platform: 'discord', userId: 'u', summary: { title: 't' }, run: async () => '' }), { ok: false, reason: 'too_many' });

  assert.deepStrictEqual(await approval.request({ platform: 'slack', userId: 'u', summary: { title: 't' }, run: async () => '' }), { ok: false, reason: 'no_messenger' });

  messenger.register('slack', { format: 'slack', buttons: true, send: async () => { throw new Error('cannot DM'); } });
  assert.deepStrictEqual(await approval.request({ platform: 'slack', userId: 'u', summary: { title: 't' }, run: async () => '' }), { ok: false, reason: 'dm_failed' });
  assert.strictEqual(approval._pending.size, 5); // the failed DM left nothing pending
});

test('approval adapters: Telegram buttons and callback, Slack blocks', async () => {
  setup();
  const { registerTelegram, handleTelegramCallback, registerSlack } = require('../../src/handlers/adapters/approvalAdapters');
  const calls = [];
  const bot = {
    telegram: {
      sendMessage: async (chatId, text, extra) => {
        calls.push({ type: 'send', chatId, text, extra });
        return { chat: { id: chatId }, message_id: calls.length };
      },
      editMessageText: async (chatId, messageId, _inline, text) => calls.push({ type: 'edit', chatId, messageId, text }),
    },
  };
  registerTelegram(bot);
  const r = await approval.request({ platform: 'telegram', userId: '42', summary: { title: 'x' }, run: async () => 'ok' });
  const keyboard = calls[0].extra.reply_markup.inline_keyboard[0];
  assert.strictEqual(keyboard[0].callback_data, `apr:${r.id}:y`);

  const answers = [];
  const ctx = (from, data) => ({ from: { id: from }, callbackQuery: { data }, answerCbQuery: async (t) => answers.push(t) });
  assert.strictEqual(await handleTelegramCallback(ctx(42, 'cmd:start')), false);
  assert.strictEqual(await handleTelegramCallback(ctx(7, keyboard[0].callback_data)), true);
  assert.match(answers[0], /someone else/i);
  await handleTelegramCallback(ctx(42, keyboard[0].callback_data));
  assert.strictEqual(answers[1], '');
  assert.ok(calls.some((c) => c.type === 'edit'));

  const posted = [];
  const app = {
    client: { chat: { postMessage: async (p) => (posted.push(p), { channel: 'D1', ts: '1.2' }), update: async () => {} } },
    action: () => {},
  };
  registerSlack(app);
  await approval.request({ platform: 'slack', userId: 'U1', summary: { title: 'x' }, run: async () => '' });
  assert.deepStrictEqual(posted[0].blocks[1].elements.map((e) => e.action_id), ['fz_btn_0', 'fz_btn_1']);
});

test('approval: results are escaped for HTML chats, and a lost result message is still "done"', async () => {
  const sent = [];
  let failSend = false;
  messenger.register('telegram', {
    format: 'html',
    buttons: true,
    send: async (to, text) => {
      if (failSend) throw new Error('400: can\'t parse entities');
      sent.push(text);
      return { to };
    },
    update: async () => null
  });
  const req = await approval.request({ platform: 'telegram', userId: '9', to: '9', lang: 'en', summary: { title: 'x', lines: [] }, run: async () => 'Issue <b>#1</b> & "done"' });
  const r = await approval.answer({ platform: 'telegram', userId: '9', id: req.id, approve: true });
  assert.strictEqual(r.status, 'done');
  assert.match(sent.at(-1), /Issue &lt;b&gt;#1&lt;\/b&gt; &amp; &quot;done&quot;/);

  const req2 = await approval.request({ platform: 'telegram', userId: '9', to: '9', lang: 'en', summary: { title: 'x', lines: [] }, run: async () => 'ok' });
  // Only the result message fails now: the action itself ran.
  failSend = true;
  const r2 = await approval.answer({ platform: 'telegram', userId: '9', id: req2.id, approve: true });
  assert.strictEqual(r2.status, 'done');
  messenger.unregister('telegram');
});
