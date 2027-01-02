/* 3D waves in the Windows program itself: all cores, all free memory, and the same numbers as wave-volume.js.
   The session has the same form as the one of the graphics card. */
const studioNative=window.studioNative=(()=>{
'use strict';
const PIECE=16<<20,KEYS=['vp','rho','loss','eps','delta','ax','ay'],rest=ms=>new Promise(r=>setTimeout(r,ms));let about=null,base='/host/native/';
const call=async(way,body)=>{const r=await fetch(base+way,body===undefined?{}:{method:'POST',body});if(!r.ok)throw Error(await r.text());return r},json=async(way,body)=>(await call(way,body)).json();
async function look(){return about=await json('about')}
async function up(way,a){const b=new Uint8Array(a.buffer,a.byteOffset,a.byteLength);for(let at=0;at<b.length;at+=PIECE)await call(way(at,b.length),b.slice(at,at+PIECE))}
async function down(id,name,length){const a=new Float32Array(length),b=new Uint8Array(a.buffer);for(let at=0;at<b.length;at+=PIECE)b.set(new Uint8Array(await (await call('out/'+id+'/'+name+'/'+at+'/'+Math.min(PIECE,b.length-at))).arrayBuffer()),at);return a}
// Grid cells and work that this computer can take. 85 % of the free memory, and two arrays of the model stay in the page.
const limits=(aniso,tilt,lossy)=>({cells:Math.min(1.5e9,Math.max(4e7,.85*(about?.free||0)/4/((tilt?20:aniso?14:8)+(lossy?aniso?8:5:0)))),work:2e14});
async function session(p,model,{zero=false}={}){
 const aniso=!!model.eps,plan={...p,cuts:undefined,aniso,tilt:aniso&&!!model.ax,lossy:!!model.loss,fade:model.loss?p.fade:null,zero,calm:aniso&&p.calm!==false,vmax:p.vmax||0,threads:0},{id}=await json('new',JSON.stringify(plan));let pace=0,way='';
 const close=()=>{call('free/'+id,'').catch(()=>{})},{ns,every,lead,nt,nx,ny,nz,hz,dt,freq}=p;
 const wait=async(tell=()=>{},check=()=>{})=>{for(let n=0;;n++){let s;try{check();s=await json('state/'+id)}catch(e){call('stop/'+id,'').catch(()=>{});throw e}if(s.error)throw Error(s.error);if(!s.busy){pace=s.pace;way=s.steps+' × '+s.strips;return}tell({progress:s.part});await rest(n<20?25:100)}};
 const fine=a=>{for(const v of a)if(!Number.isFinite(v))throw Error('The wavefield became unstable.')};
 try{for(const k of KEYS)if(model[k])await up(at=>'model/'+id+'/'+k+'/'+at,model[k]);await call('ready/'+id,'');await wait()}catch(e){close();throw e}
 return {close,get pace(){return pace},get way(){return way},
  async shot({shot=null,receivers,receiverZ,frames=0,slices=null},send=()=>{},check=()=>{}){
   const gap=frames&&slices?Math.max(1,Math.ceil((ns-1)/frames)):0,count=gap?Math.floor((ns-1)/gap)+1:0,thin=[nx,ny,nz].map(n=>Math.max(1,Math.ceil(n/256))),wide=[nx,ny,nz].map((n,i)=>Math.ceil(n/thin[i])),[wx,wy,wz]=wide,size=wx*wz+wx*wy+wy*wz;
   await call('run/'+id,JSON.stringify({shot:shot&&[shot.x,shot.y,shot.z],receivers:receivers.flat(),receiverZ,gap,frames:count,thin,wide,cut:slices?[slices.x,slices.y,slices.z]:[0,0,0]}));await wait(send,check);
   const out=await down(id,'traces',receivers.length*ns);waveTimeCorrection(out,ns,p.sample,dt,freq*4);fine(out);
   if(count){const f=await down(id,'film',count*size);for(let n=0;n<count;n++){const a=n*size,b=a+wx*wz,c=b+wx*wy;send({frame:n,time:n*gap*p.sample,from:0,xz:f.slice(a,b),xy:f.slice(b,c),yz:f.slice(c,c+wy*wz)})}}
   return {traces:out,ids:Int32Array.from(receivers.keys())};
  },
  async image({shot,receivers,receiverZ,traces,weights,mute,ghosts=null},send=()=>{},check=()=>{}){
   const last=(ns-1)*every,forward=lead+Math.ceil(.65*last),limit=Math.min(last,forward-lead-Math.ceil(.5/freq/dt)),data=volumeMuted(p,receivers.map((_,n)=>n),traces,mute,ghosts),gain=receivers.map(([x,y],n)=>weights[n]*2*model.vp[(x*ny+y)*nz+receiverZ]*dt/hz);
   await up((at,all)=>'data/'+id+'/'+at+'/'+all,data);await call('run/'+id,JSON.stringify({image:true,shot:[shot.x,shot.y,shot.z],receivers:receivers.flat(),receiverZ,gain,forward,last,limit}));await wait(send,check);
   const num=await down(id,'num',nx*ny*nz),den=await down(id,'den',nx*ny*nz);fine(num);return {num,den,from:Int32Array.of(0)};
  }};
}
return {session,look,limits,get about(){return about},get here(){return !!window.studioHost?.here&&!!about},set base(v){base=v}};
})();
