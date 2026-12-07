
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { openDatabase, seed } from '../server/db.mjs';
import { runReviewerReminders } from '../server/reviewer.mjs';
import { createAppServer } from '../server/http.mjs';

test('Phase 04 recommendation, reviewer lifecycle, growth, support and privacy',async t=>{
 const db=await openDatabase('memory://');
 const errors=[];
 const base=Date.now();
 const at=h=>new Date(base+h*3600000).toISOString();
 let now=new Date(at(0));
 const server=createAppServer(db,{mode:'test',clock:()=>now,reportError:e=>errors.push(e.message)});
 t.after(async()=>{if(server.listening)await new Promise(resolve=>server.close(resolve));await db.close();});
 await seed(db);
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+server.address().port;
 const cookies=new Map();
 async function request(who,path,body,status=200,method=body===undefined?'GET':'POST'){
   const response=await fetch(origin+'/api/v1'+path,{method,headers:{
     ...(cookies.has(who)?{cookie:cookies.get(who)}:{}),...(body===undefined?{}:{origin,'content-type':'application/json'}),
   },body:body===undefined?undefined:JSON.stringify(body)});
   const json=await response.json();
   assert.equal(response.status,status,path+' '+JSON.stringify(json)+' '+errors.join(' '));
   if(response.headers.has('set-cookie'))cookies.set(who,response.headers.get('set-cookie').split(';')[0]);
   return json.data??json.error;
 }
 const r='/reviewer', profile=r+'/profile', dashboard=r+'/dashboard', bookmarks=r+'/bookmarks', inbox=r+'/inbox';
 assert.throws(()=>createAppServer(db,{mode:'production'}),/restricted/);
 for(const [who,id] of Object.entries({one:'rookie',two:'active',owner:'active-business',ops:'operator'}))await request(who,'/dev/session',{id});
 await request('guest',profile,undefined,401);
 await request('owner',profile,undefined,403);
 const preferences={nickname:'나의 테스트 활동',avatar:'https://images.example.test/avatar.png',bio:'직접 등록한 활동 소개',region:'서울',
   categories:['cafe'],kinds:['visit'],channels:['blog'],weekdays:[1,4],links:[{type:'blog',name:'가상 블로그',url:'https://blog.example.test/reviewer'}],share:true};
 await request('one',profile,{...preferences,rank:5,account_id:'active'},200,'PATCH');
 assert.equal((await request('one',profile)).nickname,preferences.nickname);
 assert.notEqual((await request('two',profile)).nickname,preferences.nickname);
 assert.equal((await request('one',dashboard)).growth.rank.level,1);
 const draft={organization_id:'active-shop',title:'여행 리뷰 테스트',kind:'visit',brand:'가상 브랜드',venue:'가상 매장',region:'서울 마포',
   category:'cafe',quota:2,channels:['blog'],sticker_id:'st-cup',stamps:2,image:'',gallery:[],offer:'테스트 메뉴',benefit:'테스트 체험',
   eligibility:[],conditions:[],mission:['매장 이용 과정','제공 사실 설명'],keywords:[],notices:[],recruit_start:at(1),recruit_end:at(6),
   announce_at:at(7),experience_start:at(8),experience_end:at(14),review_due:at(48),
   visit:{address:'가상 주소',latitude:37.51,longitude:127.03,naverUrl:'',hours:'11:00~18:00',reservation:true,companions:1,
     excludedDays:[1],menu:'테스트 메뉴',extraCost:'없음'}};
 const move=(c,state)=>request('ops','/manage/campaigns/'+c.id+'/state',{state,version:c.version,reason:'개발 시나리오'});
 const create=async body=>move(await move(await move(await request('ops','/manage/campaigns',body),'pending'),'approved'),'scheduled');
 let visit=await create(draft);
 let delivery=await create({...draft,title:'배송 활동 테스트',kind:'delivery',category:'living',venue:'',region:'서울',sticker_id:'st-candle',
   eligibility:['특정 제품 사용 경험 확인'],delivery:{method:'가상 배송',options:['일반'],expectedAt:at(8),feePayer:'brand'}});
 await request('one',bookmarks+'/'+visit.id,{saved:true});
 await request('one',bookmarks+'/'+visit.id,{saved:true});
 assert.deepEqual((await request('one',bookmarks+'?state=scheduled')).map(c=>c.id),[visit.id]);
 assert.deepEqual(await request('two',bookmarks),[]);
 assert.deepEqual(await request('one',bookmarks+'?reviewer_id=active'),await request('one',bookmarks));
 await request('owner',bookmarks,undefined,403);
 await request('one',bookmarks+'/'+visit.id,{saved:false});
 assert.deepEqual(await request('one',bookmarks),[]);
 await request('one',bookmarks+'/'+visit.id,{saved:true});
 assert.equal((await request('one',r+'/recommendations')).rows.length,0);
 now=new Date(at(2));
 const rec=(await request('one',r+'/recommendations')).rows;
 assert.equal(rec[0].id,visit.id);
 assert(rec[0].reasons.includes('관심 카테고리')&&rec[0].reasons.includes('등록한 채널로 참여 가능'));
 assert(rec.find(c=>c.id===delivery.id).eligibility);
 assert.deepEqual((await request('one','/campaigns?q=여행&kind=visit&day=3&minStamps=2&eligibility=newcomer&sticker=st-cup')).map(c=>c.id),[visit.id]);
 assert.deepEqual(await request('one','/campaigns?day=1'),[]);
 await runReviewerReminders(db,now.toISOString());
 await runReviewerReminders(db,now.toISOString());
 assert.equal((await db.query("SELECT count(*)::int AS n FROM notifications WHERE account_id='rookie' AND kind='bookmark_open'")).rows[0].n,1);
 for(let i=0;i<2;i++){
   const notices=await request('one',inbox);
   assert.equal(notices.filter(n=>n.kind==='bookmark_open').length,1);
   assert.equal(notices.filter(n=>n.kind==='bookmark_due').length,1);
 }
 const apply=(who,c,status=200)=>request(who,'/campaigns/'+c.id+'/applications',{channel:'blog',channelUrl:'https://blog.example.test/test',
   message:'가상 신청',plan:'체험과 미션',availability:'오후',agree:true},status);
 await request('ops','/admin/reviewers/rookie/restriction',{restricted:true,reason:'신규 신청 제한 검증'},200,'PATCH');
 assert.equal((await apply('one',visit,403)).code,'ACTIVITY_RESTRICTED');
 await request('ops','/admin/reviewers/rookie/restriction',{restricted:false,reason:'검증 후 해제'},200,'PATCH');
 const a=await apply('one',visit), noShow=await apply('two',visit), d=await apply('one',delivery);
 assert.equal((await request('one',r+'/recommendations')).rows.length,0);
 const manage=c=>'/manage/campaigns/'+c.id;
 const visitPublic=(await request('owner',manage(visit))).applicants.find(row=>row.id===a.id).public_profile;
 assert.equal(visitPublic.rank,'새싹 탐험가');
 assert.equal(visitPublic.avatar,preferences.avatar);
 assert(!Object.hasOwn(visitPublic,'weekdays'));
 assert.equal((await request('owner',manage(visit))).applicants.find(row=>row.id===noShow.id).public_profile,null);
 await request('owner',r+'/applications/'+a.id,undefined,403);
 await request('two',r+'/applications/'+a.id,undefined,404);
 await request('two',r+'/applications/'+a.id+'/visit',{preferredAt:at(9),reason:'다른 사용자'},404);
 await request('two',r+'/applications/'+a.id+'/draft',{},404,'PATCH');
 now=new Date(at(8));
 assert.equal((await request('one',r+'/recommendations')).rows.length,0);
 const select=async(c,ids)=>{
   const current=(await request('ops',manage(c))).campaign;
   const selecting=await move(current,'selecting');
   await request('ops',manage(c)+'/selection',{ids,status:'selected',reason:'가상 선정'});
   return move(selecting,'experiencing');
 };
 visit=await select(visit,[a.id,noShow.id]);delivery=await select(delivery,[d.id]);
 assert((await request('one',inbox)).some(n=>n.kind==='selected'));
 const ops=(application,action,properties={})=>request('ops','/manage/applications/'+application.id+'/experience',{action,reason:'가상 진행',...properties});
 await request('one',r+'/applications/'+a.id+'/visit',{preferredAt:at(9),reason:'희망 방문 시간'});
 assert((await request('owner',manage(visit))).applicants.some(row=>row.preferred_at));
 await ops(a,'scheduled',{scheduledAt:at(9)});
 await ops(a,'scheduled',{scheduledAt:at(10)});
 await ops(noShow,'scheduled',{scheduledAt:at(9)});
 await ops(d,'shipping_info',{shipping:{name:'테스트 이름',address:'가상 배송 주소',phone:'000-0000-0000'}});
 await ops(d,'preparing');await ops(d,'shipped',{tracking:'P4-TEST'});
 const calendar=await request('one',r+'/calendar');
 assert(calendar.some(e=>e.type==='visit_change'));
 assert(calendar.some(e=>e.type==='visit'&&e.application_id===a.id)&&calendar.some(e=>e.type==='delivery'&&e.application_id===d.id));
 assert((await request('two',r+'/calendar')).every(e=>e.application_id===noShow.id));
 assert.equal((await request('one',r+'/applications/'+d.id)).shipping.address,'가상 배송 주소');
 await request('two',r+'/applications/'+d.id,undefined,404);
 assert(!JSON.stringify(await request('owner',manage(delivery))).includes('가상 배송 주소'));
 await request('one','/me/applications/'+d.id+'/experience',{action:'received',reason:'확인'});
 assert((await request('one',r+'/calendar')).some(e=>e.type==='received'));
 await ops(a,'completed');await ops(noShow,'no_show');await ops(d,'completed');
 assert.equal((await request('two',dashboard)).stats.issues,1);
 await request('ops','/admin/reviewer-applications/'+noShow.id+'/exception',{except:true,reason:'사업자 사유'},200,'PATCH');
 assert.equal((await request('two',dashboard)).stats.issues,0);
 const submission={url:'https://review.example.test/article',additional:[],message:'가상 후기',experienced:true,disclosed:true,missions:[0,1],channel:'blog'};
 await request('one',r+'/applications/'+a.id+'/draft',{...submission,url:'javascript:alert(1)'},422,'PATCH');
 await request('one',r+'/applications/'+a.id+'/draft',{...submission,missions:[0]},200,'PATCH');
 assert.deepEqual((await request('one',r+'/applications/'+a.id)).draft.missions,[0]);
 const submit=()=>request('one','/me/applications/'+a.id+'/review',submission);
 const decide=(review,decision)=>request('ops','/admin/reviews/'+review.id+'/decision',
   {decision,revision:review.revision,reason:'미션 확인',experienced:true,mission:true,disclosed:true});
 const initial=await submit();
 assert.equal((await request('one',r+'/applications/'+a.id)).draft,null);
 assert.equal((await request('one',dashboard)).balance,0);
 await decide(initial,'changes');
 assert((await request('one',r+'/calendar')).some(e=>e.type==='revision'));
 const revision=await submit();assert.equal(revision.revision,2);
 await decide(revision,'approved');
 await decide(revision,'approved');
 const activity=await request('one',dashboard);
 assert.deepEqual([activity.stats.completed,activity.stats.onTimeRate,activity.stats.missionRate,activity.growth.rank.level,activity.balance,activity.stickers.length],[1,1,1,2,2,1]);
 assert.equal(activity.growth.history.length,1);
 assert.equal(activity.growth.achievements.filter(a=>a.id==='first'&&a.awarded_at).length,1);
 const history=await request('one',inbox);
 for(const kind of ['review_changes','level_up','achievement','sticker_awarded','stamps_awarded'])assert(history.some(n=>n.kind===kind),kind);
 assert.equal(history.filter(n=>n.kind==='level_up').length,1);
 await request('one','/reviewer/levels',{level:5},404);
 await request('one','/reviewer/achievements',{id:'first'},404);
 const help=await request('one',r+'/support',{application_id:a.id,kind:'unfair',subject:'운영 문의',message:'가상 문의'});
 await request('two',r+'/support/'+help.id+'/reply',{message:'타인 요청'},404);
 await request('owner',r+'/support',undefined,403);
 await request('ops','/admin/reviewer-support/'+help.id+'/reply',{state:'answered',message:'테스트 답변'});
 assert.equal((await request('one',r+'/support'))[0].replies[0].message,'테스트 답변');
 assert.equal((await request('two',r+'/support')).length,0);
 await request('ops','/admin/reviewers/rookie/restriction',{restricted:true,reason:'가상 제한'},200,'PATCH');
 assert.equal((await request('one',r+'/recommendations')).restricted,true);
 await request('ops','/admin/reviewers/rookie/restriction',{restricted:false,reason:'가상 해제'},200,'PATCH');
 const policy=await request('ops','/admin/reviewer-policy');
 await request('owner','/admin/reviewer-policy',undefined,403);
 await request('ops','/admin/reviewer-policy/recommendation/default',{...policy.recommendation,category:8},200,'PATCH');
 assert.equal((await request('ops','/admin/reviewer-policy')).recommendation.category,8);
 await request('two',inbox+'/preferences',{muted:['announcements']},200,'PATCH');
 const announcement={id:'12345678-1111-2222-3333-123456789012',message:'테스트 공지'};
 await request('ops','/admin/reviewer-announcements',announcement);
 await request('ops','/admin/reviewer-announcements',announcement);
 assert.equal((await request('one',inbox)).filter(n=>n.kind==='announcement').length,1);
 assert(!(await request('two',inbox)).some(n=>n.kind==='announcement'));
 await request('one',inbox+'/read-all',{});
 assert((await request('one',inbox)).every(n=>n.read_at));
 assert.deepEqual(errors,[]);
});
