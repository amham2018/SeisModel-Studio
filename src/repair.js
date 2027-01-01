/* Errors that can be mended. A fix for the model is tried on a copy of the settings first, so only a fix that works is offered.
   Nothing changes before the user says yes, and the old values come back when a fix in a window does not hold. */
const studioRepair=window.studioRepair=(()=>{
'use strict';
const pop=$('studioErrorPopup'),box=$('studioErrorFix'),title=$('studioErrorTitle'),words=$('studioErrorMessage'),rest=ms=>new Promise(r=>setTimeout(r,ms||0)),make=(t,o={},...k)=>{const n=Object.assign(document.createElement(t),o);n.append(...k);return n};
const off=()=>$('wsErrorPopups')?.value==='off'||window.studioAsk?.busy||working,tidy=t=>t.replace(/\s+/g,' ').trim();
let working=false,now=null,refused='';
/* Names and values */
function name(n){const l=n.labels?.[0];let t=n.getAttribute('aria-label')||'';if(l){const c=l.cloneNode(true);for(const k of c.querySelectorAll('select,input,button,output,textarea,small'))k.remove();t=tidy(c.textContent)||t}return t.replace(/[?:]$/,'').trim()||n.id}
const shown=(n,v)=>n.type==='checkbox'?v?'on':'off':n.localName==='select'?tidy([...n.options].find(o=>o.value===String(v))?.textContent||String(v)):String(v),get=n=>n.type==='checkbox'?n.checked:n.value,put=(n,v)=>{if(n.type==='checkbox')n.checked=v;else n.value=v};
const tell=list=>list.map(([n,v])=>'Set “'+name(n)+'” '+(get(n)===''?'':'from '+shown(n,get(n))+' ')+'to '+shown(n,v)).join(', and ');
const fire=n=>{for(const t of ['input','change'])n.dispatchEvent(new Event(t,{bubbles:true}))};
// The nearest value inside the limits of a field.
function inside(n){const v=n.value===''?NaN:Number(n.value),lo=n.min===''?-Infinity:Number(n.min),hi=n.max===''?Infinity:Number(n.max);if(!Number.isFinite(v)){const d=Number(n.defaultValue);return n.defaultValue!==''&&d>=lo&&d<=hi?d:Number.isFinite(lo)?lo:1}
 let w=Math.max(lo,Math.min(hi,v));if(n.step&&n.step!=='any'){const s=Number(n.step),a=Number.isFinite(lo)?lo:0;w=a+Math.round((w-a)/s)*s;if(w>hi)w-=s;w=Number(w.toPrecision(10))}return w}
/* The model: the same checks as before a calculation, without the calculation */
const fields=()=>[...new Set([...ids,'lx','ly','studioMemoryBudget'])].filter(k=>!['nx','ny','structure'].includes(k)&&$(k)).map($);
const good=new Map();let recent=[];
function remember(){for(const n of fields())good.set(n,get(n));recent=[]}
function probe(){
 try{const c=config(true);validate({...c,ns:c.domain==='Depth'?1:c.ns});effectsConfig(c);waveValidate(c);studioCheckBudget(c,false);if(c.regional)return '';
  c.maxDepth=c.importGrid||c.nx*c.ny<=3000||!D?modelBottom(c):D.c.maxDepth;if(c.domain==='Depth')c.ns=Math.round(c.maxDepth/c.dz)+1;validate(c);studioCheckBudget(c,true);return ''}catch(e){return e.message||'Error'}
}
function trial(list){const old=list.map(([n])=>[n,get(n)]);try{for(const [n,v] of list){put(n,v);if(String(get(n))!==String(v))return 'This choice is not here.'}return probe()}finally{for(const [n,v] of old)put(n,v);try{geometryUI()}catch{}}}
// Between a value that fails and one that works, the one nearest to the first. Short numbers are preferred.
function nearest(bad,ok,change){
 if(!Number.isFinite(bad)||!Number.isFinite(ok)||bad===ok||trial(change(ok)))return null;let a=bad,b=ok;const end=performance.now()+700;
 for(let i=0;i<24&&Math.abs(b-a)>1e-4*Math.max(Math.abs(a),Math.abs(b))&&performance.now()<end;i++){const m=(a+b)/2;if(trial(change(m)))a=m;else b=m}
 const down=ok<bad;for(const d of [2,3,4]){if(!b)break;const s=10**(Math.floor(Math.log10(Math.abs(b)))-d+1),v=Number(((down?Math.floor(b/s+1e-9):Math.ceil(b/s-1e-9))*s).toPrecision(6));if((down?v>=ok:v<=ok)&&!trial(change(v)))return v}return b;
}
const one=k=>v=>[[$(k),v]];
// Ways to keep what the user asked for and to change something else.
function rules(text){
 const out=[],depth=val('domain')==='Depth',z=depth?'dz':'dt',add=(...list)=>{list=list.filter(([k])=>$(k)).map(([k,v])=>[$(k),v]);if(list.length&&!trial(list))out.push(list)};
 if(/Nyquist/.test(text)){const v=nearest(num(z),depth?.5:.1,one(z)),f=nearest(num('freq'),1,one('freq'));if(v)out.push([[$(z),v]]);if(f)out.push([[$('freq'),f]])}
 if(/no depth axis/.test(text))add(['domain','Time']);if(/domain to Depth/i.test(text))add(['domain','Depth']);
 if(/Converted/.test(text))add(['angleStack','On'],['angleTo',Math.max(30,num('angleTo')||0)],['elConversions','On']);
 if(/isotropic/.test(text))add(['anisoMode',$('anisoMode').options[0].value]);
 if(/budget|memory|allocation|sample count|Samples per trace|Trace count/i.test(text)){
  const a=num('dx'),b=num('dy'),k=nearest(1,40,f=>[[$('dx'),Number((a*f).toPrecision(3))],...(val('dim')==='3D'?[[$('dy'),Number((b*f).toPrecision(3))]]:[])]);if(k&&a>0&&!/Samples per trace/.test(text))out.push([[$('dx'),Number((a*k).toPrecision(3))],...(val('dim')==='3D'?[[$('dy'),Number((b*k).toPrecision(3))]]:[])]);
  const v=nearest(num(z),num(z)*40,one(z));if(v)out.push([[$(z),v]]);
  const m=$('studioMemoryBudget');for(const o of m.options)if(Number(o.value)>Number(m.value)&&!o.disabled&&!trial([[m,o.value]])){out.push([[m,o.value]]);break}
 }
 return out;
}
function solve(text){
 const found=probe(),all=fields();if(!found){const n=[...recent].reverse().find(n=>good.has(n)&&get(n)!==good.get(n)),l=n&&[[n,good.get(n)]];return liveDirty?[...(l?[{list:l,text:tell(l)+'.'}]:[]),{text:'Calculate the model again.',again:true}]:[]}
 const lists=[],seen=new Set(),push=l=>{if(!l?.length)return;const k=l.map(([n,v])=>n.id+'='+v).join();if(!seen.has(k)&&!trial(l)){seen.add(k);lists.push(l)}},numeric=n=>['number','range'].includes(n.type);
 const wrong=all.filter(n=>numeric(n)&&!n.disabled&&!n.checkValidity()),changed=all.filter(n=>good.has(n)&&get(n)!==good.get(n)).sort((a,b)=>recent.indexOf(b)-recent.indexOf(a));
 const heavy=/budget|memory|allocation/i.test(found),near=n=>[n,(heavy||n.value===''||!(Number(n.value)>0))&&Number(good.get(n))>0?good.get(n):inside(n)],mine=wrong.filter(n=>changed.includes(n));push(mine.map(near));if(!lists.length)push(wrong.map(near));if(!heavy)for(const l of rules(found))push(l);
 const cause=changed.find(n=>!trial([[n,good.get(n)]]));if(cause){if(!heavy&&numeric(cause)&&(Number(cause.value)>0||!(Number(good.get(cause))>0))&&cause.value!==''){const v=nearest(Number(cause.value),Number(good.get(cause)),v=>[[cause,v]]);if(v!==null)push([[cause,v]])}push([[cause,good.get(cause)]])}
 if(heavy)for(const l of rules(found))push(l);
 if(!lists.length){push(all.filter(n=>numeric(n)&&n.value!==''&&!(Number(n.value)>0)&&Number(n.defaultValue)>0).slice(0,1).map(n=>[n,n.defaultValue]));if(changed.length)push(changed.map(n=>[n,good.get(n)]))}
 const o=lists.slice(0,3).map(l=>({list:l,text:l.length>3?'Put '+l.length+' settings back to values that work.':tell(l)+'.'}));
 if(!o.length&&!$('wsUndo').disabled)o.push({undo:true,text:'Go back, step by step, to the last model that worked.'});return o;
}
/* Windows: the message and the fields of the window give the fix, and the same button is pressed again */
let click=null,last=null;const before=new WeakMap(),BAD=['skBad','rsBad','wtBad','wlBad'],isBad=n=>BAD.some(k=>n.classList.contains(k))||n.hasAttribute('data-error');
document.addEventListener('click',e=>{const b=e.target.closest?.('button');if(b&&e.isTrusted&&!pop.contains(b)){click={button:b};refused=''}},true);
document.addEventListener('focusin',e=>{if(e.target.matches?.('input,select')&&!before.has(e.target))before.set(e.target,get(e.target))},true);
for(const t of ['input','change'])window.addEventListener(t,e=>{const n=e.target;if(!n?.matches?.('input,select')||pop.contains(n)||n.type==='file')return;if(working)return;recent=recent.filter(k=>k!==n);recent.push(n);last=n;click=null;refused=''},true);
const MORE=/(?:wider|larger|longer|coarser|higher|raise(?: the)?|increase(?: the)?|enlarge(?: the)?) (?:an? |the )?(shot spacing|trace spacing|spacing|step|interval|record|accuracy|frequency|bin|area|water depth)/gi,LESS=/(?:fewer|shorter|smaller|lower|reduce|decrease)(?: an?| the)? (?:largest )?(shots|traces|record|offset|frequency|part of the earth|area|depth|length)/gi;
const ALIAS={'part of the earth':/length|to \(km\)|down to/i,traces:/traces|receivers/i,spacing:/spacing|every|step/i,'shot spacing':/shot.*(spacing|step|every)|every/i,'trace spacing':/(trace|receiver).*(spacing|step|every)/i,step:/step|every/i,area:/area|length|margin/i,frequency:/frequency|highest/i};
function inWindow(el,text){
 const home=el.closest('dialog,section,[id$=Window]')||el.parentElement,see=[...home.querySelectorAll('input,select')].filter(n=>n.checkVisibility?.()&&!n.disabled),out=[],push=(list,o={})=>{if(list.length)out.push({list,text:tell(list)+'.',...o})};
 const own=el.querySelector('button');if(own)out.push({press:own,text:tidy(own.textContent)+'.'});
 if(/Generate (a|an|the)\b.*model|model has changed/i.test(text)&&!busy)out.push({model:true,text:'Calculate the model, then do this again.'});
 if(/^Wait |running already|calculation is running/i.test(text))out.push({wait:true,text:'Wait until the running work is done, then do this again.'});
 push(see.filter(n=>n.type==='number'&&!n.checkValidity()).map(n=>[n,inside(n)]));
 const range=/must run from ([\d.]+) to ([\d.]+)|ends at ([\d.]+) m/.exec(text);if(range){const top=Number(range[2]||range[3]),low=Number(range[1]||0),lead=text.split(/ must | ends /)[0],f=see.filter(n=>n.type==='number'&&(Number(n.value)>top||Number(n.value)<low)),n=f.find(n=>range[2]&&name(n).split(' ').includes(lead))||f.find(n=>n===last)||f.find(n=>/depth/i.test(name(n))&&range[3]);if(n)push([[n,Number(n.value)>top?Math.floor(top):Math.ceil(low)]])}
 if(/highest .*below the lowest/i.test(text)){const a=see.find(n=>/^lowest/i.test(name(n))),b=see.find(n=>/^highest/i.test(name(n)));if(a&&b)push([[a,b.value],[b,a.value]])}
 const most=/([\d.]+) \S+ or (less|more)/.exec(text);if(most){const v=Number(most[1]),up=most[2]==='more',n=see.filter(n=>n.type==='number'&&(up?Number(n.value)<v:Number(n.value)>v)).map(n=>[n,name(n).toLowerCase().split(/[^a-z]+/).filter(w=>w.length>3&&text.toLowerCase().includes(w)).length]).sort((a,b)=>b[1]-a[1])[0];if(n?.[1]){const s=Number(n[0].step)||.01;push([[n[0],Number(((up?Math.ceil(v/s-1e-9):Math.floor(v/s+1e-9))*s).toPrecision(6))||v]])}}
 if(/need water/i.test(text)&&!$('water').disabled)out.push({list:[[$('water'),200]],text:'Put 200 m of water over the model.',model:true});
 for(const [find,factor] of [[LESS,.75],[MORE,1.4]])for(const m of text.matchAll(find)){const w=m[1].toLowerCase(),r=ALIAS[w]||RegExp(w,'i'),n=see.find(n=>n.type==='number'&&Number(n.value)>0&&r.test(name(n)));if(n&&!out.some(o=>o.list?.[0][0]===n)){const next=()=>{const v=Number(n.value)*factor,a=Number.isInteger(Number(n.value))&&v>=1?Math[factor<1?'floor':'ceil'](v):Number(v.toPrecision(2)),h=n.value;n.value=a;const ok=n.checkValidity();n.value=h;return ok&&a>0&&a!==Number(h)?a:null};if(next()!==null)out.push({n,next,text:(factor<1?'Lower':'Raise')+' “'+name(n)+'” step by step until it works.'})}}
 const p=last&&home.contains(last)&&before.get(last);if(p!==undefined&&p!==null&&p!==false&&last&&home.contains(last)&&p!==get(last)&&!out.some(o=>o.list?.some(([n,v])=>n===last&&String(v)===String(p))))push([[last,p]]);
 return out.slice(0,3).map(o=>({...o,el,home}));
}
/* The question */
function place(){const m=[...document.querySelectorAll('dialog:modal')].pop()||document.body;if(pop.parentElement!==m){if(pop.matches(':popover-open'))pop.hidePopover();m.append(pop)}pop.hidden=false;if(!pop.matches(':popover-open'))pop.showPopover()}
function hide(){if(pop.matches(':popover-open'))pop.hidePopover();pop.hidden=true;delete pop.dataset.fixed;now=null}
function ask(text,options,el){
 now={text,options,el};delete pop.dataset.fixed;title.textContent='Error';words.textContent=text;box.hidden=false;box.replaceChildren();
 if(!options.length)box.append(make('div',{textContent:'There is no automatic fix for this one.'}));
 else{box.append(make('b',{textContent:'Shall the program fix it?'}));options.forEach((o,i)=>{if(options.length===1){box.append(make('div',{textContent:o.text}));return}box.append(make('label',{},make('input',{type:'radio',name:'studioFix',value:i,checked:!i}),make('span',{textContent:o.text})))});
  box.append(make('div',{className:'fixFoot'},make('button',{type:'button',id:'studioFixNo',textContent:'No',onclick:no}),make('button',{type:'button',id:'studioFixYes',className:'primary',textContent:'Yes, fix it',onclick:()=>fix(options[Number(box.querySelector('input:checked')?.value||0)],text)})))}
 place();
}
function no(){if(now)refused=now.text;hide()}
function done(text,back){title.textContent='Fixed';pop.dataset.fixed='';words.textContent=text;box.hidden=!back;box.replaceChildren();if(back)box.append(make('div',{className:'fixFoot'},make('button',{type:'button',id:'studioFixBack',textContent:'Undo',onclick(){hide();back()}}),make('button',{type:'button',textContent:'OK',onclick:hide})));place();now={text:''};const me=now;setTimeout(()=>{if(now===me&&!pop.matches(':hover'))hide()},8000)}
function failed(text){title.textContent='Not fixed';words.textContent='The fix did not hold, and your settings are as before. '+text;box.hidden=true;place();now={text}}
const report=old=>{const l=old.filter(([n,v])=>v!==get(n));return l.length>4?l.length+' settings were changed.':l.length?'Changed '+l.map(([n,v])=>'“'+name(n)+'” '+(v===''?'':'from '+shown(n,v)+' ')+'to '+shown(n,get(n))).join(', and ')+'.':'Done.'};
const modelError=()=>{const m=/^(?:Error|.+? error):\s*([\s\S]+)/i.exec($('status').textContent.trim());return m?m[1]:''};
async function settled(ms=180000){const end=performance.now()+ms;await rest(150);if(liveDirty&&!busy&&!$('liveUpdate').checked)$('run').click();let still=0;while(performance.now()<end){if(modelError()&&!busy&&!liveTimer)still++;else if(D&&!liveDirty&&!busy)return true;else still=0;if(still>3)return false;await rest(80)}return false}
async function still(el){let q=0;for(let i=0;i<12e4&&q<6;i++){await rest(100);if(!el.isConnected)return '';const run=busy||largeProcessing||labJobActive||studioWaveLab?.busy||studioWaveVolume?.busy||studioTurn?.going;q=run?0:q+1}return isBad(el)?tidy(el.textContent):''}
async function fix(o,text){
 if(working)return;working=true;const old=[],change=(n,v)=>{if(!old.some(([k])=>k===n))old.push([n,get(n)]);put(n,v);fire(n)},back=()=>{for(const [n,v] of old){put(n,v);fire(n)}};const again=click?.button,el=o.el;box.replaceChildren(make('div',{textContent:'Fixing…'}));
 try{
  if(!el){
   if(o.undo){let n=0;while(n++<12&&!$('wsUndo').disabled){$('wsUndo').click();if(await settled())break}if(modelError())return failed(modelError());return done('The model is back at its last working state.')}
   if(o.again){$('run').disabled=false;$('run').click();return await settled()?done('The model is calculated.'):failed(modelError())}
   let list=o.list,ready=false;for(let i=0;i<4&&list&&!ready;i++){for(const [n,v] of list)change(n,v);ready=await settled();if(!ready)list=probe()?solve(modelError()).find(q=>q.list)?.list:null}if(!ready){const e=modelError();back();await settled();return failed(e)}remember();return done(report(old)+' The model is ready.',back);
  }
  if(o.wait){while(busy||largeProcessing||labJobActive||studioWaveLab.busy||studioWaveVolume.busy||studioTurn.going)await rest(300)}
  if(o.list)for(const [n,v] of o.list)change(n,v);if(o.press)o.press.click();
  if(o.model){await rest(100);if(!liveDirty&&!busy&&!D||liveDirty)$('run').click();if(!await settled())return failed(modelError())}
  const go=async()=>{if(again?.isConnected&&!again.disabled&&again!==o.press&&!o.press)again.click();return still(el)};let bad='';
  if(o.next){for(let i=0;i<14;i++){const v=o.next();if(v===null)break;change(o.n,v);bad=await go();if(!bad)break}}else bad=await go();
  // A second error can hide behind the first one.
  for(let i=0,was=text;i<5&&bad&&bad!==was;i++){was=bad;const q=inWindow(el,bad).find(q=>q.list&&!q.model);if(!q)break;for(const [n,v] of q.list)change(n,v);bad=await go()}
  if(bad){back();await rest(200);return failed(bad)}
  done(old.length?report(old):o.press?'Changed: '+o.text:'Done.',old.length?back:null);
 }catch(e){back();failed(e?.message||'')}finally{working=false}
}
/* Watching */
let timer=0,wait=0;
function model(){
 clearTimeout(timer);const t=$('status').textContent.trim();if(/^Complete/.test(t)&&D&&!liveDirty)remember();const e=modelError();
 if(!e){if(now&&!now.el&&now.text&&!working)hide();return}
 // While the user still types, the question waits.
 timer=setTimeout(()=>{if(off()||modelError()!==e||refused===e||now?.text===e)return;ask(e,busy?[]:solve(e))},600);
}
const QUIET=/^(Stopp|Cancel|Calculation cancel)/i,watched=new WeakSet();
function windows(el){clearTimeout(wait);wait=setTimeout(()=>{const t=tidy(el.textContent);if(off()||!isBad(el)||!t||QUIET.test(t)||refused===t||now?.text===t||!el.checkVisibility?.())return;const o=inWindow(el,t);if(o.length)ask(t,o,el)},700)}
new MutationObserver(list=>{for(const {target:n} of list){if(n.id==='eqCheck'||!n.id||pop.contains(n)||!isBad(n)){if(now?.el===n&&!working)hide();continue}if(!watched.has(n)){watched.add(n);new MutationObserver(()=>{if(isBad(n))windows(n)}).observe(n,{childList:true,characterData:true,subtree:true})}windows(n)}}).observe(document.body,{subtree:true,attributes:true,attributeFilter:['class','data-error']});
new MutationObserver(model).observe($('status'),{childList:true,subtree:true,characterData:true});
document.addEventListener('studio-error-preference',()=>{if($('wsErrorPopups').value==='off')hide();else{refused='';model()}});
pop.querySelector('button').onmousedown=e=>e.preventDefault();pop.querySelector('button').onclick=no;
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!pop.hidden&&!document.querySelector('dialog[open]:modal'))no()});
model();
return {probe,solve,get busy(){return working},get open(){return !pop.hidden}};
})();
