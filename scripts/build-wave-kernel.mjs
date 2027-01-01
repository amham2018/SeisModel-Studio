// Compile the C kernels in src/ to JavaScript files. Requires clang with the wasm32 target and wasm-ld.
import {execFileSync} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
const root=resolve(import.meta.dirname,'..'),dir=mkdtempSync(join(tmpdir(),'wave-kernel-')),out=join(dir,'k.wasm');
try{
 for(const [source,name] of [['wave-kernel','waveKernel'],['forward-kernel','forwardKernel'],['volume-kernel','volumeKernel'],['recover-kernel','recoverKernel'],['net-kernel','netKernel'],['born-kernel','bornKernel']]){
  execFileSync('clang',['--target=wasm32','-O3','-msimd128',...(/^(net|born)/.test(source)?['-ffast-math']:['-ffp-contract=off']),'-nostdlib','-Wl,--no-entry','-Wl,--import-memory','-Wl,--strip-all','-o',out,resolve(root,'src/'+source+'.c')],{stdio:'inherit'});
  const bytes=readFileSync(out);
  writeFileSync(resolve(root,'src/'+source+'.js'),'// Generated from src/'+source+'.c by scripts/build-wave-kernel.mjs.\nconst '+name+'=\''+bytes.toString('base64')+'\';\n');
  console.log(source+' '+bytes.length+' bytes');
 }
}finally{rmSync(dir,{recursive:true,force:true});}
