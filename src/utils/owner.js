// The person who runs this bot instance (BOT_OWNER_NAME). Each self-hosted instance sets its
// own, so the AI never introduces itself as someone else's assistant. Unset → no owner named.

function ownerName() {
  const name = process.env.BOT_OWNER_NAME;
  return name && name.trim() ? name.trim() : '';
}

/** " milik <name>" (id) / " of <name>" (en), or '' when no owner is configured. */
function ownerSuffix(lang = 'id') {
  const name = ownerName();
  if (!name) return '';
  return lang === 'en' ? ` of ${name}` : ` milik ${name}`;
}

module.exports = { ownerName, ownerSuffix };
