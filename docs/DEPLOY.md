# Deploying Fuenzer Bot

How to run your own Fuenzer Bot on a server and keep it running: install, setup wizard, background service, database, updates, Docker, automatic deploys from GitHub, and moving an older install to the new layout.

- [Requirements](#requirements)
- [Install](#install)
- [Set up with the wizard](#set-up-with-the-wizard)
- [Run it in the background](#run-it-in-the-background)
- [Commands](#commands)
- [Where your data lives](#where-your-data-lives)
- [Security policy engine](#security-policy-engine)
- [Database (Supabase)](#database-supabase)
- [Updating](#updating)
- [Docker](#docker)
- [Automatic deploy from GitHub](#automatic-deploy-from-github)
- [Moving an older install to the new layout](#moving-an-older-install-to-the-new-layout)
- [Troubleshooting](#troubleshooting)

## Requirements

- Linux (Ubuntu 22.04/24.04, Debian 12 tested) or macOS. On Windows, use WSL or Docker.
- Node.js **22.12 or later**. The installer sets it up with [fnm](https://github.com/Schniz/fnm) when it is missing (no sudo).
- `git` (npm fetches one WhatsApp dependency from GitHub) and `ffmpeg` (stickers, audio, video). `install.sh --provision` installs both.
- 1 GB RAM is enough with swap; `--provision` adds a 4 GB swap file when there is none.
- A Supabase project for reminders, finance, chat buffer and briefings (optional: the bot runs without it, those features are then off).

## Install

Pick one:

```bash
# 1. Installer (recommended): Node 22 if needed, PM2, fuenzer-bot, then the wizard
curl -fsSL https://bot.fuenzer.web.id/install.sh | bash

# Fresh Ubuntu/Debian VM: also swap, git, ffmpeg, build tools and UFW rules (uses sudo)
curl -fsSL https://bot.fuenzer.web.id/install.sh | bash -s -- --provision

# 2. npm
npm install -g fuenzer-bot && fuenzer-bot onboard

# 3. Try it without installing (cannot be installed as a service from the npx cache)
npx fuenzer-bot
```

Installer options: `--version <x.y.z>`, `--provision`, `--skip-onboard`, `--no-pm2`, `--allow-root` (a dedicated user is recommended), `--uninstall` (removes the service and the package, keeps `~/.fuenzer-bot`). `--provision` never runs `apt upgrade`. If the npm global folder is not writable, the installer uses `~/.local` and adds it to your `PATH`: open a new shell afterwards.

## Set up with the wizard

```bash
fuenzer-bot onboard                      # all sections
fuenzer-bot onboard --section telegram   # one section again
```

Sections: `platforms`, `general`, `whatsapp`, `telegram`, `discord`, `slack`, `database`, `security`, `ai`, `extras`, `service`. Every section can be re-run alone; Enter keeps a saved value. Tokens are checked against the real APIs (Telegram `getMe`, Discord, Slack `auth.test`, OpenRouter, Supabase) and can be typed again when rejected.

WhatsApp is linked as a companion device, by QR code or pairing code:

```bash
fuenzer-bot wa login             # QR code in the terminal
fuenzer-bot wa login --pairing   # 8-character code: WhatsApp → Linked devices → Link with phone number
fuenzer-bot wa login --reset     # start over (the old session is kept as a backup folder)
```

Stop the bot before `wa login`: one WhatsApp socket per session.

Check everything with `fuenzer-bot doctor` (`--quick` skips network calls). Each problem comes with the command that fixes it.

## Run it in the background

```bash
fuenzer-bot service install            # PM2 (default), starts on boot
fuenzer-bot service install --systemd  # systemd unit fuenzer-bot (needs sudo)
fuenzer-bot service uninstall
```

The service runs `fuenzer-bot start` from a permanent install, with a minimal environment: no secrets in the PM2 dump or the unit file; the bot reads its `.env` itself. PM2's boot hook (`pm2 startup`) needs sudo once; the CLI asks for it.

Only one bot may use a data folder: `start` and `wa login` refuse while another instance runs (PID lock with heartbeat, plus the service status).

## Commands

| Command | What it does |
| :--- | :--- |
| `fuenzer-bot onboard [--section x]` | setup wizard |
| `fuenzer-bot doctor [--quick]` | check config, keys, WhatsApp session, ffmpeg, port, database |
| `fuenzer-bot start` | run in the foreground (what the service runs) |
| `fuenzer-bot status` | version, data folder, platforms, service state |
| `fuenzer-bot logs [-f] [-n 100]` | service logs |
| `fuenzer-bot restart` / `stop` | control the service |
| `fuenzer-bot update [--hard]` | update the code and restart |
| `fuenzer-bot service install [--pm2\|--systemd] [--no-boot]` / `uninstall` | background service |
| `fuenzer-bot wa login [--pairing] [--phone <n>] [--reset]` | link WhatsApp |
| `fuenzer-bot db migrate [--baseline] [--dry-run]` / `status` / `sql` | database schema |

## Where your data lives

Everything is in `~/.fuenzer-bot` (set `FUENZER_BOT_HOME` to use another folder):

| Path | Content |
| :--- | :--- |
| `.env` | secrets: tokens, API keys, `ENCRYPTION_KEY` (mode 600) |
| `config.json` | settings, enabled `platforms`, chosen service |
| `auth/whatsapp/` | WhatsApp session (treat it like a password) |
| `credentials/`, `temp/` | Google credentials, temporary media |
| `bot.pid` | lock of the running bot |
| `security-audit.jsonl` | append-only log of blocked or suspicious integration actions |
| `security-spend.json` | per-tenant daily spending totals used by the policy pack |
| `swytchcode/` | Swytchcode project, enabled tools, and connected tenants |

Back up `.env` and `auth/`. Without `ENCRYPTION_KEY`, the encrypted chat buffer cannot be read; never change the key once data exists.

## Security policy engine

Integration tools are checked in code before Swytchcode runs them (`src/services/securityPolicyService.js`). The default pack is `policies/default-policy.json` (see `policies/README.md`); it ships with the npm package and the Docker image.

Set these in `~/.fuenzer-bot/.env` (or `/data/.env` in Docker):

| Variable | Purpose |
| :--- | :--- |
| `SECURITY_POLICY_FILE` | Optional path to a custom policy JSON. Empty = the shipped default pack. |
| `SECURITY_ALERT_EMAIL` | Optional recipient for Gmail security alerts when a rule blocks an action. |
| `SECURITY_ALERT_TENANT` | Swytchcode tenant used to send those alerts (must have Gmail connected). Empty = the event tenant, then `owner`. |

Behaviour:
- Blocked or suspicious events always append to `<data dir>/security-audit.jsonl`.
- If the default pack file cannot be read, the bot uses a bundled copy of the same rules so `delete_all` and spending caps stay enforced.
- If `SECURITY_POLICY_FILE` is set but unreadable, every integration tool call is refused until the file is fixed.
- Reproduce the offline checks with `node --test tests/config/agentAttacks.test.js` and `node --test tests/config/securityPolicy.test.js`.



**Older installs** (a git clone with `.env` in the app folder and no `~/.fuenzer-bot/.env`) keep working unchanged: the bot then uses `.env`, `auth/` and `temp/` in the app folder. See [Moving an older install](#moving-an-older-install-to-the-new-layout).

## Database (Supabase)

The `database` wizard section asks for `SUPABASE_URL` and the secret (service role) key, and optionally a `DATABASE_URL` so the CLI can create the tables:

1. Supabase → **Connect** → **Session pooler** → URI (works over IPv4), with `[YOUR-PASSWORD]` replaced by the database password.
2. `fuenzer-bot db migrate` creates or updates the tables; `db status` shows what is applied.

Without `DATABASE_URL`, run `fuenzer-bot db sql` and paste the output into Supabase → SQL Editor.

Rules:

- No command drops, truncates or resets anything. Migrations are idempotent (`CREATE TABLE IF NOT EXISTS`, `ADD COLUMN IF NOT EXISTS`).
- If a table with a bot table's name exists but has other columns (a Supabase project shared with another app), `db migrate` refuses and changes nothing. Use a separate project for the bot.
- Tables created by hand from an older README: `fuenzer-bot db migrate --baseline` records the migrations as applied without running SQL. If some tables are missing, run `db migrate` instead (it only adds what is missing).
- The connection always uses TLS. To verify the certificate too, download Supabase's CA (Database → SSL Configuration) and set `DATABASE_CA_CERT=/path/to/prod-ca-2021.crt`.

## Updating

```bash
fuenzer-bot update
```

- npm install: `npm install -g fuenzer-bot@latest`, then the service restarts.
- git clone: `git pull --ff-only` and `npm ci --omit=dev`; refuses when the checkout has local changes. `--hard` discards them (`git fetch` + `reset --hard origin/main`).
- Docker: `docker compose pull && docker compose up -d` (built from source: `git pull && docker compose up -d --build`).

## Docker

Every release publishes an image to `ghcr.io/yogs4r/fuenzer-bot` (tags `X.Y.Z`, `X.Y`, `latest`; `next` for pre-releases; `linux/amd64`). Only `docker-compose.yml` is needed:

```bash
mkdir fuenzer-bot && cd fuenzer-bot
curl -fsSLO https://raw.githubusercontent.com/Yogs4R/fuenzer-bot/main/docker-compose.yml
docker compose pull
docker compose run --rm fuenzerbot onboard     # wizard, WhatsApp QR / pairing code
docker compose up -d
docker compose logs -f
```

- Update: `docker compose pull && docker compose up -d`.
- Pin a version: `FUENZER_BOT_IMAGE=ghcr.io/yogs4r/fuenzer-bot:1.3.0` in the shell or in a `.env` next to `docker-compose.yml`.
- Build from source instead (ARM servers, local changes): in a `git clone`, `docker compose up -d --build`. Compose also builds when the image cannot be pulled.

Other commands run the same way: `docker compose run --rm fuenzerbot doctor | wa login | db migrate`. All data is in the `fuenzer-data` volume (`/data`). Inside the container, `service`, `logs`, `restart`, `stop` and `update` print the matching `docker compose` command. Stop the bot (`docker compose stop`) before `wa login`.

The image is Node 22 on Alpine with ffmpeg, about 440 MB on disk (about 140 MB to download).

## Automatic deploy from GitHub

`.github/workflows/ci.yml` deploys every push to `main`, **after** all checks pass, over SSH:

```bash
cd "$APP_DIR"                         # default ~/fuenzer-bot (a git clone)
node bin/fuenzer-bot.js update --hard  # fetch + reset to origin/main, npm ci, restart the service
node bin/fuenzer-bot.js status         # must say "running", else the job prints the logs and fails
```

Repository secrets (Settings → Secrets and variables → Actions):

| Secret | Used for |
| :--- | :--- |
| `HOST`, `USERNAME`, `SSH_KEY` | SSH deploy (private key of a deploy key on the server) |
| `APP_DIR` | optional, the checkout folder on the server (default `~/fuenzer-bot`) |
| `VM_IP`, `AUTO_BROADCAST_RELEASE` | release broadcast to `http://VM_IP:3000/webhook-release` (same secret as in the bot's `.env`) |
| `WEBHOOK_PORT` | optional, when the bot's `PORT` is not 3000 |
| `NPM_TOKEN` | npm publish on release (see [RELEASING.md](./RELEASING.md)) |

The webhook port must be reachable from GitHub: `sudo ufw allow 3000/tcp` (keep SSH open: `sudo ufw allow OpenSSH`).

## Moving an older install to the new layout

For a git clone that runs with `./.env` and `pm2 start src/index.js --name fuenzerbot`. The old folders stay in place as a backup.

```bash
cd ~/fuenzer-bot
git pull && npm ci --omit=dev
sudo ln -sf ~/fuenzer-bot/bin/fuenzer-bot.js /usr/local/bin/fuenzer-bot   # CLI on PATH (or: npm link)

fuenzer-bot stop                      # stops the old PM2 process
mkdir -p ~/.fuenzer-bot && chmod 700 ~/.fuenzer-bot
cp -a ~/fuenzer-bot/auth ~/.fuenzer-bot/
[ -d ~/fuenzer-bot/credentials ] && cp -a ~/fuenzer-bot/credentials ~/.fuenzer-bot/
install -m 600 ~/fuenzer-bot/.env ~/.fuenzer-bot/.env

fuenzer-bot doctor --quick
fuenzer-bot service install --pm2     # replaces the old PM2 process
fuenzer-bot logs -n 50
```

- The WhatsApp session survives because its files are copied while no socket is open. A relative `WA_SESSION_DIR=./auth/whatsapp` now resolves inside `~/.fuenzer-bot`; an absolute path must be updated.
- Optional: add `DATABASE_URL` (`fuenzer-bot onboard --section database`), then `fuenzer-bot db migrate --baseline`, so future migrations are tracked.
- Rollback: `pm2 delete fuenzerbot && mv ~/.fuenzer-bot ~/.fuenzer-bot.off && cd ~/fuenzer-bot && pm2 start src/index.js --name fuenzerbot && pm2 save`.

## Troubleshooting

| Symptom | Fix |
| :--- | :--- |
| `fuenzer-bot: command not found` after install | open a new shell (the installer added `~/.local/bin` to your shell rc) |
| npm install fails with `spawn git ENOENT` | `sudo apt-get install -y git` |
| Stickers or audio fail | `sudo apt-get install -y ffmpeg`; `fuenzer-bot doctor` shows the check |
| "Fuenzer Bot is already running" | `fuenzer-bot status`; stop the other instance first (`fuenzer-bot stop`) |
| WhatsApp logged out | `fuenzer-bot stop && fuenzer-bot wa login --reset && fuenzer-bot restart` |
| Telegram `409 Conflict` | another instance polls with the same token: stop it |
| `db migrate` refuses: "do not look like fuenzer-bot's" | the Supabase project holds another app's table with the same name: use a separate project |
| Release broadcast fails (401) | `AUTO_BROADCAST_RELEASE` differs between GitHub and the bot's `.env` |
| More detail in errors | `FUENZER_BOT_DEBUG=1 fuenzer-bot <command>` |
| Integration tools all refused with `policy_unavailable` | `SECURITY_POLICY_FILE` points at a missing or invalid JSON file; fix or unset it |
| No Gmail security alerts | set `SECURITY_ALERT_EMAIL`, connect Gmail on the alert tenant, and confirm `security-audit.jsonl` is still written |
