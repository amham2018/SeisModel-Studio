// Relief coordinates are inline distance, depth and normalized QC value.
const orbit=$('qOrbit'), scene=$('qScene'), palette=$('qPalette'), style=$('qStyle');
const fields=[
    ['yaw','Rotation',-180,180,-30,'°'],['pitch','Elevation',5,90,42,'°'],
    ['zoom','Zoom',40,250,100,'%'],['height','Relief',0,200,70,'%'],
    ['gain','Contrast',20,300,100,'%'],['cut','Hide below',0,100,0,'%']
];
const defaults=()=>({...Object.fromEntries(fields.map(([key,,,,value])=>[key,value])),palette:0,style:0});
let active,settings,origin,frame;
const sessionViews=new Map();
const controls=fields.map(([key,name,min,max])=>{
    const label=document.createElement('label'),input=document.createElement('input'),out=document.createElement('output');
    input.type='range';input.min=min;input.max=max;input.setAttribute('aria-label',name);
    input.oninput=()=>{settings[key]=+input.value;refresh()};
    label.append(out,name,input);$('qOptions').append(label);
    return {input,out};
});
function refresh(){
    fields.forEach(([key,,,,,unit],i)=>{
        controls[i].input.value=settings[key];controls[i].out.value=settings[key]+unit;
    });
    palette.selectedIndex=settings.palette;style.selectedIndex=settings.style;
    sessionViews.set(active,settings);
    try{localStorage.setItem('seismodel.qc3d.'+active,JSON.stringify(settings))}catch{}
    cancelAnimationFrame(frame);frame=requestAnimationFrame(renderRelief);
}
function openRelief(i){
    active=i;settings=sessionViews.get(i)??defaults();
    try{
        const saved=sessionViews.get(i)??JSON.parse(localStorage.getItem('seismodel.qc3d.'+i));
        for(const [k,,lo,hi] of [...fields,['palette','',0,4],['style','',0,2]]){
            if(Number.isInteger(saved?.[k])&&saved[k]>=lo&&saved[k]<=hi)settings[k]=saved[k];
        }
    }catch{}
    $('qName').textContent='3D · '+maps[i].caption.textContent;
    $('qKey').textContent='Inline '+state.line+' · Drag to orbit · Scroll to zoom · Height = '+[
        'Vp scaled from 1,400 to 5,500 m/s','signed amplitude clipped at ±4 RMS','fraction of accepted pairs',
        metric.value+' relative to displayed maximum','log crossings relative to maximum','signed shift clipped at ±¼ wavelength',lossName()+' / 100'
    ][i]+'. Hide below uses absolute normalized height.';
    orbit.showModal();refresh();
}
palette.onchange=()=>{settings.palette=palette.selectedIndex;refresh()};
style.onchange=()=>{settings.style=style.selectedIndex;refresh()};
$('qDefaults').onclick=()=>{settings=defaults();refresh()};
$('qBack').onclick=()=>orbit.close();
$('qImage').onclick=()=>{renderRelief();scene.toBlob(blob=>{if(blob)download('qc-'+active+'-inline-'+state.line+'.png',[blob],'image/png')})};
scene.onkeydown=e=>{
    if(e.ctrlKey||e.metaKey||e.altKey)return;
    const key={ArrowLeft:['yaw',-5],ArrowRight:['yaw',5],ArrowUp:['pitch',5],ArrowDown:['pitch',-5],'+':['zoom',10],'=':['zoom',10],'-':['zoom',-10]}[e.key];
    if(!key)return;
    e.preventDefault();
    const [name,delta]=key,[,,lo,hi]=fields.find(([field])=>field===name);
    settings[name]=Math.min(hi,Math.max(lo,settings[name]+delta));
    refresh();
};
scene.onpointerdown=e=>{scene.setPointerCapture(e.pointerId);origin=[e.clientX,e.clientY,settings.yaw,settings.pitch]};
scene.onlostpointercapture=()=>origin=null;
scene.onpointermove=e=>{
    if(!origin)return;
    settings.yaw=Math.round((origin[2]+(e.clientX-origin[0])*.45+3780)%360-180);
    settings.pitch=Math.round(Math.max(5,Math.min(90,origin[3]+(e.clientY-origin[1])*.3)));
    refresh();
};
scene.onwheel=e=>{e.preventDefault();settings.zoom=Math.max(40,Math.min(250,settings.zoom+(e.deltaY<0?10:-10)));refresh()};
new ResizeObserver(()=>{if(orbit.open)refresh()}).observe(scene);
function renderRelief(){
    if(!orbit.open||!state)return;
    const {n,depth,c}=state,{values,layer}=maps[active],s=settings;
    const w=scene.width=Math.round(scene.clientWidth*1.5),h=scene.height=Math.round(scene.clientHeight*1.5);
    const g=scene.getContext('2d'),a=s.yaw*Math.PI/180,b=s.pitch*Math.PI/180;
    const scale=Math.min(w*.72,h*.92)*s.zoom/100;
    const project=(x,z,t)=>{
        const u=x-.5,v=(z-.5)*.64;
        return [w/2+scale*(u*Math.cos(a)-v*Math.sin(a)),h*.55+scale*((u*Math.sin(a)+v*Math.cos(a))*Math.sin(b)-t*.003*s.height*Math.cos(b))];
    };
    g.fillStyle='#081420';g.fillRect(0,0,w,h);
    function line(p,q){g.beginPath();g.moveTo(...p);g.lineTo(...q);g.stroke()}
    g.strokeStyle='#294157';
    for(let j=0;j<=10;j++){
        line(project(j/10,0,0),project(j/10,1,0));line(project(0,j/10,0),project(1,j/10,0));
    }
    const signed=active===1||active===5;
    const rgb=layer.getContext('2d').getImageData(0,0,n,state.h).data;
    function color(i,t){
        const v=bound(signed?.5+t*s.gain/200:t*s.gain/100);
        if(active===6&&!s.palette)return lossColor(t);
        if(!s.palette)return 'rgb('+[0,1,2].map(j=>Math.round(128+(rgb[i*4+j]-128)*s.gain/100)).join(',')+')';
        if(s.palette===1)return ramp(v);
        if(s.palette===2)return 'hsl('+(270+150*v)+' 92% '+(15+60*v)+'%)';
        if(s.palette===3)return 'hsl(0 0% '+v*100+'%)';
        return 'hsl('+(v<.5?212:9)+' 86% '+(98-125*Math.abs(v-.5))+'%)';
    }
    // Draw far rows and columns first for the orthographic camera.
    const dz=origin?4:2,dx=origin?2:1;
    const point=(x,z)=>project(x/Math.max(1,n-1),z/(state.h-1),values[z*n+x]);
    for(let r=0;r<state.h;r+=dz){
        const z=Math.cos(a)<0?(state.h-1)-r:r;
        for(let j=0;j<n;j+=dx){
            const x=Math.sin(a)<0?n-1-j:j,i=z*n+x,t=values[i];
            if(!Number.isFinite(t)||Math.abs(t)*100<s.cut)continue;
            const p=point(x,z),ink=color(i,t);
            g.fillStyle=ink;g.strokeStyle=ink;
            const X=x+dx,Z=z+dz;
            if(s.style===2||X>=n||Z>=state.h||![z*n+X,Z*n+X,Z*n+x].every(k=>Number.isFinite(values[k])&&Math.abs(values[k])*100>=s.cut)){
                g.fillRect(p[0],p[1],2,2);continue;
            }
            g.beginPath();g.moveTo(...p);g.lineTo(...point(X,z));g.lineTo(...point(X,Z));g.lineTo(...point(x,Z));g.closePath();
            if(!s.style)g.fill();
            g.lineWidth=s.style?.7:1;g.stroke();
        }
    }
    g.font='18px system-ui';g.fillStyle='#e4f6ff';
    for(const [x,z,label] of [[0,0,'0'],[1,0,'X '+Math.round((c.nx-1)*c.dx)+' m'],[0,1,'Z '+Math.round(depth)+' m']]){
        const [px,py]=project(x,z,0);
        g.fillText(label,Math.max(6,Math.min(w-108,px)),Math.max(22,Math.min(h-6,py+18)));
    }
}
