// Depth increases downwards. Trace the reciprocal, upgoing half of a
// zero-offset PP ray through local tangent planes in physical metres.
function imageRay(planes,k,x,y,width,height){
    const target=planes[k], projection=1/Math.hypot(1,target.dx,target.dy);
    let u=target.dx*projection,v=target.dy*projection,w=-projection;
    let a=0,b=0,z=target.z,time=0,gain=1;
    for(let j=k-1;j>=-1;j--){
        const speed=planes[j+1].speed;
        if(w>=0)return null;
        if(j<0){
            const length=-z/w, sx=x+a+length*u, sy=y+b+length*v;
            if(sx<0||sx>width||sy<0||sy>height)return null;
            return {sx,sy,time:2*(time+length/speed),gain,projection};
        }
        const {dx,dy,z:depth,speed:above,rc}=planes[j];
        const norm=Math.hypot(dx,dy,1),dot=dx*u+dy*v-w;
        if(dot<=0)return null;
        const length=(z-depth-dx*a-dy*b)/dot;
        if(length<0)return null;
        a+=length*u;b+=length*v;z+=length*w;time+=length/speed;
        if(z<0)return null;

        // Preserve tangential slowness and apply both pressure transmissions.
        const ci=Math.min(1,dot/norm),ratio=above/speed;
        const ct2=1-ratio*ratio*(1-ci*ci);
        if(ct2<=0)return null;
        const ct=Math.sqrt(ct2), correction=(ct-ratio*ci)/norm;
        u=ratio*u+correction*dx;
        v=ratio*v+correction*dy;
        w=ratio*w-correction;
        const p=(1-rc)*ci,q=(1+rc)*ct;
        gain*=4*p*q/((p+q)*(p+q));
    }
}

function migratedRays(c,x,y,events,col){
    // Match persistent horizons by layer index. Extra cuts (bodies, cells,
    // sampled grid transitions) are local horizontal transmission planes.
    const water=col?.water||0;
    const column=(i,j)=>col?earthColumn(c,i,j):null;
    const xl=Math.max(0,x-1),xr=Math.min(c.nx-1,x+1);
    const yl=Math.max(0,y-1),yr=Math.min(c.ny-1,y+1);
    const left=column(xl,y),right=column(xr,y);
    const back=c.ny>1?column(x,yl):null,front=c.ny>1?column(x,yr):null;
    const planes=[],rays=new Map();
    let flat=true,last=0,vertical=0,transmission=1;
    function append(z,speed,rc,index){
        const at=neighbor=>index<0?neighbor.water:neighbor.bounds[index];
        const slope=(l,r,d)=>l&&r&&d?(at(r)-at(l))/d||0:0;
        const dx=index==null?0:slope(left,right,(xr-xl)*c.dx);
        const dy=index==null?0:slope(back,front,(yr-yl)*c.dy);
        planes.push({z,speed,rc,dx,dy});
        // A flat prefix has an exact linear-time recurrence, especially
        // useful for densely sampled velocity columns.
        flat=flat&&dx===0&&dy===0;
        if(flat){
            vertical+=2*(z-last)/speed;
            last=z;
            rays.set(z,{sx:x*c.dx,sy:y*c.dy,time:vertical,gain:transmission,projection:1});
            transmission*=1-rc*rc;
            return;
        }
        const ray=imageRay(planes,planes.length-1,x*c.dx,y*c.dy,(c.nx-1)*c.dx,(c.ny-1)*c.dy);
        rays.set(z,ray||{gain:0});
    }
    if(water){
        const [vp,rho]=earthMaterial(c,col,water+1e-6),imp=vp*rho;
        append(water,1500,(imp-1545)/(imp+1545),-1);
    }
    for(const [,rc,z,v] of events){
        if(z<=water)continue;
        const layer=col?.bounds.findIndex(d=>Math.abs(z-d)<1e-5);
        append(z,v,rc,layer>=0?layer:null);
    }
    return rays;
}
