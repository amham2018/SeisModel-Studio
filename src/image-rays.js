// Reciprocal PP ray pair. Coordinates in metres, positive depth downward.
// Each leg intersects successive sampled interfaces along its own path.
// In anisotropic layers slow is the slowness of the ray, and energy follows the group velocity.
function traceLeg(planes,k,x,y,u,v,w,mesh,record,slow=null){
    let z=planes[k].z,time=0,gain=1,group=0;
    const turn=rock=>{const g=rayGroup(rock,slow);group=Math.hypot(g[1],g[2],g[3]);u=g[1]/group;v=g[2]/group;w=g[3]/group;};
    if(slow)turn(planes[k].rock);
    const path=record?[[x,y,z]]:null;
    for(let j=k-1;j>=-1;j--){
        if(w>=-1e-7)return null;
        const speed=slow?group:planes[j+1].speed;
        if(j<0){
            const length=-z/w;
            x+=length*u;y+=length*v;
            if(x < -mesh.pad || x>mesh.width+mesh.pad ||
               y < -mesh.pad || y>mesh.height+mesh.pad)return null;
            if(path)path.push([x,y,0]);
            return {x,y,time:time+length/speed,gain,path};
        }
        const bed=planes[j];
        // Bracket the first intersection without extrapolating a tangent.
        let a=0,fa=z-mesh.depth(bed,x,y);
        if(fa < -1e-4)return null;
        const step=0.5/Math.max(Math.abs(u)/mesh.dx,Math.abs(v)/mesh.dy,1e-12);
        let b=Math.min(step,-z/w),fb;
        for(;;){
            fb=z+b*w-mesh.depth(bed,x+b*u,y+b*v);
            if(fb<=0)break;
            if(b>=-z/w || b>mesh.limit)return null;
            a=b;fa=fb;b=Math.min(b+step,-z/w);
        }
        let length=a;
        for(let i=0;i<16 && b-a>1e-6;i++){
            length=i<4&&fa>fb?a+(b-a)*fa/(fa-fb):(a+b)/2;
            const f=z+length*w-mesh.depth(bed,x+length*u,y+length*v);
            if(Math.abs(f)<1e-6)break;
            if(f>0){a=length;fa=f;}else{b=length;fb=f;}
        }
        x+=length*u;y+=length*v;z+=length*w;time+=length/speed;
        if(path)path.push([x,y,z]);
        const [dx,dy]=mesh.slope(bed,x,y);
        if(slow){
            const size=Math.hypot(dx,dy,1),n=[dx/size,dy/size,-1/size],s=slow[0]*n[0]+slow[1]*n[1]+slow[2]*n[2];
            if(u*n[0]+v*n[1]+w*n[2]<=0)return null;
            const next=raySlowness(bed.rock,slow.map((q,i)=>q-s*n[i]),n);
            if(!next)return null;
            const r=rayPressure(-bed.rc,planes[j+1].speed,s,bed.speed,next.s);
            gain*=Math.sqrt(Math.max(0,1-r*r));
            slow=next.p;turn(bed.rock);
            continue;
        }
        const norm=Math.hypot(dx,dy,1),ci=Math.min(1,(dx*u+dy*v-w)/norm);
        if(ci<=0)return null;
        const ratio=bed.speed/speed,ct2=1-ratio*ratio*(1-ci*ci);
        if(ct2<=0)return null;
        const ct=Math.sqrt(ct2), correction=(ct-ratio*ci)/norm;
        u=ratio*u+correction*dx;
        v=ratio*v+correction*dy;
        w=ratio*w-correction;
        // Flux-normalized pressure transmission. The reciprocal pair
        // gives 1-R² for normal incidence.
        const p=(1-bed.rc)*ci,q=(1+bed.rc)*ct;
        gain*=2*Math.sqrt(p*q)/(p+q);
    }
}

// Traverse the actual sampled velocity volume. Cell faces are halfway
// between trace centres; depth samples denote the tops of cells.
function gridLeg(c,x,y,z,u,v,w,mesh,record,slow=null){
    const g=c.importGrid,{dx,dy}=mesh,dz=g.dz;
    let i=Math.round(x/dx),j=Math.round(y/dy),k=Math.round(z/dz)-1;
    const cell=()=>(Math.min(g.ny-1,Math.max(0,j))*g.nx+Math.min(g.nx-1,Math.max(0,i)))*g.nz+k;
    const density=at=>g.rhoValues?g.rhoValues[at]:1;
    let time=0,gain=1,at=cell(),prev=g.values[at],rho=density(at);
    const path=record?[[x,y,z]]:null;
    const rock=()=>gridRock(c,Math.min(g.nx-1,Math.max(0,i)),Math.min(g.ny-1,Math.max(0,j)),k);
    let here=null,group=0;
    const turn=()=>{const q=rayGroup(here,slow);group=Math.hypot(q[1],q[2],q[3]);u=q[1]/group;v=q[2]/group;w=q[3]/group;};
    if(slow){here=rock();turn();}
    while(k>=0){
        if(w>=-1e-7)return null;
        const tx=u?((i+Math.sign(u)*.5)*dx-x)/u:Infinity;
        const ty=v?((j+Math.sign(v)*.5)*dy-y)/v:Infinity;
        const tz=(k*dz-z)/w;
        const length=Math.min(tx,ty,tz);
        x+=u*length;y+=v*length;z+=w*length;
        if(x < -mesh.pad || x>mesh.width+mesh.pad ||
           y < -mesh.pad || y>mesh.height+mesh.pad)return null;
        time+=length/(slow?group:prev);
        if(path)path.push([x,y,z]);
        let ci;
        if(length===tz){k--;ci=-w;}
        else if(length===tx){i+=Math.sign(u);ci=Math.abs(u);}
        else{j+=Math.sign(v);ci=Math.abs(v);}
        if(k<0)break;
        at=cell();
        const next=g.values[at],below=density(at);
        if(slow){
            const there=rock();
            if(there.v===here.v&&there.e===here.e&&there.d===here.d&&there.x===here.x&&below===rho)continue;
            const n=length===tz?[0,0,-1]:length===tx?[Math.sign(u),0,0]:[0,Math.sign(v),0],s=slow[0]*n[0]+slow[1]*n[1]+slow[2]*n[2],along=slow.map((q,a)=>q-s*n[a]),through=raySlowness(there,along,n);
            if(!through){
                // A ray almost parallel to a cell wall turns back where the change across it is small, as in smooth rock.
                if(length===tz||Math.abs(there.v-here.v)>.1*here.v)return null;
                const back=raySlowness(here,along,n.map(q=>-q));
                if(!back)return null;
                if(length===tx)i-=n[0];else j-=n[1];
                slow=back.p;turn();
                continue;
            }
            const a=below/through.s,b=rho/s,r=(a-b)/(a+b);
            gain*=Math.sqrt(Math.max(0,1-r*r));
            slow=through.p;here=there;rho=below;prev=next;turn();
            continue;
        }
        if(next===prev&&below===rho)continue;
        const ratio=next/prev,impedance=ratio*below/rho,ct2=1-ratio*ratio*(1-ci*ci);
        if(ct2<=0)return null;
        const ct=Math.sqrt(ct2);
        gain*=2*Math.sqrt(impedance*ci*ct)/(impedance*ci+ct);
        u*=ratio;v*=ratio;w*=ratio;
        if(length===tz)w=-ct;
        else if(length===tx)u=Math.sign(u)*ct;
        else v=Math.sign(v)*ct;
        prev=next;rho=below;
    }
    return {x,y,time,gain,path};
}

// Rock of one cell of an imported velocity volume.
function gridRock(c,i,j,k){
    const g=c.importGrid,cache=gridRock.cache??=new WeakMap();
    let rocks=cache.get(c);
    if(!rocks)cache.set(c,rocks=new Map());
    const at=(j*g.nx+i)*g.nz+k;
    let rock=rocks.get(at);
    if(!rock){
        if(rocks.size>200000)rocks.clear();
        rocks.set(at,rock=rayRock(g.values[at],anisoValues(c,{x:i,y:j},k*g.dz)));
    }
    return rock;
}

function rayMesh(c){
    const cache=rayMesh.cache??=new WeakMap();
    if(cache.has(c))return cache.get(c);
    const {nx,ny,dx}=c,dy=ny>1?c.dy:dx,width=(nx-1)*dx,height=(ny-1)*dy;
    const pad=c.rayPad??1500,columns=new Map();
    function column(i,j){
        const key=i+j*nx;
        let value=columns.get(key);
        if(!value){
            value=earthColumn(c,i,j);
            if(columns.size>=8192)columns.delete(columns.keys().next().value);
            columns.set(key,value);
        }
        return value;
    }
    function depth(bed,x,y){
        if(bed.index==null)return bed.z;
        const X=Math.max(0,Math.min(nx-1,x/dx)),Y=Math.max(0,Math.min(ny-1,y/dy));
        const i=Math.min(nx-2,Math.floor(X)),j=Math.max(0,Math.min(ny-2,Math.floor(Y)));
        const at=(a,b)=>{
            const col=column(a,b);
            return bed.index<0?col.water:col.bounds[bed.index]??bed.z;
        };
        const row=b=>at(i,b)*(i+1-X)+at(i+1,b)*(X-i);
        return ny===1?row(0):row(j)*(j+1-Y)+row(j+1)*(Y-j);
    }
    // Use the less steep one-sided derivative at a fault throw.
    function derivative(l,m,r,d){
        const a=(m-l)/d,b=(r-m)/d;
        return Math.abs(a-b)>.6?(Math.abs(a)<Math.abs(b)?a:b):(a+b)/2;
    }
    function slope(bed,x,y){
        if(bed.index==null)return [0,0];
        const z=depth(bed,x,y);
        return [derivative(depth(bed,x-dx,y),z,depth(bed,x+dx,y),dx),
            ny===1?0:derivative(depth(bed,x,y-dy),z,depth(bed,x,y+dy),dy)];
    }
    const mesh={depth,slope,width,height,dx,dy,pad,limit:4*(width+height+pad+(c.maxDepth||10000))};
    cache.set(c,mesh);
    return mesh;
}

function migratedRays(c,x,y,events,col,record=false,target=null){
    const mesh=rayMesh(c),water=col?.water||0,X=x*mesh.dx,Y=y*mesh.dy;
    const planes=[],rays=new Map();
    if(water){
        const [vp,rho]=earthMaterial(c,col,water+1e-6),imp=vp*rho;
        planes.push({z:water,speed:1500,rc:(imp-1545)/(imp+1545),index:-1});
    }
    for(const [,rc,z,speed] of events){
        if(z<=water)continue;
        const layer=col?.bounds.findIndex(d=>Math.abs(z-d)<1e-5);
        planes.push({z,speed,rc,index:layer>=0?layer:null});
    }
    const last=planes.at(-1),aniso=c.anisoMode==='VTI'||c.anisoMode==='TTI';
    let under=null;
    if(aniso){
        // Every layer has one symmetry axis, taken halfway down at this trace.
        planes.forEach((p,i)=>{
            // The speed of an event is vertical. The rock needs the one along its axis.
            const top=i?planes[i-1].z:0,middle=(top+p.z)/2;
            p.rock=c.importGrid?gridRock(c,x,y,Math.max(0,Math.round(p.z/c.importGrid.dz)-1)):
                rayRock(p.speed/(p.index===-1?1:anisoVertical(c,col,middle)),p.index===-1?undefined:anisoValues(c,col,middle));
        });
        if(last)under=c.importGrid?gridRock(c,x,y,Math.min(c.importGrid.nz-1,Math.round(last.z/c.importGrid.dz))):rayRock(earthMaterial(c,col,last.z+1e-6)[0],anisoValues(c,col,last.z+1e-6));
    }
    const max=c.rayAngle??25,count=max?(c.rayCount??5):1;
    for(let k=0;k<planes.length;k++){
        if(target!=null&&planes[k].z!==target)continue;
        const bed=planes[k], [dx,dy]=mesh.slope(bed,X,Y);
        const projection=1/Math.hypot(dx,dy,1);
        const nx=dx*projection,ny=dy*projection,nz=-projection;

        const below=planes[k+1]?.speed??earthMaterial(c,col||{x,y},bed.z+1e-6)[0]*(aniso?anisoVertical(c,col||{x,y},bed.z+1e-6):1);
        const lower=aniso&&(planes[k+1]?.rock??under);
        if(['eikonal','fmm','dijkstra'].includes(c.modelMethod)){
            const pairs=eikonalPairs(c,X,Y,bed,below,dx,record,lower);
            const mean=key=>pairs.reduce((s,p)=>s+p[key],0)/(pairs.length||1);
            rays.set(bed.z,{pairs,projection,time:mean('time'),gain:mean('gain'),offset:mean('offset'),fold:pairs.length});
            continue;
        }
        const pairs=[];
        let time=0,gain=0,total=0;
        for(let i=0;i<count;i++){
            const angle=max*i/Math.max(1,count-1),rad=angle*Math.PI/180;
            const sin=Math.sin(rad),cos=Math.cos(rad);
            const az=c.ny>1?(c.rayAzimuth??0)*Math.PI/180:0;
            const tx=Math.cos(az),ty=Math.sin(az),tz=dx*tx+dy*ty;
            const scale=sin/Math.hypot(tx,ty,tz);
            const along=[tx*scale/(sin||1),ty*scale/(sin||1),tz*scale/(sin||1)],normal=[nx,ny,nz];
            const open=aniso&&rayOpen(bed.rock,along,normal,rad),deep=open&&rayLegs(lower,along,normal.map(q=>-q),open.q);
            if(aniso&&!deep)continue;
            const shoot=s=>{
                if(aniso){
                    const slow=s<0?open.source:open.receiver;
                    return c.importGrid?gridLeg(c,X,Y,bed.z,0,0,0,mesh,record,slow):
                        traceLeg(planes,k,X,Y,0,0,0,mesh,record,slow);
                }
                const u=nx*cos+s*tx*scale,v=ny*cos+s*ty*scale,w=nz*cos+s*tz*scale;
                return c.importGrid?gridLeg(c,X,Y,bed.z,u,v,w,mesh,record):
                    traceLeg(planes,k,X,Y,u,v,w,mesh,record);
            };
            const source=shoot(-1);
            if(!source)continue;
            const receiver=i?shoot(1):source;
            if(!receiver)continue;
            const offset=Math.hypot(receiver.x-source.x,receiver.y-source.y);
            if(c.rayOffsetMax>0&&offset>c.rayOffsetMax)continue;
            const st=sin*below/bed.speed;
            if(!aniso&&st>=1)continue;
            const p=(1+bed.rc)*cos,q=(1-bed.rc)*Math.sqrt(1-st*st);
            const weight=source.gain*receiver.gain;
            const travel=source.time+receiver.time;
            pairs.push({angle,offset,time:travel,gain:weight,rc:aniso?rayPressure(bed.rc,bed.speed,open.s,below,deep.s):i?(p-q)/(p+q):bed.rc,
                projection:projection*cos,source:source.path,receiver:receiver.path});
            time+=travel;gain+=weight;total+=offset;
        }
        const n=pairs.length||1;
        rays.set(bed.z,{pairs,projection,time:time/n,gain:gain/n,offset:total/n,fold:pairs.length});
    }
    return rays;
}
