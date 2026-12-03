import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {runChild} from '../src/runtime.mjs';

for (const reason of ['cancel', 'timeout', 'output limit']) {
  test(`real child that ignores termination has exited after ${reason}`, {timeout:10000}, async () => {
    const controller = new AbortController();
    let child;
    const task = runChild(process.execPath, ['-e', "process.on('SIGTERM',()=>{});console.log('READY');setInterval(()=>{},1000)"], {
      signal: controller.signal,
      killGraceMs: 50,
      timeoutMs: reason === 'timeout' ? 500 : 5000,
      maxOutput: reason === 'output limit' ? 2 : 1000,
      onStdout: () => { if (reason === 'cancel') controller.abort(); },
      spawnProcess: (...args) => { child = spawn(...args); return child; }
    });
    try {
      await assert.rejects(task, reason === 'cancel' ? /Cancelled/ : reason === 'timeout' ? /timed out/ : /size limit/);
      assert.ok(child.exitCode !== null || child.signalCode !== null, 'must wait for process exit');
      if (process.platform !== 'win32') assert.throws(() => process.kill(child.pid, 0), /ESRCH/);
    } finally {
      if (child?.pid) { try { process.platform === 'win32' ? child.kill('SIGKILL') : process.kill(-child.pid, 'SIGKILL'); } catch {} }
    }
  });
}

test('cancelling a process group also kills a stubborn descendant', {skip:process.platform==='win32',timeout:10000}, async()=>{
  const controller=new AbortController();let parent,descendant,output='';
  const source=`const {spawn}=require('node:child_process');process.on('SIGTERM',()=>{});const child=spawn(process.execPath,['-e',"process.on('SIGTERM',()=>{});console.log('CHILD_READY');setInterval(()=>{},1000)"],{stdio:['ignore','pipe','inherit']});console.log('PID='+child.pid);child.stdout.pipe(process.stdout);setInterval(()=>{},1000);`;
  const task=runChild(process.execPath,['-e',source],{signal:controller.signal,killGraceMs:50,onStdout:chunk=>{output+=chunk;descendant=Number(output.match(/PID=(\d+)/)?.[1]);if(output.includes('CHILD_READY'))controller.abort();},spawnProcess:(...args)=>{parent=spawn(...args);return parent;}});
  try{await assert.rejects(task,/Cancelled/);assert.throws(()=>process.kill(parent.pid,0),/ESRCH/);let exited=false;for(let i=0;i<100;i++){try{process.kill(descendant,0);}catch{exited=true;break;}await new Promise(r=>setTimeout(r,10));}assert.ok(exited,'descendant must not continue after cancellation');}
  finally{try{process.kill(-parent.pid,'SIGKILL');}catch{}}
});
