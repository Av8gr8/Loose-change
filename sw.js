// Offline-first: opens instantly from the saved copy, and fetches a fresh one in the background
// for next time. Other apps on the same github.io address (Jet Receipts) clear every cache there
// when they update, so the page is also kept in IndexedDB, which they don't touch.
const P='currency-',C=P+'v1',SHELL='./index.html';
const ASSETS=['./index.html','./manifest.webmanifest','./icon-192.png','./icon-512.png','./icon-maskable-512.png','./apple-touch-icon.png'];
const db=()=>new Promise((ok,no)=>{const r=indexedDB.open('currency-shell',1);r.onupgradeneeded=()=>r.result.createObjectStore('f');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
const idb=(mode,f)=>db().then(d=>new Promise((ok,no)=>{const q=f(d.transaction('f',mode).objectStore('f'));q.onsuccess=()=>{ok(q.result);d.close()};q.onerror=()=>no(q.error)}));
const good=r=>r.ok&&!r.redirected&&r.type==='basic';
const keep=async(key,r)=>(await caches.open(C)).put(key,r);
async function keepShell(r){const t=await r.clone().text();await (await caches.open(C)).put(SHELL,r);await idb('readwrite',s=>s.put(t,'html')).catch(()=>{})}
self.addEventListener('install',e=>{
  e.waitUntil(Promise.allSettled(ASSETS.map(async u=>{const r=await fetch(new Request(u,{cache:'reload'}));if(good(r))await(u===SHELL?keepShell(r):keep(u,r))})));
  self.skipWaiting();
});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith(P)&&x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  const q=e.request;
  if(q.method!=='GET'||new URL(q.url).origin!==location.origin)return;
  const nav=q.mode==='navigate';
  const net=fetch(q,{cache:'no-cache'}).then(async r=>{if(good(r)){const c=r.clone();await(nav?keepShell(c):keep(q,c))}return r}).catch(()=>null);
  e.waitUntil(net);
  e.respondWith((async()=>{
    const hit=await(await caches.open(C)).match(nav?SHELL:q);if(hit)return hit;
    if(nav){const t=await idb('readonly',s=>s.get('html')).catch(()=>null);if(t)return new Response(t,{headers:{'content-type':'text/html; charset=utf-8'}})}
    return await net||new Response('Offline',{status:503});
  })());
});
