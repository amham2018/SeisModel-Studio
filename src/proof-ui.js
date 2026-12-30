/* Proof: every engine against an exact answer, calculated here and now. */
const studioProof=(()=>{
'use strict';
const K=studioKit,F=K.field,P=studioProofs,version='@@SEIS_VERSION@@',done=new Map();let job=0,running=false;
const W=K.dialog({id:'proofWindow',title:'Proof',side:F.button('pfRunAll','Check again',{main:true})+'<p>Each picture is a problem with an exact answer. The program solves it now, on this computer, with the same engines that make your data. The number is the difference between both, as a share of the exact answer.</p><div id="pfTable" class="pfTable"></div>'+'<p>Waves in layers were also compared with SPECFEM2D and Devito. Those results come with the source code.</p>',
 main:'<div class="pfGrid">'+P.list.map(q=>'<figure><canvas id="pf_'+q.id+'" class="skPlot" role="img" aria-label="'+K.tidy(q.name)+'"></canvas><figcaption><b id="pfn_'+q.id+'"></b> '+K.tidy(q.engine)+'. '+K.tidy(q.against)+'. <span id="pft_'+q.id+'"></span></figcaption></figure>').join('')+'</div>',
 foot:F.button('pfCsv','Save the table (CSV)')+F.button('pfSheet','Save the picture')});
const share=v=>v<1e-6?'0 %':(100*v).toFixed(v<.001?3:v<.1?2:1)+' %',good=r=>r.error<=r.limit,open=()=>P.list.filter(q=>!done.get(q.id));
function draw(cv,q){
 const r=done.get(q.id);if(!r){studioFirst.wait(cv,q.name,running?'…':'');return}if(r.none||r.fault){const f=K.plot(cv,q.name,{x:[0,1],y:[1,0]});const words=(r.none||r.fault).split(' '),rows=[''];f.c.font='12px '+K.css('--font');for(const w of words){if(f.c.measureText(rows.at(-1)+w).width>f.W-20)rows.push('');rows[rows.length-1]+=w+' '}f.c.fillStyle=K.css('--muted');f.c.textAlign='center';rows.forEach((t,i)=>f.c.fillText(t,f.L+f.W/2,f.T+f.H/2+(i-rows.length/2)*17));f.c.textAlign='left';return}
 const all=[r.made,r.exact,...(r.more||[]).map(m=>m[1])],[lo,hi]=all.map(a=>K.range(a)).reduce(([a,b],[c,d])=>[Math.min(a,c),Math.max(b,d)],[1/0,-1/0]),d=.09*(hi-lo)||.1,down=r.ylabel==='ms',x0=r.x[0],x1=r.x.at(-1),f=K.plot(cv,q.name,{x:[Math.min(x0,x1),Math.max(x0,x1)],y:down?[lo-d,hi+d]:[hi+d,lo-d],xlabel:r.xlabel,L:54,R:12}),n=r.x.length;
 (r.more||[]).forEach(([,a],i)=>K.curve(f,n,k=>r.x[k],k=>a[k],K.css('--muted'),1.3,i?[2,3]:[]));K.curve(f,n,k=>r.x[k],k=>r.exact[k],K.paper?'#9ec3e6':'#5fa8e6',5);K.curve(f,n,k=>r.x[k],k=>r.made[k],'#d9560b',1.7);f.axes();
 const [a,b]=r.names||['This program','Exact'];K.names(f,[[a,'#d9560b'],[b,'#5fa8e6'],...(r.more||[]).map(m=>[m[0],K.css('--muted')])]);
}
function table(){
 const rows=P.list.map(q=>{const r=done.get(q.id),s=document.createElement('b');s.textContent=!r?'…':r.none?'–':r.fault?'Failed':share(r.error);s.className=!r||r.none?'':r.fault||!good(r)?'skBad':'pfGood';return [q.name,s]});K.table($('pfTable'),['Check','Difference'],rows);
 for(const q of P.list){const r=done.get(q.id),n=$('pfn_'+q.id);$('pft_'+q.id).textContent=r?.note||'';n.textContent=!r?'':r.none?'Not here.':r.fault?'Failed.':share(r.error)+(good(r)?'':', above the limit of '+share(r.limit))+'.';n.className=r&&(r.fault||r.error>r.limit)?'skBad':'pfGood'}
}
function told(){const r=[...done.values()].filter(q=>!q.none),bad=r.filter(q=>q.fault||!good(q)).length;return bad?bad+' of '+r.length+' checks are above their limit.':'All '+r.length+' checks passed. Largest difference: '+share(Math.max(...r.map(q=>q.error)))+'.'}
async function run(){
 if(running)return;running=true;const me=++job;done.clear();$('pfRunAll').disabled=$('pfCsv').disabled=$('pfSheet').disabled=true;W.redraw();
 try{for(const [i,q] of P.list.entries()){W.say(q.name+', '+(i+1)+' of '+P.list.length);await K.rest();await K.rest();if(me!==job||!W.box.open)return;const t=performance.now();let r;try{r=await q.run()}catch(e){r={fault:e.message}}r.seconds=(performance.now()-t)/1000;done.set(q.id,r);table();draw('pf_'+q.id,q)}W.say(told())}
 finally{running=false;$('pfRunAll').disabled=false;$('pfCsv').disabled=$('pfSheet').disabled=!done.size;W.redraw()}
}
const line=q=>{const r=done.get(q.id);return [q.name,q.engine,q.against,r.none?'not run':r.fault?'failed':(100*r.error).toPrecision(3),r.limit?100*r.limit:'',r.seconds.toFixed(2)]};
W.click('pfRunAll',run);W.click('pfCsv',()=>K.csv('seismodel_studio_'+version+'_proof.csv',[['check','engine','against','difference_percent','limit_percent','seconds'],...P.list.filter(q=>done.has(q.id)).map(line)]));
// All pictures on one white sheet.
function sheet(list=P.list.filter(q=>done.has(q.id)&&!done.get(q.id).none),cols=3,w=420,h=250){const s=2,cv=document.createElement('canvas'),rows=Math.ceil(list.length/cols);cv.width=cols*w*s;cv.height=rows*h*s;const g=cv.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,cv.width,cv.height);list.forEach((q,i)=>g.drawImage(K.onPaper(w,h,c=>draw(c,q)),i%cols*w*s,Math.floor(i/cols)*h*s,w*s,h*s));return cv}
W.click('pfSheet',()=>sheet().toBlob(b=>download('seismodel_studio_'+version+'_proof.png',[b],'image/png')));
W.hooks.draw=()=>{table();for(const q of P.list)draw('pf_'+q.id,q)};W.hooks.open=()=>{if(!done.size||open().length)run()};W.hooks.close=()=>{job++};
K.report.push({id:'proof',name:'Proof of the engines',when:()=>[...done.values()].some(r=>!r.none),make(p,add,picture){p.heading('Proof of the engines').text('Problems with an exact answer, solved by version '+version+' on this computer. The difference is a share of the exact answer.');p.table(P.list.filter(q=>done.has(q.id)&&!done.get(q.id).none).map(q=>line(q).slice(0,5).map(String)),['Check','Engine','Against','Difference %','Limit %'],[3,3,3,1,1]);picture(sheet(),'The answers of this program, in orange, on the exact ones')}});
return {open:W.open,run,sheet,box:W.box,get results(){return done},get running(){return running}};
})();
window.studioProof=studioProof;
