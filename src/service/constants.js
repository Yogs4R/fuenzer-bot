/** PM2 process name. Kept from the pre-CLI setup (`pm2 start src/index.js --name fuenzerbot`). */
const PM2_NAME = 'fuenzerbot';
/** systemd unit name (/etc/systemd/system/fuenzer-bot.service). */
const SYSTEMD_UNIT = 'fuenzer-bot';

module.exports = { PM2_NAME, SYSTEMD_UNIT };
