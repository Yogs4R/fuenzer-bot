// One list of the commands shown in each platform's "/" menu (Telegram, Discord, Slack).
// Only canonical English names are listed; the Indonesian aliases keep working when typed.
// `args` is the hint for commands that take input; commands without it run as they are.
// `slack` renames a command on Slack, whose built-in /me, /remind, /feedback and /browse win over apps.
// Every name here must be handled by dispatchCommand (a test checks this).

/** @typedef {{ name: string, en: string, id: string, args?: string, admin?: boolean, slack?: string|null }} CatalogEntry */

/** @type {CatalogEntry[]} */
const COMMANDS = [
  // General
  { name: 'start', en: 'Start the bot and show the main menu', id: 'Mulai bot dan tampilkan menu utama' },
  { name: 'help', en: 'Help and customer support', id: 'Bantuan dan layanan pelanggan' },
  { name: 'info', en: 'All features and how to use them', id: 'Semua fitur dan cara memakainya' },
  { name: 'about', en: 'About this bot', id: 'Tentang bot ini' },
  { name: 'me', en: 'About the developer', id: 'Tentang pengembang', slack: 'aboutme' },
  { name: 'ping', en: 'Check that the bot is alive', id: 'Cek bot masih hidup' },
  { name: 'lang', en: 'Show or change the language (en/id)', id: 'Lihat atau ganti bahasa (en/id)', args: '[en|id]' },
  { name: 'donate', en: 'Support the project', id: 'Dukung proyek ini' },

  // Feature guides
  { name: 'finance_info', en: 'Finance commands guide', id: 'Panduan command keuangan' },
  { name: 'remind_info', en: 'Reminder commands guide', id: 'Panduan command pengingat' },
  { name: 'translate_info', en: 'Translation guide', id: 'Panduan terjemahan' },
  { name: 'research_info', en: 'Research tools guide', id: 'Panduan alat riset' },
  { name: 'downloader_info', en: 'Downloader guide', id: 'Panduan pengunduh' },
  { name: 'img_info', en: 'Image tools guide', id: 'Panduan alat gambar' },
  { name: 'pdf_info', en: 'PDF tools guide', id: 'Panduan alat PDF' },
  { name: 'sticker_info', en: 'Sticker tools guide', id: 'Panduan alat stiker' },
  { name: 'model_info', en: 'AI models you can use', id: 'Model AI yang bisa dipakai' },

  // Finance
  { name: 'balance', en: 'Show your balance', id: 'Lihat saldo' },
  { name: 'history', en: 'Recent transactions', id: 'Riwayat transaksi', args: '[count]' },
  { name: 'chart', en: 'Finance report chart', id: 'Grafik laporan keuangan' },
  { name: 'record', en: 'Record a transaction', id: 'Catat transaksi', args: '<amount> <description>' },
  { name: 'income', en: 'Record income', id: 'Catat pemasukan', args: '<amount> <description>' },
  { name: 'delete', en: 'Delete a transaction', id: 'Hapus transaksi', args: '<id>' },
  { name: 'edit', en: 'Edit a transaction', id: 'Ubah transaksi', args: '<id> <amount> <description>' },

  // Tools
  { name: 'remind', en: 'Set a reminder', id: 'Pasang pengingat', args: '<time> <message>', slack: 'reminder' },
  { name: 'weather', en: 'Weather forecast', id: 'Prakiraan cuaca', args: '<city>' },
  { name: 'prayer', en: 'Prayer times', id: 'Jadwal sholat', args: '<city>' },
  { name: 'translate', en: 'Translate text', id: 'Terjemahkan teks', args: '<language> <text>' },
  { name: 'summarize', en: 'Summarize this group chat', id: 'Ringkas obrolan grup ini', args: '[on|off|schedule <HH:MM>]' },
  { name: 'browse', en: 'Read a web page with AI', id: 'Baca halaman web dengan AI', args: '<url> [question]', slack: 'webpage' },
  { name: 'switch', en: 'Change your AI model', id: 'Ganti model AI', args: '<model>' },
  { name: 'paper', en: 'Search research papers', id: 'Cari paper riset', args: '<topic>' },
  { name: 'book', en: 'Search books', id: 'Cari buku', args: '<topic>' },
  { name: 'download', en: 'Download media from a link', id: 'Unduh media dari tautan', args: '<url>' },
  { name: 'audio', en: 'Download audio from a link', id: 'Unduh audio dari tautan', args: '<url>' },
  { name: 'short', en: 'Shorten a link', id: 'Pendekkan tautan', args: '<url>' },

  // Integrations
  { name: 'integrations', en: 'Apps you can connect', id: 'Aplikasi yang bisa dihubungkan', args: '[page]' },
  { name: 'connect', en: 'Connect an app (e.g. GitHub)', id: 'Hubungkan aplikasi (mis. GitHub)', args: '<app>' },
  { name: 'disconnect', en: 'Disconnect an app', id: 'Putuskan aplikasi', args: '<app>' },

  // Support
  { name: 'feedback', en: 'Send feedback to the team', id: 'Kirim saran ke tim', args: '<message>', slack: 'suggestion' },
  { name: 'ask', en: 'Ask the admin a question', id: 'Tanya admin', args: '<question>' },

  // Admin
  { name: 'admin', en: 'Admin menu', id: 'Menu admin', admin: true },
  { name: 'monitor', en: 'Check website health', id: 'Cek kesehatan website', admin: true },
  { name: 'cmd_usage', en: 'Command usage statistics', id: 'Statistik pemakaian command', admin: true },
  { name: 'ai_usage', en: 'AI token usage statistics', id: 'Statistik token AI', admin: true },
  { name: 'broadcast', en: 'Message all users', id: 'Kirim pesan ke semua user', args: '<message>', admin: true },
  { name: 'answer', en: 'Reply to a user question', id: 'Balas pertanyaan user', args: '<id> <message>', admin: true }
];

// Commands that run as they are, without typing anything after them. `optional` hints ([…]) count as none.
function runsWithoutInput(entry) {
  return !entry.args || entry.args.startsWith('[');
}

/**
 * Telegram menu: commands that run without input, for setMyCommands or BotFather.
 * @param {{ admin?: boolean, lang?: 'en'|'id' }} [opts]
 */
function telegramCommands({ admin = false, lang = 'en' } = {}) {
  return COMMANDS.filter((c) => runsWithoutInput(c) && (admin || !c.admin)).map((c) => ({
    command: c.name,
    description: c[lang] || c.en
  }));
}

/** The text BotFather's /setcommands expects: "command - description" per line. */
function botFatherList(opts) {
  return telegramCommands(opts)
    .map((c) => `${c.command} - ${c.description}`)
    .join('\n');
}

/** Discord application commands (plain JSON for client.application.commands.set). */
function discordCommands() {
  return COMMANDS.map((c) => {
    const cmd = {
      name: c.name,
      description: c.en.slice(0, 100),
      description_localizations: { id: c.id.slice(0, 100) },
      type: 1
    };
    if (c.args) {
      cmd.options = [
        {
          type: 3, // STRING
          name: 'input',
          description: c.args.slice(0, 100),
          required: !runsWithoutInput(c)
        }
      ];
    }
    // '0': only server admins see admin commands in servers; the bot still checks isAdmin().
    if (c.admin) cmd.default_member_permissions = '0';
    return cmd;
  });
}

/** Slack slash command name for an entry, or null when it is not offered on Slack. */
function slackName(entry) {
  if (entry.slack === null) return null;
  return entry.slack || entry.name;
}

/** Slack commands: [{ slash: '/reminder', command: '/remind', entry }]. */
function slackCommands() {
  return COMMANDS.map((entry) => ({ entry, name: slackName(entry) }))
    .filter((x) => x.name)
    .map(({ entry, name }) => ({ slash: `/${name}`, command: `/${entry.name}`, entry }));
}

/** The `features.slash_commands` part of a Slack app manifest (Socket Mode: no url). */
function slackManifestCommands() {
  return slackCommands().map(({ slash, entry }) => {
    const item = { command: slash, description: entry.en, should_escape: false };
    if (entry.args) item.usage_hint = entry.args;
    return item;
  });
}

module.exports = {
  COMMANDS,
  runsWithoutInput,
  telegramCommands,
  botFatherList,
  discordCommands,
  slackCommands,
  slackManifestCommands
};
