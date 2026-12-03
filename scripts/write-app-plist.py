"""One source for app identity, versions, feed security, and update defaults."""
import base64
import json
import os
from pathlib import Path
import plistlib
import re
import sys

ROOT = Path(__file__).resolve().parent.parent

def app_plist(env=None):
    env = os.environ if env is None else env
    config = json.loads((ROOT / 'updates/config.json').read_text())
    public = base64.b64decode(config['publicKey'], validate=True)
    if len(public) != 32:
        raise ValueError('Configure the public update-signing key before building.')
    if config['feedURL'] != 'https://github.com/Keisher24/yt-watcher/releases/latest/download/appcast.xml':
        raise ValueError('Unexpected update feed. Review changes to the pinned publisher explicitly.')
    version = env.get('RELEASE_VERSION', json.loads((ROOT / 'package.json').read_text())['version'])
    build = env.get('BUILD_NUMBER', '0')
    if not re.fullmatch(r'\d+\.\d+\.\d+', version) or not re.fullmatch(r'0|[1-9]\d{0,8}', build):
        raise ValueError('Invalid version or build number.')
    return {
        'CFBundleName': 'YT Watcher', 'CFBundleDisplayName': 'YT Watcher',
        'CFBundleIdentifier': 'com.enrayliu.ytwatcher', 'CFBundleVersion': build,
        'CFBundleShortVersionString': version, 'CFBundleExecutable': 'YTWatcher',
        'CFBundlePackageType': 'APPL', 'CFBundleIconFile': 'AppIcon',
        'LSMinimumSystemVersion': '13.0', 'NSHighResolutionCapable': True,
        'NSAppTransportSecurity': {'NSAllowsLocalNetworking': True},
        'SUFeedURL': config['feedURL'], 'SUPublicEDKey': config['publicKey'],
        'SUEnableAutomaticChecks': True, 'SUScheduledCheckInterval': 86400,
        'SUAutomaticallyUpdate': False, 'SUAllowsAutomaticUpdates': False,
        'SUEnableSystemProfiling': False, 'SUShowReleaseNotes': True,
        'SUVerifyUpdateBeforeExtraction': True, 'SURequireSignedFeed': True,
    }

if __name__ == '__main__':
    with open(sys.argv[1], 'wb') as target:
        plistlib.dump(app_plist(), target)
