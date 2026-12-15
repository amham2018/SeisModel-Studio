(()=>{
const panel=$('qFlat'),plot=$('flatPlot'),ps=$('psLab'),gain=$('flatGain'),colors=$('flatColor');
const prefs=maps.map((_,i)=>({color:i===6?4:[1,5].includes(i)?1:0,gain:100,grid:false,wig:false}));
let id,opt,panning,area,texture,range,units;
const hints=[
    'Velocity changes mark material boundaries. Compare them with events in the synthetic.',
    'Positive and negative amplitudes show opposite polarities. Gain changes the display only. Wiggle excursion follows signed amplitude.',
    'Accepted ray pairs measure geometric coverage. Zero pairs indicate a shadow for the configured angles and aperture.',
    'Larger distances imply coarser scales. Fresnel radius describes the contributing region before migration.',
    'Brighter values on the default palette indicate more projected ray crossings. Density depends on sampling and uses a logarithmic scale.',
    'Negative shifts are shallow, positive shifts deep. A nearby strong peak or wavelet phase can bias this measurement.',
    'Lower loss is better. Black marks 100% loss in the loss palette. Missing paths have no transmission estimate.'
];
function ink(t){
    let a=bound(t);
    if(opt.color!==4){
        if(opt.stretch===1)a=bound((a-opt.p2)/Math.max(.0001,opt.p98-opt.p2));
        if(opt.stretch===2)a=opt.cdf[Math.round(a*255)];
        if(opt.reverse)a=1-a;
    }
    switch(opt.color){
        case 5:{
            const i=a<.5?0:1,d=a*2-i;
            const channel=(j,k)=>parseInt(opt.stops[j].slice(k,k+2),16);
            return 'rgb('+[1,3,5].map(k=>Math.round(channel(i,k)*(1-d)+channel(i+1,k)*d)).join(',')+')';
        }
        case 4:return lossColor(a);
        case 1:return 'hsl('+(a<.5?212:8)+' 82% '+(99-118*Math.abs(a-.5))+'%)';
        case 2:return 'hsl(0 0% '+a*100+'%)';
        case 3:return 'hsl('+(270+150*a)+' 93% '+(15+60*a)+'%)';
        default:return ramp(a);
    }
}
function shade(){
    const {n,expected,max,high}=state;
    const signed=id===1||id===5;
    range=[4100,4*D.rms,expected,max,Math.log1p(high),.25,100][id];
    units=['m/s','amplitude','pairs','m','crossings','λ','%'][id];
    texture=document.createElement('canvas');texture.width=n;texture.height=state.h;
    const g=texture.getContext('2d');
    const bins=new Float64Array(256);
    let total=0;
    for(const v of maps[id].values)if(Number.isFinite(v)){
        bins[Math.round(255*bound(signed?.5+v/2:v))]++;total++;
    }
    let accum=0;
    opt.cdf=bins.map(n=>(accum+=n)/Math.max(1,total));
    opt.p2=opt.cdf.findIndex(v=>v>=.02)/255;
    opt.p98=opt.cdf.findIndex(v=>v>=.98)/255;
    maps[id].values.forEach((t,i)=>{
        if(!Number.isFinite(t))return;
        g.fillStyle=ink(signed?.5+t*opt.gain/200:t*(opt.color===4?1:opt.gain/100));
        g.fillRect(i%n,Math.floor(i/n),1,1);
    });
    $('gainText').value=(opt.gain/100).toFixed(2)+'×';
    paint();
}
function paint(){
    if(!panel.open)return;
    const {n,c,depth,cols}=state,W=plot.width=Math.round(plot.clientWidth*1.5),H=plot.height=Math.round(plot.clientHeight*1.5);
    const g=plot.getContext('2d'),w=W-105,h=H-125,x=79,y=42,L=(state.end-state.first)*c.dx;
    area={x,y,w,h};
    g.fillStyle='#091623';g.fillRect(0,0,W,H);
    g.imageSmoothingEnabled=false;
    g.drawImage(texture,left*n,top*state.h,n/zoom,state.h/zoom,x,y,w,h);
    g.font='17px system-ui';g.fillStyle='#dce9f7';g.strokeStyle='#90adc36b';
    g.fillText('Z (m)',8,26);g.fillText('X (m)',W-65,26);
    const nx=Math.max(2,Math.floor(w/125)),nz=Math.max(2,Math.floor(h/75));
    for(let i=0;i<=nx;i++){
        const a=i/nx;
        g.textAlign='center';g.fillText(fmt(state.first*c.dx+L*(left+a/zoom)),x+w*a,y-10);
        if(opt.grid)g.strokeRect(x+w*a,y,0,h);
    }
    g.textAlign='right';
    for(let j=0;j<=nz;j++){
        const a=j/nz;
        g.fillText(fmt(depth*(top+a/zoom)),x-9,y+h*a+5);
        if(opt.grid)g.strokeRect(x,y+h*a,w,0);
    }
    g.save();g.beginPath();g.rect(x,y,w,h);g.clip();
    if(id===1&&opt.wig){
        const step=Math.max(1,Math.ceil(20*n/(w*zoom)));
        g.strokeStyle='#162032';
        for(let i=0;i<n;i+=step){
            g.beginPath();
            for(let j=0;j<state.h;j++){
                const t=maps[1].values[j*n+i];
                if(Number.isFinite(t))g.lineTo(x+w*((i+.5)/n-left)*zoom+t*opt.gain*.13,y+h*((j+.5)/state.h-top)*zoom);
            }
            g.stroke();
        }
    }
    g.fillStyle='#ffd24a';g.fillRect(x+w*(u-left)*zoom,y,2,h);g.fillRect(x,y+h*(v-top)*zoom,w,2);
    g.restore();
    const signed=id===1||id===5;
    for(let j=0;j<w;j++){
        const t=j/w;
        g.fillStyle=ink(signed?.5+(t-.5)*opt.gain/100:t*(opt.color===4?1:opt.gain/100));g.fillRect(x+j,H-59,1,13);
    }
    g.fillStyle='#dce9f7';
    for(const t of [0,.5,1]){
        const value=id===4?Math.expm1(t*range):(id===0?1400:0)+range*(signed?2*t-1:t);
        g.textAlign=t===0?'left':t===1?'right':'center';
        g.fillText(Number(value.toPrecision(4))+' '+units,x+t*w,H-20);
    }
    const i=Math.round(u*(n-1)),row=bound(Math.floor(v*state.h),(state.h-1)),col=cols[i];
    const b=selected(col).reduce((a,e)=>!a||Math.abs(e.z-depth*v)<Math.abs(a.z-depth*v)?e:a,null);
    const t=maps[id].values[row*n+i];
    const value=[1400+4100*t,t*range,b?.pairs.length,b?.scales[metric.selectedIndex],state.density[row*n+i],b?.shift,loss(b)==null?null:100*loss(b)][id];
    const horizon=[2,3,5,6].includes(id);
    $('flatRead').textContent='Inline '+state.y+' · X '+fmt(col.x*c.dx)+' m · depth '+fmt(v*depth)+' m · '+
        (horizon?'nearest reflector '+fmt(b?.z)+' m · ':'')+(Number.isFinite(value)?Number(value.toPrecision(5))+' '+(id===5?'m':units):'No value')+
        (id===5?' · colors in wavelengths':'')+(!horizon&&Math.abs(t)===1?' · display limit':'');
    $('flatPS').disabled=!b;
}
function show(i){
    id=i;opt=prefs[i];
    $('flatName').textContent='2D · '+maps[i].caption.textContent.split(' · ')[0];
    $('flatHint').textContent=hints[i]+([2,3,5,6].includes(i)?' Blank space has no mapped value.':'');
    gain.disabled=opt.color===4;gain.value=opt.gain;colors.selectedIndex=opt.color;$('flatGrid').checked=opt.grid;
    $('wigLabel').style.display=id===1?'flex':'none';$('flatWig').checked=opt.wig;
    opt.stops??=['#233e94','#e8f3ef','#d64021'];
    $('qClip').selectedIndex=opt.stretch||0;$('qReverse').checked=!!opt.reverse;
    for(const [i,k] of ['qLo','qMid','qHi'].entries())$(k).value=opt.stops[i];
    panel.showModal();shade();
}
maps.forEach(({title},i)=>title.querySelector('button').onclick=()=>show(i));
try{const saved=JSON.parse(localStorage.getItem('qc2d'));saved?.forEach((e,i)=>Object.assign(prefs[i],e))}catch{}
$('qReverse').onchange=e=>{opt.reverse=e.target.checked;shade()};
$('qClip').onchange=e=>{opt.stretch=e.target.selectedIndex;shade()};
for(const [i,k] of ['qLo','qMid','qHi'].entries())$(k).onchange=()=>{
    opt.stops[i]=$(k).value;colors.selectedIndex=5;colors.onchange();
};
$('qPaletteSave').onclick=()=>{
    try{localStorage.setItem('qc2d',JSON.stringify(prefs,(k,v)=>k==='cdf'?undefined:v));$('flatHint').textContent='Saved on this browser.'}
    catch{$('flatHint').textContent='Settings retained for this session only.'}
};
$('qNative').onclick=()=>texture.toBlob(blob=>download('qc-grid-'+id+'.png',[blob],'image/png'));
gain.oninput=()=>{opt.gain=+gain.value;shade()};
colors.onchange=()=>{opt.color=colors.selectedIndex;gain.disabled=opt.color===4;shade()};
$('flatGrid').onchange=e=>{opt.grid=e.target.checked;paint()};
$('flatWig').onchange=e=>{opt.wig=e.target.checked;paint()};
$('flatBack').onclick=()=>panel.close();
$('flatFit').onclick=()=>{left=top=0;zoom=1;paint()};
$('flatPNG').onclick=()=>plot.toBlob(blob=>download('qc-section-'+id+'.png',[blob],'image/png'));
panel.onclose=()=>{texture=null;draw()};
new ResizeObserver(()=>{if(panel.open)paint()}).observe(plot);
function location(e){
    const r=plot.getBoundingClientRect();
    return [bound(((e.clientX-r.left)*plot.width/r.width-area.x)/area.w),bound(((e.clientY-r.top)*plot.height/r.height-area.y)/area.h)];
}
plot.onpointerdown=e=>{plot.setPointerCapture(e.pointerId);panning=[...location(e),left,top];plot.onpointermove(e)};
plot.onlostpointercapture=()=>panning=null;
plot.onpointermove=e=>{
    const [a,b]=location(e);
    if(panning){
        left=bound(panning[2]+(panning[0]-a)/zoom,1-1/zoom);
        top=bound(panning[3]+(panning[1]-b)/zoom,1-1/zoom);
    }else if(e.buttons===0)return;
    u=bound(left+a/zoom);v=bound(top+b/zoom);paint();
};
plot.onwheel=e=>{
    e.preventDefault();
    const [a,b]=location(e);
    u=left+a/zoom;v=top+b/zoom;zoom=Math.max(1,Math.min(12,zoom*(e.deltaY<0?1.25:.8)));
    left=bound(u-a/zoom,1-1/zoom);top=bound(v-b/zoom,1-1/zoom);paint();
};
function compare(){
    const b=state.target,f=num('psFreq'),angle=num('psAngle');
    $('psHz').value=fmt(f)+' Hz';$('psDeg').value=fmt(angle)+'°';
    const wave=b.vp/f,width=angle?wave/(4*Math.sin(angle*Math.PI/180)):null;
    const plot=$('psPlot'),g=plot.getContext('2d'),span=Math.max(b.scales[1]*2,b.scales[3]*2.5);
    g.fillStyle='#081521';g.fillRect(0,0,1040,320);
    [b.scales[1],wave].forEach((lambda,k)=>{
        const w=k?width:b.scales[3],x=25+k*520;
        g.fillStyle='#e0ebf7';g.font='18px system-ui';
        g.fillText((k?'Trial':'Model')+' · '+fmt(k?f:state.f)+' Hz · '+fmt(k?angle:b.angle)+'°',x,26);
        if(!w){g.fillText('No lateral estimate at zero angle',x,150);return}
        const im=g.createImageData(470,220);
        for(let i=0;i<470*220;i++){
            const r=2*Math.PI*(Math.floor(i/470)-110)*b.scales[1]/(220*lambda);
            const dx=(i%470-235)*span/470/w;
            const s=Math.exp(-4*Math.LN2*dx*dx-r*r)*(1-2*r*r);
            im.data.set([12+240*Math.max(0,s),30+110*Math.abs(s),51+430*Math.max(0,-s),255],i*4);
        }
        g.putImageData(im,x,40);
        const half=Math.min(235,235*w/span);
        g.strokeStyle='#fff';g.setLineDash([5,4]);g.beginPath();g.moveTo(x+235-half,150);g.lineTo(x+235+half,150);g.stroke();
        g.fillText('Tuning '+fmt(lambda/4)+' m · width '+fmt(w)+' m'+(w>span?' (cropped)':''),x,294);
    });
    $('psRead').textContent='Bin '+state.bin+' · depth '+fmt(b.z)+' m · Vp '+fmt(b.vp)+' m/s · each frame spans '+fmt(span)+' m across × '+fmt(b.scales[1])+' m deep. Center = point target.';
}
function resetPS(){
    $('psFreq').max=Math.max(250,state.f*2);$('psFreq').value=state.f;$('psAngle').value=state.target.angle;compare();
}
$('psFreq').oninput=$('psAngle').oninput=compare;
$('psReset').onclick=resetPS;$('psClose').onclick=()=>ps.close();
$('psExplain').onclick=$('flatPS').onclick=()=>{
    draw();if(!state.target)return;
    (panel.open?panel:box).append(ps);ps.showModal();resetPS();
};
})();
