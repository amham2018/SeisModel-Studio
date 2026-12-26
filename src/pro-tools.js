/* Tool windows: one function of the settings at a time, beside the seismic. The controls are the ones of the settings panel. */
const toolIcons={0:'survey',1:'earth',2:'method',3:'effects',4:'export',5:'check',6:'flow',7:'rock',8:'time',9:'pick',10:'fx',11:'notes',12:'wavelet',13:'prestack',14:'rock',15:'grains',16:'compute'};
const toolTitle=make('h2',{id:'proToolTitle',textContent:'Tool'}),toolClose=make('button',{type:'button',textContent:'Close tool window',onclick:()=>closeTool()});
let toolView=null,wasDocked=false;
// Hide everything on the page except one part and what contains it.
function whole(){for(const n of aside.querySelectorAll('.pro-aside-rest'))n.classList.remove('pro-aside-rest');for(const n of aside.querySelectorAll('.pro-only'))n.classList.remove('pro-only')}
function isolate(part){
 whole();if(!part)return;part.classList.add('pro-only');const top=part.closest('.workflow-page');
 for(let n=part;n&&n!==top;n=n.parentElement)for(const s of n.parentElement.children)if(s!==n&&!s.matches('script,style'))s.classList.add('pro-aside-rest');
 for(let d=part;d&&d!==top;d=d.parentElement)if(d.localName==='details')d.open=true;by('parameterScroll').scrollTop=0;
}
function floatTool(){
 if(shell.narrow()){shell.parameters(true);return false}
 if(!toolView){
  aside.dataset.toolWindow='studioToolWindow';aside.setAttribute('aria-labelledby','proToolTitle');aside.setAttribute('popover','manual');aside.prepend(toolTitle,toolClose);studioWindows.frame(aside);
  const b=make('button',{type:'button',className:'pro-win-show',title:'Dock beside the sections',innerHTML:icon('pane')+'<span>Dock</span>',onclick:()=>shell.parameters(true)});
  const s=make('button',{type:'button',className:'pro-win-show',title:'Spectrum of the seismic',innerHTML:icon('spectrum')+'<span>Spectrum</span>',onclick:()=>studioSpectrum.open()});
  aside.querySelector('.pro-win-tools').append(s,b);toolView=studioPreview.attach(aside,{name:()=>'tool',share:.62});if(!shell.docked())aside.removeAttribute('popover');
 }
 if(!root.hasAttribute('data-tool-window')){
  wasDocked=shell.docked();shell.float(true);aside.classList.add('pro-window');
  if(!aside.style.left){const x=(treeShown()?by('proExplorer').offsetWidth:0)+22,y=head.offsetHeight+48;studioWindows.place(aside,{left:x+'px',top:y+'px',width:Math.min(innerWidth-x-20,1060)+'px',height:Math.min(innerHeight-y-46,660)+'px'})}
  clampTool();toolView.open();
 }
 states();return true;
}
// Leave the window without closing the settings: used when they are docked again.
function leaveTool(){if(!root.hasAttribute('data-tool-window'))return;whole();toolView.close();aside.classList.remove('pro-window','pro-max');toolPlace=aside.getAttribute('style');aside.removeAttribute('style');shell.float(false);mark();states()}
let toolPlace=null;
function closeTool(){const dock=wasDocked;leaveTool();if(dock)shell.parameters(true)}
const openFloat=()=>{if(!shell.narrow()&&toolPlace&&!aside.getAttribute('style'))aside.setAttribute('style',toolPlace);return floatTool()};
function named3(title,ic){if(!root.hasAttribute('data-tool-window'))return;toolTitle.textContent=title;aside.querySelector('.pro-win-icon').innerHTML=icon(ic)}
// With a regional model, its own steps replace the survey and layer pages.
// i is a settings page. Display settings open beside the sections. find returns the part to show, or nothing for the whole page.
function openTool(i,find,title,ic){
 if(i==='display'){show('display');return}
 openFloat();root.dataset.proPage='settings';
 const own=regional()&&(i===0||i===1&&!find);if(own)one('#regionalSteps [data-regional-step="'+(i?3:0)+'"]').click();else shell.step(i);
 const part=!own&&find?.();isolate(part);mark();
 if(part&&shell.docked())part.scrollIntoView({block:'start'});
 named3(own?'Regional model':title||toolName(),own?'regional':ic||toolIcons[i]);
}
const toolName=()=>(one('.step-button[aria-selected=true]')?.textContent||'Settings').replace(/\?.*$/s,'').trim();
window.studioTool={open(){openFloat();mark();named3(regionPanel()?'Regional model':toolName(),'gear')},whole(){whole();named3(regionPanel()?'Regional model':toolName(),toolIcons[[...document.querySelectorAll('.step-button')].findIndex(b=>b.getAttribute('aria-selected')==='true')]||'gear')},leave:leaveTool,close:closeTool,show:openTool};
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&root.hasAttribute('data-tool-window')&&!document.querySelector('dialog[open]')&&!e.target.closest?.('#spectrumWindow,#proMenu')&&!root.dataset.focus&&!aside.querySelector('.studio-help-trigger[aria-expanded=true]')&&![...document.querySelectorAll(':popover-open')].some(n=>n!==aside&&n.id!=='spectrumWindow'))closeTool()},true);
// Keep the window on the screen when the browser window changes.
function clampTool(){
 if(aside.classList.contains('pro-max'))return;const r=aside.getBoundingClientRect(),w=Math.min(r.width,innerWidth-16),h=Math.min(r.height,innerHeight-16);
 if(w<r.width||h<r.height||r.right>innerWidth||r.bottom>innerHeight)studioWindows.place(aside,{width:w+'px',height:h+'px',left:Math.max(4,Math.min(r.left,innerWidth-w-8))+'px',top:Math.max(4,Math.min(r.top,innerHeight-h-8))+'px'});
}
addEventListener('resize',()=>{if(!root.hasAttribute('data-tool-window'))return;if(shell.narrow()){leaveTool();shell.parameters(true)}else clampTool()});
aside.addEventListener('submit',e=>{if(e.target.closest('.pro-preview'))e.preventDefault()});
