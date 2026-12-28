// VTI and TTI rock for the 3D engine on the GPU, with the arithmetic of volumeMachine. Two stresses share one buffer: first the one along
// the symmetry axis, then the one across it, and for a tilted axis the two helpers of the tilted scheme.
function volumeRockShader(tilt){
 const base=volumeGPUShader,sides=['u.S','u.R','1u'],w=['.8','-.2','4./105.','-1./280.'],m=['1225./2048.','-245./2048.','49./2048.','-5./2048.'];
 const head=base.slice(0,base.indexOf('fn ahead(')).replace('c1:vec4f,c2:vec4f}','c1:vec4f,c2:vec4f,soft:vec4f,more:vec4u}').replace(/@group\(0\)@binding\((2|3|4|5|6)\).*\n/g,'').replace('@group(1)',`@group(0)@binding(2)var<storage,read_write>V:array<f32>;
@group(0)@binding(3)var<storage,read>axis:array<f32>;
@group(0)@binding(4)var<storage,read_write>spin:array<f32>;
@group(0)@binding(5)var<storage,read>rock:array<f32>;
@group(1)`);
 const slots=base.slice(base.indexOf('fn slot('),base.indexOf('@compute')).replaceAll('u.E','10u'),tail=base.slice(base.indexOf('@compute @workgroup_size(64)fn source'));
 const ahead=(f,o,s)=>`dot(C,vec4f(${f}[${o}+${s}]-${f}[${o}],${f}[${o}+2*${s}]-${f}[${o}-${s}],${f}[${o}+3*${s}]-${f}[${o}-2*${s}],${f}[${o}+4*${s}]-${f}[${o}-3*${s}]))`;
 const back=(f,o,s)=>`dot(C,vec4f(${f}[${o}]-${f}[${o}-${s}],${f}[${o}+${s}]-${f}[${o}-2*${s}],${f}[${o}+2*${s}]-${f}[${o}-3*${s}],${f}[${o}+3*${s}]-${f}[${o}-4*${s}]))`;
 // Centred difference of f at a node, average of f from nodes to the half node ahead, and from half nodes to a node.
 const span=(f,s)=>`(${w.map((c,q)=>`${c}*(${f(`o+${q+1}*${s}`)}-${f(`o-${q+1}*${s}`)})`).join('+')})`;
 const mix=(f,s)=>`(${m.map((c,q)=>`${c}*(${f(`o-${q}*${s}`)}+${f(`o+${q+1}*${s}`)})`).join('+')})`;
 const mean=(f,s)=>`(${m.map((c,q)=>`${c}*(${f}+${q}*${s}]+${f}-${q+1}*${s}])`).join('+')})`;
 const start=(more='')=>`let i=t.a.x+g.z;let j=t.a.y+g.y;let k=t.a.z+g.x;if(i>=t.b.x||j>=t.b.y||k>=t.b.z){return;}let N=u.more.x;let o=at(i,j,k);${more}`;
 const memory=(name,half)=>{const q=half?2:0;return `let a=slot(i,u.X);if(a!=NONE){let q=placeX(a,j,k);let m=e[${q+1}*u.X+i]*${name}[q]+e[${q}*u.X+i]*x;${name}[q]=m;x+=m;}
 let b=slot(j,u.Y);if(b!=NONE){let q=placeY(i,b,k);let f=4*u.X;let m=e[f+${q+1}*u.Y+j]*${name}[q]+e[f+${q}*u.Y+j]*y;${name}[q]=m;y+=m;}
 let c=slotZ(k);if(c!=NONE){let q=placeZ(i,j,c);let f=4*(u.X+u.Y);let m=e[f+${q+1}*u.Z+k]*${name}[q]+e[f+${q}*u.Z+k]*z;${name}[q]=m;z+=m;}`};
 // Memory of the vertical difference along the axis lies behind the ordinary memory.
 const deep=(name,v)=>`let c0=slotZ(k);if(c0!=NONE){let q=u.more.y+(i*u.Y+j)*21u+c0;let f=4*(u.X+u.Y);let m=e[f+u.Z+k]*${name}[q]+e[f+k]*${v};${name}[q]=m;${v}+=m;}`;
 const s=o=>`(P[${o}]-P[N+${o}])`,box='@compute @workgroup_size(16,4,4)fn ',id='(@builtin(global_invocation_id)g:vec3u){',flat='@compute @workgroup_size(8,8)fn ',top='if(g.x>=u.Y||g.y>=u.X){return;}let N=u.more.x;let o=at(g.y,g.x,0);';
 const even=(name,n)=>`${flat}${name}${id}${top}for(var q=1u;q<5;q++){P[${n}*N+o-q]=P[${n}*N+o+q];}}`;
 return head+`fn up(o:u32)->f32{let a=axis[o];let b=axis[u.more.x+o];return sqrt(max(0.,1-a*a-b*b));}
`+slots+`
${flat}mirrorP${id}${top}P[o]=0;P[N+o]=0;for(var q=1u;q<5;q++){P[o-q]=-P[o+q];P[N+o-q]=-P[N+o+q];}}
${flat}mirrorV${id}${top}for(var q=1u;q<5;q++){V[2*N+o-q]=V[2*N+o+q-1];}}
${box}velocity${id}${start()}
 var x=${ahead('P','(N+o)',sides[0])};var y=${ahead('P','(N+o)',sides[1])};var z=${ahead('P',tilt?'(N+o)':'o',sides[2])};
 ${memory('mv',true)}
 let d=rock[o];${tilt?`let h=u.c1.w;let p=vec3f(${mix(o=>`axis[${o}]*P[2*N+${o}]`,sides[0])},${mix(o=>`axis[N+${o}]*P[2*N+${o}]`,sides[1])},${mix(o=>`up(${o})*P[2*N+${o}]`,sides[2])});
 V[o]-=(u.c2.x*x+h*p.x)/(d+rock[o+u.S]);V[N+o]-=(u.c2.y*y+h*p.y)/(d+rock[o+u.R]);V[2*N+o]-=(u.c2.z*z+h*p.z)/(d+rock[o+1]);`:`V[o]-=u.c2.x/(d+rock[o+u.S])*x;V[N+o]-=u.c2.y/(d+rock[o+u.R])*y;V[2*N+o]-=u.c2.z/(d+rock[o+1])*z;`}
}
${box}pressure${id}${start()}
 var x=${back('V','o',sides[0])};var y=${back('V','(N+o)',sides[1])};var z=${back('V','(2*N+o)',sides[2])};
 ${memory('mp',false)}
 let K=rock[N+o];let E=rock[2*N+o];let G=rock[3*N+o];
 ${tilt?`let r=${span(o=>`P[3*N+${o}]`,sides[0])};let s=${span(o=>`P[3*N+${o}]`,sides[1])};var v=${span(o=>`P[3*N+${o}]`,sides[2])};${deep('mp','v')}
 let n=axis[o]*u.c1.x*r+axis[N+o]*u.c1.y*s+up(o)*u.c1.z*v;let l=u.c1.x*x+u.c1.y*y+u.c1.z*z-n;`:`let n=u.c1.z*z;let l=u.c1.x*x+u.c1.y*y;`}
 P[N+o]-=E*l+G*n;P[o]-=G*l+K*n;
}
${tilt?`${box}lean${id}${start()}
 let x=${span(o=>`axis[${o}]*${s(o)}`,sides[0])};let y=${span(o=>`axis[N+${o}]*${s(o)}`,sides[1])};var z=${span(o=>`up(${o})*${s(o)}`,sides[2])};${deep('mv','z')}
 P[2*N+o]=u.c1.x*x+u.c1.y*y+u.c1.z*z;
}
${box}along${id}${start()}P[3*N+o]=axis[o]*${mean('V[o',sides[0])}+axis[N+o]*${mean('V[N+o',sides[1])}+up(o)*${mean('V[2*N+o',sides[2])};}
${even('mirrorA',2)}
${even('mirrorW',3)}`:''}
// Damping of the rotation of momentum, see curl3 and calm3 in volume-kernel.c.
fn mx(o:u32)->f32{return V[o]*(rock[o]+rock[o+u.S]);}
fn my(o:u32)->f32{return V[u.more.x+o]*(rock[o]+rock[o+u.R]);}
fn mz(o:u32)->f32{return V[2*u.more.x+o]*(rock[o]+rock[o+1]);}
${box}curl${id}
 let i=t.a.x+g.z;let j=t.a.y+g.y;let k=t.a.z+g.x;if(i>t.b.x||j>t.b.y||k>t.b.z){return;}let N=u.more.x;let o=at(i,j,k)-u.S-u.R-1;let w=u.soft;let x=mx(o);let y=my(o);let z=mz(o);
 spin[o]=w.y*(mz(o+u.R)-z)-w.z*(my(o+1)-y);spin[N+o]=w.z*(mx(o+1)-x)-w.x*(mz(o+u.S)-z);spin[2*N+o]=w.x*(my(o+u.S)-y)-w.y*(mx(o+u.R)-x);
}
${box}calm${id}${start('if(u.free==1&&k<2){return;}let w=u.soft;let d=rock[o];let a=spin[o];let b=spin[N+o];let c=spin[2*N+o];')}
 V[o]-=(w.y*(c-spin[2*N+o-u.R])-w.z*(b-spin[N+o-1]))/(d+rock[o+u.S]);V[N+o]-=(w.z*(a-spin[o-1])-w.x*(c-spin[2*N+o-u.S]))/(d+rock[o+u.R]);V[2*N+o]-=(w.x*(b-spin[N+o-u.S])-w.y*(a-spin[o-u.R]))/(d+rock[o+1]);
}
`+tail.replace(/P\[rec\[q\]\.x\]\+=bitcast<f32>\(rec\[q\]\.y\)\*(.*);/,'let v=bitcast<f32>(rec[q].y)*$1;let k=rec[q].x;let N=u.more.x;P[k]+=v;P[N+k]+=v*(rock[2*N+k]+rock[3*N+k])/(rock[N+k]+rock[3*N+k]);');
}
const volumeRockStages=tilt=>({velocity:[0,1,2,5,7,9,...(tilt?[3]:[])],pressure:[0,1,2,5,8,9,...(tilt?[3]:[])],mirrorP:[0,1],mirrorV:[0,2],...(tilt?{lean:[0,1,3,7,9],along:[0,1,2,3],mirrorA:[0,1],mirrorW:[0,1]}:{}),curl:[0,2,4,5],calm:[0,2,4,5],source:volumeGPUStages.source,record:volumeGPUStages.record,inject:[...volumeGPUStages.inject,5],strongest:volumeGPUStages.strongest,gather:volumeGPUStages.gather,pack:volumeGPUStages.pack,film:volumeGPUStages.film});
