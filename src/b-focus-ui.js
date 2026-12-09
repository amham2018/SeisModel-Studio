(()=>{
const root=document.documentElement,F=document.getElementById('bFocus'),find=document.getElementById('bFind');
const picker=document.getElementById('studioTheme'),media=matchMedia('(prefers-color-scheme: dark)');
const storageKey='seismodel.presentation.theme';
const schemes={light:'light',dark:'dark',sand:'light',ocean:'dark',forest:'dark',violet:'light',glacier:'light',graphite:'dark',rose:'light',midnight:'dark',pearl:'light',jade:'light',ember:'dark',indigo:'dark'};
try{
 const saved=localStorage.getItem(storageKey);
 if(Object.hasOwn(schemes,saved))picker.value=saved;
}catch{}
function applyTheme(){
 const chosen=picker.value;
 const scheme=schemes[chosen]||(media.matches?'dark':'light');
 root.dataset.colorScheme=scheme;
 root.dataset.theme=chosen==='system'?scheme:chosen;
}
applyTheme();
picker.addEventListener('change',()=>{
 applyTheme();
 try{
  if(picker.value==='system')localStorage.removeItem(storageKey);
  else localStorage.setItem(storageKey,picker.value);
 }catch{}
});
media.addEventListener?.('change',()=>{if(picker.value==='system')applyTheme();});
function focus(on){if(on)root.dataset.focus='1';else delete root.dataset.focus;F.setAttribute('aria-pressed',String(on));F.textContent=on?'Exit focus':'Focus mode';}F.addEventListener('click',()=>focus(root.dataset.focus!=='1'));const panel=document.getElementById('bSearchPanel'),input=document.getElementById('bSearchInput'),results=document.getElementById('bSearchResults'),status=document.getElementById('bSearchStatus'),nav=document.getElementById('workspaceNavigation'),tabs=[...nav.querySelectorAll('.step-button')];const normalize=s=>s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'');let matches=[];function catalog(){const entries=tabs.map((node,step)=>({node,step,label:node.textContent.trim(),group:'Workflow'}));for(const node of document.querySelectorAll('#workspace .workflow-page label[for],#workspace .workflow-page button[id],#workspace .seismic-section label[for],#workspace .model-section label[for],#workspace .run-dock label[for],#workspace .run-dock button[id]')){const target=node.tagName==='LABEL'?document.getElementById(node.htmlFor):node;if(!target||target.type==='hidden'||target.disabled||target.hidden)continue;const page=node.closest('.workflow-page'),step=page?Number(page.id.slice(4)):null,label=node.textContent.trim();if(!label)continue;entries.push({node:target,step,label,group:step===null?'Workspace':tabs[step]?.textContent.trim()||'Workflow'});}return entries;}function close(restore=false){panel.hidden=true;find.setAttribute('aria-expanded','false');if(restore)find.focus();}function choose(entry){close();focus(false);if(nav.hidden)document.getElementById('workspaceMenuToggle').click();if(entry.step!==null)tabs[entry.step]?.click();for(let p=entry.node.parentElement;p;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true;requestAnimationFrame(()=>{entry.node.scrollIntoView({block:'nearest',inline:'nearest'});entry.node.focus({preventScroll:true});});}function render(){const terms=normalize(input.value.trim()).split(/\s+/).filter(Boolean);matches=catalog().filter(e=>terms.every(term=>normalize(e.label+' '+e.group).includes(term))).slice(0,50);results.replaceChildren();for(const entry of matches){const b=document.createElement('button');b.type='button';b.append(document.createTextNode(entry.label));const small=document.createElement('small');small.textContent=entry.group;b.append(small);b.addEventListener('click',()=>choose(entry));results.append(b);}status.textContent=matches.length?matches.length+' matching tools or workflows':'No matching tools or workflows';}function open(){panel.hidden=false;find.setAttribute('aria-expanded','true');input.value='';render();input.focus();}find.addEventListener('click',()=>panel.hidden?open():close(true));input.addEventListener('input',render);panel.addEventListener('keydown',e=>{const buttons=[...results.querySelectorAll('button')],i=buttons.indexOf(document.activeElement);if(e.key==='Escape'){e.preventDefault();close(true);}else if(e.key==='ArrowDown'){e.preventDefault();buttons[Math.min(i+1,buttons.length-1)]?.focus();}else if(e.key==='ArrowUp'){e.preventDefault();if(i<=0)input.focus();else buttons[i-1]?.focus();}else if(e.key==='Enter'&&document.activeElement===input&&matches.length){e.preventDefault();choose(matches[0]);}});document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();open();}});document.addEventListener('pointerdown',e=>{if(!panel.hidden&&!panel.contains(e.target)&&!find.contains(e.target))close();});})();