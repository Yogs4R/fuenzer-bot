// Discord message & event dispatcher handler
// Invariant: [AD-01] Transport-agnostic, passes normalized payload to chatBufferService & dispatchCommand

const { AttachmentBuilder, Events } = require('discord.js');
const { enqueueMessage } = require('../services/chatBufferService');
const { dispatchCommand } = require('../commands/index');
const { processAiChat } = require('../commands/ai/index');
const { logCommand } = require('../services/logService');
const { getUserLanguage } = require('../services/languageService');
const { stripWrappingQuotes } = require('../utils/textFormatter');
const { registerDiscord } = require('./adapters/approvalAdapters');
const { syncDiscordCommands } = require('./adapters/commandMenus');

/**
 * Splits a long text into chunks compatible with Discord's 2000 character message limit.
 *
 * @param {string} text - Message text
 * @param {number} [maxLength=1950] - Maximum length per chunk
 * @returns {string[]}
 */
function chunkDiscordText(text, maxLength = 1950) {
  const content = String(text || '').trim();
  if (content.length <= maxLength) return [content];

  const chunks = [];
  let remaining = content;

  while (remaining.length > 0) {
    if (remaining.length <= maxLength) {
      chunks.push(remaining);
      break;
    }

    let splitIndex = remaining.lastIndexOf('\n', maxLength);
    if (splitIndex === -1 || splitIndex < maxLength * 0.5) {
      splitIndex = remaining.lastIndexOf(' ', maxLength);
    }
    if (splitIndex === -1 || splitIndex < maxLength * 0.5) {
      splitIndex = maxLength;
    }

    chunks.push(remaining.slice(0, splitIndex).trim());
    remaining = remaining.slice(splitIndex).trim();
  }

  return chunks;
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
  const configured = getMonitoredChannels(process.env.DISCORD_MONITOR_CHANNELS);
  if (configured.length === 0) {
    return true; // Monitor all channels if unconfigured
  }
  return configured.includes(String(channelId).trim());
}

/**
 * Cleans the bot mention from message content.
 *
 * @param {string} text
 * @param {string} botUserId
 * @returns {string}
 */
function cleanBotMention(text, botUserId) {
  if (!text) return '';
  const mentionRegex = new RegExp(`<@!?${botUserId}>`, 'g');
  return text.replace(mentionRegex, '').trim();
}

/**
 * Sends a reply message with chunking support.
 *
 * @param {Object} message - Discord Message instance
 * @param {string} text - Reply text
 */
async function sendDiscordReply(message, text) {
  const chunks = chunkDiscordText(text);
  for (const chunk of chunks) {
    if (chunk) {
      await message.channel.send(chunk);
    }
  }
}

/**
 * Runs one command and sends its reply, for typed "/cmd" messages and for slash commands alike.
 *
 * @param {{ client: import('discord.js').Client, command: string, args: string[], userId: string,
 *   channelId: string, guildId: string|null, quotedText?: string,
 *   reply: (text: string) => Promise<any>, sendFiles: (payload: object) => Promise<any> }} run
 */
async function runDiscordCommand(run) {
  const { client, command, args, userId, channelId, guildId, reply, sendFiles } = run;
  const lang = await getUserLanguage(userId, 'discord');
  await logCommand(userId, 'discord', command);

  try {
    const context = {
      lang,
      chatId: channelId,
      isGroup: Boolean(guildId),
      guildId,
      quotedText: run.quotedText || '',
      notifyAdmin: async (textToAdmin) => {
        await reply(`[Admin Notice]\n${textToAdmin}`);
      },
      sendToUser: async (targetId, textToSend) => {
        try {
          const targetUser = await client.users.fetch(targetId);
          if (targetUser) {
            await targetUser.send(String(textToSend || ''));
          }
        } catch (dmErr) {
          console.warn(`[discordHandler] Could not DM user ${targetId}:`, dmErr.message);
        }
      }
    };

    const dispatched = await dispatchCommand(command, args, userId, 'discord', context);
    if (dispatched === null || dispatched === undefined) return;

    // Audio voice briefing payload
    if (typeof dispatched === 'object' && dispatched?.audio) {
      if (dispatched.message) {
        await reply(dispatched.message);
      }
      try {
        console.log(`[discordHandler] Sending audio briefing to Discord channel ${channelId}...`);
        await sendFiles({ files: [new AttachmentBuilder(dispatched.audio, { name: 'briefing.mp3' })] });
      } catch (audioErr) {
        console.error('[discordHandler] Failed to send audio file to Discord:', audioErr.message);
      }
      return;
    }

    // Image payload
    if (typeof dispatched === 'object' && (dispatched?.type === 'image' || dispatched?.image)) {
      const rawAttachment = dispatched.image || dispatched.url;
      const fileAttachment = rawAttachment ? new AttachmentBuilder(rawAttachment, { name: 'image.png' }) : null;
      await sendFiles({
        content: dispatched.caption || '',
        files: fileAttachment ? [fileAttachment] : []
      });
      return;
    }

    const replyString = typeof dispatched === 'string' ? dispatched : (dispatched.message || '');
    if (replyString) {
      await reply(replyString);
    }
  } catch (cmdErr) {
    console.error(`[discordHandler] Error executing command ${command}:`, cmdErr);
    await reply(`⚠️ Error: ${cmdErr.message}`);
  }
}

/**
 * Handles a native slash command (from the "/" menu): the same commands as typed text.
 * The reply is deferred first because Discord allows only 3 seconds for the first answer.
 *
 * @param {import('discord.js').Client} client
 * @param {import('discord.js').ChatInputCommandInteraction} interaction
 */
async function handleDiscordSlashCommand(client, interaction) {
  const input = String(interaction.options?.getString?.('input') || '').trim();
  let answered = false;
  try {
    await interaction.deferReply();
  } catch (err) {
    console.warn('[discordHandler] Could not defer slash command reply:', err.message);
    return;
  }

  const answer = async (payload) => {
    if (!answered) {
      answered = true;
      return interaction.editReply(payload);
    }
    return interaction.followUp(payload);
  };

  await runDiscordCommand({
    client,
    command: `/${interaction.commandName}`,
    args: input ? input.split(/\s+/) : [],
    userId: interaction.user.id,
    channelId: interaction.channelId,
    guildId: interaction.guildId || null,
    reply: async (text) => {
      for (const chunk of chunkDiscordText(text)) {
        if (chunk) await answer({ content: chunk });
      }
    },
    sendFiles: (payload) => answer(payload)
  });

  // The command sent its own messages (buttons, DMs): remove the "thinking…" placeholder.
  if (!answered) {
    await interaction.deleteReply().catch(() => {});
  }
}

/**
 * Attaches event listeners to the Discord client.
 *
 * @param {import('discord.js').Client} client
 */
function setupDiscordBot(client) {
  if (!client) return;
  registerDiscord(client);

  // Slash commands from the "/" menu (registered once the client is ready).
  if (client.isReady?.()) syncDiscordCommands(client);
  else client.once(Events.ClientReady, () => syncDiscordCommands(client));
  client.on('interactionCreate', async (interaction) => {
    if (!interaction.isChatInputCommand?.()) return;
    await handleDiscordSlashCommand(client, interaction);
  });

  client.on('messageCreate', async (message) => {
    // Ignore messages from other bots or self
    if (message.author.bot) return;

    const rawText = String(message.content || '').trim();
    if (!rawText) return;

    const isGuild = Boolean(message.guild);
    const botUser = client.user;
    const isBotMentioned = botUser ? message.mentions.has(botUser) : false;
    const isDM = !isGuild;

    // 1. Passive Group Chat Buffer Ingestion
    if (isGuild && !rawText.startsWith('/') && !isBotMentioned) {
      if (isChannelMonitored(message.channel.id)) {
        enqueueMessage({
          platform: 'discord',
          chatId: message.channel.id,
          chatName: message.guild.name || message.channel.name || 'Discord Channel',
          senderName: message.member?.displayName || message.author.username || 'Discord User',
          messageText: rawText
        }).catch((err) => {
          console.warn(`[discordHandler] Buffer enqueue error for ${message.channel.id}:`, err.message);
        });
      }
      return;
    }

    // 2. Command Execution (/cmd)
    if (rawText.startsWith('/')) {
      const parts = rawText.split(/\s+/);
      await runDiscordCommand({
        client,
        command: parts[0].toLowerCase(),
        args: parts.slice(1),
        userId: message.author.id,
        channelId: message.channel.id,
        guildId: message.guild?.id || null,
        quotedText: message.reference ? `[Referenced Message in ${message.channel.id}]` : '',
        reply: (text) => sendDiscordReply(message, text),
        sendFiles: (payload) => message.channel.send(payload)
      });
      return;
    }

    // 3. Conversational AI Chat via AI Agent Harness (In DMs or @mentions)
    if (isDM || isBotMentioned) {
      const cleanedInput = isBotMentioned ? cleanBotMention(rawText, botUser?.id) : rawText;
      if (!cleanedInput) return;

      const userId = message.author.id;
      try {
        await message.channel.sendTyping().catch(() => {});
        const chatResult = await processAiChat(cleanedInput, userId, 'discord', { realId: userId, isGroup: !isDM });
        await sendDiscordReply(message, chatResult.fullText);
      } catch (aiErr) {
        console.error('[discordHandler] AI chat error on Discord:', aiErr);
        await sendDiscordReply(message, '⚠️ Failed to process conversational response.');
      }
    }
  });

  console.log('[discordHandler] Discord event listeners registered.');
}

module.exports = {
  setupDiscordBot,
  chunkDiscordText,
  isChannelMonitored,
  handleDiscordSlashCommand,
  cleanBotMention
};
