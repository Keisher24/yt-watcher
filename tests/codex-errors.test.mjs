import test from 'node:test';
import assert from 'node:assert/strict';
import {codexFailure} from '../src/synthesize.mjs';
test('Codex JSON stdout errors are actionable and redact credentials', () => {
  const message = codexFailure({code:1,stderr:'',stdout:'not json\n'+JSON.stringify({type:'error',message:'Usage limit reached sk-'+ 'a'.repeat(32)})+'\n'});
  assert.match(message,/Usage limit reached/);
  assert.match(message,/redacted credential/);
  assert.ok(!message.includes('a'.repeat(32)));
});
test('failed turns and stderr have meaningful fallbacks', () => {
  assert.match(codexFailure({code:1,stdout:JSON.stringify({type:'turn.failed',error:{message:'Sign in again'}}),stderr:''}),/Sign in again/);
  assert.match(codexFailure({code:2,stdout:'broken json',stderr:'Unsupported model'}),/Unsupported model/);
  assert.match(codexFailure({code:1,stdout:'',stderr:''}),/sign-in/i);
});
