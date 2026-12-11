/* Project timeline and manual refresh. Additive: preserves project-v2.js workflows. */
import {call,flash} from './v2-core.js';
import {renderTimeline} from './workflow-timeline-v217.js';
const rid=new URLSearchParams(location.search).get('rid')||'';
let loading=false,queued=false;
async function updateTimeline(){
 if(!rid||loading){queued=true;return;}
 loading=true;
 try{const result=await call('detail',{rid});renderTimeline(document.getElementById('visualTimeline'),result);}
 catch(error){const target=document.getElementById('visualTimeline');if(target)target.textContent='Unable to refresh timeline: '+error.message;}
 finally{loading=false;if(queued){queued=false;queueMicrotask(updateTimeline);}}
}
function init(){
 const button=document.getElementById('manualRefreshBtn');
 if(button)button.onclick=()=>{button.disabled=true;button.textContent='Refreshing…';location.reload();};
 const scan=document.getElementById('scanProjectBtn');
 if(scan)scan.href=`scanner.html?rid=${encodeURIComponent(rid)}`;
 const times=document.getElementById('times');
 if(!times)return;
 let tick=0;
 const watch=new MutationObserver(()=>{clearTimeout(tick);tick=setTimeout(updateTimeline,100);});
 watch.observe(times,{childList:true,subtree:false});
 if(times.children.length)updateTimeline();
}
window.addEventListener('DOMContentLoaded',init);
