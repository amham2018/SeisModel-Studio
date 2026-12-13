(()=>{const root=document.documentElement,F=document.getElementById('bFocus'),find=document.getElementById('bFind'),media=matchMedia('(prefers-color-scheme: dark)');const selector=document.getElementById('bTheme');
const palettes=[
 ['light','Light','light'],['dark','Dark','dark'],
 ['arctic','Arctic','light','#197ca5','#eaf7fa'],['sage','Sage','light','#407346','#eff5ec'],
 ['sandstone','Sandstone','light','#956018','#fbf1e2'],['lavender','Lavender','light','#754ba8','#f4edfa'],
 ['coral','Coral','light','#a84751','#fceff1'],['mint','Mint','light','#17795d','#e9f8f1'],
 ['steel','Steel','light','#475a79','#edf2f8'],['citrine','Citrine','light','#846000','#fbf5dd'],
 ['ice','Ice Blue','light','#265fbe','#eef4ff'],['rose','Rose','light','#98376a','#faedf5'],
 ['midnight','Midnight','dark','#8aa7ff','#141b30'],['forest','Forest','dark','#84c78e','#14231c'],
 ['ember','Ember','dark','#ffa780','#2b1c1b'],['plum','Plum','dark','#d3a4fc','#241a30'],
 ['ocean','Ocean','dark','#70cbef','#102633'],['graphite','Graphite','dark','#b8c6d4','#22262c'],
 ['amber','Amber','dark','#ffc678','#292217'],['aurora','Aurora','dark','#73deb0','#142621'],
 ['night-rose','Night Rose','dark','#efa6ba','#2c1d2b'],['indigo','Indigo','dark','#afabff','#1c1c35'],
];
const byId=new Map(palettes.map(theme=>[theme[0],theme]));
for(const scheme of ['light','dark']){
 const group=document.createElement('optgroup');group.label=scheme==='light'?'Light themes':'Dark themes';
 for(const [id,label,base] of palettes)if(base===scheme)group.append(new Option(label,id));
 selector.append(group);
}
let chosen=null;
try{const v=localStorage.getItem('seismodel.presentation.theme');if(byId.has(v))chosen=v;}catch{}
const themedVariables=['--accent','--bg','--bar','--panel','--seg','--line','--line2','--theme-button-edge','--theme-primary-start','--theme-primary-end'];
function theme(v,remember=false){
 const [id,,base,accent,bg]=byId.get(v);
 root.dataset.theme=base;
 if(accent){
  root.dataset.palette=id;
  const blend=(color,pct)=>'color-mix(in srgb, '+bg+' '+pct+'%, '+color+')';
  const neutral=base==='light'?'white':'#53647e';
  const values=[accent,bg,blend(neutral,70),blend(neutral,85),blend(accent,87),blend(accent,85),blend(accent,70),blend(accent,58),
   'color-mix(in srgb, '+accent+' '+(base==='dark'?37:78)+'%, #111827)','color-mix(in srgb, '+accent+' '+(base==='dark'?23:54)+'%, #111827)'];
  themedVariables.forEach((name,index)=>root.style.setProperty(name,values[index]));
 }else{
  delete root.dataset.palette;
  themedVariables.forEach(name=>root.style.removeProperty(name));
 }
 selector.value=id;
 if(remember){chosen=id;try{localStorage.setItem('seismodel.presentation.theme',id);}catch{}}
}
theme(chosen||(media.matches?'dark':'light'));
selector.addEventListener('change',()=>theme(selector.value,true));
media.addEventListener?.('change',e=>{if(!chosen)theme(e.matches?'dark':'light');});
function focus(on){if(on)root.dataset.focus='1';else delete root.dataset.focus;F.setAttribute('aria-pressed',String(on));F.textContent=on?'Exit focus':'Focus mode';}F.addEventListener('click',()=>focus(root.dataset.focus!=='1'));const panel=document.getElementById('bSearchPanel'),input=document.getElementById('bSearchInput'),results=document.getElementById('bSearchResults'),status=document.getElementById('bSearchStatus'),nav=document.getElementById('workspaceNavigation'),tabs=[...nav.querySelectorAll('.step-button')];const normalize=s=>s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'');let matches=[];function catalog(){const entries=tabs.map((node,step)=>({node,step,label:node.textContent.trim(),group:'Workflow'}));entries.push({node:document.querySelector('#advancedDisplay>summary'),step:null,label:'Advanced display',group:'Seismic section'});for(const node of document.querySelectorAll('#workspace .workflow-page label[for],#workspace .workflow-page button[id],#workspace .seismic-section label[for],#workspace .model-section label[for],#workspace .run-dock label[for],#workspace .run-dock button[id]')){const target=node.tagName==='LABEL'?document.getElementById(node.htmlFor):node;if(!target||target.type==='hidden'||target.disabled||target.hidden||node.closest('#displayPosition[hidden],#advancedDisplay [hidden]:not([role=tabpanel])'))continue;const page=node.closest('.workflow-page'),step=page?Number(page.id.slice(4)):null,label=node.textContent.trim();if(!label)continue;entries.push({node:target,step,label,group:step===null?'Workspace':tabs[step]?.textContent.trim()||'Workflow'});}return entries;}function close(restore=false){panel.hidden=true;find.setAttribute('aria-expanded','false');if(restore)find.focus();}function choose(entry){close();focus(false);if(nav.hidden)document.getElementById('workspaceMenuToggle').click();if(entry.step!==null)tabs[entry.step]?.click();const displayPanel=entry.node.closest('#advancedDisplay [role=tabpanel]');if(displayPanel)showDisplayTab(document.getElementById(displayPanel.getAttribute('aria-labelledby')));for(let p=entry.node.parentElement;p;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true;requestAnimationFrame(()=>{entry.node.scrollIntoView({block:'nearest',inline:'nearest'});entry.node.focus({preventScroll:true});});}function render(){const terms=normalize(input.value.trim()).split(/\s+/).filter(Boolean);matches=catalog().filter(e=>terms.every(term=>normalize(e.label+' '+e.group).includes(term))).slice(0,50);results.replaceChildren();for(const entry of matches){const b=document.createElement('button');b.type='button';b.append(document.createTextNode(entry.label));const small=document.createElement('small');small.textContent=entry.group;b.append(small);b.addEventListener('click',()=>choose(entry));results.append(b);}status.textContent=matches.length?matches.length+' matching tools or workflows':'No matching tools or workflows';}function open(){panel.hidden=false;find.setAttribute('aria-expanded','true');input.value='';render();input.focus();}find.addEventListener('click',()=>panel.hidden?open():close(true));input.addEventListener('input',render);panel.addEventListener('keydown',e=>{const buttons=[...results.querySelectorAll('button')],i=buttons.indexOf(document.activeElement);if(e.key==='Escape'){e.preventDefault();close(true);}else if(e.key==='ArrowDown'){e.preventDefault();buttons[Math.min(i+1,buttons.length-1)]?.focus();}else if(e.key==='ArrowUp'){e.preventDefault();if(i<=0)input.focus();else buttons[i-1]?.focus();}else if(e.key==='Enter'&&document.activeElement===input&&matches.length){e.preventDefault();choose(matches[0]);}});document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();open();}});document.addEventListener('pointerdown',e=>{if(!panel.hidden&&!panel.contains(e.target)&&!find.contains(e.target))close();});})();