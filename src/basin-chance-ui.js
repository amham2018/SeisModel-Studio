/* The chance of oil or gas: many cases of one basin, where they agree, how much is in traps, and what decides it. */
const basinChance=(()=>{
'use strict';
const K=studioKit,F=K.field,C=basinCharge,B=earthModels.basin,R=earthModels.rocks;
const ranges=[['flow','chFlow','Heat flow, ± %',15],['toc','chToc','Organic carbon, ± %',35],['thick','chThick','Source thickness, ± %',35],['seal','chSeal','Seal strength, ± %',50],['at','chAt','Source age, ± %',40]];
const side=F.head('What is not known')+F.grid(ranges.map(([,id,text,v])=>F.number(id,text,v,{min:0,max:90})).join(''))+F.grid(F.number('chSource','A source rock is there (%)',80,{min:1,max:100}))+F.tick('chSands','The sands may lie elsewhere',true)+F.head('Cases')+F.grid(F.number('chCases','How many',60,{min:10,max:500})+F.number('chNet','A find is a column of (m)',15,{min:1,max:500}))+F.button('chRun','Calculate the chances',{main:true})+F.note('chNote')+'<div class="skHint">The best guesses are those of the Oil and gas tab. The layers and the salt stay as they are.</div>';
const main=F.plot('chMap','Chance of oil or gas')+'<div class="btHalf">'+F.plot('chCurve','Volume in traps')+F.plot('chWhat','What decides')+'</div>';
return Object.assign(({W,run,base,tones})=>{
 let q=null,owner=null,job=0,busy=false,well=.7,spread={};
 const read=()=>Object.fromEntries(ranges.map(([k,id])=>[k,K.read(id)/100])),alone=()=>run()===owner&&q?.cases;
 async function go(){
  if(busy){job++;return}const b=run();if(!b)throw Error('Grow a basin first.');const me=++job,o={cases:Math.round(K.read('chCases')),spread:read(),sands:$('chSands').checked,source:K.read('chSource')/100};spread=o.spread;busy=true;q=null;owner=b;$('chRun').textContent='Stop';
  try{const it=C.chances(b,base(),{...o,each:v=>{const first=!q;q=v;if(first)well=richest()}});let seen=0;await K.slices(it,{alive:()=>me===job&&run()===b&&W.box.open,tell:v=>{W.say('Case '+((q?.cases||0)+1)+' of '+o.cases);if(q&&q.cases!==seen&&W.tab==='chance'){seen=q.cases;W.redraw()}}});well=richest()}
  catch(e){if(e)throw e}finally{if(me===job||!q||run()===b){busy=false;$('chRun').textContent='Calculate the chances'}W.say(told());W.redraw()}
 }
 const hits=x=>{const net=K.read('chNet');let n=0;for(const r of q.rows)if(r.best[x]>=net)n++;return n/q.rows.length};
 // The place with the best chance, seen over half a kilometre.
 function richest(){let best=-1,at=0;for(let x=2;x<q.nx-2;x++){const v=hits(x-1)+hits(x)+hits(x+1);if(v>best){best=v;at=x}}return at/(q.nx-1)}
 const sorted=()=>q.rows.map(r=>r.trapped).sort((a,b)=>b-a),big=()=>owner.ny<2?1e-3:1e-6,unit=()=>owner.ny<2?' million m³ per km of coast':' million m³',part=(v,p)=>v[K.clip(Math.round(p*v.length-.5),0,v.length-1)];
 function told(){if(!alone())return '';const v=sorted();return q.cases+' cases. With 90 % chance there is more than '+K.fmt(part(v,.9)*big(),2)+' in traps, with 50 % more than '+K.fmt(part(v,.5)*big(),2)+' and with 10 % more than '+K.fmt(part(v,.1)*big(),2)+unit()+'.'}
 const hot=K.ramp([70,30,110],[190,40,90],[240,120,40],[255,235,90]);
 function map(){
  const b=owner,L=b.o.L,t=tones(),W0=R.indexOf('Water'),grey=K.paper?238:46,bed=map.of===b?map.rock:(map.rock=(()=>{const rock=new Uint8Array(q.nx*q.nz),layer=new Int16Array(rock.length),m=new Float64Array(b.nt+1),row=b.ny>1?Math.round((b.ny-1)/2):0;for(let x=0;x<q.nx;x++)B.fill(b,x/(q.nx-1)*(b.nx-1),row,b.nt-1,q.top,q.dz,q.nz,m,rock.subarray(x*q.nz,(x+1)*q.nz),layer.subarray(x*q.nz,(x+1)*q.nz));for(let i=0;i<rock.length;i++)if(layer[i]===-2)rock[i]=255;map.of=b;return rock})());
  const f=K.plot('chMap','Chance that oil or gas is there, '+q.cases+' cases',{x:[0,L/1000],y:[0,q.nz*q.dz/1000],xlabel:'Distance from the land side (km)',ylabel:'Depth (km)',R:14,L:58}),S=R.indexOf('Salt');
  K.cells(f,q.nx,q.nz,(i,j)=>{const z=q.nz-1-j,k=i*q.nz+z,r=bed[k];if(r===255)return K.paper?[250,250,250]:[24,27,29];let v=0;for(let s=-1;s<=1;s++)if(z+s>=0&&z+s<q.nz)v=Math.max(v,q.oil[k+s]+q.gas[k+s]);const base=t[r].map(a=>Math.round(r===W0||r===S?a*.75+grey*.25:a*.35+grey*.65));if(!v)return base;const p=v/q.rows.length,c=hot(Math.min(1,p*1.6)),m=Math.min(1,.25+p*2.2);return base.map((a,n)=>Math.round(a*(1-m)+c[n]*m))},true);
  const x=Math.round(well*(q.nx-1));f.inside(c=>{const X=f.X(well*L/1000);c.strokeStyle=K.css('--text');c.lineWidth=1.6;c.beginPath();c.moveTo(X,f.T);c.lineTo(X,f.T+f.H);c.stroke();K.tag(c,Math.round(100*hits(x))+' % here',K.clip(X+8,f.L+4,f.L+f.W-90),f.T+16)});f.axes();
  K.names(f,[.05,.2,.4,.6].map(p=>[Math.round(100*p)+' %','rgb('+hot(Math.min(1,p*1.6)).map(Math.round)+')']));
  let n=0,top=0,deep=[0,0];for(let j=0;j<q.nz;j++){const v=q.oil[x*q.nz+j]+q.gas[x*q.nz+j];if(v>deep[0])deep=[v,j]}const good=q.rows.filter(r=>r.best[x]>=K.read('chNet')).map(r=>r.net[x]).sort((a,b)=>a-b);
  $('chNote').textContent='A well at '+K.fmt(well*L/1000,3)+' km finds a column of '+K.read('chNet')+' m or more in '+Math.round(100*hits(x))+' % of the cases'+(good.length?', '+Math.round(good[good.length>>1])+' m of oil and gas in all in the middle case. Most cases agree at a depth of '+K.fmt((deep[1]+.5)*q.dz/1000,2)+' km.':'.')+' Click the section to move the well.';
 }
 function curve(){
  const v=sorted(),n=v.length,k=big(),f=K.plot('chCurve','Volume in traps',{x:[0,Math.max(1e-9,v[0]*k*1.05)],y:[100,0],xlabel:owner.ny<2?'Million m³ per km of coast':'Million m³',ylabel:'Chance of more than this (%)',R:14,L:58});
  f.inside(c=>{c.fillStyle='#d99a2b55';c.strokeStyle='#d99a2b';c.lineWidth=2.4;c.beginPath();c.moveTo(f.X(0),f.Y(100));v.slice().reverse().forEach((a,i)=>c.lineTo(f.X(a*k),f.Y(100*(1-(i+.5)/n))));c.stroke();c.lineTo(f.X(0),f.Y(0));c.fill();c.fillStyle=K.css('--text');c.font='12px '+K.css('--font');for(const p of [.9,.5,.1]){const a=part(v,p)*k,x=f.X(a),y=f.Y(100*p);c.beginPath();c.arc(x,y,4,0,7);c.fill();const s='P'+100*p+': '+K.fmt(a,2),left=x>f.L+f.W-90;c.textAlign=left?'right':'left';c.fillText(s,x+(left?-9:9),y+(p===.9?14:-7))}c.textAlign='left'});f.axes();
 }
 function what(){
  const list=q.rows.length>7?C.matters(q,spread):[],f=K.plot('chWhat','What decides the volume',{x:[0,1],y:[0,1],L:8,R:8,B:8,T:30}),c=f.c;if(!list.length){K.message(f,'More cases are needed.');return}
  const h=Math.min(34,f.H/list.length),mid=f.L+f.W*.68,wide=f.W*.3;c.font='12px '+K.css('--font');list.forEach((m,i)=>{const y=f.T+i*h+h*.2,w=m.r*wide;c.fillStyle=m.rest?'#8a93a0':m.r>0?'#12963e':'#d9560b';c.fillRect(Math.min(mid,mid+w),y,Math.max(1,Math.abs(w)),h*.6);c.fillStyle=K.css('--text');c.fillText(m.name,f.L+2,y+h*.42);c.textAlign='right';c.fillText((m.r<0?'−':'')+Math.abs(m.r).toFixed(2),f.L+f.W-2,y+h*.42);c.textAlign='left'});c.strokeStyle=K.css('--line2');c.beginPath();c.moveTo(mid,f.T);c.lineTo(mid,f.T+h*list.length);c.stroke();K.names(f,[['More gives more','#12963e'],['More gives less','#d9560b']]);
 }
 $('chMap').addEventListener('click',e=>{if(!alone())return;const r=e.target.getBoundingClientRect();well=K.clip((e.clientX-r.left-58)/(r.width-72),0,1);W.redraw()});
 W.click('chRun',go);
 return {go,draw(){if(alone()){map();curve();what();return}for(const id of ['chMap','chCurve','chWhat'])K.message(K.plot(id,'',{x:[0,1],y:[1,0]}),id!=='chMap'?'':busy?'The first case is on its way…':'Press Calculate the chances.')},
  csv(){if(!alone())throw Error('Calculate the chances first.');K.csv('basin-chances.csv',[['case','source_rock',...C.unsure.map(u=>u[0]),'made','in_traps','gas_share','escaped','unit'],...q.rows.map((r,i)=>[i+1,r.none?'no':'yes',...C.unsure.map(u=>r[u[0]].toPrecision(5)),...[r.made,r.trapped].map(v=>(v*big()).toPrecision(5)),r.gasShare.toFixed(4),(r.lost*big()).toPrecision(5),unit().trim()])])},get busy(){return busy},get result(){return alone()?q:null},say:told};
},{side,main});
})();
