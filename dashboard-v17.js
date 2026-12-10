/* OSC v1.7.1.1 — compact full-width priority rows */
(()=>{'use strict';
const {call,esc,href,date,displayDate,statusClass,toast}=OSC,$=id=>document.getElementById(id);
const state={view:'action',search:'',status:'',assigned:'',page:1,limit:40,totalPages:1,busy:false,serial:0,summary:null};
function priority(r){if(r.completed||r.archived)return{label:'Completed',tone:'green'};
 if(r.unassigned)return{label:'Needs assignment',tone:'amber'};
 if(r.overdue)return{label:'Overdue',tone:'red'};
 if(/review|revision/i.test(r.status||''))return{label:'Review',tone:'violet'};
 const due=date(r.dateNeeded);if(due && (due.getTime()-Date.now())/864e5<=3 && due.getTime()+864e5>=Date.now())return{label:'Due soon',tone:'amber'};
 return{label:'In progress',tone:''};}
let noticeSignature='';
function notice(s){
 const bar=$('ohNotice'),label=$('ohNoticeText');if(!bar||!label)return;
 const overdue=Number(s.overdue||0),unassigned=Number(s.unassigned||0);
 const parts=[];
 if(overdue)parts.push(`${overdue.toLocaleString()} overdue`);
 if(unassigned)parts.push(`${unassigned.toLocaleString()} unassigned`);
 noticeSignature=`${overdue}|${unassigned}`;
 let dismissed='';try{dismissed=sessionStorage.getItem('osc_notice_dismiss_v171')||''}catch(e){}
 if(!parts.length||dismissed===noticeSignature){bar.hidden=true;return}
 label.textContent=parts.join(' · ');bar.hidden=false;
}
function renderKpis(s){notice(s);[['kpiUnassigned','unassigned'],['kpiOverdue','overdue'],['kpiReview','review'],['kpiOpen','open'],['kpiComplete','completed']].forEach(([id,key])=>$(id).textContent=Number(s[key]||0).toLocaleString());}
function renderAttention(rows){
 const el=$('attentionGrid');
 $('priorityTotal').textContent=rows.length?`${rows.length} highlighted`:'All clear';
 if(!rows.length){el.innerHTML='<div class="oh-empty">No priority requests.</div>';return}
 // One complete-width row per priority request, rather than a multi-column card grid.
 el.innerHTML=rows.map(r=>{
  const p=priority(r),title=r.title||'Untitled request';
  const due=r.dateNeeded?'Due '+displayDate(r.dateNeeded):'No due date';
  const owner=r.assigned||'Unassigned';
  const id=r.id||'No ID',office=r.office||'No office';
  return `<a class="oh-attention-item" href="${href(r)}" aria-label="Open ${esc(id)}: ${esc(title)}">
   <span class="oh-tag ${p.tone} oh-priority-status">${esc(p.label)}</span>
   <span class="oh-priority-main"><strong class="oh-priority-title" title="${esc(title)}">${esc(title)}</strong><small class="oh-priority-sub" title="${esc(office)}">${esc(id)} · ${esc(office)}</small></span>
   <span class="oh-priority-due">${esc(due)}</span>
   <span class="oh-priority-owner" title="${esc(owner)}">${esc(owner)}</span>
   <span class="oh-priority-arrow" aria-hidden="true">›</span>
  </a>`;
 }).join('');
}
function renderTable(items){const tbody=$('requestRows');if(!items.length){tbody.innerHTML='<tr><td class="oh-empty" colspan="7">No matching requests in this view.</td></tr>';return}
 tbody.innerHTML=items.map(r=>{const p=priority(r);return `<tr class="${String(r.requesterType).toLowerCase()==='student'?'student':''}"><td><span class="oh-id">${esc(r.id||`Row ${r.rowNumber}`)}</span><a class="oh-title-link" href="${href(r)}" title="${esc(r.title)}">${esc(r.title||'Untitled request')}</a><span class="oh-minor">${esc(r.requestType||'OSC request')}</span></td><td><span class="oh-tag ${p.tone}">${esc(p.label)}</span></td><td>${esc(r.office||'—')}<span class="oh-minor">${esc(r.requester||'—')}</span></td><td><span class="oh-date">${esc(displayDate(r.dateNeeded))}</span></td><td>${esc(r.assigned||'Not assigned')}</td><td><span class="oh-tag ${statusClass(r.status)}">${esc(r.status||r.ticket||'Pending')}</span></td><td><a class="oh-row-link" href="${href(r)}">Open ↗</a></td></tr>`}).join('')}
function setBusy(b){state.busy=b;$('reloadBtn').disabled=b;if(b){$('nextPage').disabled=true;$('prevPage').disabled=true}if(b)$('requestRows').innerHTML='<tr><td colspan="7" class="oh-empty">Loading the latest request list…</td></tr>'}
async function load(){const serial=++state.serial;setBusy(true);try{const r=await call('getRequestOverview',{view:state.view,page:state.page,limit:state.limit,search:state.search,status:state.status,assigned:state.assigned});if(serial!==state.serial)return;if(!r.success)throw new Error(r.message||'Could not load requests');if(!r.version)throw new Error('The Dashboard Apps Script needs the v1.7.0 deployment.');state.summary=r.summary;state.totalPages=r.totalPages;renderKpis(r.summary);renderAttention(r.attention||[]);renderTable(r.items||[]);$('recordsCount').textContent=`${r.totalMatches.toLocaleString()} records`;$('pageText').textContent=`Page ${r.page} of ${r.totalPages}`;$('prevPage').disabled=r.page<=1;$('nextPage').disabled=r.page>=r.totalPages;}
 catch(e){if(serial!==state.serial)return;console.error(e);$('requestRows').innerHTML=`<tr><td colspan="7" class="oh-empty">${esc(e.message)}<br><small>Install and deploy the included v1.7.0 Dashboard.gs first.</small></td></tr>`;toast(e.message,'error')}
 finally{if(serial===state.serial){setBusy(false);$('prevPage').disabled=state.page<=1;$('nextPage').disabled=state.page>=state.totalPages}}}
function view(v){state.view=v;state.page=1;document.querySelectorAll('.oh-tab').forEach(b=>b.classList.toggle('active',b.dataset.view===v));load();}
let timer;document.addEventListener('DOMContentLoaded',()=>{const closeNotice=$('ohNoticeDismiss');if(closeNotice)closeNotice.addEventListener('click',()=>{const bar=$('ohNotice');bar.hidden=true;try{sessionStorage.setItem('osc_notice_dismiss_v171',noticeSignature)}catch(e){}});const params=new URLSearchParams(location.search);const allowed=['action','open','all','completed','unassigned','archived'];if(allowed.includes(params.get('view')))state.view=params.get('view');document.querySelectorAll('.oh-tab').forEach(b=>{b.classList.toggle('active',b.dataset.view===state.view);b.addEventListener('click',()=>view(b.dataset.view))});document.querySelectorAll('[data-jump]').forEach(b=>b.addEventListener('click',()=>{view(b.dataset.jump);$('requestsPanel').scrollIntoView({behavior:'smooth'})}));$('reloadBtn').addEventListener('click',load);$('search').addEventListener('input',e=>{clearTimeout(timer);timer=setTimeout(()=>{state.search=e.target.value.trim();state.page=1;load()},270)});$('status').addEventListener('change',e=>{state.status=e.target.value;state.page=1;load()});$('assigned').addEventListener('change',e=>{state.assigned=e.target.value;state.page=1;load()});$('prevPage').addEventListener('click',()=>{if(state.page>1){state.page--;load()}});$('nextPage').addEventListener('click',()=>{if(state.page<state.totalPages){state.page++;load()}});
 const deep=params.get('tracking')||params.get('rid');
 if(deep){call('getRequestDetail',{rid:deep}).then(r=>{if(r.success&&r.request){location.replace(href(r.request));return}load()}).catch(()=>load());}
 else load();});
})();
