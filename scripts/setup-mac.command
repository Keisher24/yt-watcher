#!/bin/bash
set -euo pipefail
if [[ "$(uname -s)" != Darwin || "$(uname -m)" != arm64 ]]; then
  echo 'This release supports Apple Silicon Macs only. Intel WhisperX dependencies are incompatible.' >&2
  exit 2
fi
HERE="$(cd "$(dirname "$0")" && pwd)"
if [[ -f "$HERE/../src/local_setup.py" ]]; then
  ROOT="$(cd "$HERE/.." && pwd)"
elif [[ -f "$HERE/YT Watcher.app/Contents/Resources/src/local_setup.py" ]]; then
  ROOT="$HERE/YT Watcher.app/Contents/Resources"
else
  echo 'Keep this setup file beside YT Watcher.app, or inside the source scripts folder.'
  read -r -p 'Press Enter to close.'
  exit 1
fi
export PATH="/opt/homebrew/bin:/usr/local/bin:$HOME/.local/bin:$PATH"
echo 'YT Watcher: first-time local setup'
echo 'Installs Node.js, Python, FFmpeg, yt-dlp, uv, Deno, and local WhisperX as needed.'
echo 'WhisperX needs about 1.5 GB of downloads, 3 GB free disk and 8 GB RAM.'
echo 'You will sign in to your own Codex or Claude Code account separately.'
read -r -p 'Continue with installation on this Mac? [y/N] ' answer
case "$answer" in [Yy]|[Yy][Ee][Ss]) ;; *) exit 0 ;; esac
if ! command -v brew >/dev/null 2>&1; then
  echo 'Install Homebrew using the official instructions at https://brew.sh, then run this setup file again.'
  read -r -p 'Press Enter to close.'
  exit 2
fi
packages=()
for tool in node python3 ffmpeg yt-dlp uv deno; do
  if ! command -v "$tool" >/dev/null 2>&1; then
    case "$tool" in python3) packages+=(python);; *) packages+=("$tool");; esac
  fi
done
# Apple's system Python may be older than this project supports.
if command -v python3 >/dev/null 2>&1 && ! python3 -c 'import sys; assert sys.version_info >= (3, 10)' 2>/dev/null; then packages+=(python); fi
if command -v node >/dev/null 2>&1 && ! node -e 'if(Number(process.versions.node.split(".")[0])<22)process.exit(1)'; then packages+=(node); fi
if ((${#packages[@]})); then brew install "${packages[@]}"; fi
python3 "$ROOT/src/local_setup.py" --install
echo ''
echo 'Local video processing is ready.'
echo 'For Codex: npm install -g @openai/codex, then codex login'
echo 'For Claude Code: brew install --cask claude-code, then claude auth login'
echo 'Open YT Watcher and choose Setup & settings to verify your own provider.'
read -r -p 'Press Enter to close.'
