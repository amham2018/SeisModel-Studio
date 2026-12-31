import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';

const browser = await chromium.launch({headless:true, executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE});
try {
    // The standalone file must work without any network connection.
    const page = await browser.newPage({acceptDownloads:true, offline:true});
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const html = await readFile(new URL('../index.html',import.meta.url));
    await page.route('**/*', route => route.request().isNavigationRequest()
        ? route.fulfill({contentType:'text/html',body:html})
        : route.abort());
    await page.goto('http://127.0.0.1/');await page.evaluate(()=>window.studioShell?.parameters(true));
    const idle = () => page.waitForFunction(() => D && !busy && !liveDirty, undefined, {timeout:90000});
    await idle();
    await page.locator('.step-button[data-step="1"]').dispatchEvent('click');
    await page.locator('#earthGridTab').click();
    assert.equal(await page.locator('#earthAnaloguePanel').isVisible(),false);

    // The list stands in a section that folds away after a grid is loaded.
    await page.evaluate(()=>{const n=document.getElementById('earthBenchmark').closest('details');if(n){const open=()=>{n.open=true};open();n.addEventListener('toggle',open)}});
    const geoFwiOptions = await page.locator('#earthBenchmark optgroup').evaluateAll(groups =>
        groups.filter(group => group.label.startsWith('GeoFWI')).map(group => ({
            label:group.label, ids:[...group.children].map(option => option.value),
        })));
    assert.deepEqual(geoFwiOptions.map(group => group.label),[
        'GeoFWI · Folded layers','GeoFWI · Faults','GeoFWI · Salt bodies',
    ]);
    const hashes = new Set();
    for (const {ids} of geoFwiOptions) {
        assert.equal(ids.length,20);
        for (const id of ids) {
            await page.locator('#earthBenchmark').selectOption(id);
            await page.locator('#earthBenchmarkLoad').click();
            await page.waitForFunction(id => D?.c.importGrid?.benchmarkId === id && !busy && !liveDirty,id);
            const result = await page.evaluate(async () => {
                const {nx,ny,nz,dx,dz,values} = D.c.importGrid;
                const hash = await crypto.subtle.digest('SHA-256',values);
                return {
                    geometry:[nx,ny,nz,dx,dz],
                    uniqueHash:[...new Uint8Array(hash)].join(','),
                    valid:values.length===10000 && values.every(v => v>=1000 && v<=12000),
                    seismic:D.arr.some(v => v!==0),
                };
            });
            assert.deepEqual(result.geometry,[100,1,100,10,10],id);
            assert.ok(result.valid && result.seismic,id);
            if (id === 'geofwi-942') {
                const landmarks = await page.evaluate(() => {
                    const {values,nz} = D.c.importGrid;
                    return [values[4*nz+50],values[50*nz+4]];
                });
                // Coordinates and values independently read from the publisher's depth-first array.
                assert.deepEqual(landmarks,[2784,1990]);
            }
            hashes.add(result.uniqueHash);
        }
    }
    assert.equal(hashes.size,60);
    console.log('All 60 GeoFWI grids loaded offline and generated seismic.');

    const originalFrequency=await page.evaluate(()=>D.c.freq);
    for (const [id, expected] of [
        ['marmousi2-vp-10m', [1701,1,351,10,10,1028,4700]],
        ['marmousi2-vti', [1301,1,351,10,10,1045,4700]],
        ['seg-eage-salt-vp', [136,136,70,100,60,1500,4482]],
        ['bay-of-plenty-vp', [228,1,178,720,180,1500,8019]],
        ['los-angeles-basin-vp', [59,48,51,462,40,1375,3624]],
        ['fwi-fault-vp', [600,1,265,20,20,2100,4950]],
        ['fwi-overthrust-vp', [801,1,187,25,25,2365,6000]],
        ['marmousi2-vp-5m', [3401, 1, 701, 5, 5, 1028, 4700]],
        ['beaufort-vp', [1001, 1, 121, 12.5, 12.5, 1322, 2227]],
        ['los-humeros-vp', [61, 69, 25, 250, 250, 1000, 6990]],
        ['seg-eage-salt-y282', [676, 1, 210, 20, 20, 1500, 4482]],
        ['seg-eage-salt-y360', [676, 1, 210, 20, 20, 1500, 4482]],
        ['seg-eage-salt-x240', [676, 1, 210, 20, 20, 1500, 4482]],
        ['seg-eage-salt-x383', [676, 1, 210, 20, 20, 1500, 4482]],
        ['seg-eage-overthrust-y200', [801, 1, 187, 25, 25, 2366, 6000]],
        ['seg-eage-overthrust-y600', [801, 1, 187, 25, 25, 2323, 6000]],
        ['seg-eage-overthrust-x200', [801, 1, 187, 25, 25, 2405, 6000]],
        ['seg-eage-overthrust-x400', [801, 1, 187, 25, 25, 2451, 6000]],
        ['bp-2004-vp', [1799,1,956,37.5,12.5,1429,4790]],
        ['hikurangi-vp', [1168,1,357,180,90,1500,8207]],
        ['seg-eage-overthrust-vp', [101,101,94,200,50,2182,6000]],
    ]) {
        await page.locator('#earthBenchmark').selectOption(id);
        await page.locator('#earthBenchmarkLoad').click();
        if (id.startsWith('bp-')) {
            // Nothing loads until the distribution terms are accepted.
            assert.match(await page.locator('#earthGridStatus').textContent(),/accept the terms/);
            assert.notEqual(await page.evaluate(() => researchGrid?.benchmarkId),id);
            assert.match(await page.locator('#earthBenchmarkTerms pre').textContent(),/REDISTRIBUTION[\s\S]*Modification for SeisModel Studio/);
            assert(await page.locator('#earthBenchmarkLicense').isHidden());
            await page.locator('#earthBenchmarkAccept').check();
            await page.locator('#earthBenchmarkLoad').click();
        }
        await page.waitForFunction(id => researchGrid?.benchmarkId === id, id);
        await idle();
        const grid = await page.evaluate(() => {
            const {nx,ny,nz,dx,dz,values} = D.c.importGrid;
            let min=Infinity,max=-Infinity;
            for (const v of values) {min=Math.min(min,v);max=Math.max(max,v);}
            return {geometry:[nx,ny,nz,dx,dz,min,max], samples:values.length, seismic:D.arr.some(v => v!==0)};
        });
        assert.deepEqual(grid.geometry,expected);
        const sampling=await page.evaluate(()=>[D.c.freq,D.c.dz,D.c.importGrid.benchmarkId]);
        assert.equal(sampling[2],id);
        assert.equal(sampling[0],originalFrequency);
        assert(sampling[1]*6*sampling[0]<=expected[5],id);
        assert.equal(grid.samples,expected[0]*expected[1]*expected[2]);
        assert.ok(grid.seismic);
        if (id === 'marmousi2-vp-10m') {
            // Landmarks independently read from the Madagascar IBM-float SEG-Y.
            const landmarks = await page.evaluate(() => {
                const {values,nz} = D.c.importGrid;
                return [[0,0],[400,100],[850,175],[1450,250],[1700,350]]
                    .map(([x,z]) => values[x*nz+z]);
            });
            assert.deepEqual(landmarks,[1500,1654,2761,4500,3800]);
        }
        // Density and Vs read independently with segyio (Marmousi2, BP) and from CSV (Los Humeros).
        const elastic={
            'marmousi2-vp-10m':[[[0,0],[400,100],[850,175],[1450,250],[1700,350]],[1.01,2,2.291,2.14,2.483],[0,407,1259,2600,2059]],
            'marmousi2-vti':[[[0,0],[600,120],[200,200],[1100,90]],[1.01,2.183,2.254,2.047],null],
            'bp-2004-vp':[[[0,0],[500,300],[900,500],[1798,955]],[1,2.16,2.699,2.701],null],
            'los-humeros-vp':[[[0,0],[34*61+30,12],[68*61+60,24]],null,[578,3568,3757]],
        }[id];
        const found = await page.evaluate(points => {
            const {rhoValues:r,vsValues:s,values:v,nz,nx,dz} = D.c.importGrid;
            const at=(a,round)=>a?points.map(([x,z]) => +a[x*nz+z].toFixed(round)):null;
            // Normal-incidence reflectivity must equal the impedance contrast at every event.
            let worst=0,events=0;
            for (const x of [0,Math.floor(nx/2),nx-1]) for (const [,rc,z] of eventList(D.c,x,0)) {
                const j=x*nz+Math.round(z/dz),a=v[j-1]*(r?r[j-1]:1),b=v[j]*(r?r[j]:1);
                worst=Math.max(worst,Math.abs(rc-(b-a)/(b+a)));events++;
            }
            const middle=[Math.floor(nx/2),Math.floor(nz/2)],k=middle[0]*nz+middle[1],col={x:middle[0],y:0};
            return {rho:at(r,3),vs:at(s,0),worst,events,
                shear:earthProperty('shear',D.c,col,middle[1]*dz)===(s?s[k]:rockShear(v[k]))};
        }, elastic?.[0]??[]);
        assert(found.events&&found.worst<1e-12&&found.shear,id);
        if (elastic) assert.deepEqual([found.rho,found.vs],elastic.slice(1),id);
        else if (id!=='marmousi2-vp-5m') assert.deepEqual([found.rho,found.vs],[null,null],id);
        const aniso=await page.evaluate(() => [D.c.anisoMode,...(D.c.importGrid.epsValues?[[600,120],[200,200],[1100,90]].map(([x,z])=>anisoValues(D.c,{x,y:0},z*10).map(v=>+v.toFixed(4))):[])]);
        // Epsilon and delta read independently with NumPy. Every other grid is isotropic.
        assert.deepEqual(aniso,id==='marmousi2-vti'?['VTI',[.2073,.1037,0],[.234,.117,0],[.1826,.0913,0]]:['None'],id);
        console.log(id+' loaded and generated seismic.');
    }

    const saved = page.waitForEvent('download');
    await page.locator('#save').evaluate(button => button.click());
    const project = await readFile(await (await saved).path());
    const metadata = JSON.parse(project);
    assert.equal(metadata.benchmarkGrid,'seg-eage-overthrust-vp');
    assert.equal(metadata.importGrid,undefined);

    await page.locator('#earthAnalogueTab').click();
    assert.equal(await page.evaluate(() => researchGrid?.benchmarkId),'seg-eage-overthrust-vp');
    await page.locator('#studioUseAnalogue').click();
    await idle();
    assert.equal(await page.evaluate(() => D.c.importGrid),undefined);
    await page.locator('#file').setInputFiles({name:'benchmark.json',mimeType:'application/json',buffer:project});
    await page.waitForFunction(() => D?.c.importGrid?.benchmarkId === 'seg-eage-overthrust-vp');
    await idle();
    assert.equal(await page.locator('#earthGridTab').getAttribute('aria-pressed'),'true');
    assert.deepEqual(errors,[]);
    console.log('Published benchmark grids load offline, generate seismic and reopen from project JSON.');
} finally {
    await browser.close();
}
