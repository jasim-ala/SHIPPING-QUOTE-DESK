// Explicit allowlist: never read or copy the local .data directory or credentials.
import {mkdir,copyFile,readFile,writeFile} from 'node:fs/promises';
import {parse} from '../../src/domain.mjs';
const here=new URL('../',import.meta.url),root=new URL('../../',import.meta.url);
for(const dir of ['shared','migrations','ui'])await mkdir(new URL(dir,here),{recursive:true});
for(const name of ['api.mjs','domain.mjs'])await copyFile(new URL('src/'+name,root),new URL('shared/'+name,here));
const {readdir}=await import('node:fs/promises');
for(const name of (await readdir(new URL('migrations/',root))).filter(n=>/^000[12].*\.sql$/.test(n)))await copyFile(new URL('migrations/'+name,root),new URL('migrations/'+name,here));
for(const name of ['app.js','style.css','index.html'])await copyFile(new URL('public/'+name,root),new URL('ui/'+name,here));
const samples=JSON.parse(await readFile(new URL('fixtures/enquiries.json',root),'utf8'));
await writeFile(new URL('lib/fixtures.json',here),JSON.stringify(samples,null,2)+'\n');
const options={};for(const s of samples)for(const [k,v] of Object.entries(parse(s.text).fields)){options[k]??=[''];if(v&&!options[k].includes(v))options[k].push(v);}
for(const [k,values] of Object.entries({weight:['900','1200'],unit:['kg','tonne','lb'],mode:['Ocean','Air','Road','Rail','Multimodal']}))options[k]=[...new Set([...options[k],...values])];
await writeFile(new URL('lib/options.json',here),JSON.stringify(options,null,2)+'\n');
console.log('Copied approved V4 assets, shared rules, migrations and synthetic fixtures only.');
