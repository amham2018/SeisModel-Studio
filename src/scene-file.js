/* A scene as one binary glTF file, which presentation and 3D programs open. Depth keeps the scale of the view. */
async function studioSceneFile(scene,title){
 'use strict';
 const {lo,hi}=scene.box,s=2/Math.max(hi[0]-lo[0],hi[1]-lo[1]),S=[s,s,s*scene.view.tall],mid=lo.map((v,i)=>(v+hi[i])/2),place=p=>[(p[0]-mid[0])*S[0],(mid[2]-p[2])*S[2],(p[1]-mid[1])*S[1]];
 const gltf={asset:{version:'2.0',generator:title},scene:0,scenes:[{nodes:[]}],nodes:[],meshes:[],materials:[],accessors:[],bufferViews:[],buffers:[],extensionsUsed:['KHR_materials_unlit']},parts=[];let size=0;
 const add=(bytes,target)=>{const pad=(4-bytes.byteLength%4)%4;gltf.bufferViews.push({buffer:0,byteOffset:size,byteLength:bytes.byteLength,...(target?{target}:{})});parts.push(bytes,new Uint8Array(pad));size+=bytes.byteLength+pad;return gltf.bufferViews.length-1};
 const column=(data,n,type)=>{const a={bufferView:add(data,type==='SCALAR'?34963:34962),componentType:type==='SCALAR'?5125:5126,count:data.length/n,type};if(type==='VEC3'){a.min=[0,1,2].map(i=>data.reduce((m,v,k)=>k%3===i&&v<m?v:m,Infinity));a.max=[0,1,2].map(i=>data.reduce((m,v,k)=>k%3===i&&v>m?v:m,-Infinity))}gltf.accessors.push(a);return gltf.accessors.length-1};
 async function image(it){
  const {width:w,height:h,data,values}=it.image,W=Math.min(w,2048),H=Math.min(h,2048),cv=document.createElement('canvas');cv.width=W;cv.height=H;const g=cv.getContext('2d'),o=g.createImageData(W,H);
  for(let j=0;j<H;j++)for(let i=0;i<W;i++){const k=Math.floor(j*h/H)*w+Math.floor(i*w/W),t=(j*W+i)*4;if(values){const m=Math.round((Math.max(-1,Math.min(1,values[k]*(it.gain??1)))*.5+.5)*255)*4;for(let c=0;c<3;c++)o.data[t+c]=it.lut[m+c]}else for(let c=0;c<3;c++)o.data[t+c]=data[k*4+c];o.data[t+3]=255}
  g.putImageData(o,0,0);const b=await new Promise(r=>cv.toBlob(r,'image/png'));gltf.images??=[];gltf.textures??=[];gltf.samplers=[{wrapS:33071,wrapT:33071}];gltf.images.push({bufferView:add(new Uint8Array(await b.arrayBuffer())),mimeType:'image/png'});gltf.textures.push({source:gltf.images.length-1,sampler:0});return gltf.textures.length-1;
 }
 // A flat face is cut exactly where the open corner begins.
 function pieces(it){
  const c=it.cut,d=it.data;if(d.length!==32||!c)return it;const P=[0,1,2,3].map(i=>[d[i*8],d[i*8+1],d[i*8+2]]),along=(a,b)=>{const i=[0,1,2].find(i=>a[i]!==b[i]);return [0,...(i===undefined?[]:[c[0][i],c[1][i]].map(v=>(v-a[i])/(b[i]-a[i])).filter(t=>t>0&&t<1)),1].sort((x,y)=>x-y)},U=along(P[0],P[1]),W=along(P[0],P[3]),list=[],at=(u,w)=>P[0].map((v,i)=>v+u*(P[1][i]-v)+w*(P[3][i]-v));
  for(let i=1;i<U.length;i++)for(let j=1;j<W.length;j++)list.push([at(U[i-1],W[j-1]),at(U[i],W[j-1]),at(U[i],W[j]),at(U[i-1],W[j])]);return {...it,...studioScene.faces(list)};
 }
 async function mesh(it,name){
  const {data:d,index:k}=it=pieces(it),n=d.length/8,use=new Int32Array(n).fill(-1),index=[],P=[],N=[],T=[],textured=!!it.image,cut=it.cut;
  const point=i=>[d[i*8],d[i*8+1],d[i*8+2]],vertex=i=>{if(use[i]>=0)return use[i];const p=point(i),q=place(p),l=[d[i*8+3]/S[0],-d[i*8+5]/S[2],d[i*8+4]/S[1]],m=Math.hypot(...l);P.push(...q);N.push(...(m>1e-12?l.map(v=>v/m):[0,1,0]));if(textured)T.push(...(it.map?it.map.map(r=>r[0]*p[0]+r[1]*p[1]+r[2]*p[2]+r[3]):[d[i*8+6]*.996+.002,.5]));return use[i]=P.length/3-1};
  for(let t=0;t<k.length;t+=3){const a=k[t],b=k[t+1],c=k[t+2];if(d[a*8+7]>.5||d[b*8+7]>.5||d[c*8+7]>.5)continue;const A=point(a),B=point(b),C=point(c);if(cut){const m=A.map((v,i)=>(v+B[i]+C[i])/3);if(m.every((v,i)=>v>cut[0][i]&&v<cut[1][i]))continue}
   const v=[vertex(a),vertex(b),vertex(c)],[p,q,r]=v.map(i=>P.slice(i*3,i*3+3)),e=q.map((x,i)=>x-p[i]),f=r.map((x,i)=>x-p[i]),face=[e[1]*f[2]-e[2]*f[1],e[2]*f[0]-e[0]*f[2],e[0]*f[1]-e[1]*f[0]],o=face.reduce((s,x,i)=>s+x*N[v[0]*3+i],0);index.push(v[0],...(o<0?[v[2],v[1]]:[v[1],v[2]]))}
  if(!index.length)return;const attributes={POSITION:column(new Float32Array(P),3,'VEC3'),NORMAL:column(new Float32Array(N),3,'VEC3')};if(textured)attributes.TEXCOORD_0=column(new Float32Array(T),2,'VEC2');const indices=column(new Uint32Array(index),1,'SCALAR'),line=v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4;
  gltf.materials.push({name,doubleSided:true,pbrMetallicRoughness:{metallicFactor:0,roughnessFactor:.85,...(textured?{baseColorTexture:{index:await image(it)}}:{}),baseColorFactor:[...(textured?[1,1,1]:it.color.map(line)),it.alpha]},...(it.alpha<1?{alphaMode:'BLEND'}:{}),...(it.flat?{extensions:{KHR_materials_unlit:{}}}:{})});
  gltf.meshes.push({name,primitives:[{attributes,indices,material:gltf.materials.length-1}]});gltf.nodes.push({name,mesh:gltf.meshes.length-1});gltf.scenes[0].nodes.push(gltf.nodes.length-1);
 }
 // Lines become thin rods, one part for each colour.
 async function rods(it,name,r){
  const sets=new Map(),d=it.data;for(let i=0;i<d.length;i+=11){const key=[d[i+6],d[i+7],d[i+8]].map(v=>v.toFixed(2)).join();if(!sets.has(key))sets.set(key,[]);sets.get(key).push(i)}
  for(const [key,list] of [...sets].slice(0,40)){const v=[],index=[];for(const i of list){const a=[...d.slice(i,i+3)],b=[...d.slice(i+3,i+6)],A=a.map((x,k)=>x*S[k]),B=b.map((x,k)=>x*S[k]),t=B.map((x,k)=>x-A[k]),l=Math.hypot(...t);if(l<1e-9)continue;const u=t.map(x=>x/l),w=Math.abs(u[2])<.9?[u[1],-u[0],0]:[0,u[2],-u[1]],wl=Math.hypot(...w),e=w.map(x=>x/wl),f=[u[1]*e[2]-u[2]*e[1],u[2]*e[0]-u[0]*e[2],u[0]*e[1]-u[1]*e[0]],first=v.length/8;
    for(let k=0;k<6;k++){const n=e.map((x,m)=>x*Math.cos(k*Math.PI/3)+f[m]*Math.sin(k*Math.PI/3));for(const p of [A,B])v.push(...p.map((x,m)=>(x+n[m]*r)/S[m]),...n.map((x,m)=>x*S[m]),0,0)}
    for(let k=0;k<6;k++){const p=first+k*2,q=first+(k+1)%6*2;index.push(p,q,q+1,p,q+1,p+1)}}
   if(index.length)await mesh({data:new Float32Array(v),index:new Uint32Array(index),color:key.split(',').map(Number),alpha:1},name)}
 }
 const shown=[...scene.items.values()].filter(i=>i.show&&i.alpha>0);
 for(const it of shown){if(it.kind==='mesh'&&!/D$/.test(it.id))await mesh(it,it.name||it.id);else if(it.kind==='line'&&(it.id==='wells'||it.id==='rays'))await rods(it,it.id,it.id==='wells'?.008:.003)}
 gltf.buffers=[{byteLength:size}];const text=new TextEncoder().encode(JSON.stringify(gltf)),room=(4-text.length%4)%4,head=new DataView(new ArrayBuffer(20)),bin=new DataView(new ArrayBuffer(8));
 [0x46546C67,2,28+text.length+room+size,text.length+room,0x4E4F534A].forEach((v,i)=>head.setUint32(i*4,v,true));bin.setUint32(0,size,true);bin.setUint32(4,0x004E4942,true);
 return {parts:[head.buffer,text,new Uint8Array(room).fill(32),bin.buffer,...parts],count:gltf.meshes.length};
}
