// Read one fixed-length trace by byte offset, never buffer the entire survey.
const fieldData=(()=>{
 function requireValue(ok,msg){if(!ok)throw Error(msg)}
 async function segy(file,index,depth){
  const header=new DataView(await file.slice(3200,3600).arrayBuffer());
  requireValue(header.byteLength===400,'Incomplete binary header.');
  const format=header.getUint16(24),ns=header.getUint16(20),step=header.getUint16(16)/1000,ext=header.getInt16(304);
  requireValue([1,5].includes(format)&&ns&&step&&ext>=0&&header.getUint16(300)===256&&header.getUint16(302)===1,'Requires fixed-length big-endian SEG-Y Rev 1, IBM or IEEE float, with known extended header count.');
  const start=3600+3200*ext,stride=240+4*ns,count=(file.size-start)/stride;
  requireValue(Number.isInteger(count)&&index<count&&index>=0,'Check zero-based trace number and fixed record size. Trace count '+count);
  const pos=start+stride*index;
  const v=new DataView(await file.slice(pos,pos+stride).arrayBuffer());
  requireValue(v.getUint16(114)===ns&&v.getUint16(116)===Math.round(step*1000),'Trace sampling disagrees with binary header.');
  const scalar=v.getInt16(70)||1,scale=scalar>0?scalar:-1/scalar;
  const arr=Float64Array.from({length:ns},(_,i)=>{
   const k=240+4*i,u=v.getUint32(k);
   const x=format===5?v.getFloat32(k):(u>>>31?-1:1)*(u&0xffffff)/16777216*16**(((u>>>24)&127)-64);
   requireValue(Number.isFinite(x),'Non-finite trace value.');return x;
  });
  return {arr,step,depth,summary:count+' traces / '+ns+' samples / '+step+(depth?' m':' ms')+' / IL '+v.getInt32(188)+' / XL '+v.getInt32(192)+' / CDP XY '+v.getInt32(180)*scale+', '+v.getInt32(184)*scale+' (header units) / delay '+v.getInt16(108)+' ms'};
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
 function tie(log,[start,dt,freq]){
  requireValue(dt*freq<=400,'Decrease sample interval or frequency.');
  let time=0;
  const events=log.map(([z,v,r],i)=>{
   const ai=v*r/1000;
   let rc=0;
   if(i){
    const [prev,p,q]=log[i-1],old=p*q/1000;
    time+=1000*(z-prev)*(1/p+1/v);rc=(ai-old)/(ai+old);
   }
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
  return {labels:['TWT (ms)','Synthetic','Depth (m)','Vp (m/s)','Density (g/cc)','AI (MRayl)'],rows,note:'Vertical well. Integrated sonic time below first sample, normal incidence, zero-phase Ricker. Logs use preceding samples. Calibrate against checkshots before interpretation.'};
 }
 return {segy,las,tie};
})();
