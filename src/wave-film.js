/* The wave of a shot, played over the velocity section of the main window. Results give film(): frames of nx × nz samples with their place in metres. */
const filmLayer=make('canvas'),filmBar=make('div',{id:'mainFilm',hidden:true}),filmPlay=make('button',{type:'button',textContent:'Play'}),filmTime=make('input',{type:'range',min:0,value:0}),filmRead=make('output'),filmGain=make('input',{type:'range',min:-1,max:1.5,step:.05,value:0}),filmOpen=make('button',{type:'button',textContent:'3D video',title:'Open the wave on three planes through the model'}),filmSheet=document.createElement('canvas');
let filmTimer=0,filmData=null,filmOf='';
filmLayer.setAttribute('class','pro-pick mr-film');filmLayer.setAttribute('aria-hidden','true');resultLayer.before(filmLayer);
filmTime.setAttribute('aria-label','Wavefield time');filmGain.setAttribute('aria-label','Strength of the wave');filmGain.title='Strength of the wave';filmBar.setAttribute('role','group');filmBar.setAttribute('aria-label','Wave video');
filmBar.append(filmPlay,filmTime,filmRead,filmGain,filmOpen);earth.parentElement.before(filmBar);
for(const type of ['input','change'])filmBar.addEventListener(type,e=>e.stopPropagation());
function filmRun(on){clearInterval(filmTimer);filmTimer=0;filmPlay.textContent=on?'Pause':'Play';if(on)filmTimer=setInterval(()=>{if(document.hidden||document.querySelector('dialog[open]'))return;filmTime.value=(Number(filmTime.value)+1)%(Number(filmTime.max)+1);filmPaint()},90)}
function filmPaint(){
 const g=filmLayer.getContext('2d'),{w,h}=studioPlotSizes.get(earth)||{},c=D?.c,q=filmData,f=q?.frames[Number(filmTime.value)];if(!f||!c||!w){g.clearRect(0,0,filmLayer.width,filmLayer.height);return}
 const r=Math.min(2,devicePixelRatio||1);if(filmLayer.width!==Math.round(w*r)||filmLayer.height!==Math.round(h*r)){filmLayer.width=Math.round(w*r);filmLayer.height=Math.round(h*r)}
 // Every picture has its own scale, because the wave weakens as it spreads.
 let peak=f.peak;if(!(peak>0)){peak=0;for(const v of f.data){const a=Math.abs(v);if(a>peak)peak=a}f.peak=peak}
 const {nx,nz}=q,k=10**Number(filmGain.value)/Math.max(1e-30,.35*peak);filmSheet.width=nx;filmSheet.height=nz;const s=filmSheet.getContext('2d'),im=s.createImageData(nx,nz),d=im.data;
 for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){const v=f.data[i*nz+j]*k,o=4*(j*nx+i);/* Black and white stand out on every rock colour. */d[o]=d[o+1]=d[o+2]=v>0?255:0;d[o+3]=255*Math.min(1,Math.abs(v))}
 s.putImageData(im,0,0);
 const L=STUDIO_PLOT_LEFT,T=STUDIO_PLOT_TOP,W=w-L-STUDIO_MODEL_RIGHT,H=h-T-STUDIO_PLOT_BOTTOM,Lx=Math.max(1,(c.nx-1)*c.dx),X=x=>L+(x/Lx-vpZoom.x)*vpZoom.zx*W,Y=z=>T+(z/c.maxDepth-vpZoom.y)*vpZoom.zy*H,x0=X(q.x0-q.dx/2),y0=Y(-q.dz/2);
 g.setTransform(r,0,0,r,0,0);g.clearRect(0,0,w,h);g.save();g.beginPath();g.rect(L,T,W,H);g.clip();g.imageSmoothingQuality='high';g.drawImage(filmSheet,x0,y0,X(q.x0+(nx-.5)*q.dx)-x0,Y((nz-.5)*q.dz)-y0);g.restore();
 filmRead.textContent=Math.round(f.time)+' ms'+(q.name?' / '+q.name:'');
}
// Follows the result on view. A new run starts its video.
function filmShow(){
 const r=resultOn&&resultOf(resultOn),q=r&&!r.kept&&r.state()==='current'?r.film?.():null,run=q?resultOn+q.run:'';if(!q){if(filmData||!filmBar.hidden){filmRun(false);filmData=null;filmOf='';filmBar.hidden=true;filmPaint()}return}
 if(run===filmOf){filmPaint();return}
 filmOf=run;filmData=q;filmBar.hidden=false;filmTime.max=q.frames.length-1;filmTime.value=waveMotion()?0:Math.floor(q.frames.length/3);filmOpen.hidden=resultOn!=='waves3';filmRun(waveMotion());filmPaint();
}
filmPlay.onclick=()=>filmRun(!filmTimer);filmTime.oninput=()=>{filmRun(false);filmPaint()};filmGain.oninput=filmPaint;filmOpen.onclick=()=>resultOf('waves3').open();
