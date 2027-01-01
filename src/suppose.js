/* "What if the oil was water?" The change is made, the seismic with it is set against the one before, and the model goes back. */
const suppose=window.studioSuppose=(()=>{
'use strict';
const K=studioKit,make=(t,o={},...k)=>{const n=Object.assign(document.createElement(t),o);n.append(...k);return n};
/* The question as an order, or null */
function read(text){
 let t=text.toLowerCase().replace(/[?!.]+\s*$/,'').replace(/\s+/g,' ').trim(),m=t.match(/^(?:and )?what (?:if|happens (?:if|when)|would happen if|changes (?:if|when)|would change if|would (?:it|the seismic|my seismic) look like (?:if|with|without))\b ?(.+)$/);if(!m)return null;const without=/\bwithout\b/.test(t.slice(0,t.length-m[1].length));t=(without?'without ':'')+m[1];
 const rock='((?:(?:gas|oil|co2|brine|water|wet) )?[a-z]+)',fluid=s=>s.replace(/^(?:brine|water|wet)$/,'brine sand');
 const say=[[new RegExp('^(?:the |all (?:the )?)?'+rock+' (?:is|was|were|becomes|became|turned (?:in)?to|contains|contained|held|had) (\\d+(?:\\.\\d+)?) ?(?:%|percent) (faster|slower)$'),(_,a,n,w)=>'make the '+a+' '+n+' % '+w],[/^(?:the |my )?(?:peak )?(?:frequency|wavelet|source) (?:is|was|were) (?:at )?(\d+(?:\.\d+)?) ?hz$/,'$1 Hz'],[/^(?:the |my )?(?:random )?noise (?:is|was|were) (\d+(?:\.\d+)?) ?(?:%|percent)$/,'$1 % noise'],[/^(?:the )?(?:water|sea) (?:is|was|were) (\d+(?:\.\d+)?) ?(k?m)(?: deep)?$/,'$1 $2 of water'],
  [new RegExp('^(?:the |all (?:the )?)?'+rock+' (?:is|was|were|becomes|became|turned (?:in)?to|contains|contained|held|had) (?:filled with |full of )?(?:an? )?'+rock+'$'),(_,a,b)=>'replace the '+a+' with '+fluid(b)],[new RegExp('^(?:there (?:is|was|were) no|without(?: any)?)(?: the)? '+rock+'(?: in it| here)?$'),(_,a)=>'replace the '+a+' with '+(/^(oil|gas|co2)/.test(a)?'brine sand':'shale')],[/^(?:there (?:is|was|were)|with) (?:also )?((?:an?|another|some) .+)$/,'add $1'],[/^(?:i|we) (?:use|used|had|have|take|took|set|shoot with|shot with) /,''],[/^(?:i|we) (?:add|added|put|drew) /,'add '],[/^(?:i|we) (replace|make|turn|change)d? /,'$1 '],[/^(?:i|we) /,'']];
 for(const [a,b] of say)if(a.test(t)){t=t.replace(a,b);break}return t;
}
/* Root mean square of the difference, where it is largest, and both on the samples of the first */
function against(a,b){
 const same=b.deep===a.deep,o=new Float32Array(a.a.length);if(!same)return null;const kx=a.nx>1?a.x(1)-a.x(0):1,bx=b.nx>1?b.x(1)-b.x(0):1;
 for(let i=0;i<a.nx;i++){const u=K.clip(a.x(i)/bx,0,b.nx-1),i0=Math.min(b.nx-1,Math.floor(u)),i1=Math.min(b.nx-1,i0+1),f=u-i0;for(let j=0;j<a.ns;j++){const v=j*a.step/b.step;if(v>b.ns-1)continue;const j0=Math.floor(v),j1=Math.min(b.ns-1,j0+1),g=v-j0;o[i*a.ns+j]=(1-f)*((1-g)*b.a[i0*b.ns+j0]+g*b.a[i0*b.ns+j1])+f*((1-g)*b.a[i1*b.ns+j0]+g*b.a[i1*b.ns+j1])}}
 const d=o.map((v,k)=>v-a.a[k]);let s=0,t=0,top=0,at=0;for(let k=0;k<d.length;k++){s+=d[k]**2;t+=a.a[k]**2;if(Math.abs(d[k])>top){top=Math.abs(d[k]);at=k}}
 // First sample of the section that changes by more than a fiftieth of the strongest change
 let first=a.ns;for(let i=0;i<a.nx;i++)for(let j=0;j<first;j++)if(Math.abs(d[i*a.ns+j])>.02*top){first=j;break}
 return {after:o,d,change:Math.sqrt(s/(t||1)),x:a.x(Math.floor(at/a.ns)),y:at%a.ns*a.step,first:first*a.step,top,peak:K.strong(a.a),kx};
}
function picture(a,r,labels=['Before','After','Difference'],paper=false){
 const draw=c=>{const h=570,w=400,x=c.getContext('2d');x.fillStyle=K.css('--bg')||'#fff';if(!K.paper)x.fillRect(0,0,c.width,c.height);const part=(k,d,t)=>{const top=k*h/3,cv=make('canvas');K.stage(cv,w,h/3,false,cv=>{const f=K.plot(cv,t,{x:[a.x(0),a.x(a.nx-1)],y:[0,(a.ns-1)*a.step],xlabel:k===2?a.xlabel:'',ylabel:a.ylabel,L:62,R:10,T:26,B:k===2?36:22});K.seismic(f,(i,j)=>d[i*a.ns+j],a.nx,a.ns,{level:r.peak});f.axes()});x.drawImage(cv,0,Math.round(top*c.height/h),c.width,Math.round(c.height/3))};part(0,a.a,labels[0]);part(1,r.after,labels[1]);part(2,r.d,labels[2])};
 const cv=make('canvas',{width:1200,height:1710});draw(cv);cv.setAttribute('role','img');cv.setAttribute('aria-label','Seismic before and after the change, and the difference');return cv;
}
const settled=async()=>{for(let i=0;i<2400&&(busy||liveDirty||!D);i++)await new Promise(r=>setTimeout(r,25));if(busy||liveDirty)throw Error('The model is still working.')};
/* Runs the steps, keeps both sections, and takes the steps back. run(steps) is the runner of the assistant. */
async function play(steps,run){
 await settled();const before=studioNets.line(D.c),from=studioProjects.steps();const wrong=await run(steps);await settled();const n=studioProjects.steps()-from;if(!n)throw Error(wrong||'That changes nothing in this model.');const after=studioNets.line(D.c);
 while(studioProjects.steps()>from){const k=studioProjects.steps();await studioProjects.undo();await settled();if(studioProjects.steps()>=k)throw Error('The model could not go back. Use Undo.')}
 if(wrong)throw Error(wrong);const r=against(before,after);return {before,after,r};
}
function words(q){const {before:a,r}=q;if(!r)return 'The two sections have different axes, so there is no difference to show.';const deep=a.deep,at=deep?Math.round(r.y)+' m deep':Math.round(r.y)+' ms',n=100*r.change;if(n<.5)return 'The seismic hardly changes: **'+K.fmt(n,1)+' %** of its strength.';return 'The seismic changes by **'+K.fmt(n,2)+' %** of its strength. The change starts at '+(deep?Math.round(r.first)+' m':Math.round(r.first)+' ms')+' and is largest '+K.fmt(r.x,3)+' km along the line, '+at+', where it is '+K.fmt(r.top/r.peak,2)+' times a strong reflection.'+(r.change>.9&&!deep?' Much of it is a shift in time of everything below.':'')}
const panels=(q,name)=>{const {before:a,r}=q,one=(d,t)=>({w:a.nx,h:a.ns,get:(i,j)=>d[i*a.ns+j],title:t,lo:-r.peak,hi:r.peak,xlabel:a.xlabel,ylabel:a.ylabel,x:a.x,y:a.y,sx:a.nx>1?a.x(1)-a.x(0):1,ux:'km',sy:a.step,uy:a.deep?'m':'ms'});studioResults.send(name,[one(a.a,'Before'),one(r.after,'After'),one(r.d,'Difference')])};
return {read,against,picture,play,words,panels};
})();
