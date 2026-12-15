// `fuenzer-bot integrations list|add|remove` and the wizard's integrations section (PLANNING §13.7).
// The owner picks which apps and which of their tools the bot may use; the bot never enables
// tools on its own. Reads run directly in chat; every other tool asks the user to confirm.
const { pc } = require('./ui');

// Apps people can connect themselves from a chat (OAuth sign-in through Swytchcode), checked
// against the Swytchcode catalog on 2026-12-15. `value` is the Swytchcode display name.
// Apps that sign in with an API key (Stripe, Airtable) or have no managed sign-in (Todoist,
// Asana, Google Cloud) are left out: people could not connect them from a chat.
const SUGGESTED_APPS = [
  { value: 'GitHub', label: 'GitHub', hint: 'issues, pull requests', keyword: 'issue' },
  { value: 'Notion', label: 'Notion', hint: 'pages, databases', keyword: 'page' },
  { value: 'Google Calendar', label: 'Google Calendar', hint: 'events', keyword: 'event' },
  { value: 'Gmail', label: 'Gmail', hint: 'mail', keyword: 'message' },
  { value: 'Google Drive', label: 'Google Drive', hint: 'files', keyword: 'file' },
  { value: 'Google Sheets', label: 'Google Sheets', hint: 'rows, values', keyword: 'value' },
  { value: 'Jira', label: 'Jira', hint: 'issues', keyword: 'issue' },
  { value: 'Cal.com', label: 'Cal.com', hint: 'bookings', keyword: 'booking' },
  { value: 'Zoom', label: 'Zoom', hint: 'meetings', keyword: 'meeting' },
  { value: 'YouTube', label: 'YouTube', hint: 'videos, playlists', keyword: 'video' },
  { value: 'Sentry', label: 'Sentry', hint: 'issues, errors', keyword: 'issue' },
  { value: 'HubSpot', label: 'HubSpot', hint: 'contacts, deals', keyword: 'contact' },
  { value: 'Slack', label: 'Slack', hint: 'messages, channels', keyword: 'message' },
  { value: 'Basecamp', label: 'Basecamp', hint: 'to-dos, projects', keyword: 'todo' },
  { value: 'PagerDuty', label: 'PagerDuty', hint: 'incidents', keyword: 'incident' },
  { value: 'Netlify', label: 'Netlify', hint: 'sites, deploys', keyword: 'deploy' },
  { value: 'Google BigQuery', label: 'Google BigQuery', hint: 'datasets, tables', keyword: 'dataset' },
];

/** Quotes a name with spaces for a command hint: Google Calendar → "Google Calendar". */
function quoteArg(name) {
  return /\s/.test(name) ? `"${name}"` : name;
}

const AUTH_NOTES = {
  api_key: 'signs in with an API key: people cannot connect it from a chat (they would have to type a secret).',
  none: 'has no managed sign-in: Swytchcode may ask you to set it up once in your workspace before anyone can connect it.',
};

const MAX_CHOICES = 40;

let envLoaded = false;
function swy() {
  if (!envLoaded) {
    require('../config/store').loadEnvironment();
    envLoaded = true;
  }
  return require('../services/swytchcodeService');
}

function methodLabel(m) {
  const read = swy().isReadMethod(m.http_method);
  return {
    value: m.canonical_id,
    label: `${m.canonical_id}`,
    hint: `${read ? pc.green('read') : pc.yellow('write, asks to confirm')} · ${String(m.summary || '').slice(0, 60)}`,
  };
}

function matchMethods(methods, keyword) {
  const words = String(keyword || '').toLowerCase().split(/\s+/).filter(Boolean);
  return methods.filter((m) => {
    const hay = `${m.canonical_id} ${m.summary || ''}`.toLowerCase();
    return words.every((w) => hay.includes(w));
  });
}

/** Lists enabled apps and tools. */
async function list({ log = console.log } = {}) {
  const apps = swy().enabledApps();
  if (!apps.length) {
    log('No apps enabled. Add one with: fuenzer-bot integrations add github');
    return;
  }
  for (const app of apps) {
    log(`${pc.bold(app.name)} (${app.slug}): ${app.tools} tool(s)`);
    for (const t of swy().enabledTools().filter((x) => x.app === app.name)) {
      log(`  ${t.id}  ${pc.dim(t.summary)}`);
    }
  }
  log(pc.dim(`\nAccess: ${swy().accessMode()}${swy().accessMode() === 'users' ? `, up to ${swy().maxUsers()} people` : ' (admins only)'}`));
}

/**
 * Fetches an app and enables tools. With `tools` it adds exactly those; with `search` it prints the
 * matching methods; on a terminal without either it asks with a multiselect.
 */
async function add(app, { tools = [], search, p } = {}) {
  const s = swy();
  if (!s.enabled()) throw new Error('SWYTCHCODE_TOKEN is not set (fuenzer-bot onboard --section integrations).');
  const fetched = await s.addApp(app);
  if (!fetched.ok) throw new Error(fetched.error?.error || `Could not fetch ${app}.`);
  const methods = await s.listMethods(fetched.provider);
  if (AUTH_NOTES[fetched.auth]) console.log(pc.yellow(`! ${fetched.provider} ${AUTH_NOTES[fetched.auth]}`));
  const suggested = SUGGESTED_APPS.find((x) => x.value.toLowerCase() === String(fetched.provider).toLowerCase());

  if (search !== undefined && !tools.length) {
    const found = matchMethods(methods, search);
    console.log(`${found.length} of ${methods.length} ${fetched.provider} methods match "${search}":`);
    for (const m of found.slice(0, 100)) console.log(`  ${m.canonical_id}  ${pc.dim(`${m.http_method} ${m.summary || ''}`)}`);
    console.log(pc.dim(`\nEnable some with: fuenzer-bot integrations add ${quoteArg(fetched.provider)} <tool-id> [...]`));
    return { provider: fetched.provider, added: [] };
  }

  let chosen = tools;
  if (!chosen.length) {
    const prompts = p || require('@clack/prompts');
    if (!process.stdin.isTTY) throw new Error('Name the tools to enable, or use --search <word> to list them.');
    for (;;) {
      const keyword = await prompts.text({
        message: `${fetched.provider} has ${methods.length} methods. Filter by a word (e.g. issue, page, event)`,
        initialValue: suggested?.keyword || '',
      });
      if (prompts.isCancel(keyword)) return { provider: fetched.provider, added: [] };
      const found = matchMethods(methods, keyword);
      if (!found.length) {
        prompts.log.warn('Nothing matches. Try another word.');
        continue;
      }
      if (found.length > MAX_CHOICES) prompts.log.info(`${found.length} match; showing the first ${MAX_CHOICES}. Use a narrower word to see others.`);
      const enabled = new Set(s.enabledTools().map((t) => t.id));
      const picked = await prompts.multiselect({
        message: 'Tools the bot may use (space to toggle)',
        options: found.slice(0, MAX_CHOICES).map(methodLabel),
        initialValues: found.slice(0, MAX_CHOICES).map((m) => m.canonical_id).filter((id) => enabled.has(id)),
        required: false,
      });
      if (prompts.isCancel(picked)) return { provider: fetched.provider, added: [] };
      chosen = picked.filter((id) => !enabled.has(id));
      break;
    }
  }

  const known = new Set(methods.map((m) => m.canonical_id));
  const unknown = chosen.filter((id) => !known.has(id));
  if (unknown.length) throw new Error(`Unknown tool(s) for ${fetched.provider}: ${unknown.join(', ')}`);
  const added = [];
  for (const id of chosen) {
    const r = await s.runCli(['add', 'method', id]);
    if (r.code !== 0) throw new Error(`${id}: ${r.error?.error || 'could not add'}`);
    added.push(id);
  }
  console.log(added.length ? `${pc.green('✔')} Enabled ${added.length} ${fetched.provider} tool(s): ${added.join(', ')}` : 'No new tools enabled.');
  return { provider: fetched.provider, added };
}

/** Disables an app (all its tools) or the given tools. */
async function remove(app, { tools = [] } = {}) {
  const removed = swy().removeTools(app, tools);
  console.log(removed.length ? `${pc.green('✔')} Removed: ${removed.join(', ')}` : `Nothing to remove for ${app}.`);
  return removed;
}

/** Wizard section: token, access mode, user limit, apps. */
async function wizardSection({ p, bail, secret, text, verifyLoop, values, save }) {
  p.note(
    [
      'App integrations run through Swytchcode (swytchcode.com): people sign in to their apps',
      'with a one-time link; the bot never sees their passwords or tokens.',
      'Reads run directly; actions that change something ask the user to confirm first.',
    ].join('\n'),
    'Integrations'
  );
  const { value: token } = await verifyLoop(
    'Swytchcode token',
    () => secret('SWYTCHCODE_TOKEN', 'Swytchcode API key (swy_key_…)', { optional: true }),
    (k) => swy().verifyToken(k)
  );
  if (!token) {
    save({ SWYTCHCODE_TOKEN: null });
    return;
  }
  const current = values();
  const access = bail(
    await p.select({
      message: 'Who may use app integrations?',
      options: [
        { value: 'admin', label: 'Admins only', hint: 'one shared account: yours (recommended)' },
        { value: 'users', label: 'Everyone', hint: 'each person connects their own apps; counts toward your plan' },
      ],
      initialValue: current.SWYTCHCODE_ACCESS === 'users' ? 'users' : 'admin',
    })
  );
  const changes = { SWYTCHCODE_TOKEN: token, SWYTCHCODE_ACCESS: access === 'admin' ? null : 'users' };
  if (access === 'users') {
    const check = (s) => (/^\d+$/.test(s) ? undefined : 'A whole number');
    changes.SWYTCHCODE_MAX_USERS = (await text('SWYTCHCODE_MAX_USERS', 'How many people may connect apps? (free plan: 10)', { fallback: '10', check })) || null;
    changes.SWYTCHCODE_USER_DAILY_LIMIT = (await text('SWYTCHCODE_USER_DAILY_LIMIT', 'App actions per person per day (0 = no limit)', { fallback: '20', check })) || null;
  }
  save(changes);
  process.env.SWYTCHCODE_TOKEN = token;

  const enabled = new Set(swy().enabledApps().map((a) => a.name));
  const apps = bail(
    await p.multiselect({
      message: 'Apps to add tools for (space to toggle; you can add any other app later)',
      options: [...SUGGESTED_APPS.map(({ value, label, hint }) => ({ value, label, hint: enabled.has(value) ? `${hint}, enabled` : hint })), { value: '__other', label: 'Other…', hint: 'any app from swytchcode.com/apis (apps without a sign-in show a warning)' }],
      initialValues: [],
      required: false,
    })
  );
  const names = apps.filter((a) => a !== '__other');
  if (apps.includes('__other')) {
    const other = await text('__SWY_OTHER', 'App name (e.g. Slack, Jira)', { optional: true });
    if (other) names.push(other);
  }
  for (const name of names) {
    p.log.step(`Fetching ${name}…`);
    try {
      await add(name, { p });
    } catch (err) {
      p.log.error(`${name}: ${err.message}`);
    }
  }
}

module.exports = { list, add, remove, wizardSection, matchMethods, SUGGESTED_APPS };
