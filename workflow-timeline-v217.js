/* Shared, read-only OSC workflow visualization for Project Details and Scanner. */
import {esc,fmt} from './v2-core.js';
const stamp=v=>v?fmt(v):'';
const day=v=>/^\d{4}-\d{2}-\d{2}/.test(String(v||''))?String(v).slice(0,10):'';
const isClosed=p=>!!p.completed_at||/^(completed|complete|closed)$/i.test(String(p.status||'').trim());
const latest=(activity,types)=>activity.find(a=>types.includes(a.event_type));
export function timelineHTML(result){
 const p=result?.request||{},o=p.original_values&&typeof p.original_values==='object'?p.original_values:{},
       activity=result?.activity||[],reviews=result?.reviews||[],closed=isClosed(p),
       confirmation=String(o['Confirmation Email']||''),delivery=String(o['Deliverable(s) Email']||'');
 const seenSend=reviews.some(r=>r.sent_at),prepared=latest(activity,['scan_deliverables_ready']);
 const progress=latest(activity,['scan_in_progress','updated','work_started','status_updated']);
 const approved=reviews.find(r=>r.decision==='approved');
 const closureDay=day(p.sheet_completion_day)||day(o['Completion Date']);
 let stages=[
  {name:'Submitted',date:stamp(p.submitted_at)||stamp(o.Timestamp),note:'Request entered the OSC system',state:'done'},
  {name:'Confirmation',date:confirmation==='Sent'?'Recorded as Sent':confirmation||'Not recorded',note:'Historical email markers are not delivery receipts',state:confirmation==='Sent'?'recorded':'pending'},
  {name:'Received',date:stamp(p.received_at),note:p.received_at?'Received by staff':'Waiting for staff receipt',state:p.received_at?'done':'pending'},
  {name:'Production',date:progress?stamp(progress.happened_at):'',note:progress?'Work checkpoint recorded':closed?'No production checkpoint recorded':'Work in progress',state:progress?'done':closed?'skipped':p.received_at?'active':'pending'},
  {name:'Deliverables',date:seenSend?stamp(reviews.find(r=>r.sent_at)?.sent_at):prepared?stamp(prepared.happened_at):'',note:seenSend?'Delivered for requester review':prepared?'Prepared; not emailed':p.review_bypassed_at?'Bypassed on direct completion':closed?'No deliverables recorded':'Not yet sent',state:seenSend?'done':prepared?'recorded':closed?'skipped':'pending'},
  {name:'Closed',date:stamp(p.completed_at)||closureDay,note:p.completed_at?'Recorded completion time':closed?'Closed in historical record; completion time unverified':'Not yet completed',state:closed?'done':'pending'}
 ];
 // Find first unfinished stage; historical imported requests may have incomplete intermediate stages.
 const html=stages.map((s,i)=>`<li class="osc-timeline-step ${s.state}">
    <div class="osc-timeline-marker" aria-hidden="true">${s.state==='done'?'✓':s.state==='skipped'?'–':i+1}</div>
    <div class="osc-timeline-content"><div class="osc-timeline-head"><strong>${esc(s.name)}</strong><span>${esc(s.date||'')}</span></div><small>${esc(s.note)}</small></div>
  </li>`).join('');
 const scannerEvents=activity.filter(a=>String(a.event_type||'').startsWith('scan_')).slice(0,5)
  .map(a=>`<div class="osc-scanner-event"><span>${esc(String(a.summary||a.event_type))}</span><time>${esc(stamp(a.happened_at))}</time></div>`).join('');
 return `<ol class="osc-timeline-steps">${html}</ol>
  ${scannerEvents?`<div class="osc-timeline-scanlog"><strong>Scanner checkpoints</strong>${scannerEvents}</div>`:''}
  <p class="osc-timeline-foot">This timeline distinguishes recorded events from pending or bypassed stages. Scanner checkpoints do not send emails.</p>`;
}
export function renderTimeline(container,result){if(container)container.innerHTML=timelineHTML(result);}
