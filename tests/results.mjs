// Results of every window in the main window: they fill the seismic panel, keep their choices, and stand in the model tree.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';
const html=await readFile(new URL('../index.html',import.meta.url)),browser=await chromium.launch(),errors=[],OUT=process.env.OUT;
async function start(three){
 const p=await browser.newPage({viewport:{width:1500,height:900}});p.setDefaultTimeout(90000);p.on('pageerror',e=>errors.push(e.message));await p.addInitScript(()=>{try{localStorage['seismodel.space.v1']??='{"first":false,"wide":false}'}catch{}});await p.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:html}):r.abort());await p.goto('http://localhost/');
 const ready=()=>p.waitForFunction(()=>D&&!busy&&!liveDirty&&!studioProjectLoading);await ready();
 await p.evaluate(three=>{for(const [k,v] of Object.entries({dim:three?'3D':'2D',lx:1200,ly:600,dx:25,dy:50,water:120,noise:0,structure:'Flat layers'}))$(k).value=v;dimensionUI();$('geoHistory').value=JSON.stringify([geologyHistory.create('dome',config(true),{height:120,rx:300,ry:300})]);setupChanged($('noise'))},three);await ready();
 const fill=o=>p.evaluate(o=>{for(const [k,v] of Object.entries(o)){const e=$(k);if(e.type==='checkbox')e.checked=v;else e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))}},o),
  shown=id=>p.waitForFunction(id=>studioResults.shown===id&&!document.querySelector('dialog[open]')&&studioResults.panels&&!$('mainResult').hidden,id),painted=()=>p.waitForFunction(()=>{const c=$('mainResultCanvas'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data,s=new Set();for(let i=0;i<d.length;i+=3996)s.add(d[i]*65536+d[i+1]*256+d[i+2]);return c.clientHeight>250&&s.size>12}),shot=async n=>{await p.waitForTimeout(250);if(OUT)await p.screenshot({path:OUT+'/'+n+'.png'})},values=()=>p.evaluate(()=>{const q=studioResults.panels[0];let s=0;for(let i=0;i<q.w;i++)for(let j=0;j<q.h;j+=3)s+=Math.abs(q.get(i,j))/q.hi;return s});
 return {p,ready,fill,shown,painted,shot,values};
}
// The wave plays over the velocity section, and in its own window.
async function film(p,id){
 await p.waitForFunction(()=>!$('mainFilm').hidden&&$('mainFilm').querySelector('button').textContent==='Pause');const at=()=>p.evaluate(()=>{const c=document.querySelector('.mr-film'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0;for(let i=3;i<d.length;i+=4)if(d[i]>40)n++;return {frame:Number($('mainFilm').querySelector('input').value),drawn:n}});
 await p.waitForFunction(()=>Number($('mainFilm').querySelector('input').value)>8);const a=await at();assert(a.drawn>500,'nothing drawn '+a.drawn);assert.equal(await p.evaluate(()=>getComputedStyle(document.querySelector('.mr-film')).backgroundColor),'rgba(0, 0, 0, 0)','the film hides the model');await p.waitForFunction(k=>Number($('mainFilm').querySelector('input').value)!==k,a.frame);
 await p.locator('#mainFilm button').first().click();const b=await at();await p.waitForTimeout(300);assert.equal((await at()).frame,b.frame);
 const [box,time,play,close]=id==='wave'?['waveLab','waveFrame','wavePlay','waveClose']:['waveVolume','w3Frame','w3Play','w3Close'];await p.locator('.mr-head button',{hasText:'Settings'}).click();assert.equal(await p.textContent('#'+play),'Pause');assert(await p.locator('#'+play).evaluate(e=>{const r=e.getBoundingClientRect();return r.top>0&&r.bottom<innerHeight}));const k=await p.inputValue('#'+time);await p.waitForFunction(([t,k])=>$(t).value!==k,[time,k]);if(OUT)await p.screenshot({path:OUT+'/film-'+box+'.png'});await p.click('#'+close);
}
async function field(){
 const {p,ready,fill,shown,painted,shot,values}=await start(true);assert(await p.evaluate(()=>$('mrSwitch').hidden));
 await p.evaluate(()=>studioFieldSurvey.open());await fill({fsKind:'Ocean-bottom nodes'});await fill({fsNodeGap:400,fsNodeLineGap:300,fsShotGap:50,fsShotLineGap:150,fsHalo:600,fsHaloY:0,fsLength:1600});await p.click('#fsRun');await shown('field');await painted();await shot('m-field');
 // The choices above the panel drive the window. The record is the same as in the window.
 assert.deepEqual(await p.$$eval('#mainResult .mr-tools [data-of]',a=>a.map(n=>n.dataset.of)),['fsShot','fsLine','fsView','fsGain']);const a=await values(),name=await p.evaluate(()=>studioResults.panels[0].title);
 await p.fill('#mainResult [data-of=fsShot]','1');await p.press('#mainResult [data-of=fsShot]','Enter');await p.waitForFunction(t=>studioResults.panels[0].title!==t,name);assert.match(await p.evaluate(()=>studioResults.panels[0].title),/^Node 1,/);assert.notEqual(await values(),a);
 assert(await p.locator('.mr-marks circle').count()===1&&await p.locator('.mr-marks rect').count()>10);
 await p.selectOption('#mainResult [data-of=fsView]','stack');await p.waitForFunction(()=>/^Stacked line/.test(studioResults.panels?.[0].title||''));await painted();await shot('m-stack');
 // A kept copy stays the same. It outlives the next model.
 await p.selectOption('#mainResult [data-of=fsView]','record');await p.waitForFunction(()=>/^Node/.test(studioResults.panels?.[0].title||''));await p.locator('.mr-head button',{hasText:'Keep'}).click();const kept=await p.evaluate(()=>studioResults.list.at(-1));assert.equal(kept.state,'kept');
 await p.locator('.mr-head button',{hasText:'Settings'}).click();assert(await p.evaluate(()=>$('fieldSurvey').open));assert(await p.isEnabled('[data-to-main=field]'));await p.click('#fsClose');
 await p.evaluate(()=>{$('freq').value=30;setupChanged($('freq'))});await ready();await p.waitForFunction(()=>studioResults.shown===null&&studioResults.list[0].state==='old');assert(await p.isHidden('#mainResult'));
 await p.selectOption('#mrSwitch','field');await p.waitForSelector('.mr-note.old');await p.locator('#proTree [role=treeitem]',{hasText:'Node 1, '}).click();await shown(kept.id);await painted();
 await p.locator('#proTree [role=treeitem]',{hasText:'Node 1, '}).locator('button').click();assert.equal(await p.evaluate(()=>studioResults.shown),null);
 // Turned off, the window stays open and the button shows the result.
 await p.evaluate(()=>studioFieldSurvey.open());await p.uncheck('#fieldSurvey [data-main-tick]');await p.click('#fsRun');await p.waitForFunction(()=>$('fsStop').hidden&&studioFieldSurvey.state==='current');await p.waitForTimeout(300);assert(await p.evaluate(()=>$('fieldSurvey').open));await p.click('[data-to-main=field]');await shown('field');
 await p.close();
}
async function waves(){
 const {p,fill,shown,painted,shot,values}=await start(false);await p.click('#dsSwitch [data-design=block]');
 await p.evaluate(()=>studioWaveLab.open());await fill({waveShots:3,waveX:300,waveStep:250,waveRecord:1,waveFreq:12});await p.click('#waveRun');await shown('wave');await painted();await shot('m-wave');assert.equal(await p.locator('.mr-marks circle').count(),1);
 await film(p,'wave');
 const a=await values();await p.selectOption('#mainResult [data-of=waveShot]','2');await p.waitForFunction(()=>$('waveShot').value==='2');assert.notEqual(await values(),a);
 // The prestack line: a click on the section chooses the gather.
 await p.click('#dsSwitch [data-design=original]');await p.evaluate(()=>studioPrestackLine.open());await p.click('#plRun');await shown('prestack');await painted();await shot('m-prestack');assert.equal(await p.evaluate(()=>studioResults.panels.length),2);const was=await p.evaluate(()=>studioPrestackLine.pick.i),box=await p.locator('#mainResultCanvas').boundingBox();
 await p.mouse.click(box.x+box.width*.12,box.y+box.height*.5);await p.waitForFunction(w=>studioPrestackLine.pick.i!==w,was);
 // The reservoir: change, before and after, and the date.
 await p.evaluate(()=>studioReservoirWindow.open());await fill({rvRocks:'Layers',rvLayer:2,rvLast:3,rvTimes:2});await p.click('#rvRun');await shown('reservoir');await p.waitForFunction(()=>studioResults.panels?.length===1);await shot('m-reservoir');assert.match(await p.evaluate(()=>studioResults.panels[0].title),/^Change after/);await p.locator('#mainResult [data-of=Show]').selectOption('two');await p.waitForFunction(()=>studioResults.panels.length===2);await painted();
 assert.equal(await p.evaluate(()=>studioResults.list.length),3);await p.locator('.mr-head button',{hasText:'Model seismic'}).click();assert(await p.isHidden('#mainResult'));await p.close();
}
async function volume(){
 const {p,fill,shown,painted,shot}=await start(true);await p.evaluate(()=>studioWaveVolume.open());await fill({w3Freq:8,w3Record:.8});await p.click('#w3Run');await shown('waves3');await painted();await film(p,'waves3');await shot('m-waves3');await p.locator('#mainResult [data-of=Show]').selectOption('map');await p.waitForFunction(()=>studioResults.panels[0].vertical===false);await painted();
 // A real section stands beside the model.
 await p.evaluate(()=>{const {c,arr}=D,n=c.nx,v=arr.slice(0,n*c.ns);studioSections.add({n,ns:c.ns,step:verticalStep(c),t0:0,values:v},{name:'Line A',source:'test',domain:c.domain})});await p.locator('#proTree [role=treeitem]',{hasText:'Line A'}).click();await shown('real');await painted();await shot('m-real');await p.close();
}
const done=await Promise.allSettled([field(),waves(),volume()]);await browser.close();for(const d of done)if(d.status==='rejected')console.log(d.reason.stack.split('\n').slice(0,6).join('\n'));assert.deepEqual(errors,[]);assert(done.every(d=>d.status==='fulfilled'));console.log('Results in the main window passed');
