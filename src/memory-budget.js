function studioTrackedBytes(roots){const seen=new WeakSet(),buffers=new Set(),pending=[...roots];let bytes=0;while(pending.length){const v=pending.pop();if(!v||typeof v!=='object'||seen.has(v))continue;seen.add(v);if(ArrayBuffer.isView(v)||v instanceof ArrayBuffer||(typeof SharedArrayBuffer!=='undefined'&&v instanceof SharedArrayBuffer)){const b=ArrayBuffer.isView(v)?v.buffer:v;if(!buffers.has(b)){buffers.add(b);bytes+=b.byteLength;}continue;}if(Array.isArray(v)){for(const a of v)if(a&&typeof a==='object')pending.push(a);continue;}if(v instanceof Map){for(const [k,a] of v){pending.push(k,a);}continue;}if(v instanceof Set){for(const a of v)pending.push(a);continue;}if(Object.getPrototypeOf(v)!==Object.prototype&&Object.getPrototypeOf(v)!==null)continue;for(const k of Object.keys(v))pending.push(v[k]);}return bytes;}
function studioAllocationBudget(retained,additional,limit){if(![retained,additional,limit].every(Number.isSafeInteger)||retained<0||additional<0||limit<=0||!Number.isSafeInteger(retained+additional))throw Error('Invalid memory budget estimate');return {retained,additional,limit,allowed:retained+additional<=limit};}
function studioCheckAllocation(additional,label,extraRoots=[]){const limit=Math.floor(Number($('studioMemoryBudget').value)*1073741824),retained=studioRetainedBytes(extraRoots),q=studioAllocationBudget(retained,Math.ceil(additional),limit);if(!q.allowed)throw Error(label+' exceeds selected memory budget; reduce survey or release retained data.');return q;}

function studioRetainedBytes(extraRoots = []) {
    return studioTrackedBytes([D,researchGrid,regionalBathymetryCache,regionalState,studioPerf.building,
        ...studioPerf.labRoots(),...studioPerf.tuningRoots(),...studioPerf.prestackRoots(),
        ...studioPerf.structuralRoots(),...extraRoots]) + studioPerf.workerBytes;
}

function studioTraceWorkerBytes(c) {
    const count = Math.min(c.nx*c.ny,cpuCount());
    const parallel = count > 1 && typeof Worker === 'function';
    const copies = parallel ? count*studioTrackedBytes([c.importGrid,c.regional]) : 0;
    const block = Math.max(1,Math.min(64,Math.floor(262144/c.ns)));
    return copies + (parallel ? count : 1)*(block*c.ns*4 + c.ns*16);
}
// One volume is one block of memory. Browsers limit the size of a block, whatever the budget.
function studioVolumeArray(samples){try{return new Float32Array(samples)}catch{throw Error('The browser could not reserve '+(samples*4/1073741824).toFixed(1)+' GiB in one piece. Most browsers allow about 8 GiB for one volume, if that much is free. Use a smaller survey, a coarser sampling, or Large-volume mode, which writes straight to a file.')}}
// The default is 16 GiB, and less on computers that report little memory.
{const n=$('studioMemoryBudget'),has=Number(navigator.deviceMemory)||8;n.value=has>=8?'16':has>=4?'4':'2'}
