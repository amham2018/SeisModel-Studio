/* Outcrop to seismic: one piece of the earth as rock, and as the migrated image of four wavelets. */
const studioOutcrop=window.studioOutcrop=(()=>{
'use strict';
const K=studioKit,F=K.field,O=outcrop,look=studioLook(()=>W.redraw(),{name:'Palette'}),m=v=>Math.round(v).toLocaleString('en-US')+' m',small=v=>v<10?v.toFixed(1)+' m':m(v);
let res=null,of=null,mine='',runs=0,going=false;
const W=K.dialog({id:'outcropWindow',title:'Outcrop to seismic',
 side:F.head('Piece of the earth')+F.grid(F.number('ocAt','Middle (m)','',{min:0}),F.number('ocWide','Width (m)','',{min:50}),F.number('ocTop','From depth (m)',0,{min:0}),F.number('ocBase','To depth (m)','',{min:20}))+
  F.head('Seismic')+F.grid(F.text('ocHz','Peak frequencies (Hz)','15, 30, 60, 120',{wide:true}),F.number('ocDip','Steepest dip imaged (°)',45,{min:5,max:85,wide:true,hint:'Short offsets or a short line image gentle dips only, and edges become wider'}))+F.button('ocGo','Show it as seismic',{main:true})+F.button('ocStop','Stop')+
  F.head('Use it')+F.grid(F.choice('ocPick','Frequency',[['','–']],{wide:true}))+F.button('ocUse','Generate the model with it')+F.note('ocNote'),
 main:'<div id="ocNone"><p>A geologist sees beds of centimetres. Seismic sees tens of metres.</p><p>This shows one piece of the earth as rock and as a perfect migrated image at four frequencies, so you know what a survey could show at best.</p></div><div class="skPair" id="ocPics" hidden style="grid-template-columns:repeat(3,1fr);grid-template-rows:repeat(2,1fr)">'+F.plot('ocA','Rock')+[0,1,2,3].map(i=>F.plot('ocS'+i,'Seismic '+(i+1))).join('')+'<div style="overflow:auto;min-height:0"><div id="ocTable"></div><p id="ocWords" class="skNote"></p></div></div>',
 foot:F.button('ocCsv','Save the table')});
const model=()=>D&&!D.c.regional?D.c:null,deep=c=>c.importGrid?(c.importGrid.nz-1)*c.importGrid.dz:c.maxDepth;
function load(){const c=model();if(!c)throw Error('Generate a model first.');const L=(c.nx-1)*c.dx,H=deep(c),key=[c.nx,c.dx,H,c.importGrid?.name].join();if(key!==mine){mine=key;const tall=Math.min(H,Math.max(.4*H,Math.min(1000,.7*H))),top=Math.max(0,.42*H-tall/2),r=v=>v>500?Math.round(v/10)*10:Math.round(v);$('ocAt').value=r(L/2);$('ocWide').value=r(Math.min(L,1.7*tall));$('ocTop').value=r(top);$('ocBase').value=Math.min(Math.floor(H),r(top+tall))}return {c,L,H}}
function read(){const {c,L,H}=load(),wide=Math.min(L,K.read('ocWide')),from=K.clip(K.read('ocAt')-wide/2,0,L-wide),top=K.read('ocTop'),base=Math.min(H,K.read('ocBase')),hz=$('ocHz').value.split(/[\s,;]+/).filter(Boolean).map(Number);if(!(base-top>=20))throw Error('The lower depth must be at least 20 m below the upper one.');if(!hz.length||hz.length>4||hz.some(v=>!(v>=2&&v<=5000)))throw Error('Give one to four frequencies between 2 and 5,000 Hz.');return {c,H,wide,from,top,base,hz:hz.sort((a,b)=>a-b),dip:K.read('ocDip')}}
async function go(){
 if(busy||liveDirty)throw Error('Wait until the model is up to date.');const o=read(),now=D,run=++runs,t0=performance.now(),y=o.c.ny>1?Number($('iy').value)||0:0,tall=o.base-o.top;going=true;buttons();
 try{
  const probe=studioEquations.rocks({c:o.c,from:o.from,width:o.wide,depth:o.base,y},12,60,['vp']).vp,first=Math.floor(o.top/o.base*59);let slow=1e9;for(let i=0;i<12;i++)for(let j=first;j<60;j++)slow=Math.min(slow,probe[i*60+j]);
  const high=o.hz.at(-1),nz=Math.round(K.clip(tall/(slow/(10*high)),160,1500))+1,dz=tall/(nz-1);if(dz>slow/(5*high))throw Error('For '+high+' Hz the piece may be at most '+m(1500*slow/(5*high))+' high. Choose a smaller one, or lower frequencies.');
  const nx=Math.round(K.clip(o.wide/Math.max(dz,slow/(8*high)),120,480))+1,dx=o.wide/(nx-1),all=Math.round(o.base/dz)+1,skip=all-nz,vp=new Float32Array(nx*nz),rho=new Float32Array(nx*nz);
  for(let a=0;a<nx;){const n=Math.min(24,nx-a);if(n<2&&a){for(const q of [vp,rho])q.copyWithin(a*nz,(a-1)*nz,a*nz);break}const r=studioEquations.rocks({c:o.c,from:o.from+a*dx,width:(n-1)*dx,depth:o.base,y},n,all,['vp','rho']);for(let i=0;i<n;i++){vp.set(r.vp.subarray(i*all+skip,(i+1)*all),(a+i)*nz);rho.set(r.rho.subarray(i*all+skip,(i+1)*all),(a+i)*nz)}a+=n;W.say('Cutting the rock, '+Math.round(100*a/nx)+' %');await K.rest();if(run!==runs)return null}
  const g={nx,nz,dx,dz,vp,rho},s=O.open(g),beds=O.beds(g),mean=nz/s.level.reduce((t,v)=>t+1/v,0),list=[];
  for(const p of o.hz){W.say('Seismic at '+p+' Hz…');await K.rest();if(run!==runs)return null;list.push({p,a:O.image(s,p,o.dip),...O.limits(beds,mean,p,o.dip)})}
  res={o,nx,nz,dx,dz,vp,beds,mean,list,need:O.needed(beds,mean)};of=now;const z=[o.top,o.base],x=[o.from,o.from+o.wide];for(const q of list)studioStore.keep('seismic','Outcrop at '+q.p+' Hz',{n:nx,rows:nz,x,z,unit:'m'},q.a);
  const old=$('ocPick').value;$('ocPick').replaceChildren(...list.map(q=>new Option(q.p+' Hz',q.p)));$('ocPick').value=list.some(q=>String(q.p)===old)?old:String((list.find(q=>q.share>=.5)||list.at(-1)).p);W.say('Ready in '+K.fmt((performance.now()-t0)/1000,2)+' s.')
 }finally{going=false;buttons()}W.redraw();return res;
}
const axes=()=>({x:[res.o.from,res.o.from+res.o.wide],y:[res.o.base,res.o.top].reverse(),xlabel:'Distance (m)',ylabel:'Depth (m)',L:52,R:12});
// The bar is as high as the thinnest bed and as wide as the smallest body that this frequency shows.
function bar(f,q){const c=f.c,w=Math.max(2,Math.abs(f.X(q.wide)-f.X(0))),h=Math.max(2,Math.abs(f.Y(q.thin)-f.Y(0))),x=f.L+f.W-w-12,y=f.T+f.H-h-12;c.fillStyle='#ffe14d';c.strokeStyle='#14201c';c.lineWidth=1.2;c.fillRect(x,y,w,h);c.strokeRect(x,y,w,h)}
function rock(id){const f=K.plot(id,'Rock, P velocity',axes()),{vp,nx,nz}=res,s=Float32Array.from({length:4000},(_,i)=>vp[Math.floor(i*vp.length/4000)]).sort(),lo=s[40],hi=Math.max(lo+1,s[3960]);K.cells(f,nx,nz,(i,j)=>K.earthy(K.clip((vp[i*nz+nz-1-j]-lo)/(hi-lo),0,1)));f.axes();return f}
function seen(id,q){const f=K.plot(id,q.p+' Hz',axes());K.seismic(f,(i,j)=>q.a[i*res.nz+j],res.nx,res.nz,{level:K.strong(q.a)||1e-6,look});bar(f,q);f.axes();return f}
const words=()=>{const q=res.list.find(v=>v.share>=.5);return !res.beds.length?'This piece has no beds with two sides.':(q?'From '+q.p+' Hz on, at least half of the beds have a top and a base of their own.':'Even '+res.list.at(-1).p+' Hz shows less than half of the beds with a top and a base of their own.')+' Half of them need '+Math.ceil(res.need).toLocaleString('en-US')+' Hz.'};
// A grid holds nothing thinner than its cells.
const grain=()=>{const g=res.o.c.importGrid,q=g&&res.list.filter(v=>v.thin<2*g.dz||v.wide<2*g.dx)[0];return q?' The cells of this model are '+small(g.dx)+' by '+small(g.dz)+', so from '+q.p+' Hz on you see its steps, not finer rock. A finer detail of the earth helps.':''};
function buttons(){$('ocStop').disabled=!going;$('ocGo').disabled=going;$('ocUse').disabled=!res||going;$('ocCsv').disabled=!res}
W.hooks.draw=()=>{const ready=!!res;$('ocNone').hidden=ready;$('ocPics').hidden=!ready;buttons();if(!ready)return;rock('ocA');for(let i=0;i<4;i++){const q=res.list[i];$('ocS'+i).style.visibility=q?'':'hidden';if(q)seen('ocS'+i,q)}
 K.table($('ocTable'),['Peak','Thinnest bed','Narrowest body','Beds shown'],res.list.map(q=>[q.p+' Hz',small(q.thin),small(q.wide),q.share===null?'–':Math.round(100*q.share)+' %']));$('ocWords').textContent=words()+grain()+' The yellow box in each picture is the smallest thing that frequency can show. Mean speed here: '+Math.round(res.mean).toLocaleString('en-US')+' m/s.';$('ocNote').textContent=of!==D?'The model has changed since.':''};
W.click('ocGo',go);W.click('ocStop',()=>{runs++;W.say('Stopped.')});
W.click('ocUse',async()=>{const e=$('freq'),v=K.clip(Number($('ocPick').value),Number(e.min)||1,Number(e.max)||200);e.value=v;for(const t of ['input','change'])e.dispatchEvent(new Event(t,{bubbles:true}));W.close()});
W.click('ocCsv',()=>K.csv('outcrop-to-seismic.csv',[['Peak frequency (Hz)','Wavelength (m)','Thinnest bed (m)','Narrowest body (m)','Beds shown (%)'],...res.list.map(q=>[q.p,q.wave.toFixed(2),q.thin.toFixed(2),q.wide.toFixed(2),q.share===null?'':(100*q.share).toFixed(1)])]));
W.hooks.open=()=>{try{load()}catch(e){W.say(e.message)}W.redraw()};
function sheet(w,h){const cv=document.createElement('canvas');cv.width=w;cv.height=h;const c=cv.getContext('2d'),n=Math.min(3,res.list.length),pics=[K.onPaper(w/2,h/2,rock),...res.list.slice(-3).map(q=>K.onPaper(w/2,h/2,id=>seen(id,q)))];c.fillStyle='#fff';c.fillRect(0,0,w,h);pics.slice(0,n+1).forEach((p,i)=>c.drawImage(p,(i%2)*w/2,Math.floor(i/2)*h/2,w/2,h/2));return cv}
async function make(q={}){load();if(q.hz)$('ocHz').value=q.hz.join(', ');if(q.at!==undefined)$('ocAt').value=q.at;if(q.wide)$('ocWide').value=q.wide;if(q.top!==undefined)$('ocTop').value=q.top;if(q.base)$('ocBase').value=q.base;if(q.dip)$('ocDip').value=q.dip;W.open();if(!await go())return null;return {text:words()+grain(),list:res.list.map(({a,...r})=>r),need:res.need,mean:res.mean,picture:(w=820,h=560)=>sheet(w,h)}}
K.report.push({id:'outcrop',name:'Outcrop to seismic',when:()=>!!res&&of===D,make(p,add,picture){p.heading('Outcrop to seismic').text(words()+grain()+' '+res.list.map(q=>q.p+' Hz: beds from '+small(q.thin)+', bodies from '+small(q.wide)).join('; ')+'.');picture(sheet(1200,800),'The rock and its migrated image at three frequencies')}});
return {open:W.open,box:W.box,make,go,get working(){return going},get result(){return res},get made(){return res?of:null}};
})();
