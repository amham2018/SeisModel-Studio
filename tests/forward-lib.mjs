// Loads the forward engines in Node with a gridded model, or with real column functions replaced.
import {readFileSync} from 'node:fs';
const read=n=>readFileSync(new URL('../src/'+n,import.meta.url),'utf8');
const stub=`const earthColumn=(c,x,y)=>({x,y,water:0}),eventList=(c,x,y)=>c.beds(x*c.dx,y*c.dy).map(([z,v,r])=>[0,r,z,v]),earthMaterial=(c,q,z)=>{const g=c.importGrid;if(!g||!q)return [c.below,2];const i=(Math.round(q.y)*g.nx+Math.round(q.x))*g.nz+Math.max(0,Math.min(g.nz-1,Math.floor(z/g.dz+1e-9)));return [g.values[i],g.rhoValues?g.rhoValues[i]:2];},anisotropic=()=>false,materialCells=()=>false;`;
export const f=new Function(stub+read('wavelets.js')+read('wave-kernel.js')+read('forward-kernel.js')+read('wave-model.js')+read('elastic-engine.js')+read('forward-core.js')+read('forward-options.js')+read('forward-illumination.js')+read('forward-elastic.js')+read('forward-run.js')+';return {engineIllumination,engineSurveyBasis,engineRayGrid,engineRayUp,engineInterface,angleStackMean,elasticCoefficients,waveValue,engineCompute,enginePlan,engineOptions,engineEikonal,engineOperator,engineWavelet,engineFFT,engineCalibrate,engineFitKernels,engineReadKernels,engineCache,engineColumn,engineClock,engineJob,engineBackgroundKey,engineLineFor}')();
// vp(x,z) sampled on the survey grid. rho optional.
export function config(o,vp,rho){
 const c={dim:o.ny>1?'3D':'2D',nx:161,ny:1,nout:1,dx:20,dy:20,domain:'Time',ns:501,dt:4,dz:5,wave:'Ricker',freq:25,wavePhaseType:'Standard',wavePhase:0,layers:[],water:0,seed:1,modelMethod:'psf',engineAccuracy:'Balanced',engineDensity:rho?'Model':'Constant',engineAngle:60,qFactor:0,divergence:0,...o};
 const gz=o.gz||5,nz=Math.round((o.depth||2000)/gz)+1,values=new Float32Array(c.nx*c.ny*nz),rhoValues=rho?new Float32Array(values.length):undefined;
 for(let y=0;y<c.ny;y++)for(let x=0;x<c.nx;x++)for(let k=0;k<nz;k++){const q=(y*c.nx+x)*nz+k;values[q]=vp(x*c.dx,k*gz+1e-6,y*c.dy);if(rho)rhoValues[q]=rho(x*c.dx,k*gz+1e-6,y*c.dy);}
 c.importGrid={nx:c.nx,ny:c.ny,nz,dz:gz,values,rhoValues};c.maxDepth=(nz-1)*gz;if(c.domain==='Depth')c.ns=Math.round(c.maxDepth/c.dz)+1;return c;
}
// Exact layer columns: beds(x,y) returns [[depth, vp above, coefficient], …], below the last velocity.
export function layered(o,beds,below,depth=2000){
 const c=config({...o,depth},()=>2000);delete c.importGrid;c.beds=beds;c.below=below;c.maxDepth=depth;return c;
}
