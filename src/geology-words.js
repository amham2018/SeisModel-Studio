/* A whole geology from one sentence: "a model with a gas reservoir under a salt dome", "a mud volcano next to gas pipes".
   read() gives the events, oldest first, and the words it does not know. Gas, oil and CO2 go into a real trap of the model. */
const geologyWords=(()=>{
'use strict';
// name, words, event, settings (share of depth H or length L), age: small is old
const S=k=>e=>Math.round(k*e.L),H=k=>e=>Math.round(k*e.H);
const list=[
 ['river sands','(?:meandering )?rivers?(?: sands?| channels?)?|fluvial sands?|point bars?','rivers',{},1],['a delta','deltas?','deltaic',{},1],['coastal sands','(?:barrier )?(?:coast|beach|shore ?face)(?:al)?(?: sands?)?|barrier islands?','shore',{},1],['tidal channels','tidal (?:channels?|bars?|sands?)|estuary','tidal',{},1],['desert dunes','(?:desert |wind-blown )?dunes?|desert','erg',{},1],['a deep-water fan','(?:deep[- ]?water |submarine |turbidite )?fans?|turbidites?','fan',{},1],['a carbonate platform','(?:carbonate|limestone) ?(?:platform|bank)?','growth',{},1],['ice age deposits','tunnel valleys?|ice age deposits|glaci(?:al|ated|ers?)(?: deposits| valleys?)?|ice sheets?','glacial',{},1],['a salt lake','salt lake|rift lake|lake','lake',{},1],
 ['coral mounds','(?:cold[- ]water )?(?:coral|carbonate|mud) mounds?|corals?','mounds',{},6.65],['reefs','(?:pinnacle )?reefs?','reefs',{},1.2],['basement','(?:rugged |crystalline )?basement|buried hills?','basement',{},1.1],['a layered intrusion','layered intrusion|ore(?: body| bands?)?|bushveld','layeredbody',{},1.3],
 ['coal seams','coals?(?: seams?| beds?| measures?)?','coals',{},2.9],['folds','fold(?:s|ed beds| train)?|anticlines?(?: and synclines?)?','fold',{},3],['a dome','(?:gentle |broad )?dome|anticline|four-way closure','dome',{height:H(.1),rx:S(.2)},3],['tilted beds','tilt(?:ed)?(?: beds| layers)?|dipping (?:beds|layers)','tilt',{dip:5},3],['thrusts','(?:imbricate )?thrusts?(?: belt| stack| faults?)?|fold(?: and thrust)? belt','imbricate',{count:3,space:S(.2),slip:S(.05)},3],['a flower structure','(?:flower structure|strike[- ]slip(?: fault)?|wrench fault)','flower',{},3.4],['a pull-apart basin','pull[- ]?apart(?: basin)?','pullapart',{},3.2],['fault blocks','(?:tilted |rotated )?fault blocks?|horsts?(?: and grabens?)?|grabens?|rift(?: basin)?','blocks',{count:4,slip:H(.05)},3.1],['a growth fault','(?:listric|growth) faults?','listric',{},3.2],['a fault','(?:normal |single )?faults?','fault',{x:66,slip:H(.04),dip:65},3.6],['polygonal faults','polygonal faults?','polygonal',{},3.5],['gravity rafts','(?:gravity )?rafts?','rafts',{},3.3],
 ['a salt dome','salt (?:dome|diapir|stock|plug|wall)s?|diapirs?|salt','diapir',{},4],['a dissolved salt edge','(?:dissolved|eaten) salt(?: edge)?|salt (?:dissolution|edge)(?: front)?|dissolution front','dissolve',{},4.05],['a salt pillow','salt (?:pillow|swell)','pillow',{},4],['a salt sheet','salt (?:sheet|canopy|tongue|overhang)','sheet',{},4],['salt minibasins','(?:salt )?minibasins?','minibasins',{},4],['stringers in the salt','stringers?','stringers',{},4.1],
 ['a laccolith','laccoliths?|forced folds?','laccolith',{},5],['sills','(?:volcanic |igneous |dolerite )?sills?|intrusions?','sills',{},5],['dykes','(?:volcanic |igneous )?(?:dykes?|dikes?)','dykes',{},5],['stacked lava flows','(?:stacked |flood |thick )?(?:lavas?(?: flows?)?|basalts?(?: flows?)?)','lavas',{},4.9],['a volcano','(?:buried )?volcano(?:es)?','volcano',{},5],['hydrothermal vents','(?:hydrothermal )?vents?','vents',{},5.1],['kimberlite pipes','kimberlites?(?: pipes?)?|diamond pipes?','kimberlite',{},5.2],['an impact crater','(?:impact |meteorite )?crater','crater',{},5.3],
 ['a mud volcano','mud (?:volcano(?:es)?|diapirs?)','mudvolcano',{x:36},6],['collapse pipes','sink ?holes?|collapse pipes?','sinkholes',{},6],['caves','(?:collapsed )?caves?|karst','collapse',{},6],['sand injections','(?:sand )?inject(?:ions?|ites?)','injectites',{},6],['a slump','slumps?|slides?|mass transport(?: deposits?| complex)?','slump',{},6.2],['an erosion surface','erosion(?: surface)?|unconformity','unconformity',{depth:H(.2),relief:H(.02)},6.5],['an incised valley','(?:incised |buried )?valleys?','valley',{},6.6],['channels','(?:buried )?channels?','channels',{},6.6],['gas pipes with pockmarks','(?:gas |fluid )?pipes?(?: and pockmarks?| with pockmarks?)?|pockmarks?','pipes',{},6.7],['iceberg furrows','iceberg (?:furrows?|scours?|plough ?marks?)|ice ?bergs?','furrows',{},6.8],
 ['shallow gas pockets','shallow gas(?: pockets?)?|gas pockets?','pockets',{},8],['fracture corridors','fractures?|fracture corridors?|fractured rock','corridors',{},8],['a gas chimney','gas (?:chimney|cloud|leak)','leak',{},8],['gas hydrate','(?:gas )?hydrates?|bsr','bsr',{},8],['overpressure','overpressured?(?: rock| shale)?','pressure',{},8],['permafrost','permafrost|frozen ground','permafrost',{},8.5],['hills on top','hills|mountains|rough (?:ground|topography)|topography','terrain',{},9]
].map(a=>({name:a[0],re:new RegExp('^(?:'+a[1]+')(?![a-z])'),type:a[2],own:a[3],age:a[4]}));
const fluids=[['CO2',/^(?:stored )?(?:co2|co₂|carbon dioxide)(?: storage| store| plume| reservoir)?(?![a-z])/],['Oil',/^oil(?:[- ]?filled)?(?: reservoir| field| trap| sands?| accumulation)?(?![a-z])/],['Gas',/^(?:natural )?gas(?:[- ]?filled)?(?: reservoir| field| trap| sands?| accumulation| pocket)?(?![a-z])/]];
const filler=/^(?:an?|the|some|one|two|three|several|few|many|small|big|large|deep|shallow|and|with|of|in|on|at|it|its|that|is|are|has|have|holds?|contains?|containing|by|cut|pierced|sealed|trapped|covered|beside|next|to|near|around|between|plus|also|geology|model|earth|section|rocks?|beds?|layers?|seal|trap|reservoir|very|nice|realistic|please|then|me|my|structure)$/;
function read(text){
 let t=text.toLowerCase().replace(/[,.;!?]/g,' ').replace(/\s+/g,' ').trim(),where='';const found=[],unknown=[];let fluid='',under=null;
 while(t){
  const rel=t.match(/^(?:under(?:neath)?|below|beneath)(?![a-z])/);if(rel){where='under';t=t.slice(rel[0].length).trim();continue}
  // The longest name wins: "gas chimney" is no gas, and "salt lake" is no salt.
  let best=null;for(const a of list){const m=t.match(a.re);if(m&&(!best||m[0].length>best.n))best={a,n:m[0].length}}
  let liquid=null;for(const [k,re] of fluids){const m=t.match(re);if(m&&(!liquid||m[0].length>liquid.n))liquid={k,n:m[0].length}}
  if(liquid&&(!best||liquid.n>=best.n)){fluid=liquid.k==='CO2'?'CO₂':liquid.k;t=t.slice(liquid.n).trim();continue}
  if(best){if(where==='under'&&!under)under=best.a;if(!found.includes(best.a))found.push(best.a);t=t.slice(best.n).trim();continue}
  const w=t.split(' ')[0];if(!filler.test(w)&&!/^\d/.test(w))unknown.push(w);t=t.slice(w.length).trim();
 }
 return {found:found.sort((a,b)=>a.age-b.age),fluid,under,unknown};
}
/* The events for a survey c. They come back with a list of what was done. */
function build(q,c){
 const G=geologyHistory,e=G.scene(c),out=[G.create('layering',c)],said=[],put=(type,own)=>{const p={};for(const [k,v] of Object.entries(own))p[k]=typeof v==='function'?v(e):v;out.push(G.create(type,c,p))},has=(...t)=>q.found.some(a=>t.includes(a.type));
 const deposits=q.found.find(a=>a.age===1),salt=q.fluid&&q.under&&['diapir','pillow','sheet'].includes(q.under.type);
 // A fluid needs a closure. Salt above it has to leave the reservoir whole, so it becomes a pillow on its own level.
 const shut=q.fluid&&!has('dome','fold');let done=!shut;
 for(const a of q.found){
  if(!done&&a.age>=3){put('dome',{height:H(.1),rx:S(.2)});said.push('a dome that traps the '+(q.fluid==='CO₂'?'CO₂':q.fluid.toLowerCase()));done=true}
  if(salt&&a===q.under){put('pillow',{base:H(.42),height:H(.2),rx:S(.17),sheet:0});said.push('a salt dome on its own level above the reservoir');continue}
  const own={...a.own};if(a.age===1&&q.fluid){own.top=H(salt?.52:.36);own.thick=H(.2)}put(a.type,own);said.push(a.name);
 }
 if(!done){put('dome',{height:H(.1),rx:S(.2)});said.push('a dome that traps the '+(q.fluid==='CO₂'?'CO₂':q.fluid.toLowerCase()))}
 if(q.fluid){
  const now=list=>({...c,geoHistory:JSON.stringify(list)}),L=c.layers,aim=salt?.6:.5,order=L.map((a,i)=>[Math.abs(a[0]-aim*e.H),i+2]).filter(a=>!salt||L[a[1]-2][0]>.44*e.H).sort((a,b)=>a[0]-b[0]).map(a=>a[1]);
  const tries=[...(deposits?[{rocks:'Simulated deposits'}]:[]),...order.slice(0,4).map(n=>({rocks:'Layers',layer:n,last:n}))];let made=null;
  for(const o of tries){let m;try{m=geologyTools.traps(now(out),o,1600)}catch{continue}const inside=m.list.filter(t=>t.x>.08*c.nx&&t.x<.92*c.nx);if(!inside.length)continue;made=geologyTools.fill(now(out),m,inside[0],{fluid:q.fluid});said.push((q.fluid==='CO₂'?'CO₂':q.fluid.toLowerCase())+' down to the spill point at '+Math.round(made.p.contact+c.water).toLocaleString('en-US')+' m');break}
  if(made)out.push(made);else said.push('no '+(q.fluid==='CO₂'?'CO₂':q.fluid.toLowerCase())+' (nothing here closes)');
 }
 // Ground relief is always the youngest.
 return {events:out.sort((a,b)=>(a.type==='terrain')-(b.type==='terrain')),said};
}
return {read,build,list};
})();
