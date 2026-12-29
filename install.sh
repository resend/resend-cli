#!/usr/bin/env bash
# Resend CLI installer
#
# Usage:
#   curl -fsSL https://resend.com/install.sh | bash
#   curl -fsSL https://resend.com/install.sh | bash -s v0.1.0
#
# Environment variables:
#   RESEND_INSTALL  - Custom install directory (default: ~/.resend)
#   GITHUB_BASE     - Custom GitHub base URL (default: https://github.com)

# Wrap everything in a function to protect against partial download.
# If the connection drops mid-transfer, bash won't execute a truncated script.
main() {

set -euo pipefail

# ─── Colors (only when outputting to a terminal) ─────────────────────────────

Color_Off='' Red='' Green='' Dim='' Bold='' Blue='' Yellow=''

if [[ -t 1 ]]; then
  Color_Off='\033[0m'
  Red='\033[0;31m'
  Green='\033[0;32m'
  Yellow='\033[0;33m'
  Dim='\033[0;2m'
  Bold='\033[1m'
  Blue='\033[0;34m'
fi

# ─── Helpers ─────────────────────────────────────────────────────────────────

error() {
  printf "%b\n" "${Red}error${Color_Off}: $*" >&2
  exit 1
}

warn() {
  printf "%b\n" "${Yellow}warn${Color_Off}: $*" >&2
}

info() {
  printf "%b\n" "${Dim}$*${Color_Off}"
}

success() {
  printf "%b\n" "${Green}$*${Color_Off}"
}

bold() {
  printf "%b\n" "${Bold}$*${Color_Off}"
}

tildify() {
  if [[ $1 == "$HOME"/* ]]; then
    echo "~${1#"$HOME"}"
  else
    echo "$1"
  fi
}

# ─── Dependency checks ──────────────────────────────────────────────────────

command -v curl >/dev/null 2>&1 || error "curl is required but not found. Install it and try again."
command -v tar  >/dev/null 2>&1 || error "tar is required but not found. Install it and try again."
command -v sha256sum >/dev/null 2>&1 || command -v shasum >/dev/null 2>&1 ||
  error "sha256sum or shasum is required to verify the download but neither was found. Install coreutils and try again."

# ─── OS / Architecture detection ────────────────────────────────────────────

platform=$(uname -ms)

case $platform in
  'Darwin x86_64')   target=darwin-x64 ;;
  'Darwin arm64')    target=darwin-arm64 ;;
  'Linux aarch64')   target=linux-arm64 ;;
  'Linux x86_64')    target=linux-x64 ;;
  'Linux arm64')     target=linux-arm64 ;;
  *)
    error "Unsupported platform: ${platform}.

  Resend CLI supports:
    - macOS (Apple Silicon / Intel)
    - Linux (x64 / arm64)

  For Windows, run this in PowerShell:
    irm https://resend.com/install.ps1 | iex"
    ;;
esac

# Detect Rosetta 2 on macOS — prefer native arm64 binary
if [[ $target == "darwin-x64" ]]; then
  if [[ $(sysctl -n sysctl.proc_translated 2>/dev/null || echo 0) == "1" ]]; then
    target=darwin-arm64
    info "  Rosetta 2 detected — installing native arm64 binary"
  fi
fi

# Detect musl (Alpine Linux) — glibc binaries won't work
if [[ $target == linux-* ]]; then
  if ldd --version 2>&1 | grep -qi musl 2>/dev/null; then
    error "Alpine Linux (musl) is not currently supported.

  The compiled binary requires glibc. Use one of these alternatives:
    - npm install -g resend-cli
    - Run in a glibc-based container (e.g., ubuntu, debian)"
  fi
fi

# ─── Version + Download URL ─────────────────────────────────────────────────

GITHUB_BASE=${GITHUB_BASE:-"https://github.com"}

# Validate GITHUB_BASE is HTTPS to prevent download from arbitrary sources
case "$GITHUB_BASE" in
  https://*) ;;
  *) error "GITHUB_BASE must start with https:// (got: ${GITHUB_BASE})" ;;
esac

REPO="${GITHUB_BASE}/resend/resend-cli"

VERSION=${1:-}

# Validate version format if provided
if [[ -n $VERSION ]]; then
  # Strip leading 'v' if present, then re-add for the tag
  VERSION="${VERSION#v}"
  if ! [[ $VERSION =~ ^[0-9]+\.[0-9]+\.[0-9]+(-[a-zA-Z0-9.]+)?$ ]]; then
    error "Invalid version format: ${VERSION}

  Expected: semantic version like 0.1.0 or 1.2.3-beta.1
  Usage:    curl -fsSL https://resend.com/install.sh | bash -s v0.1.0"
  fi
else
  # Resolve "latest" to a concrete tag so the archive and its checksums come
  # from the same release even while a new one is being published.
  release_url=$(curl --head --fail --location --silent --output /dev/null --write-out '%{url_effective}' "${REPO}/releases/latest") ||
    error "Failed to resolve the latest release.

  Possible causes:
    - No internet connection
    - GitHub is unreachable

  URL: ${REPO}/releases/latest"

  case "$release_url" in
    */releases/tag/v*) VERSION="${release_url##*/tag/v}" ;;
    *) error "Could not determine the latest version from: ${release_url}" ;;
  esac
fi

url="${REPO}/releases/download/v${VERSION}/resend-${target}.tar.gz"

# ─── Install directory ──────────────────────────────────────────────────────

install_dir="${RESEND_INSTALL:-$HOME/.resend}"
bin_dir="${install_dir}/bin"
exe="${bin_dir}/resend"

mkdir -p "$bin_dir" || error "Failed to create install directory: ${bin_dir}"

# ─── Download + Extract ─────────────────────────────────────────────────────

echo ""
bold "  Installing Resend CLI..."
echo ""

tmpdir=$(mktemp -d) || error "Failed to create temporary directory"
trap 'rm -rf "$tmpdir"' EXIT INT TERM

tmpfile="${tmpdir}/resend.tar.gz"

info "  Downloading from ${url}"
echo ""

curl --fail --location --progress-bar --output "$tmpfile" "$url" ||
  error "Download failed.

  Possible causes:
    - No internet connection
    - The version does not exist: ${VERSION}
    - GitHub is unreachable

  URL: ${url}"

# ─── Checksum verification ──────────────────────────────────────────────────

archive_name="resend-${target}.tar.gz"
checksums_url="${url%/*}/checksums.txt"
checksums_file="${tmpdir}/checksums.txt"

sha256() {
  if command -v sha256sum >/dev/null 2>&1; then
    sha256sum "$1" | awk '{print $1}'
  else
    shasum -a 256 "$1" | awk '{print $1}'
  fi
}

# Releases up to v2.10.0 predate checksums.txt.
version_has_checksums() {
  local base="${VERSION%%-*}" major minor patch
  IFS=. read -r major minor patch <<< "$base"
  if (( major > 2 )); then return 0; fi
  if (( major < 2 )); then return 1; fi
  if (( minor > 10 )); then return 0; fi
  if (( minor < 10 )); then return 1; fi
  (( patch > 0 ))
}

http_code=$(curl --location --silent --output "$checksums_file" --write-out '%{http_code}' "$checksums_url" || true)

if [[ $http_code == "404" ]] && ! version_has_checksums; then
  # Old versions stay installable, but only they may skip verification.
  warn "this release predates published checksums — skipping verification"
elif [[ $http_code == "404" ]]; then
  error "checksums.txt not found for v${VERSION} (HTTP 404).

  Every release after v2.10.0 publishes checksums. The release may be
  incomplete or tampered with.
  Report it: https://github.com/resend/resend-cli/issues"
elif [[ $http_code != "200" ]]; then
  error "Failed to download checksums.txt (HTTP ${http_code:-000}).

  Refusing to install without verification — try again.

  URL: ${checksums_url}"
else
  expected=$(awk -v name="$archive_name" '$2 == name { print $1 }' "$checksums_file")
  actual=$(sha256 "$tmpfile")
  if [[ -z $expected ]]; then
    error "checksums.txt does not list ${archive_name}.

  The release may be incomplete or tampered with. Please, try again.
  Report it: https://github.com/resend/resend-cli/issues"
  elif [[ $actual != "$expected" ]]; then
    error "Checksum verification failed for ${archive_name}.

  Expected: ${expected}
  Actual:   ${actual}

  If the problem persists, report it: https://github.com/resend/resend-cli/issues"
  else
    info "  Checksum verified"
  fi
fi

tar -xzf "$tmpfile" -C "$bin_dir" ||
  error "Failed to extract archive. The download may be corrupted — try again."

chmod +x "$exe" || error "Failed to make binary executable"

# Strip macOS Gatekeeper quarantine flag (set automatically on curl downloads)
# Without this, macOS will block the binary: "cannot be opened because Apple
# cannot check it for malicious software"
if [[ $(uname -s) == "Darwin" ]]; then
  xattr -d com.apple.quarantine "$exe" 2>/dev/null || true
fi

# ─── Verify installation ────────────────────────────────────────────────────

installed_version=$("$exe" --version 2>/dev/null || echo "unknown")

echo ""
success "  Resend CLI ${installed_version} installed successfully!"
echo ""
info "  Binary:  $(tildify "$exe")"

# ─── PATH setup ─────────────────────────────────────────────────────────────

# Check if already on PATH
if command -v resend >/dev/null 2>&1; then
  existing=$(command -v resend)
  if [[ "$existing" == "$exe" ]]; then
    echo ""
    bold "  Run ${Blue}resend --help${Color_Off}${Bold} to get started${Color_Off}"
    echo ""
    exit 0
  else
    warn "another 'resend' was found at ${existing}"
    info "  The new installation at $(tildify "$exe") may be shadowed."
  fi
fi

# Check if bin_dir is already in PATH
if echo "$PATH" | tr ':' '\n' | grep -qxF "${bin_dir}" 2>/dev/null; then
  echo ""
  bold "  Run ${Blue}resend --help${Color_Off}${Bold} to get started${Color_Off}"
  echo ""
  exit 0
fi

# Determine shell config file
shell_name=$(basename "${SHELL:-}")
config=""
shell_line=""

# Build a $HOME-relative path for shell config (~ doesn't expand inside quotes)
if [[ $bin_dir == "$HOME"/* ]]; then
  shell_bin_dir="\$HOME${bin_dir#"$HOME"}"
else
  shell_bin_dir="$bin_dir"
fi

case $shell_name in
  zsh)
    config="${ZDOTDIR:-$HOME}/.zshrc"
    shell_line="export PATH=\"${shell_bin_dir}:\$PATH\""
    ;;
  bash)
    # macOS bash opens login shells — .bash_profile is loaded, not .bashrc.
    # Linux bash opens non-login interactive shells — .bashrc is preferred.
    if [[ $(uname -s) == "Darwin" ]]; then
      if [[ -f "$HOME/.bash_profile" ]]; then
        config="$HOME/.bash_profile"
      elif [[ -f "$HOME/.bashrc" ]]; then
        config="$HOME/.bashrc"
      else
        config="$HOME/.bash_profile"
      fi
    else
      if [[ -f "$HOME/.bashrc" ]]; then
        config="$HOME/.bashrc"
      elif [[ -f "$HOME/.bash_profile" ]]; then
        config="$HOME/.bash_profile"
      else
        config="$HOME/.bashrc"
      fi
    fi
    shell_line="export PATH=\"${shell_bin_dir}:\$PATH\""
    ;;
  fish)
    config="${XDG_CONFIG_HOME:-$HOME/.config}/fish/conf.d/resend.fish"
    mkdir -p "$(dirname "$config")"
    shell_line="fish_add_path ${shell_bin_dir}"
    ;;
esac

if [[ -n $config ]]; then
  # Check if PATH entry already exists (check both tildified and absolute)
  if [[ -f "$config" ]] && (grep -qF "$(tildify "$bin_dir")" "$config" 2>/dev/null || grep -qF "$bin_dir" "$config" 2>/dev/null); then
    info "  PATH already configured in $(tildify "$config")"
  elif [[ -w "${config%/*}" ]] || [[ -w "$config" ]]; then
    {
      echo ""
      echo "# Resend CLI"
      echo "$shell_line"
    } >> "$config"
    info "  Added $(tildify "$bin_dir") to \$PATH in $(tildify "$config")"
    echo ""
    info "  To start using Resend CLI, run:"
    echo ""
    bold "    source $(tildify "$config")"
    bold "    resend --help"
  else
    echo ""
    info "  Manually add to your shell config:"
    echo ""
    bold "    ${shell_line}"
  fi
else
  echo ""
  info "  Add to your shell config:"
  echo ""
  bold "    export PATH=\"${shell_bin_dir}:\$PATH\""
fi

echo ""
info "  On a machine with a local browser:"
bold "    resend login --web"
info "  In CI or on a remote host, set RESEND_API_KEY through your secret manager and skip login."
echo ""
bold "    resend --help"
echo ""

}

# Run the installer — this line MUST be the last line in the file.
# If the download is interrupted, bash will not execute an incomplete function.
main "$@"
