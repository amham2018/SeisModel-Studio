function sinc(x){return Math.abs(x)<1e-9?1:Math.sin(x)/x}
function waveValue(c,t){let p=Math.PI*c.freq*t,q=p*p;if(c.wave==='Ormsby'){let [a,b,d,e]=[c.f1,c.f2,c.f3,c.f4];let term=f=>f*f*sinc(Math.PI*f*t)**2;return ((term(e)-term(d))/(e-d)-(term(b)-term(a))/(b-a))/(e+d-b-a)}if(c.wave==='Klauder'){let T=c.sweepDuration,u=Math.abs(t),B=c.sweepHigh-c.sweepLow;if(u>=T)return 0;return (1-u/T)*sinc(Math.PI*B*t*(1-u/T))*Math.cos(Math.PI*(c.sweepLow+c.sweepHigh)*t)}return c.wave==='Ricker'?(1-2*q)*Math.exp(-q):-2.3316*p*Math.exp(-q)}
function waveHalf(c){return c.wave==='Ormsby'?3/c.f1:c.wave==='Klauder'?c.sweepDuration:3/c.freq}
// Constant-Q propagation (Kolsky-Futterman). tstar = travel time / Q in seconds.
// Amplitude exp(-pi f tstar) with logarithmic velocity dispersion about f0:
// frequencies above f0 arrive early and those below arrive late.
// Filtered wavelets are tabulated on a tstar grid and interpolated.
function qFFT(re,im,inverse){const n=re.length;for(let i=1,j=0;i<n;i++){let b=n>>1;for(;j&b;b>>=1)j^=b;j^=b;if(i<j){[re[i],re[j]]=[re[j],re[i]];[im[i],im[j]]=[im[j],im[i]];}}for(let m=2;m<=n;m*=2){const h=m/2,w=(inverse?2:-2)*Math.PI/m;for(let k=0;k<h;k++){const a=Math.cos(w*k),b=Math.sin(w*k);for(let i=k;i<n;i+=m){const j=i+h,x=re[j]*a-im[j]*b,y=re[j]*b+im[j]*a;re[j]=re[i]-x;im[j]=im[i]-y;re[i]+=x;im[i]+=y;}}}if(inverse)for(let i=0;i<n;i++){re[i]/=n;im[i]/=n;}}
function qBank(c){
 const key=[c.wave,c.freq,c.f1,c.f2,c.f3,c.f4,c.sweepLow,c.sweepHigh,c.sweepDuration].join();
 if(qBank.last?.key===key)return qBank.last;
 const high=c.wave==='Ormsby'?c.f4:c.wave==='Klauder'?c.sweepHigh:3*c.freq;
 return qBank.last={key,c:{...c},high,reference:high/3,dt:1/(20*high),step:.01/high,half:waveHalf(c),rows:new Map(),size:0};
}
function qRow(bank,i){
 let row=bank.rows.get(i);if(row)return row;
 const s=i*bank.step,{dt,c}=bank,reach=bank.half+4*s;
 let n=64;while(n*dt<2.2*reach)n*=2;
 const re=new Float64Array(n),im=new Float64Array(n);
 for(let j=-n/2;j<n/2;j++)if(Math.abs(j*dt)<=bank.half)re[(j+n)%n]=waveValue(c,j*dt);
 qFFT(re,im);im[0]=im[n/2]=re[n/2]=0;
 for(let k=1;k<n/2;k++){
  const f=k/(n*dt),g=Math.exp(-Math.PI*f*s),phase=2*f*s*Math.log(f/bank.reference),a=g*Math.cos(phase),b=g*Math.sin(phase),x=re[k]*a-im[k]*b,y=re[k]*b+im[k]*a;
  re[k]=re[n-k]=x;im[k]=y;im[n-k]=-y;
 }
 qFFT(re,im,true);
 row=Float32Array.from({length:n},(_,j)=>re[(j+n/2)%n]);
 if(bank.size+n>16777216){bank.rows.clear();bank.size=0;}
 bank.rows.set(i,row);bank.size+=n;return row;
}
function qSampler(bank,s,band,f0){
 const tstar=s*band,g=tstar/bank.step,i=Math.floor(g),u=g-i,shift=tstar/Math.PI*Math.log(band*bank.reference/f0),A=qRow(bank,i),B=qRow(bank,i+1);
 const read=(a,t)=>{const x=t/bank.dt+a.length/2,j=Math.floor(x),v=x-j;if(j<1||j+2>=a.length)return 0;const p=a[j-1],q=a[j],r=a[j+1],w=a[j+2];return q+.5*v*(r-p+v*(2*p-5*q+4*r-w+v*(3*(q-r)+w-p)));};
 return {half:bank.half+4*tstar+Math.abs(shift),value:t=>(1-u)*read(A,t+shift)+u*read(B,t+shift)};
}
function waveValidate(c){if(c.wave==='Ormsby'&&!(c.f1>0&&c.f1<c.f2&&c.f2<c.f3&&c.f3<c.f4))throw Error('Ormsby requires 0 < f1 < f2 < f3 < f4');if(c.wave==='Klauder'&&!(c.sweepLow>0&&c.sweepHigh>c.sweepLow&&c.sweepDuration>=.05&&c.sweepDuration<=10))throw Error('Invalid Klauder sweep parameters');let high=c.wave==='Ormsby'?c.f4:c.wave==='Klauder'?c.sweepHigh:c.freq;if(!Number.isFinite(high)||high<=0)throw Error('Wavelet frequency must be positive.');let minVp=Math.min(2000,...c.layers.map(a=>a[1]));if(c.water>0||c.regional)minVp=Math.min(minVp,1500);
 for(const b of c.customBodies||[])if(b.vp>0)minVp=Math.min(minVp,b.vp);
 if(c.domain==='Depth'&&c.importGrid?.values)for(const vp of c.importGrid.values)if(vp>0&&vp<minVp)minVp=vp;
 let nyq=c.domain==='Depth'?minVp/(4*c.dz):500/c.dt;if(c.wave==='Ricker'&&high<nyq&&nyq/high<1.5)throw Error('Ricker bandwidth approaches Nyquist. Reduce frequency or sample interval to reserve at least 1.5 times peak frequency.');
 if(!(high<nyq)){let limit=c.domain==='Depth'?minVp/(4*high):500/high;throw Error(`${c.wave}: frequency ${high} Hz must be below Nyquist ${nyq.toFixed(2)} Hz. Set ${c.domain==='Depth'?'depth interval':'time interval'} strictly below ${limit.toFixed(3)} ${c.domain==='Depth'?'m':'ms'}, or reduce frequency.`);} }
