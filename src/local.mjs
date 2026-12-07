import {openDB} from './sqlite.mjs';
import {createAppServer} from './server.mjs';
// This server deliberately binds only to loopback. Deployment requires a separately reviewed HTTPS/auth setup.
if(process.env.HOST && !['127.0.0.1','localhost'].includes(process.env.HOST))throw new Error('Local desk must bind to loopback.');
const db=openDB(process.env.DB_PATH||'.data/desk.sqlite');
const server=createAppServer(db);
server.listen(Number(process.env.PORT||4317),'127.0.0.1',()=>console.log(`Shipping Quote Desk: http://localhost:${server.address().port}`));
for(const sig of ['SIGTERM','SIGINT'])process.on(sig,()=>server.close(()=>{db.close();process.exit(0);}));
