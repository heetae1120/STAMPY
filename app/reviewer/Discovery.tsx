
import { useState } from 'react';
import { Link, navigate } from '../router';
import { api, categories, displayTime, kinds, label } from '../phase02/model';
import { Select } from '../phase02/forms';
import { DataState, errorText, useBusinessData } from '../business/model';
import { type RecommendedCampaign, type SavedCampaign } from './model';

export function BookmarkButton({id,saved,reload}:{id:string;saved:boolean;reload:()=>void}){
 const [busy,setBusy]=useState(false),[message,setMessage]=useState(''),[optimistic,setOptimistic]=useState<boolean|null>(null);
 const value=optimistic??saved;
 return <div className="rv-save"><button className="btn btn-sm" type="button" aria-pressed={value} disabled={busy} onClick={async()=>{
   setBusy(true);setMessage('');
   try{await api('/reviewer/bookmarks/'+id,{saved:!value});setOptimistic(!value);setMessage(value?'찜을 취소했어요.':'찜한 체험단에 저장했어요.');reload();}
   catch(error){setMessage(errorText(error));}
   finally{setBusy(false);}
 }}>{value?'♥ 찜 취소':'♡ 찜하기'}</button><span role="status" className="rv-action-note">{message}</span></div>;
}
export function Recommendations({query,saved,revision,refresh}:{query?:URLSearchParams;saved?:Set<string>;revision:number;refresh:()=>void}){
 const state=useBusinessData<{rows:RecommendedCampaign[];needsInterests:boolean;restricted?:boolean}>('/reviewer/recommendations?'+(query??''),revision);
 return <section className="rv-section"><h2>나에게 맞는 체험단</h2>
  <DataState state={state} retry={refresh}>{({rows,needsInterests,restricted})=><>
    {needsInterests&&<p>관심사를 설정하면 추천 이유가 더 구체적으로 표시돼요. <Link to="/my/profile">관심사 설정</Link></p>}
    {restricted&&<p>현재 신규 신청이 제한돼 있어요. <Link to="/my/support">운영자 문의</Link></p>}
    {!rows.length&&<p>조건에 맞는 추천이 없어요. <Link to="/experiences">전체 체험단 찾기</Link></p>}
    <div className="rv-tiles">{rows.slice(0,query?12:3).map(c=><article className="card p2-panel" key={c.id}>
      <p>{kinds[c.kind]} · {c.details.region||categories[c.category]}</p>
      <h3><Link to={'/experiences/'+c.id}>{c.title}</Link></h3>
      <p className="rv-tags">{c.reasons.slice(0,3).map(reason=><span key={reason}>{reason}</span>)}</p>
      {c.eligibility&&<p>{c.eligibility}</p>}
      {saved&&<BookmarkButton id={c.id} saved={saved.has(c.id)} reload={refresh}/>}
    </article>)}</div>
    {!query&&rows.length>3&&<Link to="/experiences?view=recommended">추천 더 보기</Link>}
  </>}</DataState>
 </section>;
}
export function BookmarkPage({query,revision,refresh}:{query:URLSearchParams;revision:number;refresh:()=>void}){
 const state=useBusinessData<SavedCampaign[]>('/reviewer/bookmarks?'+query,revision);
 return <><h1>찜한 체험단</h1><form className="rv-filters" key={query.toString()} onSubmit={e=>{
   e.preventDefault();const f=new FormData(e.currentTarget);
   const values=new URLSearchParams();
   for(const [key,value] of f)if(value)values.set(key,String(value));
   navigate('/my/bookmarks?'+values);
 }}>
   <Select label="모집 상태" name="state" value={query.get('state')??''} options={{'':'전체',open:'모집 중',scheduled:'모집 예정',closed:'모집 마감',completed:'완료',cancelled:'취소',archived:'보관'}}/>
   <Select label="카테고리" name="category" options={{'':'전체',...categories}} value={query.get('category')??''}/>
   <button className="btn">필터 적용</button>
 </form><DataState state={state} retry={refresh}>{rows=>rows.length?<ul className="rv-list">{rows.map(c=><li key={c.id}>
    <span className="rv-pill">{label(c.state)}</span> <strong>{['cancelled','archived'].includes(c.state)?c.title:<Link to={'/experiences/'+c.id}>{c.title}</Link>}</strong>
    <p>{c.benefit} · 모집 마감 {displayTime(c.recruit_end)}</p>
    <BookmarkButton id={c.id} saved reload={refresh}/>
  </li>)}</ul>:<p className="rv-empty">조건에 맞는 찜 목록이 없어요. <Link to="/experiences">체험단 찾기</Link></p>}</DataState></>;
}
