
import { useState } from 'react';
import { Link } from '../router';
import { categories, channels, displayTime, kinds, type Activity, type Notice } from '../phase02/model';
import { DataState, percent, useBusinessData } from '../business/model';
import { STICKERS } from '../data/catalog';
import { StickerBook, type BookSlot } from '../components/StickerBook';
import { LedgerList } from '../phase02/Manage';
import { Mascot } from '../art/Mascot';
import Profile, { Avatar } from './Profile';
import Calendar from './Calendar';
import { ActivityDetail, ActivityList } from './Activity';
import { BookmarkPage, Recommendations } from './Discovery';
import { NoticeLink, Notifications, Support } from './Inbox';
import { ReviewerAnalytics } from './Analytics';
import { RewardDetail, RewardShop, Redemptions } from './Rewards';
import { stage, type ReviewerData, type SavedCampaign, type Stats } from './model';

const pages=[['/my','개요'],['/my/experiences','나의 체험단'],['/my/calendar','캘린더'],['/my/bookmarks','찜'],['/my/stickerbook','스티커북'],
 ['/rewards','리워드샵'],['/my/redemptions','교환 내역'],['/my/stats','활동 통계'],['/my/notifications','알림'],['/my/profile','프로필'],['/my/support','고객지원']];
const rules={completed:'완료 활동',approved:'승인 리뷰',mission:'미션 이행률',onTime:'기한 준수율',issues:'미이행 기록 기준'};
const categoryName=(key:string)=>key==='special'?'특별':categories[key as keyof typeof categories]??({home:'홈·인테리어',tech:'테크',kids:'키즈',sports:'스포츠',local:'지역',travel:'여행'}[key]??key);
function Next({data}:{data:ReviewerData}){
 const next=data.growth.next;
 if(!next)return <p>현재 가장 높은 활동 등급이에요.</p>;
 return <p>다음 등급 {next.name} · {Object.entries(next.missing).filter(([,value])=>value>0).map(([key,value])=>
   rules[key as keyof typeof rules]+' '+(Number.isInteger(value)?value:value.toFixed(1))+(key==='mission'||key==='onTime'?'%p':'건')).join(' · ')}</p>;
}
function MetricGroups({stats:s}:{stats:Stats}){
 return <><dl className="rv-summary">{Object.entries({'체험단 신청':s.applications,'선정':s.selected,'활동 완료':s.completed,'미션 이행률':percent(s.missionRate),
   '기한 준수율':percent(s.onTimeRate),'획득 스탬프':s.stamps,'획득 스티커':s.stickers}).map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
  <p>미션 이행률은 유효 제출의 체크 수를 필수 미션 수로 나눈 값이에요. 기한 준수율은 승인 활동 중 첫 제출이 기한 안인 비율이에요.</p>
  <div className="rv-tiles">{([['월별 활동',s.byMonth,(v:string)=>v],['카테고리별',s.byCategory,categoryName],
    ['채널별',s.byChannel,(v:string)=>channels[v as keyof typeof channels]],['체험 방식별',s.byKind,(v:string)=>kinds[v as keyof typeof kinds]]] as const)
    .map(([title,counts,name])=><section className="card p2-panel" key={title}><h2>{title}</h2>
      {Object.keys(counts).length?<ul>{Object.entries(counts).sort(([a],[b])=>b.localeCompare(a)).map(([key,value])=><li key={key}>{name(key)} · {value}건</li>)}</ul>:<p>아직 완료한 활동이 없어요.</p>}
    </section>)}</div>
 </>;
}
function StatsPage({data,query}:{data:ReviewerData;query:URLSearchParams}){
 const {stats:s,growth:g,profile:p}=data;
 return <><h1>활동 통계와 포트폴리오</h1><p>이 화면은 내 활동 기록이에요. 프로필 공개 범위는 <Link to="/my/profile">프로필 설정</Link>에서 바꿀 수 있어요.</p>
   <section className="card p2-panel"><h2>{p.nickname} · LV.{g.rank.level} {g.rank.name}</h2><p>{g.rank.benefits}</p><Next data={data}/>
     <details><summary>등급 기준과 변경 이력</summary><ul>{g.levels.map(l=><li key={l.level}>
       LV.{l.level} {l.name} · 완료 {l.completed}회 · 승인 {l.approved}회 · 미션 {l.mission}% · 기한 준수 {l.on_time}% · 미이행 최대 {l.max_issues}건
     </li>)}</ul>{g.history.length?<ul>{g.history.map(h=><li key={h.id}>{displayTime(h.changed_at)} · LV.{h.old_level} → LV.{h.new_level}</li>)}</ul>:<p>아직 등급 변경 이력이 없어요.</p>}</details>
   </section>
   <MetricGroups stats={s}/>
   <ReviewerAnalytics query={query}/>
   <section className="rv-section"><h2>승인 콘텐츠와 참여 브랜드</h2>{s.completedRows.length?<ul className="rv-list">{s.completedRows.map(c=><li key={c.id}>
     <strong>{c.title}</strong><p>{c.brand} · {categoryName(c.category)} · {kinds[c.kind]} · {channels[c.channel as keyof typeof channels]} · {displayTime(c.date)}</p>
     {c.links.map((url,i)=><a key={i} href={url} target="_blank" rel="noopener noreferrer">콘텐츠 {i+1} 열기 </a>)}
   </li>)}</ul>:<p className="rv-empty">승인된 콘텐츠가 없어요.</p>}</section>
   <section className="rv-section"><h2>활동 업적</h2><div className="rv-tiles">{g.achievements.map(b=><article key={b.id} className="card p2-panel">
     {b.image&&<img className="rv-avatar" src={b.image} alt="" referrerPolicy="no-referrer"/>}
     <span className="rv-pill">{b.awarded_at?'획득 완료':'도전 중'}</span><h3>{b.name}</h3><p>{b.description}</p>
     <p>{b.awarded_at?displayTime(b.awarded_at):b.progress+' / '+b.threshold}</p>
   </article>)}</div></section>
 </>;
}
function Stickers({data}:{data:Activity}){
 const [category,setCategory]=useState(''), [mode,setMode]=useState('all'),[pick,setPick]=useState<BookSlot>();
 const record=new Map(data.stickers.map(x=>[x.sticker_id,x]));
 const groups=[...new Set(STICKERS.map(def=>def.category))];
 const palette=['#FFDCA4','#F9C9CF','#DACAF6','#BCDCCB','#CFE5F6'];
 const now=Date.now();
 const selectedCampaign=pick?record.get(pick.def.id)?.campaign_id:null;
 const selectedApplication=data.applications.find(a=>a.campaign_id===selectedCampaign);
 const sourceLink=selectedApplication?'/my/experiences/'+selectedApplication.id:selectedCampaign?'/experiences/'+selectedCampaign:null;
 const pages=groups.filter(key=>!category||category===key).flatMap((key,i)=>{
   const visible=STICKERS.filter(def=>def.category===key&&(mode==='all'||record.has(def.id)===(mode==='owned')));
   return Array.from({length:Math.ceil(visible.length/6)},(_,page)=>({key:key+page,title:categoryName(key),en:'',color:palette[i%palette.length],
     slots:visible.slice(page*6,page*6+6).map(def=>{const date=record.get(def.id)?.awarded_at;return {def,acquiredAt:date,fresh:!!date&&now-Date.parse(date)<604800000};})}));
 });
 return <><h1>나의 스티커북</h1><p>전체 수집 {record.size}/{STICKERS.length}장 · {percent(record.size/STICKERS.length)}</p>
   <div className="rv-filters"><label>스티커 읽기<select value={mode} onChange={e=>{setMode(e.target.value);setPick(undefined);}}><option value="all">전체 도감</option><option value="owned">획득</option><option value="missing">미획득</option></select></label>
    <label>카테고리<select value={category} onChange={e=>{setCategory(e.target.value);setPick(undefined);}}><option value="">전체</option>
      {groups.map(g=><option key={g} value={g}>{categoryName(g)} · {STICKERS.filter(def=>def.category===g&&record.has(def.id)).length}/{STICKERS.filter(def=>def.category===g).length}</option>)}</select></label></div>
   {pages.length?<StickerBook key={category+mode} pages={pages} onPick={setPick}/>:<p className="rv-empty">선택한 조건의 스티커가 없어요.</p>}
   {pick&&<section className="card p2-panel" aria-live="polite"><h2>{pick.def.name}</h2><p>{pick.def.rule}</p>
     {pick.acquiredAt&&<p>획득일 {displayTime(pick.acquiredAt)} {sourceLink&&<>· <Link to={sourceLink}>관련 체험단</Link></>}</p>}</section>}
 </>;
}
function Dashboard({data,revision,refresh}:{data:ReviewerData;revision:number;refresh:()=>void}){
 const notices=useBusinessData<Notice[]>('/reviewer/inbox',revision);
 const saved=useBusinessData<SavedCampaign[]>('/reviewer/bookmarks',revision);
 const urgent=data.applications.filter(a=>['리뷰 보완 요청','리뷰 작성 대기','선정 완료','체험 예정','체험 진행'].includes(stage(a)));
 return <>
   <header className="rv-profile"><Avatar name={data.profile.nickname} src={data.profile.avatar}/>
    <div><h1>{data.profile.nickname}님의 활동</h1><p>LV.{data.growth.rank.level} {data.growth.rank.name}</p><Next data={data}/></div>
    <Mascot pose="flag" size={76}/></header>
   <div className="rv-tags"><Link to="/my/stamps">스탬프 {data.balance}개</Link><Link to="/my/stickerbook">스티커 {data.stickers.length}장</Link>
     <Link to="/my/stats">완료 체험 {data.stats.completed}건</Link><Link to="/my/redemptions">리워드 교환 내역</Link><Link to="/explore">보물지도</Link></div>
   <section className="card p2-panel"><h2>지금 해야 할 활동</h2>
     {urgent.length?<ul>{urgent.map(a=><li key={a.id}><Link to={'/my/experiences/'+a.id}>{a.title}</Link> · {stage(a)}
        {a.scheduled_at?' · 방문 '+displayTime(a.scheduled_at):a.review_due?' · 리뷰 마감 '+displayTime(a.review_due):''}</li>)}</ul>:<p>지금 할 일이 없어요.</p>}
     <DataState state={notices} retry={refresh}>{rows=><ul>{rows.filter(n=>!n.read_at).slice(0,4).map(n=><li key={n.id}><NoticeLink notice={n}/></li>)}</ul>}</DataState>
     <Link to="/my/notifications">전체 알림</Link> · <Link to="/my/calendar">활동 캘린더</Link>
   </section>
   <section className="rv-section"><h2>나의 체험단</h2><ActivityList rows={data.applications}/></section>
   <Recommendations saved={saved.data?new Set(saved.data.map(x=>x.id)):undefined} revision={revision} refresh={refresh}/>
 </>;
}
export default function Workspace({path,query,revision,refresh}:{path:string;query:URLSearchParams;revision:number;refresh:()=>void}){
 const dashboard=useBusinessData<ReviewerData>('/reviewer/dashboard',revision);
 const id=path.startsWith('/my/experiences/')?path.split('/')[3]:null;
 return <div className="rv-workspace">
   <nav className="rv-nav" aria-label="나의 활동">{pages.map(([url,name])=><Link to={url} key={url} aria-current={path===url||id&&url==='/my/experiences'||url==='/rewards'&&path.startsWith('/rewards/')?'page':undefined}>{name}</Link>)}</nav>
   {id?<ActivityDetail key={id} id={id} revision={revision} refresh={refresh}/>:
   path==='/my/calendar'?<Calendar query={query} revision={revision} refresh={refresh}/>:
   path==='/my/bookmarks'?<BookmarkPage query={query} revision={revision} refresh={refresh}/>:
   path==='/my/support'?<Support query={query} revision={revision} refresh={refresh}/>:
   path==='/rewards'?<RewardShop revision={revision} refresh={refresh}/>:
   path.startsWith('/rewards/')?<RewardDetail id={path.split('/')[2]} revision={revision} refresh={refresh}/>:
   path==='/my/redemptions'?<Redemptions revision={revision} refresh={refresh}/>:
   <DataState state={dashboard} retry={refresh}>{data=>{
     if(path==='/my/profile')return <Profile profile={data.profile} refresh={refresh}/>;
     if(path==='/my/stats')return <StatsPage data={data} query={query}/>;
     if(path==='/my/notifications')return <Notifications query={query} revision={revision} refresh={refresh} profile={data.profile}/>;
     if(path==='/my/stickerbook')return <Stickers data={data}/>;
     if(path==='/my/stamps')return <><h1>스탬프 {data.balance}개</h1><LedgerList rows={data.ledger}/></>;
     if(path==='/my/experiences'||path==='/my/reviews')return <><h1>{path==='/my/reviews'?'나의 리뷰 미션':'나의 체험단'}</h1><ActivityList rows={
       path==='/my/reviews'?data.applications.filter(a=>a.experience_state==='completed'||a.review_status):data.applications} current={query.get('status')??''} listPath={path}/></>;
     return <Dashboard data={data} revision={revision} refresh={refresh}/>;
   }}</DataState>}
 </div>;
}
