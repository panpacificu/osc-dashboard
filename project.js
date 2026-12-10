/* OSC v1.7.0 — full-page project view and edit, no modal. */
(()=>{'use strict';
const $=id=>document.getElementById(id),{esc,call,displayDate,hours,days,duration,statusClass,safeLink,toast}=OSC;
const params=new URLSearchParams(location.search);
const row=Number(params.get('row')),rid=params.get('rid')||'';
let project=null,headers=[],editing=false,busy=false;
const GROUPS={
 overview:['Activity Proposal Title','Purpose','Description','Request Type','Request','SDG','Core Value'],
 requester:['First Name','Last Name','Email Address','Office','Requester Type','Adviser Name','Adviser Email','Who'],
 schedule:['Start Date','End Date','Start Time','End Time','Where','Date Needed'],
 creative:['Size/Dimensions','Design Peg/Reference','Proposal','Assets Drive Link','Caption','Remarks','Facebook Post Links'],
 management:['Assigned','Ticket','Status','Project Link','Notes','Confirmation Email','Deliverable(s) Email','Close Email','Completion Date'],
 audit:['Tracking Number','Timestamp','First Assigned At','Received At','Completed At','Completion Time Source','Last Updated At','Archived']
};
const SYSTEM=new Set([...GROUPS.audit,'Facebook Post Links','Completion Date']);
// Completion Date remains editable for legacy compatibility, but precise Completed At stays immutable.
SYSTEM.delete('Completion Date');
const OPTIONS={
 'Assigned':['','Jann Nathaniel Jaravata','Jhovhert Bogtong','Julius Benedict Ignacio','Charlyn Libao'],
 'Ticket':['','Open','Closed'],
 'Status':['','Pending','Ongoing','For Review','Revision','Completed','On Hold','Cancelled'],
 'Confirmation Email':['','Not Sent','Sent'],
 'Deliverable(s) Email':['','Not Sent','Sent'],
 'Close Email':['','Not Sent','Sent']
};
const DATES=new Set(['Start Date','End Date','Date Needed','Completion Date']);
const LONG=new Set(['Description','Caption','Remarks','Notes','Design Peg/Reference','Assets Drive Link','Proposal','Facebook Post Links']);
const LABELS={'Timestamp':'Submitted at','Received At':'Received / opened at','Completed At':'Completed at','First Assigned At':'First assigned at','Last Updated At':'Last updated at','Completion Time Source':'Completion timestamp type','Tracking Number':'Request ID'};
function setBusy(state){busy=state;['saveBtn','bottomSave','editBtn','completeBtn','archiveBtn'].forEach(id=>{const el=$(id);if(el)el.disabled=state||!project||(id==='completeBtn'&&(/^(closed)$/i.test(project?.Ticket||'')||/completed/i.test(project?.Status||'')))})}
function isArchived(p){return /^(yes|true|archived|hidden)$/i.test(String(p.Archived||''))}
function getTitle(p){return p.Purpose||p['Activity Proposal Title']||p.Request||'Untitled request'}
function textValue(field,value){if(!String(value??'').trim())return'<span class="oh-value missing">Not provided</span>';const url=safeLink(value);if(url && (/link|assets|proposal|reference/i.test(field)))return `<a href="${esc(url)}" rel="noopener noreferrer" target="_blank">Open attached link ↗</a>`;return `<div class="oh-value">${esc(value)}</div>`}
function editor(field,value){const v=String(value??'');if(OPTIONS[field])return `<select class="oh-select" data-field="${esc(field)}">${OPTIONS[field].map(x=>`<option value="${esc(x)}" ${v===x?'selected':''}>${esc(x||'Select…')}</option>`).join('')}</select>`;
 if(DATES.has(field)){const iso=v.match(/^\d{4}-\d{2}-\d{2}/)?.[0]||'';return`<input class="oh-input" data-field="${esc(field)}" type="date" value="${esc(iso)}">`}
 if(LONG.has(field)||v.length>125)return `<textarea class="oh-textarea" data-field="${esc(field)}" rows="4">${esc(v)}</textarea>`;
 return `<input class="oh-input" data-field="${esc(field)}" type="${/email address|adviser email/i.test(field)?'email':'text'}" value="${esc(v)}">`;
}
function renderGroup(name,id){let keys=GROUPS[name].filter(k=>headers.includes(k));if(!keys.length){$(id).innerHTML='<div class="oh-legend">No fields in the source Sheet for this section.</div>';return}
 $(id).innerHTML=keys.map(k=>{const v=project[k]??'';return `<div class="oh-field ${LONG.has(k)?'wide':''}"><label>${esc(LABELS[k]||k)}${SYSTEM.has(k)&&editing?' · locked':''}</label>${editing&&!SYSTEM.has(k)?editor(k,v):textValue(k,v)}</div>`}).join('')}
function life(){const steps=[['Submitted','Timestamp'],['First assigned','First Assigned At'],['Received / opened','Received At'],['Completed','Completed At']];$('timeline').innerHTML=steps.map(([label,key])=>`<div class="oh-step"><span class="oh-step-dot ${project[key]?'done':''}"></span><div><strong>${label}</strong><small>${esc(displayDate(project[key],true))}</small></div></div>`).join('');
 const metrics=[['Intake → first assignment',hours(project.Timestamp,project['First Assigned At'])],['Intake → received',hours(project.Timestamp,project['Received At'])],['Received → completion',hours(project['Received At'],project['Completed At'])],['Total turnaround',hours(project.Timestamp,project['Completed At'])]];
 let html='<h2>Time & duration</h2>'+metrics.map(([name,value])=>`<div class="oh-metric-line"><span>${esc(name)}</span><strong>${duration(value)}</strong></div>`).join('');
 const eventDays=days(project['Start Date'],project['End Date']);html+=`<div class="oh-metric-line"><span>Event length</span><strong>${eventDays===null?'Not available':eventDays+' calendar day'+(eventDays===1?'':'s')}</strong></div>`;
 if(/estimated/i.test(String(project['Completion Time Source']||''))) html+='<div class="oh-caution">Completion at 8:00 AM is an estimate based on the recorded completion date, not an observed completion time.</div>';
 $('timings').innerHTML=html;
}
function render(){if(!project)return;$('crumbId').textContent=project['Tracking Number']||`Row ${row}`;$('projectId').textContent=project['Tracking Number']||`REQUEST ROW ${row}`;$('projectTitle').textContent=getTitle(project);$('projectMeta').textContent=[project['First Name'],project['Last Name']].filter(Boolean).join(' ')+' · '+(project.Office||'Unspecified office');$('projectStatus').textContent=project.Status||project.Ticket||'Pending';$('projectStatus').className='oh-tag '+statusClass(project.Status);$('archiveBtn').textContent=isArchived(project)?'Restore request':'Archive request';$('completeBtn').disabled=busy||/^(closed)$/i.test(project.Ticket)||/completed/i.test(project.Status);$('archiveBtn').disabled=busy;
 for(const [group,id] of Object.entries({overview:'overviewFields',requester:'requesterFields',schedule:'scheduleFields',creative:'creativeFields',management:'managementFields',audit:'auditFields'}))renderGroup(group,id);
 const known=new Set(Object.values(GROUPS).flat());const extra=headers.filter(k=>k&&!known.has(k)&&!['Facebook Post Links'].includes(k));$('extraSection').hidden=extra.length===0;$('extraFields').innerHTML=extra.map(k=>`<div class="oh-field"><label>${esc(k)}</label>${textValue(k,project[k]||'')}</div>`).join('');
 life();['saveBtn','bottomSave','cancelBtn','bottomCancel'].forEach(id=>$(id).classList.toggle('oh-hidden',!editing));$('editBtn').classList.toggle('oh-hidden',editing);$('saveNote').textContent=editing?'Save updates to write changes to the MCR Sheet.':'Select Edit request to update fields.'}
async function load(){if(!row||row<2){$('projectError').hidden=false;$('projectError').textContent='No valid request row provided. Open a request from the Dashboard.';return}setBusy(true);try{const res=await call('getRequestDetail',{rowNumber:row,rid});if(!res.success)throw new Error(res.message||'Unable to load project');project=res.request;headers=res.headers||[];editing=false;render();$('editBtn').disabled=false;}catch(e){$('projectError').hidden=false;$('projectError').textContent=e.message;toast(e.message,'error')}finally{setBusy(false)}}
function enterEdit(){if(!project||busy)return;editing=true;render();$('saveBtn').focus()}
function cancelEdit(){editing=false;render()}
function changes(){const edits={};document.querySelectorAll('[data-field]').forEach(el=>{const name=el.dataset.field;const now=el.value.trim();const prev=String(project[name]||'').trim();if(now!==prev)edits[name]=now});return edits}
function batchUpdates(obj){const workflow=['Assigned','Ticket','Status'];const pairs=Object.entries(obj).sort((a,b)=>(workflow.includes(a[0])?1:0)-(workflow.includes(b[0])?1:0));const batches=[];let current={};for(const [k,v] of pairs){const trial={...current,[k]:v};const size=encodeURIComponent(JSON.stringify(trial)).length;if(size>2600&&Object.keys(current).length){batches.push(current);current={[k]:v}}else current=trial;if(encodeURIComponent(JSON.stringify(current)).length>5400)throw new Error(`${k} is too long to save by URL. Shorten it before saving.`)}if(Object.keys(current).length)batches.push(current);return batches}
async function save(){if(!project||busy)return;const updates=changes();const keys=Object.keys(updates);if(!keys.length){editing=false;render();toast('No changes to save.');return}
 if(('Ticket' in updates)&&/^(open|closed)$/i.test(updates.Ticket)&&!confirm('Changing the ticket state can trigger an email and Google Chat notification. Proceed?'))return;
 setBusy(true);try{const batches=batchUpdates(updates);for(let i=0;i<batches.length;i++){const res=await call('updateRequest',{rowNumber:project.rowNumber,expectedRid:project['Tracking Number'],updates:JSON.stringify(batches[i])});if(!res.success)throw new Error(res.message||'Save failed')}
 const r=await call('getRequestDetail',{rowNumber:project.rowNumber,rid:project['Tracking Number']});if(!r.success)throw new Error(r.message||'Could not verify saved request');project=r.request;headers=r.headers;editing=false;render();toast(`${keys.length} field${keys.length>1?'s':''} saved successfully.`)}catch(e){toast(`Save failed: ${e.message}`,'error')}finally{setBusy(false)}}
async function action(kind){if(!project||busy)return;if(editing){toast('Save or cancel your edits first.','error');return}const isComplete=kind==='complete',isRestore=isArchived(project);if(!confirm(isComplete?'Mark this request as completed? This can send the closing email.':isRestore?'Restore this request?':'Archive this request?'))return;setBusy(true);try{const response=await call(isComplete?'markCompleted':isRestore?'unarchiveRequest':'archiveRequest',{rowNumber:project.rowNumber,rid:project['Tracking Number']});if(!response.success)throw new Error(response.message||'Action failed');const r=await call('getRequestDetail',{rowNumber:project.rowNumber,rid:project['Tracking Number']});if(!r.success)throw new Error(r.message);project=r.request;headers=r.headers;render();toast(isComplete?'Request completed.':isRestore?'Request restored.':'Request archived.')}catch(e){toast(e.message,'error')}finally{setBusy(false)}}
document.addEventListener('DOMContentLoaded',()=>{$('editBtn').addEventListener('click',enterEdit);$('saveBtn').addEventListener('click',save);$('bottomSave').addEventListener('click',save);$('cancelBtn').addEventListener('click',cancelEdit);$('bottomCancel').addEventListener('click',cancelEdit);$('completeBtn').addEventListener('click',()=>action('complete'));$('archiveBtn').addEventListener('click',()=>action('archive'));$('printProject').addEventListener('click',()=>{if(editing)cancelEdit();window.print()});load()});
})();
