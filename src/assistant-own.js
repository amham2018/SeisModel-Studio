/* SeisModel's own language model. It was trained from nothing on sentences about this program, made from rules, and knows nothing else.
   It reads a request and writes steps. A number is never written by it: it only points at a number in the request. */
const assistantOwn=(()=>{
'use strict';
const BUCKETS=8192,MOST=64,DEEP=40,ROCKS=['gas sand','oil sand','brine sand','sand','shale','limestone','chalk','dolomite','salt','anhydrite','coal','basalt','basement','reef'],THINGS=['water','frequency','noise','length'],FILES=['seismic','velocity','picture'],COUNT=10;
const SMALL={zero:0,one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,eleven:11,twelve:12,dozen:12,thirteen:13,fourteen:14,fifteen:15,sixteen:16,eighteen:18,twenty:20,thirty:30,forty:40,fifty:50,sixty:60,seventy:70,eighty:80,ninety:90,hundred:100,thousand:1000,deux:2,trois:3,quatre:4,cinq:5,dix:10,vingt:20,cent:100,mille:1000,dos:2,tres:3,cuatro:4,cinco:5,diez:10,veinte:20,zwei:2,drei:3,vier:4,fünf:5,zehn:10,zwanzig:20,hundert:100,tausend:1000};
/* Words, marks and numbers of a request. Numbers in words become numbers. "pour cent" and "per cent" stay words. */
function read(text){
 const raw=[...text.toLowerCase().normalize('NFC').replace(/₂/g,'2').replace(/(\d)[ ,](?=\d{3}(?!\d))/g,'$1').replace(/(\d),(?=\d)/g,'$1.').matchAll(/\d+(?:\.\d+)?|[a-zà-ÿœß]+\d*|[,.;?!%]/g)].map(m=>m[0]),out=[];let n=0;
 const put=v=>out.push({v,n:n++});
 for(let i=0;i<raw.length;i++){const w=raw[i];if(/^\d/.test(w)){put(Number(w));continue}
  if(!Object.hasOwn(SMALL,w)||w==='cent'&&/^(pour|per)$/.test(raw[i-1]||'')){out.push({w});continue}
  let sum=0,big=0,open=false;for(;i<raw.length;i++){const k=raw[i];if(!Object.hasOwn(SMALL,k)||k==='cent'&&/^(pour|per)$/.test(raw[i-1]||'')){if(k==='and'&&open&&sum%100===0&&sum&&Object.hasOwn(SMALL,raw[i+1]||''))continue;break}const v=SMALL[k];if(v===1000){big+=(sum||1)*v;sum=0}else if(v===100)sum=(sum||1)*v;else if(!open)sum=v;else if(sum%100>=20&&sum%10===0&&v<10||sum%100===0&&(sum||big))sum+=v;else break;open=true}
  i--;put(big+sum)}
 return out.slice(0,MOST);
}
const hash=t=>{let h=2166136261;for(let i=0;i<t.length;i++){h^=t.charCodeAt(i);h=Math.imul(h,16777619)}return (h>>>0)%BUCKETS};
// A word is the mean of its parts, so that a wrong letter or an ending changes little.
function parts(t){
 if(t.v!==undefined)return ['#','#'+Math.min(t.n,COUNT-1),'#~'+Math.round(Math.log2(Math.max(.5,t.v))),Number.isInteger(t.v)?'#i':'#f'].map(hash);
 const w=t.w,out=[hash('='+w)],s='<'+w+'>';if(w.length>2)for(const n of [3,4])for(let i=0;i+n<=s.length&&out.length<16;i++)out.push(hash(s.slice(i,i+n)));return out;
}
/* The words that it can write: a fixed list, the earths and the windows */
const words=(earths,windows)=>['end','add','replace','shoot','compare','invert','undo','save','acoustic','elastic','thick','depth','at','shots','every','Hz','from','to','over',...THINGS.flatMap(t=>['set '+t,'more '+t,'less '+t]),...FILES.map(f=>'export '+f),...ROCKS.map(r=>'rock '+r),...Array.from({length:COUNT},(_,i)=>'#'+i),...earths.map(e=>'earth '+e),...windows.map(w=>'open '+w)];
// What may follow what. The answer always has the form of steps.
const START=/^(end|add|replace|shoot|compare|invert|undo|save|(set|more|less|export|earth|open) .*)$/,MORE={add:['thick','depth','at'],shoot:['acoustic','elastic','shots','every','at','Hz','over'],compare:['Hz','shots'],invert:['from','shots']};
const FITS={thick:['m','km'],depth:['m','km'],every:['m','km'],at:['km','m'],shots:[],Hz:['Hz'],from:['Hz'],to:['Hz'],water:['m','km'],frequency:['Hz'],noise:['%'],length:['km','m']},unitAt=(tokens,t)=>{const w=tokens[tokens.indexOf(t)+1]?.w||'';return /^(km|k|kil[oó]m\w*)$/.test(w)?'km':/^(m|met\w*|m[èé]tr?\w*)$/.test(w)?'m':/^(hz|hert\w*|herc\w*)$/.test(w)?'Hz':/^(%|percent|per|pour|por|prozent)$/.test(w)?'%':''};
// "units" holds the unit of each number of the request, or nothing where it has none. Every number is used once.
function allowed(said,units){
 const last=said.at(-1),free=kind=>w=>/^#\d$/.test(w)&&+w.slice(1)<units.length&&!said.includes(w)&&(!units[+w.slice(1)]||FITS[kind].includes(units[+w.slice(1)])),has=kind=>units.some((_,i)=>free(kind)('#'+i)),rock=w=>w.startsWith('rock '),start=w=>START.test(w)&&(!w.startsWith('set ')||has(w.slice(4)));if(!said.length)return start;
 if(last==='add'||last==='replace'||last==='over'||said.at(-2)==='replace')return rock;if(Object.hasOwn(FITS,last))return free(last);if(last.startsWith('set '))return free(last.slice(4));if(said.at(-2)==='from')return w=>w==='to';
 let i=said.length-1;while(!START.test(said[i]))i--;const head=said[i],used=said.slice(i+1),more=(MORE[head]||[]).filter(w=>!used.includes(w)&&!(/^(ac|el)/.test(w)&&used.some(u=>/^(ac|el)/.test(u)))&&(!Object.hasOwn(FITS,w)||has(w))&&(w!=='from'||units.filter((u,i)=>!said.includes('#'+i)&&(!u||u==='Hz')).length>1));
 return w=>start(w)||more.includes(w)||/^(more|less) /.test(head)&&last===head&&free(head.slice(5))(w);
}
/* The steps in the form of the other model, with the units that stand beside the numbers */
function steps(said,tokens){
 const nums=tokens.filter(t=>t.v!==undefined),unit=t=>unitAt(tokens,t),get=w=>nums[+w.slice(1)],metres=t=>unit(t)==='km'||!unit(t)&&t.v<12?t.v*1000:t.v,km=t=>unit(t)==='m'||!unit(t)&&t.v>=400?t.v/1000:t.v,out=[];
 for(let i=0;i<said.length;i++){const w=said[i],next=said[i+1],cur=out.at(-1);
  if(w==='end')break;if(w.startsWith('earth '))out.push({do:'model',earth:w.slice(6)});else if(w.startsWith('open '))out.push({do:'open',window:w.slice(5)});else if(w.startsWith('export '))out.push({do:'export',what:{seismic:'seismic SEG-Y',velocity:'velocity SEG-Y',picture:'picture'}[w.slice(7)]});
  else if(w.startsWith('set ')){const t=w.slice(4),q=get(said[++i]);out.push({do:'set',what:{water:'water depth m',frequency:'frequency Hz',noise:'noise %',length:'length km'}[t],value:t==='water'?metres(q):t==='length'?km(q):q.v})}
  else if(/^(more|less) /.test(w)){const t=w.slice(5),s={do:'change',what:t,way:w.slice(0,4)};if(next?.[0]==='#'){const q=get(said[++i]);s.by=t==='water'?(unit(q)==='km'?q.v*1000:q.v):t==='length'?km(q):q.v}out.push(s)}
  else if(w==='add')out.push({do:'add',rock:said[++i].slice(5)});else if(w==='replace')out.push({do:'replace',rock:said[++i].slice(5),with:said[++i].slice(5)});else if(['shoot','compare','invert','undo','save'].includes(w))out.push({do:w});
  else if(w==='acoustic'||w==='elastic')cur.physics=w;else if(w==='over')cur.over=said[++i].slice(5);
  else{const q=get(said[++i]);if(w==='thick')cur.thick_m=unit(q)==='km'?q.v*1000:q.v;else if(w==='depth')cur.depth_m=metres(q);else if(w==='at')cur.at_km=km(q);else if(w==='shots')cur.shots=q.v;else if(w==='every')cur.every_m=unit(q)==='km'?q.v*1000:q.v;else if(w==='Hz')cur.Hz=q.v;else if(w==='from')cur.from_Hz=q.v;else if(w==='to')cur.to_Hz=q.v}}
 return out;
}
/* The network: three layers that read, two that write. Plain arithmetic, a few milliseconds for a request. */
let net=null;
function open(buffer){
 const head=new DataView(buffer),n=head.getUint32(4,true),info=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,8,n))),w={};if(head.getUint32(0,false)!==0x534d4f31)throw Error('This is not the model of the assistant.');let at=8+n;
 for(const [name,shape,small] of info.parts){const size=shape.reduce((a,b)=>a*b,1);if(small){const scale=new Float32Array(buffer,at,shape[0]),q=new Int8Array(buffer,at+4*shape[0],size),out=new Float32Array(size);for(let i=0,k=0;i<shape[0];i++)for(let j=0;j<shape[1];j++,k++)out[k]=q[k]*scale[i];w[name]=out;at+=4*shape[0]+size}else{w[name]=new Float32Array(buffer.slice(at,at+4*size));at+=4*size}at+=(4-at%4)%4}
 return net={w,words:info.words,D:w['ne.weight'].length,H:4};
}
const line=(x,n,name)=>{const W=net.w[name+'.weight'],b=net.w[name+'.bias'],out=b.length,into=x.length/n,y=new Float32Array(n*out);for(let r=0;r<n;r++)for(let o=0;o<out;o++){let s=b[o];for(let i=0,k=o*into,m=r*into;i<into;i++)s+=W[k+i]*x[m+i];y[r*out+o]=s}return y};
function norm(x,n,name){const W=net.w[name+'.weight'],b=net.w[name+'.bias'],D=net.D,y=new Float32Array(x.length);for(let r=0;r<n;r++){let m=0,v=0;for(let i=0;i<D;i++)m+=x[r*D+i];m/=D;for(let i=0;i<D;i++)v+=(x[r*D+i]-m)**2;const s=1/Math.sqrt(v/D+1e-5);for(let i=0;i<D;i++)y[r*D+i]=(x[r*D+i]-m)*s*W[i]+b[i]}return y}
function look(x,n,m,k,name,past){
 const {D,H}=net,d=D/H,q=line(x,n,name+'.q'),K=line(m,k,name+'.k'),V=line(m,k,name+'.v'),out=new Float32Array(n*D),a=new Float32Array(k);
 for(let r=0;r<n;r++)for(let h=0;h<H;h++){const end=past?r+1:k;let top=-1e9,sum=0;for(let j=0;j<end;j++){let s=0;for(let i=h*d;i<(h+1)*d;i++)s+=q[r*D+i]*K[j*D+i];a[j]=s/Math.sqrt(d);if(a[j]>top)top=a[j]}for(let j=0;j<end;j++)sum+=a[j]=Math.exp(a[j]-top);for(let j=0;j<end;j++){const s=a[j]/sum;for(let i=h*d;i<(h+1)*d;i++)out[r*D+i]+=s*V[j*D+i]}}
 return line(out,n,name+'.o');
}
const add=(x,y)=>{for(let i=0;i<x.length;i++)x[i]+=y[i];return x};
function layer(x,n,name,m,k){let h=norm(x,n,name+'.n1');add(x,look(h,n,h,n,name+'.a',!!m));if(m)add(x,look(norm(x,n,name+'.n2'),n,m,k,name+'.c'));const f=line(norm(x,n,name+'.n3'),n,name+'.f1');for(let i=0;i<f.length;i++)if(f[i]<0)f[i]=0;return add(x,line(f,n,name+'.f2'))}
/* A request → its steps, and how sure the model is (0 to 1). No steps means a question. */
function run(text){
 const tokens=read(text),{w,words:list,D}=net,n=tokens.length;if(!n)return {steps:[],sure:1};let x=new Float32Array(n*D);
 tokens.forEach((t,r)=>{const p=parts(t),s=1/Math.sqrt(p.length);for(const b of p)for(let i=0;i<D;i++)x[r*D+i]+=s*w['e.weight'][b*D+i];for(let i=0;i<D;i++)x[r*D+i]+=w.pe[r*D+i]});
 for(let l=0;l<3;l++)layer(x,n,'enc.'+l);x=norm(x,n,'ne');const ids=[list.length],said=[],units=tokens.filter(t=>t.v!==undefined).slice(0,COUNT).map(t=>unitAt(tokens,t));let sure=1;
 while(said.length<DEEP-1){const k=ids.length,z=new Float32Array(k*D);ids.forEach((t,r)=>{for(let i=0;i<D;i++)z[r*D+i]=w['t.weight'][t*D+i]+w.pd[r*D+i]});for(let l=0;l<2;l++)layer(z,k,'dec.'+l,x,n);const h=norm(z,k,'nd').subarray((k-1)*D),may=allowed(said,units);let best=-1,top=-1e9,sum=0;const score=list.map((t,j)=>{let s=0;for(let i=0;i<D;i++)s+=h[i]*w['t.weight'][j*D+i];return s}),high=Math.max(...score);
  score.forEach((s,j)=>{sum+=Math.exp(s-high);if(s>top&&may(list[j])){top=s;best=j}});if(best<0)break;sure=Math.min(sure,Math.exp(top-high)/sum);if(list[best]==='end')break;said.push(list[best]);ids.push(best)}
 return {steps:steps(said,tokens),sure,said};
}
let coming=null;
const load=()=>coming||=(async()=>{const r=await fetch(assistantLocal.root()+'own.bin');if(!r.ok)throw Error('The language model of the assistant is missing.');open(await r.arrayBuffer())})().catch(e=>{coming=null;throw e});
return {open,load,run,get ready(){return !!net},BUCKETS,MOST,DEEP,COUNT,read,parts,words,allowed,unitAt,steps};
})();
if(typeof module!=='undefined')module.exports=assistantOwn;
