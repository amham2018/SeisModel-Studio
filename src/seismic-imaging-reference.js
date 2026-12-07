// Constant-velocity Kirchhoff prestack depth migration reference (2D).
// Straight-ray travel times; linear trace interpolation; unweighted amplitude sum.
function kirchhoff50(p,shots){
 const {nx,nz,dx,dz,dt,velocity}=p,N=nx*nz;
 if(![nx,nz].every(Number.isInteger)||nx<1||nz<1||N>2000000||![dx,dz,dt,velocity].every(v=>Number.isFinite(v)&&v>0)||!Array.isArray(shots)||!shots.length)throw Error('Invalid migration geometry');
 let count=0;
 for(const s of shots){if(![s.x,s.z].every(Number.isFinite)||!Array.isArray(s.receivers)||s.receivers.length!==s.traces.length)throw Error('Invalid shot');for(let j=0;j<s.receivers.length;j++){const q=s.receivers[j],t=s.traces[j];if(![q.x,q.z].every(Number.isFinite)||!t||t.length<2||!Array.from(t).every(Number.isFinite))throw Error('Invalid receiver trace');count++;}}
 if(!count||N*count>100000000)throw Error('Migration work budget exceeded');
 const image=new Float64Array(N),fold=new Uint32Array(N);
 for(let x=0;x<nx;x++)for(let z=0;z<nz;z++){
 const X=x*dx,Z=z*dz,i=x*nz+z;
 for(const s of shots){const a=Math.hypot(X-s.x,Z-s.z)/velocity;for(let j=0;j<s.receivers.length;j++){const q=s.receivers[j],tr=s.traces[j],t=(a+Math.hypot(X-q.x,Z-q.z)/velocity)/dt,k=Math.floor(t);if(k>=0&&k<tr.length-1){image[i]+=tr[k]+(t-k)*(tr[k+1]-tr[k]);fold[i]++;}}}
 }
 return {image,fold,nx,nz};
}
// Multi-shot acquisition with explicit aggregate workload and trace budgets.
function acquire50(p,velocity,shots,receivers){
 if(!Array.isArray(shots)||!shots.length||!Array.isArray(receivers)||!receivers.length||p.nx*p.nz*p.nt*shots.length>100000000||shots.length*receivers.length*p.nt>10000000)throw Error('Survey budget exceeded');
 return shots.map(s=>({x:s.x*p.dx,z:s.z*p.dz,receivers:receivers.map(q=>({x:q.x*p.dx,z:q.z*p.dz})),traces:acoustic50(p,velocity,[s],receivers).traces}));
}
