// Display-only band-limited reconstruction with a Lanczos-windowed sinc.
// Original sample locations remain exact; no changes to seismic data or exports.
const studioWiggleRadius=8,studioWiggleKernels=new Map();
function studioWiggleSinc(x){
    return x===0?1:Math.sin(Math.PI*x)/(Math.PI*x);
}
function studioWiggleKernel(steps){
    if(studioWiggleKernels.has(steps))return studioWiggleKernels.get(steps);
    const radius=studioWiggleRadius,phases=[];
    for(let k=1;k<steps;k++){
        const t=k/steps,weights=new Float64Array(2*radius);
        let sum=0;
        for(let n=0;n<weights.length;n++){
            const d=t-(n-radius+1);
            weights[n]=studioWiggleSinc(d)*studioWiggleSinc(d/radius);
            sum+=weights[n];
        }
        for(let n=0;n<weights.length;n++)weights[n]/=sum;
        phases.push(weights);
    }
    studioWiggleKernels.set(steps,phases);
    return phases;
}
function studioDrawWiggle(ctx,{sample,first,last,min,max,base,y,dy,positive,negative,stroke}){
    const line=stroke?new Path2D():null,pos=positive?new Path2D():null,neg=negative?new Path2D():null;
    const radius=studioWiggleRadius;
    // At least four phases per visible sample interval, targeting half-pixel
    // spacing when zoomed in; powers of two bound the kernel cache.
    const steps=Math.min(128,Math.max(4,2**Math.ceil(Math.log2(Math.max(1,Math.abs(dy)*2)))));
    const phases=studioWiggleKernel(steps),start=first-radius+1;
    const values=new Float64Array(last-first+2*radius);
    for(let n=0;n<values.length;n++){
        const value=sample(Math.max(min,Math.min(max,start+n)));
        values[n]=Number.isFinite(value)?value:0;
    }
    let a=values[radius-1],py=y,active=null;
    const pathFor=v=>v>0?pos:v<0?neg:null;
    function begin(path,x,p){
        if(path){path.moveTo(base,p);path.lineTo(base+x,p);}
        active=path;
    }
    function end(p){
        if(active){active.lineTo(base,p);active.closePath();}
        active=null;
    }
    if(line)line.moveTo(base+a,py);
    begin(pathFor(a),a,py);
    function append(b,q){
        if(line)line.lineTo(base+b,q);
        const next=pathFor(b);
        if(a*b<0){
            const zero=py+(q-py)*a/(a-b);
            if(active)active.lineTo(base,zero);
            end(zero);
            begin(next,0,zero);
            if(active)active.lineTo(base+b,q);
        }else if(active){
            active.lineTo(base+b,q);
            if(b===0)end(q);
        }else if(next){
            begin(next,a,py);
            active.lineTo(base+b,q);
        }
        a=b;py=q;
    }
    for(let j=first;j<last;j++){
        const offset=j-first;
        for(let k=1;k<steps;k++){
            const weights=phases[k-1];
            let b=0;
            for(let n=0;n<weights.length;n++)b+=weights[n]*values[offset+n];
            append(b,y+(offset+k/steps)*dy);
        }
        append(values[offset+radius],y+(offset+1)*dy);
    }
    end(py);
    if(pos){ctx.fillStyle=positive;ctx.fill(pos);}
    if(neg){ctx.fillStyle=negative;ctx.fill(neg);}
    if(line){ctx.strokeStyle=stroke;ctx.stroke(line);}
}
