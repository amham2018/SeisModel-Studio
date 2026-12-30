/* An animated GIF from pictures of the same size: 255 colours chosen by median cut, and only the pixels that changed. */
const studioGif=(()=>{
'use strict';
// Colours are counted on a grid of 32 × 32 × 32. The box with the widest spread, weighted by its pixels, is cut at its median.
function palette(pictures,most=255){
 const n=new Uint32Array(32768);for(const d of pictures)for(let i=0;i<d.length;i+=4)n[(d[i]>>3)<<10|(d[i+1]>>3)<<5|d[i+2]>>3]++;
 const part=(k,a)=>k>>(10-5*a)&31,used=[];for(let k=0;k<32768;k++)if(n[k])used.push(k);
 const wrap=list=>{let count=0,axis=0,wide=-1;for(const k of list)count+=n[k];for(let a=0;a<3;a++){let lo=32,hi=-1;for(const k of list){const v=part(k,a);if(v<lo)lo=v;if(v>hi)hi=v}if(hi-lo>wide){wide=hi-lo;axis=a}}return {list,count,axis,score:wide*Math.sqrt(count)}};
 const boxes=[wrap(used)];while(boxes.length<most){let b=0;for(let i=1;i<boxes.length;i++)if(boxes[i].score>boxes[b].score)b=i;const q=boxes[b];if(!(q.score>0))break;q.list.sort((x,y)=>part(x,q.axis)-part(y,q.axis));let s=0,c=0;while(c<q.list.length-1&&(s+=n[q.list[c]])<q.count/2)c++;c=Math.max(1,Math.min(q.list.length-1,c));boxes.splice(b,1,wrap(q.list.slice(0,c)),wrap(q.list.slice(c)))}
 const colours=new Uint8Array(768),index=new Uint8Array(32768),set=new Uint8Array(32768);
 boxes.forEach((b,i)=>{const s=[0,0,0];for(const k of b.list){for(let a=0;a<3;a++)s[a]+=n[k]*(part(k,a)*8+4);index[k]=i;set[k]=1}for(let a=0;a<3;a++)colours[3*i+a]=Math.round(s[a]/b.count)});
 return {colours,find(r,g,b){const k=(r>>3)<<10|(g>>3)<<5|b>>3;if(!set[k]){let best=0,far=1e9;for(let i=0;i<boxes.length;i++){const e=(colours[3*i]-r)**2+(colours[3*i+1]-g)**2+(colours[3*i+2]-b)**2;if(e<far){far=e;best=i}}index[k]=best;set[k]=1}return index[k]}};
}
function pack(px,put){
 const next=new Int16Array(4096*256).fill(-1);let bits=9,code=258,hold=0,have=0,block=[];const out=c=>{hold|=c<<have;have+=bits;while(have>=8){block.push(hold&255);hold>>>=8;have-=8;if(block.length===255){put([255,...block]);block=[]}}};
 out(256);let at=px[0];for(let i=1;i<px.length;i++){const k=at<<8|px[i],to=next[k];if(to>=0){at=to;continue}out(at);if(code<4096){next[k]=code++;if(code-1===1<<bits&&bits<12)bits++}else{out(256);next.fill(-1);bits=9;code=258}at=px[i]}
 out(at);out(257);if(have)block.push(hold&255);if(block.length)put([block.length,...block]);put([0]);
}
/* get(k) gives picture k as RGBA. delay in hundredths of a second, hold for the last picture. */
async function make({w,h,count,get,delay=8,hold=150,tell=async()=>{}}){
 const parts=[],put=a=>parts.push(Uint8Array.from(a)),two=v=>[v&255,v>>8],tries=[];for(let i=0;i<Math.min(6,count);i++)tries.push((await get(Math.round(i*(count-1)/Math.max(1,Math.min(6,count)-1)))).slice());
 const p=palette(tries);tries.length=0;put([71,73,70,56,57,97,...two(w),...two(h),0xf7,0,0]);parts.push(p.colours);put([33,255,11,...[...'NETSCAPE2.0'].map(c=>c.charCodeAt(0)),3,1,0,0,0]);let was=null;
 for(let k=0;k<count;k++){const d=await get(k),a=new Uint8Array(w*h),px=new Uint8Array(w*h);for(let i=0;i<a.length;i++){const v=p.find(d[4*i],d[4*i+1],d[4*i+2]);a[i]=v;px[i]=was&&was[i]===v?255:v}was=a;
  put([33,249,4,5,...two(k===count-1?hold:delay),255,0,44,0,0,0,0,...two(w),...two(h),0,8]);pack(px,put);if(await tell((k+1)/count)===false)return null}
 put([59]);return parts;
}
return {make,palette};
})();
if(typeof module!=='undefined')module.exports=studioGif;
