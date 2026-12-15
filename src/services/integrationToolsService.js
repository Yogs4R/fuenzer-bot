// AI Harness tools for app integrations (PLANNING §13.8): two generic tools, whatever the number
// of enabled apps. Reads run directly; writes go through approvalService (buttons / "ya").
// Tool results are trimmed and never stored; logs carry the tool id and tenant, never arguments.
const swy = require('./swytchcodeService');
const approval = require('./approvalService');
const messenger = require('./messengerService');
const { t } = require('../utils/i18n');

const SEARCH_LIMIT = 5;

const TOOL_DEFS = [
  {
    type: 'function',
    function: {
      name: 'integration_search',
      description:
        'Find tools for the user\'s connected apps (GitHub, Notion, Google Calendar, ...). Call this first when the user wants to read or change something in an external app. Returns tool ids, whether they read or write, and their input schema.',
      parameters: {
        type: 'object',
        properties: { query: { type: 'string', description: 'What to do, in English, e.g. "github create issue"' } },
        required: ['query'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'integration_run',
      description:
        'Run one tool returned by integration_search. "input" follows that tool\'s input schema (path and query fields at the top level, the request body under its body field). Write tools ask the user to confirm first.',
      parameters: {
        type: 'object',
        properties: {
          tool: { type: 'string', description: 'Tool id from integration_search, e.g. github.issue.create' },
          input: { type: 'object', description: 'Arguments for the tool' },
        },
        required: ['tool', 'input'],
      },
    },
  },
];

const PROMPT_NOTE = {
  en: 'You can also act in the user\'s connected apps: call integration_search, then integration_run. Never invent tool ids. If a write tool returns "awaiting_approval", tell the user to confirm with the buttons (or by replying "yes") in their private chat; do not claim it is done. If a tool returns "not_connected", tell the user to type the given /connect command.',
  id: 'Kamu juga bisa bertindak di aplikasi yang terhubung milik pengguna: panggil integration_search, lalu integration_run. Jangan mengarang id tool. Jika tool tulis mengembalikan "awaiting_approval", minta pengguna mengonfirmasi lewat tombol (atau balas "ya") di chat pribadinya; jangan bilang sudah selesai. Jika tool mengembalikan "not_connected", minta pengguna mengetik perintah /connect yang diberikan.',
};

/** Short, human summary of an API result for the "Done" message. */
function summarizeResult(result) {
  let data = result;
  if (typeof data === 'string') {
    try {
      data = JSON.parse(data);
    } catch {
      return data.slice(0, 300);
    }
  }
  if (Array.isArray(data)) return `${data.length} item(s)`;
  if (!data || typeof data !== 'object') return String(data ?? '').slice(0, 300);
  const pick = ['title', 'name', 'number', 'status', 'state', 'html_url', 'url', 'web_url', 'htmlLink'];
  const lines = pick.filter((k) => data[k] !== undefined && typeof data[k] !== 'object').map((k) => `${k}: ${data[k]}`);
  return lines.slice(0, 5).join('\n') || 'OK';
}

function describeInput(input) {
  const lines = [];
  const walk = (obj, prefix) => {
    for (const [k, v] of Object.entries(obj || {})) {
      if (lines.length >= 8) return;
      if (v && typeof v === 'object' && !Array.isArray(v)) walk(v, `${prefix}${k}.`);
      else lines.push([`${prefix}${k}`, Array.isArray(v) ? v.join(', ') : String(v).slice(0, 200)]);
    }
  };
  walk(input, '');
  return lines;
}

function isPlainObject(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

/**
 * Builds the integration tools for one chat turn, or null when integrations are off for this person.
 * @param {{ platform: string, userId: string, lang: string, chatId?: string, senderJid?: string, isGroup?: boolean }} who
 */
function buildIntegrationTools(who) {
  const { platform, userId, lang = 'en' } = who;
  if (!swy.canUse(platform, userId).ok || swy.enabledTools().length === 0) return null;
  const tenant = swy.tenantFor(platform, userId);
  // WhatsApp approvals are answered by text from the private chat. A person may show up with a LID
  // JID or a phone JID; both count as them, and the DM goes to the sender JID (works from groups too).
  const approver = platform === 'whatsapp' ? String(who.senderJid || who.chatId || userId) : String(userId);
  const aliases = platform === 'whatsapp' ? [userId, who.chatId && !String(who.chatId).endsWith('@g.us') ? who.chatId : null].filter(Boolean).map(String) : [];

  async function search(args) {
    const query = typeof args?.query === 'string' ? args.query.slice(0, 200) : '';
    const found = swy.searchTools(query, SEARCH_LIMIT);
    const tools = [];
    for (const tool of found) {
      const info = await swy.toolInfo(tool.id);
      tools.push({
        tool: tool.id,
        app: tool.app,
        summary: tool.summary,
        kind: swy.isReadMethod(info?.httpMethod) ? 'read' : 'write',
        input_schema: swy.inputSchema(info?.inputs || tool.inputs),
      });
    }
    return tools.length ? { tools } : { tools: [], note: 'No enabled tool matches. Tell the user which apps are enabled: /integrations.' };
  }

  async function run(args) {
    const toolId = typeof args?.tool === 'string' ? args.tool.trim() : '';
    const input = isPlainObject(args?.input) ? args.input : {};
    const tool = swy.enabledTools().find((x) => x.id === toolId);
    if (!tool) return { error: 'unknown_tool', note: 'Use a tool id returned by integration_search.' };
    const info = await swy.toolInfo(toolId);
    const missing = swy.missingRequired(info?.inputs || tool.inputs, input);
    if (missing.length) return { error: 'invalid_input', missing };
    const app = tool.app;

    const explain = (r) => {
      if (r.category === 'tenant_not_connected') return { error: 'not_connected', app, next_step: `/connect ${toolId.split('.')[0]}` };
      if (r.category === 'daily_limit') return { error: 'daily_limit', message: t('integrations.daily_limit', {}, lang) };
      return { error: r.category || 'failed', message: String(r.error || '').slice(0, 300) };
    };

    if (swy.isReadMethod(info?.httpMethod)) {
      const r = await swy.runTool(toolId, input, tenant);
      if (!r.ok) return explain(r);
      if (who.isGroup) {
        // Decision §13.10/1: results asked in a group go to the requester's DM.
        const sent = await messenger.send(platform, approver, `${app}: ${tool.summary}\n${summarizeResult(r.result)}`).catch(() => null);
        return sent ? { status: 'sent_to_dm' } : { error: 'dm_failed', message: t('approval.dm_failed', {}, lang) };
      }
      return { status: 'ok', result: r.result };
    }

    // Do not ask to approve something that will fail: check the connection first (no execution used).
    const slug = toolId.split('.')[0];
    const status = await swy.connectedProviders(tenant);
    if (status.ok && !status.providers.includes(slug)) return { error: 'not_connected', app, next_step: `/connect ${slug}` };

    const req = await approval.request({
      platform,
      userId: approver,
      aliases,
      to: approver,
      lang,
      summary: {
        title: t('integrations.approval_title', { app, summary: tool.summary }, lang),
        lines: describeInput(input),
      },
      run: async () => {
        const r = await swy.runTool(toolId, input, tenant);
        if (!r.ok) {
          const e = explain(r);
          throw new Error(e.error === 'not_connected' ? t('integrations.not_connected', { app: toolId.split('.')[0] }, lang) : e.message || e.error);
        }
        return summarizeResult(r.result);
      },
    });
    if (!req.ok) return { error: req.reason, message: req.reason === 'dm_failed' ? t('approval.dm_failed', {}, lang) : 'Could not ask for confirmation.' };
    return { status: 'awaiting_approval', where: who.isGroup ? 'private chat' : 'this chat' };
  }

  return {
    extraTools: TOOL_DEFS,
    promptNote: PROMPT_NOTE[lang] || PROMPT_NOTE.en,
    executeExtraTool: async (name, args) => {
      try {
        if (name === 'integration_search') return await search(args);
        if (name === 'integration_run') return await run(args);
        return { error: 'unknown_tool' };
      } catch (err) {
        console.error(`[integrations] ${name} failed: ${err.message}`);
        return { error: 'failed', message: err.message };
      }
    },
  };
}

module.exports = { buildIntegrationTools, summarizeResult, describeInput, TOOL_DEFS };
