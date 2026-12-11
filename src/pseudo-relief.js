// Display-only pseudo-relief. Keep one vertical section and reuse it while panning or zooming.
let studioReliefCache = null;

function studioReliefQuadrature(real, imaginary){
    labFFT(real,imaginary);
    const half = real.length/2;
    for(let k=1;k<half;k++){
        real[k] *= 2;
        imaginary[k] *= 2;
    }
    real.fill(0,half+1);
    imaginary.fill(0,half+1);
    labFFT(real,imaginary,true);
}

function studioPseudoRelief(dataset, mode, section, offset, isolated, cols, rows, at, peak){
    const key = JSON.stringify([mode,section,offset]);
    if(studioReliefCache?.dataset===dataset&&studioReliefCache.key===key&&studioReliefCache.isolated===isolated){
        return studioReliefCache;
    }
    const entry = {dataset,key,isolated,slopes:null,pending:true,status:'Preparing pseudo-relief'};
    studioReliefCache = entry;
    const length = labFFTSize(2*rows);
    try{
        if(cols*rows>4*1024*1024)throw Error('section exceeds display limit');
        studioCheckAllocation(cols*rows*32+length*16+rows*12,'Pseudo-relief');
    }catch(error){
        entry.pending=false;
        entry.status = error.message;
        return entry;
    }
    setTimeout(async()=>{
        if(studioReliefCache!==entry||D!==dataset)return;
        try{
            const values = new Float32Array(cols*rows), envelope = new Float32Array(values.length);
            const real = new Float64Array(length), imaginary = new Float64Array(length);
            const rowEnergy = new Float64Array(rows);
            const start = Math.floor((length-rows)/2);
            let power = 0, deadline = performance.now()+10;
            for(let i=0;i<cols;i++){
                real.fill(0);
                imaginary.fill(0);
                for(let j=0;j<rows;j++){
                    const amplitude=at(i,j);
                    real[start+j]=amplitude;
                    rowEnergy[j]+=amplitude*amplitude;
                }
                studioReliefQuadrature(real,imaginary);
                for(let j=0;j<rows;j++){
                    const magnitude=Math.hypot(at(i,j),imaginary[start+j]);
                    real[start+j]=envelope[i*rows+j]=magnitude;
                }
                real.fill(0,0,start);
                real.fill(0,start+rows);
                imaginary.fill(0);
                studioReliefQuadrature(real,imaginary);
                for(let j=0;j<rows;j++){
                    const value=imaginary[start+j];
                    values[i*rows+j]=value;
                    power+=value*value;
                }
                if(performance.now()>=deadline){
                    await new Promise(resolve=>setTimeout(resolve,0));
                    if(studioReliefCache!==entry||D!==dataset)return;
                    deadline=performance.now()+10;
                }
            }
            // Center and normalize each sample within a vertical window.
            // A section-wide floor limits the boost in quiet intervals.
            const floor=Math.max(.24*Math.sqrt(power/values.length),.12*peak,1e-30);
            // Scale the confidence gate from the section, so one bright spike does not
            // suppress every other event. Sample uniformly without sorting the full grid.
            const sampled=[];
            const stride=Math.max(1,Math.floor(envelope.length/8192));
            for(let i=0;i<envelope.length;i+=stride)sampled.push(envelope[i]);
            sampled.sort((a,b)=>a-b);
            const median=sampled[Math.floor(.5*(sampled.length-1))];
            const reference=sampled[Math.floor(.985*(sampled.length-1))];
            const noise=Math.max(1.8*median,.04*reference);
            const span=Math.max(.40*reference,.75*noise,.012*peak,1e-30);
            const window=dataset.c.domain==='Depth'?240:160;
            const radius=Math.min(rows-1,Math.max(4,Math.round(window/(2*verticalStep(dataset.c)))));
            // Use one smooth display gain curve for the whole section. This recovers
            // weak reflectors through depth without equalizing one trace against another.
            const materialScale=studioReliefMaterialScale(rowEnergy,cols,radius,
                Math.max(.10*reference,.055*peak,2.3*median,1e-30));
            for(let i=0;i<cols;i++){
                const base=i*rows;
                real.set(values.subarray(base,base+rows));
                let left=0,right=0,sum=0,squares=0;
                for(let j=0;j<rows;j++){
                    const end=Math.min(rows,j+radius+1);
                    while(right<end){
                        const value=real[right++];
                        sum+=value;
                        squares+=value*value;
                    }
                    while(left<j-radius){
                        const value=real[left++];
                        sum-=value;
                        squares-=value*value;
                    }
                    const count=right-left,mean=sum/count;
                    const deviation=Math.sqrt(Math.max(0,squares/count-mean*mean));
                    values[base+j]=(real[j]-mean)/Math.max(floor,deviation);
                }
                if(performance.now()>=deadline){
                    await new Promise(resolve=>setTimeout(resolve,0));
                    if(studioReliefCache!==entry||D!==dataset)return;
                    deadline=performance.now()+10;
                }
            }
            // Estimate slopes of the relief surface, smoothing across the perpendicular axis.
            const slopeX=new Float32Array(values.length), slopeY=new Float32Array(values.length);
            const height=new Float32Array(values.length);
            for(let i=0;i<cols;i++){
                const left=Math.max(0,i-1)*rows, center=i*rows, right=Math.min(cols-1,i+1)*rows;
                for(let j=0;j<rows;j++){
                    const up=Math.max(0,j-2), down=Math.min(rows-1,j+2);
                    // Reduce relief where the trace envelope is at the noise floor.
                    const energy=(envelope[center+up]+2*envelope[center+j]+envelope[center+down])*.25;
                    const confidence=Math.max(0,Math.min(1,(energy-noise)/span));
                    const weight=confidence*confidence*(3-2*confidence);
                    height[center+j]=weight*(values[center+up]+2*values[center+j]+values[center+down])*.25;
                    slopeX[center+j]=weight*(values[right+up]-values[left+up]
                        +2*(values[right+j]-values[left+j])+values[right+down]-values[left+down])/8;
                    slopeY[center+j]=weight*(values[left+down]-values[left+up]
                        +2*(values[center+down]-values[center+up])+values[right+down]-values[right+up])/8;
                }
                if(performance.now()>=deadline){
                    await new Promise(resolve=>setTimeout(resolve,0));
                    if(studioReliefCache!==entry||D!==dataset)return;
                    deadline=performance.now()+10;
                }
            }
            // Average only similar local slopes. This limits speckle on continuous
            // reflectors while retaining abrupt changes at faults.
            const smoothX=new Float32Array(values.length),smoothY=new Float32Array(values.length);
            const horizon=new Float32Array(values.length);
            const shadowStep=Math.max(1,Math.round((dataset.c.domain==='Depth'?10:4)/verticalStep(dataset.c)));
            for(let i=0;i<cols;i++){
                const left=Math.max(0,i-1)*rows, center=i*rows, right=Math.min(cols-1,i+1)*rows;
                for(let j=0;j<rows;j++){
                    const k=center+j, dx=slopeX[k],dy=slopeY[k];
                    const tilt=Math.max(-2,Math.min(2,Math.round(-dx*2*dy/(dy*dy+.012))));
                    const a=left+Math.max(0,Math.min(rows-1,j-tilt));
                    const b=right+Math.max(0,Math.min(rows-1,j+tilt));
                    const wa=studioReliefSlopeWeight(dx,dy,slopeX[a],slopeY[a]);
                    const wb=studioReliefSlopeWeight(dx,dy,slopeX[b],slopeY[b]);
                    const total=2+wa+wb;
                    smoothX[k]=(2*dx+wa*slopeX[a]+wb*slopeX[b])/total;
                    smoothY[k]=(2*dy+wa*slopeY[a]+wb*slopeY[b])/total;
                    horizon[k]=studioReliefHorizon(height,i,j,rows,shadowStep);
                }
                if(performance.now()>=deadline){
                    await new Promise(resolve=>setTimeout(resolve,0));
                    if(studioReliefCache!==entry||D!==dataset)return;
                    deadline=performance.now()+10;
                }
            }
            entry.slopes={x:smoothX,y:smoothY,horizon,materialScale,height};
            entry.status='';
        }catch(error){
            entry.status=error.message;
        }
        entry.pending=false;
        if(studioReliefCache===entry&&D===dataset)draw();
    },0);
    return entry;
}


let studioReliefDomain = null;
function studioReliefSettings(c){
    const unit = c.domain==='Depth'?'m':'ms';
    const axis = c.domain==='Depth'?'depth':'time';
    const max = Number(((c.ns-1)*verticalStep(c)).toFixed(6));
    const first = $('reliefTop'), last = $('reliefBottom');
    if(studioReliefDomain!==c.domain){
        first.value = last.value = '';
        $('reliefTopLabel').textContent = 'Top '+axis+' ('+unit+')';
        $('reliefBottomLabel').textContent = 'Bottom '+axis+' ('+unit+')';
        studioReliefDomain = c.domain;
    }
    first.max = last.max = last.placeholder = max;
    const top = first.value===''?0:first.valueAsNumber;
    const bottom = last.value===''?max:last.valueAsNumber;
    const valid = first.validity.valid&&last.validity.valid&&top<bottom;
    const message = valid?'Shading interval: '+top+'–'+bottom+' '+unit+'. Leave bounds blank for the full section.'
        :'Enter an increasing interval between 0 and '+max+' '+unit+'.';
    const status = $('reliefRangeStatus');
    if(status.textContent!==message)status.textContent=message;
    const slider=$('reliefStrength');
    const output=$('reliefStrengthValue');
    if(output.value!==slider.value+'%')output.value=slider.value+'%';
    return {top,bottom,valid,strength:valid?slider.valueAsNumber/100:0};
}

function studioReliefMaterialScale(rowEnergy,cols,radius,floor){
    const scale=new Float32Array(rowEnergy.length);
    let left=0,right=0,power=0;
    for(let j=0;j<rowEnergy.length;j++){
        const end=Math.min(rowEnergy.length,j+radius+1);
        while(right<end)power+=rowEnergy[right++];
        while(left<j-radius)power-=rowEnergy[left++];
        const rms=Math.sqrt(Math.max(0,power)/((right-left)*cols));
        scale[j]=Math.max(floor,2.1*rms);
    }
    return scale;
}

function studioReliefSlopeWeight(dx,dy,x,y){
    if(dx*x+dy*y<=0)return 0;
    return 1/(1+24*((dx-x)**2+(dy-y)**2));
}

// Look toward the key light to find raised surfaces that occlude this sample.
// The distances are short so the shadows stay close to the reflector.
function studioReliefHorizon(height,trace,sample,rows,step){
    const base=height[trace*rows+sample];
    let horizon=0;
    for(let distance=1;distance<=4;distance++){
        const y=sample-distance*step;
        if(y<0)break;
        const x=Math.max(0,trace-Math.floor(distance/2));
        horizon=Math.max(horizon,(height[x*rows+y]-base)/distance);
    }
    return horizon;
}

const studioReliefFlatHighlight=.912**18;
function studioReliefShade(dx,dy,horizon,strength){
    const normal=Math.sqrt(1+dx*dx+dy*dy);
    const key=Math.max(0,(.56+.40*dx+.725*dy)/normal);
    const fill=Math.max(0,(.91-.32*dx+.26*dy)/normal);
    const diffuse=.83*(key-.56)+.17*(fill-.91);
    const halfDirection=Math.max(0,(.217*dx+.394*dy+.912)/normal);
    const highlight=Math.max(0,halfDirection**18-studioReliefFlatHighlight);
    const shadow=Math.min(1,Math.max(0,(horizon*strength-.09)*2.35));
    const lit=154+diffuse*(diffuse<0?165:137)+34*highlight;
    return lit-(lit-38)*shadow*.62;
}
