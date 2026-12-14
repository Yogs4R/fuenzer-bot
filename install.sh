#!/usr/bin/env bash
# Fuenzer Bot installer for Linux and macOS servers.
#
#   curl -fsSL https://bot.fuenzer.web.id/install.sh | bash
#   curl -fsSL https://raw.githubusercontent.com/Yogs4R/fuenzer-bot/main/install.sh | bash
#   curl -fsSL …/install.sh | bash -s -- --provision          # fresh Ubuntu/Debian VM
#   curl -fsSL …/install.sh | bash -s -- --version 1.3.0 --skip-onboard
#
# Installs Node.js 22 with fnm if needed (no sudo), PM2, and `fuenzer-bot` from npm, then
# starts the setup wizard. Your keys and WhatsApp session stay in ~/.fuenzer-bot/.
# --provision also prepares the VM with sudo (swap, ffmpeg, build tools, firewall).
set -Eeuo pipefail

VERSION="latest"
ONBOARD=1
ALLOW_ROOT=0
UNINSTALL=0
PROVISION=0
INSTALL_PM2=1
NODE_MIN="22.12.0"
PKG="${FUENZER_BOT_PACKAGE:-}" # tests: a tarball path instead of the npm registry
WEBHOOK_PORT="${PORT:-3000}"
ORIG_PATH="$PATH"

say() { printf '\033[36m▸\033[0m %s\n' "$*"; }
ok() { printf '\033[32m✔\033[0m %s\n' "$*"; }
warn() { printf '\033[33m!\033[0m %s\n' "$*" >&2; }
die() {
  printf '\033[31m✖\033[0m %s\n' "$*" >&2
  exit 1
}

trap 'rc=$?; printf "\033[31m✖\033[0m Failed (exit %s) at: %s\n" "$rc" "$BASH_COMMAND" >&2' ERR

usage() {
  cat <<'EOF'
Usage: install.sh [options]

  --version <x.y.z>  install this version instead of the latest
  --provision        prepare a fresh Ubuntu/Debian VM first (sudo): 4 GB swap if none,
                     git curl unzip build-essential ffmpeg, UFW rules for SSH and PORT
  --skip-onboard     do not start the setup wizard afterwards
  --no-pm2           do not install PM2 (use systemd or run in the foreground)
  --allow-root       allow running as root (a dedicated user is recommended)
  --uninstall        stop the service and remove the package (keeps ~/.fuenzer-bot)
  -h, --help         show this help
EOF
}

while [ $# -gt 0 ]; do
  case "$1" in
    --version) VERSION="${2:?--version needs a value}"; shift 2 ;;
    --provision) PROVISION=1; shift ;;
    --skip-onboard) ONBOARD=0; shift ;;
    --no-pm2) INSTALL_PM2=0; shift ;;
    --allow-root) ALLOW_ROOT=1; shift ;;
    --uninstall) UNINSTALL=1; shift ;;
    -h | --help) usage; exit 0 ;;
    *) usage; die "Unknown option: $1" ;;
  esac
done

OS="$(uname -s)"
case "$OS" in
  Linux | Darwin) ;;
  *) die "This installer supports Linux and macOS. On Windows, use WSL or: npx fuenzer-bot" ;;
esac

if [ "$(id -u)" -eq 0 ] && [ "$ALLOW_ROOT" -eq 0 ]; then
  die "Running as root. Use a dedicated user (recommended) or pass --allow-root:
  curl -fsSL https://bot.fuenzer.web.id/install.sh | bash -s -- --allow-root"
fi

shell_rc() {
  case "${SHELL:-}" in
    */zsh) echo "$HOME/.zshrc" ;;
    *) echo "$HOME/.bashrc" ;;
  esac
}

# Add a line to the shell rc once (marker = the line itself).
add_to_rc() {
  local comment="$1" line="$2" rc
  rc="$(shell_rc)"
  if ! grep -qxF "$line" "$rc" 2>/dev/null; then
    printf '\n# %s, added by the Fuenzer Bot installer\n%s\n' "$comment" "$line" >>"$rc"
    say "Added to $rc: $line"
  fi
}

# ── Uninstall ──────────────────────────────────────────────────────────────
if [ "$UNINSTALL" -eq 1 ]; then
  if command -v fuenzer-bot >/dev/null 2>&1; then
    say "Removing the background service (if any)…"
    if ! out="$(fuenzer-bot service uninstall 2>&1)"; then
      case "$out" in
        *"No service installed"*) say "No background service was installed" ;;
        *) printf '%s\n' "$out" >&2; warn "Could not remove the service; continuing." ;;
      esac
    else
      printf '%s\n' "$out"
    fi
    say "Removing the fuenzer-bot package…"
    npm rm -g fuenzer-bot
    ok "Uninstalled."
    warn "Your keys, settings and WhatsApp session remain in ${FUENZER_BOT_HOME:-$HOME/.fuenzer-bot}. Delete that folder yourself if you want; the database is not touched."
  else
    warn "fuenzer-bot is not installed."
  fi
  exit 0
fi

# ── Provision (optional, sudo) ─────────────────────────────────────────────
if [ "$PROVISION" -eq 1 ]; then
  if [ "$OS" != "Linux" ] || ! command -v apt-get >/dev/null 2>&1; then
    die "--provision supports Ubuntu/Debian (apt) only."
  fi
  if [ "$(id -u)" -eq 0 ]; then SUDO=""; else
    command -v sudo >/dev/null 2>&1 || die "--provision needs sudo."
    SUDO="sudo"
  fi

  say "Provisioning this VM (you may be asked for your sudo password)…"
  make_swap() {
    $SUDO fallocate -l 4G /swapfile 2>/dev/null || $SUDO dd if=/dev/zero of=/swapfile bs=1M count=4096 status=none || return 1
    $SUDO chmod 600 /swapfile && $SUDO mkswap /swapfile >/dev/null && $SUDO swapon /swapfile || return 1
    grep -q '^/swapfile ' /etc/fstab || echo '/swapfile none swap sw 0 0' | $SUDO tee -a /etc/fstab >/dev/null
  }
  if [ -n "$(swapon --noheadings --show 2>/dev/null)" ]; then
    ok "Swap already active"
  elif [ -e /swapfile ]; then
    warn "/swapfile exists but is not active; left as is (check: sudo swapon /swapfile)"
  else
    say "Creating a 4 GB swap file (/swapfile)…"
    if make_swap; then
      ok "Swap active: 4 GB"
    else
      $SUDO swapoff /swapfile 2>/dev/null || true
      $SUDO rm -f /swapfile 2>/dev/null || true
      warn "Could not enable swap here (containers and some VPS types do not allow it); continuing without it."
    fi
  fi

  say "Installing system packages (git curl unzip build-essential ffmpeg ca-certificates)…"
  $SUDO apt-get update -y -qq
  DEBIAN_FRONTEND=noninteractive $SUDO apt-get install -y -qq git curl unzip build-essential ffmpeg ca-certificates >/dev/null
  ok "System packages installed (no apt upgrade was run; do that yourself when convenient)"

  if command -v ufw >/dev/null 2>&1; then
    $SUDO ufw allow OpenSSH >/dev/null 2>&1 || $SUDO ufw allow 22/tcp >/dev/null
    $SUDO ufw allow "${WEBHOOK_PORT}/tcp" >/dev/null
    ok "UFW allows SSH and port ${WEBHOOK_PORT} (release webhook). UFW itself was not enabled or disabled."
  else
    say "UFW not found; skipping firewall rules"
  fi
fi

# ── Node.js ≥ 22.12 ────────────────────────────────────────────────────────
version_ge() { # $1 >= $2 (x.y.z)
  [ "$(printf '%s\n%s\n' "$2" "$1" | sort -V | head -n1)" = "$2" ]
}

node_ok() {
  command -v node >/dev/null 2>&1 || return 1
  version_ge "$(node -p 'process.versions.node')" "$NODE_MIN"
}

FNM_DIR="${FNM_DIR:-$HOME/.local/share/fnm}"
# The default alias path is stable across shells and reboots, so services keep finding node.
FNM_NODE_BIN="$FNM_DIR/aliases/default/bin"

# Reuse Node from an earlier run of this installer (its PATH line may not be loaded in this shell).
if ! node_ok && [ -x "$FNM_NODE_BIN/node" ]; then
  export PATH="$FNM_NODE_BIN:$PATH"
fi

if node_ok; then
  ok "Node.js $(node -v) found"
else
  if command -v node >/dev/null 2>&1; then
    warn "Node.js $(node -v) is too old; Fuenzer Bot needs $NODE_MIN or later."
  else
    warn "Node.js is not installed."
  fi
  say "Installing Node.js 22 with fnm into $FNM_DIR (no sudo)…"
  command -v curl >/dev/null 2>&1 || die "curl is required."
  command -v unzip >/dev/null 2>&1 || die "unzip is required by fnm: install it (sudo apt-get install -y unzip) or run with --provision."
  if [ ! -x "$FNM_DIR/fnm" ]; then
    curl -fsSL https://fnm.vercel.app/install | bash -s -- --install-dir "$FNM_DIR" --skip-shell
  fi
  "$FNM_DIR/fnm" --fnm-dir "$FNM_DIR" install 22
  "$FNM_DIR/fnm" --fnm-dir "$FNM_DIR" default 22
  export PATH="$FNM_NODE_BIN:$PATH"
  hash -r
  node_ok || die "Node.js installation failed."
  ok "Node.js $(node -v) installed"
  add_to_rc "Node.js (fnm)" "export PATH=\"$FNM_NODE_BIN:\$PATH\""
  NODE_ADDED=1
fi

# ── npm global prefix ──────────────────────────────────────────────────────
PREFIX="$(npm prefix -g)"
case "$PREFIX" in
  "$FNM_DIR"/*)
    # fnm keeps global packages per Node version; ~/.local survives Node upgrades (and the service path with it)
    say "Using ~/.local as the npm prefix so that fuenzer-bot and PM2 survive Node upgrades"
    npm config set prefix "$HOME/.local"
    ;;
  *)
    if [ ! -w "$PREFIX/lib/node_modules" ] && [ ! -w "$PREFIX/lib" ] && [ ! -w "$PREFIX" ]; then
      say "$PREFIX is not writable; using ~/.local as the npm prefix (no sudo needed)"
      npm config set prefix "$HOME/.local"
    fi
    ;;
esac
GLOBAL_BIN="$(npm prefix -g)/bin"
case ":$ORIG_PATH:" in
  *":$GLOBAL_BIN:"*) ;;
  *)
    export PATH="$GLOBAL_BIN:$PATH"
    if [ "$GLOBAL_BIN" = "$HOME/.local/bin" ]; then
      add_to_rc "npm global packages" "export PATH=\"\$HOME/.local/bin:\$PATH\""
    else
      add_to_rc "npm global packages" "export PATH=\"$GLOBAL_BIN:\$PATH\""
    fi
    NEW_SHELL=1
    ;;
esac

# ── PM2 ────────────────────────────────────────────────────────────────────
if [ "$INSTALL_PM2" -eq 1 ]; then
  if command -v pm2 >/dev/null 2>&1; then
    ok "PM2 $(pm2 -v 2>/dev/null | tail -n1) found"
  else
    say "Installing PM2…"
    npm install -g --no-audit --no-fund pm2 >/dev/null
    ok "PM2 installed"
  fi
fi

# ── Fuenzer Bot ────────────────────────────────────────────────────────────
# npm fetches one dependency (libsignal, used by Baileys) from GitHub with git.
command -v git >/dev/null 2>&1 || die "git is required to install fuenzer-bot: sudo apt-get install -y git (or run with --provision)."
SPEC="${PKG:-fuenzer-bot@$VERSION}"
say "Installing $SPEC…"
npm install -g --no-audit --no-fund "$SPEC"
BIN="$GLOBAL_BIN/fuenzer-bot"
[ -x "$BIN" ] || die "Installed, but $BIN was not found."
ok "fuenzer-bot $("$BIN" --version) installed at $BIN"

if ! command -v ffmpeg >/dev/null 2>&1; then
  warn "ffmpeg is missing (stickers, audio and video need it): sudo apt-get install -y ffmpeg, or run this installer with --provision."
fi

if [ "${NEW_SHELL:-0}" -eq 1 ] || [ -n "${NODE_ADDED:-}" ]; then
  warn "Open a new shell (or run: source $(shell_rc)) so that 'fuenzer-bot' is on your PATH."
fi

if [ "$ONBOARD" -eq 0 ]; then
  say "Next: fuenzer-bot onboard"
  exit 0
fi

if [ -r /dev/tty ] && [ -w /dev/tty ] && { : </dev/tty; } 2>/dev/null; then
  say "Starting the setup wizard…"
  exec "$BIN" onboard </dev/tty
else
  say "No terminal available. Run the wizard yourself: fuenzer-bot onboard"
fi
