// Read one fixed-length trace by byte offset, never buffer the entire survey.
const fieldData=(()=>{
 function requireValue(ok,msg){if(!ok)throw Error(msg)}
 async function layout(file,index){
  const header=new DataView(await file.slice(3200,3600).arrayBuffer());
  requireValue(header.byteLength===400,'Incomplete binary header.');
  const format=header.getUint16(24),ns=header.getUint16(20),step=header.getUint16(16)/1000,ext=header.getInt16(304);
  requireValue([1,5].includes(format)&&ns&&step&&ext>=0&&header.getUint16(300)===256&&header.getUint16(302)===1,'Requires fixed-length big-endian SEG-Y Rev 1, IBM or IEEE float, with known extended header count.');
  const start=3600+3200*ext,stride=240+4*ns,count=(file.size-start)/stride;
  requireValue(Number.isInteger(count)&&Number.isInteger(index)&&index<count&&index>=0,'Check zero-based trace number and fixed record size. Trace count '+count);
  return {count,start,stride,format,ns,step,measurement:header.getUint16(54)};
 }
 function decode(v,{count,format,ns,step},depth){
  requireValue(v.getUint16(114)===ns&&v.getUint16(116)===Math.round(step*1000),'Trace sampling disagrees with binary header.');
  const scalar=v.getInt16(70)||1,scale=scalar>0?scalar:-1/scalar;
  // SEG-Y Rev 1, trace bytes 71–72. Zero implies unity.
  const validScalar=[1,10,100,1000,10000].includes(Math.abs(scalar));
  const arr=Float64Array.from({length:ns},(_,i)=>{
   const k=240+4*i,u=v.getUint32(k);
   const x=format===5?v.getFloat32(k):(u>>>31?-1:1)*(u&0xffffff)/16777216*16**(((u>>>24)&127)-64);
   requireValue(Number.isFinite(x),'Non-finite trace value.');return x;
  });
  const code=v.getInt16(28),offset=v.getInt32(36),units=v.getUint16(88);
  const x=v.getInt32(180)*scale,y=v.getInt32(184)*scale;
  const zero=arr.every(z=>z===0),constant=arr.every(z=>z===arr[0]);
  const status=['Unspecified','Seismic','Dead','Dummy','Time break','Uphole','Sweep','Timing','Water break'][code]||'Other';
  return {validScalar,arr,step,depth,code,offset,x,y,units,zero,constant,status,il:v.getInt32(188),xl:v.getInt32(192),delay:v.getInt16(108),summary:(validScalar?'':'Nonstandard coordinate scalar '+scalar+' (unverified XY) / ')+count+' traces / '+ns+' samples / '+step+(depth?' m':' ms')+' / IL '+v.getInt32(188)+' / XL '+v.getInt32(192)+' / CDP XY '+v.getInt32(180)*scale+', '+v.getInt32(184)*scale+' (header units) / delay '+v.getInt16(108)+' ms / '+status+' / Offset '+offset+(zero?' / Zero amplitude':constant?' / Constant amplitude':'')};
 }
 async function segy(file,index,depth){
  const h=await layout(file,index),pos=h.start+h.stride*index;
  return decode(new DataView(await file.slice(pos,pos+h.stride).arrayBuffer()),h,depth);
 }
 // Keep only the two standard Rev 1 line numbers, never the whole sample cube.
 async function survey(file,progress=()=>{}){
  const h=await layout(file,0);
  requireValue(h.count<=1000000,'Indexing supports up to one million traces. Use file order for larger surveys.');
  const il=new Int32Array(h.count),xl=new Int32Array(h.count);
  const block=Math.max(1,Math.floor(4194304/h.stride));
  for(let i=0;i<h.count;i+=block){
   progress(i,h.count);
   const n=Math.min(block,h.count-i),pos=h.start+i*h.stride;
   const v=new DataView(await file.slice(pos,pos+n*h.stride).arrayBuffer());
   for(let j=0;j<n;j++){
    const k=j*h.stride;
    requireValue(v.getUint16(k+114)===h.ns&&v.getUint16(k+116)===Math.round(h.step*1000),'Sampling mismatch at trace '+(i+j));
    il[i+j]=v.getInt32(k+188);
    xl[i+j]=v.getInt32(k+192);
   }
  }
  progress(h.count,h.count);
  function unique(a){
   const sorted=a.slice().sort();
   let end=1;
   for(let i=1;i<a.length;i++)if(sorted[i]!==sorted[end-1])sorted[end++]=sorted[i];
   // A subarray would retain a full trace-sized buffer for each line list.
   return end===sorted.length?sorted:sorted.slice(0,end);
  }
  const lines=[unique(il),unique(xl)];
  requireValue(lines.some(a=>a.length>1),'No varying inline or crossline headers. Use file order.');
  return {file,h,axes:[il,xl],lines};
 }
 async function lineSection(index,axis,line,start,width,depth){
  const {file,h,axes}=index;
  const along=axes[axis],across=axes[1-axis],ids=new Uint32Array(h.count);
  let count=0;
  for(let i=0;i<h.count;i++)if(along[i]===line)ids[count++]=i;
  requireValue(count,'Line not found. Select an available line number.');
  requireValue(Number.isInteger(start)&&start>=0&&start<count,'First position must be between 0 and '+(count-1)+'.');
  const order=ids.subarray(0,count).sort((a,b)=>across[a]-across[b]||a-b);
  const result=await section(file,start,width,depth,order);
  const names=['Inline','Crossline'];
  // Move the varying coordinate to the first column for section and QC plots.
  const col=4-axis;
  result.labels.splice(col,1);
  result.labels.unshift(names[1-axis]+' number');
  for(const r of result.rows){
   r.splice(col,1);
   r.unshift(across[r[0]]);
  }
  result.image.traceColumn=1;
  result.note=names[axis]+' '+line+' / '+result.rows.length+' of '+count+' records sorted by '+names[1-axis].toLowerCase()+'. Equal display spacing. '+
   (order.some((v,i)=>i>0&&across[v]===across[order[i-1]])?'Repeated bins retained. ':'')+result.note;
  return result;
 }
 async function section(file,index,width,depth,order){
  const h=await layout(file,index);
  requireValue(Number.isInteger(width)&&width>=1&&width<=256,'Choose 1 to 256 traces.');
  const n=Math.min(width,(order?.length??h.count)-index,Math.floor(1048576/h.ns));
  const pos=h.start+h.stride*index;
  const buffer=order?null:await file.slice(pos,pos+n*h.stride).arrayBuffer();
  const selected=[];
  if(order){
   // Group adjacent file records, then restore display order without copying samples.
   const slots=Array.from({length:n},(_,i)=>i);
   const id=i=>order[index+slots[i]];
   slots.sort((a,b)=>order[index+a]-order[index+b]);
   const reads=[];
   for(let first=0;first<n;){
    const begin=first,offset=h.start+id(begin)*h.stride;
    first++;
    while(first<n&&id(first)===id(first-1)+1)first++;
    const end=first;
    reads.push(file.slice(offset,offset+(end-begin)*h.stride).arrayBuffer().then(data=>{
     for(let i=begin;i<end;i++)selected[slots[i]]=new DataView(data,(i-begin)*h.stride,h.stride);
    }));
   }
   await Promise.all(reads);
  }
  const traces=[],rows=[];
  let invalidScalars=0,dead=0,power=0,flagged=0,flat=0,nonseismic=0;
  for(let i=0;i<n;i++){
   const g=decode(order?selected[i]:new DataView(buffer,i*h.stride,h.stride),h,depth);
   let sum=0,peak=0;
   for(const x of g.arr){sum+=x*x;peak=Math.max(peak,Math.abs(x))}
   if(!g.validScalar)invalidScalars++;
   if(g.zero||g.code===2)dead++;
   if(g.code===2)flagged++;
   if(g.constant&&!g.zero)flat++;
   if(g.code>2)nonseismic++;
   power+=sum;
   traces.push(g.arr);
   rows.push([order?order[index+i]:index+i,Math.sqrt(sum/h.ns),peak,g.il,g.xl,g.delay,Number(g.zero||g.code===2),g.code,Number(g.zero),Number(g.constant),g.offset,g.x,g.y,g.units]);
  }
  const mixed=rows.some(r=>r[5]!==rows[0][5]);
  return {labels:['Trace','RMS','Peak |A|','Inline','Crossline','Delay (ms)','Dead','Trace code','Zero','Constant','Offset (header)','CDP X','CDP Y','Unit code'],rows,
   image:{traces,step:h.step,depth,rms:Math.sqrt(power/(n*h.ns))},
   note:(invalidScalars?invalidScalars+' traces with nonstandard coordinate scalars. CDP XY unverified. ':'')+(order?'':n+' of '+h.count+' traces in file order / ')+dead+' dead / '+flagged+' header dead / '+flat+' nonzero constant / '+nonseismic+' other codes / '+h.ns+' samples per trace. '+
    (mixed?'Variable delays. Traces aligned by sample index. ':'')+'Click a trace to inspect it. Display clips at ±3 section RMS.'};
 }
 function geometry(xy,nx,ny,unit,measurement,validScalars){
  const fallback=reason=>({dx:1,dy:1,summary:'Bin spacing only / '+reason});
  if(!validScalars)return fallback('Nonstandard coordinate scalar');
  if(unit!==1||![1,2].includes(measurement))return fallback('Unverified coordinate units');
  const factor=measurement===2?.3048:1;
  const base=xy[0],north=xy[1];
  const ax=(xy[2*nx-2]-base)/(nx-1),ay=(xy[2*nx-1]-north)/(nx-1);
  const bx=(xy[2*nx*(ny-1)]-base)/(ny-1),by=(xy[2*nx*(ny-1)+1]-north)/(ny-1);
  const dx=Math.hypot(ax,ay),dy=Math.hypot(bx,by);
  if(!dx||!dy||Math.abs(ax*bx+ay*by)>.01*dx*dy)return fallback('Degenerate or skew grid');
  for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){
   const i=2*(y*nx+x);
   const residual=Math.hypot(xy[i]-base-x*ax-y*bx,xy[i+1]-north-x*ay-y*by);
   if(residual>.02*Math.min(dx,dy))return fallback('Irregular CDP coordinates');
  }
  const azimuth=(Math.atan2(ax,ay)*180/Math.PI+360)%360;
  return {dx:dx*factor,dy:dy*factor,azimuth,origin:[base*factor,north*factor],vectors:[ax,ay,bx,by].map(x=>x*factor),
   summary:'XL '+(dx*factor).toFixed(2)+' m / IL '+(dy*factor).toFixed(2)+' m / +XL grid azimuth '+azimuth.toFixed(1)+'°'};
 }
 // A cube must have exactly one trace per bin. Never invent samples for gaps.
 async function cube(survey,{il,xl,ny,nx,depth},progress=()=>{}){
  const {lines,axes,h,file}=survey;
  const y0=lines[0].indexOf(il),x0=lines[1].indexOf(xl);
  requireValue(y0>=0&&x0>=0,'Choose existing starting inline and crossline numbers.');
  requireValue([nx,ny].every(n=>Number.isInteger(n)&&n>=2)&&nx+x0<=lines[1].length&&ny+y0<=lines[0].length,'Select at least two lines per axis within the survey.');
  const samples=nx*ny*h.ns;
  requireValue(h.ns>=2&&samples<=16777216&&nx*ny<=h.count,'Choose a smaller rectangle with complete coverage and at most 16,777,216 samples.');
  const increments=lines.map((a,i)=>{
   const first=i?x0:y0,n=i?nx:ny,step=a[first+1]-a[first];
   for(let j=2;j<n;j++)requireValue(a[first+j]-a[first+j-1]===step,'Irregular line numbering. Select a regular subset.');
   return step;
  });
  const ids=new Int32Array(nx*ny).fill(-1),bins=new Int32Array(ids.length);
  let found=0;
  for(let j=0;j<h.count;j++){
   const x=(axes[1][j]-xl)/increments[1],y=(axes[0][j]-il)/increments[0];
   if(x<0||y<0||x>=nx||y>=ny)continue;
   const bin=y*nx+x;
   requireValue(ids[bin]===-1,'Duplicate traces at IL '+axes[0][j]+' / XL '+axes[1][j]+'. Select a single-fold subset.');
   ids[bin]=j;bins[found++]=bin;
  }
  requireValue(found===ids.length,(ids.length-found)+' missing bins. Choose a complete rectangle.');
  const arr=new Float32Array(samples),block=Math.max(1,Math.floor(4194304/h.stride));
  const xy=new Float64Array(nx*ny*2);
  let validScalars=true,peak=0,delay,done=0,unit,offset,zeros=0;
  // bins follows file order. Coalesce nearby traces up to 4 MiB,
  // limiting each span to twice the selected bytes and trimming its tail.
  for(let j=0;j<found;){
   progress(done,found);
   const first=ids[bins[j]],pos=h.start+first*h.stride;
   let end=j+1;
   while(end<found){
    const span=ids[bins[end]]-first+1;
    if(span>block||span>2*(end-j+1))break;
    end++;
   }
   const stop=h.start+(ids[bins[end-1]]+1)*h.stride;
   const buffer=await file.slice(pos,stop).arrayBuffer();
   for(let i=j;i<end;i++){
    const bin=bins[i],k=ids[bin];
    const g=decode(new DataView(buffer,(k-first)*h.stride,h.stride),h,depth);
    requireValue(g.code===0||g.code===1,'Trace '+k+' has code '+g.code+' ('+g.status+'). Review flagged channels before loading a cube.');
    if(g.zero)zeros++;
    if(!g.validScalar)validScalars=false;
    unit??=g.units;
    if(unit!==g.units)unit=-1;
    offset??=g.offset;
    requireValue(g.offset===offset,'Mixed offsets in this selection. Separate gathers or stack before volume display.');
    xy[2*bin]=g.x;xy[2*bin+1]=g.y;
    delay??=g.delay;
    requireValue(g.delay===delay,'Recording delays vary. Align traces before opening the cube.');
    const off=bin*h.ns;
    arr.set(g.arr,off);
    for(let s=0;s<h.ns;s++)peak=Math.max(peak,Math.abs(arr[off+s]));
    done++;
   }
   j=end;
  }
  progress(done,found);
  requireValue(Number.isFinite(peak)&&peak>0,'No usable float32 amplitudes in this window.');
  const grid=geometry(xy,nx,ny,unit,h.measurement,validScalars);
  return {arr,peak,field:{ids,increments,delay,grid,zeros,offset},c:{il,xl,nx,ny,ns:h.ns,dx:grid.dx,dy:grid.dy,dt:h.step,dz:h.step,domain:depth?'Depth':'Time',nout:1}};
 }
 // Small in-memory Rev 1 example exercises the same indexing and loading path.
 function example(){
  const nx=64,ny=48,ns=256,stride=240+4*ns;
  const bytes=new Uint8Array(3600+nx*ny*stride),v=new DataView(bytes.buffer);
  bytes.fill(32,0,3200);
  bytes.set(new TextEncoder().encode('C01 SEISMODEL STUDIO SYNTHETIC FAULT EXAMPLE / TIME IN MS'));
  for(const [offset,value] of [[3216,2000],[3220,ns],[3224,5],[3500,256],[3502,1]])v.setUint16(offset,value);
  v.setUint16(3254,1);
  for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){
   const id=y*nx+x,base=3600+id*stride;
   for(const [k,value] of [[0,id+1],[4,id+1],[188,1000+y],[192,2000+x]])v.setInt32(base+k,value);
   v.setUint16(base+88,1);v.setInt32(base+180,500000+x*25);v.setInt32(base+184,3000000+y*20);
   v.setUint16(base+28,1);v.setUint16(base+114,ns);v.setUint16(base+116,2000);
   const fold=13*Math.sin(x/13+y/22)+7*Math.cos(y/9);
   const fault=x>26+.28*y?13:0;
   for(const [t,amp] of [[38,.08],[65,-.06],[90,.11],[107,-.13],[133,.05],[159,-.09],[184,.12],[207,-.07]]){
    const center=t+fold*t/180+fault;
    for(let j=Math.max(0,Math.floor(center)-21);j<Math.min(ns,center+22);j++){
     const q=(Math.PI*.06*(j-center))**2,k=base+240+j*4;
     v.setFloat32(k,v.getFloat32(k)+amp*(1-2*q)*Math.exp(-q));
    }
   }
  }
  return new File([bytes],'Synthetic fault.sgy',{type:'application/octet-stream'});
 }
 function las(text){
  requireValue(!/WRAP\s*\.\s*YES/i.test(text),'Wrapped LAS records are unsupported.');
  const missing=Number(text.match(/NULL\s*\.\s*([-+.\deE]+)/i)?.[1]??-999.25);
  let section='',rows=[],curves=[];
  for(const raw of text.split(/\r?\n/)){
   const line=raw.trim();
   if(!line||line.startsWith('#'))continue;
   if(line.startsWith('~')){section=line[1]?.toUpperCase();continue}
   if(section==='C'){
    const m=line.match(/^([^\s.]+)\s*\.([^\s]*)/);
    requireValue(m,'Invalid curve definition.');curves.push([m[1].toUpperCase(),m[2].toUpperCase()]);
   }
   if(section==='A'){
    const a=line.split(/\s+/).map(Number);
    requireValue(a.length===curves.length,'LAS column count mismatch.');
    const col=names=>curves.findIndex(([name])=>names.includes(name));
    const z=col(['DEPT','DEPTH']),v=col(['VP','DT','DTC']),r=col(['RHOB','RHOZ']);
    requireValue(Math.min(z,v,r)>=0,'Supply DEPT, VP or DT, and RHOB curves.');
    requireValue([z,v,r].every(i=>Number.isFinite(a[i])&&a[i]!==missing),'Condition missing log samples first.');
    const unit=curves[v][1],rho=curves[r][1],zu=curves[z][1];
    requireValue(['FT','M'].includes(zu)&&['G/C3','G/CC','G/CM3','KG/M3'].includes(rho),'Use M or FT and G/CC, G/CM3 or KG/M3.');
    const vp=curves[v][0]==='VP'?(unit==='M/S'?a[v]:NaN):({'US/FT':304800,'US/M':1e6}[unit]/a[v]);
    const depth=a[z]*(zu==='FT'?.3048:1),density=a[r]*(rho==='KG/M3'?.001:1);
    requireValue(vp>0&&Number.isFinite(vp)&&density>0&&(!rows.length||depth>rows.at(-1)[0]),'Use increasing depths, positive density and VP in m/s or sonic in us/ft or us/m.');
    rows.push([depth,vp,density]);requireValue(rows.length<=50000,'Limit log to 50,000 samples.');
   }
  }
  requireValue(rows.length>=2,'Missing LAS curve or ASCII data sections.');
  return rows;
 }
 function tie(log,[start,dt,freq],controls=''){
  const stations=controls.trim()?controls.trim().split(/\n/).map(line=>line.trim().split(/[,\s]+/).map(Number)):[];
  if(stations.length){
   requireValue(stations.length>=2&&stations.every(([z,t,...extra],i)=>!extra.length&&Number.isFinite(z)&&Number.isFinite(t)&&t>=0&&(!i||z>stations[i-1][0]&&t>stations[i-1][1])),'Use two or more increasing depth, TWT pairs.');
   requireValue(stations[0][0]<=log[0][0]&&stations.at(-1)[0]>=log.at(-1)[0],'Checkshots must span the log. No extrapolation.');
  }
  let segment=0;
  const checkTime=z=>{
   while(segment+2<stations.length&&stations[segment+1][0]<z)segment++;
   const [a,t]=stations[segment],[b,u]=stations[segment+1];
   return t+(z-a)*(u-t)/(b-a);
  };
  if(stations.length)start=checkTime(log[0][0]);
  requireValue(dt*freq<=400,'Decrease sample interval or frequency.');
  let time=0;
  const events=log.map(([z,v,r],i)=>{
   const ai=v*r/1000;
   let rc=0;
   if(i){
    const [prev,p,q]=log[i-1],old=p*q/1000;
    time+=1000*(z-prev)*(1/p+1/v);rc=(ai-old)/(ai+old);
   }
   if(stations.length)time=checkTime(z)-start;
   return [time,rc,z,v,r,ai];
  });
  const n=Math.ceil(time/dt)+1,h=Math.ceil(3000/(freq*dt));
  requireValue(n<=65535&&log.length*(2*h+1)<=1e7,'Reduce interval length or use fewer log samples.');
  const s=new Float64Array(n);
  for(const [t,rc] of events)for(let i=Math.max(0,Math.floor(t/dt)-h);i<Math.min(n,Math.ceil(t/dt)+h+1);i++)s[i]+=rc*waveValue({wave:'Ricker',freq},(i*dt-t)/1000);
  let j=0;
  const rows=Array.from(s,(a,i)=>{
   while(j+1<events.length&&events[j+1][0]<=i*dt)j++;
   return [start+i*dt,a,...events[j].slice(2)];
  });
  return {labels:['TWT (ms)','Synthetic','Depth (m)','Vp (m/s)','Density (g/cc)','AI (MRayl)'],rows,note:(stations.length?stations.length+' checkshots / Piecewise linear depth to TWT replaces sonic timing and top time.':'Integrated sonic time below first sample.')+' Vertical well, normal incidence, zero-phase Ricker. Logs use preceding samples.'};
 }
 return {segy,section,survey,lineSection,cube,example,las,tie};
})();
