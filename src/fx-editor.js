function effectEditor(host,prefix){
 const fx=advancedFx;
 let op=null,context='',model;
 const saved=new Map();
 function read(){
  if(!op)return {};
  const p={};
  for(const el of host.querySelectorAll('input')){
   if(!el.value||!el.checkValidity())throw Error('Check '+fx.params[el.dataset.key][0]+'.');
   p[el.dataset.key]=el.valueAsNumber;
  }
  if(model)fx.check(op,p,model);
  return p;
 }
 function write(params){
  for(const el of host.querySelectorAll('input'))if(Object.hasOwn(params,el.dataset.key))el.value=params[el.dataset.key];
 }
 function select(next){
  const c=D?.c||{domain:val('domain'),dt:num('dt'),dz:num('dz'),ns:num('ns'),nout:1};
  const key=[next,c.domain,fx.dt(c),c.ns].join('|');
  model=c;
  if(context===key)return;
  if(op)saved.set(context,Object.fromEntries([...host.querySelectorAll('input')].map(el=>[el.dataset.key,el.value])));
  context=key;op=fx.has(next)?next:null;
  host.replaceChildren();host.hidden=!op;
  if(prefix==='stage')$('fxInspect').hidden=!op;
  if(!op)return;
  const defaults=fx.defaults(op,c);
  for(const k of fx.fields(op,c)){
   const [title,,min,max,step]=fx.params[k];
   const label=document.createElement('label'),el=document.createElement('input');
   label.textContent=title;el.type='number';el.dataset.key=k;el.id=prefix+'_'+k;
   el.min=min;el.max=max;el.step=step||'any';el.value=defaults[k];el.required=true;
   label.append(el);host.append(label);
  }
  if(saved.has(context))write(saved.get(context));
  if(c.domain==='Depth'&&fx.ops[op].time){
   const note=document.createElement('p');note.className='note';
   note.textContent='Depth approximation · Constant reference velocity converts depth to two-way time. Use time data for physical delay matching.';
   host.append(note);
  }
 }
 return {select,read,write};
}
const fxEditor=effectEditor($('fxStage'),'stage');
