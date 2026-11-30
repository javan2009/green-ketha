/* =====================================================================
   GREEN KETHA — sw.js (service worker)
   Lets the site install as an app and open even with a weak connection.
   Pages and code: network first, cached copy if offline.
   Photos: cached after the first view.
   Bump VERSION when you publish changes so phones pick them up.
   ===================================================================== */
const VERSION = "gk-v4";
const CORE = [
  "./", "./index.html", "./manifest.webmanifest",
  "./css/base.css", "./css/intro.css", "./css/layout.css", "./css/shop.css",
  "./js/config.js", "./js/data.js", "./js/sound.js", "./js/store.js", "./js/cart.js",
  "./js/effects.js", "./js/intro.js", "./js/ui.js", "./js/checkout.js", "./js/main.js",
  "./assets/logo/favicon.svg", "./assets/logo/icon-192.png", "./assets/img/scenes/paddy-ella.jpg"
];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return; // fonts, Firebase, WhatsApp: straight to the network
  if (req.destination === "image") {
    e.respondWith(caches.open(VERSION).then(async c => {
      const hit = await c.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok) c.put(req, res.clone());
      return res;
    }));
    return;
  }
  e.respondWith(fetch(req).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
    return res;
  }).catch(() => caches.match(req).then(hit => hit || caches.match("./index.html"))));
});
