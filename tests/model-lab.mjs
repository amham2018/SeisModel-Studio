// Calculations of the Scientific lab against known answers.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const read=f=>readFileSync(new URL('../src/'+f+'.js',import.meta.url),'utf8'),lab=read('sections/09');
const L=new Function(lab.slice(0,lab.indexOf('/* Experimental bounded'))+lab.slice(lab.indexOf('function labGassmann('),lab.indexOf('function lab4Options('))+['wavelets','elastic-engine','prestack-engine','model-lab'].map(read).join('\n')+';return modelLab')();
const near=(a,b,e,m)=>assert(Math.abs(a-b)<=e,m+': '+a+' instead of '+b),make=rows=>{let top=0,t0=0;return rows.map(([h,vp,vs,rho,eps=0,delta=0])=>{const l={top,base:top+h,vp,vs,rho,eps,delta,t0};top+=h;t0+=2*h/vp;return l})};
const col=make([[500,2000,900,2.1],[60,2300,1100,2.15],[500,2100,950,2.12],[600,3000,1600,2.4],[300,3600,2000,2.5]]);
// A fault zone of thin slices becomes one layer with the same travel time.
{const a=make([[100,2000,900,2.1],[1,2500,1200,2.2],[1,3000,1500,2.3],[1,2600,1200,2.2],[90,2400,1100,2.2],[1,3000,1500,2.4],[80,2500,1200,2.2]]),b=L.slices(a);assert.deepEqual(b.map(l=>l.base-l.top),[100,3,90,1,80]);near(b[1].t0+6/b[1].vp,a[4].t0,1e-12,'Fault zone time')}
// Tuning: the strongest peak-to-trough of a wedge with opposite reflections falls at the tuning thickness.
{const f=30,v=2400;let best=0,at=0;for(let h=4;h<40;h+=.25){const w=L.pulse(f);let hi=0,lo=0;for(let t=-.05;t<.08;t+=.0002){const s=w.at(t)-w.at(t-2*h/v);hi=Math.max(hi,s);lo=Math.min(lo,s)}if(hi-lo>best+1e-9){best=hi-lo;at=h}}near(at,L.TUNE*v/f,.6,'Tuning thickness')}
{const r=L.resolution(col,{freq:25});assert.equal(r[1].state,'resolved');assert.equal(L.resolution(col,{freq:6})[1].state,'thin');near(r[1].needed,L.TUNE*2300/60,1e-9,'Frequency needed')}
// Absorption: the spectrum f² exp(-f²/fp²) exp(-πft/Q) peaks where the formula says.
{let best=0,at=0;for(let f=1;f<60;f+=.01){const s=f*f*Math.exp(-f*f/900)*Math.exp(-Math.PI*f*2/60);if(s>best){best=s;at=f}}near(L.peakAfter(30,2,60),at,.02,'Peak frequency after absorption')}
// Amplitudes with angle: small contrasts follow Shuey, and the classes come out as published.
{const a={vp:2500,vs:1200,rho:2.2},b={vp:2550,vs:1235,rho:2.21},q=L.angles(a,b),A=.5*(50/2525+.01/2.205),G=.5*50/2525-2*(1217.5/2525)**2*(.01/2.205+2*35/1217.5);near(q.A,A,2e-4,'Intercept');near(q.G,G,3.5e-3,'Gradient, fitted to 30°');assert.deepEqual([[.1,-.2],[0,-.2],[-.1,-.2],[-.1,.1]].map(v=>L.group(...v)),['I','II','III','IV'])}
// Fluids: shear stiffness stays, brine for brine changes nothing, gas softens. A contact splits the layer.
{const l={vp:3000,vs:1600,rho:2.25},g=L.replace(l,{fluid:'gas'}),s=L.replace(l,{fluid:'brine'});near(g.rho*g.vs**2,l.rho*l.vs**2,1,'Shear modulus');near(s.vp,l.vp,1e-6,'Brine for brine');assert(g.vp<l.vp&&g.rho<l.rho);
 const c=[make([[500,2400,1100,2.3],[100,3000,1600,2.25],[400,3300,1800,2.4]]),make([[520,2400,1100,2.3],[100,3000,1600,2.25],[400,3300,1800,2.4]])],ids=L.follow(c,0,1);assert.deepEqual([...ids],[1,1]);const out=L.fill(c,ids,560,{fluid:'gas'});assert.equal(out[0].length,4);assert.equal(out[0][1].base,560);assert.equal(c[0].length,3);assert(out[0][3].t0>c[0][2].t0);assert.equal(L.fill(c,ids,510,{fluid:'gas'})[1],c[1])}
// Velocity analysis: picks return RMS velocities, and Dix returns the layers.
{const m=make([[600,2000,900,2.1],[500,2500,1200,2.3],[700,3000,1500,2.4],[300,3500,1900,2.5]]),dt=.002,o={dt,max:1200},g=L.gather(m,{freq:30,dt,ns:800,max:1200,count:49}),s=L.semblance(g,{...o,lo:1500,hi:4000,count:126}),p=L.picks(s,g,dt),v=L.rmsVelocity(m);assert.equal(p.length,3);p.forEach(([t,u],i)=>{near(t,v[i][0],.003,'Pick time');near(u/v[i][1],1,.02,'RMS velocity')});L.dix(v.slice(0,3)).forEach(([,,u],i)=>near(u,m[i].vp,1e-6,'Dix'));const flat=L.correct(g,v,o),j=Math.round(v[1][0]/dt);near(Math.max(...flat[20].slice(j-4,j+5))/Math.max(...flat[0].slice(j-4,j+5)),1,.12,'Flat gather')}
// Impedance: the exact start model stays, and data repair a wrong one.
{const dt=.002,ns=600,wave=L.pulse(30),T=L.logImpedance(col,dt,ns),f=A=>{const r=new Float64Array(ns);for(let j=1;j<ns;j++){const q=(A[j]-A[j-1])/2;for(let k=-40;k<=40;k++)if(r[j+k]!==undefined)r[j+k]+=q*wave.at(k*dt)}return r},d=f(T),low=L.lowpass(T,dt,5),fit=L.invert(d,low,{dt,wave,damp:1e-3}),err=A=>Math.sqrt(A.reduce((s,v,i)=>s+(v-T[i])**2,0));assert(err(L.invert(d,T,{dt,wave,damp:1e-3}))<1e-9);assert(err(fit)<.55*err(low),err(fit)+' '+err(low));near(L.lowpass(new Float64Array(300).fill(3),dt,5)[7],3,1e-9,'Constant')}
// Anisotropy: isotropic rays are circles, NMO velocity and horizontal velocity follow Thomsen.
{const m={vp:3000,vs:1500,eps:.2,delta:.08};near(Math.hypot(...L.ray({...m,eps:0,delta:0},.7)),3000,.01,'Isotropic ray');near(L.phase(m,Math.PI/2),3000*Math.sqrt(1.4),.01,'Horizontal P');const q=L.moveout(m);assert(Math.abs(q.rows[3][3])<2e-7*1&&q.rows.at(-1)[3]<0);near(q.mistie,Math.sqrt(1.16)-1,1e-12,'Mistie');const x=.1,r=L.moveout(m,.1,2).rows[1];near(x/Math.sqrt(r[1]**2-(2/3000)**2),q.vn,3,'NMO velocity')}
near(L.rms(L.noise(20,500,.002,25)),1,.05,'Noise level');console.log('Scientific lab calculations passed');
