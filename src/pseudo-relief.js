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
    const entry = {dataset,key,isolated,slopes:null,status:'Preparing pseudo-relief'};
    studioReliefCache = entry;
    const length = labFFTSize(2*rows);
    try{
        if(cols*rows>4*1024*1024)throw Error('section exceeds display limit');
        studioCheckAllocation(cols*rows*12+length*16,'Pseudo-relief');
    }catch(error){
        entry.status = error.message;
        return entry;
    }
    setTimeout(async()=>{
        if(studioReliefCache!==entry||D!==dataset)return;
        try{
            const values = new Float32Array(cols*rows);
            const real = new Float64Array(length), imaginary = new Float64Array(length);
            const start = Math.floor((length-rows)/2);
            let power = 0, deadline = performance.now()+10;
            for(let i=0;i<cols;i++){
                real.fill(0);
                imaginary.fill(0);
                for(let j=0;j<rows;j++)real[start+j]=at(i,j);
                studioReliefQuadrature(real,imaginary);
                for(let j=0;j<rows;j++)real[start+j]=Math.hypot(at(i,j),imaginary[start+j]);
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
            const floor=Math.max(.22*Math.sqrt(power/values.length),.19*peak,1e-30);
            const window=dataset.c.domain==='Depth'?240:160;
            const radius=Math.min(rows-1,Math.max(4,Math.round(window/(2*verticalStep(dataset.c)))));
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
            for(let i=0;i<cols;i++){
                const left=Math.max(0,i-1)*rows, center=i*rows, right=Math.min(cols-1,i+1)*rows;
                for(let j=0;j<rows;j++){
                    const up=Math.max(0,j-2), down=Math.min(rows-1,j+2);
                    slopeX[center+j]=(values[right+up]-values[left+up]
                        +2*(values[right+j]-values[left+j])+values[right+down]-values[left+down])/8;
                    slopeY[center+j]=(values[left+down]-values[left+up]
                        +2*(values[center+down]-values[center+up])+values[right+down]-values[right+up])/8;
                }
                if(performance.now()>=deadline){
                    await new Promise(resolve=>setTimeout(resolve,0));
                    if(studioReliefCache!==entry||D!==dataset)return;
                    deadline=performance.now()+10;
                }
            }
            entry.slopes={x:slopeX,y:slopeY};
            entry.status='';
        }catch(error){
            entry.status=error.message;
        }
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
    const light=val('reliefLight');
    return {top,bottom,strength:valid?num('reliefStrength'):0,
        lightX:light.endsWith('right')?.45:-.45,lightY:light.startsWith('lower')?.72:-.72};
}

function studioReliefShade(dx,dy,xLight,yLight){
    const incidence=(.53-dx*xLight-dy*yLight)/Math.sqrt(1+dx*dx+dy*dy);
    const light=Math.max(0,incidence);
    return 150+(light-.53)*(light<.53?250:205);
}
