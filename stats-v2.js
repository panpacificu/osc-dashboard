/* OSC Statistics v2.0.17 — compact reporting + active staff form control. */
import {gate,initChrome,call,esc,flash,monthNow,duration} from './v2-core.js';
const $=id=>document.getElementById(id);
let canManageForm=false;
const num=v=>Number(v||0).toLocaleString('en-PH');
const perc=v=>v==null?'—':Number(v).toFixed(1)+'%';
const kpi=(name,value)=>`<div class="kpi"><label>${esc(name)}</label><strong>${esc(value)}</strong></div>`;
function bars(rows,key,max=32){
 if(!rows?.length)return'<div class="empty">No data for this period.</div>';
 const vals=rows.slice(0,max),maximum=Math.max(1,...vals.map(r=>Number(r[key])||0));
 return `<div class="bars">${vals.map(r=>`<div class="barrow"><span title="${esc(r.name||r.day)}">${esc(r.name||r.day)}</span><div class="track"><i style="width:${(Number(r[key]||0)/maximum*100).toFixed(1)}%"></i></div><strong>${num(r[key])}</strong></div>`).join('')}</div>`;
}
function draw(d){
 const s=d.summary||{};
 $('reportPeriod').textContent=d.label||'Selected period';
 $('reportMonth').textContent=d.label||'Selected period';
 $('trendTitle').textContent=d.period==='month'?'Daily requests':'Monthly requests';
 $('metrics').innerHTML=[
  kpi('Requests submitted',num(s.totalRequests)),kpi('Completed tickets',num(s.completedMonth)),
  kpi('Open from period',num(s.openNow)),kpi('Overdue',num(s.overdueNow)),
  kpi('Awaiting review',num(s.awaitingReview)),kpi('Direct completions',num(s.directCompletions))
 ].join('');
 const undated=$('statsUndatedNote');
 if(undated){undated.hidden=!s.undatedLegacyCompletions;undated.textContent=`${num(s.undatedLegacyCompletions)} historical closed request(s) lack a verified completion timestamp; grouped by submission date for this period.`;}
 $('durationMetrics').innerHTML=[
  kpi('Avg. Receive → Complete',duration(s.averageProcessingHours)),kpi('On-time completion',perc(s.onTimePct)),
  kpi('Unassigned',num(s.unassignedNow)),kpi('Approved for final',num(s.approvedForFinal)),
  kpi('Revision requested',num(s.revision)),kpi('Avg. event duration',s.averageEventDays==null?'—':Number(s.averageEventDays).toFixed(1)+' days')
 ].join('');
 $('staffRows').innerHTML=d.staff?.length?d.staff.map(r=>`<tr><td>${esc(r.name)}</td><td><strong>${num(r.completed)}</strong></td><td>${duration(r.avgSamples?r.avgSum/r.avgSamples/3600000:null)}</td></tr>`).join(''):'<tr><td colspan="3" class="empty">No completions.</td></tr>';
 $('officeRows').innerHTML=d.offices?.length?d.offices.map(r=>`<tr><td>${esc(r.name)}</td><td><strong>${num(r.completed)}</strong></td></tr>`).join(''):'<tr><td colspan="2" class="empty">No completions.</td></tr>';
 $('dailyBars').innerHTML=bars(d.trend||[],'count',32);
 $('typeBars').innerHTML=bars(d.types||[],'count',10);
 $('generated').textContent=new Intl.DateTimeFormat('en-PH',{timeZone:'Asia/Manila',dateStyle:'long',timeStyle:'short'}).format(new Date());
}
function syncFilter(){ $('quarter').hidden=$('period').value!=='quarter'; $('month').hidden=$('period').value!=='month'; }
function filterArgs(){return {year:Number($('year').value),period:$('period').value,quarter:Number($('quarter').value),selected_month:Number($('month').value)};}
async function load(){const button=$('loadStats');button.disabled=true;try{draw(await call('stats',filterArgs()));}catch(error){flash(error.message,'error');console.error(error);}finally{button.disabled=false;}}
async function loadForm(){
 const status=$('formControlStatus'),toggle=$('formEnabled'),message=$('closedMessage'),save=$('saveForm');
 try{
  const response=await call('form-status'),form=response.form;
  const open=form.enabled===true;
  status.textContent=open?'Open':'Closed';status.className='pill '+(open?'green':'red');
  toggle.checked=form.requestedOpen===true;
  message.value=form.closedMessage||'';
  const emergencyEnabled=form.emergencyGateEnabled===true;
  const note=emergencyEnabled
    ? 'Staff can change availability immediately. The public form is blocked by Supabase when closed.'
    : 'Supabase emergency switch is OFF. Set OSC_FORM_SUBMISSIONS_ENABLED=enabled once in Edge Function Secrets; afterward you can use this control anytime.';
  $('formControlMessage').textContent=(canManageForm?'':'Read-only: staff session not authorized. ')+note;
  toggle.disabled=!canManageForm||!emergencyEnabled;
  message.disabled=!canManageForm;
  save.disabled=!canManageForm;
 }catch(error){status.textContent='Unavailable';$('formControlMessage').textContent=error.message;toggle.disabled=true;message.disabled=true;save.disabled=true;}
}
async function saveForm(){
 if(!canManageForm)return;
 const enabled=$('formEnabled').checked;
 if(!confirm(`${enabled?'Open':'Close'} the OSC Request Form for new submissions?`))return;
 const button=$('saveForm');button.disabled=true;
 try{await call('form-set-status',{enabled,message:$('closedMessage').value});flash(enabled?'Request form is now open.':'Request form is now closed.');}
 catch(error){flash(error.message,'error');}
 finally{await loadForm();}
}
window.addEventListener('DOMContentLoaded',async()=>{
 initChrome();if(!await gate())return;
 const now=monthNow(),year=Number(now.slice(0,4)),month=Number(now.slice(5));
 for(let y=year+1;y>=2018;y--) $('year').insertAdjacentHTML('beforeend',`<option value="${y}">${y}</option>`);
 for(let m=1;m<=12;m++) $('month').insertAdjacentHTML('beforeend',`<option value="${m}">${new Intl.DateTimeFormat('en-PH',{month:'long'}).format(new Date(2026,m-1,15))}</option>`);
 const params=new URLSearchParams(location.search);
 $('year').value=params.get('year')||String(year);
 $('period').value=['year','quarter','month'].includes(params.get('period'))?params.get('period'):'year';
 $('quarter').value=params.get('quarter')||String(Math.ceil(month/3));
 $('month').value=params.get('month_number')||String(month);
 syncFilter();
 $('loadStats').onclick=load;
 for(const id of ['year','period','quarter','month']) $(id).onchange=()=>{syncFilter();load();};
 $('goReport').onclick=()=>location.href=`reports.html?month=${$('year').value}-${String($('month').value).padStart(2,'0')}`;
 $('saveForm').onclick=saveForm;
 try{const session=await call('session');canManageForm=session.permissions?.can_manage_form===true;}
 catch(error){flash(error.message,'error');}
 await Promise.all([load(),loadForm()]);
});
