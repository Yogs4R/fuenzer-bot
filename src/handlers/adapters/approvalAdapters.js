/**
 * Approval prompts on each platform (PLANNING §13.9): registers a messenger
 * (DM + buttons) and the button listener. Telegram, Discord and Slack get
 * buttons; WhatsApp answers by text (see waHandler: handleTextReply).
 */
const messenger = require('../../services/messengerService');
const approval = require('../../services/approvalService');

async function answerChoice(platform, userId, data) {
  const choice = approval.parseChoice(data);
  if (!choice) return null;
  return approval.answer({ platform, userId: String(userId), id: choice.id, approve: choice.approve });
}

/** @param {import('telegraf').Telegraf} bot */
function registerTelegram(bot) {
  messenger.register('telegram', {
    format: 'html',
    buttons: true,
    send: async (to, text, choices) => {
      const extra = { parse_mode: 'HTML', disable_web_page_preview: true };
      if (choices?.length) {
        extra.reply_markup = { inline_keyboard: [choices.map((c) => ({ text: c.label, callback_data: c.id }))] };
      }
      const msg = await bot.telegram.sendMessage(to, text, extra);
      return { chatId: msg.chat.id, messageId: msg.message_id };
    },
    update: async (handle, text) => {
      await bot.telegram.editMessageText(handle.chatId, handle.messageId, undefined, text, {
        parse_mode: 'HTML',
        disable_web_page_preview: true,
      });
    },
  });
}

/** Handles a Telegram callback query; returns true when it was an approval button. */
async function handleTelegramCallback(ctx) {
  const data = ctx.callbackQuery?.data || '';
  if (!data.startsWith('apr:')) return false;
  const r = await answerChoice('telegram', ctx.from.id, data);
  await ctx.answerCbQuery(r && r.status !== 'done' ? r.text.slice(0, 190) : '').catch(() => {});
  return true;
}

/** @param {import('discord.js').Client} client */
function registerDiscord(client) {
  const { ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageFlags } = require('discord.js');
  messenger.register('discord', {
    format: 'markdown',
    buttons: true,
    send: async (to, text, choices) => {
      const user = await client.users.fetch(String(to));
      const payload = { content: text.slice(0, 2000) };
      if (choices?.length) {
        payload.components = [
          new ActionRowBuilder().addComponents(
            choices.map((c) =>
              new ButtonBuilder()
                .setCustomId(c.id)
                .setLabel(c.label)
                .setStyle(c.id.endsWith(':y') ? ButtonStyle.Success : ButtonStyle.Secondary),
            ),
          ),
        ];
      }
      return user.send(payload);
    },
    update: async (message, text) => {
      await message.edit({ content: text.slice(0, 2000), components: [] });
    },
  });

  client.on('interactionCreate', async (interaction) => {
    if (!interaction.isButton() || !interaction.customId.startsWith('apr:')) return;
    try {
      const choice = approval.parseChoice(interaction.customId);
      const req = choice && approval._pending.get(choice.id);
      if (req && req.userId !== interaction.user.id) {
        await interaction.reply({ content: (await answerChoice('discord', interaction.user.id, interaction.customId)).text, flags: MessageFlags.Ephemeral });
        return;
      }
      await interaction.deferUpdate();
      const r = await answerChoice('discord', interaction.user.id, interaction.customId);
      if (r?.status === 'expired') await interaction.editReply({ content: r.text, components: [] }).catch(() => {});
    } catch (err) {
      console.error('[Discord] approval button:', err.message);
    }
  });
}

/** @param {import('@slack/bolt').App} app */
function registerSlack(app) {
  messenger.register('slack', {
    format: 'slack',
    buttons: true,
    send: async (to, text, choices) => {
      const payload = { channel: String(to), text };
      if (choices?.length) {
        payload.blocks = [
          { type: 'section', text: { type: 'mrkdwn', text: text.slice(0, 2900) } },
          {
            type: 'actions',
            elements: choices.map((c) => ({
              type: 'button',
              text: { type: 'plain_text', text: c.label },
              action_id: c.id.endsWith(':y') ? 'apr_y' : 'apr_n',
              value: c.id,
              ...(c.id.endsWith(':y') ? { style: 'primary' } : {}),
            })),
          },
        ];
      }
      const res = await app.client.chat.postMessage(payload);
      return { channel: res.channel, ts: res.ts };
    },
    update: async (handle, text) => {
      await app.client.chat.update({ channel: handle.channel, ts: handle.ts, text, blocks: [] });
    },
  });

  app.action(/^apr_[yn]$/, async ({ ack, body, action, respond }) => {
    await ack();
    try {
      const r = await answerChoice('slack', body.user?.id, action.value);
      if (r && r.status !== 'done' && r.status !== 'cancelled' && r.status !== 'failed') {
        await respond({ response_type: 'ephemeral', replace_original: false, text: r.text });
      }
    } catch (err) {
      console.error('[Slack] approval button:', err.message);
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
