/* The installed program: files of the computer, the title of the window, and the end of the work. In a browser "here" is false and nothing below runs. */
const studioHost=window.studioHost=(()=>{
'use strict';
const here=!!window.chrome?.webview&&location.hostname.endsWith('.invalid'),waiting=new Map(),PIECE=16<<20;let last=0;
const ask=(op,more={})=>here?new Promise((ok,no)=>{const id=++last;waiting.set(id,[ok,no]);chrome.webview.postMessage('ask '+JSON.stringify({id,op,...more}))}):Promise.reject(Error('This needs the Windows program.'));
function answer(id,r){const w=waiting.get(id);waiting.delete(id);if(w)r.error?w[1](Error(r.error)):w[0](r.value)}
const call=async(way,body)=>{const r=await fetch('/host/'+way,body===undefined?{}:{method:'POST',body});if(!r.ok)throw Error(await r.text());return r};
// Large files come in pieces, which the browser part may keep on disk.
async function read(f){const parts=[];for(let at=0;at<f.size;at+=PIECE){const b=await (await call('read/'+f.file+'/'+at+'/'+Math.min(PIECE,f.size-at))).blob();if(b.size!==Math.min(PIECE,f.size-at))throw Error(f.name+' could not be read completely.');parts.push(b)}const out=new File(parts,f.name);out.hostFile={file:f.file,name:f.name,path:f.path};return out}
async function write(file,blob,tell){
 await call('begin/'+file,'');
 try{for(let at=0;at<blob.size;at+=PIECE){const b=await blob.slice(at,at+PIECE).arrayBuffer(),n=+await (await call('write/'+file,b)).text();if(n!==b.byteLength)throw Error('The disk took only a part of the data.');tell?.((at+b.byteLength)/blob.size)}await call('done/'+file,'')}
 catch(e){await call('drop/'+file,'').catch(()=>{});throw e}
}
const pick=name=>ask('save',{name});
/* Every export asks for its place. The other files of the same export go beside the first. */
const made=new Map();let line=Promise.resolve(),pressed=0,beside='';
function keep(name,blob){
 const same=performance.now()-pressed<1000;pressed=performance.now();
 line=line.then(async()=>{if(!same)beside='';const f=await ask('save',{name,file:beside});if(!f){$('status').textContent='Not saved: '+name;return}beside=f.file;$('status').textContent='Writing '+f.name+'…';await write(f.file,await blob,p=>{if(p<1)$('status').textContent='Writing '+f.name+'… '+Math.round(100*p)+' %'});$('status').textContent='Saved '+f.path}).catch(e=>{$('status').textContent='Not saved: '+name+'. '+e.message;alert('Not saved: '+name+'\n\n'+e.message)});
}
async function open(list){
 if(!list?.length)return;await studioKit.ready();const files=[];for(const f of list){$('status').textContent='Reading '+f.name+'…';files.push(await read(f))}
 if(/\.(seismodel|json)$/i.test(files[0].name)&&(await studioOpenAny.look(files[0])).ways[0]==='project')return studioApplyProject(files[0]);
 return studioOpenAny.take(files);
}
const safe=f=>async(...a)=>{try{return await f(...a)}catch(e){$('status').textContent=e.message;alert(e.message)}};
const choose=safe(async()=>open(await ask('open')));
let shown='';const title=(name,dirty)=>{if(!here||shown===name+dirty)return;shown=name+dirty;ask('title',{name,dirty}).catch(()=>{})};
async function saveAndQuit(){if(await window.studioProjects.save())await ask('quit')}
if(here){
 const url=URL.createObjectURL.bind(URL),gone=URL.revokeObjectURL.bind(URL),click=HTMLAnchorElement.prototype.click;
 URL.createObjectURL=b=>{const u=url(b);if(b instanceof Blob)made.set(u,b);return u};URL.revokeObjectURL=u=>{made.delete(u);gone(u)};
 const grab=a=>{if(!a.hasAttribute('download')||!/^(blob|data):/.test(a.href))return false;keep(a.download||'export',made.get(a.href)||fetch(a.href).then(r=>r.blob()));return true};
 HTMLAnchorElement.prototype.click=function(){if(!grab(this))click.call(this)};
 document.addEventListener('click',e=>{const a=e.target.closest?.('a[download]');if(a&&grab(a))e.preventDefault()},true);
 // The menu of the browser part only where text is edited or selected.
 addEventListener('contextmenu',e=>{if(!e.target.closest?.('input,textarea,[contenteditable=true]')&&!String(getSelection()))e.preventDefault()});
 addEventListener('keydown',e=>{if(!(e.ctrlKey||e.metaKey)||e.altKey)return;const v={'+':1,'=':1,'-':-1,'0':0}[e.key];if(v===undefined)return;e.preventDefault();ask('zoom',{value:v}).catch(()=>{})});
 const look=()=>ask('theme',{dark:document.documentElement.dataset.theme==='dark'}).catch(()=>{});new MutationObserver(look).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});look();
 addEventListener('load',()=>ask('hello').then(r=>open(r.files)).catch(e=>{$('status').textContent=e.message}),{once:true});
}
/* Recent files */
let list;
function recent(){
 if(!list){list=studioKit.dialog({id:'recentWindow',title:'Recent files',main:'<div id="reList"></div>',foot:studioKit.field.button('reOpen','Open another file…',{main:true})});$('reOpen').onclick=()=>{list.close();choose()};list.hooks.open=draw}
 list.open();
}
async function draw(){
 const box=$('reList'),all=await ask('recent');box.replaceChildren();if(!all.length)box.append(Object.assign(document.createElement('p'),{textContent:'No files yet. Save a project, or open one.'}));
 all.forEach((f,index)=>{const row=document.createElement('div'),b=document.createElement('button'),x=document.createElement('button');row.className='reRow';b.type=x.type='button';b.disabled=!f.there;b.append(Object.assign(document.createElement('b'),{textContent:f.name}),Object.assign(document.createElement('span'),{textContent:f.there?f.folder+' · '+new Date(f.date).toLocaleString():'No longer in '+f.folder}));
  b.onclick=safe(async()=>{const got=await ask('reopen',{index,name:f.name});list.close();await open([got])});x.textContent='Forget';x.title='Takes it off this list. The file stays.';x.onclick=safe(async()=>{await ask('forget',{index,name:f.name});await draw()});row.append(b,x);box.append(row)});
}
return {here,ask,answer,read,write,pick,open,choose,title,recent,saveAndQuit,reveal:f=>ask('reveal',{file:f.file})};
})();
