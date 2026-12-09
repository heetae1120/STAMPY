import { useState } from 'react';
import { auditLabel, hasAuditLabel } from './auditLabels';
import { Link, navigate } from '../router';
import { DataState, useBusinessData } from '../business/model';
import { can, send, type ConsoleSession } from './model';
import { Badge, Choice, ConsoleForm, Disclosure, TextArea } from './ui';
import { api, displayTime } from '../phase02/model';
import { ScrollArea } from '../components/system';

interface Role {id:string;name:string;description:string;permissions:string[]}
interface AdminRow {id:string;nickname:string;roles:{role:string;granted_by:string|null;granted_at:string}[]}

export function Permissions({revision,refresh,session}:{revision:number;refresh:()=>void;session:ConsoleSession}){
 const data=useBusinessData<{roles:Role[];admins:AdminRow[];permissions:Record<string,string>}>('/admin/console/admins',revision);
 const manage=can(session,'admin.permission.manage');
 return <>
  <h1 className="h1">관리자 권한</h1>
  <p className="muted">권한은 요청마다 서버에서 다시 확인해요. 자기 계정의 권한은 바꿀 수 없고, 마지막 최고 관리자는 회수할 수 없어요.</p>
  <DataState state={data} retry={refresh}>{d=>{
   const names=Object.fromEntries(d.roles.map(r=>[r.id,r.name]));
   return <>
    <section className="ac-panel"><h2>관리자 계정</h2>
     <ul className="ac-rows ac-inbox">{d.admins.map(a=><li key={a.id}>
      <div className="ac-inbox-main"><p className="ac-inbox-title">{a.nickname}{a.id===session.id?' (나)':''}</p>
       <p className="ac-inbox-tags">{a.roles.length?a.roles.map(r=><Badge key={r.role} tone={r.role==='SUPER_ADMIN'?'info':undefined}>{names[r.role]??r.role}</Badge>)
        :<Badge tone="warn">역할 없음 · 모든 관리 기능 차단</Badge>}</p>
       <p className="ac-note">{a.id}</p></div>
      {manage&&a.id!==session.id&&<Disclosure className="ac-more" summary="역할 변경">
       <ConsoleForm button="역할 변경 저장" onDone={refresh} confirm="관리자 역할을 바꿀까요? 감사 로그에 남아요."
        run={f=>send('/admin/console/admins/'+a.id+'/roles',{action:f.get('action'),roleId:f.get('roleId'),reason:f.get('reason')})}>
        <div className="ac-fields"><Choice label="작업" name="action" options={{grant:'부여',revoke:'회수'}}/>
         <Choice label="역할" name="roleId" options={names}/></div>
        <TextArea label="사유" name="reason" required/>
       </ConsoleForm></Disclosure>}
     </li>)}</ul></section>
    <section className="ac-panel"><h2>역할별 권한</h2>
     {d.roles.map(r=><Disclosure key={r.id} className="ac-more" summary={r.name+' · '+r.description}>
      <ul className="ac-perms">{r.permissions.map(p=><li key={p}><code>{p}</code> {d.permissions[p]}</li>)}</ul></Disclosure>)}
    </section>
   </>;
  }}</DataState>
 </>;
}

interface AuditRow {id:string;actor_id:string|null;actor_name:string|null;action:string;target:string;reason:string;changes:Record<string,unknown>;created_at:string}
function save(file:{filename:string;csv:string}){
 const url=URL.createObjectURL(new Blob([file.csv],{type:'text/csv;charset=utf-8'}));
 const a=document.createElement('a');a.href=url;a.download=file.filename;a.click();URL.revokeObjectURL(url);
}
export function AuditLog({query,revision,session}:{query:URLSearchParams;revision:number;session:ConsoleSession}){
 const keys=['actor','action','target','from','to','before'];
 const params=new URLSearchParams(keys.flatMap(k=>query.get(k)?[[k,query.get(k)!]]:[]));
 const data=useBusinessData<{rows:AuditRow[];next:string|null}>('/admin/console/audit?'+params,revision);
 const [error,setError]=useState('');
 const apply=(f:FormData)=>{
  const next=new URLSearchParams();
  for(const k of ['actor','action','target'])if(f.get(k))next.set(k,String(f.get(k)));
  for(const k of ['from','to'])if(f.get(k))next.set(k,String(f.get(k))+'T00:00:00+09:00');
  navigate('/admin/audit?'+next);
 };
 const day=(v:string|null)=>v?v.slice(0,10):'';
 return <>
  <h1 className="h1">감사 로그</h1>
  <p className="muted">운영 변경 기록이에요. 기록은 데이터베이스에서 수정·삭제가 막혀 있어요.</p>
  <form className="ac-filters ac-panel" onSubmit={e=>{e.preventDefault();apply(new FormData(e.currentTarget));}}>
   <label>처리자 ID<input name="actor" defaultValue={query.get('actor')??''}/></label>
   <label>작업 (앞부분 일치)<input name="action" defaultValue={query.get('action')??''} placeholder="예: reward."/></label>
   <label>대상<input name="target" defaultValue={query.get('target')??''}/></label>
   <label>시작일<input name="from" type="date" defaultValue={day(query.get('from'))}/></label>
   <label>종료일(포함 안 함)<input name="to" type="date" defaultValue={day(query.get('to'))}/></label>
   <button className="btn btn-sm btn-primary">조회</button>
   {can(session,'audit.export')&&<button type="button" className="btn btn-sm" onClick={async()=>{
    setError('');
    const p=new URLSearchParams(params);p.delete('before');
    try{save(await api<{filename:string;csv:string}>('/admin/console/audit/export?'+p));}catch(err){setError(err instanceof Error?err.message:'내보내지 못했어요.');}
   }}>CSV 내보내기</button>}
  </form>
  {error&&<p role="alert" className="error">{error}</p>}
  <DataState state={data}>{d=><section className="ac-panel">
   {d.rows.length?<ScrollArea className="ac-table-wrap"><table className="ac-table"><thead><tr><th>일시</th><th>처리자</th><th>작업</th><th>대상</th><th>사유·변경</th></tr></thead>
    <tbody>{d.rows.map(r=><tr key={r.id}><td>{displayTime(r.created_at)}</td><td>{r.actor_name??r.actor_id??'시스템'}</td><td>{hasAuditLabel(r.action)?<>{auditLabel(r.action)}<br/><code className="ac-code">{r.action}</code></>:<code>{r.action}</code>}</td>
     <td className="ac-break">{r.target}</td><td className="ac-break">{r.reason}{Object.keys(r.changes??{}).length?' · '+JSON.stringify(r.changes):''}</td></tr>)}</tbody>
   </table></ScrollArea>:<p className="muted">조건에 맞는 기록이 없어요.</p>}
   {d.next&&<p><Link className="link" to={'/admin/audit?'+new URLSearchParams({...Object.fromEntries(params),before:d.next})}>이전 기록 더 보기</Link></p>}
  </section>}</DataState>
 </>;
}
