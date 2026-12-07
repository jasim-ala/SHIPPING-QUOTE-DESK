import {handleAPI,digest} from '../shared/api.mjs';
import samples from './fixtures.json' with {type:'json'};
import options from './options.json' with {type:'json'};
const json=(data,status=200,headers={})=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store',...headers}});
const deny=(status,error)=>json({error},status);
const tokenOf=req=>req.headers.get('cookie')?.match(/(?:^|;\s*)sqd_session=([^;]+)/)?.[1]||'';
export const securityHeaders={
 'Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
 'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Cache-Control':'no-store','X-Frame-Options':'DENY','Permissions-Policy':'camera=(), microphone=(), geolocation=()'
};
export async function cleanup(db,now=Date.now()){
 const expired='SELECT owner FROM demo_visitors WHERE expires<=?';
 const statements=[
  'DELETE FROM attempts WHERE owner IN ('+expired+')',
  'DELETE FROM deals WHERE owner IN ('+expired+')',
  'DELETE FROM events WHERE owner IN ('+expired+')',
  'DELETE FROM revisions WHERE rfq_id IN (SELECT id FROM rfqs WHERE owner IN ('+expired+'))',
  'DELETE FROM rfqs WHERE owner IN ('+expired+')',
  "DELETE FROM rate_limits WHERE key IN (SELECT 'write:'||owner FROM demo_visitors WHERE expires<=?)",
  'DELETE FROM sessions WHERE user_id IN ('+expired+')'
 ];
 // Mark expired owners before removing visitor rows; delete users after their foreign keys.
 await db.batch([...statements.map(sql=>db.prepare(sql).bind(now)),
  db.prepare('UPDATE users SET password_hash=? WHERE id IN ('+expired+')').bind('expired-demo',now),
  db.prepare('DELETE FROM demo_visitors WHERE expires<=?').bind(now),
  db.prepare("DELETE FROM users WHERE password_hash='expired-demo'").bind()]);
}
export function createDemoHandler(db,{now=()=>Date.now(),secure=true}={}){
 const q=(sql,...args)=>db.prepare(sql).bind(...args);
 const first=(sql,...args)=>q(sql,...args).first();
 return async function demo(req){
  const url=new URL(req.url),path=url.pathname,method=req.method,t=now();
  try{
   if(!['GET','POST','PATCH'].includes(method))return deny(405,'Method not allowed.');
   if(!/^\/api\/(?:me|logout|overview|activity|rfqs(?:\/RFQ-[a-f0-9-]{36}(?:\/(?:approve|handoff|export|stage))?)?|demo\/start)$/.test(path))return deny(404,'Endpoint not found.');
   if(url.search.length>300)return deny(414,'Search is too long.');
   let body;
   if(method!=='GET'){
    if(req.headers.get('Origin')!==url.origin)return deny(403,'Same-origin requests are required.');
    if(!req.headers.get('Content-Type')?.startsWith('application/json'))return deny(415,'Use application/json.');
    if(+(req.headers.get('Content-Length')||0)>8192)return deny(413,'Request is too large.');
    const text=await req.text();if(new TextEncoder().encode(text).length>8192)return deny(413,'Request is too large.');
    try{body=JSON.parse(text);if(!body||Array.isArray(body)||typeof body!=='object')throw 0;}catch{return deny(400,'Expected a JSON object.');}
   }
   const day=new Date(t).toISOString().slice(0,10);
   const budget=await first('UPDATE demo_budget SET requests=CASE WHEN day=? THEN requests+1 ELSE 1 END, starts=CASE WHEN day=? THEN starts ELSE 0 END,day=? WHERE id=1 RETURNING requests',day,day,day);
   if(!budget||budget.requests>5000)return deny(429,'The daily demo allowance is reached. Please return tomorrow.');
   if(path==='/api/demo/start'&&method==='POST'){
    if(body.acceptSyntheticOnly!==true)return deny(400,'Confirm that this desk uses fictional sample data only.');
    await cleanup(db,t);
    const existing=await first('SELECT s.user_id FROM sessions s JOIN demo_visitors v ON v.owner=s.user_id WHERE s.token_hash=? AND s.expires>? AND v.expires>?',await digest(tokenOf(req)),t,t);
    if(existing)return json({ok:true});
    const token=crypto.randomUUID()+crypto.randomUUID(),owner=crypto.randomUUID(),hash=await digest(token),expires=t+2*3600000;
    const rows=await db.batch([
     q('INSERT INTO users(id,email,password_hash,role) SELECT ?,?,?,? WHERE (SELECT count(*) FROM demo_visitors)<20 AND (SELECT starts FROM demo_budget WHERE id=1)<40',owner,'visitor-'+owner.slice(0,8)+'@demo.example.test','no-password-login','operator'),
     q('INSERT INTO demo_visitors SELECT id,?,0 FROM users WHERE id=?',expires,owner),
     q('INSERT INTO sessions SELECT ?,id,? FROM users WHERE id=?',hash,expires,owner),
     q('UPDATE demo_budget SET starts=starts+1 WHERE id=1 AND EXISTS(SELECT 1 FROM users WHERE id=?)',owner)
    ]);
    if(!rows[0].meta.changes)return deny(429,'Demo capacity is reached. Try again later.');
    return json({ok:true,expires},201,{'Set-Cookie':`sqd_session=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=7200${secure?'; Secure':''}`});
   }
   const user=await first('SELECT v.owner,v.expires,v.requests FROM demo_visitors v JOIN sessions s ON s.user_id=v.owner WHERE s.token_hash=? AND s.expires>? AND v.expires>?',await digest(tokenOf(req)),t,t);
   if(!user)return deny(401,'Start a private demo. Sessions last two hours.');
   if(path==='/api/logout'&&method==='POST'){
    await q('UPDATE demo_visitors SET expires=? WHERE owner=?',t,user.owner).run();await cleanup(db,t);
    return json({ok:true},200,{'Set-Cookie':`sqd_session=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0${secure?'; Secure':''}`});
   }
   const used=await first('UPDATE demo_visitors SET requests=requests+1 WHERE owner=? AND requests<400 AND expires>? RETURNING requests',user.owner,t);
   if(!used)return deny(429,'This session reached its 400-request allowance. End the demo to clear it.');
   if(path==='/api/me'&&method==='GET')return json({email:'Private visitor demo',role:'operator',environment:'Hosted SQL demo',syntheticOnly:true,expires:user.expires});
   if(path==='/api/rfqs'&&method==='POST'){
    if(Object.keys(body).some(k=>k!=='raw')||!samples.some(s=>s.text===body.raw))return deny(422,'Choose one of the supplied fictional examples. Free text is not accepted in the public demo.');
    if((await first('SELECT count(*) AS n FROM rfqs WHERE owner=?',user.owner)).n>=12)return deny(409,'This demo allows 12 enquiries. End the session to clear your desk.');
   }
   if(method==='PATCH'){
    if(!body.fields||typeof body.fields!=='object'||Array.isArray(body.fields)||Object.keys(body).some(k=>!['fields','revision'].includes(k)))return deny(422,'Choose the supplied fictional field values.');
    if(Object.keys(body.fields).length!==Object.keys(options).length||Object.entries(body.fields).some(([k,v])=>!options[k]?.includes(v)))return deny(422,'Only the supplied fictional field values are accepted.');
    if(body.revision>=30)return deny(409,'This demo allows 30 revisions per enquiry.');
   }
   if(path.endsWith('/handoff')&&method==='POST'){
    const id=path.split('/')[3];
    if((await first('SELECT count(*) AS n FROM attempts WHERE rfq_id=? AND owner=?',id,user.owner)).n>=40)return deny(409,'This demo allows 40 handoff attempts per enquiry.');
   }
   const forwarded=new Request(req.url,{method,headers:req.headers,...(method!=='GET'?{body:JSON.stringify(body)}:{})});
   return await handleAPI(forwarded,{DB:db,LOCAL_MODE:true,CLIENT_IP:'not-used'});
  }catch{return deny(503,'The demo database is unavailable. Nothing is confirmed; retry safely.');}
 };
}
