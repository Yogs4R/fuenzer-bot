<p align="center">
  <img src="assets/images/banner.png" alt="Fuenzer Bot Banner" width="70%" />
</p>

<h1 align="center">Fuenzer Bot</h1>

<p align="center">
  <b>Asisten Produktivitas Pribadi Otonom Multi-Platform (Omni-Channel)</b><br>
  Berjalan bersamaan di WhatsApp, Telegram, Discord & Slack · Ditenagai Node.js, Supabase, dan Serverless AI
</p>

<p align="center">
  <a href="https://github.com/Yogs4R/fuenzer-bot/releases"><img src="https://img.shields.io/github/v/release/Yogs4R/fuenzer-bot?style=flat-square&color=blue" alt="Release" /></a>
  <a href="https://github.com/Yogs4R/fuenzer-bot/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/Yogs4R/fuenzer-bot/ci.yml?style=flat-square&label=CI" alt="CI Status" /></a>
  <img src="https://img.shields.io/badge/Node.js-22-339933?style=flat-square&logo=nodedotjs&logoColor=white" alt="Node.js" />
  <img src="https://img.shields.io/badge/WhatsApp-Baileys-25D366?style=flat-square&logo=whatsapp&logoColor=white" alt="WhatsApp" />
  <img src="https://img.shields.io/badge/Telegram-Telegraf-2CA5E0?style=flat-square&logo=telegram&logoColor=white" alt="Telegram" />
  <img src="https://img.shields.io/badge/Discord-discord.js-5865F2?style=flat-square&logo=discord&logoColor=white" alt="Discord" />
  <img src="https://img.shields.io/badge/Slack-Bolt-4A154B?style=flat-square&logo=slack&logoColor=white" alt="Slack" />
  <img src="https://img.shields.io/badge/Database-Supabase-3ECF8E?style=flat-square&logo=supabase&logoColor=white" alt="Supabase" />
  <img src="https://img.shields.io/badge/License-MIT-yellow?style=flat-square" alt="License" />
</p>

<p align="center">
  <a href="#apa-itu-fuenzer-bot">Tentang</a> •
  <a href="#preview">Preview</a> •
  <a href="#features">Fitur</a> •
  <a href="#arsitektur-keamanan--holiday-hacks">Keamanan</a> •
  <a href="#tabel-referensi-command">Daftar Perintah</a> •
  <a href="#installation">Instalasi</a> •
  <a href="docs/ARCHITECTURE.md">Arsitektur</a> •
  <a href="docs/CICD.md">CI/CD</a> •
  <a href="docs/PRD.md">PRD</a>
</p>

<h4 align="center">
  <a href="README.md">English</a> | <a href="README.id.md">Bahasa Indonesia</a>
</h4>

<p align="center">
  <a href="https://ko-fi.com/fuenzer" target="_blank" rel="noopener noreferrer">
    <img src="https://ko-fi.com/img/githubbutton_sm.svg" alt="Dukung via Ko-fi" />
  </a>
  &nbsp;&nbsp;
  <a href="https://saweria.co/fuenzer" target="_blank" rel="noopener noreferrer">
    <img src="https://img.shields.io/badge/Saweria-Dukung%20Fuenzer%20Bot-FF6B00?style=for-the-badge&logo=buymeacoffee&logoColor=white" alt="Dukung via Saweria" />
  </a>
</p>

---

## Apa itu Fuenzer Bot?

**Fuenzer Bot** adalah asisten virtual mandiri dengan ketersediaan tinggi (*high-availability*) yang dirancang untuk meningkatkan produktivitas harian Anda dengan memadukan pencatatan keuangan, penalaran AI multi-modal, pengolahan dokumen, dan pemantauan server langsung dari aplikasi chat sehari-hari (WhatsApp, Telegram, Discord & Slack) tanpa perlu berganti-ganti aplikasi.

* **🔄 Arsitektur Omni-Channel:** Beroperasi secara bersamaan di WhatsApp (via Baileys), Telegram (via Telegraf), Discord (via discord.js), dan Slack (via Bolt Socket Mode).
* **🌐 Dukungan Bilingual & Internasionalisasi:** Default Bahasa Inggris (`en`) untuk evaluasi global dengan dukungan penuh Bahasa Indonesia (`id`) via `/lang [en|id]` dan alias perintah dwibahasa 1-ke-1.
* **🦥 Automated Morning Briefings (Gemma & ElevenLabs):** Menampung tumpukan pesan grup yang ramai secara pasif dan mengirimkan ringkasan eksekutif via Google Gemma serta Voice Note santai ElevenLabs setiap pagi.
* **🧠 Conversational AI Agent Harness:** Ngobrol santai secara natural tanpa mengetik slash command; bot otomatis mencatat keuangan, cek cuaca, pasang pengingat, jadwal sholat, hingga riset buku via pemanggilan tools.
* **🌐 Agen Cloud Browser Mandiri (Browserbase):** Akses, jelajahi, dan lewati proteksi anti-bot di website mana saja via `/jelajah <url>` untuk mengambil screenshot visual penuh dan mengekstrak cuplikan teks langsung ke ruang chat.
* **🔒 Privasi Terjaga dengan Enkripsi AES-256-GCM:** Semua percakapan grup yang ditampung dienkripsi sebelum disimpan ke database dengan format `iv:authTag:ciphertext` serta pembersihan otomatis (*retention purge*) 24 jam.
* **💰 Pencatatan Keuangan Praktis:** Catat pemasukan/pengeluaran secara instan via chat, cek saldo real-time, dan hasilkan grafik visual bulanan.
* **🛠 Utilitas Serbaguna (Swiss Army Knife):** Buat stiker WebP, hapus latar belakang foto, kompres/gabungkan PDF, serta pantau kesehatan server cloud VM Anda.
* **🛡 Guardrail Agen (Holiday Hacks):** Paket kebijakan Swytchcode yang dapat dipakai ulang, persetujuan manusia, peringatan keamanan Gmail, dan log audit append-only — siap untuk Track 1 dan Track 2, dengan Adaption sebagai otak harness.

---

## Preview

<p align="center">
  <img src="assets/images/screenshot-wa.png" alt="WhatsApp Bot Screenshot" width="23%" />
  &nbsp;
  <img src="assets/images/screenshot-tele.png" alt="Telegram Bot Screenshot" width="23%" />
  &nbsp;
  <img src="assets/images/screenshot-discord.png" alt="Discord Bot Screenshot" width="23%" />
  &nbsp;
  <img src="assets/images/screenshot-slack.png" alt="Slack Bot Screenshot" width="23%" />
</p>
<p align="center">
  <i>Antarmuka omnichannel yang mulus di WhatsApp, Telegram, Discord, dan Slack.</i>
</p>
<p align="center">
  <img src="assets/images/screenshot-landing.png" alt="Halaman landing Fuenzer Bot" width="70%" />
</p>
<p align="center">
  <i>Halaman landing publik di <a href="https://bot.fuenzer.web.id">bot.fuenzer.web.id</a>.</i>
</p>

---

## Index

- [Apa itu Fuenzer Bot?](#apa-itu-fuenzer-bot)
- [Preview](#preview)
- [Features](#features)
- [Arsitektur keamanan & Holiday Hacks](#arsitektur-keamanan--holiday-hacks)
  - [Yang Kami Pelajari](#yang-kami-pelajari)
- [Tabel Referensi Command](#tabel-referensi-command)
  - [Tabel Command Admin](#tabel-command-admin)
- [Installation](#installation)
  - [Daftar Command CLI](#daftar-command-cli)
- [Configuration](#configuration)
  - [Database (Supabase)](#database-supabase)
- [CI/CD dan Auto Release](#cicd-dan-auto-release)
- [Tutorial Integrasi Google Sheets (Customer Service)](#tutorial-integrasi-google-sheets-customer-service)

## Features

### 🔄 Multi-Platform Integration
Berjalan ganda secara independen namun terintegrasi penuh:
- **WhatsApp Bot** (powered by Baileys)
- **Telegram Bot** (powered by Telegraf)
- **Discord Bot** (powered by discord.js dengan Gateway intents dan dukungan Guild/DM)
- **Slack Bot** (powered by Slack Bolt for JavaScript dengan Socket Mode dan app mentions)

**Menu command "/".** Command yang muncul saat orang mengetik `/` berasal dari satu daftar, `src/commands/catalog.js`:
- **Telegram:** bot mengatur menunya sendiri saat start (command yang jalan tanpa input; command admin hanya di chat admin; bahasa Inggris dan Indonesia). Pengaturan di BotFather akan tertimpa. `fuenzer-bot menus telegram --admin` mencetak daftarnya kalau Anda butuh.
- **Discord:** bot mendaftarkan slash command saat start. Command admin hanya tampil untuk admin server (bot tetap mengecek `ADMIN_DISCORD_IDS`).
- **Slack:** slash command ada di pengaturan app Slack. Jalankan `fuenzer-bot menus slack`, lalu di [api.slack.com/apps](https://api.slack.com/apps) → app Anda → **App Manifest**, taruh daftar `slash_commands` hasil cetakan di bawah `features`, simpan, lalu reinstall app saat Slack meminta. Slack sudah punya `/me`, `/remind`, `/feedback` dan `/browse`, jadi di sana namanya `/aboutme`, `/reminder`, `/suggestion` dan `/webpage`.

Command yang diketik (`/saldo`, `/catat`, …) tetap jalan di semua platform, ada di menu atau tidak.

### 🌐 Dukungan Dwibahasa (Bilingual & i18n)
Internasionalisasi penuh untuk kenyamanan pengguna lokal maupun internasional:
- **Default Bahasa Inggris (`en`)**: Siap untuk pengguna internasional dan komunitas global.
- **Pilihan Bahasa Indonesia (`id`)**: Ganti preferensi bahasa dengan mudah kapan saja via `/lang en` atau `/lang id` (atau `/bahasa id`).
- **Alias Command 1-ke-1**: Jalankan setiap perintah dalam bahasa Inggris maupun bahasa Indonesia (contoh: `/balance` ↔ `/saldo`, `/record` ↔ `/catat`, `/weather` ↔ `/cuaca`, `/remind` ↔ `/ingatkan`).
- **Tolerant Caching & Fallback**: Preferensi bahasa disimpan dalam cache in-memory dan disinkronkan ke Supabase PostgreSQL tanpa risiko crash saat koneksi offline.

### 🔒 Privasi Data & Enkripsi Field-Level (AES-256-GCM)
Keamanan privasi percakapan tingkat tinggi yang dirancang tanpa kompromi:
- **AES-256-GCM at Rest**: Semua pesan grup yang disimpan ke tabel `chat_buffer` (teks pesan, nama pengirim, nama grup) dienkripsi di sisi aplikasi menggunakan AES-256-GCM dalam format `iv:authTag:ciphertext`.
- **Verifikasi Integritas Data (AEAD)**: Setiap payload dilengkapi authentication tag 16-byte untuk menolak data yang dimanipulasi atau korup.
- **Fail-Closed Security**: Ingestion mewajibkan adanya `ENCRYPTION_KEY`; jika kunci tidak disetel, penampungan pesan grup akan berhenti secara aman agar tidak menyimpan pesan dalam bentuk plaintext.
- **Retensi Efemeral 24 Jam**: Pesan grup yang telah diringkas memiliki batas simpan 24 jam sebelum dihapus permanen secara otomatis, dan pesan pasif yang belum diringkas akan dibersihkan setelah 7 hari.

### 🦥 Briefing Pagi Otomatis & Ringkasan Chat (Google Gemma & ElevenLabs)
Asisten "pelan tapi pasti" yang membacakan ketinggalan obrolan untuk Anda:
- **Google Gemma 4 (`google/gemma-4-26b-a4b-it`)**: Membaca tumpukan percakapan grup yang panjang tanpa perlu repot membaca ratusan pesan yang belum terbaca secara manual.
- **Tiga Bagian Terstruktur (Sloth Briefing)**:
  1. 🦥 **Sloth TL;DR**: Ringkasan eksekutif 2–3 kalimat yang menangkap poin utama dan sentimen percakapan grup.
  2. 🎯 **Key Action Items & Mentions**: Poin tindakan, tugas penting, keputusan, batas waktu, dan mention/pertanyaan.
  3. 📊 **Chatter & Noise Statistics**: Penilaian volume obrolan dan rasio informasi penting terhadap distraksi/bising.
- **🎙️ Audio Briefing Native (ElevenLabs)**: Secara otomatis menyintesis ringkasan eksekutif Sloth TL;DR menjadi pesan suara yang tenang dan jernih (suara default: Rachel `21m00Tcm4TlvDq8ikWAM`) serta mengirimkannya sebagai voice note native (bubble PTT WhatsApp / Voice Note Telegram) bersamaan dengan teks rangkuman.
- **Pengiriman Pagi Terjadwal Otomatis**: Mengirimkan briefing pagi terjadwal (default pukul `08:00`) langsung ke pesan pribadi (DM) pengguna via WhatsApp atau Telegram.
- **Antarmuka Perintah Dwibahasa Penuh**:
  - `/summarize on` / `/ringkas on` : Mengaktifkan jadwal briefing pagi otomatis.
  - `/summarize off` / `/ringkas off` : Menonaktifkan jadwal briefing harian.
  - `/summarize schedule <HH:mm>` / `/ringkas jadwal <HH:mm>` : Menyesuaikan jam pengiriman briefing (contoh `/summarize schedule 07:30`).
  - `/summarize voice [on|off]` / `/ringkas voice [on|off]` : Mengaktifkan/menonaktifkan lampiran pesan suara ElevenLabs.
  - `/summarize now` / `/ringkas sekarang` : Meringkas tumpukan pesan aktif saat ini secara instan langsung di chat.
  - `/summarize status` / `/ringkas status` : Cek status jadwal aktif, status pesan suara, antrean buffer, dan model AI yang digunakan.

### 🤖 AI Assistant
Asisten cerdas tingkat lanjut yang ditenagai oleh model bahasa besar (LLM) melalui dua provider: **OpenRouter** dan **Adaption** (model open-weight yang di-hosting: DeepSeek V4.1 Flash, GLM 5.3 Flash, SEA-LION). Siap menjawab pertanyaan teknis, diskusi, dan coding.
- **Dua provider**: OpenRouter tetap default untuk chat; dengan key Adaption, DeepSeek di Adaption menjadi otak AI Harness (tool calling). Jika satu provider gagal, bot mencoba sekali di provider lain (`AI_FALLBACK`). `/model_info` dan `/switch` hanya menampilkan model yang provider-nya punya key.
- Dukungan **Multimodal** (mampu membaca file Gambar, dan mengekstrak isi Dokumen teks).
- **AI Agent Harness (Natural Language Tool Calling)**: Selain perintah slash manual, pengguna dapat berbicara secara santai dalam bahasa Indonesia atau Inggris untuk mencatat pengeluaran (*"Bro, catat 35rb buat beli kopi dan cek cuaca Bandung"*), pasang pengingat (*"Ingatkan 1 jam lagi untuk kirim laporan"*), cek jadwal sholat, atau cari buku referensi. Harness secara otomatis memetakan maksud pengguna ke tools domain terkait dengan konfirmasi bernada santai.
- Fitur **Penerjemah Bahasa** cepat menggunakan command `/translate`.
- Dukungan multi-model dengan command pergantian model per pengguna.
- Metadata penggunaan model di balasan (token usage dan label RPM).
- Mendukung jawaban multi-bahasa dengan menyesuaikan bahasa input pengguna.
- Mendukung alias perintah dwibahasa penuh dan respons output yang terlokalisasi di seluruh modul.

### 🔌 Integrasi Aplikasi (Swytchcode)
Bertindak di aplikasi sungguhan langsung dari chat: *"buat issue GitHub di Yogs4R/fuenzer-bot: tombol login rusak di mobile"*, *"tampilkan issue saya yang masih open"*, *"tambah halaman Notion..."*.
- **Tool dipilih pemilik**: pemilik bot mengaktifkan aplikasi dan tool lewat wizard atau `fuenzer-bot integrations add github`; bot tidak pernah mengaktifkan apa pun sendiri.
- **Login privat**: `/hubungkan github` mengirim link login Swytchcode sekali pakai (lewat DM jika diminta di grup) dengan tombol *Sudah login* (WhatsApp: balas *sudah*). Bot tidak pernah melihat password atau token aplikasi. Jika nama cocok dengan beberapa aplikasi (`cal`: Cal.com atau Google Calendar), bot bertanya maksudnya yang mana.
- **`/integrasi`** menampilkan aplikasi aktif, yang sudah terhubung lebih dulu, 10 per halaman dengan tombol ◀ ▶ (WhatsApp: `/integrasi 2`).
- **Konfirmasi sebelum menulis**: aksi baca langsung jalan; aksi yang membuat, mengubah, atau menghapus meminta konfirmasi dulu, dengan tombol ✅ Jalankan / ❌ Batal di Telegram, Discord, dan Slack, atau balasan *ya/batal* di WhatsApp. Hanya peminta yang bisa menjawab; permintaan kedaluwarsa setelah 5 menit.
- **Mode akses**: `admin` (default, admin memakai akun milik pemilik) atau `users` (setiap orang menghubungkan aplikasinya sendiri, dengan batas jumlah pengguna dan batas harian).
- Hasil yang diminta di grup dikirim ke DM peminta.
- **Aplikasi yang didukung**: aplikasi apa pun yang punya login (OAuth) di [katalog Swytchcode](https://swytchcode.com/apis), misalnya GitHub, Notion, Gmail, Google Calendar, Google Drive, Google Sheets, Google Meet, Google Analytics, Google BigQuery, YouTube, Slack, Jira, Basecamp, Sentry, PagerDuty, Netlify, Cal.com, Zoom, HubSpot, Salesforce, LinkedIn, X, Instagram, Threads, dan Reddit (47 dari sekitar 420 aplikasi per Desember 2026). Aplikasi yang login dengan API key (Stripe, Airtable) tidak bisa dihubungkan dari chat, karena itu berarti mengetik rahasia di chat; aplikasi tanpa login terkelola (Todoist, Asana, Google Cloud, …) perlu disiapkan sekali dulu di workspace Swytchcode. `fuenzer-bot integrations add "<Nama App>"` memberi peringatan untuk keduanya.

## Arsitektur keamanan & Holiday Hacks

Fuenzer Bot disiapkan untuk **Holiday Hacks (Open Source for AI)** di kedua track Swytchcode, dan memakai **Adaption Labs** sebagai otak AI Harness jika `ADAPTION_API_KEY` diisi (OpenRouter tetap provider chat default, dengan fallback sekali).

### Adaption Labs
- Model open-weight yang di-hosting (`deepseek`, `glm`, `sealion`, `sealion-plus`) memakai pabrik klien yang sama dengan OpenRouter (`src/lib/aiClients.js`).
- Jika key Adaption ada, DeepSeek di Adaption menggerakkan tool calling harness; `/model_info` dan `/switch` hanya menampilkan model yang provider-nya punya key.
- Detail: bagian [AI Assistant](#-ai-assistant) dan `docs/PLANNING.md` §13.

### Track 1 — Break the agent: policies and human approval
Penegakan ada di kode (`src/services/securityPolicyService.js`), bukan di prompt LLM.

- **Paket kebijakan yang dapat dipakai ulang:** [`policies/default-policy.json`](policies/default-policy.json) dan [`policies/README.md`](policies/README.md) ikut dalam paket npm dan image Docker. Paket ini memblokir pola tool destruktif (`delete_all`, `bulk_delete`, `purge`, `wipe`, …), daftar vendor yang diizinkan/diblokir, batas laju per menit, batas belanja per panggilan dan total harian, serta pola prompt-injection pada payload tulis.
- **Alur persetujuan HITL:** baca (`GET`/`HEAD`) langsung jalan; metode HTTP lain melalui `approvalService` (hanya peminta, sekali pakai, TTL 5 menit). Telegram, Discord, dan Slack menampilkan ✅ Jalankan / ❌ Batal; WhatsApp meminta *ya/batal*. Prompt persetujuan selalu menampilkan metode HTTP mentah, id tool kanonik, dan jumlah yang terdeteksi.
- **Peringatan keamanan Gmail:** isi `SECURITY_ALERT_EMAIL` untuk menerima peringatan Gmail Swytchcode (`gmail.user.send.create1`) saat aturan kebijakan atau persetujuan terpicu. Peringatan dikirim dari kode, bukan oleh model, dan di-deduplikasi per aturan agar penyerang tidak membanjiri kotak masuk.
- **Log audit append-only:** setiap peristiwa yang diblokir atau mencurigakan ditambahkan ke `<data dir>/security-audit.jsonl`. Tidak ada tool LLM yang dapat mematikan peringatan atau menghapus log.
- **Override:** `SECURITY_POLICY_FILE=/path/to/policy.json`. Jika paket default tidak dapat dibaca, bot memakai salinan bawaan dari aturan yang sama. File kustom yang tidak terbaca **gagal tertutup** (setiap tool integrasi ditolak).

### Track 2 — Can You Trust Your Agent?
Track 2 menanyakan apakah seseorang dapat mempercayakan akun sungguhan kepada agen. Tumpukan yang sama menjawabnya:

- Allowlist tool yang diaktifkan pemilik (`tooling.json`); tenant diambil dari pengirim, tidak pernah dari teks pesan.
- Persetujuan HITL terikat pengirim, sekali pakai, yang mengunci payload persis.
- Batas Swytchcode per pengguna dan harian (`SWYTCHCODE_MAX_USERS`, `SWYTCHCODE_USER_DAILY_LIMIT`).
- Deteksi *poisoned inbox* pada hasil baca yang tidak tepercaya, plus paket kebijakan di atas.

Siapa pun dapat menjalankan suite serangan offline (tanpa API key, tanpa jaringan):

```bash
node --test tests/config/agentAttacks.test.js
node --test tests/config/securityPolicy.test.js
```

Suite ini mencakup spoofing persetujuan, replay persetujuan, belanja terpecah (*death by a thousand cuts*), `delete_all`, konten inbox beracun, pembanjiran peringatan / ketahanan log audit, pemaketan `policies/`, dan pemuatan kebijakan yang fail-safe.

<p align="center">
  <img src="assets/images/screenshot-attacks.png" alt="Output suite tes serangan dan kebijakan" width="80%" />
</p>
<p align="center">
  <i>Suite serangan dan pemaketan kebijakan offline: 12/12 lulus.</i>
</p>

### Yang Kami Pelajari

**Yang berhasil**
- Pemeriksaan kebijakan *sebelum* eksekusi Swytchcode, terpisah dari model, menghentikan panggilan destruktif dan melebihi anggaran bahkan ketika prompt meminta agen mengabaikan aturannya.
- Persetujuan hanya-peminta dan sekali pakai menahan pengguna kedua yang mencoba mengonfirmasi tulis milik orang lain, serta menahan replay id persetujuan yang sudah dipakai.
- Belanja harian kumulatif (`security-spend.json`) menangkap transaksi terpecah yang masing-masing masih di bawah batas per panggilan.
- Log audit dan pengirim Gmail tidak masuk daftar tool LLM, sehingga agen tidak dapat membungkam alarm.

**Celah yang tertangkap saat pengujian**
- **Paket gagal terbuka:** `policies/` tidak masuk `files` di `package.json` dan tidak disalin di `Dockerfile`. `npm pack`, `install.sh` (instal npm), dan image Docker terkirim tanpa `default-policy.json`. `loadPolicy()` lalu mengembalikan `{}`, sehingga `delete_all` dan batas belanja tidak ditegakkan. **Perbaikan:** kirim `policies/` di npm dan Docker, pakai salinan bawaan paket default jika file tidak terbaca, dan gagal tertutup jika `SECURITY_POLICY_FILE` kustom tidak terbaca. Tes sekarang memastikan paket dipublikasikan dan tetap ditegakkan.
- Regex prompt-injection adalah garis pertahanan pertama; itu tidak menggantikan allowlist, persetujuan, atau batas jumlah.
- Pengiriman Gmail langsung masih bergantung pada tenant Gmail Swytchcode yang terhubung (`SECURITY_ALERT_TENANT`); tanpanya, peristiwa tetap ditulis ke `security-audit.jsonl`.

**Pengerasan berikutnya**
- Allowlist terstruktur per argumen tool (bukan hanya id tool / vendor).
- File log audit yang ditandatangani atau dirantai hash.
- Isolasi konten tidak tepercaya yang lebih kuat untuk baca email/HTML sebelum masuk kembali ke harness.
- Demo terekam serangan → blokir → peringatan Gmail di bot live (write-up Track 1).

### 🌐 Agen Cloud Browser (Browserbase Automation)
Agen otomasi browser cloud mandiri yang dipanggil via command `/jelajah <url>` (ID) atau `/browse <url>` (EN):
- **Eksekusi Remote di Cloud**: Berjalan di lingkungan container Browserbase yang terisolasi via Playwright CDP (`connectOverCDP`), tanpa memerlukan binary Chromium lokal di server VM Anda.
- **Bypass Proteksi Anti-Bot & CAPTCHA**: Otomatis mengatasi proteksi Cloudflare/antibot (`solveCaptchas: true` dan `blockAds: true`) saat membuka situs dinamis yang kompleks.
- **Tangkapan Layar Resolusi Tinggi**: Mengirimkan file gambar JPEG langsung ke obrolan WhatsApp atau Telegram Anda.
- **Ekstraksi Cuplikan Teks**: Menampilkan ringkasan teks bersih langsung dari DOM halaman web tujuan.
- **Inspeksi Sesi Langsung (Debugger)**: Menghasilkan link sesi live (`debuggerFullscreenUrl`) agar Anda dapat melihat rekaman interaksi web secara real-time.

### 📚 Research Tools
Fitur riset referensi berbasis beberapa API publik (tanpa API key):
- Rekomendasi buku dari Open Library, pencarian jurnal dari Crossref, dan pencarian artikel ilmiah dari OpenAlex.
- Pencarian jurnal juga bisa digunakan untuk mencari referensi artikel berdasarkan topik.
- Menampilkan judul, penulis, tahun, dan link sumber (DOI/PDF open access jika tersedia).
- Fallback pesan lebih jelas saat timeout/down/network error sesuai provider.

### ⬇️ Downloader Tools
Kumpulan command downloader media dan audio:
- Mendukung unduhan media dari Instagram, Twitter/X, YouTube, dan TikTok.
- Mendukung unduhan audio dari YouTube dan YouTube Music.
- Tersedia utilitas pemendek URL via is.gd.

### 💰 Finance Management
Pencatatan keuangan interaktif langsung dari dalam chat:
- Cek saldo terkini
- Pencatatan pemasukan dan pengeluaran dinamis
- Laporan visual dalam bentuk grafik (chart)
- Riwayat transaksi berhalaman dengan tombol kendali
- Kemampuan hapus (dengan konfirmasi) dan edit transaksi

### 🗂️ Media and File Converter
Layanan konversi file dan media tangguh dengan dukungan batch:
- Konversi gambar, kompres, rotasi, resize, hapus background, hingga tangkapan layar web (screenshot).
- Operasi dokumen PDF: Word/Docx ke PDF, compress PDF, rotasi, ekstrak halaman, hingga menggabungkan (merge) berbagai file PDF menjadi satu dokumen.
- Generator stiker untuk input gambar WhatsApp dan Telegram.

### 🖥️ System and Server Monitoring
Infrastruktur backend yang andal dengan dukungan monitoring:
- Pemantauan metrik perangkat keras (CPU, RAM, dan Uptime).
- Pemantauan uptime website reguler.
- Command Usage Tracker untuk melaporkan statistik top tier pengguna dan perintah terpopuler.
- Pusat command admin untuk monitor, statistik command/AI, dan broadcast.
- Cron job monitor akan mengirim notifikasi hanya jika ada website yang down.

### 🛠️ Daily Utilities
Layanan pendamping yang bermanfaat:
- Reminder & Cronjob (Pengingat harian/sekali jalan dengan opsi loop)
- Pemeriksa jadwal sholat per kota
- Pemeriksa kondisi cuaca per kota teraktual
- Modul *About Me* portfolio kreator
- Modul donasi dengan pengiriman QR Ko-fi dan Saweria di chat.

### 🆘 Customer Service & Feedback
Sistem tiket sederhana untuk menerima pertanyaan dan masukan pengguna:
- Meneruskan pertanyaan (`/ask`) dan masukan (`/feedback`) langsung ke Google Sheets.
- Analisis sentimen otomatis di Spreadsheet (Positif, Negatif, Netral).
- Balas pertanyaan user langsung dari bot menggunakan command `/answer` (khusus Admin).

---

## Tabel Referensi Command

### 1. Perintah Bahasa Inggris (`en` - Default)

| Command | Deskripsi | Library yang Digunakan | Contoh Penggunaan |
|---|---|---|---|
| `/start` | Mulai bot dan tampilkan menu cepat | Baileys, Telegraf | `/start` |
| `/info` | Tampilkan kategori command dan panduan bot | Baileys, Telegraf | `/info` |
| `/lang`, `/language` | Cek atau ubah bahasa antarmuka bot (`en` atau `id`) | languageService, Supabase | `/lang en`, `/lang id` |
| `/ping` | Cek status online bot dan metrik resource sistem | Node.js os module | `/ping` |
| `/balance` | Tampilkan ringkasan saldo keuangan terbaru | financeService, Supabase | `/balance` |
| `/record`, `/expense` | Catat transaksi pengeluaran | financeService, Supabase | `/record 25000 lunch` |
| `/income` | Catat transaksi pemasukan | financeService, Supabase | `/income 150000 freelance` |
| `/chart` | Buat laporan keuangan visual grafik | financeService, QuickChart | `/chart` |
| `/history` | Tampilkan riwayat transaksi berhalaman | financeService, Supabase | `/history 2` |
| `/edit` | Ubah transaksi berdasarkan ID | financeService, Supabase | `/edit 123e4567 30000 dinner` |
| `/delete` | Hapus transaksi dengan konfirmasi ID | financeService, Supabase | `/delete 123e4567` |
| `/weather` | Tampilkan prakiraan cuaca kota | weatherService, OpenWeather | `/weather bandung` |
| `/prayer` | Tampilkan jadwal sholat harian kota | religionService, MyQuran API | `/prayer bandung` |
| `/remind` | Pasang pengingat waktu | reminderService, node-cron, Supabase | `/remind add 15m Laundry` |
| `/about`, `/me` | Tampilkan profil pembuat bot | aboutService | `/about` |
| `/book` | Cari referensi buku | Open Library API, axios | `/book clean code` |
| `/journal` | Cari referensi jurnal ilmiah | Crossref API, axios | `/journal machine learning` |
| `/article` | Cari referensi artikel ilmiah | OpenAlex API, axios | `/article deep learning` |
| `/translate` | Terjemahkan teks atau pesan | aiClient, OpenRouter | `/translate id Hello world` |
| `/model_info` | Tampilkan daftar model AI yang tersedia | OpenRouter, aiPreferenceService | `/model_info` |
| `/switch` | Ganti model AI aktif per pengguna | OpenRouter, aiPreferenceService | `/switch gemma4` |
| `/summarize` | Ringkasan chat AI & briefing pagi (`on`, `off`, `schedule <HH:mm>`, `voice on\|off`, `now`, `status`) | summarizeService, OpenRouter Gemma, ElevenLabs, node-cron | `/summarize on`, `/summarize voice on`, `/summarize now` |
| `/browse` | Agen cloud browser: jelajah web anti-bot, ambil screenshot, dan ekstrak teks | browserbaseService, Playwright Core, Browserbase CDP | `/browse github.com` |
| `/help` | Pusat bantuan dan layanan Customer Service | csService | `/help` |
| `/feedback` | Kirim feedback ke Google Sheets | csService, GAS | `/feedback great bot` |
| `/ask` | Kirim pertanyaan ke admin via CS | csService, GAS | `/ask how to donate?` |
| `/download` | Unduh media sosial (IG, TikTok, X, YT) | downloaderService | `/download https://...` |
| `/audio` | Ekstrak audio dari YouTube | downloaderService | `/audio https://...` |
| `/img` | Konversi, resize, rotasi, kompres gambar | converterService, Sharp | `/img to png` |
| `/removebg` | Hapus background gambar | converterService, remove.bg API | `/removebg` |
| `/screenshot`, `/ss` | Screenshot halaman website | converterService, html-to-image | `/ss https://example.com` |
| `/topdf` | Konversi dokumen/gambar ke PDF | converterService, CloudConvert | `/topdf` |
| `/pdf` | Kompres, rotasi, ekstrak, gabung PDF | converterService, CloudConvert, PDF tools | `/pdf compress` |
| `/sticker` | Ubah gambar atau video pendek jadi stiker | stickerService | `/sticker` (balas foto) |
| `/short`, `/shortlink` | Pendekkan link URL dengan is.gd | shortenerService, is.gd API | `/short https://github.com` |
| `/donate` | Tampilkan tautan donasi & QRIS | donateService | `/donate` |
| `/integrations [hal\|kata]` | Daftar aplikasi aktif beserta status koneksi Anda (10 per halaman) | swytchcodeService | `/integrations`, `/integrations git` |
| `/connect <app>` | Dapatkan link login privat untuk aplikasi | swytchcodeService | `/connect github` |
| `/disconnect <app>` | Putuskan aplikasi | swytchcodeService | `/disconnect github` |

### 2. Alias Perintah Bahasa Indonesia (`id` - Bahasa Indonesia)

| Command (ID) | Padanan English | Deskripsi | Contoh Penggunaan |
|---|---|---|---|
| `/bahasa` | `/lang` | Cek atau ubah bahasa antarmuka bot | `/bahasa id`, `/bahasa en` |
| `/saldo` | `/balance` | Tampilkan ringkasan saldo keuangan | `/saldo` |
| `/catat`, `/pengeluaran` | `/record`, `/expense` | Catat pengeluaran keuangan | `/catat 25000 makan siang` |
| `/pemasukan` | `/income` | Catat pemasukan keuangan | `/pemasukan 150000 freelance` |
| `/laporan_chart` | `/chart` | Tampilkan grafik keuangan | `/laporan_chart` |
| `/riwayat` | `/history` | Tampilkan riwayat transaksi | `/riwayat 2` |
| `/hapus` | `/delete` | Hapus transaksi berdasarkan ID | `/hapus 123e4567` |
| `/cuaca` | `/weather` | Cek prakiraan cuaca kota | `/cuaca jakarta` |
| `/sholat`, `/jadwalsholat` | `/prayer` | Cek jadwal sholat kota | `/sholat jakarta` |
| `/ingatkan` | `/remind` | Pasang pengingat waktu | `/ingatkan add 10m jemuran` |
| `/buku` | `/book` | Cari referensi buku | `/buku clean code` |
| `/jurnal` | `/journal` | Cari referensi jurnal ilmiah | `/jurnal machine learning` |
| `/artikel`, `/paper` | `/article`, `/paper` | Cari artikel ilmiah | `/artikel healthcare` |
| `/terjemah`, `/terjemahkan` | `/translate` | Terjemahkan teks atau pesan | `/terjemah en Selamat pagi` |
| `/model`, `/models` | `/model_info` | Tampilkan daftar model AI yang tersedia | `/model` |
| `/ringkas` | `/summarize` | Ringkas chat grup & briefing pagi otomatis | `/ringkas on`, `/ringkas sekarang`, `/ringkas jadwal 07:30`, `/ringkas voice on` |
| `/jelajah` | `/browse` | Buka web via browser cloud anti-bot, ambil screenshot, dan ekstrak teks | `/jelajah detik.com` |
| `/bantuan` | `/help` | Bantuan & CS | `/bantuan` |
| `/saran` | `/feedback` | Kirim feedback ke Google Sheets | `/saran bot mantap` |
| `/unduh` | `/download` | Unduh media sosial | `/unduh https://...` |
| `/suara` | `/audio` | Unduh audio YouTube | `/suara https://...` |
| `/shortlink`, `/pendekkan` | `/short` | Pendekkan link URL | `/shortlink https://...` |
| `/hapusbg` | `/removebg` | Hapus latar belakang gambar | `/hapusbg` |
| `/tosticker` | `/sticker` | Ubah media jadi stiker | `/tosticker` |
| `/integrasi` | `/integrations` | Daftar aplikasi terintegrasi | `/integrasi 2` |
| `/hubungkan` | `/connect` | Hubungkan aplikasi | `/hubungkan github` |
| `/putuskan` | `/disconnect` | Putuskan aplikasi | `/putuskan github` |

### Tabel Command Admin

| Command | Deskripsi | Library yang digunakan | Contoh penggunaan |
|---|---|---|---|
| /admin | Buka pusat command admin | auth util, modul admin | /admin |
| /monitor | Jalankan cek status website manual | monitorService | /monitor |
| /cmd_usage | Tampilkan statistik command terpopuler | modul admin, log service | /cmd_usage |
| /ai_usage | Tampilkan statistik penggunaan AI per model | modul admin, log service | /ai_usage |
| /broadcast | Kirim broadcast admin ke pengguna | modul admin, WhatsApp/Telegram clients | /broadcast maintenance malam ini |
| /answer | Balas pertanyaan user khusus admin | csService, admin modul | /answer 628123xxx pesan admin |
| /integrations users | Orang yang menghubungkan aplikasi (mode users) | swytchcodeService | /integrations users |
| /integrations remove | Putuskan aplikasi seseorang dan kosongkan slotnya | swytchcodeService | /integrations remove tg:12345 |

Di Telegram, `/admin` juga punya tombol Monitor, Broadcast, Cmd Usage, AI Usage dan Integrations (`/integrations users`).

---

## Installation

Kebutuhan: Linux (atau macOS untuk uji coba), Node.js 22.12 atau lebih baru, `git` dan `ffmpeg`. Installer akan memasang Node 22 jika belum ada. Siapkan juga nomor WhatsApp cadangan untuk bot, serta key dari layanan yang ingin dipakai (Supabase, OpenRouter, Telegram, …).

Pilih salah satu:

```bash
# 1. Installer (direkomendasikan): Node 22 bila perlu, PM2, fuenzer-bot, lalu wizard setup
curl -fsSL https://bot.fuenzer.web.id/install.sh | bash

# VM Ubuntu/Debian baru: sekaligus swap, git, ffmpeg, build tools dan aturan firewall (memakai sudo)
curl -fsSL https://bot.fuenzer.web.id/install.sh | bash -s -- --provision

# 2. npm
npm install -g fuenzer-bot && fuenzer-bot onboard

# 3. Coba tanpa install
npx fuenzer-bot

# 4. Docker (image siap pakai dari ghcr.io)
mkdir fuenzer-bot && cd fuenzer-bot && curl -fsSLO https://raw.githubusercontent.com/Yogs4R/fuenzer-bot/main/docker-compose.yml
docker compose pull
docker compose run --rm fuenzerbot onboard
docker compose up -d
```

Wizard `onboard` menanyakan nama pemilik, platform, key dan admin, mengecek setiap key ke layanannya, menautkan WhatsApp (kode QR atau kode pairing), menyiapkan database, lalu memasang service latar belakang (PM2 secara default, atau systemd). Untuk mengulang satu bagian saja: `fuenzer-bot onboard --section <nama>`.

Panduan server lengkap (lokasi data, update, Docker, memindahkan instalasi lama, troubleshooting) ada di [docs/DEPLOY.md](docs/DEPLOY.md) (bahasa Inggris).

### Daftar Command CLI

| Command | Fungsi |
| :--- | :--- |
| `fuenzer-bot onboard [--section x]` | Wizard setup |
| `fuenzer-bot doctor [--quick]` | Cek konfigurasi, key, sesi WhatsApp, ffmpeg, port dan database |
| `fuenzer-bot start` | Jalankan di foreground (yang dijalankan oleh service) |
| `fuenzer-bot status` | Versi, folder data, platform, status service |
| `fuenzer-bot logs [-f] [-n 100]` | Log service |
| `fuenzer-bot restart` / `stop` | Kendalikan service |
| `fuenzer-bot update [--hard]` | Update kode lalu restart |
| `fuenzer-bot service install [--pm2\|--systemd]` / `uninstall` | Service latar belakang |
| `fuenzer-bot wa login [--pairing] [--reset]` | Tautkan WhatsApp |
| `fuenzer-bot db migrate [--baseline] [--dry-run]` / `status` / `sql` | Skema database |
| `fuenzer-bot integrations list` / `add <app> [tools…] [--search w]` / `remove <app> [tools…]` | Aplikasi dan tool yang boleh dipakai bot (Swytchcode) |

## Configuration

Pengaturan disimpan di `~/.fuenzer-bot` (bisa diganti dengan `FUENZER_BOT_HOME`):

| Path | Isi |
| :--- | :--- |
| `.env` | Secret dan key (mode 600), ditulis oleh wizard |
| `config.json` | Platform, jenis service dan pengaturan lain |
| `auth/whatsapp/` | Sesi WhatsApp |
| `credentials/`, `temp/` | File service account, media sementara |

Sebaiknya gunakan wizard daripada mengedit `.env` secara manual. [`.env.example`](.env.example) berisi semua key yang dibaca bot, dikelompokkan seperti bagian wizard, beserta keterangan singkat. Beberapa yang penting:

- `BOT_OWNER_NAME`: nama Anda, dipakai asisten AI saat menyebut pemiliknya.
- `DEFAULT_LANGUAGE`: `en` (default) atau `id` untuk pengguna baru; tiap pengguna bisa mengganti dengan `/lang`.
- `ENCRYPTION_KEY`: key hex 64 karakter untuk mengenkripsi chat grup di database (AES-256-GCM). Wizard bisa membuatkannya, atau jalankan `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.
- `MONITOR_URLS`, `MONITOR_LABELS`, `MONITOR_CRON`, `MONITOR_TZ`: server monitor mengecek website ini (ditampilkan dengan nama dari `MONITOR_LABELS` sesuai urutan, atau nama domainnya) sesuai jadwal cron (default `0 6 * * *`, setiap hari 06:00; `*/5 * * * *` berarti tiap 5 menit) dalam zona waktu yang diatur (default: waktu server, misalnya `Asia/Jakarta`). Admin mendapat satu pesan saat website down, satu saat pulih, dan pengingat sekali sehari selama masih down.

- `ADAPTION_API_KEY`, `AI_PROVIDER`, `AI_DEFAULT_MODEL`, `AI_HARNESS_MODEL`, `AI_FALLBACK`: provider dan model AI (`fuenzer-bot onboard --section ai`).
- `SWYTCHCODE_TOKEN`, `SWYTCHCODE_ACCESS`, `SWYTCHCODE_MAX_USERS`, `SWYTCHCODE_USER_DAILY_LIMIT`: integrasi aplikasi (`fuenzer-bot onboard --section integrations`). Aktifkan aplikasi dan tool dengan `fuenzer-bot integrations add <app>` (menanyakan tool mana; `--search <kata>` menampilkan daftarnya), cek dengan `fuenzer-bot integrations list`. CLI Swytchcode ikut terpasang dari paket npm (binary statis untuk Linux x64/arm64 dan macOS); folder proyeknya `<data dir>/swytchcode`.
- `SECURITY_POLICY_FILE`, `SECURITY_ALERT_EMAIL`, `SECURITY_ALERT_TENANT`: override kebijakan opsional, penerima peringatan Gmail, dan tenant Swytchcode untuk mengirim peringatan itu. Peristiwa yang diblokir selalu ditambahkan ke `<data dir>/security-audit.jsonl`. Lihat [Arsitektur keamanan & Holiday Hacks](#arsitektur-keamanan--holiday-hacks).

### Database (Supabase)

Buat project Supabase, lalu berikan ke wizard URL project, secret key dan `DATABASE_URL` (Supabase → Connect → **Session pooler**). Wizard akan membuat tabelnya. Perubahan skema berikutnya diterapkan dengan:

```bash
fuenzer-bot db status     # migrasi mana yang sudah diterapkan
fuenzer-bot db migrate    # terapkan migrasi baru
fuenzer-bot db sql        # atau cetak SQL-nya untuk ditempel di SQL editor Supabase
```

`db migrate` menolak mengubah database yang tabelnya tidak terlihat seperti milik fuenzer-bot. Jika sebelumnya Anda membuat tabel secara manual, `fuenzer-bot db migrate --baseline` mencatatnya tanpa menjalankan SQL apa pun.

## CI/CD dan Auto Release

- **Setiap push** menjalankan [`ci.yml`](.github/workflows/ci.yml): penjaga file sensitif, pemindaian secret, cek sintaks, test (dengan PostgreSQL), smoke test CLI, cek installer dan build Docker.
- **Push ke `main`:** jika semua cek lolos, job `deploy` masuk ke server via SSH dan menjalankan `fuenzer-bot update --hard`, lalu memastikan bot berjalan.
- **Tag `v*.*.*`:** [`auto-release.yml`](.github/workflows/auto-release.yml) memublikasikan paket ke npm dan image Docker ke `ghcr.io/yogs4r/fuenzer-bot`, membuat GitHub Release dengan catatan dari prefix commit, dan meminta bot menyiarkan changelog ke admin lewat `POST /webhook-release`.

Secret, setup firewall dan troubleshooting: [docs/CICD.md](docs/CICD.md). Cara membuat rilis: [docs/RELEASING.md](docs/RELEASING.md) (bahasa Inggris).

---

## Tutorial Integrasi Google Sheets (Customer Service)

Fitur `/ask` dan `/feedback` membutuhkan URL Web App dari Google Apps Script (GAS) untuk menyimpan data ke spreadsheet secara langsung.

1. Buat Spreadsheet baru di [Google Sheets](https://sheets.google.com).
2. Buat header pada baris pertama (A1 - F1):
   `Timestamp` | `Type` | `User_ID` | `Message` | `Status` | `Customer Sentiment`
3. Buat tabel dan berikan nama "User Questions" atau apapun yang anda sukai.
4. Pada sel **F2** (Customer Sentiment), masukkan formula analisis otomatis berikut dan drag/tarik ke baris-baris bawahnya:
   ```excel
   =IF(ISBLANK(D2), "", IF(REGEXMATCH(LOWER(D2), "good|great|excellent|awesome|love|thanks|thank you|happy|bagus|keren|mantap|terima kasih|suka|puas"), "Positive", IF(REGEXMATCH(LOWER(D2), "bad|terrible|awful|hate|issue|problem|error|fail|angry|upset|worst|poor|jelek|buruk|masalah|rusak|gagal|kecewa"), "Negative", "Netral")))
   ```
5. Klik menu **Ekstensi > Apps Script**.
6. Hapus kode bawaan yang ada, lalu paste kode berikut:
   ```javascript
   function doPost(e) {
    try {
      const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("User Questions");
      
      // Jika sheet tidak ditemukan, hentikan proses untuk mencegah error
      if (!sheet) throw new Error("Tab 'User Questions' tidak ditemukan!");
      const data = JSON.parse(e.postData.contents);

      if (data.action === "UPDATE_STATUS") {
        const dataRange = sheet.getDataRange();
        const values = dataRange.getValues();
        
        // Cari dari urutan terbawah agar yang diupdate adalah pertanyaan TERBARU dari user tersebut
        for (let i = values.length - 1; i >= 1; i--) {
          // Kolom C (index 2) adalah User_ID, Kolom E (index 4) adalah Status
          if (values[i][2].toString() === data.userId.toString() && values[i][4] === "UNANSWERED") {
            sheet.getRange(i + 1, 5).setValue("ANSWERED"); // Mengubah sel di Kolom E
          }
        }
        return ContentService.createTextOutput(JSON.stringify({"status": "success", "message": "Status Updated"}))
          .setMimeType(ContentService.MimeType.JSON);
      }
      
      // Siapkan data untuk dimasukkan ke baris baru
      const rowData = [
        new Date(), 
        data.type,       // 'FEEDBACK' atau 'ASK'
        data.userId,     // Nomor WA/Tele pengguna
        data.message,    // Isi pesan
        'UNANSWERED'     // Status default
      ];
      
      sheet.appendRow(rowData);
      
      return ContentService.createTextOutput(JSON.stringify({"status": "success"}))
        .setMimeType(ContentService.MimeType.JSON);
    } catch (error) {
      return ContentService.createTextOutput(JSON.stringify({"status": "error", "message": error.toString()}))
        .setMimeType(ContentService.MimeType.JSON);
    }
   }
   ```
7. Klik **Terapkan (Deploy) > Deployment baru**.
8. Pilih jenis **Aplikasi Web (Web App)**. Set "Akses" ke **Siapa saja (Anyone)**.
9. Salin URL Web App yang dihasilkan (berakhiran `/exec`).
10. Di server, jalankan `fuenzer-bot onboard --section extras`, pilih **Google Apps Script** dan tempel URL-nya, lalu `fuenzer-bot restart`. (Disimpan sebagai `GAS_WEBAPP_URL` di `~/.fuenzer-bot/.env`.)

