/* Units on screen and the map coordinate system of the project. Calculations stay in metres. */
const studioMapping=(()=>{
'use strict';
const K=studioKit,F=K.field,FEET=K.FEET;let state={unit:'m',crs:''};
const zoneOf=c=>{const m=/^EPSG:32([67])(\d\d)$/.exec(c);return m&&Number(m[2])>=1&&Number(m[2])<=60?{zone:Number(m[2]),south:m[1]==='7'}:null};
const clean=v=>{v=String(v||'').trim().toUpperCase().replace(/^EPSG[\s:]*/,'');if(!v)return '';if(!/^\d{4,6}$/.test(v))throw Error('Enter an EPSG code, for example EPSG:32631.');return 'EPSG:'+v};
const W=K.dialog({id:'mappingWindow',title:'Map and units',
 side:F.head('Units')+F.grid(F.choice('maUnit','Lengths on screen',[['m','Metres'],['ft','Feet']],{wide:true}))+'<p>Sections, maps and reports follow this choice. In feet, a second box beside each length field takes feet.</p>'+
 F.head('Coordinate system')+F.grid(F.text('maCrs','EPSG code','',{wide:true,max:16}))+F.note('maNote')+
 F.head('Place the survey')+F.grid(F.number('maLon','Longitude (°)','',{min:-180,max:180}),F.number('maLat','Latitude (°)','',{min:-80,max:84}),F.number('maAz','Azimuth of inlines (°)',0,{min:-360,max:360,wide:true,hint:'Clockwise from north'}))+F.button('maPlace','Place the first corner here',{hint:'Uses the UTM zone of this position'}),
 main:'<div class="skPair">'+F.plot('maMap','Survey on the map with wells')+'<div id="maTable"></div><div id="maWells" class="skBoth"></div></div>',
 foot:F.button('maCsv','Save corners')+F.button('maGeo','Save GeoJSON',{hint:'Survey outline and wells in longitude and latitude, for GIS and web maps'})});
const survey=()=>D?.c||config(true),crs=()=>{const c=D?.c;return c?.regional?regionalCrs(c.regional.zone,c.regional.south):state.crs},lonLat=(x,y)=>{const z=zoneOf(crs());return z?regionalLonLat(x,y,z.zone,z.south):null};
const corners=c=>[['First inline, first crossline',0,0],['First inline, last crossline',c.nx-1,0],['Last inline, last crossline',c.nx-1,c.ny-1],['Last inline, first crossline',0,c.ny-1]].filter((q,i)=>c.ny>1||i<2).map(([name,i,j])=>{const g=geom(c,i,j,0);return {name,x:g.mx,y:g.my,il:g.il,xl:g.xl,ll:lonLat(g.mx,g.my)}});
const len=(v,d=0)=>(state.unit==='ft'?v*FEET:v).toLocaleString('en-US',{maximumFractionDigits:d}),name=()=>state.unit;
function changed(edited=true){if(edited)window.studioProjects?.changed();document.dispatchEvent(new Event('studio-units'));if(D){draw();model()}if(W.box.open)paint()}
function change(patch){state={...state,...patch};changed()}
function paint(){
 K.set('maUnit',state.unit);K.set('maCrs',crs());$('maCrs').disabled=!!D?.c.regional;const z=zoneOf(crs());$('maNote').textContent=!crs()?'No system chosen. Coordinates are plain metres. UTM zones are EPSG:32601–32660 north and 32701–32760 south.':z?'WGS 84 / UTM zone '+z.zone+(z.south?' south':' north')+'. Written to SEG-Y headers, reports and GeoJSON.':crs()+' is written to SEG-Y headers and reports. Longitude and latitude are available for WGS 84 / UTM only.';
 const c=survey(),list=corners(c),deg=v=>v.toFixed(6);K.table($('maTable'),['Corner','X ('+name()+')','Y ('+name()+')',...(z?['Longitude','Latitude']:[])],list.map(q=>[q.name,len(q.x,1),len(q.y,1),...(z?q.ll.map(deg):[])]));
 const wells=studioWells.list;if(wells.length)K.table($('maWells'),['Well','X ('+name()+')','Y ('+name()+')','Reference ('+name()+')',...(z?['Longitude','Latitude']:[])],wells.map(w=>[w.name,len(w.x,1),len(w.y,1),len(w.kb,1),...(z?lonLat(w.x,w.y).map(deg):[])]));else $('maWells').textContent='No wells yet.';W.redraw();
}
W.hooks.draw=()=>{
 const c=survey(),q=corners(c),w=studioWells.list,xs=[...q.map(p=>p.x),...w.map(p=>p.x)],ys=[...q.map(p=>p.y),...w.map(p=>p.y)],cv=$('maMap'),W0=Math.max(1,cv.clientWidth-74),H0=Math.max(1,cv.clientHeight-62),mx=(Math.min(...xs)+Math.max(...xs))/2,my=(Math.min(...ys)+Math.max(...ys))/2,k=1.12*Math.max((Math.max(...xs)-Math.min(...xs))/W0,(Math.max(...ys)-Math.min(...ys))/H0,1e-3)/1000;
 const f=K.plot(cv,'Survey on the map',{x:[mx/1000-k*W0/2,mx/1000+k*W0/2],y:[my/1000+k*H0/2,my/1000-k*H0/2],xlabel:'X (km)',ylabel:'Y (km)'});f.inside(g=>{g.fillStyle='rgba(30,150,120,.16)';g.strokeStyle=K.css('--accent');g.lineWidth=2;g.beginPath();q.forEach((p,i)=>g[i?'lineTo':'moveTo'](f.X(p.x/1000),f.Y(p.y/1000)));if(q.length>2)g.closePath();g.fill();g.stroke();for(const p of w){g.fillStyle='#d9660b';g.beginPath();g.arc(f.X(p.x/1000),f.Y(p.y/1000),4.5,0,7);g.fill();K.tag(g,p.name,f.X(p.x/1000)+8,f.Y(p.y/1000)+4)}});f.axes();
};
W.hooks.change=e=>{try{if(e.target.id==='maUnit')change({unit:$('maUnit').value==='ft'?'ft':'m'});if(e.target.id==='maCrs'){change({crs:clean($('maCrs').value)});W.say('')}}catch(x){W.say(x.message,true)}};
W.click('maPlace',async()=>{
 if(D?.c.regional)throw Error('The regional model already has its place on the map.');const lon=K.read('maLon'),lat=K.read('maLat'),zone=Math.min(60,1+Math.floor((lon+180)/6)),[x,y]=regionalUtm(lon,lat,zone);state={...state,crs:regionalCrs(zone,lat<0)};
 for(const [id,v] of [['x0',Math.round(x*100)/100],['y0',Math.round(y*100)/100],['az',K.read('maAz')]]){$(id).value=v;setupChanged($(id))}changed();W.say('Placed in '+state.crs+'. The model is updated.');
});
W.click('maCsv',()=>K.csv('survey-corners.csv',[['corner','x_m','y_m','inline','crossline','longitude','latitude','crs'],...corners(survey()).map(q=>[q.name,q.x.toFixed(2),q.y.toFixed(2),q.il,q.xl,q.ll?.[0].toFixed(7)??'',q.ll?.[1].toFixed(7)??'',crs()])]));
W.click('maGeo',()=>{if(!zoneOf(crs()))throw Error('GeoJSON needs longitude and latitude. Choose a WGS 84 / UTM zone first.');const q=corners(survey()).map(p=>p.ll),line=q.length<3;download('survey.geojson',[JSON.stringify({type:'FeatureCollection',features:[{type:'Feature',properties:{name:'Survey',crs:crs()},geometry:line?{type:'LineString',coordinates:q}:{type:'Polygon',coordinates:[[...q,q[0]]]}},...studioWells.list.map(w=>({type:'Feature',properties:{name:w.name},geometry:{type:'Point',coordinates:lonLat(w.x,w.y)}}))]},null,1)],'application/geo+json')});
W.hooks.open=paint;document.addEventListener('seismodel-generated',()=>{if(W.box.open)paint()});document.addEventListener('studio-wells',()=>{if(W.box.open)paint()});
/* In feet, a small box beside a length field takes and shows feet. */
const near=document.createElement('div');near.id='feetField';near.setAttribute('popover','manual');near.innerHTML='=<input type="number" step="any" aria-label="Length in feet">ft';const feet=near.querySelector('input');let target=null;for(const t of ['input','change','keydown','click'])near.addEventListener(t,e=>e.stopPropagation());
const isLength=n=>n?.localName==='input'&&n.type==='number'&&n!==feet&&/\(m\)|\(m,|, m\b/.test((n.labels?.[0]?.textContent||n.getAttribute('aria-label')||'').slice(0,90)),fill=()=>{if(target)feet.value=target.value===''?'':+(target.value*FEET).toFixed(2)};
const hide=()=>{target=null;if(near.isConnected&&near.matches(':popover-open'))near.hidePopover();near.remove()};
document.addEventListener('focusin',e=>{const n=e.target;if(n===feet)return;if(state.unit!=='ft'||!isLength(n))return hide();hide();target=n;(n.closest('dialog[open]')||document.body).append(near);near.showPopover();fill();const r=n.getBoundingClientRect();near.style.left=Math.max(4,Math.min(innerWidth-160,r.left))+'px';near.style.top=(r.bottom+38<innerHeight?r.bottom+4:r.top-38)+'px'},true);
document.addEventListener('input',e=>{if(e.target===target)fill()},true);feet.onchange=()=>{if(!target||feet.value==='')return;target.value=+(feet.value/FEET).toFixed(3);setupChanged(target)};document.addEventListener('pointerdown',e=>{if(target&&e.target!==target&&!near.contains(e.target))hide()},true);
K.report.push({id:'map',name:'Survey and map',make(p){const c=survey();p.heading('Survey and map').table([['Coordinate system',crs()||'Not set'],['Survey',c.nx+' × '+c.ny+' traces, '+len(c.dx,1)+' × '+len(c.dy,1)+' '+name()+' apart'],['Azimuth of inlines',c.az+'° from north']],null,[1,2]);p.table(corners(c).map(q=>[q.name,len(q.x,1),len(q.y,1),q.ll?q.ll[0].toFixed(6):'',q.ll?q.ll[1].toFixed(6):'']),['Corner','X ('+name()+')','Y ('+name()+')','Longitude','Latitude'],[2,1,1,1,1])}});
return {
 open:W.open,change,len,get name(){return state.unit},get feet(){return state.unit==='ft'},get crs(){return crs()},lonLat,corners,
 // Tick labels of a plot in feet.
 ticks(list,label){const [k,text]=K.unit(label||'',true);return [k===1?list:list.map(t=>({...t,label:t.label!==''&&Number.isFinite(Number(t.label))?String(+(Number(t.label)*k).toFixed(/kft/.test(text)?1:0)):t.label})),text]},
 record:()=>state.unit==='m'&&!state.crs?undefined:{...state},
 validate(o){if(o===undefined||o===null)return {unit:'m',crs:''};if(typeof o!=='object'||!['m','ft'].includes(o.unit)||typeof o.crs!=='string')throw Error('Invalid map settings in this project.');return {unit:o.unit,crs:clean(o.crs)}},
 restore(o){const same=o.unit===state.unit&&o.crs===state.crs;state=o;if(!same)changed(false)}
};
})();
window.studioMapping=studioMapping;
