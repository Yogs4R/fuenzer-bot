# Fuenzer Bot — Planning

> **Start here:** §14 lists what is next. §1–§13 are the history and the reasoning behind each part.
## Project Architecture & Feature Planning (`PLANNING.md`)

---

## 1. Overview & Context

* **Design idea:** "slow and steady" 🦥: open-weight AI models take daily chores off the user and do the heavy lifting so the user doesn't have to.
* **Core Value Proposition:** An intelligent, omnichannel personal bot that passively buffers cluttered group chats across multiple platforms and automatically delivers a concise **Morning Sloth Briefing (Text & Voice Note)** at a scheduled hour.

---

## 2. External Services

| Service | Implementation in Fuenzer Bot |
| :--- | :--- |
| **Google Gemma** | Uses **Google Gemma** (via serverless OpenRouter/Groq API) for long-context understanding, spam/noise filtering, action-item extraction, and executive summaries. |
| **ElevenLabs** | Converts the daily morning summary into a relaxed **30–45 second Voice Note** sent directly to the user's private chat (zero-effort listening from bed). |
| **Browserbase** | Headless cloud browser infrastructure reserved for a dedicated autonomous web-browsing/scraping command (to be defined). |

---

## 3. Core Feature: Automated Scheduled Chat Summarizer (`/summarize`)

### A. The "Sloth" Problem
Opening messaging apps in the morning or after work often reveals 300+ unread messages across various group chats. Users dread having to scroll and read everything, yet fear missing crucial announcements or direct tasks.

### B. The Solution Workflow
```
[ Incoming Group Chats ]
 (WA, Telegram, Discord, Slack)
           │
           ▼
[ Passive Ingestion Filter ] ── (Ignores private bot commands & spam)
           │
           ▼
[ Supabase `chat_buffer` ] ──── (Stores: platform, group_name, sender, text, timestamp)
           │
     (node-cron triggers at scheduled hour, e.g., 08:00 AM)
           │
           ▼
[ Summarizer Engine (Gemma) ] ─► 1. Sloth TL;DR (2-3 lines of core context)
                                 2. Action Items & Direct Mentions
                                 3. Noise & Chatter Statistics
           │
           ▼
[ ElevenLabs Voice Engine ] ───► Synthesizes audio voice note (MP3/OGG)
           │
           ▼
[ Delivery & Auto-Prune ] ─────► Sends text & voice note to user's private DM,
                                 then purges/marks buffered rows in Supabase.
```

### C. Command Interface
* `/summarize on` / `/summarize off`: Toggles passive group chat buffering.
* `/summarize schedule <HH:mm>`: Sets the automated morning briefing time (default: `08:00`).
* `/summarize now`: Instant manual trigger to summarize whatever is currently in the buffer.
* `/summarize status`: Checks current schedule, active monitored groups, and buffered message count.

---

## 4. Multi-Platform Omnichannel Architecture

Fuenzer Bot uses a unified adapter pattern (`MessageAdapter`) to normalize incoming messages across 4 major platforms:

1. **WhatsApp (via Baileys):**
   * Acts as a linked Web client on user's number.
   * Listens via `messages.upsert` event.
   * Filters group chats (`@g.us`) while ignoring bot DM triggers.
2. **Telegram (via Telegraf):**
   * Operates via official Bot API.
   * Privacy mode disabled in BotFather (`/setprivacy -> Disable`) or admin permissions in target groups to monitor group traffic.
3. **Discord (via `discord.js`):**
   * Listens to server channels with `Message Content Intent` enabled.
   * Captures message events via `messageCreate`.
4. **Slack (via `@slack/bolt`):**
   * Runs in Socket Mode.
   * Listens to designated channels via `message.channels` and `message.groups` scopes.

---

## 5. Storage, Encryption & Privacy Policy (Supabase)

To guarantee end-to-end user privacy and prevent storage bloating, messages are encrypted at rest and stored only temporarily in Supabase:

### A. Field-Level AES-256-GCM Encryption
* **Industry Standard Security:** Sensitive message content (`message_text`, `chat_name`, `sender_name`) must be encrypted prior to insertion into Supabase using **AES-256-GCM** via `src/utils/crypto.js`.
* **Payload Structure:** Stored as `iv:authTag:ciphertext` (hex-encoded string). 
* **Key Management:** Encrypted and decrypted with a 32-byte secret key (`ENCRYPTION_KEY`) in environment variables. Even direct database inspection reveals zero plain text conversation data.

### B. Database Schema
```sql
CREATE TABLE chat_buffer (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    platform VARCHAR(30) NOT NULL,       -- 'whatsapp', 'telegram', 'discord', 'slack'
    chat_id VARCHAR(100) NOT NULL,       -- Group/Room identifier
    chat_name TEXT,                      -- AES-256-GCM encrypted group title
    sender_name TEXT,                    -- AES-256-GCM encrypted sender display name
    message_text TEXT NOT NULL,          -- AES-256-GCM encrypted message body
    is_summarized BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE user_summarize_settings (
    user_id VARCHAR(100) PRIMARY KEY,
    platform VARCHAR(30) NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    schedule_time VARCHAR(5) DEFAULT '08:00', -- 24h format
    voice_note_enabled BOOLEAN DEFAULT TRUE,
    language VARCHAR(5) DEFAULT 'en',         -- 'en' (default) or 'id'
    last_run_at TIMESTAMPTZ
);
```

### C. Ephemeral Retention & 24-Hour Grace Period Purge
* **Post-Summarization Grace Period (24 Hours):** Once messages are processed and delivered as the morning summary, they are marked `is_summarized = TRUE`. A 24-hour retention buffer is maintained to allow re-summarization or manual audit before being permanently expunged.
* **Automated Cleanup Query:**
  ```sql
  -- Daily cron deletes summarized messages older than 24 hours
  DELETE FROM chat_buffer 
  WHERE is_summarized = TRUE 
    AND created_at < NOW() - INTERVAL '24 hours';

  -- Fallback TTL deletes inactive unsummarized messages older than 7 days
  DELETE FROM chat_buffer 
  WHERE is_summarized = FALSE 
    AND created_at < NOW() - INTERVAL '7 days';
  ```

---

## 6. Internationalization (i18n) & Bilingual Command Aliasing

To give international users a native English experience while keeping full backwards-compatibility for existing Indonesian users:

### A. Default Language: English (`en`)
* All command responses, help texts, system alerts, and AI morning briefing prompts default to **English (`en`)**.
* Users and group admins can toggle their preferred language at any time using:
  * `/lang en` or `/language en`: Set language to English.
  * `/lang id` or `/language id`: Set language to Indonesian (Bahasa Indonesia).
  * `/lang`: Check current language setting.

### B. Bilingual Command Aliasing
Command modules in `src/commands/` support simultaneous English and Indonesian triggers through command aliasing:
* **Finance:** `/balance` ↔ `/saldo`, `/record` / `/expense` ↔ `/catat` / `/pengeluaran`, `/income` ↔ `/pemasukan`, `/history` ↔ `/riwayat`, `/delete` ↔ `/hapus`
* **Weather:** `/weather` ↔ `/cuaca`, `/earthquake` ↔ `/gempa`
* **Religion:** `/prayer` ↔ `/jadwalsholat`, `/qibla` ↔ `/kiblat`
* **DevOps:** `/ping`, `/monitor`, `/about` ↔ `/me`
* **Summarizer:** `/summarize` ↔ `/ringkas`

---

## 7. Open-Weight Model (Gemma) & ElevenLabs Integration

* **Model:** `google/gemma-4-26b-a4b-it` (or `google/gemma-2-9b-it:free`) via OpenRouter / Groq API.
* **Why Serverless:** Zero local RAM/GPU footprint on the Azure VM; high throughput and instant latency.
* **Prompt Structure:**
  * System prompt instructing Gemma to be an executive, casual "sloth butler".
  * Strict extraction of:
    1. **Summary:** 2–3 sentences max (localized to user's configured language, default English).
    2. **Urgent Items:** Bullet points with `@mention` or actionable commitments.
    3. **Filtered Ratio:** E.g., *"Analyzed 412 messages: 88% casual banter, 12% important topics."*
* **ElevenLabs Pipeline:**
  * Takes the 2–3 sentence executive summary.
  * Generates audio via ElevenLabs TTS API using a calm, soothing voice.
  * Sends directly as a native voice message / audio attachment to Telegram & WhatsApp.

---

## 8. AI Agent Harness (Natural Language Tool Calling & Butler Interface)

* **Concept:** In addition to classic slash commands (`/catat`, `/balance`, `/weather`), users can converse with Fuenzer Bot naturally in casual language (e.g. *"Bro, catetin tadi beli kopi 35rb sama cek cuaca di Jaksel"* or *"Hey, log $12 for lunch and remind me to call John in 1 hour"*).
* **Architecture:**
  * Uses OpenRouter / Gemma native function-calling / structured tool schemas.
  * Maps natural language intents directly to existing pure domain services (`financeService.addTransaction`, `weatherService.getWeather`, `reminderService.addReminder`).
  * Because domain services were cleanly decoupled in recent refactoring, the AI Harness acts as a pure orchestrator (`src/services/aiHarnessService.js`) without touching transport sockets.
* **Friendly Persona:** Returns empathetic, warm, and concise replies in the user's preferred language (`en` or `id`), maintaining the relaxed "sloth butler" tone.

---

## 9. Dedicated Browserbase Integration (Separate Command)

* **Architecture Placement:** Independent module in `src/commands/` and `src/services/browserbaseService.js`.
* **Purpose:** Cloud-based headless browser automation for web tasks (scraping, anti-bot navigation, visual capture, or data retrieval) triggered via a distinct command (e.g., `/browse` or `/extract`).
* **Technical Value:** Demonstrates functional cloud browser agents without cluttering the chat summarizer flow.

---

## 10. Implementation Roadmap (Deadline: October 25, 2026)

- [x] **Phase 1: Internationalization (i18n) & Bilingual Command Aliases**
  - [x] Implement lightweight i18n utility (`src/utils/i18n.js`) with English (`en`) default and Indonesian (`id`) translations (`src/locales/`).
  - [x] Register bilingual aliases for all existing commands across handlers (e.g. `/balance` ↔ `/saldo`).
  - [x] Implement `/lang [en|id]` preference management command and persist to user profile.
- [x] **Phase 2: Security, Storage & Buffer Ingestion**
  - [x] Implement AES-256-GCM encryption/decryption module in `src/utils/crypto.js`.
  - [x] Create `chat_buffer` and `user_summarize_settings` tables in Supabase (SQL migrations in `database/migration/`).
  - [x] Implement `chatBufferService.js` to encrypt and enqueue incoming group messages.
- [x] **Phase 3: Summarizer Service with Gemma & Cron**
  - [x] Implement `summarizeService.js` calling Gemma API with structured prompts (decrypting buffer on read).
  - [x] Setup automated daily execution and 24-hour purge cron using `node-cron`.
- [x] **Phase 4: ElevenLabs Audio Briefing**
  - [x] Connect ElevenLabs TTS to synthesize the executive summary.
  - [x] Send voice notes natively to WhatsApp & Telegram.
- [x] **Phase 5: AI Agent Harness (Natural Language Tool Calling)**
  - [x] Implement `aiHarnessService.js` with tool definitions for finance, reminders, weather, prayer times, and book research.
  - [x] Connect conversational prompt pipeline to allow conversational command execution with friendly replies.
- [x] **Phase 6: Browserbase Dedicated Browsing Agent**
  - [x] Ephemeral cloud browser sessions via Browserbase REST API & CDP WebSocket (`playwright-core`).
  - [x] Dedicated bilingual command `/browse <url>` (EN) and `/jelajah <url>` (ID).
  - [x] Full viewport screenshot capture and text content excerpting delivered natively with live session inspector URL.
- [x] **Phase 7: Discord & Slack Listeners (Omnichannel Expansion)**
  - [x] Implement Discord.js transport adapter (`src/lib/discordClient.js` & `src/handlers/discordHandler.js`) with message buffering, command dispatching, and AI chat.
  - [x] Implement Slack Bolt Socket Mode transport adapter (`src/lib/slackClient.js` & `src/handlers/slackHandler.js`) with message buffering, command dispatching, and AI chat.
  - [x] Post-Phase 6 verification fixes: DM group chat buffer resolution, model switch persistence, markdown table converter, Telegram asterisks fix, and resilient ElevenLabs voice briefing delivery.
  - [x] Non-blocking conditional initialization in `src/index.js` and automated tests in `tests/omnichannel.test.js`.
- [x] **Phase 8: English Documentation**
  - [x] Update `README.md` and `README.id.md` highlighting the "Slow and Steady" architecture, AES-256 privacy, AI Agent Harness, and Omnichannel 4-platform support.

---

## 11. Self-Hosted Install, CLI & Service (Phase 9 to 12)

> **Status:** planned, not started. Branch: `feat/cli-installer`. Written 2026-12-14 as a hand-off: a new agent session can continue from here.
> **Reference implementation:** [fuenzer-lab](https://github.com/Yogs4R/fuenzer-lab) (`install.sh`, `src/cli/`, `src/service/`, `src/config/store.ts`, `.github/workflows/ci.yml` + `auto-release.yml`, `docs/DEPLOY.md`, `docs/RELEASING.md`). Read it, adapt it, don't copy it blindly: fuenzer-lab is TypeScript + tsup; fuenzer-bot stays **plain JavaScript (CommonJS), no build step**.

### 11.1 Goal

Any developer can run their own Fuenzer Bot instance on a server with one of:

```bash
curl -fsSL https://bot.fuenzer.web.id/install.sh | bash   # installs, then starts the wizard
npx fuenzer-bot                                          # wizard on first run
npm i -g fuenzer-bot && fuenzer-bot onboard
```

and manage it from the terminal:

```
fuenzer-bot onboard [--section <name>]   setup wizard (re-runnable per section)
fuenzer-bot doctor [--quick]             health checks with a fix for each failure
fuenzer-bot start                        run the bot in the foreground
fuenzer-bot status | logs [-f] [-n N] | restart | stop
fuenzer-bot update [--no-restart] [--hard]
fuenzer-bot service install [--pm2|--systemd] [--no-boot] | service uninstall
fuenzer-bot wa login [--pairing]         (re)link WhatsApp with a QR or a pairing code
fuenzer-bot db migrate [--baseline] | db status | db sql
fuenzer-bot --version | --help
```

Until the landing page exists (§11.10), the raw URL works too: `https://raw.githubusercontent.com/Yogs4R/fuenzer-bot/main/install.sh`.

### 11.2 Decisions (agreed with the maintainer on 2026-12-14)

| # | Topic | Decision |
| :--- | :--- | :--- |
| D1 | npm | Publish as **`fuenzer-bot`** (the name is free). Support curl, `npx` and `npm i -g`. First npm release is **`1.3.0`** (the last tag is `v1.2`). Future tags must be `vX.Y.Z`. |
| D2 | Audience | Other developers run their own instance. The wizard is generic: choose platforms, admin IDs per platform, and optional API keys grouped by feature. |
| D3 | Process manager | **PM2 by default**, process name stays **`fuenzerbot`**. systemd (`fuenzer-bot.service`) is an option. Refuse to start a second instance that would share the tokens and the WhatsApp session. |
| D4 | Data location | Everything lives in **`~/.fuenzer-bot/`** (override: `FUENZER_BOT_HOME`): `.env` (secrets only, mode 600), `config.json` (settings), `auth/whatsapp/`, `credentials/`, `temp/`. **Legacy mode:** if `~/.fuenzer-bot/.env` does not exist but `<app>/.env` does, use the old layout unchanged, so merging this work does not break the live bot. |
| D5 | Old provisioning | `install.sh` needs no sudo by default (Node via fnm, npm global prefix in `~/.local` if needed). **`--provision`** runs the old steps with sudo: 4 GB swap, apt, ffmpeg, build-essential, UFW for SSH + `PORT`. `scripts/setup-vm.sh` stays as a thin wrapper around `install.sh --provision --skip-onboard`. |
| D6 | Supabase | The wizard **runs the SQL migrations** through `pg` with a `DATABASE_URL` (stored in `.env`). Tracked in a `fuenzer_bot_migrations` table (renamed from the generic `schema_migrations` before the first release, so it can never meet another tool's table in a shared project). `db sql` prints the SQL as a fallback for the Supabase SQL Editor. `doctor` checks that the tables exist through the REST API (no `DATABASE_URL` needed). |
| D7 | Install URL | `https://bot.fuenzer.web.id/install.sh`, served by a landing page built **after** this plan (`site/` folder in this repo, §11.10). |
| D8 | WhatsApp login | Wizard and `wa login` offer **QR or pairing code** (`sock.requestPairingCode(WA_PHONE_NUMBER)`). Both refuse to run while the bot service is running (two sockets corrupt the Signal session). |
| D9 | Docker | Keep it and update it: Node 22, one volume `FUENZER_BOT_HOME=/data`, `ENTRYPOINT ["node","bin/fuenzer-bot.js"]` + `CMD ["start"]`, onboarding through `docker compose run --rm fuenzerbot onboard`. |
| D10 | Node | `engines.node >= 22.12.0` (Node 20 reached end of life in April 2026; commander 15 needs 22.12). CI, Dockerfile and the installer use Node 22. commander and @clack/prompts are ESM-only and are loaded with `import()` from CommonJS. |
| D11 | Git | Branch `feat/cli-installer`. Conventional Commits. Commits are authored by the maintainer (GitHub `Yogs4R`; set `git config user.name/user.email` to the maintainer's identity in each new session). **No AI attribution:** no `Co-Authored-By` trailer, no session links. No push to `main` without asking (a push to `main` deploys to the live bot). |

### 11.3 Findings in the current code (each one is covered by a task)

| # | Finding | Where | Fix (task) |
| :--- | :--- | :--- | :--- |
| F1 | `WA_SESSION_DIR` is ignored: the session is always `<repo>/auth/whatsapp`. An npm install would lose the session on every `update`. | `src/lib/waClient.js:158` | `connectToWhatsApp({ sessionDir })` uses `paths.waSession()` (A3) |
| F2 | `temp/` uses `process.cwd()`, and `credentials/` + `temp/` use `__dirname`. Under PM2/systemd the cwd differs, and npm installs must not write into the package folder. | `src/handlers/adapters/waMediaAdapter.js:24`, `teleMediaAdapter.js:27`, `src/config/settings.js` | all paths come from `src/config/paths.js` (A1, A3) |
| F3 | `supabaseClient.js` throws **at require time** when keys are missing, so the whole app (and any CLI command that touches a service) crashes. This breaks the AGENTS.md rule "missing Supabase must fall back gracefully". | `src/lib/supabaseClient.js` | lazy client: no throw on require, a clear error on first use (A4) |
| F4 | Schema is incomplete: only 2 migrations exist. `finance`, `reminders`, `user_preferences`, `command_logs`, `api_quotas`, `ai_logs` exist only as SQL in the README (and use `uuid_generate_v4()`, which needs `uuid-ossp`). | `database/migration/`, README "Supabase Database Schema" | `00000000_base_schema.sql` + migration runner (C3) |
| F5 | Platforms can't be chosen: `startWhatsAppBot()` is **always** called, so a Telegram-only instance loops on a WhatsApp QR. Telegram/Discord/Slack start whenever a token is present. | `src/index.js:261` | `config.platforms` decides what starts; no `config.json` = today's behaviour (A5) |
| F6 | Node versions disagree: CI and Dockerfile use Node 20, `setup-vm.sh` installs Node 22. | `.github/workflows/ci.yml`, `Dockerfile` | Node 22 everywhere, `engines >= 22` (D10, D2, E1) |
| F7 | Env names drift and `settings.js` is mostly dead: it reads `WEATHER_API_KEY`, `SUPABASE_ANON_KEY`, `MONITOR_URL`, while the code uses `OPENWEATHER_API_KEY`, `SUPABASE_SECRET_KEY`, `MONITOR_URLS`. The version is hard-coded `1.0.0`. `TELEGRAM_SESSION_DIR` is unused. | `src/config/settings.js`, `.env.example` | `settings.js` reads `package.json` version and `paths.js`; wizard/doctor use the names the code actually reads (A1, B2) |


Found while doing Phase 9:

| # | Finding | Where | Fix |
| :--- | :--- | :--- | :--- |
| F8 | `openrouterClient.js` creates the OpenAI SDK client at require time; without `OPENROUTER_API_KEY` the SDK throws, which crashed `npm test` and would crash an instance without AI keys. | `src/lib/openrouterClient.js` | created on first use, clear error per call (A4, done) |
| F9 | `POST /webhook-release` compared `secret !== process.env.AUTO_BROADCAST_RELEASE`; with the variable unset, a request **without** a secret passed and could broadcast to every user. | `src/index.js` | `src/utils/webhookAuth.js`: unset secret = always 401, constant-time compare (done) |
| F10 | The AI system prompts and `info.main_intro` (id) named the maintainer as the bot's owner, so every self-hosted instance would introduce itself as the maintainer's assistant. | `src/lib/openrouterClient.js`, `src/services/aiHarnessService.js`, `src/locales/id.json` | `BOT_OWNER_NAME` (`src/utils/owner.js`), asked in `onboard --section general`; unset → no owner named. Creator credit in `/about` and `/donate` stays (done) |
| F11 | Every WhatsApp `connection.update` was logged as JSON, including the raw QR string, so anyone reading the PM2 logs could link the account while the QR was valid. | `src/lib/waClient.js` | the QR string is replaced by `[hidden]` in the log (done) |
| F12 | `pm2 restart --update-env` and `pm2 start` copy the caller's whole environment into PM2's dump file. | (fuenzer-lab pattern) | the CLI starts PM2 with a minimal environment (`src/service/run.js` `serviceEnv`) and restarts without `--update-env` (done) |

Found by the Codex review of the PR and while doing Phase 11:

| # | Finding | Where | Fix |
| :--- | :--- | :--- | :--- |
| F13 | After the lazy OpenRouter client (F8), three `if (!apiKey)` guards still referred to the removed variable: every AI call threw a `ReferenceError` (Codex P1). | `src/lib/openrouterClient.js` | guards read `process.env.OPENROUTER_API_KEY`; regression test with a fake SDK (`tests/config/openrouter.test.js`) (done) |
| F14 | With `platforms.telegram = false` but a token set, the monitor, reminder and briefing crons still sent Telegram messages (Codex P2). | `src/index.js`, `src/jobs/*` | the jobs get the Telegram bot only when it was launched; Telegram reminders are kept (not deleted) while Telegram is off (done) |
| F15 | `POST /webhook-release` without a JSON body answered 500 (Express 5 leaves `req.body` undefined). | `src/index.js` | `req.body \|\| {}`, so it answers 401 (done) |
| F16 | Baileys installs `libsignal` from GitHub, so `npm install` needs `git`. The old Dockerfile (slim image, no git) could not build. | `package-lock.json` | multi-stage Dockerfile with git in the deps stage; `install.sh` checks for git (done) |
| F17 | Containers sharing the data volume cannot see each other's PIDs, so the `bot.pid` lock did not stop `docker compose run … wa login` next to the running bot. | `src/cli/guard.js` | the lock records the host name and a 30 s heartbeat (mtime); a fresh lock from another host counts as held (done) |
| F18 | With Node from fnm, npm's global prefix is the versioned Node folder: `fuenzer-bot`, PM2 and the service's node path would break on a Node upgrade. | `install.sh`, `src/cli/service.js` | the installer uses the `~/.local` prefix with fnm; services use fnm's `aliases/default` node path when it matches (done) |
| F19 | The Docker image was 1.7 GB, far above the ~400 MB planned: `googleapis` (~208 MB, never required), build tooling that `btch-downloader` ships as runtime dependencies (~184 MB), sharp builds for every platform, source maps and type files, and a Debian base. | `package.json`, `Dockerfile` | `googleapis` removed; Alpine multi-stage build; `scripts/docker/prune-deps.js` drops unreachable packages and foreign sharp builds, then loads every direct dependency so a wrong cut fails the build. Result ~440 MB on disk, ~140 MB download; the floor is the Node binary (~124 MB) plus ffmpeg's libraries (~135 MB) (done) |
| F20 | Alpine's ffmpeg 9.x rejects `-vsync`, so animated stickers failed in the image; ffmpeg 4.x knows only `-vsync`. | `src/services/stickerService.js` | try `-fps_mode passthrough`, fall back to `-vsync 0` on "Unrecognized option" (done; checked with ffmpeg 4.4, 6.1, 9.1) |
| F21 | `DEFAULT_LANGUAGE` was read nowhere: new users always got English. | `src/services/languageService.js` | read at call time, fallback `en` (done). Note: a `user_preferences` row created by `/switch` takes the column default `en` and then wins over `DEFAULT_LANGUAGE` for that user. |
| F22 | The wizard and `.env.example` asked for keys no code reads (`DISCORD_CLIENT_ID`, `SUPABASE_PUBLISHABLE_KEY`, `GEMINI_API_KEY`, four `GOOGLE_*`, `FINANCE_API_KEY`, `MONITOR_INTERVAL`, `TELEGRAM_SESSION_DIR`). | `src/config/schema.js`, `.env.example` | removed; `OBSOLETE_KEYS` keeps them out of the wizard's import of an old `.env` (done) |
| F23 | The first deploy of the CLI (#53) failed: the deploy reset the checkout to the new code, then started the new CLI to run `npm ci`, but the server's `node_modules` was still the old one without `commander` (`ERR_MODULE_NOT_FOUND`). The pre-merge simulation copied the *new* `node_modules`, so it missed this. | `.github/workflows/ci.yml` | the deploy runs `npm ci` first when `fuenzer-bot --version` fails (#54). Lesson: simulate a deploy with the dependencies the server really has (`npm ci` from the old lockfile) (done) |
| F24 | `npm ci` takes 8–12 minutes on the live VM (the cloud container: seconds). The deploy ran it twice (guard + `update`), hit the 15 minute SSH timeout half way, and the cut-off `npm ci` kept running on the server; the next deploy's `npm ci` then failed with `ENOTEMPTY` in `node_modules`. | `src/cli/service.js`, `ci.yml` | `update` runs `npm ci` only when `package-lock.json` changed or a dependency is missing; SSH timeout 40 minutes (#55). The server was repaired by hand on 2026-12-15 (`rm -rf node_modules && npm ci`, in tmux) (done) |

### 11.4 Target layout

```
bin/fuenzer-bot.js            #!/usr/bin/env node → require('../src/cli')
install.sh                    curl installer (§11.7)
src/cli/
  index.js                    commander program; no args + no config + TTY → onboard
  onboard.js                  @clack/prompts wizard, sections (§11.6)
  doctor.js  checks.js        checks return { ok, detail, fix }; --quick skips network
  db.js                       migrate | status | sql (uses src/db/migrate.js)
  wa.js                       wa login (QR / pairing)
  service.js                  service install|uninstall, status, logs, restart, stop, update
  install-kind.js             cliPath(), installKind() → { root, git }, npx detection
src/service/
  index.js  pm2.js  systemd.js  run.js   (backend interface as in fuenzer-lab)
src/config/
  paths.js                    home dir, legacy detection, every path the app uses
  store.js                    load/save .env (600) and config.json; env bridge
  schema.js                   sections → env keys, required/optional, validators
  settings.js                 (kept, cleaned: version from package.json, paths from paths.js)
src/db/migrate.js             list files, fuenzer_bot_migrations, apply in a transaction
database/migration/00000000_base_schema.sql
tests/cli/*.test.js           node:test, no network
```

Rules for the code:
- CLI modules **lazy-require** the bot (`src/index.js`, Baileys, discord.js, googleapis, …) so `--help`, `doctor --quick` and the wizard start fast under `npx`.
- `src/index.js` keeps working when run directly (`node src/index.js`), because the live PM2 process runs it that way until migration (§11.9).
- Commands stay in `src/commands/<category>/`; the CLI adds no chat commands. `isAdmin()` stays the admin check and keeps reading `ADMIN_*` from `process.env`.

### 11.5 Config and secrets

- **Load order** (first wins): real environment → `.env` (home dir, or `<app>/.env` in legacy mode) → `config.json` bridged into `process.env`. The bridge sets only keys that are still unset, so the existing code that reads `process.env.X` keeps working without changes.
- **`.env` (secrets only, mode 600):** bot tokens, API keys, `SUPABASE_SECRET_KEY`, `DATABASE_URL`, `ENCRYPTION_KEY`, `AUTO_BROADCAST_RELEASE`, Google client secret. It is written atomically (temp file + rename, `chmod 600`), keys outside the wizard's sections are preserved, and values are quoted when needed.
- **`config.json` (settings):** `platforms` (`whatsapp|telegram|discord|slack: boolean`), `service` (`pm2|systemd|null`), `port`, `defaultLanguage`, admin IDs per platform, `WA_PHONE_NUMBER`, `BOT_WA_LID`, `DISCORD_CLIENT_ID`, monitor channels, `MONITOR_URLS`/`MONITOR_CRON`/`MONITOR_TZ`, `GEMMA_MODEL`, ElevenLabs voice/model IDs, RPM limits.
- **Relative paths** in `WA_SESSION_DIR` resolve against the home dir (new layout) or the app dir (legacy mode).
- **Never** print or log a secret value. Unit files and PM2 args contain no secrets: the bot reads `.env` itself. `doctor` prints only "set / not set" and the API's answer (such as the bot username).
- `ENCRYPTION_KEY` is generated (32 random bytes, hex) only if missing, and **never overwritten** (that would make the encrypted `chat_buffer`/finance data unreadable). The wizard warns about this.
- `AUTO_BROADCAST_RELEASE`: paste it, or generate one. If generated, show it once with the hint to store it as the GitHub secret of the same name.

### 11.6 Commands in detail

**`onboard`**: sections, each re-runnable with `--section <name>`. Enter keeps a saved value; secrets use masked input.
1. `platforms`: multiselect WhatsApp / Telegram / Discord / Slack.
2. `whatsapp`: phone number, admin numbers, then login (QR or pairing code, D8).
3. `telegram`: token (checked with `getMe`, which also fills `TELEGRAM_BOT_USERNAME`), admin IDs.
4. `discord`: token (`GET /users/@me`), client ID, monitor channels, admin IDs.
5. `slack`: bot token (`auth.test`), app token (`xapp-`), signing secret, monitor channels, admin IDs.
6. `database`: `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, optional `DATABASE_URL` (hint: use the Supabase **Session pooler** URI, which works over IPv4), then offer `db migrate`. Without `DATABASE_URL`, point to `fuenzer-bot db sql`.
7. `security`: `ENCRYPTION_KEY` (generate if missing), `AUTO_BROADCAST_RELEASE`.
8. `ai`: `OPENROUTER_API_KEY` (checked with `GET /api/v1/key`), `GEMINI_API_KEY`, `GEMMA_MODEL` (all optional).
9. `extras` (optional, grouped): ElevenLabs, Browserbase, Google/GAS, converters (remove.bg, HCTI, CloudConvert), OpenWeather, finance API, server monitor.
10. End: run `doctor --quick`, then offer `service install` (PM2 default, D3).

**`doctor [--quick]`**: one `✔`/`✖`/`!` line per check, and a fix line under each failure; exit code 1 if any required check fails.
- Always: Node ≥ 22, ffmpeg on PATH (fix: `sudo apt-get install -y ffmpeg` or `install.sh --provision`), `.env` exists with mode 600, required keys per enabled platform, WhatsApp session folder (exists, `creds.json` registered), `PORT` free (or held by our own service), install kind (warn when running from the npx cache).
- Network (skipped by `--quick`): Telegram `getMe`, Discord `/users/@me`, Slack `auth.test`, Supabase reachability + each table (`select … head`), OpenRouter `/key`. Paid or slow calls (ElevenLabs TTS, Browserbase sessions) are never made; only "key set" is reported.

**`start`**: refuses if the service is already running (PM2 `fuenzerbot` online, systemd active) or a PID lock in the home dir is held; then loads config and requires `src/index.js`.

**`wa login [--pairing]`**: refuses while the bot is running; connects with the session dir; QR in the terminal or an 8-character pairing code; exits once `connection === 'open'` and the creds are saved. `connectToWhatsApp` gets an options object (`sessionDir`, `mode`, `phoneNumber`, `onQr`, `onPairingCode`); the runtime path in `src/index.js` keeps its reconnect logic unchanged (see the AGENTS.md pitfalls).

**`db migrate [--baseline] | status | sql`**: files in `database/migration/` in name order; each file in its own transaction; recorded in `fuenzer_bot_migrations(name text primary key, applied_at timestamptz)`. `--baseline` records all files as applied without running them (for a database created by hand). `--dry-run` lists what would run. `db status` also compares each expected table's columns (`information_schema.columns`) and warns when a table with our name exists but looks like another app's (shared Supabase projects). There is **no** drop/reset command: the CLI never deletes tables. `00000000_base_schema.sql` is idempotent: `CREATE TABLE IF NOT EXISTS`, `gen_random_uuid()`, `ENABLE ROW LEVEL SECURITY`, and seeds `api_quotas` with `INSERT … ON CONFLICT DO NOTHING` (no `UPDATE` that would reset live limits).
- As built: `db migrate` (without `--baseline`) **refuses and changes nothing** when such a foreign-looking table exists. A whole run holds a `pg_advisory_lock`. Remote hosts always use TLS; the certificate is verified only when `DATABASE_CA_CERT` points to Supabase's CA file (Supabase certificates are not in Node's CA store). Errors never show the password. In the wizard, a database whose tables were made by hand gets "record as applied" as the default, unless tables are missing: then "run the migrations" (idempotent) is the default, and `--baseline` warns about the missing tables.
- In Docker the container is the service: `service`, `logs`, `restart`, `stop` and `update` print the matching `docker compose` command instead (`FUENZER_BOT_DOCKER=1`, set in the image).

**Service (`service install|uninstall`, `status`, `logs`, `restart`, `stop`)**: the same backend interface as fuenzer-lab (`unavailable`, `install`, `status`, `logs`, `restart`, `stop`, `uninstall`).
- PM2: `pm2 start <cliPath> --name fuenzerbot --interpreter <node> --kill-timeout 15000 --restart-delay 3000 --time -- start`, then `pm2 save` and, with boot, `pm2 startup` (sudo).
- systemd: `/etc/systemd/system/fuenzer-bot.service` with `User`, `Environment=HOME`, `FUENZER_BOT_HOME` if set, `WorkingDirectory=<home dir>`, `ExecStart=<node> <cliPath> start`, `Restart=always`, no secrets.
- `cliPath` is always the permanent install (global npm or git checkout), **never the npx cache** (`/_npx/` → error with "run `npm i -g fuenzer-bot` first").
- Switching backend uninstalls the previous one first; installing refuses when the other backend still runs the bot.
- **Legacy detection:** with no `service` in `config.json`, `status`/`restart`/`update` look for a PM2 process named `fuenzerbot` (the one started today with `pm2 start src/index.js`) and act on it.

**`update [--no-restart] [--hard]`**
- Git checkout: `git pull --ff-only` (refuses if the tree is dirty, unless `--hard`, which does `git fetch` + `git reset --hard origin/<branch>` like today's deploy; `.env`, `auth/`, `credentials/` are git-ignored and untouched), then `npm ci --omit=dev --no-audit --no-fund`, then restart.
- npm install: `npm i -g fuenzer-bot@latest`, then restart.
- Prints `old → new` version.

### 11.7 Installer (`install.sh`)

Based on fuenzer-lab's installer. Flags: `--version <x.y.z>`, `--skip-onboard`, `--allow-root`, `--uninstall`, `--provision`.
- Linux and macOS (`--provision` is Linux/apt only). Refuses root without `--allow-root`.
- Node ≥ 22 or install Node 22 with fnm (no sudo); global npm prefix falls back to `~/.local`.
- `npm install -g fuenzer-bot@<version>`, then `fuenzer-bot onboard </dev/tty` (curl-pipe safe).
- `--uninstall`: `fuenzer-bot service uninstall`, `npm rm -g fuenzer-bot`; keeps `~/.fuenzer-bot` and says so (WhatsApp session, keys).
- `--provision`: swap 4 GB if none, `apt-get update`, `apt-get install -y git curl unzip build-essential ffmpeg ca-certificates`, UFW allow SSH + `PORT` if UFW exists. No `apt upgrade` without asking (it can restart services).

### 11.8 CI, release and docs

- **`ci.yml`:** keep the sensitive-file guard and Gitleaks. Then a `check` job on Node 22: `npm ci`, `npm test`, `node --check` on all JS, `node bin/fuenzer-bot.js --help`, `bash -n install.sh`, `npm pack --dry-run`. Then a `deploy` job (main only, after `check`, `concurrency: deploy-vm`), using today's secrets **`HOST`, `USERNAME`, `SSH_KEY`** (optional `APP_DIR`, default `~/fuenzer-bot`), runs over `bash -l`:
  ```bash
  cd "$APP_DIR"
  [ -f bin/fuenzer-bot.js ] || { git fetch origin && git reset --hard origin/main; }   # first deploy only
  node bin/fuenzer-bot.js update --hard
  sleep 10; node bin/fuenzer-bot.js status | grep -q running || { node bin/fuenzer-bot.js logs -n 40; exit 1; }
  ```
  `deploy.yml` is removed (merged into `ci.yml`, so a deploy only happens after green checks). `ci.yml` also gets `workflow_call` for the release.
- **`auto-release.yml`:** trigger `v*.*.*`; check that the tag equals the `package.json` version; run CI; `npm publish --provenance --access public` (secret `NPM_TOKEN`, skipped with a warning when missing); GitHub Release with notes from `.github/changelog-config.json`; keep the `/webhook-release` broadcast (`VM_IP`, `AUTO_BROADCAST_RELEASE`).
- **`package.json`:** name `fuenzer-bot`, version `1.3.0`, `bin`, `files` (`bin`, `src`, `database`, `install.sh`, `.env.example`), `engines`, `author`, `repository`, `homepage`, `bugs`, `keywords`. New deps: `commander`, `@clack/prompts`, `picocolors`, `pg`. Check `npm pack --dry-run`: no `tests/`, `docs/`, `assets/`, `.env`, `auth/`.
- **Docs:** README.md + README.id.md Quick start (curl / npx / npm), the command table, and the new config location, replacing the "VM Deployment Tutorial" and "Updating Local Code" parts; new `docs/DEPLOY.md` (server setup, service, migration from the old layout, GitHub secrets); new `docs/RELEASING.md` (version bump, tag, `NPM_TOKEN`); update `docs/CICD.md`; `docs/ARCHITECTURE.md` gets a "Service & CLI" section; `AGENTS.md` gets the new layout, commands and data paths; `.env.example` lists the keys the code really reads.

### 11.9 Migrating the live server (maintainer runs it; the agent only prepares the commands)

The single checklist for going live. The agent **posts the exact commands and waits for approval** before anything touches the live server (PM2 process, `.env`, WhatsApp session). Server facts: §11.14.

**A. Before merging** (the merge deploys automatically, and these values change what the bot shows)

1. GitHub → Settings → Secrets and variables → Actions: `HOST`, `USERNAME`, `SSH_KEY` exist (used by the deploy job, as before); optional `APP_DIR` (default `~/fuenzer-bot`). For release broadcasts: `VM_IP`, `AUTO_BROADCAST_RELEASE`, optional `WEBHOOK_PORT` (docs/CICD.md).
2. Add two lines to the live `~/fuenzer-bot/.env` (agents never edit `.env`):
   ```bash
   printf '\nBOT_OWNER_NAME="Ridwan Yoga Suryantara (developer Fuenzer Studio & mahasiswa Sistem Informasi)"\n' >> ~/fuenzer-bot/.env
   printf 'MONITOR_LABELS=🌐 Fuenzer Apps,🌐 Fuenzer Studio,👨‍💻 Ridwan Portfolio\n' >> ~/fuenzer-bot/.env
   ```
   `BOT_OWNER_NAME` keeps the AI introducing itself as the maintainer's assistant and adds the "Run by" line to `/about`; `MONITOR_LABELS` keeps today's monitor names (otherwise the domains are shown). Optional: `MONITOR_TZ=Asia/Jakarta` if the server clock is not WIB (the monitor runs at 06:00 server time).

**B. Merge** → CI runs, then deploys with `update --hard`: the same PM2 process `fuenzerbot` restarts in **legacy mode** (`./.env`, `./auth`). Nothing to do by hand.

3. Check: `cd ~/fuenzer-bot && node bin/fuenzer-bot.js doctor --quick` and `pm2 logs fuenzerbot --lines 50`; send `/ping` and `/about` to the bot.

**C. Move to `~/.fuenzer-bot`** (any time after B; the bot is stopped for about a minute; not while a deploy runs)

4. CLI on PATH. Node is the NodeSource build with global prefix `/usr`, so a global link needs sudo; a plain symlink runs no npm scripts as root:
   `sudo ln -sf ~/fuenzer-bot/bin/fuenzer-bot.js /usr/local/bin/fuenzer-bot && fuenzer-bot --version`
5. Stop, copy (don't move: the old folders stay as a backup), switch:
   ```bash
   pm2 stop fuenzerbot
   mkdir -p ~/.fuenzer-bot && chmod 700 ~/.fuenzer-bot
   cp -a ~/fuenzer-bot/auth ~/.fuenzer-bot/          # no credentials/ folder on this server
   install -m 600 ~/fuenzer-bot/.env ~/.fuenzer-bot/.env
   fuenzer-bot service install --pm2        # replaces the old process; pm2 startup is already enabled
   fuenzer-bot status && fuenzer-bot doctor --quick && fuenzer-bot logs -n 50
   ```
   The WhatsApp session survives because its files are copied while the only socket is stopped. `WA_SESSION_DIR=./auth/whatsapp` (relative) now resolves inside `~/.fuenzer-bot`.
6. Optional, with the bot running: let later schema changes be applied with `db migrate` instead of pasting `db sql` into the SQL editor.
   ```bash
   fuenzer-bot onboard --section database   # DATABASE_URL (Supabase → Connect → Session pooler);
                                            # at "existing tables" choose "Record them as applied (runs no SQL)",
                                            # not the default "Run the migrations"
   fuenzer-bot db status                    # all files applied; missing tables (if any) are listed
   ```
   Never run `db migrate` without `--baseline` on this database (§11.14). The record goes into the bot's own table `fuenzer_bot_migrations` in `public`; Supabase's `auth.schema_migrations` and `realtime.schema_migrations` are not touched. Without the wizard: `fuenzer-bot db migrate --baseline` does the same.
7. Rollback: `pm2 delete fuenzerbot && mv ~/.fuenzer-bot ~/.fuenzer-bot.off && cd ~/fuenzer-bot && pm2 start src/index.js --name fuenzerbot && pm2 save`.

**D. First npm release** (docs/RELEASING.md)

8. npm account + automation token → repository secret `NPM_TOKEN`.
9. `package.json` already says `1.3.0`, so tag the merge commit instead of running `npm version` (RELEASING.md, "First release"): `git switch main && git pull && git tag -a v1.3.0 -m "v1.3.0" && git push origin v1.3.0`. `auto-release.yml` publishes to npm, writes the GitHub Release and broadcasts it. From then on `curl … | bash`, `npx fuenzer-bot` and `npm i -g fuenzer-bot` work.

**E. Later:** Phase 13 (landing page, DNS for `bot.fuenzer.web.id`); then the docs switch from the raw GitHub URL.

### 11.10 Landing page (Phase 13, after Phases 9 to 12)

`site/` in this repo: a static page for `bot.fuenzer.web.id` with the Quick start, features and links to the docs, deployed on **Cloudflare Pages**. The maintainer sets the custom domain and DNS after the first Pages deploy.
- Design comes from a **Google Stitch** mockup (prompt in §11.15). The agent builds `site/` from the exported mockup and keeps its look, but the content (commands, features, platforms) must match this repo.
- The build copies `install.sh` from the repo root to `site/install.sh` (served as `text/plain`), so the served script always matches `main`. Until DNS is live, docs use the raw GitHub URL.
- Assets: the logo (dark navy background, blue to cyan gradient robot head) goes in `site/` and `assets/images/`.
- `site/**` goes into the CI `paths-ignore`, so a site-only change does not deploy the bot.

### 11.11 Tests (no network, no tokens)

`node --test tests/cli/` is appended to `npm test`, and each test sets `FUENZER_BOT_HOME` to a temp dir.
- `.env` writer: mode 600, quoting (`#`, spaces, quotes, newlines), unknown keys preserved, atomic write.
- Config: load order, env bridge does not override, legacy detection, relative `WA_SESSION_DIR` resolution, `ENCRYPTION_KEY` never overwritten.
- Service: systemd unit text and PM2 args (contain no secret values, point at `cliPath`, never at `/_npx/`).
- Install kind: git vs npm vs npx detection.
- Migrations: file ordering, pending computation, baseline (with a fake client).
- Doctor: check formatting and the `--quick` filter (fake checks).
- Existing tests keep passing.

### 11.12 Roadmap

- [x] **Phase 9: Config & runtime foundation** (no behaviour change for the live bot)
  - [x] A1 `src/config/paths.js` + legacy detection; `settings.js` cleanup (F2, F7)
  - [x] A2 `src/config/store.js` + `schema.js`: `.env` read/write (600), `config.json`, env bridge
  - [x] A3 `waClient.js` takes `sessionDir` (F1); media adapters use `paths.temp()` (F2)
  - [x] A4 lazy Supabase client (F3), and the same for the OpenRouter client (F8)
  - [x] A5 `config.platforms` gates each platform in `src/index.js` (F5); DB crons are skipped with a warning when Supabase is not configured
  - [x] A6 tests for A1 to A5 (`tests/config/`, first step of `npm test`); `npm test` now passes without any `.env`
  - [x] Extra: release webhook rejects every request while `AUTO_BROADCAST_RELEASE` is unset (F9)
- [x] **Phase 10: CLI & service**
  - [x] B1 `package.json` (D1, D10), `bin/fuenzer-bot.js`, `src/cli/index.js`
  - [x] B2 `onboard` with sections (`platforms`, `general`, `whatsapp`, `telegram`, `discord`, `slack`, `database`, `security`, `ai`, `extras`, `service`), import of an old `./.env`; `wa login` (QR + pairing, `--reset` keeps a backup, D8); `BOT_OWNER_NAME` (F10)
  - [x] B3 `doctor` + `--quick`
  - [x] B4 `src/service/` (PM2 default, systemd), `status`/`logs`/`restart`/`stop`/`start`, single-instance guard (`bot.pid` + service check), legacy PM2 detection
  - [x] B5 `update` (git / npm, `--hard`)
  - [x] B6 tests (`tests/cli/`, 16 tests); verified in a container: PM2 install/status/logs/restart/stop/uninstall, replacing a pre-CLI `pm2 start src/index.js` process, `update` on a git clone (dirty refusal, `--hard`, fast-forward), wizard sections driven through a pty (Telegram token rejected by the real API → retry prompt)
  - Not verifiable here: systemd (no systemd in the container), a real WhatsApp login, `pm2 startup`. These go to the test VPS.
- [x] **Phase 11: Database & installer**
  - [x] Codex review fixes first (F13, F14)
  - [x] C1 `00000000_base_schema.sql` (F4): six tables, `gen_random_uuid()`, RLS, `api_quotas` seed with `ON CONFLICT DO NOTHING`
  - [x] C2 `src/db/migrate.js` + `db migrate [--baseline] [--dry-run] | status | sql`, `DATABASE_URL` in the wizard (`--section database`), refuses when a table with our name looks like another app's; tests against PostgreSQL 16 (`FZ_TEST_DATABASE_URL`)
  - [x] C3 `install.sh` (+ `--provision`, `--no-pm2`), `scripts/setup-vm.sh` wrapper; verified as a non-root user (no-sudo prefix, fnm, curl-pipe into the wizard, uninstall) and `--provision` in a fresh Ubuntu 24.04 container (apt, ffmpeg, PM2 service)
  - [x] C4 multi-stage Dockerfile + docker-compose (D9, F16, F17); verified: `run --rm … doctor`, `up -d`, webhook 401, cross-container lock, clean SIGTERM stop
  - Not verifiable here: swap and UFW on a real VM, `docker build` straight from Docker Hub (rate-limited in the cloud session; built from a mirror of the same image). These go to the test VPS.
- [x] **Phase 12: CI, release, docs**
  - [x] E1 `ci.yml`: sensitive-file guard, gitleaks, check (Node 22, PostgreSQL 16 service for the db tests, CLI smoke test, `bash -n` + shellcheck, `npm pack` contents), Docker build + smoke test, and `deploy` on `main` only after all of them (`update --hard`, then a `status` check). `deploy.yml` removed (F6)
  - [x] E2 `auto-release.yml`: tag must match `package.json`, runs `ci.yml`, npm publish with provenance (`latest`/`next`, skipped with a warning without `NPM_TOKEN` or when the version exists), GitHub Release notes, webhook broadcast (warning only on failure)
  - [x] E3 README.md, README.id.md, `docs/DEPLOY.md`, `docs/RELEASING.md`, `docs/CICD.md`, `docs/ARCHITECTURE.md` (§7.1 Service & CLI, AD-08), `AGENTS.md`, `.env.example` (F22)
  - [x] Docker size (F19, F20), `DEFAULT_LANGUAGE` (F21)
  - [x] E4 open the PR (only when the maintainer asks), then prepare the §11.9 commands
- [ ] **Phase 13: Landing page** (§11.10)
  - [ ] G1 maintainer makes the Google Stitch mockup (§11.15), then that section is deleted
  - [ ] G2 `site/` from the mockup, `install.sh` copied at build, CI `paths-ignore`
  - [ ] G3 Cloudflare Pages deploy; maintainer sets DNS for `bot.fuenzer.web.id`; docs switch from the raw URL

### 11.13 Rules for the agent continuing this work

- Reply to the maintainer in **Bahasa Indonesia**; code and docs in English (except `README.id.md`).
- Work on a feature branch (not `feat/cli-installer`, which is merged). **Never push to `main`** without asking: it deploys to the live bot. Open a PR only when asked.
- Commit as the maintainer, Conventional Commits (`type(scope): summary`), **no** `Co-Authored-By` or session links.
- Never ask for tokens in chat; never write secrets to the repo, logs, unit files or test fixtures. `.env`, `auth/`, `credentials/` are read-only for agents (AGENTS.md).
- Before any change on the live server, post the exact commands and wait.
- Keep `npm test` green after every phase; tests make no network calls.

### 11.14 Open questions and maintainer setup

- **npm:** no account setup yet and no `NPM_TOKEN`. Not needed until the `v1.3.0` tag (end of Phase 12). Without it, `auto-release.yml` skips the publish with a warning.
- **Cloudflare Pages + DNS** for `bot.fuenzer.web.id`: set by the maintainer after the first Pages deploy (Phase 13).
- **Test instance (recommended, not required):** a throwaway VPS owned by the maintainer, deleted after testing, with a test Telegram bot (BotFather). Discord/Slack only if convenient.
  - **Database:** both free-tier Supabase projects hold other apps' tables, so **no test Supabase project** and never run the migrations in those projects (generic names such as `finance` or `reminders` could clash). Instead: the migration SQL and runner are tested against a local PostgreSQL 16 in the cloud session (or a Docker `postgres:16` on the test VPS), and dropped with the container. The test VPS runs without the `database` section; `doctor` then shows the Supabase ✖ with its fix, which is itself a test. Production only ever gets `db migrate --baseline` (no SQL executed) because its tables already exist.
  - **WhatsApp:** no spare number. Do **not** link the live bot number to the test VPS (two companions would both answer). Either skip WhatsApp on the test VPS (wizard with Telegram only, which also proves F5), or link the maintainer's personal number briefly and unlink it afterwards in WhatsApp → Linked devices. The live WhatsApp path is covered by §11.9 (session files are copied, never re-linked) plus its rollback.
  - What runs without any VPS: the unit tests, `--help`, `doctor --quick`, `install.sh` in a container, PM2 service in a container (systemd needs a real VM).
- **Live server facts (2026-12-14):** non-root user, Node v22.23.5, PM2 7.1.1, app at `~/fuenzer-bot` (has `auth/`), `.env` has `WA_SESSION_DIR=./auth/whatsapp` (relative). After migration it resolves against `~/.fuenzer-bot`, i.e. `~/.fuenzer-bot/auth/whatsapp`, which is exactly where §11.9 copies the session, so `.env` needs no edit. Also: Ubuntu 24.04.5 (systemd available), Node/npm/PM2 from `/usr/bin` (global npm prefix `/usr` → `npm i -g` needs sudo), `pm2 startup` already enabled (`pm2-<user>` unit: `service install --pm2` must skip `pm2 startup` when it is enabled), ffmpeg 6.1.1 present, no `credentials/` folder, and the checkout has a modified `package-lock.json` (today's deploy runs `npm install`; `update --hard` resets it and `npm ci` keeps it clean).

### 11.15 Google Stitch prompt (TEMPORARY: delete this section once the mockup is done)

Paste the block below into Google Stitch together with the logo image. It fixes the content and the brand colours, and leaves layout, illustrations and motion to Stitch.

```text
Design a responsive landing page (desktop and mobile) for "Fuenzer Bot", an open-source, self-hosted
personal assistant bot that lives in your chats: WhatsApp, Telegram, Discord and Slack, all from one
Node.js process on your own server. Site: bot.fuenzer.web.id. Audience: developers who want their own
instance, plus the people who chat with it.

Brand (from the attached logo): a friendly rounded robot head with small side "ears", two glowing
round eyes and a smile, on a very dark navy background (#020B1F). Gradient from azure blue (#1E90FF)
to bright cyan/aqua (#2EE6E6), with a soft cyan glow on the eyes. Mood: calm, friendly, a little
playful ("slow and steady", a lazy butler that does the chores for you), but technically credible.
Dark theme first. Invent the layout, mascot poses, illustrations and section styling around this
theme, but make it look designed by a person with taste, not generated.

Avoid the generic "AI landing page" look:
- No purple/pink gradients, no aurora or blurred colour blobs, no glassmorphism cards everywhere,
  no neon glow on every element. Use the logo gradient sparingly (logo, one key accent, a few
  highlights); most of the page is navy, off-white text and one muted secondary tone.
- No grid of identical icon-title-sentence cards with emoji or generic line icons. Vary the
  feature sections: show real artefacts instead (a chat bubble with an actual morning briefing,
  a real command and its reply, a doctor output, a voice-note player).
- No fake social proof: no invented testimonials, user counts, star ratings, company logos or
  stats. No stock 3D renders, floating spheres or abstract "AI brain" art.
- No buzzword copy ("unlock", "supercharge", "seamless", "revolutionize", "next-gen",
  "AI-powered" in every line). Short, concrete, slightly witty sentences.
- No centered-everything layout with the same spacing for every section. Use a clear type
  hierarchy, asymmetric layouts where it helps, generous whitespace, and at most two typefaces
  (one sans-serif for text, one monospace for commands).
- The mascot can appear in a few small, purposeful moments (hero, empty state, 404), drawn in the
  same flat style as the logo, not as a 3D character.

Content to include (wording can be polished, facts must stay):
1. Hero: name, logo, tagline idea "Your personal bot for every chat. Self-hosted, in one command.",
   a terminal-style card with tabs for four install options:
     curl -fsSL https://bot.fuenzer.web.id/install.sh | bash
     npx fuenzer-bot
     npm i -g fuenzer-bot && fuenzer-bot onboard
     Docker: docker compose pull && docker compose run --rm fuenzerbot onboard
             (image ghcr.io/yogs4r/fuenzer-bot)
   with a copy button; buttons "Get started" (docs) and "GitHub" (github.com/Yogs4R/fuenzer-bot),
   plus a small text link to the npm package (npmjs.com/package/fuenzer-bot).
2. Platforms: WhatsApp, Telegram, Discord, Slack. One bot, one brain, the same commands everywhere,
   with a native "/" command menu on Telegram, Discord and Slack.
3. Features (cards):
   - Morning Sloth Briefing: buffers busy group chats and sends a short daily summary (Google Gemma)
     plus a voice note (ElevenLabs).
   - AI assistant with natural-language actions: "log 35k for coffee and remind me at 5"
     (finance, reminders, weather, prayer times, research). Runs on open-weight models through
     Adaption (DeepSeek, SEA-LION for Bahasa Indonesia) or OpenRouter; switch with /switch.
   - App integrations (via Swytchcode): each person connects their own apps with /connect and a
     one-time sign-in link, then asks in plain words ("create an issue: login button broken",
     "what's on my calendar tomorrow?"). Reads run at once; anything that creates, changes or
     deletes waits for the person's OK (buttons, or "yes" on WhatsApp). The bot never sees
     passwords or app tokens.
   - Privacy: group messages and finance data encrypted at rest with AES-256-GCM, auto-purged.
   - Cloud browser agent (/browse, via Browserbase): screenshot and summarize any page.
   - Media tools: stickers, converters, PDF merge, downloaders.
   - Finance tracker, reminders, weather and earthquake alerts.
   - Server uptime monitor: checks your sites on your own schedule and time zone, alerts once
     when a site goes down, once when it recovers, and a daily reminder while it stays down.
   - Bilingual: English and Bahasa Indonesia, with command aliases (/balance = /saldo).
3b. Integrations showcase (its own section, not a card): a calm wall of app names, grouped, as
   plain text chips or simple monochrome marks (this is a list of what you can connect, not
   social proof; no "trusted by"):
     Google: Gmail, Calendar, Drive, Sheets, Meet, Analytics, BigQuery, YouTube
     Work: Notion, Slack, Jira, Basecamp, Cal.com, Zoom, HubSpot, Salesforce
     Developers: GitHub, Sentry, PagerDuty, Netlify
     Social: LinkedIn, X, Instagram, Threads, Reddit
   with the line "…and 47 apps in all that you connect with one sign-in". Next to it, one
   real artefact: a chat bubble where the bot asks "Create an issue in GitHub? Yogs4R/fuenzer-bot ·
   Login button broken on mobile" with two buttons "✅ Run" and "❌ Cancel", then a reply
   "✅ Done. Issue #12 created".
4. "How it works" in 3 steps: Install -> Onboard wizard (choose platforms, paste keys, scan the
   WhatsApp QR or enter a pairing code) -> Runs in the background (PM2, systemd or Docker).
5. A terminal demo block showing the CLI:
   fuenzer-bot onboard | doctor | status | logs -f | restart | update | wa login | db migrate
   | integrations add "Google Calendar"
   and a sample "doctor" output with green check marks and one red cross with a fix hint.
6. Self-hosted and open source: your keys stay on your server (~/.fuenzer-bot), MIT license,
   Supabase for data (the wizard creates the tables), Node.js 22 or the Docker image.
7. FAQ (short): Do I need all four platforms? (No, pick any.) Is it free? (Open source; you bring
   your own API keys.) Where is my data? (Your server and your Supabase project.)
8. Footer: GitHub, npm, docs, license, "Made by Yogs4R".

Constraints: static page (will be built as plain HTML/CSS, hosted on Cloudflare Pages), fast, no
login, accessible contrast on the dark background, monospace font for commands, readable on a phone.
```

---

## 12. Backlog (not scheduled)

Settings that were removed from the wizard and `.env.example` in Phase 12 (F22) because no code read them. Each comes back **together with the code that uses it**, so the wizard never asks for a key that does nothing. When one is added: put it in `src/config/schema.js` (right section, `secret` flag), remove it from `OBSOLETE_KEYS`, add it to `.env.example`, and give `doctor` a check if the key can be verified.

| Key(s) | Feature idea | Notes |
| :--- | :--- | :--- |
| ~~`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`, `GOOGLE_API_KEY`~~ | ~~Google OAuth for the user's own Sheets or Calendar.~~ | **Dropped (2026-12-15):** covered by the Swytchcode integrations (§13): each person connects Google Calendar or Sheets with `/connect`, and Swytchcode keeps the OAuth tokens, so the bot needs no `googleapis`, no token store and no consent flow of its own. An automatic job without AI (e.g. a monthly finance export to Sheets) can call `swytchcodeService.runTool` directly. The keys stay in `OBSOLETE_KEYS`; the customer-service sheet keeps using the Apps Script Web App (`GAS_WEBAPP_URL`). |
| ~~`DISCORD_CLIENT_ID`~~ | ~~Discord slash commands in the command picker.~~ | **Done (2026-12-15)** without a new key: the bot registers its slash commands at start through `client.application` (`src/handlers/adapters/commandMenus.js`, list in `src/commands/catalog.js`); Telegram and Slack menus come from the same list (§13.12). `DISCORD_CLIENT_ID` stays in `OBSOLETE_KEYS`. |
| ~~`MONITOR_INTERVAL`~~ | ~~Configurable server-monitor schedule.~~ | **Done (2026-12-15)** as `MONITOR_CRON` (cron, default `0 6 * * *`) + `MONITOR_TZ` (IANA zone, default server time) in `src/services/monitorAlertService.js`. Invalid values warn and fall back (bot, wizard check, `doctor` warning). Alerts: once when a site goes down, once when it recovers, a reminder at most once a day while it stays down (state in memory; a restart reports a site that is still down again). A run that is still going skips the next tick. `MONITOR_INTERVAL` stays in `OBSOLETE_KEYS`. The wizard offers server time, WIB/WITA/WIT, UTC, or any typed IANA zone. `MONITOR_LABELS` (same order as `MONITOR_URLS`, default the domain) replaces the three labels that were hard-coded in `monitorService.js`. |

### Other backlog items

| Item | Feature idea | Notes |
| :--- | :--- | :--- |
| ~~Docker image on `ghcr.io`~~ **Done (2026-12-15)**: `.github/workflows/docker-publish.yml`, called by `auto-release.yml` and runnable by hand for an existing tag; `linux/amd64` only (ARM servers build from source; a multi-arch image is a later option). | Publish a ready-made image as `ghcr.io/yogs4r/fuenzer-bot` (tags `1.3.0`, `1.3`, `latest`) so Docker users run `docker pull` instead of building on a small VM (5–10 min). | One job in `auto-release.yml` after CI passes: `docker/login-action` with `GITHUB_TOKEN` (`permissions: packages: write`), `docker/build-push-action` with the existing `Dockerfile`; no new secret. Make the package public once in the repo's Packages settings. `docker-compose.yml` gets `image: ghcr.io/yogs4r/fuenzer-bot:latest` next to `build: .`; README/DEPLOY Docker sections and `docs/RELEASING.md` mention the pull. Start after the maintainer has rotated `NPM_TOKEN` to a granular token (v1.3.0 follow-up). |

---

## 13. Holiday Hacks: Swytchcode integrations + Adaption models (deadline 2027-01-01)

Status: **planned, not started.** The maintainer gives the go before any code is written.

### 13.1 Event

- Holiday Hacks (https://luma.com/holiday-hacks), virtual, "one month to build a startup". Deadline **2027-01-01** (time zone to confirm on the event page).
- Rules on the page: team of fewer than 3, project must be open source (fuenzer-bot is MIT). An existing project is allowed (no rule against it).
- Sponsor tracks we target:
  - **Swytchcode:** $400 first place; $2,000 credits to the winner, $1,000 to runners-up; $500 credits to every participant.
  - **Adaption Labs:** $1,250 credits for every participant who signs up through the event referral link (the maintainer has it); $1,000 credits + Builder tier per member of the team that "makes the best use of Adaption".
- Submission: the public repo and a write-up. The event page lists no other requirement; a demo video is **optional** unless the organizers ask for one (check the submission form).

### 13.2 What we build (summary)

1. **Adaption as an AI provider next to OpenRouter.** OpenRouter stays the default provider; Adaption is the **brain of the AI Harness** (tool calling and the multi-step agent loop) whenever its key is set, with OpenRouter as the fallback (§13.4).
2. **Swytchcode integrations in the AI Harness.** The harness gets generic integration tools, so the bot can act in apps the owner enabled (GitHub, Notion, Gmail, Slack, ... out of 400+), on behalf of the person chatting.
3. **Our own approval flow**: any action that writes, sends or deletes waits for a confirmation in chat: buttons on Telegram, Discord and Slack, a typed answer on WhatsApp.
4. **Owner setup** in the `onboard` wizard and checks in `doctor`; docs, tests with fakes, demo video.

### 13.3 Adaption (verified in the docs on 2026-12-15)

- Docs: https://docs.adaptionlabs.ai. Base URL `https://api.prod.adaptionlabs.ai/api/v1`, `Authorization: Bearer pt_live_...`, env var `ADAPTION_API_KEY`. OpenAI-compatible: Chat Completions and the Responses API. "Stacks" (`stack:<slug>`) work only through the Responses API.
- Models we use (credits per 1M tokens, input / output; cached input is cheaper). Gemma stays on OpenRouter.

  | Alias | Model ID | Context | Input | Output | Images | Use in fuenzer-bot |
  | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
  | `deepseek` | `deepseek-v4.1-flash-1017` | 1M | 0.045 | 0.14 | no | **harness brain** (default `AI_HARNESS_MODEL`), cheap, long context |
  | `glm` | `glm-5.3-flash` | 1M | 0.15 | 0.50 | yes | general chat with images |
  | `sealion` | `nemotron-SEA-LION-v4.8-120b-a12b` | 262k | 0.08 | 0.45 | no | **Bahasa Indonesia** and other Southeast Asian languages |
  | `sealion-plus` | `qwen-SEA-LION-v5-397b-a17b-plus` | 262k | 0.55 | 3.50 | yes | premium SEA-LION |

  The list can differ per API key: `GET /models` decides at runtime. Responses are not stored unless `store: true`.
- **(verify)** which models support function calling through Chat Completions (the docs only show it on the Responses API with `qwen3.5-397b`). If Chat Completions has no tools for a model, the harness uses `client.responses.create` for that provider (the `openai` package supports it).
- Optional stretch, if time is left: an Adaption **stack** or Adaptive Data dataset for the finance/reminder parser, built from a **synthetic** dataset ("Invent"), never from real chats.

### 13.4 Choosing the provider

**Owner (wizard, `ai` section):**
- Which providers are on: OpenRouter, Adaption or both (a provider is on when its key is set).
- `AI_PROVIDER` = `adaption` | `openrouter`: the default for new users and for background jobs.
- `AI_DEFAULT_MODEL` and `GEMMA_MODEL` (summary model), picked from the models of the enabled providers (the wizard reads `GET /models` to check the key and list the models).
- `AI_FALLBACK` = `on` (default) | `off`: when the provider fails (credits used up, 5xx, timeout), retry once with the other provider's equivalent model, if its key is set. Logged in `ai_usage` with the provider name.
- `doctor`: checks each key against `/models`; warns when `AI_DEFAULT_MODEL` or `GEMMA_MODEL` is not offered.

**Users (chat), building on the existing `/model_info` and `/switch <alias>`:**
- `AI_MODELS` in `src/services/aiPreferenceService.js` gets a `provider` field. `/switch` stays per user (stored as today); the provider follows the model. No separate "provider switch" command: users pick a model, not a vendor.
- Model list after the change (`type` is only a label in `/model_info`, nothing is locked):

  | Group in `/model_info` | Aliases |
  | :--- | :--- |
  | Default (OpenRouter) | `gpt-oss` |
  | Free (OpenRouter) | `nvidia-nano`, `mammoth`, `nvidia-nemotron` |
  | Premium (OpenRouter) | `gemma4` |
  | Adaption (hosted open-weight, paid from credits) | `deepseek`, `glm`, `sealion`, `sealion-plus` |

- The OpenRouter `deepseek` (`deepseek/deepseek-v4.1-flash-1017`) is **removed**; the alias `deepseek` now means Adaption `deepseek-v4.1-flash-1017`. Users whose saved model is the old id get the Adaption one when its key is set, else the default.
- Only models whose provider has a key are listed or accepted.
- The image-capable list (`visionModelsAliases`) becomes `gemma4`, `glm`, `sealion-plus`.

**Harness brain (the combination):**
- `AI_HARNESS_MODEL` (wizard): default `deepseek` (`deepseek-v4.1-flash-1017`) on Adaption when `ADAPTION_API_KEY` is set, otherwise the user's own model (today's behaviour).
- A user who picked a model with `/switch` keeps it for the conversation; if that model fails on tool calling or the request needs integrations (§13.8), the turn continues on the harness brain.
- Fallback chain for every harness turn: user's model (if chosen) → harness brain (Adaption) → `gemma4` (OpenRouter). Each step is logged with its provider.
- The harness loop becomes multi-step (today it does one round of tools): up to 4 rounds, so `integration_search` → `integration_run` → answer fits in one message.

**Code:** `src/lib/openrouterClient.js` becomes a small provider registry (`src/lib/aiClients.js`): one lazily created OpenAI client per provider (base URL + key), `clientFor(modelId)`. No client is created at require time; a missing key fails the call with a clear message (AGENTS.md rule).

### 13.5 Swytchcode (verified in the docs on 2026-12-15)

- Docs: https://docs.swytchcode.com. Swytchcode is a tool-calling execution layer: it validates the input, applies policies, signs in to the app and retries.
- The SDK `@swytchcode/runtime` runs tools **only if they are enabled in the project's `.swytchcode/tooling.json`** (fail-closed). Enabling is done by the owner with the CLI (`swy get <integration>`, `swy add <tool_id>`). The bot cannot enable an app on its own.
- Auth for the bot: `SWYTCHCODE_TOKEN` (API key `swy_key_...`, read from the environment).
- Multi-tenant: `connect({ provider, tenantId })` returns `{ url }`: a one-time sign-in link valid for 10 minutes. After sign-in, Swytchcode keeps the user's app token; the bot never sees it. `exec(toolId, args, { tenantId })` runs a tool for that user; `disconnect({ provider, tenantId })`.
- **No webhook** when a sign-in completes: the next call for that tenant stops failing with `tenant_not_connected` (or the CLI: `swy auth status --tenant <id>`).
- For LLMs: `client.tools.get({ toolkits: [...] })` returns tool definitions; the MCP profile has `swytchcode_discover` / `swytchcode_info` / `swytchcode_exec`.
- Billing (free plan): 1,000 live executions/month, 10 connected end users. **An end user is one `tenantId`** (one person connecting several apps counts once). Dry runs and `--explain` are free.
- **(verify)** before coding, with a real key:
  - which JS surface is current: `new SwytchcodeRuntime().execute({ tool, input })` or the named `exec` / `connect` exports;
  - whether the SDK needs the `swy` CLI installed (it says it uses the same engine) and where it looks for `.swytchcode/` (it must live under the data home from `src/config/paths.js`, e.g. `~/.fuenzer-bot/swytchcode/`, not the app folder);
  - the exact format of `tools.get` (OpenAI tool schema or not);
  - whether calls go through Swytchcode's servers (privacy note in the docs and the wizard).

### 13.6 Access mode, tenants and groups

- `SWYTCHCODE_ACCESS` = `admin` (**default**) | `users`, chosen in the wizard.
  - `admin`: only `isAdmin()` users. They all share **one** tenant (`owner`): the owner's own connected accounts, **one** end user on the plan no matter how many people use the bot.
  - `users`: every person gets their own tenant (`<platform>:<userId>`, e.g. `tg:12345`) and connects their own accounts. **Each person who connects counts as one end user** (free plan: 10). Per-person daily limit `SWYTCHCODE_USER_DAILY_LIMIT` (default 20 executions). The same person on two platforms is two tenants (linking identities is out of scope).
- **User limit:** `SWYTCHCODE_MAX_USERS` (default 10, the free plan; the owner raises it on a paid plan). The bot keeps the list of connected tenants in the data home (`swytchcode/tenants.json`, no secrets) and checks it **before** sending a sign-in link:
  - Already connected people can always reconnect or add another app (one person counts once).
  - Person number 11 gets a friendly reply instead of a link: "Integrations are full right now (10 of 10 people). Ask the admin to free a slot." (bilingual). The admins get one notice per day: "Someone asked for integrations but all 10 slots are used."
  - If Swytchcode itself refuses (limit reached on its side), the same friendly reply is used.
  - Admin: `/integrations users` lists the connected people (platform, name, apps, last use); `/integrations remove <user>` disconnects their apps and frees the slot. **(verify)** that disconnecting every app frees the end-user slot on Swytchcode's side.
- The tenant comes from the sender (server side), never from the message text.
- **Groups** (WhatsApp group, Telegram group, Discord channel, Slack channel):
  - Integration actions work, but always for the **person who asked** (their tenant), never "the group".
  - Sign-in links are **never** posted in a group: DM on WhatsApp (sender JID), Telegram (works only if the person has started the bot; else the bot replies "open a chat with me first" with a deep link), Discord (`user.send`, or an ephemeral reply), Slack (`chat.postEphemeral` or a DM).
  - Results go to the requester's **DM**; the group gets a short "sent to your DM" (decided). The same applies to the approval request: it is sent by DM, so private details never show in the group.

### 13.7 Chat flow

- `/integrations` (`/integrasi`): the apps the owner enabled, each with ✅ connected / ❌ not connected for the person asking. With `admin` mode and a non-admin: "not available".
  - Works with any number of apps: the person's **connected apps first**, then the rest, **10 per page** (one short line each).
  - `/integrations <word>` searches by name (e.g. `/integrations note` → Notion, OneNote); `/integrations 2` shows page 2.
  - Telegram, Discord and Slack get ◀ / ▶ buttons that edit the same message; WhatsApp gets "Type /integrations 2 for more".
  - The footer shows the total ("426 apps enabled") and how to connect one.
- `/connect <app>` (`/hubungkan`): sends the sign-in link by DM (button on Telegram/Discord/Slack, link on WhatsApp), valid 10 minutes, then a **"I've signed in" / "Sudah login"** button (WhatsApp: reply `sudah`/`done`). The bot then checks with one cheap read call (or `auth status`) and answers "✅ GitHub connected" or "not yet, try again".
- `/disconnect <app>` (`/putuskan`).
- Natural language through the AI Harness ("make a GitHub issue: login button broken on mobile"). If the app is not connected, the bot answers with the `/connect` step instead of an error.
- Which apps: the owner picks them in the wizard (`integrations` section): a short list of suggestions (GitHub, Notion, Gmail, Google Calendar, Slack, Linear, Trello) plus any id from https://www.swytchcode.com/apis. The wizard runs `swy get` / `swy add` for the chosen tools (read tools + selected write tools). `fuenzer-bot integrations list|add|remove` does the same without the wizard.

### 13.8 AI Harness: generic integration tools

- Two tools only, so the prompt stays small whatever the number of apps:
  - `integration_search({ query })`: searches the **enabled** tools (from `tooling.json` / `tools.get`) and returns the few best matches with their input schema.
  - `integration_run({ tool, input })`: validates `tool` against the enabled list and `input` against its schema (zod), then runs it with the sender's tenant.
- Read-only tools run directly. Tools that write, send or delete go through the approval flow (§13.9). A tool counts as writing unless its id or method is clearly a read (`get`, `list`, `search`, `read`); the owner can override per tool in config.
- Results are trimmed before they go back to the LLM (size limit) and are never stored in Supabase. Nothing from `chat_buffer` or finance data is sent to an integration unless the user asked for exactly that in the same message.
- Logged like other tools (`cmd_usage` / `ai_usage`): tool id, tenant, ok/error, never the arguments' content.

### 13.9 Approval flow (our own, all platforms)

- `src/services/approvalService.js`: pending requests in memory (like `mergeSessions`): `{ id, platform, chatId, userId, tenantId, tool, input, summary, expiresAt }`. Expires after **5 minutes**, one use only, cleared on restart (safe default).
- Message: what will run, in plain words ("Create an issue in *Yogs4R/fuenzer-bot*: title …, body …"), in the user's language.
  - **Telegram:** inline keyboard ✅ Run / ❌ Cancel (`callback_query`, data `apr:<id>:y|n`); the message is edited to "Done" / "Cancelled" / "Expired".
  - **Discord:** `ButtonBuilder` buttons (customId `apr:<id>:y|n`), `interaction.update`.
  - **Slack:** Block Kit buttons, `app.action('apr_yes'|'apr_no')`, `respond({ replace_original: true })`.
  - **WhatsApp:** "Reply *yes* to run or *no* to cancel" (accepts ya/yes/y, batal/no/n/cancel), only from the same person in the same chat; any other message leaves it pending until it expires.
- Only the requester can answer; admins cannot approve for someone else.
- The approval layer is generic, so other risky actions can use it later (e.g. `/broadcast`).

### 13.9a Verified with the real keys (H1, 2026-12-15)

**Adaption**
- `GET /models` lists the models of §13.3; the DeepSeek id is **`deepseek-v4.1-flash-1017`** (the docs page said `deepseek-v4-flash`).
- **Chat Completions with `tools` works** on all four models we use (`deepseek-v4.1-flash-1017`, `glm-5.3-flash`, `nemotron-SEA-LION-v4.8-120b-a12b`, `qwen-SEA-LION-v5-397b-a17b-plus`): "catat 35rb buat kopi" → `add_transaction({amount: 35000, note: "kopi"})` in 0.8–2 s. The responses carry `reasoning_content`; the bot ignores it. So the existing `openai` client works with only a different base URL and key; no Responses API needed.
- Dev note: in a Claude Code cloud session, Node's `fetch` must run with `NODE_USE_ENV_PROXY=1` so the proxy adds the key. Not needed on a real server.

**Swytchcode** (CLI 2.28.3, runtime SDK 1.2.1)
- The SDK `@swytchcode/runtime` is a thin wrapper that runs the `swytchcode` CLI with **`spawnSync`**, which would block the bot's event loop. **Decision: no SDK.** `src/services/swytchcodeService.js` runs the CLI itself with async `child_process.spawn` (JSON on stdin/stdout, timeout, one call at a time per tenant).
- The CLI comes from the npm package `swytchcode` (pinned): a static Go binary per platform (`linux-x64`, `linux-arm64`, also fine on Alpine), about 21 MB. Path override `SWYTCHCODE_BIN`.
- Account: `SWYTCHCODE_TOKEN` (`Authorization: Bearer swy_key_...` to `https://api-v2.swytchcode.com`). The maintainer's workspace is on **Business** (event offer, 3 months): 1,000,000 executions/month, 10,000 end users, approvals included. Defaults for other installs stay the free plan's (`SWYTCHCODE_MAX_USERS=10`).
- Project folder: `swytchcode init --project <data home>/swytchcode --mode production --editor none --non-interactive` creates `.swytchcode/tooling.json`. Every CLI call runs with that folder as `cwd`.
- Apps: `search <name> --json` → `["GitHub"]`; GitHub, Notion and Google Calendar exist. `get <provider> --non-interactive --yes` fetches the bundle; `list methods <provider> --json` → `{methods: [{canonical_id, http_method, endpoint, summary, added}]}` (GitHub alone: 1,199 methods). `add method <id>` enables one; `list tooling --json` lists enabled ones.
- **Read vs write:** `http_method` decides it: `GET`/`HEAD` read (runs directly), everything else writes (approval).
- Input schema: `info <id> --json` → `[{..., http_method, inputs: [{name: {LOCATION: path|query|body, REQUIRED, TYPE, schema}}], requires_connected_account}]`. We turn `inputs` into a JSON schema for the LLM and split the arguments into `{params, body}` for `exec`.
- Run: `exec <id> --stdin --json --tenant <id>` with `{"params": {...}, "body": {...}}` on stdin. **`--stdin` is required**: without it the CLI ignores stdin and fails with "missing required field" (found in the VPS test; `--dry-run` shows the built request without calling the app). Execution is local (the "kernel" reads local files); for OAuth apps it refreshes the user's token from Swytchcode, then calls the app's API from our server.
- Errors: JSON on stderr `{error, category, suggested_action, docs_url}`; exit 3 with `category: "tenant_not_connected"` when the user has not connected the app → the bot answers with the `/connect` step.
- Sign-in: `auth connect <provider> --tenant <id> --json` → `{authorization_url: "https://auth.swytchcode.com/?state=...", connected_account_uuid, provider_slug, tenant_id}`. `auth status --tenant <id>` is text only ("has no connected accounts") and `auth disconnect <provider> --tenant <id>` disconnects. Connected-check after "I've signed in": `auth status --tenant` text, matching the provider name.
- Dev note: the Go binary ignores the cloud session's proxy, so tests in a cloud session go through a local forwarder (`SWYTCHCODE_API_URL=http://127.0.0.1:<port>`). Not needed on a real server. Unit tests use a fake CLI script (`SWYTCHCODE_BIN`), no network.

### 13.10 Decisions (2026-12-15)

1. Results of integration actions asked in a group, and their approval requests, go to the requester's DM.
2. Demo apps: GitHub, Notion and Google Calendar (if it is in the Swytchcode directory). A video only if the organizers require it.
3. OpenRouter stays the default provider for new installs; Adaption is the harness brain when its key is set (§13.4). Adaption models: `deepseek-v4.1-flash-1017`, `glm-5.3-flash`, `nemotron-SEA-LION-v4.8-120b-a12b`, `qwen-SEA-LION-v5-397b-a17b-plus`. The OpenRouter DeepSeek model is removed.
4. `SWYTCHCODE_ACCESS` defaults to `admin`; `users` is opt-in in the wizard, with `SWYTCHCODE_MAX_USERS` (default 10).

### 13.11 Tasks (one PR per group, in order)

- [x] H1 **Verify** the §13.3 / §13.5 (verify) items with the real keys (maintainer creates `ADAPTION_API_KEY` and `SWYTCHCODE_TOKEN`; the agent asks for them through the session's credential form, never in chat).
- [x] H2 **Adaption provider**: `aiClients.js` registry, `provider` on `AI_MODELS`, the new model list (OpenRouter DeepSeek removed, saved old id mapped), `AI_PROVIDER` / `AI_DEFAULT_MODEL` / `AI_HARNESS_MODEL` / `AI_FALLBACK`, multi-step harness loop with the fallback chain, summary via `GEMMA_MODEL`, wizard + `doctor` + schema + `.env.example`, tests with a fake OpenAI client.
- [x] H3 **Approval service** + the four platform adapters (Telegram, Discord, Slack buttons; WhatsApp text), tests with fake chats.
- [x] H4 **Swytchcode service** (lazy SDK load, tenant rules, access mode, user limit + friendly full message, daily limit, `.swytchcode/` and `tenants.json` under the data home), `/integrations` (paging, search, buttons), `/connect`, `/disconnect`, admin `/integrations users|remove` in `src/commands/integrations/` (bilingual aliases), DM delivery for groups, wizard `integrations` section, `fuenzer-bot integrations list|add|remove`, `doctor` check, tests with a fake runtime.
- [x] H5 **Harness tools** `integration_search` / `integration_run` with approval, zod validation, trimming, logging.
- [x] H6 **Docs**: README / README.id (Integrations section, providers), ARCHITECTURE (new AD for the approval flow and the tenant rule), DEPLOY, `.env.example`; Docker image check (if the `swy` CLI is needed, it goes into the image).
- [ ] H7 **Submission**: ~~release v1.4.0~~ (done 2026-12-15: npm, `ghcr.io/yogs4r/fuenzer-bot:1.4.0`, GitHub Release, bot announcement), write-up; demo video only if required (connect GitHub from Telegram, approve with a button, a Notion page from WhatsApp, a SEA-LION reply in Bahasa Indonesia).

### 13.12 Status and what is left (2026-12-15, end of the build session)

Done on `feat/holiday-hacks` (79 tests pass, no network in tests):
- H2 Adaption provider and harness brain; H3 approvals on all four platforms; H4 `swytchcodeService` (async CLI, no SDK), `/integrations` (`/integrasi`), `/connect` (`/hubungkan`), `/disconnect` (`/putuskan`), admin `/integrations users|remove`, wizard section `integrations`, `fuenzer-bot integrations list|add|remove`, doctor checks; H5 `integration_search` / `integration_run`; H6 README, README.id, ARCHITECTURE `[AD-12]` / `[AD-13]`, AGENTS, `.env.example`.
- Checked live in the cloud session: Adaption DeepSeek searched and ran the GitHub tools through the real Swytchcode CLI; a write asked for approval; an unconnected account got the `/connect github` step. `doctor` showed the token as valid.

Follow-ups built the same day (decisions from the maintainer):
- `/integrations` pages with ◀ / ▶ buttons that edit the same message (Telegram, Discord, Slack); WhatsApp keeps `/integrations 2`.
- After `/connect`, an **"I've signed in" / "Sudah login"** button checks the connection (`auth status`); on WhatsApp the user replies `sudah` / `done` within 10 minutes.
- App names: an exact name or slug, or a single match, is used directly; when several apps match (`cal` → Cal.com and Google Calendar) the bot asks which one (buttons, or a `/connect <slug>` list on WhatsApp), never guesses. Matching order: exact, name prefix, word prefix or initials (`gcal`), substring, then a one-letter typo only when nothing better matched (`note` → Notion or OneNote).
- User limit full: the admins **of the platform where the request came from** get one DM a day (decision A).
- WhatsApp groups: the sign-in link and approvals go by DM to the sender, first the phone JID, then the LID JID (Baileys 6.7 can send to `@lid`); only if both fail does the group get "open a private chat with me". `user_preferences.user_id` stores the WhatsApp JID (LID or phone form); it is an id, not a LID → phone map, so the bot accepts either id when the person answers.
- `/info` has an "App integrations" section; the `/admin` menu lists `/integrations users|remove`.
- Buttons are routed by prefix through `messengerService.onChoice` (`apr:` approvals, `int:` integrations).
- After the first VPS test (maintainer): the CLI is called with `exec --stdin` (inputs were ignored without it); tool arguments in the wrong place are moved (Gemma put `owner`/`repo` inside `body`); no RPM line in the AI footer; an empty model answer is asked once more.
- **App names and sign-in types** (found while checking the full Swytchcode catalog, fixed 2026-12-15): tool ids do not always start with the app's slug (Google Calendar → `calendar.*`, Google Sheets → `google_sheets.*`, Cal.com → `cal_v2.*`), and each CLI command accepts different names (`auth connect` takes `google-calendar` or the display name, `list methods` takes `calendar` or the display name). The bot now passes the display name to the CLI everywhere, keeps a kebab-case slug for people (`/connect google-calendar`), and finds a tool's app from its `integration` field, never from the id prefix. `list methods` is filtered to the app's own methods (it also returned other apps' methods that mention the name). `/connect` explains apps that sign in with an API key (Stripe, Airtable: a secret would have to be typed into the chat) or that need a one-time workspace setup (Todoist, Asana, Google Cloud); `integrations add` warns about both. The wizard suggests only apps with an OAuth sign-in (Linear and Trello were removed: they are not in the catalog).
- **"/" command menus** from one list, `src/commands/catalog.js`: Telegram `setMyCommands` at start (commands that run without input; admin commands only in admin chats; en + id), Discord global slash commands at start (input as one optional/required `input` option; admin commands hidden from non-admins of a server), Slack `app.command` handlers plus `fuenzer-bot menus slack` for the app manifest (Slack built-ins `/me`, `/remind`, `/feedback`, `/browse` become `/aboutme`, `/reminder`, `/suggestion`, `/webpage`). The Telegram `/admin` menu has an **Integrations** button (`/integrations users`).

Still different from the plan:
- Before asking for approval, `integration_run` checks the connection first, so nobody approves an action that would fail.
- Validation of tool arguments is by hand (enabled-tool check, required inputs, object type); the bot has no `zod` dependency.
- Telegram: when the bot cannot DM someone who never started it, the reply is the generic "could not DM you" text, without a deep link.
- The same person can be two tenants on WhatsApp if Baileys gives only a LID in one chat and a phone JID in another (users mode).
- Removing tools edits `tooling.json` (the CLI has no remove command).

Left to do (maintainer or a later session):
1. **Test on the VPS** with real bots (cannot be done from a cloud session): Telegram/Discord/Slack buttons, the WhatsApp "ya/batal" reply and message edit, `/connect github` → sign in → `/integrations` shows ✅ → "create an issue …" → approve → issue created. On the server: `fuenzer-bot onboard --section integrations` (or `--section ai` for the Adaption key), `fuenzer-bot integrations add github`, then `fuenzer-bot doctor`.
2. **Docker**: the CLI binary comes from the `swytchcode-cli-linux-<arch>` optional dependency (`npm ci --omit=dev` keeps optional deps). Check the next image: `docker run --rm ghcr.io/yogs4r/fuenzer-bot:<tag> integrations list`.
3. Notion and Google Calendar: enable tools with `fuenzer-bot integrations add Notion` / `add "Google Calendar"` and try one read and one write each.
4. Nice to have: a Telegram deep link when the bot cannot DM someone.
5. **H7**: ~~PR `feat/holiday-hacks` → `main`~~ (merged as #57 on 2026-12-15, after the VPS test on all four platforms), ~~release v1.4.0~~ (done 2026-12-15), the Holiday Hacks write-up. Video only if the organizers require one.

---

## 14. What's next (written 2026-12-15, after PR #57)

Short on purpose, so the maintainer or any agent can continue without the earlier sessions.

1. **Landing page** (Phase 13, §11.10): G1 the maintainer makes the Google Stitch mockup (prompt in §11.15); G2 an agent builds `site/` from it (`install.sh` copied at build; `site/**` already skips CI deploys); G3 Cloudflare Pages, the maintainer sets DNS for `bot.fuenzer.web.id`, then the docs switch from the raw GitHub install URL.
2. **Holiday Hacks** (§13, deadline 2027-01-01): v1.4.0 is released (npm, ghcr, GitHub Release); what is left is the write-up (the maintainer's own).
3. **Maintenance**, no schedule: update dependencies now and then (Baileys most often, when WhatsApp changes), one release per batch of changes (`docs/RELEASING.md`), and `fuenzer-bot doctor` first when something breaks on the server.

Nothing else is planned. New ideas go into §12 (Backlog) first.

