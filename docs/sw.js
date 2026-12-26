const name='voicewood-8f9a8ac3a70c72e1'
const paths=["app.js","style.css","index.html","grid/index.html","q/index.html","q/maker.html"]
self.oninstall=e=>e.waitUntil(caches.open(name).then(c=>c.addAll(paths)))
self.onactivate=e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('voicewood-')&&k!==name).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))
self.onfetch=e=>{
 const u=new URL(e.request.url)
 if(e.request.method!=='GET'||!u.href.startsWith(self.registration.scope))return
 const path=u.pathname.slice(new URL(self.registration.scope).pathname.length)+(u.pathname.endsWith('/')?'index.html':'')
 if(paths.includes(path))e.respondWith(caches.open(name).then(c=>c.match(path)).then(r=>r||fetch(e.request)))
}