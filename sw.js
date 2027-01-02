importScripts('bilder.js');
const CACHE = 'lebenskompass-v20';
const BILD_CACHE = 'lebenskompass-bilder'; // bleibt bei neuen Versionen erhalten
const FILES = ['./','index.html','styles.css','app.js','bilder.js','config.js','sync.js','manifest.webmanifest','fonts/inter-latin-400-normal.woff2','fonts/inter-latin-500-normal.woff2','fonts/inter-latin-600-normal.woff2','icons/icon-180.png','icons/icon-192.png','icons/icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))
  .then(() => caches.open(BILD_CACHE)).then(c => Promise.all(BILDER.map(async b => (await c.match(b)) || c.add(b).catch(() => {}))))
  .then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== CACHE && n !== BILD_CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim())));
// Erst Netz (damit Updates ankommen), ohne Netz aus dem Speicher
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  // Bilder ändern sich nicht: zuerst aus dem Speicher
  if (e.request.url.includes('/hintergruende/')) return e.respondWith(caches.open(BILD_CACHE).then(async c =>
    (await c.match(e.request)) || fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; })));
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); } return r; })
    .catch(() => caches.match(e.request, {ignoreSearch:true}).then(r => r || caches.match('index.html'))));
});
self.addEventListener('push', e => {
  const d = e.data ? e.data.json() : {};
  e.waitUntil(self.registration.showNotification(d.title || 'Lebenskompass', {body: d.body || '', icon: 'icons/icon-192.png', data: {url: d.url || '#/'}}));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL(e.notification.data.url, self.registration.scope).href;
  e.waitUntil(clients.matchAll({type:'window'}).then(l => l.length ? l[0].focus().then(w => w.navigate(url)) : clients.openWindow(url)));
});
