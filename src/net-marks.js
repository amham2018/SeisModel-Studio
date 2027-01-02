/* A network that looks for what you mark. Labels are 0 (nothing said), 1 (this is it) and 2 (this is not it), on the samples of a section.
   One block of traces in five is held back to check the result. The library is also part of the source of the workers. */
const netMarksLibrary=(N=>{
const PN=64,PM=64,BLOCK=12,held=i=>Math.floor(i/BLOCK)%5===2;
const count=(label,nx,ns,back)=>{const c=[0,0,0];for(let i=0;i<nx;i++)if(held(i)===back)for(let j=0;j<ns;j++)c[label[i*ns+j]]++;return c};
// Each kind counts the same, however much of it was marked. d receives the slope.
const loss=t=>(y,d)=>{let a=0,b=0,s=0;for(const v of t)if(v===1)a++;else if(v===2)b++;for(let i=0;i<y.length;i++){if(!t[i]){d[i]=0;continue}const yes=t[i]===1,k=(a&&b?.5:1)/(yes?a:b),p=1/(1+Math.exp(-y[i]));s-=k*Math.log(Math.max(1e-7,yes?p:1-p));d[i]=k*(p-(yes?1:0))}return s};
// Share of the marks that the answer gets right, the mean of both kinds.
function score(y,label,nx,ns,back=true){const ok=[0,0,0],all=[0,0,0];for(let i=0;i<nx;i++)if(held(i)===back)for(let j=0;j<ns;j++){const o=i*ns+j,t=label[o];if(t){all[t]++;if(y[o]>0===(t===1))ok[t]++}}const k=[1,2].filter(t=>all[t]);return k.length===2?[k.reduce((s,t)=>s+ok[t]/all[t],0)/2,1]:[0,0]}
const fold=(v,l)=>{if(l<2)return 0;const p=2*l-2;v=(v%p+p)%p;return v<l?v:p-v};
function patch(sets,r){
 const q=sets[Math.floor(r()*sets.length)],kind=q.at[1].length&&(r()<.5||!q.at[2].length)?1:2,o=q.at[kind][Math.floor(r()*q.at[kind].length)],{nx,ns}=q,i0=Math.floor(o/ns)-Math.floor(r()*PN),j0=o%ns-Math.floor(r()*PM),flip=r()<.5,gain=Math.exp(.35*N.normal(r)),noise=.12*r(),a=new Float32Array(PN*PM),t=new Uint8Array(PN*PM);
 for(let i=0;i<PN;i++){const x=i0+(flip?PN-1-i:i),u=fold(x,nx),own=x===u&&!held(x);for(let j=0;j<PM;j++){const y=j0+j,v=fold(y,ns),k=i*PM+j;a[k]=gain*q.a[u*ns+v]+noise*N.normal(r);t[k]=own&&y===v?q.label[u*ns+v]:0}}return [a,t];
}
/* The same messages as the trainer of net-examples.js. */
function trainer(post){let o,net,r;return d=>{
 if(d.start){o=d.start;net=N.machine(N.shape(),{learn:true});r=N.random(o.seed+77*o.me);o.used=o.sets.map(q=>{const at=[[],[],[]];for(let i=0;i<q.nx;i++)if(!held(i))for(let j=0;j<q.ns;j++){const t=q.label[i*q.ns+j];if(t)at[t].push(i*q.ns+j)}return {...q,at}}).filter(q=>q.at[1].length||q.at[2].length);post({ready:true});return}
 if(d.learn){net.weights=d.learn;const B=o.batch||3;let l=0;for(let b=0;b<B;b++){const [a,t]=patch(o.used,r);l+=net.learn(a,PN,PM,loss(t))/B}const q=net.take();for(let i=0;i<q.length;i++)q[i]/=B;post({grad:q,loss:l},[q.buffer]);return}
 if(d.check){net.weights=d.check;let a=0,b=0;o.sets.forEach((q,i)=>{if(i%o.team!==o.me)return;const s=score(N.use(net,q.a,q.nx,q.ns),q.label,q.nx,q.ns);a+=s[0];b+=s[1]});post({score:[a,b],before:0})}
}}
return {held,count,loss,score,patch,trainer,PN,PM,BLOCK};
});
if(typeof module!=='undefined')module.exports=netMarksLibrary;
