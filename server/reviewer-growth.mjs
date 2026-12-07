
import { one, notify } from './records.mjs';

function by(rows,key){
  return Object.fromEntries([...new Set(rows.map(row=>row[key]))].filter(Boolean).map(value=>[value,rows.filter(row=>row[key]===value).length]));
}
export async function reviewerStats(tx,id) {
  const rows=(await tx.query(`SELECT a.id,a.status,a.channel,a.selected_at,c.id AS campaign_id,c.title,c.category,c.kind,c.state,
    c.details->>'brand' AS brand,c.review_due,r.status AS review_status,s.content,o.state AS experience_state,
    coalesce(d.created_at,o.completed_at,o.updated_at) AS completed_at,
    to_char(coalesce(d.created_at,o.completed_at,o.updated_at) AT TIME ZONE 'Asia/Seoul','YYYY-MM') AS month,
    jsonb_array_length(c.details->'mission') AS missions,
    (SELECT min(submitted_at) FROM review_submissions WHERE review_id=r.id) AS first_submission,
    x.application_id IS NOT NULL AS exception,
    EXISTS (SELECT 1 FROM audit_events e WHERE e.campaign_id=c.id AND e.action='campaign.state' AND e.changes->>'to'='cancelled') AS cancelled
    FROM applications a JOIN campaigns c ON c.id=a.campaign_id LEFT JOIN operations o ON o.application_id=a.id
    LEFT JOIN reviews r ON r.application_id=a.id LEFT JOIN review_submissions s ON s.review_id=r.id AND s.revision=r.revision
    LEFT JOIN review_decisions d ON d.review_id=r.id AND d.revision=r.revision
    LEFT JOIN reviewer_activity_exceptions x ON x.application_id=a.id
    WHERE a.reviewer_id=$1 ORDER BY a.created_at DESC`,[id])).rows;
  const fair=rows.filter(row=>!row.cancelled&&row.state!=='cancelled'&&(!row.exception||row.review_status==='approved'));
  const completed=fair.filter(row=>row.review_status==='approved'&&row.experience_state==='completed');
  const onTime=completed.filter(row=>row.first_submission&&Date.parse(row.first_submission)<=Date.parse(row.review_due)).length;
  const sent=fair.filter(row=>row.first_submission);
  const checks=sent.reduce((sum,row)=>sum+(row.content?.missions.length??0),0);
  const possible=sent.reduce((sum,row)=>sum+row.missions,0);
  const totals=await one(tx,`SELECT (SELECT count(*)::int FROM user_stickers WHERE account_id=$1) AS stickers,
    (SELECT coalesce(sum(amount) FILTER(WHERE amount>0 AND review_id IS NOT NULL),0)::int FROM stamp_ledger WHERE account_id=$1) AS stamps`,[id]);
  return {applications:rows.length,selected:rows.filter(row=>row.selected_at).length,completed:completed.length,approved:completed.length,
    issues:fair.filter(row=>row.experience_state==='no_show').length,
    missionRate:possible?checks/possible:null, onTimeRate:completed.length?onTime/completed.length:null,onTime,...totals,
    byCategory:by(completed,'category'),byChannel:by(completed,'channel'),byKind:by(completed,'kind'),byMonth:by(completed,'month'),
    completedRows:completed.map(row=>({id:row.campaign_id,title:row.title,category:row.category,kind:row.kind,channel:row.channel,brand:row.brand,
      date:row.completed_at,month:row.month,links:[row.content.url,...row.content.additional]}))};
}
export async function refreshGrowth(tx,id,stats){
  const metrics=stats??await reviewerStats(tx,id);
  const levels=(await tx.query('SELECT * FROM reviewer_levels ORDER BY level')).rows;
  const previous=await one(tx,`INSERT INTO reviewer_current_level(reviewer_id,level) VALUES($1,1)
    ON CONFLICT(reviewer_id) DO UPDATE SET reviewer_id=excluded.reviewer_id RETURNING level`,[id]);
  const missing=level=>({completed:Math.max(0,level.completed-metrics.completed),approved:Math.max(0,level.approved-metrics.approved),
    mission:Math.max(0,level.mission-(metrics.missionRate??0)*100),onTime:Math.max(0,level.on_time-(metrics.onTimeRate??0)*100),
    issues:Math.max(0,metrics.issues-level.max_issues)});
  let rank=levels[0];
  for(const level of levels.slice(1)){
    if(Object.values(missing(level)).some(Boolean))break;
    rank=level;
  }
  if(previous.level!==rank.level){
    await tx.query('UPDATE reviewer_current_level SET level=$2 WHERE reviewer_id=$1',[id,rank.level]);
    const event=await one(tx,'INSERT INTO reviewer_level_history(reviewer_id,old_level,new_level) VALUES($1,$2,$3) RETURNING id',
      [id,previous.level,rank.level]);
    if(previous.level<rank.level)await notify(tx,id,'level_up','stats',rank.name+' 등급에 도달했어요.','level:'+event.id);
  }
  const achievementMetrics={completed:metrics.completed,cafe:metrics.byCategory.cafe??0,categories:Object.keys(metrics.byCategory).length,
    onTime:metrics.onTime,channels:Object.keys(metrics.byChannel).length,months:Object.keys(metrics.byMonth).length,stickers:metrics.stickers};
  const definitions=(await tx.query('SELECT * FROM reviewer_achievement_definitions WHERE active ORDER BY id')).rows;
  for(const badge of definitions){
    if((achievementMetrics[badge.metric]??0)<badge.threshold)continue;
    const earned=await tx.query('INSERT INTO reviewer_achievements(reviewer_id,achievement_id) VALUES($1,$2) ON CONFLICT DO NOTHING RETURNING *',[id,badge.id]);
    if(earned.rows.length)await notify(tx,id,'achievement','stats',badge.name+' 업적을 달성했어요.','achievement:'+id+':'+badge.id);
  }
  const records=(await tx.query(`SELECT d.*,a.awarded_at FROM reviewer_achievement_definitions d LEFT JOIN reviewer_achievements a
    ON a.achievement_id=d.id AND a.reviewer_id=$1 WHERE d.active OR a.awarded_at IS NOT NULL ORDER BY a.awarded_at DESC NULLS LAST,d.id`,[id])).rows;
  const history=(await tx.query('SELECT * FROM reviewer_level_history WHERE reviewer_id=$1 ORDER BY changed_at DESC,id LIMIT 50',[id])).rows;
  const next=levels.find(l=>l.level===rank.level+1);
  return {rank,next:next?{level:next.level,name:next.name,missing:missing(next)}:null,levels,history,
    achievements:records.map(row=>({...row,progress:achievementMetrics[row.metric]??0}))};
}
