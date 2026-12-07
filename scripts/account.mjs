import {openDB} from '../src/sqlite.mjs';
import {passwordHash} from '../src/api.mjs';
import {createInterface} from 'node:readline/promises';
const email=process.argv[2];if(!email||!/^\S+@\S+\.\S+$/.test(email)){console.error('Usage: npm run account -- operator@example.test (password read from stdin)');process.exit(1);}
const rl=createInterface({input:process.stdin,output:process.stdout});
// Use SQD_PASSWORD through a local secret manager or redirected stdin; never commit credentials.
const password=process.env.SQD_PASSWORD||await rl.question('New local password (12+ characters; terminal input is visible): ');rl.close();
if(password.length<12||password.length>256)throw new Error('Password must have 12–256 characters.');
const role=process.argv[3]||'operator';if(!['operator','viewer'].includes(role))throw new Error('Role must be operator or viewer.');
const db=openDB(process.env.DB_PATH||'.data/desk.sqlite');
db.raw.prepare('INSERT INTO users(id,email,password_hash,role) VALUES(?,?,?,?)').run(crypto.randomUUID(),email.toLowerCase(),await passwordHash(password),role);db.close();console.log('Local account created.');
