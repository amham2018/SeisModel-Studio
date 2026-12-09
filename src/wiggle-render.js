// Shape-preserving slopes on a uniformly sampled trace. Extrema and flats
// have zero slope. Adjacent segments share a tangent at every sample.
function studioWiggleSlope(left,right) {
    return left*right>0 ? 2*left*right/(left+right) : 0;
}

function studioWiggleValue(a,b,m0,m1,t) {
    return a+t*(m0+t*(3*(b-a)-2*m0-m1+t*(2*(a-b)+m0+m1)));
}

function studioWiggleZero(a,b,m0,m1) {
    let lo=0,hi=1;
    for(let n=0;n<24;n++){
        const mid=(lo+hi)/2,v=studioWiggleValue(a,b,m0,m1,mid);
        if((v>0)===(a>0))lo=mid;
        else hi=mid;
    }
    return (lo+hi)/2;
}

function studioWiggleLobe(path,base,y,dy,a,b,m0,m1) {
    if(!path)return;
    path.moveTo(base,y);
    path.lineTo(base+a,y);
    path.bezierCurveTo(base+a+m0/3,y+dy/3,base+b-m1/3,y+2*dy/3,base+b,y+dy);
    path.lineTo(base,y+dy);
    path.closePath();
}

function studioDrawWiggle(ctx,{sample,first,last,min,max,base,y,dy,positive,negative,stroke}) {
    const line=stroke?new Path2D():null,pos=positive?new Path2D():null,neg=negative?new Path2D():null;
    let a=sample(first),b=last>first?sample(first+1):a;
    let m0=first>min?studioWiggleSlope(a-sample(first-1),b-a):b-a;
    if(line)line.moveTo(base+a,y);
    for(let j=first;j<last;j++){
        const delta=b-a,next=j+1<max?sample(j+2):b+delta;
        const m1=studioWiggleSlope(delta,next-b),py=y+(j-first)*dy;
        if(line)line.bezierCurveTo(base+a+m0/3,py+dy/3,base+b-m1/3,py+2*dy/3,base+b,py+dy);
        const before=a>0?pos:a<0?neg:null,after=b>0?pos:b<0?neg:null;
        if(a*b<0&&(before||after)){
            const t=studioWiggleZero(a,b,m0,m1),u=1-t;
            const slope=6*t*u*delta+(1-4*t+3*t*t)*m0+(3*t*t-2*t)*m1;
            studioWiggleLobe(before,base,py,dy*t,a,0,m0*t,slope*t);
            studioWiggleLobe(after,base,py+dy*t,dy*u,0,b,slope*u,m1*u);
        }else studioWiggleLobe(before||after,base,py,dy,a,b,m0,m1);
        a=b;b=next;m0=m1;
    }
    if(pos){ctx.fillStyle=positive;ctx.fill(pos);}
    if(neg){ctx.fillStyle=negative;ctx.fill(neg);}
    if(line){ctx.strokeStyle=stroke;ctx.stroke(line);}
}
