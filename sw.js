// Keeps the calculator available offline, and passes the AC key to a busy calculation.
const V = 'cg100-e59e324b9c', FILES = ['./', 'app.js', 'worker.js', 'calc.js', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
let stop = false;
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('cg100-') && x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('message', e => { stop = e.data === 'stop'; });
self.addEventListener('fetch', e => { const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (u.pathname.endsWith('/stop')) { const s = stop; stop = false; e.respondWith(new Response(s ? 'stop' : '')); return; }
  e.respondWith(caches.open(V).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request))); });
