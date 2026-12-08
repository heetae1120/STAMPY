import { displayTime } from '../phase02/model';
import { DataState, useBusinessData } from '../business/model';
import { can, send, type ConsoleSession } from './model';
import { Badge, Check, ConsoleForm, Disclosure, TextArea } from './ui';

interface Rule {id:string;name:string;description:string;enabled:boolean;version:number;updated_by:string|null;updated_at:string}
interface Result {matched:number;flagged:number;notified:number}
interface Run {id:string;trigger:'schedule'|'manual';actor_id:string|null;results:Record<string,Result>;started_at:string}
interface Overview {rules:Rule[];runs:Run[];limits:string}

const total=(run:Run,key:keyof Result)=>Object.values(run.results).reduce((n,r)=>n+r[key],0);
export default function Automation({revision,refresh,session}:{revision:number;refresh:()=>void;session:ConsoleSession}){
 const data=useBusinessData<Overview>('/admin/console/automation',revision);
 return <>
  <h1 className="h1">자동화</h1>
  <DataState state={data} retry={refresh}>{({rules,runs,limits})=><>
   <p className="muted">{limits}</p>
   {can(session,'automation.run')&&<ConsoleForm button="지금 한 번 실행" onDone={refresh} confirm="켜진 규칙을 지금 실행할까요?"
    run={()=>send('/admin/console/automation/run',{})}/>}
   <section className="ac-panel" aria-labelledby="rules-title"><h2 id="rules-title" className="h3">규칙</h2>
    <ul className="ac-rows ac-inbox">{rules.map(rule=><li key={rule.id}>
     <div className="ac-inbox-main"><p className="ac-inbox-title">{rule.name} <Badge tone={rule.enabled?'ok':undefined}>{rule.enabled?'켜짐':'꺼짐'}</Badge></p>
      <p>{rule.description}</p>
      <p className="ac-note">{rule.id} · 버전 {rule.version}{rule.updated_by?' · '+rule.updated_by:''} · {displayTime(rule.updated_at)}</p></div>
     {can(session,'automation.manage')&&<Disclosure className="ac-more" summary="켜기·끄기">
      <ConsoleForm button="규칙 저장" onDone={refresh} run={f=>send('/admin/console/automation/'+rule.id,
       {enabled:f.has('enabled'),version:rule.version,reason:f.get('reason')},'PATCH')}>
       <Check label="이 규칙 켜기" name="enabled" checked={rule.enabled}/>
       <TextArea label="변경 사유" name="reason" required/>
      </ConsoleForm></Disclosure>}
    </li>)}</ul></section>
   <section className="ac-panel" aria-labelledby="runs-title"><h2 id="runs-title" className="h3">최근 실행</h2>
    {runs.length?<ul className="ac-rows">{runs.map(run=><li key={run.id}>
     <span>{run.trigger==='manual'?'수동 실행':'정기 실행'} · 확인 {total(run,'matched')}건 · 새로 표시 {total(run,'flagged')}건 · 알림 {total(run,'notified')}건</span>
     <span className="ac-note">{run.actor_id??'시스템'} · {displayTime(run.started_at)}</span></li>)}</ul>
     :<p className="muted">아직 실행 기록이 없어요.</p>}
   </section>
  </>}</DataState>
 </>;
}
