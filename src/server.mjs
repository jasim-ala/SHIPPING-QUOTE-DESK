import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {handleAPI} from './api.mjs';
const assets={'/app.js':['public/app.js','text/javascript'],'/style.css':['public/style.css','text/css'],'/fixtures.json':['fixtures/enquiries.json','application/json']};
export const security={'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",'Cache-Control':'no-store'};
export function createAppServer(db){
 const server=createServer(async(req,res)=>{
  try{
   const port=server.address().port;
   if(![`127.0.0.1:${port}`,`localhost:${port}`].includes(req.headers.host)){res.writeHead(400,security);res.end('Invalid host');return;}
   const url=`http://${req.headers.host}${req.url}`;
   let response;
   if(new URL(url).pathname.startsWith('/api/')){
    let bytes=0;const chunks=[];for await(const chunk of req){bytes+=chunk.length;if(bytes>40000){res.writeHead(413,security);res.end(JSON.stringify({error:'Request too large.'}));return;}chunks.push(chunk);}
    response=await handleAPI(new Request(url,{method:req.method,headers:req.headers,...(!['GET','HEAD'].includes(req.method)?{body:Buffer.concat(chunks)}:{})}),{DB:db,LOCAL_MODE:true,CLIENT_IP:req.socket.remoteAddress});
   }else{
    const path=new URL(url).pathname;
    if(!['GET','HEAD'].includes(req.method))response=new Response('Method not allowed',{status:405});
    else if(assets[path]||path==='/'||/^\/(overview|queue|new|activity|rfqs\/RFQ-[a-f0-9-]{36})$/.test(path)){
     const [file,type]=assets[path]||['public/index.html','text/html'];response=new Response(readFileSync(new URL('../'+file,import.meta.url)),{headers:{'Content-Type':type}});
    }else response=new Response('Not found',{status:404});
   }
   res.writeHead(response.status,{...security,...Object.fromEntries(response.headers)});res.end(req.method==='HEAD'?undefined:Buffer.from(await response.arrayBuffer()));
  }catch{res.writeHead(500,{...security,'Content-Type':'application/json'});res.end(JSON.stringify({error:'Server unavailable.'}));}
 });
 server.requestTimeout=15000;server.headersTimeout=10000;server.timeout=20000;
 return server;
}
