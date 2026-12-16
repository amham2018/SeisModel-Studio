(()=>{
 const select=document.getElementById('vpPalette');
 const picker=document.createElement('div');picker.className='palette-picker';
 select.after(picker);select.hidden=true;select.style.display='none';select.tabIndex=-1;
 picker.innerHTML='<button type="button" class="palette-trigger" id="vpPaletteTrigger" aria-label="Velocity color palette" aria-expanded="false" aria-controls="vpPalettePopup"><span class="palette-swatch"></span><span class="palette-name"></span><span aria-hidden="true">▾</span></button><div class="palette-popup" id="vpPalettePopup" hidden><input type="search" class="palette-search" placeholder="Search palettes…" aria-label="Search palettes"><div class="palette-list" role="listbox" aria-label="Color palettes"></div><div class="palette-empty" hidden>No matching palettes</div></div>';
 const trigger=picker.querySelector('.palette-trigger'),popup=picker.querySelector('.palette-popup'),search=picker.querySelector('input'),list=picker.querySelector('.palette-list'),empty=picker.querySelector('.palette-empty');
 const label=document.querySelector('label[for="vpPalette"]');if(label)label.htmlFor='vpPaletteTrigger';
 function gradient(name){if(name==='original'){const stops=[[1500,[22,39,115]],[2000,[36,115,185]],[2600,[54,194,178]],[3200,[191,217,91]],[3800,[247,173,50]],[4500,[205,69,40]],[5600,[111,22,67]]];return 'linear-gradient(90deg,'+stops.map(([v,c])=>'rgb('+c.join(',')+') '+((v-1500)/4100*100)+'%').join(',')+')';}const a=palettes[name]||palettes['Blue / red'];return 'linear-gradient(90deg,'+a.map(c=>'rgb('+c.join(',')+')').join(',')+')';}
 // Build the hidden palette list only when the user opens it.
 let items=[];
 function ensureItems(){if(items.length)return;items=[...select.options].map(o=>{const b=document.createElement('button');b.type='button';b.className='palette-option';b.setAttribute('role','option');b.dataset.value=o.value;b.innerHTML='<span class="palette-swatch" aria-hidden="true"></span><span class="palette-name"></span>';b.querySelector('.palette-swatch').style.background=gradient(o.value);b.querySelector('.palette-name').textContent=o.text;list.append(b);b.addEventListener('click',()=>{select.value=o.value;select.dispatchEvent(new Event('input',{bubbles:true}));select.dispatchEvent(new Event('change',{bubbles:true}));sync();close(true);});return b;});}
 function sync(){trigger.querySelector('.palette-swatch').style.background=gradient(select.value);trigger.querySelector('.palette-name').textContent=select.selectedOptions[0]?.text||select.value;items.forEach(b=>b.setAttribute('aria-selected',String(b.dataset.value===select.value)));}
 function filter(){const q=search.value.trim().toLowerCase();let n=0;items.forEach(b=>{b.hidden=!b.textContent.toLowerCase().includes(q);if(!b.hidden)n++;});empty.hidden=n!==0;}
 bindPalette(trigger,popup,close);
 function close(focus=false){if(!popup.hidden)popup.hidePopover?.();popup.hidden=true;trigger.setAttribute('aria-expanded','false');if(focus)trigger.focus();}
 function open(){ensureItems();sync();popup.hidden=false;trigger.setAttribute('aria-expanded','true');search.value='';filter();placePalette(trigger,popup);popup.showPopover?.();search.focus({preventScroll:true});list.querySelector('[aria-selected=true]')?.scrollIntoView({block:'nearest'});}
 trigger.addEventListener('click',()=>popup.hidden?open():close());search.addEventListener('input',filter);select.addEventListener('input',sync);select.addEventListener('change',sync);
 document.addEventListener('pointerdown',e=>{if(!picker.contains(e.target))close();});
 picker.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();close(true);return;}if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();if(popup.hidden){open();return;}const visible=items.filter(b=>!b.hidden),i=visible.indexOf(document.activeElement);visible[Math.max(0,Math.min(visible.length-1,i+(e.key==='ArrowDown'?1:-1)))]?.focus();}else if(e.key==='Enter'&&document.activeElement===search){e.preventDefault();items.find(b=>!b.hidden)?.click();}});
 picker.addEventListener('focusout',()=>setTimeout(()=>{if(!picker.contains(document.activeElement))close();},0));
 // Also synchronize programmatic project loads that do not dispatch input.
 const originalModel=model;model=function(){sync();return originalModel.apply(this,arguments);};
 sync();
})();