const prefix='jarvis-shell-'+self.registration.scope+'-'
const cacheName=prefix+'v11'
const files=['./','./index.html','./style.css','./chat.js','./core.js','./realtime.js','./studio.js','./app.js','./orb.js','./ai-worker.js','./manifest.webmanifest','./icon-180.png','./icon-192.png','./icon-512.png']
self.addEventListener('install',event=>{
 event.waitUntil((async()=>{
  const cache=await caches.open(cacheName)
  // Use a versioned URL to avoid mixing CDN-cached old HTML with new scripts.
  // Cache only the complete validated shell before activating.
  try{
   await cache.addAll(files.map(path=>{
    const url=new URL(path,self.registration.scope)
    url.searchParams.set('jarvis-shell','v11')
    return new Request(url,{cache:'reload'})
   }))
   const shell=await (await cache.match(new URL('./',self.registration.scope),{ignoreSearch:true})).text()
   if(!shell.includes('src="core.js"')||!shell.includes('src="realtime.js"'))throw Error('Incomplete new shell')
   await self.skipWaiting()
  }catch(e){await caches.delete(cacheName);throw e}
 })())
})
self.addEventListener('activate',event=>{
 event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(prefix)&&k!==cacheName).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))
})
self.addEventListener('message',event=>{
 if(event.data?.type==='jarvis-shell-version')event.ports?.[0]?.postMessage('v11')
})
self.addEventListener('fetch',event=>{
 if(event.request.method!=='GET'||!event.request.url.startsWith(self.registration.scope))return
 event.respondWith(caches.open(cacheName).then(cache=>cache.match(event.request,{ignoreSearch:true})).then(hit=>hit||fetch(event.request)))
})

