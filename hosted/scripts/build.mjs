import {readFile,writeFile,mkdir,copyFile,rm} from 'node:fs/promises';
const root=new URL('../',import.meta.url),out=new URL('public/',root);
await rm(out,{recursive:true,force:true});await mkdir(out,{recursive:true});
for(const name of ['style.css','index.html'])await copyFile(new URL('ui/'+name,root),new URL(name,out));
await copyFile(new URL('lib/fixtures.json',root),new URL('fixtures.json',out));
let app=await readFile(new URL('ui/app.js',root),'utf8');
const opts=await readFile(new URL('lib/options.json',root),'utf8');
const begin=app.indexOf('function login('),end=app.indexOf('function table(',begin);
if(begin<0||end<0)throw new Error('V4 UI boundary changed; review the hosted adaptation.');
app=app.slice(0,begin)+await readFile(new URL('scripts/welcome.txt',root),'utf8')+'\n'+app.slice(end);
app='const demoOptions='+opts+';\n'+app;
app=app.replace(";$('#logout').onclick", ";constrainDemoUI();$('#logout').onclick");
const replacements={
 'LOCAL · SYNTHETIC DESK':'VISITOR · SYNTHETIC DEMO',
 'Records persist in SQLite.<br>No external sends or AI.':'Private for two hours.<br>No external sends or AI.',
 'Counts come from your SQLite records.':'Counts come from your saved demo records.',
 'Local SQL only':'Demo SQL only',
 'Sign out':'End demo',
 'signed-in account':'private visitor session',
 'your account only':'your visitor session only',
 'Paste the enquiry':'Choose a fictional enquiry',
 'Paste a fictional freight enquiry…':'Select a fictional example on this page…',
 'Use fictional text only. Rules-first extraction runs on this server.':'Choose a supplied example. The public demo does not accept real customer text.',
 'Original text is retained with your private record.':'Only supplied samples are accepted. Maximum 12 enquiries.',
 'Saved edits clear prior approval.':'Choose sample values. Saved edits clear prior approval.',
 'Check the local server and retry.':'Please retry shortly.',
 'Your session ended. Sign in again.':'Your session ended. Start a new private demo.'
};
for(const [a,b] of Object.entries(replacements))app=app.replaceAll(a,b);
app+=`\nfunction constrainDemoUI(){
 const raw=document.querySelector('#enquiry');if(raw)raw.readOnly=true;
 document.querySelectorAll('#review-form [name]').forEach(old=>{
  const select=document.createElement('select');
  for(const attr of old.attributes)if(!['type','value','maxlength','inputmode'].includes(attr.name))select.setAttribute(attr.name,attr.value);
  for(const value of demoOptions[old.name]){const option=document.createElement('option');option.value=value;option.textContent=value||'Missing / not confirmed';select.append(option);}
  select.value=old.value;old.replaceWith(select);
 });
}\n`;
await writeFile(new URL('app.js',out),app);
console.log('Built V4 hosted UI: sample-only intake, private visitor entry, unchanged layout.');
