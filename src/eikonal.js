// First-order upwind solution of |grad T| = 1/V on a square grid.
// Four directional Gauss-Seidel sweeps propagate each surface point source.
// rocks, when given, holds the anisotropy of every node. Without it the medium is isotropic.
function eikonalField(nx,nz,cost,source,rocks=null){
    const t=new Float64Array(nx*nz).fill(Infinity);
    t[source]=0;
    for(let pass=0;pass<24;pass++){
        let delta=0;
        for(const dz of [1,-1])for(const dx of [1,-1]){
            for(let z=dz>0?0:nz-1;z>=0&&z<nz;z+=dz){
                for(let x=dx>0?0:nx-1;x>=0&&x<nx;x+=dx){
                    const i=z*nx+x;
                    if(rocks?.[i]){
                        const next=eikonalAngled(rocks[i],cost[i],x?t[i-1]:Infinity,x<nx-1?t[i+1]:Infinity,z?t[i-nx]:Infinity,z<nz-1?t[i+nx]:Infinity);
                        if(next<t[i]){delta=Math.max(delta,t[i]===Infinity?1:t[i]-next);t[i]=next;}
                        continue;
                    }
                    const a=Math.min(x?t[i-1]:Infinity,x<nx-1?t[i+1]:Infinity);
                    const b=Math.min(z?t[i-nx]:Infinity,z<nz-1?t[i+nx]:Infinity);
                    const d=Math.abs(a-b),h=cost[i];
                    const next=d<h?(a+b+Math.sqrt(2*h*h-d*d))/2:Math.min(a,b)+h;
                    if(next<t[i]){
                        delta=Math.max(delta,t[i]-next);
                        t[i]=next;
                    }
                }
            }
        }
        if(delta<1e-8)return t;
    }
    throw Error('Eikonal sweeps did not converge. Increase the grid interval.');
}

// Indexed binary heap. A node is either unseen (-1), accepted (-2), or
// stored exactly once on the trial front. Both solvers use time in seconds.
// In anisotropic rock energy can arrive ahead of the front of its neighbours, so accepted nodes open again when a later
// update improves them.
function frontField(nx,nz,cost,source,graph=false,rocks=null){
    const size=nx*nz,t=new Float64Array(size).fill(Infinity);
    const heap=new Int32Array(size),pos=new Int32Array(size).fill(-1);
    const parent=graph?new Int8Array(size).fill(-1):null;
    const steps=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1],
        [1,2],[1,-2],[-1,2],[-1,-2],[2,1],[2,-1],[-2,1],[-2,-1]];
    const offsets=steps.map(([x,z])=>x+z*nx),lengths=steps.map(([x,z])=>Math.hypot(x,z));
    let n=0;
    function offer(i,value){
        t[i]=value;
        let k=pos[i]<0?n++:pos[i];
        while(k){
            const j=(k-1)>>1,p=heap[j];
            if(t[p]<=value)break;
            heap[k]=p;pos[p]=k;k=j;
        }
        heap[k]=i;pos[i]=k;
    }
    function accepted(i){return pos[i]===-2?t[i]:Infinity;}
    offer(source,0);
    while(n){
        const current=heap[0],last=heap[--n];
        pos[current]=-2;
        if(n){
            let k=0;
            while(2*k+1<n){
                let child=2*k+1;
                if(child+1<n&&t[heap[child+1]]<t[heap[child]])child++;
                if(t[last]<=t[heap[child]])break;
                heap[k]=heap[child];pos[heap[k]]=k;k=child;
            }
            heap[k]=last;pos[last]=k;
        }
        const x=current%nx,z=Math.floor(current/nx);
        for(let d=0;d<(graph?16:4);d++){
            const a=x+steps[d][0],b=z+steps[d][1];
            if(a<0||a>=nx||b<0||b>=nz)continue;
            const i=current+offsets[d];
            if(pos[i]===-2&&!rocks)continue;
            if(graph){
                // Include both intermediate cells on long edges to resolve thin beds.
                const angled=k=>cost[k]*(rocks?.[k]?rocks[k].graph[d]:1);
                let h=(angled(current)+angled(i))*.5;
                if(d>=8){
                    const mid=Math.abs(steps[d][0])===2?Math.sign(steps[d][0]):Math.sign(steps[d][1])*nx;
                    h=.5*h+.25*(angled(current+mid)+angled(i-mid));
                }
                const value=t[current]+lengths[d]*h;
                if(value<t[i]){parent[i]=d;offer(i,value);}
            }else if(rocks?.[i]){
                const value=eikonalAngled(rocks[i],cost[i],a?accepted(i-1):Infinity,a<nx-1?accepted(i+1):Infinity,b?accepted(i-nx):Infinity,b<nz-1?accepted(i+nx):Infinity);
                if(value<t[i]-1e-13)offer(i,value);
            }else{
                const tx=Math.min(a?accepted(i-1):Infinity,a<nx-1?accepted(i+1):Infinity);
                const tz=Math.min(b?accepted(i-nx):Infinity,b<nz-1?accepted(i+nx):Infinity);
                const diff=Math.abs(tx-tz),h=cost[i];
                const value=diff<h?(tx+tz+Math.sqrt(2*h*h-diff*diff))/2:Math.min(tx,tz)+h;
                if(value<t[i]-(rocks?1e-13:0))offer(i,value);
            }
        }
    }
    return {source,t,parent,offsets};
}

function graphPath(f,station,x,z,Y){
    const path=[[x*f.h-f.pad,Y,z*f.h]];
    let k=Math.round(z)*f.nx+Math.round(x);
    for(;;){
        const a=k%f.nx,b=Math.floor(k/f.nx);
        if(a!==x||b!==z)path.push([a*f.h-f.pad,Y,b*f.h]);
        if(k===station.source)return path;
        const next=k-station.offsets[station.parent[k]];
        if(!(station.t[next]<station.t[k]))throw Error('Invalid shortest path');
        k=next;
    }
}
function inlineFields(c,y){
    const cache=inlineFields.cache??=new WeakMap();
    if(cache.get(c)?.y===y)return cache.get(c);
    const width=(c.nx-1)*c.dx,pad=c.rayPad??1500,span=width+2*pad;
    const bottom=Math.max(c.maxDepth||0,c.importGrid?c.importGrid.nz*c.importGrid.dz:0,
        ...c.layers.map(l=>l[0]+(c.water||0)),1);
    const h=c.eikonalStep??40,nx=Math.ceil(span/h)+1,nz=Math.ceil(bottom/h)+2;
    const count=Math.min(Math.floor(span/h)+1,c.eikonalShots??41);
    if(count<2)throw Error("Use a finer grid or more padding for at least two surface stations.");
    if(nx*nz*count>6000000)throw Error('Eikonal grid exceeds 6 million samples per worker. Increase grid spacing or reduce stations.');
    const cost=new Float64Array(nx*nz),rocks=c.anisoMode==='VTI'||c.anisoMode==='TTI'?Array(nx*nz).fill(null):null,known=new Map();
    for(let i=0;i<nx;i++){
        const x=Math.max(0,Math.min(c.nx-1,Math.round((i*h-pad)/c.dx)));
        const col=c.importGrid?{x,y}:earthColumn(c,x,y);
        for(let j=0;j<nz;j++){
            const v=earthMaterial(c,col,Math.max(0,(j-.5)*h))[0];
            if(!(v>0&&Number.isFinite(v)))throw Error('Invalid Eikonal velocity');
            cost[j*nx+i]=h/v;
            if(rocks){
                const [e,d,dip]=anisoValues(c,col,Math.max(0,(j-.5)*h));
                if(!e&&!d)continue;
                // Steps of 0.001 and 0.1° keep the list of rocks short.
                const values=[Math.round(e*1000)/1000,Math.round(d*1000)/1000,Math.round(dip*1800/Math.PI)*Math.PI/1800],key=values.join();
                if(!known.has(key))known.set(key,eikonalRock(...values));
                rocks[j*nx+i]=known.get(key);
            }
        }
    }
    const stations=[];
    for(let k=0;k<count;k++){
        const source=Math.round(Math.floor(span/h)*k/(count-1));
        if(stations.at(-1)?.source===source)continue;
        stations.push(c.modelMethod==='fmm'||c.modelMethod==='dijkstra'
            ?frontField(nx,nz,cost,source,c.modelMethod==='dijkstra',rocks)
            :{source,t:eikonalField(nx,nz,cost,source,rocks)});
    }
    const field={y,h,nx,nz,stations,pad,rocks};
    cache.set(c,field);
    return field;
}

// Bilinear interpolation of travel time and its derivatives in grid units.
function eikonalSample(f,t,x,z){
    const i=Math.min(f.nx-2,Math.max(0,Math.floor(x)));
    const j=Math.min(f.nz-2,Math.max(0,Math.floor(z)));
    const a=x-i,b=z-j,k=j*f.nx+i;
    const top=t[k]*(1-a)+t[k+1]*a,base=t[k+f.nx]*(1-a)+t[k+f.nx+1]*a;
    // Interpolate centred nodal gradients to avoid direction jumps on cell edges.
    function gradient(u,v,axis){
        const k=v*f.nx+u;
        const l=axis===1?Number(u>0):Number(v>0);
        const r=axis===1?Number(u<f.nx-1):Number(v<f.nz-1);
        return (t[k+r*axis]-t[k-l*axis])/(l+r);
    }
    function blend(axis){
        const row=v=>(1-a)*gradient(i,v,axis)+a*gradient(i+1,v,axis);
        return (1-b)*row(j)+b*row(j+1);
    }
    return {time:top*(1-b)+base*b,gx:blend(1),gz:blend(f.nx)};
}

function eikonalPath(f,station,x,z,Y){
    if(station.parent)return graphPath(f,station,x,z,Y);
    const {source,t}=station,path=[];
    for(let n=0;n<6*(f.nx+f.nz);n++){
        path.push([x*f.h-f.pad,Y,z*f.h]);
        const distance=Math.hypot(x-source,z);
        if(distance<1)break;
        let {gx,gz,time}=eikonalSample(f,t,x,z);
        // Energy leaves the wavefront along the group velocity.
        const rock=f.rocks?.[Math.round(z)*f.nx+Math.round(x)];
        if(rock)[,gx,,gz]=rayGroup(rock.m,[gx,0,gz]);
        const norm=Math.hypot(gx,gz);
        let a=Math.min(f.nx-1,Math.max(0,x-.5*gx/norm));
        let b=Math.min(f.nz-1,Math.max(0,z-.5*gz/norm));
        if(!(eikonalSample(f,t,a,b).time<time-1e-12)){
            // Fall back to a descending upwind neighbour at a cell corner.
            let best=time;
            for(let i=Math.floor(x)-1;i<=Math.ceil(x)+1;i++)
                for(let j=Math.floor(z)-1;j<=Math.ceil(z)+1;j++)
                    if(i>=0&&i<f.nx&&j>=0&&j<f.nz&&t[j*f.nx+i]<best){
                        best=t[j*f.nx+i];a=i;b=j;
                    }
            if(best===time)throw Error('Eikonal path stalled');
        }
        x=a;z=b;
    }
    if(Math.hypot(x-source,z)>1)throw Error('Eikonal path exceeded grid limit');
    path.push([source*f.h-f.pad,Y,0]);
    return path;
}

function eikonalPairs(c,X,Y,bed,below,dx,record,under=null){
    const f=inlineFields(c,Math.round(Y/(c.dy||1)));
    const x=(X+f.pad)/f.h,z=bed.z/f.h;
    if(z>f.nz-1)throw Error('Reflector below Eikonal grid');
    const dip=Math.atan(dx),legs=[],along=[Math.cos(dip),0,Math.sin(dip)],up=[Math.sin(dip),0,-Math.cos(dip)];
    for(const station of f.stations){
        const {time,gx,gz}=eikonalSample(f,station.t,x,z);
        if(gz<=0)continue;
        if(bed.rock){
            // Mirror legs share the slowness along the bed, not the angle. The opening angle orders them.
            const size=Math.sqrt(rayGroup(bed.rock,[gx,0,gz])[0]),slow=-(gx*along[0]+gz*along[2])/size,open=rayLegs(bed.rock,along,up,slow);
            if(open)legs.push({station,time,angle:open.angle,slow});
            continue;
        }
        legs.push({station,time,angle:Math.atan2(-gx,gz)-dip});
    }
    const max=c.rayAngle*Math.PI/180, n=max?c.rayCount:1,pairs=[],used=new Set();
    // Slowness normal to the bed on both sides, or null beyond the critical angle.
    const across=(a,b)=>{const q=Math.abs(b.slow-a.slow)/2,above=rayLegs(bed.rock,along,up,q),low=rayLegs(under,along,up.map(v=>-v),q);return above&&low&&[above.s,low.s];};
    const closest=target=>legs.reduce((best,l)=>!best||Math.abs(l.angle-target)<Math.abs(best.angle-target)?l:best,null);
    for(let i=0;i<n&&legs.length;i++){
        const target=max*i/Math.max(1,n-1);
        let a=closest(-target),b=closest(target);
        // A discrete nearest receiver can be just outside the aperture.
        // Try the next feasible receiver before discarding the angle.
        const feasible=(left,right)=>{
            const angle=(right.angle-left.angle)/2;
            return angle>=0&&angle<=max+1e-8&&(bed.rock?!!across(left,right):Math.sin(angle)*below<bed.speed)&&
                (!(c.rayOffsetMax>0)||Math.abs(left.station.source-right.station.source)*f.h<=c.rayOffsetMax);
        };
        if(!feasible(a,b)){
            let error=Infinity,alternate=null;
            for(const leg of legs){
                if(feasible(a,leg)&&Math.abs(leg.angle-target)<error){
                    error=Math.abs(leg.angle-target);alternate=leg;
                }
            }
            if(!alternate||error>max/Math.max(1,n-1))continue;
            b=alternate;
        }
        const key=a.station.source+','+b.station.source;
        if(used.has(key))continue;
        const angle=Math.abs(a.angle-b.angle)/2;
        const offset=Math.abs(a.station.source-b.station.source)*f.h;
        if(angle>max+1e-8||c.rayOffsetMax>0&&offset>c.rayOffsetMax)continue;
        const st=Math.sin(angle)*below/bed.speed;
        const sides=bed.rock&&across(a,b);
        if(bed.rock?!sides:st>=1)continue;
        const p=(1+bed.rc)*Math.cos(angle),q=(1-bed.rc)*Math.sqrt(1-st*st);
        const mismatch=(a.angle+b.angle)/2;
        if(Math.abs(mismatch)>=Math.PI/2)continue;
        used.add(key);
        pairs.push({sourceBin:a.station.source,receiverBin:b.station.source,time:a.time+b.time,offset,angle:angle*180/Math.PI,rc:sides?rayPressure(bed.rc,bed.speed,sides[0],below,sides[1]):(p-q)/(p+q),
            gain:Math.cos(mismatch)**2,projection:Math.cos(dip)*Math.cos(angle),
            source:record?eikonalPath(f,a.station,x,z,Y):null,
            receiver:record?eikonalPath(f,b.station,x,z,Y):null});
    }
    return pairs;
}
