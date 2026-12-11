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
    const entry = {dataset,key,isolated,values:null,status:'Preparing pseudo-relief'};
    studioReliefCache = entry;
    const length = labFFTSize(2*rows);
    try{
        if(cols*rows>4*1024*1024)throw Error('section exceeds display limit');
        studioCheckAllocation(cols*rows*4+length*16,'Pseudo-relief');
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
            entry.values=values;
            entry.scale=Math.max(2*Math.sqrt(power/values.length),.12*peak,1e-30);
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
    return {top,bottom,strength:valid?num('reliefStrength'):0};
}
