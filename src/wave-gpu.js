// WebGPU engine for the 2D solvers in wave-model.js and wave-elastic.js. The CPU solver prepares the medium, edges, source and
// receivers, so both engines start from the same numbers. Shots of one run go through the GPU side by side.
const waveGPULimits={cells:4e6,shots:64,steps:256};
let waveGPUDevice=null;
async function waveGPUOpen(){
 if(waveGPUDevice&&!waveGPUDevice.lost)return waveGPUDevice;if(!navigator.gpu)throw Error('This browser has no WebGPU');const adapter=await navigator.gpu.requestAdapter({powerPreference:'high-performance'});if(!adapter)throw Error('No GPU was found');
 const {maxStorageBufferBindingSize:binding,maxBufferSize:size}=adapter.limits,device=await adapter.requestDevice({requiredLimits:{maxStorageBufferBindingSize:binding,maxBufferSize:size}}),gpu={device,lost:'',most:Math.min(binding,size),compiled:new Map()},V=GPUShaderStage.COMPUTE;
 device.lost.then(i=>{gpu.lost=i.message||'The GPU was reset'});
 gpu.layout=device.createBindGroupLayout({entries:Array.from({length:8},(_,binding)=>({binding,visibility:V,buffer:{type:[1,2,5,6].includes(binding)?'read-only-storage':'storage'}}))});gpu.step=device.createBindGroupLayout({entries:[{binding:0,visibility:V,buffer:{type:'uniform',hasDynamicOffset:true}}]});
 return waveGPUDevice=gpu;
}
/* Shader text. F holds every array. $name[k] is an array of the shot at base b, @name[k] one shared by all shots, and &name the
   place of $name in F. Dimensions and offsets are constants, so the text belongs to one grid. */
function waveGPUCode(kind,q){
 const {X,Z,S,L,free,shared,own,stride}=q,f=v=>{const t=String(Math.fround(v));return /[.e]/.test(t)?t:t+'.0'},order=(q.c||[1225/1024,-245/3072,49/5120,-5/7168]).map(f),near=(name,field,rows)=>`fn ${name}(b:u32,z:u32,j:u32)->f32{switch j{${rows.map((r,j)=>`case ${j}u:{return ${r.map((w,i)=>`(${f(w)})*$${field}[z+${i}]`).join('+')};}`).join('')}default:{return 0.;}}}`;
 const start='let j=g.x;let i=g.y;if(i>=X||j>=Z){return;}let b=g.z*STRIDE;let z=(i+4)*S+4;let k=z+j;',grid='@compute @workgroup_size(16,8)',columns='@compute @workgroup_size(64)fn';
 // One absorbing term: memory array, its place, taper, half node, derivative. Leaves the memory in y.
 const edge=(memory,at,axis,half,e,d)=>`$${memory}[${at}]=@${axis}b${half}[${e}]*$${memory}[${at}]+@${axis}a${half}[${e}]*(${d});let y=$${memory}[${at}];`;
 let body='';
 if(kind==='acoustic')body=`
${columns} mirrorA(@builtin(global_invocation_id)g:vec3u){if(g.x>=X){return;}let b=g.y*STRIDE;let k=(g.x+4)*S+4;$P[k]=0;$px[k]=0;$pz[k]=0;for(var e=1u;e<5;e++){$P[k-e]=-$P[k+e];}}
${columns} mirrorB(@builtin(global_invocation_id)g:vec3u){if(g.x>=X){return;}let b=g.y*STRIDE;let k=(g.x+4)*S+4;for(var e=1u;e<5;e++){$vz[k-e]=$vz[k+e-1];}}
${grid}fn velocity(@builtin(global_invocation_id)g:vec3u){${start}$vx[k]=@xa1[i]*$vx[k]-@xb1[i]*@bx[k]*fw(&P+k,S);$vz[k]=@za1[j]*$vz[k]-@zb1[j]*@bz[k]*fw(&P+k,1);}
${grid}fn stress(@builtin(global_invocation_id)g:vec3u){${start}${own.fade===undefined?'let e=1.;let K=@K[k];':'let s=$fade[0]*@soft[k];let e=(1.-s)/(1.+s);let K=@K[k]/(1.+s);'}let m=@xa0[i]*e*$px[k]-@xb0[i]*K*bw(&vx+k,S);let o=@za0[j]*e*$pz[k]-@zb0[j]*K*bw(&vz+k,1);$px[k]=m;$pz[k]=o;$P[k]=m+o;}`;
 const slots=`let sx=slot(i,X,false);let sz=slot(j,Z,${free});let mx=sx*Z+j;let mz=i*W+sz;`;
 if(kind==='aniso'){
  const d=(name,s)=>`cd(&${name}+k,${s})`,turned=(c,name,s)=>`(${[.8,-.2,4/105,-1/280].map((w,n)=>`${f(w)}*(@${c}[k+${n+1}*${s}]*$${name}[k+${n+1}*${s}]-@${c}[k-${n+1}*${s}]*$${name}[k-${n+1}*${s}])`).join('+')})`;
  body=`
fn cd(o:u32,s:u32)->f32{return ${f(.8)}*(F[o+s]-F[o-s])+${f(-.2)}*(F[o+2*s]-F[o-2*s])+${f(4/105)}*(F[o+3*s]-F[o-3*s])+${f(-1/280)}*(F[o+4*s]-F[o-4*s]);}
${columns} mirrorA(@builtin(global_invocation_id)g:vec3u){if(g.x>=X){return;}let b=g.y*STRIDE;let k=(g.x+4)*S+4;$P[k]=0;$R[k]=0;for(var e=1u;e<5;e++){$P[k-e]=-$P[k+e];$R[k-e]=-$R[k+e];}}
${columns} mirrorB(@builtin(global_invocation_id)g:vec3u){if(g.x>=X){return;}let b=g.y*STRIDE;let k=(g.x+4)*S+4;for(var e=1u;e<5;e++){$U[k-e]=-$U[k+e];$W[k-e]=$W[k+e];}}
${grid}fn velocity(@builtin(global_invocation_id)g:vec3u){${start}${slots}let c=@C[k];let q=@Q[k];let px=${d('P','S')};let rz=${d('R',1)};
 var u=$U[k]-@B[k]*(c*px+q*${d('P',1)});var w=$W[k]-@B[k]*(c*rz-q*${d('R','S')});
 if(sx<NONE){${edge('e0','mx','x',0,'i','px')}u-=@B[k]*y;}if(sz<NONE){${edge('e1','mz','z',0,'j','rz')}w-=@B[k]*y;}$U[k]=u;$W[k]=w;}
${grid}fn stress(@builtin(global_invocation_id)g:vec3u){${start}${slots}let x=${turned('C','U','S')}+${turned('Q','U',1)};let v=${turned('C','W',1)}-${turned('Q','W','S')};let E=$E[k];let G=@G[k];${own.fade===undefined?'let K=@K[k];let n=1.;var p=$P[k];var r=$R[k];':'let s=$fade[0]*@soft[k];let q=1./(1.+s*E);let K=@K[k]*q;let n=1.+s*(E-G*G);var r=$R[k]-2.*s*G*q*$P[k];var p=(1.-s*E)*q*$P[k];'}
 p-=K*(E*x+G*v);r-=K*(G*x+n*v);
 if(sx<NONE){${edge('e2','mx','x',0,'i',d('U','S'))}p-=K*E*y;r-=K*G*y;}if(sz<NONE){${edge('e3','mz','z',0,'j',d('W',1))}p-=K*G*y;r-=K*n*y;}$P[k]=p;$R[k]=r;}`;
 }
 if(kind==='elastic'){
  const {tilt,lossy,point,rowsT,rowsW,rowsN,mirror}=q,general=tilt||lossy||point,at=free?'if(j<4){':'if(false){',v=[1225,-245,49,-5].map(w=>f(w/2048)),between=(name,o,s)=>'('+v.map((w,n)=>`${w}*($${name}[k+${o}*${s}+${n}*${s}]+$${name}[k+${o}*${s}-${n+1}*${s}])`).join('+')+')';
  // Half-node sums along z, with their mirrored rows below a free surface.
  const level=(name,into,forward)=>free?`if(j<4){$${into}[k]=${into}rows(b,z,j);}else{$${into}[k]=${between(name,forward?1:0,1)};}`:`$${into}[k]=${between(name,forward?1:0,1)};`;
  const strain=`let surfaceX=bw(&U+z,S);let added=t.change*$pushed[i];let top=added/@stiff[i]-@surface[i]*surfaceX;var ex=bw(&U+k,S);var ez=bw(&W+k,1);var eg=fw(&W+k,S);
 ${free?`if(j<4){eg+=nearN(b,z,j);ez=nearW(b,z,j);if(j==0){ez=${general?'top':'0.'};}if(j==1){ez-=${point?'(top-@across[i]*$EY[z])':'top'}/22.;}}else{eg+=fw(&U+k,1);}`:'eg+=fw(&U+k,1);'}`;
  const push=free?'if(j==0){B+=added;A+=@surface[i]*added;}':'';
  // Attenuation: r is the loss times the strain of this step. The stress s loses what its past brings.
  const relax=(s,r,name)=>[0,1,2].map(l=>`{let o=$${name(l)}[k];let v=${f(q.decay[l])}*o+${f(q.gain[l])}*${r};$${name(l)}[k]=v;${s}-=.5*(o+v);}`).join('');
  const recall=m=>'.5*('+[0,1,2].map(l=>`${f(1+q.decay[l])}*$${m}${l}[k]`).join('+')+')',keep=list=>list.map((s,n)=>relax(s,'r'+s.toLowerCase(),l=>'m'+(3*n+l))).join('');
  body=(point?near('nearD','D',rowsT)+near('nearV','V',rowsN):'')+near('nearT','T',rowsT)+near('nearB','B',rowsN)+near('nearN','U',rowsN)+near('nearW','W',rowsW)+(tilt&&free?near('Y2rows','Y1',mirror[0])+near('Q2rows','Q1',mirror[1])+(lossy?near('Y4rows','Y3',mirror[0])+near('Q4rows','Q3',mirror[1]):''):'')+`
${grid}fn velocity(@builtin(global_invocation_id)g:vec3u){${start}${slots}let ax=fw(&A+k,S);let tx=bw(&T+k,S);var tz=0.;var bz=0.;${at}tz=nearT(b,z,j);bz=nearB(b,z,j);}else{tz=bw(&T+k,1);bz=fw(&B+k,1);}
 let mu=@bx[k];let mw=@bz[k];var u=$U[k]+mu*(ax+tz);var w=$W[k]+mw*(tx+bz);
 if(sx<NONE){{${edge('e0','mx','x',1,'i','ax')}u=@xc1[i]*(u+mu*y);}{${edge('e1','mx','x',0,'i','tx')}w=@xc0[i]*(w+mw*y);}}
 if(sz<NONE){{${edge('e2','mz','z',0,'j','bw(&T+k,1)')}u=@zc0[j]*(u+mu*y);}{${edge('e3','mz','z',1,'j','fw(&B+k,1)')}w=@zc1[j]*(w+mw*y);}}$U[k]=u;$W[k]=w;}`+(general?`
${grid}fn strain(@builtin(global_invocation_id)g:vec3u){${start}${slots}${strain}
 if(sx<NONE){{${edge('e4','mx','x',0,'i','bw(&U+k,S)')}ex+=y;}{${edge('e5','mx','x',1,'i','fw(&W+k,S)')}eg+=y;}}
 if(sz<NONE){{${edge('e6','mz','z',0,'j','bw(&W+k,1)')}ez+=y;}{${edge('e7','mz','z',1,'j','fw(&U+k,1)')}eg+=y;}}$EX[k]=ex;$EZ[k]=ez;$EG[k]=eg;
 ${tilt?`$Y1[k]=@s55[k]*eg;var c=@k15[k]*ex+@k35[k]*ez;${free?'if(j==0){c+=added*@pull[i];}':''}$Q1[k]=c;`:''}${tilt&&lossy?'$Y3[k]=@t55[k]*eg;$Q3[k]=@j15[k]*ex+@j35[k]*ez;':''}}
${point?`
// Point source: the wave across the line and half of the fade, then the other half and the shear stresses across the line.
${grid}fn before(@builtin(global_invocation_id)g:vec3u){${start}$V[k]+=@push2[k]*($Q[k]+$Y[k]);$U[k]*=1.-$fade[0]*@mx2[k];$W[k]*=1.-$fade[0]*@mz2[k];}
${grid}fn after(@builtin(global_invocation_id)g:vec3u){${start}${slots}var x=fw(&V+k,S);var v=0.;${at}v=nearV(b,z,j);}else{v=fw(&V+k,1);}
 if(sx<NONE){${edge('e8','mx','x',1,'i','fw(&V+k,S)')}x+=y;}if(sz<NONE){${edge('e9','mz','z',1,'j','fw(&V+k,1)')}v+=y;}
 let p=$fade[0]*@mx2[k];let u=($U[k]${lossy?`+$fade[0]*${f(q.past)}*@bx[k]*${recall('mC')}`:''}-p*(x+$XO[k]))/(1.+p);$U[k]=u;$XO[k]=x;var C=$C[k]+@Kx[k]*(x+u);${lossy?`let rc=@Lx[k]*(x+u);${relax('C','rc',l=>'mC'+l)}`:''}$C[k]=C;
 let q=$fade[0]*@mz2[k];let w=($W[k]${lossy?`+$fade[0]*${f(q.past)}*@bz[k]*${recall('mD')}`:''}-q*(v+$ZO[k]))/(1.+q);$W[k]=w;$ZO[k]=v;var D=$D[k]+@Kz[k]*(v+w);${lossy?`let rd=@Lz[k]*(v+w);${relax('D','rd',l=>'mD'+l)}`:''}$D[k]=D;}`:''}
${tilt?`${grid}fn turn(@builtin(global_invocation_id)g:vec3u){${start}${level('Y1','Y2',false)}${point?'':level('Q1','Q2',true)}${lossy?level('Y3','Y4',false)+(point?'':level('Q3','Q4',true)):''}}`:''}
${tilt&&point?`// The strain across the line bends the shear stress once it is known.
${grid}fn lean(@builtin(global_invocation_id)g:vec3u){${start}${level('Q1','Q2',true)}${lossy?level('Q3','Q4',true):''}}
${grid}fn shear(@builtin(global_invocation_id)g:vec3u){${start}var T=@s55[k]*${between('Q2',1,'S')};${lossy?`let rt=@L55[k]*$EG[k]+@t55[k]*${between('Q4',1,'S')};${relax('T','rt',l=>'m'+(6+l))}`:''}$T[k]+=@xc1[i]*@zc1[j]*T;}`:''}
${grid}fn stress(@builtin(global_invocation_id)g:vec3u){${start}${point?slots:''}let ex=$EX[k];let ez=$EZ[k];let eg=$EG[k];var A=$A[k];var B=$B[k];var T=$T[k];let added=t.change*$pushed[i];${push}
 A+=@K11[k]*ex+@K13[k]*ez;B+=@K13[k]*ex+@K33[k]*ez;T+=@K55[k]*eg;${tilt?`let n=${between('Y2',0,'S')};A+=@k15[k]*n;B+=@k35[k]*n;${point?'':`T+=@s55[k]*${between('Q2',1,'S')};`}`:''}
 ${lossy?`var ra=@L11[k]*ex+@L13[k]*ez;var rb=@L13[k]*ex+@L33[k]*ez;var rt=@L55[k]*eg;${tilt?`let l=${between('Y4',0,'S')};ra+=@j15[k]*l;rb+=@j35[k]*l;${point?'':`rt+=@t55[k]*${between('Q4',1,'S')};`}`:''}
 ${point?'':keep(['A','B','T'])}`:''}
 let c=@xc0[i]*@zc0[j];${point?`${tilt?'var bend=@k25[k]*n;':'var bend=0.;'}${lossy?`${tilt?`bend-=${f(q.half)}*@j25[k]*l;`:''}bend-=${recall('mY')};`:''}var d=bw(&C+k,S);${at}d+=nearD(b,z,j);}else{d+=bw(&D+k,1);}
 if(sx<NONE){${edge('e10','mx','x',0,'i','bw(&C+k,S)')}d+=y;}if(sz<NONE){${edge('e11','mz','z',0,'j','bw(&D+k,1)')}d+=y;}
 let f=$fade[0]*@half2[k];let s=$Q[k]+$Y[k]+d;let v=($Y[k]+@k12[k]*ex+@k13[k]*ez+bend-@s22[k]*f*s)/(1.+@s22[k]*f);let e=-f*(s+v);$EY[k]=e;$Y[k]=c*v;A+=@s12[k]*e;B+=@${tilt?'s13':'K13'}[k]*e;$Q[k]=d;${tilt?'$Q1[k]+=@k25[k]*e;':''}${lossy?`ra+=@l12[k]*e;rb+=@l23[k]*e;let ry=@l12[k]*ex+@l23[k]*ez+@l22[k]*e${tilt?'+@j25[k]*l':''};var idle=0.;${relax('idle','ry',l=>'mY'+l)}${tilt?'$Q3[k]+=@j25[k]*e;':''}${keep(tilt?['A','B']:['A','B','T'])}`:''}`:''}$A[k]=c*A;$B[k]=c*B;$T[k]=@xc1[i]*@zc1[j]*T;}`:`
${grid}fn stress(@builtin(global_invocation_id)g:vec3u){${start}${slots}${strain}var A=$A[k];var B=$B[k];var T=$T[k];${push}A+=@K11[k]*ex+@K13[k]*ez;B+=@K13[k]*ex+@K33[k]*ez;T+=@K55[k]*eg;
 if(sx<NONE){{${edge('e4','mx','x',0,'i','bw(&U+k,S)')}A=@xc0[i]*(A+@K11[k]*y);B=@xc0[i]*(B+@K13[k]*y);}{${edge('e5','mx','x',1,'i','fw(&W+k,S)')}T=@xc1[i]*(T+@K55[k]*y);}}
 if(sz<NONE){{${edge('e6','mz','z',0,'j','bw(&W+k,1)')}A=@zc0[j]*(A+@K13[k]*y);B=@zc0[j]*(B+@K33[k]*y);}{${edge('e7','mz','z',1,'j','fw(&U+k,1)')}T=@zc1[j]*(T+@K55[k]*y);}}$A[k]=A;$B[k]=B;$T[k]=T;}`)+`
// Kinetic energy of every third node: first by column, then summed.
@compute @workgroup_size(16)fn energyA(@builtin(global_invocation_id)g:vec3u){let i=g.x*3;if(i>=X){return;}let b=g.y*STRIDE;var e=0.;for(var j=i%3;j<Z;j+=3){let k=(i+4)*S+4+j;if(@bx[k]!=0){e+=$U[k]*$U[k]/@bx[k]+$W[k]*$W[k]/@bz[k];}}en[g.y*X+g.x]=e;}
@compute @workgroup_size(1)fn energyB(@builtin(global_invocation_id)g:vec3u){var e=0.;for(var i=0u;i*3<X;i++){e+=en[g.x*X+i];}en[SHOTS*X+t.look*SHOTS+g.x]=e;}`;
 }
 const feed=kind==='acoustic'?`F[s.x+${own.P}u]+=v;F[s.x+${own.px}u]+=.5*v;F[s.x+${own.pz}u]+=.5*v;`:'F[s.x]+=v;';
 const picture={acoustic:'$P[k]',aniso:'$R[k]',elastic:`($W[k]+$W[k-1])*${f(.5/(q.r||1))}`}[kind];
 return (`struct T{amp:f32,frac:f32,change:f32,sample:u32,frame:u32,look:u32,plain:u32,moving:u32,sources:u32,p0:u32,p1:u32,p2:u32};
@group(0)@binding(0)var<storage,read_write>F:array<f32>;@group(0)@binding(1)var<storage,read>taps:array<vec2u>;@group(0)@binding(2)var<storage,read>rows:array<vec4u>;@group(0)@binding(3)var<storage,read_write>tr:array<f32>;
@group(0)@binding(4)var<storage,read_write>movie:array<f32>;@group(0)@binding(5)var<storage,read>src:array<vec4u>;@group(0)@binding(6)var<storage,read>series:array<f32>;@group(0)@binding(7)var<storage,read_write>en:array<f32>;@group(1)@binding(0)var<uniform>t:T;
const X=${X}u;const Z=${Z}u;const S=${S}u;const L=${L}u;const W=${q.wide}u;const NONE=1000000u;const STRIDE=${stride}u;const SHOTS=${q.shots}u;
fn fw(o:u32,s:u32)->f32{return ${order[0]}*(F[o+s]-F[o])+${order[1]}*(F[o+2*s]-F[o-s])+${order[2]}*(F[o+3*s]-F[o-2*s])+${order[3]}*(F[o+4*s]-F[o-3*s]);}
fn bw(o:u32,s:u32)->f32{return ${order[0]}*(F[o]-F[o-s])+${order[1]}*(F[o+s]-F[o-2*s])+${order[2]}*(F[o+2*s]-F[o-3*s])+${order[3]}*(F[o+3*s]-F[o-4*s]);}
// Place inside the absorbing strips of an axis with n nodes, the first strip only without a free surface.
fn slot(q:u32,n:u32,open:bool)->u32{if(q<L){return select(q,NONE,open);}if(q>=n-${q.wide}u+L){return q+${q.wide}u-n;}return NONE;}
fn pick(r:vec4u)->f32{var v=0.;for(var q=r.x;q<r.x+r.y;q++){v+=bitcast<f32>(taps[q].y)*F[taps[q].x];}return v;}
${columns} readA(@builtin(global_invocation_id)g:vec3u){let q=g.x+g.y*4194240;if(q>=t.plain){return;}let r=rows[q];tr[r.z+t.sample]=pick(r);}
${columns} readB(@builtin(global_invocation_id)g:vec3u){let q=g.x+g.y*4194240;if(q>=t.moving){return;}let r=rows[t.plain+q];tr[r.z+t.sample]=.5*pick(r);}
${columns} readC(@builtin(global_invocation_id)g:vec3u){let q=g.x+g.y*4194240;if(q>=t.moving){return;}let r=rows[t.plain+q];tr[r.z+t.sample]+=.5*pick(r);}
${columns} source(@builtin(global_invocation_id)g:vec3u){let q=g.x+g.y*4194240;if(q>=t.sources){return;}let s=src[q];let v=bitcast<f32>(s.y)*t.amp;${feed}}
// Traces played backwards, between their samples.
${columns} inject(@builtin(global_invocation_id)g:vec3u){let q=g.x+g.y*4194240;if(q>=t.sources){return;}let s=src[q];let o=s.z+t.sample;let u=t.frac;let a=series[o-1];let b=series[o];let c=series[o+1];let d=series[o+2];
 let v=bitcast<f32>(s.y)*(b+.5*u*(c-a+u*(2*a-5*b+4*c-d+u*(3*(b-c)+d-a))));${feed}}
${grid}fn film(@builtin(global_invocation_id)g:vec3u){if(g.x>=${q.mz}u||g.y>=${q.mx}u){return;}let k=(g.y*${q.step}u+${q.n+4}u)*S+4+g.x*${q.step}u+${q.top}u;${q.blend?`var v=0.;for(var s=0u;s<${q.blend}u;s++){let b=s*STRIDE;v+=en[${q.weights}u+s]*${picture};}`:`let b=0u;let v=${picture};`}movie[t.frame*${q.mx*q.mz}u+g.y*${q.mz}u+g.x]=v;}
`+body).replace(/\$(\w+)\[/g,(_,k)=>{if(!(k in own))throw Error('No array '+k);return 'F[b+'+own[k]+'u+'}).replace(/&(?!&)(\w+)\b/g,(_,k)=>{if(!(k in own))throw Error('No array '+k);return 'b+'+own[k]+'u'}).replace(/@(?!compute|workgroup|builtin|group|binding)(\w+)\[/g,(_,k)=>{if(!(k in shared))throw Error('No array '+k);return 'F['+shared[k]+'u+'});
}
/* Runs shots that share a plan. kind: acoustic, aniso or elastic. solve(shot, receivers, extra) calls the CPU solver with prepare.
   shots: [{shot, receivers, frames, …}]. Returns the results of the CPU solver, one per shot. */
async function waveGPURun(kind,p,solve,shots,progress=()=>{},check=()=>{}){
 const gpu=await waveGPUOpen(),out=Array(shots.length),first=solve(shots[0]),{N}=first,own=first.own.reduce((a,[k,n])=>a+Math.ceil(n/4)*4,0),fixed=Object.values(first.shared).reduce((a,v)=>a+v.length+4,0),room=Math.floor((gpu.most/4-fixed)/own);
 if(room<1)throw Error('This grid is too large for the GPU');
 const size=Math.max(1,Math.min(waveGPULimits.shots,room,Math.floor(waveGPULimits.cells/N)));let bytes=0;
 for(let from=0;from<shots.length;from+=size){
  const part=shots.slice(from,from+size),r=await waveGPUBatch(gpu,kind,p,part,part.map((s,i)=>from+i?solve(s,kind==='aniso'?null:first):first),f=>progress((from+f*part.length)/shots.length),check);r.results.forEach((q,i)=>out[from+i]=q);bytes=Math.max(bytes,r.bytes);
 }
 // An elastic shot whose energy grew runs again with firmer edges, like on the CPU.
 for(let firm=1;firm<3;firm++){const again=out.flatMap((q,i)=>q.grew?[i]:[]);if(!again.length)break;
  // The filter that such runs of a point source need is part of the CPU solver only.
  if(p.point)throw Error('This rough rock needs a filter that only the CPU engine has.');const r=await waveGPURun(kind,p,s=>solve({...s,firm}),again.map(i=>({...shots[i],firm})),()=>{},check);if(firm===2&&r.results.some(q=>q.grew))throw Error('The wavefield became unstable. Raise the slowest velocity or reduce contrasts.');again.forEach((i,n)=>out[i]={...r.results[n],firm})}
 return {results:out,bytes};
}
async function waveGPUBatch(gpu,kind,p,shots,made,progress,check){
 const {device}=gpu,a=made[0],{X,Z,S,N,nt,lead}=a,{ns,every,dt,freq,nx,nz}=p,B=GPUBufferUsage,all=[],count=shots.length,inject=!!a.series;
 let place=0;const reserve=n=>{const at=place;place+=Math.ceil(n/4)*4;return at},own=Object.fromEntries(a.own.map(([k,n])=>[k,reserve(n)])),stride=place,shared={};place=stride*count;for(const [k,v] of Object.entries(a.shared))shared[k]=reserve(v.length);
 const bits=new Float32Array(1),word=new Uint32Array(bits.buffer),pack=v=>(bits[0]=v,word[0]);
 // Receivers: a row of taps per trace. Rows of stress come first, then those of velocity, which average two steps.
 const taps=[],plain=[],moving=[],starts=[];let traces=0;
 made.forEach((m,s)=>{starts.push(traces);const n=m.points[0].length;m.points.forEach((list,c)=>list.forEach((row,i)=>{const start=taps.length/2;for(const [name,k,w] of row)taps.push(s*stride+own[name]+k,pack(w));(c?moving:plain).push(start,row.length,traces+(c*n+i)*ns,0)}));traces+=m.points.length*n*ns});
 // Sources: place, gain and start of the series. Acoustic ones name a node once, and the shader feeds pressure and its two parts.
 const flat=kind==='acoustic',merged=new Map();if(!flat)made.forEach((m,s)=>{for(const [name,k,g] of m.source){const at=s*stride+own[name]+k;merged.set(at,(merged.get(at)||0)+g)}});
 const active=flat?made.reduce((q,m)=>q+m.source.length,0):merged.size,src=new Uint32Array(Math.max(4,active*4));let n=0;if(flat)made.forEach((m,s)=>{for(const [k,g,o] of m.source){src[n]=s*stride+k;src[n+1]=pack(g);src[n+2]=o||0;n+=4}});else for(const [k,g] of merged){src[n]=k;src[n+1]=pack(g);n+=4}
 const gap=a.gap,frames=gap?Math.min(shots[0].frames+1,Math.floor((ns-1)/gap)+1):0,watch=a.watch||0,looks=watch?Math.floor(nt/watch)+1:0;
 // Runs with a weight add up in the film.
 const blend=shots[0].weight?shots.filter(s=>s.frames).length:0;
 const code=waveGPUCode(kind,{...a,blend,weights:(looks+X)*count,shared,own,stride,shots:count}),names=['readA','source',...(inject?['inject']:[]),...(frames?['film']:[]),'velocity','stress',...(kind!=='elastic'&&p.free?['mirrorA','mirrorB']:[]),...(kind==='elastic'?['readB','readC','energyA','energyB',...(p.tilt||p.lossy||p.point?['strain']:[]),...(p.point?['before','after']:[]),...(p.tilt?['turn',...(p.point?['lean','shear']:[])]:[])]:[])];
 device.pushErrorScope('validation');device.pushErrorScope('out-of-memory');let result;
 try{
  let stages=gpu.compiled.get(names+code);
  if(!stages){const module=device.createShaderModule({code}),layout=device.createPipelineLayout({bindGroupLayouts:[gpu.layout,gpu.step]});stages=Object.fromEntries(await Promise.all(names.map(async name=>[name,await device.createComputePipelineAsync({layout,compute:{module,entryPoint:name}})])));if(gpu.compiled.size>12)gpu.compiled.clear();gpu.compiled.set(names+code,stages)}
  const make=(size,usage=B.STORAGE|B.COPY_DST|B.COPY_SRC)=>{const b=device.createBuffer({size:Math.max(16,Math.ceil(size/4)*4),usage});all.push(b);return b},put=(b,v,at=0)=>{for(let o=0;o<v.byteLength;o+=67108864)device.queue.writeBuffer(b,at+o,v.buffer,v.byteOffset+o,Math.min(67108864,v.byteLength-o))},filled=v=>{const b=make(v.byteLength);put(b,v);return b};
  if(Math.max(place,traces)*4>gpu.most)throw Error('This grid is too large for the GPU');
  const F=make(place*4),tr=make(traces*4),movie=make(frames*a.mx*a.mz*4),en=make((looks+X)*count*4+(blend?count*4:0)),buffers=[F,filled(Uint32Array.from(taps)),filled(Uint32Array.from([...plain,...moving])),tr,movie,filled(src),filled(a.series||new Float32Array(4)),en],steps=make(65536,B.UNIFORM|B.COPY_DST);
  if(blend)put(en,Float32Array.from(shots,s=>s.weight),(looks+X)*count*4);
  for(const [k,v] of Object.entries(a.shared))put(F,v,shared[k]*4);made.forEach((m,s)=>{for(const [k,v] of Object.entries(m.start||{}))put(F,v,(s*stride+own[k])*4)});
  const group=device.createBindGroup({layout:gpu.layout,entries:buffers.map((buffer,binding)=>({binding,resource:{buffer}}))}),stepGroup=device.createBindGroup({layout:gpu.step,entries:[{binding:0,resource:{buffer:steps,size:48}}]});
  const data=new ArrayBuffer(65536),ints=new Uint32Array(data),floats=new Float32Array(data),line=n=>[Math.min(65535,Math.ceil(n/64)),Math.ceil(n/4194240)],whole=[Math.ceil(Z/16),Math.ceil(X/8),count],cols=[Math.ceil(X/64),count],np=plain.length/4,nm=moving.length/4,elastic=kind==='elastic',film=[Math.ceil(a.mz/16),Math.ceil(a.mx/8)];
  let block=Math.min(8,waveGPULimits.steps),waiting=null,last=performance.now(),load=0;
  for(let t=0;t<=nt;){
   const c=device.createCommandEncoder(),pass=c.beginComputePass(),many=Math.min(block,nt+1-t);pass.setBindGroup(0,group);
   for(let q=0;q<many;q++,t++){
    const s=t-lead,read=!inject&&s>=0&&s%every===0,j=read?s/every:0,shown=read&&frames&&j%gap===0&&j/gap<frames,e=q*64,run=(name,size)=>{pass.setPipeline(stages[name]);pass.dispatchWorkgroups(...size)};let amp=a.pulse(t),frac=0,sample=j;
    if(inject){const s=ns-1-(t+.5)/every,j=Math.floor(s);amp=j>=1&&j+2<ns?1:0;sample=Math.max(0,j);frac=s-j}
    let change=0;if(a.push&&t<nt){const v=a.push(t);change=v-load;load=v}
    const looking=watch&&t>2*lead&&t%watch===0;floats.set([amp,frac,change],e);ints.set([sample,shown?j/gap:0,looking?t/watch:0,np,nm,active],e+3);pass.setBindGroup(1,stepGroup,[q*256]);
    if(shown)run('film',film);if(read){run('readA',line(np));if(elastic)run('readB',line(nm))}
    if(t===nt&&!elastic)continue;
    if(!elastic&&p.free)run('mirrorA',cols);if(p.point&&elastic)run('before',whole);run('velocity',whole);
    if(elastic){if(a.force&&amp&&active)run('source',line(active));if(p.point)run('after',whole);if(read)run('readC',line(nm));if(looking){run('energyA',[Math.ceil(X/48),count]);run('energyB',[count])}if(t===nt)continue;if(p.tilt||p.lossy||p.point)run('strain',whole);if(p.tilt)run('turn',whole)}
    else if(p.free)run('mirrorB',cols);
    run('stress',whole);if(elastic&&p.tilt&&p.point){run('lean',whole);run('shear',whole)}if(amp&&!a.force&&active)run(inject?'inject':'source',line(active));
   }
   pass.end();device.queue.writeBuffer(steps,0,data,0,many*256);device.queue.submit([c.finish()]);
   const done=device.queue.onSubmittedWorkDone();if(waiting)await waiting;waiting=done;check();if(gpu.lost)throw Error(gpu.lost);progress(Math.min(1,t/nt));
   // Batches of about 60 ms, two in flight, keep the browser responsive.
   const now=performance.now(),spent=Math.max(1,now-last);last=now;block=Math.max(1,Math.min(waveGPULimits.steps,Math.round(block*Math.max(.5,Math.min(2,60/spent)))));
  }
  await waiting;check();
  const fetch=async(b,from,length)=>{const read=make(length*4,B.MAP_READ|B.COPY_DST),c=device.createCommandEncoder();c.copyBufferToBuffer(b,from*4,read,0,length*4);device.queue.submit([c.finish()]);await read.mapAsync(GPUMapMode.READ);const v=new Float32Array(read.getMappedRange().slice(0));read.unmap();return v};
  if(inject){const P=await fetch(F,own.P,N),image=new Float32Array(nx*nz);for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){const v=P[(i+a.n+4)*S+j+a.top+4];if(!Number.isFinite(v))throw Error('Wavefield became non-finite.');image[i*nz+j]=v}result=[{image}]}
  else{
   const data=await fetch(tr,0,traces),pictures=frames?await fetch(movie,0,frames*a.mx*a.mz):null,energy=looks?await fetch(en,X*count,looks*count):null;
   result=made.map((m,s)=>{
    const grew=energy?m.watchEnergy(t=>energy[t/watch*count+s]):false,own=data.slice(starts[s],s+1<count?starts[s+1]:traces),film=[];if(grew)return {grew};
    waveTimeCorrection(own,ns,p.sample,dt,freq*4);for(const v of own)if(!Number.isFinite(v))throw Error('Wavefield became non-finite.');
    if(!s)for(let q=0;q<frames;q++)film.push({time:q*gap*p.sample,data:pictures.slice(q*a.mx*a.mz,(q+1)*a.mx*a.mz)});
    return {traces:own,movie:film,mx:a.mx,mz:a.mz,step:a.step,gpu:true,...(elastic?{firm:shots[s].firm||0}:{})};
   });
  }
 }finally{const oom=await device.popErrorScope(),bad=await device.popErrorScope(),bytes=all.reduce((s,b)=>s+b.size,0);for(const b of all)b.destroy();if(oom||bad)throw Error(oom?'The GPU ran out of memory':bad.message);if(result)result.bytes=bytes}
 return {results:result,bytes:result.bytes};
}
