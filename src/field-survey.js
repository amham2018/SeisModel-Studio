// Whole field surveys from the model: layouts, reflections with dips and diffractions, the waves of the near surface, and field noise.
// Every trace depends only on the project, the settings and its own shot and channel, so any worker gives the same samples.
// Kept in one function because workers receive its source text. It uses qFFT, waveValue, waveHalf and waveHigh.
function fieldSurveyLibrary(){
 const {max,min,abs,floor,ceil,round,sqrt,exp,hypot,cos,sin,PI,log}=Math,clamp=(v,a,b)=>max(a,min(b,v)),TAPS=8;
 const mix=(...v)=>{let h=0x9e3779b9;for(const x of v){h=Math.imul(h^(x|0),0x85ebca6b);h^=h>>>13;h=Math.imul(h,0xc2b2ae35);h^=h>>>16;}return h>>>0;};
 const random=(...v)=>{let s=mix(...v);return()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};};
 const gauss=R=>sqrt(-2*log(1-R()))*cos(2*PI*R());
 // Smooth random surface with unit deviation, made of plane waves about one wavelength.
 const terrain=(seed,size)=>{const R=random(seed,77),w=Array.from({length:24},()=>{const a=2*PI*R(),k=2*PI/size*(.5+1.1*R());return [k*cos(a),k*sin(a),2*PI*R()];}),g=sqrt(2/w.length);return(x,y)=>{let s=0;for(const [a,b,p] of w)s+=cos(a*x+b*y+p);return g*s;};};
 const taps=(()=>{const t=new Float32Array(257*TAPS);for(let f=0;f<=256;f++){let sum=0;for(let k=0;k<TAPS;k++){const x=k-3-f/256,a=abs(x)<1e-9?1:abs(x)>=4?0:sin(PI*x)/(PI*x)*cos(PI*x/8)**2;t[f*TAPS+k]=a;sum+=a;}for(let k=0;k<TAPS;k++)t[f*TAPS+k]/=sum;}return t;})();
 const spike=(a,p,v,n=a.length,o=0)=>{const b=floor(p),f=round((p-b)*256)*TAPS;for(let k=0;k<TAPS;k++){const i=b-3+k;if(i>=0&&i<n)a[o+i]+=v*taps[f+k];}};
 const read=(a,p,n=a.length)=>{const b=floor(p);if(b<-4||b>n+3)return 0;const f=round((p-b)*256)*TAPS;let s=0;for(let k=0;k<TAPS;k++){const i=b-3+k;if(i>=0&&i<n)s+=a[i]*taps[f+k];}return s;};

 /* Layouts. Positions are metres from the corner of the model, along the inline and across it. */
 // Returns {shots:[{x,y,source}], spread(i) → {n,x,y,z,line,station}}.
 function layout(o){
  // A repeat has its own turn: other currents, and points that miss the first ones a little.
  // halo, haloY: how far shots over nodes, or land receivers, go past the model.
  const {Lx,Ly}=o,flat=!(Ly>0),hx=o.halo||0,hy=flat?0:o.haloY||0,shots=[],R=random(o.seed,1),again=o.turn?random(o.turn,1):null,off=(v,size,top,past=0)=>again&&size>0?clamp(v+size*gauss(again),-past,top+past):v;
  if(o.kind==='Towed streamer'){
   const cables=flat?1:o.cables,guns=flat?1:o.guns,half=(cables-1)/2*o.cableGap,width=max(1,cables)*o.cableGap/2,lines=flat?1:max(1,floor((Ly+1e-6)/max(1,width))),back=(o.channels-1)*o.group+o.near;
   for(let l=0;l<lines;l++){
    // Lines sail to and fro. The spread trails behind the ship, so shooting starts when it is over the model.
    const y0=flat?0:lines===1?Ly/2:(l+.5)*Ly/lines,way=l%2?-1:1,n=floor((Lx+o.runIn)/o.shotGap)+1,drift=random(o.turn||o.seed,2,l),feather=(o.feather+(drift()-.5)*o.feather*.6)*PI/180*(drift()<.5?-1:1),swing=2*PI*drift();
    for(let i=0;i<n&&shots.length<=2e5;i++){const s=i*o.shotGap,x=way>0?s:Lx-s,g=i%guns,y=y0+(g-(guns-1)/2)*(guns>1?o.cableGap/guns:0);shots.push({x:again?x+(o.missShot||0)*gauss(again):x,y:again&&!flat?y+(o.missShot||0)*gauss(again):y,source:g+1,line:l+1,point:i+1,way,y0,bend:feather*(1+.35*sin(2*PI*s/9000+swing)),half,back});}
   }
   const N=cables*o.channels;
   return {shots,most:N,total:shots.length*N,marine:true,spread(i){const q=shots[i],x=new Float64Array(N),y=new Float64Array(N),z=new Float64Array(N),line=new Int32Array(N),station=new Int32Array(N),c=cos(q.bend),s=flat?0:sin(q.bend);let k=0;
    for(let a=0;a<cables;a++)for(let j=0;j<o.channels;j++,k++){const d=o.near+j*o.group;x[k]=q.x-q.way*d*(flat?1:c);y[k]=flat?0:q.y0-half+a*o.cableGap+d*s;z[k]=o.cableDepth+o.slant*j/max(1,o.channels-1);line[k]=a+1;station[k]=j+1;}return {n:N,x,y,z,line,station};}};
  }
  if(o.kind==='Ocean-bottom nodes'){
   // One gather for each node, with a channel for each shot within reach. Shot lines follow the inline.
   const steps=(L,gap)=>L>0?floor(L/gap+1e-6)+1:1,place=(L,gap,n,i)=>L>0?(L-(n-1)*gap)/2+i*gap:0,na=steps(Lx,o.nodeGap),nb=steps(Ly,o.nodeLineGap),ga=steps(Lx+2*hx,o.shotGap),gb=flat?1:steps(Ly+2*hy,o.shotLineGap),guns={x:new Float64Array(ga*gb),y:new Float64Array(ga*gb)};
   if(na*nb>2e4||ga*gb>5e5)throw Error('Too many nodes or shots. Use wider spacings.');
   for(let l=0;l<nb;l++)for(let i=0;i<na;i++)shots.push({x:off(clamp(place(Lx,o.nodeGap,na,i)+(o.scatter||0)*gauss(R),0,Lx),o.missNode,Lx),y:flat?0:off(clamp(place(Ly,o.nodeLineGap,nb,l)+(o.scatter||0)*gauss(R),0,Ly),o.missNode,Ly),source:1,line:l+1,point:i+1});
   for(let l=0,k=0;l<gb;l++)for(let i=0;i<ga;i++,k++){guns.x[k]=off(place(Lx,o.shotGap,ga,i),o.missShot,Lx,hx);guns.y[k]=flat?0:off(place(Ly,o.shotLineGap,gb,l),o.missShot,Ly,hy);}
   // The planned places decide which shots a node records, so repeats have the same traces.
   const within=(i,use)=>{const q=shots[i],a0=place(Lx,o.nodeGap,na,q.point-1),b0=place(Ly,o.nodeLineGap,nb,q.line-1),x0=place(Lx,o.shotGap,ga,0);for(let l=0;l<gb;l++){const c=o.reach**2-(place(Ly,o.shotLineGap,gb,l)-b0)**2;if(c<0)continue;const h=sqrt(c),from=max(0,ceil((a0-h-x0)/o.shotGap-1e-6)),to=min(ga-1,floor((a0+h-x0)/o.shotGap+1e-6));if(to>=from)use(l*ga+from,l*ga+to);}},
    live=i=>{const list=[];within(i,(a,b)=>{for(let k=a;k<=b;k++)list.push(k);});return list;};
   let total=0,most=0;for(let i=0;i<shots.length;i++){let n=0;within(i,(a,b)=>{n+=b-a+1;});total+=n;most=max(most,n);}
   return {shots,most,total,marine:true,nodes:true,guns,cols:ga,rows:gb,spread(i){const list=live(i),n=list.length,x=new Float64Array(n),y=new Float64Array(n),z=new Float64Array(n),line=new Int32Array(n),station=new Int32Array(n),gun=Int32Array.from(list);list.forEach((g,k)=>{x[k]=guns.x[g];y[k]=guns.y[g];z[k]=o.sourceDepth;line[k]=floor(g/ga)+1;station[k]=g%ga+1;});return {n,x,y,z,line,station,gun};}};
  }
  // Land: receiver lines along the inline and source lines across them. Points miss their mark a little, as in the field.
  const rows=flat?1:floor((Ly+2*hy)/o.receiverLineGap+1e-6)+1,cols=floor((Lx+2*hx)/o.group+1e-6)+1,ry=flat?0:(Ly-(rows-1)*o.receiverLineGap)/2,rx=(Lx-(cols-1)*o.group)/2,rec=new Float64Array(rows*cols*2);
  for(let j=0,k=0;j<rows;j++)for(let i=0;i<cols;i++,k++){rec[2*k]=off(clamp(rx+i*o.group+o.scatter*gauss(R),-hx,Lx+hx),o.missNode,Lx,hx);rec[2*k+1]=flat?0:off(clamp(ry+j*o.receiverLineGap+o.scatter*gauss(R),-hy,Ly+hy),o.missNode,Ly,hy);}
  const sl=flat?1:floor(Lx/o.sourceLineGap+1e-6)+1,sn=flat?floor(Lx/o.shotGap+1e-6)+1:floor(Ly/o.shotGap+1e-6)+1,sx=flat?0:(Lx-(sl-1)*o.sourceLineGap)/2,sy=((flat?Lx:Ly)-(sn-1)*o.shotGap)/2;
  for(let l=0;l<sl;l++)for(let i=0;i<sn&&shots.length<=2e5;i++){const a=flat?sy+i*o.shotGap:sx+l*o.sourceLineGap,b=flat?0:sy+i*o.shotGap;shots.push({x:off(clamp(a+o.scatter*gauss(R),0,Lx),o.missShot,Lx),y:flat?0:off(clamp(b+o.scatter*gauss(R),0,Ly),o.missShot,Ly),source:1,line:l+1,point:i+1});}
  const nl=min(rows,flat?1:o.liveLines),nc=min(cols,o.channels),N=nl*nc;
  return {shots,most:N,total:shots.length*N,marine:false,receivers:rec,rows,cols,spread(i){const q=shots[i],x=new Float64Array(N),y=new Float64Array(N),z=new Float64Array(N),line=new Int32Array(N),station=new Int32Array(N),j0=flat?0:clamp(round((q.y-ry)/o.receiverLineGap-(nl-1)/2),0,rows-nl),i0=clamp(round((q.x-rx)/o.group-(nc-1)/2),0,cols-nc);let k=0;
   for(let a=0;a<nl;a++)for(let b=0;b<nc;b++,k++){const r=(j0+a)*cols+i0+b;x[k]=rec[2*r];y[k]=rec[2*r+1];line[k]=j0+a+1;station[k]=i0+b+1;}return {n:N,x,y,z,line,station};}};
 }
 // Traces per midpoint bin. share: use only every nth shot, scaled up.
 function fold(plan,o){const nx=max(1,round(o.Lx/o.bin)+1),ny=o.Ly>0?max(1,round(o.Ly/o.binY)+1):1,a=new Float32Array(nx*ny),step=max(1,ceil(plan.total/3e6));let out=0,total=0;
  for(let s=0;s<plan.shots.length;s+=step){const q=plan.shots[s],r=plan.spread(s);for(let k=0;k<r.n;k++){const i=round((q.x+r.x[k])/2/o.bin),j=ny>1?round((q.y+r.y[k])/2/o.binY):0;total++;if(i>=0&&j>=0&&i<nx&&j<ny)a[j*nx+i]+=step;else out++;}}
  return {nx,ny,a,outside:out/max(1,total),exact:step===1};}

 /* Near surface of a land survey: ground height, weathered layer and the delay of each point against the datum. */
 function ground(o){
  const top=terrain(mix(o.seed,31),o.reliefSize),deep=terrain(mix(o.seed,32),o.weatherSize),fine=terrain(mix(o.seed,33),max(60,o.weatherSize/6)),{v0,v1}=o;
  return (x,y)=>{const height=o.relief*top(x,y)/2,thick=max(0,o.weather*(1+.35*deep(x,y)+.12*fine(x,y)));return {height,thick,delay:thick/v0+(height-thick)/v1,head:thick*sqrt(max(0,1/v0**2-1/v1**2))+height/v1};};
 }

 /* Reflections. */
 // Columns of the model as spikes in two-way vertical time: intercept A and gradient B, and the velocities.
 function column(faces,q){
  const {nt,dt,knots,gap}=q,A=new Float32Array(nt),B=new Float32Array(nt),V2=new Float32Array(knots),VI=new Float32Array(knots);let t=0,sum=0,at=0,water=0,bed=0;const layers=faces.length?faces.at(-1).layers:[];
  layers.forEach((l,i)=>{const d=2*l.h/l.vp,e=t+d;while(at<knots&&at*gap<e){const s=at*gap;V2[at]=s>0?(sum+l.vp**2*(s-t))/s:l.vp**2;VI[at++]=l.vp;}sum+=l.vp**2*d;t=e;const f=faces.find(f=>f.layers.length===i+1);if(l.fluid&&!i)water=t;if(!f)return;const {a,b}=f,R=(b.rho*b.vp-a.rho*a.vp)/(b.rho*b.vp+a.rho*a.vp),vp=(a.vp+b.vp)/2,vs=(a.vs+b.vs)/2,rho=(a.rho+b.rho)/2,k=(vs/vp)**2;if(l.fluid&&!i)bed=R;
   // Nodes lie on the seabed: its reflection is part of their direct wave.
   if(q.nodes&&l.fluid&&!i)return;spike(A,t/dt,R);spike(B,t/dt,(b.vp-a.vp)/vp/2-(vs?4*k*(b.vs-a.vs)/vs:0)-2*k*(b.rho-a.rho)/rho);});
  const v=faces.at(-1).b.vp;while(at<knots){const s=at*gap;V2[at]=(sum+v*v*(s-t))/s;VI[at++]=v;}
  return {A,B,V2,VI,water,bed};
 }
 // Paths of head waves below a column: velocity and intercept time of each layer that is faster than all above it.
 function heads(layers,last){const out=[],past=[];let fast=0;for(const l of [...layers,{...last,h:1}]){if(l.vp>fast*1.04&&past.length)out.push({v:l.vp,t0:past.reduce((s,m)=>s+2*m.h*sqrt(max(0,1/m.vp**2-1/l.vp**2)),0)});fast=max(fast,l.vp);past.push(l);if(past.reduce((s,m)=>s+m.h,0)>4000||out.length>24)break;}return out;}
 // Lateral size of the transform. The added part blends the far edge into the near one, so edges do not diffract.
 const wide=n=>{if(n<2)return 1;let m=2;while(m<n*1.12+4)m*=2;return m;};
 // Fills the added part of a slice, rows first.
 function margin(a,nx,ny,mx,my){const s=(i,n,m)=>.5-.5*cos(PI*(i-n+1)/(m-n+1));for(let y=0;y<ny;y++)for(let x=nx;x<mx;x++){const f=s(x,nx,mx);a[y*mx+x]=(1-f)*a[y*mx+nx-1]+f*a[y*mx];}for(let y=ny;y<my;y++){const f=s(y,ny,my);for(let x=0;x<mx;x++)a[y*mx+x]=(1-f)*a[(ny-1)*mx+x]+f*a[x];}}
 // Complex field A + iB: transform of each time slice, in place. field: [2][my*mx] Float64Array.
 function plane(re,im,mx,my,inverse){const r=new Float64Array(mx),i=new Float64Array(mx);if(mx>1)for(let y=0;y<my;y++){const s=y*mx;r.set(re.subarray(s,s+mx));i.set(im.subarray(s,s+mx));qFFT(r,i,inverse);re.set(r,s);im.set(i,s);}if(my>1){const a=new Float64Array(my),b=new Float64Array(my);for(let x=0;x<mx;x++){for(let y=0;y<my;y++){a[y]=re[y*mx+x];b[y]=im[y*mx+x];}qFFT(a,b,inverse);for(let y=0;y<my;y++){re[y*mx+x]=a[y];im[y*mx+x]=b[y];}}}}
 // Zero-offset wavefield of one lateral wavenumber by phase shift through velocity blocks (after Gazdag 1978), with constant-Q loss.
 // re, im: the column of this wavenumber, replaced by its recording. blocks: [{from,to,v}] in samples.
 function shift(re,im,k,q){
  const {nt,dt,blocks,low,high,Q,ref}=q;let n=2;while(n<1.3*nt)n*=2;const ur=new Float64Array(n),ui=new Float64Array(n),df=1/(n*dt);
  for(let f=max(1,floor(low/df));f<n/2&&f*df<high;f++){
   const w=2*PI*f*df,edge=f*df>.85*high?.5+.5*cos(PI*(f*df-.85*high)/(.15*high)):1,loss=Q?exp(-w*dt/(2*Q)):1,turn=Q?1-log(f*df/ref)/(PI*Q):1;let pr=0,pi=0,mr=0,mi=0;
   for(let b=blocks.length-1;b>=0;b--){
    const {from,to,v}=blocks[b],s=1-(v*k/(2*w))**2;
    // Waves too steep for this frequency do not come up.
    if(s<=.01){pr=pi=mr=mi=0;continue;}
    const a=w*dt*sqrt(s)*turn,c=loss*cos(a),d=-loss*sin(a);
    for(let j=to-1;j>=from;j--){let x=pr*c-pi*d+re[j],y=pr*d+pi*c+im[j];pr=x;pi=y;x=mr*c+mi*d+re[j];y=mi*c-mr*d+im[j];mr=x;mi=y;}
   }
   ur[f]=edge*pr;ui[f]=edge*pi;ur[n-f]=edge*mr;ui[n-f]=edge*mi;
  }
  // The steps above start after the first sample: sample j waits j steps.
  qFFT(ur,ui,true);for(let j=0;j<nt;j++){re[j]=ur[j];im[j]=ui[j];}
 }

 /* Recording */
 // e: {o, wave, cube: {A,B,V2,VI,water,nx,ny,sx,sy,nt,dt,knots,gap}, heads, plan, scale}. Parts can be switched off for a look at the rest.
 function recorder(e){
  const {o,cube:g,plan}=e,{ns,dt}=o,marine=plan.marine,surface=marine?null:ground(o),{nt,knots,gap}=g;let n=2;while(n<ns+ceil(max(.3,waveHalf(e.wave))/dt)+64)n*=2;
  const df=1/(n*dt),wr=new Float64Array(n),wi=new Float64Array(n),half=min(n/2-1,ceil(waveHalf(e.wave)/dt));for(let j=-half;j<=half;j++)wr[(j+n)%n]=waveValue(e.wave,j*dt);qFFT(wr,wi);
  const A=new Float32Array(nt),B=new Float32Array(nt),V=new Float32Array(knots),VI=new Float32Array(knots),r=new Float32Array(n),s=new Float32Array(n),re=new Float64Array(n),im=new Float64Array(n),nr=new Float64Array(n),ni=new Float64Array(n),angle=new Float32Array(n);
  const R0=random(o.seed,5),spots=marine?[]:Array.from({length:o.scatterers},()=>({x:R0()*o.Lx,y:o.Ly>0?R0()*o.Ly:(R0()-.5)*400,a:2*R0()-1})),pump=marine?null:{x:R0()*o.Lx,y:o.Ly>0?R0()*o.Ly:300*R0(),f:7+16*R0()},ship=marine?{a:2*PI*R0(),d:9000+9000*R0()}:null,ref=e.ref||1;
  // Phase velocity of the ground roll falls with frequency, as over a soft top layer.
  const roll=f=>o.rollSlow+(o.rollFast-o.rollSlow)/(1+(f/o.rollHz)**2);
  const seat={i:-1,tw:0},turn=o.turn||o.seed,near=(x,y)=>{const u=clamp(x/g.sx,0,g.nx-1),v=g.ny>1?clamp(y/g.sy,0,g.ny-1):0,i=min(g.nx-1,floor(u)),j=min(g.ny-1,floor(v)),a=u-i,b=v-j;return [[i,j,(1-a)*(1-b)],[i+1,j,a*(1-b)],[i,j+1,(1-a)*b],[i+1,j+1,a*b]].filter(q=>q[2]>1e-6);};
  // Reflections of one order of water-layer multiple: reads the zero-offset field along the moveout of each time.
  // lift: vertical time of the water that the way up to a node leaves out.
  function reflect(x,order,water,shiftBy,gain,lift=0){
   let k=lift?ceil((water+.004)/gap):0,t1=0,z1=0,t2,z2;const more=order*water-lift,speed=i=>{const z=i*gap;return more?(z*V[i]+more*2.25e6)/max(1e-6,z+more):V[i];},t=i=>{const all=i*gap+more;return all*all+x*x/speed(i);};
   if(k>=knots-1)return;z1=k*gap;t1=t(k);k++;z2=k*gap;t2=t(k);
   for(let j=max(0,ceil((sqrt(t1)+shiftBy)/dt));j<ns;j++){
    const T=j*dt-shiftBy,q=T*T;while(t2<=q&&k<knots-1){k++;if(t(k)>t2){z1=z2;t1=t2;}z2=k*gap;t2=t(k);}
    if(q<t1||t2<=t1)continue;const f=(q-t1)/(t2-t1),z0=sqrt(max(0,((z1+more)**2)*(1-f)+((z2+more)**2)*f))-more;if(z0<0||z0>=(nt-2)*g.dt)continue;
    const m=min(knots-1,round(z0/gap)),all=z0+more,cosine=all/max(1e-9,T),show=clamp((cosine-.2)/.15,0,1);if(!show)continue;
    const v2=more?speed(m):V[m],sine2=min(.55,x*x*VI[max(0,floor((z0-.012)/gap))]**2/(v2*max(1e-6,T))**2),p=z0/g.dt,own=order&&!lift&&z0<water+.03?1/(order+1):1;
    // Traces keep the energy of a spike when moveout squeezes time. Amplitude falls with the spreading of the wavefront.
    r[j]+=gain*own*show*(read(A,p)+sine2*read(B,p))/max(.15,cosine)*dt/g.dt*(o.decay?min(4,.5*2.25e6/(max(.05,T)*v2)):1);if(!order||!angle[j])angle[j]=min(.98,abs(x)*1500/(v2*max(1e-6,T)));
   }
  }
  // Part of the way from node to shot at which a time is reflected.
  const share=(V,z,lift)=>{const all=z*V[min(knots-1,round(z/gap))],up=max(0,all/2-2.25e6*lift);return all>0?clamp(up/max(1e-6,all-2.25e6*lift),0,.5):0;};
  const later=(to,from,depth,strength)=>{for(let j=0;j<ns;j++)to[j]=from[j]-strength*read(from,j-2*depth*sqrt(1-angle[j]**2)/1500/dt,ns);};
  // Noise with a chosen spectrum from random phases, added to the trace spectrum. Its strength is relative to the reflections.
  const shape=(R,level,power,turn)=>{let sum=0;nr.fill(0);ni.fill(0);for(let f=1;f<n/2;f++){const a=power(f*df);if(!(a>1e-6))continue;const p=2*PI*R()-(turn?turn(f*df):0),h=a*sqrt(-log(1-.999*R()));nr[f]=h*cos(p);ni[f]=h*sin(p);sum+=2*a*a;}if(!sum)return;const c=level*ref*n/sqrt(sum);for(let f=1;f<n/2;f++){re[f]+=c*nr[f];im[f]+=c*ni[f];}};
  const lobe=(f,a,b)=>f<a?exp(-(((f-a)/(.35*a))**2)):f>b?exp(-(((f-b)/(.3*b))**2)):1;
  // One trace. out: where to write, on: parts to record.
  function trace(i,q,rec,k,out,at,on){
   const x=hypot(rec.x[k]-q.x,rec.y[k]-q.y),id=plan.nodes?i+1:marine?(rec.line[k]-1)*o.channels+rec.station[k]:(rec.line[k]-1)*plan.cols+rec.station[k],sn=plan.nodes?rec.gun[k]:i,own=random(turn,6,i,k),stand=random(o.seed,7,id),state=stand(),coupling=exp(.12*gauss(stand)),bad=on.noise&&state<o.dead/100?0:on.noise&&state<o.dead/100+o.reversed/100?-1:1;
   out.fill(0,at,at+ns);if(plan.nodes&&seat.i!==i){let w=0;for(const [a,b,v] of near(q.x,q.y))w+=v*g.water[b*g.nx+a];seat.i=i;seat.tw=w;seat.clock=(o.clock||0)/1000*gauss(random(turn,14,i));}
   const S=surface?.(q.x,q.y),G=surface?.(rec.x[k],rec.y[k]),land=S&&on.statics?S.delay+G.delay:0,seaTime=(tw,ways)=>marine&&on.statics?tw*(o.slowdown||0)+ways*(o.tide||0)/1500:0;let late=land;if(plan.nodes&&on.statics)late+=seat.clock;if(!bad)return {offset:x,dead:true,late,S,G};
   A.fill(0);B.fill(0);V.fill(0);VI.fill(0);r.fill(0);angle.fill(0);let water=0,bed=0;const mx=(q.x+rec.x[k])/2,my=(q.y+rec.y[k])/2,lift=plan.nodes?seat.tw/2:0;
   for(const [a,b,w] of near(mx,my)){const c=b*g.nx+a,s=c*nt,m=c*knots;for(let j=0;j<nt;j++){A[j]+=w*g.A[s+j];B[j]+=w*g.B[s+j];}for(let j=0;j<knots;j++){V[j]+=w*g.V2[m+j];VI[j]+=w*g.VI[m+j];}water+=w*g.water[c];bed+=w*g.bed[c];}
   // The way up to a node is shorter than the way down, so reflection points lie closer to the node.
   if(lift){const mid=V.slice();A.fill(0);B.fill(0);V.fill(0);VI.fill(0);for(let c=0;c<knots;c++){const f=share(mid,c*gap,lift),j0=round(c*gap/g.dt),j1=min(nt,round((c+1)*gap/g.dt));for(const [a,b,w] of near(q.x+f*(rec.x[k]-q.x),q.y+f*(rec.y[k]-q.y))){const n=b*g.nx+a,s=n*nt;V[c]+=w*g.V2[n*knots+c];VI[c]+=w*g.VI[n*knots+c];for(let j=j0;j<j1;j++){A[j]+=w*g.A[s+j];B[j]+=w*g.B[s+j];}}}}
   const up=on.multiples&&lift?-bed:0,part=m=>{if(!m)return 1;let s=0;for(let j=0;j<=m;j++){const n=m-j,down=!n?1:o.part==='Vertical'?(1+up)*up**(n-1):-(1-up)*up**(n-1);s+=up**j*down;}return s;};
   if(lift){for(let m=0;m<=(on.multiples?o.multiples:0)&&m*water<ns*dt;m++)if(m?on.multiples:on.reflections)reflect(x,m,water,late+seaTime(water-lift+m*water,1+2*m),part(m),lift);}
   else if(on.reflections)reflect(x,0,water,late+seaTime(water,2),1);
   if(marine&&!lift&&on.multiples&&water>.004){for(let m=1;m<=o.multiples&&m*water<ns*dt;m++)reflect(x,m,water,late+seaTime((m+1)*water,2*m+2),(m+1)*(-bed*.95)**m);}
   if(on.direct){const top=e.heads,put=(t,a)=>{if(t<ns*dt)spike(r,t/dt,a,ns);},size=o.decay?1:.3;
    for(const h of top){const reach=x-h.t0/2*h.v*.6,t=x/h.v+h.t0-lift*sqrt(max(0,1-(1500/h.v)**2))+(S&&on.statics?S.head+G.head:0);if(reach>0)put(t,o.refraction*.09*size*min(1.5,200/max(60,x))*exp(-x/9000)*clamp(reach/300,0,1));}
    if(!marine){const t=S&&on.statics?S.head+G.head:0;put(x/o.v1+t,o.refraction*.16*size*min(1.5,150/max(40,x)));}}
   if(lift&&o.part==='Vertical')for(let j=0;j<ns;j++)r[j]*=sqrt(1-angle[j]**2);
   if(marine&&on.ghosts){later(s,r,o.sourceDepth,.95);if(plan.nodes)r.set(s);else later(r,s,rec.z[k],.95);}
   if(plan.nodes&&on.direct)for(let m=0;m<=(on.multiples?o.multiples:0);m++)for(const [z,a] of [[-o.sourceDepth,1],...(on.ghosts?[[o.sourceDepth,-.95]]:[])]){
    // Down to the seabed, and again after each bounce between seabed and surface.
    const h=(2*m+1)*750*seat.tw+z,d=hypot(x,h),R=bed,t=(d/1500+late+seaTime(d/1500,1+2*m))/dt,v=o.part==='Vertical'?(R-1)*h/d:1+R;if(t<ns+4)spike(r,t,a*v*(-R)**m*(o.decay?750/max(20,d):.6),ns);}
   if(marine&&!plan.nodes&&on.direct){const z=rec.z[k]-o.sourceDepth,d=hypot(x,z),m=hypot(x,rec.z[k]+o.sourceDepth);spike(r,(d/1500+seaTime(d/1500,0))/dt,(o.decay?750/max(20,d):.6),ns);if(on.ghosts)spike(r,(m/1500+seaTime(m/1500,0))/dt,-.95*(o.decay?750/max(20,m):.6),ns);}
   re.set(r);im.fill(0);qFFT(re,im);for(let f=0;f<n;f++){const a=re[f]*wr[f]-im[f]*wi[f];im[f]=re[f]*wi[f]+im[f]*wr[f];re[f]=a;}
   // Only positive frequencies from here on; the real part of twice their sum is the trace.
   if(!marine&&on.surface&&o.roll>0){
    const paths=[[max(5,x),1]];for(const p of spots){const a=hypot(p.x-q.x,p.y-q.y),b=hypot(p.x-rec.x[k],p.y-rec.y[k]);if(a+b<2500)paths.push([a+b,.35*p.a*sqrt(max(20,x)/(max(20,a)*max(20,b))*15)]);}
    for(let f=1;f<n/2&&f*df<4*o.rollHz;f++){const h=f*df,a0=exp(-((log(h/o.rollHz)/.55)**2));if(a0<1e-4)continue;const c=roll(h);for(const [d,g2] of paths){const p=-2*PI*h*d/c,a=o.roll*ref*g2*a0*sqrt(100/max(15,d))*exp(-PI*h*d/(45*c))*n*df*.35;re[f]+=a*cos(p);im[f]+=a*sin(p);}}
    // The air wave of the source.
    if(o.air>0)for(let f=1;f<n/2;f++){const h=f*df,a=o.air*ref*exp(-((log(h/55)/.6)**2))*min(1,60/max(20,x))*n*df*.02;if(a>1e-9){const p=-2*PI*h*x/335;re[f]+=a*cos(p);im[f]+=a*sin(p);}}
   }
   let burst=0;
   if(on.noise){
    if(o.ambient>0)shape(own,o.ambient*(marine?1:exp(.35*gauss(stand))),f=>lobe(f,marine?4:6,.7/(2*dt))*(f/20)**-.35);
    if(marine){
     // Swell shakes groups of neighbouring channels for a few shots at a time.
     if(o.swell>0&&!plan.nodes){const cell=floor(rec.station[k]/9),v=random(turn,8,rec.line[k],cell,floor(i/4))();if(v<o.swellShare/100)shape(own,o.swell*(.4+1.2*v*100/o.swellShare),f=>f<14?lobe(f,2,5):0);}
     // Pull and vibration near the head of the cable.
     if(o.tug>0&&!plan.nodes)shape(random(turn,9,i,rec.line[k]),o.tug*exp(-rec.station[k]*o.group/350),f=>lobe(f,3,9),f=>2*PI*f*rec.station[k]*o.group/1500);
     // Another vessel: a train of pulses with straight arrivals over the spread.
     if(o.ship>0){const v=random(turn,10,floor(sn/3)),t0=v()*ns*dt,step=.37*(sn%3),at=plan.nodes?[q.x,q.y]:[rec.x[k],rec.y[k]],d=hypot(at[0]-o.Lx/2-ship.d*cos(ship.a),at[1]-(o.Ly||0)/2-ship.d*sin(ship.a))-ship.d;for(let m=0;m<3;m++){const t=((t0+step+d/1500)%(ns*dt)+ns*dt)%(ns*dt)+.075*m,a=o.ship*ref*(-.6)**m*3;for(let f=1;f<n/2&&f*df<90;f++){const h=f*df,b=a*lobe(h,12,45)*df*dt*n*.02*9,p=-2*PI*h*t;re[f]+=b*cos(p);im[f]+=b*sin(p);}}}
    }else{
     if(o.wind>0){const v=random(turn,11,id,floor(i/6))();if(v<.3)shape(own,o.wind*(.3+3*v),f=>lobe(f,5,30));}
     if(o.power>0&&stand()<.18){const f=round(o.mains/df),p=2*PI*own();if(f<n/2){const a=o.power*ref*n*.7*(.4+stand());re[f]+=a*cos(p);im[f]+=a*sin(p);}}
     // A pump jack or an engine: a steady hum that spreads over the ground.
     if(o.pump>0){const d=hypot(rec.x[k]-pump.x,rec.y[k]-pump.y);if(d<1500){const R=random(turn,12,i),a=o.pump*3*sqrt(30/max(30,d))*exp(-d/600);shape(R,a,f=>{let s=0;for(let m=1;m<5;m++)s+=exp(-(((f-m*pump.f)/.6)**2))/m;return s;},f=>2*PI*f*d/450);}}
    }
    if(own()<o.spikes/100)burst=1;
   }
   const power=on.noise?exp(o.strength/100*gauss(random(turn,13,sn))):1,gain=bad*(on.noise?coupling:1);
   re[0]=im[0]=re[n/2]=im[n/2]=0;for(let f=1;f<n/2;f++){re[f]*=2;im[f]*=2;}for(let f=n/2+1;f<n;f++)re[f]=im[f]=0;qFFT(re,im,true);
   for(let j=0;j<ns;j++)out[at+j]=gain*power*re[j];
   if(burst)for(let m=0;m<3;m++){const j=floor(own()*ns);out[at+j]+=(own()<.5?-1:1)*25*ref*(1+own());}
   return {offset:x,dead:false,late,S,G};
  }
  // Adds the traces of one gather that reflect on a line to its stack: moveout and header statics taken out, far stretch muted.
  // also: the same gather in the other survey. A trace counts only when both lie on the line.
  function stack(i,on,want,sum,fold,also){
   const q=plan.shots[i],rec=plan.spread(i),a=new Float32Array(ns);
   const spot=(q,rec,k)=>{let f=.5;if(plan.nodes){const c=g.near0??(g.near0=(g.ny>>1)*g.nx+(g.nx>>1)),v=g.V2.subarray(c*knots,(c+1)*knots);f=share(v,want.time,g.water[c]/2);return [q.x+f*(rec.x[k]-q.x),q.y+f*(rec.y[k]-q.y)];}return [(q.x+rec.x[k])/2,(q.y+rec.y[k])/2];};
   const inside=p=>p[0]>-g.sx/2&&p[0]<o.Lx+g.sx/2&&(!(o.Ly>0)||abs(p[1]-want.y)<=want.half);
   for(let k=0;k<rec.n;k++){const p=spot(q,rec,k);if(!inside(p)||also&&!inside(spot(also.q,also.rec,k))||want.keep<1&&random(o.seed,15,i,k)()>want.keep)continue;
    const m=trace(i,q,rec,k,a,0,on);if(m.dead)continue;const b=clamp(round(p[0]/g.sx),0,g.nx-1),c=(g.ny>1?clamp(round(p[1]/g.sy),0,g.ny-1):0)*g.nx+b,w=g.water[c],lift=plan.nodes?seat.tw/2:0;
    for(let j=1;j<ns;j++){const z=j*dt;if(lift&&z<=w+.01)continue;const u=min(knots-1.001,z/gap),n=floor(u),v=g.V2[c*knots+n]*(1-u+n)+g.V2[c*knots+n+1]*(u-n),all=z-lift,v2=lift?(z*v-lift*2.25e6)/all:v,T=sqrt(all*all+m.offset**2/v2);if(T>1.45*all)continue;const at=(T+(m.S?m.late:0))/dt;if(at>ns-2)break;sum[b*ns+j]+=read(a,at,ns)*(o.decay?max(.05,T)*v2/1.125e6:1);fold[b*ns+j]++;}
   }
  }
  return {trace,n,surface,stack};
 }
 // Time gain for display and for the files: none, a power of time, or automatic over a window.
 // by: take the automatic gain from these traces, so that a difference keeps its scale.
 function levelled(a,ns,dt,how,by=a,out=new Float32Array(a.length)){for(let s=0;s<a.length;s+=ns){if(how==='agc'){const h=max(4,round(.25/dt));let sum=0;for(let j=0;j<min(ns,h);j++)sum+=by[s+j]**2;for(let j=0;j<ns;j++){if(j+h<ns)sum+=by[s+j+h]**2;if(j-h-1>=0)sum-=by[s+j-h-1]**2;const m=min(ns,j+h+1)-max(0,j-h);out[s+j]=sum>1e-20?a[s+j]/sqrt(max(1e-30,sum/m)):0;}}else for(let j=0;j<ns;j++)out[s+j]=a[s+j]*(how==='time'?(j*dt)**1.8:1);}return out;}
 return {layout,fold,ground,column,heads,wide,margin,plane,shift,recorder,levelled,terrain,random};
}
