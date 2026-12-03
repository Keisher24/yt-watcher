import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
const python=process.env.YT_WATCHER_PYTHON||(process.platform==='win32'?'python':'python3');
test('Intel Mac setup refuses installation before importing the installer',()=>{
  const result=spawnSync(python,['-B','-c',`import sys\nsys.path.insert(0,'src')\nimport local_setup\nlocal_setup.platform.system=lambda:'Darwin'\nlocal_setup.platform.machine=lambda:'x86_64'\ntry:\n local_setup.install()\nexcept RuntimeError as e:\n print(e)\n assert 'Intel Macs are unsupported' in str(e)\n assert 'setup' not in sys.modules\nelse:\n raise AssertionError('Intel install was allowed')`],{encoding:'utf8'});
  assert.equal(result.status,0,result.stderr);
});
