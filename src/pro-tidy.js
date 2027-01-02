/* A quiet window: one line for each panel. What is needed now and then folds away behind one button. */
const tidyKey='seismodel.tidy.v1',tidy={stages:false,hints:false,resultTools:false};try{Object.assign(tidy,JSON.parse(localStorage.getItem(tidyKey))||{})}catch{}
function wearTidy(){for(const k of Object.keys(tidy))tidy[k]?root.dataset[k]='':delete root.dataset[k]}
function tidyFlip(k){tidy[k]=!(k in root.dataset);wearTidy();try{localStorage.setItem(tidyKey,JSON.stringify(tidy))}catch{}grow();redraw();states()}
wearTidy();window.studioTidy={flip:tidyFlip,on:k=>k in root.dataset};
// The header of a section: display settings, and the menu of a right click.
const headButton=(label,ic,f)=>{const b=make('button',{type:'button',className:'head-icon',title:label,innerHTML:icon(ic),onclick:f});b.setAttribute('aria-label',label);return b};
for(const [n,cv,name] of [[strips[0],seismic,'Seismic'],[strips[1],earth,'Earth']]){
 const show=headButton(name+' display settings','sliders',()=>{if(paired())foldDisplay(!n.open);else{n.open=!n.open;states()}}),more=headButton(name+' functions','more',e=>{const r=more.getBoundingClientRect();openMenu({preventDefault(){},stopPropagation(){},target:cv,currentTarget:cv,clientX:r.left,clientY:r.bottom,detail:e.detail},null)});
 show.setAttribute('aria-expanded','false');n.addEventListener('toggle',()=>{show.setAttribute('aria-expanded',String(n.open));redraw()});n.previousElementSibling.append(show,more);
}
// The value under the pointer stands in the status bar.
{const at=by('cursor');at.title='';by('wsCoordinates').replaceWith(at,Object.assign(by('wsCoordinates'),{hidden:true}))}
// The search of the settings opens from their header.
{const find=headButton('Find a setting','search',()=>{const on=aside.classList.toggle('finding');find.setAttribute('aria-pressed',String(on));if(on)by('wsFieldSearch').focus()});find.setAttribute('aria-pressed','false');closer.before(find)}
