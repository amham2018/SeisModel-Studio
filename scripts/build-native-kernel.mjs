// The inner loops of src/volume-kernel.c for the native engine: the same lines, private to each version.
import {readFileSync,writeFileSync} from 'node:fs';
const src=readFileSync(new URL('../src/volume-kernel.c',import.meta.url),'utf8');
const out='// Made from src/volume-kernel.c by scripts/build-native-kernel.mjs.\n'+src.replace(/^#define CLEAN.*\n/m,'').replace(/^__attribute__\(\(export_name\("\w+"\)\)\)\n/gm,'static ').replace(/_Pragma\("clang loop vectorize\(assume_safety\)"\)/g,'_Pragma("GCC ivdep")').replace(/#pragma clang loop vectorize\(assume_safety\)/g,'#pragma GCC ivdep').replace(/^#define BLOCK 32$/m,'#define BLOCK 65536');
const file=new URL('../desktop/engine/kernel.inc',import.meta.url);if(process.argv.includes('--check')){if(readFileSync(file,'utf8')!==out)throw Error('Run node scripts/build-native-kernel.mjs')}else writeFileSync(file,out);
