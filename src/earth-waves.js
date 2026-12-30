/* The last 3D shot in the 3D view: its wavefield on the sections through the shot, between the rock bodies. */
const studioEarthWaves=t=>{
'use strict';
const {S,scene,el}=t,cut=(v,a,b)=>Math.max(a,Math.min(b,v)),names={xz:'waveX',yz:'waveY',xy:'waveZ'};let at=0,timer=0,run=null,meshes={},pictures={};
const live=()=>{const q=window.studioWaveVolume?.live;return q?.frames.length&&t.source&&q.s.c===t.source.c?q:null},frames=()=>live().frames.filter(Boolean);
const clear=()=>{for(const k of [...Object.values(names),'waveShot'])scene.set(k,null)};
// A plane as a fine net, so that it bends with the time axis where the model is in time.
function net(name,q){
 const {s}=q,p=s.plan,{x,y,z}=s.slices,V=t.frame,C=t.cols,n=V.time?64:1,X=i=>s.x0+i*p.hx,Y=j=>V.line?0:s.y0+j*p.hy,lx=(p.nx-1),ly=(p.ny-1),lz=(p.nz-1)*p.hz,data=[],index=[];
 const down=(px,py,d)=>{if(!V.time)return d;const i=cut(Math.round(px/Math.max(1,V.Lx)*(C.gx-1)),0,C.gx-1),j=V.line?0:cut(Math.round((py-V.y0)/Math.max(1,V.y1-V.y0)*(C.gy-1)),0,C.gy-1);return C.clock[j*C.gx+i].to(d)};
 for(let b=0;b<=n;b++)for(let a=0;a<=n;a++){const u=a/n,v=b/n,px=name==='yz'?X(x):X(u*lx),py=name==='xz'?Y(y):name==='yz'?Y(u*ly):Y(v*ly);data.push(px,py,down(px,py,name==='xy'?z*p.hz:v*lz),u,v,0,0,0)}
 for(let b=0;b<n;b++)for(let a=0;a<n;a++){const k=b*(n+1)+a;index.push(k,k+1,k+n+1,k+1,k+n+2,k+n+1)}
 return {data:new Float32Array(data),index:new Uint32Array(index)};
}
// Pale rock with the waves in the colours of the seismic. a: values, columns first.
function picture(name,q,f){
 const b=q.base,cols=name==='yz'?b.my:b.mx,rows=name==='xy'?b.my:b.mz,v=b[name],w=f[name],out=new Uint8Array(4*cols*rows),lut=t.seismicColours(),level=3**(2*S.waveGain)/f.peak,range=q.span||=(()=>{let lo=Infinity,hi=-Infinity;for(const k of ['xz','yz','xy'])for(const x of b[k]){if(x<lo)lo=x;if(x>hi)hi=x}return [lo,hi-lo||1]})();
 for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){const o=i*rows+j,k=4*(j*cols+i),g=226-150*(v[o]-range[0])/range[1],m=w?cut(w[o]*level,-1,1):0,a=Math.min(1,1.4*Math.abs(m)**.5),c=4*Math.round((m*.5+.5)*(lut.length/4-1));for(let r=0;r<3;r++)out[k+r]=g*(1-a)+lut[c+r]*a;out[k+3]=255}
 return {width:cols,height:rows,data:out};
}
function draw(){
 const q=S.waves?live():null;if(!q||!t.cols){clear();stop();return}
 const list=frames();at=cut(at,0,list.length-1);const f=list[at];if(run!==q||meshes.of!==t.cols){run=q;meshes={of:t.cols}}
 for(const [k,id] of Object.entries(names)){if(k==='yz'&&!f.yz||t.frame.line&&k!=='xz'||k==='xy'&&!S.waveSlice){scene.set(id,null);continue}scene.set(id,{kind:'mesh',...(meshes[k]||=net(k,q)),image:picture(k,q,f),uv:true,flat:true,lift:-3,color:[.8,.8,.8]})}
 const s=q.s,p=s.plan;if(s.shot){const x=s.x0+s.shot.x*p.hx,y=t.frame.line?0:s.y0+s.shot.y*p.hy;scene.set('waveShot',{kind:'point',data:new Float32Array([x,y,0,1,.82,.2,1,15]),over:true})}
 if(slider){slider.max=list.length-1;slider.value=at}if(!t.film)t.tell('Waves at '+Math.round(f.time)+' ms',[timer?'Pause':'Play',()=>timer?stop(true):play()],['Hide',hide]);
}
const step=now=>{if(!timer)return;if(!t.shown()||!live()){stop();return}if(now-last>85){last=now;at=(at+1)%frames().length;draw()}timer=requestAnimationFrame(step)};let last=0,slider=null;
function play(){if(timer||!live())return;last=0;timer=requestAnimationFrame(step)}
function stop(show){cancelAnimationFrame(timer);timer=0;if(show)draw()}
function hide(){S.waves=false;stop();clear();t.tell('');t.save();t.list()}
// Brings the sections to the shot and opens the corner in front of them.
function show(){
 const q=live();if(!q)return false;const {s}=q,p=s.plan,c=t.source.c;Object.assign(S,{waves:true,cut:true,il:true,xl:true,volume:false});t.put(1,Math.round((s.y0+s.slices.y*p.hy)/(c.dy||1)));t.put(0,Math.round((s.x0+s.slices.x*p.hx)/c.dx));t.save();t.apply();at=0;draw();if(!matchMedia('(prefers-reduced-motion:reduce)').matches)play();else{at=Math.floor(frames().length*.4);draw()}t.list();return true;
}
return {show,draw,play,stop,hide,get on(){return !!S.waves&&!!live()},get ready(){return !!live()},get at(){return at},set at(v){at=v;draw()},
 // The model changed, so its waves are gone.
 fresh(){run=null;meshes={};if(S.waves&&!live()){clear();stop()}else draw()},
 rows({check,slideRow}){
  if(!live())return [];slider=el('input',{type:'range',min:0,max:frames().length-1,step:1,value:at});slider.setAttribute('aria-label','Time of the waves');slider.oninput=()=>{stop();at=Number(slider.value);draw()};
  return [el('h4',{},'Waves of the 3D shot'),check('Show the waves',()=>!!S.waves,v=>v?show():hide()),...(S.waves?[el('label',{className:'f'},'Time',slider),slideRow('Strength','waveGain',draw,-1),...(t.frame.line?[]:[check('On a depth slice',()=>!!S.waveSlice,v=>{S.waveSlice=v;draw()})])]:[])];
 }};
};
