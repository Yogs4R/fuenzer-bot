# Releasing

A release publishes `fuenzer-bot` to npm (so `npx fuenzer-bot`, `npm i -g fuenzer-bot` and `install.sh` get it), creates a GitHub Release and announces it in the bot. The workflow is described in [CICD.md](./CICD.md#auto-releaseyml-release-on-a-tag).

## One-time setup: npm

1. Create an account on [npmjs.com](https://www.npmjs.com) and turn on two-factor authentication.
2. Check that the name is free (first release only): `npm view fuenzer-bot` must answer `404`.
3. Create a **granular access token** (npmjs.com → Access Tokens → Generate New Token → Granular): read and write for packages, limited to `fuenzer-bot` once it exists (for the first publish, all packages), with "bypass 2FA" enabled so CI can publish.
4. Save it as the repository secret `NPM_TOKEN` (Settings → Secrets and variables → Actions). Never paste it anywhere else.

Without `NPM_TOKEN`, releases still create the GitHub Release; only the npm step is skipped with a warning.

## One-time setup: Docker image

Nothing to configure: the release logs in to `ghcr.io` with `GITHUB_TOKEN`. After the **first** image is pushed, make the package public once: the repository page → **Packages** → `fuenzer-bot` → **Package settings** → Danger Zone → **Change visibility** → Public. Until then `docker pull` asks for a login.

## Cut a release

From an up-to-date `main` with a clean working tree:

```bash
git switch main && git pull
npm test
npm version 1.4.0 -m "chore(release): v%s"   # updates package.json + package-lock.json, commits, tags v1.4.0
git push origin main --follow-tags
```

- **First release (v1.3.0):** `package.json` already holds `1.3.0`, so skip `npm version` and tag the current `main`: `git tag -a v1.3.0 -m "v1.3.0" && git push origin v1.3.0`.
- `patch` (1.3.1) for fixes, `minor` (1.4.0) for features, `major` (2.0.0) for breaking changes. `npm version patch|minor|major` picks the number for you.
- Pre-release: `npm version 1.4.0-beta.1` → published under the npm tag `next`, marked as pre-release on GitHub, not announced in the bot.
- Pushing `main` also deploys the server (after CI). The tag then runs `auto-release.yml`.
- **Release from the GitHub website (e.g. on a phone):** bump the version on `main` **first** (a `chore(release): vX.Y.Z` commit that changes `package.json` and `package-lock.json`), wait for CI, then create the release with a new tag `vX.Y.Z` on `main`. A tag that does not match `package.json` stops the release at its first job (see "A wrong tag" below).

## Check the result

- Actions → **Auto Release**: all jobs green (npm may be "skipped" without a token).
- `npm view fuenzer-bot version` shows the new version.
- Actions → **Auto Release** → **Docker image** is green, and `docker pull ghcr.io/yogs4r/fuenzer-bot:<version>` works.
- The GitHub Release lists the changes grouped by commit type.
- The bot sent the announcement (needs `VM_IP` and `AUTO_BROADCAST_RELEASE`).

## A wrong tag

If the release stopped before npm publish (for example, the tag did not match `package.json`):

```bash
git tag -d v1.4.0
git push origin :refs/tags/v1.4.0
# fix, then tag again
```

A version that reached npm cannot be published again, even after `npm unpublish`. Fix forward with the next patch version, and mark the bad one: `npm deprecate fuenzer-bot@1.4.0 "use 1.4.1"`.
