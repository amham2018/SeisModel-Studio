// Fractured rock: the exact reflection against the exact isotropic one and Rüger's approximation, times against geometry, and the window.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';
const X=createRequire(import.meta.url)('../src/fracture-rocks.js'),close=(a,b,t,m='')=>assert(Math.abs(a-b)<=t,`${m} ${a} ${b}`);
const exact=new Function((await readFile(new URL('../src/elastic-engine.js',import.meta.url),'utf8'))+';return elasticCoefficients')();
const a={vp:3200,vs:1500,rho:2.45},b={vp:4600,vs:2500,rho:2.6},U={C:X.plain(a),rho:a.rho},L={C:X.plain(b),rho:b.rho};
for(const t of [0,8,17,26,35,42])for(const z of [0,33,140])close(X.reflect(U,L,t,z).pp,exact(a.vp,a.vs,a.rho,b.vp,b.vs,b.rho,t).pp,1e-9,'Isotropic at '+t);
// Speeds in a rock with flat beds against Thomsen's exact phase velocity.
const V={vp:3000,vs:1500,rho:2.4,eps:.2,delta:.08,gamma:.1},C=X.plain(V);for(const t of [0,20,45,70,90]){const f=1-(V.vs/V.vp)**2,s=Math.sin(t*Math.PI/180)**2,v=V.vp*Math.sqrt(1+V.eps*s-f/2+f/2*Math.sqrt((1+2*V.eps*s/f)**2-2*(V.eps-V.delta)*4*s*(1-s)/f));close(X.speeds(C,V.rho,X.direction(t,50))[0].v,v,.01,'Phase speed')}
// Turning the fractures turns the answer. Opposite directions are the same.
const H=s=>({C:X.broken(b,[{density:.08,strike:s}],X.fluids.Gas),rho:b.rho}),h=H(0);for(const z of [0,25,90,130]){close(X.reflect(U,H(30),28,z+30).pp,X.reflect(U,h,28,z).pp,1e-9);close(X.reflect(U,h,28,z).pp,X.reflect(U,h,28,z+180).pp,1e-9);close(X.reflect(U,h,28,z).pp,X.reflect(U,h,28,-z).pp,1e-9)}
// Weak contrast: Rüger (1997) for vertical fractures. The part of the gradient that turns is half of Δδ(V) + 2 (2 Vs/Vp)² Δγ.
{const e=.00025,r={vp:3500,vs:1900,rho:2.4},low={C:X.broken(r,[{density:e,strike:0}],X.fluids.Gas),rho:r.rho},up={C:X.plain(r),rho:r.rho},c=low.C;
 // Symmetry axis along y: C33 vertical, C22 across the fractures.
 const c33=c[2][2],c55=c[4][4],c44=c[3][3],c13=c[1][2],delta=((c13+c44)**2-(c33-c44)**2)/(2*c33*(c33-c44)),split=(c55-c44)/(2*c44),g=(r.vs/r.vp)**2,want=.5*(delta+8*g*split),points=[];
 for(let z=0;z<180;z+=15)for(const t of [0,1,2,3])points.push({angle:t,az:z,r:X.reflect(up,low,t,z).pp});const f=X.fit(points),across=want>0?90:0;assert(X.apart(f.axis,across)<.5,'Axis '+f.axis);close(2*f.G,Math.abs(want),.01*Math.abs(want),'Gradient')}
// Fast shear waves move along the fractures. One set leaves the wave that moves along it as it was.
{const s=X.speeds(H(30).C,b.rho,[0,0,1]);close(s[1].v,b.vs,1e-6);assert(s[2].v<b.vs*.97);close(Math.abs(s[1].u[0]*Math.cos(Math.PI/6)+s[1].u[1]*.5),1,1e-6)}
// Times: one flat layer is a hyperbola, and the fractured one is late across its fractures.
for(const x of [0,800,3000])close(X.arrival([{...U,h:2000}],x,70),2*Math.hypot(2000,x/2)/a.vp,1e-7,'Time');
{const t=z=>X.arrival([{...U,h:2000},{...H(30),h:300}],3000,z);assert(t(120)>t(75)&&t(75)>t(30));close(t(75),t(165),1e-6)}
assert.equal(X.reflect(U,L,50,0),null,'Beyond the critical angle');
const html=await readFile(new URL('../index.html',import.meta.url)),browser=await chromium.launch(),errors=[];
try{
 const p=await browser.newPage({viewport:{width:1500,height:900}});p.setDefaultTimeout(60000);p.on('pageerror',e=>errors.push(e.message));await p.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:html}):r.abort());await p.goto('http://localhost/');await p.waitForFunction(()=>typeof D!=='undefined'&&D&&!busy);
 await p.evaluate(()=>studioMenu.run('Fractures and azimuth'));await p.waitForFunction(()=>studioFractures.run);
 for(const t of ['gather','map','read','speed']){await p.click('#fractureWindow [data-tab='+t+']');await p.waitForTimeout(200);assert.doesNotMatch(await p.textContent('#fractureWindowStatus'),/undefined|NaN/)}
 assert(await p.evaluate(()=>studioFractures.run.sure)>.8,'Times read the direction');await p.fill('#frDensity','0');await p.press('#frDensity','Tab');await p.waitForFunction(()=>/No fractures/.test(frNote.textContent));
 await p.evaluate(()=>studioEarthLibrary.build('shale-play',{detail:'Quick',section:'convolution'}));await p.click('#frEarth');await p.waitForFunction(()=>studioFractures.run);assert.deepEqual(errors,[]);
}finally{await browser.close()}
console.log('Fractures passed');
