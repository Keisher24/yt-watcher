#!/bin/bash
# Owner-only helper. Never echoes the signing key, and never adds it to git.
set -euo pipefail
cd "$(dirname "$0")/.."
umask 077
mkdir -p .runtime/update-signing .runtime/swift-cache
chmod 700 .runtime/update-signing
swiftc -module-cache-path "$PWD/.runtime/swift-cache" native/UpdateKeys.swift -o .runtime/update-signing/update-keys
KEY_FILE="$PWD/.runtime/update-signing/ed25519.key"
if [[ ! -f "$KEY_FILE" ]]; then
  python3 - <<'CHECK'
import json
if json.load(open('updates/config.json'))['publicKey']:
    raise SystemExit('Restore the original private signing key from your secure backup before configuring this checkout. Do not replace the pinned public key.')
CHECK
  .runtime/update-signing/update-keys generate "$KEY_FILE" > .runtime/update-signing/public-key
else
  .runtime/update-signing/update-keys public "$KEY_FILE" > .runtime/update-signing/public-key
fi
python3 - <<'PY'
import json
from pathlib import Path
config = Path('updates/config.json')
data = json.loads(config.read_text())
public = Path('.runtime/update-signing/public-key').read_text().strip()
if data['publicKey'] and data['publicKey'] != public:
    raise SystemExit('The local key does not match the pinned public key. Restore the original key; do not rotate it automatically.')
data['publicKey'] = public
config.write_text(json.dumps(data, indent=2) + '\n')
PY
if command -v gh >/dev/null 2>&1 && gh auth status >/dev/null 2>&1; then
  gh secret set SPARKLE_PRIVATE_KEY --repo Keisher24/yt-watcher < "$KEY_FILE"
  echo 'GitHub release-signing secret configured. Back up the local signing key securely.'
else
  echo 'The release key is ready. Never paste it into chat, a PR, or a repository file.'
  echo 'Press Enter to copy it to the clipboard and open the GitHub Actions secret form.'
  read -r
  /usr/bin/pbcopy < "$KEY_FILE"
  trap 'printf "" | /usr/bin/pbcopy' EXIT
  open 'https://github.com/Keisher24/yt-watcher/settings/secrets/actions/new'
  echo 'Name the secret SPARKLE_PRIVATE_KEY, paste its value, and click Add secret.'
  echo 'Clear the clipboard afterward. Back up the local signing key securely.'
  read -r -p 'Press Enter after saving the secret to clear the clipboard. '
  printf '' | /usr/bin/pbcopy
fi
