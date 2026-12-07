
import {randomUUID} from 'node:crypto';
import {requireThat} from './validation.mjs';
export async function one(tx,sql,params=[]) {
  const row=(await tx.query(sql,params)).rows[0];
  requireThat(row,'항목을 찾을 수 없어요.',404,'NOT_FOUND');
  return row;
}
export async function audit(tx,actor,campaign,action,target,reason,changes={}) {
  await tx.query(`INSERT INTO audit_events(id,actor_id,campaign_id,action,target,reason,changes)
    VALUES($1,$2,$3,$4,$5,$6,$7)`,[randomUUID(),actor,campaign,action,target,reason,JSON.stringify(changes)]);
}
export async function notify(tx,account,kind,subject,message,key=null) {
  await tx.query(`INSERT INTO notifications(id,account_id,kind,subject,message,dedupe_key)
    VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(dedupe_key) DO NOTHING`,[randomUUID(),account,kind,subject,message,key]);
}
