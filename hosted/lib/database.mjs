import {createClient} from '@libsql/client';
export function connect(config) {
 const client=createClient(config);
 const wrap=r=>({results:r.rows.map(r=>({...r})),meta:{changes:r.rowsAffected}});
 return {
  client,
  prepare(sql){let args=[];return {bind(...values){args=values;return this;},get statement(){return {sql,args};},async first(){return (await client.execute({sql,args})).rows[0]??null;},async all(){return wrap(await client.execute({sql,args}));},async run(){return wrap(await client.execute({sql,args}));}};},
  async batch(statements){return (await client.batch(statements.map(s=>s.statement),'write')).map(wrap);},
  close(){client.close();}
 };
}
export function productionDatabase(env=process.env){
 const url=env.TURSO_DATABASE_URL,authToken=env.TURSO_AUTH_TOKEN;
 if(!url||!authToken||!/^libsql:\/\/[a-zA-Z0-9.-]+\.turso\.io$/.test(url))throw new Error('A dedicated remote libSQL database is required.');
 return connect({url,authToken});
}
