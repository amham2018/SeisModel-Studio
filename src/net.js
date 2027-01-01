/* A small neural network: a U-Net of 3 by 3 filters, its training and its use. Everything is calculated here, in WebAssembly.
   The library is also the source of its workers, so it uses nothing from outside except the compiled loops. */
const netLibrary=(({code})=>{
const SIZES=[16,24,40],VERSION=1;
/* The graph. A filter step may take several inputs, which stand behind each other as channels. */
function shape(sizes=SIZES){
 const t=[{c:1,d:0}],ops=[];let count=0;const add=(c,d)=>t.push({c,d})-1;
 const conv=(from,c,bend=true)=>{const ci=from.reduce((a,i)=>a+t[i].c,0),to=add(c,t[from[0]].d);ops.push({k:'conv',from,to,ci,co:c,bend,w:count,b:count+9*ci*c});count+=9*ci*c+c;return to},half=i=>{const to=add(t[i].c,t[i].d+1);ops.push({k:'half',from:[i],to});return to},grow=i=>{const to=add(t[i].c,t[i].d-1);ops.push({k:'grow',from:[i],to});return to};
 const [a,b,c]=sizes,s0=conv([conv([0],a)],a),s1=conv([conv([half(s0)],b)],b),s2=conv([conv([half(s1)],c)],c),m=conv([half(s2)],c),u2=conv([grow(m),s2],c),u1=conv([conv([grow(u2),s1],b)],b),u0=conv([conv([grow(u1),s0],a)],a),out=conv([u0],1,false);
 return {sizes,t,ops,count,out,deep:3};
}
const random=s=>()=>{s=s+0x6d2b79f5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296},normal=r=>Math.sqrt(-2*Math.log(1-r()))*Math.cos(2*Math.PI*r());
function fresh(g,seed=1){const r=random(seed),w=new Float32Array(g.count);for(const o of g.ops)if(o.k==='conv'){const s=Math.sqrt(2/(1.01*9*o.ci))*(o.bend?1:.1);for(let i=0;i<9*o.ci*o.co;i++)w[o.w+i]=s*normal(r)}return w}
let compiled=null;
/* One instance holds the weights, and the planes for one size of picture. */
function machine(g,{learn=false}={}){
 compiled||=new WebAssembly.Module(Uint8Array.from(atob(code),c=>c.charCodeAt(0)));const memory=new WebAssembly.Memory({initial:4}),x=new WebAssembly.Instance(compiled,{env:{memory}}).exports,base=65536+64,F=()=>new Float32Array(memory.buffer);
 const W=base,G=W+4*g.count+64,A=G+4*g.count+64,B=A+4*g.count+64,start=learn?B+4*g.count+64:G;let n=0,m=0,at=[],grad=[],end=0;
 const room=b=>{const need=Math.ceil((b-memory.buffer.byteLength)/65536);if(need>0)memory.grow(need)},size=(i)=>g.t[i].c*((n>>g.t[i].d)+2)*((m>>g.t[i].d)+2);room(start+1024);
 function plan(N,M){if(N===n&&M===m)return;if(N%8||M%8)throw Error('The size must be a multiple of 8.');n=N;m=M;let p=start+15&~15;const put=()=>g.t.map((_,i)=>{const o=p;p+=4*size(i)+79&~15;return o});at=put();grad=learn?put():[];end=p;room(end+64);F().fill(0,start>>2,(end>>2))}
 const dims=i=>[n>>g.t[i].d,m>>g.t[i].d];
 function forward(){for(const o of g.ops){const [N,M]=dims(o.to),c=g.t[o.to].c;if(o.k==='conv'){x.fill(size(o.to),0,at[o.to]);let skip=0;
    // Inputs with several sources: the weights of each output plane are not side by side, so each source is added plane by plane.
    if(o.from.length===1)x.conv(o.ci,c,N,M,at[o.from[0]],at[o.to],W+4*o.w);else for(const s of o.from){const k=g.t[s].c;for(let q=0;q<c;q++)x.conv(k,1,N,M,at[s],at[o.to]+4*q*(N+2)*(M+2),W+4*(o.w+9*(q*o.ci+skip)));skip+=k}
    x.bias(c,N,M,at[o.to],W+4*o.b);if(o.bend)x.bend(size(o.to),at[o.to])}
   else{const [n1,m1]=dims(o.k==='half'?o.from[0]:o.to);if(o.k==='half')x.halve(c,n1,m1,at[o.from[0]],at[o.to]);else x.spread(c,n1,m1,at[o.from[0]],at[o.to])}}}
 function backward(){for(let i=0;i<g.t.length;i++)if(i!==g.out)x.fill(size(i),0,grad[i]);for(let z=g.ops.length-1;z>=0;z--){const o=g.ops[z],[N,M]=dims(o.to),c=g.t[o.to].c;if(o.k==='conv'){if(o.bend)x.unbend(size(o.to),at[o.to],grad[o.to]);let skip=0;
    if(o.from.length===1){x.weigh(o.ci,c,N,M,at[o.from[0]],grad[o.to],G+4*o.w);if(o.from[0])x.back(o.ci,c,N,M,grad[o.to],grad[o.from[0]],W+4*o.w)}
    else for(const s of o.from){const k=g.t[s].c;for(let q=0;q<c;q++){const y=grad[o.to]+4*q*(N+2)*(M+2),f=4*(o.w+9*(q*o.ci+skip));x.weigh(k,1,N,M,at[s],y,G+f);x.back(k,1,N,M,y,grad[s],W+f)}skip+=k}
    x.lean(c,N,M,grad[o.to],G+4*o.b)}
   else{const [n1,m1]=dims(o.k==='half'?o.from[0]:o.to);if(o.k==='half')x.unhalve(c,n1,m1,grad[o.to],grad[o.from[0]]);else x.gather(c,n1,m1,grad[o.to],grad[o.from[0]])}}}
 // Plane without its border, row by row.
 const put=(where,a)=>{const f=F();for(let i=0;i<n;i++)f.set(a.subarray(i*m,(i+1)*m),(where>>2)+(i+1)*(m+2)+1)},take=(where,a=new Float32Array(n*m))=>{const f=F();for(let i=0;i<n;i++){const o=(where>>2)+(i+1)*(m+2)+1;a.set(f.subarray(o,o+m),i*m)}return a};
 return {g,set weights(w){F().set(w,W>>2)},get weights(){return F().slice(W>>2,(W>>2)+g.count)},
  run(a,N,M){plan(N,M);put(at[0],a);forward();return take(at[g.out])},
  // The gradients add up until they are taken.
  learn(a,N,M,loss){plan(N,M);put(at[0],a);forward();const y=take(at[g.out]),d=new Float32Array(n*m),l=loss(y,d);put(grad[g.out],d);backward();return l},
  take(){const q=F().slice(G>>2,(G>>2)+g.count);F().fill(0,G>>2,(G>>2)+g.count);return q},
  step(q,t,rate){F().set(q,G>>2);x.adam(g.count,W,G,A,B,rate,1/(1-.9**t),1/(1-.999**t));F().fill(0,G>>2,(G>>2)+g.count)}};
}
/* Distance from the answer. d receives the slope. */
const losses={
 // Values: squares near zero and straight lines far out, so that single bad samples do not rule.
 values:t=>(y,d)=>{let s=0;const k=1/y.length;for(let i=0;i<y.length;i++){const e=y[i]-t[i],r=Math.sqrt(1+e*e);s+=r-1;d[i]=k*e/r}return s*k},
 // Yes or no, where a yes weighs more because it is rare.
 mask:t=>(y,d)=>{let s=0;const k=1/y.length;for(let i=0;i<y.length;i++){const p=1/(1+Math.exp(-y[i])),w=t[i]?2:1;s-=w*Math.log(Math.max(1e-7,t[i]?p:1-p));d[i]=k*w*(p-t[i])}return s*k}
};
/* A section of any size, in tiles that overlap. The middle of each tile is kept. */
function use(net,a,n,m,{tile=[128,256],edge=24,tick=null}={}){
 const N=Math.ceil(Math.min(tile[0],n+0)/8)*8,M=Math.ceil(Math.min(tile[1],m)/8)*8,out=new Float32Array(n*m),box=new Float32Array(N*M),spans=(len,T)=>{if(len<=T)return [[0,0,len]];const l=[],s=T-2*edge;for(let p=0;;p+=s){const from=Math.min(p,len-T);l.push([from,from?from+edge:0,from+T>=len?len:from+T-edge]);if(from+T>=len)return l}},rows=spans(n,N),cols=spans(m,M);let k=0;
 const at=(v,l)=>{v=Math.abs(v);return v<l?v:Math.max(0,2*l-2-v)};
 for(const [i0,a0,a1] of rows)for(const [j0,b0,b1] of cols){for(let i=0;i<N;i++){const u=at(i0+i,n)*m;for(let j=0;j<M;j++)box[i*M+j]=a[u+at(j0+j,m)]}const y=net.run(box,N,M);for(let i=a0;i<a1;i++)out.set(y.subarray((i-i0)*M+b0-j0,(i-i0)*M+b1-j0),i*m+b0);tick?.(++k/(rows.length*cols.length))}
 return out;
}
/* Weights as text: one scale for each filter of an output plane, eight bits for each weight. */
function pack(g,w){const q=new Int8Array(g.count),s=[];for(const o of g.ops)if(o.k==='conv'){const per=9*o.ci;for(let c=0;c<o.co;c++){let top=1e-9;for(let i=0;i<per;i++)top=Math.max(top,Math.abs(w[o.w+c*per+i]));s.push(top);for(let i=0;i<per;i++)q[o.w+c*per+i]=Math.round(127*w[o.w+c*per+i]/top)}for(let c=0;c<o.co;c++)s.push(w[o.b+c])}
 const f=new Uint8Array(new Float32Array(s).buffer),u=new Uint8Array(q.buffer),all=new Uint8Array(f.length+u.length);all.set(f);all.set(u,f.length);let t='';for(let i=0;i<all.length;i+=8192)t+=String.fromCharCode(...all.subarray(i,i+8192));return btoa(t)}
function unpack(g,text){const all=Uint8Array.from(atob(text),c=>c.charCodeAt(0)),k=g.ops.filter(o=>o.k==='conv').reduce((a,o)=>a+2*o.co,0);if(all.length!==4*k+g.count)throw Error('These weights belong to another network.');const s=new Float32Array(all.buffer.slice(0,4*k)),q=new Int8Array(all.buffer,4*k),w=new Float32Array(g.count);let p=0;for(const o of g.ops)if(o.k==='conv'){const per=9*o.ci;for(let c=0;c<o.co;c++){const top=s[p++]/127;for(let i=0;i<per;i++)w[o.w+c*per+i]=q[o.w+c*per+i]*top}for(let c=0;c<o.co;c++)w[o.b+c]=s[p++]}return w}
return {shape,fresh,machine,losses,use,pack,unpack,random,normal,VERSION};
});
if(typeof module!=='undefined')module.exports=netLibrary;
