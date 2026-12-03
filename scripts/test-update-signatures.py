"""Offline Mac integration test: signed feed/archive accepted; tampering rejected."""
import os
import importlib.util
from pathlib import Path
import plistlib
import re
import shutil
import subprocess
import sys
import tempfile
import xml.etree.ElementTree as ET

ROOT=Path(__file__).resolve().parent.parent
TOOLS=Path(sys.argv[1]).resolve()/'bin'
KEY_TOOL=ROOT/'.runtime/update-keys-test'
SPARKLE='{http://www.andymatuschak.org/xml-namespaces/sparkle}'

def execute(args, env, expected=0):
    result=subprocess.run([str(x) for x in args],capture_output=True,text=True,env=env)
    if (result.returncode == 0) != (expected == 0):
        details=re.sub(r'[A-Za-z0-9+/]{40,}={0,2}', '[redacted]', result.stdout+result.stderr)
        raise AssertionError(f'Unexpected result from {Path(args[0]).name}: {details[-2000:]}')
    return result.stdout

with tempfile.TemporaryDirectory(prefix='update-test-',dir=ROOT/'.runtime') as temporary:
    folder=Path(temporary)
    env={k:v for k,v in os.environ.items() if k!='SPARKLE_PRIVATE_KEY'}
    env.update(HOME=str(folder),CFFIXED_USER_HOME=str(folder))
    key=folder/'test.key'
    public=execute([KEY_TOOL,'generate',key],env).strip()
    app=folder/'YT Watcher.app'
    execute(['/usr/bin/ditto',ROOT/'build/YT Watcher.app',app],env)
    plist=app/'Contents/Info.plist'
    data=plistlib.loads(plist.read_bytes());data.update(SUPublicEDKey=public,CFBundleVersion='123')
    plist.write_bytes(plistlib.dumps(data))
    execute(['codesign','--force','--deep','--sign','-',app],env)
    payloads=folder/'feed';payloads.mkdir()
    archive=payloads/'YTWatcher-update-arm64.zip'
    execute(['/usr/bin/ditto','-c','-k','--sequesterRsrc','--keepParent',app,archive],env)
    spec=importlib.util.spec_from_file_location('release',ROOT/'scripts/prepare-release.py')
    release=importlib.util.module_from_spec(spec);spec.loader.exec_module(release)
    signature=execute([TOOLS/'sign_update','--ed-key-file',key,'-p',archive],env).strip()
    feed=payloads/'appcast.xml'
    release.write_feed(archive,data,'v1.2.0-build.123','Signature smoke test',signature,feed)
    execute([TOOLS/'sign_update','--ed-key-file',key,feed],env)
    item=ET.parse(feed).getroot().find('./channel/item')
    signature=item.find('enclosure').get(SPARKLE+'edSignature')
    assert item.find(SPARKLE+'version').text=='123'
    assert 'Signature smoke test' in feed.read_text()
    execute([TOOLS/'sign_update','--ed-key-file',key,'--verify',archive,signature],env)
    execute([TOOLS/'sign_update','--ed-key-file',key,'--verify',feed],env)
    with archive.open('ab') as out:out.write(b'tampered')
    execute([TOOLS/'sign_update','--ed-key-file',key,'--verify',archive,signature],env,expected=1)
    feed.write_text(feed.read_text().replace('Signature smoke test','Tampered release notes'))
    execute([TOOLS/'sign_update','--ed-key-file',key,'--verify',feed],env,expected=1)
    other=folder/'wrong.key';execute([KEY_TOOL,'generate',other],env)
    execute([TOOLS/'sign_update','--ed-key-file',other,'--verify',feed],env,expected=1)
print('Signed archive/feed accepted; modified archive, modified release notes/feed, and wrong key rejected.')
