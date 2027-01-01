import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve,relative} from 'node:path';

const root=resolve(import.meta.dirname,'..');
const version=readFileSync(resolve(root,'src/version.txt'),'utf8').trim();
const versionPattern=/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
const next=versionPattern.exec(version);
if(!next)throw Error('src/version.txt must contain a numeric major.minor.patch version.');

function expand(path,stack=[]){
    const full=resolve(root,path);
    if(!/^(src\/|born\.js$|docs\/[\w-]+\.md$)/.test(relative(root,full))||stack.includes(full))throw Error('Invalid include '+path);
    return readFileSync(full,'utf8').replace(/@@SEIS_INCLUDE:([^@]+)@@/g,(_,p)=>expand(p,[...stack,full])).replace(/@@SEIS_PICTURE:(src\/[\w/-]+\.webp)@@/g,(_,p)=>'data:image/webp;base64,'+readFileSync(resolve(root,p)).toString('base64'));
}

const html=expand('src/index.template.html').replaceAll('@@SEIS_VERSION@@',version);
const target=resolve(root,'index.html');
const flags=process.argv.slice(2);
const release=flags.indexOf('--check-release');
if(flags.includes('--check')||release>=0){
    if(readFileSync(target,'utf8')!==html)throw Error('Standalone HTML is stale; run node scripts/build.mjs');
    console.log('Standalone bundle is reproducible');
}else{
    writeFileSync(target,html);
}

// Keep the downloadable single-file CLI usable offline with the same bandwidth policy.
const runner=resolve(root,'native-engine.mjs');
const native=readFileSync(runner,'utf8');
const marker=/^const sharedWavelets=.*;$/m;
if(!marker.test(native))throw Error('Missing native wavelet bundle');
const synced=native.replace(marker,()=> 'const sharedWavelets='+JSON.stringify(readFileSync(resolve(root,'src/wavelets.js'),'utf8'))+';');
if(native!==synced){
    if(flags.includes('--check')||release>=0)throw Error('Native wavelets are stale. Rebuild first.');
    writeFileSync(runner,synced);
}
if(release>=0){
    const ref=flags[release+1];
    if(!ref||ref.startsWith('-'))throw Error('Provide the previous deployment commit or branch after --check-release.');
    const previous=execFileSync('git',['show',ref+':index.html'],{cwd:root,encoding:'utf8',maxBuffer:20*1024*1024});
    if(previous!==html){
        const deployed=previous.match(/<meta name="version" content="([^"]+)"/)?.[1];
        const old=versionPattern.exec(deployed??'');
        if(!old)throw Error('The comparison bundle does not contain a valid release version.');
        const expected=old[1]+'.'+old[2]+'.'+(BigInt(old[3])+1n);
        const major=(BigInt(old[1])+1n)+'.0.0';
        const minor=old[1]+'.'+(BigInt(old[2])+1n)+'.0';
        if(version===major||version===minor){
            const changes=readFileSync(resolve(root,'CHANGELOG.md'),'utf8');
            if(!changes.split('\n').some(line=>line.startsWith('## v'+version+' ')))throw Error('Document the feature release in CHANGELOG.md.');
        }else if(version!==expected)throw Error('Expected patch v'+expected+' or documented release v'+minor+' or v'+major+' after v'+deployed);
        console.log('Release verified v'+deployed+' → v'+version);
    }else{
        console.log('Bundle matches the comparison revision.');
    }
}

// The optional connected edition reuses the published data files as plain text.
// File hashes prevent a cached shell from reading offsets in a newer data set.
const {createHash}=await import('node:crypto');
let connected=html;
const files=readFileSync(resolve(root,'src/sections/01.js'),'utf8')+readFileSync(resolve(root,'src/benchmark-grids.js'),'utf8');
for(const [,path] of files.matchAll(/@@SEIS_INCLUDE:(src\/data\/[^@]+)@@/g)){
    const body=readFileSync(resolve(root,path),'utf8');
    const digest=createHash('sha256').update(body).digest('hex');
    const thin=body.replace(/H4sI[A-Za-z0-9+/=\n]{100,}/g,(match,start)=>'@grid:'+path+':'+digest+':'+start+':'+match.length);
    connected=connected.replace(body,()=>thin);
}
connected=connected.replace(/atob\((payload|data)\)/g,'atob(await studioLoadGrid($1))')
    .replace('<head>','<head><script>'+readFileSync(resolve(root,'src/online.js'),'utf8')+'</script>');
const online=resolve(root,'online.html');
if(flags.includes('--check')){
    if(readFileSync(online,'utf8')!==connected)throw Error('Online build stale');
}else if(release<0)writeFileSync(online,connected);
