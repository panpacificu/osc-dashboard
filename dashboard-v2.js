/* OSC v2.0.5 Dashboard — v1.7 compact UI + Supabase groups. */
import {gate,initChrome,call,esc,fmt,flash} from './v2-core.js';
const $=id=>document.getElementById(id);
const state={view:'ongoing',q:'',status:'',assigned:'',page:1,pages:1,serial:0,summary:{}};
const link=r=>`project.html?rid=${encodeURIComponent(String(r.rid||''))}`;
function completed(r){return !!r.completed_at||/^(completed|closed)$/i.test(String(r.status||''));}
function overdue(r){if(completed(r)||r.archived||!r.date_needed)return false;
 const due=String(r.date_needed).slice(0,10);return /^\d{4}-\d{2}-\d{2}$/.test(due)&&new Date(due+'T23:59:59+08:00').getTime()<Date.now();}
function pending(r){if(completed(r)||r.archived)return false;
 if(!String(r.assigned_to||'').trim())return true;
 if(r.received_at)return false;
 const s=String(r.status||'').trim().toLowerCase();
 const legacyWorking=!!s&&!/^(pending|new|submitted|open|unassigned|not received|awaiting receipt)$/.test(s);
 return !legacyWorking&&(!r.review_status||r.review_status==='not_sent');
}
function label(r){
 if(completed(r))return['Completed','green'];
 if(pending(r))return !String(r.assigned_to||'').trim()?['Needs assignment','amber']:['Awaiting receipt','amber'];
 if(r.review_status==='revision_requested')return['Revision','red'];
 if(r.review_status==='approved')return['Approved','green'];
 if(r.review_status==='awaiting_review')return['With requester','violet'];
 if(overdue(r))return['Overdue','red'];
 return[String(r.status||'Ongoing'),''];
}
function priorityRow(r){const [name,tone]=label(r),due=r.date_needed?'Due '+fmt(r.date_needed,true):'No due date';
 return `<a class="oh-attention-item" href="${link(r)}" aria-label="Open ${esc(r.rid)}: ${esc(r.title)}">
  <span class="oh-tag ${tone} oh-priority-status">${esc(name)}</span>
  <span class="oh-priority-main"><strong class="oh-priority-title" title="${esc(r.title||'')}">${esc(r.title||'Untitled request')}</strong>
  <small class="oh-priority-sub">${esc(r.rid||'No ID')} · ${esc(r.office||'No office')}</small></span>
  <span class="oh-priority-due">${esc(due)}</span><span class="oh-priority-owner">${esc(r.assigned_to||'Unassigned')}</span>
  <span class="oh-priority-arrow" aria-hidden="true">›</span></a>`;
}
function tableRow(r){const [name,tone]=label(r);
 return `<tr><td><span class="oh-id">${esc(r.rid)}</span><a class="oh-title-link" href="${link(r)}" title="${esc(r.title||'')}">${esc(r.title||'Untitled request')}</a><span class="oh-minor">${esc(r.request_type||'OSC request')}</span></td>
 <td><span class="oh-tag ${tone}">${esc(name)}</span></td>
 <td>${esc(r.office||'—')}<span class="oh-minor">${esc(r.requester_name||'—')}</span></td>
 <td><span class="oh-date">${r.date_needed?esc(fmt(r.date_needed,true)):'—'}</span></td>
 <td>${esc(r.assigned_to||'Unassigned')}</td>
 <td><span class="oh-tag ${tone}">${esc(r.status||name)}</span></td>
 <td><a class="oh-row-link" href="${link(r)}">Open ↗</a></td></tr>`;
}
let noticeSignature='';
function renderNotice(s){const overdueCount=Number(s.overdue||0),pendingCount=Number(s.pending||0);
 noticeSignature=`${pendingCount}|${overdueCount}`;
 const parts=[];if(pendingCount)parts.push(`${pendingCount.toLocaleString()} pending intake`);if(overdueCount)parts.push(`${overdueCount.toLocaleString()} overdue`);
 let previous='';try{previous=sessionStorage.getItem('osc_v205_notice')||''}catch(_){}
 $('ohNotice').hidden=!parts.length||previous===noticeSignature;$('ohNoticeText').textContent=parts.join(' · ');
}
function renderKpis(s){const mapping={kpiPending:s.pending,kpiOverdue:s.overdue,kpiReview:s.awaiting,kpiOpen:s.ongoing,kpiComplete:s.completed};
 for(const [id,count] of Object.entries(mapping))$(id).textContent=Number(count||0).toLocaleString();renderNotice(s);}
function renderPriority(r){const rows=r.priority||[],total=Number(r.priorityTotal||rows.length);
 $('prioritySection').hidden=total===0;
 $('priorityTotal').textContent=`${total.toLocaleString()} pending`;
 $('attentionGrid').innerHTML=rows.map(priorityRow).join('');
 $('seeAllPending').hidden=total<=rows.length;
}
function renderTable(r){const rows=r.items||[];$('requestRows').innerHTML=rows.length?rows.map(tableRow).join(''):'<tr><td colspan="7" class="oh-empty">No requests in this view.</td></tr>';
 $('recordsCount').textContent=`${Number(r.total||0).toLocaleString()} records`;
 state.pages=Number(r.pages||1);state.page=Number(r.page||1);
 $('pageText').textContent=`Page ${state.page} of ${state.pages}`;
 $('prevPage').disabled=state.page<=1;$('nextPage').disabled=state.page>=state.pages;}
function setView(view){state.view=view;state.page=1;document.querySelectorAll('[data-view]').forEach(el=>el.classList.toggle('active',el.dataset.view===view));load();}
async function load(){const seq=++state.serial,btn=$('reloadBtn');btn.disabled=true;
 $('requestRows').innerHTML='<tr><td colspan="7" class="oh-empty">Loading requests…</td></tr>';
 try{const result=await call('list',{view:state.view,page:state.page,q:state.q,status:state.status,assigned:state.assigned});
 if(seq!==state.serial)return;state.summary=result.summary||{};
 renderKpis(state.summary);renderPriority(result);renderTable(result);
 }catch(e){if(seq!==state.serial)return;console.error(e);flash(e.message,'error');$('requestRows').innerHTML=`<tr><td colspan="7" class="oh-empty">${esc(e.message)}</td></tr>`;}
 finally{if(seq===state.serial)btn.disabled=false;}}
window.addEventListener('DOMContentLoaded',async()=>{initChrome();if(!await gate())return;
 const params=new URLSearchParams(location.search);const allowed=['ongoing','all','pending','completed','archived','overdue'];
 if(allowed.includes(params.get('view')))state.view=params.get('view');
 document.querySelectorAll('[data-view]').forEach(el=>{el.classList.toggle('active',el.dataset.view===state.view);el.addEventListener('click',()=>setView(el.dataset.view));});
 document.querySelectorAll('[data-view-jump]').forEach(el=>el.addEventListener('click',()=>{setView(el.dataset.viewJump);$('requestsPanel').scrollIntoView({behavior:'smooth',block:'start'});}));
 $('seeAllPending').addEventListener('click',()=>{setView('pending');$('requestsPanel').scrollIntoView({behavior:'smooth',block:'start'});});
 $('reloadBtn').addEventListener('click',load);
 $('ohNoticeDismiss').addEventListener('click',()=>{$('ohNotice').hidden=true;try{sessionStorage.setItem('osc_v205_notice',noticeSignature)}catch(_){}});
 let timeout;$('search').addEventListener('input',ev=>{clearTimeout(timeout);timeout=setTimeout(()=>{state.q=ev.target.value.trim();state.page=1;load();},260);});
 $('assigned').addEventListener('change',ev=>{state.assigned=ev.target.value;state.page=1;load();});
 $('status').addEventListener('change',ev=>{state.status=ev.target.value;state.page=1;load();});
 $('prevPage').addEventListener('click',()=>{if(state.page>1){state.page--;load();}});
 $('nextPage').addEventListener('click',()=>{if(state.page<state.pages){state.page++;load();}});
 load();
});
