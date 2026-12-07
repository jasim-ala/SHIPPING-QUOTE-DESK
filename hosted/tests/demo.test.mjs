import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {connect,productionDatabase} from '../lib/database.mjs';
import {migrate} from '../lib/migrate.mjs';
import {createDemoHandler,cleanup} from '../lib/demo.mjs';
import samples from '../lib/fixtures.json' with {type:'json'};
import options from '../lib/options.json' with {type:'json'};
async function setup(t){const dir=await mkdtemp(join(tmpdir(),'sqd-hosted-'));const url='file:'+join(dir,'demo.db');const db=connect({url});await migrate(db);const handler=createDemoHandler(db);t.after(async()=>{db.close();await rm(dir,{recursive:true,force:true});});return {db,url,handler};}
function caller(handler,cookie=''){return async(path,method='GET',body,headers={})=>{
 const response=await handler(new Request('https://demo.example'+path,{method,headers:{cookie,origin:'https://demo.example','content-type':'application/json',...headers},...(body!==undefined?{body:typeof body==='string'?body:JSON.stringify(body)}:{})}));
 return {status:response.status,data:await response.json(),cookie:response.headers.get('set-cookie')};
};}
async function start(handler){const r=await caller(handler)('/api/demo/start','POST',{acceptSyntheticOnly:true});assert.equal(r.status,201);assert.match(r.cookie,/HttpOnly; SameSite=Strict; Max-Age=7200; Secure/);return {cookie:r.cookie.split(';')[0],call:caller(handler,r.cookie.split(';')[0])};}
async function complete(call){const r=await call('/api/rfqs','POST',{raw:samples[0].text});assert.equal(r.status,201);return r.data;}
test('fresh private entry, isolation, origin and arbitrary customer input blocked',async t=>{
 const {handler}=await setup(t);const a=await start(handler),b=await start(handler),r=await complete(a.call);
 assert.equal((await caller(handler)('/api/me')).status,401);
 assert.equal((await b.call('/api/rfqs/'+r.id)).status,404);
 assert.equal((await b.call('/api/rfqs/'+r.id,'PATCH',{revision:1,fields:r.fields})).status,404);
 assert.equal((await b.call('/api/rfqs/'+r.id+'/approve','POST',{revision:1,reviewed:true})).status,404);
 assert.deepEqual((await b.call('/api/rfqs')).data.records,[]);
 assert.equal((await a.call('/api/login','POST',{email:'operator@example.test',password:'anything'})).status,404);
 assert.equal((await a.call('/api/rfqs','POST',{raw:'Real customer cargo text'})).status,422);
 assert.equal((await a.call('/api/rfqs/'+r.id,'PATCH',{revision:1,fields:{...r.fields,contact:'private@real.example'}})).status,422);
 assert.equal((await a.call('/api/rfqs','POST',{raw:samples[0].text},{origin:'https://evil.example'})).status,403);
 assert.equal((await caller(handler)('/api/demo/start','POST',{})).status,400);
});
test('incomplete clarification, review confirmation, approval, edit revocation and stale update',async t=>{
 const {handler}=await setup(t);const {call}=await start(handler);const incomplete=(await call('/api/rfqs','POST',{raw:samples[1].text})).data;
 assert.equal(incomplete.status,'clarification');assert.equal((await call('/api/rfqs/'+incomplete.id+'/approve','POST',{revision:1,reviewed:true})).status,422);
 assert.equal((await call('/api/rfqs/'+incomplete.id+'/handoff','POST',{revision:1})).status,409);
 const r=await complete(call),path='/api/rfqs/'+r.id;
 assert.equal((await call(path+'/approve','POST',{revision:1,approved:true})).status,400);
 assert.equal((await call(path+'/approve','POST',{revision:1,reviewed:true})).status,200);
 assert.equal((await call(path+'/export')).status,200);
 assert.equal((await call(path,'PATCH',{revision:2,fields:r.fields})).status,200);
 assert.equal((await call(path+'/handoff','POST',{revision:3})).status,409);
 assert.equal((await call(path+'/export')).status,409);
 assert.equal((await call(path,'PATCH',{revision:2,fields:r.fields})).status,409);
 assert.equal((await call(path)).data.approved_revision,null);
});
test('simulated outage, concurrent retries create one deal; stage preserved; cold client persistence',async t=>{
 const {db,url,handler}=await setup(t);const {call,cookie}=await start(handler);const r=await complete(call),path='/api/rfqs/'+r.id;
 await call(path+'/approve','POST',{revision:1,reviewed:true});
 assert.equal((await call(path+'/handoff','POST',{revision:2,simulateOutage:true})).status,503);
 assert.equal((await db.prepare('SELECT count(*) AS n FROM deals').bind().first()).n,0);
 const responses=await Promise.all(Array.from({length:8},()=>call(path+'/handoff','POST',{revision:2})));
 assert(responses.every(r=>r.status===200));assert.equal(new Set(responses.map(r=>r.data.deal.id)).size,1);
 const deal=responses[0].data.deal;
 assert.equal((await call(path+'/stage','POST',{revision:2,stageVersion:deal.stage_version,stage:'Completed'})).status,200);
 assert.equal((await call(path+'/handoff','POST',{revision:2})).data.deal.stage,'Completed');
 const cold=connect({url});try{const fresh=caller(createDemoHandler(cold),cookie);const record=(await fresh(path)).data;assert.equal(record.deal.id,deal.id);assert.equal(record.deal.stage,'Completed');assert.equal(record.attempts.length,10);assert.equal(record.status,'approved');}finally{cold.close();}
 assert.equal((await db.prepare('SELECT count(*) AS n FROM deals').bind().first()).n,1);
});
test('atomic batch rollback, optimistic concurrent edits, revision cap',async t=>{
 const {db,handler}=await setup(t);const {call}=await start(handler);const r=await complete(call),path='/api/rfqs/'+r.id;
 const edits=await Promise.all([call(path,'PATCH',{revision:1,fields:r.fields}),call(path,'PATCH',{revision:1,fields:r.fields})]);assert.deepEqual(edits.map(r=>r.status).sort(),[200,409]);
 await db.client.execute("CREATE TRIGGER test_audit_failure BEFORE INSERT ON events BEGIN SELECT RAISE(ABORT,'audit failed'); END");
 assert.equal((await call(path,'PATCH',{revision:2,fields:r.fields})).status,500);
 assert.equal((await call(path)).data.revision,2);
 await db.client.execute('DROP TRIGGER test_audit_failure');
 await db.client.execute({sql:'UPDATE rfqs SET revision=30 WHERE id=?',args:[r.id]});
 assert.equal((await call(path,'PATCH',{revision:30,fields:r.fields})).status,409);
});
test('expiry removes records, sessions, deals, revisions and audits; logout clears immediately',async t=>{
 const {db,handler}=await setup(t);const {call}=await start(handler);const r=await complete(call);await call('/api/rfqs/'+r.id+'/approve','POST',{revision:1,reviewed:true});await call('/api/rfqs/'+r.id+'/handoff','POST',{revision:2});
 await db.client.execute('UPDATE demo_visitors SET expires=0');assert.equal((await call('/api/me')).status,401);await cleanup(db);
 for(const table of ['users','sessions','demo_visitors','rfqs','revisions','events','deals','attempts','rate_limits'])assert.equal((await db.prepare('SELECT count(*) AS n FROM '+table).bind().first()).n,0,table);
 const b=await start(handler);await complete(b.call);assert.equal((await b.call('/api/logout','POST',{})).status,200);assert.equal((await b.call('/api/me')).status,401);
});
test('strict payload limits, record/session/global storage bounds and database fail closed',async t=>{
 const {db,handler}=await setup(t);const {call}=await start(handler);
 assert.equal((await call('/api/rfqs','POST','x'.repeat(8193))).status,413);
 assert.equal((await call('/api/rfqs','POST','{')).status,400);
 assert.equal((await call('/api/rfqs','POST',[],{'content-type':'text/plain'})).status,415);
 for(let i=0;i<12;i++)assert.equal((await call('/api/rfqs','POST',{raw:samples[0].text})).status,201);
 assert.equal((await call('/api/rfqs','POST',{raw:samples[0].text})).status,409);
 await db.client.execute('UPDATE demo_visitors SET requests=400');assert.equal((await call('/api/overview')).status,429);
 await db.client.execute('UPDATE demo_budget SET starts=40');assert.equal((await caller(handler)('/api/demo/start','POST',{acceptSyntheticOnly:true})).status,429);
 await db.client.execute('UPDATE demo_budget SET requests=5000');assert.equal((await call('/api/me')).status,429);
 assert.throws(()=>productionDatabase({}),/dedicated/);assert.throws(()=>productionDatabase({TURSO_DATABASE_URL:'file:demo.db',TURSO_AUTH_TOKEN:'test'}),/dedicated/);
 assert(options.contact.every(x=>!x||x.endsWith('.example.test')));
});
