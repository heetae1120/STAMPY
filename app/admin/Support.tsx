import { Link } from '../router';
import { displayTime } from '../phase02/model';
import { DataState, useBusinessData, inquiryStates } from '../business/model';
import { caseStates } from '../reviewer/model';
import { can, send, type ConsoleSession } from './model';
import { Badge, Choice, ConsoleForm, Disclosure, TextArea } from './ui';

interface Ticket {kind:'reviewer_case'|'business_inquiry';id:string;subject:string;topic:string;state:string;created_at:string;requester:string;campaign_title:string|null;open:boolean;notes:number}
interface TicketDetail {kind:string;record:{id:string;subject:string;message:string;state:string;created_at:string;requester:string;contact?:{name:string;email:string}|null};
 replies:{message:string;created_at:string;from_requester:boolean}[];notes:{id:string;message:string;created_at:string;author:string}[];disputes:{id:string;kind:string;state:string;summary:string}[]}
interface Dispute {id:string;kind:string;summary:string;state:string;campaign_title:string|null;assignee_name:string|null;resolution:string|null;version:number;created_at:string;events:number}
interface DisputeDetail {dispute:Dispute;events:{kind:string;message:string;created_at:string;actor:string;changes:Record<string,unknown>}[]}
const disputeKinds={no_show:'미방문',shipping:'배송',content:'콘텐츠',conduct:'이용 태도',reward:'리워드',other:'기타'};
const disputeStates:Record<string,string>={open:'접수',investigating:'조사 중',resolved:'종결',dismissed:'기각'};
const ticketKinds={reviewer_case:'리뷰어 문의',business_inquiry:'사업자 문의'};

function TicketView({kind,id,revision,refresh,session}:{kind:string;id:string;revision:number;refresh:()=>void;session:ConsoleSession}){
 const data=useBusinessData<TicketDetail>('/admin/console/support/'+kind+'/'+id,revision);
 const reviewer=kind==='reviewer_case';
 return <DataState state={data} retry={refresh}>{t=><section className="ac-panel">
  <h2>{t.record.subject}</h2>
  <p className="ac-note">{ticketKinds[kind as keyof typeof ticketKinds]} · {t.record.requester} · {displayTime(t.record.created_at)} · {reviewer?caseStates[t.record.state as keyof typeof caseStates]:inquiryStates[t.record.state as keyof typeof inquiryStates]}
   {t.record.contact?' · '+t.record.contact.name+' · '+t.record.contact.email:''}</p>
  <p>{t.record.message}</p>
  {t.replies.length>0&&<><h3>주고받은 답변</h3><ul className="ac-rows">{t.replies.map((r,i)=><li key={i}><span>{r.message}</span>
   <span className="ac-note">{r.from_requester?'요청자':'운영자'} · {displayTime(r.created_at)}</span></li>)}</ul></>}
  {can(session,'support.reply')&&<ConsoleForm primary button="답변·상태 저장" onDone={refresh}
   run={f=>send(reviewer?'/admin/reviewer-support/'+id+'/reply':'/admin/business-inquiries/'+id+'/reply',{state:f.get('state'),message:f.get('message')})}>
   <div className="ac-fields"><Choice label="처리 상태" name="state" options={reviewer?caseStates:inquiryStates} value={t.record.state}/></div>
   <TextArea label="요청자에게 보낼 답변" name="message"/>
  </ConsoleForm>}
  <h3>내부 메모</h3>
  <p className="ac-note">운영자끼리만 봐요. 한번 남긴 메모는 고칠 수 없어요.</p>
  {t.notes.length?<ul className="ac-rows">{t.notes.map(n=><li key={n.id}><span>{n.message}</span><span className="ac-note">{n.author} · {displayTime(n.created_at)}</span></li>)}</ul>:<p className="ac-note">메모가 없어요.</p>}
  {can(session,'support.reply')&&<Disclosure className="ac-more" summary="메모 추가"><ConsoleForm button="메모 저장" onDone={refresh}
   run={f=>send('/admin/console/support/'+kind+'/'+id+'/notes',{message:f.get('message')})}><TextArea label="메모" name="message" required/></ConsoleForm></Disclosure>}
  {t.disputes.length>0&&<><h3>연결된 분쟁</h3><ul className="ac-rows">{t.disputes.map(d=><li key={d.id}>
   <Link className="link" to={'/admin/support?dispute='+d.id}>{d.summary}</Link><Badge>{disputeStates[d.state]}</Badge></li>)}</ul></>}
  {can(session,'dispute.manage')&&<Disclosure className="ac-more" summary="분쟁으로 접수">
   <ConsoleForm idempotent button="분쟁 접수" onDone={refresh} run={f=>send('/admin/console/disputes',{kind:f.get('kind'),summary:f.get('summary'),
    idempotencyKey:String(f.get('key')),...(reviewer?{reviewerCaseId:id}:{inquiryId:id})})}>
    <p className="ac-note">분쟁 접수만으로 제재·스탬프 회수·리뷰 결정은 일어나지 않아요.</p>
    <div className="ac-fields"><Choice label="유형" name="kind" options={disputeKinds}/></div>
    <TextArea label="쟁점 요약" name="summary" required/>
   </ConsoleForm></Disclosure>}
 </section>}</DataState>;
}
function DisputeView({id,revision,refresh,session}:{id:string;revision:number;refresh:()=>void;session:ConsoleSession}){
 const data=useBusinessData<DisputeDetail>('/admin/console/disputes/'+id,revision);
 return <DataState state={data} retry={refresh}>{({dispute:d,events})=>{
  const active=['open','investigating'].includes(d.state);
  const closing=can(session,'dispute.resolve');
  const states:Record<string,string>={...(d.state==='open'?{investigating:'조사 시작'}:{}),...(closing?{resolved:'종결',dismissed:'기각'}:{})};
  return <section className="ac-panel">
   <h2>{d.summary}</h2>
   <p className="ac-note">{disputeKinds[d.kind as keyof typeof disputeKinds]} · {disputeStates[d.state]}{d.campaign_title?' · '+d.campaign_title:''}{d.assignee_name?' · 담당 '+d.assignee_name:''}</p>
   {d.resolution&&<p>결과: {d.resolution}</p>}
   <ul className="ac-rows">{events.map((e,i)=><li key={i}><span>{e.kind==='state'?(disputeStates[String(e.changes.to)]??'')+' · ':''}{e.message}</span>
    <span className="ac-note">{e.actor} · {displayTime(e.created_at)}</span></li>)}</ul>
   {active&&can(session,'dispute.manage')&&<ConsoleForm button="기록 추가" onDone={refresh} confirm="분쟁 기록을 추가할까요? 종결·기각은 되돌릴 수 없어요."
    run={f=>send('/admin/console/disputes/'+id+'/events',{type:f.get('state')?'state':'note',state:f.get('state')||undefined,message:f.get('message'),version:d.version})}>
    <div className="ac-fields"><Choice label="상태 변경" name="state" options={{'':'변경 없음 (메모만)',...states}}/></div>
    <TextArea label={closing?'메모 · 종결 시 결과와 사유 (10자 이상)':'메모'} name="message" required/>
    {!closing&&<p className="ac-note">종결·기각은 분쟁 종결 권한이 있는 담당자만 할 수 있어요.</p>}
   </ConsoleForm>}
  </section>;
 }}</DataState>;
}
export default function Support({query,revision,refresh,session}:{query:URLSearchParams;revision:number;refresh:()=>void;session:ConsoleSession}){
 const state=query.get('state')??'open', dstate=query.get('dstate')??'active';
 const ticket=query.get('case'), dispute=query.get('dispute');
 const tickets=useBusinessData<Ticket[]>(can(session,'support.read')?'/admin/console/support?state='+state:'',revision);
 const disputes=useBusinessData<Dispute[]>(can(session,'dispute.read')?'/admin/console/disputes?state='+dstate:'',revision);
 const link=(next:Record<string,string>)=>'/admin/support?'+new URLSearchParams(Object.fromEntries(Object.entries({state,dstate,...next}).filter(([,v])=>v)));
 const [kind,id]=(ticket??'').includes(':')?ticket!.split(':'):['reviewer_case',ticket??''];
 return <>
  <h1 className="h1">고객지원·분쟁</h1>
  <div className="ac-split">
   <div>
    {can(session,'support.read')&&<section className="ac-panel"><div className="ac-head"><h2>문의</h2>
     <nav className="ac-seg" aria-label="문의 상태">{Object.entries({open:'처리 중',closed:'완료',all:'전체'}).map(([k,n])=>
      <Link key={k} to={link({state:k})} aria-current={k===state?'true':undefined}>{n}</Link>)}</nav></div>
     <DataState state={tickets} retry={refresh}>{rows=>rows.length?<ul className="ac-rows">{rows.map(t=><li key={t.kind+t.id}>
      <Link className="link" to={link({case:t.kind+':'+t.id})}>{t.subject}</Link>
      <span className="ac-note">{ticketKinds[t.kind]} · {t.requester}{t.notes?' · 메모 '+t.notes:''} · {displayTime(t.created_at)}</span></li>)}</ul>
      :<p className="muted">해당 문의가 없어요.</p>}</DataState>
    </section>}
    {can(session,'dispute.read')&&<section className="ac-panel"><div className="ac-head"><h2>분쟁</h2>
     <nav className="ac-seg" aria-label="분쟁 상태">{Object.entries({active:'진행 중',closed:'종결',all:'전체'}).map(([k,n])=>
      <Link key={k} to={link({dstate:k})} aria-current={k===dstate?'true':undefined}>{n}</Link>)}</nav></div>
     <DataState state={disputes} retry={refresh}>{rows=>rows.length?<ul className="ac-rows">{rows.map(d=><li key={d.id}>
      <Link className="link" to={link({dispute:d.id})}>{d.summary}</Link>
      <span className="ac-note">{disputeKinds[d.kind as keyof typeof disputeKinds]} · {disputeStates[d.state]} · {displayTime(d.created_at)}</span></li>)}</ul>
      :<p className="muted">해당 분쟁이 없어요.</p>}</DataState>
    </section>}
   </div>
   <div>
    {dispute?<DisputeView id={dispute} revision={revision} refresh={refresh} session={session}/>
     :ticket?<TicketView kind={kind} id={id} revision={revision} refresh={refresh} session={session}/>
     :<p className="muted">왼쪽에서 문의나 분쟁을 고르세요.</p>}
   </div>
  </div>
 </>;
}
