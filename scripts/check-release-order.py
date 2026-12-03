"""Prevent an older/repeated workflow run from replacing the current update feed."""
import json
import os
import re
import subprocess

REPO = 'Keisher24/yt-watcher'

def check_order(build, latest_tag=None):
    if not re.fullmatch(r'[1-9]\d{0,8}', str(build)):
        raise ValueError('Invalid release build number.')
    if latest_tag:
        match = re.fullmatch(r'v\d+\.\d+\.\d+-build\.(\d+)', latest_tag)
        if not match or int(build) <= int(match[1]):
            raise ValueError('Release build must exceed the latest published build. Never overwrite an existing release; run a new workflow.')

if __name__ == '__main__':
    # REST list succeeds with [] before the first release; auth/network errors fail closed.
    result = subprocess.run(['gh', 'api', '--paginate', '--slurp', f'repos/{REPO}/releases?per_page=100'], capture_output=True, text=True)
    if result.returncode:
        raise SystemExit('Could not verify published release order. No update will be published.')
    releases = [item for page in json.loads(result.stdout) for item in page]
    builds=[]
    for release in releases:
        if not release['draft'] and not release['prerelease']:
            match=re.fullmatch(r'v\d+\.\d+\.\d+-build\.(\d+)',release['tag_name'])
            if match:builds.append((int(match[1]),release['tag_name']))
    check_order(os.environ['BUILD_NUMBER'], max(builds)[1] if builds else None)
    print('Release build number is newer than published updater releases.')
