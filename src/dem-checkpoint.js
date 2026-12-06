// Lossless CPU DEM checkpoint codec. GPU checkpoints require additional device history readback.
function dem84Checkpoint(s){
 if(!s||!(s.history instanceof Map)||!Number.isInteger(s.step)||s.step<0||s.step>s.p.steps||s.gpuParity)throw Error('Expected CPU DEM state');
 return JSON.stringify({schema:'seismodel-dem-cpu/1',state:{...s,history:[...s.history]}});
}
function dem84Restore(raw){
 const c=JSON.parse(raw);if(c?.schema!=='seismodel-dem-cpu/1')throw Error('Unsupported checkpoint schema');
 const s=c.state;if(!s||!s.p)throw Error('Missing checkpoint state');
 const mass=dem48Check(s.p),n=s.p.cols*s.p.rows,finite=Number.isFinite;
 if(s.m!==mass||!finite(s.W)||!finite(s.H)||s.W!==(s.p.cols+.5)*(2*s.p.radius)||s.H!==(s.p.rows-1)*Math.sqrt(3)*s.p.radius+2*s.p.radius||!Number.isInteger(s.step)||s.step<0||s.step>s.p.steps||!Array.isArray(s.particles)||s.particles.length!==n||!Array.isArray(s.bonds)||!Array.isArray(s.history))throw Error('Invalid checkpoint dimensions');
 const degree=new Uint32Array(n),broken=new Uint32Array(n),seen=new Set();
 for(const b of s.bonds){if(!Number.isInteger(b.i)||!Number.isInteger(b.j)||b.i<0||b.j>=n||b.i>=b.j||!finite(b.L)||b.L<=0||typeof b.broken!=='boolean'||seen.has(b.i*n+b.j))throw Error('Invalid checkpoint bond');seen.add(b.i*n+b.j);degree[b.i]++;degree[b.j]++;if(b.broken){broken[b.i]++;broken[b.j]++;}}
 if(s.broken!==broken.reduce((a,b)=>a+b,0)/2)throw Error('Invalid broken bond count');
 for(let i=0;i<n;i++){const q=s.particles[i];if(!q||!['x','z','vx','vz','vp','vs','rho','damage','lith'].every(k=>finite(q[k]))||q.degree!==degree[i]||q.broken!==broken[i]||q.damage!==(degree[i]?broken[i]/degree[i]:0))throw Error('Invalid checkpoint particle');}
 const h=new Map();for(const e of s.history){if(!Array.isArray(e)||e.length!==2||!Number.isInteger(e[0])||e[0]<0||e[0]>=n*n||Math.floor(e[0]/n)>=e[0]%n||!finite(e[1])||h.has(e[0]))throw Error('Invalid checkpoint contact history');h.set(e[0],e[1]);}s.history=h;return s;
}
