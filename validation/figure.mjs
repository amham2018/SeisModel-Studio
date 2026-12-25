// Draws the app's traces over the reference traces. Usage: node validation/figure.mjs > validation/overlay.svg
import {readFileSync} from 'node:fs';
import {elasticCase,marmousi2} from './compare.mjs';
const panels=[];
for(const [name,key,title] of [['land','surface vz','Land, surface vertical velocity / SPECFEM2D'],['marine','streamer p','Marine, streamer pressure / SPECFEM2D']]){
 const reference=JSON.parse(readFileSync(new URL('reference/'+name+'.json',import.meta.url),'utf8')),{out}=elasticCase(name);
 panels.push({title,sample:reference.sample,rows:reference.traces[key].map((b,i)=>({label:reference.offsets[i]+' m',a:out[key](reference.offsets[i]),b}))});
}
{
 const r=marmousi2('elastic'),p=r.plan;
 panels.push({title:'Marmousi2, elastic, streamer pressure / Devito',sample:r.reference.sample,rows:r.reference.traces['streamer p'].map((b,i)=>{const k=p.pad+Math.round((1500+r.reference.offsets[i])/p.h);return {label:r.reference.offsets[i]+' m',a:r.traces.subarray(k*p.ns,(k+1)*p.ns),b};})});
}
const W=1080,H=430,w=330,out=[];
panels.forEach((q,n)=>{
 const L=n*(w+20)+50,T=46,B=H-46,R=L+w-52,gap=(B-T)/q.rows.length,N=q.rows[0].b.length,x=j=>(L+(R-L)*j/(N-1)).toFixed(1);
 out.push(`<text x="${L-46}" y="16" class="t">${q.title}</text>`);
 for(let k=0;k<=4;k++){const j=(N-1)*k/4;out.push(`<path d="M${x(j)} ${T}V${B}" class="g"/><text x="${x(j)}" y="${B+15}" text-anchor="middle">${(j*q.sample).toFixed(2)}</text>`);}
 out.push(`<text x="${(L+R)/2}" y="${B+32}" text-anchor="middle">Time (s)</text>`);
 q.rows.forEach((r,i)=>{
  const y=T+gap*(i+.5),s=gap*.48/r.b.reduce((m,v)=>Math.max(m,Math.abs(v)),0),line=a=>'M'+Array.from(a,(v,j)=>x(j)+' '+(y-v*s).toFixed(1)).join('L');
  out.push(`<text x="${L-6}" y="${y+4}" text-anchor="end">${r.label}</text><path d="${line(r.b)}" class="r"/><path d="${line(r.a)}" class="a"/>`);
 });
});
console.log(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" font-family="system-ui,sans-serif" font-size="11" fill="#3b4754" role="img" aria-label="App traces drawn over reference traces"><style>.t{font-size:12.5px;font-weight:600;fill:#1b2530}.g{stroke:#e3e7eb;fill:none}.r{stroke:#1b2530;stroke-width:2.4;fill:none;stroke-opacity:.45}.a{stroke:#d1242f;stroke-width:1;fill:none}</style><rect width="${W}" height="${H}" fill="#fff"/><path d="M4 32h22" class="r"/><text x="31" y="36">Reference</text><path d="M96 32h22" class="a"/><text x="123" y="36">SeisModel Studio</text>${out.join('')}</svg>`);
