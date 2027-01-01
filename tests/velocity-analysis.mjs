// Velocity analysis in the prestack line: semblance, picks on migrated gathers, and updates that bring a wrong velocity back to the model.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const html=await readFile(new URL('../index.html',import.meta.url)),browser=await chromium.launch(),p=await browser.newPage({storageState:{cookies:[],origins:[{origin:'http://localhost',localStorage:[{name:'studio-results-main',value:'off'}]}]},viewport:{width:1600,height:950}}),errors=[];
try{
 p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(150000);await p.addInitScript(()=>{if(window!==top)return;delete window.showSaveFilePicker});await p.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:html}):r.abort());await p.goto('http://localhost/');
 const idle=async()=>{await p.waitForTimeout(300);await p.waitForFunction(()=>D&&!busy&&!liveDirty);await p.waitForTimeout(100)};await idle();
 // An update of an exact mean velocity keeps it, and a constant ratio scales every interval velocity.
 const math=await p.evaluate(()=>{const levels=80,v=Float32Array.from({length:levels},(_,m)=>2000+10*m),a=velocityUpdate(v,new Float32Array(levels).fill(1),levels),b=velocityUpdate(v,new Float32Array(levels).fill(1.08),levels);return [Math.max(...a.map((x,i)=>Math.abs(x/v[i]-1))),Math.max(...b.map((x,i)=>Math.abs(x/v[i]-1.08)))]});assert(math[0]<1e-5&&math[1]<1e-5,String(math));
 await p.evaluate(v=>{for(const [k,x] of Object.entries(v)){$(k).value=x;for(const t of ['input','change'])$(k).dispatchEvent(new Event(t,{bubbles:true}))}},{dim:'2D',lx:4000,dx:50,ns:300,dt:4,domain:'Time',water:0,structure:'Dome',relief:200,layers:5});await idle();await p.evaluate(()=>studioPrestackLine.open());
 const status=()=>p.textContent('#plStatus'),settle=re=>p.waitForFunction(s=>$('plStop').hidden&&new RegExp(s).test($('plStatus').textContent),re);
 await p.selectOption('#plSource','rays');for(const [k,v] of [['#plFreq','15'],['#plStep','1'],['#plCount','10'],['#plMax','1400'],['#plMute','60']])await p.fill(k,v);assert(!await p.isVisible('#plUpdate'));await p.click('#plRun');await settle('gathers in');
 // Unmigrated gather at the crest: the semblance peaks near the moveout velocity of the rock. A curved bed shifts it by a few percent.
 const peaks=()=>p.evaluate(()=>{const {line:l,pick}=studioPrestackLine,m=l.moves[pick.i],image=l.image,i=pick.i,q=studioPrestackLine.gather(i),{dt}=l.o,V=Array.from({length:140},(_,k)=>1500+15*k),mean=j=>image?image.mean[i*image.levels+Math.round(j/image.every)]:Infinity,s=velocityScan(image?q.gather:q.raw,{...l.o,mute:image?0:l.o.mute},(j,k)=>1/V[k]**2-1/mean(j)**2,V.length);return m.t0.length<3?[]:[1,2].map(k=>{const r=Math.round(m.t0[k]/dt)*V.length;let b=0;for(let n=1;n<V.length;n++)if(s.out[r+n]>s.out[r+b])b=n;return [V[b],1/Math.sqrt(m.near[k]),s.out[r+b]]})});
 let got=await peaks();console.log('Unmigrated, velocity of the peak, model and semblance',JSON.stringify(got));assert.equal(got.length,2);for(const [v,want,s] of got)assert(Math.abs(v/want-1)<.06&&s>.7,JSON.stringify(got));
 // Migrated 8% too slow. One update brings the gathers back and the model within a few percent.
 await p.selectOption('#plImage','kirchhoff');await settle('Image updated');await p.fill('#plVelocity','92');await p.press('#plVelocity','Tab');await p.waitForFunction(()=>studioPrestackLine.line.image?.want.scale===.92);await settle('Image updated');assert(await p.isVisible('#plUpdate')&&!await p.isVisible('#plRevert'));
 await p.selectOption('#plCorner','speed');await settle('Velocity analysis finished');const off=()=>p.evaluate(()=>studioPrestackLine.line.image.study.off),wrong=()=>p.evaluate(()=>{const {image,moves,o}=studioPrestackLine.line;let s=0,n=0;for(let i=8;i<moves.length-8;i++)moves[i].t0.forEach((t,k)=>{if(!k||t/o.dt/image.every>image.levels-2||k===moves[i].t0.length-1)return;s+=image.mean[i*image.levels+Math.round(t/o.dt/image.every)]*Math.sqrt(moves[i].near[k])-1;n++});return s/n});
 const first=[await off(),await wrong()];await p.click('#plUpdate');await settle('Velocity updated');const second=[await off(),await wrong()];console.log('Gathers off by, mean velocity against the model: before',first.map(v=>(100*v).toFixed(1)+'%').join(', '),'after',second.map(v=>(100*v).toFixed(1)+'%').join(', '));console.log(await status());
 assert(first[0]>.07&&first[1]<-.07);assert(second[0]<.025&&Math.abs(second[1])<.02,second.join());
 got=await peaks();for(const [v,want,s] of got)assert(Math.abs(v/want-1)<.05&&s>.75,JSON.stringify(got));
 // A new mute keeps the updated image. A click on the semblance tries a velocity.
 await p.fill('#plMute','50');await settle('Velocity analysis finished');assert.equal(await p.evaluate(()=>studioPrestackLine.line.image.want.turn),1);
 const area=await p.locator('#plCross').boundingBox();await p.mouse.click(area.x+area.width*.6,area.y+area.height*.5);await p.waitForFunction(()=>/semblance of .*The migration used \d+ m\/s/.test($('plRead').textContent));
 await p.click('#plViews button[data-view=speed]');await p.waitForTimeout(300);if(process.env.OUT)await p.screenshot({path:process.env.OUT});
 const save=async id=>{const w=p.waitForEvent('download');await p.click(id);return readFile(await (await w).path())},rows=(await save('#plSpeeds')).toString().trim().split('\n');assert.match(rows[0],/^inline,crossline,.*flattening_rms_velocity/);assert(rows.length>81*20&&rows.slice(1).every(r=>r.split(',').length===8&&r.split(',').every(v=>Number.isFinite(+v))));
 assert.match((await save('#plSegy')).subarray(0,3200).toString('latin1'),/VELOCITY UPDATED FROM THE GATHERS 1 TIME/);
 await p.click('#plRevert');await settle('start velocity');assert(await p.evaluate(()=>!studioPrestackLine.line.image.want.turn)&&!await p.isVisible('#plRevert'));
 await p.selectOption('#plImage','none');await settle('Stacks updated');await p.waitForTimeout(200);assert(!await p.isVisible('#plUpdate')&&!await p.isVisible('#plSpeeds')&&!await p.isVisible('#plViews button[data-view=speed]'));
 assert.deepEqual(errors,[]);console.log('Velocity analysis passed');
}finally{await browser.close()}
