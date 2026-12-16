@@SEIS_INCLUDE:src/palette-position.js@@
(()=>{
 const select=document.getElementById('palette');
 const picker=document.createElement('div');picker.className='palette-picker';
 select.after(picker);select.hidden=true;select.style.display='none';select.tabIndex=-1;
 picker.innerHTML='<button type="button" class="palette-trigger" id="paletteTrigger" aria-label="Seismic color palette" aria-expanded="false" aria-controls="palettePopup"><span class="palette-swatch"></span><span class="palette-name"></span><span aria-hidden="true">▾</span></button><div class="palette-popup" id="palettePopup" hidden><input type="search" class="palette-search" placeholder="Search palettes…" aria-label="Search palettes"><div class="palette-list" role="listbox" aria-label="Color palettes"></div><div class="palette-empty" hidden>No matching palettes</div></div>';
 const trigger=picker.querySelector('.palette-trigger'),popup=picker.querySelector('.palette-popup'),search=picker.querySelector('input'),list=picker.querySelector('.palette-list'),empty=picker.querySelector('.palette-empty');
 const label=document.querySelector('label[for="palette"]');if(label)label.htmlFor='paletteTrigger';
 function gradient(name){const a=palettes[name]||palettes['Blue / red'];return 'linear-gradient(90deg,'+a.map(c=>'rgb('+c.join(',')+')').join(',')+')';}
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
 const originalPreview=palettePreview;palettePreview=function(){originalPreview();sync();};
 sync();
})();