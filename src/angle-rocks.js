/* What amplitudes with angle tell about the rocks of a detailed earth: partial stacks, tops of beds, and how well one rock stands out. Pure code. */
const angleRocks=(()=>{
'use strict';
const rad=Math.PI/180;
// Three equal ranges of angles, each the mean of three angles.
function ranges(from,to){const w=(to-from)/3;return [0,1,2].map(k=>({from:from+k*w,to:from+(k+1)*w,angles:[from+(k+1/6)*w,from+(k+.5)*w,from+(k+5/6)*w]}))}
// Reflection series of the three stacks at the zero-offset time of each boundary, from the exact coefficients. solve is elasticCoefficients.
function* series(g,ns,dt,parts,solve){
 const n=g.nx*g.ny,out=parts.map(()=>new Float32Array(n*ns)),{values:v,vsValues:s,rhoValues:r}=g;
 for(let i=0;i<n;i++){let t=0;for(let j=1;j<g.nz;j++){const k=i*g.nz+j;t+=2*g.dz/v[k-1];if(v[k]===v[k-1]&&r[k]===r[k-1]&&s[k]===s[k-1])continue;const u=t/dt,m=Math.floor(u);if(m>=ns-1)break;let last=0;parts.forEach((p,q)=>{let sum=0;for(const a of p.angles){const c=solve(v[k-1],s[k-1],r[k-1],v[k],s[k],r[k],a);if(c&&Number.isFinite(c.pp))last=c.pp;sum+=last}sum/=p.angles.length;out[q][i*ns+m]+=sum*(1-(u-m));out[q][i*ns+m+1]+=sum*(u-m)})}yield (i+1)/n}
 return out;
}
// Intercept and gradient: the straight line in sin² of the angle through the three stacks.
function fit(parts){const x=parts.map(p=>p.angles.reduce((q,a)=>q+Math.sin(a*rad)**2,0)/p.angles.length),m=x.reduce((a,b)=>a+b)/x.length,d=x.reduce((q,v)=>q+(v-m)**2,0),b=x.map(v=>(v-m)/d);return {gradient:b,intercept:b.map(w=>1/x.length-m*w),x}}
const mixed=(stacks,w)=>{const out=new Float32Array(stacks[0].length);stacks.forEach((s,q)=>{for(let i=0;i<out.length;i++)out[i]+=w[q]*s[i]});return out};
// Tops of beds that are thick enough: trace, cell, time in samples, rock below and above.
function tops(g,ns,dt,least=0){const list=[];for(let i=0;i<g.nx*g.ny;i++){let t=0;for(let j=1;j<g.nz;j++){const k=i*g.nz+j;t+=2*g.dz/g.values[k-1];const u=t/dt;if(u>=ns-2)break;const rock=g.rocks[k],over=g.rocks[k-1];if(rock===over||!over)continue;let e=j;while(e<g.nz&&g.rocks[i*g.nz+e]===rock)e++;if((e-j)*g.dz>=least)list.push({i,j,u,rock,over,thick:(e-j)*g.dz})}}return list}
const read=(a,i,u,ns)=>{const m=Math.floor(u),f=u-m;return a[i*ns+m]*(1-f)+a[i*ns+m+1]*f};
// Chance that a random target lies above a random other point. One half tells nothing. Equal values count half.
function auc(a,b){if(!a.length||!b.length)return NaN;const all=[...a.map(v=>[v,1]),...b.map(v=>[v,0])].sort((p,q)=>p[0]-q[0]);let sum=0;for(let i=0;i<all.length;){let j=i;while(j<all.length&&all[j][0]===all[i][0])j++;for(let k=i;k<j;k++)if(all[k][1])sum+=(i+j+1)/2;i=j}return (sum-a.length*(a.length+1)/2)/(a.length*b.length)}
const turn=(p,deg)=>p.a*Math.cos(deg*rad)+p.b*Math.sin(deg*rad);
// How well A cos χ + B sin χ separates the target, for every whole step of χ.
function scan(points,is,step=3){const t=points.filter(is),o=points.filter(p=>!is(p)),list=[];for(let x=-90;x<90;x+=step){const v=auc(t.map(p=>turn(p,x)),o.map(p=>turn(p,x)));list.push({chi:x,score:Math.max(v,1-v),sign:v<.5?-1:1})}return {list,best:list.reduce((a,b)=>b.score>a.score?b:a)}}
// Share of other tops that pass when a share of the targets is found.
function alarms(a,b,found=.9){const s=[...a].sort((p,q)=>q-p),cut=s[Math.max(0,Math.ceil(found*s.length)-1)];return {cut,share:b.filter(v=>v>=cut).length/(b.length||1)}}
return {ranges,series,fit,mixed,tops,read,auc,turn,scan,alarms};
})();
if(typeof module!=='undefined')module.exports=angleRocks;
