#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p dist
rm -rf "$PWD/.runtime/mac-package"
mkdir -p .runtime/mac-package
/usr/bin/ditto "build/YT Watcher.app" ".runtime/mac-package/YT Watcher.app"
cp scripts/setup-mac.command .runtime/mac-package/Setup-YT-Watcher.command
cp INSTALL.md .runtime/mac-package/INSTALL.md
/usr/bin/ditto -c -k --sequesterRsrc .runtime/mac-package dist/YTWatcher-macOS.zip
python3 - <<'PY'
from pathlib import Path
import zipfile
root=Path.cwd()
with zipfile.ZipFile(root/'dist/YTWatcher-source.zip','w',zipfile.ZIP_DEFLATED) as archive:
    for name in ['README.md','INSTALL.md','CONTRIBUTING.md','package.json','.gitignore','.github','src','web','native','scripts','tests','vendor']:
        p=root/name
        paths=[p] if p.is_file() else sorted(p.rglob('*'))
        for item in paths:
            if item.is_file() and '__pycache__' not in item.parts:
                archive.write(item,Path('YTWatcher')/item.relative_to(root))
PY
