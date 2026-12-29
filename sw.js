/* Service worker Philapp : application utilisable hors ligne.
   - L'application s'affiche tout de suite depuis la mémoire du téléphone, puis se met à jour en arrière-plan.
   - Les données (vidéos, annonces…) : réseau d'abord, mais jamais plus de 4 secondes d'attente ; sinon la dernière version enregistrée.
   - Images et miniatures : gardées 48 heures pour naviguer sans connexion. */
const VERSION = "philapp-v32";
const RUNTIME = "philapp-runtime";   // données et images (48 h)
const LIBS = "philapp-fonts";        // polices et bibliothèques (Firebase…)
const KEEP = 48 * 3600 * 1000;
const NET_WAIT = 4000;
const SHELL = [
  "./", "index.html", "manifest.webmanifest", "css/app.css",
  "js/books.js", "js/plan.js", "js/church.js", "js/i18n.js", "js/icons.js", "js/bible.js", "js/core.js", "js/config.js", "js/extras.js", "js/cloud.js", "js/views.js", "js/livres.js", "js/versets.js", "js/swipe.js", "js/carnet.js", "js/reveil.js", "js/player.js", "js/guide.js", "js/members.js", "js/app.js",
  "icons/icon-192.png", "icons/icon-512.png",
  "icons/partners/logo_cmp.png", "icons/partners/logo_ad.png", "icons/partners/logo_cenacle.png",
  "js/splash.js",
  "media/femmes-2026/p07.jpg", "data/feed.json"
];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSION).then(c => Promise.all(SHELL.map(u => c.add(new Request(u, { cache: "reload" })).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith("philapp-v") && k !== VERSION).map(k => caches.delete(k))))
    .then(purge).then(() => self.clients.claim()));
});

/* ---------- Date d'enregistrement (pour la limite de 48 h) ---------- */
const META = "/__philapp-meta";
let meta = null;
async function getMeta() {
  if (meta) return meta;
  try { const r = await (await caches.open(RUNTIME)).match(META); meta = r ? await r.json() : {}; } catch (e) { meta = {}; }
  return meta;
}
let metaTimer = 0;
function saveMeta() {
  clearTimeout(metaTimer);
  metaTimer = setTimeout(async () => { try { (await caches.open(RUNTIME)).put(META, new Response(JSON.stringify(meta), { headers: { "Content-Type": "application/json" } })); } catch (e) {} }, 1500);
}
async function stamp(url) { const m = await getMeta(); m[url] = Date.now(); saveMeta(); }
/* On ne retire les vieilles images que si on est en ligne : sans réseau, mieux vaut un contenu ancien que rien */
async function purge() {
  if (self.navigator && self.navigator.onLine === false) return;
  const m = await getMeta(), c = await caches.open(RUNTIME), now = Date.now();
  await Promise.all(Object.keys(m).filter(u => now - m[u] > KEEP).map(u => { delete m[u]; return c.delete(u); }));
  saveMeta();
}

const timeout = (p, ms) => new Promise((res, rej) => { const t = setTimeout(() => rej(new Error("timeout")), ms); p.then(v => { clearTimeout(t); res(v); }, err => { clearTimeout(t); rej(err); }); });
const okToCache = r => r && (r.ok || r.type === "opaque");

/* Application : mémoire d'abord, mise à jour en arrière-plan */
async function shell(e, req) {
  const c = await caches.open(VERSION);
  const hit = await c.match(req, { ignoreSearch: true });
  const net = fetch(req).then(r => { if (r.ok) c.put(req, r.clone()); return r; });
  if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
  try { return await timeout(net, NET_WAIT * 2); }
  catch (err) { return (await c.match("index.html")) || Response.error(); }
}
/* Données : réseau d'abord (4 s maximum), sinon la dernière version enregistrée */
async function data(e, req, cacheName) {
  const c = await caches.open(cacheName);
  const key = req.url.split("?")[0];
  const net = fetch(req).then(r => { if (okToCache(r)) { c.put(key, r.clone()); stamp(key); } return r; });
  try { return await timeout(net, NET_WAIT); }
  catch (err) {
    e.waitUntil(net.catch(() => {}));
    const hit = (await c.match(key)) || (await caches.match(key, { ignoreSearch: true }));
    if (hit) return hit;
    return net;
  }
}
/* Images : mémoire d'abord (48 h), puis réseau */
async function image(e, req) {
  const c = await caches.open(RUNTIME);
  const hit = await c.match(req);
  if (hit) return hit;
  try {
    const r = await fetch(req);
    if (okToCache(r)) { c.put(req, r.clone()); stamp(req.url); }
    return r;
  } catch (err) { return Response.error(); }
}

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  // Polices, icônes et bibliothèques (Firebase) : gardées durablement
  if (/fonts\.(googleapis|gstatic)\.com|cdnjs\.cloudflare\.com|www\.gstatic\.com/.test(url.hostname)) {
    e.respondWith(caches.open(LIBS).then(async c => {
      const hit = await c.match(req);
      if (hit) return hit;
      const r = await fetch(req); if (okToCache(r)) c.put(req, r.clone()); return r;
    }));
    return;
  }
  // Audios téléchargés volontairement (cache « philapp-audio »)
  if (/\.(mp3|m4a|ogg)$/i.test(url.pathname)) {
    e.respondWith(caches.match(req).then(h => h || fetch(req)));
    return;
  }
  if (url.origin === location.origin) {
    if (url.pathname.includes("/data/")) e.respondWith(data(e, req, RUNTIME));
    else if (url.pathname.includes("/admin/")) return; // tableau de bord : toujours en ligne
    else e.respondWith(shell(e, req));
    return;
  }
  // Miniatures YouTube, photos Facebook / tableau de bord
  if (req.destination === "image" || /ytimg\.com|fbcdn\.net|firebasestorage|googleusercontent\.com/.test(url.hostname)) {
    e.respondWith(image(e, req));
  }
});

self.addEventListener("message", e => {
  if (e.data === "purge") e.waitUntil(purge());
  if (e.data && e.data.prefetch) e.waitUntil(caches.open(RUNTIME).then(c => Promise.all(e.data.prefetch.map(async u => {
    if (await c.match(u)) return;
    try { const r = await fetch(new Request(u, { mode: "no-cors" })); if (okToCache(r)) { await c.put(u, r); stamp(u); } } catch (err) {}
  }))));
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
