/* RentEquip service worker: ilova qobig'ini keshlaydi, internet yo'q paytda ham ochiladi */
const CACHE = "rentequip-v5.3.0";
const SHELL = ["./", "./index.html", "./manifest.webmanifest", "./css/app.css",
  "./js/data.js", "./js/core.js", "./js/views-public.js", "./js/map.js", "./js/config.js", "./js/views-order.js", "./js/views-cab.js",
  "./js/api.js", "./js/auth.js", "./js/workspace.js", "./js/views-role.js", "./js/app.js", "./js/live.js",
  "./icons/icon-192.png", "./icons/icon-512.png",
  "./img/exc.jpg", "./img/crane.jpg", "./img/truck.jpg", "./img/dozer.jpg", "./img/loader.jpg", "./img/mixer.jpg",
  "./img/gen.jpg", "./img/comp.jpg", "./img/drill.jpg", "./img/scaf.jpg", "./img/tower.jpg", "./img/mini.jpg", "./img/pump.jpg", "./img/flat.jpg"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return; /* xarita plitkalari, CDN — to'g'ridan-to'g'ri */
  if (u.pathname.startsWith("/api/") && !u.pathname.startsWith("/api/equipment")) return; /* shaxsiy ma'lumot keshlanmaydi */
  if (u.pathname.startsWith("/api/")) { /* API: avval tarmoq, bo'lmasa keshdan */
    e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(CACHE + "-api").then(x => x.put(e.request, c)); return r; }).catch(() => caches.match(e.request)));
    return;
  }
  e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(r => {
    if (r.ok && u.origin === location.origin) { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); }
    return r;
  }).catch(() => caches.match("./index.html"))));
});
