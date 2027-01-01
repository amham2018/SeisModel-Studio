/* Changes of the earth in words: "add a gas sand 60 m thick at 4 km, 1800 m deep", "replace the salt with shale", "make the shale 5 % faster".
   read() gives a step or null, put() draws it into a grid of velocity, density and rock. E is earthModels. */
const earthWords=(E=>{
const {abs,sqrt,max,min,tan,PI,round,floor,ceil,sin}=Math,R=Object.fromEntries(E.rocks.map((n,i)=>[n,i])),safe=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
// words: [rock, shape, width and height as a share of the model]
const things=[
 ['salt (?:dome|diapir|stock|plug|wall)|salt','Salt','dome',.22,0],['salt (?:sheet|canopy|lens|body|pillow)','Salt','lens',.35,.12],['(?:gas|gas-filled) (?:sand|sandstone|reservoir|pocket|accumulation|lens)|gas','Gas sand','lens',.25,.03],['(?:oil|oil-filled) (?:sand|sandstone|reservoir|lens)|oil','Oil sand','lens',.25,.03],
 ['(?:co2|carbon dioxide) (?:sand|plume|body)|co2','CO2 sand','lens',.25,.025],['(?:sand|sandy|sandstone|buried)? ?(?:channel|valley)','Sand','channel',.14,.04],['(?:water |brine |wet )?sand(?:stone)?(?: body| lens)?','Sand','lens',.3,.035],
 ['(?:gas )?(?:chimney|cloud)','Gas cloud','cloud',.14,.3],['(?:carbonate |buried )?reef|pinnacle','Reef','reef',.12,.08],['(?:igneous |volcanic |basalt )?sill|intrusion','Intrusion','sill',.35,.02],['(?:igneous |volcanic |basalt )?dyke|dike','Intrusion','dyke',.02,0],
 ['coal (?:seam|bed|layer)|coal','Coal','layer',9,.008],['(?:gas )?hydrates?(?: layer| zone)?','Hydrate-bearing sediment','lens',.5,.03],['(?:slump|slide|mass transport)(?: deposit| body)?|mtd','Slump deposit','lens',.4,.05],['(?:cave|cavern)','Brine cavern','lens',.04,.03],['karst','Karst limestone','lens',.2,.04],['granite(?: body| pluton)?|pluton','Granite','dome',.3,0],['ore(?: body)?|sulphides?|sulfides?','Massive sulphide','lens',.08,.06]
];
const names={shale:'Shale',mudstone:'Shale',mud:'Shale',clay:'Shale',siltstone:'Siltstone',silt:'Siltstone',limestone:'Limestone',carbonate:'Limestone',chalk:'Chalk',marl:'Marl',dolomite:'Dolomite',anhydrite:'Anhydrite',basalt:'Basalt',lava:'Basalt',ash:'Volcanic ash',basement:'Basement',granite:'Granite',slate:'Slate',till:'Glacial till',peat:'Peat',coal:'Coal',salt:'Salt',reef:'Reef','gas sand':'Gas sand','gas-filled sand':'Gas sand','oil sand':'Oil sand','co2 sand':'CO2 sand',co2:'CO2 sand','brine sand':'Sand','water sand':'Sand','wet sand':'Sand',sand:'Sand',sandstone:'Sand',gas:'Gas sand',oil:'Oil sand'},rock='('+Object.keys(names).sort((a,b)=>b.length-a.length).map(safe).join('|')+')',N='(\\d+(?:\\.\\d+)?)',L='(km|m|metres|meters|ft|feet)';
const m=(v,u)=>Number(v)*(u==='km'?1000:/^f/.test(u)?.3048:1),filler=/^(?:a|an|the|of|at|in|on|to|with|and|it|is|that|there|here|near|around|about|some|one|thick|wide|my|model|earth|below|sea|level|please|body|from|by|its)$/;
/* Sizes and places. They may also come in the next part of the sentence. */
function numbers(t,s){
 let left=' '+t+' ',q;const take=re=>{const a=left.match(new RegExp('(?<![a-z0-9.])(?:'+re+')(?![a-z0-9])'));if(a)left=left.replace(a[0],' ');return a};
 if(q=take(N+' ?'+L+' (?:thick|high|tall)|thickness (?:of )?'+N+' ?'+L))s.h=m(q[1]??q[3],q[2]??q[4]);
 if(q=take(N+' ?'+L+' (?:wide|long|across|broad)|width (?:of )?'+N+' ?'+L))s.w=m(q[1]??q[3],q[2]??q[4]);
 if(q=take('(?:dipping|dip|tilted)(?: (?:of|by|at))? '+N+' ?(?:degrees|°)?(?: (?:to|towards) the (left|right))?'))s.dip=(q[2]==='left'?-1:1)*Number(q[1]);
 if(q=take('(?:at |with )?(?:a |its )?(?:(?:top|depth)(?: (?:of|at))? |down (?:at|to) )'+N+' ?'+L+'|(?:at )?'+N+' ?'+L+' (?:deep|depth|down|below(?: (?:the )?(?:sea ?level|surface|sea))?)|(?:at )?(?:a )?depth of '+N+' ?'+L))s.z=m(q[1]??q[3]??q[5],q[2]??q[4]??q[6]);
 if(q=take('(?:at|near|around|to|x ?=?) ?'+N+' ?'+L+'(?: along(?: the line)?)?|'+N+' ?km(?: along(?: the line)?)?'))s.x=m(q[1]??q[3],q[2]??'km');
 if(q=take('(?:on|in|at|to) the (left|right|middle|centre|center)(?: side)?'))s.side={left:.25,right:.75}[q[1]]??.5;
 return left.split(/[\s,]+/).filter(w=>w&&!filler.test(w)).join(' ');
}
const km=v=>+(v/1000).toFixed(3)+' km';
function label(s){if(s.do==='traps')return 'Fill the traps with '+s.fluid.toLowerCase();if(s.do==='swap')return 'Replace '+s.from.toLowerCase()+' with '+s.to.toLowerCase();if(s.do==='faster')return 'Make the '+s.rock.toLowerCase()+' '+abs(s.by)+' % '+(s.by>0?'faster':'slower');
 return 'Add '+s.name+[s.h&&s.h+' m thick',s.w&&(s.w>=1000?km(s.w):s.w+' m')+' wide',s.x!==undefined?'at '+km(s.x):s.side!==undefined&&(s.side<.5?'on the left':s.side>.5?'on the right':'in the middle'),s.z!==undefined&&round(s.z)+' m deep',s.dip&&'dipping '+abs(s.dip)+'° to the '+(s.dip<0?'left':'right')].filter(Boolean).map(t=>', '+t).join('')}
function read(text,last=null){
 let q;const t=text.replace(/^(?:please |and )+/,'');
 if(q=t.match(/^(?:fill|charge|load)(?: up)?(?: all)?(?: of)?(?: the| my)?(?: sand| sands?'?)? ?(?:traps?|sands)(?: (?:with|by) (oil|gas|gas over oil|gas and oil|oil and gas))?$/)){const s={do:'traps',fluid:!q[1]||q[1]==='oil'?'Oil':q[1]==='gas'?'Gas':'Gas over oil',share:.6,most:12,unknown:''};s.label=label(s);return s}
 if(q=t.match(new RegExp('^(?:replace|turn|change|swap|fill)(?: all)?(?: of)?(?: the| my)? '+rock+'(?: beds?| layers?| body)? (?:with|into|to|by|for) (?:an? |the )?'+rock+'$'))){const s={do:'swap',from:names[q[1]],to:names[q[2]],unknown:''};s.label=label(s);return s}
 if(q=t.match(new RegExp('^make(?: all)?(?: the| my)? '+rock+'(?: beds?| layers?)? '+N+' ?(?:%|percent) (faster|slower)$'))){const s={do:'faster',rock:names[q[1]],by:(q[3]==='slower'?-1:1)*q[2],unknown:''};s.label=label(s);return s}
 // "…, 200 m thick, at 3 km" belongs to the body before it.
 if(last?.do==='body'&&/^(?:and |with |at |on |in |dipping |top |near )*(?:a |the |its )?(?:\d|depth|top|left|right|middle|dip|width|thickness)/.test(t)){const s={...last},rest=numbers(t,s);if(rest)return null;s.label=label(s);return {...s,more:true}}
 if(!(q=t.match(/^(?:add|put|place|insert|draw|drop) (?:me )?(?:an?|the|some|one|another)? ?/)))return null;let rest=t.slice(q[0].length);
 const size=rest.match(new RegExp('^(?:(small|big|large|thin|thick|wide|deep|shallow) )?(?:'+N+' ?'+L+'(?: (thick|wide|deep|high))? )?')),s={do:'body'};let best=null;rest=rest.slice(size[0].length);
 for(const [w,rockOf,shape,W,H] of things){const a=rest.match(new RegExp('^(?:'+w+')(?![a-z0-9])'));if(a&&(!best||a[0].length>best.a[0].length))best={a,rock:rockOf,shape,W,H}}
 if(!best){const a=rest.match(new RegExp('^(?:(layer|bed) of )?'+rock+'(?: (layer|bed|lens|body))?(?![a-z0-9])'));if(a)best={a,rock:names[a[2]],shape:a[1]||/layer|bed/.test(a[3]||'')?'layer':'lens',W:.3,H:.04}}
 if(!best)return null;
 Object.assign(s,{rock:best.rock,shape:best.shape,name:(/^[aeiou]/.test(best.a[0].trim())?'an ':'a ')+best.a[0].trim().replace('co2','CO₂'),W:best.W,H:best.H});if(size[2])s[{wide:'w',deep:'z'}[size[4]]||'h']=m(size[2],size[3]);const k={small:.5,big:1.7,large:1.7,thin:.5,thick:2,wide:1.7}[size[1]];if(k){if(!/thin|thick/.test(size[1]))s.W*=k;if(size[1]!=='wide')s.H*=k}if(size[1]==='deep')s.Z=.8;if(size[1]==='shallow')s.Z=.22;
 s.unknown=numbers(rest.slice(best.a[0].length),s);s.label=label(s);return s;
}
/* Draws the step into g: {nx,ny,nz,dx,dy,dz,values,vsValues,rhoValues,rocks}. Returns the number of changed cells. */
function put(g,s,row=g.ny>>1){
 const {nx,ny,nz,dx,dy,dz}=g,O=[0,0,0],wide=(nx-1)*dx,deep=nz*dz;let n=0;const wet=k=>g.vsValues[k]<=0||g.rocks[k]===0;
 const floorAt=i=>{let j=0;while(j<nz&&wet(i*nz+j))j++;return j},fill=(k,r,d)=>{E.rock(r,max(0,d),O);g.values[k]=O[0];g.vsValues[k]=O[1];g.rhoValues[k]=O[2];g.rocks[k]=r;for(const a of ['epsValues','deltaValues','dipValues'])if(g[a])g[a][k]=0;n++};
 if(s.do!=='body'){const from=R[s.from||s.rock],to=R[s.to];for(let i=0;i<nx*ny;i++){const top=floorAt(i);for(let j=top;j<nz;j++){const k=i*nz+j;if(g.rocks[k]!==from)continue;if(s.do==='swap')fill(k,to,(j-top)*dz);else{const f=1+s.by/100;g.values[k]=max(340,min(8000,g.values[k]*f));g.vsValues[k]*=f;g.rhoValues[k]*=f**.25;n++}}}return n}
 const x0=s.x??wide*(s.side??.5),c=row*nx+max(0,min(nx-1,round(x0/dx))),sea=floorAt(c)*dz,span=deep-sea,tall=['dome','dyke'].includes(s.shape),h=s.h??max(4*dz,span*(s.H||.5)),w=s.w??max(4*dx,wide*min(s.W,1)),z0=s.z??sea+span*(s.Z??(tall?.35:.55)),slope=tan((s.dip||0)*PI/180),r=R[s.rock],y0=row*dy;
 if(x0<0||x0>wide)throw Error('The model is '+km(wide)+' long.');if(z0>=deep)throw Error('The model is '+round(deep)+' m deep.');
 for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){const i=y*nx+x,flow=s.shape==='channel'?.5*w*(sin(y*dy/(1.4*w))-sin(y0/(1.4*w))):0,ex=x*dx-x0-flow,ey=['channel','layer','dyke'].includes(s.shape)?0:y*dy-y0,u=s.shape==='layer'?0:sqrt(ex*ex+ey*ey)/(w/2);if(u>1&&!tall&&s.shape!=='cloud')continue;const top=floorAt(i),mid=z0+slope*ex;
  let a,b;if(s.shape==='lens'){const e=h/2*sqrt(1-u*u);a=mid-e;b=mid+e}else if(s.shape==='layer'){a=mid-h/2;b=mid+h/2}else if(s.shape==='channel'){a=mid;b=mid+h*(1-u*u)}else if(s.shape==='reef'){a=mid+h*(u*u-.5);b=mid+h/2}else if(s.shape==='sill'){const e=h/2*sqrt(1-u**6);a=mid-2*h*u**4-e;b=mid-2*h*u**4+e}
  for(let j=max(top,a===undefined?0:floor(a/dz-.5));j<nz;j++){const z=(j+.5)*dz;if(a!==undefined){if(z>b)break;if(z<a)continue}
   else if(s.shape==='dome'){const end=s.h?min(deep,z0+s.h):deep,t=(z-z0)/max(dz,end-z0);if(t<0||t>1||u>(.6+.4*t)*sqrt(min(1,t/.12)))continue}
   else if(s.shape==='dyke'){if(z<z0||abs(x*dx-x0-(z-z0)*(s.dip?slope:.12))>w/2)continue}
   else{const t=(z-(z0-h/2))/h;if(t<0||t>1||u>.55+.35*sin(7*t+x0)*.5+.2*t)continue}
   if(!wet(i*nz+j))fill(i*nz+j,r,(j-top)*dz)}}
 return n;
}
return {read,put,label,rocks:names,things};
});
if(typeof module!=='undefined')module.exports=earthWords;
