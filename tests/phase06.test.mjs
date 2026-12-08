import assert from 'node:assert/strict';
import { test } from 'node:test';
import { openDatabase, seed, adminIdentities } from '../server/db.mjs';
import { createAppServer } from '../server/http.mjs';
import { PERMISSIONS } from '../server/admin-permissions.mjs';

// Starts an isolated in-memory server and returns a request helper bound to named cookie jars.
async function start(t){
 const db=await openDatabase('memory://');
 const errors=[];
 const base=Date.now();
 const at=h=>new Date(base+h*3600000).toISOString();
 const clock={now:new Date(at(0))};
 const server=createAppServer(db,{mode:'test',clock:()=>clock.now,reportError:e=>errors.push(e.message)});
 t.after(async()=>{if(server.listening)await new Promise(resolve=>server.close(resolve));await db.close();});
 await seed(db);
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+server.address().port;
 const cookies=new Map();
 // Sends a request without checking the status; `request` below asserts it.
 async function raw(who,path,body,method=body===undefined?'GET':'POST'){
   const response=await fetch(origin+'/api/v1'+path,{method,headers:{
     ...(cookies.has(who)?{cookie:cookies.get(who)}:{}),...(body===undefined?{}:{origin,'content-type':'application/json'}),
   },body:body===undefined?undefined:JSON.stringify(body)});
   const text=await response.text();
   const json=response.headers.get('content-type')?.startsWith('application/json')?JSON.parse(text):{data:text};
   if(response.headers.has('set-cookie'))cookies.set(who,response.headers.get('set-cookie').split(';')[0]);
   return {status:response.status,text,data:json.data??json.error};
 }
 async function request(who,path,body,status=200,method=body===undefined?'GET':'POST'){
   const result=await raw(who,path,body,method);
   assert.equal(result.status,status,method+' '+path+' '+result.text.slice(0,400)+' '+errors.join(' '));
   return result.data;
 }
 const login=async map=>{for(const [who,id] of Object.entries(map))await request(who,'/dev/session',{id});};
 const draft=(over={})=>({organization_id:'active-shop',title:'Phase 06 운영 테스트',kind:'visit',brand:'가상 브랜드',venue:'가상 매장',region:'서울',
   category:'cafe',quota:2,channels:['blog'],sticker_id:'st-cup',stamps:3,image:'',gallery:[],offer:'테스트 메뉴',benefit:'테스트 체험',
   eligibility:[],conditions:[],mission:['체험 과정 설명'],keywords:[],notices:[],recruit_start:at(1),recruit_end:at(6),
   announce_at:at(7),experience_start:at(8),experience_end:at(14),review_due:at(48),
   visit:{address:'가상 주소',latitude:37.51,longitude:127.03,naverUrl:'',hours:'11:00~18:00',reservation:true,companions:1,
     excludedDays:[],menu:'테스트 메뉴',extraCost:'없음'},...over});
 return {db,raw,request,login,at,clock,errors,draft};
}

// Moves a campaign through review, recruiting and selection to an approved review, using the existing APIs.
export async function approvedReview(ctx,reviewer='rookie',{submit=true}={}){
 const {request,at,clock,draft}=ctx;
 const move=(c,state)=>request('ops','/manage/campaigns/'+c.id+'/state',{state,version:c.version,reason:'Phase 06 시나리오'});
 let c=await request('ops','/manage/campaigns',draft());
 for(const s of ['pending','approved','scheduled'])c=await move(c,s);
 clock.now=new Date(at(2));
 const a=await request(reviewer,'/campaigns/'+c.id+'/applications',{agree:true,channel:'blog',channelUrl:'https://blog.example.test/'+reviewer,
   message:'신청',plan:'계획',availability:'주말'});
 clock.now=new Date(at(6.5));
 c=(await request('ops','/manage/campaigns/'+c.id)).campaign;
 c=await move(c,'selecting');
 await request('ops','/manage/campaigns/'+c.id+'/selection',{ids:[a.id],status:'selected',reason:'선정'});
 c=await move(c,'experiencing');
 clock.now=new Date(at(9));
 await request('ops','/manage/applications/'+a.id+'/experience',{action:'scheduled',scheduledAt:at(10),reason:'일정'});
 await request('ops','/manage/applications/'+a.id+'/experience',{action:'completed',reason:'방문 완료'});
 if(!submit)return {campaign:c,application:a};
 const review=await request(reviewer,'/me/applications/'+a.id+'/review',{channel:'blog',url:'https://blog.example.test/post',
   additional:[],message:'',missions:[0],disclosed:true,experienced:true});
 return {campaign:c,application:a,review};
}

test('06-A roles, server-side permission guard and dashboard',async t=>{
 const ctx=await start(t);
 const {db,request,login}=ctx;
 assert.throws(()=>createAppServer(db,{mode:'production'}),/restricted/);
 const roles=(await db.query('SELECT id,permissions FROM admin_roles')).rows;
 assert.equal(roles.length,8);
 for(const role of roles)for(const p of role.permissions)assert(p in PERMISSIONS,role.id+' has unknown permission '+p);
 assert.deepEqual((await request(null,'/dev/admin-identities')).map(a=>a.adminRole).sort(),adminIdentities.map(a=>a.adminRole).sort());
 await login({ops:'operator',analyst:'analyst',content:'content-admin',review:'review-admin',reward:'reward-admin',rookie:'rookie',owner:'active-business'});
 const session=await request('ops','/admin/console/session');
 assert.deepEqual(session.roles.map(r=>r.id),['SUPER_ADMIN']);
 assert.equal(session.permissions.length,Object.keys(PERMISSIONS).length);
 // Non-admin roles never reach the console.
 await request('rookie','/admin/console/dashboard',undefined,403);
 await request('owner','/admin/console/dashboard',undefined,403);
 await request(null,'/admin/console/dashboard',undefined,401);
 // Legacy admin routes now honour granular permissions.
 await request('analyst','/manage/campaigns');
 await request('analyst','/manage/campaigns',ctx.draft(),403);
 await request('content','/manage/campaigns',undefined,403);
 await request('content','/admin/stamps/adjust',{accountId:'rookie',amount:1,reason:'권한 없음'},403);
 await request('reward','/admin/stamps/adjust',{accountId:'rookie',amount:1,reason:'리워드 담당 보정'});
 await request('review','/admin/reviewer-policy/recommendation/default',{category:1},403,'PATCH');
 await request('analyst','/admin/business-inquiries',undefined,403);
 // An admin account whose roles were all removed is denied everywhere (default deny).
 await db.query("DELETE FROM admin_role_assignments WHERE account_id='analyst'");
 await request('analyst','/manage/campaigns',undefined,403);
 await request('analyst','/admin/console/session',undefined,403);
 // Dashboard numbers come from the database and only include permitted sections.
 const {review}=await approvedReview(ctx);
 const before=await request('ops','/admin/console/dashboard?period=7d');
 assert.equal(before.sections.reviews.awaiting_moderation,1);
 assert.equal(before.sections.campaigns.byState.experiencing,1);
 assert.equal(before.sections.stamps.other_movements_in_period,1);
 await request('ops','/admin/reviews/'+review.id+'/decision',{decision:'approved',revision:1,experienced:true,mission:true,disclosed:true});
 const after=await request('ops','/admin/console/dashboard?period=7d');
 assert.equal(after.sections.reviews.awaiting_moderation,0);
 assert.equal(after.sections.reviews.approved_in_period,1);
 assert.equal(after.sections.stamps.awarded_in_period,3);
 assert.equal(after.sections.stamps.outstanding_balance,4);
 assert(after.recent.some(e=>e.action==='review.decision'));
 assert(!JSON.stringify(after).match(/revenue|roas|매출/i));
 await request('ops','/admin/console/dashboard?period=1y',undefined,422);
 const content=await request('content','/admin/console/dashboard');
 assert.deepEqual(Object.keys(content.sections),[]);
 assert.equal(content.recent,null);
 // Audit events and the stamp ledger are append-only at the database level.
 await assert.rejects(db.query('UPDATE audit_events SET reason=$1',['변조']),/append-only/);
 await assert.rejects(db.query('DELETE FROM stamp_ledger'),/append-only/);
 await assert.rejects(db.query('TRUNCATE audit_events'),/append-only/);
});

test('06-B work inbox derives items from records, filters by permission and stores triage safely',async t=>{
 const ctx=await start(t);
 const {request,login,draft,at}=ctx;
 await login({ops:'operator',campaign:'campaign-admin',review:'review-admin',content:'content-admin',support:'support-admin',rookie:'rookie'});
 let c=await request('ops','/manage/campaigns',draft({title:'검토 대기 캠페인'}));
 c=await request('ops','/manage/campaigns/'+c.id+'/state',{state:'pending',version:c.version,reason:'검토 요청'});
 const box=await request('ops','/admin/console/inbox');
 const item=box.items.find(i=>i.kind==='campaign_review'&&i.target===c.id);
 assert(item&&item.status==='open'&&item.version===0);
 assert.equal(box.kinds.find(k=>k.kind==='campaign_review').count,1);
 // Visibility follows permissions; content managers have no inbox at all.
 assert(!(await request('review','/admin/console/inbox')).items.some(i=>i.kind==='campaign_review'));
 assert((await request('campaign','/admin/console/inbox')).items.some(i=>i.target===c.id));
 await request('content','/admin/console/inbox',undefined,403);
 await request('ops','/admin/console/inbox?kind=unknown',undefined,422);
 const path='/admin/console/inbox/campaign_review/'+c.id;
 // Assigning needs inbox.assign plus the item's own permission, and the assignee must hold that permission too.
 await request('campaign',path,{status:'in_progress',version:0},403,'PATCH');
 await request('ops',path,{status:'in_progress',version:0,assigneeId:'review-admin'},404,'PATCH');
 const people=await request('ops','/admin/console/inbox/assignees?kind=campaign_review');
 assert(people.some(p=>p.id==='campaign-admin')&&!people.some(p=>p.id==='review-admin'));
 const saved=await request('ops',path,{status:'in_progress',version:0,assigneeId:'campaign-admin',priority:'high',note:'정원 확인 필요'},200,'PATCH');
 assert.equal(saved.version,1);
 await request('ops',path,{status:'open',version:0},409,'PATCH');
 const mine=await request('campaign','/admin/console/inbox?view=mine');
 assert.equal(mine.items[0].note,'정원 확인 필요');
 assert.equal(mine.items[0].priority,'high');
 // Snoozing hides the item from the active view until the chosen time.
 await request('ops',path,{status:'snoozed',version:1,snoozedUntil:at(24*15)},422,'PATCH');
 await request('ops',path,{status:'snoozed',version:1,snoozedUntil:at(5)},200,'PATCH');
 assert(!(await request('ops','/admin/console/inbox')).items.some(i=>i.target===c.id));
 assert((await request('ops','/admin/console/inbox?view=snoozed')).items.some(i=>i.target===c.id));
 ctx.clock.now=new Date(at(6));
 assert((await request('ops','/admin/console/inbox')).items.some(i=>i.target===c.id&&i.status==='open'));
 // Notes cannot be attached to records that are not open work.
 await request('ops','/admin/console/inbox/campaign_review/00000000-0000-4000-8000-000000000000',{status:'open',version:0},404,'PATCH');
 // Finishing the work in its own screen removes it from the inbox.
 c=(await request('ops','/manage/campaigns/'+c.id)).campaign;
 await request('ops','/manage/campaigns/'+c.id+'/state',{state:'approved',version:c.version,reason:'검토 완료'});
 assert(!(await request('ops','/admin/console/inbox?view=all')).items.some(i=>i.target===c.id));
 // Support items appear for the support role.
 await request('rookie','/reviewer/support',{kind:'other',subject:'문의 제목',message:'문의 내용'});
 assert((await request('support','/admin/console/inbox')).items.some(i=>i.kind==='reviewer_support'));
 const log=await ctx.db.query("SELECT changes FROM audit_events WHERE action='inbox.update' ORDER BY created_at");
 assert.equal(log.rows.length,2);
});

test('06-B campaign and review decisions from the inbox reuse the existing award path once',async t=>{
 const ctx=await start(t);
 const {request,login,db}=ctx;
 await login({ops:'operator',campaign:'campaign-admin',review:'review-admin',rookie:'rookie'});
 const {review}=await approvedReview(ctx);
 const box=await request('review','/admin/console/inbox?kind=review_moderation');
 const item=box.items.find(i=>i.target===review.id);
 assert.equal(item.record_version,1);
 assert.equal(item.url,'https://blog.example.test/post');
 assert.deepEqual(box.canDecide,{campaign:false,review:true});
 const decision={decision:'approved',revision:item.record_version,experienced:true,mission:true,disclosed:true};
 await request('campaign','/admin/reviews/'+review.id+'/decision',decision,403);
 await request('review','/admin/reviews/'+review.id+'/decision',decision);
 await request('review','/admin/reviews/'+review.id+'/decision',decision);
 const ledger=(await db.query("SELECT amount FROM stamp_ledger WHERE account_id='rookie' AND review_id=$1",[review.id])).rows;
 assert.deepEqual(ledger.map(r=>r.amount),[3]);
 assert(!(await request('review','/admin/console/inbox')).items.some(i=>i.target===review.id));
 let c=await request('ops','/manage/campaigns',ctx.draft({title:'담당자 검토'}));
 c=await request('ops','/manage/campaigns/'+c.id+'/state',{state:'pending',version:c.version,reason:'검토 요청'});
 await request('review','/manage/campaigns/'+c.id+'/state',{state:'approved',version:c.version,reason:'권한 없음'},403);
 const pending=(await request('campaign','/admin/console/inbox?kind=campaign_review')).items[0];
 await request('campaign','/manage/campaigns/'+c.id+'/state',{state:'changes',version:pending.record_version,reason:'대표 이미지 보완'});
});

test('06-C stamp ledger, reward inventory and redemption, support notes and disputes',async t=>{
 const ctx=await start(t);
 const {request,login,db}=ctx;
 await login({ops:'operator',reward:'reward-admin',analyst:'analyst',support:'support-admin',content:'content-admin',rookie:'rookie',two:'active'});
 const sum=async sql=>(await db.query(sql)).rows[0].n;
 const item={id:'cafe-voucher',name:'개발용 음료 교환권',description:'가상 상품',cost:4,perAccountLimit:null,active:false};
 await request('analyst','/admin/console/rewards',item,403);
 await request('content','/admin/console/rewards',undefined,403);
 let saved=await request('reward','/admin/console/rewards',item);
 await request('reward','/admin/console/rewards',item,409);
 assert.equal((await request('analyst','/admin/console/rewards')).items[0].stock,0);
 // Inventory changes are idempotent movements; stock can never go negative.
 assert.equal((await request('reward','/admin/console/rewards/cafe-voucher/stock',{delta:2,reason:'입고',idempotencyKey:'stock-in-0001'})).stock,2);
 assert.equal((await request('reward','/admin/console/rewards/cafe-voucher/stock',{delta:2,reason:'입고',idempotencyKey:'stock-in-0001'})).replayed,true);
 await request('reward','/admin/console/rewards/cafe-voucher/stock',{delta:5,reason:'입고',idempotencyKey:'stock-in-0001'},409);
 await request('reward','/admin/console/rewards/cafe-voucher/stock',{delta:-3,reason:'폐기',idempotencyKey:'stock-out-001'},409);
 await request('analyst','/admin/console/rewards/cafe-voucher/stock',{delta:1,reason:'권한 없음',idempotencyKey:'stock-no-0001'},403);
 // Balance adjustments write ledger rows once per key.
 const adjust={accountId:'rookie',amount:10,reason:'개발 시나리오 지급',idempotencyKey:'adjust-rookie-01'};
 assert.equal((await request('reward','/admin/console/stamps/adjust',adjust)).balance,10);
 assert.equal((await request('reward','/admin/console/stamps/adjust',adjust)).replayed,true);
 await request('reward','/admin/console/stamps/adjust',{...adjust,amount:11},409);
 await request('reward','/admin/console/stamps/adjust',{...adjust,amount:-50,idempotencyKey:'adjust-rookie-02'},409);
 await request('analyst','/admin/console/stamps/adjust',{...adjust,idempotencyKey:'adjust-rookie-03'},403);
 assert.equal(await sum("SELECT count(*)::int AS n FROM stamp_ledger WHERE account_id='rookie'"),1);
 // Inactive items cannot be redeemed.
 await request('rookie','/reviewer/rewards/cafe-voucher/redeem',{idempotencyKey:'redeem-key-0001'},404);
 saved=await request('reward','/admin/console/rewards/cafe-voucher',{...item,active:true,version:saved.version},200,'PATCH');
 assert.equal((await request('rookie','/reviewer/rewards')).items.length,1);
 const first=await request('rookie','/reviewer/rewards/cafe-voucher/redeem',{idempotencyKey:'redeem-key-0001',expectedCost:4});
 const again=await request('rookie','/reviewer/rewards/cafe-voucher/redeem',{idempotencyKey:'redeem-key-0001',expectedCost:4});
 assert.equal(again.id,first.id);
 const second=await request('rookie','/reviewer/rewards/cafe-voucher/redeem',{idempotencyKey:'redeem-key-0002'});
 await request('rookie','/reviewer/rewards/cafe-voucher/redeem',{idempotencyKey:'redeem-key-0003'},409);
 await request('two','/reviewer/rewards/cafe-voucher/redeem',{idempotencyKey:'redeem-key-0004'},409);
 assert.equal((await request('rookie','/reviewer/rewards')).balance,2);
 assert((await request('reward','/admin/console/inbox?kind=reward_redemption')).items.length===2);
 // Price changes never touch existing redemptions.
 await request('reward','/admin/console/rewards/cafe-voucher',{...item,active:true,cost:9,version:saved.version},200,'PATCH');
 await request('rookie','/reviewer/rewards/cafe-voucher/redeem',{idempotencyKey:'redeem-key-0005',expectedCost:4},409);
 assert.deepEqual((await request('rookie','/reviewer/redemptions')).map(r=>r.cost),[4,4]);
 // Cancelling refunds once and releases stock; fulfilled redemptions are final.
 await request('two','/reviewer/redemptions/'+first.id+'/cancel',{},404);
 await request('rookie','/reviewer/redemptions/not-a-uuid/cancel',{},422);
 assert.equal((await request('rookie','/reviewer/redemptions/'+first.id+'/cancel',{})).status,'cancelled');
 await request('rookie','/reviewer/redemptions/'+first.id+'/cancel',{});
 await request('analyst','/admin/console/redemptions/'+second.id+'/fulfilled',{reason:''},403);
 await request('reward','/admin/console/redemptions/'+second.id+'/fulfilled',{reason:'교환권 발송 확인'});
 await request('reward','/admin/console/redemptions/'+second.id+'/rejected',{reason:'반려 시도'},409);
 await request('reward','/admin/console/redemptions/'+first.id+'/rejected',{reason:'이미 취소'},409);
 assert.equal((await request('rookie','/reviewer/rewards')).balance,6);
 assert.equal(await sum("SELECT count(*)::int AS n FROM stamp_ledger WHERE account_id='rookie' AND amount=4"),1);
 assert.equal(await sum("SELECT stock AS n FROM reward_items WHERE id='cafe-voucher'"),
   await sum("SELECT sum(delta)::int AS n FROM reward_stock_movements WHERE item_id='cafe-voucher'"));
 const ledger=await request('analyst','/admin/console/stamps/rookie');
 assert.equal(ledger.balance,6);
 assert.deepEqual(ledger.entries.map(e=>e.source).sort(),['adjustment','redemption','redemption','refund']);
 const dash=await request('reward','/admin/console/dashboard?period=7d');
 assert.equal(dash.sections.rewards.fulfilled_in_period,1);
 assert.equal(dash.sections.rewards.cancelled_in_period,1);
 // Support: internal notes are never shown to the requester.
 const ticket=await request('rookie','/reviewer/support',{kind:'stamps',subject:'스탬프 문의',message:'적립 확인 부탁드려요'});
 await request('analyst','/admin/console/support',undefined,403);
 await request('support','/admin/console/support/reviewer_case/'+ticket.id+'/notes',{message:'원장 확인 결과 정상 적립'});
 const detail=await request('support','/admin/console/support/reviewer_case/'+ticket.id);
 assert.equal(detail.notes[0].message,'원장 확인 결과 정상 적립');
 assert(!JSON.stringify(await request('rookie','/reviewer/support')).includes('원장 확인 결과'));
 assert((await request('support','/admin/console/support')).some(s=>s.id===ticket.id&&s.notes===1));
 // Disputes record an investigation only; closing needs dispute.resolve and does not touch other records.
 const dispute=await request('support','/admin/console/disputes',{kind:'reward',summary:'교환권 미수령 주장',reviewerCaseId:ticket.id,idempotencyKey:'dispute-key-01'});
 assert.equal((await request('support','/admin/console/disputes',{kind:'reward',summary:'중복',idempotencyKey:'dispute-key-01'})).id,dispute.id);
 let d=await request('support','/admin/console/disputes/'+dispute.id+'/events',{type:'state',state:'investigating',message:'발송 기록 확인 시작',version:1});
 await request('support','/admin/console/disputes/'+dispute.id+'/events',{type:'state',state:'resolved',message:'발송 기록 확인 후 재발송 안내',version:d.version},403);
 await request('ops','/admin/console/disputes/'+dispute.id+'/events',{type:'state',state:'resolved',message:'짧음',version:d.version},422);
 d=await request('ops','/admin/console/disputes/'+dispute.id+'/events',{type:'state',state:'resolved',message:'발송 기록 확인 후 재발송 안내 완료',version:d.version});
 assert.equal(d.state,'resolved');
 await request('ops','/admin/console/disputes/'+dispute.id+'/events',{type:'note',message:'추가',version:d.version},409);
 assert.equal((await request('support','/admin/console/disputes/'+dispute.id)).events.length,3);
 assert.equal((await request('rookie','/reviewer/rewards')).balance,6);
 assert.equal(await sum("SELECT count(*)::int AS n FROM reviewer_profiles WHERE activity_restricted"),0);
 await assert.rejects(db.query('DELETE FROM reward_stock_movements'),/append-only/);
 await assert.rejects(db.query('UPDATE support_notes SET message=$1',['변조']),/append-only/);
});

test('06-D CMS publishes plain-text snapshots and settings are whitelisted and versioned',async t=>{
 const ctx=await start(t);
 const {request,login,db}=ctx;
 await login({ops:'operator',content:'content-admin',manager:'ops-manager',analyst:'analyst',rookie:'rookie'});
 const entry={kind:'notice',slug:'dev-notice',audience:'reviewer',title:'리뷰 마감 안내',body:[{type:'paragraph',text:'마감 48시간 전에 알림을 보내요.'},
  {type:'list',items:['체험 완료 후 제출','제공 사실 표시']}],linkUrl:'/experiences'};
 await request('analyst','/admin/console/content',entry,403);
 await request('content','/admin/console/content',{...entry,title:'<b>굵게</b>'},422);
 await request('content','/admin/console/content',{...entry,body:[{type:'paragraph',text:'<script>alert(1)</script>'}]},422);
 await request('content','/admin/console/content',{...entry,body:[{type:'html',text:'x'}]},422);
 await request('content','/admin/console/content',{...entry,linkUrl:'javascript:alert(1)'},422);
 await request('content','/admin/console/content',{...entry,linkUrl:'//evil.example'},422);
 let e=await request('content','/admin/console/content',entry);
 assert.equal(e.status,'draft');
 await request('content','/admin/console/content',entry,409);
 assert.deepEqual(await request(null,'/content?kind=notice&audience=reviewer'),[]);
 e=await request('content','/admin/console/content/'+e.id+'/publish',{version:e.version});
 let shown=await request(null,'/content?kind=notice&audience=reviewer');
 assert.equal(shown[0].title,'리뷰 마감 안내');
 assert.deepEqual(await request(null,'/content?kind=notice&audience=business'),[]);
 // Draft edits do not leak until published again.
 e=await request('content','/admin/console/content/'+e.id,{...entry,title:'리뷰 마감 안내 (수정)',version:e.version},200,'PATCH');
 await request('content','/admin/console/content/'+e.id,{...entry,version:1},409,'PATCH');
 assert.equal((await request(null,'/content?kind=notice&audience=reviewer'))[0].title,'리뷰 마감 안내');
 e=await request('content','/admin/console/content/'+e.id+'/publish',{version:e.version});
 assert.equal((await request(null,'/content?kind=notice&audience=reviewer'))[0].title,'리뷰 마감 안내 (수정)');
 assert.equal((await request('content','/admin/console/content/'+e.id)).versions.length,2);
 e=await request('content','/admin/console/content/'+e.id+'/archive',{version:e.version});
 assert.deepEqual(await request(null,'/content?kind=notice&audience=reviewer'),[]);
 await request('content','/admin/console/content/'+e.id,{...entry,version:e.version},409,'PATCH');
 await assert.rejects(db.query('DELETE FROM cms_entry_versions'),/append-only/);
 // Settings: read for managers, change only with settings.manage, a reason and the current version.
 const list=await request('manager','/admin/console/settings');
 const flag=list.find(s=>s.key==='reward.redemption_enabled');
 assert.equal(flag.value,true);
 await request('manager','/admin/console/settings/reward.redemption_enabled',{value:false,version:flag.version,reason:'정책 검토'},403,'PATCH');
 await request('ops','/admin/console/settings/unknown.key',{value:1,version:1,reason:'x'},422,'PATCH');
 await request('ops','/admin/console/settings/inbox.stale_hours',{value:0,version:1,reason:'범위 밖'},422,'PATCH');
 await request('ops','/admin/console/settings/reward.redemption_enabled',{value:'no',version:1,reason:'형식 오류'},422,'PATCH');
 await request('ops','/admin/console/settings/reward.redemption_enabled',{value:false,version:flag.version,reason:'교환 정책 승인 전 중지'},200,'PATCH');
 await request('ops','/admin/console/settings/reward.redemption_enabled',{value:true,version:flag.version,reason:'중복'},409,'PATCH');
 assert.equal((await request('ops','/admin/console/settings/reward.redemption_enabled/history')).length,2);
 await request('ops','/admin/console/rewards',{id:'paused-item',name:'중지 확인',cost:1,perAccountLimit:null,active:true});
 await request('ops','/admin/console/rewards/paused-item/stock',{delta:1,reason:'입고',idempotencyKey:'paused-stock-1'});
 await request('ops','/admin/console/stamps/adjust',{accountId:'rookie',amount:2,reason:'중지 확인용',idempotencyKey:'paused-adjust-1'});
 const paused=await request('rookie','/reviewer/rewards/paused-item/redeem',{idempotencyKey:'paused-redeem-1'},409);
 assert.equal(paused.code,'REDEMPTION_PAUSED');
 assert.equal((await request('rookie','/reviewer/rewards')).enabled,false);
});

test('06-E role management blocks self-elevation and last SUPER_ADMIN removal; audit log is filterable and exports safely',async t=>{
 const ctx=await start(t);
 const {request,login,db}=ctx;
 await login({ops:'operator',manager:'ops-manager',analyst:'analyst',support:'support-admin'});
 const list=await request('manager','/admin/console/admins');
 assert(list.admins.some(a=>a.id==='operator'&&a.roles[0].role==='SUPER_ADMIN'));
 await request('analyst','/admin/console/admins',undefined,403);
 // Only admin.permission.manage can change roles, and nobody can change their own.
 await request('manager','/admin/console/admins/analyst/roles',{action:'grant',roleId:'SUPER_ADMIN',reason:'승격 시도'},403);
 await request('ops','/admin/console/admins/operator/roles',{action:'revoke',roleId:'SUPER_ADMIN',reason:'자기 회수'},403);
 await request('ops','/admin/console/admins/rookie/roles',{action:'grant',roleId:'ANALYST',reason:'리뷰어 계정'},404);
 await request('ops','/admin/console/admins/analyst/roles',{action:'grant',roleId:'NOPE',reason:'없는 역할'},404);
 await request('ops','/admin/console/admins/support-admin/roles',{action:'grant',roleId:'REWARD_MANAGER',reason:'리워드 업무 겸임'});
 await request('ops','/admin/console/admins/support-admin/roles',{action:'grant',roleId:'REWARD_MANAGER',reason:'중복'},409);
 assert((await request('support','/admin/console/session')).permissions.includes('reward.fulfill'));
 await request('ops','/admin/console/admins/support-admin/roles',{action:'revoke',roleId:'REWARD_MANAGER',reason:'겸임 종료'});
 assert(!(await request('support','/admin/console/session')).permissions.includes('reward.fulfill'));
 // A second SUPER_ADMIN can be granted and can then revoke the first one.
 await request('ops','/admin/console/admins/ops-manager/roles',{action:'grant',roleId:'SUPER_ADMIN',reason:'부재 대비 2인 체계'});
 await request('manager','/admin/console/admins/operator/roles',{action:'revoke',roleId:'SUPER_ADMIN',reason:'교대'});
 assert.equal((await request('ops','/admin/console/session',undefined,403)).code,'PERMISSION_DENIED');
 // The last SUPER_ADMIN can never be removed, even by someone else who holds every permission through another role.
 await db.query(`INSERT INTO admin_roles(id,name,description,permissions,sort_order) VALUES('TEST_SECURITY','테스트 보안','테스트 전용',$1,99)`,[Object.keys(PERMISSIONS)]);
 await db.query("INSERT INTO admin_role_assignments(account_id,role_id) VALUES('analyst','TEST_SECURITY')");
 const last=await request('analyst','/admin/console/admins/ops-manager/roles',{action:'revoke',roleId:'SUPER_ADMIN',reason:'마지막 회수 시도'},409);
 assert.equal(last.code,'LAST_SUPER_ADMIN');
 assert.equal((await request('manager','/admin/console/admins/manager/roles',{action:'revoke',roleId:'SUPER_ADMIN',reason:'x'},404)).code,'NOT_FOUND');
 assert.equal((await request('manager','/admin/console/admins/ops-manager/roles',{action:'revoke',roleId:'SUPER_ADMIN',reason:'자기 회수'},403)).code,'SELF_CHANGE');
 // Restore the original layout for the audit checks below.
 await request('manager','/admin/console/admins/operator/roles',{action:'grant',roleId:'SUPER_ADMIN',reason:'원복'});
 await request('ops','/admin/console/admins/ops-manager/roles',{action:'revoke',roleId:'SUPER_ADMIN',reason:'원복'});
 await db.query("DELETE FROM admin_role_assignments WHERE role_id='TEST_SECURITY'");
 // Audit log: filter, paginate, and export with formula cells neutralised.
 await request('ops','/admin/console/stamps/adjust',{accountId:'rookie',amount:1,reason:'=HYPERLINK("http://x")',idempotencyKey:'audit-csv-001'});
 const grants=await request('analyst','/admin/console/audit?action=admin.role.');
 assert(grants.rows.length>=5&&grants.rows.every(r=>r.action.startsWith('admin.role.')));
 assert.equal((await request('analyst','/admin/console/audit?actor=operator&action=stamp.adjust')).rows.length,1);
 await request('analyst','/admin/console/audit/export?from=2020-01-01T00:00:00Z',undefined,403);
 await request('ops','/admin/console/audit/export',undefined,422);
 const file=await request('ops','/admin/console/audit/export?from=2020-01-01T00:00:00Z&action=stamp.adjust');
 assert(file.csv.includes(`"'=HYPERLINK(""http://x"")"`));
 assert(!/\n"=/.test(file.csv));
 assert((await request('ops','/admin/console/audit?action=audit.export')).rows.length===1);
 for(let i=0;i<105;i++)await db.query("INSERT INTO audit_events(id,actor_id,action,target,reason) VALUES(gen_random_uuid(),'operator','test.page',$1,'페이지')",[String(i)]);
 const page1=await request('analyst','/admin/console/audit?action=test.page');
 assert.equal(page1.rows.length,100);
 const page2=await request('analyst','/admin/console/audit?action=test.page&before='+encodeURIComponent(page1.next));
 assert.equal(page2.rows.length,5);
 assert.equal(new Set([...page1.rows,...page2.rows].map(r=>r.id)).size,105);
});

test('06-F automation only flags work and sends one reminder; it never decides or changes records',async t=>{
 const ctx=await start(t);
 const {request,login,db,at,clock}=ctx;
 await login({ops:'operator',manager:'ops-manager',analyst:'analyst',content:'content-admin',support:'support-admin',rookie:'rookie'});
 const {application}=await approvedReview(ctx,'rookie',{submit:false});
 const ticket=await request('rookie','/reviewer/support',{kind:'stamps',subject:'자동화 문의',message:'답변 기다려요'});
 const dispute=await request('support','/admin/console/disputes',{kind:'reward',summary:'교환권 수령 이견',idempotencyKey:'auto-dispute-1'});
 // Permissions: content managers and analysts cannot see automation; operations managers can read and run but not change it.
 await request('content','/admin/console/automation',undefined,403);
 await request('analyst','/admin/console/automation',undefined,403);
 const overview=await request('manager','/admin/console/automation');
 assert.deepEqual(overview.rules.map(r=>r.id),['dispute-idle-flag','review-overdue-reminder','schedule-request-flag','stale-support-flag']);
 await request('analyst','/admin/console/automation/run',{},403);
 await request('manager','/admin/console/automation/stale-support-flag',{enabled:false,version:1,reason:'점검'},403,'PATCH');
 // Snapshot every record automation must never touch.
 const snapshot=async()=>JSON.stringify(await Promise.all([
  'SELECT id,state,version FROM campaigns ORDER BY id','SELECT id,status FROM applications ORDER BY id',
  'SELECT application_id,state,schedule_request FROM operations ORDER BY application_id','SELECT id,status,revision FROM reviews ORDER BY id',
  'SELECT id,state,version FROM disputes ORDER BY id','SELECT id,state FROM reviewer_cases ORDER BY id',
  'SELECT id,account_id,amount FROM stamp_ledger ORDER BY id','SELECT id,stock FROM reward_items ORDER BY id',
  'SELECT id,status FROM reward_redemptions ORDER BY id','SELECT account_id,activity_restricted FROM reviewer_profiles ORDER BY account_id',
 ].map(async sql=>(await db.query(sql)).rows)));
 clock.now=new Date(at(50));
 const before=await snapshot();
 const run=await request('manager','/admin/console/automation/run',{});
 assert.deepEqual(run.results['review-overdue-reminder'],{matched:1,flagged:1,notified:1});
 assert.deepEqual(run.results['stale-support-flag'],{matched:1,flagged:1,notified:0});
 assert.deepEqual(run.results['dispute-idle-flag'],{matched:1,flagged:1,notified:0});
 assert.equal(await snapshot(),before);
 // The inbox shows the flags with raised priority; the decision is still a person's.
 const inbox=await request('ops','/admin/console/inbox?view=all');
 const flagged=inbox.items.filter(i=>i.flag);
 assert.deepEqual(flagged.map(i=>i.kind+':'+i.target).sort(),['dispute:'+dispute.id,'overdue_review:'+application.id,'reviewer_support:'+ticket.id].sort());
 assert(flagged.every(i=>i.priority==='high'));
 // A second run matches the same work but does not flag or notify again.
 const again=await request('ops','/admin/console/automation/run',{});
 assert(Object.values(again.results).every(r=>r.flagged===0&&r.notified===0));
 assert.equal((await db.query(`SELECT count(*)::int AS n FROM notifications WHERE kind='review_overdue'`)).rows[0].n,1);
 assert.equal(await snapshot(),before);
 // A person who lowers the priority keeps that choice; automation does not raise it again.
 const item=flagged.find(i=>i.kind==='reviewer_support');
 await request('ops','/admin/console/inbox/reviewer_support/'+ticket.id,{status:'in_progress',priority:'normal',version:item.version},200,'PATCH');
 await request('ops','/admin/console/automation/run',{});
 assert.equal((await request('ops','/admin/console/inbox?kind=reviewer_support')).items[0].priority,'normal');
 // Disabled rules do not run; changes need a version and reason and are audited.
 const rule=overview.rules.find(r=>r.id==='review-overdue-reminder');
 await request('ops','/admin/console/automation/review-overdue-reminder',{enabled:false,version:rule.version},422,'PATCH');
 await request('ops','/admin/console/automation/review-overdue-reminder',{enabled:false,version:rule.version,reason:'일시 중지'},200,'PATCH');
 await request('ops','/admin/console/automation/review-overdue-reminder',{enabled:true,version:rule.version,reason:'중복'},409,'PATCH');
 const off=await request('ops','/admin/console/automation/run',{});
 assert.equal(off.results['review-overdue-reminder'],undefined);
 // Runs are append-only and visible to readers; audit records manual runs that changed something and rule changes.
 await assert.rejects(db.query('DELETE FROM automation_runs'),/append-only/);
 assert.equal((await request('manager','/admin/console/automation')).runs.length,4);
 const log=await request('ops','/admin/console/audit?action=automation');
 assert.deepEqual([...new Set(log.rows.map(e=>e.action))].sort(),['automation.rule','automation.run']);
 const dash=await request('manager','/admin/console/dashboard?period=7d');
 assert.equal(dash.sections.automation.flags_open,3);
 // The scheduled runner works the same way without an actor.
 const {runScheduledAutomation}=await import('../server/automation.mjs');
 const scheduled=await runScheduledAutomation(db,at(51));
 assert.equal(scheduled.trigger,'schedule');
 assert.equal(await snapshot(),before);
});

test('06 integration: every console route is denied without its permission and allowed with it',async t=>{
 const ctx=await start(t);
 const {raw,request,login,db}=ctx;
 const {registerAdminConsoleRoutes}=await import('../server/admin-console.mjs');
 const routes=[];
 registerAdminConsoleRoutes((method,pattern,fn,auth=true,permission)=>routes.push({method,pattern,auth,permission}));
 // Turn each route pattern into a concrete sample path: alternations take their first option, other groups a sample id.
 const sample=pattern=>pattern.source.replace(/^\^|\$$/g,'').replace(/\((?!\?)([^()]*)\)/g,(_,g)=>g.includes('|')?g.split('|')[0]:'sample').replaceAll('\\/','/');
 const admins=(await db.query(`SELECT a.account_id, array_agg(DISTINCT p) AS permissions FROM admin_role_assignments a
   JOIN admin_roles r ON r.id=a.role_id, unnest(r.permissions) p GROUP BY a.account_id`)).rows;
 await login(Object.fromEntries([...admins.map(a=>[a.account_id,a.account_id]),['rookie','rookie'],['owner','active-business']]));
 const guarded=routes.filter(r=>r.auth&&sample(r.pattern).startsWith('/admin/'));
 assert(guarded.length>=36,'expected the full console surface, got '+guarded.length);
 for(const r of guarded){
   assert(r.permission in PERMISSIONS,r.method+' '+r.pattern+' has no known permission');
   const path=sample(r.pattern), body=r.method==='GET'?undefined:{};
   await request(null,path,body,401,r.method);
   await request('rookie',path,body,403,r.method);
   await request('owner',path,body,403,r.method);
   const without=admins.find(a=>!a.permissions.includes(r.permission));
   if(without)assert.equal((await request(without.account_id,path,body,403,r.method)).code,'PERMISSION_DENIED',r.method+' '+path);
   const holder=admins.find(a=>a.permissions.includes(r.permission));
   const allowed=await raw(holder.account_id,path,body,r.method);
   assert(allowed.status<500,r.method+' '+path+' '+allowed.text.slice(0,200));
   assert.notEqual(allowed.data?.code,'PERMISSION_DENIED',r.method+' '+path+' denied for '+holder.account_id);
 }
 // Empty sample calls are rejected by validation, so they create no redemptions or role changes.
 assert.equal((await db.query('SELECT count(*)::int AS n FROM reward_redemptions')).rows[0].n,0);
 assert.equal((await db.query("SELECT count(*)::int AS n FROM audit_events WHERE action LIKE 'admin.role.%'")).rows[0].n,0);
});
