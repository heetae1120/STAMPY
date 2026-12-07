
import AdminBusiness from '../business/AdminBusiness';
import {useEffect,useState} from 'react';
import {Link,useLocation} from '../router';
import ReviewerWorkspace from '../reviewer/Workspace';
import AdminReviewer from '../reviewer/AdminReviewer';
import {Recommendations} from '../reviewer/Discovery';
import {type SavedCampaign} from '../reviewer/model';
import {ActionForm,LocalNav} from './forms';
import {CampaignDetails,CampaignFilters,CampaignResults} from './Browse';
import {AdminOverview,ManagerDetail,ManagerList} from './Manage';
import {api,LocalError,type Actor,type Campaign,type Overview,type Meta,type Management,type Report} from './model';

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
 const recommended=query.get('view')==='recommended'&&actor?.role==='reviewer';
 if(query.get('view')==='map')filters.set('kind','visit');
 const selectors=new URLSearchParams(query);selectors.delete('campaign');
 const campaigns=useRemote<Campaign[]>(browse&&!recommended?'/campaigns?'+filters:'',rev);
 const campaign=useRemote<Campaign>(detail?'/campaigns/'+path.split('/').pop():'',rev);
 const accounts=useRemote<Actor[]>(path==='/campaign-ops'||path==='/login'?'/dev/identities':'',rev);
 const meta=useRemote<Meta>(admin?'/meta':'',rev);
 const manage=useRemote<Campaign[]>(admin&&!id?'/manage/campaigns':'',rev);
 const managed=useRemote<Management>(admin&&id?'/business/campaigns/'+id+'?'+selectors:'',rev);
 const result=useRemote<Report>(admin&&id?'/manage/campaigns/'+id+'/report':'',rev);
 const overview=useRemote<Overview>(admin&&!id&&actor?.role==='admin'?'/admin/overview':'',rev);
 const saved=useRemote<SavedCampaign[]>(actor?.role==='reviewer'&&(browse||detail)?'/reviewer/bookmarks':'',rev);
 const bookmarks=actor?.role==='reviewer'?new Set(saved.data?.map(item=>item.id)):undefined;
 const change=async(url:string,body:unknown,method?:string)=>{await api(url,body,method);refresh();};
 const error=[campaigns,campaign,accounts,meta,manage,managed,result,overview,saved].find(resource=>resource.error)?.error;
 return <div className="wrap p2">
   <p className="notice">STAMPY 개발 환경 · 가상 체험과 가상 개인정보만 사용하세요.</p>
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
   {browse&&<section><h1 className="h1">체험단 모집</h1>{query.get('view')==='recommended'&&!recommended&&<p><Link to="/campaign-ops">맞춤 추천을 보려면 리뷰어 개발 계정을 선택하세요.</Link></p>}<CampaignFilters query={query} key={query.toString()}/>
    {recommended?<Recommendations query={filters} saved={bookmarks??new Set()} refresh={refresh} revision={rev}/>:
     campaigns.data?<CampaignResults rows={campaigns.data} map={query.get('view')==='map'} query={query} bookmarks={bookmarks} refresh={refresh}/>:!error&&<p role="status">체험단을 불러오는 중…</p>}
   </section>}
   {detail&&(campaign.data?<CampaignDetails c={campaign.data} actor={actor} reload={refresh} bookmarked={bookmarks?.has(campaign.data.id)}/>:!error&&<p role="status">상세 내용을 불러오는 중…</p>)}
   {admin&&meta.data&&(!id?<section>
     <h1 className="h1">{actor.role==='admin'?'운영자 대시보드':'사업자 체험단'}</h1>
     <AdminBusiness revision={rev} refresh={refresh}/>
     <AdminReviewer revision={rev} refresh={refresh}/>
     {overview.data&&<AdminOverview overview={overview.data} change={change}/>}
     {manage.data&&<ManagerList rows={manage.data} actor={actor} meta={meta.data} change={change}/>}
   </section>:managed.data&&<ManagerDetail key={id} data={managed.data} report={result.data} actor={actor} meta={meta.data} change={change} query={query}/>)}
   {my&&<ReviewerWorkspace path={path} query={query} revision={rev} refresh={refresh}/>}
   {(path==='/admin'&&!admin||path.startsWith('/my')&&!my)&&identity.error&&<p><Link to="/campaign-ops">역할에 맞는 개발 계정을 선택해 주세요</Link></p>}
   {actor&&(path==='/admin'&&!admin||path.startsWith('/my')&&!my)&&<p><Link to="/campaign-ops">이 화면에 접근할 수 있는 개발 계정 선택</Link></p>}
 </div>;
}
