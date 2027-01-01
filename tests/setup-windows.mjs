// Advanced wavelet and method windows: preview, Apply, Cancel, and effect on the section.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {readFile,mkdir} from 'node:fs/promises';
const html=await readFile(new URL('../index.html',import.meta.url)),browser=await chromium.launch(),shots=process.env.OUT;if(shots)await mkdir(shots,{recursive:true});
try{
 const page=await browser.newPage({viewport:{width:1500,height:900}}),errors=[];page.setDefaultTimeout(30000);page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:html}):r.abort());await page.goto('http://localhost/');
 const ready=()=>page.waitForFunction(()=>D&&!busy&&!liveDirty);await ready();
 const keep=()=>page.evaluate(()=>{window.kept=D.arr.slice();window.keptD=D;}),changed=()=>page.evaluate(()=>{let e=0,q=0;kept.forEach((v,i)=>{e+=(v-D.arr[i])**2;q+=v*v;});return Math.sqrt(e/q);}),home=()=>page.evaluate(()=>['wave','freq','wavePhase','ormsbyControls'].map(k=>$(k).closest('dialog,section').id).join());
 await page.evaluate(()=>{$('noise').value=0;$('noise').dispatchEvent(new Event('change',{bubbles:true}));});await ready();await keep();
 await page.locator('[data-step="2"]').dispatchEvent('click');const place=await home();
 // Cancel keeps the section, the values and the panel.
 await page.locator('#waveSetupOpen').click();assert.match(await home(),/waveSetup/);
 await page.locator('#srcGhost').selectOption('On');await page.locator('#freq').fill('33');await page.waitForFunction(()=>$('waveSetupFacts').textContent.includes('Source ghost delay8.0 ms'));
 await page.waitForTimeout(1100);assert.equal(await page.evaluate(()=>liveDirty||busy),false,'Edits stay in the window');
 await page.keyboard.press('Escape');assert.equal(await page.evaluate(()=>val('srcGhost')+val('freq')),'Off'+await page.evaluate(()=>D.c.freq));assert.equal(await home(),place);await page.waitForTimeout(1100);assert.equal(await page.evaluate(()=>liveDirty||busy),false,'Cancel starts nothing');assert.equal(await changed(),0);
 // Bad values stay in the window with a reason.
 await page.locator('#waveSetupOpen').click();await page.locator('#waveSetupPreset').selectOption('Conventional marine streamer');await page.locator('#srcDepth').fill('0');await page.locator('#waveSetup [type=submit]').click();
 assert.match(await page.locator('#waveSetup .setupError').textContent(),/Check Source depth/);await page.locator('#srcDepth').fill('6');await page.waitForTimeout(200);
 if(shots)await page.screenshot({path:shots+'/waveSetup.png'});
 const [file]=await Promise.all([page.waitForEvent('download'),page.locator('#waveSetupExport').click()]);const text=await readFile(await file.path(),'utf8');
 await page.locator('#waveSetup [type=submit]').click();assert.equal(await page.evaluate(()=>$('waveSetup').open),false);await page.waitForFunction(()=>D!==keptD);await ready();assert(await changed()>.3);
 assert.deepEqual(await page.evaluate(()=>[...document.querySelectorAll('[data-source]')].map(n=>n.checked)),[true,true,true,true,false,true]);assert.match(await page.locator('#sourceNote').textContent(),/Source at 6 m.*Receiver at 8 m.*Bubble 87 ms/);
 if(shots)await page.screenshot({path:shots+'/wavePanel.png'});
 // The exported signature, loaded as a measured one, gives the same pulse.
 assert(await page.evaluate(text=>{const c=setupReading(),rows=text.split('\n').slice(1).filter(Boolean).map(r=>r.split(',').map(Number)),d=(rows[1][0]-rows[0][0])/1000,m={wave:'Custom',waveSamples:d+'|'+rows.map(r=>r[1]).join(',')},peak=rows.reduce((a,r)=>Math.abs(r[1])>Math.abs(a[1])?r:a)[0]/1000;let e=0,q=0;for(let t=-.03;t<.2;t+=.001){const a=waveValue(c,t+peak),b=waveValue(m,t);e+=(a-b)**2;q+=a*a;}return Math.sqrt(e/q);},text)<.02);
 // The same signature reaches the other engines and survives a saved project.
 assert(await page.evaluate(async()=>{const go=async o=>{for(const [k,v] of Object.entries(o)){$(k).value=v;setupChanged($(k));}while(busy||liveDirty)await new Promise(r=>setTimeout(r,30));return D.arr.slice();};const on=await go({modelMethod:'psf'}),off=await go({srcGhost:'Off',srcRecGhost:'Off',srcBubble:'Off'});await go({srcGhost:'On',srcRecGhost:'On',srcBubble:'On'});let e=0,q=0;on.forEach((v,i)=>{e+=(v-off[i])**2;q+=off[i]**2;});return Math.sqrt(e/q);})>.2);
 assert.equal(await page.evaluate(()=>{const c=normalizeProject({c:JSON.parse(JSON.stringify(config()))}.c);return (c.c||c).srcGhost;}),'On');
 // Every wavelet draws its own pulse at once, with the values it starts with. Decimals are welcome.
 await page.locator('#waveSetupOpen').click();{const seen=new Set();for(const w of (await page.locator('#waveSetup #wave option').allTextContents()).filter(w=>w!=='Custom')){await page.locator('#waveSetup #wave').selectOption(w);await page.waitForTimeout(150);assert.equal(await page.locator('#waveSetup .setupError').textContent(),'',w);seen.add(await page.evaluate(()=>$('waveSetupTime').toDataURL()))}assert(seen.size>=9,'Own pictures '+seen.size);
  await page.locator('#waveSetup #wave').selectOption('Ormsby');await page.locator('#f1').fill('4.5');await page.waitForTimeout(150);assert.equal(await page.locator('#waveSetup .setupError').textContent(),'');await page.locator('#waveSetup [type=submit]').click();await page.waitForFunction(()=>D?.c.wave==='Ormsby'&&D.c.f1===4.5&&!busy&&!liveDirty);await page.evaluate(()=>{$('wave').value='Ricker';setupChanged($('wave'))});await ready()}
 // Quick switch, then the method window.
 await page.locator('[data-source=srcArray]').uncheck();assert.equal(await page.evaluate(()=>val('srcArray')),'Off');await ready();
 await page.locator('#methodSetupOpen').click();await page.waitForFunction(()=>$('methodSetupFacts').textContent.includes('Lateral node spacing'));const spacing=()=>page.evaluate(()=>parseFloat($('methodSetupFacts').textContent.split('Lateral node spacing')[1])),wide=await spacing();
 await page.locator('#engineLateral').fill('0.5');await page.waitForFunction(w=>parseFloat($('methodSetupFacts').textContent.split('Lateral node spacing')[1])<w,wide);
 await page.locator('#engineLateral').fill('0.1');await page.locator('#methodSetup [type=submit]').click();assert.match(await page.locator('#methodSetup .setupError').textContent(),/0, or 0.3/);
 await page.locator('#engineLateral').fill('0.5');await page.waitForTimeout(200);if(shots)await page.screenshot({path:shots+'/methodPsf.png'});await page.locator('#methodSetup [type=submit]').click();await page.waitForFunction(()=>D?.c.engineLateral===.5&&!busy&&!liveDirty);assert.equal(await page.evaluate(()=>$('enginePanel').closest('section').id),'step2');
 // Finite differences: estimates only, then cancel.
 await page.evaluate(()=>{$('liveUpdate').click();$('modelMethod').value='erm';setupChanged($('modelMethod'));});await page.locator('#methodSetupOpen').click();await page.locator('#enginePoints').fill('8');await page.locator('#engineCourant').fill('60');await page.waitForFunction(()=>/Points per shortest wavelength([89]|1\d)/.test($('methodSetupFacts').textContent)).catch(async e=>{throw Error('Facts: '+await page.evaluate(()=>$('methodSetupFacts').textContent+' / '+$('methodSetup').open+' / '+val('enginePoints')+' / '+$('status').textContent))});if(shots)await page.screenshot({path:shots+'/methodErm.png'});
 await page.locator('#methodSetup .setupReset').click();assert.equal(await page.evaluate(()=>val('enginePoints')),'0');await page.locator('#methodSetup .setupCancel').click();await page.waitForTimeout(150);assert.equal(await page.evaluate(()=>val('enginePoints')+val('engineLateral')),'00.5','Cancel brings both values back');
 for(const m of ['convolution','eikonal']){await page.evaluate(m=>{$('modelMethod').value=m;setupChanged($('modelMethod'));},m);await page.locator('#methodSetupOpen').click();assert(await page.locator('#methodSetupText').textContent());await page.waitForFunction(want=>$('rayCount').checkVisibility()===want,m==='eikonal').catch(async()=>{throw Error(m+': '+await page.evaluate(()=>{const a=[];for(let n=$('rayCount');n;n=n.parentElement)a.push(n.tagName+'#'+n.id+(n.hidden?' hidden':'')+' '+getComputedStyle(n).display);return a.join(' < ')+' / '+val('modelMethod')+' / '+$('methodSetup').open+' / '+busy+' / '+$('status').textContent}))});await page.locator('#methodSetup .setupCancel').click();await page.waitForTimeout(150);}
 // Narrow screen.
 await page.setViewportSize({width:390,height:800});await page.evaluate(()=>$('waveSetupOpen').click());await page.waitForTimeout(300);assert(await page.evaluate(()=>$('waveSetup').scrollWidth<=$('waveSetup').clientWidth+1));if(shots)await page.screenshot({path:shots+'/waveNarrow.png'});
 assert.deepEqual(errors,[]);console.log('Setup window checks passed');
}finally{await browser.close();}
