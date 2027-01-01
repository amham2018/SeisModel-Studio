/* Wave equations as text, in three dimensions. The reader and the staggered places are those of the engine for a line.
   One time step becomes a list of loops. The processor runs them plane by plane, one behind the other, so that only a few planes
   have to stay close to it. The graphics card runs the same list (equation-volume-gpu.js). */
const waveVolumeEquationSource=X2=>{
'use strict';
const {evaluate,weights,text}=X2,AXES={dx:1,dz:2,dy:4},NAME=/([A-Za-z]+\d+|S)\[([kiljm])([-+]\d+)?\]/g;
/* The list of loops for a grid of X by Y by N cells. Cell k = (i*Y + l)*N + j, with i along x, l along y and j down. */
function compile(source,R=4){const q=X2.understand(source,true),waves=q.fields.map(f=>f.name);return {meaning:q,R,names:waves,fields:q.fields.map(f=>({name:f.name,at:f.at,slow:f.slow})),record:q.record.at,source:q.source,rate:q.rate,memoryWaves:q.fields.some(f=>f.slow),used:q.used,direct:waves.indexOf(q.record.tree.w)}}
function write(code,{X,Y,N,E}){
 const q=code.meaning,R=code.R,{d,m}=weights(R),names=code.names,step={1:Y*N,2:1,4:N},free=t=>t.n!==undefined||(t.w?!q.known.has(t.w)&&t.w!=='source':t.r?false:t.d?free(t.a):t.f?t.list.every(free):free(t.a)&&free(t.b)),plain=t=>t.n!==undefined||(t.f?t.list.every(plain):t.o?plain(t.a)&&plain(t.b):false),coefficients=[],keys=new Map(),num=v=>v<0?'(-'+-v+')':String(v);
 const slope=t=>!!t.d||(t.list||[t.a,t.b].filter(Boolean)).some(slope),coefficient=(t,p)=>{if(plain(t))return num(evaluate(t,()=>0));if(slope(t))throw Error('A derivative of a property alone, '+text(t).slice(0,40)+', is not possible. Put a wave inside it.');const k=text(t)+'@'+p;if(!keys.has(k)){keys.set(k,coefficients.length);coefficients.push({tree:t,at:p})}return 'C'+keys.get(k)+'[k]'};
 const whole=[R,X-R,R,Y-R,R,N-R],W=E+1-R,D=4*Math.ceil((E+4-R)/4),sizes=[];
 // The edges: two slabs for each axis, with an own counter for the memory of the absorbing layer.
 const slabs={1:[[[R,E+1,R,Y-R,R,N-R],[Y*N,N,-R*Y*N]],[[X-E-1,X-R,R,Y-R,R,N-R],[Y*N,N,(W-X+E+1)*Y*N]]],4:[[[R,X-R,R,E+1,R,N-R],[2*W*N,N,-R*N]],[[R,X-R,Y-E-1,Y-R,R,N-R],[2*W*N,N,(W-Y+E+1)*N]]],2:[[[R,X-R,R,Y-R,R,R+D],[2*Y*D,2*D,-R]],[[R,X-R,R,Y-R,N-R-D,N-R],[2*Y*D,2*D,2*D-N+R]]]},room={1:2*W*Y*N,4:X*2*W*N,2:X*Y*2*D},profile={1:['x','i'],4:['y','l'],2:['z','j']};
 function program(parts,edges){
  const loops=[],made=new Map();let temps=0;const loop=(to,e)=>loops.push({range:whole,lines:[[to+'[k]',e]]}),off=(A,c)=>A+'[k'+(c?(c>0?'+':'')+c:'')+']';
  const stencil=(A,axis,up,w,sign)=>'('+w.map((c,i)=>num(c)+'*('+off(A,(up?i+1:i)*step[axis])+sign+off(A,(up?-i:-i-1)*step[axis])+')').join('+')+')';
  const stored=(key,make,axis=0,half=0)=>{if(made.has(key))return made.get(key);const e=make(),n='T'+temps++;loop(n,e);made.set(key,n);if(axis&&edges){const [s,o]=profile[axis],M='M'+sizes.length+'[m]',c=s+half+'['+o+']';sizes.push(room[axis]);for(const [range,m] of slabs[axis])loops.push({range,m,lines:[[M,'B'+c+'*'+M+'+A'+c+'*'+n+'[k]'],[n+'[k]',n+'[k]+'+M]]})}return n};
  const array=(t,p)=>{const name=t.r||t.w;if(name&&!free(t)){const own=name==='source'?q.source:q.fields[names.indexOf(name)].at,A=t.r?'V'+names.indexOf(name):name==='source'?'S':'U'+names.indexOf(name);let B=A,now=own;for(const axis of [1,2,4])if((now^p)&axis){const from=B;now^=axis;B=stored(A+'>'+now,()=>stencil(from,axis,!(now&axis)?false:true,m,'+'))}return B}if(t.d)return value(t,p).slice(0,-3);return stored(text(t)+'@'+p,()=>value(t,p))};
  const value=(t,p)=>{
   if(free(t))return coefficient(t,p);if(t.w||t.r)return array(t,p)+'[k]';
   if(t.d){const axis=AXES[t.d];return stored(text(t)+'@'+p,()=>'H*'+stencil(array(t.a,p^axis),axis,!!(p&axis),d,'-'),axis,p&axis?1:0)+'[k]'}
   if(t.o==='/'&&free(t.b))return '('+value(t.a,p)+'*'+coefficient({o:'/',a:{n:1},b:t.b},p)+')';if(t.o==='*'){const list=[],flat=a=>a.o==='*'?(flat(a.a),flat(a.b)):list.push(a);flat(t);const c=list.filter(free),w=list.find(a=>!free(a));return c.length?'('+coefficient(c.reduce((a,b)=>({o:'*',a,b})),p)+'*'+value(w,p)+')':value(w,p)}
   return '('+value(t.a,p)+t.o+value(t.b,p)+')'};
  for(const [t,p,to] of parts)loop(to,value(t,p));return {loops,temps};
 }
 const move=program(q.fields.map((f,i)=>[f.tree,f.at,'O'+i]),true),memory=sizes.slice(),look=code.direct<0?program([[q.record.tree,q.record.at,'L0']],false):{loops:[],temps:0};
 return {loops:move.loops,temps:Math.max(move.temps,look.temps),look:look.loops,memory,coefficients,whole};
}
/* Two temporary arrays share one place when the first is no longer read. */
function pack(loops){const last=new Map();loops.forEach((l,i)=>{for(const line of l.lines||[])for(const s of line)for(const m of s.matchAll(NAME))if(m[1][0]==='T')last.set(m[1],i)});const free=[],map=new Map();let top=0;return {loops:loops.map((l,i)=>{if(!l.lines)return l;const done=new Set(),lines=l.lines.map(a=>a.map(s=>s.replace(NAME,(t,n,x,o)=>{if(n[0]!=='T')return t;if(!map.has(n))map.set(n,free.length?free.pop():top++);if(last.get(n)===i)done.add(n);return 'T'+map.get(n)+'['+x+(o||'')+']'})));for(const n of done)free.push(map.get(n));return {...l,lines}}),temps:top}}
/* How many planes a loop has to stay behind the first one, so that it reads only what is ready and writes only what nobody needs. */
function lags(loops,plane){
 const wrote=new Map(),read=new Map(),out=[];for(const l of loops){const R=new Map(),W=[];if(l.wall)for(const a of l.wall){R.set(a,0);W.push(a)}else for(const [to,e] of l.lines){W.push(to.slice(0,to.indexOf('[')));for(const m of e.matchAll(NAME)){if('ilj'.includes(m[2]))continue;R.set(m[1],Math.max(R.get(m[1])||0,Math.round(Math.abs(+(m[3]||0))/plane)))}}
  let g=0;for(const [a,far] of R)if(wrote.has(a))g=Math.max(g,wrote.get(a)+far);for(const a of W){if(wrote.has(a))g=Math.max(g,wrote.get(a));if(read.has(a))g=Math.max(g,read.get(a))}
  out.push(g);for(const [a,far] of R)read.set(a,Math.max(read.get(a)??-1,g+far));for(const a of W)wrote.set(a,g)}
 return out;
}
/* Machine code: one function for each loop, called with its first and last plane. */
function machine(loops,place,{Y,N,H}){
 const leb=v=>{const o=[];do{const b=v%128;v=Math.floor(v/128);o.push(v?b|128:b)}while(v);return o},sleb=v=>{const o=[];for(;;){const b=v&127;v>>=7;if((v===0&&!(b&64))||(v===-1&&b&64)){o.push(b);return o}o.push(b|128)}},sized=l=>{const o=leb(l.length);for(const b of l)o.push(b);return o},vec=l=>{const o=leb(l.length);for(const e of l)for(const b of e)o.push(b);return o},section=(n,l)=>[n,...sized(l)],i32=v=>[65,...sleb(v)],splat=v=>{const a=[...new Uint8Array(new Float32Array([v]).buffer)];return [253,12,...a,...a,...a,...a]},op={'+':[253,228,1],'-':[253,229,1],'*':[253,230,1]};
 // 0, 1: planes. 2: i, 3: l, 4: j, 5: cell k, 6: memory m, 7: end of j, all in bytes.
 const expression=s=>{const T=s.match(/[A-Za-z]\w*\[[^\]]*\]|\d+\.?\d*(?:e[-+]?\d+)?|[-+*()]|H/gi);let i=0;
  const load=t=>{const m=/^(\w+)\[([kiljm])([-+]\d+)?\]$/.exec(t),base=place(m[1]);return m[2]==='i'||m[2]==='l'?[32,m[2]==='i'?2:3,253,9,2,...leb(base)]:[32,{k:5,m:6,j:4}[m[2]],253,0,2,...leb(base+4*(+m[3]||0))]};
  const sum=()=>{let a=term();while(T[i]==='+'||T[i]==='-'){const o=T[i++];a=a.concat(term(),op[o])}return a},term=()=>{let a=atom();while(T[i]==='*'){i++;a=a.concat(atom(),op['*'])}return a},atom=()=>{const t=T[i++];if(t==='('){const a=sum();i++;return a}if(t==='-')return splat(0).concat(atom(),op['-']);if(t==='H')return splat(H);return t.endsWith(']')?load(t):splat(+t)};return sum()};
 const body=({range:[,,l0,l1,j0,j1],lines,m})=>{const code=[...i32(4),32,0,108,33,2,3,64,...i32(4*l0),33,3,3,64,32,2,...i32(Y*N),108,32,3,...i32(N),108,106,...i32(4*j0),106,33,5,...m?[32,2,...i32(m[0]),108,32,3,...i32(m[1]),108,106,...i32(4*(m[2]+j0)),106,33,6]:[],...i32(4*j0),33,4,...i32(4*j1),33,7,3,64];
  for(const [t,e] of lines){const at=t.indexOf('[');code.push(32,t[at+1]==='m'?6:5);for(const b of expression(e))code.push(b);code.push(253,11,2,...leb(place(t.slice(0,at))))}
  code.push(...m?[32,6,65,16,106,33,6]:[],32,5,65,16,106,33,5,32,4,65,16,106,34,4,32,7,73,13,0,11,32,3,65,4,106,34,3,...i32(4*l1),73,13,0,11,32,2,65,4,106,34,2,32,1,...i32(4),108,73,13,0,11,11);return sized([1,6,127,...code])};
 const name=t=>sized([...t].map(c=>c.charCodeAt(0)));return new Uint8Array([0,97,115,109,1,0,0,0,...section(1,vec([[96,2,127,127,0]])),...section(2,vec([[...name('m'),...name('m'),2,0,1]])),...section(3,vec(loops.map(()=>[0]))),...section(7,vec(loops.map((_,i)=>[...name('f'+i),0,...leb(i)]))),...section(10,vec(loops.map(body)))]);
}
/* One whole time step as a list. Both machines run it. U: the waves now, P: their last change, O and Q: what the operator gives. */
const rename=(loops,map)=>loops.map(l=>({...l,lines:l.lines.map(a=>a.map(s=>s.replace(NAME,(t,n,i,o)=>n==='S'?'0':(map[n[0]]&&!/^[ABC]/.test(n)?map[n[0]]+n.slice(1):n)+'['+i+(o||'')+']')))}));
function turn(code,w,{dt,d2,d4,wall,tiny=0}){
 const n=code.fields.length,all=[...Array(n).keys()],cell=(t,e)=>({range:w.whole,lines:[[t+'[k]',tiny&&/^P/.test(t)&&/\+/.test(e)?'(('+e+')+'+tiny+')-'+tiny:e]]}),out=[],four=d4>0;if(wall)out.push({wall:all.map(k=>'U'+k)});
 if(code.rate)for(const k of all)out.push(cell('V'+k,'(1.5*P'+k+'[k]-0.5*Y'+k+'[k])*'+1/dt),cell('Y'+k,'P'+k+'[k]'));
 out.push(...rename(w.loops,{}));if(four){if(wall)out.push({wall:all.map(k=>'O'+k)});out.push(...rename(w.loops,{U:'O',O:'Q',M:'K'}))}
 for(const k of all)if(code.fields[k].slow)out.push(cell('U'+k,'U'+k+'[k]+'+1.5*dt+'*O'+k+'[k]-'+.5*dt+'*P'+k+'[k]'),cell('P'+k,'O'+k+'[k]'));else out.push(cell('P'+k,'P'+k+'[k]+'+d2+'*O'+k+'[k]'+(four?'+'+d4+'*Q'+k+'[k]':'')),cell('U'+k,'U'+k+'[k]+P'+k+'[k]'));
 return out;
}
/* The size of a run before it is made. */
function plan(code,g){const E=g.pad+code.R,N=g.nz+2*E+(4-(g.nz+2*g.pad)%4)%4,X=g.nx+2*E,Y=g.ny+2*E,w=write(code,{X,Y,N,E}),simple=code.rate||code.memoryWaves,four=!simple,n=code.fields.length,temps=pack(turn(code,w,{dt:1,d2:1,d4:four?1:0,wall:true})).temps;return {E,N,X,Y,w,simple,four,temps,cells:X*Y*N,bytes:4*(X*Y*N*(n*(simple?code.rate?5:3:4)+w.coefficients.length+temps+3)+(four?2:1)*w.memory.reduce((a,b)=>a+b,0))}}
/* Running. g: nx, ny, nz, h, pad, hz, record, sample, top, vmax, shot {x,y,z}, receivers {x,y,z}, x0, y0. rock: arrays, z fastest, then y. */
function *solve(code,g,rock,{frames=0,prepare=false,given=0}={}){
 const {R}=code,o=plan(code,g),{E,N,X,Y,w,simple}=o,size=X*Y*N,P2=Y*N,n=code.fields.length,H=1/g.h,top=g.top==='zero',even=g.top==='even',wall=top||even,guard=4*(R+1)*P2+64,pool=[];if(o.bytes+2*guard>2.1e9)throw Error('This volume needs '+(o.bytes/1e9).toFixed(1)+' GB. Use a lower frequency or a smaller box.');
 let memory;try{memory=new WebAssembly.Memory({initial:Math.ceil((o.bytes+2*guard+size*4*3+64*(X+Y+N))/65536)+4})}catch{throw Error('This browser has not enough memory for '+(o.bytes/1e9).toFixed(1)+' GB. Use a lower frequency or a smaller box.')}let end=16*Math.ceil(guard/16);const take=c=>{const a=new Float32Array(memory.buffer,end,c);end+=16*Math.ceil(c/4)+16;if(end>memory.buffer.byteLength)memory.grow(0);return a},F=k=>Array.from({length:k},()=>take(size)),clamp=(v,a)=>v<0?0:v>a?a:v;
 // Rock between nodes is the mean of its neighbours. Outside the box the rock of its edge goes on.
 const x0=g.x0||0,y0=g.y0||0,fixed={xs:x0+g.shot.x,ys:y0+g.shot.y,zs:g.shot.z,hz:g.hz,pi:Math.PI};for(const u of code.used)if(u.includes('~')&&!rock[u]){const [k,l]=u.split('~');rock[u]=calm(rock[k],g.nx,g.ny,g.nz,l/g.h)}
 const at=(name,i,l,j,p)=>{if(name in fixed)return fixed[name];if(name==='x')return x0+(i-E+(p&1)/2)*g.h;if(name==='y')return y0+(l-E+(p>>2)/2)*g.h;if(name==='z')return (j-E+(p>>1&1)/2)*g.h;const v=rock[name];if(!v)return 0;let s=0,c=0;for(let a=0;a<=(p&1);a++)for(let b=0;b<=p>>2;b++)for(let d=0;d<=(p>>1&1);d++){s+=v[(clamp(i-E+a,g.nx-1)*g.ny+clamp(l-E+b,g.ny-1))*g.nz+clamp(j-E+d,g.nz-1)];c++}return s/c};
 // The expression becomes a function of the property names, which is much faster than walking the tree for every cell.
 const C=[];for(const c of w.coefficients){const a=take(size),names=[],js=t=>t.n!==undefined?'('+t.n+')':t.w?(names.includes(t.w)||names.push(t.w),'v['+names.indexOf(t.w)+']'):t.f?'Math.'+t.f+'('+t.list.map(js).join(',')+')':'('+js(t.a)+(t.o==='^'?'**':t.o)+js(t.b)+')',make=new Function('v','return '+js(c.tree)),v=names.map(()=>0);let last=performance.now(),bad=false;for(let i=0;i<X;i++){for(let l=0;l<Y;l++)for(let j=0;j<N;j++){for(let q=0;q<names.length;q++)v[q]=at(names[q],i,l,j,c.at);const r=make(v);if(!Number.isFinite(r))bad=true;a[(i*Y+l)*N+j]=r}if(performance.now()-last>150){last=performance.now();yield {part:'The rock',done:(C.length+i/X)/w.coefficients.length}}}if(bad)throw Error('The equations give no number in some of the rock. Look for a division by zero or a root of a negative number.');C.push(a)}
 const layer=dt=>{const W={},one=(count,cells,first,last,half)=>{const a=take(count),b=take(count);for(let i=0;i<count;i++){const p=i-E+half/2,d=Math.min(1,Math.max(0,first?-p:0,last?p-(cells-1):0)/g.pad);if(!(d>0))continue;const s=1.5*Math.log(1e5)*g.vmax/(g.pad*g.h)*d*d,q=Math.PI*g.hz*(1-d);b[i]=Math.exp(-(s+q)*dt);a[i]=s/(s+q)*(b[i]-1)}return [a,b]};for(const h of [0,1]){[W['Ax'+h],W['Bx'+h]]=one(X,g.nx,true,true,h);[W['Ay'+h],W['By'+h]]=one(Y,g.ny,true,true,h);[W['Az'+h],W['Bz'+h]]=one(N,g.nz,!wall,true,h)}return W};
 // Above a surface where the wave is zero, it continues with the opposite sign.
 const mirror=(u,f,i)=>{const half=code.fields[f].at>>1&1;for(let l=0;l<Y;l++){const o=(i*Y+l)*N+E;if(!half&&top)u[o]=0;for(let k=1;k<=R+1;k++)u[o-k]=even?u[half?o+k-1:o+k]:-u[half?o+k-1:o+k]}};
 const T=F(o.temps),U=F(n),P=F(n),O=F(n),Q=simple?[]:F(n),V=F(code.rate?n:0),Yy=F(code.rate?n:0),where={};const put=(k,l)=>l.forEach((a,i)=>{where[k+i]=a});put('C',C);put('T',T);put('U',U);put('P',P);put('O',O);put('Q',Q);put('V',V);put('Y',Yy);
 /* Loops as functions, each one some planes behind the other. */
 const ready=(loops,swap={})=>{const own=loops.filter(l=>l.lines),name=a=>swap[a]||where[a],x=new WebAssembly.Instance(new WebAssembly.Module(machine(own,a=>name(a).byteOffset,{Y,N,H})),{m:{m:memory}}).exports,lag=lags(loops,P2);let f=0;const list=loops.map((l,i)=>l.wall?{wall:l.wall.map(a=>[name(a),+a.slice(1)]),a:0,b:X,lag:lag[i]}:{run:x['f'+f++],a:l.range[0],b:l.range[1],lag:lag[i]}),far=Math.max(...lag),wide=4;
  return ()=>{for(let s=0;s<X+far;s+=wide)for(const l of list){const a=Math.max(l.a,s-l.lag),b=Math.min(l.b,s-l.lag+wide);if(b<=a)continue;if(l.wall)for(const [u,f] of l.wall)for(let i=a;i<b;i++)mirror(u,f,i);else l.run(a,b)}}};
 // The largest eigenvalue of the operator sets the time step.
 const inner=rename(w.loops.filter(l=>!l.m),{}).map(l=>({...l,lines:l.lines.map(a=>a.map(s=>s.replace(/V\d+\[k([-+]\d+)?\]/g,'0')))})),waves=k=>code.fields.map((_,i)=>k+i),both=(from,to)=>{const s=pack([...(wall?[{wall:waves(from)}]:[]),...rename(inner,{U:from,O:to})]);return ready(s.loops)},ab=both('U','O'),ba=both('O','U');
 let seed=7,big=0,sign=0;const dice=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296-.5},fill=v=>{for(let i=R;i<X-R;i++)for(let l=R;l<Y-R;l++)for(let j=R;j<N-R;j++)v[(i*Y+l)*N+j]=dice()},norm=A=>{let s=0;for(const v of A)for(let k=0;k<size;k++)s+=v[k]*v[k];return Math.sqrt(s)},shrink=(A,s)=>{for(const v of A)for(let k=0;k<size;k++)v[k]*=s};
 if(!given){for(const v of U)fill(v);let a=U,b=O,was=norm(a);for(let t=0;t<30;t++){shrink(a,1/was);(a===U?ab:ba)();const now=norm(b);if(t>25){big=Math.max(big,now);sign=0;for(let f=0;f<n;f++)for(let k=0;k<size;k++)sign+=a[f][k]*b[f][k]}[a,b]=[b,a];was=now||1;if(t%3===2)yield {part:'The time step',done:t/30}}
  if(!(big>0)||!Number.isFinite(big))throw Error('The equations hold no wave.');if(sign>0)throw Error('These equations grow without limit. Check the signs: p.tt needs plus dx(dx(p)).')}
 const order=simple?2:4;let brisk=0;if(simple&&!given){const slow=code.fields.map(f=>!!f.slow),probe=function*(read,start,keep,factor){const s=pack([...(wall?[{wall:waves('U')}]:[]),...rename(w.loops.filter(l=>!l.m),{})]),go=ready(s.loops);for(const v of [...U,...O,...V])v.fill(0);for(let f=0;f<n;f++)if(start(f))fill(read[f]);let was=norm(read);for(let t=0;t<20;t++){shrink(read,1/was);go();O.forEach((o,f)=>keep(f)||o.fill(0));was=norm(O);if(t>15)brisk=Math.max(brisk,factor*was);if(!(was>0))break;O.forEach((o,f)=>read[f].set(o));if(t%4===3)yield {part:'The time step',done:t/20}}};if(code.rate)yield *probe(V,()=>true,f=>!slow[f],1);if(code.memoryWaves)yield *probe(U,f=>slow[f],f=>slow[f],2)}
 for(const v of [...U,...O,...T,...V])v.fill(0);
 const every=given||Math.max(1,Math.ceil(g.sample/Math.min(.9*Math.sqrt((order===4?12:4)/(1.1*big))/(order===2?(code.rate?2.6:1.8):1),brisk?.8/brisk:Infinity))),dt=g.sample/every,before=Math.ceil(1.35/g.hz/g.sample)*every,ns=Math.round(g.record/g.sample)+1,steps=before+(ns-1)*every,d2=dt*dt,d4=order===4?d2*d2/12:0;
 // The source and what the operator makes of it, as short lists.
 const kaiser=o=>{const list=[],I=x=>{let s=1,t=1;for(let k=1;k<20;k++){t*=(x/2/k)**2;s+=t}return s},c=Math.floor(o+1e-9);for(let k=c-3;k<=c+4;k++){const y=o-k;if(Math.abs(y)<4){const w=I(6.31*Math.sqrt(1-(y/4)**2))/I(6.31),s=Math.abs(y)<1e-6?1:Math.sin(Math.PI*y)/(Math.PI*y);if(Math.abs(w*s)>1e-6)list.push([k,w*s])}}return list},spot=(r,p)=>{const out=[];for(const [i,a] of kaiser(r.x/g.h-(p&1)/2))for(const [l,b] of kaiser(r.y/g.h-(p>>2)/2))for(const [j,c] of kaiser(r.z/g.h-(p>>1&1)/2))if(i>=-E&&l>=-E&&i<X-E&&l<Y-E)out.push([((i+E)*Y+l+E)*N+j+E,a*b*c]);return out};
 const S=take(size);where.S=S;for(const [k,v] of spot(g.shot,code.source)){let to=k,s=v;const j=k%N-E,half=code.source>>1&1;if(wall&&j<0){to=k-2*j-half;s=even?v:-v}if(!(top&&j===0&&!half))S[to]+=s*H*H*H}
 const pulse=w.loops.filter(l=>!l.m).map(l=>({...l,lines:l.lines.map(a=>a.map(s=>s.replace(/V\d+\[k([-+]\d+)?\]/g,'0')))})),first=ready(pack([...(wall?[{wall:waves('U')}]:[]),...pulse]).loops);first();const short=A=>A.map(v=>{const l=[];for(let k=0;k<size;k++)if(v[k])l.push(k);return [Int32Array.from(l),Float32Array.from(l,k=>v[k])]}),g1=short(O);let g2=null;if(order===4){O.forEach((o,f)=>U[f].set(o));S.fill(0);first();g2=short(O)}S.fill(0);for(const v of [...U,...O,...T])v.fill(0);
 const listen=g.receivers.map(r=>spot(r,code.record)),W=layer(dt);Object.assign(where,W);const wave=t=>{const y=(Math.PI*g.hz*t)**2;return (1-2*y)*Math.exp(-y)};
 const gap=frames?Math.max(1,Math.floor((ns-1)/frames)):0,thin=Math.max(1,Math.ceil(Math.max(g.nx,g.ny,g.nz)/260)),mx=Math.floor((g.nx-1)/thin)+1,my=Math.floor((g.ny-1)/thin)+1,mz=Math.floor((g.nz-1)/thin)+1,cut={i:clamp(Math.round(g.shot.x*H),g.nx-1),l:clamp(Math.round(g.shot.y*H),g.ny-1),j:clamp(Math.round((g.slice??g.nz*g.h/3)*H),g.nz-1)};
 const common={n,R,E,N,X,Y,H,dt,d2,d4,order,every,before,ns,steps,top,wall,even,gap,thin,mx,my,mz,cut,sample:g.sample,hz:g.hz,cells:size};if(prepare)return {...common,S:short([S])[0],C:C.map(a=>a.slice()),W:Object.fromEntries(Object.entries(W).map(([k,a])=>[k,a.slice()])),w,g1,g2,listen};
 put('M',w.memory.map(c=>take(c)));put('K',order===4?w.memory.map(c=>take(c)):[]);let much=0;for(const [,l] of g1)for(const v of l)much=Math.max(much,Math.abs(v));much*=1e-20*(code.memoryWaves?dt:d2);
 const go=ready(pack(turn(code,w,{dt,d2,d4,wall,tiny:much>1e-36?much:0})).loops);let seen=code.direct<0?null:U[code.direct],see=null;if(!seen){seen=O[0];see=ready(pack([...(wall?[{wall:waves('U')}]:[]),...rename(w.look,{L:'O'})]).loops)}
 const traces=new Float32Array(ns*listen.length),movie=[],strong=()=>{let e=0;for(let k=0;k<size;k+=3){const v=Math.abs(seen[k]);if(v>e||v!==v)e=v}return e};let last=performance.now(),quiet0=0;
 for(let t=0;t<=steps;t++){
  if(t>=before&&(t-before)%every===0){const j=(t-before)/every;if(see)see();else if(wall)for(let i=0;i<X;i++)mirror(seen,code.direct,i);listen.forEach((l,i)=>{let v=0;for(const [k,a] of l)v+=a*seen[k];traces[i*ns+j]=v});
   if(j%16===0&&j*g.sample>1.35/g.hz){const e=strong();if(!Number.isFinite(e)||quiet0&&e>1e6*quiet0)throw Error('The wave grows without limit. These equations are not stable in this rock.');quiet0||=e}
   if(gap&&j%gap===0){const a=new Float32Array(mx*mz),b=new Float32Array(my*mz),c=new Float32Array(mx*my),v=(i,l,j)=>seen[((i+E)*Y+l+E)*N+j+E];for(let i=0;i<mx;i++)for(let k=0;k<mz;k++)a[i*mz+k]=v(i*thin,cut.l,k*thin);for(let l=0;l<my;l++)for(let k=0;k<mz;k++)b[l*mz+k]=v(cut.i,l*thin,k*thin);for(let i=0;i<mx;i++)for(let l=0;l<my;l++)c[i*my+l]=v(i*thin,l*thin,cut.j);movie.push([a,b,c])}}
  if(t===steps)break;go();
  const now=t*dt-before*dt,y=wave(now);if(Math.abs(now)<2/g.hz){const yy=(wave(now+dt)-2*y+wave(now-dt))/d2;for(let f=0;f<n;f++){const u=U[f],p=P[f],[ix,v]=g1[f];if(code.fields[f].slow){const a=dt*(1.5*y-.5*wave(now-dt));for(let i=0;i<ix.length;i++)u[ix[i]]+=a*v[i];continue}const a=d2*y+d4*yy;for(let i=0;i<ix.length;i++){p[ix[i]]+=a*v[i];u[ix[i]]+=a*v[i]}if(g2){const [ix,v]=g2[f],a=d4*y;for(let i=0;i<ix.length;i++){p[ix[i]]+=a*v[i];u[ix[i]]+=a*v[i]}}}}
  if(performance.now()-last>200){last=performance.now();yield {part:'Shooting',done:t/steps}}
 }
 return {traces,movie,...common};
}
function calm(v,nx,ny,nz,width){const s=width/2.355,r=Math.max(1,Math.ceil(3*s)),w=Array.from({length:2*r+1},(_,i)=>Math.exp(-.5*((i-r)/s)**2)),t=w.reduce((a,b)=>a+b,0);let a=v;for(const [n,p] of [[nx,ny*nz],[ny,nz],[nz,1]]){const b=new Float32Array(v.length);for(let o=0;o<v.length;o++){const i=Math.floor(o/p)%n;let u=0;for(let k=-r;k<=r;k++)u+=w[k+r]*a[o+(Math.max(0,Math.min(n-1,i+k))-i)*p];b[o]=u/t}a=b}return a}
return {compile,write,pack,lags,machine,rename,turn,plan,solve,NAME};
};
const waveVolumeEquation=waveVolumeEquationSource(waveEquation);
if(typeof module!=='undefined')module.exports=waveVolumeEquation;
