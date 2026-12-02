import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {PassThrough, Writable} from 'node:stream';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';
import {randomBytes,randomUUID,timingSafeEqual} from 'node:crypto';
import {synthesizeWithCodex} from './synthesize.mjs';
import {MODES,PROMPTS,validateRun,buildPrompt} from './domain.mjs';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const MAX_BODY=80000;
export async function createApp({dataDir=process.env.YT_WATCHER_DATA||path.join(ROOT,'.data'),python=process.env.YT_WATCHER_PYTHON||'python3',runProcess,synthesize=synthesizeWithCodex}={}) {
  await fs.mkdir(dataDir,{recursive:true,mode:0o700});
  const token=randomBytes(32).toString('hex'), jobs=new Map();
  let active=null,closing=false,writeChain=Promise.resolve();
  let settings={prompts:PROMPTS,defaultEngine:'local'};
  try {settings={...settings,...JSON.parse(await fs.readFile(path.join(dataDir,'settings.json'),'utf8'))};}catch{}
  try {for(const job of JSON.parse(await fs.readFile(path.join(dataDir,'runs.json'),'utf8'))){if(['running','queued'].includes(job.status)){job.status='interrupted';job.stage='App closed before this run finished.';}jobs.set(job.id,job);}}catch{}
  function atomic(name,value) {writeChain=writeChain.catch(()=>{}).then(async()=>{const tmp=path.join(dataDir,name+'.tmp');await fs.writeFile(tmp,JSON.stringify(value,null,2),{mode:0o600});await fs.rename(tmp,path.join(dataDir,name));});return writeChain;}
  const persist=()=>atomic('runs.json',[...jobs.values()]);
  function startPython(args,{input,onLog,signal}={}) {
    return new Promise((resolve,reject)=>{
      if(signal?.aborted)return reject(Error('Cancelled.'));
      const proc=spawn(python,[path.join(ROOT,'src/runner.py'),...args],{cwd:ROOT,env:{...process.env,PATH:`${process.env.PATH||''}:/opt/homebrew/bin:/usr/local/bin`,PYTHONUNBUFFERED:'1',PYTHONDONTWRITEBYTECODE:'1'},stdio:['pipe','pipe','pipe'],detached:process.platform!=='win32'});
      let out='',err='',settled=false;
      const stop=()=>{try{if(process.platform==='win32')proc.kill('SIGTERM');else process.kill(-proc.pid,'SIGTERM');}catch{}};
      signal?.addEventListener('abort',stop,{once:true});
      const timer=setTimeout(()=>{stop();done(Error('Processing exceeded 45 minutes. Try a shorter focus range.'));},45*60*1000);
      function done(error,value){if(settled)return;settled=true;clearTimeout(timer);signal?.removeEventListener('abort',stop);error?reject(error):resolve(value);}
      proc.on('error',e=>done(Error(`Could not start Python: ${e.message}`)));
      proc.stdout.on('data',d=>{out+=d;if(out.length>24_000_000){stop();done(Error('The evidence report exceeded the size limit. Try a shorter video.'));}});
      proc.stderr.on('data',d=>{err=(err+d).slice(-6000);onLog?.(String(d));});
      proc.on('close',code=>{if(signal?.aborted)return done(Error('Cancelled.'));try{const result=JSON.parse(out);if(result.error)throw Error(result.error);done(null,result);}catch(e){done(Error(e.message==='Unexpected end of JSON input'?(err||`Video engine exited with code ${code}.`):e.message));}});
      proc.stdin.on('error',()=>{});proc.stdin.end(input?JSON.stringify(input):'');
    });
  }
  const processRun=runProcess||((job,ctx)=>startPython(['run'],{...ctx,input:{...job,question:buildPrompt(job),outDir:path.join(dataDir,'evidence',job.id)}}));
  async function pump(){
    if(active||closing)return;
    const job=[...jobs.values()].find(j=>j.status==='queued');if(!job)return;
    const controller=new AbortController();let resolveDone;const done=new Promise(r=>{resolveDone=r;});active={id:job.id,controller,done,resolveDone};job.status='running';job.stage=job.engine==='gemini'?'Watching with Gemini…':'Extracting local video evidence…';await persist();
    try{
      const result=await processRun(job,{signal:controller.signal,onLog:log=>{const lines=log.split('\n').filter(Boolean);if(lines.length){job.stage=lines.at(-1).replace(/^\[watch\]\s*/,'').slice(0,300);}}});
      if(controller.signal.aborted)return;
      job.report=result.report||'';
      if(result.code!==0){job.status='failed';job.stage='The video engine could not finish.';job.error=job.report.split('## Unavailable evidence').at(-1).trim().slice(0,3000)||'No usable evidence was returned.';}
      else {
        if(job.engine==='local'&&job.analysis==='codex'){
          job.stage='Local extraction complete. Preparing your outputs with Codex…';await persist();
          job.content=await synthesize(job,{dataDir,signal:controller.signal,onLog:log=>{job.stage=log;}});
          if(controller.signal.aborted)return;
        }
        job.status='completed';job.stage=job.engine==='gemini'||job.analysis==='codex'?'Your outputs are ready.':'Local evidence is ready.';job.content=job.content||(job.engine==='gemini'?job.report.split('## Answer (from Gemini)\n')[1]?.replace(/^\s*_[\s\S]*?_\s*/,'').trim()||job.report:job.report);}
      job.finishedAt=new Date().toISOString();
    }catch(e){if(!controller.signal.aborted){job.status='failed';job.stage='Processing stopped.';job.error=e.message;job.finishedAt=new Date().toISOString();}}
    finally{await persist();const finished=active;active=null;finished?.resolveDone();void pump();}
  }
  const server=http.createServer(async(req,res)=>{
    const json=(status,value)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(value));};
    try{
      // The listener is loopback-only. Reject DNS rebinding and cross-origin mutations.
      const host=req.headers.host||'';
      if(!/^127\.0\.0\.1:\d+$/.test(host))return json(403,{error:'Invalid local host.'});
      const url=new URL(req.url,`http://${host}`);
      res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');
      res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
      if(req.headers.origin&&req.headers.origin!==`http://${host}`)return json(403,{error:'Cross-origin requests are disabled.'});
      if(url.pathname.startsWith('/api/')){
        const provided=String(req.headers['x-watcher-token']||url.searchParams.get('token')||'');
        if(provided.length!==token.length||!timingSafeEqual(Buffer.from(provided),Buffer.from(token)))return json(401,{error:'Reopen YT Watcher to connect this window.'});
        let body={};
        if(['POST','PUT','PATCH'].includes(req.method)){
          if(!req.headers['content-type']?.startsWith('application/json'))return json(415,{error:'Use JSON requests.'});
          const chunks=[];let size=0;for await(const chunk of req){size+=chunk.length;if(size>MAX_BODY)return json(413,{error:'The request is too large.'});chunks.push(chunk);}try{body=JSON.parse(Buffer.concat(chunks).toString());}catch{return json(400,{error:'Invalid JSON.'});}
        }
        if(req.method==='GET'&&url.pathname==='/api/bootstrap'){
          let status;try{status=await startPython(['status']);}catch(e){status={error:e.message,geminiReady:false,tools:{}};}
          return json(200,{modes:MODES,prompts:settings.prompts,defaultEngine:settings.defaultEngine,status:{...status,codexAvailable:await fs.access(process.env.YT_WATCHER_CODEX||path.join(os.homedir(),'.local/bin/codex')).then(()=>true,()=>false)},runs:[...jobs.values()].map(({report,content,...j})=>j)});
        }
        if(req.method==='GET'&&url.pathname==='/api/runs')return json(200,[...jobs.values()].map(({report,content,...j})=>j));
        if(req.method==='PUT'&&url.pathname==='/api/settings'){
          if(!Array.isArray(body.prompts)||body.prompts.length!==4||body.prompts.some(p=>!p||typeof p.id!=='string'||typeof p.name!=='string'||!p.name.trim()||p.name.length>120||typeof p.text!=='string'||p.text.length>8000)||new Set(body.prompts.map(p=>p.id)).size!==4||body.prompts.some(p=>!PROMPTS.some(d=>d.id===p.id)))return json(400,{error:'Provide four named prompts, each under 8,000 characters.'});
          if(!['local','gemini'].includes(body.defaultEngine))return json(400,{error:'Invalid default engine.'});
          settings={prompts:body.prompts.map(({id,name,text})=>({id,name,text})),defaultEngine:body.defaultEngine};await atomic('settings.json',settings);return json(200,settings);
        }
        if(req.method==='POST'&&url.pathname==='/api/runs'){
          let run;try{run=validateRun(body);}catch(e){return json(400,{error:e.message});}
          if([...jobs.values()].filter(j=>['queued','running'].includes(j.status)).length>=10)return json(429,{error:'The queue is full. Wait for a run to finish.'});
          if(run.engine==='gemini'&&!runProcess){const s=await startPython(['status']);if(!s.geminiReady)return json(400,{error:'No Gemini key is configured. Add it to your existing watch configuration first.'});}
          const job={...run,id:randomUUID(),createdAt:new Date().toISOString(),status:'queued',stage:'Waiting in queue',title:`Video ${run.videoId}`};jobs.set(job.id,job);await persist();void pump();return json(201,job);
        }
        const match=url.pathname.match(/^\/api\/runs\/([a-f0-9-]+)(?:\/(cancel|export|frame))?$/);
        if(match){const job=jobs.get(match[1]);if(!job)return json(404,{error:'Run not found.'});
          if(req.method==='GET'&&!match[2])return json(200,job);
          if(req.method==='POST'&&match[2]==='cancel'){
            if(['queued','running'].includes(job.status)){job.status='cancelled';job.stage='Cancelled by you.';job.finishedAt=new Date().toISOString();if(active?.id===job.id)active.controller.abort();await persist();}return json(200,job);
          }
          if(req.method==='DELETE'&&!match[2]){if(['queued','running'].includes(job.status))return json(409,{error:'Cancel this run before deleting it.'});jobs.delete(job.id);await persist();await fs.rm(path.join(dataDir,'evidence',job.id),{recursive:true,force:true});return json(200,{deleted:true});}
          if(req.method==='GET'&&match[2]==='export'){
            const text=`# YT Watcher\n\nSource: ${job.url}\nCreated: ${job.createdAt}\nEngine: ${job.engine}\nStatus: ${job.status}\nOutputs: ${job.modes.join(', ')}\n\n${job.engine==='local'&&job.analysis!=='codex'?'Local evidence only. Selected prompts have not been processed by an AI model.\n\n':''}${job.content||job.report||job.error||'No output yet.'}\n\n---\n\n## Applied prompt\n\n${buildPrompt(job)}`;
            res.writeHead(200,{'Content-Type':'text/markdown; charset=utf-8','Content-Disposition':`attachment; filename="yt-watcher-${job.videoId}.md"`});return res.end(text);
          }
          if(req.method==='GET'&&match[2]==='frame'){
            const n=Number(url.searchParams.get('index'));const frames=[...(job.report||'').matchAll(/- `([^`]+\.(?:jpg|png))` \(t=([^,)]+)/g)];
            if(!Number.isInteger(n)||n<0||n>=frames.length)return json(404,{error:'Frame not found.'});
            const frame=await fs.realpath(frames[n][1]);const base=await fs.realpath(path.join(dataDir,'evidence',job.id));
            if(!frame.startsWith(base+path.sep))return json(403,{error:'Frame is outside this run.'});
            res.writeHead(200,{'Content-Type':frame.endsWith('.png')?'image/png':'image/jpeg','Cache-Control':'private, max-age=3600'});return res.end(await fs.readFile(frame));
          }
        }
        return json(404,{error:'Endpoint not found.'});
      }
      if(req.method!=='GET')return json(405,{error:'Method not allowed.'});
      const files={'/':'index.html','/app.js':'app.js','/style.css':'style.css','/icon.svg':'icon.svg'};
      const file=files[url.pathname];if(!file)return json(404,{error:'Not found.'});
      res.setHeader('Content-Type',{'html':'text/html; charset=utf-8','js':'text/javascript; charset=utf-8','css':'text/css; charset=utf-8','svg':'image/svg+xml'}[file.split('.').at(-1)]);res.end(await fs.readFile(path.join(ROOT,'web',file)));
    }catch(e){if(!res.headersSent)json(500,{error:e.message});else res.end();}
  });
  async function listen(port=0){await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,'127.0.0.1',resolve);});return `http://127.0.0.1:${server.address().port}/#${token}`;}
  async function dispatch(route,method='GET',body,extraHeaders={}) {
    return new Promise((resolve,reject)=>{
      const req=new PassThrough();req.url=route;req.method=method;req.headers={host:'127.0.0.1:1','x-watcher-token':token,'content-type':'application/json',...extraHeaders};
      const chunks=[];const headers={};
      const res=new Writable({write(chunk,encoding,callback){chunks.push(Buffer.from(chunk));callback();}});
      res.statusCode=200;res.headersSent=false;
      res.setHeader=(key,value)=>{headers[key.toLowerCase()]=value;};
      res.writeHead=(status,values={})=>{res.statusCode=status;res.headersSent=true;for(const [key,value] of Object.entries(values))res.setHeader(key,value);return res;};
      res.on('finish',()=>{const data=Buffer.concat(chunks);resolve({status:res.statusCode,headers,data,body:headers['content-type']?.startsWith('application/json')?JSON.parse(data.toString()):data.toString()});});
      res.on('error',reject);server.emit('request',req,res);req.end(body===undefined?'':JSON.stringify(body));
    });
  }
  async function close(){closing=true;const running=active;running?.controller.abort();if(running)await running.done;await persist();if(server.listening)await new Promise(r=>server.close(r));}
  return {server,listen,close,dispatch,dataDir};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const app=await createApp();const url=await app.listen(Number(process.env.PORT||0));
  console.log(JSON.stringify({url}));
  for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>{void app.close().then(()=>process.exit(0));});
}
