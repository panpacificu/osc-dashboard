/* OSC Service Reporting v2.0.16. Keeps legacy ticket stats untouched. */
import {call,esc} from './v2-core.js';
const $=id=>document.getElementById(id);
const n=value=>Number(value||0).toLocaleString('en-PH');
const pct=value=>value==null?'—':`${Number(value).toFixed(1)}%`;
const metric=(label,value,subtitle='')=>`<div class="osc-service-metric"><small>${esc(label)}</small><strong>${esc(value)}</strong>${subtitle?`<sub>${esc(subtitle)}</sub>`:''}</div>`;
const tr=(vals)=>`<tr>${vals.map((v,i)=>`<td>${i===0?esc(v):`<strong>${esc(v)}</strong>`}</td>`).join('')}</tr>`;
let serial=0,initialLoad=false,lastData=null;
function renderGroups(d){
 const all=$('serviceGroupScope').value==='all',staff=all?(d.baselineStaff||[]):(d.staff||[]),offices=all?(d.baselineOffices||[]):(d.offices||[]);
 $('serviceCategoryScope').textContent=all?'Historical report · All dates':'Selected period';
 $('serviceStaffRows').innerHTML=staff.length?staff.map(r=>tr([r.name,n(r.submissions),n(r.completed)])).join(''):'<tr><td colspan="3" class="empty">No staff data.</td></tr>';
 $('serviceOfficeRows').innerHTML=offices.length?offices.map(r=>tr([r.name,n(r.submissions),n(r.completed)])).join(''):'<tr><td colspan="3" class="empty">No office data.</td></tr>';
 const services=all?(d.baselineServices||[]):(d.services||[]);
 $('serviceCategoryRows').innerHTML=services.length?services.map(r=>tr([r.name,n(r.requests),n(r.completed),r.medianDays==null?'—':`${Number(r.medianDays).toFixed(1)} d`,r.measured?`${n(r.onTime)} / ${n(r.measured)}`:'—'])).join(''):'<tr><td colspan="5" class="empty">No service category data.</td></tr>';
}
async function loadService(){
 const current=++serial;
 const status=$('serviceStatus'),reload=$('refreshServiceStats');
 reload.disabled=true;
 status.textContent='Loading service-level data…';
 try{
  const d=await call('service-stats',{
   year:Number($('year').value),period:$('period').value,
   quarter:Number($('quarter').value),selected_month:Number($('month').value)
  });
  if(current!==serial)return;
  const b=d.baseline||{},s=d.summary||{};
  $('serviceBaseline').innerHTML=[
   metric('Historical in-scope rows',n(b.inScope),'Form-response records, not tickets'),
   metric('Completed service rows',n(b.completed),'Historical completed form rows'),
   metric('Ongoing service rows',n(b.ongoing),'Historical open service entries'),
   metric('Completion rate',pct(b.completionRate),'Across the historical report scope'),
   metric('Unique ticket IDs',n(b.uniqueTickets),'Distinct request tracking numbers'),
   metric('All imported form rows',n(b.sourceRows),'Includes archived and excluded'),
   metric('Archived / other excluded',`${n(b.excludedArchived)} / ${n(b.excludedOther)}`,'Preserved in source history'),
   metric('Estimated completion dates',n(b.estimatedCompletionDates),'Two-day reporting estimates'),
   metric('Historical median turnaround',b.medianTurnaroundDays==null?'—':`${Number(b.medianTurnaroundDays).toFixed(1)} d`,'Calendar days; exact clock time not assumed'),
   metric('Historical on-time delivery',pct(b.onTimePct),`${n(b.onTimeCount)} / ${n(b.onTimeMeasured)} measured · usable-only ${n(b.usableOnTimeCount)} / ${n(b.usableOnTimeMeasured)}`)
  ].join('');
  $('servicePeriodMetrics').innerHTML=[
   metric('Service submissions',n(s.submissions),'In-scope submissions during selected period'),
   metric('Completed from intake',n(s.completedFromIntake),'Outcomes of requests submitted in period'),
   metric('Completions in period',n(s.completionsInPeriod),'Based on completion dates, including older intake'),
   metric('Ongoing from intake',n(s.ongoingFromIntake),'In-scope source rows not yet completed'),
   metric('Median turnaround',s.medianTurnaroundDays==null?'—':`${Number(s.medianTurnaroundDays).toFixed(1)} d`,'Calendar days; dated completed rows only'),
   metric('On-time delivery',pct(s.onTimePct),`${n(s.onTimeCount)} of ${n(s.onTimeMeasured)} deadline-measurable completions`),
   metric('Excluding estimated dates',s.verifiedDateSamples?`${n(s.verifiedOnTime)} / ${n(s.verifiedDateSamples)}`:'—','On-time count / comparable entries'),
   metric('Estimated dates in period',n(s.estimatedDates),'Flagged, not verified')
  ].join('');
  const trends=d.trend||[];
  $('serviceTrendRows').innerHTML=trends.length?trends.map(r=>tr([r.period,n(r.submissions),n(r.completions)])).join(''):'<tr><td colspan="3" class="empty">No service rows in this period.</td></tr>';
  lastData=d;renderGroups(d);
  status.textContent='Historical baseline is based on the approved 542-row Google Sheet export. Period totals include new live requests when available. Estimated dates are identified separately; no completion clock times have been invented.';
 }catch(e){
  if(current!==serial)return;
  status.textContent=`Service statistics are unavailable: ${e.message}. Check that the v2.0.16 SQL migration and complete osc-api have both been deployed.`;
  status.classList.add('osc-service-error');
 }finally{if(current===serial)reload.disabled=false;}
}
window.addEventListener('DOMContentLoaded',()=>{
 $('refreshServiceStats').addEventListener('click',loadService);
 $('serviceGroupScope').addEventListener('change',()=>{if(lastData)renderGroups(lastData);});
 // The existing stats script obtains the authorized Supabase session and populates
 // ticket KPIs first; observing that real completion avoids two concurrent gate() calls.
 const existing=$('metrics');
 const start=()=>{if(!initialLoad&&existing.children.length){initialLoad=true;loadService();}};
 const observer=new MutationObserver(start);
 observer.observe(existing,{childList:true});start();
 for(const id of ['year','period','quarter','month'])$(id).addEventListener('change',()=>{
  if(initialLoad)loadService();
 });
});
