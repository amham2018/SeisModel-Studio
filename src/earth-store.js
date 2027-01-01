/* Kept data in the 3D view: folders in the list, and any number of sections at once, in place or one behind the other. */
function studioEarthStore({el,S,scene,save,source,frame,strip,shine,rocks,rows,tell}){
 const T=window.studioStore||(typeof studioStore==='undefined'?null:studioStore);if(!T)return null;
 const open=new Set(),names=[],drawn=new Map();let turn=0;
 const fit=(a,b,n)=>[(n-1)/n/((b-a)||1),.5/n-a*(n-1)/n/((b-a)||1)],shown=()=>T.list.filter(i=>i.show);
 async function image(it){
  const line=Math.round(it.place*(it.lines-1)),key=it.id+'/'+line;const k=drawn.get(it.id);if(k?.key===key)return k.pic;
  const a=await T.section(it,line),w=Math.min(2048,it.n),h=Math.min(1536,it.rows),values=new Float32Array(w*h),thick=Math.max(1,Math.ceil((it.rows-1)/(h-1)-1e-9)),span=it.hi-it.lo||1;
  for(let i=0;i<w;i++){const at=Math.round(i/(w-1)*(it.n-1))*it.rows;for(let j=0;j<h;j++){const r=Math.round(j/(h-1)*(it.rows-1));let s=a[at+r];if(!it.rock)for(let m=r+1;m<Math.min(it.rows,r+thick);m++)if(Math.abs(a[at+m])>Math.abs(s))s=a[at+m];values[j*w+i]=it.rock?s:s/it.peak}}
  if(!it.rock){const pic={width:w,height:h,values};drawn.set(it.id,{key,pic});return pic}
  const pic={width:w,height:h,values,rock:true};drawn.set(it.id,{key,pic});return pic;
 }
 async function draw(){
  const id=++turn,c=source()?.c,V=frame();names.length=0;for(const k of [...scene.items.keys()])if(k.startsWith('kept/')&&!shown().some(i=>'kept/'+i.id===k||'kept/'+i.id+'f'===k))scene.set(k,null);
  const list=shown();if(!list.length&&scene.view.behind){scene.view.behind=0;scene.draw()}for(const k of drawn.keys())if(!list.some(i=>i.id===k))drawn.delete(k);if(!c||!V)return;
  const wide=V.y1-V.y0,gap=Math.max(.22*V.Lx,V.line?0:.25*wide)*(S.keptGap??.5)*2;let far=0;
  for(const [n,it] of list.entries()){
   let pic;try{pic=await image(it)}catch{tell('This data can no longer be read from the disk.');it.show=false;continue}if(id!==turn)return;
   const ly=it.y[1]-it.y[0],away=(n+1)*gap,own=it.lines>1?it.y[0]+it.place*ly:V.line?0:V.y0+it.place*wide,y=gap>1e-6*V.Lx?V.y0-away:own+(V.line?(n+1)*.004*V.Lx:0);far=Math.max(far,V.y0-y);
   const same=(it.unit==='ms')===!!V.time,[z0,z1]=same?it.z:[0,V.bottom],[x0,x1]=it.x,q=[[x0,y,z0],[x1,y,z0],[x1,y,z1],[x0,y,z1]],X=fit(x0,x1,pic.width),Z=fit(z0,z1,pic.height);let look;
   if(pic.rock){const lut=rocks(),[lo,hi]=earthRanges.velocity||[1500,5500],m=lut.length/4,data=new Uint8Array(pic.width*pic.height*4).fill(255);for(let i=0;i<pic.values.length;i++){const o=4*Math.max(0,Math.min(m-1,Math.round((pic.values[i]-lo)/(hi-lo||1)*(m-1))));data[i*4]=lut[o];data[i*4+1]=lut[o+1];data[i*4+2]=lut[o+2]}look={image:{width:pic.width,height:pic.height,data}}}else look={image:pic,lut:strip(),gain:shine()};
   scene.set('kept/'+it.id,{kind:'mesh',...studioScene.faces([q]),map:[[X[0],0,0,X[1]],[0,0,Z[0],Z[1]]],...look,flat:true,lo:[Math.min(x0,0)-V.Lx*1e-3,y-V.Lx,Math.min(z0,0)-V.bottom*1e-3],hi:[x1+V.Lx*1e-3,y+V.Lx,z1+V.bottom*1e-3]});
   scene.set('kept/'+it.id+'f',{kind:'line',data:studioScene.lines(q.map((v,i)=>[v,q[(i+1)%4],[.93,.66,.16],1.5])),push:1e-3});names.push([it.name+(same?'':it.unit==='ms'?' (time, stretched)':' (depth, stretched)'),[(x0+x1)/2,y,z0-.03*V.bottom]]);
  }
  scene.view.behind=far;scene.draw();
 }
 const size=b=>b>1e9?(b/1e9).toFixed(1)+' GB':b>1e6?Math.round(b/1e6)+' MB':Math.max(1,Math.round(b/1e3))+' kB',when=t=>{const d=new Date(t),day=d.toDateString()===new Date().toDateString();return d.toLocaleString([],day?{hour:'2-digit',minute:'2-digit'}:{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})};
 const small=(t,tip,run)=>{const b=el('button',{type:'button',textContent:t,title:tip});b.setAttribute('aria-label',tip);b.onclick=e=>{e.preventDefault();run()};return b};
 return {draw,text(g,project,say){for(const [t,p] of names){const q=project(p);say(t,q.x,q.y)}},
  rows({check}){
   const out=[el('h4',{},'Kept data',...(shown().length?[(()=>{const b=el('button',{type:'button',textContent:'None'});b.onclick=()=>{for(const i of shown())i.show=false;rows();draw()};return b})()]:[]))];
   for(const [k,name] of Object.entries(T.FOLDERS)){const all=T.list.filter(i=>i.folder===k);if(!all.length)continue;
    const d=el('details',{className:'kept',open:open.has(k)||all.some(i=>i.show)}),s=el('summary',{title:name},el('span',{textContent:name}),el('small',{textContent:all.length}));d.ontoggle=()=>{d.open?open.add(k):open.delete(k)};d.append(s);
    for(const it of [...all].reverse()){const l=check(it.name+' / '+when(it.at),()=>!!it.show,v=>{it.show=v;open.add(k);draw();rows()});l.title=it.name+'. '+new Date(it.at).toLocaleString()+', '+size(it.bytes);l.append(small('View','Open '+it.name+' flat in the seismic panel',()=>T.open(it).catch(e=>tell(e.message))),small('×','Delete '+it.name+' from the disk',()=>{if(confirm('Delete “'+it.name+'” from the kept data? This cannot be undone.')){T.remove([it]);draw()}}));d.append(l);
     if(it.show&&it.lines>1){const n=el('input',{type:'range',min:0,max:1,step:1/(it.lines-1),value:it.place});n.setAttribute('aria-label','Line of '+it.name);n.oninput=()=>{it.place=Number(n.value);draw()};d.append(el('label',{className:'f'},'Line',n))}}
    d.append(el('div',{className:'keptFoot'},small('Delete all','Delete this folder from the disk',()=>{if(confirm('Delete all '+all.length+' items in “'+name+'”? This cannot be undone.')){T.remove(all);draw()}})));out.push(d)}
   if(shown().length){const n=el('input',{type:'range',min:0,max:1,step:.05,value:S.keptGap??.5});n.setAttribute('aria-label','Distance between kept sections');n.oninput=()=>{S.keptGap=Number(n.value);save();draw()};out.push(el('label',{className:'f'},'Spread',n))}
   out.push(check('Keep new data',()=>T.auto,v=>{T.auto=v}),el('p',{className:'keptNote',textContent:T.full?'The space for kept data is full. Delete some to keep more.':T.list.length?size(T.used())+(T.disk?' on this computer’s disk':' until this page closes'):T.disk?'Models and runs are kept on disk.':'Kept until this page closes.'}));return out;
  }};
}
