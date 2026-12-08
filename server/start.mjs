
import { openDatabase, seed } from './db.mjs';
import { createAppServer } from './http.mjs';
import { runReviewerReminders } from './reviewer.mjs';
import { runScheduledAutomation } from './automation.mjs';
import { seedDevelopmentCampaigns, seedDevelopmentRewards } from './fixtures.mjs';
const mode=process.env.STAMPY_ENV ?? 'development';
if(mode!=='development'||process.env.NODE_ENV==='production')throw new Error('Use the local development environment.');
const port=Number(process.env.PORT??8080);
if(!Number.isInteger(port)||port<1||port>65535)throw new Error('Invalid PORT');
const db=await openDatabase(process.env.STAMPY_DB_DIR??'.stampy-local/pgdata');
await seed(db);
await seedDevelopmentCampaigns(db);
await seedDevelopmentRewards(db);
const app=createAppServer(db,{mode,reportError:(error,id)=>console.error(id,error.code??error.name)});
app.listen(port,'127.0.0.1',()=>console.log('STAMPY local: http://127.0.0.1:'+port+'/STAMPY/'));
let reminderRun;
const timer=setInterval(()=>{
  if(reminderRun)return;
  reminderRun=runReviewerReminders(db).catch(error=>console.error('Reviewer reminders:',error.code??error.name))
    .finally(()=>{reminderRun=undefined;});
},60000);
timer.unref();
// Operational automation only flags inbox work and sends deduplicated reminders (see docs/OPERATIONAL_AUTOMATION.md).
let automationRun;
const automationTimer=setInterval(()=>{
  if(automationRun)return;
  automationRun=runScheduledAutomation(db).catch(error=>console.error('Automation:',error.code??error.name))
    .finally(()=>{automationRun=undefined;});
},600000);
automationTimer.unref();
for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>{
  clearInterval(timer);clearInterval(automationTimer);
  app.close(async()=>{await reminderRun;await automationRun;await db.close();});
});
