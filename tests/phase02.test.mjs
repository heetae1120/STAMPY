
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { openDatabase, seed } from '../server/db.mjs';
import { createAppServer } from '../server/http.mjs';

test('Phase 02 HTTP + persistent PostgreSQL lifecycle, isolation and business rules',async t=>{
 const folder=await mkdtemp(join(tmpdir(),'stampy-p2-'));
 const location=join(folder,'database');
 let db=await openDatabase(location);
 let server;
 const failures=[];
 let now=new Date('2026-12-07T03:00:00Z');
 const at=hours=>new Date(now.getTime()+hours*3600000).toISOString();
 const point=()=>now;
 async function start(){
   server=createAppServer(db,{mode:'test',clock:point,reportError:error=>failures.push(error)});
   await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
   return 'http://127.0.0.1:'+server.address().port;
 }
 async function close(){if(server){await new Promise(resolve=>server.close(resolve));server=null;}if(db){await db.close();db=null;}}
 t.after(async()=>{await close();await rm(folder,{recursive:true,force:true});});
 await seed(db);await seed(db);
 let origin=await start();
 const cookies=new Map();
 async function request(who,path,body,expect=200,method=body===undefined?'GET':'POST',providedOrigin=origin){
   const res=await fetch(origin+'/api/v1'+path,{method,headers:{
     ...(cookies.has(who)?{Cookie:cookies.get(who)}:{}),
     ...(body===undefined?{}:{Origin:providedOrigin,'Content-Type':'application/json'}),
   },body:body===undefined?undefined:JSON.stringify(body)});
   const json=await res.json();
   assert.equal(res.status,expect,path+': '+JSON.stringify(json)+' '+failures.map(e=>e.message));
   const cookie=res.headers.get('set-cookie');
   if(cookie)cookies.set(who,cookie.split(';')[0]);
   return json.data??json.error;
 }
 assert.throws(()=>createAppServer(db,{mode:'production'}),/restricted/);
 assert.equal((await request(null,'/health')).database,1);
 for(const blocked of ['/STAMPY/server/db.mjs','/STAMPY/.stampy-local/pgdata/PG_VERSION','/api/v1/dev%2fsession'])
   assert.equal((await fetch(origin+blocked)).status,404);
 assert.equal((await request(null,'/dev/identities')).length,6);
 await request('admin','/dev/session',{id:'operator'},403,'POST','https://outside.example');
 for(const [key,id] of Object.entries({admin:'operator',reviewer:'rookie',second:'active',third:'excellent',business:'active-business',other:'new-business'}))
   await request(key,'/dev/session',{id});
 await request(null,'/manage/campaigns',undefined,401);
 const meta=await request('admin','/meta');
 const base={organization_id:'active-shop',title:'연습용 방문 체험',brand:'개발 브랜드',venue:'개발 매장',
 kind:'visit',category:'cafe',quota:1,stamps:3,sticker_id:meta.stickers[0].id,channels:['blog','instagram'],
 recruit_start:at(-1),recruit_end:at(1),announce_at:at(2),experience_start:at(3),experience_end:at(4),review_due:at(30),
 region:'서울',image:'',gallery:[],offer:'테스트 메뉴',benefit:'테스트 체험',eligibility:[],conditions:[],mission:['본문에 체험 내용 작성'],
 keywords:['개발 테스트'],notices:[],visit:{address:'서울 테스트 주소',latitude:37.5,longitude:127.0,naverUrl:'',hours:'10:00~17:00',
 reservation:true,companions:1,excludedDays:[1],menu:'테스트 차',extraCost:'없음'}};
 let visit=await request('admin','/manage/campaigns',base);
 let delivery=await request('business','/manage/campaigns',{...base,title:'연습용 배송 체험',kind:'delivery',category:'living',quota:1,stamps:2,
   delivery:{options:['기본'],method:'수동 배송',expectedAt:at(3),feePayer:'brand'}});
 const detail=id=>'/manage/campaigns/'+id;
 const move=(c,state,who='admin',status=200)=>request(who,detail(c.id)+'/state',{state,version:c.version,reason:'시나리오 테스트'},status);
 await move(visit,'open','admin',409);
 await request('other',detail(visit.id),undefined,404);
 await request('reviewer','/campaigns/'+visit.id,undefined,404);
 await request('reviewer','/manage/campaigns',base,403);
 visit=await request('admin',detail(visit.id),{...base,version:visit.version,title:'방문 체험 수정 및 등록'},200,'PATCH');
 await request('admin',detail(visit.id),{...base,version:1},409,'PATCH');
 for(let c of [visit,delivery]){
   c=await move(c,'pending','business');
   await move(c,'approved','business',403);
   c=await move(c,'approved');
   c=await move(c,'open');
   if(c.kind==='visit')visit=c;else delivery=c;
 }
 await request('admin',detail(visit.id),{...base,version:visit.version},409,'PATCH');
 const applyBody={channel:'blog',channelUrl:'https://blog.example.com/dev',message:'신청 메시지',plan:'제공 사실 포함 후기',availability:'내일 오전',agree:true};
 const apply=(c,who,status=200)=>request(who,'/campaigns/'+c.id+'/applications',applyBody,status);
 let scheduled=await request('admin','/manage/campaigns',{...base,title:'모집 예정 확인',recruit_start:at(.5)});
 scheduled=await move(await move(await move(scheduled,'pending'),'approved'),'scheduled');
 await apply(scheduled,'reviewer',409);
 const before=now;
 now=new Date(at(.75));
 assert.equal((await request('reviewer','/campaigns/'+scheduled.id)).state,'open');
 now=before;
 const va=await apply(visit,'reviewer'), vb=await apply(visit,'second'), vc=await apply(visit,'third'), da=await apply(delivery,'reviewer');
 assert.equal((await apply(visit,'reviewer',409)).code,'DUPLICATE');
 await request('second','/me/applications/'+va.id+'/cancel',{},404);
 await request('third','/me/applications/'+vc.id+'/cancel',{});
 assert.equal((await request('reviewer','/me/activity')).applications.length,2);
 assert.equal((await request('second','/me/activity')).applications.length,1);
 assert.equal((await request(null,'/campaigns?kind=visit&channel=blog&category=cafe&region=서울&sort=popular'))[0].applicants,2);
 assert.equal((await request('reviewer','/campaigns/'+visit.id)).application.id,va.id);
 const when=new Date(Date.parse(base.experience_start));
 now=when;
 visit=(await request('admin',detail(visit.id))).campaign;
 delivery=(await request('admin',detail(delivery.id))).campaign;
 assert.equal(visit.state,'closed');
 await apply(visit,'third',409);
 visit=await move(visit,'selecting');delivery=await move(delivery,'selecting');
 const decide=(c,ids,status,expect=200)=>request('admin',detail(c.id)+'/selection',{ids,status,reason:'선정 테스트'},expect);
 await decide(visit,[va.id,vb.id],'selected',409);
 await decide(visit,[vb.id],'reserve');
 await decide(visit,[va.id],'selected');
 await decide(visit,[vb.id],'selected',409);
 await decide(visit,[vb.id],'excluded');
 await decide(delivery,[da.id],'selected');
 visit=await move(visit,'experiencing');delivery=await move(delivery,'experiencing');
 const experience=(a,action,b={},who='admin',expect=200)=>request(who,
   (who==='admin'?'/manage':'/me')+'/applications/'+a.id+'/experience',{action,reason:'체험 운영 테스트',...b},expect);
 await experience(va,'request_schedule',{},'reviewer');
 await experience(va,'completed',{},'admin',409);
 await experience(va,'scheduled',{scheduledAt:base.experience_start});
 await experience(va,'completed');
 await experience(da,'shipping_info',{shipping:{name:'가상 수령인',phone:'000-0000-0000',address:'가상 주소'}});
 await experience(da,'preparing');await experience(da,'shipped',{tracking:'DEMO-1'});
 await experience(da,'received',{},'reviewer');await experience(da,'completed');
 const alerts=await request('reviewer','/me/notifications');
 assert.equal(alerts.filter(n=>n.kind==='review_due').length,2);
 assert.equal((await request('reviewer','/me/notifications')).filter(n=>n.kind==='review_due').length,2);
 const payload={channel:'blog',url:'https://blog.example.com/review',additional:['https://blog.example.com/more'],
   message:'개발 테스트',missions:[0],experienced:true,disclosed:true};
 const submit=(a,b=payload,who='reviewer',status=200)=>request(who,'/me/applications/'+a.id+'/review',b,status);
 await submit(va,payload,'second',404);
 await submit(va,{...payload,disclosed:false},'reviewer',422);
 const r=await submit(va);
 assert.equal((await request('reviewer','/me/activity')).balance,0);
 const verify=(r,decision,who='admin',status=200)=>request(who,'/admin/reviews/'+r.id+'/decision',
   {revision:r.revision,decision,reason:'검수 확인',experienced:true,mission:true,disclosed:true},status);
 await verify(r,'approved','business',403);
 await verify(r,'changes');
 const revised=await submit(va);
 assert.equal(revised.revision,2);
 await verify(r,'approved','admin',409);
 await db.exec('ALTER TABLE stamp_ledger ADD CONSTRAINT test_award_failure CHECK (amount <> 3)');
 await verify(revised,'approved','admin',500);
 assert.equal((await request('reviewer','/me/activity')).applications.find(a=>a.id===va.id).review_status,'submitted');
 assert.equal((await request('reviewer','/me/activity')).balance,0);
 assert.equal((await request('reviewer','/me/activity')).stickers.length,0);
 assert.equal(failures.pop()?.code,'23514');
 await db.exec('ALTER TABLE stamp_ledger DROP CONSTRAINT test_award_failure');
 await Promise.all([verify(revised,'approved'),verify(revised,'approved')]);
 const dr=await submit(da);
 await verify(dr,'approved');
 visit=await move(visit,'reviewing');visit=await move(visit,'completed');
 delivery=await move(delivery,'reviewing');delivery=await move(delivery,'completed');
 const report=await request('business',detail(visit.id)+'/report');
 assert.deepEqual([report.quota,report.total,report.cancelled,report.selected,report.experienced,report.submitted,report.approved,report.stamps,report.completionRate,report.byChannel.blog],
   [1,3,1,1,1,1,1,3,1,2]);
 assert(report.publishedAt && report.completedAt);
 const mine=await request('reviewer','/me/activity');
 assert.equal(mine.ledger.length,2);
 assert.equal(mine.stickers.length,1);
 assert.equal(mine.balance,5);
 await request('admin','/admin/stamps/adjust',{accountId:'rookie',amount:-6,reason:'범위 검사'},409);
 await request('admin','/admin/stamps/adjust',{accountId:'rookie',amount:1,reason:'테스트 보정'});
 const notices=await request('reviewer','/me/notifications');
 for(const kind of ['application_received','selected','visit_status','experience_status','review_changes','review_approved','stamps_awarded'])
   assert(notices.some(n=>n.kind===kind),kind);
 await request('second','/me/notifications/'+notices[0].id+'/read',{},404);
 await request('reviewer','/me/notifications/'+notices[0].id+'/read',{});
 const totals=(await request('admin','/admin/overview')).totals;
 assert.equal(totals.completed_reviews,2);
 assert.equal(totals.experiencing,0);
 assert((await request('admin',detail(visit.id))).audit.some(e=>e.action==='campaign.state'));
 assert.deepEqual(failures,[]);
 await close();
 db=await openDatabase(location);await seed(db);origin=await start();
 const persisted=await request('reviewer','/me/activity');
 assert.equal(persisted.balance,6);
 assert.equal(persisted.applications.length,2);
 assert((await request('reviewer','/me/notifications')).some(n=>n.read_at));
 const archived=await move(visit,'archived');
 assert.equal(archived.state,'archived');
 await request('reviewer','/campaigns/'+visit.id,undefined,404);
 await request('reviewer','/dev/logout',{});
 await request('reviewer','/me/activity',undefined,401);
});
