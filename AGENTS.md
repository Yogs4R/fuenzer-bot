<!-- bmad:context -->
<!-- Verified 2026-10-22 against 7720c14. Managed by bmad-project-context; edits inside this block are replaced on refresh. Keep anything you want preserved outside the markers. -->

## fuenzer-bot

Personal omni-channel productivity bot running concurrently on WhatsApp (Baileys) and Telegram (Telegraf). Built with Node.js, Express (release webhook), Supabase (PostgreSQL), and serverless AI APIs (OpenRouter, Gemma). Active feature roadmap lives in `docs/PLANNING.md`, user setup guide in `README.md`.

## Policy

- Credentials and authentication folders (`auth/`, `credentials/`, and `.env`) are strictly **READ-ONLY** for AI agents. Agents may inspect them for context but must NEVER edit, overwrite, or commit them. Use `.env.example` as configuration reference.
- A push to `main` runs `.github/workflows/ci.yml`; when every check passes, its `deploy` job SSHes into the live server and runs `fuenzer-bot update --hard`, which restarts the bot. Verify all code before pushing to `main`, and never push there without the maintainer's approval. Releases: `docs/RELEASING.md`.
- Commit messages must follow conventional commit prefixes (`feat:`, `fix:`, `docs:`, etc.) as defined in `.github/changelog-config.json` for automated release notes.

## Where things are

- Application bootstrap & webhook server: `src/index.js`
- WhatsApp client & event dispatcher: `src/lib/waClient.js` and `src/handlers/waHandler.js`
- Telegram bot handler: `src/handlers/teleHandler.js` and `src/lib/telegramClient.js`
- Domain services (finance, converters, CS sync, AI): `src/services/`
- Command modules (modular handlers): `src/commands/` (`admin/`, `ai/`, `converter/`, `devops/`, `finance/`, `google/`, `religion/`, `reminder/`, `weather/`)
- Background schedulers & cron jobs: `src/jobs/` (`serverMonitor.js`, `reminderCron.js`)
- Upcoming features specification: `docs/PLANNING.md` (Omnichannel Chat Buffer, Gemma summarizer, ElevenLabs audio brief, Browserbase runner)

## Running and verifying

- Local development: `npm run dev` (runs nodemon on `src/index.js`) or containerized: `docker compose up`.
- Production run: `fuenzer-bot start`, or as a service: `fuenzer-bot service install` (PM2 process `fuenzerbot`, or `--systemd`). Server guide: `docs/DEPLOY.md`; CI/CD: `docs/CICD.md`.
- Automated webhook listener: `POST /webhook-release` secured with `AUTO_BROADCAST_RELEASE` secret token.
- Environment variables must be loaded before running services; missing Supabase or AI keys must fallback gracefully without terminating the process.

## Conventions that differ from defaults

- **Modular Command Separation**: Do NOT add new command switch cases directly into `src/handlers/waHandler.js` or `src/handlers/teleHandler.js`. New or refactored commands must be placed in their corresponding category under `src/commands/<category>/index.js` (e.g., `ai/`, `devops/`, `weather/`) and delegate business logic to `src/services/`.
- Admin authorization must always be checked via `isAdmin()` from `src/utils/auth.js`.
- Multi-platform message formatting must respect platform syntax: use asterisks `*bold*` and underscores `_italic_` for WhatsApp, and HTML tags (`<b>`, `<i>`) for Telegram.
- Temporary interactive states (such as PDF merge queue) are kept in memory sessions (`mergeSessions`), not persisted in the database.

## Known pitfalls

- WhatsApp Baileys connection can drop unpredictably; connection recovery logic in `src/index.js` uses an exponential backoff retry (10–20 seconds). Never block or alter the reconnect event listener without careful verification.
- `waHandler.js` contains legacy tightly-coupled dependencies; modify with extreme care to avoid breaking global variable state.
- Supabase queries must handle offline/unreachable conditions gracefully without unhandled promise rejections.

<!-- /bmad:context -->

## Active Architecture & Roadmap Directives (DEV Challenge Week 3)

- **Detailed Specifications:** Refer to [`docs/PLANNING.md`](./docs/PLANNING.md) for feature planning and [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md) for system architecture invariants (`[AD-01]` through `[AD-11]`).
- **Data Privacy & Encryption:** Any sensitive conversational or financial text persisted to Supabase (`chat_buffer`, transaction details) must be encrypted at rest using **AES-256-GCM** via `src/utils/crypto.js` in format `iv:authTag:ciphertext`. Decryption is strictly application-side.
- **Ephemeral Chat Retention:** Summarized messages in `chat_buffer` have a 24-hour grace period retention (`is_summarized = TRUE AND created_at < NOW() - INTERVAL '24 hours'`) before automated purge. Inactive/unsummarized messages expire after a 7-day TTL.
- **Internationalization (i18n) & Aliasing:** The bot defaults to English (`en`) for international evaluation with Indonesian (`id`) toggle via `/lang [en|id]`. All commands must maintain bilingual aliases (e.g., `/balance` ↔ `/saldo`, `/record` ↔ `/catat`, `/weather` ↔ `/cuaca`) without breaking legacy workflows.
- **AI Agent Harness:** Natural language command execution via Tool Calling (`aiHarnessService.js`) invoking domain services (`financeService`, `reminderService`, `weatherService`) with friendly, localized responses.

## Config & data location (self-hosted CLI work, `docs/PLANNING.md` §11)

- Paths come only from `src/config/paths.js`; never build paths from `process.cwd()` or `__dirname` for runtime data.
- Home dir `~/.fuenzer-bot` (override `FUENZER_BOT_HOME`): `.env` (secrets, mode 600), `config.json` (settings, `platforms`, `env`), `auth/whatsapp`, `credentials/`, `temp/`. **Legacy mode:** no home `.env` but a `.env` in the app folder → the old layout in the app folder is used unchanged (the live server runs like this until it is migrated).
- `src/index.js` calls `loadEnvironment()` from `src/config/store.js` first (real env → `.env` → `config.json` env). Platforms start from `config.json` `platforms`; without it the old behaviour applies (WhatsApp always, others when their token is set).
- Clients for external services (Supabase, OpenRouter) are created on first use and must never throw at require time.
- `npm test` must pass without any `.env`; `tests/config/` uses `node:test` with a temp `FUENZER_BOT_HOME`.

## CLI (`bin/fuenzer-bot.js`, `src/cli/`, `src/service/`)

- Commands: `onboard [--section x]`, `doctor [--quick]`, `start`, `status`, `logs [-f]`, `restart`, `stop`, `update [--hard]`, `service install [--pm2|--systemd]|uninstall`, `wa login [--pairing] [--reset]`, `db migrate [--baseline] [--dry-run]|status|sql`, `integrations list|add <app> [tools…]|remove <app>`, `menus slack|telegram [--admin]`. Run from source with `node bin/fuenzer-bot.js …`.
- CLI modules require the bot (`src/index.js`, Baileys, …) only inside actions; `start` is the only command that loads the bot.
- Services: PM2 process `fuenzerbot` (default) or systemd unit `fuenzer-bot`; both run `bin/fuenzer-bot.js start` from a permanent install (never the npx cache), with a minimal environment and no secrets in the definition.
- One bot per data dir: `start` and `wa login` refuse while another instance runs (`bot.pid` lock with host name and heartbeat, so it also works across Docker containers, + service status).
- `BOT_OWNER_NAME` names the instance owner in AI prompts; never hard-code a person's name.
- Wizard tests that need a terminal are run by hand (or through a pty); `tests/cli/` covers everything that needs no network or TTY.

## Database, installer, Docker

- Schema changes are new files in `database/migration/` (`YYYYMMDD_name.sql`), idempotent (`IF NOT EXISTS`), never `DROP`/`TRUNCATE`/`DELETE`/`UPDATE` (a test enforces it). Applied with `fuenzer-bot db migrate` through `DATABASE_URL`; tracked in `fuenzer_bot_migrations`.
- Never run migrations against the maintainer's Supabase projects: they hold other apps' tables. The live database only gets `db migrate --baseline` (no SQL). Database tests run only with `FZ_TEST_DATABASE_URL` pointing at a throwaway PostgreSQL (e.g. a local `postgres:16`); each test creates and drops its own database.
- `install.sh` (curl installer, `--provision` for a fresh VM) and `scripts/setup-vm.sh` (wrapper): check with `bash -n`; npm needs `git` (Baileys installs libsignal from GitHub).
- Docker: the image entrypoint is the CLI (`docker compose run --rm fuenzerbot onboard`), data in the `/data` volume, `FUENZER_BOT_DOCKER=1` makes service commands print the `docker compose` equivalent.

## AI providers, integrations, approvals (Holiday Hacks, `docs/PLANNING.md` §13)

- LLM clients come only from `src/lib/aiClients.js` (`openrouter`, `adaption`); model → provider through `aiPreferenceService.providerOfModel`. Never create an `OpenAI` client elsewhere.
- Swytchcode runs through `src/services/swytchcodeService.js` (async spawn of the pinned `swytchcode` CLI, never the SDK's `spawnSync`). Only tools in the owner's `<data dir>/swytchcode/.swytchcode/tooling.json` may run; the tenant comes from the sender, never from message text.
- Any integration tool whose HTTP method is not `GET`/`HEAD` must go through `approvalService.request()`. New risky actions should use the same approval layer.
- The "/" menus (Telegram setMyCommands, Discord slash commands, Slack manifest via `fuenzer-bot menus slack`) come from `src/commands/catalog.js`; add new commands there too. Slack built-ins (`/me`, `/remind`, `/feedback`, `/browse`) need a `slack` rename.
- Platform sends/buttons for services go through `messengerService` (adapters in `src/handlers/adapters/approvalAdapters.js`), not direct client calls.
- Tests use a fake CLI (`SWYTCHCODE_BIN`) and fake messengers; they never call Swytchcode, Adaption or OpenRouter.
