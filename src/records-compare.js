/* Observed, modelled and difference of one shot, for both inversion windows. */
const studioRecordCheck=(()=>{
'use strict';
const K=studioKit,F=K.field,PANELS=10,INK='#e0672c',held=new Map();
const main=id=>'<div data-in="data" class="skPair" style="grid-template-columns:repeat(3,minmax(0,1fr));grid-template-rows:minmax(0,1fr) minmax(110px,.38fr)">'+F.plot(id+'Seen','Observed')+F.plot(id+'Model','Modelled')+F.plot(id+'Left','Difference')+F.plot(id+'Trace','One receiver','style="grid-column:1/-1"')+'</div>';
const view=(id,shots=false)=>(shots?'<label class="tnShow">Shot<select id="'+id+'Shot"></select></label>':'')+'<label class="tnShow">Modelled with<select id="'+id+'With"><option value="now">The rock now</option><option value="start">The start</option></select></label><label class="tnShow">View<select id="'+id+'Look"><option value="side">Side by side</option><option value="mix">In turns</option></select></label>';
const shown=(id,on)=>{for(const k of ['Shot','With','Look'])if($(id+k))$(id+k).closest('label').hidden=!on};
// Part of the records that stays unexplained, and how late the modelled trace comes.
function measure(q){let a=0,b=0;for(let k=0;k<q.seen.length;k++){a+=(q.seen[k]-q.model[k])**2;b+=q.seen[k]**2}return b?100*Math.sqrt(a/b):0}
function late(q,i){const {ns}=q,step=(q.t[1]-q.t[0])/(ns-1),most=Math.min(ns-1,Math.round(1.2/q.hz/step)),s=q.seen.subarray(i*ns,(i+1)*ns),m=q.model.subarray(i*ns,(i+1)*ns);let best=0,at=null;for(let l=-most;l<=most;l++){let u=0,e=0;for(let n=Math.max(0,-l);n<Math.min(ns,ns-l);n++){u+=s[n]*m[n+l];e+=m[n+l]**2}u/=Math.sqrt(e)||1;if(u>best){best=u;at=l}}return at===null?null:at*step}
const axes={L:46,R:8,xlabel:'Receiver (km)',ylabel:'Time (s)'};
function gather(cv,title,q,get,level,i=null){const f=K.plot(cv,title,{...axes,x:q.x,y:q.t});K.seismic(f,get,q.n,q.ns,{level:.22*level});f.axes();if(i!==null)f.inside(c=>{const x=f.L+(i+.5)/q.n*f.W;c.strokeStyle='#fff';c.lineWidth=3;c.beginPath();c.moveTo(x,f.T);c.lineTo(x,f.T+f.H);c.stroke();c.strokeStyle=INK;c.lineWidth=1.3;c.beginPath();c.moveTo(x,f.T);c.lineTo(x,f.T+f.H);c.stroke()});return f}
const parts=q=>[['Observed',(i,j)=>q.seen[i*q.ns+j]],['Modelled, '+q.with,(i,j)=>q.model[i*q.ns+j]],['Difference, '+K.fmt(measure(q),3)+' % unexplained',(i,j)=>q.seen[i*q.ns+j]-q.model[i*q.ns+j]]];
function trace(cv,q,i){
 const {ns}=q,step=(q.t[1]-q.t[0])/(ns-1),s=q.seen.subarray(i*ns,(i+1)*ns),m=q.model.subarray(i*ns,(i+1)*ns),l=late(q,i),top=1.08*Math.max(...s.map(Math.abs),...m.map(Math.abs))||1,ms=l===null?'':', modelled '+(Math.abs(l)<step/2?'on time':K.fmt(1000*Math.abs(l),3)+' ms '+(l>0?'late':'early')+(Math.abs(l)>.5/q.hz?', more than half a cycle':'')),f=K.plot(cv,'Receiver at '+K.fmt(q.x[0]+i/Math.max(1,q.n-1)*(q.x[1]-q.x[0]),3)+' km'+ms,{x:q.t,y:[top,-top],xlabel:'Time (s)',ylabel:'',L:46,R:8});
 K.curve(f,ns,n=>q.t[0]+n*step,n=>s[n],K.css('--text'),1.6);K.curve(f,ns,n=>q.t[0]+n*step,n=>m[n],INK,1.6,[6,3]);f.c.strokeStyle=K.css('--line2');f.c.strokeRect(f.L+.5,f.T+.5,f.W-1,f.H-1);f.c.font='10.5px '+K.css('--font');f.c.fillStyle=K.css('--muted');f.c.textAlign='center';for(const t of studioTicks(q.t[0],q.t[1],Math.max(3,f.W/90)))f.c.fillText(t,f.X(Number(t)),f.T+f.H+15);f.c.fillText('Time (s)',f.L+f.W/2,f.T+f.H+29);f.c.textAlign='left';K.names(f,[['Observed',K.css('--text')],['Modelled',INK]]);
}
// q: {seen, model, n, ns, x, t, hz, with}. Without it the message stands in the plots.
function draw(id,q,text){
 const mix=$(id+'Look').value==='mix'&&!!q,all=['Seen','Model','Left','Trace'].map(k=>$(id+k));all[0].style.gridColumn=mix?'1/-1':'';all[1].style.display=all[2].style.display=mix?'none':'';held.set(id,q);
 if(!q){for(const cv of all)K.message(K.plot(cv,'',{x:[0,1],y:[0,1]}),text);return}
 const at=Math.min(q.n-1,Math.round((draw.at??.3)*(q.n-1))),level=K.strong(q.seen);
 if(mix){const width=q.n/PANELS,f=gather(all[0],'Observed and modelled in turns, '+q.with,q,(i,j)=>(Math.floor(i/width)%2?q.model:q.seen)[i*q.ns+j],level,at);for(let k=0;k<PANELS;k++)K.tag(f.c,k%2?'Modelled':'Observed',f.L+k/PANELS*f.W+5,f.T+14)}
 else parts(q).forEach(([t,get],k)=>gather(all[k],t,q,get,level,at));
 trace(all[3],q,at);
}
function wire(id,redraw){for(const k of ['Seen','Model','Left'])$(id+k).onclick=e=>{const q=held.get(id);if(!q)return;const b=$(id+k).getBoundingClientRect();draw.at=K.clip((e.clientX-b.left-axes.L)/(b.width-axes.L-axes.R),0,1);redraw()};for(const k of ['Shot','With','Look'])if($(id+k))$(id+k).addEventListener('change',redraw)}
// The three records beside one another on white, for a paper.
function figure(q){const w=720,h=620,cv=document.createElement('canvas'),level=K.strong(q.seen);cv.width=6*w;cv.height=2*h;const c=cv.getContext('2d');c.fillStyle='#fff';c.fillRect(0,0,cv.width,cv.height);parts(q).forEach(([t,get],k)=>c.drawImage(K.onPaper(w,h,x=>gather(x,'abc'[k]+')  '+t,q,get,level)),2*w*k,0,2*w,2*h));return cv}
const save=(q,name)=>figure(q).toBlob(b=>download(name,[b],'image/png'));
// Both records go to the saved data.
const keep=(q,x,hz)=>{for(const [name,a] of [['Observed shot',q.seen],['Modelled shot',q.model],['Observed minus modelled',q.seen.map((v,k)=>v-q.model[k])]])studioStore.keep('inversion',name+', '+hz,{n:q.n,rows:q.ns,x,z:[Math.max(0,1000*q.t[0]),1000*q.t[1]],unit:'ms'},a)};
return {keep,main,view,shown,draw,wire,figure,save,measure};
})();
