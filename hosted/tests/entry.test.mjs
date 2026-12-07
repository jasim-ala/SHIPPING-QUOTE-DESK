import test from 'node:test';
import assert from 'node:assert/strict';
import {createEndpoint} from '../api/index.mjs';
import {connect} from '../lib/database.mjs';
import {migrate} from '../lib/migrate.mjs';
import samples from '../lib/fixtures.json' with {type:'json'};
function response(){return {statusCode:200,headers:{},setHeader(k,v){this.headers[k.toLowerCase()]=v;},end(text){this.body=JSON.parse(text);}};}
async function request(endpoint,route,{method='GET',body,cookie='',host='demo.vercel.app',origin='https://demo.vercel.app'}={}){const res=response();await endpoint({url:'/api?route='+route,method,body,headers:{host,origin,cookie,'content-type':'application/json'}},res);return res;}
test('actual Vercel Node entry handles rewrite, cookies, isolation, static guards and unavailable configuration',async()=>{
 const db=connect({url:':memory:'});try{
  await migrate(db);const env={VERCEL_URL:'demo.vercel.app'};const endpoint=createEndpoint({database:()=>db,env});
  const signedOut=await request(endpoint,'me');assert.equal(signedOut.statusCode,401);assert.equal(signedOut.headers['cache-control'],'no-store');assert.match(signedOut.headers['content-security-policy'],/frame-ancestors 'none'/);
  const start=await request(endpoint,'demo/start',{method:'POST',body:{acceptSyntheticOnly:true}});assert.equal(start.statusCode,201);const cookie=start.headers['set-cookie'].split(';')[0];
  const r=await request(endpoint,'rfqs',{method:'POST',cookie,body:{raw:samples[0].text}});assert.equal(r.statusCode,201);
  const cold=createEndpoint({database:()=>db,env});assert.equal((await request(cold,'rfqs/'+r.body.id,{cookie})).statusCode,200);
  assert.equal((await request(cold,'rfqs/'+r.body.id)).statusCode,401);
  assert.equal((await request(endpoint,'me',{cookie,host:'evil.example'})).statusCode,403);
  assert.equal((await request(endpoint,'demo/start',{method:'POST',body:{acceptSyntheticOnly:true},origin:'https://evil.example'})).statusCode,403);
  assert.equal((await request(endpoint,'rfqs',{method:'POST',cookie,body:'x'.repeat(9000)})).statusCode,413);
  const unconfigured=createEndpoint({database:()=>{throw Error('missing database');},env});assert.equal((await request(unconfigured,'me')).statusCode,503);
 }finally{db.close();}
});
