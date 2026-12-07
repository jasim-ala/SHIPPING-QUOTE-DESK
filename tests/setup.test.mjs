import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {openDB} from '../src/sqlite.mjs';
import {passwordHash} from '../src/api.mjs';
test('local training setup accepts a private password without printing it and never resets accounts',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'sqd-setup-')),path=join(dir,'test.db'),password=crypto.randomUUID();
 try{
  const run=value=>spawnSync(process.execPath,['scripts/setup-demo.mjs'],{cwd:new URL('../',import.meta.url),env:{...process.env,DB_PATH:path,SQD_DEMO_PASSWORD:value},encoding:'utf8'});
  assert.notEqual(run('').status,0);const first=run(password);assert.equal(first.status,0);assert(!first.stdout.includes(password));
  const db=openDB(path);const before=db.raw.prepare('SELECT * FROM users WHERE email=?').get('operator@example.test');assert.equal(before.password_hash,await passwordHash(password,before.password_hash.split(':')[0]));db.close();
  assert.equal(run(crypto.randomUUID()).status,0);const again=openDB(path);assert.equal(again.raw.prepare('SELECT password_hash FROM users WHERE id=?').get(before.id).password_hash,before.password_hash);again.close();
 }finally{rmSync(dir,{recursive:true,force:true});}
});
