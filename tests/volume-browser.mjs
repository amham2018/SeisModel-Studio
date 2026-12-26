import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--enable-unsafe-swiftshader']});
try {
    const page=await browser.newPage();
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/static.cloudflareinsights.com/**',r=>r.abort());
    await page.setContent(await readFile(new URL('../index.html',import.meta.url),'utf8'));
    await page.waitForFunction(()=>!busy&&!!D);
    await page.evaluate(()=>window.openQCCube({
        c:{nx:2,ny:2,ns:2,nout:1,domain:'Depth',dx:25,dy:25,dz:5},
        arr:Float32Array.from([0,.25,.5,.75,1,.75,.5,.25]),peak:1,qc:'Coverage'
    }));
    const qcGain=page.locator('#volumeView input[aria-label="Gain"]');
    assert.equal(await qcGain.inputValue(),'1');
    await page.click('#volumeReset');
    assert.equal(await qcGain.inputValue(),'1');
    const qcLegend=page.locator('#volumeView .vlegend');
    await page.waitForFunction(()=>document.querySelector('#volumeView .vlegend').textContent.includes('100%'));
    assert.match(await qcLegend.locator('i').evaluate(el=>getComputedStyle(el).backgroundImage),/255, 255, 255.*220, 41, 63/);
    await qcGain.fill('2');
    await page.waitForFunction(()=>document.querySelector('#volumeView .vlegend').textContent.includes('50%'));
    await qcGain.fill('0.5');
    await page.waitForFunction(()=>document.querySelector('#volumeView .vlegend').textContent.includes('100%'));
    assert.match(await qcLegend.locator('i').evaluate(el=>getComputedStyle(el).backgroundImage),/238, 148, 159/);
    await page.click('#volumeClose');
    await page.waitForFunction(()=>document.querySelector('#volumeScene').width===1);
    await page.dispatchEvent('#openVolume','click');
    assert.match(await page.innerText('#volumeNote'),/2D line/);
    await page.click('#volumeClose');
    // 256 MiB fixture. Use distinct lateral and vertical patterns.
    await page.evaluate(()=>{
        const nx=512,ny=256,ns=512,arr=new Float32Array(nx*ny*ns);
        const trace=Float32Array.from({length:ns},(_,i)=>Math.sin(i*.3));
        for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){
            if(x>100&&y>30)arr.set(trace,(y*nx+x)*ns);
        }
        D={...D,c:{...D.c,nx,ny,ns,nout:1},arr,peak:1};
    });
    await page.dispatchEvent('#openVolume','click');
    await page.keyboard.press('ArrowLeft');
    await page.locator('#volumeView input').first().press('ArrowRight');
    await page.waitForTimeout(350);
    assert.equal(await page.locator('#volumeView input').first().inputValue(),'257');
    await page.selectOption('#volumeMode','Volume');
    await page.waitForFunction(()=>/MiB|Using cached/.test($('volumeNote').textContent));
    const info=await page.innerText('#volumeNote');
    console.log(info);
    assert.match(info,/GPU preview \//);
    assert.ok(parseFloat(info.match(/([\d.]+) MiB/)[1])<=48);
    await page.screenshot();
    await page.click('#volumeClose');
    await page.evaluate(()=>{$('volumeGPU').getContext=()=>null});
    await page.setViewportSize({width:390,height:820});
    await page.dispatchEvent('#openVolume','click');
    await page.selectOption('#volumeMode','Volume');
    assert.match(await page.innerText('#volumeNote'),/Using cached sections/);
    await page.keyboard.press('Escape');
    assert.equal(await page.isVisible('#volumeView'),false);
    assert.deepEqual(errors,[]);
} finally {await browser.close()}
