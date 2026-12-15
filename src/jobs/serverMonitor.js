const cron = require('node-cron');
const { checkWebsites, formatMonitorMessage } = require('../services/monitorService');
const { ALERT_HEADERS, createAlertTracker, resolveMonitorSchedule } = require('../services/monitorAlertService');

function parseCommaSeparatedList(value) {
  return String(value || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

function normalizeWhatsAppTarget(adminNumber) {
  const rawValue = String(adminNumber || '').trim();
  if (!rawValue) {
    return '';
  }

  if (rawValue.includes('@')) {
    return rawValue;
  }

  const digits = rawValue.replace(/[^\d]/g, '');
  return digits ? `${digits}@s.whatsapp.net` : '';
}

function resolveWaSocket(waSocket) {
  return typeof waSocket === 'function' ? waSocket() : waSocket;
}

async function sendWhatsAppAlerts(waSocket, adminNumbers, message) {
  if (!waSocket || typeof waSocket.sendMessage !== 'function') {
    return;
  }

  for (const adminNumber of adminNumbers) {
    const target = normalizeWhatsAppTarget(adminNumber);

    if (!target) {
      continue;
    }

    try {
      await waSocket.sendMessage(target, { text: message });
    } catch (error) {
      console.error(`Gagal mengirim alert monitor ke WhatsApp admin ${adminNumber}:`, error.message || error);
    }
  }
}

async function sendTelegramAlerts(telegramBot, adminIds, message) {
  const telegramClient = telegramBot?.telegram;

  if (!telegramClient || typeof telegramClient.sendMessage !== 'function') {
    return;
  }

  for (const adminId of adminIds) {
    try {
      await telegramClient.sendMessage(adminId, message);
    } catch (error) {
      console.error(`Gagal mengirim alert monitor ke Telegram admin ${adminId}:`, error.message || error);
    }
  }
}

/**
 * One monitor run: check the sites, let the tracker decide (down / recovered / daily reminder),
 * and send at most one message to the admins.
 */
async function runMonitorCheck({ tracker, telegramBot, waSocket, check = checkWebsites, now = Date.now() }) {
  const { results } = await check();
  const decision = tracker.update(results, now);
  if (!decision.kind) return decision;

  const alertMessage = formatMonitorMessage(results, ALERT_HEADERS[decision.kind], 'whatsapp');
  const adminWaNumbers = parseCommaSeparatedList(process.env.ADMIN_WA_NUMBERS);
  const adminTeleIds = parseCommaSeparatedList(process.env.ADMIN_TELE_IDS);

  await Promise.all([
    sendWhatsAppAlerts(resolveWaSocket(waSocket), adminWaNumbers, alertMessage),
    sendTelegramAlerts(telegramBot, adminTeleIds, alertMessage)
  ]);
  return decision;
}

function startCronJobs(telegramBot, waSocket) {
  const { expression, timezone, warnings } = resolveMonitorSchedule();
  for (const warning of warnings) console.warn(`[serverMonitor] ${warning}`);

  const tracker = createAlertTracker();
  let running = false;
  const task = cron.schedule(
    expression,
    async () => {
      // A slow run (many URLs, 10 s timeout each) must not overlap the next one.
      if (running) return;
      running = true;
      try {
        await runMonitorCheck({ tracker, telegramBot, waSocket });
      } catch (error) {
        console.error('Error saat menjalankan cron monitor server:', error.message || error);
      } finally {
        running = false;
      }
    },
    timezone ? { timezone } : undefined
  );

  console.log(`Cron monitor server aktif dengan jadwal ${expression}${timezone ? ` (${timezone})` : ' (waktu server)'}`);
  return task;
}

module.exports = {
  startCronJobs,
  runMonitorCheck
};
