
import AdminBusiness from '../business/AdminBusiness';
import {useEffect,useState} from 'react';
import {Link,useLocation} from '../router';
import {STICKERS} from '../data/catalog';
import {StickerBook} from '../components/StickerBook';
import {ActionForm,Area,LocalNav,ReviewForm} from './forms';
import {CampaignDetails,CampaignFilters,CampaignResults} from './Browse';
import {AdminOverview,LedgerList,ManagerDetail,ManagerList} from './Manage';
import {api,displayTime,label,LocalError,type Activity,type Actor,type Campaign,type Notice,type Overview,type Meta,type Management,type Report} from './model';

function useRemote<T>(url:string,revision:number) {
 const [state,setState]=useState<{key:string;data?:T;error?:Error}>({key:''});
 useEffect(()=>{
   if(!url)return;
   const controller=new AbortController();
   api<T>(url,undefined,'GET',controller.signal).then(data=>setState({key:url,data}),error=>{
    if(!controller.signal.aborted)setState({key:url,error});
   });
   return ()=>controller.abort();
 },[url,revision]);
 return state.key===url?state:{key:url};
}
function ErrorMessage({error}:{error?:Error}){
 return error?<p role="alert">{error instanceof LocalError?error.message:'개발 서버와 연결할 수 없어요.'}</p>:null;
}
function StickerCollection({activity}:{activity:Activity}){
 const [note,setNote]=useState('');
 const pages=Array.from({length:Math.ceil(STICKERS.length/6)},(_,i)=>({
   key:String(i),title:'나의 스티커 '+(i+1),en:'Sticker Collection',color:'#FFAE98',
   slots:STICKERS.slice(i*6,i*6+6).map(def=>({def,acquiredAt:activity.stickers.find(s=>s.sticker_id===def.id)?.awarded_at})),
 }));
 return <section><h2>스티커북</h2><StickerBook pages={pages} onPick={slot=>setNote(slot.acquiredAt?slot.def.name+' · '+displayTime(slot.acquiredAt):slot.def.rule)}/><p role="status">{note}</p></section>;
}
function MyActivity({data,notifications,path,change}:{data:Activity;notifications:Notice[];path:string;change:(path:string,b:unknown)=>Promise<unknown>}){
 if(path==='/my/stickerbook')return <StickerCollection activity={data}/>;
 if(path==='/my/stamps')return <><h1>스탬프 {data.balance}개</h1><LedgerList rows={data.ledger}/></>;
 return <>
  <h1 className="h1">나의 체험 활동</h1><p><Link to="/my/stamps">스탬프 {data.balance}개</Link> · <Link to="/my/stickerbook">스티커 {data.stickers.length}장</Link></p>
  <h2>알림</h2>
  {notifications.length===0&&<p>아직 알림이 없어요.</p>}
  <ul className="p2-log">{notifications.map(n=><li key={n.id}>
   <span>{n.message} · {displayTime(n.created_at)}</span> {n.read_at?<small>읽음</small>:
    <ActionForm button="읽음 처리" run={()=>change('/me/notifications/'+n.id+'/read',{})}>{null}</ActionForm>}
  </li>)}</ul>
  <h2>신청과 리뷰</h2>
  {data.applications.length===0&&<p>신청한 체험단이 없어요.</p>}
  {data.applications.map(a=><details key={a.id} className="card p2-panel">
    <summary>{a.title} · {label(a.status)}</summary>
    <p>{label(a.campaign_state??'')} {a.experience_state?' · '+label(a.experience_state):''}</p>
    {a.scheduled_at&&<p>방문 일정 {displayTime(a.scheduled_at)}</p>}
    {a.tracking&&<p>송장 {a.tracking}</p>}
    {a.review_due&&<p>리뷰 마감 {displayTime(a.review_due)}</p>}
    {a.review_status&&<p>리뷰 {label(a.review_status)} {a.review_reason?'· '+a.review_reason:''}</p>}
    {['applied','reserve'].includes(a.status)&&['open','closed','selecting'].includes(a.campaign_state??'')&&
     <ActionForm button="신청 취소" run={()=>change('/me/applications/'+a.id+'/cancel',{})}>{null}</ActionForm>}
    {a.campaign_state==='experiencing'&&a.kind==='visit'&&['pending','scheduled'].includes(a.experience_state??'')&&
     <ActionForm button="일정 변경 요청" run={f=>change('/me/applications/'+a.id+'/experience',{action:'request_schedule',reason:f.get('reason')})}>
       <Area label="방문 일정 변경 사유" name="reason" required/>
     </ActionForm>}
    {a.campaign_state==='experiencing'&&a.kind==='delivery'&&a.experience_state==='shipped'&&
     <ActionForm button="상품 수령 확인" run={()=>change('/me/applications/'+a.id+'/experience',{action:'received',reason:'리뷰어 수령 확인'})}>{null}</ActionForm>}
    {a.experience_state==='completed'&&['experiencing','reviewing'].includes(a.campaign_state??'')&&(!a.review_status||a.review_status==='changes')&&
     <ReviewForm a={a} save={b=>change('/me/applications/'+a.id+'/review',b)}/>}
  </details>)}
 </>;
}

export default function Operations(){
 const {path,query}=useLocation();
 const [rev,setRev]=useState(0);
 const refresh=()=>setRev(n=>n+1);
 const identity=useRemote<Actor>('/me',rev);
 const actor=identity.data;
 const browse=path==='/experiences', detail=path.startsWith('/experiences/');
 const admin=path==='/admin'&&actor?.role==='admin';
 const my=path.startsWith('/my')&&actor?.role==='reviewer';
 const id=query.get('campaign');
 const filters=new URLSearchParams(query);filters.delete('view');
 if(query.get('view')==='map')filters.set('kind','visit');
 const selectors=new URLSearchParams(query);selectors.delete('campaign');
 const campaigns=useRemote<Campaign[]>(browse?'/campaigns?'+filters:'',rev);
 const campaign=useRemote<Campaign>(detail?'/campaigns/'+path.split('/').pop():'',rev);
 const accounts=useRemote<Actor[]>(path==='/campaign-ops'||path==='/login'?'/dev/identities':'',rev);
 const meta=useRemote<Meta>(admin?'/meta':'',rev);
 const manage=useRemote<Campaign[]>(admin&&!id?'/manage/campaigns':'',rev);
 const managed=useRemote<Management>(admin&&id?'/business/campaigns/'+id+'?'+selectors:'',rev);
 const result=useRemote<Report>(admin&&id?'/manage/campaigns/'+id+'/report':'',rev);
 const overview=useRemote<Overview>(admin&&!id&&actor?.role==='admin'?'/admin/overview':'',rev);
 const activity=useRemote<Activity>(my?'/me/activity':'',rev);
 const notices=useRemote<Notice[]>(my?'/me/notifications':'',rev);
 const change=async(url:string,body:unknown,method?:string)=>{await api(url,body,method);refresh();};
 const error=[campaigns,campaign,accounts,meta,manage,managed,result,overview,activity,notices].find(resource=>resource.error)?.error;
 return <div className="wrap p2">
   <p className="notice">Phase 02 개발 환경 · 가상 체험과 가상 개인정보만 사용하세요.</p>
   <LocalNav actor={actor}/>
   <ErrorMessage error={error}/>
   {accounts.key&&accounts.data&&<section><h1 className="h1">개발 계정 선택</h1>
    {actor&&<p>현재 계정: {actor.nickname}</p>}
    <div className="p2-grid">{accounts.data.map(account=><div className="card p2-panel" key={account.id}>
      <h2>{account.nickname}</h2><p>{{reviewer:'리뷰어',admin:'운영자',business:'사업자'}[account.role]}</p>
      <ActionForm button={account.nickname+' 선택'} run={()=>change('/dev/session',{id:account.id})}>{null}</ActionForm>
    </div>)}</div>
    {actor&&<ActionForm button="개발 계정 종료" run={()=>change('/dev/logout',{})}>{null}</ActionForm>}
   </section>}
   {browse&&<section><h1 className="h1">체험단 모집</h1><CampaignFilters query={query} key={query.toString()}/>
    {campaigns.data?<CampaignResults rows={campaigns.data} map={query.get('view')==='map'} query={query}/>:!error&&<p role="status">체험단을 불러오는 중…</p>}
   </section>}
   {detail&&(campaign.data?<CampaignDetails c={campaign.data} actor={actor} reload={refresh}/>:!error&&<p role="status">상세 내용을 불러오는 중…</p>)}
   {admin&&meta.data&&(!id?<section>
     <h1 className="h1">{actor.role==='admin'?'운영자 대시보드':'사업자 체험단'}</h1>
     <AdminBusiness revision={rev} refresh={refresh}/>
     {overview.data&&<AdminOverview overview={overview.data} change={change}/>}
     {manage.data&&<ManagerList rows={manage.data} actor={actor} meta={meta.data} change={change}/>}
   </section>:managed.data&&<ManagerDetail key={id} data={managed.data} report={result.data} actor={actor} meta={meta.data} change={change} query={query}/>)}
   {my&&activity.data&&<MyActivity data={activity.data} notifications={notices.data??[]} path={path} change={change}/>}
   {(path==='/admin'&&!admin||path.startsWith('/my')&&!my)&&identity.error&&<p><Link to="/campaign-ops">역할에 맞는 개발 계정을 선택해 주세요</Link></p>}
   {actor&&(path==='/admin'&&!admin||path.startsWith('/my')&&!my)&&<p><Link to="/campaign-ops">이 화면에 접근할 수 있는 개발 계정 선택</Link></p>}
 </div>;
}
