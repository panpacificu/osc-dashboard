/** OSC v2 Google Sheets bridge — keep in the existing DASHBOARD Apps Script project.
 * Unlike Dashboard.gs, this has no doGet/doPost, so it can coexist while migrating.
 * Set project Script Properties listed in docs/INSTALL.md. Never place bridge secrets in GitHub JS.
 */
const OSCV2_SHEET_TAB = 'Form Responses'; // CHANGE to your real live MCR tab before running.
const OSCV2_BATCH_SIZE = 70;
function oscV2Props_(){return PropertiesService.getScriptProperties();}
function oscV2Config_(){
  const p=oscV2Props_();const conf={
    api:p.getProperty('OSC_V2_FUNCTION_URL'),
    secret:p.getProperty('OSC_V2_BRIDGE_SECRET'),
    sheetId:p.getProperty('OSC_V2_MCR_SHEET_ID'),
    tab:p.getProperty('OSC_V2_MCR_TAB')||OSCV2_SHEET_TAB
  };
  if(!conf.api||!/^https:\/\//.test(conf.api))throw new Error('Set OSC_V2_FUNCTION_URL.');
  if(!conf.secret||conf.secret.length<24)throw new Error('Set a long OSC_V2_BRIDGE_SECRET.');
  if(!conf.sheetId)throw new Error('Set OSC_V2_MCR_SHEET_ID.');
  return conf;
}
function oscV2Sheet_(){const c=oscV2Config_();const sh=SpreadsheetApp.openById(c.sheetId).getSheetByName(c.tab);if(!sh)throw new Error('MCR tab does not match OSC_V2_MCR_TAB.');return sh;}
function oscV2Api_(action,data){const c=oscV2Config_();const reply=UrlFetchApp.fetch(c.api,{method:'post',muteHttpExceptions:true,contentType:'application/json',headers:{'x-osc-bridge-secret':c.secret},payload:JSON.stringify(Object.assign({action:action},data||{}))});let out;try{out=JSON.parse(reply.getContentText());}catch(e){throw new Error('Invalid API JSON ('+reply.getResponseCode()+')');}if(reply.getResponseCode()>=300||out.success!==true)throw new Error('Supabase bridge: '+(out.message||reply.getResponseCode()));return out;}
function oscV2Headers_(sheet){return sheet.getRange(1,1,1,sheet.getLastColumn()).getDisplayValues()[0].map(String);}
function oscV2Time_(value,field){if(!(value instanceof Date))return value==null?'':String(value);const tz='Asia/Manila';if(/^(Start Date|End Date|Date Needed|Completion Date)$/.test(field))return Utilities.formatDate(value,tz,'yyyy-MM-dd');return Utilities.formatDate(value,tz,"yyyy-MM-dd'T'HH:mm:ssXXX");}
function oscV2Row_(row,headers){const record={};headers.forEach((h,i)=>{if(h)record[h]=oscV2Time_(row[i],h)});return record;}
function oscV2Preview(){const s=oscV2Sheet_(),headers=oscV2Headers_(s);if(headers.indexOf('Tracking Number')<0)throw new Error('Missing Tracking Number header.');const p=oscV2Props_();Logger.log(JSON.stringify({sheet:s.getName(),rows:s.getLastRow()-1,headers:headers.length,cursor:Number(p.getProperty('OSC_V2_IMPORT_CURSOR')||2),connection:'Configured'},null,2));}
/** Idempotent migration/import. On existing RID, Supabase always wins: do not overwrite staff edits. */
function oscV2ImportBatch(){const s=oscV2Sheet_(),p=oscV2Props_(),headers=oscV2Headers_(s),idcol=headers.indexOf('Tracking Number');if(idcol<0)throw new Error('Tracking Number column missing');
 const start=Math.max(2,Number(p.getProperty('OSC_V2_IMPORT_CURSOR')||2)),last=s.getLastRow();if(start>last){Logger.log('Sheet intake caught up.');return {caughtUp:true,imported:0};}
 const take=Math.min(OSCV2_BATCH_SIZE,last-start+1),values=s.getRange(start,1,take,headers.length).getValues();const rows=values.map(r=>oscV2Row_(r,headers)).filter(r=>/^RID\d+$/i.test(String(r['Tracking Number']||'')));
 const result=rows.length?oscV2Api_('ingest',{rows:rows}):{imported:0,skipped:0,errors:[]};
 if(result.errors&&result.errors.length)throw new Error('Some rows rejected; cursor not advanced. Check logs without printing requester data. Error count='+result.errors.length+' first='+result.errors[0]);
 p.setProperty('OSC_V2_IMPORT_CURSOR',String(start+take));Logger.log(JSON.stringify({scanned:take,imported:result.imported,alreadyInSupabase:result.skipped,nextRow:start+take}));return result;
}
/** Run repeatedly in Apps Script editor until caught up, then install the scheduled trigger. */
function oscV2SyncOutbox(){const s=oscV2Sheet_(),headers=oscV2Headers_(s),idIdx=headers.indexOf('Tracking Number');if(idIdx<0)throw new Error('Tracking Number column missing');
 const tasks=oscV2Api_('sheet-pending',{}).items||[];if(!tasks.length)return {processed:0};
 const last=s.getLastRow(),ids=last>1?s.getRange(2,idIdx+1,last-1,1).getDisplayValues().flat():[];
 const byRid={};ids.forEach((r,i)=>{if(r)byRid[String(r).trim()]=i+2;});let done=0,failed=0;
 for(const task of tasks){const r=task.request;if(!r||!r.rid)continue;try{
   let row=byRid[r.rid];
   if(!row){const originals=r.original_values||{};const arr=headers.map(h=>originals[h]||'');arr[idIdx]=r.rid;row=s.getLastRow()+1;s.getRange(row,1,1,arr.length).setValues([arr]);byRid[r.rid]=row;}
   // Only mirror managed columns, preserving any existing request brief and supporting data.
   const titleCol=String((r.original_values||{})['Purpose']||'').trim()?'Purpose':'Activity Proposal Title';
   const changes={
     'Tracking Number':r.rid,
     'Assigned':r.assigned_to||'',
     'Office':r.office||'',
     'Email Address':r.requester_email||'',
     'Request Type':r.request_type||'',
     'Description':r.request_summary||'',
     'Status':r.status||'',
     'Ticket':r.completed_at?'Closed':'Open',
     'Review Status':r.review_status||'',
     'Supabase Synced At':new Date(),
     [titleCol]:r.title||''
   };
   // Do not erase legacy dates or email flags if Supabase does not yet have a measured timestamp.
   const editableSource=['Request','SDG','Core Value','Size/Dimensions','Design Peg/Reference','Caption','Remarks','Project Link','Notes','Assets Drive Link','Where','Who','First Name','Last Name','Start Time','End Time','Proposal'];
   const originals=r.original_values||{};
   for(const field of editableSource)if(Object.prototype.hasOwnProperty.call(originals,field) && headers.indexOf(field)>=0)changes[field]=originals[field]||'';
   if(r.date_needed)changes['Date Needed']=r.date_needed;
   if(r.event_start)changes['Start Date']=r.event_start;
   if(r.event_end)changes['End Date']=r.event_end;
   if(r.received_at)changes['Received At']=new Date(r.received_at);
   if(r.completed_at){changes['Completed At']=new Date(r.completed_at);changes['Completion Date']=String(r.completed_at).slice(0,10);}
   if(r.completion_source)changes['Completion Time Source']=r.completion_source;
   if(r.review_status&&r.review_status!=='not_sent')changes['Deliverable(s) Email']='Sent';
   // Add workflow-specific columns to right of existing headers; do not shift existing columns.
   const needed=Object.keys(changes).filter(h=>headers.indexOf(h)<0 && ['Review Status','Received At','Completed At','Completion Time Source','Supabase Synced At'].includes(h));
   for(const h of needed){headers.push(h);s.getRange(1,headers.length).setValue(h);}
   for(const [h,val] of Object.entries(changes)){const col=headers.indexOf(h)+1;if(col) s.getRange(row,col).setValue(val);}
   oscV2Api_('sheet-ack',{id:task.id,revision:task.revision,attempts:task.attempts,success:true});done++;
 }catch(e){failed++;try{oscV2Api_('sheet-ack',{id:task.id,revision:task.revision,attempts:task.attempts,success:false,error:String(e)});}catch(other){Logger.log('ACK error: '+other);}}}
 Logger.log(JSON.stringify({mirrored:done,failed:failed}));return{processed:done,failed:failed};
}
/** MailApp sender: no Resend, no file attachments, and no client-side secrets.
 * Run from a trigger owned by an OSC Google account authorized to send mail.
 * Supports retries with a DB lease; as with any mail service, an ACK/network
 * outage after send can cause a duplicate on retry. Monitor logs during cutover.
 */
function oscV2PlainMail_(html){
 return String(html||'')
  .replace(/<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi,function(_,link,text){return text.replace(/<[^>]*>/g,'')+' — '+link;})
  .replace(/<br\s*\/?\s*>/gi,'\n').replace(/<\/p\s*>/gi,'\n\n')
  .replace(/<\/li\s*>/gi,'\n').replace(/<[^>]*>/g,' ')
  .replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>')
  .replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&nbsp;/g,' ')
  .replace(/[ \t]+/g,' ').replace(/\n[ \t]+/g,'\n').trim();
}
function oscV2SyncMailOutbox(){
 const lock=LockService.getScriptLock();if(!lock.tryLock(1000)){Logger.log('Mail sync already running.');return{skipped:true};}
 try{
  if(MailApp.getRemainingDailyQuota()<=0){Logger.log("MailApp daily recipient quota exhausted. Queue remains pending.");return{sent:0,quotaExhausted:true};}
  let sent=0,failed=0;
  for(let i=0;i<15;i++){
   const job=oscV2Api_('mail-claim',{}).item;if(!job)break;
   let mailAccepted=false;
   try{
    const props=oscV2Props_();
    const settings={to:job.recipient_email,subject:job.subject,body:oscV2PlainMail_(job.html_body)||job.subject,htmlBody:job.html_body,name:props.getProperty('OSC_V2_MAIL_SENDER_NAME')||'Office of Strategic Communications'};
    const reply=props.getProperty('OSC_V2_MAIL_REPLY_TO');if(reply)settings.replyTo=reply;
    MailApp.sendEmail(settings);mailAccepted=true;
    oscV2Api_('mail-ack',{id:job.id,lease:job.lease_token,success:true});sent++;
   }catch(e){failed++;
    // If sending succeeded but the ACK failed, retry may result in a duplicate.
    if(!mailAccepted){try{oscV2Api_('mail-ack',{id:job.id,lease:job.lease_token,success:false,error:String(e).slice(0,200)});}catch(ackError){Logger.log('Mail failure ACK error for job '+job.id+': '+ackError);}}
    else Logger.log('MailApp accepted job '+job.id+' but acknowledgement is uncertain; check before re-running (duplicate possible).');
    Logger.log('Mail job '+job.id+' failed: '+e);
   }
  }
  Logger.log(JSON.stringify({mailSent:sent,mailFailures:failed}));return {sent:sent,failed:failed};
 }finally{lock.releaseLock();}
}

/** Mail queue must still run if the Google Sheet or sheet mirror is temporarily unavailable. */
function oscV2ScheduledSync(){
 // Process requester emails FIRST; intake/sheet mirroring may be slow on large sheets.
 const steps=[['MailApp email',oscV2SyncMailOutbox],['intake',oscV2ImportBatch],['sheet mirror',oscV2SyncOutbox]];
 const errors=[];
 for(const step of steps){try{step[1]();}catch(e){errors.push(step[0]+': '+String(e));Logger.log('OSC v2 sync error ['+step[0]+']: '+e);}}
 if(errors.length)throw new Error('OSC v2 sync: '+errors.join(' | '));
}

/** Creates ONE one-minute trigger. Does not modify existing triggers. */
function oscV2InstallSchedule(){oscV2Config_();const existing=ScriptApp.getProjectTriggers().filter(t=>t.getHandlerFunction()==='oscV2ScheduledSync');if(existing.length){Logger.log('Already scheduled');return;}
 ScriptApp.newTrigger('oscV2ScheduledSync').timeBased().everyMinutes(1).create();Logger.log('OSC v2 one-minute sync installed.');}
/** Safe diagnostics: read the trigger configuration without claiming or sending emails. */
function oscV2CheckAutomaticSchedule(){
 const triggers=ScriptApp.getProjectTriggers().filter(t=>t.getHandlerFunction()==='oscV2ScheduledSync');
 const info={installed:triggers.length>0,triggerCount:triggers.length,handler:'oscV2ScheduledSync',interval:'about every 1 minute'};
 Logger.log(JSON.stringify(info));return info;
}
/** Emergency stop, leaves existing Dashboard/Form/Tracker triggers untouched. */
function oscV2StopSchedule(){ScriptApp.getProjectTriggers().filter(t=>t.getHandlerFunction()==='oscV2ScheduledSync').forEach(t=>ScriptApp.deleteTrigger(t));}
/** Do not reset the cursor unless performing a controlled replay (ingestion ignores existing RIDs). */
function oscV2ResetImportCursorForMigration(){oscV2Props_().setProperty('OSC_V2_IMPORT_CURSOR','2');Logger.log('Cursor reset to row 2; no rows were changed.');}
