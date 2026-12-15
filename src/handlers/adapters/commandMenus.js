// Publishes the "/" command menus from src/commands/catalog.js.
// Telegram: setMyCommands (everyone, plus admin chats). Discord: global application commands.
// Slack has no API for this: its commands live in the app manifest (`fuenzer-bot menus slack`).
// Failures are logged and never stop the bot.

const catalog = require('../../commands/catalog');
const { adminIds } = require('../../utils/auth');

/**
 * Sets the Telegram command menu: no-input commands for everyone, admin ones in admin chats.
 * @param {{ telegram: { setMyCommands: Function } }} bot
 */
async function syncTelegramMenu(bot) {
  const api = bot?.telegram;
  if (!api?.setMyCommands) return false;
  try {
    for (const lang of ['en', 'id']) {
      const extra = lang === 'en' ? {} : { language_code: lang };
      await api.setMyCommands(catalog.telegramCommands({ lang }), { scope: { type: 'default' }, ...extra });
      for (const id of adminIds('telegram')) {
        await api
          .setMyCommands(catalog.telegramCommands({ admin: true, lang }), { scope: { type: 'chat', chat_id: Number(id) }, ...extra })
          // An admin who never opened the bot has no chat yet: skip them.
          .catch((err) => console.warn(`[commandMenus] Telegram admin menu skipped for ${id}: ${err.message}`));
      }
    }
    console.log('[commandMenus] Telegram command menu updated.');
    return true;
  } catch (err) {
    console.warn('[commandMenus] Could not update the Telegram command menu:', err.message);
    return false;
  }
}

/**
 * Registers the Discord slash commands (global). Discord replaces the whole list, so this is idempotent.
 * @param {import('discord.js').Client} client
 */
async function syncDiscordCommands(client) {
  try {
    const app = client?.application;
    if (!app?.commands?.set) return false;
    await app.commands.set(catalog.discordCommands());
    console.log('[commandMenus] Discord slash commands registered.');
    return true;
  } catch (err) {
    console.warn('[commandMenus] Could not register Discord slash commands:', err.message);
    return false;
  }
}

module.exports = { syncTelegramMenu, syncDiscordCommands };
