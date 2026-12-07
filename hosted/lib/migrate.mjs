import {readFile,readdir} from 'node:fs/promises';
export async function migrate(db){
 await db.client.execute('CREATE TABLE IF NOT EXISTS schema_migrations(name TEXT PRIMARY KEY)');
 for(const name of (await readdir(new URL('../migrations/',import.meta.url))).filter(n=>n.endsWith('.sql')).sort()){
  const tx=await db.client.transaction('write');
  try{
   if(!(await tx.execute({sql:'SELECT name FROM schema_migrations WHERE name=?',args:[name]})).rows.length){
    // executeMultiple supports trigger bodies; transaction belongs to this migration only.
    await tx.executeMultiple(await readFile(new URL('../migrations/'+name,import.meta.url),'utf8'));
    await tx.execute({sql:'INSERT INTO schema_migrations VALUES(?)',args:[name]});
   }
   await tx.commit();
  }catch(e){await tx.rollback();throw e;}finally{tx.close();}
 }
}
