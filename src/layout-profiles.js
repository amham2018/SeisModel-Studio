// Included in the shell closure so changing a layout never reloads the model.
const placement=node('label',null,options,'Properties panel');
const side=node('select','wsSide',placement);
side.add(new Option('Right','right'));side.add(new Option('Between the plots','middle'));side.add(new Option('Left','left'));
const orderLabel=node('label',null,options,'Plot order');
const plotOrder=node('select','wsPlotOrder',orderLabel);
plotOrder.add(new Option('Seismic first','seismic'));plotOrder.add(new Option('Earth model first','earth'));
function placementSettings(){
 side.value=['left','middle'].includes(preferences.side)?preferences.side:'right';
 root.dataset.plotOrder=plotOrder.value=preferences.plotOrder==='earth'?'earth':'seismic';
 // The middle column needs both plots side by side. Otherwise Properties sits beside the plot on view.
 const view=root.dataset.layout,main=article.querySelector('.seismic-section'),both=view==='split'&&!main.classList.contains('studio-result-inactive')&&!root.dataset.focus&&!narrow.matches&&!inspector.hidden;
 const first=preferences.plotOrder==='earth'?'earth':'seismic';
 root.dataset.inspectorSide=side.value!=='middle'?side.value:both?'middle':['seismic','earth'].includes(view)&&view!==first&&!main.classList.contains('studio-result-inactive')?'left':'right';
}
placementSettings();
side.onchange=plotOrder.onchange=()=>{
 preferences.side=side.value;preferences.plotOrder=plotOrder.value;
 placementSettings();persist();resize();
};
const profiles=node('section','wsProfiles');
shortcuts.before(profiles);
node('strong',null,profiles,'Saved layouts');
const selectRow=node('div',null,profiles);
const chooser=node('select','wsProfileList',selectRow);
chooser.setAttribute('aria-label','Saved layout');
const nameRow=node('div',null,profiles);
const title=node('input','wsProfileName',nameRow);
title.maxLength=40;title.placeholder='New layout name';title.setAttribute('aria-label','New layout name');
const message=node('output','wsProfileMessage',profiles);
const named=node('optgroup',null,preset);
named.label='Saved layouts';
const profilesList=Array.isArray(preferences.layouts)?preferences.layouts.filter(p=>p&&typeof p.name==='string'&&p.state&&Object.hasOwn(layoutButtons,p.state.layout)):[];
function layoutState(){
 return {layout:preferences.layout,width:preferences.width||292,rail:preferences.rail||182,ratio:preferences.ratio||56,
  explorer:preferences.explorer!==false,inspector:preferences.inspector!==false,side:side.value,plotOrder:plotOrder.value,
  density:density.value,textSize:by('wstextSize').value,fieldHeight:by('wsfieldHeight').value,
  tabs:tv.map(t=>t.dataset.result),groups:[models,tools,data].map(el=>el.open)};
}
function restoreLayout(state){
 for(const prop of ['width','ratio','rail','explorer','inspector','side','plotOrder'])preferences[prop]=state[prop];
 if(['compact','standard','comfortable'].includes(state.density))setDensity(state.density);
 for(const prop of ['textSize','fieldHeight']){
  const field=by('ws'+prop);
  if([...field.options].some(o=>o.value===state[prop])){field.value=state[prop];field.onchange()}
 }
 if(Array.isArray(state.tabs)){
  preferences.tabs=state.tabs;
  for(const id of state.tabs){const tab=tv.find(b=>b.dataset.result===id);if(tab)tabs.append(tab)}
  tv.splice(0,tv.length,...tabs.querySelectorAll('[data-result]'));
 }
 if(Array.isArray(state.groups))[models,tools,data].forEach((el,i)=>el.open=!!state.groups[i]);
 placementSettings();sizes();refreshPanels();layout(state.layout);
}
function applyNamed(i){
 const p=profilesList[i];if(!p)return;
 restoreLayout(p.state);chooser.value=String(i);message.textContent='Applied '+p.name;
}
const use=button(selectRow,'wsProfileApply','Apply',null,()=>{applyNamed(chooser.value);settings.close()},true);
const remove=button(selectRow,'wsProfileRemove','Remove',null,()=>{
 const i=chooser.selectedIndex;
 if(i<0)return;
 const previous=profilesList.splice(i,1)[0];
 if(!saveProfiles()){profilesList.splice(i,0,previous);return}
 listProfiles();message.textContent='Removed '+previous.name;
 undo.hidden=false;
 undo.onclick=()=>{
  if(profilesList.some(p=>p.name.toLowerCase()===previous.name.toLowerCase())){message.textContent='Name already used';return}
  profilesList.splice(i,0,previous);
  if(!saveProfiles()){profilesList.splice(i,1);return}
  listProfiles(i);undo.hidden=true;message.textContent='Restored '+previous.name;
 };
},true);
const undo=button(profiles,'wsUndoLayout','Undo removal',null,null,true);undo.hidden=true;
function saveProfiles(){
 preferences.layouts=profilesList;
 try{localStorage.setItem(key,JSON.stringify(preferences));return true}
 catch{message.textContent='Browser storage unavailable. Layout was not saved.';return false}
}
function listProfiles(i=0){
 chooser.replaceChildren();named.replaceChildren();
 profilesList.forEach((p,k)=>{
  chooser.add(new Option(p.name,k));named.append(new Option(p.name,'saved-'+k));
 });
 if(profilesList.length)chooser.selectedIndex=Math.min(i,profilesList.length-1);
 else chooser.add(new Option('No layouts saved',''));
 chooser.disabled=use.disabled=remove.disabled=named.hidden=!profilesList.length;
}
function addLayout(){
 const name=title.value.trim();
 if(!name){message.textContent='Enter a name for the new layout.';title.focus();return}
 if(profilesList.some(p=>p.name.toLowerCase()===name.toLowerCase())){message.textContent='Choose a different name.';return}
 profilesList.push({name,state:layoutState()});
 if(!saveProfiles()){profilesList.pop();return}
 listProfiles(profilesList.length-1);title.value='';message.textContent='Saved '+name+' on this device';
}
button(nameRow,'wsProfileSave','Save layout','save',addLayout,true);
title.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();addLayout()}};
listProfiles();
