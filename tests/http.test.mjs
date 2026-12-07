import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdtempSync,rmSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {openDB} from '../src/sqlite.mjs';
import {passwordHash} from '../src/api.mjs';
const cwd=new URL('../',import.meta.url);
async function start(path,port=0){
 const child=spawn(process.execPath,['src/local.mjs'],{cwd,env:{...process.env,DB_PATH:path,PORT:String(port)},stdio:['ignore','pipe','pipe']});
 const url=await new Promise((resolve,reject)=>{let output='';const timer=setTimeout(()=>{child.kill();reject(new Error('Server launch timed out'));},8000);child.stdout.on('data',chunk=>{output+=chunk;const match=output.match(/http:\/\/localhost:(\d+)/);if(match){clearTimeout(timer);resolve(match[0]);}});child.once('exit',code=>{clearTimeout(timer);reject(new Error('Server exited '+code));});child.stderr.on('data',()=>{});});return {child,url};
}
async function stop(child){const exited=once(child,'exit');child.kill('SIGTERM');await exited;}
test('fresh HTTP process: login, routes, concurrent handoff, restart retains cookie and records',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'sqd-http-')),path=join(dir,'db.sqlite');const db=openDB(path);db.raw.prepare('INSERT INTO users(id,email,password_hash,role) VALUES(?,?,?,?)').run('http-user','http@example.test',await passwordHash('HTTP-training-2027'),'operator');db.close();let server=await start(path);t.after(async()=>{if(server.child.exitCode===null)await stop(server.child);rmSync(dir,{recursive:true,force:true});});
 let cookie='';const req=async(p,method='GET',data)=>{const r=await fetch(server.url+p,{method,headers:{Origin:server.url,'Content-Type':'application/json',Cookie:cookie},...(data?{body:JSON.stringify(data)}:{})});return r;};
 assert.equal((await req('/api/me')).status,401);
 const login=await req('/api/login','POST',{email:'http@example.test',password:'HTTP-training-2027'});assert.equal(login.status,200);cookie=login.headers.get('Set-Cookie').split(';')[0];
 const sample=JSON.parse(readFileSync(new URL('../fixtures/enquiries.json',import.meta.url)))[0];const created=await req('/api/rfqs','POST',{raw:sample.text});assert.equal(created.status,201);const r=await created.json();assert.equal((await req('/rfqs/'+r.id)).status,200);assert.equal((await req('/api/rfqs/'+r.id+'/approve','POST',{revision:1,reviewed:true})).status,200);
 const retries=await Promise.all(Array.from({length:12},()=>req('/api/rfqs/'+r.id+'/handoff','POST',{revision:2})));assert.ok(retries.every(x=>x.status===200));const ids=await Promise.all(retries.map(async r=>(await r.json()).deal.id));assert.equal(new Set(ids).size,1);
 const port=Number(new URL(server.url).port);await stop(server.child);server=await start(path,port);const restored=await req('/api/rfqs/'+r.id);assert.equal(restored.status,200);const saved=await restored.json();assert.equal(saved.deal.id,ids[0]);assert.equal(saved.attempts.length,12);assert.equal(saved.status,'approved');assert.equal((await req('/api/me')).status,200);
 const unauthorized=await fetch(server.url+'/api/rfqs/'+r.id);assert.equal(unauthorized.status,401);const mismatch=await fetch(server.url+'/api/rfqs',{method:'POST',headers:{Origin:'https://not-this-desk.test','Content-Type':'application/json',Cookie:cookie},body:'{}'});assert.equal(mismatch.status,403);
 const oversized=await req('/api/rfqs','POST',{raw:'x'.repeat(41000)});assert.equal(oversized.status,413);assert.match((await req('/')).headers.get('Content-Security-Policy'),/connect-src 'self'/);assert.equal((await req('/src/api.mjs')).status,404);
});
