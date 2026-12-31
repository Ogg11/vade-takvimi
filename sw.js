const C='vade-v5';
const fresh=u=>fetch(new Request(u,{cache:'reload'}));
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>Promise.all(['./','index.html','icon.png','manifest.json'].map(u=>fresh(u).then(r=>r.ok&&c.put(u,r)).catch(()=>{})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||!e.request.url.startsWith(self.location.origin))return;
 // her zaman sunucuya sor (ETag ile doğrula), olmazsa önbellekten ver
 e.respondWith(fetch(new Request(e.request.url,{cache:'no-cache'})).then(r=>{if(r.ok){const x=r.clone();caches.open(C).then(c=>c.put(e.request,x))}return r}).catch(()=>caches.match(e.request,{ignoreSearch:true})))});
self.addEventListener('push',e=>{let p={};try{p=e.data.json()}catch(_){try{p={body:e.data.text()}}catch(__){}}
 const d=p.data||p.notification||p;
 e.waitUntil(self.registration.showNotification(d.title||'Vade Takvimi',{body:d.body||'',icon:'icon.png',badge:'icon.png',tag:d.tag||'vade',renotify:true,data:{url:'./'}}))});
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(l=>{for(const c of l){if('focus' in c)return c.focus()}return clients.openWindow('./')}))});
