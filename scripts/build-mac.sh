#!/bin/bash
set -euo pipefail
if [[ "$(uname -s)" != Darwin || "$(uname -m)" != arm64 ]]; then
  echo 'This release supports Apple Silicon Macs only. Intel WhisperX dependencies are incompatible.' >&2
  exit 2
fi
cd "$(dirname "$0")/.."
APP="$PWD/build/YT Watcher.app"
mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources" .runtime/swift-cache .runtime/AppIcon.iconset
swiftc -module-cache-path "$PWD/.runtime/swift-cache" -target "$(uname -m)-apple-macosx13.0" -O native/Watcher.swift -o "$APP/Contents/MacOS/YTWatcher" -framework AppKit -framework WebKit
swiftc -module-cache-path "$PWD/.runtime/swift-cache" native/Icon.swift -o .runtime/make-icon -framework AppKit
.runtime/make-icon "$PWD/.runtime/AppIcon.iconset"
python3 - "$APP/Contents/Resources/AppIcon.icns" <<'PYICON'
import struct, sys
from pathlib import Path
chunks = []
for kind, filename in [('icp4','icon_16x16.png'),('icp5','icon_32x32.png'),('ic07','icon_128x128.png'),('ic08','icon_256x256.png'),('ic09','icon_512x512.png'),('ic10','icon_512x512@2x.png')]:
    data = (Path('.runtime/AppIcon.iconset') / filename).read_bytes()
    chunks.append(kind.encode() + struct.pack('>I',len(data)+8) + data)
body=b''.join(chunks)
Path(sys.argv[1]).write_bytes(b'icns'+struct.pack('>I',len(body)+8)+body)
PYICON
for dir in src web vendor scripts; do
  mkdir -p "$APP/Contents/Resources/$dir"
  cp -R "$dir/" "$APP/Contents/Resources/$dir/"
done
cp INSTALL.md "$APP/Contents/Resources/INSTALL.md"
cat > "$APP/Contents/Info.plist" <<'PLIST'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>CFBundleName</key><string>YT Watcher</string>
<key>CFBundleDisplayName</key><string>YT Watcher</string>
<key>CFBundleIdentifier</key><string>com.enrayliu.ytwatcher</string>
<key>CFBundleVersion</key><string>2</string>
<key>CFBundleShortVersionString</key><string>1.1.0</string>
<key>CFBundleExecutable</key><string>YTWatcher</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleIconFile</key><string>AppIcon</string>
<key>LSMinimumSystemVersion</key><string>13.0</string>
<key>NSHighResolutionCapable</key><true/>
<key>NSAppTransportSecurity</key><dict><key>NSAllowsLocalNetworking</key><true/></dict>
</dict></plist>
PLIST
find "$APP/Contents/Resources" -type d -name __pycache__ -prune -exec rm -rf {} +
codesign --force --deep --sign - "$APP"
echo "Built $APP"
