// Top-layer menus escape the independently scrolling viewer panes.
function placePalette(trigger,popup){
 const r=trigger.getBoundingClientRect(),pad=8;
 const width=Math.min(360,innerWidth-2*pad);
 const below=innerHeight-r.bottom-pad-5,above=r.top-pad-5;
 const upward=below<Math.min(390,above);
 const height=Math.max(72,upward?above:below);
 Object.assign(popup.style,{position:'fixed',margin:'0',inset:'auto',minWidth:'0',width:width+'px',
  left:Math.max(pad,Math.min(r.left,innerWidth-pad-width))+'px',
  maxHeight:height+'px',overflow:'auto',zIndex:1000});
 popup.style[upward?'bottom':'top']=(upward?innerHeight-r.top+5:r.bottom+5)+'px';
 popup.querySelector('.palette-list').style.maxHeight=Math.max(40,Math.min(340,height-65))+'px';
}
function bindPalette(trigger,popup,close){
 if(popup.showPopover)popup.popover='manual';
 function update(){
  if(popup.hidden)return;
  if(!trigger.getClientRects().length)return close();
  placePalette(trigger,popup);
 }
 window.addEventListener('resize',update);
 document.addEventListener('scroll',e=>{if(!popup.contains(e.target))update()},true);
 new ResizeObserver(update).observe(trigger);
}
