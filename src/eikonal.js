// First-order upwind solution of |grad T| = 1/V on a square grid.
// Four directional Gauss-Seidel sweeps propagate each surface point source.
function eikonalField(nx,nz,cost,source){
    const t=new Float64Array(nx*nz).fill(Infinity);
    t[source]=0;
    for(let pass=0;pass<24;pass++){
        let delta=0;
        for(const dz of [1,-1])for(const dx of [1,-1]){
            for(let z=dz>0?0:nz-1;z>=0&&z<nz;z+=dz){
                for(let x=dx>0?0:nx-1;x>=0&&x<nx;x+=dx){
                    const i=z*nx+x;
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
function frontField(nx,nz,cost,source,graph=false){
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
            if(pos[i]===-2)continue;
            if(graph){
                // Include both intermediate cells on long edges to resolve thin beds.
                let h=(cost[current]+cost[i])*.5;
                if(d>=8){
                    const mid=Math.abs(steps[d][0])===2?Math.sign(steps[d][0]):Math.sign(steps[d][1])*nx;
                    h=.5*h+.25*(cost[current+mid]+cost[i-mid]);
                }
                const value=t[current]+lengths[d]*h;
                if(value<t[i]){parent[i]=d;offer(i,value);}
            }else{
                const tx=Math.min(a?accepted(i-1):Infinity,a<nx-1?accepted(i+1):Infinity);
                const tz=Math.min(b?accepted(i-nx):Infinity,b<nz-1?accepted(i+nx):Infinity);
                const diff=Math.abs(tx-tz),h=cost[i];
                const value=diff<h?(tx+tz+Math.sqrt(2*h*h-diff*diff))/2:Math.min(tx,tz)+h;
                if(value<t[i])offer(i,value);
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
    const cost=new Float64Array(nx*nz);
    for(let i=0;i<nx;i++){
        const x=Math.max(0,Math.min(c.nx-1,Math.round((i*h-pad)/c.dx)));
        const col=c.importGrid?{x,y}:earthColumn(c,x,y);
        for(let j=0;j<nz;j++){
            const v=earthMaterial(c,col,Math.max(0,(j-.5)*h))[0];
            if(!(v>0&&Number.isFinite(v)))throw Error('Invalid Eikonal velocity');
            cost[j*nx+i]=h/v;
        }
    }
    const stations=[];
    for(let k=0;k<count;k++){
        const source=Math.round(Math.floor(span/h)*k/(count-1));
        if(stations.at(-1)?.source===source)continue;
        stations.push(c.modelMethod==='fmm'||c.modelMethod==='dijkstra'
            ?frontField(nx,nz,cost,source,c.modelMethod==='dijkstra')
            :{source,t:eikonalField(nx,nz,cost,source)});
    }
    const field={y,h,nx,nz,stations,pad};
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
        const {gx,gz,time}=eikonalSample(f,t,x,z);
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

function eikonalPairs(c,X,Y,bed,below,dx,record){
    const f=inlineFields(c,Math.round(Y/(c.dy||1)));
    const x=(X+f.pad)/f.h,z=bed.z/f.h;
    if(z>f.nz-1)throw Error('Reflector below Eikonal grid');
    const dip=Math.atan(dx),legs=[];
    for(const station of f.stations){
        const {time,gx,gz}=eikonalSample(f,station.t,x,z);
        if(gz<=0)continue;
        legs.push({station,time,angle:Math.atan2(-gx,gz)-dip});
    }
    const max=c.rayAngle*Math.PI/180, n=max?c.rayCount:1,pairs=[],used=new Set();
    const closest=target=>legs.reduce((best,l)=>!best||Math.abs(l.angle-target)<Math.abs(best.angle-target)?l:best,null);
    for(let i=0;i<n&&legs.length;i++){
        const target=max*i/Math.max(1,n-1);
        let a=closest(-target),b=closest(target);
        // A discrete nearest receiver can be just outside the aperture.
        // Try the next feasible receiver before discarding the angle.
        const feasible=(left,right)=>{
            const angle=(right.angle-left.angle)/2;
            return angle>=0&&angle<=max+1e-8&&Math.sin(angle)*below<bed.speed&&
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
        if(st>=1)continue;
        const p=(1+bed.rc)*Math.cos(angle),q=(1-bed.rc)*Math.sqrt(1-st*st);
        const mismatch=(a.angle+b.angle)/2;
        if(Math.abs(mismatch)>=Math.PI/2)continue;
        used.add(key);
        pairs.push({sourceBin:a.station.source,receiverBin:b.station.source,time:a.time+b.time,offset,angle:angle*180/Math.PI,rc:(p-q)/(p+q),
            gain:Math.cos(mismatch)**2,projection:Math.cos(dip)*Math.cos(angle),
            source:record?eikonalPath(f,a.station,x,z,Y):null,
            receiver:record?eikonalPath(f,b.station,x,z,Y):null});
    }
    return pairs;
}
