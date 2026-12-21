<p align="center">
  <img src="assets/images/banner.png" alt="Fuenzer Bot Banner" width="70%" />
</p>

<h1 align="center">Fuenzer Bot</h1>

<p align="center">
  <b>The Autonomous Omni-Channel Personal Productivity Assistant</b><br>
  Runs concurrently on WhatsApp, Telegram, Discord & Slack · Powered by Node.js, Supabase, and Serverless AI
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
  <a href="#what-is-fuenzer-bot">About</a> •
  <a href="#preview">Preview</a> •
  <a href="#features">Features</a> •
  <a href="#security-architecture--holiday-hacks">Security</a> •
  <a href="#command-reference-table">Commands</a> •
  <a href="#installation">Installation</a> •
  <a href="docs/ARCHITECTURE.md">Architecture</a> •
  <a href="docs/CICD.md">CI/CD</a> •
  <a href="docs/PRD.md">PRD</a>
</p>

<h4 align="center">
  <a href="README.md">English</a> | <a href="README.id.md">Bahasa Indonesia</a>
</h4>

<p align="center">
  <a href="https://ko-fi.com/fuenzer" target="_blank" rel="noopener noreferrer">
    <img src="https://ko-fi.com/img/githubbutton_sm.svg" alt="Support via Ko-fi" />
  </a>
  &nbsp;&nbsp;
  <a href="https://saweria.co/fuenzer" target="_blank" rel="noopener noreferrer">
    <img src="https://img.shields.io/badge/Saweria-Dukung%20Fuenzer%20Bot-FF6B00?style=for-the-badge&logo=buymeacoffee&logoColor=white" alt="Support via Saweria" />
  </a>
</p>

---

## What is Fuenzer Bot?

**Fuenzer Bot** is a high-availability, standalone virtual assistant engineered to increase daily productivity by bringing financial management, multi-modal AI reasoning, document processing, and server monitoring directly into your everyday chat apps (WhatsApp, Telegram, Discord & Slack) with zero context switching.

* **🔄 Omni-Channel Architecture:** Operates simultaneously on WhatsApp (via Baileys), Telegram (via Telegraf), Discord (via discord.js), and Slack (via Bolt Socket Mode).
* **🌐 Bilingual & Internationalized:** Default English (`en`) for global evaluation with native Indonesian (`id`) support via `/lang [en|id]` and 1-to-1 bilingual command aliases.
* **🦥 Automated Morning Briefings (Gemma & ElevenLabs):** Passively buffers group chat clutter and delivers scheduled executive summaries via Google Gemma alongside soothing ElevenLabs audio voice note briefings.
* **🧠 Conversational AI Agent Harness:** Interact casually in natural language without typing slash commands; the bot automatically executes finance logging, weather lookups, reminders, prayer times, and book research via structured tool calling.
* **🌐 Dedicated Cloud Browsing Agent (Browserbase):** Inspect, navigate, and bypass anti-bot protections on remote web pages via `/browse <url>` to capture full viewport screenshots and extract clean text excerpts directly to your chat.
* **🔒 Privacy-First AES-256-GCM Encryption:** All buffered group messages and sender names are encrypted at rest with AES-256-GCM (`iv:authTag:ciphertext`) with an automated 24-hour retention purge.
* **💰 Frictionless Personal Finance:** Track income and expenses on-the-fly, inspect real-time balances, and render visual monthly charts.
* **🛠 Swiss Army Knife Utilities:** Generate/convert WebP stickers, remove image backgrounds, compress/merge PDFs, and monitor cloud VM server health.
* **🛡 Agent Guardrails (Holiday Hacks):** Reusable Swytchcode policy pack, human-in-the-loop approvals, Gmail security alerts, and an append-only audit log — ready for Track 1 and Track 2, with Adaption as the harness brain.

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
  <i>Seamless omnichannel interface across WhatsApp, Telegram, Discord, and Slack.</i>
</p>
<p align="center">
  <img src="assets/images/screenshot-landing.png" alt="Fuenzer Bot landing page" width="70%" />
</p>
<p align="center">
  <i>Public landing page at <a href="https://bot.fuenzer.web.id">bot.fuenzer.web.id</a>.</i>
</p>

---

## Index

- [What is Fuenzer Bot?](#what-is-fuenzer-bot)
- [Preview](#preview)
- [Features](#features)
- [Security architecture & Holiday Hacks](#security-architecture--holiday-hacks)
  - [What We Learned](#what-we-learned)
- [Command Reference Table](#command-reference-table)
  - [Admin Commands Table](#admin-commands-table)
- [Installation](#installation)
  - [Commands](#commands)
- [Configuration](#configuration)
  - [Database (Supabase)](#database-supabase)
- [CI/CD and Auto Release](#cicd-and-auto-release)
- [Google Sheets Integration Tutorial (Customer Service)](#google-sheets-integration-tutorial-customer-service)

## Features

### 🔄 Multi-Platform Integration
Runs simultaneously, independently but fully integrated:
- **WhatsApp Bot** (powered by Baileys)
- **Telegram Bot** (powered by Telegraf)
- **Discord Bot** (powered by discord.js with Gateway intents and Guild/DM support)
- **Slack Bot** (powered by Slack Bolt for JavaScript with Socket Mode and app mentions)

**The "/" command menu.** The commands people see when they type `/` come from one list, `src/commands/catalog.js`:
- **Telegram:** the bot sets its menu itself at start (commands that run without input; admin commands only in admin chats; English and Indonesian). Anything set in BotFather is replaced. `fuenzer-bot menus telegram --admin` prints the list if you want it.
- **Discord:** the bot registers its slash commands at start. Admin commands are shown only to server admins (the bot still checks `ADMIN_DISCORD_IDS`).
- **Slack:** slash commands live in the Slack app's settings. Run `fuenzer-bot menus slack`, then in [api.slack.com/apps](https://api.slack.com/apps) → your app → **App Manifest**, put the printed `slash_commands` list under `features`, save, and reinstall the app when Slack asks. Slack already has `/me`, `/remind`, `/feedback` and `/browse`, so there they are `/aboutme`, `/reminder`, `/suggestion` and `/webpage`.

Typed commands (`/saldo`, `/catat`, …) keep working on every platform, menu or not.

### 🌐 Bilingual Support & i18n
Seamless internationalization catering to both global and Indonesian users:
- **Default English (`en`)**: Ready for international users and global communities.
- **Indonesian (`id`) Toggle**: Switch language preferences on-the-fly using `/lang en` or `/lang id` (or `/bahasa id`).
- **1-to-1 Bilingual Aliases**: Execute commands seamlessly in either English or Indonesian (e.g., `/balance` ↔ `/saldo`, `/record` ↔ `/catat`, `/weather` ↔ `/cuaca`, `/remind` ↔ `/ingatkan`).
- **Tolerant Caching & Fallbacks**: In-memory caching with Supabase persistence and graceful offline fallback.

### 🔒 Data Privacy & Field-Level Encryption (AES-256-GCM)
Strict zero-knowledge data privacy engineered for conversational security:
- **AES-256-GCM at Rest**: All sensitive persisted conversation bodies, sender names, and room names in `chat_buffer` are encrypted application-side using AES-256-GCM in format `iv:authTag:ciphertext`.
- **Authenticated Integrity Verification**: Every payload contains a 16-byte cryptographic auth tag (`AEAD`), rejecting corrupted or tampered records.
- **Fail-Closed Security**: Ingestion strictly requires `ENCRYPTION_KEY`; if the key is missing, buffering safely halts to prevent persisting unencrypted data.
- **Ephemeral 24-Hour Retention**: Group messages buffered for AI morning summaries are subject to an automated 24-hour grace period purge after processing, and inactive unsummarized messages expire after 7 days.

### 🦥 Automated Morning Briefing & Chat Summarizer (Google Gemma & ElevenLabs)
A "slow and steady" helper that does the catching up for you:
- **Google Gemma 4 (`google/gemma-4-26b-a4b-it`)**: Reads through cluttered group conversations to eliminate the chore of manually catching up on hundreds of unread messages.
- **Three-Part Structured Sloth Briefing**:
  1. 🦥 **Sloth TL;DR**: 2–3 sentence executive summary of core discussions and group sentiment.
  2. 🎯 **Key Action Items & Mentions**: Concise bullet points of tasks, decisions, deadlines, and questions.
  3. 📊 **Chatter & Noise Statistics**: Volume assessment and signal-to-noise ratio.
- **🎙️ ElevenLabs Native Audio Briefing**: Automatically synthesizes the Sloth TL;DR executive summary into a calm, soothing voice note (default: Rachel `21m00Tcm4TlvDq8ikWAM`) and sends it directly as a native voice message (WhatsApp PTT waveform / Telegram Voice Note) alongside the text briefing.
- **Automated Morning Delivery**: Dispatches a private morning briefing at a scheduled time (default `08:00`) directly to your DM via WhatsApp or Telegram.
- **Full Bilingual Command Interface**:
  - `/summarize on` / `/ringkas on` : Activate automated morning briefing.
  - `/summarize off` / `/ringkas off` : Deactivate daily briefing.
  - `/summarize schedule <HH:mm>` / `/ringkas jadwal <HH:mm>` : Customize delivery time (e.g. `/summarize schedule 07:30`).
  - `/summarize voice [on|off]` / `/ringkas voice [on|off]` : Toggle ElevenLabs audio voice note attachments.
  - `/summarize now` / `/ringkas sekarang` : Instantly summarize the current buffer directly in the chat.
  - `/summarize status` / `/ringkas status` : Check active schedule, voice note status, buffer count, and AI model.

### 🤖 AI Assistant
Advanced smart assistant powered by large language models (LLM) through two providers: **OpenRouter** and **Adaption** (hosted open-weight models: DeepSeek V4.1 Flash, GLM 5.3 Flash, SEA-LION). Ready to answer technical questions, discussions, and coding.
- **Two providers, one switch**: OpenRouter stays the default for chat; with an Adaption key, Adaption's DeepSeek drives the AI Harness (tool calls). If one provider fails, the bot retries once on the other (`AI_FALLBACK`). `/model_info` and `/switch` show only models whose provider has a key.
- **Multimodal** support (capable of reading Images, and extracting Text Documents).
- **AI Agent Harness (Natural Language Tool Calling)**: Beyond manual slash commands, users can chat casually in English or Indonesian to log expenses (*"Bro, log $15 for lunch and check weather in Tokyo"*), set reminders (*"Remind me in 30m to check the oven"*), query prayer times, or search books. The harness automatically maps conversational intents to domain tools with warm, friendly confirmations.
- **Fast Translator** command using `/translate`.
- Multi-model support with user-level model switching command.
- Built-in model usage metadata in replies (token usage and RPM label).
- Supports multilingual answers by following the user's input language.
- Full bilingual command aliases and localized response outputs across all modules.

### 🔌 App Integrations (Swytchcode)
Act in real apps from the chat: *"create a GitHub issue in Yogs4R/fuenzer-bot: login button broken on mobile"*, *"list my open issues"*, *"add a Notion page..."*.
- **Owner-chosen tools**: the owner enables apps and tools with the wizard or `fuenzer-bot integrations add github`; the bot never enables anything on its own.
- **Private sign-in**: `/connect github` sends a one-time Swytchcode sign-in link (by DM when asked in a group) with an *I've signed in* button (WhatsApp: reply *done*). The bot never sees passwords or app tokens. When a name fits several apps (`cal`: Cal.com or Google Calendar), the bot asks which one.
- **`/integrations`** lists the enabled apps, yours first, 10 per page with ◀ ▶ buttons (WhatsApp: `/integrations 2`).
- **Approval before writes**: reads run directly; anything that creates, changes or deletes asks first, with ✅ Run / ❌ Cancel buttons on Telegram, Discord and Slack, or a *ya/batal* reply on WhatsApp. Only the person who asked can answer; requests expire after 5 minutes.
- **Access modes**: `admin` (default, admins share the owner's connected accounts) or `users` (each person connects their own apps, with a user limit and a daily limit).
- Results asked in a group go to the requester's DM.
- **Which apps**: any app with a sign-in (OAuth) in the [Swytchcode catalog](https://swytchcode.com/apis), for example GitHub, Notion, Gmail, Google Calendar, Google Drive, Google Sheets, Google Meet, Google Analytics, Google BigQuery, YouTube, Slack, Jira, Basecamp, Sentry, PagerDuty, Netlify, Cal.com, Zoom, HubSpot, Salesforce, LinkedIn, X, Instagram, Threads and Reddit (47 of about 420 apps in December 2026). Apps that sign in with an API key (Stripe, Airtable) cannot be connected from a chat, because that would mean typing a secret into it; apps without a managed sign-in (Todoist, Asana, Google Cloud, …) first need a one-time setup in the Swytchcode workspace. `fuenzer-bot integrations add "<App name>"` warns about both.

## Security architecture & Holiday Hacks

Fuenzer Bot is prepared for **Holiday Hacks (Open Source for AI)** on both Swytchcode tracks, and uses **Adaption Labs** as the AI Harness brain when `ADAPTION_API_KEY` is set (OpenRouter remains the default chat provider, with one-shot fallback).

### Adaption Labs
- Hosted open-weight models (`deepseek`, `glm`, `sealion`, `sealion-plus`) sit behind the same client factory as OpenRouter (`src/lib/aiClients.js`).
- With an Adaption key, Adaption DeepSeek drives tool calling in the harness; `/model_info` and `/switch` only list models whose provider has a key.
- Details: [AI Assistant](#-ai-assistant) and `docs/PLANNING.md` §13.

### Track 1 — Break the agent: policies and human approval
Enforcement lives in code (`src/services/securityPolicyService.js`), not in the LLM prompt.

- **Reusable policy pack:** [`policies/default-policy.json`](policies/default-policy.json) and [`policies/README.md`](policies/README.md) ship in the npm package and the Docker image. The pack blocks destructive tool patterns (`delete_all`, `bulk_delete`, `purge`, `wipe`, …), vendor allow/block lists, a per-minute rate limit, per-call and cumulative daily spending caps, and prompt-injection patterns in write payloads.
- **HITL approval flow:** reads (`GET`/`HEAD`) run directly; any other HTTP method goes through `approvalService` (requester-only, single-use, 5-minute TTL). Telegram, Discord and Slack show ✅ Run / ❌ Cancel; WhatsApp asks for *ya/batal*. Approval prompts always show the raw HTTP method, canonical tool id, and detected amount.
- **Gmail security alerting:** set `SECURITY_ALERT_EMAIL` to receive a Swytchcode Gmail alert (`gmail.user.send.create1`) when a policy or approval rule fires. Alerts are sent from code, not by the model, and are de-duplicated per rule so an attacker cannot flood the inbox.
- **Append-only audit log:** every blocked or suspicious event is appended to `<data dir>/security-audit.jsonl`. No LLM tool can disable alerts or delete the log.
- **Override:** `SECURITY_POLICY_FILE=/path/to/policy.json`. If the default pack cannot be read, the bot uses a bundled copy of the same rules. An unreadable custom file **fails closed** (every integration tool is refused).

### Track 2 — Can You Trust Your Agent?
Track 2 asks whether a person can trust the agent with real accounts. The same stack answers that:

- Owner-enabled tool allowlists (`tooling.json`); the tenant comes from the sender, never from message text.
- Sender-bound, single-use HITL approvals that lock the exact payload.
- Per-user and daily Swytchcode limits (`SWYTCHCODE_MAX_USERS`, `SWYTCHCODE_USER_DAILY_LIMIT`).
- Poisoned-inbox detection on untrusted read results, plus the policy pack above.

Anyone can reproduce the offline attack suite (no API keys, no network):

```bash
node --test tests/config/agentAttacks.test.js
node --test tests/config/securityPolicy.test.js
```

The suite covers approval spoofing, approval replay, split spending (*death by a thousand cuts*), `delete_all`, poisoned inbox content, alert flooding / audit-log tamper resistance, packaging of `policies/`, and fail-safe policy loading.

<p align="center">
  <img src="assets/images/screenshot-attacks.png" alt="Attack and policy test suite output" width="80%" />
</p>
<p align="center">
  <i>Offline attack and policy packaging suite: 12/12 passing.</i>
</p>

### What We Learned

**What worked**
- Putting policy checks *before* Swytchcode execution, independent of the model, stopped destructive and over-budget calls even when the prompt asked the agent to ignore its rules.
- Requester-only, single-use approvals blocked a second user from confirming someone else's write, and blocked replay of an already-used approval id.
- Cumulative daily spend (`security-spend.json`) caught split transactions that each sat under the per-call cap.
- Keeping the audit log and Gmail sender out of the LLM tool list meant the agent could not silence the alarm.

**Gaps caught in testing**
- **Packaging fail-open:** `policies/` was omitted from `package.json` `files` and from the `Dockerfile`. `npm pack`, `install.sh` (npm install) and Docker images shipped without `default-policy.json`. `loadPolicy()` then returned `{}`, so `delete_all` and spending caps were not enforced. **Fix:** ship `policies/` in npm and Docker, fall back to a bundled copy of the default pack if the file cannot be read, and fail closed when a custom `SECURITY_POLICY_FILE` is unreadable. Tests now assert the pack is published and still enforced.
- Prompt-injection regexes are a first line of defence; they do not replace allowlists, approvals, or amount caps.
- Live Gmail delivery still depends on a connected Swytchcode Gmail tenant (`SECURITY_ALERT_TENANT`); without it, events are still written to `security-audit.jsonl`.

**Future hardening**
- Structured allowlists per tool argument (not only tool id / vendor).
- Signed or hash-chained audit log files.
- Stronger untrusted-content isolation for email/HTML reads before they re-enter the harness.
- A recorded demo of attack → block → Gmail alert on a live bot (Track 1 write-up).

### 🌐 Cloud Browser Agent (Browserbase Automation)
Dedicated cloud-based web automation agent triggered via `/browse <url>` (EN) or `/jelajah <url>` (ID):
- **Managed Remote Cloud Execution**: Runs in Browserbase's isolated cloud infrastructure via Playwright CDP (`connectOverCDP`), requiring zero local Chromium binaries on your server.
- **Anti-Bot & CAPTCHA Bypass**: Automatically bypasses bot-detection firewalls (`solveCaptchas: true` and `blockAds: true`) to navigate challenging dynamic websites.
- **Visual Viewport Capture**: Delivers a crisp, high-resolution JPEG screenshot directly into your WhatsApp or Telegram chat.
- **Readable Content Excerpt**: Extracts clean DOM text snippets from the destination page without manual scraping scripts.
- **Live Debugger Inspector**: Generates a shareable session debug URL (`debuggerFullscreenUrl`) allowing developers to inspect execution traces and replay interactions in real time.

### 📚 Research Tools
Research references powered by multiple public APIs (no API key required):
- Book discovery from Open Library, journal lookup from Crossref, and scientific article lookup from OpenAlex.
- Journal lookup can also be used to search article references by topic keywords.
- Returns title, authors, year, and source link (DOI/Open Access PDF when available).
- Better fallback messages for timeout/down/network errors per provider.

### ⬇️ Downloader Tools
Unified downloader commands for social media and music:
- Supports media downloads from Instagram, Twitter/X, YouTube, and TikTok.
- Supports audio downloads from YouTube and YouTube Music.
- Built-in URL shortener utility via is.gd.

### 💰 Finance Management
Interactive financial logging directly from chat:
- Check current balance
- Dynamic income and expense logging
- Visual reports in chart format
- Paginated transaction history with control buttons
- Ability to delete (with confirmation) and edit transactions

### 🗂️ Media and File Converter
Powerful file and media conversion services with batch support:
- Image conversion, compress, rotate, resize, remove background, to web screenshots.
- PDF document operations: Word/Docx to PDF, compress PDF, rotate, extract pages, to merge various PDF files into a single document.
- Sticker generator for WhatsApp and Telegram image input.

### 🖥️ System and Server Monitoring
Reliable backend infrastructure with monitoring support:
- Hardware metrics monitoring (CPU, RAM, and Uptime).
- Regular website uptime monitoring.
- Command Usage Tracker to report top-tier user statistics and most popular commands.
- Admin command center for monitor checks, usage tracker, and broadcast tools.
- Monitor cron job sends notification only when any monitored website is down.

### 🛠️ Daily Utilities
Useful companion services:
- Reminder & Cronjob (Daily/One-time reminder with loop options)
- Prayer times checker per city
- Real-time weather condition checker per city
- *About Me* creator portfolio module
- Donation module with Ko-fi and Saweria QR delivery in chat.

### 🆘 Customer Service & Feedback
Simple ticketing system to receive user questions and feedback:
- Forwards questions (`/ask`) and feedback (`/feedback`) directly to Google Sheets using Google Apps Script.
- Automated sentiment analysis directly inside the Spreadsheet (Positive, Negative, Neutral).
- Reply to user questions straight from the bot using the `/answer` command (Admin only).

---

## Command Reference Table

### 1. English Commands (`en` - Default)

| Command | Description | Library Used | Example Usage |
|---|---|---|---|
| `/start` | Start bot and show quick menu | Baileys, Telegraf | `/start` |
| `/info` | Show command categories and bot guide | Baileys, Telegraf | `/info` |
| `/lang`, `/language` | Check or switch bot interface language (`en` or `id`) | languageService, Supabase | `/lang en`, `/lang id` |
| `/ping` | Check bot online status and system resource stats | Node.js os module | `/ping` |
| `/balance` | Show latest wallet balance summary | financeService, Supabase | `/balance` |
| `/record`, `/expense` | Record expense transaction | financeService, Supabase | `/record 25000 lunch` |
| `/income` | Record income transaction | financeService, Supabase | `/income 150000 freelance` |
| `/chart` | Generate finance visual chart report | financeService, QuickChart | `/chart` |
| `/history` | Show paginated transaction history | financeService, Supabase | `/history 2` |
| `/edit` | Edit transaction by id and field | financeService, Supabase | `/edit 123e4567 30000 dinner` |
| `/delete` | Delete transaction with confirmation | financeService, Supabase | `/delete 123e4567` |
| `/weather` | Show weather forecast by city | weatherService, OpenWeather | `/weather bandung` |
| `/prayer` | Show daily prayer times by city | religionService, MyQuran API | `/prayer bandung` |
| `/remind` | Add reminder, recurrence option, target time | reminderService, node-cron, Supabase | `/remind add 15m Laundry` |
| `/about`, `/me` | Show creator profile and links | aboutService | `/about` |
| `/book` | Search book references | Open Library API, axios | `/book clean code` |
| `/journal` | Search journal and article references | Crossref API, axios | `/journal machine learning` |
| `/article` | Search scientific article references | OpenAlex API, axios | `/article deep learning` |
| `/translate` | Translate text or replied message to a target language | aiClient, OpenRouter | `/translate id Hello world` |
| `/model_info` | Show available AI models and aliases | OpenRouter, aiPreferenceService | `/model_info` |
| `/switch` | Switch active AI model per user | OpenRouter, aiPreferenceService | `/switch gemma4` |
| `/summarize` | AI group chat summarizer & morning briefing (`on`, `off`, `schedule <HH:mm>`, `voice on\|off`, `now`, `status`) | summarizeService, OpenRouter Gemma, ElevenLabs, node-cron | `/summarize on`, `/summarize voice on`, `/summarize now` |
| `/browse` | Cloud browser agent: navigate web, bypass bot protections, take screenshot, extract text | browserbaseService, Playwright Core, Browserbase CDP | `/browse github.com` |
| `/help` | Show help center and Customer Service menu | csService | `/help` |
| `/feedback` | Send feedback (saved to Google Sheets) | csService, GAS | `/feedback great bot` |
| `/ask` | Send question to admin via CS | csService, GAS | `/ask how to donate?` |
| `/download` | Download media from social platforms (IG, TikTok, X, YT) | downloaderService | `/download https://...` |
| `/audio` | Extract audio from YouTube | downloaderService | `/audio https://...` |
| `/img` | Image convert, resize, rotate, compress | converterService, Sharp | `/img to png` |
| `/removebg` | Remove image background | converterService, remove.bg API | `/removebg` |
| `/screenshot`, `/ss` | Capture website screenshot | converterService, html-to-image | `/ss https://example.com` |
| `/topdf` | Convert document/media to PDF | converterService, CloudConvert | `/topdf` |
| `/pdf` | Compress, convert, rotate, extract, merge PDF | converterService, CloudConvert, PDF tools | `/pdf compress` |
| `/sticker` | Convert image or short video to sticker | stickerService | `/sticker` (reply to photo) |
| `/short`, `/shortlink` | Shorten URL using is.gd | shortenerService, is.gd API | `/short https://github.com` |
| `/donate` | Show support links and donation QR | donateService | `/donate` |
| `/integrations [page\|word]` | List enabled apps with your connection status (10 per page) | swytchcodeService | `/integrations`, `/integrations git` |
| `/connect <app>` | Get a private sign-in link for an app | swytchcodeService | `/connect github` |
| `/disconnect <app>` | Disconnect an app | swytchcodeService | `/disconnect github` |

### 2. Indonesian Command Aliases (`id` - Bahasa Indonesia)

| Command (ID) | English Equivalent | Deskripsi | Contoh Penggunaan |
|---|---|---|---|
| `/bahasa` | `/lang` | Cek atau ganti bahasa bot | `/bahasa id`, `/bahasa en` |
| `/saldo` | `/balance` | Tampilkan ringkasan saldo keuangan | `/saldo` |
| `/catat`, `/pengeluaran` | `/record`, `/expense` | Catat pengeluaran keuangan | `/catat 25000 makan siang` |
| `/pemasukan` | `/income` | Catat pemasukan keuangan | `/pemasukan 150000 freelance` |
| `/laporan_chart` | `/chart` | Tampilkan grafik keuangan | `/laporan_chart` |
| `/riwayat` | `/history` | Tampilkan riwayat transaksi | `/riwayat 2` |
| `/hapus` | `/delete` | Hapus transaksi | `/hapus 123e4567` |
| `/cuaca` | `/weather` | Cek cuaca kota | `/cuaca jakarta` |
| `/sholat`, `/jadwalsholat` | `/prayer` | Cek jadwal sholat kota | `/sholat jakarta` |
| `/ingatkan` | `/remind` | Buat jadwal pengingat | `/ingatkan add 10m jemuran` |
| `/buku` | `/book` | Cari referensi buku | `/buku clean code` |
| `/jurnal` | `/journal` | Cari jurnal ilmiah | `/jurnal machine learning` |
| `/artikel`, `/paper` | `/article`, `/paper` | Cari artikel ilmiah | `/artikel healthcare` |
| `/terjemah`, `/terjemahkan` | `/translate` | Terjemahkan teks | `/terjemah en Selamat pagi` |
| `/model`, `/models` | `/model_info` | Daftar model AI yang tersedia | `/model` |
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

### Admin Commands Table

| Command | Description | Library Used | Example Usage |
|---|---|---|---|
| /admin | Open admin command center | auth util, admin command module | /admin |
| /monitor | Run website status check manually | monitorService | /monitor |
| /cmd_usage | Show top command usage stats | admin module, log service | /cmd_usage |
| /ai_usage | Show AI usage stats by model | admin module, log service | /ai_usage |
| /broadcast | Send admin broadcast to users | admin module, WhatsApp/Telegram clients | /broadcast maintenance tonight |
| /answer | Reply to user question (admin only) | csService, admin module | /answer 628123xxx admin message |
| /integrations users | People who connected apps (users mode) | swytchcodeService | /integrations users |
| /integrations remove | Disconnect a person's apps and free their slot | swytchcodeService | /integrations remove tg:12345 |

On Telegram, `/admin` also has buttons for Monitor, Broadcast, Cmd Usage, AI Usage and Integrations (`/integrations users`).

---

## Installation

Requirements: Linux (or macOS for testing), Node.js 22.12 or newer, `git` and `ffmpeg`. The installer sets up Node 22 for you when it is missing. A spare WhatsApp number for the bot, and the keys of the services you want to use (Supabase, OpenRouter, Telegram, …).

Pick one:

```bash
# 1. Installer (recommended): Node 22 if needed, PM2, fuenzer-bot, then the setup wizard
curl -fsSL https://bot.fuenzer.web.id/install.sh | bash

# Fresh Ubuntu/Debian VM: also swap, git, ffmpeg, build tools and firewall rules (uses sudo)
curl -fsSL https://bot.fuenzer.web.id/install.sh | bash -s -- --provision

# 2. npm
npm install -g fuenzer-bot && fuenzer-bot onboard

# 3. Try it without installing
npx fuenzer-bot

# 4. Docker (ready-made image from ghcr.io)
mkdir fuenzer-bot && cd fuenzer-bot && curl -fsSLO https://raw.githubusercontent.com/Yogs4R/fuenzer-bot/main/docker-compose.yml
docker compose pull
docker compose run --rm fuenzerbot onboard
docker compose up -d
```

The `onboard` wizard asks for the owner name, platforms, keys and admins, checks each key against its service, links WhatsApp (QR code or pairing code), prepares the database and installs the background service (PM2 by default, or systemd). Run one part again later with `fuenzer-bot onboard --section <name>`.

The full server guide (data layout, updating, Docker, moving an older install, troubleshooting) is in [docs/DEPLOY.md](docs/DEPLOY.md).

### Commands

| Command | What it does |
| :--- | :--- |
| `fuenzer-bot onboard [--section x]` | Setup wizard |
| `fuenzer-bot doctor [--quick]` | Check config, keys, WhatsApp session, ffmpeg, port and database |
| `fuenzer-bot start` | Run in the foreground (what the service runs) |
| `fuenzer-bot status` | Version, data folder, platforms, service state |
| `fuenzer-bot logs [-f] [-n 100]` | Service logs |
| `fuenzer-bot restart` / `stop` | Control the service |
| `fuenzer-bot update [--hard]` | Update the code and restart |
| `fuenzer-bot service install [--pm2\|--systemd]` / `uninstall` | Background service |
| `fuenzer-bot wa login [--pairing] [--reset]` | Link WhatsApp |
| `fuenzer-bot db migrate [--baseline] [--dry-run]` / `status` / `sql` | Database schema |
| `fuenzer-bot integrations list` / `add <app> [tools…] [--search w]` / `remove <app> [tools…]` | Apps and tools the bot may use (Swytchcode) |

## Configuration

Settings live in `~/.fuenzer-bot` (change it with `FUENZER_BOT_HOME`):

| Path | Content |
| :--- | :--- |
| `.env` | Secrets and keys (mode 600), written by the wizard |
| `config.json` | Platforms, service type and other settings |
| `auth/whatsapp/` | WhatsApp session |
| `credentials/`, `temp/` | Service account files, temporary media |

Prefer the wizard over editing `.env` by hand. [`.env.example`](.env.example) lists every key the bot reads, grouped like the wizard sections, with a short note on each. A few worth knowing:

- `BOT_OWNER_NAME`: your name, used by the AI assistant when it talks about its owner.
- `DEFAULT_LANGUAGE`: `en` (default) or `id` for new users; each user can switch with `/lang`.
- `ENCRYPTION_KEY`: 64-character hex key that encrypts group chats at rest (AES-256-GCM). The wizard can generate it, or run `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.
- `MONITOR_URLS`, `MONITOR_LABELS`, `MONITOR_CRON`, `MONITOR_TZ`: the server monitor checks these websites (shown by their `MONITOR_LABELS` name, same order, or else by their domain) on a cron schedule (default `0 6 * * *`, daily 06:00; `*/5 * * * *` checks every 5 minutes) in the given time zone (default: server time, e.g. `Asia/Jakarta`). Admins get one message when a site goes down, one when it is back, and a reminder once a day while it stays down.

- `ADAPTION_API_KEY`, `AI_PROVIDER`, `AI_DEFAULT_MODEL`, `AI_HARNESS_MODEL`, `AI_FALLBACK`: AI providers and models (`fuenzer-bot onboard --section ai`).
- `SWYTCHCODE_TOKEN`, `SWYTCHCODE_ACCESS`, `SWYTCHCODE_MAX_USERS`, `SWYTCHCODE_USER_DAILY_LIMIT`: app integrations (`fuenzer-bot onboard --section integrations`). Enable apps and tools with `fuenzer-bot integrations add <app>` (asks which tools; `--search <word>` lists them), check with `fuenzer-bot integrations list`. The Swytchcode CLI comes with the npm package (static binary for Linux x64/arm64 and macOS); its project folder is `<data dir>/swytchcode`.
- `SECURITY_POLICY_FILE`, `SECURITY_ALERT_EMAIL`, `SECURITY_ALERT_TENANT`: optional policy override, Gmail alert recipient, and Swytchcode tenant used to send those alerts. Blocked events are always appended to `<data dir>/security-audit.jsonl`. See [Security architecture & Holiday Hacks](#security-architecture--holiday-hacks).

### Database (Supabase)

Create a Supabase project, then give the wizard the project URL, the secret key and the `DATABASE_URL` (Supabase → Connect → **Session pooler**). The wizard creates the tables. Later schema changes are applied with:

```bash
fuenzer-bot db status     # which migrations are applied
fuenzer-bot db migrate    # apply new ones
fuenzer-bot db sql        # print the SQL to paste into the Supabase SQL editor instead
```

`db migrate` refuses to touch a database whose tables do not look like fuenzer-bot's. If you created the tables by hand before, `fuenzer-bot db migrate --baseline` records them without running any SQL.

## CI/CD and Auto Release

- **Every push** runs [`ci.yml`](.github/workflows/ci.yml): sensitive-file guard, secret scanning, syntax checks, tests (with PostgreSQL), a CLI smoke test, the installer checks and a Docker build.
- **Push to `main`:** when all checks pass, the `deploy` job connects to your server over SSH and runs `fuenzer-bot update --hard`, then checks that the bot is running.
- **Tag `v*.*.*`:** [`auto-release.yml`](.github/workflows/auto-release.yml) publishes the package to npm and the Docker image to `ghcr.io/yogs4r/fuenzer-bot`, creates the GitHub Release with notes built from the commit prefixes, and asks the bot to broadcast the changelog to its admins through `POST /webhook-release`.

Secrets, firewall setup and troubleshooting: [docs/CICD.md](docs/CICD.md). How to cut a release: [docs/RELEASING.md](docs/RELEASING.md).

---

## Google Sheets Integration Tutorial (Customer Service)

The `/ask` and `/feedback` features require a Web App URL from Google Apps Script (GAS) to save incoming queries straight into a spreadsheet.

1. Create a new blank spreadsheet in [Google Sheets](https://sheets.google.com).
2. Set up headers on the first row (A1 - F1):
   `Timestamp` | `Type` | `User_ID` | `Message` | `Status` | `Customer Sentiment`
3. Create a table and name it "User Questions" or with anything you like.
4. In cell **F2** (Customer Sentiment), insert the following automated sentiment formula and drag it down to the subsequent rows:
   ```excel
   =IF(ISBLANK(D2), "", IF(REGEXMATCH(LOWER(D2), "good|great|excellent|awesome|love|thanks|thank you|happy|bagus|keren|mantap|terima kasih|suka|puas"), "Positive", IF(REGEXMATCH(LOWER(D2), "bad|terrible|awful|hate|issue|problem|error|fail|angry|upset|worst|poor|jelek|buruk|masalah|rusak|gagal|kecewa"), "Negative", "Netral")))
   ```
5. Click **Extensions > Apps Script** from the top menu.
6. Clear any existing code and paste the following snippet:
   ```javascript
   function doPost(e) {
    try {
      const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("User Questions");
      
      // If the sheet is not found, stop the process to prevent errors.
      if (!sheet) throw new Error("Tab 'User Questions' tidak ditemukan!");
      const data = JSON.parse(e.postData.contents);

      if (data.action === "UPDATE_STATUS") {
        const dataRange = sheet.getDataRange();
        const values = dataRange.getValues();
        
        // Search from the bottom so that the latest questions from that user are updated.
        for (let i = values.length - 1; i >= 1; i--) {
          // Column C (index 2) is User_ID, Column E (index 4) is Status
          if (values[i][2].toString() === data.userId.toString() && values[i][4] === "UNANSWERED") {
            sheet.getRange(i + 1, 5).setValue("ANSWERED"); // Change cells in Column E
          }
        }
        return ContentService.createTextOutput(JSON.stringify({"status": "success", "message": "Status Updated"}))
          .setMimeType(ContentService.MimeType.JSON);
      }
      
      // Prepare data to be entered into a new row
      const rowData = [
        new Date(), 
        data.type,       // 'FEEDBACK' or 'ASK'
        data.userId,     // User's WA/Tele number
        data.message,    // Message content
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
7. Click **Deploy > New deployment**.
8. Select **Web app** as the deployment type. Set "Who has access" to **Anyone**.
9. Once successfully deployed, copy the generated Web App URL (ends with `/exec`).
10. On your server, run `fuenzer-bot onboard --section extras`, choose **Google Apps Script** and paste the URL, then `fuenzer-bot restart`. (It is stored as `GAS_WEBAPP_URL` in `~/.fuenzer-bot/.env`.)

