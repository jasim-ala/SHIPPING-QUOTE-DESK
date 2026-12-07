import {mkdirSync,cpSync,rmSync,readFileSync,writeFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
// Produces only this application, never local data or review previews.
for(const f of ['src/api.mjs','src/domain.mjs','src/server.mjs','src/local.mjs','public/app.js']){const r=spawnSync(process.execPath,['--check',f],{stdio:'inherit'});if(r.status)process.exit(r.status);}
rmSync('dist',{recursive:true,force:true});mkdirSync('dist',{recursive:true});
for(const p of ['src','public','migrations','fixtures','scripts','tests','docs'])cpSync(p,'dist/'+p,{recursive:true});
for(const p of ['package.json','README.md','.env.example'])cpSync(p,'dist/'+p);
writeFileSync('dist/BUILD.txt','Shipping Quote Desk — Node 24 local application\nRun npm run setup:demo then npm start. No database or credentials included.\n');
console.log('Built dist/ with application source, migrations and fictional fixtures. No database bundled.');
