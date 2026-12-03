// Verify the same profile used by synthesis with no login or network requests.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {codexPolicy,providerEnv} from '../src/provider-security.mjs';
import {findExecutable,runChild} from '../src/runtime.mjs';

const executable=await findExecutable('codex');
assert.ok(executable,'Install the official Codex CLI before running this check.');
const folder=await fs.mkdtemp(path.join(os.tmpdir(),'watcher-policy-test-'));
try{
  const sentinel=path.join(folder,'outside.txt');
  await fs.writeFile(sentinel,'TEST_ONLY');
  const env={...providerEnv('codex'),CODEX_HOME:path.join(folder,'codex-home')};
  await fs.mkdir(env.CODEX_HOME);
  const args=[...codexPolicy,'sandbox','macos','--permission-profile','watcher','--'];
  const positive=await runChild(executable,[...args,'/bin/echo','sandbox-started'],{cwd:folder,env,timeoutMs:15000});
  assert.equal(positive.code,0,positive.stderr);
  assert.match(positive.stdout,/sandbox-started/);
  const negative=await runChild(executable,[...args,'/bin/cat',sentinel],{cwd:folder,env,timeoutMs:15000});
  assert.notEqual(negative.code,0,'The profile allowed a read outside its permitted paths');
  assert.match(negative.stderr,/Operation not permitted|Permission denied/);
  assert.doesNotMatch(negative.stdout,/TEST_ONLY/);
  console.log('Codex sandbox started and blocked a read of the test file.');
}finally{
  await fs.rm(folder,{recursive:true,force:true});
}
