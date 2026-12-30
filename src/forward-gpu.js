// Emulated adapters are far slower than the CPU engine. Automatic never picks one.
// A browser that never answers must not hold up a run, so the question ends after 3 s.
async function engineRealGPU(){
 const a=navigator.gpu?await Promise.race([navigator.gpu.requestAdapter({powerPreference:'high-performance'}).catch(()=>null),new Promise(r=>setTimeout(r,3000,null))]):null,i=a?.info||{};
 return !!a&&!(i.isFallbackAdapter||a.isFallbackAdapter||/swiftshader|llvmpipe|lavapipe|software/i.test([i.vendor,i.architecture,i.device,i.description].join(' ')));
}
// Exploding reflectors, or recorded traces sent back into the ground, on the GPU. options are those of waveSolve.
async function engineGPUSolve(p,vp,rho,{receivers,...options},progress,check){
 const r=await waveGPURun('acoustic',p,s=>waveSolve(p,vp,rho,{...options,...s,prepare:true}),[{receivers}],progress,check);return {...r.results[0],bytes:r.bytes};
}
