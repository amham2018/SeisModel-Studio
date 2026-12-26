const {chromium}=require('playwright'),fs=require('fs'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
 try{
 const page=await browser.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',r=>{
    const path=new URL(r.request().url()).pathname.slice(1);
    if(path==='online.html'||/^src\/data\/[\w-]+\.js$/.test(path))return r.fulfill({path});
    return r.abort();
 });
 await page.goto('https://localhost/online.html');await page.evaluate(()=>window.studioShell?.parameters(true));
 await page.waitForFunction(()=>D&&!busy);
 const result=await page.evaluate(async()=>{
    const a=await readBenchmarkGrid('marmousi2-vp-10m'),b=await readBenchmarkGrid('geofwi-942');
    const d=await regionalLoadBathymetry(),e=await regionalLoadBathymetry('uk-north-sea');
    return [a.values[0],b.nx,!!d,!!e];
 });
 assert.deepEqual(result,[1500,100,true,true]);assert.deepEqual(errors,[]);console.log('Online grid loading passed');
 }finally{await browser.close()}
})();
