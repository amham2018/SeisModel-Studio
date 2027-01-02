/* Fill the traps: oil and gas where the sands of this earth would hold them. */
const studioTraps=window.studioTraps=(()=>{
'use strict';
const K=studioKit,F=K.field,T=trapFill(earthModels),R=earthModels.rocks,m=v=>K.fmt(v,3)+' m',km=v=>K.fmt(v/1000,3)+' km',FLUID=['Oil','Gas','Gas over oil'];let g=null,of=null,found=null,least=-1,plan=null,view=null;
const W=K.dialog({id:'trapWindow',title:'Fill the traps',
 side:F.head('What rises')+F.grid(F.choice('ftFluid','Fill',FLUID.map(v=>[v,v])),F.number('ftShare','Traps with oil (%)',60,{min:0,max:100,hint:'The others stay dry, as in nature'}),F.number('ftMost','Largest traps',12,{min:1,max:400}),F.number('ftColumn','The seal holds (m)',150,{min:5,max:2000,hint:'Tallest column before it leaks'}),F.number('ftBelow','Below the bed (m)',400,{min:0,max:10000,hint:'Shallower sands lose their oil'}),F.number('ftSeed','Draw',1,{min:1,max:99999}))+F.button('ftOther','Another draw')+F.note('ftNote')+F.note('ftHow'),
 main:F.plot('ftSection','Sands and their traps')+'<div id="ftTable"></div>',foot:F.button('ftPut','Put it into the earth',{main:true})+F.button('ftStudy','Put it in and study the targets')});
$('ftHow').textContent='Oil rises through connected sand. It stays where every way out first leads down, and fills the sand to that depth, the spill point. Faults and shale close the other ways. Click a trap to fill or empty it.';
let flip=new Set();
const options=()=>({fluid:$('ftFluid').value,share:K.read('ftShare')/100,column:K.read('ftColumn'),seed:K.read('ftSeed')}),low=()=>K.read('ftBelow');
// The largest traps take part. A click turns one on or off.
function work(){
 if(!g)return;if(least!==low()){found=T.find(g,{below:low()});least=low();flip.clear()}const o=options(),part={...found,list:found.list.slice(0,K.read('ftMost'))};plan=T.plan(g,o,part);for(const i of flip){const t=plan.traps[i];if(!t)continue;const one=T.plan(g,{...o,share:t.full?0:1},{...found,list:[found.list[i]]});for(const k of t.cells)plan.take.delete(k);for(const [k,v] of one.take)plan.take.set(k,v);plan.traps[i]=one.traps[0]}
 const full=plan.traps.filter(t=>t.full);$('ftNote').textContent=found.list.length?found.list.length+' traps in the sands of this earth. '+full.length+' of the largest '+plan.traps.length+' hold '+o.fluid.toLowerCase()+'.':'The sands of this earth have no traps below '+m(low())+'.';table();W.redraw();
}
function table(){const three=g.ny>1,t=K.table($('ftTable'),['','Trap','Top','Column','Stops at',three?'Sand with oil':'Area of oil'],plan.traps.map((t,i)=>[t.full?'●':'○',km(t.x*g.dx)+(three?', line '+(D.c.il+t.row*D.c.step):''),m(t.top*g.dz),t.full?m(t.column):'–',t.full?t.limited?t.closed?'the oil there was':'the strength of the seal':'the spill point':'dry',three?K.fmt(t.filled*g.dx*g.dy*g.dz/1e6,3)+' million m³':K.fmt(t.filled*g.dx*g.dz/1e6,2)+' km²']));[...t.tBodies[0].rows].forEach((r,i)=>{r.tabIndex=0;r.onclick=()=>toggle(i);r.onkeydown=e=>{if(e.key==='Enter')r.click()}})}
function toggle(i){flip.has(i)?flip.delete(i):flip.add(i);work()}
const row=()=>g.ny>1?K.clip(Math.round(num('iy')||0),0,g.ny-1):0;
function section(id='ftSection'){
 const {nx,nz,dx,dz}=g,y=row(),base=y*nx*nz,wide=(nx-1)*dx/1000,f=K.plot(id,'Sands and their traps'+(g.ny>1?', line '+(D.c.il+y*D.c.step):''),{x:[0,wide],y:[0,nz*dz/1000],xlabel:'Distance (km)',ylabel:'Depth (km)',L:50,R:12}),pal=R.map((_,r)=>studioEarthLibrary.color(r).map(v=>Math.round(255*v))),oil=[46,160,67],gas=[226,64,38],dry=new Set();for(const t of plan.traps)if(!t.full)for(const k of t.cells)dry.add(k);
 const k=Math.max(1,Math.ceil(nx/900));K.cells(f,Math.ceil(nx/k),nz,(i,j)=>{const q=base+Math.min(nx-1,i*k)*nz+nz-1-j,r=g.rocks[q],v=plan.take.get(q);if(v!==undefined)return v?gas:oil;const c=pal[r],e=.3*c[0]+.59*c[1]+.11*c[2];if(dry.has(q))return [120,190,235];return r===2?[222,203,138]:c.map(v=>Math.round(.3*v+.7*(70+.45*e)))});
 f.inside(c=>plan.traps.forEach((t,i)=>{if(t.row!==y&&!t.cells.some(q=>Math.floor(q/(nx*nz))===y))return;const x=f.X(t.x*dx/1000),z=f.Y(t.top*dz/1000);c.beginPath();c.arc(x,z-13,8,0,7);c.fillStyle=t.full?'#217a4c':'#5b6a63';c.fill();c.strokeStyle='#fff';c.lineWidth=1.5;c.stroke();c.fillStyle='#fff';c.font='700 10px '+K.css('--font');c.textAlign='center';c.fillText(i+1,x,z-9.5);c.textAlign='left'}));f.axes();
 const c=f.c;let x=f.L+f.W;c.font='10.5px '+K.css('--font');for(const [t,q] of [['Dry trap',[120,190,235]],['Gas',gas],['Oil',oil],['Sand',[222,203,138]]]){x-=c.measureText(t).width;c.fillStyle=K.css('--muted');c.fillText(t,x,f.T-8);x-=15;c.fillStyle='rgb('+q+')';c.fillRect(x,f.T-17,11,11);x-=12}view=f;return f;
}
W.hooks.draw=()=>{$('ftPut').disabled=$('ftStudy').disabled=!plan?.take.size;if(plan)section()};W.hooks.change=()=>W.guard(async()=>work())();
W.click('ftOther',()=>{$('ftSeed').value=K.read('ftSeed')+1;flip.clear();work()});
$('ftSection').addEventListener('click',e=>{if(!view||!plan)return;const q=studioPlotPointer($('ftSection'),e),i=Math.round((q.x-view.L)/view.W*(g.nx-1)),j=Math.floor((q.y-view.T)/view.H*g.nz),y=row();let best=-1,far=12;plan.traps.forEach((t,n)=>{for(const k of t.cells){if(Math.floor(k/(g.nx*g.nz))!==y)continue;const d=Math.hypot(Math.floor((k-y*g.nx*g.nz)/g.nz)-i,k%g.nz-j);if(d<far){far=d;best=n}}});if(best>=0)toggle(best)});
async function read(){if(!D||busy||liveDirty)throw Error('Wait until the model is up to date.');if(D.c.regional)throw Error('This works on detailed earths and grids, not on the regional map.');if(of!==D){W.say('Reading the earth…');await K.rest();g=await studioEarthEdit.take(D.c);of=D;least=-1;W.say('')}}
W.hooks.open=()=>{W.guard(async()=>{await read();work()})()};
async function put(){if(!plan?.take.size)throw Error('No trap holds anything.');const cells=plan.take,name=options().fluid;W.say('Filling the traps…');await studioAsk.perform([{do:'traps',cells,fluid:name,label:'Fill the traps with '+name.toLowerCase()}]);W.say('')}
W.click('ftPut',async()=>{await put();W.close()});W.click('ftStudy',async()=>{await put();W.close();studioStudy.every()});
K.report.push({id:'traps',name:'Traps',when:()=>!!plan&&plan.traps.length>0&&plan.traps.some(t=>t.full),make(p,add,picture){p.heading('Traps').text($('ftNote').textContent+' '+$('ftHow').textContent.replace(' Click a trap to fill or empty it.',''));picture(K.onPaper(1200,600,c=>section(c)),'Sands and their traps')}});
// Without the window: fluid, share in percent, draw
async function make(o={}){await read();for(const [k,v] of [['ftFluid',o.fluid],['ftShare',o.share],['ftSeed',o.seed]])if(v!==undefined)$(k).value=v;flip.clear();least=-1;work();return plan}
return {open:W.open,make,box:W.box,engine:T,put,get plan(){return plan}};
})();
