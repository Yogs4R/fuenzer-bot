# CI/CD

Three GitHub Actions workflows run this repository (`ci.yml`, `auto-release.yml` and `docker-publish.yml`, which the release calls). Releasing step by step: [RELEASING.md](./RELEASING.md). Server setup and the deploy secrets: [DEPLOY.md](./DEPLOY.md#automatic-deploy-from-github).

## `ci.yml`: checks and deploy

Runs on every push (any branch; changes only under `site/` are ignored), on pull requests to `main`, and as part of a release.

| Job | What it checks |
| :--- | :--- |
| Sensitive & Auth File Guard | no `.env`, `auth/`, `credentials/`, `temp/` or `bot.pid` in the changes |
| Secret Scanning (Gitleaks) | no secrets in the history |
| Tests, CLI & package | Node 22: `npm ci`, `node --check` on every JS file, `npm test` (migration tests run against a `postgres:16` service), CLI smoke test (`--version`, `--help`, `db sql`, `doctor --quick`), `bash -n` + `shellcheck` on `install.sh` and `scripts/setup-vm.sh`, `npm pack` contents (no tests, docs or secrets; `bin/`, `install.sh` and the migrations present) |
| Docker image | `docker build` (the prune step fails the build if a dependency no longer loads), then `--version` and ffmpeg in the image |
| Deploy to server | **push to `main` only, after every job above is green.** SSH to the server, `fuenzer-bot update --hard` (fetch + reset to `origin/main`, `npm ci --omit=dev`, restart the service), then `fuenzer-bot status` must report `running`, else the job prints the last logs and fails. One deploy at a time (`concurrency: deploy-vm`). |

A push to `main` deploys to the live bot. Work on a branch and merge through a pull request.

## `auto-release.yml`: release on a tag

Runs when a tag `vX.Y.Z` is pushed:

1. **Tag matches package.json**: the tag must equal `package.json` `version` (use `npm version`), else the release stops.
2. **CI**: the whole `ci.yml` (the deploy job does not run for tags).
3. **Publish to npm**: `npm publish --provenance --access public`; `latest` for `X.Y.Z`, `next` for pre-releases such as `1.4.0-beta.1`. Skipped with a warning when the `NPM_TOKEN` secret is missing, or when the version is already on npm.
4. **Docker image** (`docker-publish.yml`, in parallel with npm): builds the `Dockerfile` for `linux/amd64`, pushes `ghcr.io/<owner>/fuenzer-bot:X.Y.Z` plus `X.Y` and `latest` (only for the newest stable tag) or `next` (pre-releases), then pulls it and checks `--version` and ffmpeg. Logs in with `GITHUB_TOKEN` (`packages: write`); no secret to set. A failed image does not stop the npm publish or the GitHub Release. Run it by hand from Actions → **Docker Image** → Run workflow with a tag such as `v1.3.0` to publish an existing release again.
5. **GitHub Release**: notes built from the commit messages since the previous tag (`.github/changelog-config.json`).
6. **Announce in the bot**: POST to `http://VM_IP:${WEBHOOK_PORT:-3000}/webhook-release` with `AUTO_BROADCAST_RELEASE`; the bot broadcasts the changelog to WhatsApp and Telegram. Skipped for pre-releases or when the secrets are missing; a failed broadcast is a warning, not a failed release.

## Commit messages and release notes

[Conventional Commits](https://www.conventionalcommits.org): `type(scope): summary`, imperative, lower case after the colon.

| Type | Release notes section |
| :--- | :--- |
| `feat` | 🚀 What's New |
| `fix` | 🐛 Bug Fixes |
| `refactor`, `chore`, `perf`, `build`, `ci`, `test` | 🛠 Maintenance & Refactor |
| `docs` | 📚 Documentation |
| anything else | ❓ Other Changes |

A `!` after the type (`feat(config)!: …`) marks a breaking change.

## Secrets

| Secret | Used by |
| :--- | :--- |
| `HOST`, `USERNAME`, `SSH_KEY`, optional `APP_DIR` | deploy |
| `NPM_TOKEN` | npm publish |
| `VM_IP`, `AUTO_BROADCAST_RELEASE`, optional `WEBHOOK_PORT` | release broadcast |

## Troubleshooting

| Problem | Cause and fix |
| :--- | :--- |
| Release stops at "Tag matches package.json" | the tag differs from `package.json`: delete the tag, run `npm version <x.y.z>`, push again ([RELEASING.md](./RELEASING.md#a-wrong-tag)) |
| npm publish skipped | `NPM_TOKEN` is not set, or the version is already on npm (versions cannot be republished: bump the version) |
| Deploy fails at "update" with local changes | the deploy uses `--hard`, so this means `git fetch` itself failed: check the server's git remote and network |
| Deploy fails: "The bot is not running after the update" | read the printed logs; on the server `fuenzer-bot doctor` and `fuenzer-bot logs -n 100` |
| Broadcast warning `HTTP 401` | `AUTO_BROADCAST_RELEASE` differs between GitHub and the bot's `.env` |
| Broadcast warning `HTTP 000` | the webhook port is closed: `sudo ufw allow 3000/tcp`, and check the cloud firewall |
| Empty or ungrouped release notes | commit titles do not follow the conventions above |
