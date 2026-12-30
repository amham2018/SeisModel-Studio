// A small PDF writer: A4 pages with text, lines, tables and pictures.
function pdfLibrary(){
 const W=595.28,H=841.89,ascii=[278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,...Array(10).fill(556),278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584];
 const swap={'₀':'0','₁':'1','₂':'2','₃':'3','₄':'4','→':'->','−':'-','≤':'<=','≥':'>=','≈':'~','–':'\x96','—':'\x97','’':'\x92','‘':'\x91','“':'\x93','”':'\x94','•':'\x95','…':'\x85','λ':'lambda','φ':'phi','θ':'theta','∞':'inf','\t':' '};
 // One byte per character, as the standard fonts of a PDF expect.
 const plain=s=>[...String(s)].map(c=>swap[c]??(c.charCodeAt(0)<256?c:'?')).join('');
 const width=(s,size,bold)=>{let w=0;for(const c of plain(s)){const k=c.charCodeAt(0);w+=ascii[k-32]??556;}return w*size/1000*(bold?1.06:1);};
 function wrap(s,room,size,bold){const out=[];for(const part of String(s).split('\n')){let line='';for(let word of part.split(' ')){while(width(word,size,bold)>room&&word.length>1){let n=word.length-1;while(n>1&&width(word.slice(0,n),size,bold)>room)n--;if(line){out.push(line);line='';}out.push(word.slice(0,n));word=word.slice(n);}const t=line?line+' '+word:word;if(width(t,size,bold)>room){out.push(line);line=word;}else line=t;}out.push(line);}return out;}
 function create({title='',author='',footer=''}={}){
  const M=48,pages=[],images=[],marks=[];let page=null,y=0;const n=v=>+v.toFixed(2),esc=s=>plain(s).replace(/[\\()]/g,'\\$&');
  const add=()=>{page=[];pages.push(page);y=H-M;},room=h=>{if(!page||y-h<M+16)add();};
  const put=(x,yy,s,size,bold,grey=0)=>page.push('BT /F'+(bold?2:1)+' '+size+' Tf '+grey+' g '+n(x)+' '+n(yy)+' Td ('+esc(s)+') Tj ET');
  const api={
   get left(){return y-M;},page:add,
   gap(h){y-=h;return api;},
   heading(s,level=1){const size=level===0?24:level===1?15:11.5;room(size+42);if(level===1){marks.push({title:s,page:pages.length-1,y});y-=8;}for(const l of wrap(s,W-2*M,size,true)){room(size*1.3);y-=size*1.2;put(M,y,l,size,true);}y-=level?6:10;return api;},
   text(s,{size=10,grey=0,bold=false}={}){for(const l of wrap(s,W-2*M,size,bold)){room(size*1.4);y-=size*1.35;put(M,y,l,size,bold,grey);}y-=5;return api;},
   table(rows,head,shares){const k=(head||rows[0]||[]).length;if(!k)return api;const total=(shares||Array(k).fill(1)).reduce((a,b)=>a+b,0),wide=(shares||Array(k).fill(1)).map(v=>v/total*(W-2*M)),row=(cells,bold)=>{const parts=cells.map((s,i)=>wrap(s??'',wide[i]-8,8.5,bold)),h=Math.max(1,...parts.map(p=>p.length))*11+5;if(y-h<M+16){add();if(head&&!bold)row(head,true);}let x=M;parts.forEach((p,i)=>{p.forEach((l,j)=>put(x+2,y-10-11*j,l,8.5,bold));x+=wide[i];});y-=h;page.push((bold?'0.35':'0.85')+' G 0.5 w '+n(M)+' '+n(y)+' m '+n(W-M)+' '+n(y)+' l S');};if(head)row(head,true);for(const r of rows)row(r,false);y-=9;return api;},
   // bytes: a JPEG picture of w by h pixels.
   image(bytes,w,h,{caption='',most=340}={}){let iw=W-2*M,ih=iw*h/w;if(ih>most){iw*=most/ih;ih=most;}room(ih+(caption?20:8));images.push({bytes,w,h});y-=ih;page.push('q '+n(iw)+' 0 0 '+n(ih)+' '+n(M+(W-2*M-iw)/2)+' '+n(y)+' cm /I'+images.length+' Do Q');y-=6;if(caption)api.text(caption,{size:8.5,grey:.35});return api;},
   bytes(){
    if(!pages.length)add();const parts=[],at=[0];let size=0;const latin=s=>{const b=new Uint8Array(s.length);for(let i=0;i<s.length;i++)b[i]=s.charCodeAt(i);return b;},write=b=>{const q=typeof b==='string'?latin(b):b;parts.push(q);size+=q.length;},object=(id,body,data)=>{at[id]=size;write(id+' 0 obj\n'+body);if(data){write('\nstream\n');write(data);write('\nendstream');}write('\nendobj\n');};
    write('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n');const P=pages.length,I=images.length,img=6,first=img+I,out=first+2*P,own=marks.length;
    object(1,'<< /Type /Catalog /Pages 2 0 R'+(own?' /Outlines '+out+' 0 R /PageMode /UseOutlines':'')+' >>');object(2,'<< /Type /Pages /Count '+P+' /Kids ['+pages.map((_,i)=>first+2*i+' 0 R').join(' ')+'] >>');
    object(3,'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');object(4,'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');object(5,'<< /Title ('+esc(title)+') /Author ('+esc(author)+') /Creator (SeisModel Studio) >>');
    images.forEach((q,i)=>object(img+i,'<< /Type /XObject /Subtype /Image /Width '+q.w+' /Height '+q.h+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+q.bytes.length+' >>',q.bytes));
    pages.forEach((p,i)=>{page=p;const saved=p.length;put(M,M-18,footer,8,false,.4);const s=(i+1)+' / '+P;put(W-M-width(s,8),M-18,s,8,false,.4);const body=latin(p.join('\n'));p.length=saved;object(first+2*i,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+W+' '+H+'] /Resources << /Font << /F1 3 0 R /F2 4 0 R >>'+(I?' /XObject << '+images.map((_,k)=>'/I'+(k+1)+' '+(img+k)+' 0 R').join(' ')+' >>':'')+' >> /Contents '+(first+2*i+1)+' 0 R >>');object(first+2*i+1,'<< /Length '+body.length+' >>',body);});
    if(own){object(out,'<< /Type /Outlines /First '+(out+1)+' 0 R /Last '+(out+own)+' 0 R /Count '+own+' >>');marks.forEach((q,i)=>object(out+1+i,'<< /Title ('+esc(q.title)+') /Parent '+out+' 0 R'+(i?' /Prev '+(out+i)+' 0 R':'')+(i<own-1?' /Next '+(out+2+i)+' 0 R':'')+' /Dest ['+(first+2*q.page)+' 0 R /XYZ 0 '+n(q.y)+' null] >>'));}
    const start=size,count=out+(own?own+1:0);write('xref\n0 '+count+'\n0000000000 65535 f \n'+Array.from({length:count-1},(_,i)=>String(at[i+1]).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+count+' /Root 1 0 R /Info 5 0 R >>\nstartxref\n'+start+'\n%%EOF\n');
    const all=new Uint8Array(size);let o=0;for(const q of parts){all.set(q,o);o+=q.length;}return all;
   }};
  return api;
 }
 return {create,wrap,width,plain};
}
const studioPdf=pdfLibrary();
