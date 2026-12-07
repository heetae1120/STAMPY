
import { useRef } from 'react';
import { ActionForm, Area, Field, Select } from '../phase02/forms';
import { api, categories, displayTime, type Application } from '../phase02/model';
import { DataState, percent, useBusinessData } from '../business/model';
import { Avatar } from './Profile';
import { caseKinds, caseStates, type Achievement, type Level, type ReviewerCase, type Stats } from './model';

const weightNames={category:'관심 카테고리',region:'지역',kind:'체험 방식',channel:'채널',history:'이전 활동',similar:'찜과 유사',deadline:'마감 임박',distance:'거리'};
const levelFields={completed:'완료 필요 횟수',approved:'승인 필요 횟수',on_time:'기한 준수율 (%)',mission:'미션 이행률 (%)',max_issues:'미이행 최대 횟수'};
const achievementMetrics={completed:'완료 활동',cafe:'카페 활동 완료',categories:'활동 카테고리',onTime:'기한 안에 제출 후 승인',channels:'완료 채널',months:'완료 활동이 있었던 달',stickers:'스티커'};
type DirectoryRow={id:string;nickname:string;activity_restricted:boolean|null;rank:Level;stats:Stats;
 applications:{id:string;title:string;experience_state?:string;review_status?:string;exception?:string}[]};
export default function AdminReviewer({revision,refresh}:{revision:number;refresh:()=>void}){
 const announcement=useRef(crypto.randomUUID());
 const directory=useBusinessData<DirectoryRow[]>('/admin/reviewer-directory',revision);
 const policy=useBusinessData<{recommendation:Record<string,number>;levels:Level[];achievements:Achievement[]}>('/admin/reviewer-policy',revision);
 const support=useBusinessData<ReviewerCase[]>('/admin/reviewer-support',revision);
 const edit=(kind:string,id:string,body:unknown)=>api('/admin/reviewer-policy/'+kind+'/'+id,body,'PATCH');
 return <section><h2>리뷰어 운영</h2>
  <details className="card p2-panel"><summary>리뷰어 공지</summary><ActionForm button="내부 공지 등록" run={async f=>{
   await api('/admin/reviewer-announcements',{id:announcement.current,message:f.get('message')});announcement.current=crypto.randomUUID();
  }}><Area label="공지 내용" name="message" required/></ActionForm></details>
  <details className="card p2-panel"><summary>리뷰어 활동·제한과 예외</summary><DataState state={directory} retry={refresh}>{rows=>rows.map(user=><details className="card p2-panel" key={user.id}>
   <summary>{user.nickname} · {user.rank.name}{user.activity_restricted?' · 신청 제한':''}</summary>
   <p>완료 {user.stats.completed}건 · 미션 {percent(user.stats.missionRate)} · 기한 준수 {percent(user.stats.onTimeRate)}</p>
   <ActionForm button={user.activity_restricted?'신청 제한 해제':'새 신청 제한'} run={f=>api('/admin/reviewers/'+user.id+'/restriction',{
     restricted:!user.activity_restricted,reason:f.get('reason')},'PATCH')} onDone={refresh}><Field label="처리 사유" name="reason" required/></ActionForm>
   {user.applications.map(a=><details className="card p2-panel" key={a.id}><summary>{a.title} {a.exception?'· 예외 인정':''}</summary>
     {a.exception&&<p>{a.exception}</p>}
     <ActionForm button={a.exception?'예외 해제':'활동 지표에서 제외'} run={f=>api('/admin/reviewer-applications/'+a.id+'/exception',
       {except:!a.exception,reason:f.get('reason')},'PATCH')} onDone={refresh}><Field label="예외 처리 사유" name="reason" required/></ActionForm>
   </details>)}
  </details>)}</DataState></details>
  <details className="card p2-panel"><summary>추천 가중치·등급·업적</summary><DataState state={policy} retry={refresh}>{data=><>
   <h3>추천 가중치</h3>
   <ActionForm button="추천 설정 저장" run={f=>edit('recommendation','default',Object.fromEntries([...f].map(([key,value])=>[key,Number(value)])))} onDone={refresh}>
    <div className="p2-grid">{Object.entries(data.recommendation).map(([key,value])=><Field key={key} label={weightNames[key as keyof typeof weightNames]} name={key} value={value} type="number" required/>)}</div>
   </ActionForm>
   <h3>등급</h3>{data.levels.map(level=><details className="card p2-panel" key={level.level}><summary>{level.name}</summary>
    <ActionForm button="등급 정책 저장" run={f=>edit('levels',String(level.level),{name:f.get('name'),benefits:f.get('benefits'),
     ...Object.fromEntries(Object.keys(levelFields).map(key=>[key,Number(f.get(key))]))})} onDone={refresh}>
     <div className="p2-grid"><Field label="등급명" name="name" value={level.name} required/><Field label="혜택 문구" name="benefits" value={level.benefits}/>
      {level.level>1&&Object.entries(levelFields).map(([key,name])=><Field key={key} label={name} name={key} value={level[key as keyof typeof levelFields]} type="number" required/>)}</div>
    </ActionForm>
   </details>)}
   <h3>업적</h3>{data.achievements.map(badge=><details className="card p2-panel" key={badge.id}><summary>{badge.name}</summary>
    <ActionForm button="업적 저장" run={f=>edit('achievements',badge.id,{...Object.fromEntries(f),threshold:Number(f.get('threshold')),active:f.has('active')})} onDone={refresh}>
     <div className="p2-grid"><Field label="이름" name="name" value={badge.name} required/><Field label="설명" name="description" value={badge.description} required/>
       <Field label="이미지 HTTPS 주소" name="image" value={badge.image}/><Select label="달성 기준" name="metric" value={badge.metric} options={achievementMetrics}/>
       <Field label="필요 횟수" name="threshold" type="number" value={badge.threshold} required/>
       <label><input name="active" type="checkbox" defaultChecked={badge.active}/> 활성화</label></div>
    </ActionForm>
   </details>)}
  </>}</DataState></details>
  <details className="card p2-panel"><summary>리뷰어 문의·분쟁</summary><DataState state={support} retry={refresh}>{rows=>rows.length?rows.map(item=><details className="card p2-panel" key={item.id}>
    <summary>{item.subject} · {caseKinds[item.kind as keyof typeof caseKinds]} · {caseStates[item.state as keyof typeof caseStates]}</summary>
    <p>{item.nickname} · {item.title}</p><p>{item.message}</p>
    {item.replies.map((r,i)=><blockquote key={i}>{r.message} · {displayTime(r.created_at)}</blockquote>)}
    <ActionForm button="처리 상태 저장" key={item.state} run={f=>api('/admin/reviewer-support/'+item.id+'/reply',Object.fromEntries(f))} onDone={refresh}>
     <Select label="처리 상태" name="state" value={item.state} options={caseStates}/><Area label="운영 답변" name="message"/>
    </ActionForm>
  </details>):<p>접수된 리뷰어 문의가 없어요.</p>}</DataState></details>
 </section>;
}
export function PublicReviewer({application}:{application:Application}){
 const p=application.public_profile;
 if(!p)return null;
 return <div className="rv-public-profile">
   <Avatar src={p.avatar} name={application.nickname}/><div><p>{p.rank} {p.region?'· '+p.region:''}</p><p>{p.bio}</p>
    {p.categories.length>0&&<p>관심사 {p.categories.map(key=>(categories[key as keyof typeof categories]??key)).join(' · ')}</p>}
    <ul>{p.links.map(link=><li key={link.url}><a href={link.url} target="_blank" rel="noopener noreferrer">{link.name} · 직접 등록</a></li>)}</ul>
   </div>
 </div>;
}
