"""Sign an app-only archive and feed. Private keys only enter Sparkle over stdin."""
import argparse
import base64
from email.utils import formatdate
import hashlib
import html
import json
import os
from pathlib import Path
import plistlib
import re
import shutil
import subprocess
import tempfile
import xml.etree.ElementTree as ET
import zipfile

ROOT = Path(__file__).resolve().parent.parent
SPARKLE = '{http://www.andymatuschak.org/xml-namespaces/sparkle}'
FEED = 'https://github.com/Keisher24/yt-watcher/releases/latest/download/appcast.xml'

def archive_metadata(archive):
    with zipfile.ZipFile(archive) as package:
        names = package.namelist()
        allowed = ('YT Watcher.app/', '__MACOSX/')
        if any(not name.startswith(allowed) or '..' in Path(name).parts for name in names):
            raise ValueError('Updates must contain only YT Watcher.app and archive metadata.')
        forbidden={'.runtime','.env','auth.json','ed25519.key','.data','.git'}
        if any(forbidden.intersection(Path(name).parts) for name in names):
            raise ValueError('Update archive contains private configuration or signing material.')
        data = plistlib.loads(package.read('YT Watcher.app/Contents/Info.plist'))
    if data.get('CFBundleIdentifier') != 'com.enrayliu.ytwatcher' or data.get('SUFeedURL') != FEED:
        raise ValueError('Archive has the wrong application or publisher identity.')
    if not data.get('SURequireSignedFeed') or not data.get('SUVerifyUpdateBeforeExtraction'):
        raise ValueError('Archive must require signed feeds and verification before extraction.')
    if data.get('SUAutomaticallyUpdate') is not False or data.get('SUAllowsAutomaticUpdates') is not False:
        raise ValueError('Updates must require the user to choose installation.')
    if not re.fullmatch(r'[1-9]\d{0,8}', data.get('CFBundleVersion', '')):
        raise ValueError('A production release needs a positive numeric BUILD_NUMBER.')
    return data

def read_key(file=None):
    value = Path(file).read_text().strip() if file else os.environ.pop('SPARKLE_PRIVATE_KEY', '').strip()
    try:
        if len(base64.b64decode(value, validate=True)) != 32:
            raise ValueError()
    except Exception:
        raise ValueError('Configure SPARKLE_PRIVATE_KEY with a valid base64 Ed25519 seed; it will never be printed.') from None
    return value

def sdk_run(command, key, home):
    env = {k:v for k,v in os.environ.items() if k != 'SPARKLE_PRIVATE_KEY'}
    env.update(HOME=str(home), CFFIXED_USER_HOME=str(home))
    result = subprocess.run([str(x) for x in command], input=key+'\n', capture_output=True, text=True, env=env)
    if result.returncode:
        raise ValueError(f'{Path(command[0]).name} failed. Check signing configuration, archive validity, and file permissions.')
    return result.stdout

def write_feed(payload, metadata, tag, notes, signature, feed):
    """Produce standard Sparkle RSS; official sign_update signs the final XML afterward."""
    namespace = SPARKLE[1:-1]
    ET.register_namespace('sparkle', namespace)
    rss = ET.Element('rss', {'version':'2.0'})
    channel = ET.SubElement(rss, 'channel')
    ET.SubElement(channel, 'title').text = 'YT Watcher updates'
    ET.SubElement(channel, 'link').text = 'https://github.com/Keisher24/yt-watcher'
    ET.SubElement(channel, 'description').text = 'Signed Apple Silicon application updates'
    item = ET.SubElement(channel, 'item')
    title = f"YT Watcher {metadata['CFBundleShortVersionString']} (build {metadata['CFBundleVersion']})"
    ET.SubElement(item, 'title').text = title
    ET.SubElement(item, SPARKLE+'version').text = metadata['CFBundleVersion']
    ET.SubElement(item, SPARKLE+'shortVersionString').text = metadata['CFBundleShortVersionString']
    ET.SubElement(item, SPARKLE+'minimumSystemVersion').text = metadata['LSMinimumSystemVersion']
    ET.SubElement(item, SPARKLE+'hardwareRequirements').text = 'arm64'
    ET.SubElement(item, 'pubDate').text = formatdate(usegmt=True)
    ET.SubElement(item, 'description').text = '<h2>'+html.escape(title)+'</h2><pre>'+html.escape(notes)+'</pre>'
    prefix = f'https://github.com/Keisher24/yt-watcher/releases/download/{tag}/'
    ET.SubElement(item, 'enclosure', {'url':prefix+payload.name, SPARKLE+'edSignature':signature, 'length':str(payload.stat().st_size), 'type':'application/octet-stream'})
    ET.ElementTree(rss).write(feed, encoding='utf-8', xml_declaration=True)

def prepare(archive, destination, tools, key, tag, notes, key_tool):
    if not re.fullmatch(r'v\d+\.\d+\.\d+-build\.\d+', tag):
        raise ValueError('Release tag must be vMAJOR.MINOR.PATCH-build.BUILD.')
    metadata = archive_metadata(archive)
    if tag != f"v{metadata['CFBundleShortVersionString']}-build.{metadata['CFBundleVersion']}":
        raise ValueError('Release tag and embedded app version disagree.')
    config = json.loads((ROOT / 'updates/config.json').read_text())
    if metadata.get('SUPublicEDKey') != config['publicKey']:
        raise ValueError('Archive does not contain the repository public signing key.')
    destination.mkdir(parents=True, exist_ok=True)
    if any(destination.iterdir()):
        raise ValueError('Release staging must be empty; do not overwrite published assets.')
    with tempfile.TemporaryDirectory(prefix='watcher-signing-', dir=ROOT / '.runtime') as temporary:
        home = Path(temporary)
        secret = home / 'key'
        descriptor = os.open(secret, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
        with os.fdopen(descriptor, 'w') as target:
            target.write(key+'\n')
        result = subprocess.run([str(key_tool), 'public', str(secret)], capture_output=True, text=True)
        if result.returncode or result.stdout.strip() != config['publicKey']:
            raise ValueError('Release signing key does not match the pinned public key. Restore the original key.')
        payload = destination / 'YTWatcher-update-arm64.zip'
        shutil.copyfile(archive, payload)
        signature = sdk_run([tools/'sign_update', '--ed-key-file', '-', '-p', payload], key, home).strip()
        if not re.fullmatch(r'[A-Za-z0-9+/]{86}==', signature):
            raise ValueError('Sparkle returned an invalid archive signature.')
        feed = destination / 'appcast.xml'
        write_feed(payload, metadata, tag, notes.read_text(), signature, feed)
        # Sparkle inserts its signed-feed envelope; no hand-rolled crypto or unsigned notes.
        sdk_run([tools/'sign_update', '--ed-key-file', '-', feed], key, home)
        sdk_run([tools/'sign_update', '--ed-key-file', '-', '--verify', payload, signature], key, home)
        sdk_run([tools/'sign_update', '--ed-key-file', '-', '--verify', feed], key, home)
        (destination/'release.json').write_text(json.dumps({'version':metadata['CFBundleShortVersionString'], 'build':metadata['CFBundleVersion'], 'tag':tag, 'sha256':hashlib.sha256(payload.read_bytes()).hexdigest()}, indent=2)+'\n')
    return destination

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--archive', type=Path, required=True)
    parser.add_argument('--destination', type=Path, required=True)
    parser.add_argument('--tools', type=Path, required=True)
    parser.add_argument('--key-file', type=Path)
    parser.add_argument('--key-tool', type=Path, required=True)
    parser.add_argument('--tag', required=True)
    parser.add_argument('--notes', type=Path, default=ROOT/'RELEASE_NOTES.md')
    args = parser.parse_args()
    try:
        prepare(args.archive.resolve(), args.destination.resolve(), args.tools.resolve(), read_key(args.key_file), args.tag, args.notes.resolve(), args.key_tool.resolve())
        print('Archive and signed feed verified. Release staging is ready.')
    except (ValueError, OSError, KeyError, zipfile.BadZipFile, ET.ParseError) as error:
        raise SystemExit(str(error)) from None
