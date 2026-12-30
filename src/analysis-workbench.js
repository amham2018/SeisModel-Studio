// Project lab owns all retained runs. Only the displayed inline is inspected here.
(() => {
'use strict';
const by = id => document.getElementById(id);
const lab = window.studioLabSources;
const button = (label, fn) => {
    const node=document.createElement('button');
    node.type='button';
    node.textContent=label;
    node.addEventListener('click',fn);
    return node;
};

const dialog=document.createElement('dialog');
dialog.id='runComparison';
dialog.setAttribute('aria-labelledby','comparisonTitle');
dialog.innerHTML=`
    <div class="ab-title"><h2 id="comparisonTitle">Compare seismic runs</h2>
        <button type="button" id="abClose">Close</button></div>
    <div class="ab-controls">
        <label>Reference A<select id="abReference"></select></label>
        <button id="abSwap" type="button" title="Swap reference and monitor">Swap</button>
        <label>Monitor B<select id="abMonitor"></select></label>
        <label>Layout<select id="abLayout"><option value="all">A / B / Difference</option>
            <option value="pair">Side by side</option><option value="diff">Difference only</option></select></label>
    </div>
    <div class="ab-readouts"><label id="abSlice">Inline <input id="abLine" type="range" min="0" max="0" value="0">
        <output id="abIL" for="abLine"></output></label>
        <span id="abStats" role="status"></span></div>
    <div id="abPanels"></div>
    <output id="abPoint" aria-live="off"></output>
    <div class="ab-foot">
        <input id="abName" aria-label="Snapshot name" placeholder="Snapshot name" maxlength="70">
        <button id="abSave" type="button">Capture current run</button>
        <span id="abNotice" role="status">Manage snapshots in Project lab and unload saved runs in Dataset library.</span>
    </div>`;
document.body.append(dialog);
const ref=by('abReference'),mon=by('abMonitor'),layout=by('abLayout'),line=by('abLine');
const panels=by('abPanels'),stats=by('abStats'),point=by('abPoint'),notice=by('abNotice');
let active=null, animation=0, cursorX=0,cursorY=0;

function populate(first,second) {
    const runs=lab.runs();
    for(const select of [ref,mon]){
        select.replaceChildren(...runs.map(r=>new Option(r.label,r.id)));
        select.disabled=!runs.length;
    }
    ref.value=first || runs.at(-2)?.id || runs[0]?.id || '';
    mon.value=second || runs.at(-1)?.id || '';
    by('abSave').disabled=!runs.some(r=>r.id==='original');
    by('abSwap').disabled=runs.length<2;
    refresh();
}

function discrepancy(a,b){
    const c=a.c,d=b.c;
    if(c.domain!==d.domain)return 'vertical domain';
    if(c.ns!==d.ns||verticalStep(c)!==verticalStep(d))return 'vertical sampling';
    if(['dim','nx','ny','dx','dy','il','xl','step','az','x0','y0','nout'].some(k=>c[k]!==d[k]))return 'survey geometry';
    if(c.regional?.zone!==d.regional?.zone||c.regional?.south!==d.regional?.south)return 'coordinate reference system';
    if(c.nout!==1||a.arr.length!==c.nx*c.ny*c.ns||b.arr.length!==a.arr.length)return 'trace array dimensions';
    return '';
}
function refresh() {
    active=null;
    panels.replaceChildren();
    point.textContent='';
    by('abSlice').hidden=true;
    const runs=lab.runs();
    const a=runs.find(r=>r.id===ref.value),b=runs.find(r=>r.id===mon.value);
    if(!a||!b) {
        stats.textContent='Generate the model or select two saved runs.';
        return;
    }
    if(a.id===b.id){
        const now=document.createElement('div'),cv=document.createElement('canvas');now.style.cssText='display:grid;height:min(62vh,620px)';now.style.gridColumn='1/-1';cv.style.cssText='width:100%;height:100%;min-height:0;aspect-ratio:auto;background:none;border:0';cv.setAttribute('role','img');cv.setAttribute('aria-label','Seismic of the model now');now.append(cv);panels.append(now);
        if(!studioFirst.seismic(cv,{line:Number(line.value),title:'The run you have now',note:'Press Capture current run, change the model, then compare.'}))now.remove();
        stats.textContent=runs.length>1?'Select two different runs.':'Capture a reference, then change the model and regenerate. You can also apply a processing operator.';
        return;
    }
    const issue=discrepancy(a.data,b.data);
    if(issue){
        stats.textContent='Cannot compare runs with different '+issue+'. Match the survey settings and regenerate.';
        return;
    }
    const c=a.data.c;
    by('abSlice').hidden=false;
    line.max=c.ny-1;
    line.disabled=c.ny===1;
    const iy=Number(line.value);
    by('abIL').value=c.il+iy*c.step;
    const size=c.nx*c.ns,offset=iy*size;
    const x=a.data.arr.subarray(offset,offset+size),y=b.data.arr.subarray(offset,offset+size);
    let peak=0,xx=0,yy=0,xy=0,dd=0;
    for(let i=0;i<size;i++){
        const u=x[i],v=y[i],d=v-u;
        peak=Math.max(peak,Math.abs(u),Math.abs(v),Math.abs(d));
        xx+=u*u; yy+=v*v; xy+=u*v; dd+=d*d;
    }
    if(!Number.isFinite(peak)){
        stats.textContent='The selected inline contains invalid samples.';
        return;
    }
    const norm=Math.sqrt(xx)+Math.sqrt(yy);
    const corr=xx&&yy?(xy/Math.sqrt(xx*yy)).toFixed(4):'undefined';
    stats.textContent='Inline NRMS '+(norm?200*Math.sqrt(dd)/norm:0).toFixed(2)+'% / correlation '+corr+' / shared scale ±'+peak.toPrecision(4);
    active={c,x,y,peak:peak||1,iy,values:[k=>x[k],k=>y[k],k=>y[k]-x[k]]};
    cursorX=Math.min(cursorX,c.nx-1);cursorY=Math.min(cursorY,c.ns-1);
    for(const [i,title] of ['A / '+a.label,'B / '+b.label,'Difference / B − A'].entries()){
        if(layout.value==='pair'&&i===2||layout.value==='diff'&&i!==2)continue;
        const fig=document.createElement('figure');
        fig.innerHTML='<figcaption></figcaption><div class="ab-image"><canvas tabindex="0"></canvas></div><small></small>';
        fig.dataset.series=i;
        fig.querySelector('figcaption').textContent=title;
        fig.querySelector('small').textContent='XL '+c.xl+' – '+(c.xl+(c.nx-1)*c.step)+' / 0 – '+Number(((c.ns-1)*verticalStep(c)).toFixed(3))+(c.domain==='Depth'?' m':' ms');
        const cv=fig.querySelector('canvas');
        cv.setAttribute('aria-label',title+'. Arrow keys inspect samples.');
        cv.setAttribute('aria-describedby','abPoint');
        cv.onpointermove=event=>{
            [cursorX,cursorY]=sectionPick(cv,event,c.nx,c.ns,active.values[i]);
            inspect();
        };
        cv.onkeydown=event=>{
            const delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowDown:[0,1],ArrowUp:[0,-1]}[event.key];
            if(!delta)return;
            event.preventDefault();
            cursorX=Math.min(c.nx-1,Math.max(0,cursorX+delta[0]));
            cursorY=Math.min(c.ns-1,Math.max(0,cursorY+delta[1]));
            inspect();
        };
        panels.append(fig);
    }
    inspect();
    schedulePaint();
}
function inspect(){
    if(!active)return;
    const {x,y,c,iy}=active,i=cursorX*c.ns+cursorY;
    const pos=geom(c,cursorX,iy,0),z=Number((cursorY*verticalStep(c)).toFixed(3));
    const cv=panels.querySelector('canvas');
    if(!cv)return;
    panels.style.setProperty('--ab-x',100*sectionCenter(cursorX,c.nx,cv.width)+'%');
    panels.style.setProperty('--ab-y',100*sectionCenter(cursorY,c.ns,cv.height)+'%');
    point.textContent='IL '+pos.il+' / XL '+pos.xl+' / '+z+(c.domain==='Depth'?' m':' ms')+'   A '+x[i].toPrecision(4)+'   B '+y[i].toPrecision(4)+'   Δ '+(y[i]-x[i]).toPrecision(4);
}
const look=studioLook(()=>schedulePaint());
studioDisplays.add('.ab-image canvas',{name:cv=>cv.closest('figure')?.querySelector('figcaption')?.textContent||'Compare runs',fields:look.fields});
function schedulePaint(){
    document.dispatchEvent(new Event('studio-spectrum'));
    cancelAnimationFrame(animation);
    animation=requestAnimationFrame(()=>{
        if(!active||!dialog.open)return;
        const {c,x,y,peak}=active;
        for(const fig of panels.children){
            const cv=fig.querySelector('canvas'),series=Number(fig.dataset.series);
            const scale=Math.min(devicePixelRatio,2,1600/Math.max(1,cv.clientWidth),1024/Math.max(1,cv.clientHeight));
            const w=cv.width=Math.max(1,Math.round(cv.clientWidth*scale));
            const h=cv.height=Math.max(1,Math.round(cv.clientHeight*scale));
            const ctx=cv.getContext('2d'),im=ctx.createImageData(w,h);
            const value=active.values[series],lut=look.lut,gain=look.scale;
            for(let i=0;i<w;i++){
                for(let j=0;j<h;j++){
                    const k=sectionPeakIndex(i,j,w,h,c.nx,c.ns,value);
                    const v=Math.max(-1,Math.min(1,value(k)*gain/peak));
                    const a=Math.abs(v),p=4*(i+j*w);
                    if(lut){const q=3*Math.round(127.5+127.5*v);im.data.set([lut[q],lut[q+1],lut[q+2],255],p);continue}
                    im.data[p]=255-(v<0?248:34)*a;
                    im.data[p+1]=255-226*a;
                    im.data[p+2]=255-(v<0?22:197)*a;
                    im.data[p+3]=255;
                }
            }
            ctx.putImageData(im,0,0);
        }
        inspect();
    });
}
new ResizeObserver(schedulePaint).observe(panels);
studioSpectrum.register('runComparison',()=>{if(!active)return [];const {x,y,c}=active,difference=Float32Array.from(x,(v,i)=>y[i]-v);return [['Reference A',x],['Monitor B',y],['Difference',difference]].map(([name,data])=>({name,data,w:c.nx,h:c.ns,step:verticalStep(c),depth:c.domain==='Depth',velocity:studioSpectrum.speed(c)}))});
for(const select of [ref,mon,layout])select.onchange=refresh;
line.oninput=refresh;
by('abSwap').onclick=()=>{
    const id=ref.value;
    ref.value=mon.value;
    mon.value=id;
    refresh();
};
function open(processing=false){
    if(!dialog.open)dialog.showModal();
    line.max=Math.max(0,(D?.c.ny||1)-1);
    line.value=by('iy').value;
    notice.textContent='Manage snapshots in Project lab and unload saved runs in Dataset library.';
    const runs=lab.runs(),processed=runs.some(r=>r.id==='processed');
    const recent=runs.filter(r=>r.id.startsWith('saved-')).at(-1);
    if(processing&&processed)populate('original','processed');
    else if(recent&&runs.some(r=>r.id==='original'))populate(recent.id,'original');
    else populate();
}
function snapshot(name){
    try {
        const label=typeof name==='string'&&name.trim()?name.trim().slice(0,70):'Baseline '+new Date().toLocaleTimeString();
        const id=lab.capture(label);
        if(dialog.open){
            by('abName').value='';
            populate(id,'original');
            notice.textContent='Captured '+label+' in Project lab for this session.';
        }else by('status').textContent='Captured '+label+' in Project lab for this session.';
        return true;
    }catch(error){
        (dialog.open?notice:by('status')).textContent=error.message;
        return false;
    }
}
by('abClose').onclick=()=>dialog.close();
by('abSave').onclick=()=>snapshot(by('abName').value);
dialog.onclose=()=>{active=null;panels.replaceChildren();};
document.addEventListener('seismodel-generated',()=>{if(dialog.open)populate();});
window.studioComparison={open:()=>open(),show(a,b){open();populate(a,b)},snapshot};
const compareButton=button('Compare saved runs',()=>open());
compareButton.className='wide';
by('labSnapCompare').after(compareButton);
const inspectProcessing=button('Inspect before and after',()=>open(true));
inspectProcessing.className='wide';
by('labProcSegy').after(inspectProcessing);

// Stage order and operator parameters remain in the existing processing controller.
const select=by('procStages'),stageList=document.createElement('div');
stageList.id='abStages';
stageList.setAttribute('role','group');
stageList.setAttribute('aria-label','Processing sequence');
select.hidden=true;
select.before(stageList);
const stageLabel=document.querySelector('label[for="procStages"]');
stageLabel.textContent='Select to edit / uncheck to bypass';
stageLabel.removeAttribute('for');
function sequence(){
    const stages=lab.stages;
    const selected=select.selectedIndex;
    stageList.replaceChildren();
    for(const [i,stage] of stages.entries()){
        const row=document.createElement('div'),check=document.createElement('input');
        check.type='checkbox';
        check.checked=!stage.bypass;
        check.setAttribute('aria-label','Enable stage '+(i+1)+' '+stage.name);
        check.title='Uncheck to bypass this stage';
        check.onchange=()=>{
            lab.toggle(i);
            stageList.children[i]?.querySelector('input').focus();
        };
        const edit=button((i+1)+'. '+stage.name,()=>{
            if(labJobActive)return;
            select.selectedIndex=i;
            select.dispatchEvent(new Event('change'));
            stageList.children[i]?.querySelector('button').focus();
        });
        edit.setAttribute('aria-pressed',String(i===selected));
        row.append(check,edit);
        stageList.append(row);
    }
    by('procUp').disabled=selected<=0;
    by('procDown').disabled=selected<0||selected>=stages.length-1;
    for(const id of ['procRemove','procReplace','procClear','procExport'])by(id).disabled=!stages.length;
}
select.addEventListener('sequenceupdated',sequence);
select.addEventListener('change',sequence);
sequence();

// Use the same Gassmann model and pressure modifier as the single-value calculation.
const rock=document.createElement('details');
rock.className='ab-card';
rock.innerHTML=`<summary>Impedance vs. saturation</summary>
    <svg viewBox="0 0 240 130" role="img" aria-label="Acoustic impedance across replacement saturations"></svg>
    <output></output><button type="button">Pin reference curve</button>`;
by('rpResult').after(rock);
const plot=rock.querySelector('svg'),pin=rock.querySelector('button');
let reference=null;
function sweep(){
    const n=id=>by('rp'+id).valueAsNumber;
    const params={vp:n('Vp'),vs:n('Vs'),rho:n('Rho'),phi:n('Phi'),km:n('Km'),k1:n('K1'),r1:n('R1'),k2:n('K2'),r2:n('R2')};
    const factor=1+n('Pressure')*n('Sensitivity')/100;
    if(!(factor>0))throw Error('Check pressure and sensitivity.');
    return sat=>{
        const {vp,rho}=labGassmann({...params,sat});
        return vp*rho*factor;
    };
}
function drawRock(){
    if(!rock.open)return;
    const output=rock.querySelector('output');
    try{
        const run=sweep(),sat=by('rpSat').valueAsNumber;
        const points=Array.from({length:101},(_,i)=>run(i/100)),ip=run(sat);
        const all=points.concat(reference||[]),min=Math.min(...all),max=Math.max(...all);
        const y=a=>95-76*(a-min)/(max-min||1);
        const path=(data,stroke)=>'<polyline fill="none" stroke="'+stroke+'" stroke-width="2" points="'+data.map((a,i)=>(41+i*1.86)+','+y(a)).join(' ')+'"/>';
        plot.innerHTML=`<path d="M41 16V98H227 M41 18H227" fill="none" stroke="currentColor" opacity=".3"/>
            <g fill="currentColor" font-family="inherit" font-size="10">
              <text x="2" y="20">${max.toFixed(2)}</text><text x="2" y="97">${min.toFixed(2)}</text>
              <text x="40" y="113">0%</text><text x="135" y="113" text-anchor="middle">50%</text>
              <text x="227" y="113" text-anchor="end">100%</text>
            </g>
            ${reference?path(reference,'var(--muted)'):''}${path(points,'var(--accent)')}
            <circle cx="${41+sat*186}" cy="${y(ip)}" r="3.3" fill="var(--accent)" stroke="var(--panel)"/>`;
        output.textContent=ip.toFixed(3)+' MRayl at '+Number((sat*100).toFixed(2))+'% replacement'+(reference?' / gray reference':'');
        pin.disabled=false;
        pin.textContent=reference?'Clear reference':'Pin reference curve';
        pin.onclick=()=>{reference=reference?null:points;drawRock();};
    }catch(error){
        output.textContent=error.message;
        plot.replaceChildren();
        pin.disabled=true;
    }
}
rock.ontoggle=drawRock;
by('step7').addEventListener('input',drawRock);
for(const id of ['rpGardner','rpCastagna','rpCalc'])by(id).addEventListener('click',drawRock);

const prestack=document.createElement('div');
prestack.className='ab-card';
const station=document.createElement('output');
const go=button('Use current section position',()=>{
    by('pre46X').value=by('ix').value;
    by('pre46Y').value=by('iy').value;
    showStation();
});
prestack.append(station,go);
by('pre46Run').before(prestack);
function showStation(){
    const x=by('pre46X').valueAsNumber,y=by('pre46Y').valueAsNumber;
    go.disabled=!D||busy||liveDirty;
    if(go.disabled){station.textContent='Generate seismic to link a survey position.';return;}
    const c=D.c;
    if(!Number.isInteger(x)||!Number.isInteger(y)||x<0||y<0||x>=c.nx||y>=c.ny){
        station.textContent='Column outside the generated survey.';
        return;
    }
    const p=geom(c,x,y,0);
    station.textContent='IL '+p.il+' / XL '+p.xl+' / X '+p.mx.toFixed(1)+' m / Y '+p.my.toFixed(1)+' m';
}
by('step13').addEventListener('input',showStation);
new MutationObserver(showStation).observe(by('status'),{childList:true,subtree:true});
document.addEventListener('seismodel-generated',showStation);
showStation();

const budget=document.createElement('div');
budget.className='ab-card';
budget.innerHTML='<strong>Model memory</strong><meter min="0" max="1" aria-label="Tracked model memory"></meter><output></output>';
by('cp81Hardware').after(budget);
// The budget and the thread count are set where their use is shown.
for(const id of ['studioMemoryBudget','cpuThreads']){const field=by(id);budget.append(field.labels[0],field);}
budget.append(by('cpuInfo'),by('studioVolumeEstimate'));
function memory(){
    if(!budget.getClientRects().length)return;
    const used=studioRetainedBytes(),limit=Number(by('studioMemoryBudget').value)*1073741824;
    const fmt=b=>(b/1048576).toLocaleString(undefined,{maximumFractionDigits:1});
    budget.querySelector('meter').value=Math.min(1,used/limit);
    budget.querySelector('output').textContent=fmt(used)+' MiB tracked / '+fmt(Math.abs(limit-used))+' MiB '+(used>limit?'over budget':'available in budget');
}
new MutationObserver(memory).observe(by('step16'),{attributes:true,attributeFilter:['hidden']});
by('studioMemoryBudget').addEventListener('change',memory);
document.addEventListener('seismodel-generated',memory);
new ResizeObserver(memory).observe(budget);
})();
