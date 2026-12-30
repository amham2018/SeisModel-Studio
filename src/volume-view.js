(()=>{
const dialog=$('volumeView'), scene=$('volumeScene'), ctx=scene.getContext('2d'), mode=$('volumeMode');
const gpu=$('volumeGPU'), note=$('volumeNote'), controls=dialog.querySelector('.vsliders');
const camera=$('volumeCamera'),clip=$('volumeClip');
const views={iso:[.58,.46],front:[0,0],side:[-Math.PI/2,0],top:[0,Math.PI/2]};
function orient(name){
    if(!views[name]||dims[1]===1&&['top','side'].includes(name))return;
    camera.value=name;
    [yaw,pitch]=views[name];schedule();
}
camera.onchange=()=>orient(camera.value);
clip.onchange=()=>schedule();
let data, dims, sizes, offset, yaw, pitch, zoom, frame, timer, revision=0, renderGPU, pointer;
const cache=new Map(), limit=(x,a,b)=>Math.max(a,Math.min(b,x));
const sliders=['X bin','Y bin','Depth / time','Gain','Zoom','Vertical scale','Cutoff','Clip position'].map(name=>{
    const label=document.createElement('label'), out=document.createElement('output'), input=document.createElement('input');
    input.type='range';input.setAttribute('aria-label',name);
    label.append(name,out,input);controls.append(label);
    input.oninput=()=>{zoom=+sliders[4].value;schedule(true)};
    return input;
});
const map=$('sliceMetric'),gate=$('sliceGate'),mapExport=$('sliceExport');
const mapNames=['Amplitude','Gate RMS','3 × 3 semblance','XL slope (samples/bin)','IL slope (samples/bin)','Tensor energy fraction'];
mapNames.forEach((s,i)=>map.add(new Option(s,i)));
let mapped=null;
function refreshMap(){
 if(!data?.field||!map.selectedIndex)return;
 const z=+sliders[2].value,radius=+gate.value;
 if(mapped?.z!==z||mapped.radius!==radius){
  try{mapped={...fieldMap(data,z,radius),z,radius}}
  catch(e){map.selectedIndex=0;note.textContent=e.message;return}
 }
 const v=mapped.values[map.selectedIndex];
 let max=0;
 for(const x of v)if(Number.isFinite(x))max=Math.max(max,Math.abs(x));
 mapped.scale=[2,5].includes(map.selectedIndex)?1:max||1;
}
map.onchange=()=>{
 if(map.selectedIndex){mode.value='Sections';changeMode();orient('top')}
 cache.clear();schedule();
};
gate.onchange=()=>{cache.clear();schedule()};
mapExport.onclick=()=>{
 if(!data?.field)return;
 const {nx,ny,il,xl,ns,domain}=data.c,{increments,ids}=data.field;
 const z=+sliders[2].value;
 refreshMap();
 if(nx*ny>250000){note.textContent='Export at most 250,000 bins per window.';return}
 const parts=['Inline,Crossline,File trace,Sample,'+(domain==='Depth'?'Relative m':'Relative ms')+',First sample,Last sample,'+mapNames[map.selectedIndex]+'\n'];
 for(let y=0;y<ny;y++){
  let line='';
  for(let x=0;x<nx;x++){
   const i=y*nx+x,value=map.selectedIndex?mapped.values[map.selectedIndex][i]:data.arr[i*ns+z];
   line+=[il+y*increments[0],xl+x*increments[1],ids[i],z,z*verticalStep(data.c),map.selectedIndex?mapped.first:z,map.selectedIndex?mapped.last:z,Number.isFinite(value)?value:''].join(',')+'\n';
  }
  parts.push(line);
 }
 download('slice-'+map.selectedIndex+'-'+z+'.csv',parts,'text/csv');
};
function reset(){
    map.selectedIndex=0;gate.value='4';mapped=null;cache.clear();
    camera.value='iso';clip.value='';
    camera.options[2].disabled=camera.options[3].disabled=dims[1]===1;
    [yaw,pitch]=views.iso;zoom=1;
    sliders.forEach((s,i)=>{
        s.min=i<3?0:[.2,.3,.25,0,0][i-3];
        s.max=i<3?dims[i]-1:[10,4,3,.95,.99][i-3];
        s.step=i<3?1:i>=6?.01:.05;
        s.value=i<3?Math.floor(dims[i]/2):[data.qc?1:1.5,1,1,.18,.25][i-3];
    });
    schedule();
}
function schedule(moving=false){
    if(!dialog.open||!data)return;
    clearTimeout(timer);
    if(moving)timer=setTimeout(()=>schedule(),150);
    if(!frame)frame=requestAnimationFrame(()=>{frame=0;if(data&&dialog.open)draw(moving)});
}
function sample(x,y,z){
    return data.arr[index(data.c,x,y,offset)*dims[2]+z]/(data.peak||1);
}
// One texture per axis. Moving a section invalidates only its own raster.
// QC volumes keep the colours that carry their meaning.
const look=studioLook(()=>{cache.clear();legendColours();schedule()},{gain:false});
studioDisplays.add('#volumeScene',{name:'3D seismic',fit:'volumeReset',fields:()=>[...(data?.qc?[]:look.fields()),...[3,5,6].map(i=>sliders[i].parentElement.hidden?null:studioDisplays.linked(sliders[i],sliders[i].getAttribute('aria-label')))]});
function legendColours(){const bar=dialog.querySelector('.vlegend>i'),lut=look.lut;if(!bar||data?.qc)return;const s=look.scale;bar.style.background=lut||s<0?'linear-gradient('+(s<0?270:90)+'deg,'+(lut?Array.from({length:17},(_,k)=>{const q=3*Math.min(255,k*16);return 'rgb('+lut.slice(q,q+3).join()+')'}).join():'#245ee5,white,#dc293f')+')':''}
function section(axis,pos,gain,moving){
    const lut=data.qc?null:look.lut,sign=data.qc?1:look.scale;
    const u=(axis+1)%3,v=(axis+2)%3;
    const cap=moving?384:1536;
    const key=[pos,gain,cap,map.selectedIndex,gate.value].join('/');
    if(cache.get(axis)?.key===key||moving&&cache.get(axis)?.key===[pos,gain,1536].join("/"))return cache.get(axis).canvas;
    const canvas=cache.get(axis)?.canvas||document.createElement('canvas');
    const w=canvas.width=Math.min(cap,dims[u]),h=canvas.height=Math.min(cap,dims[v]);
    const g=canvas.getContext('2d'),image=g.createImageData(w,h),pixels=image.data,p=[0,0,0];
    p[axis]=pos;
    for(let j=0,k=0;j<h;j++){
        p[v]=Math.round(j*(dims[v]-1)/Math.max(1,h-1));
        for(let i=0;i<w;i++,k+=4){
            p[u]=Math.round(i*(dims[u]-1)/Math.max(1,w-1));
            if(data.field&&axis===2&&map.selectedIndex&&mapped){
                const v=mapped.values[map.selectedIndex][p[1]*dims[0]+p[0]];
                const t=limit(v/mapped.scale,-1,1);
                const signed=map.selectedIndex===3||map.selectedIndex===4;
                const color=signed?[247-200*Math.max(-t,0),247-190*Math.abs(t),247-200*Math.max(t,0)]:
                  [20+221*t*t,45+170*Math.sqrt(t),98+72*Math.sin(Math.PI*t)-60*t];
                pixels.set(Number.isFinite(v)?[...color,255]:[40,50,60,255],k);
                continue;
            }
            const a=limit(sample(p[0],p[1],p[2])*gain*sign,-1,1),t=Math.abs(a);
            if(lut){const q=3*Math.round(127.5+127.5*a);pixels[k]=lut[q];pixels[k+1]=lut[q+1];pixels[k+2]=lut[q+2];pixels[k+3]=255;continue}
            pixels[k]=255-t*(a<0?219:35);pixels[k+1]=255-t*(a<0?161:214);
            pixels[k+2]=255-t*(a<0?26:192);pixels[k+3]=255;
        }
    }
    g.putImageData(image,0,0);cache.set(axis,{key,canvas});return canvas;
}
// Small orientation cube, independent of data extent and zoom.
function compass(right,down,eye,ratio,w){
    const half=14*ratio, cx=w-48*ratio,cy=47*ratio;
    const pt=v=>[right,down].map((d,i)=>(i?cy:cx)+half*d.reduce((sum,x,k)=>sum+x*v[k],0));
    ctx.save();
    ctx.lineWidth=ratio;
    ctx.strokeStyle='#aac8e2';ctx.fillStyle='#182e49';
    for(let axis=0;axis<3;axis++){
        const v=[0,0,0];v[axis]=Math.sign(eye[axis])||1;
        ctx.beginPath();
        for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
            v[(axis+1)%3]=a;v[(axis+2)%3]=b;
            ctx.lineTo(...pt(v));
        }
        ctx.closePath();ctx.fill();ctx.stroke();
    }
    ctx.font='bold '+11*ratio+'px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
    for(let i=0;i<3;i++){
        const v=[0,0,0];v[i]=2.45;
        ctx.fillStyle=['#ffaaa3','#84e0c6','#7fbdff'][i];
        if(Math.abs(eye[i])<.96)ctx.fillText(['X','Y',data.c.domain==='Depth'?'Z':'T'][i],...pt(v));
    }
    ctx.restore();
}
function qcLegend(gain,volume){
    const legend=dialog.querySelector('.vlegend');
    const key=gain+'/'+volume;
    if(legend.dataset.qcScale===key && legend.firstChild)return;
    legend.dataset.qcScale=key;
    if(volume){
        legend.textContent='QC volume / opacity depends on gain, cutoff and viewing path';
        return;
    }
    // Sections use the positive branch of the seismic ramp, clipped after gain.
    const t=Math.min(1,gain);
    const rgb=new Uint8ClampedArray([255-35*t,255-214*t,255-192*t]);
    const ramp=document.createElement('i');
    ramp.style.background='linear-gradient(90deg,white,rgb('+rgb.join(',')+'))';
    const end=gain>1?'≥ '+Number((100/gain).toFixed(2))+'% (clipped)':'100%';
    legend.replaceChildren('0% ',ramp,' '+end);
}
function draw(moving){
    const val=sliders.map(s=>+s.value),c=data.c;
    const volume=mode.value==='Volume';
    if(data.qc)qcLegend(val[3],volume);
    map.hidden=mapExport.hidden=!data.field||volume;
    if(!volume)refreshMap();
    gate.hidden=map.hidden||!map.selectedIndex;
    clip.hidden=!volume;
    const clipFrom=[0,0,0];
    if(volume&&clip.value!=='')clipFrom[Number(clip.value)]=val[7];
    sliders.forEach((s,i)=>{
        s.parentElement.hidden=i<3?volume:i===6?!volume:i===7&&(!volume||clip.value==='');
        const numbered=i<2&&!data.qc&&Number.isFinite(c.step);
        const text=data.field&&i<2?(i?'IL ':'XL ')+((i?c.il:c.xl)+val[i]*data.field.increments[1-i]):numbered?(i===0?'XL '+(c.xl+val[i]*c.step):'IL '+(c.il+val[i]*c.step)):
            i<2?val[i]+1:i===2?+(val[i]*verticalStep(c)).toFixed(3)+(c.domain==='Depth'?' m':' ms'):
            i>=6?Math.round(100*val[i])+'%':val[i]+'×';
        s.previousElementSibling.value=text;
        s.setAttribute('aria-valuetext',text);
    });
    $('volumeReadout').hidden=$('volumeTrace').hidden=!data.field||volume;
    if(data.field&&!volume){
        const bin=val[1]*c.nx+val[0];
        const {origin,vectors}=data.field.grid;
        const xy=origin?' / XY '+origin.map((a,i)=>(a+val[0]*vectors[i]+val[1]*vectors[i+2]).toFixed(2)).join(', ')+' m':'';
        const value=map.selectedIndex?mapped.values[map.selectedIndex][bin]:null;
        const extra=value===null?'':' / '+mapNames[map.selectedIndex]+' '+(Number.isFinite(value)?value.toPrecision(5):'unresolved')+' / Gate '+mapped.first+'–'+mapped.last;
        dialog.querySelector('.vlegend').innerHTML=map.selectedIndex?(map.selectedIndex===3||map.selectedIndex===4?'Blue − / Red + / ±':'Dark blue to yellow / 0 to ')+mapped.scale.toPrecision(4)+' / Gray unresolved':'− <i></i> +　 Drag to orbit / Scroll to zoom';legendColours();
        $('volumeReadout').textContent='File trace '+data.field.ids[bin]+' / Sample '+val[2]+' / Amplitude '+data.arr[bin*c.ns+val[2]].toPrecision(6)+xy+extra;
    }
    const ratio=Math.min(devicePixelRatio,2,2000/scene.clientWidth);
    const w=Math.round(scene.clientWidth*ratio),h=Math.round(scene.clientHeight*ratio);
    if(!w||!h)return;
    if(scene.width!==w||scene.height!==h){scene.width=w;scene.height=h}
    ctx.clearRect(0,0,w,h);
    const ca=Math.cos(yaw),sa=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
    const right=[ca,-sa,0],down=[sa*sp,ca*sp,cp],eye=[sa*cp,ca*cp,-sp];
    const size=[sizes[0],sizes[1],sizes[2]*val[5]];
    const scale=.92*zoom*Math.min(w,h)/Math.hypot(...sizes);
    const project=p=>[right,down].map((d,i)=>(i?h:w)/2+scale*d.reduce((sum,x,j)=>sum+x*(p[j]-.5)*size[j],0));
    const cut=dims.map((n,i)=>n===1?.5:val[i]/(n-1));
    const planes=dims.map((_,i)=>volume||Math.abs(eye[i])<1e-10||dims[1]===1&&i!==1?null:section(i,val[i],val[3],moving));
    // Partition at each section, traversing the far half before the near half.
    function paint(axis,lo,hi){
        if(axis===3)return;
        if(!planes[axis])return paint(axis+1,lo,hi);
        const a=lo.slice(),b=hi.slice();a[axis]=b[axis]=cut[axis];
        const sides=[[lo,b],[a,hi]];
        if(eye[axis]<0)sides.reverse();
        paint(axis+1,...sides[0]);
        const u=(axis+1)%3,v=(axis+2)%3,p=a.slice();
        p[u]=p[v]=0;
        const [x,y]=project(p);p[u]=1;const U=project(p);p[u]=0;p[v]=1;const V=project(p);
        ctx.save();ctx.setTransform(U[0]-x,U[1]-y,V[0]-x,V[1]-y,x,y);
        ctx.beginPath();ctx.rect(lo[u],lo[v],hi[u]-lo[u],hi[v]-lo[v]);ctx.clip();
        ctx.drawImage(planes[axis],0,0,1,1);ctx.restore();
        paint(axis+1,...sides[1]);
    }
    gpu.hidden=!volume;
    if(volume)renderGPU?.(w,h,right,down,eye,size,scale,val[3],val[6],moving,clipFrom);
    else paint(0,[0,0,0],[1,1,1]);
    ctx.strokeStyle='#b1d7ff77';ctx.lineWidth=ratio;ctx.font=12*ratio+'px system-ui';ctx.fillStyle='#e2f2ff';
    for(let i=0;i<8;i++){
        const p=[i&1,(i>>1)&1,i>>2];
        for(let j=0;j<3;j++)if(!p[j]){
            const q=p.slice();q[j]=1;
            ctx.beginPath();ctx.moveTo(...project(p));ctx.lineTo(...project(q));ctx.stroke();
            if(!i){const [x,y]=project(q);ctx.fillText(['X','Y',c.domain==='Depth'?'Z':'T'][j],x+4*ratio,y)}
        }
    }
    if(data.field&&!volume){
        const [x,y]=project(cut);
        ctx.save();
        ctx.beginPath();ctx.arc(x,y,5*ratio,0,2*Math.PI);
        ctx.strokeStyle='#102540';ctx.lineWidth=4*ratio;ctx.stroke();
        ctx.strokeStyle='#ffca56';ctx.lineWidth=2*ratio;ctx.stroke();ctx.restore();
    }
    if(volume&&clip.value!==''){
        const axis=Number(clip.value),p=clipFrom.slice();
        ctx.strokeStyle='#ffdc7a';ctx.lineWidth=1.5*ratio;ctx.beginPath();
        for(const [a,b] of [[0,0],[1,0],[1,1],[0,1]]){
            p[(axis+1)%3]=a;p[(axis+2)%3]=b;ctx.lineTo(...project(p));
        }
        ctx.closePath();ctx.stroke();
    }
    if(w>310*ratio&&h>220*ratio)compass(right,down,eye,ratio,w);
}
let gl,program,texture;
function release(){
    revision++;renderGPU=null;
    if(texture)gl.deleteTexture(texture);
    texture=null;gpu.width=gpu.height=1;
}
function setup(){
    gl=gpu.getContext('webgl2',{alpha:true,depth:false,antialias:false});
    if(!gl||gl.isContextLost())throw Error('WebGL 2 unavailable');
    if(program)return;
    const prog=gl.createProgram();
    function attach(type,source){
        const shader=gl.createShader(type);
        gl.shaderSource(shader,'#version 300 es\n'+source);gl.compileShader(shader);
        if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
        gl.attachShader(prog,shader);gl.deleteShader(shader);
    }
    attach(gl.VERTEX_SHADER,`
        void main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}
    `);
    attach(gl.FRAGMENT_SHADER,`
        precision highp float;
        uniform highp sampler3D cube;
        uniform vec3 rightDir,downDir,eye,extent,clipFrom;
        uniform vec2 viewport;
        uniform vec3 low,high;
        uniform float scale,gain,cutoff,steps;
        out vec4 color;
        void main(){
            vec2 uv=(gl_FragCoord.xy-viewport*.5)/scale;
            vec3 origin=(uv.x*rightDir-uv.y*downDir)/extent+.5;
            vec3 dir=-eye/extent+vec3(1e-8);
            vec3 a=(clipFrom-origin)/dir,b=(1.-origin)/dir;
            vec3 lo=min(a,b),hi=max(a,b);
            float start=max(lo.x,max(lo.y,lo.z)),end=min(hi.x,min(hi.y,hi.z));
            if(end<=start)discard;
            float dt=(end-start)/steps;
            vec4 acc=vec4(0.);
            for(int i=0;i<512;i++){
                if(float(i)>=steps||acc.a>.985)break;
                vec3 p=origin+dir*(start+(float(i)+.5)*dt);
                float amp=(texture(cube,p.zxy).r*255.-128.)*gain/127.;
                float strength=clamp(abs(amp)-cutoff,0.,1.);
                if(strength<=0.)continue;
                vec3 tint=amp<0.?low:high;
                float alpha=1.-exp(-strength*dt*50.);
                acc+=(1.-acc.a)*alpha*vec4(mix(vec3(1.),tint,min(1.,abs(amp))),1.);
            }
            color=acc;
        }
    `);
    gl.linkProgram(prog);
    if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));
    program=prog;gl.useProgram(program);
}
function description(){
    return (data.field?'SEG-Y / '+data.field.grid.summary+' / '+data.field.zeros+' zero traces / Relative to first sample / Header delay '+data.field.delay+' ms / ':data.qc||'')+dims.join(' × ')+' samples'+(data.c.nout>1?' / offset index '+offset:'')+' / Display axes scaled for viewing. ';
}
function fallback(reason){
    release();mode.value='Sections';gpu.hidden=true;
    note.textContent=description()+reason+' / Using cached sections.';schedule();
}
async function changeMode(){
    if(!data)return;
    if(mode.value==='Sections'){
        gpu.hidden=true;
        note.textContent=description()+(dims[1]===1?'2D line only. Generate a 3D survey to explore a volume.':'Cached sections / up to 1536 pixels per axis.');
        if(!renderGPU)revision++;
        schedule();return;
    }
    if(renderGPU){note.textContent=description()+renderGPU.info;schedule();return}
    const id=++revision;
    try{
        setup();
        const cap=Math.min(gl.getParameter(gl.MAX_3D_TEXTURE_SIZE),768);
        const budget=(navigator.deviceMemory<=4?16:48)*1024**2;
        const shape=dims.map(n=>Math.min(n,cap));
        while(shape[0]*shape[1]*shape[2]>budget){
            const axis=shape.indexOf(Math.max(...shape));shape[axis]--;
        }
        const [nx,ny,nz]=shape, bytes=new Uint8Array(nx*ny*nz);
        const coords=shape.map((n,i)=>Array.from({length:n},(_,k)=>Math.round(k*(dims[i]-1)/Math.max(1,n-1))));
        let k=0,deadline=performance.now()+6;
        for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){
            const base=index(data.c,coords[0][x],coords[1][y],offset)*dims[2];
            for(const z of coords[2])bytes[k++]=128+Math.round(limit(data.arr[base+z]/(data.peak||1),-1,1)*127);
            if(performance.now()>deadline){
                note.textContent='Preparing GPU preview / '+Math.round(100*k/bytes.length)+'%';
                await new Promise(done=>requestAnimationFrame(done));
                if(id!==revision)return;
                deadline=performance.now()+6;
            }
        }
        const target=gl.TEXTURE_3D;
        texture=gl.createTexture();gl.bindTexture(target,texture);
        gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
        for(const param of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T,gl.TEXTURE_WRAP_R])gl.texParameteri(target,param,gl.CLAMP_TO_EDGE);
        gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
        gl.texImage3D(target,0,gl.R8,nz,nx,ny,0,gl.RED,gl.UNSIGNED_BYTE,bytes);
        if(gl.getError()!==gl.NO_ERROR)throw Error('Texture allocation failed');
        const debug=gl.getExtension("WEBGL_debug_renderer_info");
        const software=debug&&/swiftshader|llvmpipe|software/i.test(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL));
        const loc=name=>gl.getUniformLocation(program,name);
        renderGPU=(w,h,right,down,eye,size,scale,gain,cutoff,moving,clipFrom)=>{
            const r=Math.min(1,Math.sqrt((moving?(software?32000:100000):(software?260000:750000))/(w*h)));
            const W=Math.max(1,Math.round(w*r)),H=Math.max(1,Math.round(h*r));
            if(gpu.width!==W||gpu.height!==H){gpu.width=W;gpu.height=H}
            gl.viewport(0,0,W,H);
            gl.clear(gl.COLOR_BUFFER_BIT);
            gl.uniform2f(loc('viewport'),W,H);
            for(const [key,value] of Object.entries({rightDir:right,downDir:down,eye,extent:size,clipFrom}))gl.uniform3fv(loc(key),value);
            const lut=data.qc?null:look.lut;gl.uniform3fv(loc('low'),lut?[lut[0]/255,lut[1]/255,lut[2]/255]:[.14,.37,.9]);gl.uniform3fv(loc('high'),lut?[lut[765]/255,lut[766]/255,lut[767]/255]:[.86,.16,.25]);
            for(const [key,value] of Object.entries({scale:scale*r,gain:gain*(data.qc?1:look.scale),cutoff,steps:moving?(software?40:80):Math.min(software?192:512,Math.max(160,...shape))}))gl.uniform1f(loc(key),value);
            gl.drawArrays(gl.TRIANGLES,0,3);
        };
        renderGPU.info='GPU preview / '+shape.join(' × ')+' / '+(bytes.length/1048576).toFixed(1)+' MiB / 8-bit amplitudes. Inspect sections for finer detail.';
        note.textContent=description()+renderGPU.info;schedule();
    }catch(error){console.warn(error);fallback('GPU preview unavailable')}
}
gpu.addEventListener('webglcontextlost',e=>{
    e.preventDefault();program=null;
    if(data)fallback('Graphics context lost');
});
mode.onchange=()=>{map.selectedIndex=0;cache.clear();if(data?.field)dialog.querySelector('.vlegend').innerHTML='− <i></i> +　 Drag to orbit / Scroll to zoom';legendColours();changeMode()};
window.openFieldCube=(dataset,onTrace)=>{
    dataset.onTrace=onTrace;
    openVolumeData(dataset);
};
$('volumeTrace').onclick=()=>{
    if(!data?.field)return;
    const id=data.field.ids[+sliders[1].value*data.c.nx+(+sliders[0].value)];
    const inspect=data.onTrace;
    dialog.close();studioWindows.back(dialog);inspect(id);
};
window.openQCCube=dataset=>openVolumeData(dataset);
$('openVolume').onclick=()=>openVolumeData(D);
function openVolumeData(dataset){
    if(!dataset?.arr){$('status').textContent='Error: Generate a seismic survey before opening the 3D viewer.';return}
    data=dataset;cache.clear();
    dialog.querySelector('strong').textContent=data.field?'SEG-Y volume':'3D seismic';
    $('volumeReadout').hidden=$('volumeTrace').hidden=!data.field;
    sliders[0].parentElement.firstChild.textContent=data.field?'Crossline':'X bin';
    sliders[1].parentElement.firstChild.textContent=data.field?'Inline':'Y bin';
    dialog.querySelector('.vlegend').innerHTML=data.qc?'':'− <i></i> +　 Drag to orbit / Scroll to zoom';legendColours();
    const c=data.c;
    dims=[c.nx,c.ny,c.ns];offset=limit(Math.round(num('io')||0),0,c.nout-1);
    const x=c.dx*(c.nx-1),y=c.dy*(c.ny-1),span=Math.max(x,y,1);
    sizes=data.field?.grid.origin?[x/span,y/span,.68]:[Math.max(.15,x/span),Math.max(.15,y/span),.68];
    mode.options[1].disabled=c.ny===1;
    mode.value='Sections';dialog.showModal();reset();changeMode();scene.focus();
};
$('volumeReset').onclick=reset;
$('volumeClose').onclick=()=>dialog.close();
dialog.onclose=()=>{
    release();cache.clear();mapped=null;data=null;pointer=null;clearTimeout(timer);
    scene.width=scene.height=1;
};
document.addEventListener('studio-draw',()=>{if(dialog.open&&!data?.qc&&!data?.field&&data!==D)dialog.close()});
new ResizeObserver(()=>schedule()).observe(scene.parentElement);
function orbit(dx,dy){
    camera.value='custom';yaw+=dx*.009;pitch=limit(pitch+dy*.009,-1.55,1.55);schedule(true);
}
function magnify(factor){
    sliders[4].value=zoom*factor;zoom=+sliders[4].value;schedule(true);
}
scene.onpointerdown=e=>{scene.setPointerCapture(e.pointerId);pointer=e};
scene.onpointermove=e=>{
    if(pointer?.pointerId!==e.pointerId)return;
    orbit(e.clientX-pointer.clientX,e.clientY-pointer.clientY);pointer=e;
};
scene.onlostpointercapture=e=>{if(pointer?.pointerId===e.pointerId)pointer=null};
scene.onwheel=e=>{e.preventDefault();magnify(e.deltaY<0?1.12:1/1.12)};
scene.onkeydown=e=>{
    const move={ArrowLeft:[-8,0],ArrowRight:[8,0],ArrowUp:[0,-8],ArrowDown:[0,8]}[e.key];
    if(move)orbit(...move);
    else if(['1','2','3','4'].includes(e.key))orient(Object.keys(views)[Number(e.key)-1]);
    else if(['+','=','-'].includes(e.key))magnify(e.key==='-'?.9:1.1);
    else return;
    e.preventDefault();
};
})();
