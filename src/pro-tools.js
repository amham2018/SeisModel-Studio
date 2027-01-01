/* Settings of the chosen object, beside the sections. A command can show one part of a page. */
let toolTitle='';
function whole(){for(const n of aside.querySelectorAll('.pro-aside-rest'))n.classList.remove('pro-aside-rest');for(const n of aside.querySelectorAll('.pro-only'))n.classList.remove('pro-only');toolTitle=''}
function isolate(part){
 whole();if(!part)return;part.classList.add('pro-only');const top=part.closest('.workflow-page');
 for(let n=part;n&&n!==top;n=n.parentElement)for(const s of n.parentElement.children)if(s!==n&&!s.matches('script,style'))s.classList.add('pro-aside-rest');
 for(let d=part;d&&d!==top;d=d.parentElement)if(d.localName==='details')d.open=true;by('parameterScroll').scrollTop=0;
}
function leaveTool(){}
// Method and wavelet are two parts of one page. Each one shows only what belongs to it.
function waveView(name){
 const p=by('step2');if(!p.dataset.view){const own=n=>{while(n&&n.parentElement!==p&&!n.parentElement?.matches('#step2>.grid'))n=n.parentElement;n?.classList.add('wv-pulse')};for(const id of ['freq','wave','ormsbyControls','klauderControls','wavePhase','sourceTitle','waveletDisplay'])own(by(id));for(const n of p.querySelectorAll('[data-wave]'))own(n)}
 p.dataset.view=name;p.querySelector('h2').firstChild.textContent=name==='pulse'?'Wavelet ':'Method ';
}
// With a regional model, its own steps replace the survey and layer pages.
// i is a settings page. Display settings open beside the sections. find returns the part to show, or nothing for the whole page.
function openTool(i,find,title){
 if(i==='display'){show('display');return}
 if(studioWindows.front)studioWindows.leave();if(!shell.docked())shell.parameters(true);root.dataset.proPage='settings';
 if(i===2)waveView(title==='Wavelet'?'pulse':'method');const own=regional()&&(i===0||i===1&&!find);if(own)one('#regionalSteps [data-regional-step="'+(i?3:0)+'"]').click();else shell.step(i);
 const part=!own&&find?.();isolate(part);if(part||i===2)toolTitle=title||(i===2?'Method':'');mark();
 const k=find&&i===3&&/Feature|Fault|Bod/.test(title||'')?'earth':i===3&&/Ghost|Multiple|Secondary|Attenuation/.test(title||'')?'waves':stageOfPage[i];const q=stages[k].parts.find(a=>a[0]===title||(title||'').startsWith(a[0]));if(stageOn!==k||q)stage(k,q?.[0]||stages[k].parts[0][0]);
}
window.studioTool={open(){if(!shell.docked())shell.parameters(true);mark()},whole(){whole();mark()},leave(){},close(){shell.parameters(false)},show:openTool};
aside.addEventListener('submit',e=>{if(e.target.closest('.pro-preview'))e.preventDefault()});
