/* OSC v1.7.2 — Statistics: one compact API call, meaningful efficiency breakdowns. */
(()=>{'use strict';
const $=id=>document.getElementById(id),{esc,call,duration,toast}=OSC;
let serial=0;
const number=n=>Number(n||0).toLocaleString('en-PH');
const pct=(n,d)=>d?`${(100*n/d).toFixed(1)}%`:'—';
const avg=(total,samples)=>samples?total/samples:null;
const dateText=s=>s||'All time';
function card(label,value,note,tone){return `<div class="oh-eff-card"${tone?` data-tone="${tone}"`:''}><span class="label">${esc(label)}</span><strong>${esc(value)}</strong><small>${esc(note||'')}</small></div>`}
function td(value){return `<td>${esc(value)}</td>`}
function drawTable(id,items,cols,fn){$(id).innerHTML=items.length?items.map(fn).join(''):`<tr><td colspan="${cols}" class="oh-empty-row">No records for this period.</td></tr>`}
function chartBars(items,max=8){if(!items.length)return `<p class="oh-legend">No records.</p>`;const maxNum=Math.max(...items.map(x=>Number(x.count)||0),1);return items.slice(0,max).map(x=>`<div class="oh-eff-trend"><span title="${esc(x.name)}">${esc(x.name)}</span><span class="oh-eff-track"><i style="width:${(100*x.count/maxNum).toFixed(1)}%"></i></span><strong>${number(x.count)}</strong></div>`).join('')}
function drawStats(data){const c=data.counts;const notes=[];
 $('statsKpis').innerHTML=[card('Requests',number(c.requests),'Submitted during period'),card('Completed',number(c.completed),pct(c.completed,c.requests),'positive'),card('Open',number(c.open),'Unfinished'),card('Overdue',number(c.overdue),'Past due date','danger'),card('Unassigned',number(c.unassigned),'Needs allocation'),card('On-time',pct(c.onTime,c.onTimeSamples),`${number(c.onTimeSamples)} comparable`,'positive')].join('');
 $('durationKpis').innerHTML=[card('Avg. turnaround',duration(avg(c.turnaroundSum,c.turnaroundSamples)),`${number(c.turnaroundSamples)} samples · includes estimates`),card('Non-estimated avg.',duration(avg(c.actualTurnaroundSum,c.actualTurnaroundSamples)),`${number(c.actualTurnaroundSamples)} not marked estimated`),card('Avg. receive → done',duration(avg(c.processingSum,c.processingSamples)),`${number(c.processingSamples)} timed`),card('Avg. event duration',c.eventSamples?`${(c.eventDaysSum/c.eventSamples).toFixed(1)} days`:'—',`${number(c.eventSamples)} events`)].join('');
 $('staffCount').textContent=number(data.staff.length)+' staff groups';
 drawTable('staffRows',data.staff,6,r=>{
   const rate=pct(r.onTime,r.dueSamples);const dur=duration(avg(r.turnaroundSum,r.turnaroundSamples));
   return `<tr>${td(r.name)}${td(number(r.total))}${td(number(r.completed))}${td(number(r.open))}${td(rate)}${td(dur)}</tr>`;
 });
 $('officeCount').textContent=number(data.offices.length)+' offices';
 drawTable('officeRows',data.offices,5,r=>`<tr>${td(r.name)}${td(number(r.total))}${td(number(r.completed))}${td(number(r.open))}${td(number(r.overdue))}</tr>`);
 const monthly=(data.trend||[]).slice(-12).map(x=>({name:x.month,count:x.received}));
 $('monthlyChart').innerHTML=chartBars(monthly,12);
 $('statusChart').innerHTML=chartBars(data.statuses,9);
 $('typeChart').innerHTML=chartBars(data.types,9);
 $('qualityPanel').innerHTML=`<div class="oh-eff-notes"><div class="oh-metric-line"><span>Completed with timestamp</span><strong>${number(c.withCompletionTime)} / ${number(c.completed)}</strong></div><div class="oh-metric-line"><span>Estimated at 8:00 AM</span><strong>${number(c.estimatedCompletion)}</strong></div><div class="oh-metric-line"><span>Other timestamps</span><strong>${number(c.exactOrUnspecified)}</strong></div><div class="oh-metric-line"><span>Missing completion time</span><strong>${number(c.missingCompletion)}</strong></div><p>Estimated completion times use the recorded completion date at <b>8:00 AM (Philippine time)</b>. They are not actual observed completion times. Only valid time intervals are used for averages.</p></div>`;
 $('statsState').textContent=`${dateText(data.from)}${data.to?' – '+data.to:''} · ${number(c.requests)} requests · Updated ${new Date().toLocaleTimeString('en-PH',{hour:'numeric',minute:'2-digit'})}`;
 $('openReport').href='reports.html?'+new URLSearchParams({period:data.period==='90days'?'custom':data.period,...(['custom','90days'].includes(data.period)?{from:data.from,to:data.to}:{})});
}
async function loadStats(){const n=++serial,button=$('refreshStats');button.disabled=true;$('statsState').textContent='Updating…';try{const period=$('statsPeriod').value;const r=await call('getEfficiencyStatistics',{period,...(period==='custom'?{from:$('statsFrom').value,to:$('statsTo').value}:{})});if(n!==serial)return;if(!r.success)throw Error(r.message||'Statistics unavailable');drawStats(r)}catch(e){if(n===serial){$('statsState').textContent='Unable to load statistics';toast(e.message||'Unknown error','error')}}finally{if(n===serial)button.disabled=false}}
async function loadForm(){try{const r=await call('getFormStatus');if(!r.success)throw new Error(r.message||'Unavailable');$('formEnabled').checked=r.enabled===true;$('closedMessage').value=r.message||'';$('formEnabled').disabled=false;$('closedMessage').disabled=false;$('saveFormState').disabled=false;$('formState').textContent=r.enabled?'Form open':'Form closed'}catch(e){$('formState').textContent='Cannot read form status'}}
async function saveForm(){if(!confirm('Apply this form availability setting?'))return;const b=$('saveFormState');b.disabled=true;try{const r=await call('setFormStatus',{enabled:$('formEnabled').checked?'true':'false',message:$('closedMessage').value});if(!r.success)throw new Error(r.message);toast('Form setting saved');await loadForm()}catch(e){toast(e.message,'error')}finally{b.disabled=false}}
document.addEventListener('DOMContentLoaded',()=>{$('refreshStats').addEventListener('click',loadStats);$('statsPeriod').addEventListener('change',()=>{$('customRange').hidden=$('statsPeriod').value!=='custom';if($('statsPeriod').value!=='custom')loadStats()});$('applyStats').addEventListener('click',loadStats);$('saveFormState').addEventListener('click',saveForm);loadStats();loadForm()});
})();
