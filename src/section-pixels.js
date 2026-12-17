// A raster cell owns a half-open range on each axis. Rendering and picking
// share the same signed absolute maximum, including a deterministic tie break.
function sectionPeakIndex(i,j,w,h,cols,rows,value){
 const x0=Math.floor(i*cols/w),x1=Math.max(x0+1,Math.floor((i+1)*cols/w));
 const y0=Math.floor(j*rows/h),y1=Math.max(y0+1,Math.floor((j+1)*rows/h));
 let best=x0*rows+y0;
 if(x1===x0+1&&y1===y0+1)return best;
 let peak=-1;
 for(let x=x0;x<x1;x++)for(let y=y0;y<y1;y++){
  const k=x*rows+y,a=Math.abs(value(k));
  if(a>peak){peak=a;best=k}
 }
 return best;
}
function sectionPick(cv,event,cols,rows,value){
 // Use canvas-local CSS pixels. Click client coordinates truncate fractional
 // layout offsets, which can otherwise shift a pick by an entire raster row.
 const pixel=(p,n)=>Math.max(0,Math.min(n-1,Math.floor(p*n)));
 const i=pixel(event.offsetX/cv.clientWidth,cv.width);
 const j=pixel(event.offsetY/cv.clientHeight,cv.height);
 const k=sectionPeakIndex(i,j,cv.width,cv.height,cols,rows,value);
 return [Math.floor(k/rows),k%rows];
}
// Invert floor-based bin boundaries for a crosshair at the selected sample.
function sectionCenter(index,count,pixels){
 const end=Math.ceil((index+1)*pixels/count);
 const start=count>pixels?end-1:Math.ceil(index*pixels/count);
 return (start+end)/(2*pixels);
}
