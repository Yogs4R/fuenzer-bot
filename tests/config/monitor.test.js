const test = require('node:test');
const assert = require('node:assert/strict');

const {
  DEFAULT_MONITOR_CRON,
  createAlertTracker,
  resolveMonitorSchedule,
} = require('../../src/services/monitorAlertService');
const { runMonitorCheck } = require('../../src/jobs/serverMonitor');
const validate = require('../../src/cli/validate');

const HOUR = 60 * 60 * 1000;
const up = (url) => ({ url, ok: true, statusCode: 200, label: '200 OK' });
const down = (url) => ({ url, ok: false, statusCode: 503, label: '503 Down' });

test('schedule: default, custom, invalid values fall back with a warning', () => {
  assert.deepEqual(resolveMonitorSchedule({}), { expression: DEFAULT_MONITOR_CRON, timezone: undefined, warnings: [] });

  const custom = resolveMonitorSchedule({ MONITOR_CRON: ' */5 * * * * ', MONITOR_TZ: 'Asia/Jakarta' });
  assert.equal(custom.expression, '*/5 * * * *');
  assert.equal(custom.timezone, 'Asia/Jakarta');
  assert.deepEqual(custom.warnings, []);

  const bad = resolveMonitorSchedule({ MONITOR_CRON: 'every day', MONITOR_TZ: 'Mars/Base' });
  assert.equal(bad.expression, DEFAULT_MONITOR_CRON);
  assert.equal(bad.timezone, undefined);
  assert.equal(bad.warnings.length, 2);
});

test('validators for the wizard', () => {
  assert.equal(validate.cronExpression('0 6,18 * * *'), undefined);
  assert.equal(validate.cronExpression('*/30 * * * * *'), undefined); // seconds field
  assert.match(validate.cronExpression('61 * * * *'), /cron/);
  assert.equal(validate.timeZone('UTC'), undefined);
  assert.match(validate.timeZone('Jakarta'), /time zone/);
});

test('tracker: down once, quiet while down, daily reminder, recovered once', () => {
  const t = createAlertTracker();
  const a = 'https://a.example';
  const b = 'https://b.example';
  let now = 0;

  assert.equal(t.update([up(a), up(b)], now).kind, null);
  assert.equal(t.update([down(a), up(b)], (now += 5 * 60 * 1000)).kind, 'down');
  // every 5 minutes for most of a day: no repeats
  for (let i = 0; i < 280; i++) {
    assert.equal(t.update([down(a), up(b)], (now += 5 * 60 * 1000)).kind, null);
  }
  now += 30 * 60 * 1000; // ~24 h after the alert
  assert.equal(t.update([down(a), up(b)], now).kind, 'reminder');
  assert.equal(t.update([down(a), up(b)], now + HOUR).kind, null);

  const back = t.update([up(a), up(b)], now + 2 * HOUR);
  assert.equal(back.kind, 'recovered');
  assert.deepEqual(back.recovered.map((r) => r.url), [a]);
  assert.equal(t.update([up(a), up(b)], now + 3 * HOUR).kind, null);
  assert.equal(t.downCount(), 0);
});

test('tracker: the daily schedule still reminds when a run is a little early', () => {
  const t = createAlertTracker();
  const a = 'https://a.example';
  const sixAm = Date.UTC(2026, 11, 15, 6, 0, 2);
  assert.equal(t.update([down(a)], sixAm).kind, 'down');
  // next day's run fires 1.5 s "earlier" relative to the last alert
  assert.equal(t.update([down(a)], sixAm + 24 * HOUR - 1500).kind, 'reminder');
});

test('tracker: a new failure alerts even while another site is still down', () => {
  const t = createAlertTracker();
  const [a, b] = ['https://a.example', 'https://b.example'];
  assert.equal(t.update([down(a), up(b)], 0).kind, 'down');
  const second = t.update([down(a), down(b)], HOUR);
  assert.equal(second.kind, 'down');
  assert.deepEqual(second.newlyDown.map((r) => r.url), [b]);
  // a site removed from MONITOR_URLS is forgotten, not reported as recovered
  assert.equal(t.update([down(b)], 2 * HOUR).kind, null);
  assert.equal(t.downCount(), 1);
});

test('runMonitorCheck sends one message per event to WhatsApp and Telegram admins', async () => {
  const saved = { wa: process.env.ADMIN_WA_NUMBERS, tg: process.env.ADMIN_TELE_IDS };
  process.env.ADMIN_WA_NUMBERS = '628111, 628222';
  process.env.ADMIN_TELE_IDS = '42';
  const sent = [];
  const waSocket = { sendMessage: async (to, msg) => sent.push(['wa', to, msg.text]) };
  const telegramBot = { telegram: { sendMessage: async (to, text) => sent.push(['tg', to, text]) } };
  const tracker = createAlertTracker();
  let state = [down('https://a.example')];
  const check = async () => ({ results: state, hasError: state.some((r) => !r.ok) });

  try {
    await runMonitorCheck({ tracker, telegramBot, waSocket: () => waSocket, check, now: 0 });
    assert.equal(sent.length, 3);
    // WhatsApp and Telegram are sent in parallel: compare without order
    assert.deepEqual(sent.map((s) => s[1]).sort(), ['42', '628111@s.whatsapp.net', '628222@s.whatsapp.net']);
    for (const s of sent) assert.match(s[2], /URGENT: SERVER DOWN/);

    await runMonitorCheck({ tracker, telegramBot, waSocket, check, now: HOUR });
    assert.equal(sent.length, 3, 'no repeat while still down');

    state = [up('https://a.example')];
    await runMonitorCheck({ tracker, telegramBot, waSocket, check, now: 2 * HOUR });
    assert.equal(sent.length, 6);
    for (const s of sent.slice(3)) assert.match(s[2], /SERVER RECOVERED/);
  } finally {
    for (const [k, v] of [['ADMIN_WA_NUMBERS', saved.wa], ['ADMIN_TELE_IDS', saved.tg]]) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
});

test('startCronJobs schedules with MONITOR_CRON and MONITOR_TZ', () => {
  const cron = require('node-cron');
  const original = cron.schedule;
  const calls = [];
  cron.schedule = (expression, fn, options) => {
    calls.push({ expression, options });
    return { stop() {} };
  };
  const saved = { c: process.env.MONITOR_CRON, z: process.env.MONITOR_TZ };
  try {
    const { startCronJobs } = require('../../src/jobs/serverMonitor');
    process.env.MONITOR_CRON = '*/5 * * * *';
    process.env.MONITOR_TZ = 'Asia/Jakarta';
    startCronJobs(null, null);
    delete process.env.MONITOR_CRON;
    delete process.env.MONITOR_TZ;
    startCronJobs(null, null);
    assert.deepEqual(calls, [
      { expression: '*/5 * * * *', options: { timezone: 'Asia/Jakarta' } },
      { expression: '0 6 * * *', options: undefined },
    ]);
  } finally {
    cron.schedule = original;
    for (const [k, v] of [['MONITOR_CRON', saved.c], ['MONITOR_TZ', saved.z]]) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
});

test('MONITOR_LABELS names the URLs in order, the domain fills the gaps', () => {
  const { getMonitorWebsiteLinks, formatMonitorMessage } = require('../../src/services/monitorService');
  const saved = { u: process.env.MONITOR_URLS, l: process.env.MONITOR_LABELS };
  try {
    process.env.MONITOR_URLS = 'https://www.shop.example/, https://api.example.com/health, http://10.0.0.5:8080';
    delete process.env.MONITOR_LABELS;
    assert.deepEqual(getMonitorWebsiteLinks().map((l) => l.label), ['shop.example', 'api.example.com', '10.0.0.5']);

    process.env.MONITOR_LABELS = '🌐 My Shop, ,Home server,Unused';
    assert.deepEqual(getMonitorWebsiteLinks().map((l) => l.label), ['🌐 My Shop', 'api.example.com', 'Home server']);

    const results = getMonitorWebsiteLinks().map((l, i) => ({ url: l.url, ok: i !== 1, label: i === 1 ? '503 Down' : '200 OK' }));
    const text = formatMonitorMessage(results, null, 'whatsapp');
    assert.match(text, /- 🌐 My Shop : 200 OK/);
    assert.match(text, /- api\.example\.com : 503 Down/);
    assert.doesNotMatch(text, /Fuenzer|Ridwan/);
  } finally {
    for (const [k, v] of [['MONITOR_URLS', saved.u], ['MONITOR_LABELS', saved.l]]) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
});
