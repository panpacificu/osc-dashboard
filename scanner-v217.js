/* OSC integrated scanner v2.0.17. Explicit staff confirmations; never auto-completes on scan. */
import {gate,initChrome,call,esc,flash} from './v2-core.js';
import {renderTimeline} from './workflow-timeline-v217.js';
const $=id=>document.getElementById(id);
let current=null,staffNames=[],stream=null,detector=null,animationId=0,scanning=false,busy=false,lastCode='';
function parseRID(input){
 const raw=String(input||'').trim();
 if(/^RID\d{3,12}$/i.test(raw))return raw.toUpperCase();
 try{
  const u=new URL(raw);
  const fromQuery=u.searchParams.get('rid')||u.searchParams.get('requestID');
  if(fromQuery&&/^RID\d{3,12}$/i.test(fromQuery.trim()))return fromQuery.trim().toUpperCase();
 }catch(_){/* plaintext scan */}
 const match=raw.match(/(?:^|\b)(RID\d{3,12})(?:\b|$)/i);
 return match?match[1].toUpperCase():'';
}
function say(message,isError=false){const el=$('scanFeedback');el.textContent=message;el.style.color=isError?'#ad3535':'#315575';}
function closed(p){return !!p.completed_at||/^(closed|complete|completed)$/i.test(String(p.status||''));}
function renderDetails(){
 const d=current,p=d.request;
 $('scanResultSection').hidden=false;
 $('matchedTitle').textContent=p.title||'Untitled request';
 $('matchedStatus').textContent=closed(p)?'Closed':p.status||'Open';
 $('matchedStatus').className='pill '+(closed(p)?'green':'amber');
 $('matchedDetails').textContent=`${p.rid} · ${p.office||'No office'} · ${p.assigned_to||'Unassigned'}${p.archived?' · Archived':''}`;
 $('matchedLink').href=`project.html?rid=${encodeURIComponent(p.rid)}`;
 const assigned=$('scannerAssignee');
 assigned.innerHTML='<option value="">Select staff…</option>'+staffNames.map(n=>`<option value="${esc(n)}">${esc(n)}</option>`).join('');
 if(staffNames.includes(p.assigned_to))assigned.value=p.assigned_to;
 const isClosed=closed(p),archive=!!p.archived;
 for(const b of document.querySelectorAll('[data-scan-stage]')){
  const stage=b.dataset.scanStage;
  b.disabled=archive||isClosed||(stage==='receive'&&!!p.received_at)||(['in_progress','deliverables_ready'].includes(stage)&&!p.received_at);
 }
 $('refreshScannerTimeline').disabled=false;
 renderTimeline($('scanTimeline'),d);
}
async function lookup(value){
 const rid=parseRID(value);
 if(!rid){say('This code does not contain a valid OSC RID (for example RID0483).',true);return;}
 if(busy)return;
 busy=true;try{
  const d=await call('detail',{rid});current=d;$('lookupRID').value=rid;renderDetails();say(`Located ${rid}. Choose a checkpoint to record it.`);
 }catch(error){current=null;$('scanResultSection').hidden=true;$('scanTimeline').textContent='Request not found or unavailable.';say(error.message,true);}
 finally{busy=false;}
}
async function checkpoint(stage){
 if(!current||busy)return;
 const p=current.request;
 const assigned=p.assigned_to||$('scannerAssignee').value;
 if((stage==='receive'||stage==='complete')&&!staffNames.includes(assigned))return say('Select a valid OSC staff member first.',true);
 if(p.archived)return say('Restore this request before scanning a new checkpoint.',true);
 let action=stage==='receive'?'receive':stage==='complete'?'complete':'scan-checkpoint';
 let payload={rid:p.rid};
 if(action==='receive'||action==='complete')payload.assigned_to=assigned;
 else payload.stage=stage;
 const prompts={receive:'Mark request Received? This records the staff receipt and queues its confirmation email.',in_progress:'Record “Production Started” on the request timeline?',deliverables_ready:'Record “Deliverables Prepared”? This does NOT email the requester.',complete:'Complete and CLOSE this request? This queues its closing notification and cannot be undone through the scanner.'};
 if(!confirm(prompts[stage]||'Record this checkpoint?'))return;
 busy=true;document.querySelectorAll('[data-scan-stage]').forEach(b=>b.disabled=true);
 try{await call(action,payload);const d=await call('detail',{rid:p.rid});current=d;renderDetails();say('Checkpoint saved. Timeline updated.');flash('OSC scanner checkpoint saved.');}
 catch(error){say(error.message,true);flash(error.message,'error');renderDetails();}
 finally{busy=false;}
}
function stopCamera(){
 scanning=false;cancelAnimationFrame(animationId);animationId=0;
 if(stream){for(const track of stream.getTracks())track.stop();stream=null;}
 $('scanVideo').srcObject=null;$('scanCameraBox').classList.remove('is-running');$('scanCameraStatus').textContent='Camera stopped';$('startCamera').disabled=false;$('stopCamera').disabled=true;
}
async function startCamera(){
 if(scanning)return;
 if(!navigator.mediaDevices?.getUserMedia){say('Camera unavailable. Use manual Request ID lookup.',true);return;}
 if(!('BarcodeDetector' in window)){say('This browser does not support QR detection. Use manual lookup or a supported Chromium-based browser.',true);return;}
 try{
  const formats=typeof BarcodeDetector.getSupportedFormats==='function'?await BarcodeDetector.getSupportedFormats():['qr_code'];
  if(!formats.includes('qr_code'))throw new Error('QR code detection is not supported by this browser.');
  detector=new BarcodeDetector({formats:['qr_code']});
  stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});
  $('scanVideo').srcObject=stream;await $('scanVideo').play();scanning=true;
  $('scanCameraBox').classList.add('is-running');$('scanCameraStatus').textContent='Camera on';$('startCamera').disabled=true;$('stopCamera').disabled=false;
  say('Scanner ready. Hold the QR code inside the frame.');
  let lastCheck=0;
  const loop=async ts=>{
   if(!scanning)return;
   if(ts-lastCheck>250){lastCheck=ts;
    try{const codes=await detector.detect($('scanVideo'));if(codes.length){const code=codes[0].rawValue||'',rid=parseRID(code);if(rid&&rid!==lastCode){lastCode=rid;stopCamera();await lookup(rid);return;}}}catch(e){console.warn('QR detect',e);}
   }
   if(scanning)animationId=requestAnimationFrame(loop);
  };
  animationId=requestAnimationFrame(loop);
 }catch(error){say('Camera start failed: '+error.message,true);stopCamera();}
}
window.addEventListener('DOMContentLoaded',async()=>{
 initChrome();if(!await gate())return;
 try{const session=await call('session');staffNames=Array.isArray(session.staff_options)?session.staff_options:[];}
 catch(error){say(error.message,true);return;}
 $('lookupForm').onsubmit=e=>{e.preventDefault();lookup($('lookupRID').value);};
 $('startCamera').onclick=startCamera;$('stopCamera').onclick=stopCamera;
 $('refreshScannerTimeline').onclick=()=>current&&lookup(current.request.rid);
 document.querySelectorAll('[data-scan-stage]').forEach(b=>b.addEventListener('click',()=>checkpoint(b.dataset.scanStage)));
 const rid=parseRID(new URLSearchParams(location.search).get('rid')||'');if(rid)lookup(rid);
});
window.addEventListener('pagehide',stopCamera);
