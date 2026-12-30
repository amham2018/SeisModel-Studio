// The 3D engine against a stored Devito record: dipping bed, salt ball and changing density.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
const at=n=>fileURLToPath(new URL('../validation/'+n,import.meta.url)),folder=mkdtempSync(join(tmpdir(),'volume-')),out=join(folder,'app.json');
try{
 execFileSync(process.execPath,[at('volume.mjs'),out]);
 const a=JSON.parse(readFileSync(out,'utf8')),b=JSON.parse(readFileSync(at('reference/volume-acoustic.json'),'utf8'));
 assert.deepEqual([a.shot,a.receivers,a.ns,a.sample],[b.shot,b.receivers,b.ns,b.sample]);
 b.traces.forEach((r,i)=>{let e=0,q=0;r.forEach((v,j)=>{e+=(a.traces[i*a.ns+j]-v)**2;q+=v*v});const m=Math.sqrt(e/q);console.log('Receiver '+(i+1)+' '+(100*m).toFixed(2)+' %');assert(m<.012)});
}finally{rmSync(folder,{recursive:true})}
console.log('3D reference passed');
