/* Right click on any seismic or velocity display: view settings, fit and picture.
   A display is registered with a selector and a function that returns its settings when they are opened. */
const studioDisplays=(()=>{
 const list=[],own=new WeakMap(),el=(tag,props={},...kids)=>{const n=Object.assign(document.createElement(tag),props);n.append(...kids);return n};
 const entry=cv=>own.get(cv)||list.find(d=>cv.matches(d.match));
 const under=t=>{const cv=t.closest?.('canvas')||t.closest?.('.studio-plot-frame,.rv-frame')?.querySelector('canvas');return cv&&entry(cv)?cv:null};
 // A copy of a control that already exists in the window. Both stay in step.
 function linked(id,label,after){
  const n=typeof id==='string'?$(id):id;if(!n)return null;const type=n.localName==='select'?'select':n.type,box=type==='checkbox',first=n.localName==='select'?([...n.options].find(o=>o.defaultSelected)||n.options[0])?.value:box?n.defaultChecked:n.defaultValue;
  const send=(v,kind)=>{if(box)n.checked=v;else n.value=v;n.dispatchEvent(new Event(kind,{bubbles:true}));after?.()};
  return {label,type,options:type==='select'?[...n.options].filter(o=>!o.hidden).map(o=>[o.value,o.text,o.disabled]):null,min:n.min,max:n.max,step:n.step,off:n.disabled,get:()=>box?n.checked:n.value,set:send,reset:()=>{send(first,'input');send(first,'change')}};
 }
 const css=':host{all:initial;position:fixed!important;inset:auto;margin:0!important;display:block!important;box-sizing:border-box;padding:0;border:1px solid var(--line2);border-radius:6px;background:var(--panel);color:var(--text);box-shadow:0 12px 36px #0005;font:12.5px var(--font);overflow:auto;max-width:calc(100vw - 8px);max-height:calc(100vh - 8px)}'+
 '*{box-sizing:border-box;font:inherit}header{display:flex;align-items:center;gap:8px;padding:5px 6px 5px 11px;border-bottom:1px solid var(--line);cursor:move;touch-action:none}header strong{flex:1;font-weight:650;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'+
 'button{height:26px;padding:0 9px;border:1px solid var(--line2);border-radius:4px;background:transparent;color:inherit;cursor:pointer}button:hover{border-color:var(--accent);color:var(--accent)}:focus-visible{outline:2px solid var(--accent);outline-offset:1px}'+
 '.fields{display:flex;flex-wrap:wrap;gap:8px 14px;padding:9px 11px 11px}label{display:flex;flex-direction:column;gap:3px;color:var(--muted);font-size:11.5px}label.tick{flex-direction:row;align-items:center;align-self:end;height:26px;color:var(--text);font-size:12.5px}label span{display:flex;justify-content:space-between;gap:8px}output{color:var(--text);font-variant-numeric:tabular-nums}'+
 'select,input[type=number]{height:26px;width:150px;padding:0 6px;border:1px solid var(--line2);border-radius:4px;background:var(--ws-input,var(--panel));color:var(--text)}input[type=number]{width:104px}input[type=range]{width:140px;height:26px;margin:0;accent-color:var(--accent)}input[type=checkbox]{margin:0;accent-color:var(--accent)}'+
 '.menu{width:204px;padding:6px}.menu strong{display:block;padding:3px 8px 6px;font-weight:650;color:var(--muted)}.menu button{display:block;width:100%;height:27px;padding:0 8px;border:0;text-align:left}.menu button:is(:hover,:focus-visible){background:var(--ws-tint);color:var(--accent);outline:0}';
 // The settings live in their own root, so the styles and the shortcuts of a window do not reach them.
 function host(id,kind){
  const n=el('div',{id});n.setAttribute('popover',kind);n.attachShadow({mode:'open'});
  for(const type of ['input','change','click','dblclick','pointerdown','pointermove','pointerup','mousedown','wheel','keydown','keyup'])n.addEventListener(type,e=>e.stopPropagation());
  n.addEventListener('contextmenu',e=>{e.preventDefault();e.stopPropagation()});return n;
 }
 const menu=host('viewMenu','manual'),panel=host('viewSettings','manual');menu.setAttribute('role','menu');panel.setAttribute('role','group');
 const root=cv=>cv.closest('dialog[open]')||document.body,set=(n,x,y)=>{n.style.setProperty('left',x+'px','important');n.style.setProperty('top',y+'px','important')};
 const shut=n=>{if(n.isConnected&&n.matches(':popover-open'))n.hidePopover();n.remove()};
 // Some browsers close an automatic popover when the right button that opened it is released, so the menu closes itself.
 let from=null;const leave=()=>{if(!menu.isConnected)return;const f=from;from=null;shut(menu);if(f?.isConnected)f.focus({preventScroll:true})};
 document.addEventListener('pointerdown',e=>{if(menu.isConnected&&!e.composedPath().includes(menu))leave()},true);menu.addEventListener('focusout',e=>{if(e.relatedTarget!==menu&&menu.isConnected&&document.hasFocus())setTimeout(()=>{if(menu.isConnected&&document.activeElement!==menu)shut(menu)})});for(const type of ['resize','blur'])addEventListener(type,()=>shut(menu));
 let current=null,moved=false,frame=0,back=null;
 function place(){
  if(!current)return;if(!current.isConnected||!current.checkVisibility())return close();
  if(!moved){const r=current.getBoundingClientRect(),b=panel.getBoundingClientRect(),x=Math.max(4,Math.min(innerWidth-b.width-4,r.left)),y=Math.max(4,Math.min(innerHeight-b.height-4,r.top-b.height-4));if(Math.abs(b.left-x)>.5||Math.abs(b.top-y)>.5)set(panel,x,y)}
  frame=requestAnimationFrame(place);
 }
 function close(){cancelAnimationFrame(frame);current=null;shut(panel);if(back?.isConnected)back.focus({preventScroll:true});back=null}
 const number=v=>Number.isFinite(Number(v))&&v!==''?String(Number(Number(v).toPrecision(3))):'';
 function control(f){
  const input=f.type==='select'?el('select'):el('input',{type:f.type});if(f.type==='select')input.append(...f.options.map(([v,t,off])=>el('option',{value:v,textContent:t,disabled:!!off})));
  else if(f.type!=='checkbox')for(const k of ['min','max','step'])if(f[k]!==undefined&&f[k]!=='')input[k]=f[k];
  if(f.hint)input.placeholder=f.hint;input.disabled=!!f.off;input.setAttribute('aria-label',f.label);const out=el('output'),read=f.type==='range'?f.read||number:()=>'';
  const show=()=>{if(f.type==='checkbox')input.checked=f.get();else input.value=f.get();out.value=read(f.get())};show();
  for(const kind of ['input','change'])input.addEventListener(kind,()=>{f.set(f.type==='checkbox'?input.checked:input.value,kind);out.value=read(f.get())});
  return {f,show,box:f.type==='checkbox'?el('label',{className:'tick'},input,f.label):el('label',{},f.type==='range'?el('span',{},f.label,out):f.label,input)};
 }
 // Settings unfold as a strip above their display and follow it.
 function settings(cv){
  const d=entry(cv);if(!d)return false;if(d.open){close();d.open(cv);return true}
  const fields=d.fields(cv).filter(Boolean);close();if(!fields.length)return false;
  const items=fields.map(control),head=el('header',{},el('strong',{textContent:(typeof d.name==='function'?d.name(cv):d.name)+', view settings'}),el('button',{type:'button',textContent:'Reset',onclick:()=>{for(const i of items)i.f.reset();for(const i of items)i.show()}}),el('button',{type:'button',textContent:'Close',onclick:close}));
  let grab=null;head.onpointerdown=e=>{if(e.button||e.target.localName==='button')return;const r=panel.getBoundingClientRect();grab={x:e.clientX-r.left,y:e.clientY-r.top};head.setPointerCapture(e.pointerId)};head.onpointermove=e=>{if(grab){moved=true;set(panel,Math.max(60-panel.offsetWidth,Math.min(innerWidth-60,e.clientX-grab.x)),Math.max(0,Math.min(innerHeight-34,e.clientY-grab.y)))}};head.onpointerup=head.onpointercancel=()=>{grab=null};
  panel.setAttribute('aria-label',head.firstChild.textContent);panel.shadowRoot.replaceChildren(el('style',{textContent:css}),head,el('div',{className:'fields'},...items.map(i=>i.box)));
  back=document.activeElement;root(cv).append(panel);panel.style.width='max-content';panel.showPopover();panel.style.maxWidth=Math.max(330,Math.min(innerWidth-8,cv.clientWidth))+'px';current=cv;moved=false;place();items[0].box.querySelector('select,input').focus({preventScroll:true});return true;
 }
 function picture(cv,name){
  const out=el('canvas',{width:cv.width,height:cv.height}),g=out.getContext('2d');g.fillStyle=getComputedStyle(document.documentElement).getPropertyValue('--panel').trim()||'#fff';g.fillRect(0,0,out.width,out.height);g.drawImage(cv,0,0);
  out.toBlob(b=>{if(b)download(name.toLowerCase().replace(/[^a-z0-9]+/g,'_')+'.png',[b],'image/png')});
 }
 function open(e,cv){
  const d=entry(cv),name=typeof d.name==='function'?d.name(cv):d.name,run=f=>()=>{leave();f()},fit=typeof d.fit==='string'?()=>$(d.fit).click():d.fit;e.preventDefault();e.stopPropagation();shut(menu);
  const items=[['View settings',()=>settings(cv)],...(fit?[['Fit view',()=>fit(cv)]]:[]),['Save picture (PNG)',()=>d.save?d.save(cv):picture(cv,name)]].map(([t,f])=>{const b=el('button',{type:'button',textContent:t,onclick:run(f)});b.setAttribute('role','menuitem');return b});
  menu.setAttribute('aria-label',name);menu.shadowRoot.replaceChildren(el('style',{textContent:css}),el('div',{className:'menu',onkeydown:k=>{const i=items.indexOf(k.target),n={ArrowDown:i+1,ArrowUp:i-1,Home:0,End:-1}[k.key];if(n!==undefined){k.preventDefault();items.at(n%items.length).focus()}}},el('strong',{textContent:name}),...items));
  from=document.activeElement;root(cv).append(menu);menu.showPopover();const box=cv.getBoundingClientRect(),r=menu.getBoundingClientRect(),x=e.clientX||box.left+box.width/2,y=e.clientY||box.top+box.height/2;
  set(menu,Math.max(4,Math.min(innerWidth-r.width-4,x)),Math.max(4,Math.min(innerHeight-r.height-4,y)));items[0].focus({preventScroll:true});
 }
 document.addEventListener('contextmenu',e=>{if(e.defaultPrevented)return;const cv=under(e.target),d=cv&&entry(cv);if(d&&(!d.main||cv.closest('dialog')))open(e,cv)});
 // The right button opens the menu only: it does not pick, pan or rotate.
 const mac=/Mac/.test(navigator.platform);
 for(const type of ['pointerdown','mousedown'])document.addEventListener(type,e=>{if(e.button!==2&&!(mac&&e.ctrlKey))return;const cv=under(e.target);if(cv&&!entry(cv).main)e.stopPropagation()},true);
 document.addEventListener('keydown',e=>{if(e.key!=='Escape'||!menu.isConnected&&!current)return;e.preventDefault();e.stopImmediatePropagation();if(menu.isConnected)leave();else close()},true);
 return {list,entry,settings,close,linked,add(match,d){if(typeof match==='string')list.push({match,...d});else own.set(match,d)},get current(){return current}};
})();
// The look of a display that has no controls of its own. Without a choice the display keeps its own colours and level.
function studioLook(redraw,{velocity=false,gain=!velocity,polarity=!velocity,palette=true,range=velocity,name=velocity?'Velocity palette':'Palette'}={}){
 const s={palette:'',db:0,sign:1,lo:null,hi:null};let frame=0,key='',table=null;
 const change=(k,v)=>{s[k]=v;cancelAnimationFrame(frame);frame=requestAnimationFrame(redraw)},field=(k,label,type,first,read,more)=>({label,type,get:()=>s[k]??'',set:v=>change(k,read(v)),reset:()=>change(k,first),...more});
 const limit=v=>v===''||!Number.isFinite(Number(v))?null:Number(v);
 return {
  // 256 colours as red, green, blue, or null for the colours of the display itself.
  get lut(){if(!s.palette)return null;if(key!==s.palette){key=s.palette;table=key==='original'?Uint8Array.from({length:768},(_,i)=>velocityColor(1500+4100*Math.floor(i/3)/255,'original')[i%3]):paletteLUT(key)}return table},
  get scale(){return 10**(s.db/20)*s.sign},get palette(){return s.palette},
  span(lo,hi){const a=s.lo??lo,b=s.hi??hi;return b>a?[a,b]:s.hi===null?[a,a+1]:s.lo===null?[b-1,b]:[lo,hi]},
  fields:()=>[palette&&field('palette',name,'select','',v=>v,{options:[['','Automatic'],...(velocity?[['original','Original velocity']]:[]),...Array.from($('palette').options,o=>[o.value,o.text])]}),
   gain&&field('db','Gain','range',0,Number,{min:-20,max:40,step:1,read:v=>(v>0?'+':'')+v+' dB'}),polarity&&field('sign','Polarity','select',1,Number,{options:[[1,'Normal'],[-1,'Reverse']]}),
   range&&field('lo','Minimum','number',null,limit,{step:'any',hint:'Automatic'}),range&&field('hi','Maximum','number',null,limit,{step:'any',hint:'Automatic'})].filter(Boolean),
 };
}
{
 // Displays whose window already has the controls, and the two main sections with their previews.
 const link=studioDisplays.linked,add=studioDisplays.add,links=list=>()=>list.map(a=>link(...a)),inner=id=>$(id).querySelector('select');
 const seismic=[['palette','Palette'],['gain','Gain'],['polarity','Polarity']],earth=[['earthProperty','Property'],['vpPalette','Property palette'],['earthMin','Colour minimum'],['earthMax','Colour maximum']];
 add('.pro-preview-plot[data-plot=seismic]',{main:true,name:'Seismic',fields:links(seismic)});
 add('.pro-preview-plot',{main:true,name:'Velocity',fields:()=>links(val('earthProperty')==='velocity'?earth.slice(1):earth.slice(1,2))()});
 add('#rsPlot',{name:'Real section',fit:'rsFit',fields:()=>[link('rsGain','Gain (dB)'),link(inner('rsPalette'),'Palette'),link('rsLayout','View')]});
 add('#mcPlot',{name:'Compare methods',fit:'mcFit',fields:()=>[link('mcGain','Gain (dB)'),link(inner('mcPalette'),'Palette'),link('mcView','View')]});
 add('#w3InX,#w3InY,#w3Slice',{name:'3D record',fields:()=>[link('w3Level','Gain (dB)'),link('w3Power','Time gain (power)'),link(inner('w3Palette'),'Palette'),link('polarity','Polarity, all sections')]});
 add('#flatPlot',{name:'Quality section',fit:'flatFit',fields:links([['flatColor','Palette'],['flatGain','Gain (%)'],['qClip','Stretch'],['qReverse','Reverse colours'],['flatGrid','Grid'],['flatWig','Wiggles']])});
 add('#qMaps canvas',{name:cv=>cv.closest('figure').querySelector('figcaption span').textContent||'Quality section',open:cv=>{[...cv.closest('figure').querySelectorAll('button')].find(b=>b.textContent==='2D').click();studioDisplays.settings($('flatPlot'))}});
 add('#qScene',{name:'Quality relief',fit:'qDefaults',fields:()=>[link('qPalette','Palette'),link('qStyle','Style'),...[...$('qOptions').querySelectorAll('input')].slice(3).map(n=>link(n,n.getAttribute('aria-label')+' (%)'))]});
 add('#dem48Canvas',{name:'Particle model',fields:()=>[link($('dem48Canvas').parentElement.querySelector('.rv-palette'),'Palette')]});
 add('#studioRGBCanvas',{name:'RGB spectrum',fields:links([['studioRGBGainR','Red gain'],['studioRGBGainG','Green gain'],['studioRGBGainB','Blue gain'],['studioRGBSeis','Seismic'],['studioRGBSeisOpacity','Seismic opacity (%)'],['studioRGBVp','Velocity'],['studioRGBVpOpacity','Velocity opacity (%)'],['vpPalette','Velocity palette']])});
 add('#shPicture',{name:'Picture',fields:()=>{const after=()=>setTimeout(()=>$('shCredit').onchange?.(),120);return [...seismic,...earth].map(([id,label])=>link(id,id==='palette'?'Seismic palette':label,after))}});
}
