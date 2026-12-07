import {productionDatabase} from '../lib/database.mjs';
import {createDemoHandler,securityHeaders} from '../lib/demo.mjs';
export function createEndpoint({database=productionDatabase,env=process.env}={}){
 let handler;
 return async function endpoint(req,res){
 for(const [key,value] of Object.entries(securityHeaders))res.setHeader(key,value);
 const host=req.headers.host||'';
 const allowed=[env.VERCEL_URL,env.VERCEL_PROJECT_PRODUCTION_URL].filter(Boolean);
 if(!allowed.includes(host)){res.statusCode=403;res.end(JSON.stringify({error:'Unknown deployment host.'}));return;}
 try{
  const incoming=new URL(req.url,'https://'+host),route=incoming.searchParams.get('route')||'';
  incoming.searchParams.delete('route');
  const url='https://'+host+'/api/'+route+(incoming.searchParams.size?'?'+incoming.searchParams:'');
  let payload;
  if(!['GET','HEAD'].includes(req.method)){
   if(req.body!==undefined)payload=typeof req.body==='string'?req.body:JSON.stringify(req.body);
   else{const chunks=[];let size=0;for await(const chunk of req){size+=chunk.length;if(size>8192){res.statusCode=413;res.end(JSON.stringify({error:'Request is too large.'}));return;}chunks.push(chunk);}payload=Buffer.concat(chunks).toString();}
   if(Buffer.byteLength(payload||'')>8192){res.statusCode=413;res.end(JSON.stringify({error:'Request is too large.'}));return;}
  }
  handler??=createDemoHandler(database());
  const response=await handler(new Request(url,{method:req.method,headers:req.headers,...(payload!==undefined?{body:payload}:{})}));
  res.statusCode=response.status;for(const [key,value] of response.headers)res.setHeader(key,value);res.end(await response.text());
 }catch{res.statusCode=503;res.setHeader('Content-Type','application/json');res.end(JSON.stringify({error:'The demo is not available yet. Its dedicated database must be configured.'}));}
}

}
export default createEndpoint();
