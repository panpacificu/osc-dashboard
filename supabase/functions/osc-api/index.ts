/** OSC v2.0.6: Supabase-first API; mail queued for Google Apps Script MailApp; Google Chat feedback notifications.
 * Deploy with verify_jwt=false; ALL privileged routes enforce auth here. Never expose SECRET/BRIDGE values.
 */
import { createClient } from 'npm:@supabase/supabase-js@2';

type Obj = Record<string, unknown>;
const PROJECT_URL = Deno.env.get('SUPABASE_URL') || '';
const SECRET = Deno.env.get('SUPABASE_SECRET_KEY') || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
const PUBLISHABLE = Deno.env.get('SUPABASE_PUBLISHABLE_KEY') || Deno.env.get('SUPABASE_ANON_KEY') || '';
const BRIDGE_SECRET = Deno.env.get('OSC_BRIDGE_SECRET') || '';
// WARNING: enabling this permits anyone who reaches the public site to use staff routes.
// Only opt in for staging or behind a genuine private access gateway.
const INTERNAL_LINK_MODE = /^(enabled|true|1)$/i.test(Deno.env.get('OSC_INTERNAL_LINK_MODE') || '');
const FRONTEND = (Deno.env.get('OSC_WEB_URL') || '').replace(/\/$/, '');
const CHAT_WEBHOOK = Deno.env.get('OSC_CHAT_WEBHOOK_URL') || '';
// Staff names are the valid receipt/assignment choices; edit via secret OSC_STAFF_NAMES
// (comma-separated) when the OSC team roster changes. No staff emails or secrets in frontend.
const DEFAULT_TEAM = ['Jann Nathaniel Jaravata','Jhovhert Bogtong','Julius Benedict Ignacio','Charlyn Libao'];
const configuredTeam = (Deno.env.get('OSC_STAFF_NAMES') || '').split(',').map(x=>x.trim()).filter(Boolean);
const TEAM = [...new Set(configuredTeam.length ? configuredTeam : DEFAULT_TEAM)]; 
const ALLOWED = (Deno.env.get('OSC_ALLOWED_ORIGINS') || FRONTEND).split(',').map(s=>s.trim()).filter(Boolean);
const db = createClient(PROJECT_URL, SECRET, {auth: {persistSession:false, autoRefreshToken:false}});
const authClient = createClient(PROJECT_URL, PUBLISHABLE || SECRET,{auth:{persistSession:false,autoRefreshToken:false}});
const esc = (value:unknown) => String(value??'').replace(/[&<>"']/g, x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]!));
const plain = (value:unknown,max=500) => String(value??'').trim().slice(0,max);
const iso = (value:unknown) => { const s=plain(value,100); if (!s) return null; const d=new Date(s);return Number.isNaN(d.getTime())?null:d.toISOString(); };
const day = (value:unknown) => {const s=plain(value,70);if(!s)return null;const m=s.match(/^\d{4}-\d{2}-\d{2}/);return m?m[0]:null;};
const err = (message:string, status=400) => new Response(JSON.stringify({success:false,message}),{status,headers:{'content-type':'application/json; charset=utf-8'}});
const ok = (body:Obj, status=200) => new Response(JSON.stringify({success:true,...body}),{status,headers:{'content-type':'application/json; charset=utf-8'}});
function originHeaders(request:Request) {const origin=request.headers.get('origin')||'';return origin&&ALLOWED.includes(origin)?{'access-control-allow-origin':origin,'access-control-allow-headers':'authorization, apikey, x-client-info, content-type, x-osc-bridge-secret','access-control-allow-methods':'GET, POST, OPTIONS','vary':'Origin'}:{'vary':'Origin'};}
async function sha256(s:string){const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s));return [...new Uint8Array(bytes)].map(b=>b.toString(16).padStart(2,'0')).join('');}
function randomToken(){const v=new Uint8Array(32);crypto.getRandomValues(v);return Array.from(v).map(n=>n.toString(16).padStart(2,'0')).join('');}
function validBridge(req:Request){const given=req.headers.get('x-osc-bridge-secret')||'';return !!BRIDGE_SECRET && given.length===BRIDGE_SECRET.length && given===BRIDGE_SECRET;}
async function staff(req:Request){const jwt=(req.headers.get('authorization')||'').replace(/^Bearer\s+/i,'');if(!jwt)throw new Error('Sign in to access the workspace.');
 const {data:verified,error:vErr}=await authClient.auth.getUser(jwt);if(vErr||!verified.user)throw new Error('Session unavailable. Refresh the page.');
 if(verified.user.is_anonymous){
   if(!INTERNAL_LINK_MODE)throw new Error('Direct entry is disabled on the server. Contact the workspace administrator.');
   // Default to staff, NOT admin, and retain per-visitor UUID for deliverable audit records.
   return {user_id:verified.user.id,email:'anonymous-session:'+verified.user.id,display_name:'OSC Staff Workspace',role:'staff',active:true};
 }
 const {data:account,error:aErr}=await db.from('osc_staff').select('user_id,email,display_name,role,active').eq('user_id',verified.user.id).maybeSingle();
 if(aErr||!account||!account.active)throw new Error('Your account is not authorized for the OSC workspace.');return account;
}
async function readBody(req:Request):Promise<Obj>{if(req.method==='GET')return Object.fromEntries(new URL(req.url).searchParams.entries());const parsed=await req.json().catch(()=>({}));if(!parsed||Array.isArray(parsed)||typeof parsed!=='object')throw new Error('Invalid JSON payload.');return parsed as Obj;}
// Deliverable messages and review notifications use the existing private OSC Google Chat webhook.
// A Chat outage must never roll back a recorded requester decision.
async function chat(message:string|Obj):Promise<boolean>{
 if(!CHAT_WEBHOOK){console.warn('OSC Chat notification skipped: OSC_CHAT_WEBHOOK_URL is not configured');return false;}
 try{
  const payload=typeof message==='string'?{text:message}:message;
  const response=await fetch(CHAT_WEBHOOK,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload)});
  if(!response.ok){console.error('OSC Chat notification failed: HTTP '+response.status);return false;}
  return true;
 }catch(e){console.error('OSC Chat notification error',String(e));return false;}
}
/** Restore the original Dashboard.gs Google Chat cardsV2 request-received layout.
 * Chat is sent when the receipt is recorded; mail remains queued for MailApp.
 * Never announce an email as sent merely because it has been queued.
 */
function requestReceivedCard(row:Obj,assignee:string):Obj{
 const orig:Obj = row.original_values && typeof row.original_values==='object' && !Array.isArray(row.original_values)
   ? row.original_values as Obj : {};
 const value=(v:unknown,max=1200)=>plain(v,max)||'—';
 const rid=value(row.rid,48);
 const title=value(row.title,240);
 const requester=plain(row.requester_name,260) ||
   [plain(orig['First Name'],120),plain(orig['Last Name'],120)].filter(Boolean).join(' ') || '—';
 const requestedOutputs=orig['Request'] || orig['Requested Output(s)'] || orig['Requested Outputs'] || '—';
 const due=day(row.date_needed);
 const dueText=due?new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'Asia/Manila'})
   .format(new Date(due+'T12:00:00+08:00')):'—';
 const fields:[string,string,boolean?][]=[
  ['Requester',value(requester,260)],
  ['Requesting Office',value(row.office,260)],
  ['Request Type',value(row.request_type,200)],
  ['Requested Output(s)',value(requestedOutputs,1500),true],
  ['Date Needed',dueText],
  ['Assigned Staff',value(assignee,140)]
 ];
 const widgets:Obj[]=fields.map(([label,text,wrap])=>({decoratedText:{topLabel:label,text:esc(text),wrapText:!!wrap}}));
 const sections:Obj[]=[{header:'New Request Summary',widgets}];
 if(FRONTEND.startsWith('https://'))sections.push({widgets:[{buttonList:{buttons:[{
  text:'OPEN OSC DASHBOARD',onClick:{openLink:{url:FRONTEND+'/project.html?rid='+encodeURIComponent(rid)}}
 }]}}]});
 return {
  text:'Request received: '+rid+' - '+title,
  cardsV2:[{cardId:'osc-received-'+rid.toLowerCase().replace(/[^a-z0-9_-]/g,'-'),card:{
   header:{title:'📥 Request Received',subtitle:esc(rid+' · '+title)},sections
  }}]
 };
}
function reviewChatMessage(rid:unknown,title:unknown,assignee:unknown,decision:string,feedback:string):string{
 const revised=decision==='revision';
 const outcome=revised?'🔁 FOR REVISION':'✅ APPROVED';
 const note=feedback.replace(/[\r\n\t]+/g,' ').replace(/\s+/g,' ').trim();
 const excerpt=note.length>1100?note.slice(0,1097)+'…':note;
 const projectUrl=FRONTEND?FRONTEND+'/project.html?rid='+encodeURIComponent(String(rid||'')):'';
 return [
  '📬 *OSC Deliverables Feedback*',
  '*Request:* '+plain(rid,40)+' — '+plain(title,160),
  '*Decision:* '+outcome,
  '*Assigned:* '+(plain(assignee,120)||'Unassigned'),
  ...(revised?['*Revision notes:* '+(excerpt||'No details supplied')]:[]),
  ...(projectUrl?['*Open project:* '+projectUrl]:[])
 ].join('\n');
}
/** Queue text-only metadata and HTML message for the existing Dashboard Google Apps Script.
 * Never call MailApp from the browser/Edge Function; only the bridge sends emails.
 * `queued` means accepted into Supabase, NOT delivered to recipient.
 */
async function queueMail(to:string,subject:string,html:string,kind:'deliverables'|'completed_notice'|'staff_feedback',requestId:string,deliverableId?:string){
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to))throw new Error('Invalid email recipient.');
 const payload:Obj={kind,request_id:requestId,recipient_email:to,subject:plain(subject,240),html_body:html};
 if(deliverableId)payload.deliverable_id=deliverableId;
 const {data,error}=await db.from('osc_mail_outbox').insert(payload).select('id').single();
 if(error)throw new Error('Could not queue Google Apps Script email: '+error.message);
 return data.id;
}
async function requireReq(rid:string){const {data,error}=await db.from('osc_requests').select('*').eq('rid',rid).maybeSingle();if(error||!data)throw new Error('Request not found.');return data;}
async function history(id:string,actor:string,event_type:string,summary:string){await db.from('osc_activity').insert({request_id:id,actor,event_type,summary:plain(summary,1000)});}
async function many(select:string){const all:Obj[]=[];for(let offset=0;offset<100000;offset+=900){const {data,error}=await db.from('osc_requests').select(select).range(offset,offset+899).order('submitted_at',{ascending:false});if(error)throw error;all.push(...(data||[]));if((data||[]).length<900)break;}return all;}
const stamp = (x:unknown)=>x?new Date(String(x)).getTime():0;
const completed = (x:Obj)=>!!x.completed_at || /^(completed|closed)$/i.test(String(x.status||''));
const active = (x:Obj)=>!completed(x)&&!x.archived;
const over = (x:Obj)=>{const d=day(x.date_needed);return active(x)&&!!d&&new Date(d+'T23:59:59+08:00').getTime()<Date.now()};
// In this dashboard, priority means intake work — NOT overdue assigned projects.
// Historical imports might have assigned staff and "Ongoing" status but no verified
// Received At. We preserve their ongoing classification without fabricating a time.
const legacyOngoing = (r:Obj) => {
 if (r.received_at || !plain(r.assigned_to,140)) return false;
 const s=plain(r.status,100).toLowerCase();
 const hasProgress=!!s && !/^(pending|new|submitted|open|unassigned|not received|awaiting receipt)$/.test(s);
 return hasProgress || (!!r.review_status && r.review_status!=='not_sent');
};
const needsIntake = (r:Obj) => active(r) && (!plain(r.assigned_to,140) || (!r.received_at && !legacyOngoing(r)));
const ongoingRequest = (r:Obj) => active(r) && !needsIntake(r);
async function list(body:Obj){
 const view=plain(body.view,30)||'ongoing',q=plain(body.q,120).toLowerCase();
 const filterStatus=plain(body.status,100).toLowerCase(),filterStaff=plain(body.assigned,150).toLowerCase();
 const page=Math.max(1,Math.min(10000,Number(body.page)||1)),size=30;
 // ONE Supabase dataset is sufficient for counts, priority list and paginated view.
 // Unlike the former query, status-only Completed legacy rows are classified correctly.
 const rows=await many('rid,status,review_status,assigned_to,completed_at,archived,date_needed,title,office,submitted_at,request_type,received_at,requester_name');
 const activeRows=rows.filter(active),pendingRows=activeRows.filter(needsIntake),ongoingRows=activeRows.filter(ongoingRequest);
 const prioritized=[...pendingRows].sort((a,b)=>{
  const priority=(x:Obj)=>!plain(x.assigned_to,140)?0:1;
  return priority(a)-priority(b) || stamp(b.submitted_at)-stamp(a.submitted_at);
 });
 let selected:Obj[];
 if(view==='ongoing'||view==='open')selected=ongoingRows;
 else if(view==='pending'||view==='unassigned')selected=view==='unassigned'?pendingRows.filter(r=>!plain(r.assigned_to,140)):pendingRows;
 else if(view==='overdue')selected=activeRows.filter(over);
 else if(view==='completed')selected=rows.filter(r=>completed(r)&&!r.archived);
 else if(view==='archived')selected=rows.filter(r=>!!r.archived);
 else selected=rows.filter(r=>!r.archived);
 if(q)selected=selected.filter(r=>[r.rid,r.title,r.office,r.requester_name,r.assigned_to].some(v=>String(v||'').toLowerCase().includes(q)));
 if(filterStatus)selected=selected.filter(r=>plain(r.status,100).toLowerCase()===filterStatus);
 if(filterStaff)selected=selected.filter(r=>filterStaff==='unassigned'?!plain(r.assigned_to,140):plain(r.assigned_to,140).toLowerCase()===filterStaff);
 const total=selected.length,pages=Math.max(1,Math.ceil(total/size));
 const safePage=Math.min(page,pages),items=selected.slice((safePage-1)*size,safePage*size);
 return {items,total,page:safePage,pages,priority:prioritized.slice(0,7),priorityTotal:prioritized.length,
  summary:{total:rows.length,completed:rows.filter(completed).length,open:activeRows.length,ongoing:ongoingRows.length,pending:pendingRows.length,
   unassigned:activeRows.filter(r=>!plain(r.assigned_to,140)).length,
   unreceived:pendingRows.filter(r=>!!plain(r.assigned_to,140)).length,
   overdue:activeRows.filter(over).length,
   awaiting:activeRows.filter(r=>r.review_status==='awaiting_review').length,
   approved:activeRows.filter(r=>r.review_status==='approved').length,
   revision:activeRows.filter(r=>r.review_status==='revision_requested').length}};
}

function philippineMonth(x:unknown){if(!x)return '';const d=new Date(String(x));if(isNaN(d.getTime()))return '';const parts=new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Manila',year:'numeric',month:'2-digit'}).formatToParts(d);return parts.find(x=>x.type==='year')?.value+'-'+parts.find(x=>x.type==='month')?.value;}
function inMonth(x:unknown,month:string){return philippineMonth(x)===month;}
function philippineDay(x:unknown){if(!x)return '';const d=new Date(String(x));if(isNaN(d.getTime()))return '';const parts=new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Manila',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(d);return [parts.find(x=>x.type==='year')?.value,parts.find(x=>x.type==='month')?.value,parts.find(x=>x.type==='day')?.value].join('-');}
async function stats(body:Obj){const month=plain(body.month,7)||philippineMonth(new Date().toISOString());if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))throw new Error('Invalid month');
 const rows=await many('rid,status,review_status,office,assigned_to,request_type,submitted_at,received_at,completed_at,date_needed,event_start,event_end,archived');
 const monthReceived=rows.filter(x=>inMonth(x.submitted_at,month));const monthCompleted=rows.filter(x=>inMonth(x.completed_at,month));
 const staffMap=new Map<string,{name:string,completed:number,avgSum:number,avgSamples:number}>();
 const officeMap=new Map<string,{name:string,completed:number}>();
 let durationSum=0,durationSamples=0,onTime=0,onTimeSamples=0,eventSum=0,eventSamples=0;
 for(const r of monthCompleted){const a=plain(r.assigned_to,140)||'Unassigned';const of=plain(r.office,160)||'Unspecified';const st=staffMap.get(a)||{name:a,completed:0,avgSum:0,avgSamples:0};st.completed++;
 const ot=officeMap.get(of)||{name:of,completed:0};ot.completed++;officeMap.set(of,ot);
 const h=stamp(r.completed_at)-stamp(r.received_at);if(r.received_at&&r.completed_at&&h>=0){durationSum+=h;durationSamples++;st.avgSum+=h;st.avgSamples++;}
 staffMap.set(a,st);
 if(r.event_start&&r.event_end){const start=new Date(String(r.event_start)+'T00:00:00+08:00').getTime(),end=new Date(String(r.event_end)+'T00:00:00+08:00').getTime();if(end>=start&&Number.isFinite(start)&&Number.isFinite(end)){eventSum+=(end-start)/86400000+1;eventSamples++;}}
 if(r.date_needed&&r.completed_at){onTimeSamples++;if(philippineDay(r.completed_at)<=String(r.date_needed).slice(0,10))onTime++;}
 }
 const types=new Map<string,number>();for(const r of monthReceived){const v=plain(r.request_type,120)||'Unspecified';types.set(v,(types.get(v)||0)+1)}
 const byDay=new Map<string,number>();for(const r of monthReceived){const d=String(r.submitted_at||'').slice(0,10);byDay.set(d,(byDay.get(d)||0)+1)}
 return {month,summary:{totalRequests:rows.length,totalCompleted:rows.filter(completed).length,receivedMonth:monthReceived.length,completedMonth:monthCompleted.length,openNow:rows.filter(active).length,unassignedNow:rows.filter(x=>active(x)&&!x.assigned_to).length,overdueNow:rows.filter(over).length,awaitingReview:rows.filter(x=>active(x)&&x.review_status==='awaiting_review').length,approvedForFinal:rows.filter(x=>active(x)&&x.review_status==='approved').length,revision:rows.filter(x=>active(x)&&x.review_status==='revision_requested').length,averageProcessingHours:durationSamples?durationSum/durationSamples/3600000:null,processingSamples:durationSamples,averageEventDays:eventSamples?eventSum/eventSamples:null,eventSamples,onTimePct:onTimeSamples?Math.round(onTime*1000/onTimeSamples)/10:null,onTimeSamples},
 staff:[...staffMap.values()].sort((a,b)=>b.completed-a.completed),offices:[...officeMap.values()].sort((a,b)=>b.completed-a.completed),types:[...types].map(([name,count])=>({name,count})).sort((a,b)=>b.count-a.count),days:[...byDay].sort().map(([day,count])=>({day,count})),
 // Includes completed record level data only for print report; no separate data-quality section.
 completedDetails:monthCompleted.map(x=>({rid:x.rid,office:x.office,assigned_to:x.assigned_to,received_at:x.received_at,completed_at:x.completed_at,status:x.status})),
 };
}
function cleanUrl(input:unknown){const raw=plain(input,1600);const u=new URL(raw);if(!['https:','http:'].includes(u.protocol)||!u.hostname.includes('.')||u.username||u.password)throw new Error('Please use valid public HTTPS links.');if(u.protocol!=='https:')throw new Error('Deliverable links must use HTTPS.');return u.toString();}
async function handleStaff(action:string,b:Obj,account:Obj){const actor=String(account.email);
 if(action==='session')return {account:{email:account.email,name:account.display_name,role:account.role},staff_options:TEAM};
 if(action==='list')return await list(b);
 if(action==='stats')return await stats(b);
 const rid=plain(b.rid,40);if(!rid)throw new Error('Missing Request ID');
 const row=await requireReq(rid);
 if(action==='detail'){
  const {data:reviews,error}=await db.from('osc_deliverables').select('id,links,message,recipient_email,sent_at,decision,feedback,decided_at').eq('request_id',row.id).order('created_at',{ascending:false});if(error)throw error;
  const {data:mailJobs,error:mailError}=await db.from('osc_mail_outbox').select('deliverable_id,state,last_error').eq('request_id',row.id).eq('kind','deliverables');if(mailError)throw mailError;
  const mailStates=new Map<string,{state:string,last_error:string}>((mailJobs||[]).map((j:Obj)=>[String(j.deliverable_id),{state:String(j.state),last_error:String(j.last_error||'')}]));
  for(const item of reviews||[]){const job=mailStates.get(item.id);item.delivery_state=job?.state||(item.sent_at?'sent':'pending');item.delivery_error=job?.state==='failed'?job.last_error:'';}
  const {data:activity}=await db.from('osc_activity').select('actor,event_type,summary,happened_at').eq('request_id',row.id).order('happened_at',{ascending:false}).limit(40);
  return {request:row,reviews:reviews||[],activity:activity||[]};
 }
 if(action==='receive'){
  if(row.completed_at)throw new Error('This request is completed.');
  if(row.received_at)throw new Error('This request is already received. To reassign it, use Edit request.');
  const assignee=plain(b.assigned_to,120);
  if(!TEAM.includes(assignee))throw new Error('Choose a valid OSC staff member from the dropdown.');
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(row.requester_email||''))
    throw new Error('The requester email is missing or invalid. Please correct it under Edit request before receiving.');
  // One atomic database transaction: staff assignment + exact timestamp + single
  // MailApp receipt acknowledgement job. The Google Chat call happens afterward.
  const subject=`OSC Request Received — ${row.rid}`;
  const body=`<div style="font-family:Arial,sans-serif;max-width:620px;margin:auto;color:#192b49"><h2>Your request has been received</h2><p>Hi ${esc(row.requester_name||'there')},</p><p>Our Office of Strategic Communications has officially received your request.</p><p><strong>Request ID:</strong> ${esc(row.rid)}<br><strong>Request:</strong> ${esc(row.title)}<br><strong>Assigned OSC staff:</strong> ${esc(assignee)}<br><strong>Received:</strong> %%OSC_RECEIVED_AT%% (Philippine time)</p><p>We will send you another email when deliverable links are ready for your review.</p><p>Thank you,<br>Office of Strategic Communications<br>Panpacific University</p></div>`;
  const {data:receipt,error}=await db.rpc('osc_receive_request',{
    p_rid:row.rid,p_assigned_to:assignee,p_actor:actor,p_subject:subject,p_html:body
  });
  if(error)throw new Error('Could not receive request: '+error.message);
  if(receipt?.already_received)throw new Error('Another staff member has already received this request. Refresh the page.');
  await chat(requestReceivedCard(row,assignee));
  return {request:await requireReq(rid),receipt_email_queued:receipt?.mail_queued===true};
 }
 if(action==='update'){
  const allowed=['title','office','requester_email','requester_name','request_type','request_summary','assigned_to','date_needed','event_start','event_end'];const patch:Obj={};for(const key of allowed)if(Object.hasOwn(b,key))patch[key]=(key==='date_needed'||key==='event_start'||key==='event_end')?day(b[key]):plain(b[key],key==='request_summary'?2000:300);
  if(patch.requester_email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(patch.requester_email)))throw new Error('Invalid requester email.');
  if(Object.hasOwn(patch,'assigned_to') && patch.assigned_to && !TEAM.includes(String(patch.assigned_to)))
    throw new Error('Choose a recognized OSC staff member.');
  if(row.received_at && Object.hasOwn(patch,'assigned_to') && !patch.assigned_to)
    throw new Error('A received request must remain assigned to an OSC staff member.');
  if(row.completed_at)throw new Error('Completed requests are read-only.');
  const extra=b.original_updates;if(extra && typeof extra==='object' && !Array.isArray(extra)){
   const editable=new Set(['Description','Request','SDG','Core Value','Size/Dimensions','Design Peg/Reference','Caption','Remarks','Project Link','Notes','Assets Drive Link','Where','Who','First Name','Last Name','Email Address','Purpose','Activity Proposal Title','Start Time','End Time','Proposal']);
   const clean:Obj={};for(const [key,value] of Object.entries(extra as Obj))if(editable.has(key))clean[key]=plain(value,4000);
   if(Object.keys(clean).length){patch.original_values={...(row.original_values||{}),...clean};if(Object.hasOwn(clean,'Email Address'))patch.requester_email=clean['Email Address'];
    if(Object.hasOwn(clean,'First Name')||Object.hasOwn(clean,'Last Name'))patch.requester_name=[clean['First Name']??row.original_values?.['First Name'],clean['Last Name']??row.original_values?.['Last Name']].filter(Boolean).join(' ');
   }
  }
  if(!Object.keys(patch).length)throw new Error('No fields provided');
  const {error}=await db.from('osc_requests').update(patch).eq('id',row.id);if(error)throw error;await history(row.id,actor,'updated',Object.keys(patch).join(', '));return {request:await requireReq(rid)};
 }
 if(action==='send-deliverables'){
  if(row.completed_at)throw new Error('Request already completed');if(!row.received_at)throw new Error('Mark the request as received first.');if(!FRONTEND.startsWith('https://'))throw new Error('OSC_WEB_URL is not configured.');
  const raw=b.links;if(!Array.isArray(raw)||raw.length<1||raw.length>12)throw new Error('Add 1–12 deliverable links.');const links=[...new Set(raw.map(cleanUrl))];
  const recipient=plain(b.recipient_email,254)||row.requester_email;if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient))throw new Error('Requester email address missing or invalid');
  const token=randomToken(),hash=await sha256(token),expires=new Date(Date.now()+14*86400000).toISOString();const msg=plain(b.message,3000);
  const {data:review,error:ins}=await db.from('osc_deliverables').insert({request_id:row.id,recipient_email:recipient,sent_by:account.user_id,links,message:msg,token_hash:hash,expires_at:expires}).select('id').single();if(ins)throw ins;
  const link=`${FRONTEND}/review.html?t=${encodeURIComponent(token)}`;
  const approveLink=link+'&choice=approved',reviseLink=link+'&choice=revision';
  const html=`<div style="font-family:Arial,sans-serif;max-width:620px;margin:auto;color:#192b49"><h2>Deliverables ready for review</h2><p>Request <strong>${esc(row.rid)} — ${esc(row.title)}</strong></p>${msg?`<p>${esc(msg)}</p>`:''}<p>Files:</p><ul>${links.map((l,i)=>`<li><a href="${esc(l)}">Deliverable ${i+1}</a></li>`).join('')}</ul><p>Please review and choose one of the options below:</p><p><a href="${esc(approveLink)}" style="display:inline-block;padding:12px 20px;background:#18815c;color:white;text-decoration:none;border-radius:8px;margin-right:8px">Approved</a> <a href="${esc(reviseLink)}" style="display:inline-block;padding:12px 20px;background:#a25a20;color:white;text-decoration:none;border-radius:8px">For revision</a></p><p>Each button opens a confirmation page. Nothing is automatically approved by opening a link. The token expires in 14 days and can only be used once.</p></div>`;
  try {await queueMail(recipient,`OSC Deliverables for Review — ${row.rid}`,html,'deliverables',row.id,review.id);}catch(e){await db.from('osc_deliverables').delete().eq('id',review.id);throw e;}
  // The bridge sets sent_at AFTER MailApp returns success; until then the review link stays unusable.
  const {error}=await db.from('osc_requests').update({status:'Preparing Review Email',review_status:'pending_delivery'}).eq('id',row.id);if(error)throw error;
  await history(row.id,actor,'deliverables_queued',`${links.length} link(s) queued for Google Apps Script email delivery`);
  return {request:await requireReq(rid),queued:true,sent:false};
 }
 if(action==='retry-deliverables-email'){
  const reviewId=plain(b.review_id,60);
  const {data:deliverable,error:rErr}=await db.from('osc_deliverables').select('id,sent_at').eq('id',reviewId).eq('request_id',row.id).maybeSingle();if(rErr||!deliverable)throw new Error('Review round not found');
  if(deliverable.sent_at)throw new Error('This email was already sent');
  const {data:job,error:jErr}=await db.from('osc_mail_outbox').select('id,state').eq('deliverable_id',reviewId).eq('kind','deliverables').maybeSingle();if(jErr||!job||job.state!=='failed')throw new Error('This email is not in a failed state.');
  const {error}=await db.from('osc_mail_outbox').update({state:'pending',attempts:0,last_error:'',available_at:new Date().toISOString()}).eq('id',job.id).eq('state','failed');if(error)throw error;
  await db.from('osc_requests').update({status:'Preparing Review Email',review_status:'pending_delivery'}).eq('id',row.id);
  return {request:await requireReq(rid),queued:true};
 }
 if(action==='complete'){
  if(row.completed_at)throw new Error('Already completed.');if(row.review_status!=='approved')throw new Error('The latest deliverables must be approved by the requester before completion.');
  if(!row.received_at)throw new Error('No staff receipt timestamp.');
  const time=new Date().toISOString();const {data:changed,error}=await db.from('osc_requests').update({completed_at:time,completion_source:'Recorded by staff',status:'Completed'}).eq('id',row.id).is('completed_at',null).select('id');if(error)throw error;if(!changed?.length)return {request:await requireReq(rid)};
  await history(row.id,actor,'completed','Staff marked request completed after approval');
  await chat(`OSC ${row.rid} completed by ${actor}`);
  if(row.requester_email){try{await queueMail(row.requester_email,`OSC Request Completed — ${row.rid}`,`<p>Your request <strong>${esc(row.rid)} — ${esc(row.title)}</strong> has been marked completed by the OSC team.</p>`,'completed_notice',row.id);}catch(e){console.error('Could not queue closing email',String(e));}}
  return {request:await requireReq(rid)};
 }
 if(action==='archive'){
  if(account.role!=='admin')throw new Error('Admin-only action');const {error}=await db.from('osc_requests').update({archived:!!b.archived}).eq('id',row.id);if(error)throw error;return {request:await requireReq(rid)};
 }
 throw new Error('Unsupported staff action.');
}
async function review(action:string,b:Obj){const token=plain(b.token,200);if(!/^[a-f0-9]{64}$/.test(token))throw new Error('Invalid review link');const hash=await sha256(token);
 if(action==='review-info'){
  const {data,error}=await db.from('osc_deliverables').select('id,request_id,links,message,recipient_email,expires_at,sent_at,decision').eq('token_hash',hash).maybeSingle();if(error||!data||!data.sent_at)throw new Error('Review link not found');
  const req=await db.from('osc_requests').select('rid,title').eq('id',data.request_id).single();
  return {rid:req.data?.rid,title:req.data?.title,links:data.links,message:data.message,expiresAt:data.expires_at,used:data.decision!=='pending',expired:new Date(data.expires_at).getTime()<Date.now()};
 }
 const choice=plain(b.decision,40),feedback=plain(b.feedback,5000);const {data,error}=await db.rpc('osc_submit_review',{p_token_hash:hash,p_decision:choice,p_feedback:feedback});if(error)throw new Error(error.message);
 const req=await db.from('osc_requests').select('rid,title,assigned_to').eq('id',data.request_id).single();
 // Notification failures never undo a submitted review. Outcome remains in the staff dashboard.
 let notified=false;const staffRows=await db.from('osc_staff').select('email,display_name').eq('active',true);
 const target=staffRows.data?.find(s=>s.display_name===req.data?.assigned_to)?.email || Deno.env.get('OSC_STAFF_NOTIFICATION_EMAIL') || '';
  if(target){try{await queueMail(target,`${choice==='approved'?'Approved':'Revision requested'} — ${req.data?.rid}`,`<p>Requester response: <strong>${esc(choice)}</strong></p><p>${esc(req.data?.rid)} — ${esc(req.data?.title)}</p>${feedback?`<p>Requested changes: ${esc(feedback)}</p>`:''}<p><a href="${esc(FRONTEND+'/project.html?rid='+encodeURIComponent(req.data?.rid||''))}">Open request</a></p>`,'staff_feedback',String(data.request_id));notified=true;}catch(e){console.error('Staff email queue failure',String(e));}}
 // The database decision is already committed by osc_submit_review. Notify only afterward.
 const chatNotified=await chat(reviewChatMessage(req.data?.rid,req.data?.title,req.data?.assigned_to,choice,feedback));
 return {decision:choice,notified,chatNotified};
}
function mapRow(raw:Obj){const o=(s:string)=>plain(raw[s],4000);const rid=o('Tracking Number')||o('requestID')||o('rid');if(!/^RID\d{3,12}$/i.test(rid))throw new Error('Invalid tracking number.');
 const completedAt=iso(raw['Completed At']);
 const historicDate=day(raw['Completion Date']);let completion=completedAt;
 // Earlier Dashboard `Received At` was automatically written on opening, not confirmed staff receipt.
 // Preserve that historic field in original_values but do NOT present it as a measured staff receipt.
 const historicalCompleted=/^(completed|closed)$/i.test(o('Status'))||o('Ticket')==='Closed';
 let source=o('Completion Time Source');
 if(!completion && historicalCompleted && historicDate){
   const estimate=new Date(historicDate+'T08:00:00+08:00');const submitted=iso(raw.Timestamp);
   if(!isNaN(estimate.getTime())&&(!submitted||estimate.getTime()>=new Date(submitted).getTime())){
     completion=estimate.toISOString();source='Estimated — 08:00 from Completion Date';
   }
 }
 // Never fabricate timestamps on ingestion. Existing backfilled time is preserved with its source label.
 const stampValue=iso(raw.Timestamp);const fallback=new Date().toISOString();
 return {rid,requester_email:o('Email Address'),requester_name:[o('First Name'),o('Last Name')].filter(Boolean).join(' '),office:o('Office'),title:o('Purpose')||o('Activity Proposal Title')||o('Request')||'Untitled request',request_type:o('Request Type'),request_summary:o('Description'),assigned_to:o('Assigned'),status:o('Status')||(o('Ticket')==='Closed'?'Completed':'Pending'),review_status:'not_sent',date_needed:day(raw['Date Needed']),event_start:day(raw['Start Date']),event_end:day(raw['End Date']),submitted_at:stampValue||fallback,received_at:null,completed_at:completion,completion_source:source||(completion?'Imported recorded timestamp':historicDate?'Completion date only — time unknown':''),archived:/^(yes|true)$/i.test(o('Archived')),original_values:raw};
}
async function bridge(action:string,b:Obj){if(action==='ingest'){
 const list=Array.isArray(b.rows)?b.rows:[];if(list.length>100)throw new Error('Maximum 100 rows per batch');let imported=0,skipped=0,errors:string[]=[];
 for(const item of list){try{const rec=mapRow(item as Obj);const {data,error}=await db.from('osc_requests').upsert(rec,{onConflict:'rid',ignoreDuplicates:true}).select('rid');if(error)throw error;if(data?.length)imported++;else skipped++;}catch(e){errors.push(String(e).slice(0,200));}}
 return {imported,skipped,errors};
 }
 if(action==='sheet-pending'){
  const {data,error}=await db.from('osc_sheet_outbox').select('id,request_id,revision,attempts').eq('state','pending').order('updated_at',{ascending:true}).limit(40);if(error)throw error;
  const reqIds=(data||[]).map(x=>x.request_id);const reqs=reqIds.length?await db.from('osc_requests').select('*').in('id',reqIds):{data:[],error:null};if(reqs.error)throw reqs.error;const map=new Map((reqs.data||[]).map(r=>[r.id,r]));return {items:(data||[]).map(x=>({...x,request:map.get(x.request_id)}))};
 }
 if(action==='mail-claim'){
  const {data,error}=await db.rpc('osc_claim_mail_outbox');if(error)throw error;
  return {item:data||null};
 }
 if(action==='mail-ack'){
  const id=Number(b.id),lease=plain(b.lease,100),success=b.success===true;
  if(!Number.isSafeInteger(id)||id<1||!/^[0-9a-f-]{36}$/i.test(lease))throw new Error('Invalid mail delivery receipt');
  const {data,error}=await db.rpc('osc_ack_mail_outbox',{p_id:id,p_lease:lease,p_success:success,p_error:plain(b.error,200)});
  if(error)throw error;return {receipt:data};
 }
 if(action==='sheet-ack'){
  const id=Number(b.id),rev=Number(b.revision),success=b.success===true;
  if(!id||!rev)throw new Error('Invalid outbox receipt');
  const {error}=await db.from('osc_sheet_outbox').update({state:success?'done':'pending',attempts:Number(b.attempts||0)+1,last_error:success?'':plain(b.error,200)}).eq('id',id).eq('revision',rev);if(error)throw error;
  return {acknowledged:true};
 }
 throw new Error('Unsupported bridge action');
}
Deno.serve(async req=>{
 const headers=originHeaders(req);if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
 try{if(req.headers.get('origin')&&!ALLOWED.includes(req.headers.get('origin')!))return new Response('Origin not allowed',{status:403,headers});
  const b=await readBody(req);const action=plain(b.action,80);
  if(!PROJECT_URL||!SECRET)throw new Error('Server is not configured.');let result:Obj;
  if(['review-info','review-submit'].includes(action))result=await review(action,b);
  else if(['ingest','sheet-pending','sheet-ack','mail-claim','mail-ack'].includes(action)){if(!validBridge(req))return new Response(JSON.stringify({success:false,message:'Bridge authorization failed'}),{status:403,headers});result=await bridge(action,b);}
  else {const account=await staff(req);result=await handleStaff(action,b,account)}
  return new Response(JSON.stringify({success:true,...result}),{status:200,headers:{...headers,'content-type':'application/json; charset=utf-8','cache-control':'no-store'}});
 }catch(e){console.error('OSC API',e);const message=e instanceof Error?e.message:'Request failed';return new Response(JSON.stringify({success:false,message}),{status:400,headers:{...headers,'content-type':'application/json; charset=utf-8','cache-control':'no-store'}});}
});
