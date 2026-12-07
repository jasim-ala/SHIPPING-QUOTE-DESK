import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createServer} from 'node:net';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import samples from '../lib/fixtures.json' with {type:'json'};
test('hosted-mode HTTP process restart retains the visitor cookie, approved RFQ and unique deal',async()=>{
 const probe=createServer();await new Promise(r=>probe.listen(0,'127.0.0.1',r));const port=probe.address().port;await new Promise(r=>probe.close(r));
 const dir=await mkdtemp(join(tmpdir(),'sqd-hosted-http-'));let child;const base='http://127.0.0.1:'+port;
 async function launch(){child=spawn(process.execPath,['scripts/preview.mjs'],{cwd:new URL('../',import.meta.url),env:{...process.env,PORT:String(port),DEMO_TEST_DB:'file:'+join(dir,'test.db')},stdio:['ignore','pipe','pipe']});await new Promise((resolve,reject)=>{child.stdout.on('data',chunk=>{if(String(chunk).includes('local preview:'))resolve();});child.once('error',reject);child.once('exit',code=>reject(Error('Preview exited '+code)));});}
 async function stop(){if(child&&child.exitCode===null){const exited=new Promise(r=>child.once('exit',r));child.kill('SIGTERM');await exited;}}
 let cookie='';async function call(path,method='GET',body){const r=await fetch(base+'/api'+path,{method,headers:{cookie,origin:base,'content-type':'application/json'},...(body!==undefined?{body:JSON.stringify(body)}:{})});if(r.headers.get('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0];return {status:r.status,data:await r.json()};}
 try{
  await launch();assert.equal((await call('/me')).status,401);assert.equal((await call('/demo/start','POST',{acceptSyntheticOnly:true})).status,201);
  const r=(await call('/rfqs','POST',{raw:samples[0].text})).data,path='/rfqs/'+r.id;await call(path+'/approve','POST',{revision:1,reviewed:true});const original=(await call(path+'/handoff','POST',{revision:2})).data.deal.id;
  await stop();await launch();const after=await call(path);assert.equal(after.status,200);assert.equal(after.data.status,'approved');assert.equal(after.data.deal.id,original);assert.equal((await call(path+'/handoff','POST',{revision:2})).data.deal.id,original);
  assert.equal((await fetch(base+'/.data/test.db')).status,404);assert.equal((await fetch(base+'/lib/demo.mjs')).status,404);
 }finally{await stop();await rm(dir,{recursive:true,force:true});}
});
