// Offline-first, kept deliberately simple so it can never hold up a launch:
// 1. Where supported (Chrome 123+), the browser serves the saved page itself, without waking this worker.
// 2. Otherwise the saved page is returned straight away, with time limits so nothing can wait forever.
// Fetching newer versions is done by the page after it has opened, never during the launch.
const P='currency-',C=P+'v2',ROOT='./';
const ASSETS=['./','./manifest.webmanifest','./icon-192.png','./icon-512.png','./icon-maskable-512.png','./apple-touch-icon.png'];
const good=r=>r&&r.ok&&!r.redirected&&r.type==='basic';
const limit=(p,ms)=>Promise.race([p.catch(()=>null),new Promise(r=>setTimeout(()=>r(null),ms))]);
self.addEventListener('install',e=>{
  try{if(e.addRoutes)e.waitUntil(Promise.resolve(e.addRoutes({condition:{urlPattern:new URLPattern({pathname:new URL(ROOT,location.href).pathname,baseURL:location.origin}),requestMode:'navigate'},source:{cacheName:C}})).catch(()=>{}))}catch(_){}
  e.waitUntil((async()=>{
    const c=await caches.open(C),r=await fetch(new Request(ROOT,{cache:'reload'}));
    if(!good(r))throw new Error('page not available');   // keep the old version rather than install half of a new one
    await c.put(ROOT,r);
    await Promise.allSettled(ASSETS.slice(1).map(async u=>{const a=await fetch(new Request(u,{cache:'reload'}));if(good(a))await c.put(u,a)}));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith(P)&&x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  const q=e.request,u=new URL(q.url);
  if(q.method!=='GET'||u.origin!==location.origin||u.searchParams.has('fresh'))return;
  const nav=q.mode==='navigate';
  e.respondWith((async()=>{
    const hit=await limit(caches.open(C).then(c=>c.match(nav?ROOT:q)),1500);
    if(hit)return hit;
    return await limit(fetch(q),10000)||new Response('Offline. Open the app once with internet.',{status:503,headers:{'content-type':'text/plain'}});
  })());
});
