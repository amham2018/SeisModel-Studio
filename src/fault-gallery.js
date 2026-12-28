// One random example of every fault type: section, depth slice and cube, with the fault labels in red.
const studioFaultGallery=(()=>{
'use strict';
const about={normal:'The block above the fault moved down. Beds are missing across the fault.',reverse:'The block above a steep fault moved up. Beds repeat across the fault.',thrust:'A gentle ramp between two flat parts. The upper sheet rides over the lower one and folds.',listric:'The fault flattens with depth. Beds roll over towards it.','positive flower':'Splays join downwards on a strike-slip fault. The core is pushed up.','negative flower':'Splays join downwards on a strike-slip fault. The core has dropped.','horst and graben':'Normal faults that dip towards and away from each other, with raised and dropped blocks.','tectonic inversion':'A normal fault that was pushed back. Offset is normal at depth and reverse above, with a fold over the tip.',polygonal:'Many small faults inside one interval. The slice shows cells.'};
const base={nx:193,ny:97,dx:12.5,dy:12.5,dim:'3D',domain:'Depth',ns:241,dz:7.5,water:0,vpvs:1.8,structure:'Flat layers',relief:0,fault:0};
const ranges={throw:[3.5,8],dip:[45,70],noise:[0,0],folds:true,uneven:true},half=6,wave=Array.from({length:2*half+1},(_,i)=>{const a=(Math.PI*(i-half)*base.dz/85)**2;return (1-2*a)*Math.exp(-a)});
const box=$('faultGallery'),cards=new Map();let seed=1,job=0;
// Reflectivity of the exact model along part of a column, with a short wavelet.
function strip(c,m,x,y,from,to,out,at,step,noise){
 const n=to-from+2*half+2,I=new Float64Array(n),o={};for(let i=0;i<n;i++){geologyHistory.trace(m,x*c.dx,y*c.dy,Math.max(.01,(from-half-1+i)*c.dz),o);I[i]=o.v*o.r}
 for(let j=from;j<=to;j++){let v=0;for(let k=0;k<wave.length;k++){const i=j-from+k+1;v+=wave[k]*(I[i]-I[i-1])/(I[i]+I[i-1])}out[at+(j-from)*step]=v+noise()}
}
// Fault numbers on a face of w by h points. A point is on a fault when its right or lower neighbour is in another block.
function marks(c,w,h,point){
 const n=geologyHistory.faults(c).length,s=new Int16Array(w*h*n),part=new Int16Array(n),out=new Uint8Array(w*h);
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){const [x,y,z]=point(i,j);geologyHistory.label(c,x,y,Math.max(.01,z*c.dz),part);s.set(part,(j*w+i)*n)}
 for(let j=0;j<h;j++)for(let i=0;i<w;i++)for(let f=0;f<n;f++){const p=(j*w+i)*n+f,a=s[p];if(!a)continue;const r=i<w-1?s[p+n]:0,d=j<h-1?s[p+w*n]:0;if(r&&r!==a||d&&d!==a){out[j*w+i]=1;break}}
 return out;
}
// The slice is taken where the faults are.
async function build(type,own,pause){
 const c=studioTraining.draw(base,type,ranges,own),m=geologyHistory.model(c),{nx,ny,ns}=c,mid=ny>>1,events=JSON.parse(c.geoHistory),body=events.find(e=>['polygonal','thrust','listric','flower'].includes(e.type))?.p,level=Math.round((body?.5*((body.top||0)+body.base)/c.dz:.45*ns)),R=studioTraining.random(own),noise=()=>.002*(R()+R()+R()-1.5);
 const section={w:nx,h:ns,a:new Float32Array(nx*ns)},side={w:ny-mid,h:ns,a:new Float32Array((ny-mid)*ns)},map={w:nx,h:ny,a:new Float32Array(nx*ny)};
 for(let x=0;x<nx;x++)strip(c,m,x,mid,0,ns-1,section.a,x,nx,noise);await pause();
 for(let y=mid;y<ny;y++)strip(c,m,nx-1,y,0,ns-1,side.a,y-mid,side.w,noise);await pause();
 for(let y=0;y<ny;y++){for(let x=0;x<nx;x++)strip(c,m,x,y,level,level,map.a,y*nx+x,1,noise);if(y%12===0)await pause()}
 section.f=marks(c,nx,ns,(i,j)=>[i,mid,j]);side.f=marks(c,side.w,ns,(i,j)=>[nx-1,mid+i,j]);await pause();map.f=marks(c,nx,ny,(i,j)=>[i,j,level]);
 return {type,seed:own,c,section,side,map,level,mid,faults:geologyHistory.faults(c)};
}
const look=studioLook(()=>{for(const c of cards.values())if(c.data)paint(c.data)});studioDisplays.add('.fgViews canvas',{name:cv=>cv.getAttribute('aria-label'),fields:look.fields});
function picture(face,red,scale){
 const lut=look.lut,k=look.scale;
 const cv=document.createElement('canvas');cv.width=face.w;cv.height=face.h;const g=cv.getContext('2d'),img=g.createImageData(face.w,face.h);
 for(let i=0;i<face.a.length;i++){const v=Math.max(0,Math.min(255,128+127*face.a[i]*k/scale)),q=3*Math.round(v);img.data.set(red&&face.f[i]?[226,36,36,255]:lut?[lut[q],lut[q+1],lut[q+2],255]:[v,v,v,255],4*i)}g.putImageData(img,0,0);return cv;
}
function paint(q){
 const card=cards.get(q.type),red=$('fgRed').checked,sizes=Array.from(q.section.a,Math.abs).sort((a,b)=>a-b),scale=sizes[Math.floor(.985*sizes.length)]||1,[a,b,d]=card.canvases;
 const S=picture(q.section,red,scale),M=picture(q.map,red,scale),E=picture(q.side,red,scale),K=2,fit=(cv,w,h)=>{cv.width=w*K;cv.height=h*K;const g=cv.getContext('2d');g.setTransform(K,0,0,K,0,0);g.imageSmoothingQuality='high';return g};
 let g=fit(a,300,225);g.drawImage(S,0,0,300,225);const y=225*q.level/(q.c.ns-1);g.strokeStyle='#1f8f5f';g.setLineDash([6,4]);g.lineWidth=1.4;g.beginPath();g.moveTo(0,y);g.lineTo(300,y);g.stroke();
 g=fit(b,240,121);g.drawImage(M,0,0,240,121);g.strokeStyle='#1f8f5f';g.setLineDash([6,4]);g.lineWidth=1.4;g.beginPath();g.moveTo(0,121*q.mid/(q.c.ny-1));g.lineTo(240,121*q.mid/(q.c.ny-1));g.stroke();
 // The cube is the part of the model behind the section and below the slice.
 const W=236,sx=84,sy=46,rows=q.map.h-q.mid,deep=q.c.ns-q.level,H=225*deep/q.c.ns*1.15;g=fit(d,W+sx+2,H+sy+2);g.translate(1,1);
 g.drawImage(S,0,q.level,q.c.nx,deep,0,sy,W,H);
 g.save();g.transform(W/q.c.nx,0,sx/rows,-sy/rows,0,sy);g.drawImage(M,0,q.mid,q.c.nx,rows,0,0,q.c.nx,rows);g.restore();
 g.save();g.transform(sx/rows,-sy/rows,0,H/deep,W,sy);g.drawImage(E,0,q.level,rows,deep,0,0,rows,deep);g.fillStyle='#0002';g.fillRect(0,0,rows,deep);g.restore();
 g.strokeStyle='#333';g.lineWidth=.8;g.beginPath();for(const l of [[0,sy,W,sy,W,sy+H,0,sy+H,0,sy],[0,sy,sx,0,W+sx,0,W,sy],[W+sx,0,W+sx,H,W,sy+H]]){g.moveTo(l[0],l[1]);for(let i=2;i<l.length;i+=2)g.lineTo(l[i],l[i+1])}g.stroke();
 const f=q.faults,range=v=>{const s=[...new Set(v.map(Math.round))].sort((x,y)=>x-y);return s.length>1?s[0]+'–'+s.at(-1):String(s[0])},real=f.filter(x=>x.type!=='strike-slip');
 card.text.textContent=about[q.type]+' Dip '+range(real.map(x=>x.dip))+'°, throw '+(f[0].upper!==undefined?Math.round(f[0].throw)+' m normal at depth and '+Math.round(-f[0].upper)+' m reverse above.':(q.type==='polygonal'?'up to ':'')+range(real.map(x=>Math.abs(x.throw)))+' m'+(q.type.endsWith('flower')?' on each splay.':'.'));
 card.use.disabled=false;card.data=q;
}
function make(){
 for(const type of Object.keys(about)){
  const el=document.createElement('article'),head=document.createElement('div'),h=document.createElement('h3'),use=document.createElement('button'),text=document.createElement('p'),views=document.createElement('div');
  el.className='fgCard';head.className='fgHead';el.dataset.type=type;h.textContent=studioTraining.classes[type];use.type='button';use.textContent='Use in my model';use.disabled=true;text.textContent=about[type];views.className='fgViews';head.append(h,use);
  const canvases=['Section','Depth slice','Cube below the slice'].map((name,i)=>{const f=document.createElement('figure'),cv=document.createElement('canvas'),t=document.createElement('figcaption');[cv.width,cv.height]=[[300,225],[240,121],[322,190]][i];cv.setAttribute('role','img');cv.setAttribute('aria-label',h.textContent+', '+name.toLowerCase());t.textContent=name;f.append(cv,t);views.append(f);return cv});
  el.append(head,text,views);$('fgCards').append(el);const card={el,use,text,canvases};cards.set(type,card);use.onclick=()=>apply(card.data);
 }
}
async function fill(){
 const mine=++job,list=[...cards.keys()],pause=async()=>{await new Promise(r=>setTimeout(r,0));if(mine!==job||!box.open)throw null};$('fgSave').disabled=true;
 for(const c of cards.values()){c.use.disabled=true;c.data=null}
 try{for(const [i,type] of list.entries()){$('fgNote').textContent='Drawing '+(i+1)+' of '+list.length+'…';paint(await build(type,(seed*7919+i*104729)>>>0,pause))}
  $('fgNote').textContent='Random geometric models, 2400 × 1200 × 1800 m, in depth. Green lines show where the slice and the section meet.';$('fgSave').disabled=false;
 }catch(e){if(e)$('fgNote').textContent=e.message;else if(mine===job)job=0}
}
// The same events, scaled to the survey and layers of the current model.
function apply(q){
 if(researchGrid){$('fgNote').textContent='An imported grid is loaded. Clear it to use this example.';return}
 if(regionalWorkspaceActive){$('fgNote').textContent='Choose Inspired models first. The regional model has its own horizons.';return}
 try{
  if(val('structure')!=='Flat layers'){$('structure').value='Flat layers';$('structure').dispatchEvent(new Event('change',{bubbles:true}))}
  const c={...config(true),importGrid:undefined,regional:undefined},list=studioTraining.events(c,q.type,ranges,studioTraining.stream(q.seed),(c.nx-1)*c.dx,geologyHistory.scene(c).H);
  $('geoHistory').value=JSON.stringify(list);setupChanged($('geoHistory'));box.close();$('status').textContent=studioTraining.classes[q.type]+' example added to flat layers. Edit it in the Geology builder.';
 }catch(e){$('fgNote').textContent=e.message}
}
function save(){
 const all=[...cards.values()].filter(c=>c.data),W=1000,row=262,cv=document.createElement('canvas');cv.width=W*2;cv.height=(row*all.length+10)*2;const g=cv.getContext('2d');g.scale(2,2);g.fillStyle='#fff';g.fillRect(0,0,W,row*all.length+10);
 all.forEach((c,i)=>{const y=i*row+10;g.fillStyle='#17342a';g.font='600 15px system-ui, sans-serif';g.fillText(studioTraining.classes[c.data.type],12,y+14);let x=12;for(const p of c.canvases){const w=p.width/2,h=p.height/2;g.drawImage(p,x,y+24,w,h);x+=w+24}});
 cv.toBlob(b=>download('fault_gallery.png',[b],'image/png'));
}
function open(){if(!cards.size)make();if(!box.open)box.showModal();if(!job||[...cards.values()].some(c=>!c.data))fill()}
$('fgClose').onclick=()=>box.close();$('fgNew').onclick=()=>{seed++;fill()};$('fgRed').onchange=()=>{for(const c of cards.values())if(c.data)paint(c.data)};$('fgSave').onclick=save;
return {open,cards};
})();
