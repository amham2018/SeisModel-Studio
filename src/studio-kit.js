/* Shared parts of the interpretation windows: the window itself, its fields, plots, maps and long calculations. */
const studioKit=(()=>{
'use strict';
const PAPER={'--text':'#17211b','--muted':'#5b6a63','--line':'#d5ddd9','--line2':'#aab7b0','--panel':'#ffffff','--accent':'#0a6b43','--font':'Helvetica, Arial, sans-serif'};
let paper=false;const css=k=>paper&&PAPER[k]||getComputedStyle(document.documentElement).getPropertyValue(k).trim();
const clip=(v,a,b)=>Math.max(a,Math.min(b,v)),fmt=(v,d=3)=>Number.isFinite(v)?Number(v.toPrecision(d)).toLocaleString('en-US'):'–',rest=()=>new Promise(r=>setTimeout(r));
const mix=(a,b,t)=>a.map((v,i)=>Math.round(v+(b[i]-v)*t)),ramp=(...s)=>t=>{t=clip(t,0,1)*(s.length-1);const i=Math.min(s.length-2,Math.floor(t));return mix(s[i],s[i+1],t-i)};
const teal=ramp([236,244,241],[78,164,150],[8,58,74]),earthy=ramp([246,226,170],[196,140,80],[84,50,60]),two=ramp([42,98,196],[240,242,241],[200,72,20]),COLOURS=['#d9660b','#2a62c4','#a5348a','#0a8a5b','#b3401f','#5a5fc7','#8a7a12','#1b8aa0'];

/* Fields as text for a window */
const tidy=s=>String(s).replace(/[&<>"]/g,k=>'&#'+k.charCodeAt(0)+';'),more=o=>(o.hint?' title="'+tidy(o.hint)+'"':'')+(o.wide?' class="wide"':'')+(o.data?' '+o.data:'');
const field={
 number:(id,label,value,o={})=>'<label'+more(o)+'>'+tidy(label)+'<input type="number" id="'+id+'" value="'+(value??'')+'" step="'+(o.step??'any')+'"'+(o.min!==undefined?' min="'+o.min+'"':'')+(o.max!==undefined?' max="'+o.max+'"':'')+(o.empty?' placeholder="'+tidy(o.empty)+'"':'')+'></label>',
 text:(id,label,value='',o={})=>'<label'+more(o)+'>'+tidy(label)+'<input type="text" id="'+id+'" maxlength="'+(o.max||200)+'" value="'+tidy(value)+'"></label>',
 choice:(id,label,list,o={})=>'<label'+more(o)+'>'+tidy(label)+'<select id="'+id+'">'+list.map(v=>Array.isArray(v)?v:[v,v]).map(([v,t])=>'<option value="'+tidy(v)+'"'+(v===o.value?' selected':'')+'>'+tidy(t)+'</option>').join('')+'</select></label>',
 tick:(id,label,on,o={})=>'<label class="rsTick'+(o.wide?' wide':'')+'"'+(o.hint?' title="'+tidy(o.hint)+'"':'')+'><input type="checkbox" id="'+id+'"'+(on?' checked':'')+'> '+tidy(label)+'</label>',
 slide:(id,label,o={})=>'<label'+more(o)+'>'+tidy(label)+' <input type="range" id="'+id+'" min="'+(o.min??0)+'" max="'+(o.max??1)+'" step="'+(o.step??1)+'" value="'+(o.value??0)+'"></label><output id="'+id+'At"></output>',
 button:(id,label,o={})=>'<button type="button" id="'+id+'"'+(o.main?' class="primary" data-ui-role="primary"':'')+(o.hint?' title="'+tidy(o.hint)+'"':'')+'>'+tidy(label)+'</button>',
 file:(id,types)=>'<input type="file" id="'+id+'" accept="'+types+'" hidden multiple aria-label="File">',
 grid:(...list)=>'<div class="rsGrid">'+list.join('')+'</div>',head:t=>'<h3>'+tidy(t)+'</h3>',note:id=>'<p id="'+id+'" class="skPlan" role="status"></p>',
 plot:(id,label,o='')=>'<canvas id="'+id+'" role="img" aria-label="'+tidy(label)+'" '+o+'></canvas>'
};
// A window with settings on the left, plots on the right and a line of buttons below.
function dialog({id,title,side='',view='',main,foot='',tabs=null}){
 const box=document.createElement('dialog');box.id=id;box.className='skWindow';box.setAttribute('aria-labelledby',id+'Title');
 box.innerHTML='<strong id="'+id+'Title">'+tidy(title)+'</strong><button type="button" id="'+id+'Close">Close</button><div class="rsMain'+(side?'':' skWide')+'">'+(side?'<form class="rsSide" id="'+id+'Form">'+side+'</form>':'')+'<div class="rsPlots">'+(view||tabs?'<div class="rsView">'+(tabs?'<div class="skTabs" role="tablist" aria-label="'+tidy(title)+'">'+tabs.map(([k,t],i)=>'<button type="button" role="tab" data-tab="'+k+'" aria-selected="'+!i+'">'+tidy(t)+'</button>').join('')+'</div>':'')+view+'</div>':'')+main+'</div></div><div class="rsFoot"><span id="'+id+'Status" role="status" class="skStatus"></span>'+foot+'</div>';
 document.body.append(box);const all=q=>[...box.querySelectorAll(q)],hooks={};let tab=tabs?.[0][0];$(id+'Close').onclick=()=>box.close();
 if(side){$(id+'Form').onsubmit=e=>e.preventDefault()}
 for(const t of ['input','change','keydown'])box.addEventListener(t,e=>{hooks[t]?.(e);e.stopPropagation()});
 const show=()=>{for(const n of all('[data-in]'))n.hidden=!n.dataset.in.split(' ').includes(tab);for(const b of all('[data-tab]'))b.setAttribute('aria-selected',String(b.dataset.tab===tab))};
 for(const b of all('[data-tab]'))b.onclick=()=>{tab=b.dataset.tab;show();hooks.tab?.(tab)};show();
 let frame=0;const redraw=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{if(box.open)try{hooks.draw?.()}catch(e){say(e.message,true)}})};new ResizeObserver(redraw).observe(box.querySelector('.rsPlots'));document.addEventListener('studio-units',redraw);
 const say=(t,bad=false)=>{const n=$(id+'Status');n.textContent=t;n.classList.toggle('skBad',bad)};
 const guard=f=>async(...a)=>{try{return await f(...a)}catch(e){if(e)say(e.message,true)}},click=(k,f)=>{$(k).onclick=guard(f)};
 const files=(button,input,f)=>{$(button).onclick=()=>$(input).click();$(input).onchange=guard(async()=>{const list=[...$(input).files];$(input).value='';if(list.length)await f(list)})};
 box.addEventListener('close',()=>hooks.close?.());
 return {box,hooks,say,guard,click,files,redraw,all,get tab(){return tab},pick(k){tab=k;show();hooks.tab?.(k)},open(){if(!box.open){box.showModal();hooks.open?.()}redraw()},close(){box.close()}};
}
// Number of a field, or an error with its name.
function read(id,what){const n=$(id),label=what||(n.closest('label')?.firstChild.textContent||id).trim();if(n.value==='')throw Error(label+': enter a number.');if(!n.checkValidity())throw Error(label+': '+n.validationMessage);return Number(n.value)}
const set=(id,v)=>{const n=$(id);if(n!==document.activeElement)n.value=v};

/* Plots */
const FEET=3.28083989501312,unit=(label,feet)=>!feet?[1,label]:/\(m\)/.test(label)?[FEET,label.replace('(m)','(ft)')]:/\(km\)/.test(label)?[FEET,label.replace('(km)','(kft)')]:[1,label];
function plot(cv,title,{x,y,xlabel='',ylabel='',L=58,R=14,T=26,B=36}){
 if(typeof cv==='string')cv=$(cv);const {ctx:c,w,h}=studioPlotCanvas(cv),W=Math.max(20,w-L-R),H=Math.max(20,h-T-B),X=v=>L+(v-x[0])/((x[1]-x[0])||1)*W,Y=v=>T+(v-y[0])/((y[1]-y[0])||1)*H,feet=!!window.studioMapping?.feet;
 c.clearRect(0,0,w,h);if(paper){c.fillStyle='#fff';c.fillRect(0,0,w,h)}c.textAlign='left';c.textBaseline='alphabetic';c.fillStyle=css('--text');c.font='600 11px '+css('--font');c.fillText(title,L,15);
 return {c,cv,L,T,W,H,X,Y,w,h,x,y,used:L+c.measureText(title).width+14,at(e){const p=studioPlotPointer(cv,e),u=(p.x-L)/W,v=(p.y-T)/H;return u>=0&&u<=1&&v>=0&&v<=1?{x:x[0]+u*(x[1]-x[0]),y:y[0]+v*(y[1]-y[0]),px:p.x,py:p.y}:null},
  inside(f){c.save();c.beginPath();c.rect(L,T,W,H);c.clip();f(c);c.restore()},
  axes(){
   const [kx,lx]=unit(xlabel,feet),[ky,ly]=unit(ylabel,feet);c.strokeStyle=css('--line2')||css('--line');c.lineWidth=1;c.strokeRect(L+.5,T+.5,W-1,H-1);c.font='10.5px '+css('--font');c.fillStyle=css('--muted');c.textAlign='center';
   for(const t of studioTicks(Math.min(...x)*kx,Math.max(...x)*kx,Math.max(2,W/80))){c.fillRect(X(t/kx),T+H,1,4);c.fillText(t,X(t/kx),T+H+16)}c.fillText(lx,L+W/2,T+H+30);c.textAlign='right';
   for(const t of studioTicks(Math.min(...y)*ky,Math.max(...y)*ky,Math.max(2,H/38))){c.fillRect(L-4,Y(t/ky),4,1);c.fillText(t,L-7,Y(t/ky)+4)}c.save();c.translate(12,T+H/2);c.rotate(-Math.PI/2);c.textAlign='center';c.fillText(ly,0,0);c.restore();c.textAlign='left';
  }};
}
function scale(f,lo,hi,tone,suffix=''){const {c,L,W,T}=f;lo=fmt(lo);hi=fmt(hi)+suffix;c.font='10.5px '+css('--font');const b=c.measureText(hi).width,bar=Math.min(96,L+W-b-6-f.used-c.measureText(lo).width-10);if(bar<24)return;const x=L+W-b-6-bar;c.fillStyle=css('--muted');c.textAlign='left';c.fillText(hi,L+W-b,T-10);c.textAlign='right';c.fillText(lo,x-5,T-10);for(let i=0;i<bar;i++){c.fillStyle='rgb('+tone(i/bar)+')';c.fillRect(x+i,T-18,1.6,8)}c.textAlign='left'}
function names(f,list){const {c,L,W,T}=f;c.font='10.5px '+css('--font');let e=L+W;for(const [n,colour] of [...list].reverse()){const w=c.measureText(n).width;if(e-w-14<f.used)break;c.textAlign='right';c.fillStyle=css('--text');c.fillText(n,e,T-10);e-=w+14;c.fillStyle=colour;c.fillRect(e,T-19,10,10);e-=12}c.textAlign='left'}
const tag=(c,t,x,y)=>{c.setLineDash([]);c.font='600 10.5px '+css('--font');c.lineJoin='round';c.lineWidth=3;c.strokeStyle='#fff';c.strokeText(t,x,y);c.fillStyle='#17211b';c.fillText(t,x,y)};
const message=(f,t)=>{const {c}=f;c.fillStyle=css('--muted');c.font='11px '+css('--font');c.textAlign='center';c.fillText(t,f.L+f.W/2,f.T+f.H/2);c.textAlign='left'};
function curve(f,n,x,y,colour,width=2,dash=[]){f.inside(c=>{c.strokeStyle=colour;c.lineWidth=width;c.setLineDash(dash);c.lineJoin='round';c.beginPath();let on=false;for(let i=0;i<n;i++){const v=y(i);if(!Number.isFinite(v)){on=false;continue}c[on?'lineTo':'moveTo'](f.X(x(i)),f.Y(v));on=true}c.stroke();c.setLineDash([])})}
// A map with one colour per cell. Row 0 is at the bottom.
function cells(f,nx,ny,tone,soft=false){const cv=document.createElement('canvas');cv.width=nx;cv.height=ny;const a=new ImageData(nx,ny);for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const t=tone(i,ny-1-j);a.data.set(t?[...t,255]:[214,219,215,255],4*(j*nx+i))}cv.getContext('2d').putImageData(a,0,0);f.c.imageSmoothingEnabled=soft;f.c.drawImage(cv,f.L,f.T,f.W,f.H);f.c.imageSmoothingEnabled=true}
function contours(f,a,nx,ny,levels){
 const put=[];f.inside(c=>{c.lineWidth=1;c.strokeStyle='#17211b';c.globalAlpha=.75;const px=(i,j)=>[f.L+(i+.5)/nx*f.W,f.T+f.H-(j+.5)/ny*f.H];
  for(const l of levels){let best=null;c.beginPath();for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){const q=[[i,j],[i+1,j],[i+1,j+1],[i,j+1]],v=q.map(([x,y])=>a[y*nx+x]-l),e=[];if(!v.every(Number.isFinite))continue;for(let k=0;k<4;k++){const s=v[k],t=v[(k+1)%4];if(s<0!==t<0){const r=s/(s-t),b=q[(k+1)%4];e.push(px(q[k][0]+r*(b[0]-q[k][0]),q[k][1]+r*(b[1]-q[k][1])))}}
    for(let k=0;k+1<e.length;k+=2){c.moveTo(...e[k]);c.lineTo(...e[k+1]);const [x,y]=e[k];if(x>f.L+30&&x<f.L+f.W-30&&y>f.T+14&&y<f.T+f.H-10){const far=Math.min(90,...put.map(([p,r])=>Math.hypot(p-x,1.8*(r-y))));if(!best||far>best[2])best=[x,y,far]}}}
   c.stroke();if(best&&best[2]>=34)put.push([best[0],best[1],l])}
  c.globalAlpha=1;c.font='10px '+css('--font');c.textAlign='center';for(const [x,y,l] of put){c.lineWidth=3;c.strokeStyle='#fffd';c.strokeText(Math.round(l),x,y+3);c.fillStyle='#17211b';c.fillText(Math.round(l),x,y+3)}c.textAlign='left'});
}
const range=a=>{let lo=Infinity,hi=-Infinity;for(const v of a)if(Number.isFinite(v)){if(v<lo)lo=v;if(v>hi)hi=v}return lo<=hi?[lo,hi]:[0,1]};
// Level that 99 of 100 samples stay below.
const strong=a=>{const s=[],jump=Math.max(1,Math.floor(a.length/20000));for(let i=0;i<a.length;i+=jump)if(a[i])s.push(Math.abs(a[i]));s.sort((p,q)=>p-q);return s[Math.floor(.99*(s.length-1))]||1};
// Seismic traces get(i, j) of nx by ns samples, between traces i0–i1 and samples j0–j1.
function seismic(f,get,nx,ns,{i0=0,i1=nx,j0=0,j1=ns-1,level=1,look=null}={}){
 const {image,left,top}=studioRaster(f.c,f.L,f.T,f.W,f.H),field=studioInterpolate(get,Array.from({length:image.width},(_,i)=>clip(i0+(i+.5)*(i1-i0)/image.width-.5,0,nx-1)),Array.from({length:image.height},(_,j)=>clip(j0+(j+.5)*(j1-j0)/image.height,0,ns-1)),nx,ns);
 studioRecolor(image,field,(look?.scale??1)/level,look?.lut||paletteLUT());f.c.putImageData(image,left,top);
}
// Shares a long calculation with the page. alive() ends it, tell(value) reports each step.
async function slices(it,{alive=()=>true,tell=()=>{}}={}){let t=performance.now();for(;;){const r=it.next();if(r.done)return r.value;if(performance.now()-t>25){tell(r.value);await rest();if(!alive())throw null;t=performance.now()}}}
const model=()=>D&&!D.c.importGrid&&!D.c.regional?D.c:null;
const why=()=>!D?'Generate a model first.':busy||liveDirty?'Wait until the model is up to date.':D.c.importGrid?'An imported grid has no beds. Unload it to use this window.':D.c.regional?'Choose Inspired models first. The regional model has its own horizons.':'';
// Changes several settings at once, checked like a project file. Undo brings the old model back.
async function apply(patch){
 if(busy||studioProjectLoading)throw Error('Wait until the model is up to date.');studioProjects.flush();const now=JSON.parse(studioProjects.capture()),next={...now,...patch};delete next.objectCounts;if(!await studioApplyProject(JSON.stringify(next),{keep:true}))throw Error($('status').textContent||'The model was not changed.');
}
const ready=async()=>{for(let i=0;i<2400&&(busy||liveDirty||!D);i++){await new Promise(r=>setTimeout(r,50));if(!$('liveUpdate').checked&&!busy&&liveDirty)generate();if(!busy&&i>60&&/^Error/.test($('status').textContent))throw Error($('status').textContent)}};
const cell=s=>{s=String(s);return typeof s==='string'&&/[",\n]|^[=+@-](?![\d.])/.test(s)?'"'+(/^[=+@-]/.test(s)?"'":'')+s.replace(/"/g,'""')+'"':s},csv=(name,rows)=>download(name,[rows.map(r=>r.map(cell).join(',')).join('\n')+'\n'],'text/csv');
const table=(node,head,rows)=>{const t=document.createElement('table'),h=t.createTHead().insertRow(),b=t.createTBody();t.className='skTable';for(const v of head){const c=document.createElement('th');c.textContent=v;h.append(c)}for(const r of rows){const tr=b.insertRow();for(const v of r){const td=tr.insertCell();if(v instanceof Node)td.append(v);else td.textContent=v}}node.replaceChildren(t);return t};
// A picture on white paper, drawn by the same code as the window.
function onPaper(w,h,draw){const cv=document.createElement('canvas'),had=Object.getOwnPropertyDescriptor(window,'devicePixelRatio');cv.width=w;cv.height=h;studioPlotSizes.set(cv,{w,h,dpr:1});paper=!screen;try{Object.defineProperty(window,'devicePixelRatio',{value:2,configurable:true,writable:true});draw(cv)}finally{paper=false;if(had)Object.defineProperty(window,'devicePixelRatio',had);else delete window.devicePixelRatio}return cv}
// The same on a canvas that is kept, w by h with two pixels to a unit, on white or in the colours of the screen.
function stage(cv,w,h,plain,draw){const had=Object.getOwnPropertyDescriptor(window,'devicePixelRatio');studioPlotSizes.set(cv,{w,h,dpr:2});paper=plain;try{Object.defineProperty(window,'devicePixelRatio',{value:2,configurable:true,writable:true});draw(cv)}finally{paper=false;if(had)Object.defineProperty(window,'devicePixelRatio',had);else delete window.devicePixelRatio}return cv}
// Figures for paper, drawn in the colours of the screen while f runs
let screen=false;const dark=async f=>{screen=true;try{return await f()}finally{screen=false}};
const report=[];
return {css,clip,fmt,rest,mix,ramp,teal,earthy,two,COLOURS,FEET,tidy,field,dialog,read,set,unit,plot,scale,names,tag,message,curve,cells,contours,range,strong,seismic,slices,model,why,apply,ready,csv,table,onPaper,dark,stage,report,get paper(){return paper}};
})();
window.studioKit=studioKit;
