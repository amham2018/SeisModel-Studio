// Right click and View settings on every seismic and velocity display.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright'),browser=await chromium.launch(),html=await readFile(new URL('../index.html',import.meta.url));
const start=async()=>{const p=await browser.newPage({reducedMotion:'reduce',storageState:{cookies:[],origins:[{origin:'http://localhost',localStorage:[{name:'studio-results-main',value:'off'}]}]},viewport:{width:1500,height:950}}),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:html}):r.abort());await p.goto('http://localhost/');await p.waitForFunction(()=>D&&!busy&&!liveDirty,null,{timeout:60000});return {p,errors}};
const hash=(p,s)=>p.evaluate(s=>{const c=document.querySelector(s),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let h=0;for(let i=0;i<d.length;i++)h=(h*31+d[i])|0;return h},s);
const rightClick=async(p,s)=>{await p.locator(s).first().scrollIntoViewIfNeeded();await p.locator(s).first().click({button:'right'})};
const settle=p=>p.waitForTimeout(250);
// The picture once it passes the test, or after 15 s: a busy machine redraws late.
const picture=async(p,s,ok)=>{let h;for(const end=Date.now()+15000;;){await settle(p);h=await hash(p,s);if(ok(h)||Date.now()>end)return h}};
// Each field changes the picture and Reset brings the first picture back.
const works=async(p,s,fields,{reset=true}={})=>{
 await settle(p);const first=await hash(p,s);await rightClick(p,s);assert(await p.locator('#viewMenu').isVisible(),s+': menu');await p.locator('#viewMenu button',{hasText:'View settings'}).click();const panel=p.locator('#viewSettings');assert(await panel.isVisible(),s+': settings');assert(!await p.locator('#viewMenu').count(),s);
 await settle(p);assert.equal(await hash(p,s),first,s+': opening the settings leaves the picture as it was');let last=first;
 for(const [label,value] of fields){const n=panel.getByLabel(label,{exact:true}).and(p.locator("input,select"));if(value===true||value===false)await n.setChecked(value);else if(await n.evaluate(n=>n.localName)==='select')await n.selectOption(value);else await n.evaluate((n,v)=>{n.value=v;n.dispatchEvent(new Event('input'));n.dispatchEvent(new Event('change'))},value);const was=last,now=await picture(p,s,h=>h!==was);await settle(p);assert.notEqual(now,last,s+': '+label);last=await hash(p,s)}
 if(reset){await panel.locator('button',{hasText:'Reset'}).click();assert.equal(await picture(p,s,h=>h===first),first,s+': reset')}
 await p.keyboard.press('Escape');assert(!await panel.count(),s+': Escape closes the settings');
};
const seismic=[['Palette','viridis'],['Gain','9'],['Polarity','-1']],rock=[['Velocity palette','jet'],['Minimum','2500'],['Maximum','3000']];
const windows=async()=>{
 const {p,errors}=await start();
 // The main sections open their own strip.
 for(const [cv,strip] of [['#view','advancedDisplay'],['#model','propertyDisplay']]){await rightClick(p,cv);const first=p.locator('#proMenu [role=menuitem]').first();assert.equal((await first.textContent()).trim(),'View settings');await first.click();await settle(p);assert(await p.evaluate(id=>document.getElementById(id).open,strip),strip);await p.evaluate(()=>{for(const id of ['advancedDisplay','propertyDisplay'])document.getElementById(id).open=false});await settle(p)}
 const open=async(id,f)=>{await p.evaluate(f);await p.waitForFunction(id=>document.getElementById(id).open,id);await p.waitForTimeout(900)},shut=async id=>{assert(await p.evaluate(id=>document.getElementById(id).open,id),id+' stays open');await p.evaluate(id=>document.getElementById(id).close(),id)};
 await open('transformLab',()=>openTransformLab('tpFk'));for(const id of ['tlInput','tlOutput'])await works(p,'#'+id,seismic);await shut('transformLab');
 await open('modelLab',()=>studioModelLab.open('resolution'));await works(p,'#slMap',[['Velocity palette','jet']]);await works(p,'#slB',seismic);await shut('modelLab');
 await open('geologyBuilder',()=>$('geologyOpen').click());await works(p,'#geoView',[['Palette','jet'],['Minimum','2500'],['Maximum','3000']]);await shut('geologyBuilder');
 await open('faultGallery',()=>studioFaultGallery.open());await p.waitForFunction(()=>!document.querySelector('#fgSave').disabled,null,{timeout:60000});await works(p,'.fgViews canvas',seismic);await shut('faultGallery');
 await open('trainingSet',()=>studioTrainingSet.open());await p.evaluate(()=>{$('rdCount').value=1;return studioTrainingSet.examples()});await p.selectOption('#tdLayer','none');await works(p,'.tdView canvas',seismic);await shut('trainingSet');
 // The settings follow their window, stay inside the screen and go away with it.
 await open('transformLab',()=>openTransformLab('tpFk'));await rightClick(p,'#tlOutput');assert.equal(await p.evaluate(()=>document.activeElement.id),'viewMenu');await p.keyboard.press('ArrowDown');await p.keyboard.press('ArrowUp');await p.keyboard.press('Enter');
 const box=()=>p.locator('#viewSettings').boundingBox(),a=await box(),c=await p.locator('#tlOutput').boundingBox();assert(a.x>=0&&a.y>=0&&a.y+a.height<=c.y+1,'Above its display');
 const h=await p.locator('#viewSettings header').boundingBox();await p.mouse.move(h.x+60,h.y+10);await p.mouse.down();await p.mouse.move(h.x+100,h.y+110,{steps:3});await p.mouse.up();const b=await box();assert(Math.abs(b.x-a.x-40)<3&&Math.abs(b.y-a.y-100)<3,'Moved');
 await p.evaluate(()=>transformLab.close());await settle(p);assert.equal(await p.locator('#viewSettings').count(),0);
 // The menu closes with Escape or a click elsewhere. Its window stays open.
 await open('transformLab',()=>openTransformLab('tpFk'));await rightClick(p,'#tlInput');await p.keyboard.press('Escape');assert.equal(await p.locator('#viewMenu').count(),0);await rightClick(p,'#tlInput');await p.mouse.click(5,5);assert.equal(await p.locator('#viewMenu').count(),0);await shut('transformLab');
 // Save picture.
 await open('geologyBuilder',()=>$('geologyOpen').click());await rightClick(p,'#geoView');const [file]=await Promise.all([p.waitForEvent('download'),p.locator('#viewMenu button',{hasText:'Save picture'}).click()]);assert.equal(file.suggestedFilename(),'geological_model.png');await shut('geologyBuilder');
 assert.deepEqual(errors,[]);await p.close();
};
const waves=async()=>{
 const {p,errors}=await start();
 // Wave equation: the gather opens its own controls, the movie has wave and rock colours.
 await p.evaluate(()=>{$('wsWave').click();$('waveRun').click()});await p.waitForFunction(()=>/^Complete/.test($('waveStatus').textContent),null,{timeout:200000});await p.evaluate(()=>{$('waveFrame').value=Math.round($('waveFrame').max/2);$('waveFrame').dispatchEvent(new Event('input',{bubbles:true}))});
 await works(p,'#waveMovie',[['Wave gain','1.5'],['Polarity','-1'],...rock]);await works(p,'#waveMovie',[['Wave palette','jet'],['Velocity palette','original']]);
 await rightClick(p,'#waveGather');await p.locator('#viewMenu button',{hasText:'View settings'}).click();assert(await p.evaluate(()=>$('waveGather').closest('dialog').querySelector('.rv-more').open),'Controls of the gather');assert(!await p.locator('#viewSettings').count());await p.evaluate(()=>$('waveGather').closest('dialog').close());
 assert.deepEqual(errors,[]);await p.close();
};
const volume=async()=>{
 const {p,errors}=await start(),set=v=>p.evaluate(v=>{for(const [k,x] of Object.entries(v)){$(k).value=x;for(const t of ['input','change'])$(k).dispatchEvent(new Event(t,{bubbles:true}))}},v);
 // 3D wave equation on a small survey.
 await set({dim:'3D',lx:1000,ly:800,dx:25,dy:25,structure:'Flat layers',noise:0,water:0});await settle(p);await p.waitForFunction(()=>D&&!busy&&!liveDirty);
 await p.evaluate(()=>studioWaveVolume.open());await set({w3Freq:8,w3Record:.4,w3Accuracy:'Fast',w3Depth:700,w3GX:50,w3GY:50,w3X:500,w3Y:400});await p.click('#w3Run');await p.waitForFunction(()=>studioWaveVolume.result&&$('w3Stop').hidden,null,{timeout:120000});await p.evaluate(()=>{$('w3Frame').value=Math.round($('w3Frame').max/2);$('w3Frame').dispatchEvent(new Event('input',{bubbles:true}))});await works(p,'#w3Cube',[['Wave palette','jet'],['Polarity','-1'],['Wave gain (dB)','12'],['Velocity palette','jet'],['Minimum','1700'],['Maximum','2300'],['Velocity',false]]);await works(p,'#w3InX',[['Gain (dB)','12'],['Palette','viridis'],['Polarity, all sections','-1']]);await p.evaluate(()=>$('w3Cube').closest('dialog').close());
 // 3D view: sections.
 await p.evaluate(()=>$('openVolume').click());await settle(p);await works(p,'#volumeScene',[['Palette','viridis'],['Polarity','-1'],['Gain','3']],{reset:false});await p.locator('#volumeClose').click();
 assert.deepEqual(errors,[]);await p.close();
};
const quality=async()=>{
 const {p,errors}=await start();
 await p.evaluate(()=>$('openQuality').click());await p.waitForFunction(()=>$('qStatus').textContent.includes('bins'),null,{timeout:120000});
 await rightClick(p,'#qMaps canvas');await p.locator('#viewMenu button',{hasText:'View settings'}).click();assert(await p.evaluate(()=>qFlat.open));await p.locator('#viewSettings').getByLabel('Palette',{exact:true}).selectOption('Grayscale');assert.equal(await p.inputValue('#flatColor'),'Grayscale');await p.keyboard.press('Escape');assert(await p.evaluate(()=>qFlat.open));await p.evaluate(()=>{qFlat.close();quality.close()});
 assert.deepEqual(errors,[]);await p.close();
};
const lists=async()=>{
 const {p,errors}=await start();
 // Previews in windows share the settings of the main sections.
 await p.evaluate(()=>studioMenu.functions.Effects.find(([n])=>n==='Noise')[2]());await p.waitForTimeout(900);
 for(const [plot,label,value,id] of [['seismic','Palette','viridis','palette'],['velocity','Property palette','jet','vpPalette']]){const s='#workspace>aside [data-plot='+plot+']';if(!await p.locator(s).isVisible())await p.locator('#workspace>aside .pro-win-show',{hasText:'Velocity'}).click();await rightClick(p,s);await p.locator('#proMenu [role=menuitem]').first().click();const was=await hash(p,s);await p.locator('#viewSettings').getByLabel(label,{exact:true}).and(p.locator("input,select")).selectOption(value);assert.equal(await p.inputValue('#'+id),value);await settle(p);assert.notEqual(await hash(p,s),was,plot+' preview follows');await p.keyboard.press('Escape');assert(await p.locator(s).isVisible(),'The window stays')}
 // Every seismic and velocity canvas of the page is known to the menu.
 const missing=await p.evaluate(()=>['tunSection','largeViewCanvas','labCanvas','v50Canvas','rdPlot','sg47Geo','sg47Seis','pre46Canvas','waveGather'].filter(id=>!$(id)));assert.deepEqual(missing,[]);
 const known=['waveMovie','w3Cube','w3InX','w3InY','w3Slice','tlInput','tlOutput','tlRemoved','slMap','slA','slB','slC','slD','geoView','mcPlot','rsPlot','flatPlot','qScene','volumeScene','wtTracks','dem48Canvas','studioRGBCanvas','shPicture','sPlot','plSection','plGather','plStrip','rvOne','rvTwo','rvDiff','fsRecord'];assert.deepEqual(await p.evaluate(ids=>ids.filter(id=>!$(id)||!studioDisplays.entry($(id))),known),[]);
 // Their settings open without an error, whether or not a result is shown.
 assert.deepEqual(await p.evaluate(ids=>ids.filter(id=>{const d=studioDisplays.entry($(id));if(d.open)return false;const f=d.fields($(id)).filter(Boolean);return id!=='dem48Canvas'&&(!f.length||f.some(q=>!q.label||q.get()===undefined))}),known),[]);
 // The random model preview and the picture for sharing.
 await p.evaluate(()=>studioShare.open());await works(p,'#shPicture',[['Seismic palette','gray'],['Gain','4']],{reset:false});
 assert.deepEqual(errors,[]);await p.close();
};
const cases={windows,waves,volume,quality,lists},only=process.argv[2];await Promise.all((only?[only]:Object.keys(cases)).map(k=>cases[k]()));await browser.close();console.log('PASS view settings on every seismic and velocity display');
