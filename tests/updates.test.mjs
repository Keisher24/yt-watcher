import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
const python=process.env.YT_WATCHER_PYTHON||(process.platform==='win32'?'python':'python3');
function check(source){const r=spawnSync(python,['-B','-c',source],{encoding:'utf8'});assert.equal(r.status,0,r.stderr);}
const imports=`import importlib.util, pathlib\ndef module(name, path):\n spec=importlib.util.spec_from_file_location(name,path)\n value=importlib.util.module_from_spec(spec)\n spec.loader.exec_module(value)\n return value\n`;
test('app requires signed feeds and pre-extraction signatures, pinned publisher, and click-to-install',()=>check(imports+`
m=module('app_plist','scripts/write-app-plist.py')
p=m.app_plist({'BUILD_NUMBER':'101','RELEASE_VERSION':'1.2.0'})
assert p['SURequireSignedFeed'] and p['SUVerifyUpdateBeforeExtraction']
assert p['SUAutomaticallyUpdate'] is False and p['SUAllowsAutomaticUpdates'] is False
assert p['SUEnableSystemProfiling'] is False
assert p['SUFeedURL']=='https://github.com/Keisher24/yt-watcher/releases/latest/download/appcast.xml'
assert p['CFBundleVersion']=='101'
try:m.app_plist({'BUILD_NUMBER':'-1'})
except ValueError:pass
else:raise AssertionError('Invalid version accepted')
`));
test('release order rejects duplicate, old, and invalid builds',()=>check(imports+`
m=module('order','scripts/check-release-order.py')
m.check_order('102','v1.2.0-build.101')
for build in ('101','100','0','bad'):
 try:m.check_order(build,'v1.2.0-build.101')
 except ValueError:pass
 else:raise AssertionError('Unsafe release order accepted')
`));
test('release signing refuses missing keys without printing credentials',()=>check(imports+`
import os
m=module('release','scripts/prepare-release.py')
os.environ['SPARKLE_PRIVATE_KEY']='not-a-private-key'
try:m.read_key()
except ValueError as error:assert 'not-a-private-key' not in str(error)
else:raise AssertionError('Malformed signing key accepted')
assert 'SPARKLE_PRIVATE_KEY' not in os.environ
`));
test('release archive validation rejects unsigned feeds and bundled private material',()=>check(imports+`
import tempfile,zipfile,plistlib
m=module('release','scripts/prepare-release.py')
p=module('app_plist','scripts/write-app-plist.py').app_plist({'BUILD_NUMBER':'101'})
with tempfile.TemporaryDirectory() as folder:
 archive=pathlib.Path(folder)/'app.zip'
 with zipfile.ZipFile(archive,'w') as z:z.writestr('YT Watcher.app/Contents/Info.plist',plistlib.dumps(p))
 assert m.archive_metadata(archive)['CFBundleVersion']=='101'
 p['SURequireSignedFeed']=False
 with zipfile.ZipFile(archive,'w') as z:z.writestr('YT Watcher.app/Contents/Info.plist',plistlib.dumps(p))
 try:m.archive_metadata(archive)
 except ValueError:pass
 else:raise AssertionError('Unsigned feed accepted')
 with zipfile.ZipFile(archive,'w') as z:z.writestr('ed25519.key','secret')
 try:m.archive_metadata(archive)
 except ValueError:pass
 else:raise AssertionError('Unexpected archive file accepted')
`));
