/**
 * Approval prompts on each platform (PLANNING §13.9): registers a messenger
 * (DM + buttons) and the button listener. Telegram, Discord and Slack get
 * buttons; WhatsApp answers by text (see waHandler: handleTextReply).
 */
const messenger = require('../../services/messengerService');
// Loaded for their button handlers (messenger.onChoice): "apr:" approvals, "int:" integrations.
require('../../services/approvalService');
require('../../commands/integrations/index');

function telegramKeyboard(choices) {
  return { inline_keyboard: choices.length ? [choices.map((c) => ({ text: c.label, callback_data: c.id }))] : [] };
}

/** @param {import('telegraf').Telegraf} bot */
function registerTelegram(bot) {
  messenger.register('telegram', {
    format: 'html',
    buttons: true,
    send: async (to, text, choices) => {
      const extra = { parse_mode: 'HTML', disable_web_page_preview: true };
      if (choices?.length) extra.reply_markup = telegramKeyboard(choices);
      const msg = await bot.telegram.sendMessage(to, text, extra);
      return { chatId: msg.chat.id, messageId: msg.message_id };
    },
    update: async (handle, text, choices) => {
      await bot.telegram.editMessageText(handle.chatId, handle.messageId, undefined, text, {
        parse_mode: 'HTML',
        disable_web_page_preview: true,
        reply_markup: telegramKeyboard(choices || []),
      });
    },
  });
}

/** Handles a Telegram callback query; returns true when a registered service owned the button. */
async function handleTelegramCallback(ctx) {
  const data = ctx.callbackQuery?.data || '';
  if (!messenger.hasChoiceHandler(data)) return false;
  const msg = ctx.callbackQuery?.message;
  const r = await messenger.handleChoice({
    platform: 'telegram',
    userId: String(ctx.from.id),
    data,
    to: msg ? String(msg.chat.id) : String(ctx.from.id),
    handle: msg ? { chatId: msg.chat.id, messageId: msg.message_id } : null,
  });
  await ctx.answerCbQuery(String(r.toast || '').slice(0, 190)).catch(() => {});
  return true;
}

/** @param {import('discord.js').Client} client */
function registerDiscord(client) {
  const { ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageFlags } = require('discord.js');
  const discordRows = (choices) => [
    new ActionRowBuilder().addComponents(
      choices.slice(0, 5).map((c) =>
        new ButtonBuilder()
          .setCustomId(c.id)
          .setLabel(c.label)
          .setStyle(c.style === 'primary' || c.id.endsWith(':y') ? ButtonStyle.Success : ButtonStyle.Secondary),
      ),
    ),
  ];
  messenger.register('discord', {
    format: 'markdown',
    buttons: true,
    send: async (to, text, choices) => {
      // `to` is a channel id (reply in place) or a user id (DM).
      const channel = await client.channels.fetch(String(to)).catch(() => null);
      const user = channel && typeof channel.send === 'function' ? channel : await client.users.fetch(String(to));
      const payload = { content: text.slice(0, 2000) };
      if (choices?.length) payload.components = discordRows(choices);
      return user.send(payload);
    },
    update: async (message, text, choices) => {
      await message.edit({ content: text.slice(0, 2000), components: choices?.length ? discordRows(choices) : [] });
    },
  });

  client.on('interactionCreate', async (interaction) => {
    if (!interaction.isButton() || !messenger.hasChoiceHandler(interaction.customId)) return;
    try {
      await interaction.deferUpdate();
      const r = await messenger.handleChoice({
        platform: 'discord',
        userId: interaction.user.id,
        data: interaction.customId,
        to: interaction.channelId,
        handle: interaction.message,
      });
      if (r.toast) await interaction.followUp({ content: r.toast, flags: MessageFlags.Ephemeral }).catch(() => {});
    } catch (err) {
      console.error('[Discord] button:', err.message);
    }
  });
}

function slackBlocks(text, choices) {
  return [
    { type: 'section', text: { type: 'mrkdwn', text: text.slice(0, 2900) } },
    {
      type: 'actions',
      elements: choices.map((c, i) => ({
        type: 'button',
        text: { type: 'plain_text', text: c.label },
        action_id: `fz_btn_${i}`,
        value: c.id,
        ...(c.style === 'primary' || c.id.endsWith(':y') ? { style: 'primary' } : {}),
      })),
    },
  ];
}

/** @param {import('@slack/bolt').App} app */
function registerSlack(app) {
  messenger.register('slack', {
    format: 'slack',
    buttons: true,
    send: async (to, text, choices) => {
      const payload = { channel: String(to), text };
      if (choices?.length) payload.blocks = slackBlocks(text, choices);
      const res = await app.client.chat.postMessage(payload);
      return { channel: res.channel, ts: res.ts };
    },
    update: async (handle, text, choices) => {
      await app.client.chat.update({ channel: handle.channel, ts: handle.ts, text, blocks: choices?.length ? slackBlocks(text, choices) : [] });
    },
  });

  app.action(/^fz_btn_\d+$/, async ({ ack, body, action, respond }) => {
    await ack();
    if (!messenger.hasChoiceHandler(action.value)) return;
    try {
      const r = await messenger.handleChoice({
        platform: 'slack',
        userId: body.user?.id,
        data: action.value,
        to: body.channel?.id || body.user?.id,
        handle: body.channel?.id && body.message?.ts ? { channel: body.channel.id, ts: body.message.ts } : null,
      });
      if (r.toast) await respond({ response_type: 'ephemeral', replace_original: false, text: r.toast });
    } catch (err) {
      console.error('[Slack] button:', err.message);
    }
  });
}

/** @param {object} sock Baileys socket */
function registerWhatsApp(sock) {
  messenger.register('whatsapp', {
    format: 'whatsapp',
    buttons: false,
    send: async (to, text) => {
      const sent = await sock.sendMessage(to, { text });
      return sent?.key ? { jid: to, key: sent.key } : null;
    },
    update: async (handle, text) => {
      if (!handle?.key) throw new Error('no message to edit');
      await sock.sendMessage(handle.jid, { text, edit: handle.key });
    },
  });
}

module.exports = { registerTelegram, handleTelegramCallback, registerDiscord, registerSlack, registerWhatsApp };
