// Explicitly scoped to Shipping Quote Desk. No git add . or workspace-wide archive.
import {readFile,readdir,writeFile} from 'node:fs/promises';
const root=new URL('../../',import.meta.url);
const selected=['README.md','package.json','.gitignore','.env.example'];
const dirs=['src','public','migrations','fixtures','tests','scripts','docs','design-only','hosted'];
async function walk(dir){
 for(const entry of await readdir(new URL(dir+'/',root),{withFileTypes:true})){
  const path=dir+'/'+entry.name;
  if(['node_modules','.data','.vercel','.git','dist','public'].includes(entry.name)&&dir==='hosted')continue;
  if(entry.name.startsWith('.')&&entry.name!=='.gitignore'&&entry.name!=='.vercelignore'&&entry.name!=='.env.example')continue;
  if(entry.isDirectory())await walk(path);
  else if(entry.isFile()&&(/\.(?:mjs|js|json|html|css|sql|md)$/.test(entry.name)||['.gitignore','.vercelignore','.env.example'].includes(entry.name)))selected.push(path);
  else if(entry.isFile()&&path.startsWith('hosted/docs/screenshots/')&&entry.name.endsWith('.jpg'))selected.push(path);
 }
}
for(const dir of dirs)await walk(dir);
const files=[];for(const path of selected.sort()){
 if(/(?:^|\/)(?:\.data|\.git|\.openai|\.vercel|node_modules)(?:\/|$)|\.sqlite|(?:^|\/)\.env(?!\.example$)/.test(path))throw new Error('Unsafe path '+path);
 const binary=path.endsWith('.jpg'),content=await readFile(new URL(path,root),binary?'base64':'utf8');
 if(!binary&&/(?:sk-proj-[A-Za-z0-9]{20}|ghp_[A-Za-z0-9]{20}|-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----)/.test(content))throw new Error('Possible secret in '+path);
 files.push({path,content,encoding:binary?'base64':'utf-8'});
}
await writeFile('/private/tmp/shipping-quote-desk-source-files.json',JSON.stringify(files));
await writeFile('/private/tmp/shipping-quote-desk-source-paths.txt',files.map(f=>f.path).join('\n')+'\n');
console.log(`Vetted ${files.length} source files; all inside this app. Private repository target only.`);
