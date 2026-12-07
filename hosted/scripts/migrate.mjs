import {productionDatabase} from '../lib/database.mjs';
import {migrate} from '../lib/migrate.mjs';
if(process.env.CONFIRM_DEDICATED_DEMO_DATABASE!=='yes')throw new Error('Confirm a NEW isolated synthetic database with CONFIRM_DEDICATED_DEMO_DATABASE=yes. Never use an operational database.');
const db=productionDatabase();try{await migrate(db);console.log('Dedicated demo migrations complete. No local records imported.');}finally{db.close();}
