import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
const cfg=window.OSC_V2_CONFIG||{};
export const configured=!!(cfg.SUPABASE_URL&&cfg.PUBLISHABLE_KEY);
export const auth=configured?createClient(cfg.SUPABASE_URL,cfg.PUBLISHABLE_KEY,{auth:{persistSession:true,autoRefreshToken:true}}):null;
export const apiUrl=cfg.SUPABASE_URL?`${cfg.SUPABASE_URL.replace(/\/$/,'')}/functions/v1/${cfg.EDGE_FUNCTION_NAME||'osc-api'}`:'';
export const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const fmt=(v,dateOnly=false)=>{if(!v)return'—';const d=new Date(String(v));if(isNaN(d.getTime()))return String(v);return new Intl.DateTimeFormat('en-PH',{timeZone:'Asia/Manila',year:'numeric',month:'short',day:'numeric',...(dateOnly?{}:{hour:'numeric',minute:'2-digit'})}).format(d)};
export const monthNow=()=>{const parts=new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Manila',month:'2-digit',year:'numeric'}).formatToParts(new Date());return`${parts.find(x=>x.type==='year').value}-${parts.find(x=>x.type==='month').value}`};
export const hours=(from,to)=>from&&to?Math.max(0,(new Date(to)-new Date(from))/3600000):null;
export const duration=h=>h==null||!Number.isFinite(h)?'—':h<24?`${h.toFixed(1)} h`:`${(h/24).toFixed(1)} days`;
export function flash(text,type='success'){let el=document.getElementById('v2toast');if(!el){el=document.createElement('div');el.id='v2toast';el.className='toast';el.setAttribute('role','status');document.body.append(el)}el.textContent=text;el.className='toast '+type;el.hidden=false;clearTimeout(flash.timer);flash.timer=setTimeout(()=>el.hidden=true,5400)}
export async function call(action,body={},publicRoute=false){if(!configured)throw Error('Supabase is not configured. Edit v2-config.js first.');let token='';if(!publicRoute){const {data}=await auth.auth.getSession();token=data?.session?.access_token||'';if(!token)throw Error('Sign in to continue.');}
 const r=await fetch(apiUrl,{method:'POST',headers:{'content-type':'application/json',...(token?{authorization:`Bearer ${token}`}:{})},body:JSON.stringify({action,...body}),cache:'no-store'});
 const j=await r.json().catch(()=>({success:false,message:`Server returned ${r.status}`}));if(!r.ok||j.success!==true)throw Error(j.message||'Request failed');return j;
}
/**
 * Direct-entry staging mode: no visible password screen.
 * Browser obtains an anonymous Supabase Auth JWT silently. The server MUST
 * explicitly allow these JWTs via OSC_INTERNAL_LINK_MODE=enabled.
 * A URL is NOT an access control. Protect the site at the network level before
 * enabling this against real requesters' personal information.
 */
export async function gate(){
 const app=document.querySelector('[data-v2-app]');
 if(!app)return false;
 const overlay=document.getElementById('v2authOverlay');
 const notice=(title,message)=>{
   if(overlay){overlay.hidden=false;overlay.innerHTML=`<div class="login-card"><h1>${esc(title)}</h1><p class="muted small">${esc(message)}</p></div>`;}
 };
 if(!configured){notice('Setup required','Add your Supabase project URL and public publishable key to v2-config.js.');return false;}
 notice('Opening workspace','Connecting to the OSC request database…');
 try{
   let {data,error}=await auth.auth.getSession();
   if(error)throw error;
   if(!data?.session){
     const signed=await auth.auth.signInAnonymously();
     if(signed.error)throw new Error('Automatic entry is not enabled in Supabase Authentication. Enable Anonymous Sign-Ins for staging.');
   }
   let result;
   try{result=await call('session');}
   catch(e){
     // A previously stored invalid session may be present; retry once with a new anonymous identity.
     if(data?.session){
       await auth.auth.signOut();
       const signed=await auth.auth.signInAnonymously();
       if(signed.error)throw signed.error;
       result=await call('session');
     }else throw e;
   }
   app.hidden=false;
   if(overlay)overlay.hidden=true;
   document.querySelectorAll('[data-user-name]').forEach(el=>el.textContent=result.account?.name||'OSC Workspace');
   return true;
 }catch(e){
   notice('Connection unavailable', e instanceof Error?e.message:String(e));
   flash(e instanceof Error?e.message:String(e),'error');
   return false;
 }
}
export function initChrome(){document.getElementById('toolsFab')?.addEventListener('click',()=>{const n=document.getElementById('toolsFlyout');if(n){n.hidden=!n.hidden;document.getElementById('toolsFab').setAttribute('aria-expanded',String(!n.hidden))}});document.addEventListener('keydown',e=>{if(e.key==='Escape'){const n=document.getElementById('toolsFlyout');if(n)n.hidden=true}})}
