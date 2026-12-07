import {parse,validate,cleanFields,draft,minimal} from './domain.mjs';
const json=(data,status=200,headers={})=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store',...headers}});
class HttpError extends Error {constructor(status,message){super(message);this.status=status;}}
const fail=(status,message)=>{throw new HttpError(status,message)};
const uuid=()=>crypto.randomUUID();
const now=()=>new Date().toISOString();
export async function digest(s){return [...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)))].map(x=>x.toString(16).padStart(2,'0')).join('');}
export async function passwordHash(password,salt=uuid()) {
 const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveBits']);
 const hash=await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:new TextEncoder().encode(salt),iterations:210000},key,256);
 return salt+':'+[...new Uint8Array(hash)].map(x=>x.toString(16).padStart(2,'0')).join('');
}
const equal=(a,b)=>{let d=a.length^b.length;for(let i=0;i<Math.max(a.length,b.length);i++)d|=(a.charCodeAt(i)||0)^(b.charCodeAt(i)||0);return d===0;};
function hydrate(r){if(!r)return null;return {...r,fields:JSON.parse(r.fields),issues:JSON.parse(r.issues)};}
async function body(req){const text=await req.text();if(text.length>40000)fail(413,'Request too large. Maximum 40 KB.');try{const b=JSON.parse(text);if(!b||typeof b!=='object'||Array.isArray(b))throw 0;return b;}catch{fail(400,'Expected a JSON object.');}}
export async function handleAPI(req,env) {
 const db=env.DB, url=new URL(req.url), path=url.pathname, method=req.method;
 const q=(sql,...p)=>db.prepare(sql).bind(...p), first=async(sql,...p)=>q(sql,...p).first(), all=async(sql,...p)=>(await q(sql,...p).all()).results;
 try {
  if(!['GET','POST','PATCH'].includes(method))fail(405,'Method not allowed.');
  if(method!=='GET'){
   if(req.headers.get('Origin')!==url.origin)fail(403,'Same-origin requests are required.');
   if(!req.headers.get('Content-Type')?.startsWith('application/json'))fail(415,'Use application/json.');
   if(+(req.headers.get('Content-Length')||0)>40000)fail(413,'Request too large.');
  }
  const limit=async(key,max)=>{
   const window=Math.floor(Date.now()/60000);
   await q('INSERT INTO rate_limits(key,window,count) VALUES(?,?,1) ON CONFLICT(key) DO UPDATE SET window=excluded.window,count=CASE WHEN window=excluded.window THEN count+1 ELSE 1 END',key,window).run();
   if((await first('SELECT count FROM rate_limits WHERE key=?',key)).count>max)fail(429,'Too many requests. Try again in one minute.');
  };
  if(path==='/api/login'&&method==='POST'){
   if(!env.LOCAL_MODE)fail(404,'Use ChatGPT sign-in on this deployment.');
   await limit('login:'+env.CLIENT_IP,10);
   const b=await body(req);if(typeof b.email!=='string'||typeof b.password!=='string'||b.password.length>256)fail(400,'Enter your email and password.');
   const user=await first('SELECT * FROM users WHERE email=?',b.email.toLowerCase().trim());
   const hash=await passwordHash(b.password,user?.password_hash.split(':')[0]||'invalid-user-timing-salt');
   if(!user||!equal(hash,user.password_hash))fail(401,'Email or password is incorrect.');
   const token=uuid()+uuid();await q('DELETE FROM sessions WHERE expires<?',Date.now()).run();await q('INSERT INTO sessions VALUES(?,?,?)',await digest(token),user.id,Date.now()+12*3600000).run();
   return json({ok:true},200,{'Set-Cookie':`sqd_session=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=43200${url.protocol==='https:'?'; Secure':''}`});
  }
  let owner,email,role;
  if(env.LOCAL_MODE){
   const token=req.headers.get('Cookie')?.match(/(?:^|;\s*)sqd_session=([^;]+)/)?.[1]||'';
   const user=await first('SELECT u.id,u.email,u.role FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires>?',await digest(token),Date.now());
   owner=user?.id;email=user?.email;role=user?.role;
  }else {fail(503,'Hosted identity is not configured. Run the local server.');}
  if(!owner) return json({error:'Sign in to open your private desk.',local:!!env.LOCAL_MODE},401);
  if(path==='/api/me'&&method==='GET')return json({email,role,environment:env.LOCAL_MODE?'Local SQLite':'Private hosted D1',syntheticOnly:true});
  if(path==='/api/logout'&&method==='POST'){
   if(env.LOCAL_MODE){const token=req.headers.get('Cookie')?.match(/sqd_session=([^;]+)/)?.[1]||'';await q('DELETE FROM sessions WHERE token_hash=?',await digest(token)).run();}
   return json({ok:true},200,{'Set-Cookie':'sqd_session=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0'});
  }
  if(method!=='GET'){if(role!=='operator')fail(403,'This account has read-only access.');await limit('write:'+owner,60);}
  if(path==='/api/rfqs'&&method==='GET'){
   const search=(url.searchParams.get('q')||'').slice(0,100),status=url.searchParams.get('status')||'',mode=url.searchParams.get('mode')||'';
   const rows=await all("SELECT * FROM rfqs WHERE owner=? AND (?='' OR status=?) AND (?='' OR json_extract(fields,'$.mode')=?) AND (?='' OR instr(lower(id||' '||fields),lower(?))>0) ORDER BY updated_at DESC LIMIT 201",owner,status,status,mode,mode,search,search);
   return json({records:rows.slice(0,200).map(hydrate),truncated:rows.length>200});
  }
  if(path==='/api/overview'&&method==='GET'){
   const counts=await all('SELECT status,count(*) AS count FROM rfqs WHERE owner=? GROUP BY status',owner);
   const deals=await first('SELECT count(*) AS count FROM deals WHERE owner=?',owner);
   const pending=await first("SELECT count(*) AS count FROM rfqs r WHERE r.owner=? AND r.status='approved' AND NOT EXISTS(SELECT 1 FROM deals d WHERE d.rfq_id=r.id AND d.synced_revision=r.revision)",owner);
   const records=(await all('SELECT * FROM rfqs WHERE owner=? ORDER BY updated_at DESC LIMIT 6',owner)).map(hydrate);
   const exceptions=(await all("SELECT * FROM rfqs WHERE owner=? AND status='clarification' ORDER BY updated_at DESC LIMIT 3",owner)).map(hydrate);
   const next=hydrate(await first("SELECT * FROM rfqs WHERE owner=? AND status='review' ORDER BY updated_at ASC LIMIT 1",owner));
   const modes=await all("SELECT json_extract(fields,'$.mode') AS mode,count(*) AS count FROM rfqs WHERE owner=? GROUP BY mode",owner);
   return json({counts,deals:deals.count,pending:pending.count,records,exceptions,next,modes});
  }
  if(path==='/api/activity'&&method==='GET') return json({events:await all('SELECT * FROM events WHERE owner=? ORDER BY created_at DESC,id DESC LIMIT 100',owner)});
  if(path==='/api/rfqs'&&method==='POST'){
   const b=await body(req);if(typeof b.raw!=='string'||!b.raw.trim()||b.raw.length>20000)fail(400,'Enter an enquiry between 1 and 20,000 characters.');
   if((await first('SELECT count(*) AS n FROM rfqs WHERE owner=?',owner)).n>=500)fail(409,'This synthetic desk is limited to 500 enquiries.');
   const {fields,issues}=parse(b.raw),id='RFQ-'+uuid(),t=now(),mutation=uuid(),status=Object.keys(issues).length?'clarification':'review';
   const created=await db.batch([
    q('INSERT INTO rfqs SELECT ?,?,?,?,?,?,1,NULL,?,?,? WHERE (SELECT count(*) FROM rfqs WHERE owner=?)<500',id,owner,b.raw,JSON.stringify(fields),JSON.stringify(issues),status,mutation,t,t,owner),
    q('INSERT INTO revisions SELECT id,revision,fields,issues FROM rfqs WHERE id=? AND mutation=?',id,mutation),
    q('INSERT INTO events SELECT ?,owner,id,?,revision,? FROM rfqs WHERE id=? AND mutation=?',uuid(),'Enquiry created',t,id,mutation)
   ]);if(!created[0].meta.changes)fail(409,'This desk is limited to 500 enquiries.');return json(hydrate(await first('SELECT * FROM rfqs WHERE id=?',id)),201);
  }
  const match=path.match(/^\/api\/rfqs\/(RFQ-[a-f0-9-]{36})(?:\/(approve|handoff|export|stage))?$/);
  if(!match)fail(404,'Endpoint not found.');
  const [,id,action]=match;
  const r=hydrate(await first('SELECT * FROM rfqs WHERE id=? AND owner=?',id,owner));if(!r)fail(404,'Enquiry not found.');
  if(method==='GET'&&!action){
   const [history,revisions,attempts,deal]=await Promise.all([all('SELECT * FROM events WHERE rfq_id=? AND owner=? ORDER BY created_at DESC,id DESC LIMIT 100',id,owner),all('SELECT * FROM revisions WHERE rfq_id=? ORDER BY revision DESC LIMIT 50',id),all('SELECT * FROM attempts WHERE rfq_id=? AND owner=? ORDER BY created_at DESC,id DESC LIMIT 50',id,owner),first('SELECT id,stage,stage_version,synced_revision,updated_at FROM deals WHERE rfq_id=? AND owner=?',id,owner)]);
   return json({...r,draft:draft(r),history,revisions:revisions.map(v=>({...v,fields:JSON.parse(v.fields),issues:JSON.parse(v.issues)})),attempts,deal});
  }
  if(method==='GET'&&action==='export'){
   if(r.status!=='approved'||r.approved_revision!==r.revision)fail(409,'Approve the current revision before exporting.');
   return json(minimal(r),200,{'Content-Disposition':`attachment; filename="${id}.json"`});
  }
  const b=await body(req);if(!Number.isSafeInteger(b.revision)||b.revision!==r.revision)fail(409,'This enquiry changed. Reload the latest revision before continuing.');
  const t=now(),mutation=uuid();
  const audit=(label)=>q('INSERT INTO events SELECT ?,owner,id,?,revision,? FROM rfqs WHERE id=? AND owner=? AND mutation=?',uuid(),label,t,id,owner,mutation);
  if(method==='PATCH'&&!action){
   let fields;try{fields=cleanFields(b.fields);}catch(e){fail(400,e.message);}
   const issues=validate(fields),status=Object.keys(issues).length?'clarification':'review';
   const result=await db.batch([
    q('UPDATE rfqs SET fields=?,issues=?,status=?,revision=revision+1,approved_revision=NULL,mutation=?,updated_at=? WHERE id=? AND owner=? AND revision=?',JSON.stringify(fields),JSON.stringify(issues),status,mutation,t,id,owner,b.revision),
    q('INSERT INTO revisions SELECT id,revision,fields,issues FROM rfqs WHERE id=? AND mutation=?',id,mutation),audit('Fields updated · approval cleared')
   ]);if(!result[0].meta.changes)fail(409,'This enquiry changed. Reload before saving.');return json({ok:true});
  }
  if(method==='POST'&&action==='approve'){
   if(b.reviewed!==true)fail(400,'Confirm that you reviewed the source and draft.');
   if(Object.keys(validate(r.fields,r.issues)).length)fail(422,'Resolve all missing or ambiguous fields before approval.');
   if(r.status!=='review')fail(409,'Only a ready-for-review revision can be approved.');
   const result=await db.batch([q("UPDATE rfqs SET status='approved',revision=revision+1,approved_revision=revision+1,mutation=?,updated_at=? WHERE id=? AND owner=? AND revision=? AND status='review'",mutation,t,id,owner,b.revision),q('INSERT INTO revisions SELECT id,revision,fields,issues FROM rfqs WHERE id=? AND mutation=?',id,mutation),audit('Revision approved')]);
   if(!result[0].meta.changes)fail(409,'This enquiry changed. Reload before approving.');return json({ok:true});
  }
  if(method==='POST'&&action==='handoff'){
   if(r.status!=='approved'||r.approved_revision!==r.revision)fail(409,'Current revision must be approved before handoff.');
   const outage=b.simulateOutage===true,attempt=uuid();
   const guard="id=? AND owner=? AND revision=? AND status='approved' AND approved_revision=revision";
   const statements=[];
   if(!outage)statements.push(q(`INSERT INTO deals(id,rfq_id,owner,stage,payload,synced_revision,created_at,updated_at) SELECT ?,id,owner,'Received',?,revision,?,? FROM rfqs WHERE ${guard} ON CONFLICT(rfq_id) DO UPDATE SET payload=excluded.payload,synced_revision=excluded.synced_revision,updated_at=excluded.updated_at WHERE deals.synced_revision<=excluded.synced_revision`,uuid(),JSON.stringify(minimal(r)),t,t,id,owner,b.revision));
   statements.push(q(`INSERT INTO attempts SELECT ?,id,owner,?,revision,? FROM rfqs WHERE ${guard}`,attempt,outage?'simulated_outage':'confirmed',t,id,owner,b.revision));
   statements.push(q('INSERT INTO events SELECT ?,owner,rfq_id,?,revision,created_at FROM attempts WHERE id=?',uuid(),outage?'Sandbox outage simulated · retry available':'Sandbox handoff confirmed',attempt));
   await db.batch(statements);
   if(!await first('SELECT id FROM attempts WHERE id=?',attempt))fail(409,'Approval changed during handoff. Reload and review.');
   if(outage)return json({error:'Simulated sandbox outage. No deal was written. Retry uses the same RFQ key.'},503);
   return json({deal:await first('SELECT id,stage,stage_version,synced_revision FROM deals WHERE rfq_id=? AND owner=?',id,owner)});
  }
  if(method==='POST'&&action==='stage'){
   if(r.status!=='approved'||r.approved_revision!==r.revision)fail(409,'Approve the current revision before changing its sandbox deal.');
   if(!['Received','In progress','Completed'].includes(b.stage))fail(400,'Unknown sandbox stage.');
   if(!Number.isSafeInteger(b.stageVersion))fail(400,'A deal stage version is required.');
   const result=await db.batch([q("UPDATE deals SET stage=?,updated_at=?,stage_version=stage_version+1 WHERE rfq_id=? AND owner=? AND stage_version=? AND synced_revision=? AND EXISTS(SELECT 1 FROM rfqs WHERE id=? AND revision=? AND status='approved' AND approved_revision=revision)",b.stage,mutation,id,owner,b.stageVersion,b.revision,id,b.revision),q('INSERT INTO events SELECT ?,owner,rfq_id,?,synced_revision,? FROM deals WHERE rfq_id=? AND owner=? AND updated_at=?',uuid(),'Sandbox stage set to '+b.stage,t,id,owner,mutation),q('UPDATE deals SET updated_at=? WHERE rfq_id=? AND updated_at=?',t,id,mutation)]);
   if(!result[0].meta.changes)fail(409,'Deal missing or enquiry changed.');return json({ok:true});
  }
  fail(405,'Method not allowed.');
 }catch(e){if(e instanceof HttpError)return json({error:e.message},e.status);return json({error:'The desk could not complete this request. Retry safely or check server availability.'},500);}
}
