
import { randomUUID } from 'node:crypto';
import { admin, reviewer } from './campaigns.mjs';
import { one, notify, audit } from './records.mjs';
import { ownApplication } from './reviewer-profile.mjs';
import { reviewerStats, refreshGrowth } from './reviewer-growth.mjs';
import { choice, https, integer, requireThat, text, uuid, yes } from './validation.mjs';

const kinds=['application','selection','visit_schedule','venue','shipping','product','mission','unfair','stamps','rewards','other'];
const states=['received','checking','more_info','answered','resolved'];
export async function createCase(tx,actor,b){
  reviewer(actor);
  const app=b.application_id?await ownApplication(tx,actor,uuid(b.application_id)):null;
  const campaign=app?.campaign_id??(b.campaign_id?uuid(b.campaign_id):null);
  if(campaign&&!app)await one(tx,'SELECT id FROM campaigns WHERE id=$1 AND published_at IS NOT NULL',[campaign]);
  return one(tx,`INSERT INTO reviewer_cases(reviewer_id,campaign_id,application_id,kind,subject,message)
    VALUES($1,$2,$3,$4,$5,$6) RETURNING id,state`,[actor.id,campaign,app?.id??null,choice(b.kind,'kind',kinds),
    text(b.subject,'subject',120),text(b.message,'message',3000)]);
}
export async function listCases(tx,actor){
  if(actor.role!=='admin')reviewer(actor);
  return (await tx.query(`SELECT i.*,a.nickname,c.title,coalesce((SELECT jsonb_agg(jsonb_build_object('message',r.message,
      'created_at',r.created_at,'reviewer',r.author_id=i.reviewer_id) ORDER BY r.created_at,r.id) FROM reviewer_case_replies r WHERE r.case_id=i.id),'[]') AS replies
    FROM reviewer_cases i JOIN accounts a ON a.id=i.reviewer_id LEFT JOIN campaigns c ON c.id=i.campaign_id
    WHERE $1 OR i.reviewer_id=$2 ORDER BY i.created_at DESC,i.id`,[actor.role==='admin',actor.id])).rows;
}
export async function replyCase(tx,actor,id,b){
  const isAdmin=actor.role==='admin';
  if(!isAdmin)reviewer(actor);
  const row=await one(tx,'SELECT * FROM reviewer_cases WHERE id=$1 AND ($2 OR reviewer_id=$3) FOR UPDATE',[uuid(id),isAdmin,actor.id]);
  const state=isAdmin?choice(b.state,'state',states):'received';
  const message=text(b.message,'message',3000,!isAdmin||['answered','more_info'].includes(state));
  requireThat(isAdmin||row.state!=='resolved','해결된 문의는 새 문의로 접수해 주세요.');
  if(message)await tx.query('INSERT INTO reviewer_case_replies(case_id,author_id,message) VALUES($1,$2,$3)',[id,actor.id,message]);
  await tx.query('UPDATE reviewer_cases SET state=$2 WHERE id=$1',[id,state]);
  if(isAdmin){
    await audit(tx,actor.id,row.campaign_id,'reviewer.support',id,'리뷰어 문의 처리',{state});
    if(message)await notify(tx,row.reviewer_id,'reviewer_reply',id,'운영자 답변이 도착했어요.');
  }
  return {state};
}
export async function announceReviewers(tx,actor,b){
  admin(actor);
  const message=text(b.message,'message',500), key=uuid(b.id??randomUUID());
  const insert=await tx.query(`INSERT INTO audit_events(id,actor_id,action,target,reason) VALUES($1::uuid,$2,'reviewer.announcement',$1::uuid::text,$3)
    ON CONFLICT(id) DO NOTHING RETURNING id`,[key,actor.id,message]);
  if(insert.rows.length){
    const accounts=(await tx.query("SELECT account_id FROM account_roles WHERE role='reviewer'")).rows;
    for(const row of accounts)await notify(tx,row.account_id,'announcement',key,message,'reviewer-announcement:'+key+':'+row.account_id);
  }
  return {id:key};
}
export async function directory(tx,actor){
  admin(actor);
  const users=(await tx.query(`SELECT a.id,a.nickname,p.activity_restricted FROM accounts a JOIN account_roles r ON r.account_id=a.id
    LEFT JOIN reviewer_profiles p ON p.account_id=a.id WHERE r.role='reviewer' ORDER BY a.id`)).rows;
  const rows=[];
  for(const user of users){
    const stats=await reviewerStats(tx,user.id);
    const growth=await refreshGrowth(tx,user.id,stats);
    const applications=(await tx.query(`SELECT a.id,c.title,o.state AS experience_state,r.status AS review_status,x.reason AS exception FROM applications a
      JOIN campaigns c ON c.id=a.campaign_id LEFT JOIN operations o ON o.application_id=a.id LEFT JOIN reviews r ON r.application_id=a.id
      LEFT JOIN reviewer_activity_exceptions x ON x.application_id=a.id WHERE a.reviewer_id=$1 ORDER BY a.created_at DESC`,[user.id])).rows;
    rows.push({...user,stats,rank:growth.rank,applications});
  }
  return rows;
}
export async function updateRestriction(tx,actor,id,b){
  admin(actor);
  await one(tx,"SELECT account_id FROM account_roles WHERE account_id=$1 AND role='reviewer'",[id]);
  const restricted=yes(b.restricted,'restricted'),reason=text(b.reason,'reason',500);
  await tx.query(`INSERT INTO reviewer_profiles(account_id,activity_restricted) VALUES($1,$2)
    ON CONFLICT(account_id) DO UPDATE SET activity_restricted=excluded.activity_restricted`,[id,restricted]);
  await audit(tx,actor.id,null,'reviewer.restriction',id,reason,{restricted});
  return {restricted};
}
export async function updateException(tx,actor,id,b){
  admin(actor);
  const row=await one(tx,'SELECT campaign_id,reviewer_id FROM applications WHERE id=$1',[uuid(id)]);
  const except=yes(b.except,'except'), reason=text(b.reason,'reason',500);
  if(except)await tx.query(`INSERT INTO reviewer_activity_exceptions(application_id,reason,operator_id) VALUES($1,$2,$3)
    ON CONFLICT(application_id) DO UPDATE SET reason=excluded.reason,operator_id=excluded.operator_id,recorded_at=now()`,[id,reason,actor.id]);
  else await tx.query('DELETE FROM reviewer_activity_exceptions WHERE application_id=$1',[id]);
  await audit(tx,actor.id,row.campaign_id,'reviewer.exception',id,reason,{except});
  await refreshGrowth(tx,row.reviewer_id);
  return {except};
}
export async function policy(tx,actor){
  admin(actor);
  return {recommendation:(await one(tx,'SELECT weights FROM reviewer_policy WHERE id=true')).weights,
    levels:(await tx.query('SELECT * FROM reviewer_levels ORDER BY level')).rows,
    achievements:(await tx.query('SELECT * FROM reviewer_achievement_definitions ORDER BY id')).rows};
}
export async function updatePolicy(tx,actor,kind,id,b){
  admin(actor);
  if(kind==='recommendation'){
    const {weights}=await one(tx,'SELECT weights FROM reviewer_policy WHERE id=true FOR UPDATE');
    const rules=Object.fromEntries(Object.keys(weights).map(key=>[key,integer(b[key],key,0,50)]));
    await tx.query('UPDATE reviewer_policy SET weights=$1 WHERE id=true',[rules]);
  }else if(kind==='levels'){
    const level=integer(Number(id),'level',1,5);
    const base=level===1;
    await one(tx,`UPDATE reviewer_levels SET name=$2,benefits=$3,completed=$4,approved=$5,on_time=$6,mission=$7,max_issues=$8
      WHERE level=$1 RETURNING *`,[level,text(b.name,'name',70),text(b.benefits,'benefits',500,false),
      base?0:integer(b.completed,'completed',0,10000),base?0:integer(b.approved,'approved',0,10000),
      base?0:integer(b.on_time,'on_time',0,100),base?0:integer(b.mission,'mission',0,100),base?10000:integer(b.max_issues,'max_issues',0,10000)]);
  }else{
    const metric=choice(b.metric,'metric',['completed','cafe','categories','onTime','channels','months','stickers']);
    await one(tx,`UPDATE reviewer_achievement_definitions SET name=$2,description=$3,image=$4,metric=$5,threshold=$6,active=$7
      WHERE id=$1 RETURNING *`,[id,text(b.name,'name',100),text(b.description,'description',500),https(b.image,'image',true),
      metric,integer(b.threshold,'threshold',1,10000),yes(b.active,'active')]);
  }
  await audit(tx,actor.id,null,'reviewer.policy',kind+'/'+id,'리뷰어 운영 기준 편집');
  return {updated:true};
}
