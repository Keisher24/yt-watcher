import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {spawn} from 'node:child_process';
import readline from 'node:readline';

test('native bridge bootstraps a fresh user without borrowing owner config or downloading WhisperX',async t=>{
  const root=await fs.mkdtemp(path.join(os.tmpdir(),'watcher-new-user-'));
  const env={...process.env,HOME:root,USERPROFILE:root,YT_WATCHER_DATA:path.join(root,'data'),WATCH_ENGINE:'local',WATCH_WHISPER_BACKEND:'whisperx'};
  for(const name of ['WATCH_WHISPERX_BIN','GEMINI_API_KEY','OPENAI_API_KEY','GROQ_API_KEY','YT_WATCHER_CODEX','YT_WATCHER_CLAUDE'])delete env[name];
  const child=spawn(process.execPath,['src/bridge.mjs'],{env,stdio:['pipe','pipe','pipe']});
  const lines=readline.createInterface({input:child.stdout});let stderr='';child.stderr.on('data',d=>stderr+=d);
  const closed=new Promise(resolve=>child.on('close',resolve));
  t.after(async()=>{child.stdin.end();await closed;await fs.rm(root,{recursive:true,force:true});});
  const result=await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Bridge startup timed out: '+stderr)),15000);lines.on('line',line=>{let message;try{message=JSON.parse(line);}catch{return reject(Error('Unexpected protocol output.'));}if(message.ready)child.stdin.write(JSON.stringify({id:'boot',route:'/api/bootstrap',method:'GET'})+'\n');else if(message.id==='boot'){clearTimeout(timer);resolve(message);}});child.on('error',reject);});
  assert.equal(result.status,200);assert.equal(result.body.defaultEngine,'local');assert.equal(result.body.setup.status,'idle');assert.equal(result.body.status.local.whisperxReady,false);assert.equal(result.body.status.local.ready,false);assert.ok(result.body.providers.some(p=>p.id==='claude'));
  await assert.rejects(()=>fs.access(path.join(root,'.config','watch','.env')));
  await assert.rejects(()=>fs.access(path.join(root,'.cache','watch','whisperx-venv')));
});
