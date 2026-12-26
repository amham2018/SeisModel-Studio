const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
 try{
    const page=await browser.newPage({viewport:{width:1440,height:900}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.setContent(fs.readFileSync('index.html','utf8'));
    await page.waitForFunction(()=>D&&!busy&&!liveDirty);
    await page.dispatchEvent('[data-step="3"]','click');
    assert.equal(await page.locator('#step3 #geologicalBodies').count(),1);
    await page.click('#marineGhosts summary');
    for(const id of ['ghost','receiverGhost']){
        await page.click('#'+id+'Switch');
        assert.equal(await page.inputValue('#'+id),'50');
        await page.click('#'+id+'Switch');
        assert.equal(await page.innerText('[data-effect-value="'+id+'"]'),'Off');
    }
    await page.dispatchEvent('[data-step="1"]','click');
    await page.selectOption('#structure',{label:'Flat layers'},{force:true});
    await page.waitForFunction(()=>D.c.structure==='Flat layers'&&!liveDirty&&!busy);
    await page.dispatchEvent('#openQuality','click');
    await page.waitForFunction(()=>!$('qSave').disabled);
    await page.selectOption('#qBed','0');
    const ready=page.waitForEvent('download');
    await page.click('#qSave');
    const csv=fs.readFileSync(await (await ready).path(),'utf8').split('\n');
    assert.ok(csv.length>2);
    const summaryDownload=page.waitForEvent('download');
    await page.click('#qSummaryJSON');
    const summary=JSON.parse(fs.readFileSync(await (await summaryDownload).path(),'utf8'));
    const records=csv.slice(1).map(line=>line.split(','));
    assert.equal(summary.applicationVersion,await page.locator('meta[name="version"]').getAttribute('content'));
    assert.equal(summary.reflector,1);
    assert.equal(summary.selectedTargets,records.length);
    assert.deepEqual(summary.sampling.crosslines,records.map(r=>+r[27]));
    const total=i=>records.reduce((sum,r)=>sum+Number(r[i]),0);
    assert.equal(summary.requestedPairs,total(17));
    assert.equal(summary.tracedPairs,total(8));
    assert.equal(summary.coveragePercent,100*total(8)/total(17));
    for(const [flag,count] of Object.entries(summary.picks))
        assert.equal(count,records.filter(r=>r[21]===flag).length);
    const shifts=records.filter(r=>r[21]==='matched'&&r[16]!=='').map(r=>Math.abs(+r[16]));
    assert.equal(summary.matchedShiftCount,shifts.length);
    assert.equal(summary.meanAbsolutePeakShiftM,shifts.length?shifts.reduce((a,b)=>a+b,0)/shifts.length:null);
    const signed=records.filter(r=>r[21]==='matched'&&r[16]!=='').map(r=>+r[16]);
    const mean=signed.reduce((sum,x)=>sum+x,0)/signed.length;
    const sd=Math.sqrt(signed.reduce((sum,x)=>sum+(x-mean)**2,0)/(signed.length-1));
    if(signed.length)assert(Math.abs(summary.meanSignedPeakShiftM-mean)<1e-9);
    else assert.equal(summary.meanSignedPeakShiftM,null);
    if(signed.length>1)assert(Math.abs(summary.peakShiftSampleStdDevM-sd)<1e-9);
    else assert.equal(summary.peakShiftSampleStdDevM,null);
    for(const r of records)if(r[21]==='missing')assert.equal(r[22],'');
    const samplingMode=await page.inputValue('#qAccuracy');
    await page.selectOption('#qAccuracy',samplingMode==='preview'?'full':'preview');
    assert(await page.isDisabled('#qSummaryJSON'));
    await page.selectOption('#qAccuracy',samplingMode);
    assert(await page.isEnabled('#qSummaryJSON'));
    const row=csv[1].split(',').map(Number);
    assert.equal(row[12],row[6]/row[7]/4);
    assert.equal(row[14],Math.sqrt(row[4]*row[13]/2));
    assert.ok(row[8]>0);
    assert.ok(Math.abs(row[18]-100*(row[17]-row[8])/row[17])<1e-8);
    const image=()=>page.evaluate(()=>$('view').toDataURL());
    const beforeOverlay=await image();
    await page.check('#qOverlay');
    assert.ok(beforeOverlay!==await image());
    await page.selectOption('#qLoss','transmission');
    assert.match(await page.innerText('#qStatus'),/Transmission loss mean/);
    await page.selectOption('#qLoss','0');
    await page.selectOption('#qLoss','all');
    await page.uncheck('#qOverlay');
    assert.equal(await page.locator('#qMaps canvas').count(),7);
    for(let i=0;i<7;i++){
        await page.locator('#qMaps button:first-of-type').nth(i).click();
        await page.click('#flatPlot');
        assert.match(await page.innerText('#flatRead'),/nearest reflector|depth/);
        await page.selectOption('#flatColor','Thermal');
        if(i===1){
            await page.click('#flatWig');
            await page.click('#flatPS');
            const before=await page.evaluate(()=>$('psPlot').toDataURL());
            await page.fill('#psFreq','40');
            assert.notEqual(await page.evaluate(()=>$('psPlot').toDataURL()),before);
            await page.click('#psClose');
        }
        await page.click('#flatBack');
        await page.locator('#qMaps button:last-child').nth(i).click();
        await page.waitForFunction(()=>$('qScene').width>300);
        assert.equal(await page.inputValue('#qPalette'),'Original');
        if(i===0)await page.selectOption('#qPalette','Ocean');
        await page.locator('#qScene').hover();
        await page.mouse.wheel(0,-80);
        await page.click('#qBack');
    }
    await page.locator('#qMaps button:last-child').first().click();
    assert.equal(await page.inputValue('#qPalette'),'Ocean');
    const png=page.waitForEvent('download');
    await page.click('#qImage');
    assert.ok(fs.statSync(await (await png).path()).size>1000);
    await page.click('#qBack');
    await page.click('#qClose');
    assert.deepEqual(errors,[]);
    console.log('Flat model, coverage, tuning, Fresnel radius, CSV and ghost switches passed');
 }finally{await browser.close()}
})();
