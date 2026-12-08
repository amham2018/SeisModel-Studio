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
    if(!relative(root,full).startsWith('src/')||stack.includes(full))throw Error('Invalid include '+path);
    return readFileSync(full,'utf8').replace(/@@SEIS_INCLUDE:([^@]+)@@/g,(_,p)=>expand(p,[...stack,full]));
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

if(release>=0){
    const ref=flags[release+1];
    if(!ref||ref.startsWith('-'))throw Error('Provide the previous deployment commit or branch after --check-release.');
    const previous=execFileSync('git',['show',ref+':index.html'],{cwd:root,encoding:'utf8',maxBuffer:20*1024*1024});
    if(previous!==html){
        const deployed=previous.match(/<meta name="version" content="([^"]+)"/)?.[1];
        const old=versionPattern.exec(deployed??'');
        if(!old)throw Error('The comparison bundle does not contain a valid release version.');
        const allowed=[old[1]+'.'+old[2]+'.'+(BigInt(old[3])+1n),old[1]+'.'+(BigInt(old[2])+1n)+'.0',(BigInt(old[1])+1n)+'.0.0'];
        if(!allowed.includes(version))throw Error('Changed releases require a next patch, minor, or major version ('+allowed.join(', ')+') after v'+deployed+'; update src/version.txt and rebuild.');
        console.log('Release version increments: v'+deployed+' → v'+version);
    }else{
        console.log('Bundle matches the comparison revision.');
    }
}
