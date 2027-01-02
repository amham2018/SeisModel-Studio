/* Find the oil: the seismic of a hidden basin, a budget and five wells. */
const studioProspect=(()=>{
'use strict';
const K=studioKit,F=K.field,P=basinProspect,N=earthModels.rocks,R=P.R,start=250,link='https://amham2018.github.io/SeisModel-Studio/online.html?find=';
const today=()=>{const d=new Date();return d.getFullYear()*1e4+(d.getMonth()+1)*100+d.getDate()},money=v=>(v<0?'−':'')+'$'+Math.round(Math.abs(v)).toLocaleString('en-US')+' M';
const extras=[['sharp','Sharper seismic','Twice the frequency and less noise'],['fluid','Fluid section','Strong where a rock holds gas or oil'],['heat','Heat study','Where the source rock has given oil or gas']];
let q=null,sound={},wells=[],had=new Set(),have=start,bought=new Set(),view='stack',open_=false,job=0,plot=null,shown=-1;
const W=K.dialog({id:'prospectWindow',title:'Find the oil',
 side:'<div id="psBooks" class="psBooks"></div><p id="psTale" class="psTale" role="status"></p>'+F.head('Before you drill')+'<div class="psBuy">'+extras.map(([k,n,t])=>'<button type="button" id="ps_'+k+'"><b>'+n+'</b><span>'+t+'</span><em>$'+P.rules[k]+' M</em></button>').join('')+'</div>'+F.head('Wells')+'<div id="psWells"></div>'+F.button('psAnswer','Show the answer')+F.head('Basin')+F.grid(F.number('psNumber','Number',today(),{min:1,max:99999999,step:1}))+F.button('psToday','Basin of the day')+F.button('psOther','Another basin')+'<div class="skHint">A number always gives the same basin, so you can compare with others.</div>',
 view:'<div class="skTabs" role="group" aria-label="Section" id="psViews"><button type="button" data-kind="stack">Seismic</button><button type="button" data-kind="fluid">Fluid section</button><button type="button" data-kind="rock">The answer</button></div>',
 main:'<div class="psStage">'+F.plot('psMap','Seismic of the hidden basin','tabindex="0"')+'<div id="psGhost" hidden><span></span></div></div><div class="psLogs">'+F.plot('psLogs','What the wells found')+'</div>',
 foot:F.button('psCopy','Copy my result')+F.button('psPicture','Save the picture')+F.button('psUse','Take this basin as my earth')});
const tones=()=>N.map((_,r)=>{const v=studioEarthLibrary.color(r).map(v=>Math.round(255*v));return v[0]+v[1]+v[2]<110?v.map(a=>a+40):v}),ended=()=>open_||wells.length>=P.rules.wells||q&&have<P.cost(400);
const earned=()=>wells.reduce((a,w)=>a+w.income-w.cost,0)-[...bought].reduce((a,k)=>a+P.rules[k],0),share=()=>Math.max(0,Math.round(100*earned()/q.best.money));
function levels(){const sharp=bought.has('sharp');return {hz:sharp?44:22,noise:sharp?.12:.4}}
function hear(kind){const key=kind+levels().hz;if(!sound[key])sound[key]=P.seismic(q,{...levels(),kind,seed:kind==='fluid'?2:1});return sound[key]}
async function begin(number){
 const me=++job;q=null;sound={};wells=[];had=new Set();have=start;bought=new Set();view='stack';open_=false;shown=-1;number=Math.max(1,Math.floor(number)||1);$('psNumber').value=number;books();W.redraw();
 const it=await K.slices(P.make(number),{alive:()=>me===job&&W.box.open,tell:v=>W.say('Forty-five million years go by, '+Math.round(100*v)+' %')});if(me!==job)return;q=it;W.say('');tale('Somewhere below this sea there is oil. Look for places where beds rise and end against salt, or arch over. Point at the section and click to drill down to that depth.');books();W.redraw();
}
const tale=t=>{$('psTale').textContent=t};
function books(){
 $('psBooks').innerHTML='<div><b>'+money(have)+'</b><span>to spend</span></div><div><b>'+(P.rules.wells-wells.length)+'</b><span>wells left</span></div><div><b>'+(q&&ended()?share()+' %':money(q?earned():0))+'</b><span>'+(q&&ended()?'of the best':'earned')+'</span></div>';
 for(const [k] of extras){const b=$('ps_'+k);b.disabled=!q||ended()||bought.has(k)||have<P.rules[k]+P.cost(400);b.classList.toggle('psHas',bought.has(k));b.querySelector('em').textContent=bought.has(k)?'Yours':'$'+P.rules[k]+' M'}
 for(const b of $('psViews').children){const k=b.dataset.kind;b.hidden=k==='fluid'&&!bought.has('fluid')&&!open_||k==='rock'&&!open_;b.setAttribute('aria-selected',String(k===view))}
 $('psAnswer').disabled=!q||open_;for(const i of ['psCopy','psPicture'])$(i).disabled=!q||!wells.length&&!open_;$('psUse').disabled=!q||!open_;
 K.table($('psWells'),['','Depth','Cost','Found','Worth'],wells.map((w,i)=>[i+1,(w.depth/1000).toFixed(1)+' km',money(w.cost),w.list.length?Math.round(w.list.reduce((a,f)=>a+f.net,0))+' m':'dry',money(w.income)]));$('psWells').hidden=!wells.length;
}
// What the well tells, in the words of a geologist.
function words(w){
 const news=w.list.filter(f=>!f.known),old=w.list.length-news.length;if(news.length){const net=news.reduce((a,f)=>a+f.net,0),gas=news.reduce((a,f)=>a+f.gas,0);return (gas>.7*net?'Gas':gas>.2*net?'Oil and gas':'Oil')+'. '+Math.round(net)+' m in '+(news.length>1?news.length+' pools':'one pool')+', worth '+money(w.income)+(w.income>w.cost?'.':'. That does not pay for the well.')}
 if(old)return 'The same pool again. Nothing new to produce.';if(w.sand<w.end*.001+12)return w.salt?'Dry. The well went into salt and met hardly any sand.':'Dry. Hardly any sand here, so there is nothing that could hold oil.';
 return w.way?'Dry. '+Math.round(w.sand)+' m of sand, all with water. Traces of oil show that it passed through and climbed on. Follow the beds upward.':'Dry. '+Math.round(w.sand)+' m of sand, all with water, and no trace of oil. None came this way.';
}
function place(e){if(!q||!plot||ended())return null;const r=$('psMap').getBoundingClientRect(),f=plot,x=(e.clientX-r.left-f.L)/f.W,y=(e.clientY-r.top-f.T)/f.H;if(x<0||x>1||y<0||y>1)return null;const i=Math.min(q.g.nx-1,Math.floor(x*q.g.nx)),end=Math.min(q.g.nz-1,Math.floor(y*q.g.nz));return end>q.sea[i]+4?{i,end,x,y,cost:P.cost((end-q.water)*q.g.dz)}:null}
function ghost(e){const p=e&&place(e),n=$('psGhost');n.hidden=!p;if(!p)return;const f=plot;n.style.left=f.L+p.x*f.W+'px';n.style.top=f.T+(q.water*q.g.dz/(q.g.nz*q.g.dz))*f.H+'px';n.style.height=(p.y-q.water/q.g.nz)*f.H+'px';const t=n.firstChild,dear=p.cost>have;t.textContent=((p.end-q.water)*q.g.dz/1000).toFixed(1)+' km, '+money(p.cost)+(dear?', too expensive':'');t.className=dear?'psDear':'';t.style.transform=p.x>.8?'translateX(calc(-100% - 12px))':''}
function drill(i,end){
 if(!q||ended())return;const w=P.drill(q,i,end,had);if(w.cost>have)throw Error('This well costs '+money(w.cost)+'. You have '+money(have)+'.');
 w.list.forEach(f=>had.add(f.p));wells.push(w);have+=w.income-w.cost;shown=wells.length-1;tale(words(w)+(ended()?' That was the last well. '+verdict():''));ghost(null);if(ended())answer(true);books();W.redraw();
}
function verdict(){const n=q.best.wells.length;return 'You earned '+money(earned())+'. The best '+(n>1?n+' wells':'well')+' would have earned '+money(q.best.money)+'.'}
function answer(quiet){open_=true;view='rock';if(!quiet)tale(verdict());books();W.redraw()}
/* Pictures */
const swell=(k,j)=>{for(const s of [0,1,-1,2,-2])if(j+s>=0&&j+s<q.g.nz&&q.full[k+s])return q.full[k+s];return 0};
function map(cv='psMap'){
 const g=q.g,L=(g.nx-1)*g.dx/1000,H=g.nz*g.dz/1000,z0=q.water*g.dz/1000,rock=view==='rock',f=K.plot(cv,rock?'Basin '+q.number+': rocks, oil and gas':(view==='fluid'?'Fluid section':'Seismic')+' of basin '+q.number+' at '+levels().hz+' Hz',{x:[0,L],y:[0,H],xlabel:'Distance from land (km)',ylabel:'Depth (km)',R:14,L:54});
 if(rock){const t=tones(),pale=t.map((v,i)=>i===R.Water||i===R.Salt?v:v.map(a=>Math.round(a*.6+.4*(K.paper?238:112)))),road=K.paper?[25,28,30]:[250,246,232];K.cells(f,g.nx,g.nz,(i,j)=>{const z=g.nz-1-j,k=i*g.nz+z,v=swell(k,z);return v===2?[226,38,24]:v===1?[18,150,62]:q.way[k]?road:pale[g.rocks[k]]},true)}
 else{const a=hear(view);K.seismic(f,(i,j)=>a[i*g.nz+j],g.nx,g.nz,{level:K.strong(a)*(view==='fluid'?.9:.75)})}
 f.inside(c=>{
  if(bought.has('heat')||open_){const s=P.source(q);c.lineWidth=5;c.lineCap='round';for(let i=1;i<s.length;i++){const v=s[i].ro;c.strokeStyle=v<.55?'#93a0a8':v<1.35?'#1d9a48':v<2?'#e0701f':'#7a3540';c.beginPath();c.moveTo(f.X(s[i-1].u*L),f.Y(s[i-1].z/1000));c.lineTo(f.X(s[i].u*L),f.Y(s[i].z/1000));c.stroke()}}
  const pin=(w,n,colour,dash)=>{const x=f.X((w.i+.5)/g.nx*L),y=f.Y((w.end+1)*g.dz/1000),y0=f.Y(z0);c.strokeStyle=K.paper||!rock&&!K.paper?'#fff':'#000';c.lineWidth=5;c.beginPath();c.moveTo(x,y0-6);c.lineTo(x,y);c.stroke();c.strokeStyle=colour;c.lineWidth=2.4;c.setLineDash(dash);c.beginPath();c.moveTo(x,y0-6);c.lineTo(x,y);c.stroke();c.setLineDash([]);
   if(!dash.length){for(let j=q.sea[w.i];j<=w.end;j++){const v=q.full[w.i*g.nz+j];if(!v)continue;c.fillStyle=v===2?'#e22618':'#12963e';c.fillRect(x-5,f.Y(j*g.dz/1000)-1.5,10,Math.max(4,f.H*g.dz/1000/H+1.5))}c.fillStyle='#17211b';c.beginPath();c.arc(x,y0-15,9,0,7);c.fill();c.fillStyle='#fff';c.font='600 10.5px '+K.css('--font');c.textAlign='center';c.fillText(n,x,y0-11);c.textAlign='left'}};
  if(open_)q.best.wells.forEach(w=>pin(w,'','#e9a94b',[7,5]));wells.forEach((w,i)=>pin(w,i+1,'#17211b',[]));
 });f.axes();const heat=bought.has('heat')||open_?[['Source: too cool','#93a0a8'],['oil','#1d9a48'],['gas','#e0701f'],['burnt out','#7a3540']]:[];
 K.names(f,rock?[['Oil','#12963e'],['Gas','#e22618'],['Way up','rgb('+(K.paper?'25,28,30':'250,246,232')+')'],['Salt','rgb('+tones()[R.Salt]+')'],['Best wells','#e9a94b'],...heat]:heat);return f;
}
function logs(cv='psLogs'){
 const g=q.g,H=(g.nz-q.water)*g.dz/1000,n=P.rules.wells,f=K.plot(cv,wells.length?'What the wells found':'',{x:[0,n],y:[0,H],ylabel:'Below the sea (km)',R:14,L:54,B:12}),t=tones(),c=f.c;if(!wells.length){K.message(f,'The rocks of your wells appear here.');return}
 const wide=f.W/n;f.inside(()=>{wells.forEach((w,a)=>{const x=f.L+a*wide+8,bar=Math.min(54,wide*.34),row=f.H/(g.nz-q.water);for(let j=q.sea[w.i];j<=w.end;j++){const k=w.i*g.nz+j,v=q.full[k];c.fillStyle=v===2?'#e22618':v?'#12963e':'rgb('+t[g.rocks[k]]+')';c.fillRect(x,f.T+(j-q.water)*row,bar,row+.7);if(v){c.fillRect(x+bar+3,f.T+(j-q.water)*row-1,6,row+2)}}
  c.fillStyle=K.css('--text');c.font='600 11px '+K.css('--font');c.fillText('Well '+(a+1),x+bar+14,f.T+16);c.font='11px '+K.css('--font');c.fillStyle=K.css('--muted');const l=w.list.length?w.list.slice(0,4).map(v=>(v.gas>.5*v.net?'Gas ':'Oil ')+Math.round(v.net)+' m at '+((v.top-q.water)*g.dz/1000).toFixed(1)+' km'):['Dry',Math.round(w.sand)+' m of wet sand',w.way?'Traces of oil':'No trace of oil'];l.forEach((s,k)=>c.fillText(s,x+bar+14,f.T+33+16*k,wide-bar-26))})});f.axes();c.clearRect(f.L-12,f.T+f.H+1,f.W+30,30);
}
W.hooks.draw=()=>{if(!q){for(const i of ['psMap','psLogs'])K.message(K.plot(i,'',{x:[0,1],y:[1,0]}),i==='psMap'?'A basin grows…':'');plot=null;return}plot=map();logs()};
$('psMap').addEventListener('pointermove',ghost);$('psMap').addEventListener('pointerleave',()=>ghost(null));$('psMap').addEventListener('click',e=>{const p=place(e);if(p)W.guard(async()=>drill(p.i,p.end))()});
for(const [k,name] of extras)W.click('ps_'+k,()=>{if(bought.has(k)||have<P.rules[k])return;bought.add(k);have-=P.rules[k];if(k==='fluid')view='fluid';tale({sharp:'New data: thinner beds and less noise.',fluid:'This section is quiet over rock with water. Gas and oil stand out, and so do some other changes of rock.',heat:'The line near the bottom is the source rock. Where it is green it gave oil, orange gas, grey nothing yet. Oil climbs from there, along the sands.'}[k]);books();W.redraw()});
for(const b of $('psViews').children)b.onclick=()=>{view=b.dataset.kind;books();W.redraw()};
W.click('psAnswer',()=>answer());W.click('psToday',()=>begin(today()));W.click('psOther',()=>begin(1+Math.floor(Math.random()*9999999)));W.hooks.change=e=>{if(e.target.id==='psNumber')W.guard(begin)(Number(e.target.value))};
const score=()=>'Find the oil, basin '+q.number+': '+wells.map(w=>w.income>w.cost?'🟢':w.income?'🟡':'⚫').join('')+' '+money(earned())+', '+share()+' % of the best. '+link+q.number;
W.click('psCopy',async()=>{await navigator.clipboard.writeText(score());W.say('Copied. Paste it anywhere.')});
W.click('psPicture',()=>{const cv=K.onPaper(1200,640,c=>map(c));cv.toBlob(b=>download('basin_'+q.number+'.png',[b],'image/png'))});
W.click('psUse',async()=>{if(busy)throw Error('Wait until the present calculation is ready, or press Stop.');const g=q.earth,out={...g,name:'Basin '+q.number,units:'m/s',size:g.values.byteLength};delete out.layers;if(crypto.subtle)out.sha256=[...new Uint8Array(await crypto.subtle.digest('SHA-256',out.values))].map(b=>b.toString(16).padStart(2,'0')).join('');if(!$('chooseInspired').disabled&&$('chooseInspired').getAttribute('aria-pressed')==='false')$('chooseInspired').click();studioUseGrid(out);await K.rest();W.close();await K.ready()});
W.hooks.open=()=>{if(!q)W.guard(begin)(Number($('psNumber').value)||today())};
K.report.push({id:'prospect',name:'Find the oil',when:()=>!!q&&open_,make(p,add,picture){p.heading('Find the oil, basin '+q.number).text(verdict());picture(K.onPaper(1200,640,c=>map(c)),'The basin, its oil and gas, the wells, and the best wells (dashed)')}});
async function arrive(){const v=new URLSearchParams(location.search).get('find'),n=v==='today'?today():Number(v||NaN);if(!Number.isFinite(n)||n<1)return;$('psNumber').value=n;W.open()}
return {arrive,open:W.open,box:W.box,begin,drill,answer,score,get game(){return q},get wells(){return wells},get have(){return have}};
})();
window.studioProspect=studioProspect;
