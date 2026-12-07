
import { openDatabase, seed } from './db.mjs';
import { createAppServer } from './http.mjs';
import { seedDevelopmentCampaigns } from './fixtures.mjs';
const mode=process.env.STAMPY_ENV ?? 'development';
if(mode!=='development'||process.env.NODE_ENV==='production')throw new Error('Use the local development environment.');
const port=Number(process.env.PORT??8080);
if(!Number.isInteger(port)||port<1||port>65535)throw new Error('Invalid PORT');
const db=await openDatabase(process.env.STAMPY_DB_DIR??'.stampy-local/pgdata');
await seed(db);
await seedDevelopmentCampaigns(db);
const app=createAppServer(db,{mode,reportError:(error,id)=>console.error(id,error.code??error.name)});
app.listen(port,'127.0.0.1',()=>console.log('STAMPY Phase 02: http://127.0.0.1:'+port+'/STAMPY/'));
for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>app.close(()=>void db.close()));
