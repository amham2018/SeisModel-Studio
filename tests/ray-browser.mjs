import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH});
try{
    const page=await browser.newPage();
    await page.setContent(await readFile(new URL('../index.html',import.meta.url),'utf8'));
    await page.waitForFunction(()=>!busy&&!!D);
    await page.dispatchEvent('[data-step="2"]','click');
    assert.equal(await page.inputValue('#modelMethod'),'convolution');
    await page.selectOption('#modelMethod','ray');
    await page.locator('#rayInfo summary').click();
    await page.click('#rayPreview');
    assert.ok(await page.isVisible('#rayPlot'));
    assert.match(await page.textContent('#rayStats'),/ms/);
    const coverage=await page.evaluate(()=>{
        const c=config();
        let count=0,missing=0;
        for(let x=0;x<c.nx;x++){
            for(const e of modeledArrivals(c,x,0,eventList(c,x,0))){
                if(e.kind!=='PP')continue;
                count++;
                if(!e.ray.fold)missing++;
            }
        }
        return {count,missing};
    });
    assert.ok(coverage.count>1000&&coverage.missing/coverage.count<.01);
    console.log('Default image coverage',coverage);
    for(const method of ['ray','eikonal','fmm','dijkstra']){
        console.log('Testing',method);
        await page.selectOption('#modelMethod',method);
        await page.selectOption('#domain','Depth');
        await page.evaluate(()=>generate());
        await page.waitForFunction(m=>!busy&&D?.c.modelMethod===m,method);
        const overlay=()=>page.evaluate(()=>[overlayPaths.last.key,overlayPaths.last.pairs.length]);
        const [key,count]=await overlay();
        assert.ok(count>0);
        const view=page.locator('#view');
        if(method!=='ray'){
            await page.locator('#rayFronts').check();
            assert.ok(await page.evaluate(()=>overlayPaths.last.fronts.lines.length>0));
            await page.locator('#rayFronts').uncheck();
        }
        await page.evaluate(()=>studioShell.parameters(true));
        const bounds=await view.boundingBox();
        await view.click({position:{x:bounds.width*(parseInt(key)<100?.72:.32),y:bounds.height*.46}});
        assert.notEqual((await overlay())[0],key);
        await page.locator('#rayVisible').uncheck();
        const hidden=await view.evaluate(canvas=>canvas.toDataURL());
        await page.locator('#rayVisible').check();
        assert.ok(await view.evaluate((canvas,prior)=>canvas.toDataURL()!==prior,hidden));
        for(const domain of ['Depth','Time']){
        await page.selectOption('#domain',domain);
        const ok=await page.evaluate(async()=>{
            const c=config(),start=Math.floor(c.nx/2),end=start+3;
            const expected=traceBlock(c,start,end);
            const worker=new Worker(URL.createObjectURL(new Blob([workerSource()])));
            const block=await new Promise((resolve,reject)=>{
                worker.onmessage=e=>resolve(e.data);
                worker.onerror=e=>reject(Error(e.message));
                worker.postMessage({c,start,end});
            });
            worker.terminate();
            const data=new Float32Array(block.buffer);
            return c.stack==='Post-stack'&&c.stage==='Post-migration'&&
                data.length===expected.length&&data.some(Boolean)&&
                data.every((v,i)=>Number.isFinite(v)&&v===expected[i]);
        });
        assert.ok(ok,method+' '+domain+' worker parity');
        }
    }
}finally{await browser.close();}
