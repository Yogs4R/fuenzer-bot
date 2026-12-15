// Schedule and alert decisions for the server monitor (src/jobs/serverMonitor.js).
// Pure logic: no network, no timers, so it is tested without a bot.

const DEFAULT_MONITOR_CRON = '0 6 * * *';
const REMINDER_MS = 24 * 60 * 60 * 1000;
// A daily job never runs exactly 24 h after the last one (start-up time, slow checks),
// so a reminder is due a little before the full day has passed.
const REMINDER_SLACK_MS = 10 * 60 * 1000;

function isValidCron(expression) {
  const value = String(expression || '').trim();
  if (!value) return false;
  try {
    return require('node-cron').validate(value);
  } catch {
    return false;
  }
}

function isValidTimeZone(timeZone) {
  const value = String(timeZone || '').trim();
  if (!value) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

/**
 * Schedule from MONITOR_CRON / MONITOR_TZ. Invalid values never stop the bot:
 * they fall back to the default and come back as warnings.
 */
function resolveMonitorSchedule(env = process.env) {
  const warnings = [];
  let expression = String(env.MONITOR_CRON || '').trim();
  if (!expression) {
    expression = DEFAULT_MONITOR_CRON;
  } else if (!isValidCron(expression)) {
    warnings.push(`MONITOR_CRON "${expression}" is not a valid cron expression; using "${DEFAULT_MONITOR_CRON}".`);
    expression = DEFAULT_MONITOR_CRON;
  }

  let timezone = String(env.MONITOR_TZ || '').trim() || undefined;
  if (timezone && !isValidTimeZone(timezone)) {
    warnings.push(`MONITOR_TZ "${timezone}" is not a known time zone; using the server time.`);
    timezone = undefined;
  }

  return { expression, timezone, warnings };
}

/**
 * Remembers which sites are down (in memory) and decides what to tell the admins:
 * - a site goes down           → alert
 * - a site comes back          → recovery message
 * - a site stays down          → reminder at most once a day
 * After a restart the state is empty, so a site that is still down is reported again.
 */
function createAlertTracker({ reminderMs = REMINDER_MS, slackMs = REMINDER_SLACK_MS } = {}) {
  const down = new Map(); // url → { since, lastAlert }

  function update(results = [], now = Date.now()) {
    const newlyDown = [];
    const recovered = [];
    const stillDown = [];
    const seen = new Set();

    for (const result of results) {
      if (!result || !result.url) continue;
      seen.add(result.url);
      const state = down.get(result.url);
      if (result.ok) {
        if (state) {
          recovered.push({ ...result, since: state.since });
          down.delete(result.url);
        }
      } else if (state) {
        stillDown.push({ ...result, since: state.since, lastAlert: state.lastAlert });
      } else {
        down.set(result.url, { since: now, lastAlert: null });
        newlyDown.push({ ...result, since: now });
      }
    }

    // A URL removed from MONITOR_URLS is forgotten, not reported as recovered.
    for (const url of [...down.keys()]) {
      if (!seen.has(url)) down.delete(url);
    }

    const reminderDue = stillDown.some(
      (r) => r.lastAlert === null || now - r.lastAlert >= reminderMs - slackMs
    );

    let kind = null;
    if (newlyDown.length) kind = 'down';
    else if (recovered.length) kind = 'recovered';
    else if (reminderDue) kind = 'reminder';

    if (kind) {
      // Every down site was just mentioned (the message lists all sites), so the reminder clock restarts.
      for (const state of down.values()) state.lastAlert = now;
    }

    return { kind, newlyDown, recovered, stillDown };
  }

  return { update, downCount: () => down.size };
}

const ALERT_HEADERS = {
  down: '> 🚨 URGENT: SERVER DOWN ALERT!',
  recovered: '> ✅ SERVER RECOVERED',
  reminder: '> ⚠️ REMINDER: SERVER STILL DOWN',
};

module.exports = {
  DEFAULT_MONITOR_CRON,
  REMINDER_MS,
  ALERT_HEADERS,
  isValidCron,
  isValidTimeZone,
  resolveMonitorSchedule,
  createAlertTracker,
};
