/* OSC v1.7.0: lazy workspace launcher. Other tools load only when chosen. */
(()=>{'use strict';
if(window.OSC_TOOLS_MENU_DISABLED)return;
function build(){if(document.getElementById('oscToolsRoot'))return;
 const root=document.createElement('div');root.id='oscToolsRoot';
 root.innerHTML=`<button id="oscToolsToggle" class="osc-tools-button" type="button" aria-expanded="false" aria-controls="oscToolsPopup" aria-label="Open other OSC tools"><span aria-hidden="true">☷</span> Other tools</button><div id="oscToolsPopup" class="osc-tools-popup" role="navigation" aria-label="Additional OSC workspaces" hidden><div class="osc-tools-heading">Additional workspaces</div><a class="osc-tools-item" href="sdg.html"><span class="osc-tools-glyph">◎</span><span><strong>Request SDG Explorer</strong><small>Filter MCR requests by selected SDGs</small></span></a><a class="osc-tools-item" href="post-sdg-desk.html"><span class="osc-tools-glyph">◈</span><span><strong>Facebook SDG Tagging</strong><small>Tag posts, titles and core values</small></span></a><a class="osc-tools-item" href="import-posts.html"><span class="osc-tools-glyph">⇧</span><span><strong>Monthly Meta Import</strong><small>Review and import a CSV</small></span></a><a class="osc-tools-item" href="post-database.html"><span class="osc-tools-glyph">⌕</span><span><strong>Facebook Post Database</strong><small>Find and preview published posts</small></span></a><div class="osc-tools-foot">These pages remain separate to keep the main dashboard fast.</div></div>`;
 document.body.appendChild(root);
 const b=document.getElementById('oscToolsToggle'),p=document.getElementById('oscToolsPopup');
 const close=()=>{p.hidden=true;b.setAttribute('aria-expanded','false')};
 b.addEventListener('click',()=>{p.hidden=!p.hidden;b.setAttribute('aria-expanded',String(!p.hidden))});
 document.addEventListener('click',e=>{if(!root.contains(e.target))close()});
 document.addEventListener('keydown',e=>{if(e.key==='Escape')close()});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',build);else build();
})();
