/* "Can I see a 20 m gas sand 1800 m deep?" The body is put into a copy of the earth, and the seismic with and without it is compared
   at its middle. Nothing of the model changes. */
const whatIf=((words,E)=>{
const {abs,sqrt,max,min,round,exp,PI}=Math;
/* The question: {kind:'see'|'thin'|'frequency', step} or null. */
function read(text){
 let t=text.toLowerCase().replace(/[?!.]+\s*$/,'').replace(/\s+/g,' ').trim(),kind='see',m;
 if(m=t.match(/^how (?:thin|small) (?:can|could|may) (?:an? |the )?(.+?) be(?: (?:to be )?(?:seen|visible|found|detected|resolved))?(?: (?:and still )?(?:be )?(?:seen|visible|found|detected|resolved))?( (?:at|on|in|\d).*)?$/)){kind='thin';t=m[1]+(m[2]||'')}
 else if(m=t.match(/^(?:what|which) frequency (?:do i need |is needed |would i need |should i use )?(?:to (?:see|find|image|detect|resolve|show)|for) (.+)$/)){kind='frequency';t=m[1]}
 else if(m=t.match(/^(?:can|could|would|will|do|does) (?:i|we|you|it|seismic|this survey|the survey|my survey|the seismic|this line) (?:ever |really )?(?:see|find|image|detect|resolve|show|notice) (.+)$/))t=m[1];
 else if(m=t.match(/^(?:is|are|would|will|can) (.+?) (?:be )?(?:visible|detectable|seen|detected|found|resolved)( (?:at|on|in|\d).*)?$/))t=m[1]+(m[2]||'');
 else return null;
 let hz=null;t=t.replace(/(?:,? ?(?:at|with) )?(\d+(?:\.\d+)?) ?hz(?: waves?| wavelet)?/,(_,v)=>{hz=+v;return ''}).trim();const s=words.read('add '+(/^(?:an?|the|some) /.test(t)?t:'a '+t));if(!s||s.unknown||s.do!=='body')return null;return {kind,step:s,hz};
}
const ricker=(t,f)=>{const a=(PI*f*t)**2;return (1-2*a)*exp(-a)};
/* Zero offset trace of one column by exact sums over its interfaces. */
function spikes(vp,rho,dz){const t=[],r=[];let time=0;for(let j=1;j<vp.length;j++){time+=2*dz/vp[j-1];const a=vp[j-1]*rho[j-1],b=vp[j]*rho[j];if(abs(b-a)>1e-9*a){t.push(time);r.push((b-a)/(b+a))}}return {t,r,end:time}}
function trace(s,f,t0,n,dt){const a=new Float64Array(n),reach=1.5/f;for(let k=0;k<s.t.length;k++){const i0=max(0,Math.ceil((s.t[k]-reach-t0)/dt)),i1=min(n-1,Math.floor((s.t[k]+reach-t0)/dt));for(let i=i0;i<=i1;i++)a[i]+=s.r[k]*ricker(t0+i*dt-s.t[k],f)}return a}
const peak=a=>a.reduce((m,v)=>max(m,abs(v)),0),rms=a=>sqrt(a.reduce((m,v)=>m+v*v,0)/a.length);
/* One column with and without the body. g is a line (ny=1) with values, vsValues, rhoValues and rocks. */
function column(g,step,thick){
 const nz=g.nz,names=['values','vsValues','rhoValues','rocks'],x=step.x??(g.nx-1)*g.dx*(step.side??.5),i=max(0,min(g.nx-1,round(x/g.dx))),cut=k=>g[k].slice(i*nz,(i+1)*nz),fine=max(1,min(Math.ceil(g.dz/.5),Math.floor(24000/nz)||1)),N=nz*fine,dz=g.dz/fine,line={nx:1,ny:1,nz:N,dx:g.dx,dy:g.dx,dz};for(const k of names){const a=cut(k);line[k]=new a.constructor(N);for(let j=0;j<N;j++)line[k][j]=a[Math.floor(j/fine)]}
 const before={vp:line.values.slice(),rho:line.rhoValues.slice(),rocks:line.rocks.slice()},s={...step,x:0,side:undefined,w:Math.max(step.w||0,1000),dip:0,...(thick?{h:thick}:{})};const n=words.put(line,s,0);if(!n)throw Error('This place holds no rock.');let a=0,b=N-1;while(a<N&&line.rocks[a]===before.rocks[a]&&line.values[a]===before.vp[a])a++;while(b>a&&line.rocks[b]===before.rocks[b]&&line.values[b]===before.vp[b])b--;
 return {x:i*g.dx,dz,before,after:{vp:line.values,rho:line.rhoValues,rocks:line.rocks},from:a,to:b+1,top:a*dz,thick:(b+1-a)*dz,vp:line.values[(a+b)>>1]};
}
// Seen: the change is well above the noise and not small beside the reflections around it.
function weigh(c,f,noise){
 const dt=min(.001,1/(f*24)),A=spikes(c.before.vp,c.before.rho,c.dz),B=spikes(c.after.vp,c.after.rho,c.dz);let t=0;for(let j=0;j<c.from;j++)t+=2*c.dz/c.before.vp[j];const span=.25+1.5/f,t0=max(0,t-span),n=Math.ceil((t+span+.1-t0)/dt),a=trace(A,f,t0,n,dt),b=trace(B,f,t0,n,dt),whole=trace(B,f,0,Math.ceil(B.end/.002),.002);
 // Times below the body shift with its velocity. Only the part around the body counts.
 const end=t+2*c.thick/c.vp+.75/f,d=new Float64Array(n);for(let i=0;i<n;i++)d[i]=t0+i*dt<=end?b[i]-a[i]:0;const change=peak(d),around=rms(a.filter((_,i)=>t0+i*dt>.1))||1e-6,rough=noise/100*peak(whole);
 const quarter=c.vp/f/4,seen=change>3*rough&&change>.8*around,hint=!seen&&change>1.5*rough&&change>.3*around;return {f,change,around,rough,quarter,seen,hint,apart:c.thick>=quarter,a,b,d,t0,dt,t,n};
}
function judge(g,q,{hz=20,noise=0}={}){
 const f0=q.hz||hz,c=column(g,q.step),now=weigh(c,f0,noise),list=[...new Set([8,12,18,25,35,50,70,100,f0])].sort((a,b)=>a-b).map(f=>weigh(c,f,noise)),sizes=[1,2,3,5,8,12,18,25,35,50,75,110,160].filter(h=>h>=c.dz*.9&&h<.3*g.nz*g.dz).map(h=>{const k=column(g,q.step,h);return {h:k.thick,w:weigh(k,f0,noise)}}),thin=sizes.find(s=>s.w.seen)||null,apart=sizes.find(s=>s.w.apart)||null,first=list.find(w=>w.seen)||null;
 return {...q,c,now,list,sizes,thin,apart,first,hz:f0,noise};
}
return {read,column,weigh,judge,spikes,trace,ricker};
});
if(typeof module!=='undefined')module.exports=whatIf;
