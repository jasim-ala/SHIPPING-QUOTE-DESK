import {openDB} from '../src/sqlite.mjs';
import {passwordHash} from '../src/api.mjs';
import {createInterface} from 'node:readline/promises';
import {Writable} from 'node:stream';
// Existing local accounts are never reset. No built-in or source-published password.
const db=openDB(process.env.DB_PATH||'.data/desk.sqlite');
const missing=[['operator@example.test','operator'],['second@example.test','operator'],['viewer@example.test','viewer']].filter(([email])=>!db.raw.prepare('SELECT id FROM users WHERE email=?').get(email));
try{
 if(missing.length){
  let password=process.env.SQD_DEMO_PASSWORD;
  if(!password&&process.stdin.isTTY){
   process.stdout.write('Choose a local training password (12–256 characters; input hidden): ');
   const muted=new Writable({write(_chunk,_encoding,done){done();}});muted.isTTY=true;
   const input=createInterface({input:process.stdin,output:muted,terminal:true});
   try{password=await input.question('');}finally{input.close();process.stdout.write('\n');}
  }
  if(typeof password!=='string'||password.length<12||password.length>256)throw new Error('A 12–256 character password is required. Run interactively or set SQD_DEMO_PASSWORD privately.');
  const hash=await passwordHash(password);
  for(const [email,role] of missing)db.raw.prepare('INSERT INTO users(id,email,password_hash,role) VALUES(?,?,?,?)').run(crypto.randomUUID(),email,hash,role);
 }
 console.log('Local training accounts ready: operator@example.test, second@example.test, viewer@example.test. Existing accounts kept unchanged. No password is printed. Load fictional samples in New Enquiry.');
}finally{db.close();}
