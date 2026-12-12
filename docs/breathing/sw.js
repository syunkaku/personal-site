// Increment VERSION when publishing changes to the app or its assets.
const VERSION='v2-i18n';
const BASE=self.registration.scope;
const PREFIX='breathing-selfhost-'+encodeURIComponent(BASE)+'-';
const CACHE=PREFIX+VERSION;
const APP=new URL('index.html',BASE).href;
const ASSETS=[APP,...['manifest.webmanifest','icon-192.png','icon-512.png'].map(path=>new URL(path,BASE).href)];
async function appResponse(response){
 return response.ok&&!response.redirected&&response.headers.get('content-type')?.includes('text/html')&&(await response.clone().text()).includes('id="breath-practice"');
}
self.addEventListener('install',event=>{
 event.waitUntil((async()=>{
  const page=await fetch(APP,{cache:'reload'});
  if(!await appResponse(page))throw Error('App unavailable for offline caching');
  const resources=await Promise.all(ASSETS.slice(1).map(async path=>{
   const response=await fetch(path,{cache:'reload'});
   if(!response.ok||response.redirected||response.headers.get('content-type')?.includes('text/html'))throw Error('Asset unavailable');
   return [path,response];
  }));
  const cache=await caches.open(CACHE);
  await Promise.all([cache.put(APP,page),...resources.map(([path,response])=>cache.put(path,response))]);
  await self.skipWaiting();
 })());
});
self.addEventListener('activate',event=>{
 event.waitUntil((async()=>{
  for(const key of await caches.keys())if(key.startsWith(PREFIX)&&key!==CACHE)await caches.delete(key);
  await self.clients.claim();
 })());
});
self.addEventListener('message',event=>{
 if(event.data?.type==='OFFLINE_STATUS'&&event.ports[0])event.waitUntil((async()=>{
  const cache=await caches.open(CACHE);
  const ready=(await Promise.all(ASSETS.map(path=>cache.match(path)))).every(Boolean);
  event.ports[0].postMessage({ready});
 })());
});
self.addEventListener('fetch',event=>{
 const request=event.request,url=new URL(request.url);
 if(request.method!=='GET'||url.origin!==self.location.origin)return;
 const navigation=request.mode==='navigate'&&(url.pathname===new URL(BASE).pathname||url.pathname===new URL(APP).pathname);
 const asset=ASSETS.slice(1).find(path=>new URL(path).pathname===url.pathname);
 if(!navigation&&!asset)return;
 event.respondWith((async()=>{
  const cache=await caches.open(CACHE);
  if(!navigation)return (await cache.match(asset))||fetch(request);
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),2000);
  try{
   const response=await fetch(request,{signal:controller.signal});
   if(await appResponse(response)){
    await cache.put(APP,response.clone());return response;
   }
   return response;
  }catch(error){
   const cached=await cache.match(APP);
   if(cached)return cached;
   return new Response('请联网打开一次，完成离线缓存。',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});
  }finally{clearTimeout(timeout)}
 })());
});
