// Draw example velocity models and the section of each method: node validation/forward-figure.mjs. Writes forward-examples.png.
import {writeFileSync} from 'node:fs';
import {deflateSync,crc32} from 'node:zlib';
import {f,config} from '../tests/forward-lib.mjs';
import {models} from './forward-benchmark.mjs';
const rows=['fault','diffractors','salt'],columns=[null,['psf'],['ermmig','erm','rtm'],['kirchhoff'],['oneway'],['erm']],W=202,H=240,gap=8,width=columns.length*(W+gap)-gap,height=rows.length*(H+gap)-gap,rgb=new Uint8Array(width*height*3).fill(255);
for(const [r,name] of rows.entries())for(const [q,method] of columns.entries()){
 let at;if(!method)at=(x,y)=>{const u=(models[name](x*10,y/H*1600)-1500)/3000;return [255*Math.min(1,u*1.6),120+100*Math.sin(Math.PI*Math.min(1,u)),255*(1-Math.min(1,u*1.3))];};
 else{
  const [modelMethod,engineBase,engineMigration]=method,migrated=q<3,c=config({nx:101,freq:20,ns:426,depth:1600,modelMethod,engineBase,engineMigration,domain:migrated?'Depth':'Time'},models[name]),a=(await f.engineCompute(c)).data,sorted=Float32Array.from(a,Math.abs).sort(),clip=sorted[Math.floor(sorted.length*.985)]||1;
  at=(x,y)=>{const i=Math.min(99,x/2),k=Math.floor(i),u=i-k,j=Math.floor(y/H*(c.ns-1)),v=Math.max(-1,Math.min(1,(a[k*c.ns+j]*(1-u)+a[(k+1)*c.ns+j]*u)/clip));return v>0?[255*(1-v),255*(1-v),255]:[255,255*(1+v),255*(1+v)];};
 }
 for(let y=0;y<H;y++)for(let x=0;x<W;x++)rgb.set(at(x,y).map(v=>Math.max(0,Math.min(255,v))),((r*(H+gap)+y)*width+q*(W+gap)+x)*3);
}
const chunk=(type,data)=>{const b=Buffer.concat([Buffer.from(type),data]),n=Buffer.alloc(4),z=Buffer.alloc(4);n.writeUInt32BE(data.length);z.writeUInt32BE(crc32(b));return Buffer.concat([n,b,z]);},head=Buffer.alloc(13);head.writeUInt32BE(width,0);head.writeUInt32BE(height,4);head.set([8,2,0,0,0],8);
const raw=Buffer.alloc(height*(width*3+1));for(let y=0;y<height;y++)raw.set(rgb.subarray(y*width*3,(y+1)*width*3),y*(width*3+1)+1);
writeFileSync(new URL('forward-examples.png',import.meta.url),Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',head),chunk('IDAT',deflateSync(raw,{level:9})),chunk('IEND',Buffer.alloc(0))]));
