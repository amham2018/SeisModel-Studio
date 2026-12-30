/* Picture to earth: a drawing or a photo becomes a model, and shows its seismic at once. */
const studioPicture=(()=>{
'use strict';
const K=studioKit,F=K.field,P=pictureEarth,N=earthModels.rocks,WIDE=640,listed=N.filter(n=>!['Unnamed rock','Weathered layer','Brine cavern'].includes(n));
let pic=null,name='',crop=[0,0,1,1],shot=null,split=null,rocks=[],own=null,rock=null,grid=null,wave=null,drag=null,timer=0,plots={};
const W=K.dialog({id:'pictureWindow',title:'Picture to earth',
 side:F.head('1. Picture')+F.grid(F.button('piLoad','Load a picture'),F.choice('piOwn','Or start from',['',...Object.keys(P.pictures)].map(k=>[k,k?P.pictures[k].name:'Your picture'])))+F.file('piFile','image/*')+'<div class="skHint">You can also drop a picture here or paste it with Ctrl+V. It stays on this computer. Drag a box on the picture to use only a part.</div>'+
  F.head('2. Rocks')+F.grid(F.number('piColours','Colours',8,{min:2,max:14,step:1}),F.number('piClean','Smooth the edges',1,{min:0,max:8,step:1}))+'<div id="piRocks" class="piRocks"></div>'+F.grid(F.choice('piBrush','Click an area to make it',listed),F.button('piBack','Take my clicks back'))+
  F.head('3. Size and place')+F.grid(F.number('piWidth','Width (m)',12000,{min:50,max:400000}),F.number('piHeight','Height (m)',3000,{min:10,max:20000}),F.number('piTop','Depth of its top (m)',900,{min:0,max:12000}),F.number('piSea','Depth of the sea (m)',150,{min:0,max:6000}))+
  F.head('4. Detail')+F.grid(F.slide('piBeds','Thin beds',{min:0,max:100,value:100}),F.slide('piLight','Light and dark as beds',{min:0,max:100,value:0}),F.number('piHz','Frequency (Hz)',25,{min:2,max:200})),
 main:'<div class="piTop">'+F.plot('piSource','The picture. Drag a box to use a part')+F.plot('piEarth','The rocks. Click an area to give it another rock')+'</div><div class="piBelow">'+F.plot('piSeismic','Ideal seismic')+'</div>',
 foot:F.button('piSave','Save the figure')+F.button('piEdit','Use it and edit')+F.button('piShoot','Use it and shoot')+F.button('piUse','Use as my earth',{main:true})});
const rgb=r=>studioEarthLibrary.color(r).map(v=>Math.round(255*v));
/* Pictures of our own */
function drawing(){
 const cv=document.createElement('canvas'),c=cv.getContext('2d'),w=cv.width=1000,h=cv.height=470,wave=(x,k)=>16*Math.sin(x/170+k)+7*Math.sin(x/61+2*k),lift=x=>190*Math.exp(-(((x-640)/150)**2)),slip=x=>x<300+0?0:44,tops=[-20,70,120,176,214,270,318,372],tint=['#f0d66e','#80847e','#f0d66e','#6eaad7','#96c8aa','#80847e','#dcb460','#80847e'];
 c.fillStyle='#80847e';c.fillRect(0,0,w,h);const y=(k,x,f)=>tops[k]+wave(x,k*.25)*(.4+k/8)-lift(x)*(k/7)**1.1+(f?44*Math.min(1,k/3):0);
 // Two sides of a fault that leans to the right.
 for(const f of [0,1]){c.save();c.beginPath();const edge=v=>250+.42*v;if(f){c.moveTo(edge(0),0);c.lineTo(w,0);c.lineTo(w,h);c.lineTo(edge(h),h)}else{c.moveTo(0,0);c.lineTo(edge(0),0);c.lineTo(edge(h),h);c.lineTo(0,h)}c.closePath();c.clip();
  for(let k=0;k<tops.length;k++){c.beginPath();c.moveTo(0,h);for(let x=0;x<=w;x+=4)c.lineTo(x,y(k,x,f));c.lineTo(w,h);c.closePath();c.fillStyle=tint[k];c.fill();c.lineWidth=2;c.strokeStyle='#111';c.stroke()}c.restore()}
 c.lineWidth=3;c.beginPath();c.moveTo(250,0);c.lineTo(250+.42*h,h);c.stroke();
 c.beginPath();c.moveTo(430,h);c.bezierCurveTo(560,h-10,590,360,585,250);c.bezierCurveTo(580,170,700,165,700,250);c.bezierCurveTo(700,350,720,h-10,860,h);c.closePath();c.fillStyle='#e896be';c.fill();c.stroke();
 c.fillStyle='#111';c.font='600 21px sans-serif';for(const [t,x,v] of [['Salt',622,400],['Limestone',60,212],['Sand',800,166],['Shale',885,352]])c.fillText(t,x,v);return cv;
}
function mine(k){if(k==='drawing')return drawing();const q=P.cliff(),cv=document.createElement('canvas');cv.width=q.w;cv.height=q.h;cv.getContext('2d').putImageData(new ImageData(q.data,q.w,q.h),0,0);return cv}
function start(k){const o=P.pictures[k];for(const [i,v] of [['piWidth',o.width],['piHeight',o.height],['piTop',o.top],['piSea',o.water],['piColours',o.colours],['piBeds',100*o.beds],['piLight',100*o.light],['piHz',k==='cliff'?45:25]])$(i).value=v;$('piOwn').value=k;take(mine(k),o.name)}
function take(source,title){pic=source;name=title;crop=[0,0,1,1];read()}
async function load(file){if(!file)return;if(!/^image\//.test(file.type))throw Error('This is not a picture. Use PNG, JPEG, WebP or SVG.');W.say('Reading the picture…');let b;try{b=await createImageBitmap(file)}catch{b=await new Promise((ok,no)=>{const m=new Image(),u=URL.createObjectURL(file);m.onload=()=>{ok(m);URL.revokeObjectURL(u)};m.onerror=()=>{no(Error('The browser cannot read this picture. Save it as PNG and try again.'));URL.revokeObjectURL(u)};m.src=u})}
 const w=b.width||1000,h=b.height||600,s=Math.min(1,2400/Math.max(w,h)),cv=document.createElement('canvas');cv.width=Math.max(8,Math.round(w*s));cv.height=Math.max(8,Math.round(h*s));const c=cv.getContext('2d');c.fillStyle='#fff';c.fillRect(0,0,cv.width,cv.height);c.drawImage(b,0,0,cv.width,cv.height);$('piOwn').value='';$('piLight').value=60;$('piBeds').value=40;take(cv,(file.name||'My picture').replace(/\.\w+$/,'').slice(0,40));square();W.say('')}
// The height that keeps the shape of the picture.
function square(){if(!pic)return;const a=(crop[3]-crop[1])*pic.height/((crop[2]-crop[0])*pic.width);$('piHeight').value=Math.max(10,Math.min(20000,Math.round(Number($('piWidth').value)*a)));later()}
// Cuts the part, makes it small, and finds its colours.
function read(){
 if(!pic)return;const w0=(crop[2]-crop[0])*pic.width,h0=(crop[3]-crop[1])*pic.height,s=Math.min(1,WIDE/w0,460/h0),w=Math.max(8,Math.round(w0*s)),h=Math.max(8,Math.round(h0*s)),cv=document.createElement('canvas');cv.width=w;cv.height=h;const c=cv.getContext('2d',{willReadFrequently:true});c.imageSmoothingQuality='high';c.drawImage(pic,crop[0]*pic.width,crop[1]*pic.height,w0,h0,0,0,w,h);shot=c.getImageData(0,0,w,h);
 split=P.colours(shot.data,w,h,Math.max(2,Math.min(14,Math.round(Number($('piColours').value)||8))));rocks=split.list.map(P.guess);if(rocks.every(r=>r===P.FILL))rocks[0]=P.R.Shale;own=new Uint8Array(w*h).fill(255);table();later();
}
function table(){
 $('piRocks').replaceChildren(...split.list.map((q,k)=>{const l=document.createElement('label'),i=document.createElement('i'),s=document.createElement('select'),t=document.createElement('span');i.style.background='rgb('+q.rgb+')';t.textContent=Math.max(1,Math.round(100*q.share))+' %';s.setAttribute('aria-label','Rock of colour '+(k+1));s.append(new Option('Line or word: fill it',P.FILL),new Option('Sky or cover',P.COVER),...listed.map(n=>new Option(n,P.R[n])));s.value=rocks[k];s.onchange=e=>{e.stopPropagation();rocks[k]=Number(s.value);later()};l.append(i,s,t);return l}))}
function later(){clearTimeout(timer);timer=setTimeout(W.guard(make),120)}
function make(){
 if(!split)return;const n=(i,t)=>K.read(i,t);rock=P.rocksOf(split,rocks,{clean:Math.round(n('piClean')),own});grid=P.build(split,rock,{width:n('piWidth'),height:n('piHeight'),top:n('piTop'),water:Math.min(n('piSea'),n('piTop')+n('piHeight')),beds:n('piBeds')/100,light:n('piLight')/100,rgba:shot.data});wave=P.seismic(grid,n('piHz'));
 const thin=grid.values.reduce((a,v)=>Math.min(a,v),1/0)/n('piHz')/4;W.say(grid.nx+' × '+grid.nz+' cells of '+K.fmt(grid.dx)+' × '+K.fmt(grid.dz)+' m. A quarter of the shortest wave is '+Math.round(thin)+' m.');for(const i of ['piUse','piShoot','piEdit','piSave'])$(i).disabled=false;W.redraw();
}
const view=g=>({x:[0,(g.nx-1)*g.dx/1000],y:[0,g.nz*g.dz/1000]});
function source(cv='piSource'){
 const f=K.plot(cv,name||'The picture',{x:[0,1],y:[0,1],L:14,R:14,B:12}),s=Math.min(f.W/pic.width,f.H/pic.height),w=pic.width*s,h=pic.height*s,x=f.L+(f.W-w)/2,y=f.T;f.c.drawImage(pic,x,y,w,h);plots.source={x,y,w,h};const b=drag?.box||crop;
 if(b[0]>0||b[1]>0||b[2]<1||b[3]<1){const c=f.c;c.fillStyle='#0009';c.beginPath();c.rect(x,y,w,h);c.rect(x+b[0]*w,y+b[1]*h,(b[2]-b[0])*w,(b[3]-b[1])*h);c.fill('evenodd');c.strokeStyle='#fff';c.lineWidth=2;c.strokeRect(x+b[0]*w,y+b[1]*h,(b[2]-b[0])*w,(b[3]-b[1])*h)}
}
function earth(cv='piEarth'){
 const g=grid,f=K.plot(cv,'Rocks',{...view(g),ylabel:'Depth (km)',xlabel:'Distance (km)',L:50}),mean={},most={};for(let i=0;i<g.rocks.length;i+=7){const r=g.rocks[i],q=mean[r]=mean[r]||[0,0];q[0]+=g.values[i];q[1]++}
 K.cells(f,g.nx,g.nz,(i,j)=>{const k=i*g.nz+g.nz-1-j,r=g.rocks[k],c=rgb(r),q=mean[r],t=Math.max(.72,Math.min(1.12,1+1.3*(g.values[k]/(q[0]/q[1])-1)));return c.map(v=>Math.min(255,v*t))},true);for(const r of g.rocks)most[r]=(most[r]||0)+1;f.axes();K.names(f,Object.keys(most).sort((a,b)=>most[b]-most[a]).slice(0,6).map(r=>[N[r],'rgb('+rgb(r)+')']));plots.earth=f;
}
function seismic(cv='piSeismic'){const g=grid,from=Math.max(0,Math.floor((Number($('piTop').value)-.12*Number($('piHeight').value))/g.dz)),v=view(g),f=K.plot(cv,'Ideal seismic at '+$('piHz').value+' Hz, in depth',{x:v.x,y:[from*g.dz/1000,v.y[1]],ylabel:'Depth (km)',xlabel:'Distance (km)',L:50});K.seismic(f,(i,j)=>wave[i*g.nz+from+j],g.nx,g.nz-from,{level:K.strong(wave)*.8});f.axes()}
W.hooks.draw=()=>{if(!pic||!grid)return;source();earth();seismic()};
/* Pointer: a box on the picture, an area on the rocks */
const at=e=>{const r=$('piSource').getBoundingClientRect(),q=plots.source;return q&&[(e.clientX-r.left-q.x)/q.w,(e.clientY-r.top-q.y)/q.h].map(v=>Math.max(0,Math.min(1,v)))};
$('piSource').addEventListener('pointerdown',e=>{const p=at(e);if(!p||e.button)return;$('piSource').setPointerCapture(e.pointerId);drag={p,box:null}});
$('piSource').addEventListener('pointermove',e=>{if(!drag)return;const p=at(e),a=drag.p;drag.box=[Math.min(a[0],p[0]),Math.min(a[1],p[1]),Math.max(a[0],p[0]),Math.max(a[1],p[1])];source()});
$('piSource').addEventListener('pointerup',()=>{const b=drag?.box;drag=null;crop=b&&b[2]-b[0]>.04&&b[3]-b[1]>.04?b:[0,0,1,1];W.guard(async()=>{square();read()})()});$('piSource').addEventListener('pointercancel',()=>{drag=null;W.redraw()});
$('piEarth').addEventListener('click',e=>{const f=plots.earth,p=f?.at(e);if(!p||!rock)return;const {w,h}=split,x=Math.min(w-1,Math.round(p.x*1000/((grid.nx-1)*grid.dx)*(w-1))),y=Math.floor((p.y*1000-Number($('piTop').value))/Number($('piHeight').value)*h);if(y<0||y>=h){W.say('Click inside the picture.');return}
 const from=rock[y*w+x],to=P.R[$('piBrush').value],stack=[y*w+x],seen=new Uint8Array(w*h);seen[stack[0]]=1;while(stack.length){const i=stack.pop(),X=i%w;own[i]=to;for(const j of [X?i-1:-1,X<w-1?i+1:-1,i-w,i+w])if(j>=0&&j<w*h&&!seen[j]&&rock[j]===from){seen[j]=1;stack.push(j)}}later()});
W.click('piBack',()=>{own?.fill(255);later()});W.files('piLoad','piFile',a=>load(a[0]));
W.hooks.change=e=>{const i=e.target.id;if(i==='piOwn'){if($('piOwn').value)start($('piOwn').value)}else if(i==='piColours')W.guard(async()=>read())();else if(i==='piWidth')square();else if(i!=='piBrush'&&i!=='piFile'&&!e.target.closest('#piRocks'))later()};
W.hooks.input=e=>{if(['piBeds','piLight'].includes(e.target.id))later()};
W.box.addEventListener('dragover',e=>e.preventDefault());W.box.addEventListener('drop',e=>{e.preventDefault();e.stopPropagation();W.guard(load)(e.dataTransfer.files[0])});
document.addEventListener('paste',e=>{if(!W.box.open)return;const f=[...e.clipboardData?.files||[]].find(v=>/^image\//.test(v.type));if(f){e.preventDefault();W.guard(load)(f)}});
async function use(then){if(!grid)return;if(busy)throw Error('Wait until the present calculation is ready, or press Stop.');clearTimeout(timer);make();const out={...grid,name:'Earth from '+(name?name[0].toLowerCase()+name.slice(1):'a picture'),units:'m/s',size:grid.values.byteLength};if(crypto.subtle)out.sha256=[...new Uint8Array(await crypto.subtle.digest('SHA-256',out.values))].map(b=>b.toString(16).padStart(2,'0')).join('');
 if(!$('chooseInspired').disabled&&$('chooseInspired').getAttribute('aria-pressed')==='false')$('chooseInspired').click();$('freq').value=Math.max(Number($('freq').min)||1,Math.min(Number($('freq').max)||200,Number($('piHz').value)));$('engineDensity').value='Model';studioUseGrid(out);await K.rest();W.close();await K.ready();if(then==='shoot')studioWaves.open();if(then==='edit')await studioEarthEdit.open()}
W.click('piUse',()=>use());W.click('piShoot',()=>use('shoot'));W.click('piEdit',()=>use('edit'));
W.click('piSave',()=>{const a=K.onPaper(1200,430,c=>source(c)),b=K.onPaper(1200,430,c=>earth(c)),d=K.onPaper(1200,430,c=>seismic(c)),cv=document.createElement('canvas');cv.width=a.width;cv.height=3*a.height;const c=cv.getContext('2d');[a,b,d].forEach((v,i)=>c.drawImage(v,0,i*a.height));cv.toBlob(v=>download('picture_to_earth.png',[v],'image/png'));W.redraw()});
$('piBrush').value='Gas sand';
W.hooks.open=()=>{if(!pic)start('drawing')};
return {open:W.open,box:W.box,load,start,use,get grid(){return grid},get split(){return split},get rock(){return rock}};
})();
window.studioPicture=studioPicture;
