function effectEditor(host,prefix){
 let fx=advancedFx;
 let op=null,context='',model;
 const saved=new Map();
 function read(){
  if(!op)return {};
  const p={};
  for(const el of host.querySelectorAll('input,select')){
   if(!el.value||!el.checkValidity())throw Error('Check '+fx.params[el.dataset.key][0]+'.');
   p[el.dataset.key]=Number(el.value);
  }
  // Settings that do not apply to this survey keep their defaults.
  const all=fx===panelFx&&model?{...fx.defaults(op,model),...p}:p;
  if(model)fx.check(op,all,model);
  return all;
 }
 function write(params){
  for(const el of host.querySelectorAll('input,select'))if(Object.hasOwn(params,el.dataset.key))el.value=params[el.dataset.key];
 }
 function select(next){
  const c=D?.c||{domain:val('domain'),dt:num('dt'),dz:num('dz'),ns:num('ns'),nout:1};
  const key=[next,c.domain,advancedFx.dt(c),c.ns,...(panelFx.has(next)?[c.dx,c.ny>1]:[])].join('|');
  model=c;
  if(context===key)return;
  if(op)saved.set(context,Object.fromEntries([...host.querySelectorAll('input,select')].map(el=>[el.dataset.key,el.value])));
  context=key;fx=stageFx(next)||advancedFx;op=fx.has(next)?next:null;
  host.replaceChildren();host.hidden=!op;
  if(prefix==='stage'){$('fxInspect').hidden=!op;$('fxInspect').textContent=fx===panelFx?'Preview in transform lab':'Preview trace and spectrum';}
  if(!op)return;
  const defaults=fx.defaults(op,c);
  for(const k of fx.fields(op,c)){
   const f=fx===panelFx?fx.field(op,k,c):{},[title,,min,max,step]=fx===panelFx?[f.title,,f.low,f.high,f.step]:fx.params[k];
   const pick=f.choices||f.allowed,label=document.createElement('label'),el=document.createElement(pick?'select':'input');
   label.textContent=title;if(pick)pick.forEach((t,i)=>el.add(new Option(t,f.choices?i:t)));else el.type='number';el.dataset.key=k;el.id=prefix+'_'+k;
   el.min=min;el.max=max;el.step=step||'any';el.value=defaults[k];el.required=true;
   label.append(el);host.append(label);
  }
  if(saved.has(context))write(saved.get(context));
  if(fx===advancedFx&&c.domain==='Depth'&&fx.ops[op].time){
   const note=document.createElement('p');note.className='note';
   note.textContent='Depth approximation / Constant reference velocity converts depth to two-way time. Use time data for physical delay matching.';
   host.append(note);
  }
 }
 return {select,read,write};
}
const fxEditor=effectEditor($('fxStage'),'stage');
