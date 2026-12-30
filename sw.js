/* Keeps the last version that was opened, so the app also starts without internet. With internet the newest version always comes first. */
const store='seismodel-studio';
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{
 const q=e.request,u=new URL(q.url);if(q.method!=='GET'||q.headers.has('range')||u.origin!==location.origin||!u.pathname.startsWith(new URL(self.registration.scope).pathname))return;
 // One copy of the page, whatever example or link opened it.
 const key=q.mode==='navigate'?u.origin+u.pathname:q.url;
 e.respondWith((async()=>{const box=await caches.open(store);try{const r=await fetch(q.mode==='navigate'?new Request(q.url,{cache:'no-cache',credentials:'same-origin'}):q);if(r.ok&&r.type==='basic')e.waitUntil(box.put(key,r.clone()).catch(()=>{}));return r}catch(x){const had=await box.match(key);if(had)return had;throw x}})());
});
