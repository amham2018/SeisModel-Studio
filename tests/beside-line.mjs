// Energy from beside a 2D line: a flat bed returns its coefficient, a shape beside the line comes at the time of its nearest
// point, nothing comes when nothing is there, and the map finds the place.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const B=new Function(await readFile(new URL('../src/beside-line.js',import.meta.url),'utf8')+';return besideLine')();
const end=it=>{let r;do r=it.next();while(!r.done);return r.value},l=B.law(new Float64Array(400).fill(2000),10),dt=.002,ns=900,x=Array.from({length:41},(_,i)=>600+i*25),o={x,f:25,dt,ns,reach:1500,body:{kind:'dome',along:1100,side:700,high:260,wide:300,long:0,turn:0}};
const bed={nx:2,ny:1,dx:3000,dy:1,z:Float32Array.of(900,900),y0:0,R:.1,shaped:true},i=20,tr=a=>a.subarray(i*ns,(i+1)*ns),peak=(a,t0=0,t1=9)=>{let b=0,k=0;a.forEach((v,j)=>{if(j*dt>=t0&&j*dt<=t1&&Math.abs(v)>b){b=Math.abs(v);k=j}});return [b,k*dt]};
const flat=end(B.run(bed,l,o,true)),all=end(B.run(bed,l,o,false)),[a,t]=peak(tr(flat),.7,1.1);console.log('Flat bed',a.toFixed(4),'at',t.toFixed(3),'s');assert(Math.abs(a-.1)<.004&&Math.abs(t-.9)<.003);
const side=all.map((v,k)=>v-flat[k]);let near=1e9;for(let y=300;y<1500;y+=5)near=Math.min(near,Math.hypot(y,B.depth(bed,1100,y,o,false)));const [b,s]=peak(tr(side));console.log('Beside',b.toFixed(4),'at',s.toFixed(3),'s, nearest point of the dome at',(2*near/2000).toFixed(3),'s');assert(b>.01&&b<.2&&Math.abs(s-2*near/2000)<.05);
// A line that runs past the dome farther away hears less of it, and hears it later.
const far=end(B.run(bed,l,{...o,body:{...o.body,side:1100}},false)).map((v,k)=>v-flat[k]),[c]=peak(tr(far));assert(c<.7*b,c+' against '+b);
{const q={...o,body:{kind:'none'}},e=end(B.run(bed,l,q,true));assert.deepEqual(end(B.run(bed,l,q,false)),e)}
// The place on the map: on the side of the dome that faces the line.
const m=B.origin(bed,l,o,x[i],s);let top=0,at=0;m.power.forEach((v,k)=>{const y=m.y0+(Math.floor(k/m.N)+.5)*m.cell;if(Math.abs(y)>250&&v>top){top=v;at=y}});console.log('Comes from',Math.round(at),'m beside the line');assert(at>300&&at<800);
{const q=B.origin(bed,l,o,x[i],.9,true);let a=0,b=0;q.power.forEach((v,k)=>{const y=Math.abs(q.y0+(Math.floor(k/q.N)+.5)*q.cell);y<150?a+=v:b+=v});assert(a<.05*b,'The bed below the line is left out')}
// The migration leaves a flat bed as it is.
const wide={...o,x:Array.from({length:121},(_,i)=>i*12.5)},sheet=new Float32Array(121*ns);for(let q=0;q<121;q++)for(let j=0;j<ns;j++)sheet[q*ns+j]=B.ricker(j*dt-.9,25);const g=B.migrate(sheet,l,wide).subarray(60*ns,61*ns),[h,u]=peak(g);console.log('Migrated flat bed',h.toFixed(3),'at',u.toFixed(3));assert(Math.abs(h-1)<.08&&Math.abs(u-.9)<.003);
console.log('Beside the line passed');
