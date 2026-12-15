// Slack message & event dispatcher handler
// Invariant: [AD-01] Transport-agnostic, passes normalized payload to chatBufferService & dispatchCommand

const { enqueueMessage } = require('../services/chatBufferService');
const { dispatchCommand } = require('../commands/index');
const { processAiChat } = require('../commands/ai/index');
const { logCommand } = require('../services/logService');
const { getUserLanguage } = require('../services/languageService');
const { stripWrappingQuotes, convertMarkdownTablesToBullets } = require('../utils/textFormatter');
const { registerSlack } = require('./adapters/approvalAdapters');
const { slackCommands } = require('../commands/catalog');

// Simple user info cache to avoid excessive Slack API rate limits
const userDisplayCache = new Map();

/**
 * Resolves user display name with in-memory caching.
 *
 * @param {Object} client - Slack web client
 * @param {string} userId - Slack user ID
 * @returns {Promise<string>}
 */
async function resolveSlackUserName(client, userId) {
  if (!userId) return 'Slack User';
  if (userDisplayCache.has(userId)) {
    return userDisplayCache.get(userId);
  }

  try {
    const res = await client.users.info({ user: userId });
    const name = res.user?.profile?.display_name || res.user?.real_name || res.user?.name || userId;
    userDisplayCache.set(userId, name);
    setTimeout(() => userDisplayCache.delete(userId), 10 * 60 * 1000); // 10 min cache
    return name;
  } catch (_) {
    return userId;
  }
}

/**
 * Parses comma-separated channel IDs from environment.
 *
 * @param {string} [envValue]
 * @returns {string[]}
 */
function getMonitoredChannels(envValue) {
  return String(envValue || '')
    .split(/[\s,;|]+/)
    .map((item) => stripWrappingQuotes(item))
    .filter(Boolean);
}

/**
 * Checks if a channel is configured for passive chat buffer monitoring.
 *
 * @param {string} channelId
 * @returns {boolean}
 */
function isChannelMonitored(channelId) {
  const configured = getMonitoredChannels(process.env.SLACK_MONITOR_CHANNELS);
  if (configured.length === 0) {
    return true; // Monitor all channels if unconfigured
  }
  return configured.includes(String(channelId).trim());
}

/**
 * Cleans Slack user mentions (<@U12345>) from raw text.
 *
 * @param {string} text
 * @returns {string}
 */
function cleanSlackMention(text) {
  return String(text || '').replace(/<@[A-Z0-9]+>/gi, '').trim();
}

/**
 * Formats plain markdown text into Slack mrkdwn.
 *
 * @param {string} text
 * @returns {string}
 */
function formatSlackMrkdwn(text) {
  if (!text || typeof text !== 'string') return '';
  const withoutTables = convertMarkdownTablesToBullets(text);

  return withoutTables
    // Convert bold **text** to *text*
    .replace(/\*\*(.*?)\*\*/g, '*$1*')
    // Convert headers ### Title to *Title*
    .replace(/^#+\s*(.*)$/gm, '*$1*')
    // Normalize asterisks bullets to hyphens
    .replace(/^\s*\*\s+/gm, '- ');
}

/**
 * Builds the execution context for Slack commands, ensuring callbacks and group context are present.
 */
function buildSlackCommandContext(client, event, say, lang, isGroup) {
  return {
    lang,
    chatId: event.channel,
    isGroup: Boolean(isGroup),
    quotedText: event.thread_ts ? `[Thread Message in ${event.channel}]` : '',
    notifyAdmin: async (adminText) => {
      await say({ text: formatSlackMrkdwn(`[Admin Notice]\n${adminText}`) });
    },
    sendToUser: async (targetId, userText) => {
      try {
        const dm = await client.conversations.open({ users: targetId });
        if (dm.ok && dm.channel?.id) {
          await client.chat.postMessage({
            channel: dm.channel.id,
            text: formatSlackMrkdwn(userText)
          });
        }
      } catch (dmErr) {
        console.warn(`[slackHandler] Could not DM Slack user ${targetId}:`, dmErr.message);
      }
    }
  };
}

/**
 * Handles sending structured dispatched replies (audio, images, or text) to Slack.
 */
async function sendSlackDispatchedReply(client, event, say, dispatched) {
  if (dispatched === null || dispatched === undefined || dispatched === '') return;

  // Audio voice briefing payload
  if (typeof dispatched === 'object' && dispatched?.audio) {
    if (dispatched.message) {
      await say({ text: formatSlackMrkdwn(dispatched.message) });
    }
    try {
      console.log(`[slackHandler] Uploading audio briefing to Slack channel ${event.channel}...`);
      if (typeof client.filesUploadV2 === 'function') {
        await client.filesUploadV2({
          channel_id: event.channel,
          file: dispatched.audio,
          filename: 'briefing.mp3',
          title: 'Morning Briefing'
        });
      }
    } catch (audioErr) {
      console.error('[slackHandler] Failed to upload audio file to Slack:', audioErr.message);
      if (audioErr.message?.includes('missing_scope')) {
        console.warn('[slackHandler] Action Required: To allow file uploads in Slack, please add the "files:write" Bot Token Scope in your Slack App Dashboard (OAuth & Permissions) and reinstall the app.');
      }
    }
    return;
  }

  // Image payload
  if (typeof dispatched === 'object' && (dispatched?.type === 'image' || dispatched?.image)) {
    const caption = formatSlackMrkdwn(dispatched.caption || '');
    if (typeof client.filesUploadV2 === 'function' && dispatched.image) {
      await client.filesUploadV2({
        channel_id: event.channel,
        file: dispatched.image,
        filename: 'image.png',
        initial_comment: caption
      });
    } else {
      await say({ text: caption });
    }
    return;
  }

  const replyString = typeof dispatched === 'string' ? dispatched : (dispatched.message || '');
  if (replyString) {
    await say({ text: formatSlackMrkdwn(replyString) });
  }
}

/**
 * Handles a native Slack slash command (from the "/" menu, declared in the app manifest).
 * Slack wants an ack within 3 seconds; replies go through response_url, which also works in
 * channels the bot has not joined.
 *
 * @param {{ command: string, payload: object, ack: Function, respond: Function, client: object }} args
 * @param {string} dispatchName - the bot command to run, e.g. '/remind' for Slack's '/reminder'
 */
async function handleSlackSlashCommand({ payload, ack, respond, client }, dispatchName) {
  await ack();
  const userId = payload.user_id;
  const text = String(payload.text || '').trim();
  const args = text ? text.split(/\s+/) : [];
  const isDM = payload.channel_name === 'directmessage' || String(payload.channel_id || '').startsWith('D');
  const event = { channel: payload.channel_id, user: userId, channel_type: isDM ? 'im' : 'channel' };
  const say = async (message) => {
    const body = typeof message === 'string' ? { text: message } : message;
    return respond({ response_type: 'in_channel', ...body });
  };

  const lang = await getUserLanguage(userId, 'slack');
  await logCommand(userId, 'slack', dispatchName);
  try {
    const context = buildSlackCommandContext(client, event, say, lang, !isDM);
    const dispatched = await dispatchCommand(dispatchName, args, userId, 'slack', context);
    await sendSlackDispatchedReply(client, event, say, dispatched);
  } catch (cmdErr) {
    console.error(`[slackHandler] Error executing slash command ${dispatchName}:`, cmdErr);
    await respond({ response_type: 'ephemeral', text: `⚠️ Error: ${cmdErr.message}` }).catch(() => {});
  }
}

/**
 * Attaches Slack event listeners to Bolt App instance.
 *
 * @param {import('@slack/bolt').App} app
 */
function setupSlackBot(app) {
  if (!app) return;
  registerSlack(app);

  // 0. Native slash commands. Only those declared in the app manifest reach the bot
  //    (`fuenzer-bot menus slack` prints them); the rest are simply never called.
  for (const { slash, command } of slackCommands()) {
    app.command(slash, (args) => handleSlackSlashCommand(args, command));
  }

  // 1. Inbound Channel & DM Messages
  app.event('message', async ({ event, client, say }) => {
    // Ignore message subtypes from bots or message deletion/edits
    if (event.bot_id || event.subtype === 'bot_message' || event.subtype === 'message_deleted') {
      return;
    }

    const rawText = String(event.text || '').trim();
    if (!rawText) return;

    const isDM = event.channel_type === 'im';
    const isChannel = !isDM;

    // Passive Group Chat Buffer Ingestion
    if (isChannel && !rawText.startsWith('/')) {
      if (isChannelMonitored(event.channel)) {
        const senderName = await resolveSlackUserName(client, event.user);
        enqueueMessage({
          platform: 'slack',
          chatId: event.channel,
          chatName: `Slack Channel ${event.channel}`,
          senderName,
          messageText: rawText
        }).catch((err) => {
          console.warn(`[slackHandler] Buffer enqueue error for ${event.channel}:`, err.message);
        });
      }
      return;
    }

    // Direct Commands in Slack
    if (rawText.startsWith('/')) {
      const parts = rawText.split(/\s+/);
      const command = parts[0].toLowerCase();
      const args = parts.slice(1);
      const userId = event.user;
      const lang = await getUserLanguage(userId, 'slack');

      await logCommand(userId, 'slack', command);

      try {
        const context = buildSlackCommandContext(client, event, say, lang, isChannel);
        const dispatched = await dispatchCommand(command, args, userId, 'slack', context);
        await sendSlackDispatchedReply(client, event, say, dispatched);
      } catch (cmdErr) {
        console.error(`[slackHandler] Error executing command ${command}:`, cmdErr);
        await say({ text: `⚠️ Error: ${cmdErr.message}` });
      }
      return;
    }

    // Direct Messages with AI Chat
    if (isDM) {
      try {
        const chatResult = await processAiChat(rawText, event.user, 'slack', { realId: event.user, isGroup: false });
        await say({ text: formatSlackMrkdwn(chatResult.fullText) });
      } catch (aiErr) {
        console.error('[slackHandler] AI chat error on Slack:', aiErr);
        await say({ text: '⚠️ Failed to process conversational response.' });
      }
    }
  });

  // 2. App Mentions (@FuenzerBot ...)
  app.event('app_mention', async ({ event, client, say }) => {
    const rawText = String(event.text || '').trim();
    const cleanText = cleanSlackMention(rawText);
    if (!cleanText) return;

    if (cleanText.startsWith('/')) {
      const parts = cleanText.split(/\s+/);
      const command = parts[0].toLowerCase();
      const args = parts.slice(1);
      const userId = event.user;
      const lang = await getUserLanguage(userId, 'slack');

      await logCommand(userId, 'slack', command);

      try {
        const context = buildSlackCommandContext(client, event, say, lang, true);
        const dispatched = await dispatchCommand(command, args, userId, 'slack', context);
        await sendSlackDispatchedReply(client, event, say, dispatched);
      } catch (cmdErr) {
        console.error(`[slackHandler] Error executing mentioned command ${command}:`, cmdErr);
        await say({ text: `⚠️ Error: ${cmdErr.message}` });
      }
      return;
    }

    // Conversational AI response to mention
    try {
      const chatResult = await processAiChat(cleanText, event.user, 'slack', { realId: event.user, isGroup: true });
      await say({ text: formatSlackMrkdwn(chatResult.fullText) });
    } catch (aiErr) {
      console.error('[slackHandler] AI mention error on Slack:', aiErr);
      await say({ text: '⚠️ Failed to process conversational response.' });
    }
  });

  console.log('[slackHandler] Slack event listeners registered.');
}

module.exports = {
  setupSlackBot,
  handleSlackSlashCommand,
  formatSlackMrkdwn,
  cleanSlackMention,
  isChannelMonitored
};
