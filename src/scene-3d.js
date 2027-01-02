/* 3D scenes. One WebGL 2 context draws every scene of the page and copies it to the canvas of that scene,
   so labels, pictures and several windows need no further contexts.
   World axes: x along the inlines, y across them, z down, each in its own unit. */
const studioScene=(()=>{
'use strict';
const HEAD='#version 300 es\nprecision highp float;precision highp int;precision highp sampler3D;\n',rad=Math.PI/180;
const shaders={
 mesh:[`in vec3 aP;in vec3 aN;in vec2 aV;uniform mat4 uM;uniform vec3 uS;out vec3 vP;out vec3 vN;out vec2 vV;
void main(){vP=aP;vN=aN/uS;vV=aV;gl_Position=uM*vec4(aP,1.);}`,
 `in vec3 vP;in vec3 vN;in vec2 vV;uniform int uMode;uniform vec4 uColor;uniform sampler2D uTex,uLut;uniform float uGain;uniform vec3 uEye,uLight,uLo,uHi,uS;uniform vec4 uMapU,uMapV;uniform vec3 uCutA,uCutB;uniform float uLines,uAlpha,uMatte;uniform int uCut;uniform bool uFlat;out vec4 o;
void main(){
 if(vV.y>.5)discard;
 if(any(lessThan(vP,uLo))||any(greaterThan(vP,uHi)))discard;
 if(uCut>0&&(all(greaterThan(vP,uCutA))&&all(lessThan(vP,uCutB)))==(uCut==1))discard;
 vec3 c=uColor.rgb;
 if(uMode==1)c=texture(uTex,vec2(dot(vec4(vP,1.),uMapU),dot(vec4(vP,1.),uMapV))).rgb;
 else if(uMode==3){float v=texture(uTex,vec2(dot(vec4(vP,1.),uMapU),dot(vec4(vP,1.),uMapV))).r*uGain;c=texture(uLut,vec2((clamp(v,-1.,1.)*.5+.5)*.996+.002,.5)).rgb;}
 else if(uMode==4)c=texture(uTex,(vN*uS).xy).rgb;
 else if(uMode==2)c=texture(uTex,vec2(clamp(vV.x,0.,1.)*.996+.002,.5)).rgb;
 if(!uFlat){
  vec3 n=normalize(vN),e=normalize((uEye-vP)*uS);if(dot(n,e)<0.)n=-n;
  float d=max(0.,dot(n,uLight)),h=max(0.,dot(n,e)),s=pow(max(0.,dot(n,normalize(uLight+e))),36.);
  c=mix(c*(.36+.46*d+.26*h)+s*.16,c*(.8+.24*d),uMatte);
  if(uLines>0.){float t=vP.z/uLines,w=fwidth(t),q=abs(fract(t-.5)-.5)/max(w,1e-6),k=(1.-clamp(q-.35,0.,1.))*clamp(1.4-w*3.,0.,1.)*smoothstep(.35,.75,abs(n.z));float m=mod(floor(t+.5),5.);c=mix(c,c*.35,k*(m<.5?.85:.45));}
 }
 o=vec4(c*uAlpha,uAlpha);
}`],
 line:[`in vec3 aA;in vec3 aB;in vec2 aQ;in vec4 aC;in float aW;uniform mat4 uM;uniform vec2 uView;uniform float uPush;out vec4 vC;out float vS;
void main(){vec4 a=uM*vec4(aA,1.),b=uM*vec4(aB,1.);const float near=1e-4;
 if(a.w<near&&b.w<near){gl_Position=vec4(2.,2.,2.,1.);return;}
 if(a.w<near)a=mix(a,b,(near-a.w)/(b.w-a.w));if(b.w<near)b=mix(b,a,(near-b.w)/(a.w-b.w));
 vec2 p=a.xy/a.w*uView,q=b.xy/b.w*uView,d=q-p;float l=length(d);d=l<1e-4?vec2(1.,0.):d/l;vec2 n=vec2(-d.y,d.x);
 vec4 c=aQ.x<.5?a:b;vec2 s=c.xy/c.w*uView+n*aQ.y*aW+d*(aQ.x-.5)*aW*.7;gl_Position=vec4(s/uView*c.w,c.z-uPush*c.w,c.w);vC=aC;vS=aQ.y;}`,
 `in vec4 vC;in float vS;uniform bool uRound;out vec4 o;void main(){vec3 c=vC.rgb;if(uRound){float s=sqrt(max(0.,1.-vS*vS));c*=.45+.6*s;c+=pow(s,18.)*.18;}o=vec4(c*vC.a,vC.a);}`],
 point:[`in vec3 aP;in vec4 aC;in float aW;uniform mat4 uM;uniform float uPush;out vec4 vC;void main(){gl_Position=uM*vec4(aP,1.);gl_Position.z-=uPush*gl_Position.w;gl_PointSize=aW;vC=aC;}`,
 `in vec4 vC;out vec4 o;void main(){vec2 p=gl_PointCoord*2.-1.;float r=dot(p,p);if(r>1.)discard;float s=sqrt(1.-r);vec3 c=r>.72?vec3(1.):vC.rgb*(.6+.5*s);o=vec4(c*vC.a,vC.a);}`],
 full:[`const vec2 q[3]=vec2[3](vec2(-1.),vec2(3.,-1.),vec2(-1.,3.));out vec2 vU;void main(){vec2 p=q[gl_VertexID];vU=p*.5+.5;gl_Position=vec4(p,0.,1.);}`,
 `in vec2 vU;uniform sampler2D uTex;out vec4 o;void main(){o=texture(uTex,vU);}`],
 volume:[`const vec2 q[3]=vec2[3](vec2(-1.),vec2(3.,-1.),vec2(-1.,3.));out vec2 vU;void main(){vec2 p=q[gl_VertexID];vU=p*.5+.5;gl_Position=vec4(p,0.,1.);}`,
 `in vec2 vU;uniform sampler3D uVol;uniform sampler2D uLut,uDepth;uniform mat4 uI;uniform vec3 uLo,uHi,uSize,uOrigin,uCutA,uCutB,uS,uLight;uniform vec2 uWin;uniform float uOpacity,uGain;uniform int uSteps;uniform bool uSigned,uCut;out vec4 o;
vec3 at(vec2 p,float z){vec4 q=uI*vec4(p*2.-1.,z,1.);return q.xyz/q.w;}
float val(vec3 p){return texture(uVol,p).r;}
void main(){
 vec3 a=at(vU,-1.),b=at(vU,1.),d=b-a;float z=texture(uDepth,vU).r,end=1.;if(z<1.){vec3 h=at(vU,z*2.-1.);end=dot((h-a)*uS*uS,d)/dot(d*uS*uS,d);}
 vec3 i=1./(abs(d)+1e-12)*sign(d+1e-20),t0=(uLo-a)*i,t1=(uHi-a)*i,mn=min(t0,t1),mx=max(t0,t1);float s=max(0.,max(mn.x,max(mn.y,mn.z))),e=min(end,min(mx.x,min(mx.y,mx.z)));
 if(e<=s)discard;vec3 g=1./vec3(textureSize(uVol,0));
 float n=float(uSteps),step=(e-s)/n,shake=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453),len=length(d*uS)*step*90.;vec4 r=vec4(0.);
 for(int k=0;k<uSteps;k++){
  vec3 p=a+d*(s+(float(k)+shake)*step);if(uCut&&all(greaterThan(p,uCutA))&&all(lessThan(p,uCutB)))continue;
  vec3 u=(p-uOrigin)/uSize;float v=val(u),w,m;
  if(uSigned){float q=clamp((v-.5)*2.*uGain,-1.,1.);w=smoothstep(uWin.x,min(1.,uWin.x+.3),abs(q));m=q*.5+.5;}else{w=v>=uWin.x&&v<=uWin.y?1.:0.;m=v;}
  if(w<.004)continue;
  vec3 c=texture(uLut,vec2(m*.996+.002,.5)).rgb;vec3 grad=vec3(val(u+vec3(g.x,0,0))-val(u-vec3(g.x,0,0)),val(u+vec3(0,g.y,0))-val(u-vec3(0,g.y,0)),val(u+vec3(0,0,g.z))-val(u-vec3(0,0,g.z)))/(uS*uSize*g);
  float l=length(grad);if(l>1e-5)c*=.55+.55*abs(dot(grad/l,uLight));
  float f=1.-exp(-w*uOpacity*len);r.rgb+=(1.-r.a)*f*c;r.a+=(1.-r.a)*f;if(r.a>.985)break;
 }
 o=r;
}`]};
let G=null,failed='';const alive=new Set();
function gpu(){
 if(G)return G;if(failed)return null;
 const cv=document.createElement('canvas'),gl=cv.getContext('webgl2',{antialias:true,alpha:true,premultipliedAlpha:true,powerPreference:'high-performance',preserveDrawingBuffer:false});
 if(!gl){failed='3D views need WebGL 2. Turn on hardware acceleration in the browser.';return null}
 const programs={},build=(name,src)=>{
  const p=gl.createProgram();for(const [i,t] of src.entries()){const s=gl.createShader(i?gl.FRAGMENT_SHADER:gl.VERTEX_SHADER);gl.shaderSource(s,HEAD+t);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)&&!gl.isContextLost())throw Error('Shader '+name+': '+gl.getShaderInfoLog(s));gl.attachShader(p,s)}
  ['aP','aA'].forEach(a=>gl.bindAttribLocation(p,0,a));gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS)&&!gl.isContextLost())throw Error('Shader '+name+': '+gl.getProgramInfoLog(p));
  const u={};for(let i=0,n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS)||0;i<n;i++){const a=gl.getActiveUniform(p,i);u[a.name]=gl.getUniformLocation(p,a.name)}return {p,u,at:a=>gl.getAttribLocation(p,a)};
 };
 for(const [name,src] of Object.entries(shaders)){let made;Object.defineProperty(programs,name,{get:()=>made||(made=build(name,src))})}
 const slow=/swiftshader|llvmpipe|software/i.test(String(gl.getParameter(gl.RENDERER))+(()=>{const e=gl.getExtension('WEBGL_debug_renderer_info');return e?gl.getParameter(e.UNMASKED_RENDERER_WEBGL):''})());
 G={cv,gl,programs,slow,aniso:gl.getExtension('EXT_texture_filter_anisotropic'),floats:!!gl.getExtension('EXT_color_buffer_float'),cube:gl.getParameter(gl.MAX_3D_TEXTURE_SIZE),luts:new Map(),empty:gl.createVertexArray(),target:null};
 cv.addEventListener('webglcontextlost',e=>{e.preventDefault();G=null;for(const s of alive)s.lost()});
 return G;
}
/* Matrices, column by column */
const times=(a,b)=>{const o=new Float64Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++){let s=0;for(let k=0;k<4;k++)s+=a[k*4+r]*b[c*4+k];o[c*4+r]=s}return o};
function inverse(m){
 const a=Array.from({length:4},(_,r)=>[...[0,1,2,3].map(c=>m[c*4+r]),...[0,1,2,3].map(c=>+(c===r))]);
 for(let i=0;i<4;i++){let p=i;for(let r=i+1;r<4;r++)if(Math.abs(a[r][i])>Math.abs(a[p][i]))p=r;[a[i],a[p]]=[a[p],a[i]];const d=a[i][i]||1e-30;for(let c=0;c<8;c++)a[i][c]/=d;for(let r=0;r<4;r++)if(r!==i){const f=a[r][i];for(let c=0;c<8;c++)a[r][c]-=f*a[i][c]}}
 const o=new Float64Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)o[c*4+r]=a[r][4+c];return o;
}
const apply=(m,p)=>{const o=[0,0,0,0];for(let r=0;r<4;r++)o[r]=m[r]*p[0]+m[4+r]*p[1]+m[8+r]*p[2]+m[12+r];return o};
const unit=v=>{const l=Math.hypot(...v)||1;return v.map(x=>x/l)},cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];

function create(canvas,{before=()=>{},after=()=>{},ready=()=>{}}={}){
 const items=new Map(),view={yaw:-34,pitch:27,zoom:1,pan:[0,0,0],flat:false,tall:1,inset:0,light:-.45};let box={lo:[0,0,0],hi:[1,1,1]},M=null,I=null,eye=[0,0,0],size=[1,1],queued=0,dirty=false,settle=0,fly=0,last=null;
 const scale=()=>{const s=1/Math.max(box.hi[0]-box.lo[0],box.hi[1]-box.lo[1],1e-9);return [s,s,s*view.tall]};
 // Directions of the camera in the scaled world: x along, y up, z towards larger y.
 function camera(){
  const S=scale(),low=box.lo.map((v,i)=>i===1?v-(view.behind||0):v),mid=low.map((v,i)=>(v+box.hi[i])/2+view.pan[i]),cy=Math.cos(view.yaw*rad),sy=Math.sin(view.yaw*rad),cp=Math.cos(view.pitch*rad),sp=Math.sin(view.pitch*rad);
  const back=[sy*cp,sp,cy*cp],right=[cy,0,-sy],up=cross(back,right),W=box.hi.map((v,i)=>(v-low[i])*S[i]),aspect=size[0]/size[1],free=Math.max(.4,1-view.inset/size[0]),side=1-free,reach=Math.hypot(...W)/2;
  // The whole box fits at zoom 1, whatever the direction.
  let hw=0,hh=0;for(const a of [-1,1])for(const b of [-1,1])for(const c of [-1,1]){const q=[a*W[0]/2,-c*W[2]/2,b*W[1]/2];hw=Math.max(hw,Math.abs(dot(q,right)));hh=Math.max(hh,Math.abs(dot(q,up)))}
  const room=view.flat?1.16:1.3,half=Math.max(hh*room,hw*room/aspect/free)/view.zoom,fov=15*rad,dist=half/Math.tan(fov),deep=reach*1.2+Math.hypot(...view.pan.map((v,i)=>v*S[i])),near=view.flat?dist-deep:Math.max(dist*.01,dist-deep),far=dist+deep;
  const place=p=>[p[0]*S[0],-p[2]*S[2],p[1]*S[1]],c=place(mid),e=c.map((v,i)=>v+back[i]*dist);
  const V=[right[0],up[0],back[0],0,right[1],up[1],back[1],0,right[2],up[2],back[2],0,-dot(right,e),-dot(up,e),-dot(back,e),1];
  const P=view.flat?[1/(half*aspect),0,0,0,0,1/half,0,0,0,0,-2/(far-near),0,side,0,-(far+near)/(far-near),1]:(()=>{const f=1/Math.tan(fov);return [f/aspect,0,0,0,0,f,0,0,-side,0,-(far+near)/(far-near),-1,0,0,-2*far*near/(far-near),0]})();
  const W0=[S[0],0,0,0,0,0,S[1],0,0,-S[2],0,0,0,0,0,1];M=times(P,times(V,W0));I=inverse(M);
  eye=view.flat?[mid[0]+back[0]*1e4/S[0],mid[1]+back[2]*1e4/S[1],mid[2]-back[1]*1e4/S[2]]:[e[0]/S[0],e[2]/S[1],-e[1]/S[2]];
  return {S,right,up,back,half,dist};
 }
 const project=p=>{const q=apply(M,p);return {x:(q[0]/q[3]+1)/2*size[0],y:(1-q[1]/q[3])/2*size[1],w:q[3],z:q[2]/q[3]}};
 function ray(x,y){const u=x/size[0]*2-1,v=1-y/size[1]*2,f=z=>{const q=apply(I,[u,v,z]);return [q[0]/q[3],q[1]/q[3],q[2]/q[3]]},a=f(-1),b=f(1);return {a,d:b.map((q,i)=>q-a[i])}}
 function release(it){if(!G||it.of!==G)return;const {gl}=G;for(const b of it.buffers||[])gl.deleteBuffer(b);if(it.vao)gl.deleteVertexArray(it.vao);if(it.tex&&!it.shared)gl.deleteTexture(it.tex);it.vao=it.tex=it.buffers=null}
 function upload(it){
  const {gl,programs}=G;it.of=G;it.buffers=[];const buffer=(kind,data)=>{const b=gl.createBuffer();gl.bindBuffer(kind,b);gl.bufferData(kind,data,gl.STATIC_DRAW);it.buffers.push(b)};
  if(it.kind==='mesh'){it.vao=gl.createVertexArray();gl.bindVertexArray(it.vao);buffer(gl.ARRAY_BUFFER,it.data);[['aP',3,0],['aN',3,12],['aV',2,24]].forEach(([a,n,o])=>{const l=programs.mesh.at(a);if(l<0)return;gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,n,gl.FLOAT,false,32,o)});buffer(gl.ELEMENT_ARRAY_BUFFER,it.index);it.count=it.index.length;gl.bindVertexArray(null)}
  if(it.kind==='line'){
   it.vao=gl.createVertexArray();gl.bindVertexArray(it.vao);const n=it.data.length/11;buffer(gl.ARRAY_BUFFER,it.data);[['aA',3,0],['aB',3,12],['aC',4,24],['aW',1,40]].forEach(([a,k,o])=>{const l=programs.line.at(a);gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,k,gl.FLOAT,false,44,o);gl.vertexAttribDivisor(l,1)});
   buffer(gl.ARRAY_BUFFER,new Float32Array([0,-1,1,-1,0,1,1,1]));const l=programs.line.at('aQ');gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,2,gl.FLOAT,false,0,0);it.count=n;gl.bindVertexArray(null)}
  if(it.kind==='point'){it.vao=gl.createVertexArray();gl.bindVertexArray(it.vao);buffer(gl.ARRAY_BUFFER,it.data);[['aP',3,0],['aC',4,12],['aW',1,28]].forEach(([a,n,o])=>{const l=programs.point.at(a);gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,n,gl.FLOAT,false,32,o)});it.count=it.data.length/8;gl.bindVertexArray(null)}
  if(it.image){
   const {width:w,height:h,data,values}=it.image;it.tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,it.tex);if(values)gl.texImage2D(gl.TEXTURE_2D,0,gl.R16F,w,h,0,gl.RED,gl.FLOAT,values);else gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,data);
   for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);const fine=h>1&&!G.slow&&(!values||G.floats);if(fine)gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,fine?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR);if(fine&&G.aniso)gl.texParameterf(gl.TEXTURE_2D,G.aniso.TEXTURE_MAX_ANISOTROPY_EXT,8);
  }
  if(it.kind==='volume'){
   const [x,y,z]=it.dims;it.vol=gl.createTexture();gl.bindTexture(gl.TEXTURE_3D,it.vol);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);gl.texImage3D(gl.TEXTURE_3D,0,gl.R8,x,y,z,0,gl.RED,gl.UNSIGNED_BYTE,it.values);gl.pixelStorei(gl.UNPACK_ALIGNMENT,4);
   for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T,gl.TEXTURE_WRAP_R])gl.texParameteri(gl.TEXTURE_3D,k,gl.CLAMP_TO_EDGE);for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_3D,k,gl.LINEAR);it.done=[it.vol];
  }
 }
 // Colour tables are shared by all pictures that use them.
 function table(lut){const {gl,luts}=G;let t=luts.get(lut);if(!t){if(luts.size>15)for(const [k,v] of [...luts].slice(0,8)){gl.deleteTexture(v);luts.delete(k)}t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,lut.length/4,1,0,gl.RGBA,gl.UNSIGNED_BYTE,lut);for(const [k,v] of [[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR]])gl.texParameteri(gl.TEXTURE_2D,k,v);luts.set(lut,t)}return t}
 // Changes that keep the geometry only replace the properties of an item.
 function set(id,spec){
  const old=items.get(id);if(!spec){if(old){drop(old);items.delete(id);draw()}return}
  if(old&&['data','index','values','image'].every(k=>spec[k]===old[k])){Object.assign(old,spec);draw();return}
  if(old)drop(old);items.set(id,{show:true,alpha:1,...spec,id});draw();
 }
 const drop=it=>{if(G&&it.of===G&&it.vol)G.gl.deleteTexture(it.vol);it.vol=null;release(it)};
 function patch(id,part){const it=items.get(id);if(it){Object.assign(it,part);draw()}}
 function target(w,h){
  const {gl}=G;if(G.target?.w===w&&G.target.h===h)return G.target;if(G.target){gl.deleteFramebuffer(G.target.f);gl.deleteTexture(G.target.c);gl.deleteTexture(G.target.d)}
  const tex=(inner,fmt,type)=>{const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,inner,w,h,0,fmt,type,null);for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.NEAREST],[gl.TEXTURE_MAG_FILTER,gl.NEAREST],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);return t};
  const c=tex(gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE),d=tex(gl.DEPTH_COMPONENT24,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT),f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,c,0);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,d,0);gl.bindFramebuffer(gl.FRAMEBUFFER,null);return G.target={w,h,f,c,d};
 }
 const m32=m=>new Float32Array(m);
 function render(moving,sharp=0){
  const w0=canvas.clientWidth,h0=canvas.clientHeight;if(w0<20||h0<20)return;size=[w0,h0];const cam=camera();before(cam);const ctx=canvas.getContext('2d'),g=gpu(),list=[...items.values()].filter(i=>i.show),vol=list.some(i=>i.kind==='volume');
  const full=sharp||Math.min(devicePixelRatio||1,2),ratio=sharp?full:vol&&(moving||g?.slow)?Math.min(full,g?.slow?moving?.3:.55:.8):g?.slow?1:full,w=Math.max(2,Math.round(w0*ratio)),h=Math.max(2,Math.round(h0*ratio)),W=Math.round(w0*full),H=Math.round(h0*full);
  if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H}ctx.setTransform(1,0,0,1,0,0);
  const css=getComputedStyle(canvas),dark=document.documentElement.dataset.theme==='dark',back=ctx.createLinearGradient(0,0,0,H);const own=view.back;for(const [q,c] of own==='Black'?[[0,'#000'],[1,'#000']]:own==='White'?[[0,'#fff'],[1,'#fff']]:dark?[[0,'#2b333d'],[1,'#12161b']]:[[0,'#dfe6ec'],[1,'#fafbfc']])back.addColorStop(q,c);ctx.fillStyle=back;ctx.fillRect(0,0,W,H);
  if(!g){ctx.setTransform(full,0,0,full,0,0);ctx.fillStyle=css.color;ctx.font='11.5px system-ui,sans-serif';ctx.textAlign='center';ctx.fillText(failed,w0/2,h0/2);return}
  const {gl,programs}=g;if(g.cv.width<w||g.cv.height<h){g.cv.width=Math.max(g.cv.width,w);g.cv.height=Math.max(g.cv.height,h)}
  for(const it of list)if(it.of!==g||!it.vao&&!it.vol)upload(it);
  const t=vol?target(w,h):null;gl.bindFramebuffer(gl.FRAMEBUFFER,t?t.f:null);gl.viewport(0,0,w,h);gl.disable(gl.SCISSOR_TEST);gl.clearColor(0,0,0,0);gl.clearDepth(1);gl.depthMask(true);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.disable(gl.CULL_FACE);gl.activeTexture(gl.TEXTURE0);
  // The light comes over the left shoulder of the viewer.
  const L=unit([0,1,2].map(i=>(cam.back[i]+cam.up[i])*.75*(1-Math.max(0,Math.abs(view.light)-.45)*.75)+cam.right[i]*view.light)),light=[L[0],L[2],-L[1]];
  const mesh=it=>{
   const {p,u}=programs.mesh;gl.useProgram(p);gl.uniformMatrix4fv(u.uM,false,m32(M));gl.uniform3fv(u.uS,cam.S);gl.uniform3fv(u.uEye,eye);gl.uniform3fv(u.uLight,light);gl.uniform3fv(u.uLo,it.lo||box.lo.map((v,i)=>v-1e-3*(box.hi[i]-v)-1e-6));gl.uniform3fv(u.uHi,it.hi||box.hi.map((v,i)=>v+1e-3*(v-box.lo[i])+1e-6));
   const byValue=!!it.image?.values;if(byValue){const t=table(it.lut);gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,t);gl.activeTexture(gl.TEXTURE0);gl.uniform1f(u.uGain,it.gain??1)}gl.uniform1i(u.uLut,byValue?3:0);gl.uniform1i(u.uMode,byValue?3:it.uv?4:it.map?1:it.tex?2:0);gl.uniform4fv(u.uColor,[...(it.color||[.7,.7,.7]),1]);if(it.map){gl.uniform4fv(u.uMapU,it.map[0]);gl.uniform4fv(u.uMapV,it.map[1])}if(it.tex){gl.bindTexture(gl.TEXTURE_2D,it.tex)}gl.uniform1i(u.uTex,0);
   gl.uniform1f(u.uLines,it.contour||0);gl.uniform1f(u.uAlpha,it.alpha);gl.uniform1i(u.uFlat,it.flat?1:0);gl.uniform1f(u.uMatte,it.matte?1:0);gl.uniform1i(u.uCut,it.cut?it.within?2:1:0);if(it.cut){gl.uniform3fv(u.uCutA,it.cut[0]);gl.uniform3fv(u.uCutB,it.cut[1])}
   gl.bindVertexArray(it.vao);if(it.lift){gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(it.lift,it.lift)}
   if(it.alpha<1&&it.closed){gl.enable(gl.CULL_FACE);for(const f of [gl.FRONT,gl.BACK]){gl.cullFace(f);gl.drawElements(gl.TRIANGLES,it.count,gl.UNSIGNED_INT,0)}gl.disable(gl.CULL_FACE)}else gl.drawElements(gl.TRIANGLES,it.count,gl.UNSIGNED_INT,0);gl.disable(gl.POLYGON_OFFSET_FILL);
  };
  const thin=it=>{const a=programs[it.kind];gl.useProgram(a.p);gl.uniformMatrix4fv(a.u.uM,false,m32(M));gl.uniform1f(a.u.uPush,it.push??4e-4);if(it.kind==='line'){gl.uniform2f(a.u.uView,w/2/ratio,h/2/ratio);gl.uniform1i(a.u.uRound,it.round?1:0);gl.bindVertexArray(it.vao);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,it.count)}else{gl.bindVertexArray(it.vao);gl.drawArrays(gl.POINTS,0,it.count)}};
  gl.disable(gl.BLEND);for(const it of list)if(it.kind==='mesh'&&it.alpha>=1)mesh(it);gl.enable(gl.BLEND);for(const it of list)if((it.kind==='line'||it.kind==='point')&&!it.over)thin(it);
  const away=it=>{const p=it.at||box.lo.map((v,i)=>(v+box.hi[i])/2);return apply(M,p)[3]*1e3+apply(M,p)[2]};gl.depthMask(false);for(const it of list.filter(i=>i.kind==='mesh'&&i.alpha<1&&i.alpha>0).sort((a,b)=>away(b)-away(a)))mesh(it);gl.depthMask(true);
  if(t){
   gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,w,h);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.disable(gl.DEPTH_TEST);gl.useProgram(programs.full.p);gl.bindVertexArray(g.empty);gl.bindTexture(gl.TEXTURE_2D,t.c);gl.uniform1i(programs.full.u.uTex,0);gl.drawArrays(gl.TRIANGLES,0,3);
   for(const it of list)if(it.kind==='volume'){const {p,u}=programs.volume;gl.useProgram(p);gl.uniformMatrix4fv(u.uI,false,m32(I));gl.uniform3fv(u.uS,cam.S);gl.uniform3fv(u.uLight,light);gl.uniform3fv(u.uLo,it.lo);gl.uniform3fv(u.uHi,it.hi);gl.uniform3fv(u.uOrigin,it.origin);gl.uniform3fv(u.uSize,it.size);gl.uniform2fv(u.uWin,it.window);gl.uniform1f(u.uOpacity,it.opacity);gl.uniform1f(u.uGain,it.gain||1);gl.uniform1i(u.uSigned,it.signed?1:0);gl.uniform1i(u.uSteps,sharp?400:g.slow?moving?40:110:moving?120:320);gl.uniform1i(u.uCut,it.cut?1:0);if(it.cut){gl.uniform3fv(u.uCutA,it.cut[0]);gl.uniform3fv(u.uCutB,it.cut[1])}
    gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_3D,it.vol);gl.uniform1i(u.uVol,1);gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,t.d);gl.uniform1i(u.uDepth,2);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,it.tex);gl.uniform1i(u.uLut,0);gl.drawArrays(gl.TRIANGLES,0,3)}
  }
  gl.disable(gl.DEPTH_TEST);for(const it of list)if((it.kind==='line'||it.kind==='point')&&it.over)thin(it);gl.bindVertexArray(null);
  ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.drawImage(g.cv,0,g.cv.height-h,w,h,0,0,W,H);ctx.setTransform(full,0,0,full,0,0);last={moving,w,h};after(ctx,{w:w0,h:h0,cam,project,ink:css.color,dark:own==='Black'||dark&&own!=='White'});
 }
 function draw(moving){dirty=dirty||!!moving;if(queued)return;queued=requestAnimationFrame(()=>{queued=0;const m=dirty;dirty=false;try{render(m)}catch(e){console.warn('3D view: '+e.message)}clearTimeout(settle);if(m)settle=setTimeout(()=>draw(),160)})}
 // Turn smoothly to a direction.
 function turn(to,time=320){cancelAnimationFrame(fly);const from={yaw:view.yaw,pitch:view.pitch,zoom:view.zoom,pan:[...view.pan]},start=performance.now(),goal={...from,...to},d=((goal.yaw-from.yaw+540)%360)-180;
  if(gpu()?.slow||matchMedia('(prefers-reduced-motion:reduce)').matches){Object.assign(view,goal);draw();return}
  const step=now=>{const t=Math.min(1,(now-start)/time),k=t*t*(3-2*t);view.yaw=from.yaw+d*k;view.pitch=from.pitch+(goal.pitch-from.pitch)*k;view.zoom=from.zoom*(goal.zoom/from.zoom)**k;view.pan=from.pan.map((v,i)=>v+(goal.pan[i]-v)*k);draw(t<1);if(t<1)fly=requestAnimationFrame(step)};fly=requestAnimationFrame(step)}
 const me={view,items,set,patch,draw,turn,project,ray,get box(){return box},set box(b){box=b;draw()},get eye(){return eye},get size(){return size},get last(){return last},camera,
  measure(){size=[Math.max(1,canvas.clientWidth),Math.max(1,canvas.clientHeight)];camera()},
  lost(){for(const it of items.values()){it.of=null;it.vao=it.tex=it.vol=null}setTimeout(()=>draw(),300)},
  // One picture at a finer scale than the screen.
  async shoot(scale){cancelAnimationFrame(queued);queued=0;render(false,scale);const b=await new Promise(r=>canvas.toBlob(r,'image/png'));draw();return b},
  clear(){for(const it of items.values())drop(it);items.clear();draw()},
  // Move the view with the pointer: the point in the middle of the box follows it.
  shift(dx,dy){const {S,right,up,half}=camera(),k=2*half/size[1],m=[0,1,2].map(i=>(-dx*right[i]+dy*up[i])*k);view.pan[0]+=m[0]/S[0];view.pan[2]-=m[1]/S[2];view.pan[1]+=m[2]/S[1];draw(true)},
  zoomAt(f,x,y){const z=Math.max(.25,Math.min(60,view.zoom*f));f=z/view.zoom;const dx=(x-(size[0]+view.inset)/2)*(1-f),dy=(y-size[1]/2)*(1-f);view.zoom=z;me.shift(dx,dy)}};
 alive.add(me);ready(me);return me;
}
/* Geometry */
// One segment for each pair of points: [a, b, colour with alpha, half width in pixels].
const lines=list=>{const o=new Float32Array(list.length*11);list.forEach(([a,b,c,w=1],i)=>o.set([...a,...b,c[0],c[1],c[2],c[3]??1,w],i*11));return o};
const points=list=>{const o=new Float32Array(list.length*8);list.forEach(([p,c,w],i)=>o.set([...p,c[0],c[1],c[2],1,w],i*8));return o};
// Four corners, or several such faces.
function faces(list){const o=new Float32Array(list.length*32),k=new Uint32Array(list.length*6);list.forEach((q,f)=>{const n=unit(cross(q[1].map((v,i)=>v-q[0][i]),q[3].map((v,i)=>v-q[0][i])));q.forEach((p,i)=>o.set([...p,...n,0,0],(f*4+i)*8));k.set([0,1,2,0,2,3].map(i=>f*4+i),f*6)});return {data:o,index:k}}
// A surface over a grid of nx by ny depths. NaN leaves a hole.
function surface(nx,ny,X,Y,z,value,gone){
 const o=new Float32Array(nx*ny*8),k=[];
 for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const n=j*nx+i,a=Math.max(0,i-1),b=Math.min(nx-1,i+1),c=Math.max(0,j-1),d=Math.min(ny-1,j+1),q=v=>Number.isFinite(v)?v:z[n],gx=(q(z[j*nx+b])-q(z[j*nx+a]))/((X(b)-X(a))||1),gy=(q(z[d*nx+i])-q(z[c*nx+i]))/((Y(d)-Y(c))||1);o.set([X(i),Y(j),z[n],gx,gy,-1,value?value[n]:0,gone?gone[n]:0],n*8)}
 for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){const a=j*nx+i,q=[a,a+1,a+nx+1,a+nx];if(q.every(n=>Number.isFinite(z[n])))k.push(a,a+1,a+nx+1,a,a+nx+1,a+nx)}
 return {data:o,index:new Uint32Array(k)};
}
// Closed surface around the cells above a level. One vertex for each cell that the surface crosses.
function solid(f,nx,ny,nz,level,place){
 const at=(i,j,k)=>i<0||j<0||k<0||i>=nx||j>=ny||k>=nz?0:f[(j*nx+i)*nz+k],id=new Int32Array((nx+1)*(ny+1)*(nz+1)).fill(-1),verts=[],index=[],cell=(i,j,k)=>((j+1)*(nx+1)+i+1)*(nz+1)+k+1,corner=[];for(let c=0;c<8;c++)corner.push([c&1,c>>1&1,c>>2]);
 const edges=[];for(let a=0;a<8;a++)for(const b of [1,2,4])if(!(a&b))edges.push([a,a|b]);const v=new Float64Array(8);
 for(let j=-1;j<ny;j++)for(let i=-1;i<nx;i++)for(let k=-1;k<nz;k++){
  let m=0;for(let c=0;c<8;c++){v[c]=at(i+(c&1),j+(c>>1&1),k+(c>>2))-level;if(v[c]>0)m|=1<<c}if(!m||m===255)continue;
  const p=[0,0,0],g=[0,0,0];let n=0;for(const [a,b] of edges)if((v[a]>0)!==(v[b]>0)){const t=v[a]/(v[a]-v[b]);for(let d=0;d<3;d++)p[d]+=corner[a][d]+t*(corner[b][d]-corner[a][d]);n++}
  for(let c=0;c<8;c++)for(let d=0;d<3;d++)g[d]+=v[c]*(corner[c][d]?1:-1);id[cell(i,j,k)]=verts.length;verts.push([place([i+p[0]/n,j+p[1]/n,k+p[2]/n]),g]);
 }
 const quad=(a,b,c,d,flip)=>{const q=[a,b,c,d].map(v=>id[v]);if(q.some(v=>v<0))return;index.push(...(flip?[q[0],q[1],q[2],q[0],q[2],q[3]]:[q[0],q[2],q[1],q[0],q[3],q[2]]))};
 for(let j=-1;j<ny;j++)for(let i=-1;i<nx;i++)for(let k=-1;k<nz;k++){
  const a=at(i,j,k)>level;if(j>=0&&k>=0&&a!==at(i+1,j,k)>level)quad(cell(i,j-1,k-1),cell(i,j,k-1),cell(i,j,k),cell(i,j-1,k),a);if(i>=0&&k>=0&&a!==at(i,j+1,k)>level)quad(cell(i-1,j,k-1),cell(i-1,j,k),cell(i,j,k),cell(i,j,k-1),a);if(i>=0&&j>=0&&a!==at(i,j,k+1)>level)quad(cell(i-1,j-1,k),cell(i,j-1,k),cell(i,j,k),cell(i-1,j,k),a);
 }
 if(!verts.length)return null;const step=[place([1,0,0])[0]-place([0,0,0])[0]||1,place([0,1,0])[1]-place([0,0,0])[1]||1,place([0,0,1])[2]-place([0,0,0])[2]||1],o=new Float32Array(verts.length*8);verts.forEach(([p,g],n)=>o.set([...p,-g[0]/step[0],-g[1]/step[1],-g[2]/step[2],0,0],n*8));return {data:o,index:new Uint32Array(index)};
}
return {create,lines,points,faces,surface,solid,gpu,get why(){gpu();return failed}};
})();
