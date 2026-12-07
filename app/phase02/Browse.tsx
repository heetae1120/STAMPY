
import { BookmarkButton } from '../reviewer/Discovery';
import { useMemo,useState } from 'react';
import { Link,useLocation,navigate } from '../router';
import { Sticker } from '../art/Sticker';
import { STICKERS } from '../data/catalog';
import { NaverExperienceMap } from '../components/map/NaverExperienceMap';
import type { MapItem } from '../api/demo';
import { ActionForm,Area,Field,Select } from './forms';
import { api, label, channels, kinds, categories, timing, timeKeys, displayTime, type Actor,type Campaign,type ChannelKey } from './model';

export function CampaignDetails({c,actor,reload,bookmarked}:{c:Campaign;actor?:Actor;reload:()=>void;bookmarked?:boolean}){
 const d=c.details, visit=d.visit, delivery=d.delivery;
 const sticker=STICKERS.find(s=>s.id===c.sticker_id);
 return <article className="p2-detail">
  <Link to="/experiences">← 체험단 목록</Link>
  <header><p className="eyebrow">{d.brand} · {kinds[c.kind]}</p><h1 className="h1">{c.title}</h1>
   <p>{label(c.state)} · 신청 {c.applicants??0}명 / 모집 {c.quota}명{c.application?' · '+label(c.application.status):''}</p></header>
  {bookmarked!==undefined&&<BookmarkButton key={c.id} id={c.id} saved={bookmarked} reload={reload}/>}
  {d.image&&<img className="p2-image" src={d.image} alt={c.title} referrerPolicy="no-referrer"/>}
  <div className="p2-grid">
    <section className="card p2-panel"><h2>제공 상품과 혜택</h2><p>{d.offer}</p><p>{d.benefit}</p>
    <p>스탬프 {c.stamps}개 {sticker&&<>· {sticker.name} <Sticker art={sticker.art} size={32}/></>}</p></section>
    <section className="card p2-panel"><h2>진행 일정</h2><dl className="p2-facts">{timeKeys.map(k=><div key={k}><dt>{timing[k]}</dt><dd>{displayTime(c[k])}</dd></div>)}</dl></section>
    {visit&&<section className="card p2-panel"><h2>방문 안내</h2><p>{d.venue} · {visit.address}</p>
    <p>{visit.hours} · {visit.reservation?'예약 필요':'예약 불필요'} · 동반 {visit.companions}명까지</p>
    <p>제외 요일 {visit.excludedDays.map(i=>'일월화수목금토'[i]).join(', ')||'없음'}</p>
    <p>{visit.menu} · 추가 비용 {visit.extraCost}</p>{visit.naverUrl&&<a href={visit.naverUrl} target="_blank" rel="noreferrer">네이버 지도 열기</a>}</section>}
    {delivery&&<section className="card p2-panel"><h2>배송 안내</h2><p>{delivery.method} · 예정 {displayTime(delivery.expectedAt)}</p><p>배송비 부담 {delivery.feePayer==='brand'?'브랜드':'리뷰어'}</p><p>{delivery.options.join(' · ')}</p></section>}
    <section className="card p2-panel"><h2>리뷰 미션</h2><ul>{d.mission.map(m=><li key={m}>{m}</li>)}</ul>
      <p>채널 {c.channels.map(x=>channels[x]).join(' · ')}</p>{d.keywords.length>0&&<p>필수 키워드 {d.keywords.join(' · ')}</p>}</section>
    <section className="card p2-panel"><h2>신청 전 확인</h2><ul>{[...d.eligibility,...d.conditions,...d.notices].map((s,i)=><li key={i}>{s}</li>)}</ul></section>
  </div>
  <div className="p2-grid">{d.gallery.map(src=><img className="p2-image" key={src} src={src} alt={c.title+' 상세'} referrerPolicy="no-referrer"/>)}</div>
  {c.state==='open'&&!c.application&&<div className="p2-apply"><button type="button" className="btn btn-primary" onClick={()=>document.getElementById('application-form')?.scrollIntoView()}>체험단 신청하기</button></div>}
  {c.application?<Link className="btn" to="/my">내 신청 확인</Link>:c.state==='open'&&<section id="application-form" className="card p2-panel">
   <h2>체험단 신청</h2>
   {actor?.role==='reviewer'?<ActionForm button="신청 제출" onDone={reload} run={f=>api('/campaigns/'+c.id+'/applications',{...Object.fromEntries(f),agree:f.has('agree')})}>
    <Select label="콘텐츠 채널" name="channel" options={Object.fromEntries(c.channels.map(k=>[k,channels[k]]))}/>
    <Field label="채널 HTTPS 주소" name="channelUrl" type="url" required/>
    <Area label="신청 메시지" name="message" required/><Area label="콘텐츠 제작 계획" name="plan" required/>
    {c.kind==='visit'&&<Field label="방문 가능 일정" name="availability" required/>}
    <label><input type="checkbox" name="agree" required/> 신청 조건과 운영 안내를 확인했어요</label>
   </ActionForm>:<Link to="/campaign-ops">신청에 사용할 개발 리뷰어를 선택해 주세요</Link>}
  </section>}
 </article>;
}

export function CampaignFilters({query}:{query:URLSearchParams}){
 const {path}=useLocation();
 const [geoError,setGeoError]=useState('');
 const update=(params:URLSearchParams)=>navigate(path+(params.size?'?'+params:''),{keepScroll:true});
 const shortcuts=[['전체',''],['맞춤 추천','view=recommended'],['내 주변','view=map&sort=distance'],['오늘 마감','window=today'],['마감 임박','window=soon'],['신규 등록','window=new'],['모집 예정','state=scheduled'],['신규 참여 가능','eligibility=newcomer']];
 return <><div className="rv-explore-links rv-tags">{shortcuts.map(([name,params])=><Link className="btn btn-sm" key={name} to={path+(params?'?'+params:'')}>{name}</Link>)}</div><form className="form p2-filters" onSubmit={e=>{
   e.preventDefault();const f=new FormData(e.currentTarget);const next=new URLSearchParams();
   for(const [k,v] of f)if(String(v).trim())next.set(k,String(v).trim());
   if(query.get('view'))next.set('view',query.get('view')!);
   for(const k of ['lat','lng'])if(query.has(k))next.set(k,query.get(k)!);
   update(next);
 }}>
  <Field label="검색" name="q" value={query.get('q')??''}/>
  <Select label="체험 방식" name="kind" options={{'':'전체',...kinds}} value={query.get('kind')??''}/>
  <Select label="채널" name="channel" options={{'':'전체',...channels}} value={query.get('channel')??''}/>
  <Select label="카테고리" name="category" options={{'':'전체',...categories}} value={query.get('category')??''}/>
  <Select label="모집 상태" name="state" options={{'':'전체',open:'모집 중',scheduled:'모집 예정',closed:'모집 마감'}} value={query.get('state')??''}/>
  <Select label="기획 필터" name="window" options={{'':'전체',new:'신규 7일',today:'오늘 마감',soon:'72시간 이내 마감'}} value={query.get('window')??''}/>
  <Field label="지역" name="region" value={query.get('region')??''}/>
  <Field label="최소 스탬프" name="minStamps" type="number" value={query.get('minStamps')??''}/>
  <Select label="신청 자격" name="eligibility" options={{'':'모두',newcomer:'별도 자격 제한 없음',specified:'별도 조건 있음'}} value={query.get('eligibility')??''}/>
  <Select label="방문 가능 요일" name="day" options={{'':'모두',...Object.fromEntries(Array.from('일월화수목금토',(v,i)=>[i,v]))}} value={query.get('day')??''}/>
  <Select label="획득 스티커" name="sticker" options={{'':'모두',...Object.fromEntries(STICKERS.map(s=>[s.id,s.name+(s.category==='special'?' · 특별':'')]))}} value={query.get('sticker')??''}/>
  <Select label="정렬" name="sort" options={{latest:'최신 등록순',deadline:'마감 임박순',popular:'신청자 많은 순',
    stamps:'스탬프 많은 순',distance:'거리순',start:'모집 시작일순'}} value={query.get('sort')??''}/>
  <div className="p2-row"><button className="btn btn-primary">필터 적용</button>
   <button type="button" className="btn" onClick={()=>{
    setGeoError('');
    if(!navigator.geolocation){setGeoError('이 기기에서는 위치를 가져올 수 없어요.');return;}
    navigator.geolocation.getCurrentPosition(({coords})=>{
      const p=new URLSearchParams(query);
      p.set('lat',coords.latitude.toFixed(3));p.set('lng',coords.longitude.toFixed(3));p.set('sort','distance');update(p);
    },()=>setGeoError('위치를 사용할 수 없어요. 지역을 직접 입력해 주세요.'),{timeout:8000});
   }}>내 위치 기준</button>
   <Link to="/experiences" className="btn">초기화</Link>{geoError&&<p role="status">{geoError}</p>}</div>
 </form></>;
}

export function CampaignResults({rows,map,query,bookmarks,refresh}:{rows:Campaign[];map:boolean;query:URLSearchParams;bookmarks?:Set<string>;refresh:()=>void}){
 const [selected,setSelected]=useState<string|null>(null);
 const items=useMemo(()=>rows.flatMap<MapItem>(c=>{
  const v=c.details.visit;
  if(!v||!c.mapEligible)return [];
  const venue:MapItem['venue']={id:c.id,brandId:c.organization_id,name:c.details.venue,category:'other',address:v.address,roadAddress:v.address,
    region:{sido:c.details.region,sigungu:''},latitude:v.latitude,longitude:v.longitude,verificationStatus:'demo',isVerified:false,mapApproved:false,demo:true};
  return [{venue,campaigns:[],distanceKm:c.distanceKm??undefined}];
 }),[rows]);
 const params=new URLSearchParams(query);
 params.delete('view'); const listUrl='/experiences'+(params.size?'?'+params:'');params.set('view','map');
 const visible=map?rows.filter(c=>c.kind==='visit'):rows;
 return <>
  <p className="p2-row"><Link className="btn" to={listUrl}>목록 보기</Link><Link className="btn" to={'/experiences?'+params}>네이버 지도 보기</Link></p>
  {map&&<section className="p2-map"><p>개발 데이터 지도 · 위치는 테스트 예시입니다.</p>
    <NaverExperienceMap items={items} selectedId={selected} onSelect={setSelected} fitKey={query.toString()} label="개발용 방문형 체험단 지도"/>
    {selected&&rows.some(c=>c.id===selected)&&<div className="rv-actions"><Link className="btn" to={'/experiences/'+selected}>{rows.find(c=>c.id===selected)?.title} 상세 보기</Link>
      {bookmarks&&<BookmarkButton key={selected} id={selected} saved={bookmarks.has(selected)} reload={refresh}/>}</div>}
  </section>}
  <p role="status">검색 결과 {visible.length}건</p>
  {!visible.length&&<p className="rv-empty">조건에 맞는 체험단이 없어요. <Link to="/experiences">전체 체험단 다시 보기</Link></p>}
  <div className="p2-grid">{visible.map(c=><article key={c.id} className="card p2-panel">
   {c.details.image&&<img className="p2-image" src={c.details.image} alt="" referrerPolicy="no-referrer"/>}
   <p className="eyebrow">{kinds[c.kind]} · {label(c.state)}</p>
   <h2><Link to={'/experiences/'+c.id}>{c.title}</Link></h2><p>{c.details.benefit}</p>
   {bookmarks&&<BookmarkButton id={c.id} saved={bookmarks.has(c.id)} reload={refresh}/>}
   <p>신청 {c.applicants}명 / 모집 {c.quota}명 · 스탬프 {c.stamps}개{c.distanceKm!=null?' · '+c.distanceKm.toFixed(1)+'km':''}</p>
  </article>)}</div>
 </>;
}
