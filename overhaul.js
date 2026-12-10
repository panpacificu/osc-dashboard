/* OSC v1.7.0 — shared JSONP and date helpers, no heavy dependencies. */
window.OSC=(()=>{'use strict';
 const cfg=window.OSC_DASHBOARD_CONFIG||{};
 const esc=v=>String(v??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
 const safeLink=v=>{try{const u=new URL(String(v));return /^https?:$/.test(u.protocol)?u.href:''}catch{return''}};
 let seq=0;
 function call(action,params={}){
  if(!cfg.API_URL||!/^https:\/\//.test(cfg.API_URL))return Promise.reject(new Error('Dashboard API URL missing in config.js.'));
  return new Promise((resolve,reject)=>{
   const callback='oscCallback_'+Date.now()+'_'+(++seq),script=document.createElement('script');
   let settled=false;const done=(error,data)=>{if(settled)return;settled=true;clearTimeout(timer);delete window[callback];script.remove();error?reject(error):resolve(data)};
   const qs=new URLSearchParams({...params,action,callback});
   const url=cfg.API_URL+(cfg.API_URL.includes('?')?'&':'?')+qs.toString();
   if(url.length>7500){reject(new Error('Request has too much text for a single save. Please save smaller edits in separate passes.'));return}
   const timer=setTimeout(()=>done(new Error('Connection timed out. Please check Apps Script deployment.')),35000);
   window[callback]=data=>done(null,data);
   script.onerror=()=>done(new Error('Could not contact the Dashboard Apps Script.'));
   script.src=url;document.head.appendChild(script);
  });
 }
 function date(v){
  if(!v)return null;
  if(v instanceof Date&&!Number.isNaN(v.getTime()))return v;
  const s=String(v).trim();
  // Apps Script returns yyyy-MM-dd h:mm a; parse explicitly for browser consistency.
  const m=s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?)?$/i);
  if(m){let h=Number(m[4]||0);const a=(m[7]||'').toUpperCase();if(a==='PM'&&h<12)h+=12;if(a==='AM'&&h===12)h=0;const d=new Date(Number(m[1]),Number(m[2])-1,Number(m[3]),h,Number(m[5]||0),Number(m[6]||0));return d.getFullYear()===Number(m[1])&&d.getMonth()===Number(m[2])-1&&d.getDate()===Number(m[3])?d:null}
  const d=new Date(s);return Number.isNaN(d.getTime())?null:d;
 }
 function hours(a,b){const x=date(a),y=date(b);if(!x||!y||y<x)return null;return(y-x)/36e5}
 function days(a,b){const x=date(a),y=date(b);if(!x||!y||y<x)return null;const one=Date.UTC(x.getFullYear(),x.getMonth(),x.getDate()),two=Date.UTC(y.getFullYear(),y.getMonth(),y.getDate());return Math.round((two-one)/864e5)+1}
 function displayDate(v,withTime=false){const d=date(v);if(!d)return'Not recorded';return new Intl.DateTimeFormat('en-PH',{year:'numeric',month:'short',day:'numeric',...(withTime?{hour:'numeric',minute:'2-digit'}:{})}).format(d)}
 function duration(h){if(h===null||!Number.isFinite(h))return'Not available';if(h<24)return`${Math.max(0,h).toFixed(1)} hours`;return`${(h/24).toFixed(1)} days`}
 function toast(message,type='success'){const el=document.getElementById('ohToast');if(!el){alert(message);return}el.replaceChildren();const msg=document.createElement('span');msg.textContent=message;const close=document.createElement('button');close.type='button';close.className='oh-toast-close';close.textContent='×';close.setAttribute('aria-label','Dismiss notification');close.addEventListener('click',()=>{el.hidden=true});el.append(msg,close);el.dataset.type=type;el.hidden=false;clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.hidden=true,5000)}
 function href(row){const id=typeof row==='object'?(row.id||row['Tracking Number']||''):'';const n=typeof row==='object'?row.rowNumber:row;return'project.html?row='+encodeURIComponent(n)+(id?'&rid='+encodeURIComponent(id):'')}
 function statusClass(s){const x=String(s||'').toLowerCase();return x.includes('complet')?'green':x.includes('review')||x.includes('revision')?'violet':x.includes('hold')||x.includes('pending')?'amber':x.includes('cancel')?'red':''}
 return{config:cfg,esc,safeLink,call,date,hours,days,displayDate,duration,toast,href,statusClass};
})();
