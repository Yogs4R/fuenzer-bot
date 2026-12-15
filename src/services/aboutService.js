// About me service
const { t } = require('../utils/i18n');

/** BOT_OWNER_NAME as plain text: no line breaks or markup characters that would break the message. */
function ownerName() {
    return String(process.env.BOT_OWNER_NAME || '')
        .replace(/[*_~`<>\r\n]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 120);
}

function getAboutMe(platform = 'whatsapp', lang = 'en') {
    const header = t('about.header', {}, lang);
    const body = t('about.body', {}, lang);
    const owner = ownerName();
    const instance = owner ? `\n\n${t('about.instance_owner', { name: owner }, lang)}` : '';
    return `${header}\n\n${body}${instance}`;
}

async function handleAboutMeCommand(command, args, userId, platform = 'whatsapp', lang = 'en') {
    if (command !== '/me' && command !== '/about') {
        return t('common.unknown_command_body', { command }, lang);
    }
    return getAboutMe(platform, lang);
}

module.exports = {
    getAboutMe,
    handleAboutMeCommand
};
