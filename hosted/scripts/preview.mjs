// Local verification of the hosted entry and UI with a separate synthetic libSQL file.
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import {connect} from '../lib/database.mjs';
import {migrate} from '../lib/migrate.mjs';
import {createDemoHandler,securityHeaders} from '../lib/demo.mjs';
const port=Number(process.env.PORT||4320);
await mkdir(new URL('../.data/',import.meta.url),{recursive:true});
const db=connect({url:process.env.DEMO_TEST_DB||new URL('../.data/hosted-preview.db',import.meta.url).href});await migrate(db);
const handle=createDemoHandler(db,{secure:false});
const server=createServer(async(req,res)=>{
 for(const [k,v] of Object.entries(securityHeaders))res.setHeader(k,v);
 const host=req.headers.host;if(!['localhost:'+port,'127.0.0.1:'+port].includes(host)){res.writeHead(403).end();return;}
 try{
  const url=new URL(req.url,'http://'+host);
  if(url.pathname.startsWith('/api/')){
   let body='';for await(const chunk of req){body+=chunk;if(Buffer.byteLength(body)>8192){res.writeHead(413).end('{"error":"Request too large"}');return;}}
   const response=await handle(new Request(url,{method:req.method,headers:req.headers,...(!['GET','HEAD'].includes(req.method)?{body}:{})}));res.statusCode=response.status;for(const [k,v] of response.headers)res.setHeader(k,v);res.end(await response.text());return;
  }
  const asset={'/app.js':['app.js','text/javascript'],'/style.css':['style.css','text/css'],'/fixtures.json':['fixtures.json','application/json']}[url.pathname];
  if(!asset&&!/^\/(?:overview|queue|new|activity|rfqs\/RFQ-[a-f0-9-]{36})?$/.test(url.pathname)){res.writeHead(404).end('Not found');return;}
  res.setHeader('Content-Type',asset?.[1]||'text/html');res.end(await readFile(new URL('../public/'+(asset?.[0]||'index.html'),import.meta.url)));
 }catch{res.writeHead(503,{'Content-Type':'application/json'}).end('{"error":"Local hosted preview unavailable"}');}
});
server.listen(port,'127.0.0.1',()=>console.log('Hosted-mode local preview: http://localhost:'+port));
for(const signal of ['SIGTERM','SIGINT'])process.on(signal,()=>server.close(()=>{db.close();process.exit();}));
