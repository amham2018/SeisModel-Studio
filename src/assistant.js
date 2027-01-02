/* The assistant's knowledge: finds the part of the manual that answers a question, and reads the open model.
   No network. Every answer comes from the manual or from numbers of the model, and says which. */
const assistantMind=(()=>{

const plain=s=>s.toLowerCase().replace(/₂/g,'2').replace(/[^a-z0-9+\-/ ]/g,' ').replace(/\s+/g,' ').trim();
const common=new Set('a an the of to in on at by for with and or is are was be been it its this that these those what which who how why when where do does did can could should would will shall i you we me my our your from as if then than so not no there here about into out up down over under one some any all more most get make use used using work works mean means between please tell explain show give need want see know have has had help'.split(' '));
const same={multiples:'multiple',peg:'multiple',reverberation:'multiple',blurry:'resolution',blurred:'resolution',sharp:'resolution',sharper:'resolution',quality:'image',loss:'attenuation',q:'attenuation',absorption:'attenuation',speed:'velocity',speeds:'velocity',fast:'velocity',vti:'anisotropy',tti:'anisotropy',anisotropic:'anisotropy',fwi:'full-waveform',invert:'inversion',segy:'seg-y',sgy:'seg-y',streamers:'streamer',obn:'node',nodes:'node',reef:'carbonate',picture:'image',photo:'image',gather:'gathers',shot:'shots',shoot:'shots',shooting:'shots',install:'offline',internet:'offline',gpu:'graphics',video:'movie',film:'movie',animation:'movie',ai:'training',learning:'training',labels:'training',labelled:'training',dataset:'training',datasets:'training',download:'export',hydrocarbon:'oil',hydrocarbons:'oil',undo:'undo',timelapse:'time-lapse','4d':'time-lapse'};
const stem=w=>{w=same[w]||w;if(w.length>4&&!/ss$/.test(w))w=w.replace(/(ations?|ings?|ers?|ies|es|ed|s)$/,m=>/^(ies)$/.test(m)?'y':/^ation/.test(m)?'at':'');return w.length>4?w.replace(/e$/,''):w};
const words=s=>plain(s).split(' ').map(w=>w.replace(/^[-/]+|[-/]+$/g,'')).filter(w=>w&&!common.has(w)).map(stem);

/* The manual in passages: one for each heading, cut where it gets long */
function passages(docs){
 const out=[];
 for(const {name,text} of docs){
  const path=[];let title=name,lines=[],code=false;
  const put=()=>{const body=lines.join('\n').trim();lines=[];if(!body)return;const parts=[];let now='';for(const p of body.split(/\n{2,}/)){if(now&&now.length+p.length>900){parts.push(now);now=''}now+=(now?'\n\n':'')+p}if(now)parts.push(now);parts.forEach((t,i)=>out.push({doc:name,title,path:path.filter(Boolean).slice(0,-1),text:t,part:i}))};
  for(const line of text.split('\n')){if(/^```/.test(line))code=!code;const h=!code&&line.match(/^(#{1,5}) +(.+)/);if(h){put();path.length=h[1].length;path[h[1].length-1]=title=h[2].replace(/[*`]/g,'').trim()}else if(!/^(!\[|<)/.test(line.trim()))lines.push(line)}
  put();
 }
 return out;
}
/* Words that are rare in the manual count most, words of a heading count four times */
function index(list){
 const at=new Map(),size=[];
 list.forEach((p,i)=>{const seen=new Map(),add=(w,n)=>seen.set(w,(seen.get(w)||0)+n),body=words(p.text);for(const w of body)add(w,1);for(const w of words(p.title))add(w,p.part?2:4);for(const q of p.path)for(const w of words(q))add(w,.5);size[i]=body.length+8;for(const [w,n] of seen){if(!at.has(w))at.set(w,[]);at.get(w).push([i,n])}});
 const mean=size.reduce((a,b)=>a+b,0)/Math.max(1,size.length);
 return {named:t=>list.filter(p=>plain(p.title)===plain(t)),find(question,most=3){
  const q=[...new Set(words(question))],score=new Map(),hit=new Map();let whole=0;
  for(const w of q){const l=at.get(w),idf=Math.log(1+(list.length-(l?.length||0)+.5)/((l?.length||0)+.5));whole+=idf;for(const [i,n] of l||[]){score.set(i,(score.get(i)||0)+(list[i].weight||1)*idf*n*2.2/(n+1.2*(.4+.6*size[i]/mean)));hit.set(i,(hit.get(i)||0)+idf)}}
  const exact=plain(question);for(const [i,s] of score){const t=plain(list[i].title);if(t.length>3&&(' '+exact+' ').includes(' '+t+' '))score.set(i,s*1.5+(list[i].part?0:2))}
  // cover: the share of the question, by weight, that the passage speaks about.
  return [...score].sort((a,b)=>b[1]-a[1]).slice(0,most).map(([i,s])=>({...list[i],score:s,cover:hit.get(i)/(whole||1)}));
 }};
}

/* A word that is written wrong becomes the nearest one that the program knows. known: word → how often it is used. */
function apart(a,b,most){if(Math.abs(a.length-b.length)>most)return most+1;let p=[],q=Array.from({length:b.length+1},(_,j)=>j);for(let i=1;i<=a.length;i++){const n=[i];for(let j=1;j<=b.length;j++){n[j]=Math.min(q[j]+1,n[j-1]+1,q[j-1]+(a[i-1]!==b[j-1]));if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])n[j]=Math.min(n[j],p[j-2]+1)}p=q;q=n}return q[b.length]}
function spell(text,known){const changed=[];const out=text.replace(/[A-Za-z]{4,}/g,w=>{const t=w.toLowerCase();if(known.has(t)||known.has(t.replace(/(es|s|ed|ing|ly)$/,'')))return w;const most=t.length<8?1:2;let best='',by=most+1,use=0;for(const [k,n] of known){if(k.length<4||k[0]!==t[0]&&k[1]!==t[1])continue;const d=apart(t,k,most);if(d<by||d===by&&d<=most&&n>use){best=k;by=d;use=n}}if(!best||by>most)return w;changed.push([w,best]);return best});return {text:out,changed}}

/* A question about one word of the trade */
function term(text,terms,inside=false){
 if(inside){const t=' '+plain(text)+' ',stems=words(text);return terms.flatMap(q=>q.names.map(n=>[n,q])).sort((a,b)=>b[0].length-a[0].length).find(([n])=>t.includes(' '+plain(n)+' ')||stems.includes(words(n).join(' ')))?.[1]||(/thin|blurr|sharp/.test(t)?terms.find(q=>q.names.includes('resolution')):null)}
 const t=plain(text).replace(/^(please )?(what (is|are|does|do)|whats|explain|define|describe|tell me about|meaning of|what do you mean by|how (does|do))( an?| the)? /,'').replace(/ (mean|means|work|works|stand for|in seismic|in geophysics)$/,'').trim();
 return terms.find(q=>q.names.some(n=>plain(n)===t||plain(n)===t.replace(/s$/,'')))||null;
}

/* What kind of request is it? */
function intent(text){
 const t=plain(text),q=/\?\s*$/.test(text.trim())||/^(what|why|how|which|when|where|who|can|could|should|does|do i|is|are|explain|tell me|describe|define|meaning)\b/.test(t);
 if(/^(yes|yep|ok|okay|sure|do it|do that|go|go ahead|please do|fix it|apply)( please)?$/.test(t))return 'yes';
 if(/^(hi|hello|hey|thanks|thank you|good morning|good evening)\b/.test(t)&&t.split(' ').length<4)return 'hello';
 if(/^(what can you do|help|what can i (ask|say|do)|who are you)\b/.test(t))return 'able';
 if(/\b(review|check|audit|improve|realistic|wrong with|problems? with)\b/.test(t)&&/\b(my|this|the|it|model|section|seismic|settings|survey|more)\b/.test(t)&&!/benchmark|quality control/.test(t))return 'review';
 if(/\b(next|what now|what should i do|where do i start|how do i start|get started)\b/.test(t)&&t.split(' ').length<10)return 'next';
 if(/\b(this|the) window\b/.test(t))return 'window';
 if(/^(explain|describe|summari[sz]e|tell me about|what is|what am i (seeing|looking at)|what do i see)\b/.test(t)&&/\b(this|my|see|seeing|looking at|open)\b/.test(t)&&/\b(model|section|seismic|earth|picture|image|data|this|see|seeing|looking)\b/.test(t))return 'explain';
 return q?'question':'request';
}

/* One column of rock: beds, times and the contrasts between them */
function column({depth,vp,vs,rho},{freq=0}={}){
 const n=vp.length,dz=depth/(n-1),time=new Float64Array(n),beds=[];for(let j=1;j<n;j++)time[j]=time[j-1]+2000*dz/((vp[j]+vp[j-1])/2);
 let from=0;for(let j=1;j<=n;j++)if(j===n||Math.abs(vp[j]*rho[j]/(vp[j-1]*rho[j-1])-1)>.012){const m=(from+j-1)>>1;beds.push({top:from*dz,base:Math.min(depth,j*dz),vp:vp[m],vs:vs[m],rho:rho[m],time:time[from]});from=j}
 for(let i=1;i<beds.length;i++){const a=beds[i-1],b=beds[i],p=a.vp*a.rho,q=b.vp*b.rho;b.rc=(q-p)/(q+p)}
 for(const b of beds){b.thick=b.base-b.top;b.water=b.vs<1&&b.vp<1600;b.quarter=freq?b.vp/freq/4:0}
 const at=z=>Math.max(0,Math.min(n-1,Math.round(z/dz)));
 return {beds,depth,dz,time:z=>time[at(z)],bed:z=>beds.find(b=>z<b.base)||beds.at(-1),sea:beds[0]?.water?beds[0].base:0};
}
// Rock names are a guess from velocity and density, and are called so.
function likely({vp,vs,rho}){if(vs<1)return 'water';if(vp>4250&&vp<4700&&rho<2.25)return 'salt';if(vp>5400&&rho>2.75)return 'anhydrite or dolomite';if(vp>4600)return 'tight carbonate or basement';if(vp>3600)return 'hard sandstone or limestone';if(vp>2600)return 'compacted sand and shale';if(vp>1900)return 'young sand and shale';return 'soft mud near the sea floor'}
return {passages,index,intent,term,column,likely,words,plain,spell};
})();
if(typeof module!=='undefined')module.exports=assistantMind;
