/* Scripts of plain steps. Values in braces, {10, 20, 40}, make one run for each, and several braces make every combination. */
const automateScript=(()=>{
const MOST=60,clean=s=>s.replace(/\s+/g,' ').trim();
function values(text){
 const t=clean(text),r=t.match(/^(-?\d+(?:\.\d+)?) ?(?:to|\.\.) ?(-?\d+(?:\.\d+)?)(?: (by|in) (\d+(?:\.\d+)?)(?: steps?)?)?$/i);
 if(r){const a=+r[1],b=+r[2],k=+(r[4]||5),n=(r[3]||'in').toLowerCase()==='by'?Math.floor(Math.abs(b-a)/k+1e-9)+1:Math.round(k);if(!(k>0)||!(n>1)||n>MOST)throw Error('{'+t+'}: this makes no list of values.');const step=r[3]?.toLowerCase()==='by'?Math.sign(b-a)*k:(b-a)/(n-1);return Array.from({length:n},(_,i)=>String(Number((a+i*step).toPrecision(6))))}
 const l=t.split(',').map(clean).filter(Boolean);if(!l.length)throw Error('The braces are empty.');return l;
}
// The words around the braces name what changes.
function title(line,from,to,k){const before=line.slice(0,from).replace(/\{[^}]*\}/g,'…'),after=line.slice(to).trim(),eq=before.match(/(.+?)\s*=\s*$/),word=clean(eq?eq[1]:before.replace(/^(set|use|with|build|make|shoot|at)\b/i,'').replace(/\b(at|to|of|in|with|and)\s*$/i,'')),unit=eq?'':(after.match(/^(hz|%|percent|km|m\/s|m|ms|s|shots?)\b|^%/i)||[''])[0];
 return {name:word||({hz:'Frequency','%':'Noise',km:'Place',m:'Distance',shots:'Shots'})[unit.toLowerCase()]||(k?'Value '+(k+1):'Value'),unit}}
function read(text){
 const lines=text.split('\n').map((t,i)=>({n:i+1,text:clean(t.replace(/#.*$/,''))})).filter(l=>l.text),vary=[];
 for(const l of lines){if((l.text.match(/\{/g)||[]).length!==(l.text.match(/\}/g)||[]).length)throw Error('Line '+l.n+': a brace is missing.');l.at=[];for(const m of l.text.matchAll(/\{([^{}]*)\}/g)){l.at.push(vary.length);const t=title(l.text,m.index,m.index+m[0].length,vary.length),v=values(m[1]);if(/^(build|make)\b/i.test(l.text)&&!Number.isFinite(Number(v[0])))t.name='Earth';else if(/^shoot\b/i.test(l.text))t.name=/acoustic|elastic/i.test(v[0])?'Waves':({hz:'Shot frequency',km:'Place of the shot',s:'Record length'})[t.unit.toLowerCase()]||t.name;vary.push({...t,values:v,line:l.n})}}
 const names=new Map();for(const v of vary){const k=names.get(v.name)||0;names.set(v.name,k+1);if(k)v.name+=' ('+(k+1)+')'}
 const count=vary.reduce((n,v)=>n*v.values.length,1);if(count>MOST)throw Error('This makes '+count+' runs. '+MOST+' are possible at once.');
 // The first list changes slowest, so an earth in the first line is built only once.
 const runs=Array.from({length:lines.length?count:0},(_,i)=>{const pick=[];let k=i;for(let j=vary.length-1;j>=0;j--){pick[j]=vary[j].values[k%vary[j].values.length];k=Math.floor(k/vary[j].values.length)}return {pick,lines:lines.map(l=>{let j=0;return {n:l.n,text:l.text.replace(/\{[^{}]*\}/g,()=>pick[l.at[j++]])}})}});
 return {lines,vary,runs};
}
/* Numbers of a section: n traces of ns samples */
function measure(a,n,ns,step){
 let p=0,d=0,top=0;for(let i=0;i<n;i++)for(let j=0;j<ns;j++){const v=a[i*ns+j];p+=v*v;top=Math.max(top,Math.abs(v));if(j){const q=v-a[i*ns+j-1];d+=q*q}}
 let events=0;for(let i=0;i<n;i++)for(let j=1;j<ns-1;j++){const v=Math.abs(a[i*ns+j]);if(v>.06*top&&v>=Math.abs(a[i*ns+j-1])&&v>Math.abs(a[i*ns+j+1]))events++}
 // The mean square frequency follows from the differences of neighbours: |D|² = 4 sin²(πf·step)|A|².
 const s=p?Math.min(1,Math.sqrt(d/p)/2):0;return {rms:Math.sqrt(p/Math.max(1,n*ns)),peak:top,cycles:Math.asin(s)/Math.PI/step,events:events/Math.max(1,n)};
}
function nrms(a,b){if(a.length!==b.length)return null;let p=0,q=0,d=0;for(let i=0;i<a.length;i++){p+=a[i]*a[i];q+=b[i]*b[i];d+=(a[i]-b[i])**2}const s=Math.sqrt(p)+Math.sqrt(q);return s?200*Math.sqrt(d)/s:0}
return {read,values,measure,nrms,MOST};
})();
if(typeof module!=='undefined')module.exports=automateScript;
