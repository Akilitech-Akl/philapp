/* ══════════ Philapp — contenus du tableau de bord, inscrits, notifications (Firebase) ══════════
   Lecture des contenus publiés : API REST Firestore (pas de SDK, rapide, mis en cache).
   Inscription : fiche users/{uid} créée à la connexion, sauvegarde des notes en ligne.
   Notifications : jeton Web Push enregistré dans tokens/{jeton}.
   Tout est inactif tant que PHILAPP_CONFIG.firebase vaut null. */
(function () {
  const CFG = self.PHILAPP_CONFIG || {};
  const FB = CFG.firebase;
  const CKEY = "philapp:cloud";
  let cache = null;
  try { cache = JSON.parse(localStorage.getItem(CKEY) || "null"); } catch (e) {}

  const dec = v => v == null ? null
    : "stringValue" in v ? v.stringValue : "integerValue" in v ? +v.integerValue : "doubleValue" in v ? v.doubleValue
    : "booleanValue" in v ? v.booleanValue : "timestampValue" in v ? v.timestampValue : "nullValue" in v ? null
    : "arrayValue" in v ? (v.arrayValue.values || []).map(dec)
    : "mapValue" in v ? decMap(v.mapValue.fields || {}) : null;
  const decMap = f => Object.fromEntries(Object.entries(f).map(([k, v]) => [k, dec(v)]));
  const base = () => `https://firestore.googleapis.com/v1/projects/${FB.projectId}/databases/(default)/documents`;

  /* Réseau lent ou absent : on n'attend jamais plus de quelques secondes */
  window.tfetch = (url, opt = {}, ms = 6000) => {
    const ac = new AbortController(); const t = setTimeout(() => ac.abort(), ms);
    return fetch(url, { ...opt, signal: ac.signal }).finally(() => clearTimeout(t));
  };

  /* ---------- Réglages de l'application (tableau de bord › Réglages de l'app) ---------- */
  const SKEY = "philapp:settings";
  const DEF_SOCIAL = window.CHURCH ? { ...CHURCH.social } : {};
  function applySettings(s) {
    window.APP_SETTINGS = s || {};
    if (window.CHURCH && s && s.social) Object.entries(s.social).forEach(([k, v]) => { if (typeof v === "string") CHURCH.social[k] = v || ""; });
    else if (window.CHURCH) Object.assign(CHURCH.social, DEF_SOCIAL);
  }
  let settings = null;
  try { settings = JSON.parse(localStorage.getItem(SKEY) || "null"); } catch (e) {}
  applySettings(settings && settings.data);
  if (FB) setTimeout(() => loadSettings().then(ch => { if (ch && /^#?\/?$/.test(location.hash)) window.dispatchEvent(new HashChangeEvent("hashchange")); }), 1500);
  async function loadSettings(force) {
    if (!FB) return false;
    if (!force && settings && Date.now() - (settings.at || 0) < 10 * 60 * 1000) return false;
    try {
      const r = await tfetch(`${base()}/config/app?key=${FB.apiKey}`);
      if (r.status === 404) { settings = { at: Date.now(), data: {} }; }
      else { if (!r.ok) throw 0; const j = await r.json(); settings = { at: Date.now(), data: decMap(j.fields || {}) }; }
      const before = JSON.stringify(window.APP_SETTINGS || {});
      applySettings(settings.data);
      try { localStorage.setItem(SKEY, JSON.stringify(settings)); } catch (e) {}
      return JSON.stringify(window.APP_SETTINGS) !== before;
    } catch (e) { return false; }
  }

  /* Statut, civilité et photo choisie (petite image) : retrouvés sur un nouveau téléphone */
  const profExtra = () => { const x = { civ: S.civ || "", status: S.status || "", church: S.church || "" }; if (S.photo && /^data:image\//.test(S.photo) && S.photo.length < 60000) x.avatar = S.photo; Object.keys(x).forEach(k => { if (!x[k]) delete x[k]; }); return x; };
  window.Cloud = {
    enabled: !!FB,
    all() { return (cache && cache.items) || []; },
    items(type) { return this.all().filter(x => x.type === type).sort((a, b) => (b.date || "").localeCompare(a.date || "")); },
    /* Annonces : d'abord les événements à venir (le plus proche en premier), puis les plus récentes */
    announces() {
      const now = new Date().toISOString().slice(0, 16);
      const all = this.items("announce").filter(a => !a.until || a.until >= now.slice(0, 10));
      const up = all.filter(a => a.eventDate && a.eventDate >= now.slice(0, 10)).sort((a, b) => a.eventDate.localeCompare(b.eventDate));
      const pin = all.filter(a => a.pinned);
      return [...pin, ...up.filter(a => !a.pinned), ...all.filter(a => !a.pinned && !up.includes(a))];
    },
    async load(force) {
      if (!FB) return this.all();
      loadSettings(force).then(ch => { if (ch && /^#?\/?$/.test(location.hash) && !document.querySelector(".sheet.open, .audiobar")) window.dispatchEvent(new HashChangeEvent("hashchange")); });
      if (!force && cache && Date.now() - (cache.at || 0) < 5 * 60 * 1000) return this.all();
      try {
        const r = await tfetch(`${base()}:runQuery?key=${FB.apiKey}`, {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ structuredQuery: { from: [{ collectionId: "content" }], where: { fieldFilter: { field: { fieldPath: "published" }, op: "EQUAL", value: { booleanValue: true } } }, limit: 400 } })
        });
        if (!r.ok) throw 0;
        const rows = await r.json();
        const items = rows.filter(x => x.document).map(x => ({ id: x.document.name.split("/").pop(), ...decMap(x.document.fields || {}) }));
        cache = { at: Date.now(), items };
        try { localStorage.setItem(CKEY, JSON.stringify(cache)); } catch (e) {}
      } catch (e) {}
      return this.all();
    },

    /* ---------- Compte : fiche inscrit + sauvegarde des notes ---------- */
    db: null,
    async onLogin(u) {
      if (!FB || !u) return;
      try {
        if (!window.firebase || !firebase.firestore) await loadScript(`https://www.gstatic.com/firebasejs/${FBV}/firebase-firestore-compat.js`);
        const db = this.db = firebase.firestore();
        const ref = db.doc("users/" + u.uid);
        const snap = await ref.get();
        const now = firebase.firestore.FieldValue.serverTimestamp();
        const prof = { name: S.name || u.displayName || "", email: u.email || S.email || "", phone: u.phoneNumber || S.phone || "", assembly: S.assembly || "", lang: S.lang, photo: u.photoURL || "", lastSeen: now, ...profExtra() };
        if (!snap.exists) prof.createdAt = now;
        await ref.set(prof, { merge: true });
        /* Restaure les notes d'un ancien téléphone */
        const remote = snap.exists && snap.data().state ? JSON.parse(snap.data().state) : null;
        if (remote) mergeState(remote);
        if (snap.exists) { const r = snap.data(); ["civ", "status", "church"].forEach(k => { if (r[k] && !S[k]) S[k] = r[k]; }); if (r.avatar && !S.photo) S.photo = r.avatar; }
        if (S.pushToken) this.tagToken(u.uid);
        try { const r = await db.doc("roles/" + u.uid).get(); S.role = r.exists ? r.data().role : ""; } catch (e) { S.role = ""; }
        save(); lastSync = stateJSON();
        if (window.rerender) rerender();
      } catch (e) { console.warn("Cloud.onLogin", e); }
    },
    async syncNow(force) {
      if (!this.db || !S.user) return;
      const js = stateJSON();
      if (js === lastSync && !force) return;
      try {
        await this.db.doc("users/" + S.user.uid).set({ state: js, name: S.name || "", email: S.user.email || S.email || "", phone: S.user.phone || S.phone || "", assembly: S.assembly || "", ...profExtra(), lastSeen: firebase.firestore.FieldValue.serverTimestamp() }, { merge: true });
        lastSync = js;
      } catch (e) {}
    },

    /* ---------- Notifications ---------- */
    /* Rattache ce téléphone au compte : permet les notifications personnelles (rendez-vous, réponses) */
    async tagToken(uid) { try { await fetch(`${base()}/tokens/${encodeURIComponent(S.pushToken)}?key=${FB.apiKey}&updateMask.fieldPaths=uid&updateMask.fieldPaths=lang`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fields: { uid: { stringValue: uid }, lang: { stringValue: S.lang } } }) }); } catch (e) {} },
    pushSupported() { return !!(FB && CFG.vapidKey && "Notification" in window && "serviceWorker" in navigator && "PushManager" in window); },
    pushState() { return !this.pushSupported() ? "off" : Notification.permission === "granted" && S.pushToken ? "on" : Notification.permission === "denied" ? "denied" : "ask"; },
    async enablePush() {
      if (!this.pushSupported()) { toast(S.lang === "en" ? "Notifications are not available on this device." : "Les notifications ne sont pas disponibles sur cet appareil."); return false; }
      const p = await Notification.requestPermission();
      if (p !== "granted") return false;
      await Auth.init();
      if (!firebase.messaging) await loadScript(`https://www.gstatic.com/firebasejs/${FBV}/firebase-messaging-compat.js`);
      const reg = await navigator.serviceWorker.ready;
      const tok = await firebase.messaging().getToken({ vapidKey: CFG.vapidKey, serviceWorkerRegistration: reg });
      if (!tok) return false;
      await fetch(`${base()}/tokens/${encodeURIComponent(tok)}?key=${FB.apiKey}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fields: { lang: { stringValue: S.lang }, uid: { stringValue: S.user ? S.user.uid : "" }, createdAt: { timestampValue: new Date().toISOString() }, ua: { stringValue: navigator.userAgent.slice(0, 120) } } })
      });
      S.pushToken = tok; save();
      return true;
    }
  };

  const FBV = "10.12.2";
  const loadScript = src => new Promise((res, rej) => { const s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
  const stateJSON = () => JSON.stringify({ notes: S.notes, done: S.done, fav: S.fav, hl: S.hl, mem: S.mem, plan: S.plan, version: S.version });
  let lastSync = "";
  function mergeState(r) {
    if (Array.isArray(r.notes)) { const ids = new Set(S.notes.map(n => n.id)); r.notes.forEach(n => { if (!ids.has(n.id)) S.notes.push(n); }); }
    ["done", "fav", "hl", "mem"].forEach(k => { if (r[k] && typeof r[k] === "object") S[k] = Object.assign({}, r[k], S[k] || {}); });
  }
  if (FB) {
    setInterval(() => Cloud.syncNow(), 30000);
    document.addEventListener("visibilitychange", () => { if (document.hidden) Cloud.syncNow(); });
  }
})();
