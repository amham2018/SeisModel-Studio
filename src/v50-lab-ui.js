(()=>{const el=id=>document.getElementById(id),status=el('v50Status'),canvas=el('v50Canvas');let busy=false;
let preview=null;
function draw(a,nx,nz){
 let max=0;for(const v of a)max=Math.max(max,Math.abs(v));
 preview={a,nx,nz,max};
 paint();
}
function paint(){
 if(!preview)return;
 const {a,nx,nz,max}=preview,{ctx}=studioFixedPlot(canvas,480,240),w=canvas.width,h=canvas.height,im=ctx.createImageData(w,h);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const v=studioSampleGrid(a,nz,nx,(x+.5)/w*(nx-1),(y+.5)/h*(nz-1)),g=127.5+127.5*(max?v/max:0),i=(y*w+x)*4;
  im.data[i]=im.data[i+1]=im.data[i+2]=g;im.data[i+3]=255;
 }
 ctx.putImageData(im,0,0);
}
studioWatchPlots(['v50Canvas'],paint);
async function run(is3){if(busy)return;busy=true;el('v50Run').disabled=el('v50Volume').disabled=true;status.textContent='Running bounded reference model…';try{await new Promise(r=>setTimeout(r,0));const vp=Number(el('v50Velocity').value),f=Number(el('v50Frequency').value);if(!(vp>=500&&vp<=5000&&f>=5&&f<=80))throw Error('Parameters outside supported ranges');let layers=[{top:0,vp,vs:vp*.5,rho:2000},{top:80,vp:vp*1.2,vs:vp*.6,rho:2200}];const useProject=is3&&el('v50ProjectLayers').checked;if(useProject){const raw=config(true).layers;layers=[{top:0,vp:2000,vs:1100,rho:2000},...raw.map(a=>({top:a[0],vp:a[1],vs:a[3],rho:a[2]*1000}))];if(layers[1]?.top===0)layers.shift();}const grid={nx:21,ny:15,nz:21,dx:10,dy:10,dz:10};const file=is3?el('v50ImportVolume').files[0]:null;if(file&&file.size>8*1024*1024)throw Error('Volume file exceeds 8 MiB limit');const imported=file?volume50Import(await file.text(),grid):null;let maxVp=Math.max(vp,...layers.map(a=>a.vp));if(imported)for(const v of imported.vp)maxVp=Math.max(maxVp,v);const dt=Math.min(.001,4/maxVp),nt=160,samples=ricker50(nt,dt,f,Math.min(.04,1/f));if(is3){const p={nx:21,ny:15,nz:21,dx:10,dy:10,dz:10,dt,nt,foldAmplitude:useProject?0:10},m=imported||volume50(p,layers),a=acoustic3D50(p,m.vp,[{x:10,y:7,z:3,samples}],[{x:10,y:7,z:4}]),slice=new Float64Array(p.nx*p.nz);for(let x=0;x<p.nx;x++)for(let z=0;z<p.nz;z++)slice[x*p.nz+z]=a.field[(x*p.ny+7)*p.nz+z];draw(slice,p.nx,p.nz);status.textContent='3D final pressure slice at y=70 m; '+m.vp.length+' cells. '+(imported?'Imported 3D P-wave velocity volume. ':useProject?'Current project layers sampled to 200 m depth. ':'Synthetic layers. ')+'Reference only.';}else{const p={nx:41,nz:31,dx:10,dz:10,dt,nt},v=new Float64Array(p.nx*p.nz).fill(vp),source={x:20,z:3,samples},rec=Array.from({length:15},(_,i)=>({x:6+i*2,z:3}));const shots=acquire50(p,v,[source],rec),k=kirchhoff50({...p,velocity:vp},shots),a=rtm50(p,v,source,rec,shots[0].traces);draw(a.image,p.nx,p.nz);status.textContent='RTM correlation image of homogeneous direct-arrival data; '+rec.length+' traces, Kirchhoff fold max '+Math.max(...k.fold)+'. No reflector interpretation.';}}catch(e){status.textContent='Error: '+e.message;}finally{busy=false;el('v50Run').disabled=el('v50Volume').disabled=false;}}
el('v50Run').addEventListener('click',()=>run(false));el('v50Volume').addEventListener('click',()=>run(true));})();
