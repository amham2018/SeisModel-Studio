const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('fs');
(async()=>{
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
try{
const p=await browser.newPage({viewport:{width:1366,height:768}});
const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)});
await p.setContent(fs.readFileSync('index.html','utf8'));
await p.waitForFunction(()=>D&&!liveDirty&&!busy);
assert.equal(await p.locator('#workspace .analysisNav').count(),0);
await p.selectOption('#workspaceTab',{label:'Advanced QC'},{force:true});
assert.equal(await p.inputValue('#workspaceTab'),'');
assert.equal(await p.locator('#quality > .analysisNav button').count(),8);
await p.waitForFunction(()=>!$('qSave').disabled,null,{timeout:60000});
const status=await p.innerText('#qStatus');console.log(status);
assert.match(status,/241 \/ 241/);assert.match(status,/1 shadowed/);
await p.selectOption('#qLoss','edge');await p.selectOption('#qLoss','energy');
await p.selectOption('#qLayout','Four');assert.equal(await p.locator('#qMaps figure:visible').count(),4);
await p.click('#qMeasure');await p.locator('#qMaps canvas').first().click({position:{x:23,y:50}});await p.locator('#qMaps canvas').first().click({position:{x:82,y:62}});
assert.match(await p.innerText('#qMeasurements'),/distance/);
await p.locator('#quality > .analysisNav button').nth(2).click();
assert.equal(await p.inputValue('#studyMode'),'Inversion');
for(const mode of ['Well tie','Inversion','Effect isolation','Spatial PSF','PSF metrics','Frequency sweep','Detectability']){
 await p.selectOption('#studyMode',mode);
 if(mode==='Inversion')for(let i=1;i<5;i++)await p.selectOption('#studyInv',{index:i});
 await p.waitForFunction(()=>!$('studyCSV').disabled);
 console.log(mode,(await p.innerText('#studyNote')).slice(0,70));
 assert.doesNotMatch(await p.innerText('#studyNote'),/NaN|Infinity/);
}
await p.click('#studyClose');await p.click('#qClose');
await p.waitForTimeout(200);
await p.evaluate(()=>{
 const c={...D.c,ny:3,dy:40,nx:12,dim:'3D'};
 D={...D,c,arr:D.arr.slice(0,c.nx*c.ny*c.ns)};
});
await p.dispatchEvent('#openQuality','click');await p.waitForFunction(()=>!$('qSave').disabled);
await p.click('#qCube');await p.waitForSelector('#volumeView[open]');
console.log(await p.innerText('#volumeNote'));assert.match(await p.innerText('#volumeNote'),/9 × 3 × 256/);
await p.click('#volumeClose');assert.deepEqual(errors,[]);
}finally{await browser.close()}
})();
