import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
try {
 const p=await browser.newPage({reducedMotion:'reduce',viewport:{width:2048,height:954}});
 const errors=[];
 p.on('pageerror',error=>errors.push(error.message));
 const html=await readFile(new URL('../index.html',import.meta.url));
 await p.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:html}):r.abort());
 await p.goto('http://localhost/');await p.evaluate(()=>window.studioShell?.parameters(true));
 await p.waitForFunction(()=>!busy&&D&&!liveDirty);
 await p.evaluate(()=>document.fonts.ready);
await p.evaluate(()=>$('planOpen').click());
 await p.waitForSelector('#surveyDesigner',{state:'visible'});
assert(await p.isVisible('#surveyDesigner'));
for(const option of await p.locator('#planProfiles option').evaluateAll(es=>es.slice(1).map(e=>e.value))){
 await p.selectOption('#planProfiles',option);
 assert(await p.isEnabled('#planApply'),option);
}
 await p.fill('#planTargets input:last-of-type >> nth=4','1');
 assert(await p.isDisabled('#planApply'));
 await p.fill('#planTargets input:last-of-type >> nth=4','256');
 await p.fill('#planName','Target');
 await p.click('#planSave');
 await p.click('#planCancel');
 assert.equal(await p.inputValue('#dim'),'2D');
 await p.reload();
 await p.waitForFunction(()=>!busy&&D&&!liveDirty);
 await p.evaluate(()=>$('planOpen').click());
 await p.waitForSelector('#surveyDesigner',{state:'visible'});
 await p.selectOption('#planProfiles','user/Target');
 await p.evaluate(()=>document.getElementById('liveUpdate').checked=false);
 await p.click('#planApply');
 await p.waitForSelector('#surveyDesigner',{state:'hidden',timeout:5000});
 assert.equal(await p.inputValue('#nx'),'161');
 assert.equal(await p.inputValue('#ny'),'81');
 assert.equal(await p.inputValue('#dz'),'2');
 await p.evaluate(()=>{const el=document.getElementById('domain');el.value='Time';el.dispatchEvent(new Event('change',{bubbles:true}))});
 await p.setViewportSize({width:390,height:844});
 await p.evaluate(()=>document.getElementById('planOpen').click());
 await p.waitForSelector('#surveyDesigner');
 await p.click('#planSuggest');
 assert(await p.locator('#surveyDesigner').evaluate(e=>e.scrollWidth<=e.clientWidth+1));
 await p.click('#planApply');
 assert.equal(await p.inputValue('#dt'),'6.5');
 assert.deepEqual(errors,[]);
 console.log('Survey designer checks passed');
}finally{await browser.close()}
