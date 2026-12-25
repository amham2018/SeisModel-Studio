// Browser solvers against stored SPECFEM2D and Devito seismograms. Limits are RMS over the whole record.
// Elastic Marmousi2 runs on a coarser grid than the app would choose, to save time.
import assert from 'node:assert/strict';
import {compareElastic,marmousi2} from '../validation/compare.mjs';
const limits={land:.05,marine:.08,vti:.09,tti:.06,attenuation:.13,'marmousi2-acoustic':.15,'marmousi2-elastic':.04};
for(const name of process.argv.slice(2).length?process.argv.slice(2):Object.keys(limits)){
 const r=name.startsWith('marmousi2')?marmousi2(name.slice(10),name.endsWith('-elastic')?.8:1):compareElastic(name),all=r.rows.flatMap(q=>q.values.map(v=>v.rms));
 console.log(name.padEnd(20),r.code,'worst',(100*Math.max(...all)).toFixed(1)+'%','in '+r.seconds.toFixed(1)+' s');
 assert(Math.max(...all)<limits[name],name);
}
