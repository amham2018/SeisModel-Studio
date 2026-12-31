function elasticSolve(m,b){m=m.map((r,i)=>[...r,b[i]]);for(let j=0;j<4;j++){let k=j;for(let i=j+1;i<4;i++)if(Math.abs(m[i][j])>Math.abs(m[k][j]))k=i;[m[j],m[k]]=[m[k],m[j]];let v=m[j][j];if(Math.abs(v)<1e-12)throw Error('Singular elastic interface');for(let l=j;l<5;l++)m[j][l]/=v;for(let i=0;i<4;i++)if(i!==j){v=m[i][j];for(let l=j;l<5;l++)m[i][l]-=v*m[j][l];}}return m.map(r=>r[4]);}
function elasticCoefficients(v1,s1,r1,v2,s2,r2,angle){if(!s1&&!s2){const c=Math.cos(angle*Math.PI/180),q=1-(Math.sin(angle*Math.PI/180)*v2/v1)**2;if(q<=0)return null;const a=r2*v2*c,b=r1*v1*Math.sqrt(q);return {pp:(a-b)/(a+b),ps:0,tp:2*r1*v1*c/(a+b),ts:0};}const p=Math.sin(angle*Math.PI/180)/v1;if([v1,s1,v2,s2].some(v=>p*v>=1))return null;const a=Math.asin(p*v1),b=Math.asin(p*s1),d=Math.asin(p*v2),e=Math.asin(p*s2),S=Math.sin,C=Math.cos;const m=[[-S(a),-C(b),S(d),C(e)],[C(a),-S(b),C(d),-S(e)],[2*r1*s1*S(b)*C(a),r1*s1*(1-2*S(b)**2),2*r2*s2*S(e)*C(d),r2*s2*(1-2*S(e)**2)],[-r1*v1*(1-2*S(b)**2),r1*s1*S(2*b),r2*v2*(1-2*S(e)**2),-r2*s2*S(2*e)]];const q=elasticSolve(m,[S(a),C(a),2*r1*s1*S(b)*C(a),r1*v1*(1-2*S(b)**2)]);return {pp:q[0],ps:s1?q[1]:0,tp:q[2],ts:s2?q[3]:0};}
// Mean reflection coefficient over the incidence angles of a stack. Angles beyond the critical one are left out.
function angleStackMean(c,solve){if(c.angleStack!=='On')return angleStackFit(c,solve);const a=c.angleFrom||0,b=Math.max(a,c.angleTo||0),n=b>a?5:1;let pp=0,ps=0,fold=0;for(let k=0;k<n;k++){const q=solve(n>1?a+(b-a)*k/(n-1):a);if(q&&Number.isFinite(q.pp)){pp+=q.pp;ps+=q.ps;fold++;}}return fold?{pp:pp/fold,ps:ps/fold}:{pp:0,ps:0};}
// Intercept A, gradient B or their sum: the straight line R = A + B sin²θ through the coefficients of the chosen angles.
function angleStackFit(c,solve){
 const a=c.angleFrom||0,b=Math.max(a,c.angleTo||0),n=b>a?5:1;let k=0,x=0,y=0,xx=0,xy=0,u=0,ux=0;for(let i=0;i<n;i++){const t=n>1?a+(b-a)*i/(n-1):a,q=solve(t);if(!q||!Number.isFinite(q.pp))continue;const s=Math.sin(t*Math.PI/180)**2;k++;x+=s;y+=q.pp;xx+=s*s;xy+=s*q.pp;u+=q.ps;ux+=s*q.ps;}
 const d=k*xx-x*x,pick=(y,xy)=>{const B=d>1e-12?(k*xy-x*y)/d:0,A=k?(y-B*x)/k:0;return c.angleStack==='Gradient'?B:c.angleStack==='Poisson'?A+B:A;};return {pp:pick(y,xy),ps:pick(u,ux)};
}
// S velocity where the rock brings none. 'rock' follows the mudrock line (Castagna and others, 1985), slow in soft beds. Projects without the setting keep one ratio.
function rockShear(vp){return Math.min(vp/1.7,Math.max(250,.862*vp-1172))}
function plainShear(c,vp){return c.vsRule==='rock'?rockShear(vp):vp/(c.vpvs||1.8)}
function elasticVs(c,v,layer,col,z){const vs=col?.bodies?.findLast(b=>b.top<=z&&b.base>z)?.owner?.vs;if(vs)return vs;if(c.regional){const m=layer<0?c.regional.top:c.regional.horizons[layer].below;return v*m[1]/m[0];}const a=c.layers[layer];return a&&a[3]>0?v*a[3]/a[1]:plainShear(c,v);}
// Soft mud at the seabed has very slow shear waves, which would decide the grid of a whole elastic run. The floor makes it stiffer.
function firmShear(vs,vp,floor){return vs>0&&floor>0?Math.max(vs,Math.min(floor,.6*vp)):vs;}
const shearFloors=new WeakMap();
// Chosen from the rocks: 600 m/s, or 60 % of the median in soft ground. Layered models have 600 m/s, in 3D shots 800, when their S velocity follows the rock, otherwise none.
function shearFloor(c,volume=false){const g=c.importGrid;if(!g?.rocks||!g.vsValues)return c.vsRule==='rock'&&!g?.vsValues&&!c.regional?volume?800:600:0;let f=shearFloors.get(g);if(f===undefined){const a=[],v=g.vsValues,k=Math.max(1,Math.floor(v.length/20000));for(let i=0;i<v.length;i+=k)if(v[i]>0)a.push(v[i]);a.sort((x,y)=>x-y);f=Math.round(Math.min(600,.6*(a[a.length>>1]||0))/10)*10;shearFloors.set(g,f)}return f}
// Shear velocity at one point. Water carries no shear waves.
function earthShear(c,col,z,vp){if(c.importGrid){const g=c.importGrid;if(!g.vsValues)return plainShear(c,vp);const ix=Math.max(0,Math.min(g.nx-1,Math.round(col.x))),iy=Math.max(0,Math.min(g.ny-1,Math.round(col.y)));return g.vsValues[(iy*g.nx+ix)*g.nz+Math.max(0,Math.min(g.nz-1,Math.floor(z/g.dz+1e-9)))];}return z<col.water?0:elasticVs(c,vp,col.bounds.filter(b=>b<=z).length-1,col,z);}
function psIntervalTime(c,col,z0,z1,v){if(z1<=z0)return 0;if(c.importGrid){const g=c.importGrid,base=(col.y*g.nx+col.x)*g.nz;let t=0;for(let j=Math.floor(z0/g.dz);j<g.nz&&j*g.dz<z1;j++){const h=Math.min(z1,(j+1)*g.dz)-Math.max(z0,j*g.dz);if(h>0)t+=h/(g.vsValues?g.vsValues[base+j]||g.values[base+j]:plainShear(c,g.values[base+j]));}return t;}const cuts=[z0,...col.bounds.filter(z=>z>z0&&z<z1),...(col.bodies||[]).flatMap(b=>[b.top,b.base]).filter(z=>z>z0&&z<z1),z1];if(materialCells(c))for(let z=Math.ceil(z0/(c.geoCell||20))*(c.geoCell||20);z<z1;z+=c.geoCell||20)if(z>z0)cuts.push(z);cuts.sort((a,b)=>a-b);let t=0;for(let i=1;i<cuts.length;i++){const h=cuts[i]-cuts[i-1];if(!h)continue;const mid=(cuts[i]+cuts[i-1])/2,layer=col.bounds.filter(b=>b<=mid).length-1,vp=col.bodies?earthMaterial(c,col,mid)[0]:v;t+=h/elasticVs(c,vp,layer,col,mid);}return t;}
function psVerticalTime(pp,water,shearTime){return water/1500+(pp-2*water/1500)/2+shearTime;}
function waterReverberations(water,rc,strength,order){const out=[];if(water>0&&strength>0)for(let n=1;n<=order;n++)out.push({t:2*water/1500*(n+1),z:water*(n+1),a:rc*Math.pow(-rc,n)*strength/100,kind:'water multiple',parent:'Water bottom'});return out;}
function modeledArrivals(c,x,y,events){const col=c.importGrid?null:earthColumn(c,x,y),water=col?.water||0,out=[];const rays=['ray','eikonal','fmm','dijkstra'].includes(c.modelMethod)?migratedRays(c,x,y,events,col):null;
const stacked=!!c.angleStack&&c.angleStack!=='Off'&&!rays;let last=water,st=0;const selection=(c.convertedInterfaces||'').trim(),selected=selection?selection.split(',').map(v=>Number(v.trim())):null;
for(let k=0;k<events.length;k++){const [t,a,z,v]=events[k];if(c.regional&&z===water)continue;let layer=col?col.bounds[c.regional?'findIndex':'findLastIndex'](b=>Math.abs(b-z)<1e-5):-1,above=col?col.bounds.filter(b=>b<z-1e-5).length-1:-1;let mid=(last+z)/2;
if(c.converted)st+=psIntervalTime(c,col||{x,y},last,z,v);last=z;
const parent=layer>=0?(c.regional?c.regional.horizons[layer].name:'Interface '+(layer+1)):c.importGrid?'Grid boundary at '+z.toFixed(1)+' m':'Body / cell boundary at '+z.toFixed(1)+' m';let coeff=null;
if(c.elasticMode==='zoeppritz'||stacked){const cell=col||{x,y},gap=col?1e-6:c.importGrid.dz/2,upper=earthMaterial(c,cell,Math.max(water,z-gap)),lower=earthMaterial(c,cell,z+gap),aniso=anisotropic(c)&&[anisoValues(c,cell,z-gap),anisoValues(c,cell,z+gap)];const solve=angle=>{const q=elasticCoefficients(upper[0],col?elasticVs(c,upper[0],above,col,z-1e-6):earthShear(c,cell,z-gap,upper[0]),upper[1],lower[0],col?elasticVs(c,lower[0],layer>=0?layer:above,col,z+1e-6):earthShear(c,cell,z+gap,lower[0]),lower[1],angle);if(q&&aniso)q.pp+=anisoReflection(...aniso,angle);return q;};
coeff=stacked?angleStackMean(c,solve):solve(c.elasticAngle||0);
if(rays){
    const ray=rays.get(z);
    if(ray){
        ray.pairs=ray.pairs.filter(pair=>{
            const result=solve(pair.angle);
            if(!result)return false;
            pair.rc=result.pp;
            return true;
        });
        ray.fold=ray.pairs.length;
    }
    if(!c.converted)coeff=solve(0);
}
if(!coeff)throw Error('Elastic angle exceeds critical angle at '+parent+'; reduce incidence angle.');}
out.push({t,a:coeff?coeff.pp:a,z,v,kind:'PP',parent});
if(c.converted&&(!c.importGrid?.vsValues||earthShear(c,{x,y},z-c.importGrid.dz/2,v)>0)&&Math.abs(a)>=(c.convertedMinRC??.15)&&(!selected||layer>=0&&selected.includes(layer+1))){let ps=psVerticalTime(t,water,st);out.push({t:ps,a:(coeff?coeff.ps:a)*c.converted/100,z,v,kind:'PS',parent});}
if(c.multiples)for(let n=1;n<=c.multipleOrder;n++)out.push({t:t*(n+1),a:a*Math.pow(-c.multiples/100*(1-(c.fxMultipleDecay||0)/100),n),z:z*(n+1),v,kind:'surface proxy',parent});
if(c.internalMultiples&&k>0&&(!c.fxInternalGap||t-events[k-1][0]>=c.fxInternalGap/1000)){let p=events[k-1];out.push({t:t+t-p[0],a:-a*a*p[1]*c.internalMultiples/100,z:z+z-p[2],v,kind:'internal proxy',parent});}}
if(water&&(c.regional||c.waterMultiple)){const m=earthMaterial(c,col,water+1e-6),rc=(m[0]*m[1]-1500*1.03)/(m[0]*m[1]+1500*1.03);out.push({t:2*water/1500,z:water,a:c.regional?rc:rc*c.waterMultiple/100,v:1500,kind:'water primary',parent:'Water bottom'});for(const e of waterReverberations(water,rc,c.waterMultiple,c.multipleOrder))out.push({...e,v:1500});}
if(rays)for(const arrival of out){
    if(arrival.kind!=='PP'&&arrival.kind!=='water primary')continue;
    const ray=rays.get(arrival.z);
    if(!ray)continue;
    const scale=arrival.kind==='water primary'&&!c.regional?c.waterMultiple/100:1;
    arrival.a=0;
    for(const pair of ray.pairs){
        pair.amplitude=scale*pair.rc*pair.gain/ray.fold;
        arrival.a+=pair.amplitude;
    }
    arrival.ray=ray;
}
return out;}
