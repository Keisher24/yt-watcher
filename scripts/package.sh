#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p dist
/usr/bin/ditto -c -k --sequesterRsrc --keepParent "build/YT Watcher.app" dist/YTWatcher-macOS.zip
python3 - <<'PY'
from pathlib import Path
import zipfile
root=Path.cwd()
with zipfile.ZipFile(root/'dist/YTWatcher-source.zip','w',zipfile.ZIP_DEFLATED) as archive:
    for name in ['README.md','package.json','.gitignore','src','web','native','scripts','tests','vendor']:
        p=root/name
        paths=[p] if p.is_file() else sorted(p.rglob('*'))
        for item in paths:
            if item.is_file() and '__pycache__' not in item.parts:
                archive.write(item,Path('YTWatcher')/item.relative_to(root))
PY
