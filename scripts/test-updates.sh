#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
if [[ "$(uname -s)" != Darwin ]]; then
  echo 'Sparkle signature integration tests require macOS.' >&2
  exit 2
fi
SPARKLE="$(python3 scripts/fetch-sparkle.py)"
mkdir -p .runtime/swift-cache
swiftc -module-cache-path "$PWD/.runtime/swift-cache" native/UpdateKeys.swift -o .runtime/update-keys-test
python3 -B scripts/test-update-signatures.py "$SPARKLE"
