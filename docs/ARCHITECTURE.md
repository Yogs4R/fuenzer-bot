# System Architecture Document (ARCHITECTURE.md)
## Fuenzer Bot — Omni-Channel Personal Productivity Core

---

| **Document Metadata** | **Specification** |
| :--- | :--- |
| **Project** | Fuenzer Bot |
| **Author** | Yoga (@Yogs4R) |
| **Status** | **Approved / Active Architecture** |
| **Architecture Paradigm** | **Modular Hexagonal (Ports & Adapters)** |
| **Associated Documents** | [`AGENTS.md`](../AGENTS.md), [`docs/PRD.md`](./PRD.md), [`docs/PLANNING.md`](./PLANNING.md) |
| **Runtime Target** | Node.js ≥ 22.12 on Linux (PM2 or systemd service, or Docker), managed by the `fuenzer-bot` CLI |

---

## 1. Architectural Overview & System Paradigm

Fuenzer Bot is engineered following the **Ports & Adapters (Hexagonal) Architecture**. This ensures that the core domain logic (financial calculations, document conversion, AI prompt orchestration, and uptime monitoring) remains completely agnostic of the transport channel (WhatsApp, Telegram, Discord, or Slack).

```
                        ┌──────────────────────────────────────────┐
                        │              INBOUND PORTS               │
                        ├─────────────────┬────────────────────────┤
                        │ WhatsApp Socket │ Telegram Webhook/Poll  │
                        │ (Baileys)       │ (Telegraf)             │
                        └────────┬────────┴────────────┬───────────┘
                                 │                     │
                                 ▼                     ▼
                        ┌──────────────────────────────────────────┐
                        │      TRANSPORT ADAPTERS & DISPATCHER     │
                        │   (src/handlers/waHandler, teleHandler)  │
                        └──────────────────┬───────────────────────┘
                                           │
                                           ▼
┌──────────────────────────────────────────────────────────────────────────────────┐
│                             MODULAR COMMAND ROUTER                               │
│                         (src/commands/<category>/index.js)                       │
│    [admin] [ai] [converter] [devops] [finance] [google] [religion] [reminder]    │
└──────────────────────────────────────────┬───────────────────────────────────────┘
                                           │
                                           ▼
┌──────────────────────────────────────────────────────────────────────────────────┐
│                              DOMAIN SERVICES LAYER                               │
│                                 (src/services/)                                  │
│  financeService │ converterService │ aiPreferenceService │ monitorService │ ...  │
└───────────────────┬──────────────────────┬───────────────────────┬───────────────┘
                    │                      │                       │
                    ▼                      ▼                       ▼
┌─────────────────────────┐  ┌───────────────────────────┐  ┌─────────────────────┐
│  PERSISTENCE ADAPTER    │  │   SERVERLESS AI & MEDIA   │  │ THIRD-PARTY CLIENTS │
│  (Supabase PostgreSQL)  │  │   OpenRouter, Gemma API   │  │ Google Sheets API   │
│  - transactions         │  │   ElevenLabs Audio Engine │  │ BMKG/OpenWeather  │
│  - chat_buffer          │  │   Browserbase Cloud Agent │  │ CloudConvert/FFmpeg │
└─────────────────────────┘  └───────────────────────────┘  └─────────────────────┘
```

---

## 2. Invariant Architectural Decisions (ADs)

The following architectural decisions are binding across all modules and future pull requests:

* **`[AD-01] Transport Agnostic Services:`**
  * *Rule:* Files in `src/services/` must **never** reference `@whiskeysockets/baileys` socket instances or Telegraf context objects. Services must accept raw primitives/objects (`userId`, `amount`, `platform`, `buffer`) and return plain JavaScript data or formatted markdown strings.
  * *Prevents:* Tight coupling between business logic and messaging protocols.
* **`[AD-02] Modular Command Separation:`**
  * *Rule:* Command routing logic must live in `src/commands/<category>/index.js`. `waHandler.js` and `teleHandler.js` must act solely as thin dispatchers.
  * *Prevents:* Uncontrolled growth of monolithic handler files.
* **`[AD-03] Stateless Core with Ephemeral Memory Sessions:`**
  * *Rule:* Multi-step interactive workflows (such as `/pdf_merge`) maintain temporary state in-memory (`mergeSessions`), scoped by user JID with automatic TTL expiration. All durable facts (transactions, reminders, summarize preferences) are stored in Supabase PostgreSQL.
  * *Prevents:* Database write exhaustion for transient file-upload queues.
* **`[AD-04] Resilient WhatsApp Reconnect Loop:`**
  * *Rule:* Disconnection events emitted by Baileys (`connection.update` with `connection === 'close'`) must trigger a non-blocking exponential/randomized backoff reconnect (10–20 seconds) in `src/index.js`.
  * *Prevents:* Bot termination during WhatsApp server maintenance or IP address renewal.
* **`[AD-05] Ephemeral 24-Hour Retention for Summarized Chat Buffer:`**
  * *Rule:* Buffered group chats in Supabase (`chat_buffer`) must be marked `is_summarized = TRUE` upon delivery of the morning briefing. A daily automated cleanup task removes records where `is_summarized = TRUE AND created_at < NOW() - INTERVAL '24 hours'`. Unsummarized messages from inactive groups are purged after a 7-day fallback TTL.
  * *Prevents:* Database table bloating and privacy exposure while preserving a 24-hour grace period for auditing or re-summarization.
* **`[AD-06] Platform-Specific Markdown Formatting:`**
  * *Rule:* Outgoing text messages must be passed through `formatWhatsAppReply()` (asterisks `*bold*`, underscores `_italic_`) or formatted with HTML tags (`<b>`, `<i>`, `<code>`) for Telegram.
  * *Prevents:* Raw markdown syntax rendering awkwardly across disparate chat clients.
* **`[AD-07] Strict Read-Only Credentials Policy:`**
  * *Rule:* Folders `auth/`, `credentials/`, and `.env` are strictly protected. AI agents may inspect them for context, but must never edit or commit them. Configuration additions must update `.env.example`.
  * *Prevents:* Accidental leak or corruption of Baileys multi-device tokens or Google Service Account keys.
* **`[AD-08] Automated Remote Deployment after Green CI on Main:`**
  * *Rule:* A push to `main` runs `.github/workflows/ci.yml`. Only when the guard, secret scan, tests and Docker build pass does its `deploy` job SSH into the server and run `fuenzer-bot update --hard`, then check `fuenzer-bot status` and print the last log lines on failure. Releases are tag driven (`auto-release.yml`, see `docs/RELEASING.md`).
  * *Prevents:* Manual SSH deployment overhead, deploying a broken build, and service downtime.
* **`[AD-09] Field-Level Encryption at Rest (AES-256-GCM):`**
  * *Rule:* Sensitive user conversation data in Supabase (`chat_buffer.message_text`, `chat_buffer.chat_name`, `chat_buffer.sender_name`) and sensitive ledger notes must be encrypted prior to insertion via `src/utils/crypto.js` using AES-256-GCM (`iv:authTag:ciphertext`). Decryption occurs only at the application layer prior to AI summarization or user delivery.
  * *Prevents:* Plaintext exposure of user messages and privacy leaks inside cloud database tables.
* **`[AD-10] Bilingual Internationalization (i18n) & Command Aliasing:`**
  * *Rule:* The bot core defaults to English (`en`) for international users, with Indonesian (`id`) toggleable per-user/group via `/lang [en|id]`. Command routers must register 1-to-1 bilingual aliases (e.g., `/balance` ↔ `/saldo`, `/record` ↔ `/catat`, `/weather` ↔ `/cuaca`) to preserve full backwards-compatibility.
  * *Prevents:* Breaking existing Indonesian user workflows while providing a native English experience for international users.
* **`[AD-11] AI Agent Harness & Domain Service Tool-Calling:`**
  * *Rule:* The bot supports an AI Agent Harness (`src/services/aiHarnessService.js`) enabling users to execute actions via casual natural conversation. The AI harness translates conversational intents into standardized Tool/Function Calling schemas and dispatches execution solely to pure domain services (`src/services/*`), never directly touching transport sockets. Responses are returned in a friendly, conversational tone matching the configured language (`en` or `id`).
  * *Prevents:* Tight coupling between LLM tool-calling and chat client transports, ensuring bot features can be invoked either via classic slash commands or through conversational AI.
* **`[AD-12] Two AI Providers Behind One Client Factory:`**
  * *Rule:* Every LLM call gets its client from `src/lib/aiClients.js` by the model's provider (`openrouter` or `adaption`, both OpenAI-compatible). Clients are lazy and never throw at require time; models whose provider has no key are hidden. The harness model chain is: the user's chosen model, then the harness brain (`AI_HARNESS_MODEL`, default Adaption DeepSeek), then the fallback on the other provider (`withFallback`, `AI_FALLBACK=off` disables it).
  * *Prevents:* Provider-specific code spreading through services, and a single provider outage taking the AI features down.
* **`[AD-13] App Integrations Run Only Owner-Enabled Tools, Writes Need Approval:`**
  * *Rule:* `src/services/swytchcodeService.js` runs the Swytchcode CLI with an async spawn (never the SDK's `spawnSync`) in `<data dir>/swytchcode`. The harness sees two generic tools (`integration_search`, `integration_run`); `integration_run` only runs tools in the owner's `tooling.json`. `GET`/`HEAD` tools run directly; any other method goes through `src/services/approvalService.js` (in memory, 5-minute TTL, single use, requester only; buttons through `messengerService` adapters, text on WhatsApp). The tenant comes from the sender (`owner` in admin mode, `<platform>:<id>` in users mode), never from message text. Sign-in links and group results go by DM. Integration results are trimmed and never stored.
  * *Prevents:* The LLM acting in someone's apps without their explicit confirmation, cross-user access, and a blocked event loop.
* **`[AD-14] Integration Tools Pass a Code-Enforced Security Policy:`**
  * *Rule:* Before any Swytchcode tool runs, `src/services/securityPolicyService.js` evaluates the call against the active policy pack (`policies/default-policy.json`, override `SECURITY_POLICY_FILE`). The pack blocks destructive tool patterns, vendor allow/block lists, per-minute rate limits, per-call and daily spending caps, and prompt-injection patterns. Blocked or suspicious events append to `<data dir>/security-audit.jsonl` and, when `SECURITY_ALERT_EMAIL` is set, send a Gmail alert through Swytchcode (`gmail.user.send.create1`) from code. If the default pack file cannot be read, the service uses a bundled copy of the same rules; an unreadable custom policy file fails closed and refuses every integration tool.
  * *Prevents:* Prompt-only guardrails, silent fail-open when the policy pack is missing from an install, and the LLM disabling alerts or rewriting the audit log.

---

## 3. Component Details & Directory Mapping

```
fuenzer-bot/
├── bin/fuenzer-bot.js         # CLI entry point (`fuenzer-bot <command>`)
├── install.sh                 # curl installer (`--provision` for a fresh VM)
├── database/migration/        # Idempotent SQL migrations (`fuenzer-bot db migrate`)
├── policies/                  # Default Swytchcode security policy pack (npm + Docker)
├── src/
│   ├── index.js               # Application bootstrap, Express webhook server, reconnect loop
│   ├── cli/                   # CLI commands: onboard wizard, doctor, status, update, db, wa login
│   ├── service/               # PM2 / systemd service definitions and control
│   ├── db/migrate.js          # Migration runner (fuenzer_bot_migrations, advisory lock)
│   ├── config/
│   │   ├── paths.js           # Data home (~/.fuenzer-bot) and every runtime path
│   │   ├── store.js           # loadEnvironment(): env → .env → config.json
│   │   ├── schema.js          # Known settings, wizard sections, obsolete keys
│   │   ├── constants.js       # Global constants, regex, error codes
│   │   └── settings.js        # Environment parser with fallback defaults
│   ├── handlers/
│   │   ├── waHandler.js       # WhatsApp Baileys message event listener & thin dispatcher
│   │   └── teleHandler.js     # Telegram Telegraf message listener & thin dispatcher
│   ├── commands/              # Modular Command Routing Layer
│   │   ├── admin/index.js     # /broadcast, /restart, /eval
│   │   ├── ai/index.js        # /ai, /ask, /model, /translate, /summarize
│   │   ├── converter/index.js # /img, /sticker, /toimg, /pdf_*
│   │   ├── devops/index.js    # /ping, /monitor, /me, /about
│   │   ├── finance/index.js   # /saldo, /catat, /pemasukan, /riwayat, /edit, /hapus
│   │   ├── google/index.js    # /sheet, /cs
│   │   ├── religion/index.js  # /jadwalsholat, /kiblat
│   │   ├── reminder/index.js  # /remind
│   │   └── weather/index.js   # /cuaca, /gempa
│   ├── services/              # Pure Domain Services (Business Logic)
│   │   ├── financeService.js  # Supabase ledger CRUD & chart generation
│   │   ├── converterService.js# Sharp, pdf-lib, fluent-ffmpeg, CloudConvert
│   │   ├── aiPreferenceService.js # Model switching & token statistics
│   │   ├── csService.js       # Google Sheets customer service sync
│   │   ├── monitorService.js  # OS metrics & HTTP website health ping
│   │   ├── monitorAlertService.js # MONITOR_CRON/MONITOR_TZ schedule, down/recovered/daily-reminder decisions
│   │   ├── downloaderService.js # Social media video/audio extractors
│   │   ├── aiHarnessService.js# Natural language tool-calling & butler harness
│   │   ├── securityPolicyService.js # Policy pack, audit log, Gmail security alerts
│   │   ├── approvalService.js # HITL approval for integration writes
│   │   └── summarizeService.js# Gemma prompt builder & ElevenLabs voice synth
│   ├── jobs/                  # Background Cron Daemons
│   │   ├── serverMonitor.js   # Website uptime polling on MONITOR_CRON
│   │   ├── reminderCron.js    # Supabase reminder trigger polling
│   │   └── summarizeCron.js   # (Upcoming) Daily 08:00 AM Sloth Briefing & Buffer Purge
│   ├── lib/                   # Outbound API Client Wrappers
│   │   ├── waClient.js        # Baileys socket factory
│   │   ├── telegramClient.js  # Telegraf instance
│   │   ├── supabaseClient.js  # Supabase client singleton
│   │   ├── openrouterClient.js# OpenRouter / Gemma client
│   │   └── googleClient.js    # Google API auth & Sheets client
│   ├── locales/               # Localization strings (i18n)
│   │   ├── en.json            # English translations (default)
│   │   └── id.json            # Indonesian translations
│   └── utils/
│       ├── auth.js            # Admin privilege validator (`isAdmin`)
│       ├── crypto.js          # Field-level AES-256-GCM encryption/decryption
│       ├── i18n.js            # Language switcher & translator helper
│       ├── formatter.js       # Currency, bullet lists, markdown adapters
│       ├── fileManager.js     # Temp file allocation & cleanup
│       └── logger.js          # Pino structured logger
```

---

## 4. Sequence & Data Flow Diagrams

### 4.1 Standard Command Ingestion Flow
```mermaid
sequenceDiagram
    autonumber
    actor User
    participant WA as Baileys Socket
    participant Handler as waHandler.js
    participant Cmd as commands/finance/index.js
    participant Service as financeService.js
    participant DB as Supabase PostgreSQL

    User->>WA: Send "/catat 30000 Kopi"
    WA->>Handler: messages.upsert event
    Handler->>Handler: Extract text, senderJid, messageType
    Handler->>Cmd: handleFinanceCommand("/catat", ["30000", "Kopi"], userId, "whatsapp")
    Cmd->>Cmd: Validate numeric amount & arguments
    Cmd->>Service: addTransaction(userId, 30000, "OUT", "Kopi", "whatsapp")
    Service->>DB: INSERT INTO transactions
    DB-->>Service: Return inserted record
    Service-->>Cmd: Formatted success text + balance
    Cmd-->>Handler: Return reply payload
    Handler->>WA: sock.sendMessage(senderJid, formattedReply)
    WA-->>User: Receive WhatsApp message
```

---

### 4.2 Morning Sloth Briefing Flow (`docs/PLANNING.md`)
```mermaid
sequenceDiagram
    autonumber
    participant Cron as node-cron (08:00 AM)
    participant Buffer as Supabase chat_buffer
    participant Gemma as Google Gemma API
    participant Eleven as ElevenLabs Voice API
    participant Bot as Fuenzer Bot Dispatcher
    actor User as User Private DM

    Cron->>Buffer: Query unsummarized messages (is_summarized = false)
    Buffer-->>Cron: Return encrypted messages (iv:authTag:ciphertext)
    Cron->>Cron: Decrypt messages using AES-256-GCM
    Cron->>Gemma: POST /chat/completions (Strict Sloth Prompt in user's language)
    Gemma-->>Cron: 1. Sloth TL;DR (3 lines)<br/>2. Action Items<br/>3. Noise Ratio
    Cron->>Eleven: POST /v1/text-to-speech (Calm persona)
    Eleven-->>Cron: Audio binary buffer (audio/ogg)
    Cron->>Bot: Dispatch briefing text & voice note
    Bot->>User: Send text summary & native voice note to DM
    Cron->>Buffer: UPDATE chat_buffer SET is_summarized = true
    Cron->>Buffer: DELETE FROM chat_buffer WHERE is_summarized = true AND created_at < NOW() - 24 hours
```

---

### 4.3 Automated CI/CD & Auto-Release Webhook Flow
```mermaid
sequenceDiagram
    autonumber
    actor Dev as Developer
    participant Git as GitHub (main / tags)
    participant GHA as GitHub Actions
    participant NPM as npm registry
    participant VM as Server (fuenzer-bot CLI)
    participant Bot as Fuenzer Bot Runtime
    actor Admin as Admin WhatsApp/Telegram

    Dev->>Git: git push origin main
    Git->>GHA: ci.yml (guard, gitleaks, tests, docker build)
    GHA->>VM: SSH: fuenzer-bot update --hard
    VM->>Bot: restart service, status check

    Dev->>Git: git push origin v1.3.0 (tag)
    Git->>GHA: auto-release.yml (verify tag, run ci.yml)
    GHA->>NPM: npm publish --provenance
    GHA->>GHA: docker-publish.yml: image to ghcr.io
    GHA->>GHA: Changelog + GitHub Release
    GHA->>VM: POST /webhook-release (version, changelog, secret)
    VM->>VM: Verify AUTO_BROADCAST_RELEASE token
    VM->>Bot: broadcastReleaseMessage(version, changelog)
    Bot->>Admin: Release broadcast
```

---

## 5. Storage & Database Architecture (Supabase)

### 5.1 Entity-Relationship (ER) Overview
```mermaid
erDiagram
    TRANSACTIONS {
        uuid id PK
        string user_id
        numeric amount
        string type
        text description
        string platform
        timestamptz created_at
    }
    REMINDERS {
        uuid id PK
        string user_id
        string chat_id
        string platform
        timestamptz remind_at
        text message
        boolean is_completed
        timestamptz created_at
    }
    CHAT_BUFFER {
        uuid id PK
        string platform
        string chat_id
        text chat_name "AES-256-GCM Encrypted"
        text sender_name "AES-256-GCM Encrypted"
        text message_text "AES-256-GCM Encrypted"
        boolean is_summarized
        timestamptz created_at
    }
    USER_SUMMARIZE_SETTINGS {
        string user_id PK
        string platform
        boolean is_active
        string schedule_time
        boolean voice_note_enabled
        string language "Default: 'en', Options: 'en', 'id'"
        timestamptz last_run_at
    }
```

### 5.2 Database Maintenance Policies
1. **Indexes:**
   - `idx_transactions_user_created`: `CREATE INDEX ON transactions (user_id, created_at DESC);`
   - `idx_chat_buffer_unsummarized`: `CREATE INDEX ON chat_buffer (is_summarized, created_at) WHERE is_summarized = FALSE;`
2. **Ephemeral Retention & Purge Policies:**
   - Supported via Node.js cron or PostgreSQL scheduled query:
   ```sql
   -- Purge summarized records after 24-hour grace period
   DELETE FROM chat_buffer 
   WHERE is_summarized = TRUE 
     AND created_at < NOW() - INTERVAL '24 hours';

   -- Purge stale unsummarized records from inactive groups after 7 days
   DELETE FROM chat_buffer 
   WHERE is_summarized = FALSE 
     AND created_at < NOW() - INTERVAL '7 days';
   ```

---

## 6. Fault Tolerance, Resilience & Edge Cases

| Failure Scenario | Impact | System Mitigation |
| :--- | :--- | :--- |
| **WhatsApp Socket Disconnect** | Baileys connection drops (`401`, `515`, stream reset) | `startWhatsAppBot()` catches close event and triggers randomized backoff retry (10–20s) without killing PM2 process. |
| **Supabase Outage / Offline** | Finance & reminder operations fail | Wrap all DB queries in `try/catch`. If Supabase is unreachable, return graceful error notice to chat; non-DB commands (converter, AI, system ping) continue operating. |
| **OpenRouter / AI Rate Limit (429)** | User prompt fails | Intercept 429 response, inspect `aiPreferenceService` to notify user or automatically fallback to secondary free model. |
| **Oversized Media File** | Potential memory leak / OOM during PDF conversion | `converterService.js` enforces strict input limit: `MAX_PDF_INPUT_SIZE = 10MB` and cleans up `/temp` files in `finally` blocks. |
| **Invalid Release Webhook Call** | Unauthorized external request | Request must match `process.env.AUTO_BROADCAST_RELEASE`. Returns `401 Unauthorized` immediately if secret is invalid. |
| **Default policy pack missing** | Destructive tools and spending caps would otherwise not load | `policies/` ships in npm and Docker. `loadPolicy()` falls back to a bundled copy of `default-policy.json`. A missing custom `SECURITY_POLICY_FILE` fails closed (`policy_unavailable`). |
| **Security alert / audit** | Blocked agent actions need a durable record | Append to `<data dir>/security-audit.jsonl`. Optional Gmail alert to `SECURITY_ALERT_EMAIL` via Swytchcode; the LLM has no tool to disable alerts or delete the log. |

---

## 7. Deployment & Infrastructure Architecture

### 7.1 Service & CLI

Everything on a server goes through one command, `fuenzer-bot` (`bin/fuenzer-bot.js` → `src/cli/`). It is installed with `curl -fsSL https://bot.fuenzer.web.id/install.sh | bash`, `npx fuenzer-bot onboard` or `npm i -g fuenzer-bot`. See `docs/DEPLOY.md` for the full guide.

| Area | Commands | Notes |
| :--- | :--- | :--- |
| Setup | `onboard [--section x]`, `doctor [--quick]` | Wizard writes `.env` (mode 600) and `config.json`; doctor checks keys, database, ffmpeg, service. |
| Run | `start`, `status`, `logs [-f]`, `restart`, `stop` | `start` is the only command that loads the bot. |
| Service | `service install [--pm2\|--systemd]`, `service uninstall` | PM2 process `fuenzerbot` or systemd unit `fuenzer-bot`; both run `bin/fuenzer-bot.js start` from a permanent install with a minimal environment and no secrets. |
| WhatsApp | `wa login [--pairing] [--reset]` | QR code or pairing code. |
| Database | `db migrate [--baseline] [--dry-run]`, `db status`, `db sql` | Files in `database/migration/`, tracked in `fuenzer_bot_migrations`, refuses foreign tables. |
| Update | `update [--hard]` | npm or git install, then restart. |

Invariants:
* Runtime paths come only from `src/config/paths.js`. Data home `~/.fuenzer-bot` (override `FUENZER_BOT_HOME`) holds `.env`, `config.json`, `auth/whatsapp`, `credentials/`, `temp/`, `bot.pid`, `security-audit.jsonl` and `security-spend.json`. Legacy mode: with no home `.env` but a `.env` in the app folder, the old in-folder layout is used unchanged.
* Security policy: default pack `policies/default-policy.json` (override `SECURITY_POLICY_FILE`); optional `SECURITY_ALERT_EMAIL` / `SECURITY_ALERT_TENANT` for Gmail alerts.
* One bot per data dir: `bot.pid` holds the PID and host name and is touched every 30 s, so `start` and `wa login` refuse while another instance runs, also across Docker containers.
* In Docker (`FUENZER_BOT_DOCKER=1`) the image entrypoint is the CLI, data lives in the `/data` volume, and service commands print the `docker compose` equivalent.

### 7.2 Topology

```
   Developer ── git push ──► GitHub ──┬── main: ci.yml ── green ── SSH ──┐
                                      └── tag v*: auto-release.yml ──┐   │
                                            npm, ghcr.io, Release,   │   │
                                            POST /webhook-release ───┤   │
                                                                     ▼   ▼
┌───────────────────────────────────────────────────────────────────────────────┐
│                     LINUX SERVER (or Docker container)                        │
│                                                                               │
│   fuenzer-bot CLI ── service install ──► PM2 "fuenzerbot" / systemd unit      │
│                                                                               │
│   [Process: fuenzer-bot start]                                                │
│   ├── Express Server (:3000) ──────► /webhook-release                         │
│   ├── Baileys Client          ──────► WhatsApp Web Socket (Multi-Device)      │
│   ├── Telegraf / Discord / Slack ───► enabled in config.json `platforms`      │
│   └── node-cron Schedulers    ──────► Health Monitor, reminders, briefings    │
│                                                                               │
│   ~/.fuenzer-bot  (or /data in Docker): .env, config.json, auth/, temp/       │
└───────────────────────────────────────────────────────────────────────────────┘
```

---
