// Which dips and opening angles a survey records from every point of a line, and the point response that follows.
// From an image point, rays leave upwards at every angle through the smoothed model. A bed of dip d and incidence
// angle g is recorded if the rays d + g and d − g come up at a shot and at a receiver of the survey.
// The response of that dip is the mean over the recorded g of W(q / cos g) / cos g, with q = v|K|/2: far
// offsets image with a longer wavelet, and dips without a ray pair are missing.
const engineIlluminationStep=2,engineIlluminationTop=80;
// Smoothed velocity below a line, repeated outwards beyond the survey.
function engineRayGrid(c,o,y,depth){
 const W=(c.nx-1)*c.dx,hx=Math.max(c.dx,W/400),nx=Math.round(W/hx)+1,dz=Math.max(5,depth/300),nz=Math.ceil(depth/dz)+1,s=new Float32Array(nx*nz),clocks=[];
 for(let i=0;i<nx;i++){const col=engineColumn(c,Math.min(c.nx-1,i*hx/c.dx),y,o.constant),clock=engineClock(col);let a=0;clocks.push(clock);for(let k=0;k<nz;k++){const b=clock.time((k+1)*dz);s[i*nz+k]=(b-a)/(2*dz);a=b;}}
 // The rays see the model at the scale of half a wavelength, as waves do.
 const r=Math.max(40,1/(s.reduce((a,b)=>a+b,0)/s.length)/effectFreq(c)/2),v=engineSmooth(s,nx,nz,r/hx,r/dz).map(a=>1/a);
 return {v,nx,nz,hx,dz,clocks,at(x,z,out){const p=Math.max(0,Math.min(nx-1.001,x/hx)),q=Math.max(0,Math.min(nz-1.001,z/dz-.5)),i=Math.floor(p),k=Math.floor(q),u=p-i,w=q-k,j=i*nz+k,a=v[j],b=v[j+1],d=v[j+nz],e=v[j+nz+1],inside=x>=0&&x<=W;out[0]=(1-u)*((1-w)*a+w*b)+u*((1-w)*d+w*e);out[1]=inside?((1-w)*(d-a)+w*(e-b))/hx:0;out[2]=((1-u)*(b-a)+u*(e-d))/dz;}};
}
// Surface position of the ray that leaves (x, z) at angle a from the vertical, positive towards +x. NaN if it does not come up.
function engineRayUp(m,x,z,a){
 const q=[0,0,0],far=6*z+20000,steps=4000,turn=(a,q)=>-(q[1]*Math.cos(a)+q[2]*Math.sin(a))/q[0];
 for(let n=0;n<steps;n++){
  const h=Math.min(40,Math.max(8,z/6));m.at(x,z,q);const b=a+turn(a,q)*h/2;m.at(x+Math.sin(a)*h/2,z-Math.cos(a)*h/2,q);const w=a+turn(b,q)*h,sx=Math.sin(b),sz=Math.cos(b);
  if(sz<.03)return NaN;if(z<=h*sz)return x+z*sx/sz;x+=h*sx;z-=h*sz;a=w;if(Math.abs(x)>far)return NaN;
 }
 return NaN;
}
// Recorded pairs: for every point, dip and incidence angle a value from 0 to 1.
function engineIllumination(c,o,y=0){
 const store=engineIllumination.cache??=new WeakMap();let lines=store.get(c);if(!lines)store.set(c,lines=new Map());const key=[y,JSON.stringify(o.lit)].join();if(lines.has(key))return lines.get(key);
 const s=o.lit,W=(c.nx-1)*c.dx,depth=engineSurvey(c,o).depth,tend=engineSurvey(c,o).tmax,m=engineRayGrid(c,o,y,depth),step=engineIlluminationStep,top=engineIlluminationTop,dips=2*top/step+1,nx=c.nx<2?2:Math.max(5,Math.min(33,Math.round(W/300)+1)),nt=10;
 const from=s.angles[0],to=Math.max(s.angles[1],from+1e-3),ng=Math.max(1,Math.ceil((to-from)/4)+1),gammas=Array.from({length:ng},(_,k)=>ng===1?(from+to)/2:from+k*(to-from)/(ng-1));
 const share=new Float32Array(nx*nt*dips*ng),z=new Float32Array(nx*nt),fan=1,rays=2*89/fan+1,X=new Float64Array(rays),read=a=>{const p=(a+89)/fan,i=Math.floor(p);return p<0||i>=rays-1?NaN:X[i]+(p-i)*(X[i+1]-X[i]);};
 const alive=x=>x>=-s.extra-1e-6&&x<=W+s.extra+1e-6&&!(s.gap>0&&Math.abs(x-s.at)<s.gap/2);
 // A shot at a, a receiver at b. Streamers trail the boat on one side only.
 const recorded=(a,b)=>{if(!alive(a)||s.gap>0&&!alive(Math.max(-s.extra,Math.min(W+s.extra,b))))return 0;const h=b-a,l=Math.abs(h);if(l<s.near-1e-6||l>s.far+1e-6)return 0;return s.spread==='Split spread'||(s.spread==='Streamer, trailing right'?h>=0:h<=0)?1:0;};
 for(let i=0;i<nx;i++)for(let l=0;l<nt;l++){
  const x=i*W/(nx-1),clock=m.clocks[Math.round(x/m.hx)]||m.clocks.at(-1),zz=Math.max(60,Math.min(depth,clock.depth(tend*l/(nt-1)))),at=i*nt+l;z[at]=zz;
  for(let r=0;r<rays;r++)X[r]=engineRayUp(m,x,zz,(r*fan-89)*Math.PI/180);
  for(let d=0;d<dips;d++)for(let g=0;g<ng;g++){
   // Small shifts of dip and angle stand for the width of the wave beam.
   let sum=0,all=0;for(const [e,w] of [[-3,1],[-1.5,2],[0,3],[1.5,2],[3,1]])for(const f of [-1,0,1]){const dip=d*step-top+e,q=Math.max(0,gammas[g]+f*1.5),a=read(dip-q),b=read(dip+q);all+=w;if(Number.isFinite(a)&&Number.isFinite(b))sum+=w*Math.max(recorded(a,b),recorded(b,a));}
   share[(at*dips+d)*ng+g]=sum/all;
  }
 }
 // Fold: recorded share of the angles, relative to the best flat bed at the same time.
 const fold=new Float32Array(nx*nt*dips),best=new Float32Array(nt);for(let q=0;q<fold.length;q++){let v=0;for(let g=0;g<ng;g++)v+=share[q*ng+g];fold[q]=v/ng;}
 const flat=top/step;for(let i=0;i<nx;i++)for(let l=0;l<nt;l++)best[l]=Math.max(best[l],fold[(i*nt+l)*dips+flat]);
 const r={nx,nt,dips,ng,gammas,share,fold,best,z,W,tend,step,top,smooth:m};lines.set(key,r);if(lines.size>40)lines.delete(lines.keys().next().value);return r;
}
// Responses of all points as a few common tables and their weights, so a line needs few convolutions.
// Each table holds complex values over dip and frequency q.
function engineSurveyBasis(c,o,wave,y=0){
 const m=engineIllumination(c,o,y),held=m.tables??=new Map(),id=[wave.high,o.lit.balanced].join();if(held.has(id))return held.get(id);const {nx,nt,dips,ng,gammas}=m,balanced=o.lit.balanced,nq=Math.min(320,Math.max(64,Math.ceil(wave.high*1.25/.6))),dq=wave.high*1.25/(nq-1),size=dips*nq*2,A=nx*nt;
 const cs=gammas.map(g=>Math.cos(g*Math.PI/180)),waves=Array.from({length:nt},(_,l)=>{const t=l*m.tend/(nt-1),ts=c.qFactor?t/c.qFactor:0,band=Math.max(.15,1-(c.freqDecay||0)/100*Math.min(1,l/(nt-1))**(c.fxDecayPower||1));return cs.map(k=>{const w=new Float32Array(2*nq);for(let q=0;q<nq;q++){const v=wave.at(q*dq/k,ts,band);w[2*q]=v[0]/k;w[2*q+1]=v[1]/k;}return w;});});
 const rows=Array.from({length:A},()=>new Float32Array(size));
 for(let a=0;a<A;a++){const l=a%nt,row=rows[a],best=Math.max(.02,m.best[l]);for(let d=0;d<dips;d++){const f=m.fold[a*dips+d];if(f<1e-4)continue;const scale=(balanced?1/Math.max(f,.08*best):1/best)/ng;for(let g=0;g<ng;g++){const u=m.share[(a*dips+d)*ng+g]*scale;if(!u)continue;const w=waves[l][g],b=d*nq*2;for(let q=0;q<2*nq;q++)row[b+q]+=u*w[q];}}}
 // Pivoted orthogonalization. The largest remainder gives the next table, until less than 3 % is left.
 const left=rows.map(r=>r.slice()),norm=r=>{let s=0;for(const v of r)s+=v*v;return s;},rest=left.map(norm),limit=9e-4*Math.max(...rest),tables=[],weights=Array.from({length:A},()=>[]);
 while(tables.length<14){
  let p=0;for(let a=1;a<A;a++)if(rest[a]>rest[p])p=a;if(!(rest[p]>limit))break;const k=1/Math.sqrt(rest[p]),t=left[p].map(v=>v*k);tables.push(t);
  for(let a=0;a<A;a++){let s=0;const r=left[a];for(let i=0;i<size;i++)s+=r[i]*t[i];weights[a].push(s);for(let i=0;i<size;i++)r[i]-=s*t[i];rest[a]=norm(r);}
 }
 const n=tables.length;
 const basis={map:m,n,left:Math.sqrt(Math.max(...rest)/Math.max(...rows.map(norm),1e-30)),
  // Weights of the tables for an event at x and two-way time t.
  weigh(x,t,out){out.fill(0);const p=Math.max(0,Math.min(nx-1,x/m.W*(nx-1))),q=Math.max(0,Math.min(nt-1,t/m.tend*(nt-1))),i=Math.min(nx-2,Math.floor(p)),j=Math.min(nt-2,Math.floor(q)),u=p-i,w=q-j;for(const [a,s] of [[i*nt+j,(1-u)*(1-w)],[i*nt+j+1,(1-u)*w],[(i+1)*nt+j,u*(1-w)],[(i+1)*nt+j+1,u*w]])if(s)for(let k=0;k<n;k++)out[k]+=s*weights[a][k];},
  // All tables at a dip in radians and a frequency, times g, into cell o of the planes re[k] and im[k].
  read(dip,f,g,re,im,o){const d=(dip*180/Math.PI+m.top)/m.step,q=f/dq;if(d<0||d>=dips-1||q>=nq-1)return;const i=Math.floor(d),j=Math.floor(q),u=d-i,w=q-j,a=(i*nq+j)*2,b=a+2*nq,s=g*(1-u)*(1-w),v=g*(1-u)*w,x=g*u*(1-w),y=g*u*w;for(let k=0;k<n;k++){const t=tables[k];re[k][o]=s*t[a]+v*t[a+2]+x*t[b]+y*t[b+2];im[k][o]=s*t[a+1]+v*t[a+3]+x*t[b+1]+y*t[b+3];}}};
 held.set(id,basis);return basis;
}
