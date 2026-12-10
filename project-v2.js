import {gate,initChrome,call,esc,fmt,hours,duration,flash} from './v2-core.js';
const $=id=>document.getElementById(id);const rid=new URLSearchParams(location.search).get('rid')||'';let data=null,editing=false,isAdmin=false,staffOptions=[];
const system=new Set(['Timestamp','Tracking Number','Received At','Completed At','Completion Time Source','First Assigned At','Last Updated At','Archived','Ticket','Status','Assigned','Confirmation Email','Deliverable(s) Email','Close Email','Completion Date','Review Status','Supabase Synced At']);
const fields=['title','requester_email','requester_name','office','assigned_to','request_type','request_summary','date_needed','event_start','event_end'];
const labels={title:'Request Title',requester_email:'Requester Email',requester_name:'Requester',office:'Office',assigned_to:'Assigned To',request_type:'Request Type',request_summary:'Description',date_needed:'Date Needed',event_start:'Event Start',event_end:'Event End'};
const editableExtra=new Set(['Description','Request','SDG','Core Value','Size/Dimensions','Design Peg/Reference','Caption','Remarks','Project Link','Notes','Assets Drive Link','Where','Who','First Name','Last Name','Email Address','Purpose','Activity Proposal Title','Start Time','End Time','Proposal']);
function statusText(p){if(p.completed_at)return'Completed';if(p.review_status==='approved')return'Approved — final staff action';if(p.review_status==='revision_requested')return'Revision Requested';if(p.review_status==='awaiting_review')return'Waiting for requester';if(p.review_status==='pending_delivery')return'Review email queued';if(p.review_status==='delivery_failed')return'Email delivery failed';return p.status||'Pending'}
function rawFields(){const original=data?.request?.original_values||{};return Object.entries(original).filter(([key,v])=>!system.has(key)&&!fields.includes(key)&&(editing||String(v??'').trim()));}
function valueHTML(val){let v=String(val??'');if(!v)return'<span class="muted">—</span>';if(/^https:\/\//.test(v)){try{const u=new URL(v);return `<a href="${esc(u.toString())}" target="_blank" rel="noopener noreferrer">Open link ↗</a>`}catch(e){}}return esc(v)}
function inputs(){const p=data.request;return fields.map(key=>`<div class="field"><label>${labels[key]}</label>${editing?key==='request_summary'?`<textarea class="textarea" name="${key}">${esc(p[key])}</textarea>`:key==='assigned_to'?`<select class="select" name="${key}"><option value="">Unassigned</option>${p[key]&&!staffOptions.includes(p[key])?`<option selected value="${esc(p[key])}">${esc(p[key])} (previous)</option>`:''}${staffOptions.map(name=>`<option value="${esc(name)}" ${name===p[key]?'selected':''}>${esc(name)}</option>`).join('')}</select>`:`<input class="input" name="${key}" type="${key==='requester_email'?'email':key.includes('date')||key.startsWith('event_')?'date':'text'}" value="${esc(p[key]||'')}">`:`<div class="field-value">${valueHTML(p[key])}</div>`}</div>`).join('')}
function originalFields(){return rawFields().map(([key,value])=>`<div class="field"><label>${esc(key)}</label>${editing&&editableExtra.has(key)?`<textarea class="textarea" data-extra="${esc(key)}" rows="2">${esc(value)}</textarea>`:`<div class="field-value">${valueHTML(value)}</div>`}</div>`).join('')}
function reviews(){return (data.reviews||[]).map(x=>`<div class="entry"><div><strong>${esc(!x.sent_at?(x.delivery_state==='failed'?'Email failed — retry required':'Email queued — awaiting Apps Script'):x.decision==='pending'?'Awaiting requester review':x.decision==='approved'?'Approved':'Revision requested')}</strong><div class="muted">${x.sent_at?fmt(x.sent_at):'Not yet sent'} · ${esc(x.recipient_email)}</div>${x.feedback?`<p>${esc(x.feedback)}</p>`:''}${x.delivery_error?`<p class="muted">${esc(x.delivery_error)}</p><button type="button" class="btn" data-retry-review="${esc(x.id)}">Retry email</button>`:''}<div class="muted">${(x.links||[]).length} file link(s)</div></div></div>`).join('')||'<div class="empty">No deliverables queued yet.</div>'}
function activity(){return (data.activity||[]).map(x=>`<div class="entry"><div><strong>${esc(x.event_type.replaceAll('_',' '))}</strong><div class="muted">${esc(x.summary)}</div></div><small class="muted">${fmt(x.happened_at)}</small></div>`).join('')||'<div class="empty">No history yet.</div>'}
function render(){const p=data.request;$('title').textContent=p.title;$('rid').textContent=p.rid;$('status').textContent=statusText(p);$('requestFields').innerHTML=inputs();$('extraFields').innerHTML=originalFields();$('history').innerHTML=activity();$('reviews').innerHTML=reviews();
 $('times').innerHTML=`<div class="timebox"><small>Received by staff</small><strong>${fmt(p.received_at)}</strong></div><div class="timebox"><small>Completed by staff</small><strong>${fmt(p.completed_at)}</strong></div><div class="timebox"><small>Processing duration</small><strong>${duration(hours(p.received_at,p.completed_at))}</strong></div>`;
 $('archiveBtn').hidden=!isAdmin;$('archiveBtn').textContent=p.archived?'Restore request':'Archive request';
 $('editBtn').hidden=editing;$('saveEdit').hidden=!editing;$('cancelEdit').hidden=!editing;$('receiveBtn').disabled=editing||!!p.received_at||!!p.completed_at;$('completeBtn').disabled=!!p.completed_at||p.review_status!=='approved'||!p.received_at;
 $('sendBtn').disabled=!!p.completed_at||!p.received_at||p.review_status==='pending_delivery';
 $('emailTo').value=p.requester_email||'';
 $('reviewNote').textContent=p.review_status==='approved'?'Requester approved the latest deliverables. Staff may now complete this request.':p.review_status==='revision_requested'?'Requester requested changes. Send revised deliverables for another review.':p.review_status==='awaiting_review'?'Awaiting requester response to the latest email.':p.review_status==='pending_delivery'?'Email queued. The Google Apps Script sync will send it shortly.':p.review_status==='delivery_failed'?'Delivery failed. Retry the email from the history below.':'';
 }
async function reload(){if(!rid)throw Error('Missing request ID');data=await call('detail',{rid});render()}
async function run(action,payload={},message='Saved'){const buttons=document.querySelectorAll('button[data-action]');buttons.forEach(b=>b.disabled=true);try{await call(action,{rid,...payload});editing=false;await reload();flash(message);return true}catch(e){flash(e.message,'error');return false}finally{buttons.forEach(b=>b.disabled=false);if(data)render()}}
async function save(){const form=$('editForm'),patch={};for(const key of fields){const el=form.elements.namedItem(key);if(el&&String(el.value)!==String(data.request[key]||''))patch[key]=el.value;}
 const extra={};document.querySelectorAll('[data-extra]').forEach(el=>{const key=el.dataset.extra;if(el.value.trim()!==String(data.request.original_values[key]||'').trim())extra[key]=el.value});if(Object.keys(extra).length)patch.original_updates=extra;
 if(!Object.keys(patch).length){editing=false;render();return}await run('update',patch,'Project updated');}
window.addEventListener('DOMContentLoaded',async()=>{initChrome();if(!await gate())return;try{const session=await call('session');isAdmin=session.account?.role==='admin';staffOptions=Array.isArray(session.staff_options)?session.staff_options.filter(x=>typeof x==='string'&&x.trim()):[];await reload()}catch(e){flash(e.message,'error');$('title').textContent=e.message;return}
 $('editBtn').onclick=()=>{editing=true;render()};$('cancelEdit').onclick=()=>{editing=false;render()};$('saveEdit').onclick=save;
 $('archiveBtn').onclick=()=>{const archived=!data.request.archived;if(confirm((archived?'Archive':'Restore')+' this request?'))run('archive',{archived},archived?'Request archived':'Request restored')};
 $('receiveBtn').onclick=()=>{
   if(data.request.received_at||data.request.completed_at||editing)return;
   const sel=$('receiveAssignee');sel.innerHTML='<option value="">Select a staff member…</option>'+staffOptions.map(name=>`<option value="${esc(name)}">${esc(name)}</option>`).join('');
   sel.value=staffOptions.includes(data.request.assigned_to)?data.request.assigned_to:'';
   $('receiveDialog').showModal();sel.focus();
 };
 $('receiveCancel').onclick=()=>$('receiveDialog').close();
 $('receiveForm').addEventListener('submit',async event=>{
   event.preventDefault();
   const assigned_to=$('receiveAssignee').value;
   if(!staffOptions.includes(assigned_to)){flash('Choose a valid OSC staff member.','error');return;}
   const btn=$('receiveConfirm');btn.disabled=true;
   try{const ok=await run('receive',{assigned_to},'Request received. A confirmation email has been queued via Google Apps Script.');
    if(ok)$('receiveDialog').close();
   }finally{btn.disabled=false;}
 });
 $('completeBtn').onclick=()=>{if(confirm('Mark completed? The requester must have approved the latest deliverables.'))run('complete',{},'Completed timestamp saved')};
 $('reviews').addEventListener('click',e=>{const btn=e.target.closest('[data-retry-review]');if(!btn)return;if(confirm('Retry sending this email through Google Apps Script?'))run('retry-deliverables-email',{review_id:btn.dataset.retryReview},'Review email requeued');});
 $('sendBtn').onclick=async()=>{const txt=$('fileLinks').value;const links=txt.split(/\n/).map(s=>s.trim()).filter(Boolean),message=$('deliverableMessage').value,recipient_email=$('emailTo').value.trim();if(!links.length)return flash('Add at least one HTTPS deliverable link.','error');if(!confirm(`Queue ${links.length} deliverable link(s) to ${recipient_email}? Google Apps Script will send the email during the next sync.`))return;
 await run('send-deliverables',{links,message,recipient_email},'Review email queued for Google Apps Script');$('fileLinks').value='';$('deliverableMessage').value='';};
});
