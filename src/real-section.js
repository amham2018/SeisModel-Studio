// Measured sections: SEG-Y reading, storage in the project, placement on the model and matching with the synthetic.
const realSection=(()=>{
 const need=(ok,text)=>{if(!ok)throw Error(text)},sizes={1:4,2:4,3:2,5:4,8:1},LIMIT=6e6,TRACES=20000;
 const standard={il:189,xl:193,x:181,y:185};
 // Revision 0 files leave the revision fields empty, and some systems write little-endian files. The format code tells them apart.
 async function open(file){
  need(file.size>3840,'This file is too short for SEG-Y.');const h=new DataView(await file.slice(3200,3600).arrayBuffer());
  let little=false,format=h.getUint16(24);if(!sizes[format]){format=h.getUint16(24,true);little=true}need(sizes[format],'Sample format '+h.getUint16(24)+' is not supported. Use IBM or IEEE float, or 8, 16 or 32 bit integers.');
  const ext=h.getInt16(304,little),revised=h.getUint8(little?301:300)>=1||h.getUint8(little?300:301)>=1;let start=3600;if(revised){need(ext>=0&&ext<=1000,'The number of extended headers is not known.');start+=3200*ext}
  need(file.size>=start+240,'This file has no traces.');const t=new DataView(await file.slice(start,start+240).arrayBuffer()),ns=h.getUint16(20,little)||t.getUint16(114,little),micro=h.getUint16(16,little)||t.getUint16(116,little);
  need(ns>=8,'The number of samples per trace is missing.');const stride=240+ns*sizes[format],count=(file.size-start)/stride;
  need(Number.isInteger(count),'Traces of different lengths are not supported, or the file is incomplete.');need(count<=4e6,'Use a file of 4 million traces or fewer.');
  return {file,little,format,start,ns,step:micro/1000,stride,count,feet:h.getUint16(54,little)===2};
 }
 const field=(v,o,little)=>v.getInt32(o,little);
 // One pass over the trace headers. Nothing else is kept from the file.
 async function scan(h,bytes=standard,progress=()=>{}){
  need(Object.values(bytes).every(b=>Number.isInteger(b)&&b>=1&&b<=237),'Header positions go from byte 1 to 237.');
  const n=h.count,out={il:new Int32Array(n),xl:new Int32Array(n),x:new Float64Array(n),y:new Float64Array(n),delay:new Int16Array(n),offsets:false,degrees:false},block=Math.max(1,Math.floor(8388608/h.stride));let first=null;
  for(let i=0;i<n;i+=block){
   if(progress(i/n)===false)throw Error('Reading stopped.');const m=Math.min(block,n-i),v=new DataView(await h.file.slice(h.start+i*h.stride,h.start+(i+m-1)*h.stride+240).arrayBuffer());
   for(let j=0;j<m;j++){
    const o=j*h.stride,k=i+j,q=v.getInt16(o+70,h.little)||1,scale=(q>0?q:-1/q)*(h.feet?.3048:1),own=v.getUint16(o+114,h.little),offset=field(v,o+36,h.little);
    need(!own||own===h.ns,'Trace '+(k+1)+' has '+own+' samples and the file header says '+h.ns+'.');
    out.il[k]=field(v,o+bytes.il-1,h.little);out.xl[k]=field(v,o+bytes.xl-1,h.little);out.x[k]=field(v,o+bytes.x-1,h.little)*scale;out.y[k]=field(v,o+bytes.y-1,h.little)*scale;out.delay[k]=v.getInt16(o+108,h.little);
    first??=offset;if(offset!==first)out.offsets=true;if([2,3].includes(v.getUint16(o+88,h.little)))out.degrees=true;
   }
  }
  const list=a=>[...new Set(a)].sort((p,q)=>p-q);out.ils=list(out.il);out.xls=list(out.xl);
  out.volume=out.ils.length>1&&out.xls.length>1&&out.ils.length*out.xls.length<=n*4&&out.ils.length<n&&out.xls.length<n;return out;
 }
 // Traces of a line in order: the file order, or one inline or crossline of a volume.
 function pick(s,{kind='file',line=0,first=1,last=0,every=1}={}){
  let ids;if(kind==='file')ids=Array.from({length:s.il.length},(_,i)=>i);
  else{const [on,by]=kind==='inline'?[s.il,s.xl]:[s.xl,s.il];ids=[];for(let i=0;i<on.length;i++)if(on[i]===line)ids.push(i);need(ids.length,'There is no '+kind+' '+line+' in this file.');ids.sort((a,b)=>by[a]-by[b]||a-b)}
  const end=last||ids.length;need([first,end,every].every(Number.isInteger)&&first>=1&&end<=ids.length&&end>first&&every>=1,'Choose traces between 1 and '+ids.length+'.');
  const out=ids.slice(first-1,end).filter((_,i)=>i%every===0);need(out.length>=2,'Keep at least 2 traces.');return out;
 }
 function reader(h){const {format:f,little:l}=h;return f===5?(v,o)=>v.getFloat32(o,l):f===2?(v,o)=>v.getInt32(o,l):f===3?(v,o)=>v.getInt16(o,l):f===8?(v,o)=>v.getInt8(o):(v,o)=>{const u=v.getUint32(o,l);return (u>>>31?-1:1)*(u&0xffffff)/16777216*16**((u>>>24&127)-64)}}
 // Samples of the chosen traces between two times (or depths), aligned on the earliest recording delay.
 async function read(h,s,ids,{from=0,to=Infinity,step=h.step,progress=()=>{}}={}){
  need(step>0&&step<=1000,'Enter the sample interval.');let low=Infinity,high=-Infinity;for(const i of ids){low=Math.min(low,s.delay[i]);high=Math.max(high,s.delay[i])}
  const total=h.ns+Math.round((high-low)/step),a=Math.max(0,Math.ceil((from-low)/step-1e-6)),b=Math.min(total-1,Math.floor((to-low)/step+1e-6)),ns=b-a+1,n=ids.length;need(ns>=16,'Keep at least 16 samples per trace.');
  need(n<=TRACES,'Keep '+TRACES.toLocaleString('en')+' traces or fewer.');need(n*ns<=LIMIT,(n*ns/1e6).toFixed(1)+' million samples. Keep 6 million or fewer: shorten the time range or keep fewer traces.');
  const values=new Float32Array(n*ns),order=Array.from(ids,(_,i)=>i).sort((p,q)=>ids[p]-ids[q]),get=reader(h),bytes=sizes[h.format];let peak=0;
  for(let i=0;i<n;){
   if(progress(i/n)===false)throw Error('Reading stopped.');let e=i+1;const at=ids[order[i]];while(e<n&&(ids[order[e]]-at+1)*h.stride<=8388608&&ids[order[e]]-at<4*(e-i+1))e++;
   const v=new DataView(await h.file.slice(h.start+at*h.stride,h.start+(ids[order[e-1]]+1)*h.stride).arrayBuffer());
   for(;i<e;i++){const k=order[i],o=(ids[k]-at)*h.stride+240,lead=Math.round((s.delay[ids[k]]-low)/step);for(let j=Math.max(0,a-lead);j<h.ns&&j+lead<=b;j++){const q=get(v,o+j*bytes);need(Number.isFinite(q),'Trace '+(ids[k]+1)+' contains invalid samples.');values[k*ns+j+lead-a]=q;peak=Math.max(peak,Math.abs(q))}}
  }
  need(peak>0&&Number.isFinite(peak),'The chosen traces contain only zeros.');
  let xy=null;const x=Float64Array.from(ids,i=>s.x[i]),y=Float64Array.from(ids,i=>s.y[i]);if(!s.degrees&&(Math.max(...x)-Math.min(...x)>1||Math.max(...y)-Math.min(...y)>1))xy={x,y};
  return {n,ns,step,t0:low+a*step,values,xy};
 }
 // Samples of a 3D survey, inline by inline: arr[(line * crosslines + crossline) * samples + sample]. Missing traces stay zero, and their position is unknown.
 async function volume(h,s,{ils,xls,from=-Infinity,to=Infinity,step=h.step,progress=()=>{}}){
  need(step>0&&step<=1000,'Enter the sample interval.');const I=new Map(ils.map((v,i)=>[v,i])),X=new Map(xls.map((v,i)=>[v,i])),nx=xls.length,ny=ils.length,want=new Int32Array(h.count).fill(-1);need(nx>1&&ny>1,'Keep at least two inlines and two crosslines.');
  let low=Infinity,high=-Infinity;for(let i=0;i<h.count;i++){const a=I.get(s.il[i]),b=X.get(s.xl[i]);if(a===undefined||b===undefined)continue;want[i]=a*nx+b;low=Math.min(low,s.delay[i]);high=Math.max(high,s.delay[i])}need(low<Infinity,'No trace lies in this range.');
  const total=h.ns+Math.round((high-low)/step),a=Math.max(0,Math.ceil((from-low)/step-1e-6)),b=Math.min(total-1,Math.floor((to-low)/step+1e-6)),ns=b-a+1;need(ns>=16,'Keep at least 16 samples per trace.');
  let values;try{values=new Float32Array(nx*ny*ns)}catch{throw Error('This volume does not fit in memory. Keep fewer lines or a shorter range.')}
  const x=new Float64Array(nx*ny).fill(NaN),y=new Float64Array(nx*ny).fill(NaN),get=reader(h),bytes=sizes[h.format],block=Math.max(1,Math.floor(8388608/h.stride));let peak=0,found=0;
  for(let i=0;i<h.count;i+=block){
   if(progress(i/h.count)===false)throw Error('Reading stopped.');const m=Math.min(block,h.count-i);let any=false;for(let j=0;j<m;j++)if(want[i+j]>=0){any=true;break}if(!any)continue;
   const v=new DataView(await h.file.slice(h.start+i*h.stride,h.start+(i+m)*h.stride).arrayBuffer());
   for(let j=0;j<m;j++){const k=want[i+j];if(k<0)continue;found++;x[k]=s.x[i+j];y[k]=s.y[i+j];const o=j*h.stride+240,lead=Math.round((s.delay[i+j]-low)/step);for(let q=Math.max(0,a-lead);q<h.ns&&q+lead<=b;q++){const w=get(v,o+q*bytes);need(Number.isFinite(w),'Trace '+(i+j+1)+' contains invalid samples.');values[k*ns+q+lead-a]=w;if(w>peak)peak=w;else if(-w>peak)peak=-w}}
  }
  need(peak>0,'The chosen traces contain only zeros.');return {nx,ny,ns,step,t0:low+a*step,values,x,y,found,peak};
 }
 const encode=a=>{const b=new Uint8Array(a.buffer,a.byteOffset,a.byteLength),parts=[];for(let i=0;i<b.length;i+=24576)parts.push(btoa(String.fromCharCode(...b.subarray(i,i+24576))));return parts.join('')};
 function decode(text,n){const bad='A real section in this project is damaged.';need(typeof text==='string'&&text.length===4*Math.ceil(4*n/3),bad);let s;try{s=atob(text)}catch{throw Error(bad)}const b=new Uint8Array(4*n);need(s.length===b.length,bad);for(let i=0;i<b.length;i++)b[i]=s.charCodeAt(i);return new Float32Array(b.buffer)}
 // Exact 32-bit samples as text. Coordinates are kept relative to the first trace, which holds millimetres.
 function pack(r){
  const out={id:crypto.randomUUID(),n:r.n,ns:r.ns,step:r.step,t0:r.t0,values:encode(r.values)};
  if(r.xy){out.origin=[r.xy.x[0],r.xy.y[0]];const q=new Float32Array(2*r.n);for(let i=0;i<r.n;i++){q[2*i]=r.xy.x[i]-out.origin[0];q[2*i+1]=r.xy.y[i]-out.origin[1]}out.xy=encode(q)}
  return out;
 }
 function unpack(d){const out={n:d.n,ns:d.ns,step:d.step,t0:d.t0,values:decode(d.values,d.n*d.ns),xy:null};if(d.xy){const q=decode(d.xy,2*d.n);out.xy={x:Float64Array.from({length:d.n},(_,i)=>q[2*i]+d.origin[0]),y:Float64Array.from({length:d.n},(_,i)=>q[2*i+1]+d.origin[1])}}return out}
 const distance=xy=>{const d=new Float64Array(xy.x.length);for(let i=1;i<d.length;i++)d[i]=d[i-1]+Math.hypot(xy.x[i]-xy.x[i-1],xy.y[i]-xy.y[i-1]);return d};
 const spacing=xy=>{const d=distance(xy);return d.at(-1)/(d.length-1)};
 const fresh=()=>({place:{mode:'map',start:0,spacing:25,inline:0,reverse:false},match:{shift:0,phase:0,scale:'rms',length:120,from:null,to:null}});
 function validate(data,known){
  if(data===undefined||data===null)return {list:[]};need(typeof data==='object'&&Array.isArray(data.list)&&data.list.length<=30,'Invalid real sections in this project.');let total=0;
  const list=data.list.map((s,i)=>{try{
   const d=s?.data;need(d&&typeof d.id==='string'&&/^[\w-]{8,64}$/.test(d.id),'Its data is missing.');let own;
   if(d.values===undefined){own=known(d.id);need(own,'Its data is not in the file.')}
   else{
    need(Number.isSafeInteger(d.n)&&d.n>=2&&d.n<=TRACES&&Number.isSafeInteger(d.ns)&&d.ns>=16&&d.n*d.ns<=LIMIT&&d.step>0&&d.step<=1000&&Number.isFinite(d.t0),'Invalid size.');
    own={id:d.id,n:d.n,ns:d.ns,step:d.step,t0:d.t0,values:d.values};if(d.xy!==undefined){need(Array.isArray(d.origin)&&d.origin.length===2&&d.origin.every(Number.isFinite),'Invalid coordinates.');own.origin=[...d.origin];own.xy=d.xy}
    const open=known(d.id);if(open&&JSON.stringify(open)===JSON.stringify(own))own=open;else{const u=unpack(own);need(u.values.every(Number.isFinite)&&(!u.xy||u.xy.x.every(Number.isFinite)&&u.xy.y.every(Number.isFinite)),'Invalid samples.');if(open)own.id=crypto.randomUUID()}
   }
   total+=own.n*own.ns;const p=s.place||{},m=s.match||{},f=fresh(),number=(v,d,lo,hi)=>Number.isFinite(v)&&v>=lo&&v<=hi?v:d;
   const lines=realHorizons.validate(s.horizons,own.n);
   return {...(lines.length?{horizons:lines}:{}),id:typeof s.id==='string'&&/^[\w-]{1,64}$/.test(s.id)?s.id:crypto.randomUUID(),name:(typeof s.name==='string'?s.name:'').trim().slice(0,60)||'Section '+(i+1),source:typeof s.source==='string'?s.source.slice(0,200):'',domain:s.domain==='Depth'?'Depth':'Time',data:own,
    place:{mode:p.mode==='line'||!own.xy?'line':'map',start:number(p.start,f.place.start,-1e6,1e6),spacing:number(p.spacing,f.place.spacing,.01,1e4),inline:number(p.inline,0,0,1e5),reverse:p.reverse===true},
    match:{shift:number(m.shift,0,-5000,5000),phase:number(m.phase,0,-180,180),scale:['none','rms','least','filter'].includes(m.scale)?m.scale:'rms',length:number(m.length,120,8,1000),from:number(m.from,null,-1e5,1e5),to:number(m.to,null,-1e5,1e5)}};
  }catch(e){throw Error(e.message+' Check real section '+(i+1)+' in this project.')}});
  need(total<=LIMIT,'The real sections hold more than 6 million samples.');need(new Set(list.map(s=>s.id)).size===list.length,'Two real sections in this project share one identity.');return {list};
 }
 // Position of every trace in metres along (u) and across (v) the model survey.
 function positions(d,place,c){
  const u=new Float64Array(d.n),v=new Float64Array(d.n);
  if(place.mode==='map'&&d.xy){const a=c.az*Math.PI/180,s=Math.sin(a),k=Math.cos(a);for(let i=0;i<d.n;i++){const x=d.xy.x[i]-c.x0,y=d.xy.y[i]-c.y0;u[i]=x*s+y*k;v[i]=x*k-y*s}}
  else for(let i=0;i<d.n;i++){u[i]=place.start+place.spacing*(place.reverse?d.n-1-i:i);v[i]=place.inline*c.dy}
  return {u,v};
 }
 // Model bin under every trace, -1 outside. A 2D model has no width: traces are projected on its line from up to a quarter of its length, and the distance is reported.
 function bins(p,c){let off=0;const side=c.nx*c.dx/4;const at=Int32Array.from(p.u,(u,i)=>{const x=Math.round(u/c.dx),y=c.ny>1?Math.round(p.v[i]/c.dy):0;if(x<0||y<0||x>=c.nx||y>=c.ny||c.ny<2&&Math.abs(p.v[i])>side)return -1;if(c.ny<2)off=Math.max(off,Math.abs(p.v[i]));return y*c.nx+x});return {at,off,inside:at.reduce((n,k)=>n+(k>=0),0)}}
 // Constant phase rotation of one trace, with room at both ends against wrap-around.
 function rotate(a,degrees){
  if(!degrees)return a;let size=64;while(size<2*a.length)size*=2;const re=new Float64Array(size),im=new Float64Array(size);re.set(a);spectra.fft(re,im);for(let k=1;k<size/2;k++){re[k]*=2;im[k]*=2}re.fill(0,size/2+1);im.fill(0,size/2+1);spectra.fft(re,im,true);
  const c=Math.cos(degrees*Math.PI/180),s=Math.sin(degrees*Math.PI/180);return Float64Array.from(a,(_,i)=>re[i]*c-im[i]*s);
 }
 // Up to count live traces, evenly spread over the section.
 const some=(use,count)=>{const all=[];use.forEach((k,i)=>{if(k>=0)all.push(i)});const step=Math.max(1,all.length/count);return Array.from({length:Math.min(count,all.length)},(_,i)=>all[Math.floor(i*step)])};
 // Least-squares filter that turns the synthetic into the real section, from all chosen traces together.
 function matching(real,syn,ns,use,from,to,half){
  const m=2*half+1,auto=new Float64Array(m),cross=new Float64Array(m),n=to-from+1;need(n>=2*m,'The window must be at least twice as long as the filter.');
  for(const i of some(use,300)){const o=i*ns+from;for(let k=0;k<m;k++){let s=0;for(let j=k;j<n;j++)s+=syn[o+j]*syn[o+j-k];auto[k]+=s}for(let k=-half;k<=half;k++){let s=0;for(let j=Math.max(0,k);j<Math.min(n,n+k);j++)s+=real[o+j]*syn[o+j-k];cross[k+half]+=s}}
  need(auto[0]>0,'The synthetic is zero in the window.');auto[0]*=1.001;
  // Levinson recursion for symmetric Toeplitz equations.
  const f=new Float64Array(m),a=new Float64Array(m);a[0]=1;let e=auto[0];f[0]=cross[0]/e;
  for(let k=1;k<m;k++){let q=0;for(let j=0;j<k;j++)q+=a[j]*auto[k-j];const r=-q/e,b=a.slice(0,k+1);for(let j=0;j<=k;j++)a[j]=b[j]+r*b[k-j];e*=1-r*r;let g=0;for(let j=0;j<k;j++)g+=f[j]*auto[k-j];const w=(cross[k]-g)/e;for(let j=0;j<=k;j++)f[j]+=w*a[k-j]}
  return f;
 }
 const filtered=(syn,ns,f)=>{const out=new Float32Array(syn.length),h=(f.length-1)/2;for(let o=0;o<syn.length;o+=ns)for(let j=0;j<ns;j++){let s=0;for(let k=Math.max(0,j+h-ns+1);k<f.length&&k<=j+h;k++)s+=f[k]*syn[o+j+h-k];out[o+j]=s}return out};
 // Scaled synthetic, difference and match measures inside a window of samples. use[i] is negative where the model has no trace.
 function match(real,syn,ns,use,{scale='rms',half=15,from=0,to=ns-1}){
  need(to-from>=15,'Choose a window of 16 samples or more.');let aa=0,bb=0,ab=0,filter=null;const n=use.length,sums=(s,fn)=>{for(let i=0;i<n;i++)if(use[i]>=0){let x=0,y=0,z=0;for(let j=i*ns+from;j<=i*ns+to;j++){x+=s[j]*s[j];y+=real[j]*real[j];z+=s[j]*real[j]}fn(i,x,y,z)}};
  if(scale==='filter'){filter=matching(real,syn,ns,use,from,to,half);syn=filtered(syn,ns,filter)}else sums(syn,(i,x,y,z)=>{aa+=x;bb+=y;ab+=z});
  const gain=filter||scale==='none'?1:aa?scale==='rms'?Math.sqrt(bb/aa):ab/aa:0,out=new Float32Array(syn.length),diff=new Float32Array(syn.length),r=new Float64Array(n).fill(NaN);
  for(let i=0;i<n;i++)if(use[i]>=0)for(let j=i*ns;j<(i+1)*ns;j++){out[j]=gain*syn[j];diff[j]=real[j]-out[j]}
  aa=bb=ab=0;sums(out,(i,x,y,z)=>{aa+=x;bb+=y;ab+=z;if(x&&y)r[i]=z/Math.sqrt(x*y)});
  return {synthetic:out,difference:diff,gain,filter,traces:r,r:aa&&bb?ab/Math.sqrt(aa*bb):0,nrms:aa+bb?200*Math.sqrt(Math.max(0,aa+bb-2*ab))/(Math.sqrt(aa)+Math.sqrt(bb)):0,explained:bb?1-(aa+bb-2*ab)/bb:0};
 }
 // Shift and constant phase that fit all traces best: the peak of the cross-correlation envelope and its phase.
 function best(real,syn,ns,use,from,to,reach){
  const c=new Float64Array(2*reach+1),h=new Float64Array(2*reach+1);
  for(const i of some(use,200)){const a=syn.subarray(i*ns,(i+1)*ns),b=rotate(a,-90);let power=0;for(let j=from;j<=to;j++)power+=real[i*ns+j]**2;if(!power)continue;
   for(let k=-reach;k<=reach;k++){let x=0,y=0;for(let j=Math.max(from,k);j<=Math.min(to,ns-1+k);j++){const q=real[i*ns+j];x+=q*a[j-k];y+=q*b[j-k]}c[k+reach]+=x;h[k+reach]+=y}}
  let k=0,top=-1;for(let i=0;i<c.length;i++){const q=Math.hypot(c[i],h[i]);if(q>top){top=q;k=i}}need(top>0,'No match was found in this window.');
  let lag=k-reach;if(k&&k<c.length-1){const q=i=>Math.hypot(c[i],h[i]),d=q(k-1)-2*q(k)+q(k+1);if(d<0)lag+=.5*(q(k-1)-q(k+1))/d}
  return {lag,phase:-Math.atan2(h[k],c[k])*180/Math.PI,edge:!k||k===c.length-1};
 }
 return {standard,LIMIT,open,scan,pick,read,volume,pack,unpack,validate,fresh,distance,spacing,positions,bins,rotate,match,best};
})();
