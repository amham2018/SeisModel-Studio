(()=>{const root=document.documentElement,F=document.getElementById('bFocus'),media=matchMedia('(prefers-color-scheme: dark)');const selector=document.getElementById('bTheme');

// The stored choice is independent of both the OS scheme and the scientific color maps.
const palettes=[
 ['system','System'],['graphite-pro','Graphite Pro','dark'],['carbon','Carbon','dark'],
 ['studio-light','Studio Light','light'],['high-contrast','High Contrast','dark'],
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
const byId=new Map(palettes.map(p=>[p[0],p]));
for(const [label,items] of [
 ['Workstation',palettes.slice(0,5)],
 ['Light themes',palettes.slice(5).filter(p=>p[2]==='light')],
 ['Dark themes',palettes.slice(5).filter(p=>p[2]==='dark')]
]){
 const group=document.createElement('optgroup');
 group.label=label;
 for(const [id,name] of items)group.append(new Option(name,id));
 selector.append(group);
}

const themeKey='seismodel.presentation.theme';
let chosen='studio-light';
try{
 const saved=localStorage.getItem(themeKey);
 if(byId.has(saved))chosen=saved;
}catch{}
function applyTheme(){
 const resolved=chosen==='system'?(media.matches?'graphite-pro':'studio-light'):chosen;
 const [id,,scheme,accent,background]=byId.get(resolved);
 root.dataset.theme=scheme;
 root.dataset.palette=id;
 // Keep the original named accents and backgrounds while sharing component tokens.
 if(accent){
  root.style.setProperty('--palette-accent',accent);
  root.style.setProperty('--palette-bg',background);
 }else{
  root.style.removeProperty('--palette-accent');
  root.style.removeProperty('--palette-bg');
 }
 selector.value=chosen;
}
applyTheme();
selector.addEventListener('change',()=>{
 if(!byId.has(selector.value))return;
 chosen=selector.value;
 applyTheme();
 try{localStorage.setItem(themeKey,chosen);}catch{}
});
media.addEventListener?.('change',()=>{if(chosen==='system')applyTheme();});
function focus(on){
 if(on)root.dataset.focus='1';
 else delete root.dataset.focus;
 F.setAttribute('aria-pressed',String(on));
 F.textContent=on?'Exit focus':'Focus mode';
}
F.addEventListener('click',()=>focus(root.dataset.focus!=='1'));
})();
