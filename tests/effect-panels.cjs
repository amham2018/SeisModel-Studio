const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
 try{
 const page=await browser.newPage({viewport:{width:1440,height:940}});
 page.setDefaultTimeout(6000);
 const errors=[];
 page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)});
 await page.setContent(require('fs').readFileSync('index.html','utf8'));
 await page.dispatchEvent('[data-step="3"]','click');
 const help=page.locator('#effectsPanel .studio-help-trigger');
 assert.equal(await help.count(),13);
 for(const btn of await help.all()){
    await btn.click();
    const content=page.locator('#'+await btn.getAttribute('aria-controls'));
    assert.ok(await content.isVisible());
    assert.equal(await page.locator('#effectsPanel details[open]').count(),0);
    await page.keyboard.press('Escape');
    assert.ok(!await content.isVisible());
 }
 for(const [id,add,del] of [['faultEffects','labFaultAdd','labFaultDelete'],['bodyEffects','rdAdd','rdDelete']]){
    const summary=page.locator('#effectsPanel #'+id+' summary');
    const badge=summary.locator('.effect-count');
    assert.equal(await badge.innerText(),'Off');
    assert.ok(await badge.isVisible());
    await summary.click();
    await page.click('#'+add);
    await page.waitForFunction(id=>document.querySelector('#'+id+' summary .effect-count').textContent==='1 active',id);
    await page.click('#'+del);
    await page.waitForFunction(id=>document.querySelector('#'+id+' summary .effect-count').textContent==='Off',id);
    await summary.click();
 }
 assert.deepEqual(errors,[]);
 console.log('Panels, inactive badges and add/delete passed');
 }finally{await browser.close()}
})();
