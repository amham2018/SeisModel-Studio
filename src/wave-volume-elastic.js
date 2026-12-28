// 3D elastic waves on the GPU: isotropic and VTI solids and water, velocity and stress on the standard staggered grid,
// eighth order in space and second in time, with the free surface, layer averages and absorbing edges of the 2D elastic engine.
const volumeElasticLimits={cells:4e7,work:4e12,edge:14,fields:['c11','c13','c33','c66','c55','rho','rhoz']};
// Long-wave equivalent of horizontal layers (Backus, 1962). rows: [vp, vs, density in kg/m³], and for VTI rock also epsilon, delta and gamma.
// Returns c11, c13, c33, c66, c55 and density.
function volumeElasticAverage(rows){
 if(rows.some(r=>r[3]||r[4]||r[5]))return volumeElasticLayers(rows);
 const n=rows.length;let a=0,b=0,c=0,d=0,e=0,m=0;
 for(const [vp,vs,r] of rows){if(!(vp>0&&r>0&&vs>=0&&vp*vp>4/3*vs*vs))throw Error('Vs is not physical for elastic waves (Vp '+Math.round(vp)+', Vs '+Math.round(vs)+' m/s).');const M=r*vp*vp,u=r*vs*vs,l=M-2*u;a+=4*u*(l+u)/M;b+=l/M;c+=1/M;d+=u;e+=u?1/u:Infinity;m+=r}
 const c33=n/c,c13=b/n*c33;return [a/n+c13*c13/c33,c13,c33,d/n,n/e,m/n];
}
function volumeElasticLayers(rows){
 const n=rows.length;let a=0,b=0,c=0,d=0,e=0,m=0;
 for(const [vp,vs,r,eps=0,delta=0,gamma=0] of rows){
  const M=r*vp*vp,u=r*vs*vs,A=M*(1+2*eps),h=u*(1+2*gamma),q=(M-u)*(M*(1+2*delta)-u),F=Math.sqrt(q)-u;
  if(!(vp>0&&r>0&&vs>=0&&vp*vp>4/3*vs*vs&&q>=0&&h>=0&&(A-h)*M-F*F>-1e-6*M*M))throw Error('The anisotropy is not physical for elastic waves (Vp '+Math.round(vp)+', Vs '+Math.round(vs)+' m/s, epsilon '+Number(eps.toFixed(3))+', delta '+Number(delta.toFixed(3))+', gamma '+Number(gamma.toFixed(3))+').');
  a+=A-F*F/M;b+=F/M;c+=1/M;d+=h;e+=u?1/u:Infinity;m+=r;
 }
 const c33=n/c,c13=b/n*c33;return [a/n+c13*c13/c33,c13,c33,d/n,n/e,m/n];
}
// Rock with attenuation. row also holds Qp and Qs, 0 for none, and velocities at the peak frequency. Returns the stiffer rock before any
// relaxation, and the shares of its stiffness that relax, for P and for shear. Every pure strain keeps a loss of 0 or more.
function volumeElasticLoss([vp,vs,rho,eps=0,delta=0,gamma=0,qp=0,qs=0],relaxation){
 if(!qp&&!qs)return [[vp,vs,rho,eps,delta,gamma],0,0];
 const [fp,tp0]=relaxation.factor(qp),[fs,ts0]=relaxation.factor(vs?qs:0),tp=tp0/fp,M=rho*vp*vp,u=rho*vs*vs,F=Math.sqrt((M-u)*(M*(1+2*delta)-u))-u,a=fp*M,b=fs*u,A=a*(1+2*eps),h=b*(1+2*gamma),c=fp*(F+2*u)-2*b;let ts=ts0/fs;
 for(let n=0;n<200&&ts>tp&&(tp*A-ts*h)*tp*a<(tp*(c+2*b)-2*ts*b)**2;n++)ts=Math.max(tp,.98*ts);
 return [[vp*Math.sqrt(fp),vs*Math.sqrt(fs),rho,eps,((c+b)**2-(a-b)**2)/(2*a*(a-b)),gamma],tp,ts];
}
// Fills one column of the arrays. at(z) gives [vp, vs, density], for VTI rock also epsilon, delta and gamma, and with relaxation Qp and Qs.
// c55 and rhoz belong half a cell below the node.
function volumeElasticColumn(m,o,nz,hz,at,parts=4,relaxation=null){
 const all=[],key=[];for(let q=0;q<parts*nz+parts;q++){const r=at(Math.max(0,(q+.5-parts/2)/parts*hz));all.push(r);key.push(q&&r.every((v,i)=>v===all[q-1][i]))}
 const loss=relaxation&&[];if(loss)all.forEach((r,q)=>{loss.push(key[q]?loss[q-1]:volumeElasticLoss(r,relaxation));all[q]=loss[q][0]});
 const mean=from=>volumeElasticAverage(key.slice(from+1,from+parts).every(Boolean)?[all[from]]:all.slice(from,from+parts));
 for(let k=0;k<nz;k++,o++){const a=mean(k*parts),b=mean(k*parts+parts/2);m.c11[o]=a[0];m.c13[o]=a[1];m.c33[o]=a[2];m.c66[o]=a[3];m.rho[o]=a[5];m.c55[o]=b[4];m.rhoz[o]=b[5];
  // Layers inside a cell share their loss by compliance.
  if(loss){let p=0,q=0,s=0,t=0;for(const [[vp,vs,r],tp,ts] of loss.slice(k*parts,(k+1)*parts)){const a=1/(r*vp*vp);p+=a;q+=a*tp;if(vs){const b=1/(r*vs*vs);s+=b;t+=b*ts}}m.tp[o]=q/p;m.ts[o]=s?t/s:0}}
}
const volumeElasticModel=(size,lossy=false)=>Object.fromEntries([...volumeElasticLimits.fields,...(lossy?['tp','ts']:[])].map(k=>[k,new Float32Array(size)]));

const volumeElasticShader=(()=>{
 const c8=[5/7168,-49/5120,245/3072,-1225/1024,1225/1024,-245/3072,49/5120,-5/7168],c6=[-3/640,25/384,-75/64,75/64,-25/384,3/640],c4=[1/24,-9/8,9/8,-1/24];
 // Vertical differences for the four rows below a free surface. Weights start at the first sample.
 const rows={shear:[[35/8,-35/24,21/40,-5/56],[-31/24,29/24,-3/40,1/168],c4,c6],up:[[0],[-577/528,201/176,-9/176,1/528],c4,c6],node:[[-11/12,17/24,3/8,-5/24,1/24],c4,c6,c8]};
 const table=Object.entries(rows).map(([n,r])=>'const '+n+'Rows=array<vec4f,8>('+r.map(w=>[0,4].map(o=>'vec4f('+[0,1,2,3].map(q=>(w[o+q]||0).toPrecision(9)).join(',')+')').join(',')).join(',')+');').join('\n');
 const ahead=(f,o,s)=>`dot(C,vec4f(${f}[${o}+${s}]-${f}[${o}],${f}[${o}+2*${s}]-${f}[${o}-${s}],${f}[${o}+3*${s}]-${f}[${o}-2*${s}],${f}[${o}+4*${s}]-${f}[${o}-3*${s}]))`;
 const back=(f,o,s)=>`dot(C,vec4f(${f}[${o}]-${f}[${o}-${s}],${f}[${o}+${s}]-${f}[${o}-2*${s}],${f}[${o}+2*${s}]-${f}[${o}-3*${s}],${f}[${o}+3*${s}]-${f}[${o}-4*${s}]))`;
 const down=(f,z,w)=>`(dot(${w}Rows[2*k],vec4f(${[0,1,2,3].map(q=>`${f}[${z}+${q}]`).join(',')}))+dot(${w}Rows[2*k+1],vec4f(${[4,5,6,7].map(q=>`${f}[${z}+${q}]`).join(',')})))`;
 // Fields share buffers: velocities in V, normal stresses in D, shear stresses xy, xz and yz in H.
 const at=(n,o='o')=>n?`${n}*u.N+${o}`:o,x='u.S',y='u.R',z='1u';
 // Memory of the absorbing edges for difference v along an axis. half: difference lives half a node on. n: which of the three.
 const absorb=(axis,v,half,n)=>{const q={x:'qx',y:'qy',z:'qz'}[axis],e={x:'i',y:'u.ey+j',z:'u.ez+k'}[axis],c={x:'u.X',y:'u.Y',z:'u.Z'}[axis],b=half?2:0;return `{let q=${n}*u.M+${q};let m=e[${e}+${b+1}*${c}]*mem[q]+e[${e}+${b}*${c}]*${v};mem[q]=m;${v}+=m;}`};
 const edges=(X,Y,Z)=>`if(a!=NONE){let qx=(a*u.Y+j)*u.Z+k;${X.join('')}}if(b!=NONE){let qy=w*u.Y*u.Z+(i*w+b)*u.Z+k;${Y.join('')}}if(c!=NONE){let qz=w*(u.Y+u.X)*u.Z+(i*u.Y+j)*w+c;${Z.join('')}}`;
 const start=`let i=t.a.x+g.z;let j=t.a.y+g.y;let k=t.a.z+g.x;if(i>=t.b.x||j>=t.b.y||k>=t.b.z){return;}
 let o=at(i,j,k);let near=u.free==1&&k<4;let w=2*u.E+1;let a=slot(i,u.X);let b=slot(j,u.Y);let c=slotZ(k);`;
 return `
struct U{X:u32,Y:u32,Z:u32,E:u32,S:u32,R:u32,free:u32,ns:u32,nx:u32,ny:u32,nz:u32,top:u32,sources:u32,receivers:u32,N:u32,M:u32,thin:vec4u,wide:vec4u,cut:vec4u,push:u32,ey:u32,ez:u32,sum:u32,g:vec4f,taps:vec4i,weights:vec4f};
struct T{a:vec4u,b:vec4u,amp:f32,frac:f32,now:f32,time:f32};
@group(0)@binding(0)var<uniform>u:U;
@group(0)@binding(1)var<storage,read_write>V:array<f32>;
@group(0)@binding(2)var<storage,read_write>D:array<f32>;
@group(0)@binding(3)var<storage,read_write>H:array<f32>;
@group(0)@binding(4)var<storage,read>A:array<f32>;
@group(0)@binding(5)var<storage,read>B:array<f32>;
@group(0)@binding(6)var<storage,read_write>mem:array<f32>;
@group(0)@binding(7)var<storage,read>e:array<f32>;
@group(0)@binding(8)var<storage,read>src:array<vec2u>;
@group(0)@binding(9)var<storage,read>rec:array<vec2u>;
@group(0)@binding(10)var<storage,read_write>tr:array<f32>;
@group(0)@binding(11)var<storage,read_write>movie:array<f32>;
@group(0)@binding(12)var<storage,read_write>sums:array<f32>;
@group(1)@binding(0)var<uniform>t:T;
const C=vec4f(1225./1024.,-245./3072.,49./5120.,-5./7168.);
const NONE=0xffffffffu;
${table}
fn at(i:u32,j:u32,k:u32)->u32{return (i+4)*u.S+(j+4)*u.R+k+4;}
fn slot(q:u32,n:u32)->u32{if(q<u.E){return q;}if(q+u.E+1>=n){return 2*u.E+1+q-n;}return NONE;}
fn slotZ(k:u32)->u32{if(u.free==1&&k<u.E){return NONE;}return slot(k,u.Z);}
@compute @workgroup_size(16,4,4)fn velocity(@builtin(global_invocation_id)g:vec3u){
 ${start}
 var xx=${ahead('D','o',x)};var xy=${back('H','o',y)};var yx=${back('H','o',x)};var yy=${ahead('D','('+at('u32(1)')+')',y)};var zx=${back('H','('+at('u32(1)')+')',x)};var zy=${back('H','('+at('u32(2)')+')',y)};
 var xz:f32;var yz:f32;var zz:f32;
 if(near){let s=o-k;xz=${down('H','u.N+s','shear')};yz=${down('H','2*u.N+s','shear')};zz=${down('D','2*u.N+s','node')};}
 else{xz=${back('H','(u.N+o)',z)};yz=${back('H','(2*u.N+o)',z)};zz=${ahead('D','(2*u.N+o)',z)};}
 ${edges([absorb('x','xx',1,0),absorb('x','yx',0,1),absorb('x','zx',0,2)],[absorb('y','xy',0,0),absorb('y','yy',1,1),absorb('y','zy',0,2)],[absorb('z','xz',0,0),absorb('z','yz',0,1),absorb('z','zz',1,2)])}
 let d=B[u.N+o];V[o]+=2*u.g.w/(d+B[u.N+o+u.S])*(xx*u.g.x+xy*u.g.y+xz*u.g.z);V[u.N+o]+=2*u.g.w/(d+B[u.N+o+u.R])*(yx*u.g.x+yy*u.g.y+yz*u.g.z);V[2*u.N+o]+=u.g.w/B[2*u.N+o]*(zx*u.g.x+zy*u.g.y+zz*u.g.z);
}
// Shear stiffness between nodes. It vanishes wherever the cell touches water.
fn two(a:f32,b:f32)->f32{if(a>0&&b>0){return 2/(1/a+1/b);}return 0;}
@compute @workgroup_size(16,4,4)fn stress(@builtin(global_invocation_id)g:vec3u){
 ${start}
 var xx=${back('V','o',x)};var yy=${back('V','(u.N+o)',y)};var yx=${ahead('V','(u.N+o)',x)};var xy=${ahead('V','o',y)};var zx=${ahead('V','(2*u.N+o)',x)};var zy=${ahead('V','(2*u.N+o)',y)};
 var xz:f32;var yz:f32;var zz:f32;var a33=A[2*u.N+o];var a13=A[u.N+o];var a11=A[o];let f=o-k;let loaded=u.push!=NONE&&f==u.push;
 if(near){xz=${down('V','f','node')};yz=${down('V','(u.N+f)','node')};zz=0;
  if(k>0){zz=${down('V','(2*u.N+f)','up')};}
  if(k==1){let sx=${back('V','f',x)};let sy=${back('V','(u.N+f)',y)};var top=-(A[u.N+f]*(sx*u.g.x+sy*u.g.y));if(loaded){top+=t.now/u.g.w;}zz-=top/A[2*u.N+f]/(22*u.g.z);}
 }else{xz=${ahead('V','o',z)};yz=${ahead('V','(u.N+o)',z)};zz=${back('V','(2*u.N+o)',z)};}
 ${edges([absorb('x','xx',0,3),absorb('x','yx',1,4),absorb('x','zx',1,5)],[absorb('y','yy',0,3),absorb('y','xy',1,4),absorb('y','zy',1,5)],[absorb('z','zz',0,3),absorb('z','xz',1,4),absorb('z','yz',1,5)])}
 xx*=u.g.x;yy*=u.g.y;zz*=u.g.z;let c66=A[3*u.N+o];var a12=a11-2*c66;
 // Zero vertical stress on the surface fixes the vertical strain there.
 if(near&&k==0){let r=a13/a33;a11-=a13*r;a12-=a13*r;a13=0;a33=0;zz=0;if(loaded){D[o]+=r*t.now;D[u.N+o]+=r*t.now;D[2*u.N+o]+=t.now;}}
 let dx=e[4*u.X+i];let dy=e[u.ey+4*u.Y+j];let dz=e[u.ez+4*u.Z+k];let hx=e[5*u.X+i];let hy=e[u.ey+5*u.Y+j];let hz=e[u.ez+5*u.Z+k];let n=dx*dy*dz;
 D[o]=n*(D[o]+u.g.w*(a11*xx+a12*yy+a13*zz));D[u.N+o]=n*(D[u.N+o]+u.g.w*(a12*xx+a11*yy+a13*zz));D[2*u.N+o]=n*(D[2*u.N+o]+u.g.w*(a13*(xx+yy)+a33*zz));
 let m=3*u.N+o;H[o]=hx*hy*dz*(H[o]+u.g.w*two(two(A[m],A[m+u.S]),two(A[m+u.R],A[m+u.S+u.R]))*(yx*u.g.x+xy*u.g.y));
 H[u.N+o]=hx*dy*hz*(H[u.N+o]+u.g.w*two(B[o],B[o+u.S])*(zx*u.g.x+xz*u.g.z));H[2*u.N+o]=dx*hy*hz*(H[2*u.N+o]+u.g.w*two(B[o],B[o+u.R])*(zy*u.g.y+yz*u.g.z));
}
@compute @workgroup_size(1)fn blast(@builtin(global_invocation_id)g:vec3u){let v=bitcast<f32>(src[0].y)*t.amp;for(var q=0u;q<3;q++){D[q*u.N+src[0].x]+=v;}}
@compute @workgroup_size(1)fn force(@builtin(global_invocation_id)g:vec3u){for(var q=0u;q<u.sources;q++){V[2*u.N+src[q].x]+=bitcast<f32>(src[q].y)*t.amp;}}
// Pressure, vertical (positive down), X and Y velocity. Velocities are half a step apart from stresses, so two are averaged: t.frac tells the second.
fn onX(o:u32,s:u32)->f32{return (9*(V[o]+V[o-s])-V[o+s]-V[o-2*s])/16;}
@compute @workgroup_size(64)fn record(@builtin(global_invocation_id)g:vec3u){
 let q=g.x+g.y*4194240;if(q>=u.receivers){return;}let o=rec[q].x;let r=u.receivers*u.ns;let n=q*u.ns+t.a.w;var z=0.;for(var c=0;c<4;c++){z+=u.weights[c]*V[2*u.N+u32(i32(o)+u.taps[c])];}
 let v=.5*vec3f(z,onX(o,u.S),onX(u.N+o,u.R));if(t.frac==0){tr[n]=-(D[o]+D[u.N+o]+D[2*u.N+o])/3;tr[r+n]=v.x;tr[2*r+n]=v.y;tr[3*r+n]=v.z;}else{tr[r+n]+=v.x;tr[2*r+n]+=v.y;tr[3*r+n]+=v.z;}
}
// Kinetic energy on every third node along each axis, one row at a time, then one plane at a time.
@compute @workgroup_size(8,8)fn rows(@builtin(global_invocation_id)g:vec3u){let i=3*g.y;let j=3*g.x;if(i>=u.X||j>=u.Y){return;}var s=0.;for(var k=(g.x+g.y)%3;k<u.Z;k+=3){let o=at(i,j,k);let d=B[u.N+o];s+=d*(V[o]*V[o]+V[u.N+o]*V[u.N+o]+V[2*u.N+o]*V[2*u.N+o]);}sums[u.sum+g.y*u.Y+g.x]=s;}
@compute @workgroup_size(8)fn planes(@builtin(global_invocation_id)g:vec3u){if(3*g.x>=u.X){return;}var s=0.;for(var j=0u;3*j<u.Y;j++){s+=sums[u.sum+g.x*u.Y+j];}sums[t.b.w*u.X+g.x]=s;}
fn vertical(i:u32,j:u32,k:u32)->f32{let o=2*u.N+at(i,j,k);if(u.free==1&&k==0){return V[o];}return .5*(V[o]+V[o-1]);}
// Three planes of one movie frame: XZ, XY and YZ.
@compute @workgroup_size(8,8)fn film(@builtin(global_invocation_id)g:vec3u){
 let w=u.wide;let f=t.b.w*(w.x*w.z+w.x*w.y+w.y*w.z);let a=g.y;let b=g.x;
 if(a<w.x&&b<w.z){movie[f+a*w.z+b]=vertical(a*u.thin.x+u.E,u.cut.y+u.E,b*u.thin.z+u.top);}
 if(a<w.x&&b<w.y){movie[f+w.x*w.z+a*w.y+b]=vertical(a*u.thin.x+u.E,b*u.thin.y+u.E,u.cut.z+u.top);}
 if(a<w.y&&b<w.z){movie[f+w.x*w.z+w.x*w.y+a*w.z+b]=vertical(u.cut.x+u.E,a*u.thin.y+u.E,b*u.thin.z+u.top);}
}`.replace(/u32\((\d)\)/g,'$1u')})();
const volumeElasticStages={velocity:[0,1,2,3,5,6,7],stress:[0,1,2,3,4,5,6,7],blast:[0,2,8],force:[0,1,8],record:[0,1,2,9,10],rows:[0,1,5,12],planes:[0,12],film:[0,1,11]};
// With attenuation, the loss of a normal stress follows from the P share of its whole change and the difference to the shear share.
// past holds three memories for each of the six stresses, and the two shares behind them.
function volumeElasticFading(){
 let code=volumeElasticShader;const swap=(a,b)=>{if(!code.includes(a))throw Error('Shader changed: '+a);code=code.replace(a,()=>b)};
 swap('taps:vec4i,weights:vec4f}','taps:vec4i,weights:vec4f,decay:vec4f,gain:vec4f}');swap('@group(1)','@group(0)@binding(13)var<storage,read_write>past:array<f32>;\n@group(1)');swap('fn slot(',volumeFadeShader.replace('u.more.x','u.N')+'fn slot(');
 const at=code.indexOf(' D[o]=n*(D[o]+'),end=code.indexOf('}',at);if(at<0)throw Error('Shader changed');let part=code.slice(at,end);
 const stress=(target,factor,slot,loss)=>{const head=target+'='+factor+'*('+target+'+',i=part.indexOf(head);let j=i+head.length,open=1;if(i<0)throw Error('Shader changed: '+target);while(open){const c=part[j++];open+=(c==='(')-(c===')')}const change=part.slice(i+head.length,j-1),o=target.slice(2,-1);part=part.slice(0,i)+`let d${slot}=${change};`+part.slice(j+1);return [target,factor,slot,loss,'d'+slot,o]};
 const list=[stress('D[o]','n',0,'rx'),stress('D[u.N+o]','n',3,'ry'),stress('D[2*u.N+o]','n',6,'rz'),stress('H[o]','hx*hy*dz',9,'l1*d9'),stress('H[u.N+o]','hx*dy*hz',12,'l2*d12'),stress('H[2*u.N+o]','dx*hy*hz',15,'l3*d15')];
 const T='(18*u.N+o)',Q='19*u.N+o';
 code=code.slice(0,at)+part+`
 let tp=past[${T}];let q=${Q};let ts=past[q];let q1=q+u.S;let q2=q+u.R;
 let l1=.25*(ts+past[q1]+past[q2]+past[q1+u.R]);let l2=.25*(ts+past[q1]+past[q+1]+past[q1+1]);let l3=.25*(ts+past[q2]+past[q+1]+past[q2+1]);
 if(tp==0&&l1==0&&l2==0&&l3==0){${list.map(([t,f,,,d])=>`${t}=${f}*(${t}+${d});`).join('')}return;}
 // The strain along z below a free surface, and the part of its loss that this strain takes up.
 let top=near&&k==0;let share=A[u.N+o]/A[2*u.N+o];let zs=select(zz,-share*(xx+yy),top);let c55=two(B[o],B[o-min(k,1)]);let mixed=2*(tp-ts)*u.g.w;
 var rx=tp*d0+mixed*(c66*yy+c55*zs);var ry=tp*d3+mixed*(c66*xx+c55*zs);var rz=tp*d6+mixed*c55*(xx+yy);if(top){rx-=share*rz;ry-=share*rz;rz=0;}
 ${list.map(([t,f,s,r,d])=>`${t}=${f}*fade(o,${s},${t},${d},${r});`).join('\n ')}
`+code.slice(end);
 return [code,{...volumeElasticStages,stress:[...volumeElasticStages.stress,13]}];
}
// Largest elastic grid this GPU can hold, in cells with edges.
const volumeElasticCells=(gpu,lossy=false)=>Math.min(volumeElasticLimits.cells,Math.floor(gpu.most/(lossy?80:20)));

// model: arrays of volumeElasticModel, x slowest and z fastest. shot() takes the options of volumeSlab with shot.type 'explosion' or
// 'force' (vertical, 1 N Ricker pulse, positive down) and returns pressure, vertical, X and Y velocity, one block after another.
async function volumeElasticSession(gpu,p,model){
 const {nx,ny,nz,X,Y,Z,dt,every,lead,ns,nt,freq,free,hx,hy,hz}=p,H=volumeLimits.halo,E=(X-nx)/2,top=free?0:E,R=Z+2*H,S=(Y+2*H)*R,N=(X+2*H)*S,lossy=!!model.tp,clamp=(v,n)=>v<0?0:v>=n?n-1:v,at=(i,j,k)=>(i+H)*S+(j+H)*R+k+H,W=2*E+1,M=W*(Y*Z+X*Z+X*Y),B=GPUBufferUsage;
 for(const k of volumeElasticLimits.fields)if(model[k]?.length!==nx*ny*nz)throw Error('Model does not match the grid.');
 if(Math.max(lossy?20*N:4*N,6*M)*4>gpu.most)throw Error('This grid is too large for the GPU');
 const kind=lossy?'elasticLoss':'elastic',[code,stages]=lossy?volumeElasticFading():[volumeElasticShader,volumeElasticStages],made=gpu[kind]||=await volumeGPUCompile(gpu,code,stages,[4,5,7,8,9]);
 const {device}=gpu,tools=volumeGPUTools(gpu,p),{make,free1,put,close,alive,fetch,wipe,march}=tools;
 try{return await alive(async()=>{
  const fields=[3,3,3].map(n=>make(n*N*4)),A=make(4*N*4),K=make(3*N*4),mem=make(6*M*4),uniform=make(224,B.UNIFORM|B.COPY_DST),past=lossy?make(20*N*4):null,slab=new Float32Array(S);let vmax=0;
  for(let q=0;q<model.rho.length;q++){const v=model.c33[q]/model.rho[q],w=model.c11[q]/model.rho[q];if(!(v>0&&w>0&&model.c55[q]>=0&&model.rhoz[q]>0&&v<1e9))throw Error('Invalid elastic properties.');if(v>vmax)vmax=v;if(w>vmax)vmax=w}
  vmax=Math.sqrt(vmax);if(vmax*dt*1.2863*Math.hypot(1/hx,1/hy,1/hz)>=1)throw Error('Unstable time step.');
  // The model goes up plane by plane, with its halo.
  for(const [buffer,names,first=0] of [[A,['c11','c13','c33','c66']],[K,['c55','rho','rhoz']],...(lossy?[[past,['tp','ts'],18]]:[])])for(const [n,name] of names.entries())for(let i=-H;i<X+H;i++){const mi=clamp(i-E,nx),a=model[name];let o=0;for(let j=-H;j<Y+H;j++){const q=(mi*ny+clamp(j-E,ny))*nz;for(let k=-H;k<Z+H;k++)slab[o++]=a[q+clamp(k-top,nz)]}device.queue.writeBuffer(buffer,((first+n)*N+(i+H)*S)*4,slab)}
  // Edges: memory and gain on and between nodes, then plain damping. Level 1 and 2 are firmer, for models where the first one lets energy grow.
  const e=make(6*(X+Y+Z)*4),edges=level=>{
   const a=new Float32Array(6*(X+Y+Z)),{side,base,shift=0,plain=false}=[{side:.03,base:0},{side:.03,base:0,shift:1.5},{side:1,base:1,plain:true}][level];
   const taper=(o,count,h,start,extra)=>{const d0=3*vmax*Math.log(1e5)/(2*E*h);for(let s=0;s<2;s++)for(let q=0;q<count;q++){const x=q+s/2,v=Math.min(1,Math.max(start?(E-x)/E:0,(x-(count-1-E))/E,0)),d=d0*v*v,f=Math.PI*freq*(shift||1-v),b=v?Math.exp(-(d+f)*dt):0;a[o+(2*s+1)*count+q]=b;a[o+2*s*count+q]=v&&!plain?d/(d+f)*(b-1):0;a[o+(4+s)*count+q]=Math.exp(-extra*d*dt)}};
   taper(0,X,hx,true,side);taper(6*X,Y,hy,true,side);taper(6*(X+Y),Z,hz,!free,base);put(e,a)};
  const pairs=list=>{const a=new Uint32Array(Math.max(4,list.length*2)),f=new Float32Array(a.buffer);list.forEach(([k,g],i)=>{a[2*i]=k;f[2*i+1]=g});const b=make(a.byteLength);put(b,a);return b};
  // Half nodes that give the value at depth k, or quadratic extrapolation to the surface.
  const depths=k=>free&&k<2?(k?[[0,3/8],[1,3/4],[2,-1/8]]:[[0,15/8],[1,-5/4],[2,3/8]]):[[-2,-1/16],[-1,9/16],[0,9/16],[1,-1/16]].map(([d,w])=>[k+d,w]);
  const ricker=t=>{const y=(Math.PI*freq*t)**2;return y>60?0:(1-2*y)*Math.exp(-y)},cone=tools.cone(vmax),watch=Math.max(1,Math.round(.05/freq/dt)),span=Math.ceil(2/(freq*watch*dt));
  const once=async(level,{shot,receivers,receiverZ,frames=0,slices=null},send,check)=>{
   const force=shot.type==='force',push=force&&free&&!shot.z,node=at(shot.x+E,shot.y+E,shot.z+top),q=(shot.x*ny+shot.y)*nz+shot.z,cell=hx*hy*hz,sources=push?[]:force?depths(shot.z+top).map(([k,w])=>[at(shot.x+E,shot.y+E,k),w*dt/(model.rhoz[(shot.x*ny+shot.y)*nz+clamp(k-top,nz)]*cell)]):[[node,-dt*model.c33[q]/model.rho[q]/cell]];
   const gap=frames&&slices?Math.max(1,Math.ceil((ns-1)/frames)):0,count=gap?Math.floor((ns-1)/gap)+1:0,thin=[nx,ny,nz].map(n=>Math.max(1,Math.ceil(n/256))),wide=[nx,ny,nz].map((n,i)=>Math.ceil(n/thin[i])),[wx,wy,wz]=wide,size=wx*wz+wx*wy+wy*wz,tests=Math.floor(nt/watch)+1,rz=receiverZ+top,taps=depths(rz);
   const own=[pairs(sources),pairs(receivers.map(([x,y])=>[at(x+E,y+E,rz),0])),make(4*receivers.length*ns*4),make(count*size*4),make((tests*X+X*Y)*4)],[,,traces,movie,sums]=own;
   try{
    edges(level);wipe([...fields,mem,sums,...(lossy?[[past,18*N*4]]:[])]);
    const head=new ArrayBuffer(224),a=new Uint32Array(head),f=new Float32Array(head);a.set([X,Y,Z,E,S,R,free?1:0,ns,nx,ny,nz,top,sources.length,receivers.length,N,M,...thin,0,...wide,0,...(slices?[slices.x,slices.y,slices.z]:[0,0,0]),0,push?node:0xffffffff,6*X,6*(X+Y),tests*X]);f.set([1/hx,1/hy,1/hz,dt],32);taps.forEach(([k,w],i)=>{a[36+i]=k-rz;f[40+i]=w});if(lossy)f.set([...p.fade.decay,0,...p.fade.gain,0],44);put(uniform,a);
    const b=[uniform,...fields,A,K,mem,e,...own,past],groups={},stage=name=>groups[name]||={pipeline:made[name].pipeline,group:device.createBindGroup({layout:made[name].layout,entries:stages[name].map(binding=>({binding,resource:{buffer:b[binding]}}))})};
    const flat=[Math.ceil(Math.max(wy,wz)/8),Math.ceil(Math.max(wx,wy)/8)],load=t=>-ricker((t-lead)*dt)/(hx*hy);
    // Two entries per step: velocities with the first half of a sample, then stresses with the second half.
    await march(0,2*nt+2,stage,()=>{},n=>{
     const t=n>>1,s=t-lead,j=s/every,read=s>=0&&s%every===0,box=cone(shot,t),lines=read?[['record',receivers.length]]:[];
     if(!(n&1))return {box,sample:read?j:0,frame:gap&&read?Math.floor(j/gap):0,amp:force?ricker(s*dt):0,still:true,before:[...lines,...(gap&&read&&j%gap===0?[['film',flat]]:[]),['velocity','box'],...(force&&!push&&ricker(s*dt)?[['force',[1]]]:[])]};
     const x=(t+.5-lead)*dt,y=(Math.PI*freq*x)**2,test=t>2*lead&&t%watch===0;
     return {box,sample:read?j:0,frame:t/watch|0,frac:1,amp:x*Math.exp(-y),now:push?load(t+1)-(t?load(t):0):0,still:true,before:[...lines,...(test?[['rows',[Math.ceil(Y/24),Math.ceil(X/24)]],['planes',[Math.ceil(X/24)]]]:[]),['stress','box'],...(!force&&y<60?[['blast',[1]]]:[])]};
    },n=>send({progress:Math.min(1,n/2/nt)}),check);
    // Energy cannot rise once the source has stopped. The same test as in the 2D engine.
    const energy=await fetch(sums,tests*X*4);let peak=0,least=Infinity,most=0,seen=0;
    for(let t=2*lead+1;t<nt;t++)if(t%watch===0){const q=t/watch;let v=0;for(let i=0;3*i<X;i++)v+=energy[q*X+i];peak=Math.max(peak,v);if(++seen===span){most=Math.max(most,peak);if(!Number.isFinite(peak)||peak>4*least&&peak>1e-10*most)return null;least=Math.min(least,peak);peak=seen=0}}
    const out=await fetch(traces,4*receivers.length*ns*4);for(const v of out)if(!Number.isFinite(v))return null;waveTimeCorrection(out,ns,p.sample,dt,freq*4);
    if(count){const f=await fetch(movie,count*size*4);for(let n=0;n<count;n++){const a=n*size,b=a+wx*wz,c=b+wx*wy;send({frame:n,time:n*gap*p.sample,from:0,xz:f.slice(a,b),xy:f.slice(b,c),yz:f.slice(c,c+wy*wz)})}}
    return {traces:out,ids:Int32Array.from(receivers.keys()),level};
   }finally{own.forEach(free1)}
  };
  return {close,shot:(options,send=()=>{},check=()=>{})=>alive(async()=>{for(let level=0;level<3;level++){const r=await once(level,options,send,check);if(r)return r}throw Error('The wavefield became unstable. Raise the slowest velocity or reduce contrasts.')})};
 })}catch(e){close();throw e}
}
