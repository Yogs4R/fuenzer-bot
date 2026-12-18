(function () {
  'use strict';

  var GA_ID = 'G-NLJ88V6MV0';
  var CONSENT_KEY = 'fuenzer-cookie-consent';
  var THEME_KEY = 'fuenzer-theme';
  var LANG_KEY = 'fuenzer-lang';

  var ID_TEXT = {
    navPlatforms: 'Platform',
    navFeatures: 'Fitur',
    navIntegrations: 'Integrasi',
    navCli: 'CLI',
    navFaq: 'FAQ',
    navStars: 'Bintang',
    footerMadeBy: 'Dibuat oleh Yogs4R',
    footerDocs: 'Dokumentasi',
    footerPrivacy: 'Kebijakan privasi',
    footerTos: 'Ketentuan layanan',
    footerCookie: 'Cookie',
    footerLicense: 'MIT',
    cookieAccept: 'Terima',
    cookieDecline: 'Tolak',

    heroTitle: 'Bot pribadi untuk semua chat kamu. Self-hosted, cukup satu perintah.',
    heroSubtitle: 'Asisten santai dan konsisten yang hadir di WhatsApp, Telegram, Discord, dan Slack—berjalan dari satu proses Node.js di server milikmu sendiri.',
    heroGetStarted: 'Mulai sekarang',
    heroGithub: 'Lihat di GitHub',

    platHeading: 'Satu bot, satu otak, di setiap aplikasi chat yang sudah kamu pakai.',
    platWaSub: 'Baileys · QR atau kode',
    platTgSub: 'Telegraf · menu / asli',
    platDcSub: 'discord.js · slash /',
    platSlSub: 'Bolt Socket Mode',
    menuTitle: 'Menu perintah / asli · Telegram · Discord · Slack',
    cmdSummarizeDesc: 'Ringkas obrolan grup yang belum dibaca',
    cmdBalanceDesc: 'Cek ringkasan saldo dompet',
    cmdRecordDesc: 'Catat pemasukan atau pengeluaran',
    cmdBrowseDesc: 'Screenshot cloud + ringkasan halaman',
    cmdConnectDesc: 'Hubungkan aplikasi pribadi via Swytchcode',
    cmdSwitchDesc: 'Ganti model DeepSeek, SEA-LION, atau OpenRouter',
    cmdRemindDesc: 'Pengingat sekali jalan atau berulang',
    cmdPdfDesc: 'Kompres, putar, atau gabungkan PDF',
    menuFullList: 'Daftar lengkap →',

    prevEyebrow: 'Pratinjau Chat Langsung',
    prevHeading: 'Percakapan nyata di keempat platform.',
    prevDesc: 'Diambil langsung dari instance Fuenzer Bot yang berjalan—perintah sama, format native tiap aplikasi, lengkap dengan metadata model.',
    prevWaDesc: 'Mengecek saldo dompet, pemakaian token, dan jadwal briefing Gemma 4 yang aktif.',
    prevTgDesc: 'Mengirim statistik obrolan terstruktur beserta voice note dan menu perintah native.',
    prevDcDesc: 'Mengaktifkan ringkasan grup terjadwal di #bot-testing dan mengirimkannya ke DM pribadi.',
    prevSlDesc: 'Menjawab prompt keuangan di #all-fuenzer dan mengganti model AI secara langsung.',

    featBriefEyebrow: 'Morning Sloth Briefing',
    featBriefHeading: 'Lewati 300 chat belum terbaca. Terima versi tenangnya jam 08:00.',
    featBriefDesc: 'Fuenzer Bot menampung pesan grup yang ramai secara diam-diam, merangkum hal pentingnya memakai Google Gemma, lalu mengirim voice note ElevenLabs yang nyaman bersama ringkasan teks.',
    featNlEyebrow: 'Aksi Bahasa Alami',
    featNlHeading: 'Chat seperti biasa. Bot yang menjalankan perintah di balik layar.',
    nlUserMsg: 'catat 35rb buat kopi dan ingatkan jam 5 sore',
    nlBotIntro: 'Keduanya sudah dicatat:',
    nlBotOutro: 'Beres. Kabari kalau ada lagi yang mau dicatat.',
    nlComposerPlaceholder: 'Kirim pesan ke Fuenzer Bot...',

    cardPrivacyTitle: 'Terenkripsi di database, terhapus otomatis',
    cardPrivacyDesc: 'Pesan grup tertampung dan catatan keuangan dienkripsi di sisi aplikasi lalu dihapus otomatis setelah masa retensi.',
    cardPrivacyTag: 'AEAD · hapus otomatis 24j',
    featBrowseHeading: 'Buka halaman apa saja di browser cloud, langsung dari chat.',
    featBrowseDesc: 'Didukung Browserbase CDP. Kunjungi halaman penuh JS, ambil screenshot viewport 1280×720 yang tajam, dan dapatkan ringkasan teks bersih—tanpa install Chromium di server.',
    featBrowseArtifactTag: 'Viewport JPEG terlampir · 1,8d',
    featBrowseSummary: 'Ringkasan halaman: Fuenzer Bot v1.5.0 — asisten pribadi Node.js self-hosted untuk WhatsApp, Telegram, Discord, dan Slack dengan wizard CLI, buffer terenkripsi, dan 47 integrasi Swytchcode.',
    featUptimeWindow: '14 pengecekan terakhir · Asia/Jakarta',
    featUptimeAlert1: 'alert dikirim 1x',
    featUptimeAlert2: 'info pulih terkirim',
    cardUptimeEyebrow: 'Pantau Uptime',
    cardUptimeTitle: 'Tenang sampai benar-benar ada gangguan.',
    cardUptimeDesc: 'Mengecek situs sesuai jadwal dan zona waktumu. Mengirim alert sekali saat down, sekali saat pulih, dan pengingat harian selama masih down—tanpa spam notifikasi.',
    cardUptimeFoot: '1 alert down · 1 pulih',
    cardResearchTitle: 'Riset cepat & ringkasan paper',
    cardResearchDesc: 'Cari paper akademik dan topik teknis langsung dari chat, lengkap dengan poin inti dan tautan sumber asli.',
    cardResearchSample: '3 paper diringkas · metrik utama & tautan PDF terlampir.',
    cardMediaEyebrow: 'Media & PDF',
    cardMediaTitle: 'Stiker, PDF & pengunduh media',
    cardMediaDesc: 'Ubah gambar jadi stiker, gabung, putar, atau kompres PDF, serta unduh klip media sosial langsung di chat.',
    cardAlertsEyebrow: 'Info Harian',
    cardAlertsTitle: 'Cuaca, salat & info BMKG',
    cardAlertsDesc: 'Cek prakiraan cuaca lokal, jadwal salat harian, dan pembaruan gempa BMKG secara real-time tanpa keluar dari chat.',
    cardBiTitle: 'Dwibahasa sejak awal',
    modelsEyebrow: 'Penyedia AI & Model',
    modelsHeading: 'Ganti model open-weight per pengguna. Failover otomatis sudah terpasang.',
    modelsAdaptionDesc: 'Inferensi open-weight cepat untuk reasoning, tool calling, dan bahasa Asia Tenggara (SEA-LION untuk Bahasa Indonesia).',
    modelsOrDesc: 'Gateway terpadu ke OpenAI GPT-OSS, Google Gemma 4 (penggerak Morning Sloth Briefing), NVIDIA Nemotron, dan model gratis.',

    intEyebrow: 'Integrasi Aplikasi',
    intPoweredBy: 'Didukung oleh',
    intHeading: 'Hubungkan aplikasimu sendiri dengan /connect. Tanpa berbagi password.',
    intCount8: '8 aplikasi',
    intCount4: '4 aplikasi',
    intCount5: '5 aplikasi',
    intMoreLine: '…dan total 47 aplikasi yang terhubung lewat satu kali sign-in',
    intDemoUser1: 'ada jadwal apa di kalenderku besok?',
    intDemoReadTag: 'Baca · Google Calendar (langsung jalan)',
    intDemoUser2: 'buatkan issue: tombol login rusak di mobile',
    intDemoWriteTag: 'Tulis · GitHub (menunggu persetujuan)',
    intDemoWriteTitle: 'Buat issue di GitHub?',
    intDemoApprove: '✅ Jalankan',
    intDemoCancel: '❌ Batal',

    hiwHeading: 'Jalan di servermu dalam tiga langkah.',
    hiwDesc: 'Tidak perlu edit file konfigurasi manual. Wizard onboard memandu pemilihan platform, pengisian API key, dan setup layanan background.',
    step1Eyebrow: 'Langkah 1 · Instalasi',
    step1Title: 'Install CLI atau pull Docker',
    step2Eyebrow: 'Langkah 2 · Wizard onboard',
    step2Title: 'Pilih platform dan tempel API key',
    step2Desc: 'Tentukan aplikasi chat yang aktif, masukkan key LLM dan Supabase, lalu scan QR WhatsApp atau pakai pairing code.',
    step3Eyebrow: 'Langkah 3 · Layanan background',
    step3Title: 'Berjalan senyap di latar belakang',
    step3Desc: 'Tetap menyala setelah reboot dengan PM2, systemd, atau Docker Compose—dan cek kesehatannya kapan saja lewat terminal.',

    cliHeading: 'Dibangun untuk dikendalikan dari terminal.',
    oss1Title: 'Key tetap di servermu',
    oss1Desc: 'API key dan sesi lokal tersimpan di mesinmu sendiri, bukan di layanan SaaS pihak ketiga.',
    oss2Title: 'Sepenuhnya open source',
    oss2Desc: 'Periksa setiap baris kode, fork modulnya, atau self-host untuk timmu tanpa keterikatan lisensi.',
    oss3Title: 'Database milikmu sendiri',
    oss3Desc: 'Menyimpan buffer terenkripsi, pengingat, dan catatan keuangan. Wizard onboard otomatis membuat tabelnya.',
    oss4Title: 'Jalan di mana saja',

    faqHeading: 'Pertanyaan yang sering ditanyakan',
    faq1Q: 'Apakah harus memakai keempat platform sekaligus?',
    faq1A: 'Tidak. Pilih kombinasi mana saja saat wizard onboard—cukup WhatsApp saja, Telegram saja, atau keempatnya sekaligus.',
    faq2Q: 'Apakah gratis?',
    faq2A: 'Ya. Fuenzer Bot open source dengan lisensi MIT. Kamu cukup membawa API key sendiri untuk layanan LLM, suara, atau browser yang ingin dipakai.',
    faq3Q: 'Di mana data saya disimpan?',
    faq4Q: 'Bagaimana cara kerja Morning Sloth Briefing?',
    faq5Q: 'Apa yang terjadi jika API key kosong atau koneksi terputus?',
    faq5A: 'Modul opsional seperti ElevenLabs, Browserbase, atau Supabase otomatis nonaktif dengan pesan yang jelas tanpa membuat proses Node.js crash. Di WhatsApp, Baileys otomatis menyambung ulang dengan exponential backoff.',
    faq6Q: 'Bisa ganti model AI atau pakai Bahasa Indonesia?',
    faq7Q: 'Bagaimana cara menjalankan di background dan melakukan update?',
    faq8Q: 'Bagaimana integrasi aplikasi bekerja tanpa berbagi password?',

    ctaHeading: 'Siap menjalankan Fuenzer Bot milikmu sendiri?',
    ctaDesc: 'Jalankan satu proses Node.js di servermu kurang dari dua menit lewat wizard onboard interaktif.',

    privBack: '← Kembali ke beranda',
    privEyebrow: 'Kebijakan Privasi',
    privTitle: 'Privasi secara desain, untuk bot dan situs ini.',
    privUpdated: 'Terakhir diperbarui: 18 Desember 2026',
    privLead: 'Fuenzer Bot adalah software self-hosted. Kami tidak mengoperasikan server bot terpusat dan tidak pernah melihat pesan, kontak, keuangan, atau API key kamu.',
    privS1Title: '1. Instance Fuenzer Bot Self-Hosted Milikmu',
    privS2Title: '2. Situs Ini (bot.fuenzer.web.id) & Analitik',
    privS3Title: '3. Mengelola Preferensi Cookie',
    privResetBtn: 'Atur ulang pilihan cookie',
    privS4Title: '4. Kontak & Kode Sumber',

    tosBack: '← Kembali ke beranda',
    tosEyebrow: 'Ketentuan Layanan',
    tosTitle: 'Ketentuan penggunaan untuk Fuenzer Bot dan situs ini.',
    tosUpdated: 'Terakhir diperbarui: 18 Desember 2026',
    tosLead: 'Fuenzer Bot dirilis sebagai perangkat lunak open-source di bawah lisensi MIT untuk dijalankan di infrastruktur milikmu sendiri.',
    tosS1Title: '1. Lisensi Open Source',
    tosS2Title: '2. Tanggung Jawab Kamu saat Self-Hosting',
    tosS2Desc: 'Saat menjalankan instance Fuenzer Bot sendiri, kamu bertanggung jawab atas:',
    tosS3Title: '3. Tanpa Jaminan (As-Is)',
    tosS3Desc: 'Sesuai lisensi MIT, perangkat lunak ini disediakan "apa adanya", tanpa jaminan dalam bentuk apa pun, baik tersurat maupun tersirat, termasuk namun tidak terbatas pada jaminan kelayakan dagang, kesesuaian untuk tujuan tertentu, maupun bebas dari pelanggaran hak.',
    tosS4Title: '4. Penggunaan Situs Dokumentasi',
    tosS5Title: '5. Pembaruan & Kontak'
  };

  var ID_HTML = {
    cookieText: 'Kami memakai cookie Google Analytics opsional untuk melihat bagian dokumentasi yang paling membantu. <a href="/privacy" class="text-primary underline underline-offset-4 hover:opacity-80">Kebijakan privasi</a>.',
    heroNpmLink: 'Tersedia juga di <a href="https://www.npmjs.com/package/fuenzer-bot" target="_blank" rel="noopener noreferrer" class="text-primary hover:underline underline-offset-4">npm</a>.',
    platDesc: 'Jalankan WhatsApp, Telegram, Discord, dan Slack bersamaan dari satu proses. Perintah yang sama berlaku di semua platform, lengkap dengan menu perintah <code class="font-mono text-mono-sm text-primary">/</code> asli di Telegram, Discord, dan Slack.',
    menuMore: '+ <strong class="font-mono text-on-surface">40 perintah lainnya</strong> — termasuk <code class="font-mono text-mono-sm text-on-surface">/weather</code>, <code class="font-mono text-mono-sm text-on-surface">/prayer</code>, <code class="font-mono text-mono-sm text-on-surface">/sticker</code>, dan <code class="font-mono text-mono-sm text-on-surface">/translate</code>.',
    briefTldr: '<strong class="text-primary">1. Ringkasan Santai:</strong> Jadwal deploy digeser ke Jumat 21:00. Raka sudah memperbaiki timeout webhook; Dita menunggu env var staging.',
    briefActions: '<strong class="text-on-surface">2. Tindak Lanjut:</strong> @you review PR #48 sebelum siang · @dita rotasi API key Staging.',
    briefStats: '<strong class="text-on-surface">3. Statistik Chat:</strong> 142 pesan ditampung · 91% obrolan bising disaring.',
    featNlDesc: 'Catat pengeluaran, buat pengingat, cek cuaca, jadwal salat, atau cari referensi tanpa menghafal sintaks. Didukung model open-weight melalui Adaption (DeepSeek, SEA-LION untuk Bahasa Indonesia) atau OpenRouter—ganti model kapan saja dengan <code class="font-mono text-mono-sm text-primary">/switch</code>.',
    nlItemExpense: '• <strong class="font-semibold">Pengeluaran:</strong> Rp 35.000 (kopi)',
    nlItemRemind: '• <strong class="font-semibold">Pengingat:</strong> 17:00 hari ini',
    cardBiDesc: 'Berpindah antara Bahasa Inggris dan Bahasa Indonesia kapan saja dengan <code class="font-mono text-mono-sm text-on-surface">/lang</code>. Setiap perintah punya alias 1-lawan-1.',
    modelsDesc: 'Bawa API key untuk <strong>Adaption Labs</strong>, <strong>OpenRouter</strong>, atau keduanya. Setiap pengguna bisa memilih model sendiri kapan saja dengan <code class="font-mono text-mono-sm text-primary">/switch</code>, dan jika satu penyedia error, bot otomatis beralih ke penyedia lainnya.',
    intDesc: 'Setiap orang menautkan akunnya sendiri lewat tautan login sekali pakai, lalu cukup bertanya dengan bahasa biasa—seperti <em>&ldquo;what&#39;s on my calendar tomorrow?&rdquo;</em> atau <em>&ldquo;create an issue: login button broken&rdquo;</em>. Bot tidak pernah melihat password atau token aplikasimu.',
    intDemoCal1: '• <strong>09:30</strong> — Sinkronisasi desain (Google Meet)',
    intDemoCal2: '• <strong>14:00</strong> — Review rilis bareng @dita',
    intDemoHint: 'Ketuk tombol inline di Telegram, Discord, dan Slack—atau cukup balas <code class="font-mono text-mono-sm text-on-surface">ya</code> di WhatsApp.',
    step1Desc: 'Jalankan lewat <code class="font-mono text-mono-sm text-on-surface">npx fuenzer-bot</code>, install global dengan npm, pakai <code class="font-mono text-mono-sm text-on-surface">install.sh</code>, atau pull image Docker.',
    cliDesc: 'Kelola layanan, jalankan migrasi database, tautkan sesi WhatsApp, dan diagnosis token bermasalah dengan <code class="font-mono text-mono-sm text-primary">fuenzer-bot doctor</code>.',
    oss4Desc: 'Deploy langsung di Node.js 22 atau pakai image siap pakai <code class="font-mono text-mono-sm text-on-surface">ghcr.io/yogs4r/fuenzer-bot</code>.',
    faq3A: 'Di servermu sendiri (<code class="font-mono text-mono-sm text-on-surface">~/.fuenzer-bot</code>) dan proyek Supabase milikmu sendiri, dengan pesan grup serta data keuangan terenkripsi AES-256-GCM.',
    faq4A: 'Fuenzer Bot menampung pesan grup secara pasif ke tabel Supabase <code class="font-mono text-mono-sm text-on-surface">chat_buffer</code> yang terenkripsi, merangkumnya sesuai jadwal (default 08:00) dengan Google Gemma, lalu mengirim voice note ElevenLabs bersama ringkasan teks ke DM. Data yang sudah diringkas dihapus otomatis setelah masa retensi.',
    faq6A: 'Ya. Ganti bahasa antara Inggris dan Bahasa Indonesia kapan saja dengan <code class="font-mono text-mono-sm text-on-surface">/lang</code> memakai alias perintah dwibahasa 1-lawan-1, dan ubah model AI aktif per pengguna dengan <code class="font-mono text-mono-sm text-on-surface">/switch</code>.',
    faq7A: 'Jalankan <code class="font-mono text-mono-sm text-on-surface">fuenzer-bot service install</code> untuk mendaftarkannya ke PM2 atau systemd (atau pakai Docker Compose). Untuk update nanti, cukup jalankan <code class="font-mono text-mono-sm text-on-surface">fuenzer-bot update</code> untuk menarik rilis terbaru dan me-restart layanan.',
    faq8A: 'Setiap pengguna menjalankan <code class="font-mono text-mono-sm text-on-surface">/connect</code> untuk mendapatkan tautan login OAuth Swytchcode sekali pakai bagi akunnya sendiri. Bot tidak pernah melihat password atau token mentah, dan setiap aksi tulis atau hapus menunggu persetujuan eksplisit.',

    privS1Desc: 'Saat kamu menjalankan <code class="font-mono text-mono-sm text-on-surface">fuenzer-bot</code> di mesin atau container milikmu sendiri:',
    privS1List: '<li><strong>Rahasia tetap lokal:</strong> API key, token platform, dan sesi WhatsApp tersimpan di <code class="font-mono text-mono-sm text-on-surface">~/.fuenzer-bot/</code> (atau folder aplikasi mode legacy) dengan izin <code class="font-mono text-mono-sm text-on-surface">.env</code> mode <code class="font-mono text-mono-sm text-on-surface">600</code>.</li><li><strong>Enkripsi di database:</strong> Isi pesan grup di <code class="font-mono text-mono-sm text-on-surface">chat_buffer</code> dan catatan keuangan dienkripsi di sisi aplikasi memakai <strong>AES-256-GCM</strong> sebelum disimpan ke proyek Supabase milikmu sendiri.</li><li><strong>Retensi sementara:</strong> Pesan yang sudah diringkas dihapus otomatis setelah masa tenggang 24 jam; pesan tidak aktif yang belum diringkas kedaluwarsa setelah 7 hari.</li><li><strong>Integrasi pihak ketiga:</strong> Permintaan yang kamu kirim ke penyedia AI (Adaption, OpenRouter, Google Gemma, ElevenLabs, Browserbase) atau Swytchcode mengikuti kebijakan privasi masing-masing penyedia.</li>',
    privS2Desc: 'Situs statis ini dihosting di Cloudflare Pages. Kami meminimalkan pelacakan:',
    privS2List: '<li><strong>Penyimpanan lokal penting:</strong> Kami menyimpan pilihan tema (<code class="font-mono text-mono-sm text-on-surface">fuenzer-theme</code>), bahasa (<code class="font-mono text-mono-sm text-on-surface">fuenzer-lang</code>), dan persetujuan cookie (<code class="font-mono text-mono-sm text-on-surface">fuenzer-cookie-consent</code>) di <code class="font-mono text-mono-sm text-on-surface">localStorage</code> browser agar preferensi tetap tersimpan.</li><li><strong>Google Analytics 4 opsional (<code class="font-mono text-mono-sm text-on-surface">G-NLJ88V6MV0</code>):</strong> Skrip Google Analytics tidak dimuat secara default. Skrip hanya dimuat jika kamu menekan <strong>Terima</strong> pada banner cookie di bawah layar. Jika memilih <strong>Tolak</strong> atau menutup banner tanpa menerima, Google Analytics tidak dijalankan.</li><li><strong>CDN aset statis:</strong> Halaman ini memuat font dari Google Fonts dan styling dari Tailwind CDN pada setiap pemuatan halaman; penyedia CDN menerima alamat IP standar dari permintaan browser.</li><li><strong>Permintaan GitHub API:</strong> Browser dapat memanggil endpoint publik GitHub API sekali saat halaman dimuat untuk menampilkan jumlah bintang repository <code class="font-mono text-mono-sm text-on-surface">Yogs4R/fuenzer-bot</code>.</li>',
    privS3Desc: 'Kamu dapat mengubah atau menarik persetujuan cookie Google Analytics kapan saja menggunakan tombol di bawah ini:',
    privS4Desc: 'Fuenzer Bot open source di <a href="https://github.com/Yogs4R/fuenzer-bot" target="_blank" rel="noopener noreferrer" class="text-primary hover:underline underline-offset-4">GitHub</a>. Untuk pertanyaan privasi, hubungi <a href="mailto:fuenzerofficial@gmail.com" class="text-primary hover:underline underline-offset-4">fuenzerofficial@gmail.com</a>. Untuk laporan kerentanan keamanan, ikuti panduan di <a href="https://github.com/Yogs4R/fuenzer-bot/blob/main/SECURITY.md" target="_blank" rel="noopener noreferrer" class="text-primary hover:underline underline-offset-4">SECURITY.md</a>.',

    tosS1Desc: 'Kode sumber Fuenzer Bot tersedia di bawah <a href="https://github.com/Yogs4R/fuenzer-bot/blob/main/LICENSE" target="_blank" rel="noopener noreferrer" class="text-primary hover:underline underline-offset-4">Lisensi MIT</a>. Kamu bebas menggunakan, memodifikasi, dan menghosting instance milikmu sendiri untuk keperluan pribadi maupun komersial sesuai ketentuan lisensi tersebut.',
    tosS2List: '<li>Menjaga keamanan server, kredensial <code class="font-mono text-mono-sm text-on-surface">.env</code>, serta kunci enkripsi milikmu sendiri.</li><li>Mematuhi ketentuan layanan setiap platform chat atau API yang kamu hubungkan (WhatsApp, Telegram, Discord, Slack, penyedia LLM, ElevenLabs, Browserbase, Supabase, dan Swytchcode).</li><li>Memberi tahu anggota grup apabila kamu mengaktifkan fitur buffering dan ringkasan grup (<code class="font-mono text-mono-sm text-on-surface">/summarize</code>).</li>',
    tosS4Desc: 'Skrip instalasi di <a href="/install.sh" class="text-primary hover:underline underline-offset-4">/install.sh</a> disediakan untuk memudahkan pemasangan. Selalu periksa isi skrip instalasi atau gunakan <code class="font-mono text-mono-sm text-on-surface">npm</code> / <code class="font-mono text-mono-sm text-on-surface">Docker</code> langsung jika preferensimu demikian. Lihat juga <a href="/privacy" class="text-primary hover:underline underline-offset-4">Kebijakan Privasi</a>.',
    tosS5Desc: 'Pembaruan ketentuan ini dipublikasikan langsung di <a href="https://github.com/Yogs4R/fuenzer-bot" target="_blank" rel="noopener noreferrer" class="text-primary hover:underline underline-offset-4">repository GitHub</a> beserta riwayat commit-nya. Untuk pertanyaan, hubungi <a href="mailto:fuenzerofficial@gmail.com" class="text-primary hover:underline underline-offset-4">fuenzerofficial@gmail.com</a>.'
  };

  var currentLang = 'en';
  var enTextCache = {};
  var enHtmlCache = {};
  var demoApprovedState = true;
  var aesDecryptedState = false;

  function cacheEnglishDefaults() {
    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      var key = el.getAttribute('data-i18n');
      if (key && !(key in enTextCache)) {
        enTextCache[key] = el.textContent;
      }
    });
    document.querySelectorAll('[data-i18n-html]').forEach(function (el) {
      var key = el.getAttribute('data-i18n-html');
      if (key && !(key in enHtmlCache)) {
        enHtmlCache[key] = el.innerHTML;
      }
    });
  }

  function renderDemoReply() {
    var replyBox = document.getElementById('demo-approve-reply');
    if (!replyBox) return;
    if (demoApprovedState) {
      replyBox.textContent = currentLang === 'id' ? '✅ Selesai. Issue #12 dibuat' : '✅ Done. Issue #12 created';
      replyBox.className = 'font-mono text-mono-sm text-success';
    } else {
      replyBox.textContent = currentLang === 'id' ? '❌ Dibatalkan. Tidak ada yang dibuat.' : '❌ Cancelled. Nothing was created.';
      replyBox.className = 'font-mono text-mono-sm text-on-surface-muted';
    }
  }

  function renderConsentStatus() {
    var statusEl = document.getElementById('cookie-consent-status');
    if (!statusEl) return;
    var val = null;
    try { val = localStorage.getItem(CONSENT_KEY); } catch (e) {}
    if (currentLang === 'id') {
      statusEl.textContent = val === 'accepted'
        ? 'Status saat ini: Google Analytics diizinkan.'
        : val === 'declined'
          ? 'Status saat ini: Google Analytics ditolak.'
          : 'Status saat ini: Belum memilih (Google Analytics belum dimuat).';
    } else {
      statusEl.textContent = val === 'accepted'
        ? 'Current status: Google Analytics accepted.'
        : val === 'declined'
          ? 'Current status: Google Analytics declined.'
          : 'Current status: No choice saved yet (Google Analytics not loaded).';
    }
  }

  function applyLang(lang) {
    currentLang = lang === 'id' ? 'id' : 'en';
    document.documentElement.setAttribute('lang', currentLang);

    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      var key = el.getAttribute('data-i18n');
      if (!key) return;
      if (currentLang === 'id' && ID_TEXT[key]) {
        el.textContent = ID_TEXT[key];
      } else if (key in enTextCache) {
        el.textContent = enTextCache[key];
      }
    });

    document.querySelectorAll('[data-i18n-html]').forEach(function (el) {
      var key = el.getAttribute('data-i18n-html');
      if (!key) return;
      if (currentLang === 'id' && ID_HTML[key]) {
        el.innerHTML = ID_HTML[key];
      } else if (key in enHtmlCache) {
        el.innerHTML = enHtmlCache[key];
      }
    });

    document.querySelectorAll('.lang-btn').forEach(function (btn) {
      var isSel = btn.getAttribute('data-lang-btn') === currentLang;
      btn.setAttribute('aria-pressed', isSel ? 'true' : 'false');
      if (isSel) {
        btn.classList.add('bg-primary', 'text-on-primary');
        btn.classList.remove('text-on-surface-muted', 'hover:text-on-surface');
      } else {
        btn.classList.remove('bg-primary', 'text-on-primary');
        btn.classList.add('text-on-surface-muted', 'hover:text-on-surface');
      }
    });

    renderDemoReply();
    renderAesState();
    renderConsentStatus();
    updateThemeButtonLabel();
  }

  function updateThemeButtonLabel() {
    var themeBtn = document.getElementById('theme-toggle-btn');
    if (!themeBtn) return;
    var isLight = document.documentElement.classList.contains('light-theme');
    themeBtn.setAttribute('aria-pressed', isLight ? 'false' : 'true');
    if (currentLang === 'id') {
      themeBtn.setAttribute('aria-label', isLight ? 'Beralih ke mode gelap' : 'Beralih ke mode terang');
    } else {
      themeBtn.setAttribute('aria-label', isLight ? 'Switch to dark mode' : 'Switch to light mode');
    }
  }

  function loadGoogleAnalytics() {
    window['ga-disable-' + GA_ID] = false;
    if (window.__fuenzerGaLoaded) return;
    window.__fuenzerGaLoaded = true;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', GA_ID, { anonymize_ip: true });

    var script = document.createElement('script');
    script.async = true;
    script.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(GA_ID);
    document.head.appendChild(script);
  }

  function disableGoogleAnalytics() {
    window['ga-disable-' + GA_ID] = true;
  }

  function setupCookies() {
    var banner = document.getElementById('cookie-banner');
    var acceptBtn = document.getElementById('cookie-accept-btn');
    var declineBtn = document.getElementById('cookie-decline-btn');
    var resetBtn = document.getElementById('reset-cookie-consent');
    var footerCookieBtn = document.getElementById('footer-cookie-btn');

    var savedConsent = null;
    try { savedConsent = localStorage.getItem(CONSENT_KEY); } catch (e) {}

    if (savedConsent === 'accepted') {
      if (banner) banner.setAttribute('hidden', '');
      loadGoogleAnalytics();
    } else if (savedConsent === 'declined') {
      if (banner) banner.setAttribute('hidden', '');
    } else if (banner) {
      banner.removeAttribute('hidden');
    }

    if (acceptBtn) {
      acceptBtn.addEventListener('click', function () {
        try { localStorage.setItem(CONSENT_KEY, 'accepted'); } catch (e) {}
        if (banner) banner.setAttribute('hidden', '');
        loadGoogleAnalytics();
        renderConsentStatus();
      });
    }

    if (declineBtn) {
      declineBtn.addEventListener('click', function () {
        try { localStorage.setItem(CONSENT_KEY, 'declined'); } catch (e) {}
        disableGoogleAnalytics();
        if (banner) banner.setAttribute('hidden', '');
        renderConsentStatus();
      });
    }

    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        try { localStorage.removeItem(CONSENT_KEY); } catch (e) {}
        disableGoogleAnalytics();
        if (banner) banner.removeAttribute('hidden');
        renderConsentStatus();
      });
    }

    if (footerCookieBtn) {
      footerCookieBtn.addEventListener('click', function () {
        if (banner) banner.removeAttribute('hidden');
      });
    }

    renderConsentStatus();
  }

  function setupTheme() {
    var themeBtn = document.getElementById('theme-toggle-btn');
    var themeIcon = document.getElementById('theme-toggle-icon');

    function applyTheme(isLight) {
      if (isLight) {
        document.documentElement.classList.add('light-theme');
        if (themeIcon) themeIcon.textContent = 'dark_mode';
      } else {
        document.documentElement.classList.remove('light-theme');
        if (themeIcon) themeIcon.textContent = 'light_mode';
      }
      updateThemeButtonLabel();
    }

    var savedTheme = null;
    try { savedTheme = localStorage.getItem(THEME_KEY); } catch (e) {}
    applyTheme(savedTheme !== 'dark');

    if (themeBtn) {
      themeBtn.addEventListener('click', function () {
        var nextLight = !document.documentElement.classList.contains('light-theme');
        applyTheme(nextLight);
        try { localStorage.setItem(THEME_KEY, nextLight ? 'light' : 'dark'); } catch (e) {}
      });
    }
  }

  function setupInstallTabs() {
    var tabs = document.querySelectorAll('.install-tab');
    var panels = document.querySelectorAll('.install-panel');
    var copyBtn = document.getElementById('copy-install-btn');
    var copyIcon = document.getElementById('copy-install-icon');
    if (!tabs.length) return;

    var commands = {
      npx: 'npx fuenzer-bot',
      npm: 'npm i -g fuenzer-bot && fuenzer-bot onboard',
      curl: 'curl -fsSL https://bot.fuenzer.web.id/install.sh | bash',
      docker: 'docker compose pull && docker compose run --rm fuenzerbot onboard'
    };
    var activeKey = 'npx';

    tabs.forEach(function (tab) {
      tab.addEventListener('click', function () {
        activeKey = tab.getAttribute('data-install-tab') || 'curl';
        tabs.forEach(function (t) {
          var isSelected = t === tab;
          t.setAttribute('aria-selected', isSelected ? 'true' : 'false');
          t.setAttribute('tabindex', isSelected ? '0' : '-1');
          if (isSelected) {
            t.classList.add('text-primary', 'border-primary');
            t.classList.remove('text-on-surface-muted', 'border-transparent');
          } else {
            t.classList.remove('text-primary', 'border-primary');
            t.classList.add('text-on-surface-muted', 'border-transparent');
          }
        });
        panels.forEach(function (panel) {
          if (panel.id === 'panel-' + activeKey) {
            panel.removeAttribute('hidden');
          } else {
            panel.setAttribute('hidden', '');
          }
        });
      });
    });

    if (copyBtn) {
      copyBtn.addEventListener('click', function () {
        var cmd = commands[activeKey] || commands.curl;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(cmd).catch(function () {});
        }
        if (copyIcon) {
          if (copyBtn._copyTimer) clearTimeout(copyBtn._copyTimer);
          copyIcon.textContent = 'check';
          copyBtn._copyTimer = setTimeout(function () {
            copyIcon.textContent = 'content_copy';
            copyBtn._copyTimer = null;
          }, 1500);
        }
      });
    }
  }

  function setupStepCopyButtons() {
    document.querySelectorAll('.step-copy-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var cmd = btn.getAttribute('data-copy-cmd') || '';
        if (cmd && navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(cmd).catch(function () {});
        }
        var icon = btn.querySelector('.material-symbols-outlined');
        if (icon) {
          if (btn._copyTimer) clearTimeout(btn._copyTimer);
          icon.textContent = 'check';
          btn._copyTimer = setTimeout(function () {
            icon.textContent = 'content_copy';
            btn._copyTimer = null;
          }, 1500);
        }
      });
    });
  }

  function setupInlineDemo() {
    var approveBtn = document.getElementById('demo-approve-btn');
    var cancelBtn = document.getElementById('demo-cancel-btn');
    var replyBox = document.getElementById('demo-approve-reply');
    if (!approveBtn || !cancelBtn) return;

    var pendingTimer = null;

    function setInlineState(approved, animateRun) {
      if (pendingTimer) {
        clearTimeout(pendingTimer);
        pendingTimer = null;
      }
      demoApprovedState = approved;
      if (approved) {
        approveBtn.setAttribute('aria-pressed', 'true');
        cancelBtn.setAttribute('aria-pressed', 'false');
        approveBtn.className = 'px-3 py-2 rounded-lg bg-primary/20 border border-primary text-primary font-label text-label-lg text-center transition-colors duration-state-change hover:bg-primary/30 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary';
        cancelBtn.className = 'px-3 py-2 rounded-lg bg-surface-container-high border border-outline text-on-surface font-label text-label-lg text-center transition-colors duration-state-change hover:border-outline-variant focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary';
      } else {
        approveBtn.setAttribute('aria-pressed', 'false');
        cancelBtn.setAttribute('aria-pressed', 'true');
        approveBtn.className = 'px-3 py-2 rounded-lg bg-surface-container-high border border-outline text-on-surface font-label text-label-lg text-center transition-colors duration-state-change hover:border-outline-variant focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary';
        cancelBtn.className = 'px-3 py-2 rounded-lg bg-error/15 border border-error text-error font-label text-label-lg text-center transition-colors duration-state-change hover:bg-error/25 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary';
      }

      var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (approved && animateRun && !reduced && replyBox) {
        replyBox.textContent = currentLang === 'id' ? '••• Menjalankan…' : '••• Running…';
        replyBox.className = 'font-mono text-mono-sm text-primary';
        pendingTimer = setTimeout(function () {
          pendingTimer = null;
          renderDemoReply();
        }, 340);
      } else {
        renderDemoReply();
      }
    }

    approveBtn.addEventListener('click', function () { setInlineState(true, true); });
    cancelBtn.addEventListener('click', function () { setInlineState(false, false); });
  }

  function renderAesState() {
    var btn = document.getElementById('aes-toggle-btn');
    var payload = document.getElementById('aes-payload');
    if (!btn || !payload) return;
    btn.setAttribute('aria-pressed', aesDecryptedState ? 'true' : 'false');
    if (aesDecryptedState) {
      btn.textContent = currentLang === 'id' ? 'Enkripsi' : 'Encrypt';
      payload.textContent = currentLang === 'id' ? '"Jadwal deploy digeser ke Jumat 21:00"' : '"Deploy window moved to Friday 21:00"';
      payload.className = 'text-on-surface break-words';
    } else {
      btn.textContent = currentLang === 'id' ? 'Dekripsi' : 'Decrypt';
      payload.textContent = 'a9f2c10e:7b4d91a3:90ef4c82d1...';
      payload.className = 'text-primary break-all';
    }
  }

  function setupAesToggle() {
    var btn = document.getElementById('aes-toggle-btn');
    if (!btn) return;
    btn.addEventListener('click', function () {
      aesDecryptedState = !aesDecryptedState;
      renderAesState();
    });
    renderAesState();
  }

  function setupVoicePreview() {
    var btn = document.getElementById('voice-play-btn');
    var icon = document.getElementById('voice-play-icon');
    var bars = document.getElementById('voice-bars');
    var timer = document.getElementById('voice-timer');
    if (!btn || !bars || !timer) return;

    var playing = false;
    var sec = 0;
    var intervalId = null;

    function fmt(s) {
      return '0:' + (s < 10 ? '0' + s : String(s));
    }

    function stop() {
      playing = false;
      if (intervalId) { clearInterval(intervalId); intervalId = null; }
      bars.classList.remove('is-playing');
      btn.setAttribute('aria-pressed', 'false');
      if (icon) icon.textContent = 'play_arrow';
      timer.textContent = '0:42';
      sec = 0;
    }

    btn.addEventListener('click', function () {
      if (playing) {
        stop();
        return;
      }
      playing = true;
      sec = 0;
      bars.classList.add('is-playing');
      btn.setAttribute('aria-pressed', 'true');
      if (icon) icon.textContent = 'pause';
      timer.textContent = 'visual · ' + fmt(sec);
      intervalId = setInterval(function () {
        sec += 1;
        if (sec >= 42) {
          stop();
        } else {
          timer.textContent = 'visual · ' + fmt(sec);
        }
      }, 1000);
    });
  }

  function setupGithubStars() {
    var starCountEl = document.getElementById('github-star-count');
    if (!starCountEl || typeof fetch !== 'function') return;
    fetch('https://api.github.com/repos/Yogs4R/fuenzer-bot')
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        if (data && typeof data.stargazers_count === 'number') {
          starCountEl.textContent = String(data.stargazers_count);
        }
      })
      .catch(function () {});
  }

  function setupCliPlayground() {
    var tabs = document.querySelectorAll('.cli-tab');
    var outputEl = document.getElementById('cli-output');
    var copyBtn = document.getElementById('copy-cli-btn');
    var copyIcon = document.getElementById('copy-cli-icon');
    if (!tabs.length || !outputEl) return;

    var CLI_SCENES = {
      onboard: {
        cmd: 'fuenzer-bot onboard',
        lines: [
          { cls: 'text-on-surface mb-1', text: '$ fuenzer-bot onboard' },
          { cls: 'text-primary font-semibold', text: '┌  Fuenzer Bot setup' },
          { cls: 'text-on-surface-muted', text: '│  ◆ Platforms: WhatsApp, Telegram, Discord, Slack' },
          { cls: 'text-success', text: '│  ✔ WhatsApp is already linked (+62 812-••••-9041).' },
          { cls: 'text-success', text: '│  ✔ ENCRYPTION_KEY generated and saved in ~/.fuenzer-bot/.env (mode 600)' },
          { cls: 'text-success', text: '│  ✔ Applied: 00000000_base_schema.sql, 20261215_swytchcode_approvals.sql' },
          { cls: 'text-on-surface-muted', text: '│  ◇ Background service: PM2 (process "fuenzerbot")' },
          { cls: 'text-primary', text: '└  Saved to ~/.fuenzer-bot. Check everything with: fuenzer-bot doctor' }
        ]
      },
      doctor: {
        cmd: 'fuenzer-bot doctor',
        lines: [
          { cls: 'text-on-surface mb-1', text: '$ fuenzer-bot doctor' },
          { cls: 'text-success', text: '✔ Node.js: v22.14.0 (meets >= 22.12.0)' },
          { cls: 'text-success', text: '✔ Config & keys: loaded (~/.fuenzer-bot/.env, mode 600)' },
          { cls: 'text-success', text: '✔ Encryption: AES-256-GCM key verified' },
          { cls: 'text-success', text: '✔ Supabase: connection & schema up to date' },
          { cls: 'text-success', text: '✔ Telegram: @fuenzer_helper_bot ready' },
          { cls: 'text-success', text: '✔ WhatsApp: Baileys session paired' },
          { cls: 'text-error', text: '✖ Discord: bot token invalid or missing Message Content Intent' },
          { cls: 'text-warning pl-4', text: '→ Fix: enable MESSAGE CONTENT INTENT in Discord Developer Portal, then run `fuenzer-bot onboard --section discord`' }
        ]
      },
      status: {
        cmd: 'fuenzer-bot status',
        lines: [
          { cls: 'text-on-surface mb-1', text: '$ fuenzer-bot status' },
          { cls: 'text-on-surface', text: 'Version:   1.5.0 (npm global)' },
          { cls: 'text-on-surface', text: 'Data:      ~/.fuenzer-bot' },
          { cls: 'text-on-surface', text: 'Platforms: whatsapp, telegram, discord, slack' },
          { cls: 'text-success', text: 'Service:   pm2 · online · PID 4812 · uptime 14d · 84 MB' }
        ]
      },
      logs: {
        cmd: 'fuenzer-bot logs -f',
        lines: [
          { cls: 'text-on-surface mb-1', text: '$ fuenzer-bot logs -f' },
          { cls: 'text-on-surface-muted', text: '[08:00:01] [summarizeCron] Morning Sloth Briefing sent (142 msgs → 3 bullets + ElevenLabs voice)' },
          { cls: 'text-success', text: '[08:00:03] [waClient] WhatsApp connected (Baileys)' },
          { cls: 'text-on-surface-muted', text: '[08:12:44] [aiHarness] Tool call: finance.record (DeepSeek V3 · 380ms)' },
          { cls: 'text-primary', text: '[08:15:10] [approvalService] GitHub create_issue approved by @yogs4r → Issue #12 created' }
        ]
      },
      restart: {
        cmd: 'fuenzer-bot restart',
        lines: [
          { cls: 'text-on-surface mb-1', text: '$ fuenzer-bot restart' },
          { cls: 'text-primary', text: '▸ Restarting pm2 service "fuenzerbot"...' },
          { cls: 'text-success', text: '✔ Service restarted (PID 5190)' },
          { cls: 'text-on-surface-muted', text: '▸ Platforms online: whatsapp, telegram, discord, slack' }
        ]
      },
      update: {
        cmd: 'fuenzer-bot update',
        lines: [
          { cls: 'text-on-surface mb-1', text: '$ fuenzer-bot update' },
          { cls: 'text-primary', text: '▸ Checking npm registry for fuenzer-bot...' },
          { cls: 'text-success', text: '✔ Updated fuenzer-bot 1.4.0 → 1.5.0' },
          { cls: 'text-primary', text: '▸ Restarting pm2 service "fuenzerbot"...' },
          { cls: 'text-success', text: '✔ Running v1.5.0 — all checks healthy' }
        ]
      },
      'wa-login': {
        cmd: 'fuenzer-bot wa login --pairing',
        lines: [
          { cls: 'text-on-surface mb-1', text: '$ fuenzer-bot wa login --pairing' },
          { cls: 'text-on-surface-muted', text: '▸ Session dir: ~/.fuenzer-bot/auth/whatsapp' },
          { cls: 'text-on-surface', text: 'Enter this code in WhatsApp → Linked devices → Link with phone number:' },
          { cls: 'text-primary font-semibold text-title-md py-1', text: '  K 4 X 9  —  M 2 P Q' },
          { cls: 'text-success', text: '✔ WhatsApp linked (+62 812-••••-9041). You can close this prompt.' }
        ]
      },
      'db-migrate': {
        cmd: 'fuenzer-bot db migrate',
        lines: [
          { cls: 'text-on-surface mb-1', text: '$ fuenzer-bot db migrate' },
          { cls: 'text-primary', text: '▸ Connecting to PostgreSQL (DATABASE_URL)...' },
          { cls: 'text-success', text: '✔ 00000000_base_schema.sql (already applied)' },
          { cls: 'text-success', text: '✔ 20261215_swytchcode_approvals.sql (applied)' },
          { cls: 'text-on-surface-muted', text: '  → Tracked in fuenzer_bot_migrations (0 pending)' }
        ]
      },
      integrations: {
        cmd: 'fuenzer-bot integrations add "Google Calendar"',
        lines: [
          { cls: 'text-on-surface mb-1', text: '$ fuenzer-bot integrations add "Google Calendar"' },
          { cls: 'text-primary', text: '▸ Fetching Google Calendar from Swytchcode…' },
          { cls: 'text-success', text: '✔ Enabled 4 google-calendar tool(s): calendar.list_events, calendar.create_event, calendar.update_event, calendar.delete_event' },
          { cls: 'text-on-surface-muted', text: '  → Saved to ~/.fuenzer-bot/swytchcode/.swytchcode/tooling.json' },
          { cls: 'text-warning', text: '  → Users can now run /connect in chat (write actions require approval)' }
        ]
      }
    };

    var activeCmd = 'doctor';

    function renderScene(key) {
      var scene = CLI_SCENES[key] || CLI_SCENES.doctor;
      activeCmd = key;
      outputEl.innerHTML = '';
      scene.lines.forEach(function (line, idx) {
        var p = document.createElement('p');
        p.className = 'cli-line ' + line.cls;
        p.style.setProperty('--line-delay', Math.min(idx * 40, 280) + 'ms');
        p.textContent = line.text;
        outputEl.appendChild(p);
      });
    }

    tabs.forEach(function (tab) {
      tab.addEventListener('click', function () {
        var key = tab.getAttribute('data-cli-cmd') || 'doctor';
        tabs.forEach(function (t) {
          var isSel = t === tab;
          t.setAttribute('aria-selected', isSel ? 'true' : 'false');
          if (isSel) {
            t.classList.add('cli-tab-active');
            t.classList.remove('border-transparent', 'text-on-surface-muted');
          } else {
            t.classList.remove('cli-tab-active');
            t.classList.add('border-transparent', 'text-on-surface-muted');
          }
        });
        renderScene(key);
      });
    });

    if (copyBtn) {
      copyBtn.addEventListener('click', function () {
        var scene = CLI_SCENES[activeCmd] || CLI_SCENES.doctor;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(scene.cmd).catch(function () {});
        }
        if (copyIcon) {
          if (copyBtn._copyTimer) clearTimeout(copyBtn._copyTimer);
          copyIcon.textContent = 'check';
          copyBtn._copyTimer = setTimeout(function () {
            copyIcon.textContent = 'content_copy';
            copyBtn._copyTimer = null;
          }, 1500);
        }
      });
    }
  }

  function setupModelSwitcher() {
    var rows = document.querySelectorAll('.model-row');
    var cmdEl = document.getElementById('model-switch-cmd');
    var resEl = document.getElementById('model-switch-result');
    if (!rows.length || !cmdEl || !resEl) return;

    rows.forEach(function (row) {
      row.addEventListener('click', function () {
        var alias = row.getAttribute('data-model-alias') || 'deepseek';
        var name = row.getAttribute('data-model-name') || alias;
        var provider = row.getAttribute('data-model-provider') || 'Adaption';
        var fallback = row.getAttribute('data-model-fallback') || 'OpenRouter';

        rows.forEach(function (r) {
          var isSel = r === row;
          var codeEl = r.querySelector('code');
          if (isSel) {
            r.classList.add('bg-surface-container-high', 'border-primary');
            r.classList.remove('bg-surface-container-low', 'border-outline');
            if (codeEl) { codeEl.classList.add('text-primary'); codeEl.classList.remove('text-on-surface-muted'); }
          } else {
            r.classList.remove('bg-surface-container-high', 'border-primary');
            r.classList.add('bg-surface-container-low', 'border-outline');
            if (codeEl) { codeEl.classList.remove('text-primary'); codeEl.classList.add('text-on-surface-muted'); }
          }
        });

        cmdEl.textContent = '/switch ' + alias;
        resEl.textContent = (currentLang === 'id' ? '✔ Aktif: ' : '✔ Active: ') + name + ' (' + provider + ') · Failover → ' + fallback;
      });
    });
  }

  function setupFaqAccordion() {
    var items = document.querySelectorAll('.faq-item');
    if (!items.length) return;
    items.forEach(function (item) {
      var trigger = item.querySelector('.faq-trigger');
      if (!trigger) return;
      trigger.addEventListener('click', function () {
        var isOpen = item.getAttribute('data-open') === 'true';
        var next = !isOpen;
        item.setAttribute('data-open', next ? 'true' : 'false');
        trigger.setAttribute('aria-expanded', next ? 'true' : 'false');
      });
    });
  }

  function setupPreviewLightbox() {
    var dialog = document.getElementById('preview-lightbox');
    var imgEl = document.getElementById('lightbox-img');
    var titleEl = document.getElementById('lightbox-title');
    var closeBtn = document.getElementById('lightbox-close');
    var triggers = document.querySelectorAll('.preview-trigger');
    if (!dialog || !imgEl || !triggers.length || typeof dialog.showModal !== 'function') return;

    var ALLOWED_PREVIEWS = {
      '/images/screenshot-wa.png': '/images/screenshot-wa.png',
      '/images/screenshot-tele.png': '/images/screenshot-tele.png',
      '/images/screenshot-discord.png': '/images/screenshot-discord.png',
      '/images/screenshot-slack.png': '/images/screenshot-slack.png'
    };

    triggers.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var rawSrc = btn.getAttribute('data-preview-src') || '';
        var safeSrc = Object.prototype.hasOwnProperty.call(ALLOWED_PREVIEWS, rawSrc) ? ALLOWED_PREVIEWS[rawSrc] : '';
        if (!safeSrc) return;
        var title = btn.getAttribute('data-preview-title') || 'Preview';
        var innerImg = btn.querySelector('img');
        imgEl.setAttribute('src', safeSrc);
        imgEl.alt = innerImg ? innerImg.alt : title;
        if (titleEl) titleEl.textContent = title;
        dialog.showModal();
      });
    });

    if (closeBtn) {
      closeBtn.addEventListener('click', function () { dialog.close(); });
    }
    dialog.addEventListener('click', function (e) {
      if (e.target === dialog) dialog.close();
    });
  }

  function setupRevealAnimations() {
    var nodes = document.querySelectorAll('.reveal');
    if (!nodes.length) return;
    var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced || typeof IntersectionObserver !== 'function') {
      nodes.forEach(function (el) { el.classList.add('is-visible'); });
      return;
    }
    document.documentElement.classList.add('js-ready');
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -32px 0px' });
    nodes.forEach(function (el) { io.observe(el); });
  }

  cacheEnglishDefaults();
  setupTheme();
  setupCookies();
  setupInstallTabs();
  setupCliPlayground();
  setupStepCopyButtons();
  setupInlineDemo();
  setupAesToggle();
  setupVoicePreview();
  setupModelSwitcher();
  setupFaqAccordion();
  setupPreviewLightbox();
  setupGithubStars();
  setupRevealAnimations();

  var savedLang = null;
  try { savedLang = localStorage.getItem(LANG_KEY); } catch (e) {}
  if (savedLang === 'id') {
    applyLang('id');
  } else {
    applyLang('en');
  }

  document.querySelectorAll('.lang-btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var nextLang = btn.getAttribute('data-lang-btn') || 'en';
      applyLang(nextLang);
      try { localStorage.setItem(LANG_KEY, nextLang); } catch (e) {}
    });
  });
})();
