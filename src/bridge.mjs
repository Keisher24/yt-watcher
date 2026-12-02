// Native transport: the same API handlers as the browser server, over private stdio.
import readline from 'node:readline';
import {createApp} from './server.mjs';
const app=await createApp();
const input=readline.createInterface({input:process.stdin,crlfDelay:Infinity});
function emit(value){process.stdout.write(JSON.stringify(value)+'\n');}
emit({ready:true});
input.on('line',async line=>{let message;try{message=JSON.parse(line);if(!message.route?.startsWith('/api/'))throw Error('Invalid API route.');const result=await app.dispatch(message.route,message.method,message.body);emit({id:message.id,status:result.status,body:result.body,headers:result.headers,...(result.headers['content-type']?.startsWith('image/')?{base64:result.data.toString('base64')}:{})});}catch(e){emit({id:message?.id,status:500,body:{error:e.message}});}});
let stopping=false;
async function stop(){if(stopping)return;stopping=true;await app.close();process.exit(0);}
input.on('close',stop);
for(const signal of ['SIGTERM','SIGINT'])process.on(signal,stop);
