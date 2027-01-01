/* Functions that the user writes: on a trace, on a section, or on the rock of a cell. They run in a worker without the internet,
   and a run that takes too long is stopped. */
const ownFunctions=(()=>{
'use strict';
const LIST=[
['Automatic gain',`// Every trace gets the same strength everywhere.
// Window (ms or m): width = 400 (20 to 5000)

function trace(a) {
  const half = Math.max(1, Math.round(width / step / 2));
  const power = mean(a.map(v => v * v), half);
  return a.map((v, j) => v / Math.sqrt(power[j] + 1e-20));
}
`],
['Strength (envelope)',`// Strength of the signal without its sign.

function trace(a) {
  const q = hilbert(a);
  return a.map((v, j) => Math.hypot(v, q[j]));
}
`],
['Weak beds (cosine of phase)',`// All reflections as if they had one strength, so weak beds show.

function trace(a) {
  const q = hilbert(a);
  return a.map((v, j) => v / (Math.hypot(v, q[j]) + 1e-20));
}
`],
['Likeness of neighbours',`// 1 where neighbouring traces agree, lower at breaks and in chaos.
// Traces on each side: side = 2 (1 to 10)
// Window (samples): half = 8 (1 to 100)

function section(s) {
  const out = make();
  for (let i = 0; i < nx; i++) {
    const a = Math.max(0, i - side), b = Math.min(nx - 1, i + side);
    const top = new Float32Array(ns), low = new Float32Array(ns);
    for (let k = a; k <= b; k++)
      for (let j = 0; j < ns; j++) { const v = s[k * ns + j]; top[j] += v; low[j] += v * v; }
    const n = b - a + 1, t = mean(top.map(v => v * v), half), l = mean(low, half);
    for (let j = 0; j < ns; j++) out[i * ns + j] = l[j] > 1e-20 ? t[j] / (n * l[j]) : 1;
  }
  return out;
}
`],
['Sharper wavelet',`// Makes the frequencies of the band equally strong.
// Lowest frequency (Hz, or cycles per km): low = 6 (0 to 500)
// Highest frequency: high = 60 (1 to 1000)
// Smoothness of the spectrum (1 to 50): smooth = 8 (1 to 50)

function trace(a) {
  const f = spectrum(a), n = f.re.length;
  const size = mean(f.re.map((v, k) => Math.hypot(v, f.im[k])), smooth * 2);
  const most = Math.max(...size);
  for (let k = 0; k < n; k++) {
    const hz = Math.abs(f.hz(k));
    const edge = Math.min(1, Math.max(0, (hz - low / 2) / (low / 2 + 1e-9)), Math.max(0, (high * 1.25 - hz) / (high * 0.25)));
    const g = edge / (size[k] + 0.02 * most);
    f.re[k] *= g; f.im[k] *= g;
  }
  return f.back();
}
`],
['Mix along the beds',`// Averages neighbours along the dip that fits best. Noise goes, beds stay.
// Traces on each side: side = 3 (1 to 12)
// Steepest dip (samples per trace): steep = 4 (0 to 20)

function section(s) {
  const out = make(), half = 10;
  for (let i = 0; i < nx; i++) {
    let best = new Float32Array(ns).fill(-1e30);
    for (let p = -steep; p <= steep; p += 0.5) {
      const sum = new Float32Array(ns); let n = 0;
      for (let k = Math.max(0, i - side); k <= Math.min(nx - 1, i + side); k++, n++)
        for (let j = 0; j < ns; j++) sum[j] += at(s, k, j + p * (k - i));
      const power = mean(sum.map(v => v * v), half);
      for (let j = 0; j < ns; j++) if (power[j] > best[j]) { best[j] = power[j]; out[i * ns + j] = sum[j] / n; }
    }
  }
  return out;
}
`],
['Earth: checkerboard',`// Squares that are faster and slower in turn, to see what an inversion can recover.
// Size of a square (m): size = 400 (20 to 5000)
// Change (%): change = 5 (0.1 to 40)

function cell(c) {
  if (c.water) return;
  const odd = (Math.floor(c.x / size) + Math.floor(c.below / size)) % 2;
  c.vp *= 1 + (odd ? 1 : -1) * change / 100;
}
`],
['Earth: water trapped in mud',`// Mud below a depth holds its water, so it is slow and light.
// Starts below the sea bed at (m): top = 1500 (0 to 10000)
// Slower by (%): slow = 12 (0 to 50)

function cell(c) {
  if (c.below < top || c.rock !== 'Shale') return;
  const t = Math.min(1, (c.below - top) / 500);
  c.vp *= 1 - t * slow / 100;
  c.vs *= 1 - 1.3 * t * slow / 100;
  c.rho *= 1 - 0.3 * t * slow / 100;
}
`],
['Earth: small random changes',`// Rock is never even. Adds changes with a size that you choose.
// Length along the beds (m): wide = 300 (10 to 10000)
// Thickness (m): thick = 25 (2 to 1000)
// Strength (%): strength = 4 (0 to 30)

function cell(c) {
  if (c.water) return;
  c.vp *= 1 + strength / 100 * noise(c.x / wide, c.below / thick);
}
`],
['Empty: one trace',`// What it does
// Name shown beside the field: amount = 1 (0 to 10)

function trace(a, i) {
  // a: the samples of trace i. Return as many samples.
  return a.map(v => v * amount);
}
`]];
const NAME=/^\/\/ *(.+?) *: *([A-Za-z_$][\w$]*) *= *(-?\d+(?:\.\d+)?(?:e[+-]?\d+)?) *(?:\( *(-?\d+(?:\.\d+)?) *to *(-?\d+(?:\.\d+)?) *\))? *$/;
// Fields from the comment lines: "// Window (ms): width = 400 (20 to 5000)"
function fields(code){const out=[];for(const l of code.split('\n')){const m=l.match(NAME);if(m&&!out.some(f=>f.key===m[2]))out.push({label:m[1],key:m[2],value:+m[3],min:m[4]===undefined?null:+m[4],max:m[5]===undefined?null:+m[5]})}return out}
const kind=code=>/^\s*function\s+cell\b/m.test(code)?'cell':/^\s*function\s+section\b/m.test(code)?'section':/^\s*function\s+trace\b/m.test(code)?'trace':'';
// Helpers that the functions may call. The text is part of the worker.
function tools(nx,ns,step,unit){
 const make=()=>new Float32Array(nx*ns),at=(s,i,j)=>{if(i<0||j<0||i>nx-1||j>ns-1)return 0;const a=Math.floor(j),f=j-a;i=Math.round(i);return s[i*ns+a]*(1-f)+(f?s[i*ns+Math.min(ns-1,a+1)]*f:0)};
 const mean=(a,h)=>{h=Math.max(0,Math.round(h));const o=new Float32Array(a.length);let s=0,n=0;for(let j=0;j<Math.min(h,a.length);j++){s+=a[j];n++}for(let j=0;j<a.length;j++){if(j+h<a.length){s+=a[j+h];n++}if(j-h-1>=0){s-=a[j-h-1];n--}o[j]=s/n}return o};
 const fft=(re,im,back)=>{const n=re.length;for(let i=1,j=0;i<n;i++){let b=n>>1;for(;j&b;b>>=1)j^=b;j^=b;if(i<j){[re[i],re[j]]=[re[j],re[i]];[im[i],im[j]]=[im[j],im[i]]}}for(let L=2;L<=n;L*=2){const w=(back?2:-2)*Math.PI/L;for(let k=0;k<L/2;k++){const c=Math.cos(w*k),s=Math.sin(w*k);for(let i=k;i<n;i+=L){const j=i+L/2,a=re[j]*c-im[j]*s,b=re[j]*s+im[j]*c;re[j]=re[i]-a;im[j]=im[i]-b;re[i]+=a;im[i]+=b}}}if(back)for(let i=0;i<n;i++){re[i]/=n;im[i]/=n}};
 const spectrum=a=>{let n=1;while(n<1.25*a.length)n*=2;const re=new Float64Array(n),im=new Float64Array(n);re.set(a);fft(re,im);const d=step/1000;return {re,im,hz:k=>(k<=n/2?k:k-n)/(n*d),back:()=>{fft(re,im,true);return Float32Array.from(re.subarray(0,a.length))}}};
 const hilbert=a=>{const f=spectrum(a),n=f.re.length;for(let k=0;k<n;k++){const s=k===0||k===n/2?0:k<n/2?1:-1,r=f.re[k];f.re[k]=s*f.im[k];f.im[k]=-s*r}return f.back()};
 const hash=(i,j)=>{let h=Math.imul(i,374761393)^Math.imul(j,668265263);h=Math.imul(h^h>>>13,1274126177);return ((h^h>>>16)>>>0)/2147483648-1};
 const noise=(x,z)=>{let s=0,w=1,t=0;for(let o=0;o<3;o++){const i=Math.floor(x),j=Math.floor(z),f=x-i,g=z-j,u=f*f*(3-2*f),v=g*g*(3-2*g);s+=w*((1-u)*((1-v)*hash(i,j)+v*hash(i,j+1))+u*((1-v)*hash(i+1,j)+v*hash(i+1,j+1)));t+=w*w;w/=2;x=2*x+17.3;z=2*z+5.1}return s/Math.sqrt(t)*1.6};
 return {make,at,mean,fft,spectrum,hilbert,noise};
}
const SHUT='for(const k of ["fetch","XMLHttpRequest","WebSocket","WebSocketStream","WebTransport","EventSource","importScripts","indexedDB","caches","Worker","SharedWorker","BroadcastChannel","RTCPeerConnection"]){for(let o=self;o;o=Object.getPrototypeOf(o))if(Object.prototype.hasOwnProperty.call(o,k))try{Object.defineProperty(o,k,{value:undefined,writable:false,configurable:false})}catch{try{delete o[k];o[k]=undefined}catch{}}}';
/* The worker: first line the harness, then the code of the user as it is, then the run */
function source(code,values){
 const given=fields(code).map(f=>'const '+f.key+'='+Number(values[f.key]??f.value)+';').join('');
 return SHUT+'const __post=self.postMessage.bind(self);let nx,ns,step,unit,make,at,mean,fft,spectrum,hilbert,noise;const __tools='+tools.toString().replace(/\n/g,' ')+';'+given+'\n'+code+`
;self.onmessage=({data:q})=>{try{({nx,ns,step,unit}=q);({make,at,mean,fft,spectrum,hilbert,noise}=__tools(nx,ns,step,unit));let t=performance.now();const tell=v=>{if(performance.now()-t>100){t=performance.now();__post({part:v})}};
 const same=(a,n)=>{if(!a||a.length!==n)throw Error('The function must return '+n+' numbers, not '+(a?a.length:String(a))+'.');return a instanceof Float32Array?a:Float32Array.from(a)};
 if(q.cells){const {vp,vs,rho,rock,names,dx,dz}=q.cells;let n=0;for(let i=0;i<nx;i++){let bed=0;while(bed<ns&&vs[i*ns+bed]<=0)bed++;for(let j=0;j<ns;j++){const k=i*ns+j,c={x:i*dx,z:(j+.5)*dz,below:(j-bed+.5)*dz,vp:vp[k],vs:vs[k],rho:rho[k],rock:names[rock[k]],water:j<bed,i,j},r=cell(c)||c;if(c.water)continue;const a=[r.vp,r.vs,r.rho].map(Number);if(!a.every(Number.isFinite))throw Error('The cell at '+Math.round(c.x)+' m, '+Math.round(c.z)+' m deep got no number.');a[0]=Math.max(300,Math.min(9000,a[0]));a[1]=Math.max(20,Math.min(a[0]/1.16,a[1]));a[2]=Math.max(1,Math.min(6,a[2]));const to=names.indexOf(r.rock);if(to<0)throw Error('There is no rock called '+r.rock+'.');if(a[0]!==vp[k]||a[1]!==vs[k]||a[2]!==rho[k]||to!==rock[k])n++;vp[k]=a[0];vs[k]=a[1];rho[k]=a[2];rock[k]=to}tell(i/nx)}__post({cells:{vp,vs,rho,rock},changed:n});return}
 let out;if(typeof section==='function')out=same(section(q.a.slice()),nx*ns);else{out=new Float32Array(nx*ns);for(let i=0;i<nx;i++){out.set(same(trace(q.a.slice(i*ns,(i+1)*ns),i),ns),i*ns);tell(i/nx)}}
 let bad=0;for(let k=0;k<out.length;k++)if(!Number.isFinite(out[k])){out[k]=0;bad++}__post({out,bad},[out.buffer])}catch(e){const m=String(e.stack||'').match(/blob:[^\\s)]*:(\\d+):(\\d+)/);__post({error:e.message||String(e),line:m?m[1]-1:null})}};__post({ready:true})`;
}
/* Runs a function. data: {a, nx, ns, step, unit} or {cells, nx, ns}. */
function run(code,values,data,{tell=()=>{},limit=30,held=()=>{}}={}){return new Promise((done,fail)=>{
 const need=kind(code);if(!need)return fail(Error('Write a function called trace, section or cell.'));const url=URL.createObjectURL(new Blob([source(code,values)],{type:'text/javascript'})),w=new Worker(url),lines=code.split('\n').length;let clock=0;const end=f=>{clearTimeout(clock);w.terminate();URL.revokeObjectURL(url);f()},wrong=(t,line)=>end(()=>fail(Object.assign(Error(t+(line>=1&&line<=lines?' (line '+line+')':'')),{line:line>=1&&line<=lines?line:null})));
 held(()=>end(()=>fail(null)));clock=setTimeout(()=>wrong('The function took longer than '+limit+' seconds and was stopped.'),limit*1000);w.onerror=e=>{e.preventDefault?.();wrong((e.message||'The code could not be read.').replace(/^Uncaught /,''),e.lineno-1)};
 w.onmessage=({data:d})=>{if(d.ready)w.postMessage(data);else if(d.part!==undefined)tell(d.part);else if(d.error)wrong(d.error,d.line);else end(()=>done(d))};
})}
return {examples:LIST,fields,kind,tools,source,run};
})();
if(typeof module!=='undefined')module.exports=ownFunctions;
