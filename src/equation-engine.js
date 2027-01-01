/* Wave equations as text. The text is read, every quantity gets its place on a staggered grid, the time step follows from the operator itself, and code is written for it. */
const waveEquationSource=()=>{
'use strict';
const PARAMETERS=['vp','vs','rho','epsilon','delta','dip','x','y','z','xs','ys','zs','hz','pi'],CALLS=['sqrt','exp','sin','cos','abs','log','min','max'],DERIVE=['dx','dy','dz'],AXIS={dx:1,dz:2,dy:4};
/* Reading */
const fail=(line,message)=>{const e=Error('Line '+line+': '+message);e.line=line;throw e};
function read(text){
 const rows=[];String(text).slice(0,8000).split('\n').forEach((raw,i)=>{const s=raw.replace(/#.*/,'').trim();if(!s)return;const m=/^([A-Za-z_]\w*)(\.tt?)?\s*=(.*)$/.exec(s);if(!m)fail(i+1,'write a name, an equals sign and an expression.');rows.push({name:m[1],wave:!!m[2],slow:m[2]==='.t',tree:parse(m[3],i+1),line:i+1})});
 return rows;
}
function parse(s,line){
 const T=[];const re=/\s*(?:(\d+\.?\d*(?:[eE][-+]?\d+)?|\.\d+(?:[eE][-+]?\d+)?)|([A-Za-z_]\w*(?:\.t+)?)|([-+*/^(),]))/y;let at=0;s=s.trim();while(at<s.length){re.lastIndex=at;const m=re.exec(s);if(!m)fail(line,'“'+s.slice(at,at+8).trim()+'” cannot be read.');T.push(m[1]!==undefined?{n:+m[1]}:m[2]?{w:m[2]}:{o:m[3]});at=re.lastIndex;while(s[at]===' ')at++}
 let i=0,deep=0;const is=o=>T[i]?.o===o,need=o=>{if(!is(o))fail(line,o===')'?'a bracket is not closed.':'“'+o+'” is missing.');i++};
 const sum=()=>{if(++deep>60)fail(line,'too many brackets.');let a=term();while(is('+')||is('-')){const o=T[i++].o;a={o,a,b:term()}}deep--;return a},term=()=>{let a=unary();while(is('*')||is('/')){const o=T[i++].o;a={o,a,b:unary()}}return a},unary=()=>{if(is('-')){i++;return {o:'*',a:{n:-1},b:unary()}}if(is('+')){i++;return unary()}return power()},power=()=>{const a=atom();if(is('^')){i++;return {o:'^',a,b:unary()}}return a};
 const atom=()=>{const t=T[i++];if(!t)fail(line,'the expression ends too early.');if(t.n!==undefined)return t;if(t.o==='('){const a=sum();need(')');return a}if(!t.w)fail(line,'“'+t.o+'” is in the wrong place.');if(is('(')){i++;const list=[sum()];while(is(',')){i++;list.push(sum())}need(')');if(DERIVE.includes(t.w)){if(list.length!==1)fail(line,t.w+' takes one quantity.');return {d:t.w,a:list[0]}}if(t.w==='smooth'){if(list.length!==2||!list[0].w||!PARAMETERS.slice(0,6).includes(list[0].w)||!(list[1].n>0))fail(line,'write smooth(vp, 300): a property of the rock and a length in m.');return {w:list[0].w+'~'+list[1].n}}if(!CALLS.includes(t.w))fail(line,'“'+t.w+'” is not a function here. There are dx, dy, dz, smooth, '+CALLS.join(', ')+'.');if(/min|max/.test(t.w)?list.length<2:list.length!==1)fail(line,t.w+' has the wrong number of quantities.');return {f:t.w,list}}const m=/^(\w+)\.(t+)$/.exec(t.w);if(m){if(m[2]!=='t')fail(line,'only .t can stand on the right side.');return {r:m[1]}}return {w:t.w}};
 const tree=sum();if(i<T.length)fail(line,'“'+(T[i].o??T[i].w??T[i].n)+'” is in the wrong place.');return tree;
}
const text=t=>t.n!==undefined?String(t.n):t.w?.replace(/(\w+)~(.+)/,'smooth($1,$2)')||(t.r?t.r+'.t':t.d?t.d+'('+text(t.a)+')':t.f?t.f+'('+t.list.map(text).join(',')+')':'('+text(t.a)+t.o+text(t.b)+')');
/* Meaning: which names are waves, that every term is linear in them, and where each one lives. */
function understand(source,volume=false){
 const rows=read(source),fields=[],lets=new Map();for(const r of rows){if(r.wave){if(fields.some(f=>f.name===r.name))fail(r.line,r.name+' has two equations.');if([...PARAMETERS,...CALLS,...DERIVE,'smooth','source','record'].includes(r.name))fail(r.line,r.name+' has a fixed meaning.');fields.push(r)}}
 if(!fields.length)throw Error('Write at least one line such as p.tt = vp^2*(dx(dx(p)) + dz(dz(p)) + source).');if(fields.length>9)throw Error('Take at most nine waves.');if(fields[0].slow)throw Error('The first wave needs .tt. Quantities with .t follow it.');
 const known=new Set(fields.map(f=>f.name)),used=new Set();let nodes=0,rate=false,shot=false;
 const open=(t,line)=>{if(++nodes>6000)fail(line,'the equations become too long.');if(t.n!==undefined)return t;if(t.r){if(!known.has(t.r))fail(line,t.r+' is not a wave.');if(fields.find(f=>f.name===t.r).slow)fail(line,t.r+' already has an equation for its change with time. Use that.');rate=true;return t}if(t.w){if(known.has(t.w))return t;if(t.w==='source'){shot=true;return t}if(lets.has(t.w))return lets.get(t.w);if(PARAMETERS.includes(t.w.split('~')[0])){used.add(t.w);return t}fail(line,'“'+t.w+'” is not known. Give it a value on a line above.')}if(t.d){if(t.d==='dy'&&!volume)fail(line,'dy is the change across the line. Choose 3D for it.');return {d:t.d,a:open(t.a,line)}}if(t.f)return {f:t.f,list:t.list.map(a=>open(a,line))};return {o:t.o,a:open(t.a,line),b:open(t.b,line)}};
 let record=null;for(const r of rows){if(r.wave){r.full=open(r.tree,r.line);continue}if(known.has(r.name)||['source','x','y','z','xs','ys','zs','hz','pi','smooth',...CALLS,...DERIVE].includes(r.name))fail(r.line,r.name+' has a fixed meaning.');const full=open(r.tree,r.line);if(r.name==='record')record={full,line:r.line};else lets.set(r.name,full)}
 if(!shot)throw Error('No equation holds the word source, so nothing would move.');record||={full:{w:fields[0].name},line:fields[0].line};
 const degree=(t,line)=>{if(t.n!==undefined)return 0;if(t.r)return 1;if(t.w)return known.has(t.w)||t.w==='source'?1:0;if(t.d)return degree(t.a,line);if(t.f){if(t.list.some(a=>degree(a,line)))fail(line,'a wave cannot stand in '+t.f+'(). The equations must be linear.');return 0}const a=degree(t.a,line),b=degree(t.b,line);if(t.o==='*'){if(a+b>1)fail(line,'two waves are multiplied. The equations must be linear.');return a+b}if(t.o==='/'){if(b)fail(line,'nothing can be divided by a wave.');return a}if(t.o==='^'){if(a||b)fail(line,'a wave cannot have a power. The equations must be linear.');return 0}if(a!==b&&![t.a,t.b].some(q=>q.n===0))fail(line,'a term without a wave is added to one with a wave.');return Math.max(a,b)};
 for(const f of [...fields,record])if(!degree(f.full,f.line))fail(f.line,'this line holds no wave.');
 // Each derivative moves a quantity by half a cell. The first wave sits on the nodes, the others follow from the equations.
 const at={[fields[0].name]:0},walk=(t,p,see)=>{if(t.r)return see(t.r,p);if(t.w)return known.has(t.w)||t.w==='source'?see(t.w,p):0;if(t.d)return walk(t.a,p^AXIS[t.d],see);if(t.o){walk(t.a,p,see);walk(t.b,p,see)}};
 for(let turn=0;turn<=fields.length;turn++)for(const f of fields)if(f.name in at)walk(f.full,at[f.name],(n,p)=>{at[n]??=p});else walk(f.full,0,(n,p)=>{if(n in at&&!(f.name in at)&&n!=='source')at[f.name]=at[n]^p});for(const f of fields)at[f.name]??=0;at.source??=0;
 let place;walk(record.full,0,(n,p)=>{place??=at[n]^p});return {fields:fields.map(f=>({name:f.name,tree:f.full,at:at[f.name],slow:f.slow})),record:{tree:record.full,at:place},source:at.source,rate,used:[...used],known};
}
/* Numbers of the staggered differences and of the means between two nodes. */
function weights(R){const d=[],m=[];for(let k=1;k<=R;k++){let p=1;for(let l=1;l<=R;l++)if(l!==k)p*=(2*l-1)**2/Math.abs((2*k-1)**2-(2*l-1)**2);const s=k%2?1:-1;d.push(s*p/(2*k-1));m.push(s*p/2)}return {d,m}}
/* Writing the code. An array index is k = i*N + j, with i along x and j down. */
function write(q,R=4){
 const {d,m}=weights(R),names=q.fields.map(f=>f.name),free=t=>t.n!==undefined||(t.w?!q.known.has(t.w)&&t.w!=='source':t.r?false:t.d?free(t.a):t.f?t.list.every(free):free(t.a)&&free(t.b)),plain=t=>t.n!==undefined||(t.f?t.list.every(plain):t.o?plain(t.a)&&plain(t.b):false),coefficients=[],keys=new Map(),count=new Map();
 const coefficient=(t,p)=>{if(plain(t))return '('+evaluate(t,()=>0)+')';if(hasSlope(t))throw Error('A derivative of a property alone, '+text(t).slice(0,40)+', is not possible. Put a wave inside it.');const k=text(t)+'@'+p;if(!keys.has(k)){keys.set(k,coefficients.length);coefficients.push({tree:t,at:p})}return 'C'+keys.get(k)+'[k]'},hasSlope=t=>!!t.d||(t.list||[t.a,t.b].filter(Boolean)).some(hasSlope);
 function program(parts,edges=false){// parts: [tree, place, target]
  let memory=0,loops=[],temps=0,made=new Map(),dry=true;count.clear();
  const all0=['R','X-R','R','N-R'],loop=(target,e)=>loops.push({range:all0,lines:[[target+'[k]',e]]});
  const stored=(key,make)=>{if(made.has(key))return made.get(key);const e=make(),n='T'+temps++;loop(n,e);made.set(key,n);
   // In the edges every derivative is stretched into the absorbing direction. Each one keeps its own memory.
   const s=edges&&/^d([xz])\(.*@(\d)$/.exec(key);if(s){const x=s[1]==='x',h=x?s[2]&1:s[2]>>1,M='M'+memory+++'[k]',c=s[1]+h+(x?'[i]':'[j]'),lines=[[M,'B'+c+'*'+M+'+A'+c+'*'+n+'[k]'],[n+'[k]',n+'[k]+'+M]];
    for(const r of x?[['R','E+1','R','N-R'],['X-E-1','X-R','R','N-R']]:[['R','X-R','R','R+4*Math.ceil((E+1-R)/4)'],['R','X-R','N-R-4*Math.ceil((E+4-R)/4)','N-R']])loops.push({range:r,lines})}return n};
  const stencil=(A,axis,up,w,sign)=>{const s=axis===1?'N':'1',o=(c,v)=>A+'[k'+(c===0?'':(c>0?'+':'-')+(Math.abs(c)===1&&axis===2?'1':Math.abs(c)+(axis===1?'*N':'')))+']';return '('+w.map((c,i)=>{const a=up?i+1:i,b=up?-i:-i-1;return c+'*('+o(a)+sign+o(b)+')'}).join('+')+')'};
  const array=(t,p)=>{const name=t.r||t.w;if(name&&!free(t)){const own=name==='source'?q.source:q.fields[names.indexOf(name)].at,A=t.r?'V'+names.indexOf(name):name==='source'?'S':'U'+names.indexOf(name);if(own===p)return A;let B=A,now=own;for(const axis of [1,2])if((now^p)&axis){const from=B,before=now;now^=axis;B=stored(A+'>'+now,()=>stencil(from,axis,!!(now&axis)&&!(before&axis),m,'+'))}return B}if(t.d&&edges)return value(t,p).slice(0,-3);return stored(text(t)+'@'+p,()=>value(t,p))};
  const value=(t,p)=>{
   if(free(t))return coefficient(t,p);if(t.w||t.r)return array(t,p)+'[k]';
   if(t.d){const axis=t.d==='dx'?1:2,key=text(t)+'@'+p;if(dry)count.set(key,(count.get(key)||0)+1);const make=()=>{const A=array(t.a,p^axis);return 'H*'+stencil(A,axis,!!(p&axis),d,'-')};if(edges)return stored(key,make)+'[k]';return !dry&&count.get(key)>1?stored(key,make)+'[k]':make()}
   if(t.o==='/'&&free(t.b))return '('+value(t.a,p)+'*'+coefficient({o:'/',a:{n:1},b:t.b},p)+')';if(t.o==='*'){// All factors without a wave become one number for a cell.
    const list=[],flat=a=>a.o==='*'?(flat(a.a),flat(a.b)):list.push(a);flat(t);const c=list.filter(free),w=list.find(a=>!free(a));if(c.length)return '('+coefficient(c.reduce((a,b)=>({o:'*',a,b})),p)+'*'+value(w,p)+')';return value(w,p)}
   return '('+value(t.a,p)+t.o+value(t.b,p)+')'};
  const all=()=>{for(const [t,p,target] of parts)loop(target,value(t,p))};all();dry=false;loops=[];temps=0;memory=0;made=new Map();all();return {loops,temps,memory};
 }
 const step=program(q.fields.map((f,i)=>[f.tree,f.at,'O'+i]),true),look=program([[q.record.tree,q.record.at,'O0']]);
 const print=(b,o)=>'const '+[['U',names.length],['V',q.rate?names.length:0],['C',coefficients.length],['T',b.temps],['M',b.memory],['O',o]].filter(a=>a[1]).map(([a,n])=>'['+Array.from({length:n},(_,i)=>a+i)+']='+a).join(',')+(b.memory?',{Ax0,Ax1,Bx0,Bx1,Az0,Az1,Bz0,Bz1}=W':'')+';\n'+b.loops.map(({range:[a,c,d,e],lines})=>'for(let i='+a+';i<'+c+';i++)for(let j='+d+',k=i*N+j;j<'+e+';j++,k++){'+lines.map(([t,v])=>t+'='+v+';').join('')+'}\n').join('');
 return {memory:step.memory,step:print(step,names.length),look:print(look,1),loops:step.loops,lookLoops:look.loops,temps:Math.max(step.temps,look.temps),coefficients,R,fields:q.fields.map(f=>({name:f.name,at:f.at,slow:f.slow})),record:q.record.at,source:q.source,rate:q.rate,memoryWaves:q.fields.some(f=>f.slow),used:q.used};
}
function evaluate(t,get){if(t.n!==undefined)return t.n;if(t.w)return get(t.w);if(t.f)return Math[t.f](...t.list.map(a=>evaluate(a,get)));const a=evaluate(t.a,get),b=evaluate(t.b,get);return t.o==='+'?a+b:t.o==='-'?a-b:t.o==='*'?a*b:t.o==='/'?a/b:a**b}
/* Speeds of plane waves in one rock, from the equations: dx becomes i kx. Angles count from the vertical. */
function speeds(q,rock,angle,azimuth=0){
 const waves=q.fields.filter(f=>!f.slow),n=waves.length,get=w=>rock[w]??rock[w.split('~')[0]]??(w==='pi'?Math.PI:w==='hz'?10:0),kx=Math.sin(angle)*Math.cos(azimuth),ky=Math.sin(angle)*Math.sin(azimuth),kz=Math.cos(angle),names=waves.map(f=>f.name),mul=(a,b)=>[a[0]*b[0]-a[1]*b[1],a[0]*b[1]+a[1]*b[0]];
 const symbol=(t,name)=>{if(t.n!==undefined)return [t.n,0];if(t.r)return [0,0];if(t.w)return names.includes(t.w)?[t.w===name?1:0,0]:t.w==='source'||q.known.has(t.w)?[0,0]:[get(t.w),0];if(t.d)return mul([0,t.d==='dx'?kx:t.d==='dy'?ky:kz],symbol(t.a,name));if(t.f)return [evaluate(t,get),0];const a=symbol(t.a,name),b=symbol(t.b,name);return t.o==='+'?[a[0]+b[0],a[1]+b[1]]:t.o==='-'?[a[0]-b[0],a[1]-b[1]]:t.o==='*'?mul(a,b):t.o==='/'?[a[0]/b[0],a[1]/b[0]]:[a[0]**b[0],0]};
 const M=waves.map(f=>names.map(g=>-symbol(f.tree,g)[0]));let B=M.map((r,i)=>r.map((_,j)=>i===j?1:0));const c=[1];// Faddeev and LeVerrier, then all roots together
 for(let k=1;k<=n;k++){const P=M.map(r=>B[0].map((_,j)=>r.reduce((a,v,l)=>a+v*B[l][j],0))),s=-P.reduce((a,r,i)=>a+r[i],0)/k;c.push(s);B=P.map((r,i)=>r.map((v,j)=>v+(i===j?s:0)))}
 const size=Math.max(1e-30,...c.slice(1).map((v,i)=>Math.abs(v)**(1/(i+1))));let z=Array.from({length:n},(_,i)=>{const a=.4+2*Math.PI*i/n;return [size*Math.cos(a),size*Math.sin(a)]});
 for(let turn=0;turn<200;turn++)z=z.map((a,i)=>{let p=[1,0];for(let k=1;k<=n;k++){p=mul(p,a);p[0]+=c[k]}let o=[1,0];z.forEach((b,j)=>{if(i!==j)o=mul(o,[a[0]-b[0]||1e-12*size,a[1]-b[1]])});const w=o[0]**2+o[1]**2||1e-300;return [a[0]-(p[0]*o[0]+p[1]*o[1])/w,a[1]-(p[1]*o[0]-p[0]*o[1])/w]});
 const bad=z.some(a=>Math.abs(a[1])>1e-3*size||a[0]<-1e-3*size);return {grows:bad,list:z.map(a=>Math.sqrt(Math.max(0,a[0]))).filter(v=>v>1e-3*Math.sqrt(size)).sort((a,b)=>b-a)};
}
/* The same loops as machine code for the browser: WebAssembly that works on four cells at once. place(name) gives the address of an array. */
function machine(parts,{N,X,R,E,H}){
 const leb=v=>{const o=[];do{let b=v&127;v=Math.floor(v/128);o.push(v?b|128:b)}while(v);return o},sleb=v=>{const o=[];for(;;){const b=v&127;v>>=7;if((v===0&&!(b&64))||(v===-1&&b&64)){o.push(b);return o}o.push(b|128)}},vec=l=>[...leb(l.length),...l.flat()],sized=l=>[...leb(l.length),...l],section=(n,l)=>[n,...sized(l)],i32=v=>[65,...sleb(v)],size=t=>new Function('X','N','R','E','return '+t)(X,N,R,E),splat=v=>{const a=new Uint8Array(new Float32Array([v]).buffer);return [253,12,...a,...a,...a,...a]},op={'+':[253,228,1],'-':[253,229,1],'*':[253,230,1]};
 // Local 0: column i in bytes. 1: cell k in bytes. 2: its end. 3: depth j in bytes.
 const expression=(s,place)=>{const T=s.match(/[A-Za-z]\w*\[[^\]]*\]|\d+\.?\d*(?:e[-+]?\d+)?|[-+*()]|H/gi);let i=0;
  const load=t=>{const m=/^(\w+)\[([kij])(.*)\]$/.exec(t),base=place(m[1]);let o=0;for(const q of m[3].match(/[-+]\d+(\*N)?/g)||[])o+=parseInt(q)*(q.endsWith('N')?N:1);return m[2]==='i'?[32,0,253,9,2,...leb(base)]:[32,m[2]==='k'?1:3,253,0,2,...leb(base+4*o)]};
  const sum=()=>{let a=term();while(T[i]==='+'||T[i]==='-'){const o=T[i++];a=a.concat(term(),op[o])}return a},term=()=>{let a=atom();while(T[i]==='*'){i++;a=a.concat(atom(),op['*'])}return a},atom=()=>{const t=T[i++];if(t==='('){const a=sum();i++;return a}if(t==='-')return splat(0).concat(atom(),op['-']);if(t==='H')return splat(H);return t.endsWith(']')?load(t):splat(+t)};return sum()};
 const body=({loops,place})=>{const code=[];for(const {range,lines} of loops){const [a,b,c,d]=range.map(size);if(b<=a||d<=c)continue;
   code.push(...i32(4*a),33,0,3,64,/* k = N*i + c */32,0,...i32(N),108,...i32(4*c),106,34,1,...i32(4*(d-c)),106,33,2,...i32(4*c),33,3,3,64);
   for(const [t,e] of lines)code.push(32,1,...expression(e,place),253,11,2,...leb(place(t.slice(0,t.indexOf('[')))));
   code.push(32,3,65,16,106,33,3,32,1,65,16,106,34,1,32,2,73,13,0,11,32,0,65,4,106,34,0,...i32(4*b),73,13,0,11)}
  return sized([1,4,127,...code,11])};
 const name=t=>sized([...t].map(c=>c.charCodeAt(0)));return new Uint8Array([0,97,115,109,1,0,0,0,...section(1,vec([[96,0,0]])),...section(2,vec([[...name('m'),...name('m'),2,0,1]])),...section(3,vec(parts.map(()=>[0]))),...section(7,vec(parts.map((_,i)=>[...name('f'+i),0,i]))),...section(10,vec(parts.map(body)))]);
}
// Mean over a bell of a given width in cells, first along the line and then with depth. Edges go on as they are.
function calm(v,nx,nz,width){
 const s=width/2.355,r=Math.max(1,Math.ceil(3*s)),w=Array.from({length:2*r+1},(_,i)=>Math.exp(-.5*((i-r)/s)**2)),t=w.reduce((a,b)=>a+b,0);let a=v;
 for(const [n,m,p,q] of [[nx,nz,nz,1],[nz,nx,1,nz]]){const b=new Float32Array(v.length);for(let o=0;o<m;o++)for(let i=0;i<n;i++){let u=0;for(let k=-r;k<=r;k++)u+=w[k+r]*a[Math.max(0,Math.min(n-1,i+k))*p+o*q];b[i*p+o*q]=u/t}a=b}return a;
}
/* Running. g: nx, nz, h, pad, hz, record, sample, top, shot {x,z}, receivers {x,z}. rock: arrays nx*nz of the parameters. */
function *solve(code,g,rock,{frames=0,order=4,plain=false,prepare=false,given=0}={}){
 const {R}=code,E=g.pad+R,N=g.nz+2*E+(4-(g.nz+2*g.pad)%4)%4,X=g.nx+2*E,size=N*X,temps=code.rate||code.memoryWaves?1:2,arrays=code.fields.length*8+code.coefficients.length+code.temps+code.memory*temps+3,guard=(R+1)*N,memory=plain?null:(()=>{try{return new WebAssembly.Memory({initial:Math.ceil(4*(guard+arrays*size+8*(N+X+8))/65536)+1})}catch{return null}})();let free=4*Math.ceil(guard/4)*4;const take=c=>{if(!memory)return new Float32Array(c);const a=new Float32Array(memory.buffer,free,c);free+=16*Math.ceil(c/4);return a},F=n=>Array.from({length:n},()=>take(size)),n=code.fields.length,top=g.top==='zero',even=g.top==='even',wall=top||even,simple=code.rate||code.memoryWaves,clamp=(v,a)=>v<0?0:v>a?a:v,step=new Function('U','V','S','C','T','O','N','X','H','E','R','M','W',code.step),look=new Function('U','V','S','C','T','O','N','X','H','R',code.look),H=1/g.h;
 // Rock between nodes is the mean of its neighbours. Outside the model the rock of its edge goes on.
 const fixed={xs:(g.x0||0)+g.shot.x,ys:0,y:0,zs:g.shot.z,hz:g.hz,pi:Math.PI};for(const w of code.used)if(w.includes('~')&&!rock[w]){const [k,l]=w.split('~');rock[w]=calm(rock[k],g.nx,g.nz,l/g.h)}
 const at=(name,i,j,p)=>{if(name in fixed)return fixed[name];const a=i-E,b=j-E;if(name==='x')return (g.x0||0)+(a+(p&1)/2)*g.h;if(name==='z')return (b+(p>>1)/2)*g.h;const v=rock[name];if(!v)return 0;let s=0;for(const u of p&1?[0,1]:[0])for(const w of p&2?[0,1]:[0])s+=v[clamp(a+u,g.nx-1)*g.nz+clamp(b+w,g.nz-1)];return s/((p&1?2:1)*(p&2?2:1))};
 const C=code.coefficients.map(c=>{const a=take(size);for(let i=0;i<X;i++)for(let j=0;j<N;j++)a[i*N+j]=evaluate(c.tree,w=>at(w,i,j,c.at));if(!a.every(Number.isFinite))throw Error('The equations give no number in some of the rock. Look for a division by zero or a root of a negative number.');return a}),T=F(code.temps),S=take(size),Z=F(code.rate?n:0),zero=take(size);
 // Above a surface where the wave is zero, it continues with the opposite sign.
 const mirror=U=>{if(wall)for(let f=0;f<n;f++){const u=U[f],half=code.fields[f].at>>1;for(let i=0;i<X;i++){const o=i*N+E;if(!half&&top)u[o]=0;for(let k=1;k<=R+1;k++)u[o-k]=even?u[half?o+k-1:o+k]:-u[half?o+k-1:o+k]}}};
 // Convolutional absorbing layer: a derivative d becomes d + m, with m = b m + a d in every step.
 const layer=dt=>{const W={},one=(count,cells,first,last,half)=>{const a=dt?take(count):new Float32Array(count),b=dt?take(count):new Float32Array(count);for(let i=0;i<count;i++){const p=i-E+half/2,d=Math.min(1,Math.max(0,first?-p:0,last?p-(cells-1):0)/g.pad);if(!(d>0)||!dt)continue;const s=1.5*Math.log(1e5)*g.vmax/(g.pad*g.h)*d*d,q=Math.PI*g.hz*(1-d);b[i]=Math.exp(-(s+q)*dt);a[i]=s/(s+q)*(b[i]-1)}return [a,b]};for(const h of [0,1]){[W['Ax'+h],W['Bx'+h]]=one(X,g.nx,true,true,h);[W['Az'+h],W['Bz'+h]]=one(N,g.nz,!wall,true,h)}return W};
 const none=layer(0),M=F(code.memory);let W=none;
 const L=(U,O,V=Z,s=zero,m=M)=>{mirror(U);step(U,V,s,C,T,O,N,X,H,E,R,m,W)};
 // The largest eigenvalue of the operator sets the time step.
 const U=F(n),P=F(n),O=F(n),Q=simple?null:F(n);let a=U,b=O,seed=7,big=0,swift=null;
 if(memory)try{const inner=code.loops.filter(l=>l.range.join()==='R,X-R,R,N-R'),to=(u,o)=>{const w={S:zero.byteOffset};[['C',C],['T',T],['V',Z],['U',u],['O',o]].forEach(([k,l])=>l.forEach((v,i)=>w[k+i]=v.byteOffset));return n=>w[n]},x=new WebAssembly.Instance(new WebAssembly.Module(machine([{loops:inner,place:to(U,O)},{loops:inner,place:to(O,U)}],{N,X,R,E,H})),{m:{m:memory}}).exports;swift=u=>{mirror(u);(u===U?x.f0:x.f1)()}}catch{swift=null}
const u=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296-.5};for(const v of a)for(let i=R;i<X-R;i++)for(let j=R;j<N-R;j++)v[i*N+j]=u();
 const norm=U=>{let s=0;for(const v of U)for(let k=0;k<size;k++)s+=v[k]*v[k];return Math.sqrt(s)};let was=norm(a),sign=0;if(!given)for(let t=0;t<48;t++){for(const v of a)for(let k=0;k<size;k++)v[k]/=was;if(swift)swift(a);else L(a,b);const now=norm(b);if(t>40){big=Math.max(big,now);sign=0;for(let f=0;f<n;f++)for(let k=0;k<size;k++)sign+=a[f][k]*b[f][k]}[a,b]=[b,a];was=now||1;if(t%8===7)yield {part:'The time step'}}
 if(!given&&(!(big>0)||!Number.isFinite(big)))throw Error('The equations hold no wave.');if(sign>0)throw Error('These equations grow without limit. Check the signs: p.tt needs plus dx(dx(p)).');
 for(const v of [...U,...O,...T])v.fill(0);if(simple)order=2;
 // Terms with .t and quantities with .t have a limit of their own.
 let brisk=0;if(simple&&!given){const free=code.fields.map(f=>!!f.slow),A=code.rate?F(n):null;if(A){for(const v of A)for(let i=R;i<X-R;i++)for(let j=R;j<N-R;j++)v[i*N+j]=u();let was=norm(A);for(let t=0;t<24;t++){for(const v of A)for(let k=0;k<size;k++)v[k]/=was;L(U,O,A);O.forEach((o,f)=>free[f]&&o.fill(0));was=norm(O);if(t>18)brisk=Math.max(brisk,was);if(!(was>0))break;O.forEach((o,f)=>A[f].set(o))}}
  if(code.memoryWaves){for(const [f,v] of U.entries())if(free[f])for(let i=R;i<X-R;i++)for(let j=R;j<N-R;j++)v[i*N+j]=u();let was=norm(U);for(let t=0;t<24;t++){for(const v of U)for(let k=0;k<size;k++)v[k]/=was;L(U,O);O.forEach((o,f)=>free[f]||o.fill(0));was=norm(O);if(t>18)brisk=Math.max(brisk,2*was);if(!(was>0))break;O.forEach((o,f)=>U[f].set(o))}for(const v of U)v.fill(0)}for(const o of O)o.fill(0)}
 const every=given||Math.max(1,Math.ceil(g.sample/Math.min(.9*Math.sqrt((order===4?12:4)/(1.08*big))/(order===2?(code.rate?2.6:1.8):1),brisk?.8/brisk:Infinity))),dt=g.sample/every,before=Math.ceil(1.35/g.hz/g.sample)*every,ns=Math.round(g.record/g.sample)+1,steps=before+(ns-1)*every;
 // The source and what the operator makes of it, as short lists.
 const kaiser=(o,half)=>{const list=[],I=x=>{let s=1,t=1;for(let k=1;k<20;k++){t*=(x/2/k)**2;s+=t}return s},c=Math.floor(o);for(let k=c-3;k<=c+4;k++){const y=o-k;if(Math.abs(y)<4){const w=I(6.31*Math.sqrt(1-(y/4)**2))/I(6.31),s=Math.abs(y)<1e-9?1:Math.sin(Math.PI*y)/(Math.PI*y);if(Math.abs(w*s)>1e-9)list.push([k,w*s])}}return list},spot=(x,z,p)=>{const out=[];for(const [i,v] of kaiser(x/g.h-(p&1)/2))for(const [j,w] of kaiser(z/g.h-(p>>1)/2))out.push([(i+E)*N+j+E,v*w]);return out};
 for(const [k,v] of spot(g.shot.x,g.shot.z,code.source)){let to=k,s=v;const j=k%N-E;if(wall&&j<0){to=k-2*j-(code.source>>1);s=even?v:-v}if(!(top&&j===0&&!(code.source>>1)))S[to]+=s/g.h/g.h}
 const G=O,GG=Q;L(U,G,Z,S);if(order===4)L(G,GG);const short=A=>A.map(v=>{const l=[];for(let k=0;k<size;k++)if(v[k])l.push(k);return [Int32Array.from(l),Float32Array.from(l,k=>v[k])]}),g1=short(G),g2=order===4?short(GG):null;
 const wave=t=>{const y=(Math.PI*g.hz*t)**2;return (1-2*y)*Math.exp(-y)},listen=g.receivers.map(r=>spot(r.x,r.z,code.record));
 const d2=dt*dt,d4=order===4?d2*d2/12:0,M2=F(d4?code.memory:0);for(const m of M)m.fill(0);W=layer(dt);
 const V=code.rate?F(n):Z,Y=code.rate?F(n):Z,four=order===4,traces=new Float32Array(ns*listen.length),seen=new Float32Array(size),movie=[],gap=frames?Math.max(1,Math.floor((ns-1)/frames)):0,fx=Math.max(1,Math.ceil(g.nx/500)),fz=Math.max(1,Math.ceil(g.nz/300)),mx=Math.floor((g.nx-1)/fx)+1,mz=Math.floor((g.nz-1)/fz)+1;const own=a=>memory?a.slice():a;if(prepare)return {S:short([S])[0],C:C.map(own),W:Object.fromEntries(Object.entries(W).map(([k,a])=>[k,own(a)])),g1,g2,listen,n,R,E,N,X,H,dt,d2,d4,order,every,before,ns,steps,top,wall,even,fx,fz,mx,mz,gap,sample:g.sample,hz:g.hz};
 let last=performance.now(),top0=0;for(const v of [...O,...Q||[],...T])v.fill(0);
 let quick=null;if(memory)try{
  const where={};const put=(k,l)=>l.forEach((a,i)=>where[k+i]=a.byteOffset);put('C',C);put('T',T);put('V',V);put('S',[zero]);where.S=zero.byteOffset;for(const k in W)where[k]=W[k].byteOffset;const from=(u,o,m)=>{const w={...where};[['U',u],['O',o],['M',m]].forEach(([k,l])=>l.forEach((a,i)=>w[k+i]=a.byteOffset));return name=>w[name]},add={...where};[['U',U],['P',P],['O',O],['Q',Q||[]]].forEach(([k,l])=>l.forEach((a,i)=>add[k+i]=a.byteOffset));
  // Numbers near the limit of 32 bits are slow for the processor. Far ahead of the wave they become zero.
  let much=0;for(const [,l] of g1)for(const v of l)much=Math.max(much,Math.abs(v));much*=1e-20*(code.memoryWaves?dt:d2);const zero0=much>1e-36?e=>'(('+e+')+'+much+')-'+much:e=>e;
  const each=make=>[{range:['R','X-R','R','N-R'],lines:make.map(([t,e])=>[t,/^[UP]/.test(t)&&/[-+]/.test(e)?zero0(e):e])}],lag=f=>code.fields[f].slow,parts=[{loops:code.loops,place:from(U,O,M)},...four?[{loops:code.loops,place:from(O,Q,M2)}]:[],{loops:U.flatMap((_,f)=>each(lag(f)?[['U'+f+'[k]','U'+f+'[k]+'+1.5*dt+'*O'+f+'[k]-'+.5*dt+'*P'+f+'[k]'],['P'+f+'[k]','O'+f+'[k]']]:[['P'+f+'[k]','P'+f+'[k]+'+d2+'*O'+f+'[k]'+(four?'+'+d4+'*Q'+f+'[k]':'')]])),place:n=>add[n]},{loops:U.flatMap((_,f)=>lag(f)?[]:each([['U'+f+'[k]','U'+f+'[k]+P'+f+'[k]']])),place:n=>add[n]}];
  const x=new WebAssembly.Instance(new WebAssembly.Module(machine(parts,{N,X,R,E,H})),{m:{m:memory}}).exports;quick={first:x.f0,second:four?x.f1:null,change:x['f'+(four?2:1)],move:x['f'+(four?3:2)]};
 }catch{quick=null}
 for(let t=0;t<=steps;t++){
  if(t>=before&&(t-before)%every===0){const j=(t-before)/every;mirror(U);look(U,V,zero,C,T,[seen],N,X,H,R);listen.forEach((l,i)=>{let v=0;for(const [k,w] of l)v+=w*seen[k];traces[i*ns+j]=v});let e=0;for(let i=0;i<listen.length;i++)e=Math.max(e,Math.abs(traces[i*ns+j]));// Once the source is silent, the whole wavefield can only become weaker. A single receiver says nothing: its first arrival comes out of silence.
   const quiet=j%16===0&&j*g.sample>1.35/g.hz;if(quiet)for(let k=0;k<size;k++){const v=Math.abs(seen[k]);if(v>e||v!==v)e=v}if(!Number.isFinite(e)||(quiet&&top0&&e>1e6*top0))throw Error('The wave grows without limit. These equations are not stable in this rock.');if(quiet)top0||=e;
   if(gap&&j%gap===0){const f=new Float32Array(mx*mz);for(let i=0;i<mx;i++)for(let k=0;k<mz;k++)f[i*mz+k]=seen[(i*fx+E)*N+k*fz+E];movie.push(f)}}
  if(t===steps)break;// The change of the last step belongs half a step back, so it is carried on to now.
  if(code.rate)for(let f=0;f<n;f++){const v=V[f],p=P[f],o=Y[f];for(let k=0;k<size;k++){v[k]=(1.5*p[k]-.5*o[k])/dt;o[k]=p[k]}}
  if(quick){mirror(U);quick.first();if(four){mirror(O);quick.second()}quick.change()}else{L(U,O,V);if(four)L(O,Q,Z,zero,M2);for(let f=0;f<n;f++){const b=P[f],o=O[f];if(four){const r=Q[f];for(let k=0;k<size;k++)b[k]+=d2*o[k]+d4*r[k]}else if(code.fields[f].slow){const a=U[f];for(let k=0;k<size;k++){a[k]+=dt*(1.5*o[k]-.5*b[k]);b[k]=o[k]}}else for(let k=0;k<size;k++)b[k]+=d2*o[k]}}
  // P holds the change of the last step. Adding changes keeps the rounding of 32-bit numbers small over thousands of steps.
  const now=t*dt-before*dt,w=wave(now),ww=(wave(now+dt)-2*w+wave(now-dt))/d2;for(let f=0;f<n;f++){const b=P[f],[ix,v]=g1[f];if(code.fields[f].slow){for(let i=0;i<ix.length;i++)U[f][ix[i]]+=dt*(1.5*w-.5*wave(now-dt))*v[i];continue}for(let i=0;i<ix.length;i++)b[ix[i]]+=(d2*w+d4*ww)*v[i];if(four){const [ix,v]=g2[f];for(let i=0;i<ix.length;i++)b[ix[i]]+=d4*w*v[i]}}
  if(quick)quick.move();else for(let f=0;f<n;f++)if(!code.fields[f].slow)for(let k=0;k<size;k++)U[f][k]+=P[f][k];
  if(performance.now()-last>150){last=performance.now();yield {part:'Shooting',done:t/steps}}
 }
 return {quick:!!quick,traces,ns,dt,steps,order,movie,mx,mz,gap:gap*g.sample,size:[X,N]};
}
/* Everything between the text and the first step. */
function compile(source,R=4){const q=understand(source);return {...write(q,R),meaning:q}}
return {PARAMETERS,understand,calm,evaluate,compile,machine,speeds,solve,weights,text};
};
const waveEquation=waveEquationSource();
if(typeof module!=='undefined')module.exports=waveEquation;
