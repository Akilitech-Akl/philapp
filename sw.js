/* Service worker Philapp : application disponible hors ligne. */
const VERSION = "philapp-v10";
const SHELL = [
  "./", "index.html", "manifest.webmanifest", "css/app.css",
  "js/books.js", "js/plan.js", "js/church.js", "js/i18n.js", "js/icons.js", "js/bible.js", "js/core.js", "js/config.js", "js/extras.js", "js/cloud.js", "js/views.js", "js/app.js",
  "icons/icon-192.png", "icons/icon-512.png",
  "icons/partners/logo_cmp.png", "icons/partners/logo_ad.png", "icons/partners/logo_cenacle.png"
];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION && k !== "philapp-fonts" && k !== "philapp-audio").map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET") return;
  // Polices Google : cache puis réseau
  if (url.hostname.includes("fonts.googleapis.com") || url.hostname.includes("fonts.gstatic.com") || url.hostname.includes("cdnjs.cloudflare.com")) {
    e.respondWith(caches.open("philapp-fonts").then(async c => {
      const hit = await c.match(e.request);
      if (hit) return hit;
      const r = await fetch(e.request); c.put(e.request, r.clone()); return r;
    }));
    return;
  }
  // Audios téléchargés
  if (/\.(mp3|m4a|ogg)$/i.test(url.pathname)) {
    e.respondWith(caches.match(e.request).then(h => h || fetch(e.request)));
    return;
  }
  // Fichiers de l'application : réseau d'abord (mises à jour), cache en secours
  if (url.origin === location.origin) {
    e.respondWith(fetch(e.request).then(r => {
      const copy = r.clone(); caches.open(VERSION).then(c => c.put(e.request, copy)); return r;
    }).catch(() => caches.match(e.request).then(h => h || caches.match("index.html"))));
  }
});

self.addEventListener("notificationclick", e => {
  e.notification.close();
  const target = (e.notification.data && e.notification.data.url) || "#/";
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(cs => {
    for (const c of cs) { c.focus(); c.postMessage({ url: target }); return; }
    return self.clients.openWindow("./" + target);
  }));
});

/* Notifications envoyées depuis le tableau de bord (Firebase Cloud Messaging, messages « data ») */
self.addEventListener("push", e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { data: { body: e.data && e.data.text() } }; }
  const m = Object.assign({}, d.notification || {}, d.data || {});
  e.waitUntil(self.registration.showNotification(m.title || "Philapp · CMP Lubumbashi", {
    body: m.body || "", icon: "icons/icon-192.png", badge: "icons/icon-192.png",
    image: m.image || undefined, tag: m.tag || undefined, data: { url: m.url || "#/" }
  }));
});
