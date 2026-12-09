import type { ReactNode } from 'react';
import { ScrollArea } from '../components/system';

// Shared analytics presentation. Numbers arrive unrounded from the server; rounding happens only here.
// Charts use a single grape hue, a text value next to every bar, and a data table behind every chart.

export interface MetricDef {id:string;name:string;unit:'percent'|'ratio';description:string;numerator:string;denominator:string;includes:string;excludes:string}
export interface Comparison {current:number|null;previous:number|null;delta:number|null;pct:number|null;pp:number|null}
export interface Period {preset:string;label:string;start:string|null;end:string;text:string;partial:boolean;days:number|null;previous:null|{start:string;end:string;text:string}}
export interface TrendSeries {id:string;label:string;suffix?:string;points:{bucket:string;value:number}[]}
export interface Trends {unit:'day'|'week'|'month';series:TrendSeries[]}
export interface ChannelRow {channel:string;valid:number;selected:number;submitted:number;approved:number;approved_contents:number}

const nf1=new Intl.NumberFormat('ko-KR',{maximumFractionDigits:1});
const nf2=new Intl.NumberFormat('ko-KR',{maximumFractionDigits:2});
export const count=(v:number|null|undefined)=>v==null?'계산 불가':v.toLocaleString('ko-KR');
export function rate(v:number|null|undefined,unit:'percent'|'ratio'='percent'){
 if(v==null)return '계산 불가';
 return unit==='percent'?nf1.format(v)+'%':nf2.format(v)+'배';
}
export const won=(v:number|null|undefined)=>v==null?'계산 불가':Math.round(v).toLocaleString('ko-KR')+'원';
export function hours(v:number|null|undefined){
 if(v==null)return '계산 불가';
 return v>=48?nf1.format(v/24)+'일':nf1.format(v)+'시간';
}
// "+3.2%p", "-12.5% (-3)", or "비교 불가" when either side is not computable.
export function delta(c:Comparison|undefined|null,unit:'percent'|'ratio'|'count'='count'){
 if(!c||c.delta==null)return '비교 불가';
 const sign=(v:number)=>(v>0?'+':v<0?'−':'±')+nf1.format(Math.abs(v));
 if(unit==='percent')return sign(c.pp??c.delta)+'%p';
 if(unit==='ratio')return sign(c.delta)+'배';
 return c.pct==null?sign(c.delta)+' (이전 0)':sign(c.pct)+'% ('+sign(c.delta)+')';
}

export function Notes({items}:{items:string[]}){
 return <ul className="an-notes">{items.map(n=><li key={n}>{n}</li>)}</ul>;
}
export function PeriodNote({period}:{period:Period}){
 return <p className="an-period">{period.label} · {period.text} (KST){period.partial&&<strong> · 진행 중인 기간</strong>}
   {period.previous&&<> · 비교: {period.previous.text}</>}</p>;
}

// Metric tiles. The definition is one click away under each value.
export function MetricTiles({metrics,rates,comparison,simple}:{metrics:MetricDef[];rates:Record<string,number|null>;
 comparison?:Record<string,Comparison>|null;simple?:Record<string,{value:number|null;campaigns:number}>}){
 return <ul className="an-tiles">{metrics.map(m=><li key={m.id}>
   <span>{m.name}</span>
   <strong>{rate(rates[m.id],m.unit)}</strong>
   {comparison&&<small>이전 대비 {delta(comparison[m.id],m.unit)}</small>}
   {simple&&<small>단순 평균 {rate(simple[m.id]?.value,m.unit)} · {simple[m.id]?.campaigns??0}개</small>}
   <details><summary>계산 기준</summary><p>{m.description}</p><p>분자 {m.numerator} ÷ 분모 {m.denominator}. 포함: {m.includes}. 제외: {m.excludes}.</p></details>
 </li>)}</ul>;
}

// Horizontal bars with the value printed beside each bar (funnel, channels, categories).
export function Bars({items,caption,format=count}:{items:{label:string;value:number|null;note?:string}[];caption:string;format?:(v:number|null)=>string}){
 const max=Math.max(1,...items.map(i=>i.value??0));
 return <figure className="an-bars"><figcaption>{caption}</figcaption>
   <ul>{items.map(i=><li key={i.label}>
     <span className="an-bar-label">{i.label}</span>
     <span className="an-bar-track" aria-hidden="true"><span style={{width:((i.value??0)/max*100)+'%'}}/></span>
     <span className="an-bar-value">{format(i.value)}{i.note&&<small> {i.note}</small>}</span>
   </li>)}</ul>
 </figure>;
}

// Small multiples: one column chart per event series, same y-scale within a chart, data table behind each.
export function TrendCharts({trends}:{trends:Trends}){
 const unit={day:'일',week:'주',month:'월'}[trends.unit];
 return <div className="an-multiples">{trends.series.map(s=><Columns key={s.id} series={s} unit={unit}/>)}</div>;
}
function Columns({series,unit}:{series:TrendSeries;unit:string}){
 const sx=series.suffix??'건';
 const total=series.points.reduce((n,p)=>n+p.value,0), max=Math.max(1,...series.points.map(p=>p.value));
 const w=280,h=96,n=Math.max(1,series.points.length),gap=n>40?0:2,bw=Math.min(32,Math.max(1,(w-gap*(n-1))/n));
 return <figure className="an-trend">
   <figcaption><span>{series.label}</span><strong>{total.toLocaleString('ko-KR')}</strong></figcaption>
   <svg viewBox={`0 0 ${w} ${h+1}`} role="img" aria-label={`${series.label} ${unit}별 건수, 합계 ${total}${sx}, 최대 ${max}${sx}`}>
     <line x1="0" x2={w} y1={h+.5} y2={h+.5} className="an-axis"/>
     {series.points.map((p,i)=>{const bh=p.value?Math.max(2,p.value/max*(h-4)):0;return <rect key={p.bucket} x={i*(bw+gap)} y={h-bh} width={bw} height={bh} rx={bw>6?2:0}>
       <title>{p.bucket} · {p.value}{sx}</title></rect>;})}
   </svg>
   <p className="an-trend-range"><span>{series.points[0]?.bucket}</span><span>최대 {max}{sx}</span><span>{series.points[series.points.length-1]?.bucket}</span></p>
   <details><summary>표로 보기</summary><table><thead><tr><th scope="col">{unit} 시작</th><th scope="col">{sx==='건'?'건수':'수량'}</th></tr></thead>
     <tbody>{series.points.filter(p=>p.value).map(p=><tr key={p.bucket}><td>{p.bucket}</td><td>{p.value}</td></tr>)}</tbody></table>
     {!total&&<p>이 기간에 기록된 이벤트가 없어요.</p>}</details>
 </figure>;
}

const channelNames:Record<string,string>={blog:'블로그',instagram:'인스타그램',youtube:'유튜브',shorts:'쇼츠',tiktok:'틱톡',clip:'클립'};
export const channelName=(c:string)=>channelNames[c]??c;
export function ChannelTable({rows}:{rows:ChannelRow[]}){
 if(!rows.length)return <p className="an-empty">채널별 기록이 없어요.</p>;
 return <ScrollArea className="an-scroll"><table className="an-table"><caption>신청 채널별 인원과 승인 콘텐츠</caption>
   <thead><tr><th scope="col">채널</th><th scope="col">유효 신청</th><th scope="col">선정</th><th scope="col">리뷰 제출</th><th scope="col">승인 완료</th><th scope="col">승인 콘텐츠 URL</th></tr></thead>
   <tbody>{rows.map(r=><tr key={r.channel}><th scope="row">{channelName(r.channel)}</th><td>{r.valid}</td><td>{r.selected}</td><td>{r.submitted}</td><td>{r.approved}</td><td>{r.approved_contents}</td></tr>)}</tbody>
 </table></ScrollArea>;
}
export function Panel({title,children,actions}:{title:string;children:ReactNode;actions?:ReactNode}){
 return <section className="an-panel"><div className="an-panel-head"><h2>{title}</h2>{actions}</div>{children}</section>;
}
