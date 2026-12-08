import { Link, navigate } from '../router';
import { displayTime } from '../phase02/model';
import { DataState, useBusinessData } from '../business/model';
import { send } from './model';
import { Badge, Choice, ConsoleForm, Disclosure, Input, TextArea, kst } from './ui';

interface Item {kind:string;label:string;target:string;title:string;detail:string|null;since:string|null;link:string;status:string;
 assignee_id:string|null;assignee_name:string|null;priority:string;note:string;flag:string|null;snoozed_until:string|null;version:number;stale:boolean}
interface InboxData {items:Item[];kinds:{kind:string;label:string;count:number}[];view:string;canAssign:boolean}
const views={active:'처리할 작업',mine:'내 작업',unassigned:'미배정',snoozed:'보류',all:'전체'};
const statuses={open:'대기',in_progress:'처리 중',snoozed:'보류'};

function Triage({item,refresh}:{item:Item;refresh:()=>void}){
 const people=useBusinessData<{id:string;nickname:string}[]>('/admin/console/inbox/assignees?kind='+item.kind);
 return <ConsoleForm button="작업 상태 저장" onDone={refresh} run={f=>send('/admin/console/inbox/'+item.kind+'/'+encodeURIComponent(item.target),{
  status:f.get('status'),priority:f.get('priority'),note:f.get('note'),version:item.version,
  assigneeId:f.get('assigneeId')||null,snoozedUntil:f.get('status')==='snoozed'?kst(String(f.get('snoozedUntil'))):undefined},'PATCH')}>
  <div className="ac-fields">
   <Choice label="상태" name="status" options={statuses} value={item.status}/>
   <Choice label="우선순위" name="priority" options={{normal:'보통',high:'높음'}} value={item.priority}/>
   <Choice label="담당자" name="assigneeId" value={item.assignee_id??''}
    options={{'':'미배정',...Object.fromEntries((people.data??[]).map(p=>[p.id,p.nickname]))}}/>
   <Input label="보류 종료 (KST, 보류일 때)" name="snoozedUntil" type="datetime-local"/>
  </div>
  <TextArea label="내부 메모 (리뷰어·사업자에게 보이지 않아요)" name="note" value={item.note}/>
 </ConsoleForm>;
}
export default function Inbox({query,revision,refresh}:{query:URLSearchParams;revision:number;refresh:()=>void}){
 const view=query.get('view')??'active', kind=query.get('kind')??'';
 const params=new URLSearchParams({view,...(kind?{kind}:{})});
 const data=useBusinessData<InboxData>('/admin/console/inbox?'+params,revision);
 const to=(next:Record<string,string>)=>'/admin/inbox?'+new URLSearchParams(Object.fromEntries(Object.entries({view,kind,...next}).filter(([,v])=>v)));
 return <>
  <div className="ac-head"><h1 className="h1">작업함</h1>
   <nav className="ac-seg" aria-label="작업 보기">{Object.entries(views).map(([key,name])=>
    <Link key={key} to={to({view:key})} aria-current={key===view?'true':undefined}>{name}</Link>)}</nav>
  </div>
  <p className="muted">캠페인·리뷰·매장·문의 기록에서 지금 처리할 일을 모았어요. 원래 화면에서 처리를 마치면 목록에서 사라집니다. 승인·반려 같은 결정은 각 화면에서만 할 수 있어요.</p>
  <DataState state={data} retry={refresh}>{d=><>
   <div className="ac-filters">
    <label>작업 종류<select value={kind} onChange={e=>navigate(to({kind:e.target.value}))}>
     <option value="">전체 ({d.kinds.reduce((n,k)=>n+k.count,0)})</option>
     {d.kinds.map(k=><option key={k.kind} value={k.kind}>{k.label} ({k.count})</option>)}
    </select></label>
   </div>
   <section className="ac-panel">
    {d.items.length?<ul className="ac-rows ac-inbox">{d.items.map(item=><li key={item.kind+item.target}>
     <div className="ac-inbox-main">
      <p className="ac-inbox-tags"><Badge tone="info">{item.label}</Badge>
       {item.priority==='high'&&<Badge tone="warn">우선</Badge>}{item.stale&&<Badge tone="bad">오래 대기</Badge>}
       {item.flag&&<Badge tone="warn">자동 표시 · {item.flag}</Badge>}<Badge>{statuses[item.status as keyof typeof statuses]}</Badge></p>
      <p className="ac-inbox-title"><Link to={item.link}>{item.title}</Link></p>
      <p className="ac-note">{item.detail}{item.since?' · '+displayTime(item.since):''}{item.assignee_name?' · 담당 '+item.assignee_name:''}
       {item.snoozed_until?' · '+displayTime(item.snoozed_until)+'까지 보류':''}</p>
      {item.note&&<p className="ac-note">메모: {item.note}</p>}
     </div>
     {d.canAssign&&<Disclosure className="ac-inbox-edit" summary="배정·메모"><Triage item={item} refresh={refresh}/></Disclosure>}
    </li>)}</ul>:<p className="muted">이 보기에서 처리할 작업이 없어요.</p>}
   </section>
  </>}</DataState>
 </>;
}
