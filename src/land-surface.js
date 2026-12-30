/* Hills, valleys and the weathered layer of a land survey. */
const studioLand=(()=>{
'use strict';
const K=studioKit,F=K.field,keys=['style','az','relief','length','thick','vary','patch','low','high','rho','ratio','qp','fill','fillRho','seed'],type=()=>geologyHistory.types.terrain;let own=null,wait=0;
const W=K.dialog({id:'landWindow',title:'Land surface and weathering',side:'<div id="ldFields"></div>'+F.head('Real elevations')+F.grid(F.choice('ldUnit','Elevations in the file',[['1','Metres'],['0.3048','Feet']]),F.button('ldImport','Import elevations',{hint:'Text with X, Y and elevation, or an ESRI ASCII grid'}))+F.file('ldFile','.txt,.dat,.xyz,.csv,.asc,.grd')+F.button('ldGenerated','Use generated ground')+F.note('ldNote'),
 view:F.slide('ldLine','Line',{max:1}),main:'<div class="skPair">'+F.plot('ldMap','Elevation of the ground')+F.plot('ldSoil','Thickness of the weathered layer')+F.plot('ldSection','Near surface along the line')+F.plot('ldStatic','Static shifts along the line')+'</div>',foot:F.button('ldCsv','Save statics')+F.button('ldRemove','Remove from model')+F.button('ldApply','Put in the model',{main:true})});
const list=c=>{try{return JSON.parse(c.geoHistory||'[]')}catch{return []}},saved=c=>list(c).find(a=>a.type==='terrain');
function fields(){
 const c=K.model();if(!c)return;const had=saved(c),e=geologyHistory.create('terrain',c,had?.p||{}),q=type().fields;own=had?.data||null;
 $('ldFields').innerHTML=F.head('Ground')+F.grid(...q.slice(0,4).map(item))+F.head('Weathered layer')+F.grid(...q.slice(4,12).map(item))+F.head('Above the ground')+'<p>Sections start at the highest ground. Lower ground is covered with this rock, as after datum statics. Use air values (340 m/s, 0.5 g/cm³) to see the time to the ground itself.</p>'+F.grid(...q.slice(12).map(item));
 function item(f){return f.options?.length?F.choice('ld_'+f.key,f.label,f.options,{value:e.p[f.key]}):F.number('ld_'+f.key,f.label,e.p[f.key],{min:f.low,max:f.high})}
}
const event=()=>{const p={};for(const f of type().fields)p[f.key]=f.options?.length?$('ld_'+f.key).value:K.read('ld_'+f.key);return {type:'terrain',on:true,p,...(own?{data:own}:{})}};
let shape=null;
function solve(){
 const c=K.model();shape=null;if(!c)throw Error(K.why());const e=event(),text=JSON.stringify([e]);geologyHistory.read({...c,geoHistory:text});const q={...c,geoHistory:text},m=geologyHistory.model(q).events[0],gx=Math.min(c.nx,121),gy=c.ny>1?Math.min(c.ny,81):1,g=new Float32Array(gx*gy),s=new Float32Array(gx*gy),L=(c.nx-1)*c.dx,B=(c.ny-1)*c.dy;
 for(let j=0;j<gy;j++)for(let i=0;i<gx;i++){const x=i*L/(gx-1),y=gy>1?j*B/(gy-1):0;g[j*gx+i]=m.ground(x,y);s[j*gx+i]=e.p.thick?m.soil(x,y):0}
 const slow=t=>{const {low,high}=e.p;let a=0;for(let k=0;k<4;k++)a+=t/4/(low+(high-low)*k/4);return a};
 // One-way times against the replacement velocity.
 return shape={c,p:e.p,m,gx,gy,ground:g,soil:s,event:e,weather:t=>1000*(slow(t)-t/e.p.fill),lift:z=>1000*z/e.p.fill,L,B};
}
function refresh(){
 const bad=K.why();$('ldApply').disabled=$('ldCsv').disabled=true;const c=K.model();$('ldRemove').disabled=!c||!saved(c);$('ldGenerated').disabled=!own;if(bad){shape=null;$('ldNote').textContent=bad;W.redraw();return}
 try{const q=solve(),[a,b]=K.range(q.ground),[s,t]=K.range(q.soil),w=K.range(Array.from(q.soil,q.weather));$('ldLine').max=c.ny-1;$('ldLine').disabled=c.ny<2;$('ldNote').textContent=(own?'Imported ground: ':'Ground: ')+Math.round(b-a)+' m between highest and lowest. Weathering '+K.fmt(s)+'–'+K.fmt(t)+' m, which delays each one-way path by '+w.map(v=>K.fmt(v)).join('–')+' ms.'+(c.water?' The model has water. Putting the ground in the model sets the water depth to 0.':'')+(q.p.thick&&t<Math.max(1,c.domain==='Depth'?c.dz:0)?' The layer is thinner than one sample.':'');$('ldApply').disabled=$('ldCsv').disabled=false}catch(e){$('ldNote').textContent=e.message}W.redraw();
}
W.hooks.draw=()=>{
 if(!shape)return;const q=shape,{gx,gy,L,B,c}=q,line=Math.min(c.ny-1,Number($('ldLine').value)),y=line*c.dy,top=K.range(q.ground)[1];$('ldLineAt').textContent=c.ny>1?'Inline '+(c.il+line*c.step):'';
 for(const [id,name,a,tone] of [['ldMap','Ground above its lowest point, m',Array.from(q.ground,v=>top-v),K.earthy],['ldSoil','Weathered layer, m',q.soil,K.teal]]){if(gy<2){const [lo,hi]=K.range(a),p=.1*(hi-lo)+1,f=K.plot(id,name.replace(', m',''),{x:[0,L/1000],y:[hi+p,Math.max(0,lo-p)],xlabel:'Along inline (km)',ylabel:'Height (m)'});K.curve(f,gx,i=>i*L/(gx-1)/1000,i=>a[i],id==='ldMap'?'#8a5a2b':'#0a8a5b');f.axes();continue}const [lo,hi]=K.range(a),f=K.plot(id,name,{x:[0,L/1000],y:[B/1000,0],xlabel:'Along inline (km)',ylabel:'Across inlines (km)'});K.cells(f,gx,gy,(i,j)=>tone((a[j*gx+i]-lo)/(hi-lo||1)),true);if(id==='ldMap')K.contours(f,a,gx,gy,studioTicks(lo,hi,7).map(Number));f.inside(g=>{g.setLineDash([5,4]);g.strokeStyle='#17211b';g.beginPath();g.moveTo(f.L,f.Y(y/1000));g.lineTo(f.L+f.W,f.Y(y/1000));g.stroke();g.setLineDash([])});f.axes();K.scale(f,lo,hi,tone)}
 const N=240,G=i=>q.m.ground(i*L/N,y),S=i=>q.p.thick?q.m.soil(i*L/N,y):0;let deep=0;for(let i=0;i<=N;i++)deep=Math.max(deep,G(i)+S(i));const f=K.plot('ldSection','Near surface',{x:[0,L/1000],y:[-.08*deep-1,1.25*deep+10],xlabel:'Along inline (km)',ylabel:'Depth below highest ground (m)'});f.inside(g=>{for(const [z,col] of [[()=>-1e4,'#dfe9f1'],[G,'#d9b26a'],[i=>G(i)+S(i),'#a58a6b']]){g.fillStyle=col;g.beginPath();for(let i=0;i<=N;i++)g[i?'lineTo':'moveTo'](f.X(i*L/N/1000),f.Y(z(i)));g.lineTo(f.L+f.W,f.T+f.H+2);g.lineTo(f.L,f.T+f.H+2);g.fill()}});K.curve(f,N+1,i=>i*L/N/1000,G,'#5d3d18',2);f.axes();K.names(f,[['Above ground','#dfe9f1'],['Weathered','#d9b26a'],['Rock','#a58a6b']]);
 const w=Array.from({length:N+1},(_,i)=>q.weather(S(i))),e=Array.from({length:N+1},(_,i)=>q.lift(G(i))),[a,b]=K.range([...w,...e,0]),p=.08*(b-a)+.5,h=K.plot('ldStatic','One-way static shifts',{x:[0,L/1000],y:[b+p,a-p],xlabel:'Along inline (km)',ylabel:'Time (ms)'});K.curve(h,N+1,i=>i*L/N/1000,i=>e[i],K.COLOURS[1]);K.curve(h,N+1,i=>i*L/N/1000,i=>w[i],K.COLOURS[0]);h.axes();K.names(h,[['Elevation',K.COLOURS[1]],['Weathering',K.COLOURS[0]]]);
};
W.hooks.input=e=>{if(e.target.id==='ldLine')W.redraw();else if(e.target.id.startsWith('ld_')){clearTimeout(wait);wait=setTimeout(refresh,120)}};W.hooks.open=()=>{if(!type())return;fields();refresh()};
W.files('ldImport','ldFile',async([file])=>{
 const c=K.model();if(!c)throw Error(K.why());const p=surfaceMath.parse(await file.text()),k=Number($('ldUnit').value),uv=Array.from(p.x,(x,i)=>surfaceMath.local(c,x,p.y[i])),g=surfaceMath.grid(uv.map(q=>q[0]),uv.map(q=>q[1]),p.z.map(v=>v*k),c,surfaceMath.size(c,200)),top=K.range(g.z)[1],b=new Uint8Array(2*g.z.length);if(top-K.range(g.z)[0]>6500)throw Error('The ground may vary by 6,500 m or less.');
 g.z.forEach((v,i)=>{const n=Math.round(10*(top-v));b[2*i]=n&255;b[2*i+1]=n>>8});let s='';for(const v of b)s+=String.fromCharCode(v);own={nx:g.gx,ny:g.gy,dx:(c.nx-1)*c.dx/Math.max(1,g.gx-1)||1,dy:(c.ny-1)*c.dy/Math.max(1,g.gy-1)||1,x0:0,y0:0,top:+top.toFixed(2),z:btoa(s)};refresh();W.say(file.name+': '+g.used.toLocaleString('en-US')+' points. Highest ground '+K.fmt(top)+' m.'+(g.out?' '+g.out+' points lie outside the survey.':''));
});
W.click('ldGenerated',()=>{own=null;refresh()});
W.click('ldApply',async()=>{const bad=K.why();if(bad)throw Error(bad);const c=K.model(),next=[...list(c).filter(a=>a.type!=='terrain'),event()];if(next.length>60)throw Error('The geology holds 60 events at most. Remove one first.');W.say('Building the model…');await K.apply({geoHistory:JSON.stringify(next),water:0});await K.ready();refresh();W.say('The ground is in the model. It stays the youngest event in the geology builder.')});
W.click('ldRemove',async()=>{const c=K.model(),next=list(c).filter(a=>a.type!=='terrain');await K.apply({geoHistory:next.length?JSON.stringify(next):''});await K.ready();own=null;refresh();W.say('The ground was removed.')});
W.click('ldCsv',()=>{const q=shape,{c}=q,rows=[['inline','crossline','x_m','y_m','ground_below_datum_m','weathering_m','elevation_static_ms','weathering_static_ms']];for(let j=0;j<c.ny;j++)for(let i=0;i<c.nx;i++){const g=geom(c,i,j,0),z=q.m.ground(i*c.dx,j*c.dy),s=q.p.thick?q.m.soil(i*c.dx,j*c.dy):0;rows.push([g.il,g.xl,g.mx.toFixed(2),g.my.toFixed(2),z.toFixed(2),s.toFixed(2),q.lift(z).toFixed(3),q.weather(s).toFixed(3)])}K.csv('statics.csv',rows)});
document.addEventListener('seismodel-generated',()=>{if(W.box.open)refresh()});
return {open:W.open,get shape(){return shape},event};
})();
window.studioLand=studioLand;
