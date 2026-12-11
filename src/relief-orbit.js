const reliefOrbitPanel=$('reliefOrbit'), reliefOrbitCanvas=$('reliefOrbitCanvas');
const reliefOrbitHome={yaw:-.39,pitch:.27,zoom:1,offsetX:0,offsetY:0};
let reliefOrbitView={...reliefOrbitHome}, reliefOrbitPointer=null;
let reliefOrbitGPU=null, reliefOrbitInput=null, reliefOrbitFrame=0;
const reliefOrbitVertex=`#version 300 es
layout(location=0) in vec3 point;
layout(location=1) in vec2 gradient;
layout(location=2) in vec2 geology;
uniform vec2 angles, offset;
uniform float aspect, zoom, elevation;
out vec3 normal, viewPoint;
out vec2 colorData;
vec3 rotate(vec3 p){
    float sy=sin(angles.x),cy=cos(angles.x),sp=sin(angles.y),cp=cos(angles.y);
    vec3 q=vec3(cy*p.x+sy*p.z,p.y,-sy*p.x+cy*p.z);
    return vec3(q.x,cp*q.y-sp*q.z,sp*q.y+cp*q.z);
}
void main(){
    float slab=geology.y;
    // Beyond reference height, lift reflector crests while keeping troughs inside the slab.
    float base=min(elevation,.14), extra=elevation-base, crest=max(0.0,point.z);
    float height=base*point.z+extra*crest*crest*(2.0-crest);
    float slope=base+extra*crest*(4.0-3.0*crest);
    vec3 p=rotate(vec3(point.xy,slab==0.0?height:point.z));
    normal=rotate(slab==0.0?vec3(-slope*gradient,1.0):vec3(gradient,0.0));
    viewPoint=vec3(0,0,3.7)-p;
    colorData=geology;
    float distance=viewPoint.z;
    vec2 projected=2.95*zoom*vec2(p.x/aspect,p.y);
    gl_Position=vec4(projected+offset*distance,1.02*distance-.4,distance);
}`;
const reliefOrbitFragment=`#version 300 es
precision highp float;
in vec3 normal, viewPoint;
in vec2 colorData;
uniform float materialGain;
out vec4 pixel;
void main(){
    vec3 n=normalize(normal), v=normalize(viewPoint);
    vec3 key=normalize(vec3(-.54,.56,.62)), fill=normalize(vec3(.48,.10,.86));
    vec3 rim=normalize(vec3(.46,-.62,.64));
    float amplitude=tanh(colorData.x*materialGain);
    float warm=max(amplitude,0.0), cool=max(-amplitude,0.0);
    vec3 rock=vec3(.52,.50,.47)+warm*vec3(.09,-.09,-.18)+cool*vec3(.08,.13,.19);
    vec3 base=colorData.y==0.0?rock:vec3(.25,.23,.20);
    float light=.49+.54*max(0.0,dot(n,key))+.20*max(0.0,dot(n,fill));
    float sheen=pow(max(0.0,dot(n,normalize(key+v))),22.0);
    float edge=pow(1.0-max(0.0,dot(n,v)),2.0)*max(0.0,dot(n,rim));
    vec3 color=base*light+vec3(1.0,.90,.74)*(.28*sheen+.19*edge);
    pixel=vec4(color,1.0);
}`;

function reliefOrbitMessage(message){
    const status=$('reliefOrbitStatus');
    if(status.textContent!==message)status.textContent=message;
}

function createReliefOrbitGPU(){
    const gl=reliefOrbitCanvas.getContext('webgl2',{antialias:true,alpha:false});
    if(!gl)throw Error('WebGL2 is unavailable in this browser.');
    const compile=(type,source)=>{
        const shader=gl.createShader(type);
        gl.shaderSource(shader,source);
        gl.compileShader(shader);
        if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)){
            gl.deleteShader(shader);
            throw Error('Could not initialize the relief shader.');
        }
        return shader;
    };
    const vertex=compile(gl.VERTEX_SHADER,reliefOrbitVertex);
    const fragment=compile(gl.FRAGMENT_SHADER,reliefOrbitFragment);
    const program=gl.createProgram();
    gl.attachShader(program,vertex);
    gl.attachShader(program,fragment);
    gl.linkProgram(program);
    gl.deleteShader(vertex);
    gl.deleteShader(fragment);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)){
        gl.deleteProgram(program);
        throw Error('Could not link the relief shader.');
    }
    const vertices=gl.createBuffer(),triangles=gl.createBuffer(),vao=gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER,vertices);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,triangles);
    for(const [location,size,offset] of [[0,3,0],[1,2,3],[2,2,5]]){
        gl.enableVertexAttribArray(location);
        gl.vertexAttribPointer(location,size,gl.FLOAT,false,7*4,offset*4);
    }
    const uniforms=Object.fromEntries(['angles','offset','aspect','zoom','elevation','materialGain'].map(name=>[name,gl.getUniformLocation(program,name)]));
    gl.enable(gl.DEPTH_TEST);
    gl.clearColor(.065,.085,.11,1);
    return {gl,program,vertices,triangles,vao,uniforms,count:0,mesh:null};
}

function buildReliefOrbitMesh(input){
    const {entry,at,cols,rows,step,top,bottom}=input;
    const across=Math.max(2,Math.min(320,cols)), down=Math.max(2,Math.min(720,rows));
    studioCheckAllocation(across*down*96+1024,'Orbit relief');
    const heights=new Float32Array(across*down), material=new Float32Array(heights.length);
    const scale=entry.slopes.materialScale;
    const surface=entry.slopes.height;
    for(let ix=0;ix<across;ix++){
        const x=ix*(cols-1)/(across-1),x0=Math.floor(x),x1=Math.min(x0+1,cols-1),fx=x-x0;
        for(let iy=0;iy<down;iy++){
            const y=iy*(rows-1)/(down-1),y0=Math.floor(y),y1=Math.min(y0+1,rows-1),fy=y-y0;
            const rim=Math.min(1,ix,across-1-ix,iy,down-1-iy);
            const height=(surface[x0*rows+y0]*(1-fy)+surface[x0*rows+y1]*fy)*(1-fx)
                +(surface[x1*rows+y0]*(1-fy)+surface[x1*rows+y1]*fy)*fx;
            const amplitude=(at(x0,y0)*(1-fy)+at(x0,y1)*fy)*(1-fx)+(at(x1,y0)*(1-fy)+at(x1,y1)*fy)*fx;
            const k=iy*across+ix;
            if(y*step>=top&&y*step<=bottom)heights[k]=rim*Math.tanh(.65*height);
            material[k]=amplitude/(scale[y0]*(1-fy)+scale[y1]*fy);
        }
    }
    const edgeVertices=16;
    const data=new Float32Array((heights.length+edgeVertices)*7);
    const indices=new Uint32Array(((across-1)*(down-1)*2+8)*3);
    const width=1.82,height=1.8,dx=width/(across-1),dy=height/(down-1);
    let v=0,t=0;
    for(let iy=0;iy<down;iy++)for(let ix=0;ix<across;ix++){
        const k=iy*across+ix;
        const left=Math.max(0,ix-1),right=Math.min(ix+1,across-1);
        const up=Math.max(0,iy-1),below=Math.min(iy+1,down-1);
        data[v++]=ix*dx-width/2;
        data[v++]=height/2-iy*dy;
        data[v++]=heights[k];
        data[v++]=(heights[iy*across+right]-heights[iy*across+left])/((right-left)*dx);
        data[v++]=(heights[up*across+ix]-heights[below*across+ix])/((below-up)*dy);
        data[v++]=material[k];
        data[v++]=0;
        if(ix+1<across&&iy+1<down){
            indices.set([k,k+across,k+1,k+1,k+across,k+across+1],t);
            t+=6;
        }
    }
    const x=width/2,y=height/2;
    for(const [ax,ay,bx,by,nx,ny] of [[-x,y,x,y,0,1],[x,y,x,-y,1,0],[x,-y,-x,-y,0,-1],[-x,-y,-x,y,-1,0]]){
        const a=v/7;
        data.set([ax,ay,0,nx,ny,0,1,bx,by,0,nx,ny,0,1,
            ax,ay,-.14,nx,ny,0,1,bx,by,-.14,nx,ny,0,1],v);
        indices.set([a,a+2,a+1,a+1,a+2,a+3],t);
        v+=28;
        t+=6;
    }
    return {data,indices};
}

function renderReliefOrbit(){
    reliefOrbitFrame=0;
    if(reliefOrbitPanel.hidden||!reliefOrbitInput?.entry.slopes)return;
    try{
        const {gl,program,vertices,triangles,vao,uniforms}=reliefOrbitGPU??=createReliefOrbitGPU();
        const input=reliefOrbitInput;
        const mesh=reliefOrbitGPU.mesh;
        gl.bindVertexArray(vao);
        if(!mesh||mesh.entry!==input.entry||mesh.top!==input.top||mesh.bottom!==input.bottom){
            const {data,indices}=buildReliefOrbitMesh(input);
            gl.bindBuffer(gl.ARRAY_BUFFER,vertices);
            gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
            gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,triangles);
            gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
            reliefOrbitGPU.count=indices.length;
            reliefOrbitGPU.mesh={entry:input.entry,top:input.top,bottom:input.bottom};
        }
        const ratio=Math.min(devicePixelRatio||1,2);
        const rect=reliefOrbitCanvas.getBoundingClientRect();
        const width=Math.round(rect.width*ratio), height=Math.round(rect.height*ratio);
        if(!width||!height)return;
        if(reliefOrbitCanvas.width!==width)reliefOrbitCanvas.width=width;
        if(reliefOrbitCanvas.height!==height)reliefOrbitCanvas.height=height;
        gl.viewport(0,0,width,height);
        gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
        gl.useProgram(program);
        gl.uniform2f(uniforms.angles,reliefOrbitView.yaw,reliefOrbitView.pitch);
        gl.uniform1f(uniforms.aspect,width/height);
        gl.uniform1f(uniforms.zoom,reliefOrbitView.zoom*Math.min(1,width/height));
        gl.uniform2f(uniforms.offset,reliefOrbitView.offsetX,reliefOrbitView.offsetY);
        gl.uniform1f(uniforms.elevation,input.valid ? .14*num('orbitEventHeight') : 0);
        gl.uniform1f(uniforms.materialGain,input.materialGain);
        gl.drawElements(gl.TRIANGLES,reliefOrbitGPU.count,gl.UNSIGNED_INT,0);
        reliefOrbitMessage('');
    }catch(error){
        fallbackReliefOrbit(error.message);
    }
}

function fallbackReliefOrbit(reason){
    reliefOrbitMessage(reason+' Showing 2D relief.');
    chooseSeismicStyle('pseudoRelief');
}
function queueReliefOrbit(){
    if(!reliefOrbitPanel.hidden&&!reliefOrbitFrame)reliefOrbitFrame=requestAnimationFrame(renderReliefOrbit);
}
function updateReliefOrbit(input){
    if(!input||reliefOrbitPanel.hidden){
        if(reliefOrbitInput?.entry.pending)reliefOrbitMessage('');
        reliefOrbitInput=null;
        if(reliefOrbitGPU)reliefOrbitGPU.mesh=null;
        return;
    }
    reliefOrbitInput=input;
    if(!input.entry.slopes){
        if(input.entry.pending){
            reliefOrbitMessage('Preparing 3D relief…');
            const gl=reliefOrbitGPU?.gl;
            if(gl)gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
            return;
        }
        queueMicrotask(()=>{
            if(reliefOrbitInput===input)fallbackReliefOrbit(input.entry.status);
        });
        return;
    }
    queueReliefOrbit();
}
function moveReliefOrbit(yaw,pitch,zoom=reliefOrbitView.zoom,anchorX=0,anchorY=0){
    const nextZoom=Math.max(.6,Math.min(8,zoom));
    const ratio=nextZoom/reliefOrbitView.zoom;
    // Screen-space scaling around the pointer holds at every depth in the perspective mesh.
    reliefOrbitView={
        yaw:Math.max(-1.05,Math.min(1.05,yaw)),
        pitch:Math.max(-.95,Math.min(.95,pitch)),
        zoom:nextZoom,
        offsetX:ratio*reliefOrbitView.offsetX+(1-ratio)*anchorX,
        offsetY:ratio*reliefOrbitView.offsetY+(1-ratio)*anchorY
    };
    queueReliefOrbit();
}
for(const [id,factor] of [['orbitZoomIn',1.15],['orbitZoomOut',1/1.15]]){
    $(id).addEventListener('click',()=>moveReliefOrbit(reliefOrbitView.yaw,reliefOrbitView.pitch,reliefOrbitView.zoom*factor));
}
function resetReliefOrbit(){
    reliefOrbitView={...reliefOrbitHome};
    queueReliefOrbit();
}
$('reliefOrbitReset').addEventListener('click',resetReliefOrbit);
reliefOrbitCanvas.addEventListener('dblclick',resetReliefOrbit);
$('orbitEventHeight').addEventListener('input',event=>{
    const height=event.target.valueAsNumber.toFixed(1);
    $('orbitHeightValue').value=height+'×';
    event.target.setAttribute('aria-valuetext',height+' times');
    queueReliefOrbit();
});
$('orbitWheelZoom').addEventListener('change',event=>{$('orbitWheelHint').hidden=!event.target.checked;});
reliefOrbitCanvas.addEventListener('wheel',event=>{
    if(!$('orbitWheelZoom').checked||!reliefOrbitInput?.entry.slopes||!event.deltaY)return;
    const rect=reliefOrbitCanvas.getBoundingClientRect();
    const x=2*(event.clientX-rect.left)/rect.width-1;
    const y=1-2*(event.clientY-rect.top)/rect.height;
    const unit=event.deltaMode===1?16:event.deltaMode===2?rect.height:1;
    const factor=Math.exp(Math.max(-.5,Math.min(.5,-event.deltaY*unit*.002)));
    event.preventDefault();
    moveReliefOrbit(reliefOrbitView.yaw,reliefOrbitView.pitch,reliefOrbitView.zoom*factor,x,y);
},{passive:false});
reliefOrbitCanvas.addEventListener('pointerdown',event=>{
    if(!event.isPrimary||event.button!==0)return;
    reliefOrbitPointer={id:event.pointerId,x:event.clientX,y:event.clientY};
    reliefOrbitCanvas.setPointerCapture(event.pointerId);
});
reliefOrbitCanvas.addEventListener('pointermove',event=>{
    if(reliefOrbitPointer?.id!==event.pointerId)return;
    moveReliefOrbit(reliefOrbitView.yaw+(event.clientX-reliefOrbitPointer.x)*.009,
        reliefOrbitView.pitch+(event.clientY-reliefOrbitPointer.y)*.009);
    reliefOrbitPointer={id:event.pointerId,x:event.clientX,y:event.clientY};
});
reliefOrbitCanvas.addEventListener('lostpointercapture',()=>{reliefOrbitPointer=null;});
reliefOrbitCanvas.addEventListener('keydown',event=>{
    const {yaw,pitch,zoom}=reliefOrbitView;
    const actions={ArrowLeft:[yaw-.13,pitch],ArrowRight:[yaw+.13,pitch],
        ArrowUp:[yaw,pitch-.13],ArrowDown:[yaw,pitch+.13],'+':[yaw,pitch,zoom*1.15],'-':[yaw,pitch,zoom/1.15]};
    if(!Object.hasOwn(actions,event.key))return;
    event.preventDefault();
    moveReliefOrbit(...actions[event.key]);
});
reliefOrbitCanvas.addEventListener('webglcontextlost',event=>{event.preventDefault();reliefOrbitGPU=null;if(!reliefOrbitPanel.hidden)fallbackReliefOrbit('3D graphics paused.');});
reliefOrbitCanvas.addEventListener('webglcontextrestored',()=>{reliefOrbitGPU=null;queueReliefOrbit();});
new ResizeObserver(queueReliefOrbit).observe(reliefOrbitCanvas);
