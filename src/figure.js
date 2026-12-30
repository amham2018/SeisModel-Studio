/* Figure for a paper: any earth property, section, result or the 3D view, side by side at the size of the journal. */
const studioFigure=(()=>{
'use strict';
const by=id=>document.getElementById(id),box=by('figureWindow'),view=by('pfView'),items=[],clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),say=(t,bad)=>{by('pfStatus').textContent=t;by('pfStatus').classList.toggle('skBad',!!bad)};
let chosen=-1,tool='zoom',spots=[],grab=null,typed=false;
/* Panels */
const kinds=[['velocity','P-wave velocity','km/s',1e-3],['shear','S-wave velocity','km/s',1e-3],['density','Density','g/cm³',1],['impedance','Acoustic impedance','km/s · g/cm³',1]];
const midLine=()=>{const c=D.c;return c.ny>1?clamp(Math.round(Number(by('line')?.value??-1)),0,c.ny-1):0};
function earth(k,line=null){
 const [key,title,unit,to]=kinds[k],c=D.c,y=line!==null?line:c.ny>1?(Number.isFinite(midLine())?midLine():c.ny>>1):0,g=c.importGrid,w=Math.min(c.nx,700),h=Math.min(500,g?g.nz:500),deep=g?(g.nz-1)*g.dz:c.maxDepth,a=new Float32Array(w*h);let lo=1/0,hi=-1/0;
 for(let i=0;i<w;i++){const x=w>1?i*(c.nx-1)/(w-1):0,col=g?{x,y}:earthColumn(c,x,y);for(let j=0;j<h;j++){const v=earthProperty(key,c,col,(j+.5)*deep/h)*to;a[i*h+j]=v;if(v<lo)lo=v;if(v>hi)hi=v}}
 return {kind:'earth',title,unit,w,h,get:(i,j)=>a[i*h+j],lo,hi,x0:0,x1:(c.nx-1)*c.dx,y0:0,y1:deep,ux:'m',uy:'m',xl:'Distance',yl:'Depth'};
}
function seismic(line=null){const c=D.c,y=line!==null?line:c.ny>1?(Number.isFinite(midLine())?midLine():c.ny>>1):0,a=D.arr.slice(y*c.nx*c.ns,(y+1)*c.nx*c.ns),s=a.map(Math.abs).sort(),top=s[Math.floor(.99*(s.length-1))]||1,depth=c.domain==='Depth';return {kind:'section',title:'Seismic section',w:c.nx,h:c.ns,get:(i,j)=>a[i*c.ns+j],lo:-top,hi:top,x0:0,x1:(c.nx-1)*c.dx,y0:0,y1:(c.ns-1)*verticalStep(c),ux:'m',uy:depth?'m':'ms',xl:'Distance',yl:depth?'Depth':'Two-way time'}}
// A result of any window. Its axis names carry their units in brackets.
function result(p){
 const f=studioResults.freeze(p),cut=t=>{const m=/^(.*?)\s*\(([^)]*)\)\s*$/.exec(t||'');return m?[m[1],m[2]]:[t||'','']},[yl,uy]=cut(p.ylabel);let [xl,ux]=cut(p.xlabel),x0=Number(f.x(0)),x1=Number(f.x(p.w-1));if(p.sx>0&&p.ux&&/^(crossline|trace|inline)/i.test(xl)){xl='Distance';ux=p.ux;x0=0;x1=(p.w-1)*p.sx}
 if(!Number.isFinite(x0+x1)||x0===x1){x0=0;x1=p.w-1}let y0=Number(f.y(0)),y1=Number(f.y(p.h-1));if(!Number.isFinite(y0+y1)||y0===y1){y0=0;y1=p.h-1}
 return {kind:p.pixel?'pixels':p.lo===-p.hi?'section':'map',title:p.title||'Result',unit:p.unit||'',w:p.w,h:p.h,get:f.get,pixel:p.pixel,color:p.lo===-p.hi?null:p.color,lo:p.lo,hi:p.hi,x0,x1,y0,y1,ux,uy,xl,yl};
}
// The 3D view of the main window, drawn again on the paper of the figure and cut to what it shows.
async function space(){
 const v=window.studioSpace?.view,dark=by('pfLook').value==='slide';if(!v?.canvas.clientWidth)throw Error('Show the 3D view in the main window first.');const im=await v.still(dark?'Black':'White',clamp(2600/v.canvas.clientWidth,2,4));if(!im)throw Error('Show the 3D view in the main window first.');
 const cv=document.createElement('canvas');cv.width=im.width;cv.height=im.height;const g=cv.getContext('2d',{willReadFrequently:true});g.drawImage(im,0,0);const d=g.getImageData(0,0,cv.width,cv.height).data,b=[d[0],d[1],d[2]];let x0=cv.width,x1=0,y0=cv.height,y1=0;for(let y=0;y<cv.height;y+=3)for(let x=0;x<cv.width;x+=3){const k=4*(y*cv.width+x);if(Math.abs(d[k]-b[0])+Math.abs(d[k+1]-b[1])+Math.abs(d[k+2]-b[2])>30){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}}
 if(x1<=x0)throw Error('The 3D view is empty.');const m=12;x0=Math.max(0,x0-m);y0=Math.max(0,y0-m);x1=Math.min(cv.width,x1+m);y1=Math.min(cv.height,y1+m);const out=document.createElement('canvas');out.width=x1-x0;out.height=y1-y0;out.getContext('2d').drawImage(cv,-x0,-y0);return {kind:'image',title:'3D view',image:out,w:out.width,h:out.height};
}
function choices(){
 const list=[];if(D){kinds.forEach(([,t],k)=>list.push(['Earth',t,()=>[earth(k)]]));list.push(['Seismic','Seismic of the model',()=>[seismic()]],['3D','3D view as it stands',async()=>[await space()]])}
 for(const r of studioResults.all())list.push(['Results',r.name,()=>r.panels().map(result)]);return list;
}
let offer=[];
function fill(){offer=choices();const s=by('pfAdd'),groups=new Map();s.replaceChildren(new Option('Add a panel…',''));offer.forEach(([g,t],i)=>{let q=groups.get(g);if(!q){q=document.createElement('optgroup');q.label=g;groups.set(g,q);s.append(q)}q.append(new Option(t,i))});s.value=''}
async function add(make){try{const list=await make();if(items.length+list.length>16)throw Error('A figure holds up to 16 panels.');for(const p of list)items.push({p,title:p.title,style:'colour',gain:1,x0:p.x0,x1:p.x1,y0:p.y0,y1:p.y1,marks:[]});chosen=items.length-1;say('');changed()}catch(e){say(e.message,true)}}
/* Units: long distances in km, times in s. */
function unit(it,axis){const u=axis==='x'?it.p.ux:it.p.uy,big=by('pfKm').checked;return big&&u==='m'?[1e-3,'km']:big&&u==='ms'?[1e-3,'s']:[1,u]}
/* Drawing. The same calls go to a canvas or to an SVG file. */
function paper(W,H){
 const cv=document.createElement('canvas');cv.width=Math.round(W);cv.height=Math.round(H);const g=cv.getContext('2d');
 return {canvas:cv,rect(x,y,w,h,fill,stroke,lw){if(fill){g.fillStyle=fill;g.fillRect(x,y,w,h)}if(stroke){g.strokeStyle=stroke;g.lineWidth=lw;g.strokeRect(x,y,w,h)}},line(pts,stroke,lw){g.strokeStyle=stroke;g.lineWidth=lw;g.lineJoin='round';g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.stroke()},poly(pts,fill){g.fillStyle=fill;g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.fill()},
  text(s,x,y,size,fill,{align='left',bold=false,turn=0,halo=''}={}){g.save();g.translate(x,y);if(turn)g.rotate(turn);g.font=(bold?'700 ':'')+size+'px Arial, Helvetica, sans-serif';g.textAlign=align;if(halo){g.lineJoin='round';g.lineWidth=size*.28;g.strokeStyle=halo;g.strokeText(s,0,0)}g.fillStyle=fill;g.fillText(s,0,0);g.restore()},
  image(im,x,y,w,h,smooth=true){g.imageSmoothingEnabled=smooth;g.imageSmoothingQuality='high';g.drawImage(im,x,y,w,h)},wide(s,size,bold){g.font=(bold?'700 ':'')+size+'px Arial, Helvetica, sans-serif';return g.measureText(s).width},clip(x,y,w,h){g.save();g.beginPath();g.rect(x,y,w,h);g.clip()},free(){g.restore()}};
}
function drawing(W,H,mm){
 const measure=paper(1,1),out=[],n=v=>+v.toFixed(2),esc=s=>String(s).replace(/[&<>"]/g,c=>'&#'+c.charCodeAt(0)+';');let clips=0;
 return {rect(x,y,w,h,fill,stroke,lw){out.push(`<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" fill="${fill||'none'}"${stroke?` stroke="${stroke}" stroke-width="${n(lw)}"`:''}/>`)},line(pts,stroke,lw){out.push(`<polyline points="${pts.map(p=>n(p[0])+','+n(p[1])).join(' ')}" fill="none" stroke="${stroke}" stroke-width="${n(lw)}" stroke-linejoin="round"/>`)},poly(pts,fill){out.push(`<polygon points="${pts.map(p=>n(p[0])+','+n(p[1])).join(' ')}" fill="${fill}"/>`)},
  text(s,x,y,size,fill,{align='left',bold=false,turn=0,halo=''}={}){out.push(`<text x="${n(x)}" y="${n(y)}" font-size="${n(size)}" fill="${fill}" text-anchor="${align==='center'?'middle':align==='right'?'end':'start'}"${bold?' font-weight="700"':''}${turn?` transform="rotate(${n(turn*180/Math.PI)} ${n(x)} ${n(y)})"`:''}${halo?` stroke="${halo}" stroke-width="${n(size*.28)}" paint-order="stroke" stroke-linejoin="round"`:''}>${esc(s)}</text>`)},
  image(im,x,y,w,h){out.push(`<image x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" preserveAspectRatio="none" href="${im.toDataURL('image/png')}"/>`)},wide:measure.wide,clip(x,y,w,h){const id='c'+(++clips);out.push(`<clipPath id="${id}"><rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}"/></clipPath><g clip-path="url(#${id})">`)},free(){out.push('</g>')},
  get svg(){return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${n(mm[0])}mm" height="${n(mm[1])}mm" viewBox="0 0 ${n(W)} ${n(H)}" font-family="Arial, Helvetica, sans-serif">\n${out.join('\n')}\n</svg>\n`}};
}
const round=(a,b,n)=>{const r=Math.abs(b-a)||1,s=10**Math.floor(Math.log10(r/n)),q=[1,2,2.5,5,10].map(k=>k*s).find(k=>r/k<=n+.01)||10*s,o=[];for(let v=Math.ceil(Math.min(a,b)/q-1e-9)*q;v<=Math.max(a,b)+q*1e-6;v+=q)o.push(+v.toPrecision(10));return o};
const say2=v=>String(+v.toPrecision(6)).replace('-','−');
const shownAs=it=>it.p.kind==='section'?it.style:'colour';
const colours=(it,lut)=>{const p=it.p;if(p.color)return p.color;if(p.kind==='section'){if(it.style!=='colour'&&it.style!=='both')return t=>{const v=Math.round(255*(1-clamp(t,0,1)));return [v,v,v]};return t=>{const q=Math.round(clamp(t,0,1)*255)*3;return [lut[q],lut[q+1],lut[q+2]]}}return t=>velocityColor(1500+4100*clamp(t,0,1))};
function layout(){
 const mm=by('pfSize').value==='own'?clamp(Number(by('pfOwn').value)||174,40,1200):Number(by('pfSize').value),cols=Math.min(Number(by('pfCols').value),Math.max(1,items.length)),fs=clamp(Number(by('pfText').value)||8,5,24),W=mm/25.4*72,rows=Math.ceil(items.length/cols)||1,bars=by('pfBars').checked,L=4.1*fs,R=bars?5.2*fs:1.3*fs,T=2.3*fs,B=3.6*fs,cell=(W-fs*.6)/cols,w=cell-L-R,h=Math.max(20,w/Number(by('pfShape').value));
 return {mm,cols,fs,W,rows,L,R,T,B,cell,w,h,H:rows*(T+h+B)+fs*.5,bars};
}
// All lengths are points. scale turns them into the pixels of the file.
function draw(out,scale,o=layout()){
 const s=scale,{fs,cols,cell,L,T,B,w,h}=o,dark=by('pfLook').value==='slide',ink=dark?'#f1f3f4':'#111111',back=dark?'#16191b':'#ffffff',letters=by('pfLetters').value,lut=paletteLUT(),thin=Math.max(.5,fs*.07)*s;spots=[];out.rect(0,0,o.W*s,o.H*s,back);
 const lead=items.find(it=>it.p.kind==='section'),same=by('pfSame').checked;
 items.forEach((it,i)=>{
  const p=it.p,X=((i%cols)*cell+L)*s,Y=(Math.floor(i/cols)*(T+h+B)+T)*s,PW=w*s,PH=h*s,name=letters?letters.replace(/a/i,c=>String.fromCharCode((c==='A'?65:97)+i)):'',size=fs*1.12*s;let tx=X;
  if(name){out.text(name,X-(p.kind==='image'?0:0),Y-fs*.75*s,size,ink,{bold:true});tx+=out.wide(name,size,true)+fs*.55*s}let t=it.title;while(t.length>4&&tx+out.wide(t,size)>X+PW+(o.R-fs)*s)t=t.slice(0,-2).trimEnd()+'…';if(it.title)out.text(t,tx,Y-fs*.75*s,size,ink);
  if(p.kind==='image'){const k=Math.min(PW/p.w,(PH+B*.6*s)/p.h),a=p.w*k,b=p.h*k;out.image(p.image,X+(PW-a)/2,Y+(PH+B*.6*s-b)/2,a,b);spots.push({i,x:X/s,y:Y/s,w,h});return}
  const U=q=>p.w>1?(q-p.x0)/(p.x1-p.x0)*(p.w-1):0,V=q=>p.h>1?(q-p.y0)/(p.y1-p.y0)*(p.h-1):0,style=shownAs(it),amp=(same&&p.kind==='section'&&lead?lead.p.hi/lead.gain:p.hi/(p.kind==='section'?it.gain:1)),lo=p.kind==='section'?-amp:p.lo,hi=p.kind==='section'?amp:p.hi,col=colours(it,lut);
  if(style!=='wiggle'){const iw=Math.max(2,Math.min(Math.round(PW),2600)),ih=Math.max(2,Math.min(Math.round(PH),2600)),cv=document.createElement('canvas');cv.width=iw;cv.height=ih;const g=cv.getContext('2d'),im=g.createImageData(iw,ih),us=Array.from({length:iw},(_,a)=>clamp(U(it.x0+(a+.5)/iw*(it.x1-it.x0)),0,p.w-1)),vs=Array.from({length:ih},(_,b)=>clamp(V(it.y0+(b+.5)/ih*(it.y1-it.y0)),0,p.h-1));
   if(p.pixel)for(let b=0,k=0;b<ih;b++)for(let a=0;a<iw;a++,k+=4){const c=p.pixel(Math.round(us[a]),Math.round(vs[b]));im.data[k]=c[0];im.data[k+1]=c[1];im.data[k+2]=c[2];im.data[k+3]=255}
   else{const f=studioInterpolate(p.get,us,vs,p.w,p.h),r=hi-lo||1,table=Array.from({length:256},(_,q)=>col(q/255));for(let k=0;k<f.length;k++){const v=f[k],c=v===v?table[Math.round(clamp((v-lo)/r,0,1)*255)]:[dark?60:225,dark?60:225,dark?60:225];im.data[4*k]=c[0];im.data[4*k+1]=c[1];im.data[4*k+2]=c[2];im.data[4*k+3]=255}}
   g.putImageData(im,0,0);out.image(cv,X,Y,PW,PH)}
  if(style==='wiggle'||style==='both'){
   // As many traces as the panel can hold.
   const a=U(it.x0),b=U(it.x1),many=Math.abs(b-a)+1,step=Math.max(1,Math.ceil(many/(w/(fs*.42)))),gap=PW/many*step,q0=V(it.y0),q1=V(it.y1),m=Math.max(2,Math.min(p.h,Math.round(Math.abs(q1-q0))+1,1600)),pen=style==='both'?'#000000':ink;out.clip(X,Y,PW,PH);
   for(let k=Math.ceil(Math.min(a,b)/step)*step;k<=Math.max(a,b);k+=step){const x=X+(k-a)/((b-a)||1)*PW,pts=[],full=[];for(let j=0;j<m;j++){const q=q0+(q1-q0)*j/(m-1),v0=Math.floor(q),f=q-v0,z=(p.get(k,clamp(v0,0,p.h-1))||0)*(1-f)+(p.get(k,clamp(v0+1,0,p.h-1))||0)*f,d=clamp(z/amp,-1.3,1.3)*gap*.95,yy=Y+j/(m-1)*PH;pts.push([x+d,yy]);full.push([x+Math.max(0,d),yy])}out.poly([[x,Y],...full,[x,Y+PH]],pen);out.line(pts,pen,Math.max(.25*s,thin*.45))}
   out.free();
  }
  out.rect(X,Y,PW,PH,null,ink,thin);const [kx,ux]=unit(it,'x'),[ky,uy]=unit(it,'y'),small=fs*s,tick=fs*.4*s,name2=(l,u)=>l+(u?' ('+u+')':'');
  for(const v of round(it.x0*kx,it.x1*kx,Math.max(2,Math.floor(w/(fs*4.2))))){const x=X+(v/kx-it.x0)/(it.x1-it.x0)*PW;out.line([[x,Y+PH],[x,Y+PH+tick]],ink,thin);out.text(say2(v),x,Y+PH+tick+small*.95,small,ink,{align:'center'})}
  for(const v of round(it.y0*ky,it.y1*ky,Math.max(2,Math.floor(h/(fs*2.4))))){const y=Y+(v/ky-it.y0)/(it.y1-it.y0)*PH;out.line([[X,y],[X-tick,y]],ink,thin);out.text(say2(v),X-tick*1.5,y+small*.35,small,ink,{align:'right'})}
  out.text(name2(p.xl,ux),X+PW/2,Y+PH+tick+small*2.15,small,ink,{align:'center'});out.text(name2(p.yl,uy),X-(L-fs*1.15)*s,Y+PH/2,small,ink,{align:'center',turn:-Math.PI/2});
  if(o.bars&&!p.pixel&&style!=='wiggle'){const bx=X+PW+fs*.7*s,bw=fs*.8*s,cv=document.createElement('canvas');cv.width=1;cv.height=256;const g=cv.getContext('2d'),im=g.createImageData(1,256);for(let k=0;k<256;k++){const c=col(1-k/255);im.data.set([c[0],c[1],c[2],255],4*k)}g.putImageData(im,0,0);out.image(cv,bx,Y,bw,PH);out.rect(bx,Y,bw,PH,null,ink,thin);
   if(p.kind==='section'){for(const [v,y] of [['+',Y+small*.75],['0',Y+PH/2+small*.35],['−',Y+PH]])out.text(v,bx+bw+fs*.35*s,y,small,ink)}else for(const v of round(lo,hi,Math.max(2,Math.floor(h/(fs*3))))){const y=Y+(hi-v)/(hi-lo||1)*PH;out.line([[bx+bw,y],[bx+bw+tick*.6,y]],ink,thin);out.text(say2(v),bx+bw+tick,y+small*.35,small,ink)}
   if(p.unit&&p.kind!=='section')out.text(p.unit,bx,Y+PH+tick+small*.95,small,ink)}
  out.clip(X,Y,PW,PH);for(const m of it.marks){const at=(u,v)=>[X+(u-it.x0)/(it.x1-it.x0)*PW,Y+(v-it.y0)/(it.y1-it.y0)*PH],[a,b]=at(m.x0,m.y0),[c,d]=at(m.x1,m.y1),lw=fs*.16*s;
   if(m.type==='text'){const half=out.wide(m.text,size,true)/2+fs*.3*s;out.text(m.text,clamp(a,X+half,Math.max(X+half,X+PW-half)),clamp(b,Y+size*1.05,Y+PH-size*.3),size,m.ink,{align:'center',bold:true,halo:back})}else if(m.type==='box')out.rect(Math.min(a,c),Math.min(b,d),Math.abs(c-a),Math.abs(d-b),null,m.ink,lw);
   else{const r=Math.atan2(d-b,c-a),q=fs*.95*s;out.line([[a,b],[c-Math.cos(r)*q*.7,d-Math.sin(r)*q*.7]],m.ink,lw*1.2);out.poly([[c,d],...[-.42,.42].map(k=>[c-Math.cos(r+k)*q,d-Math.sin(r+k)*q])],m.ink)}}out.free();
  spots.push({i,x:X/s,y:Y/s,w,h});
 });
 return out;
}
/* The view */
let asked=0,look=1;
function paint(){asked=0;if(!box.open)return;const o=layout(),room=by('pfPaper'),wide=Math.max(200,room.clientWidth-30),high=Math.max(150,room.clientHeight-30);look=Math.min(wide/o.W,high/o.H,4);if(look<wide/o.W*.45)look=wide/o.W*.6;const k=look*Math.min(2,devicePixelRatio||1);
 if(!items.length){view.width=view.height=1;view.style.cssText='width:1px;height:1px';return}const out=draw(paper(o.W*k,o.H*k),k,o),g=view.getContext('2d');view.width=out.canvas.width;view.height=out.canvas.height;view.style.width=o.W*look+'px';view.style.height=o.H*look+'px';g.drawImage(out.canvas,0,0);
 const q=spots.find(q=>q.i===chosen);if(q&&items.length>1){g.strokeStyle='#4f9a86';g.lineWidth=2*k/look;g.setLineDash([6*k/look,4*k/look]);g.strokeRect((q.x-3)*k,(q.y-3)*k,(q.w+6)*k,(q.h+6)*k);g.setLineDash([])}
 if(grab?.now&&grab.spot){const {x,y,w,h}=grab.spot,[a,b]=grab.from,[c,d]=grab.now;g.strokeStyle='#e9a94a';g.lineWidth=1.5*k/look;if(tool==='arrow'){g.beginPath();g.moveTo(a*k,b*k);g.lineTo(c*k,d*k);g.stroke()}else g.strokeRect(Math.min(a,c)*k,Math.min(b,d)*k,Math.abs(c-a)*k,Math.abs(d-b)*k)}
 const px=Math.round(o.mm/25.4*Number(by('pfDpi').value));if(!by('pfStatus').classList.contains('skBad'))say(Math.round(o.mm)+' × '+Math.round(o.H/72*25.4)+' mm, '+px.toLocaleString('en')+' × '+Math.round(px*o.H/o.W).toLocaleString('en')+' pixels');
}
const redraw=()=>{if(!asked)asked=requestAnimationFrame(paint)};
function caption(){
 const c=D?.c,letters=by('pfLetters').value,name=i=>letters?letters.replace(/a/i,q=>String.fromCharCode((q==='A'?65:97)+i)).replace(/^([a-zA-Z])\)?$/,'($1)'):'',low=t=>/^[A-Z][a-z]/.test(t)&&!/^(Vp|Vs|CO)/.test(t)?t[0].toLowerCase()+t.slice(1):t;if(!c||!items.length)return '';
 return 'Figure 1. '+items.map((it,i)=>(items.length>1?name(i)+' ':'')+(i?low(it.title):it.title)).join('; ')+'. Model: '+(c.importGrid?.name||(c.regional?'regional model':c.structure))+', '+(c.ny>1?'3D, '+((c.nx-1)*c.dx/1000).toFixed(1)+' × '+((c.ny-1)*c.dy/1000).toFixed(1)+' km':((c.nx-1)*c.dx/1000).toFixed(1)+' km long')+', '+c.freq+' Hz '+(c.wave||by('wave')?.value||'')+' wavelet.';
}
function changed(){
 const list=by('pfList');list.replaceChildren(...items.map((it,i)=>{const r=document.createElement('div'),b=document.createElement('b'),t=document.createElement('span');r.setAttribute('role','option');r.tabIndex=0;r.setAttribute('aria-selected',String(i===chosen));b.textContent=String.fromCharCode(97+i);t.textContent=it.title;t.title=it.title;const button=(s,l,f)=>{const n=document.createElement('button');n.type='button';n.textContent=s;n.title=l;n.setAttribute('aria-label',l);n.onclick=e=>{e.stopPropagation();f();changed()};return n};
  r.append(b,t,button('↑','Move up',()=>{if(i){[items[i-1],items[i]]=[items[i],items[i-1]];chosen=i-1}}),button('×','Remove',()=>{items.splice(i,1);chosen=Math.min(chosen,items.length-1)}));r.onclick=()=>{chosen=i;changed()};r.onkeydown=e=>{if(e.key==='Enter')r.click()};return r}));
 const it=items[chosen];by('pfOne').hidden=!it;if(it){by('pfName').value=it.title;by('pfStyle').value=it.style;by('pfGain').value=it.gain;for(const n of box.querySelectorAll('[data-section]'))n.hidden=it.p.kind!=='section';for(const n of box.querySelectorAll('[data-axes]'))n.hidden=it.p.kind==='image';if(it.p.kind!=='image'){const kx=unit(it,'x')[0],ky=unit(it,'y')[0];for(const [id,v] of [['pfX0',it.x0*kx],['pfX1',it.x1*kx],['pfY0',it.y0*ky],['pfY1',it.y1*ky]])by(id).value=+v.toPrecision(5)}}
 for(const id of ['pfPng','pfPdf','pfSvg','pfPack'])by(id).disabled=!items.length;if(!typed)by('pfCaption').value=caption();redraw();
}
/* Mouse: zoom, arrows, labels and boxes */
const place=e=>{const r=view.getBoundingClientRect();return [(e.clientX-r.left)/look,(e.clientY-r.top)/look]},under=([x,y])=>spots.find(q=>x>=q.x-2&&x<=q.x+q.w+2&&y>=q.y-2&&y<=q.y+q.h+2),value=(q,[x,y])=>{const it=items[q.i];return [it.x0+clamp((x-q.x)/q.w,0,1)*(it.x1-it.x0),it.y0+clamp((y-q.y)/q.h,0,1)*(it.y1-it.y0)]};
view.onpointerdown=e=>{const from=place(e),spot=under(from);if(!spot)return;chosen=spot.i;if(items[chosen].p.kind==='image'){changed();return}grab={from,spot};view.setPointerCapture(e.pointerId);changed()};
view.onpointermove=e=>{if(!grab)return;grab.now=place(e);redraw()};
view.onpointerup=e=>{if(!grab)return;const g=grab,to=place(e),it=items[g.spot.i],[x0,y0]=value(g.spot,g.from),[x1,y1]=value(g.spot,to),far=Math.hypot(to[0]-g.from[0],to[1]-g.from[1])>5;grab=null;if(tool==='text')it.marks.push({type:'text',x0,y0,x1:x0,y1:y0,text:by('pfWord').value||'?',ink:by('pfInk').value});else if(far&&tool==='zoom'){if(Math.abs(to[0]-g.from[0])>5&&Math.abs(to[1]-g.from[1])>5){const flip=it.x1<it.x0;it.x0=flip?Math.max(x0,x1):Math.min(x0,x1);it.x1=flip?Math.min(x0,x1):Math.max(x0,x1);it.y0=Math.min(y0,y1);it.y1=Math.max(y0,y1)}}else if(far)it.marks.push({type:tool,x0,y0,x1,y1,ink:by('pfInk').value});changed()};
view.onpointercancel=()=>{grab=null;redraw()};
view.ondblclick=e=>{const q=under(place(e));if(!q||tool!=='zoom')return;const it=items[q.i],p=it.p;if(p.kind==='image')return;Object.assign(it,{x0:p.x0,x1:p.x1,y0:p.y0,y1:p.y1});changed()};
for(const b of box.querySelectorAll('[data-tool]'))b.onclick=()=>{tool=b.dataset.tool;for(const n of box.querySelectorAll('[data-tool]'))n.setAttribute('aria-pressed',String(n===b));by('pfWord').hidden=tool!=='text';by('pfInk').hidden=tool==='zoom';by('pfHint').textContent={zoom:'Drag on a panel to zoom, double-click for all of it.',arrow:'Drag from the tail to the point.',text:'Click where the label goes.',box:'Drag a box.'}[tool];view.style.cursor='crosshair'};
by('pfBack').onclick=()=>{const it=items[chosen];if(it?.marks.length){it.marks.pop();changed()}};
/* Files */
const file=()=>'figure_'+(items[0]?.title||'').toLowerCase().replace(/[^a-z0-9]+/g,'_').replace(/^_|_$/g,'').slice(0,40);
function big(most=1/0){const o=layout();let s=Number(by('pfDpi').value)/72;s=Math.min(s,Math.sqrt(1.6e8/(o.W*o.H)),16000/Math.max(o.W,o.H),most);const out=draw(paper(o.W*s,o.H*s),s,o);return {cv:out.canvas,o,dpi:s*72}}
// Journals read the size of a picture from its resolution, which PNG keeps in a pHYs chunk.
async function png(){
 const {cv,dpi}=big(),blob=await new Promise(r=>cv.toBlob(r,'image/png'));if(!blob)throw Error('The picture is too large. Choose a lower resolution.');const a=new Uint8Array(await blob.arrayBuffer()),c=new Uint8Array(21),d=new DataView(c.buffer),m=Math.round(dpi/.0254);d.setUint32(0,9);c.set([112,72,89,115],4);d.setUint32(8,m);d.setUint32(12,m);c[16]=1;let q=~0;for(let i=4;i<17;i++){q^=c[i];for(let k=0;k<8;k++)q=q>>>1^(q&1?0xedb88320:0)}d.setUint32(17,~q>>>0);return new Blob([a.subarray(0,33),c,a.subarray(33)],{type:'image/png'});
}
async function pdf(){
 const {cv,o}=big(),blob=await new Promise(r=>cv.toBlob(r,'image/jpeg',.96));if(!blob)throw Error('The picture is too large. Choose a lower resolution.');const a=new Uint8Array(await blob.arrayBuffer()),parts=[],at=[];let size=0;const text=s=>new TextEncoder().encode(s),put=(...l)=>{for(const p of l){const b=typeof p==='string'?text(p):p;parts.push(b);size+=b.length}},body=`q ${o.W.toFixed(2)} 0 0 ${o.H.toFixed(2)} 0 0 cm /I Do Q`;put('%PDF-1.4\n');const obj=(...l)=>{at.push(size);put(at.length+' 0 obj\n',...l,'\nendobj\n')};
 obj('<< /Type /Catalog /Pages 2 0 R >>');obj('<< /Type /Pages /Count 1 /Kids [3 0 R] >>');obj(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${o.W.toFixed(2)} ${o.H.toFixed(2)}] /Resources << /XObject << /I 4 0 R >> >> /Contents 5 0 R >>`);obj(`<< /Type /XObject /Subtype /Image /Width ${cv.width} /Height ${cv.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${a.length} >>\nstream\n`,a,'\nendstream');obj(`<< /Length ${body.length} >>\nstream\n${body}\nendstream`);
 const start=size;put(`xref\n0 ${at.length+1}\n0000000000 65535 f \n`+at.map(v=>String(v).padStart(10,'0')+' 00000 n \n').join('')+`trailer\n<< /Size ${at.length+1} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF\n`);return new Blob(parts,{type:'application/pdf'});
}
function svg(){const o=layout(),s=300/72,out=draw(drawing(o.W*s,o.H*s,[o.mm,o.H/72*25.4]),s,o);return new Blob([out.svg],{type:'image/svg+xml'})}
const save=(id,make,ext,type)=>{by(id).onclick=async()=>{const b=by(id);b.disabled=true;say('Drawing…');try{await new Promise(r=>setTimeout(r,30));download(file()+'.'+ext,[await make()],type);say('Saved as '+ext.toUpperCase()+'.')}catch(e){say(e.message,true)}finally{b.disabled=false;}}};
save('pfPng',png,'png','image/png');save('pfPdf',pdf,'pdf','application/pdf');save('pfSvg',async()=>svg(),'svg','image/svg+xml');save('pfPack',pack,'zip','application/zip');
/* Everything a reader needs to draw and check the figure again. */
const version=document.querySelector('meta[name=version]').content;
// What the main window did, in the words of a methods section. Only settings that were in use are named.
function methods(c=D.c){
 const km=v=>+(v/1000).toPrecision(4)+' km',depth=c.domain==='Depth',name=c.importGrid?.name||(c.regional?'regional model':c.structure),area=c.ny>1?km((c.nx-1)*c.dx)+' by '+km((c.ny-1)*c.dy):km((c.nx-1)*c.dx)+' long',how=($('modelMethod').querySelector('option[value="'+c.modelMethod+'"]')?.textContent||c.modelMethod).replace(' (recommended)',''),q=Number(c.qFactor);
 return ['The seismic of the model was computed with SeisModel Studio '+version+' (Hamdane, 2026). The earth model, "'+name+'", is '+area+(c.ny>1?', ':' and ')+(c.importGrid?km((c.importGrid.nz-1)*c.importGrid.dz):km(c.maxDepth))+' deep. The method is "'+how+'", with '+(c.nx*c.ny).toLocaleString('en')+' traces every '+c.dx+(c.ny>1?' by '+c.dy:'')+' m and '+c.ns.toLocaleString('en')+' samples of '+(depth?c.dz+' m in depth':c.dt+' ms in two-way time')+'.',
  'The wavelet is "'+$('wave').value+'" with '+c.freq+' Hz.'+(q>0?' Attenuation is applied with Q = '+q+'.':'')+(c.noise>0?' Random noise of '+c.noise+' % is added, with seed '+c.seed+'.':noiseTypes.some(n=>c[n]>0)?' Noise is added as listed in the model file.':' No random noise is added.')].join(' ');
}
// NumPy file: a short header, then the numbers as they are, one row for each depth or time.
function npy(p){
 const head="{'descr': '<f4', 'fortran_order': False, 'shape': ("+p.h+', '+p.w+'), }',size=Math.ceil((11+head.length)/64)*64,out=new ArrayBuffer(size+4*p.w*p.h),u=new Uint8Array(out),v=new DataView(out);u.set([147,78,85,77,80,89,1,0]);v.setUint16(8,size-10,true);u.fill(32,10,size);for(let i=0;i<head.length;i++)u[10+i]=head.charCodeAt(i);u[size-1]=10;
 for(let j=0,k=size;j<p.h;j++)for(let i=0;i<p.w;i++,k+=4)v.setFloat32(k,p.get(i,j),true);return out;
}
const script=`# Draws the panels of the figure again from their data. Needs numpy and matplotlib.
import json, os
import numpy as np, matplotlib.pyplot as plt

here = os.path.dirname(os.path.abspath(__file__))
with open(os.path.join(here, "panels.json"), encoding="utf-8") as f:
    panels = [p for p in json.load(f) if p["file"]]
columns = min(2, len(panels))
rows = -(-len(panels) // columns)
figure, axes = plt.subplots(rows, columns, figsize=(6.85, 2.5 * rows), squeeze=False)
for ax in axes.flat[len(panels):]:
    ax.axis("off")
for ax, p in zip(axes.flat, panels):
    a = np.load(os.path.join(here, p["file"]))
    dx = (p["x_last"] - p["x_first"]) / max(1, a.shape[1] - 1) / 2
    dy = (p["y_last"] - p["y_first"]) / max(1, a.shape[0] - 1) / 2
    image = ax.imshow(a, aspect="auto", cmap="seismic" if p["low"] == -p["high"] else "viridis",
                      vmin=p["low"], vmax=p["high"],
                      extent=(p["x_first"] - dx, p["x_last"] + dx, p["y_last"] + dy, p["y_first"] - dy))
    ax.set_xlim(*p["x_shown"])
    ax.set_ylim(*p["y_shown"][::-1])
    ax.set_title(p["panel"] + "  " + p["title"], fontsize=8, loc="left")
    ax.set_xlabel(p["x_name"], fontsize=7)
    ax.set_ylabel(p["y_name"], fontsize=7)
    ax.tick_params(labelsize=7)
    figure.colorbar(image, ax=ax).set_label(p["unit"], fontsize=7)
figure.tight_layout()
figure.savefig(os.path.join(here, "figure_again.png"), dpi=300)
`;
async function pack(){
 const text=t=>new TextEncoder().encode(t).buffer,files=[['figure.png',await(await png()).arrayBuffer()],['figure.svg',await svg().arrayBuffer()]],list=[],full=(l,u)=>l+(u?' ('+u+')':'');let bytes=0;for(const {p} of items)if(p.get&&!p.pixel)bytes+=4*p.w*p.h;studioCheckAllocation(2*bytes,'The package');
 for(const [i,it] of items.entries()){
  const p=it.p,letter=String.fromCharCode(97+i),data=!!p.get&&!p.pixel,name=data?'data/panel_'+letter+'.npy':null;say('Writing panel '+letter+'…');await new Promise(r=>setTimeout(r));if(data)files.push([name,npy(p)]);const top=p.kind==='section'?p.hi/it.gain:p.hi;
  list.push({panel:letter,title:it.title,file:name,unit:p.unit||'',low:p.kind==='section'?-top:p.lo,high:top,x_name:full(p.xl,p.ux),y_name:full(p.yl,p.uy),x_first:p.x0,x_last:p.x1,y_first:p.y0,y_last:p.y1,x_shown:[it.x0,it.x1],y_shown:[it.y0,it.y1],marks:it.marks});
 }
 const link=await studioShare.link().catch(()=>''),lost=researchGrid&&!researchGrid.benchmarkId,other=list.filter(p=>!p.file).map(p=>p.panel),caption=by('pfCaption').value.trim();
 files.push(['panels.json',text(JSON.stringify(list,null,1))],['plot.py',text(script)],['model.json',text(studioProjects.capture())],['citation.bib',text(studioShare.cite.bib)],['caption.txt',text(caption+'\n')],['methods.txt',text(methods()+'\n\n'+studioShare.cite.text+'\n')],
  ['README.txt',text(['Figure made with SeisModel Studio '+version,'',caption,'','figure.png, figure.svg   The figure','data/panel_*.npy         Numbers of every panel, one row for each depth or time (NumPy, 32-bit)','panels.json              Axes, units, colour range and marks of every panel','plot.py                  Draws the panels again with Python','model.json               The model and all its settings. Open it with File, Open','methods.txt              How the seismic of the model was computed','citation.bib             Reference for BibTeX','',...(link?['Open the model in the browser:',link,'']:[]),...(lost?['The model uses an imported grid. Its numbers are not in model.json: add the project file that the app saves.','']:[]),...(other.length?['Panels kept as a picture only: '+other.join(', ')+'.','']:[]),'All data are synthetic. Read methods.txt before use: results of other windows have settings of their own.',''].join('\r\n'))]);
 return new Blob(zipStore(files),{type:'application/zip'});
}
by('pfCopy').onclick=async()=>{try{await navigator.clipboard.writeText(by('pfCaption').value);say('Caption copied.')}catch{by('pfCaption').select();say('Press Ctrl+C to copy the caption.')}};by('pfCite').onclick=()=>{const n=by('pfCaption'),t='Made with SeisModel Studio ('+studioShare.cite.text.replace(/\s+/g,' ').trim()+')';if(!n.value.includes('SeisModel Studio')){n.value=n.value.trim()+' '+t;typed=true}};
by('pfCaption').oninput=()=>{typed=!!by('pfCaption').value.trim()};
by('pfAdd').onchange=()=>{const q=offer[Number(by('pfAdd').value)];if(by('pfAdd').value!==''&&q)add(q[2]);by('pfAdd').value=''};
by('pfName').oninput=()=>{const it=items[chosen];if(it){it.title=by('pfName').value;by('pfList').children[chosen].children[1].textContent=it.title;if(!typed)by('pfCaption').value=caption();redraw()}};
by('pfStyle').onchange=()=>{const it=items[chosen];if(it){it.style=by('pfStyle').value;redraw()}};by('pfGain').oninput=()=>{const it=items[chosen],v=Number(by('pfGain').value);if(it&&v>0){it.gain=v;redraw()}};
for(const [id,k,axis] of [['pfX0','x0','x'],['pfX1','x1','x'],['pfY0','y0','y'],['pfY1','y1','y']])by(id).onchange=()=>{const it=items[chosen],v=Number(by(id).value)/(it?unit(it,axis)[0]:1);if(!it||by(id).value==='')return;const was=it[k];it[k]=v;if(Math.abs(it[axis+'1']-it[axis+'0'])<1e-9)it[k]=was;changed()};
for(const id of ['pfSize','pfOwn','pfCols','pfShape','pfText','pfLetters','pfDpi','pfLook','pfKm','pfBars','pfSame'])by(id).addEventListener('input',()=>{by('pfOwnBox').hidden=by('pfSize').value!=='own';changed()});
by('pfClose').onclick=()=>box.close();for(const t of ['input','change','keydown'])box.addEventListener(t,e=>e.stopPropagation());new ResizeObserver(redraw).observe(by('pfPaper'));
function open(list){if(!box.open)box.showModal();fill();if(Array.isArray(list))for(const p of list)add(()=>[result(p)]);else if(!items.length&&D)add(()=>[earth(0),seismic()]);changed()}
return {open,add:list=>open(list),items,png,pdf,svg,pack,methods,earth,seismic,result,clear(){items.length=0;chosen=-1;typed=false;changed()}};
})();
window.studioFigure=studioFigure;
