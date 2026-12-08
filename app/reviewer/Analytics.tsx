import { useState } from 'react';
import { navigate } from '../router';
import { api, LocalError } from '../phase02/model';
import { DataState, saveCsv, useBusinessData } from '../business/model';
import { count, delta, MetricTiles, Notes, Panel, PeriodNote, TrendCharts, channelName, type Comparison, type MetricDef, type Period } from '../analytics/charts';

// The reviewer's own activity analytics on /my/stats. Server data only; errors are shown, never replaced.
interface Monthly {month:string;applications:number;selections:number;experiences:number;approvals:number;stampsEarned:number;stampsSpent:number;stampsRefunded:number;stampsAdjusted:number;stickers:number}
interface Data {
 metricVersion:string;period:Period;metrics:MetricDef[];rates:Record<string,number|null>;comparison:Record<string,Comparison>|null;
 counts:Record<string,number>;events:{current:Record<string,number>;previous:Record<string,number>|null;comparison:Record<string,Comparison>|null};
 stamps:{balance:number;period:Record<string,number>;all:Record<string,number>;labels:Record<string,string>};stickers:{total:number;period:number};
 monthly:Monthly[];report:{month:string;partial:boolean;events:Record<string,number>;stamps:Record<string,number>;stickers:number;
  approved:{title:string;brand:string;channel:string;approved_at:string;links:string[]}[]};notes:string[];
}
const presets:Record<string,string>={'3m':'최근 3개월','30d':'최근 30일',this_month:'이번 달',last_month:'지난달',all:'전체 기간'};
const eventNames:[string,string][]=[['applications','신청'],['selections','선정'],['experiences','체험 완료'],['submissions','리뷰 1차 제출'],['approvals','리뷰 승인']];

export function ReviewerAnalytics({query}:{query:URLSearchParams}){
 const params=new URLSearchParams();
 params.set('period',query.get('period')??'3m');
 if(query.get('month'))params.set('month',query.get('month')!);
 const state=useBusinessData<Data>('/reviewer/analytics?'+params);
 const [message,setMessage]=useState('');
 const set=(k:string,v:string)=>{const q=new URLSearchParams(query);q.set(k,v);navigate('/my/stats?'+q);};
 async function exportCsv(type:string){
   setMessage('');
   try{const f=await api<{filename:string;csv:string;rows:number}>('/reviewer/analytics/export?type='+type);saveCsv(f);setMessage(f.rows+'행을 내려받았어요.');}
   catch(e){setMessage(e instanceof LocalError?e.message:'내보내기에 실패했어요.');}
 }
 return <DataState state={state}>{d=>{
   const months=d.monthly.map(m=>m.month);
   const series=(id:keyof Monthly,label:string,suffix='건')=>({id,label,suffix,points:d.monthly.map(m=>({bucket:m.month,value:m[id] as number}))});
   return <>
   <Panel title="기간별 내 활동" actions={<label className="an-filters">기간<select value={params.get('period')!} onChange={e=>set('period',e.target.value)}>
     {Object.entries(presets).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>}>
     <PeriodNote period={d.period}/>
     <dl className="an-counts">{eventNames.map(([k,l])=><div key={k}><dt>{l}</dt><dd>{count(d.events.current[k])}
       {d.events.comparison&&<small> ({delta(d.events.comparison[k])})</small>}</dd></div>)}</dl>
     <p className="an-period">비율은 이 기간에 신청한 체험 기준이에요.</p>
     <MetricTiles metrics={d.metrics} rates={d.rates} comparison={d.comparison}/>
   </Panel>
   <Panel title="최근 12개월"><TrendCharts trends={{unit:'month',series:[series('applications','신청'),series('approvals','리뷰 승인'),
     series('stampsEarned','적립 스탬프','개'),series('stampsSpent','사용 스탬프','개'),series('stickers','획득 스티커','장')]}}/></Panel>
   <Panel title="스탬프 흐름">
     <dl className="an-counts"><div><dt>현재 잔액</dt><dd>{d.stamps.balance}</dd></div>
       {Object.entries(d.stamps.all).map(([k,v])=><div key={k}><dt>{d.stamps.labels[k]}</dt><dd>{v>0?'+'+v:v}</dd></div>)}</dl>
     <p className="an-period">전체 기간 합계예요. 이 기간에는 적립 {d.stamps.period.earn}, 사용 {-d.stamps.period.spend}, 환급 {d.stamps.period.refund}개예요. 스탬프 소멸은 아직 운영하지 않아요.</p>
   </Panel>
   <Panel title={`월간 리포트 · ${d.report.month}`} actions={<label className="an-filters">월<select value={d.report.month} onChange={e=>set('month',e.target.value)}>
     {[...months].reverse().map(m=><option key={m} value={m}>{m}</option>)}</select></label>}>
     {d.report.partial&&<p className="an-period"><strong>진행 중인 달이에요.</strong></p>}
     <dl className="an-counts">{eventNames.map(([k,l])=><div key={k}><dt>{l}</dt><dd>{d.report.events[k]}</dd></div>)}
       <div><dt>적립 스탬프</dt><dd>{d.report.stamps.earn}</dd></div><div><dt>사용 스탬프</dt><dd>{-d.report.stamps.spend}</dd></div>
       <div><dt>획득 스티커</dt><dd>{d.report.stickers}</dd></div></dl>
     {d.report.approved.length?<ul className="an-notes">{d.report.approved.map((a,i)=><li key={i}>{a.title} · {a.brand} · {channelName(a.channel)}
       {a.links.map((u,j)=><> · <a key={j} href={u} target="_blank" rel="noopener noreferrer">콘텐츠 {j+1}</a></>)}</li>)}</ul>
       :<p className="an-empty">이 달에 승인된 리뷰가 없어요.</p>}
   </Panel>
   <Panel title="내 기록 내려받기"><div className="an-actions">
     <button type="button" className="btn btn-sm" onClick={()=>exportCsv('activity')}>월별 활동 CSV</button>
     <button type="button" className="btn btn-sm" onClick={()=>exportCsv('contents')}>승인 콘텐츠 CSV</button>
     <button type="button" className="btn btn-sm" onClick={()=>exportCsv('stamps')}>스탬프 내역 CSV</button>
     {message&&<span role="status">{message}</span>}</div></Panel>
   <Notes items={[...d.notes,'지표 기준 버전 '+d.metricVersion]}/>
 </>;}}</DataState>;
}
