import {readFile,readdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const root=new URL('../',import.meta.url);
const selected=['package.json','package-lock.json','vercel.json','scripts/build.mjs','scripts/welcome.txt'];
for(const dir of ['api','lib','shared','ui'])for(const name of await readdir(new URL(dir+'/',root)))if(/\.(?:mjs|js|json|css|html)$/.test(name))selected.push(dir+'/'+name);
const files=[];
for(const file of selected.sort()){
 if(/(?:\.env|\.data|node_modules|\.sqlite|\.openai|\.vercel)/.test(file))throw new Error('Unsafe deployment path');
 const data=await readFile(new URL(file,root),'utf8');if(/(?:sk-proj-|ghp_|-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----)/.test(data))throw new Error('Possible secret found');
 files.push({file,data,encoding:'utf-8'});
}
const destination=process.argv[2]||'/private/tmp/shipping-quote-desk-vercel-files.json';
await writeFile(destination,JSON.stringify(files));
await writeFile(new URL('docs/DEPLOYMENT-MANIFEST.json',root),JSON.stringify(files.map(({file,data})=>({file,bytes:Buffer.byteLength(data),sha256:createHash('sha256').update(data).digest('hex')})),null,2)+'\n');
console.log(`Vetted ${files.length} deployment files; no local database, credentials, other apps or training accounts. Manifest: ${destination}`);
