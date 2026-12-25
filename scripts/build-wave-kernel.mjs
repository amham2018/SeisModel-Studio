// Compile src/wave-kernel.c to src/wave-kernel.js. Requires clang with the wasm32 target and wasm-ld.
import {execFileSync} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
const root=resolve(import.meta.dirname,'..'),dir=mkdtempSync(join(tmpdir(),'wave-kernel-')),out=join(dir,'k.wasm');
try{
 execFileSync('clang',['--target=wasm32','-O3','-msimd128','-ffp-contract=off','-nostdlib','-Wl,--no-entry','-Wl,--import-memory','-Wl,--strip-all','-o',out,resolve(root,'src/wave-kernel.c')],{stdio:'inherit'});
 const bytes=readFileSync(out);
 writeFileSync(resolve(root,'src/wave-kernel.js'),'// Generated from src/wave-kernel.c by scripts/build-wave-kernel.mjs.\nconst waveKernel=\''+bytes.toString('base64')+'\';\n');
 console.log('Wave kernel '+bytes.length+' bytes');
}finally{rmSync(dir,{recursive:true,force:true});}
