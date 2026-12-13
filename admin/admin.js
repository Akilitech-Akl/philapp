/* ══════════ Philapp — tableau de bord de gestion ══════════
   Rôles : "super" (contrôle total, inscrits, équipe) · "editor" (contenus et notifications).
   Sans configuration Firebase, le tableau de bord tourne en mode démonstration
   (données gardées dans ce navigateur uniquement). */
(function () {
  const CFG = self.PHILAPP_CONFIG || {};
  const FBV = "10.12.2";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const today = () => new Date().toISOString().slice(0, 10);
  /* Sécurité : un lien doit commencer par http(s), mailto, tel ou WhatsApp (bloque les liens « javascript: » piégés) */
  if (window.top !== window.self) document.documentElement.style.display = "none"; // anti-cadre piégé
  const badUrl = u => { const k = String(u || "").replace(/[\x00-\x20]/g, ""); return /^[a-z][a-z0-9+.-]*:/i.test(k) && !/^(https?|mailto|tel|sms|whatsapp):/i.test(k); };
  const fmtD = d => { if (!d) return ""; const x = d.toDate ? d.toDate() : new Date(d); return isNaN(x) ? "" : x.toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" }); };
  const fmtDT = d => { if (!d) return ""; const x = d.toDate ? d.toDate() : new Date(d); return isNaN(x) ? "" : x.toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }); };
  const slug = s => (s || "fichier").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "fichier";
  let toastT;
  const toast = m => { const t = $("#toast"); t.textContent = m; t.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("on"), 2800); };
  const loadScript = src => new Promise((res, rej) => { const s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); });

  /* ───────── Types de contenus ───────── */
  const TYPES = {
    announce: { label: "Annonces", one: "annonce", icon: "📣", route: "#/", notifTitle: "Nouvelle annonce" },
    podcast: { label: "Podcasts", one: "podcast", icon: "🎙️", route: "#/media?tab=podcast", notifTitle: "Nouveau podcast" },
    song: { label: "Chants", one: "chant", icon: "🎵", route: "#/media?tab=songs", notifTitle: "Nouveau chant" },
    album: { label: "Albums photo", one: "album", icon: "🖼️", route: "#/media?tab=gallery", notifTitle: "Nouvelles photos" }
  };
  const NEWL = { announce: "Nouvelle annonce", podcast: "Nouveau podcast", song: "Nouveau chant", album: "Nouvel album" };
  const POD_CATS = [["teaching", "Enseignement"], ["testimony", "Témoignage"], ["journey", "Parcours des pasteurs"], ["growth", "Développement personnel"], ["leadership", "Leadership chrétien"], ["prayer", "Prière"]];

  /* ───────── Accès aux données : Firebase ou démonstration ───────── */
  function firebaseStore() {
    let auth, db, st;
    const FV = () => firebase.firestore.FieldValue;
    return {
      demo: false,
      async init() {
        for (const m of ["app", "auth", "firestore", "storage"]) await loadScript(`https://www.gstatic.com/firebasejs/${FBV}/firebase-${m}-compat.js`);
        firebase.initializeApp(CFG.firebase);
        auth = firebase.auth(); auth.languageCode = "fr";
        db = firebase.firestore(); st = firebase.storage();
        try { await auth.getRedirectResult(); } catch (e) {}
      },
      onAuth(cb) { auth.onAuthStateChanged(cb); },
      async google() { const p = new firebase.auth.GoogleAuthProvider(); try { await auth.signInWithPopup(p); } catch (e) { if (/popup/.test(e.code || "")) await auth.signInWithRedirect(p); else throw e; } },
      async email(e, p) {
        try { return await auth.signInWithEmailAndPassword(e, p); }
        catch (er) {
          if (!/user-not-found|invalid-credential|invalid-login/.test(er.code || "")) throw er;
          try { return await auth.createUserWithEmailAndPassword(e, p); }
          catch (c) { throw c.code === "auth/email-already-in-use" ? er : c; }
        }
      },
      reset(e) { return auth.sendPasswordResetEmail(e); },
      logout() { return auth.signOut(); },
      async role(uid) { try { const r = await db.doc("roles/" + uid).get(); return r.exists ? r.data().role : ""; } catch (e) { return ""; } },
      async list(type) { const s = await db.collection("content").where("type", "==", type).get(); return s.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (b.date || "").localeCompare(a.date || "")); },
      async counts() {
        const s = await db.collection("content").get(); const c = {};
        s.docs.forEach(d => { const t = d.data().type; c[t] = (c[t] || 0) + 1; }); return c;
      },
      async save(it, me) {
        const data = { ...it }; delete data.id;
        data.updatedAt = FV().serverTimestamp(); data.updatedBy = me.name;
        if (it.id) { await db.doc("content/" + it.id).set(data, { merge: true }); return it.id; }
        data.createdAt = FV().serverTimestamp(); data.createdBy = me.uid; data.createdByName = me.name;
        const r = await db.collection("content").add(data); return r.id;
      },
      remove(id) { return db.doc("content/" + id).delete(); },
      upload(file, path, onP) {
        return new Promise((res, rej) => {
          const task = st.ref(path).put(file, { contentType: file.type, cacheControl: "public,max-age=31536000" });
          task.on("state_changed", s => onP && onP(s.bytesTransferred / s.totalBytes), rej, async () => res(await task.snapshot.ref.getDownloadURL()));
        });
      },
      /* Images → Google Drive du compte connecté (dossier « Philapp — Images », visible par lien) */
      driveReady() { const t = JSON.parse(sessionStorage.getItem("philapp:drive-tok") || "null"); return t && t.exp > Date.now() ? t.tok : ""; },
      async driveConnect() {
        const p = new firebase.auth.GoogleAuthProvider(); p.addScope("https://www.googleapis.com/auth/drive.file");
        let res;
        try { res = await auth.currentUser.reauthenticateWithPopup(p); }
        catch (e) { if (/user-mismatch|no-such-provider|provider/.test(e.code || "")) throw new Error("Connectez-vous au tableau de bord avec votre compte Google pour utiliser Google Drive."); throw e; }
        const tok = res.credential && res.credential.accessToken; if (!tok) throw new Error("Autorisation Google Drive refusée.");
        sessionStorage.setItem("philapp:drive-tok", JSON.stringify({ tok, exp: Date.now() + 50 * 60e3 })); return tok;
      },
      async uploadImage(file, name, onP) {
        const tok = this.driveReady(); if (!tok) throw new Error("drive-auth");
        const H = { Authorization: "Bearer " + tok };
        const expired = () => { sessionStorage.removeItem("philapp:drive-tok"); return new Error("drive-auth"); };
        let folder = localStorage.getItem("philapp:drive-img-folder");
        if (folder) { const r = await fetch(`https://www.googleapis.com/drive/v3/files/${folder}?fields=trashed`, { headers: H }); if (r.status === 401) throw expired(); if (!r.ok || (await r.json()).trashed) folder = ""; }
        if (!folder) {
          const r = await fetch("https://www.googleapis.com/drive/v3/files?fields=id", { method: "POST", headers: { ...H, "Content-Type": "application/json" }, body: JSON.stringify({ name: "Philapp — Images", mimeType: "application/vnd.google-apps.folder" }) });
          if (r.status === 401) throw expired();
          folder = (await r.json()).id; localStorage.setItem("philapp:drive-img-folder", folder);
        }
        const fd = new FormData();
        fd.append("metadata", new Blob([JSON.stringify({ name, parents: [folder] })], { type: "application/json" }));
        fd.append("file", file);
        const id = await new Promise((res, rej) => {
          const x = new XMLHttpRequest(); x.open("POST", "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id");
          x.setRequestHeader("Authorization", "Bearer " + tok);
          x.upload.onprogress = e => e.lengthComputable && onP && onP(e.loaded / e.total);
          x.onload = () => { if (x.status === 401) return rej(expired()); try { const j = JSON.parse(x.responseText); j.id ? res(j.id) : rej(new Error((j.error && j.error.message) || "Google Drive")); } catch (e) { rej(e); } };
          x.onerror = () => rej(new Error("Connexion impossible à Google Drive")); x.send(fd);
        });
        const pr = await fetch(`https://www.googleapis.com/drive/v3/files/${id}/permissions`, { method: "POST", headers: { ...H, "Content-Type": "application/json" }, body: JSON.stringify({ role: "reader", type: "anyone" }) });
        if (!pr.ok) throw new Error("Impossible de rendre l'image visible (partage Google Drive refusé).");
        return `https://lh3.googleusercontent.com/d/${id}`;
      },
      async users() { const s = await db.collection("users").get(); return s.docs.map(d => ({ id: d.id, ...d.data() })); },
      async tokens() { const s = await db.collection("tokens").get(); return s.size; },
      async roles() { const s = await db.collection("roles").get(); return s.docs.map(d => ({ id: d.id, ...d.data() })); },
      setRole(uid, data) { return db.doc("roles/" + uid).set({ ...data, updatedAt: FV().serverTimestamp() }); },
      unsetRole(uid) { return db.doc("roles/" + uid).delete(); },
      async findUser(email) { const s = await db.collection("users").where("email", "==", email.trim().toLowerCase()).limit(1).get(); if (!s.empty) return { id: s.docs[0].id, ...s.docs[0].data() }; const s2 = await db.collection("users").where("email", "==", email.trim()).limit(1).get(); return s2.empty ? null : { id: s2.docs[0].id, ...s2.docs[0].data() }; },
      queue(n, me) { return db.collection("outbox").add({ ...n, sent: false, createdAt: FV().serverTimestamp(), by: me.name, byUid: me.uid }); },
      async outbox() { const s = await db.collection("outbox").orderBy("createdAt", "desc").limit(30).get(); return s.docs.map(d => ({ id: d.id, ...d.data() })); },
      async getConfig() { const r = await db.doc("config/app").get(); return r.exists ? r.data() : {}; },
      setConfig(c, me) { return db.doc("config/app").set({ ...c, updatedAt: FV().serverTimestamp(), updatedBy: me.name }); }
    };
  }
  function demoStore() {
    const K = "philapp:admin-demo";
    const load = () => { try { return JSON.parse(localStorage.getItem(K)) || null; } catch (e) { return null; } };
    let D = load() || {
      content: [
        { id: "d1", type: "announce", title: "Veillée de prière de fin d'année", body: "Rejoignez-nous pour une nuit de louange et de prière.", eventDate: "2026-12-31", eventTime: "21:00", place: "17, avenue Nyangwe I, Lido", published: true, pinned: true, date: today() },
        { id: "d2", type: "song", title: "Aksanti Mungu", artist: "Chorale CMP Lubumbashi", image: "../media/femmes-2026/t/p03.jpg", published: true, date: today() }
      ],
      users: Array.from({ length: 7 }, (_, i) => ({ id: "u" + i, name: "Inscrit démo " + (i + 1), email: `demo${i + 1}@exemple.cd`, phone: "", assembly: "CMP Lubumbashi", createdAt: new Date(Date.now() - i * 864e5 * 3).toISOString(), lastSeen: new Date(Date.now() - i * 36e5).toISOString() })),
      roles: [{ id: "demo", role: "super", name: "Vous (démo)", email: "vous@exemple.cd" }, { id: "u2", role: "editor", name: "Département Technique (démo)", email: "demo3@exemple.cd" }],
      outbox: []
    };
    const put = () => { try { localStorage.setItem(K, JSON.stringify(D)); } catch (e) {} };
    let cb;
    return {
      demo: true,
      async init() {},
      onAuth(f) { cb = f; f(sessionStorage.getItem("adm-demo") ? { uid: "demo", displayName: "Vous (démo)", email: "vous@exemple.cd" } : null); },
      async google() { sessionStorage.setItem("adm-demo", "1"); cb({ uid: "demo", displayName: "Vous (démo)", email: "vous@exemple.cd" }); },
      async email() { return this.google(); },
      async reset() {},
      async logout() { sessionStorage.removeItem("adm-demo"); cb(null); },
      async role() { return "super"; },
      async list(type) { return D.content.filter(x => x.type === type).sort((a, b) => (b.date || "").localeCompare(a.date || "")); },
      async counts() { const c = {}; D.content.forEach(x => { c[x.type] = (c[x.type] || 0) + 1; }); return c; },
      async save(it) { if (it.id) D.content = D.content.map(x => x.id === it.id ? { ...x, ...it } : x); else { it = { ...it, id: "d" + Date.now() }; D.content.push(it); } put(); return it.id; },
      async remove(id) { D.content = D.content.filter(x => x.id !== id); put(); },
      driveReady() { return "demo"; }, async driveConnect() { return "demo"; }, uploadImage(file, name, onP) { return this.upload(file, name, onP); },
      upload(file, path, onP) { return new Promise(res => { let p = 0; const t = setInterval(() => { p += .25; onP && onP(Math.min(p, 1)); if (p >= 1) { clearInterval(t); res(URL.createObjectURL(file)); } }, 120); }); },
      async users() { return D.users; },
      async tokens() { return 3; },
      async roles() { return D.roles; },
      async setRole(uid, data) { D.roles = [...D.roles.filter(r => r.id !== uid), { id: uid, ...data }]; put(); },
      async unsetRole(uid) { D.roles = D.roles.filter(r => r.id !== uid); put(); },
      async findUser(email) { return D.users.find(u => u.email === email.trim().toLowerCase()) || null; },
      async queue(n, me) { D.outbox.unshift({ ...n, id: "o" + Date.now(), sent: false, createdAt: new Date().toISOString(), by: me.name }); put(); },
      async outbox() { return D.outbox; },
      async getConfig() { return D.config || {}; },
      async setConfig(c) { D.config = c; put(); }
    };
  }
  const DB = CFG.firebase ? firebaseStore() : demoStore();

  /* ───────── État ───────── */
  const me = { uid: "", name: "", email: "", role: "" };
  let view = location.hash.slice(1) || "home";
  const isSuper = () => me.role === "super";

  /* ───────── Connexion ───────── */
  function loginView(msg) {
    $("#app").innerHTML = `<div class="login"><div class="box">
      <div class="lbl">Philapp · CMP Lubumbashi</div>
      <h1>Tableau de bord</h1>
      <p>Espace réservé à l'équipe qui gère l'application.</p>
      ${msg ? `<div class="notice">${msg}</div>` : ""}
      <button class="gbtn" data-a="google"><svg width="18" height="18" viewBox="0 0 48 48"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>Continuer avec Google</button>
      <div class="or">ou avec une adresse e-mail</div>
      <form data-f="login">
        <label class="field"><span>Adresse e-mail</span><input class="in" type="email" name="e" required autocomplete="email"></label>
        <label class="field"><span>Mot de passe</span><input class="in" type="password" name="p" required autocomplete="current-password"></label>
        <button class="btn block" style="margin-top:14px">Se connecter</button>
        <p class="hint" style="text-align:center"><a href="#" data-a="reset">Mot de passe oublié ?</a></p>
      </form>
      ${DB.demo ? `<div class="demo-note"><b>Mode démonstration.</b> Firebase n'est pas encore relié : cliquez sur un bouton pour visiter le tableau de bord. Rien n'est publié dans l'application.</div>` : ""}
    </div></div>`;
  }
  function noAccessView() {
    $("#app").innerHTML = `<div class="login"><div class="box">
      <div class="lbl">Accès non autorisé</div><h1>Bonjour ${esc(me.name || "")}</h1>
      <p>Votre compte (${esc(me.email)}) n'a pas encore de rôle dans le tableau de bord. Demandez au super administrateur de vous ajouter dans « Équipe ».</p>
      <div class="notice"><b>Premier accès du propriétaire :</b> dans la console Firebase › Firestore Database, créez la collection <code>roles</code>, un document dont l'identifiant est <code>${esc(me.uid)}</code>, avec le champ <code>role</code> = <code>super</code>. Puis rechargez cette page.</div>
      <button class="btn ghost block" data-a="logout">Se déconnecter</button>
    </div></div>`;
  }

  /* ───────── Structure ───────── */
  /* Menu selon le rôle : éditeur (contenus), secrétariat (pasteurs), Cénacle (questions), super (tout) */
  const ED = ["super", "editor"], SEC = ["super", "secretary"], CEN = ["super", "cenacle"], SUP = ["super"];
  const NAV = [["home", "🏠", "Vue d'ensemble", ED], "Contenus", ...Object.entries(TYPES).map(([k, t]) => [k, t.icon, t.label, ED]), ["notify", "🔔", "Notifications", ED],
    "Pasteurs", ["rdv", "📅", "Rendez-vous", SEC], ["dispo", "🗓️", "Disponibilités et bios", SEC],
    "Le Cénacle", ["questions", "📖", "Questions", CEN], ["cnrdv", "🤝", "Rencontres", CEN],
    "Administration", ["users", "👥", "Inscrits", SUP], ["team", "🔑", "Équipe et accès", SUP], ["app", "⚙️", "Réglages de l'app", SUP]];
  const allowed = v => NAV.some(n => Array.isArray(n) && n[0] === v && n[3].includes(me.role));
  const navItems = () => {
    const out = []; let sep = null;
    for (const n of NAV) { if (!Array.isArray(n)) { sep = n; continue; } if (!n[3].includes(me.role)) continue; if (sep) { out.push(sep); sep = null; } out.push(n); }
    return out;
  };
  const ROLE_LABEL = { super: "Super administrateur", editor: "Éditeur", secretary: "Secrétariat des pasteurs", cenacle: "Responsable du Cénacle" };
  /* Icônes (traits fins, s'adaptent au thème clair / sombre) */
  const ICP = {
    home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M9.5 21v-6h5v6"/>',
    announce: '<path d="M3 11v2a1 1 0 0 0 1 1h2l5 4V6l-5 4H4a1 1 0 0 0-1 1z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/>',
    podcast: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0"/><path d="M12 18v3"/>',
    song: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
    album: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/>',
    notify: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10 20a2 2 0 0 0 4 0"/>',
    rdv: '<rect x="3" y="5" width="18" height="16" rx="2.5"/><path d="M16 3v4M8 3v4M3 10h18"/><path d="m9 15 2 2 4-4"/>',
    dispo: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    questions: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 21l1.9-5.4A8 8 0 1 1 21 12z"/><path d="M9.6 9.5a2.5 2.5 0 1 1 3.2 2.4c-.5.2-.8.6-.8 1.1v.4"/><path d="M12 16.2h.01"/>',
    cnrdv: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7"/><path d="M18 14a6.5 6.5 0 0 1 3.5 6"/>',
    users: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="9" cy="11" r="2.5"/><path d="M5.5 17a3.5 3.5 0 0 1 7 0"/><path d="M15 10h3M15 14h3"/>',
    team: '<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z"/><path d="m9 12 2 2 4-4"/>',
    app: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
    logout: '<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3"/><path d="M8 8l-4 4 4 4"/><path d="M4 12h11"/>',
    ext: '<path d="M14 4h6v6"/><path d="M20 4 10 14"/><path d="M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5"/>',
    book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 20.5A2.5 2.5 0 0 1 6.5 18H20v3H6.5A2.5 2.5 0 0 1 4 20.5z"/>',
    plus: '<path d="M12 5v14M5 12h14"/>'
  };
  const ic = (k, cls = "") => ICP[k] ? `<svg class="ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICP[k]}</svg>` : "";
  const theme = () => document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
  function setTheme(t) { document.documentElement.setAttribute("data-theme", t); try { localStorage.setItem("philapp:admin-theme", t); } catch (e) {} const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = t === "dark" ? "#0F0D0B" : "#F6F3EE"; document.querySelectorAll("[data-a=theme]").forEach(b => { b.innerHTML = ic(t === "dark" ? "sun" : "moon") + `<span>${t === "dark" ? "Mode clair" : "Mode sombre"}</span>`; }); }
  const themeBtn = () => `<button class="theme-btn" data-a="theme" title="Changer entre clair et sombre">${ic(theme() === "dark" ? "sun" : "moon")}<span>${theme() === "dark" ? "Mode clair" : "Mode sombre"}</span></button>`;
  function shell(inner) {
    const ini = ((me.name || "").replace(/[^\p{L}\s]/gu, "").trim() || "?").split(/\s+/).map(w => w[0]).slice(0, 2).join("").toUpperCase();
    $("#app").innerHTML = `<div class="shell">
      <aside class="side">
        <div class="brand-row"><div class="brand"><span class="logo">P</span><div>Philapp<small>Tableau de bord${DB.demo ? " · démo" : ""}</small></div></div>${themeBtn()}</div>
        <nav>${navItems().map(n => typeof n === "string" ? `<div class="sep">${n}</div>` : `<button class="${view === n[0] ? "on" : ""}" data-go="${n[0]}">${ic(n[0]) || `<span>${n[1]}</span>`}<em>${n[2]}</em></button>`).join("")}</nav>
        <div class="me"><div class="av">${esc(ini)}</div><div class="who"><b>${esc(me.name)}</b><span>${ROLE_LABEL[me.role] || me.role}</span></div>
          <div class="me-acts"><a href="../" target="_blank" rel="noopener" title="Voir l'application">${ic("ext")}</a><button data-a="logout" title="Se déconnecter">${ic("logout")}</button></div></div>
      </aside>
      <main class="main" id="main">${inner}</main>
      <a class="fab-app" href="../#/" title="Retour à l'application">${ic("book")} <span>Retour à l'app</span></a></div>`;
  }

  const head = (lbl, title, sub, right = "") => `<div class="head"><div class="grow"><div class="lbl">${lbl}</div><h1>${title}</h1>${sub ? `<p>${sub}</p>` : ""}</div>${right}</div>`;
  async function render() {
    if (!me.role) return;
    if (!allowed(view)) view = (navItems().find(n => Array.isArray(n)) || ["home"])[0];
    shell(`<div class="boot" style="min-height:40vh">Chargement…</div>`);
    try {
      const html = view === "home" ? await homeV() : TYPES[view] ? await listV(view) : view === "notify" ? await notifyV() : view === "users" ? await usersV() : view === "team" ? await teamV() : view === "app" ? await appV() : (window.STAFF_VIEWS && STAFF_VIEWS[view]) ? await STAFF_VIEWS[view]() : await homeV();
      $("#main").innerHTML = html;
    } catch (e) {
      console.error(e);
      $("#main").innerHTML = `<div class="notice">Impossible de charger cette page : ${esc(e.message || e)}. Vérifiez la connexion et les règles de sécurité Firebase.</div>`;
    }
  }

  /* ───────── Vue d'ensemble ───────── */
  async function homeV() {
    const c = await DB.counts();
    const [users, toks] = isSuper() ? await Promise.all([DB.users(), DB.tokens()]) : [null, null];
    const week = users ? users.filter(u => { const d = u.createdAt && (u.createdAt.toDate ? u.createdAt.toDate() : new Date(u.createdAt)); return d && Date.now() - d < 7 * 864e5; }).length : 0;
    const h = new Date().getHours();
    return head("Philapp · CMP Lubumbashi", `${h < 12 ? "Bonjour" : h < 18 ? "Bon après-midi" : "Bonsoir"}, ${esc(me.name.split(" ")[0] || "")}`, "Ce que vous publiez ici apparaît dans l'application en quelques minutes. Les vidéos YouTube continuent d'arriver toutes seules.")
      + `<div class="stats">
        ${users ? `<button class="stat link" data-go="users"><i class="si">${ic("users")}</i><b>${users.length}</b><span>inscrits${week ? ` · +${week} cette semaine` : ""}</span></button>
        <div class="stat"><i class="si">${ic("notify")}</i><b>${toks}</b><span>téléphones abonnés aux notifications</span></div>` : ""}
        ${Object.entries(TYPES).map(([k, t]) => `<button class="stat link" data-go="${k}"><i class="si">${ic(k)}</i><b>${c[k] || 0}</b><span>${t.label.toLowerCase()}</span></button>`).join("")}
      </div>
      <div class="quick">${Object.entries(TYPES).map(([k, t]) => `<button class="btn ${k === "announce" ? "gold" : "ghost"}" data-new="${k}">${ic(k)} ${NEWL[k]}</button>`).join("")}
        <button class="btn ghost" data-go="notify">${ic("notify")} Envoyer une notification</button></div>`
      + (isSuper() && window.STAFF_HOME ? await STAFF_HOME() : "");
  }

  /* ───────── Listes de contenus ───────── */
  async function listV(type) {
    const T = TYPES[type];
    const items = await DB.list(type);
    const sub = { announce: "Événements à venir et informations, affichés sur l'accueil de l'application.", podcast: "Enseignements et émissions audio (fichiers MP3), dans Édification › Podcast.", song: "Chants des frères et sœurs de l'église, dans Édification › Chants.", album: "Photos des cultes et événements, dans Édification › En images." }[type];
    return head("Contenus", T.label, sub, `<button class="btn gold" data-new="${type}">+ Ajouter</button>`)
      + (items.length ? `<div class="list">${items.map(x => {
        const cover = x.image || (x.photos && x.photos[0] && (x.photos[0].thumb || x.photos[0].src)) || "";
        const meta = type === "announce" ? [x.eventDate ? "📅 " + fmtD(x.eventDate) + (x.eventTime ? " · " + x.eventTime : "") : "", x.place].filter(Boolean).join(" · ")
          : type === "album" ? `${(x.photos || []).length} photos · ${fmtD(x.date)}` : [x.speaker || x.artist, x.duration, fmtD(x.date)].filter(Boolean).join(" · ");
        return `<div class="item"><div class="cv" style="${cover ? `background-image:url('${esc(cover)}')` : ""}">${cover ? "" : ic(type)}</div>
          <div class="t"><b>${esc(x.title)}${x.published ? `<span class="pill">En ligne</span>` : `<span class="pill off">Brouillon</span>`}${x.pinned ? `<span class="pill gold">Épinglé</span>` : ""}</b><span>${esc(meta)}</span>${x.createdByName ? `<span>Ajouté par ${esc(x.createdByName)}</span>` : ""}</div>
          <div class="acts"><button class="btn sm ghost" data-edit="${x.id}" data-t="${type}">Modifier</button><button class="btn sm ghost" data-pub="${x.id}" data-t="${type}" data-v="${x.published ? 0 : 1}">${x.published ? "Retirer" : "Publier"}</button><button class="btn sm bad" data-del="${x.id}" data-t="${type}">Supprimer</button></div></div>`;
      }).join("")}</div>` : `<div class="empty"><b>Aucun${type === "announce" ? "e" : ""} ${T.one} pour l'instant</b>Cliquez sur « Ajouter » pour commencer.</div>`);
  }

  /* ───────── Formulaire d'édition ───────── */
  const fileBox = (name, kind, cur, label, hint) => `<div class="field"><span>${label}${hint ? ` <i>${hint}</i>` : ""}</span>
    <div class="drop" data-file="${name}" data-kind="${kind}"><div class="pv" style="${kind === "image" && cur ? `background-image:url('${esc(cur)}')` : ""}">${kind === "audio" ? "🎧" : cur ? "" : "🖼️"}</div>
      <div class="t">${cur ? (kind === "audio" ? `<audio controls preload="none" src="${esc(cur)}"></audio>` : "Image actuelle") : "Aucun fichier"}<div class="bar"><i></i></div></div>
      <label class="btn sm ghost">Choisir…<input type="file" accept="${kind}/*" hidden></label></div>
    <input class="in lnk" type="url" name="${name}" value="${esc(cur || "")}" placeholder="…ou collez un lien direct https://"></div>`;

  function formHTML(type, x) {
    const T = TYPES[type];
    const common = `<div class="row2"><label class="field"><span>Date de publication</span><input class="in" type="date" name="date" value="${esc(x.date || today())}"></label><div></div></div>`;
    const flags = `<label class="check"><input type="checkbox" name="published" ${x.published !== false ? "checked" : ""}><span>Publier dans l'application<small>Décochez pour garder en brouillon.</small></span></label>
      <label class="check"><input type="checkbox" name="notify" ${x.id ? "" : type === "announce" ? "checked" : ""}><span>Envoyer une notification aux téléphones<small>Arrive dans les 5 à 15 minutes chez les personnes abonnées.</small></span></label>`;
    let f = "";
    if (type === "announce") f = `
      <label class="field"><span>Titre</span><input class="in" name="title" required maxlength="90" value="${esc(x.title || "")}" placeholder="Ex. Concert de louange — samedi 20 décembre"></label>
      <label class="field"><span>Texte</span><textarea class="in" name="body" maxlength="1500" placeholder="Détails, programme, invités…">${esc(x.body || "")}</textarea></label>
      ${fileBox("image", "image", x.image, "Affiche ou photo", "facultatif")}
      <div class="row2"><label class="field"><span>Date de l'événement <i>facultatif</i></span><input class="in" type="date" name="eventDate" value="${esc(x.eventDate || "")}"></label>
        <label class="field"><span>Heure</span><input class="in" type="time" name="eventTime" value="${esc(x.eventTime || "")}"></label></div>
      <label class="field"><span>Lieu <i>facultatif</i></span><input class="in" name="place" value="${esc(x.place || "")}" placeholder="17, avenue Nyangwe I, Lido"></label>
      <label class="field"><span>Lien <i>facultatif (inscription, direct YouTube…)</i></span><input class="in" type="url" name="link" value="${esc(x.link || "")}" placeholder="https://"></label>
      <label class="check"><input type="checkbox" name="pinned" ${x.pinned ? "checked" : ""}><span>Épingler en haut de l'accueil</span></label>`;
    if (type === "podcast") f = `
      <label class="field"><span>Titre</span><input class="in" name="title" required maxlength="120" value="${esc(x.title || "")}"></label>
      <div class="row2"><label class="field"><span>Orateur</span><input class="in" name="speaker" value="${esc(x.speaker || "")}" placeholder="Pasteur …"></label>
        <label class="field"><span>Rubrique</span><select class="in" name="cat">${POD_CATS.map(([k, l]) => `<option value="${k}" ${x.cat === k ? "selected" : ""}>${l}</option>`).join("")}</select></label></div>
      ${fileBox("audio", "audio", x.audio, "Fichier audio (MP3)", "obligatoire")}
      ${fileBox("image", "image", x.image, "Image de couverture", "facultatif")}
      <label class="field"><span>Description <i>facultatif</i></span><textarea class="in" name="body">${esc(x.body || "")}</textarea></label>
      <input type="hidden" name="duration" value="${esc(x.duration || "")}">`;
    if (type === "song") f = `
      <label class="field"><span>Titre du chant</span><input class="in" name="title" required maxlength="120" value="${esc(x.title || "")}"></label>
      <label class="field"><span>Chanté par</span><input class="in" name="artist" required value="${esc(x.artist || "")}" placeholder="Frère …, Chorale …"></label>
      ${fileBox("audio", "audio", x.audio, "Fichier audio (MP3)", "obligatoire")}
      ${fileBox("image", "image", x.image, "Pochette", "facultatif")}
      <label class="field"><span>Paroles <i>facultatif</i></span><textarea class="in" name="lyrics" style="min-height:140px">${esc(x.lyrics || "")}</textarea></label>
      <input type="hidden" name="duration" value="${esc(x.duration || "")}">`;
    if (type === "album") f = `
      <label class="field"><span>Titre de l'album</span><input class="in" name="title" required maxlength="90" value="${esc(x.title || "")}" placeholder="Culte de Noël 2026"></label>
      <div class="field"><span>Photos <i>elles sont réduites automatiquement avant l'envoi</i></span>
        <label class="btn ghost">＋ Ajouter des photos<input type="file" accept="image/*" multiple hidden data-multi></label>
        <div class="bar" id="ph-bar" style="display:none"><i></i></div>
        <div class="thumbs" id="thumbs">${(x.photos || []).map((p, i) => `<div style="background-image:url('${esc(p.thumb || p.src)}')" data-i="${i}"><button type="button" data-rm="${i}">×</button></div>`).join("")}</div></div>`;
    return `<form class="card" data-f="item" data-type="${type}" data-id="${esc(x.id || "")}">
      <div class="lbl">${T.icon} ${esc(T.label)}</div><h2>${x.id ? "Modifier" : type === "announce" ? "Nouvelle annonce" : type === "album" ? "Nouvel album" : "Nouveau " + T.one}</h2>
      ${f}${common}${flags}
      <div class="foot"><button type="button" class="btn ghost" data-a="close">Annuler</button><button class="btn gold" data-save>${x.id ? "Enregistrer" : "Publier"}</button></div></form>`;
  }

  let photos = [];
  async function openForm(type, id) {
    const x = id ? (await DB.list(type)).find(i => i.id === id) || {} : {};
    photos = (x.photos || []).slice();
    $("#modal-root").innerHTML = `<div class="modal">${formHTML(type, x)}</div>`;
    const form = $("#modal-root form");
    form.addEventListener("change", async ev => {
      const inp = ev.target;
      if (inp.classList.contains("lnk")) { const box = inp.previousElementSibling; if (box && box.dataset.kind === "image") $(".pv", box).style.backgroundImage = inp.value ? `url('${inp.value.replace(/'/g, "%27")}')` : ""; return; }
      if (inp.type !== "file" || !inp.files.length) return;
      if (inp.dataset.multi) return addPhotos([...inp.files], form);
      const box = inp.closest(".drop"); const kind = box.dataset.kind; const name = box.dataset.file;
      let file = inp.files[0];
      if (kind === "image") file = await shrink(file, 1600, .84);
      if (kind === "audio" && file.size > 80 * 1024 * 1024) return toast("Fichier trop lourd (80 Mo maximum).");
      const bar = $(".bar i", box); const btn = $("[data-save]", form); btn.disabled = true;
      try {
        const fname = `${Date.now()}-${slug(file.name.replace(/\.[^.]+$/, ""))}.${kind === "image" ? "jpg" : (file.name.split(".").pop() || "mp3").toLowerCase()}`;
        const onP = p => bar.style.width = Math.round(p * 100) + "%";
        const url = kind === "image" ? await DB.uploadImage(file, fname, onP) : await DB.upload(file, `media/${type}/${fname}`, onP);
        form.querySelector(`input[name="${name}"]`).value = url;
        const pv = $(".pv", box), t = $(".t", box);
        if (kind === "image") { pv.style.backgroundImage = `url('${url}')`; pv.textContent = ""; t.firstChild.textContent = file.name; }
        else {
          t.innerHTML = `<audio controls preload="metadata" src="${esc(url)}"></audio><div class="bar"><i style="width:100%"></i></div>`;
          const a = $("audio", t); a.onloadedmetadata = () => { const d = Math.round(a.duration); const dur = form.querySelector('input[name="duration"]'); if (dur && d) dur.value = `${Math.floor(d / 60)} min${d % 60 ? " " + String(d % 60).padStart(2, "0") : ""}`; };
        }
        toast("Fichier envoyé");
      } catch (e) { inp.value = ""; toast(e.message === "drive-auth" ? "Reconnectez Google Drive, puis choisissez l'image à nouveau." : kind === "audio" && /storage|bucket|unauthorized|billing|404/i.test(String(e.code || e.message)) ? "L'envoi de fichiers audio sera disponible après l'activation de l'offre Blaze. En attendant, collez un lien direct (.mp3)." : "Échec de l'envoi : " + (e.message || e)); }
      btn.disabled = false;
    });
    form.addEventListener("click", async ev => {
      const r = ev.target.closest("[data-rm]"); if (r) { photos.splice(+r.dataset.rm, 1); drawThumbs(); return; }
      const lab = ev.target.closest("label"); const fi = lab && lab.querySelector("input[type=file]"); if (!fi) return;
      if (/^audio/.test(fi.accept) && !DB.demo) { ev.preventDefault(); return toast("L'envoi de fichiers audio sera disponible après l'activation de l'offre Blaze. En attendant, collez un lien direct (.mp3) dans le champ en dessous."); }
      if (/^image/.test(fi.accept) && !DB.driveReady()) { ev.preventDefault(); try { await DB.driveConnect(); toast("Google Drive connecté ✓ Choisissez maintenant votre image."); } catch (e) { toast(/popup-closed|cancelled/.test(e.code || "") ? "Connexion à Google Drive annulée." : (e.message || String(e))); } }
    });
  }
  function drawThumbs() { const el = $("#thumbs"); if (el) el.innerHTML = photos.map((p, i) => `<div style="background-image:url('${esc(p.thumb || p.src)}')"><button type="button" data-rm="${i}">×</button></div>`).join(""); }
  async function addPhotos(files, form) {
    const bar = $("#ph-bar"); bar.style.display = "block"; const btn = $("[data-save]", form); btn.disabled = true;
    const stamp = Date.now();
    for (let i = 0; i < files.length; i++) {
      try {
        const big = await shrink(files[i], 1600, .82);
        const nm = `${stamp}-${String(photos.length + 1).padStart(3, "0")}`;
        const src = await DB.uploadImage(big, `album-${nm}.jpg`);
        const thumb = DB.demo ? src : src + "=w480";
        photos.push({ src, thumb }); drawThumbs();
      } catch (e) { toast(e.message === "drive-auth" ? "Reconnectez Google Drive, puis ajoutez les photos à nouveau." : "Une photo n'a pas pu être envoyée : " + (e.message || e)); if (e.message === "drive-auth") break; }
      $("i", bar).style.width = Math.round((i + 1) / files.length * 100) + "%";
    }
    btn.disabled = false; setTimeout(() => { bar.style.display = "none"; }, 800);
  }
  /* Réduit une image dans le navigateur (moins de données pour les téléphones) */
  function shrink(file, max, q) {
    return new Promise(res => {
      const img = new Image(); const u = URL.createObjectURL(file);
      img.onload = () => {
        const k = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement("canvas"); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(u);
        c.toBlob(b => res(new File([b], file.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" })), "image/jpeg", q);
      };
      img.onerror = () => res(file);
      img.src = u;
    });
  }
  async function saveForm(form) {
    const type = form.dataset.type; const id = form.dataset.id;
    const fd = new FormData(form); const it = { type };
    for (const [k, v] of fd.entries()) if (typeof v === "string") it[k] = v.trim();
    it.published = !!form.published.checked; it.pinned = !!(form.pinned && form.pinned.checked);
    const notify = !!form.notify.checked; delete it.notify;
    if ((type === "podcast" || type === "song") && !it.audio) return toast("Ajoutez le fichier audio.");
    if (type === "album") { if (!photos.length) return toast("Ajoutez au moins une photo."); it.photos = photos; }
    if (Object.entries(it).some(([k, v]) => /link|image|audio|video|url|src|cover|photo/i.test(k) && typeof v === "string" && badUrl(v)) || (it.photos || []).some(p => badUrl(p.src) || badUrl(p.thumb) || badUrl(p.fallback))) return toast("Un des liens n'est pas valide : il doit commencer par https://");
    if (id) it.id = id;
    const btn = $("[data-save]", form); btn.disabled = true; btn.textContent = "Enregistrement…";
    try {
      const nid = await DB.save(it, me);
      if (notify && it.published) {
        const T = TYPES[type];
        const body = type === "announce" ? (it.eventDate ? `📅 ${fmtD(it.eventDate)}${it.eventTime ? " à " + it.eventTime.replace(":", "h") : ""}${it.place ? " · " + it.place : ""}` : (it.body || "").slice(0, 120))
          : type === "song" ? `${it.title} — ${it.artist}` : type === "podcast" ? `${it.title}${it.speaker ? " — " + it.speaker : ""}` : `${it.title} · ${photos.length} photos`;
        await DB.queue({ title: type === "announce" ? it.title : T.notifTitle, body, url: T.route, image: it.image || (photos[0] && photos[0].src) || "", ref: nid, type }, me);
      }
      $("#modal-root").innerHTML = ""; toast(notify && it.published ? "Publié · la notification part dans quelques minutes" : "Enregistré"); render();
    } catch (e) { toast("Erreur : " + (e.message || e)); btn.disabled = false; btn.textContent = "Réessayer"; }
  }

  /* ───────── Notifications ───────── */
  async function notifyV() {
    const ob = await DB.outbox();
    return head("Contenus", "Notifications", "Un message court envoyé aux téléphones qui ont activé les notifications dans Philapp.")
      + `<form class="card" data-f="notif" style="background:var(--surface);border:1px solid var(--line);border-radius:var(--r);padding:16px 18px;max-width:620px">
        <label class="field" style="margin-top:0"><span>Titre</span><input class="in" name="title" required maxlength="60" placeholder="Ex. Culte spécial ce dimanche"></label>
        <label class="field"><span>Message</span><textarea class="in" name="body" required maxlength="180" style="min-height:70px" placeholder="Une ou deux phrases."></textarea></label>
        <label class="field"><span>Ouvre la rubrique</span><select class="in" name="url">
          <option value="#/">Accueil</option><option value="#/media">Édification · vidéos</option><option value="#/media?tab=podcast">Podcast</option><option value="#/media?tab=songs">Chants</option><option value="#/media?tab=gallery">En images</option><option value="#/plan">Plan de lecture</option><option value="#/cenacle">Cénacle</option><option value="#/church">Église</option></select></label>
        <div style="display:flex;justify-content:flex-end;margin-top:14px"><button class="btn gold">Envoyer</button></div></form>
      <h2 class="sec">Historique</h2>
      ${ob.length ? `<table><tr><th>Message</th><th>Par</th><th>Date</th><th>État</th></tr>${ob.map(n => `<tr><td><b>${esc(n.title)}</b><br><span style="color:var(--muted)">${esc(n.body)}</span></td><td>${esc(n.by || "")}</td><td>${esc(fmtDT(n.createdAt))}</td><td>${n.sent ? `<span class="pill">Envoyée${n.count != null ? " · " + n.count : ""}</span>` : `<span class="pill gold">En attente</span>`}</td></tr>`).join("")}</table>` : `<div class="empty"><b>Aucune notification envoyée</b>Les notifications liées aux annonces apparaissent aussi ici.</div>`}`;
  }

  /* ───────── Inscrits (super admin) ───────── */
  let usersCache = [];
  async function usersV() {
    usersCache = (await DB.users()).sort((a, b) => String(b.createdAt && (b.createdAt.seconds || b.createdAt) || "").localeCompare(String(a.createdAt && (a.createdAt.seconds || a.createdAt) || ""), undefined, { numeric: true }));
    return head("Administration", "Inscrits", `${usersCache.length} personne${usersCache.length > 1 ? "s" : ""} inscrite${usersCache.length > 1 ? "s" : ""}. Ces coordonnées sont confidentielles : seul le super administrateur les voit.`, `<button class="btn ghost" data-a="csv">⬇ Exporter (Excel)</button>`)
      + `<div class="tools"><input class="in" type="search" placeholder="Rechercher un nom, un e-mail, un téléphone…" data-search></div><div id="utable">${usersTable(usersCache)}</div>`;
  }
  const usersTable = list => list.length ? `<table><tr><th>Nom</th><th>E-mail</th><th>Téléphone</th><th>Assemblée</th><th>Inscrit le</th><th>Dernière visite</th></tr>${list.map(u => `<tr><td><b>${esc(u.name || "—")}</b></td><td>${esc(u.email || "")}</td><td>${esc(u.phone || "")}</td><td>${esc(u.assembly || "")}</td><td>${esc(fmtD(u.createdAt))}</td><td>${esc(fmtD(u.lastSeen))}</td></tr>`).join("")}</table>` : `<div class="empty"><b>Personne pour l'instant</b>Les inscrits apparaissent ici dès qu'ils se connectent dans l'application.</div>`;
  function csv() {
    const rows = [["Nom", "E-mail", "Téléphone", "Assemblée", "Inscrit le", "Dernière visite"], ...usersCache.map(u => [u.name, u.email, u.phone, u.assembly, fmtD(u.createdAt), fmtD(u.lastSeen)])];
    const cell = v => { let s = String(v || ""); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
    const txt = "﻿" + rows.map(r => r.map(cell).join(";")).join("\r\n");
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([txt], { type: "text/csv;charset=utf-8" })); a.download = `philapp-inscrits-${today()}.csv`; a.click();
  }

  /* ───────── Équipe (super admin) ───────── */
  async function teamV() {
    const roles = await DB.roles();
    const lab = ROLE_LABEL;
    return head("Administration", "Équipe et accès", "Les personnes qui peuvent gérer l'application.")
      + `<div class="notice soft"><b>Super administrateur</b> : tout, y compris les inscrits et l'équipe. <b>Éditeur</b> (ex. département Technique) : annonces, podcasts, chants, photos et notifications, sans accès aux coordonnées des inscrits.<br><b>Secrétariat des pasteurs</b> : disponibilités et bios des pasteurs, rendez-vous. <b>Responsable du Cénacle</b> : questions sur la Bible et rencontres du Cénacle. Ni l'un ni l'autre ne voit la liste des inscrits.</div>
      <div class="list">${roles.map(r => `<div class="item"><div class="cv">${r.role === "super" ? "👑" : "🛠️"}</div><div class="t"><b>${esc(r.name || r.email || r.id)}</b><span>${esc(r.email || "")} · ${lab[r.role] || r.role}${r.dept ? " · " + esc(r.dept) : ""}</span></div>
        <div class="acts">${r.id === me.uid ? `<span class="pill off">Vous</span>` : `<select class="in" style="height:30px;width:auto;font-size:12px" data-role="${r.id}">${Object.entries(ROLE_LABEL).map(([k, l]) => `<option value="${k}" ${r.role === k ? "selected" : ""}>${l}</option>`).join("")}</select><button class="btn sm bad" data-unrole="${r.id}">Retirer</button>`}</div></div>`).join("")}</div>
      <h2 class="sec">Ajouter quelqu'un</h2>
      <form data-f="addrole" style="background:var(--surface);border:1px solid var(--line);border-radius:var(--r);padding:14px 16px;max-width:620px">
        <p class="hint" style="margin:0">La personne doit d'abord se connecter une fois dans l'application Philapp (Paramètres › Se connecter) avec cette adresse.</p>
        <div class="row2"><label class="field"><span>Adresse e-mail</span><input class="in" type="email" name="email" required></label>
          <label class="field"><span>Département <i>facultatif</i></span><input class="in" name="dept" placeholder="Technique"></label></div>
        <label class="field"><span>Rôle</span><select class="in" name="role"><option value="editor">Éditeur</option><option value="secretary">Secrétariat des pasteurs</option><option value="cenacle">Responsable du Cénacle</option><option value="super">Super administrateur</option></select></label>
        <div style="display:flex;justify-content:flex-end;margin-top:14px"><button class="btn gold">Donner l'accès</button></div></form>`;
  }

  /* ───────── Réglages de l'application (super admin) ───────── */
  const SOC = [["youtube", "YouTube", "https://www.youtube.com/@CMPLubumbashi"], ["facebook", "Facebook", "https://www.facebook.com/CMPLubumbashi"], ["instagram", "Instagram", "https://www.instagram.com/cmplubumbashi"],
    ["whatsappChannel", "Chaîne WhatsApp", "https://whatsapp.com/channel/0029VaChOC43WHTgxDDnhm1c"], ["x", "X (Twitter)", "https://x.com/cmplubumbashi"], ["tiktok", "TikTok", ""], ["website", "Site web", ""]];
  const vodRow = (d = "", r = "") => `<div class="row2 vodrow"><input class="in" type="date" name="vd" value="${esc(d)}"><div style="display:flex;gap:8px"><input class="in" name="vr" value="${esc(r)}" placeholder="Jean 3:16 ou Psaumes 23:1-3"><button type="button" class="btn sm ghost" data-a="vod-rm" title="Retirer">×</button></div></div>`;
  async function appV() {
    const c = await DB.getConfig();
    const soc = c.social || {}, ban = c.banner || {}, vod = c.vod || {};
    const hour = Number.isFinite(+c.dayStartHour) ? +c.dayStartHour : 0;
    const rows = Object.entries(vod).sort((a, b) => a[0].localeCompare(b[0])).filter(([d]) => d >= today().slice(0, 8) + "01" || d >= today());
    const box = "background:var(--surface);border:1px solid var(--line);border-radius:var(--r);padding:16px 18px;max-width:720px;margin-bottom:18px";
    return head("Administration", "Réglages de l'application", "Ce que vous changez ici s'applique à tous les téléphones dans les minutes qui suivent.")
      + `<form data-f="config">
      <div style="${box}"><h2 class="sec" style="margin-top:0">📖 Verset du jour</h2>
        <label class="field"><span>Le nouveau jour commence à <i>verset, lecture du jour et plan changent à cette heure</i></span>
          <select class="in" name="hour" style="max-width:220px">${Array.from({ length: 13 }, (_, h) => `<option value="${h}" ${h === hour ? "selected" : ""}>${h === 0 ? "Minuit (00h00)" : String(h).padStart(2, "0") + "h00"}</option>`).join("")}</select></label>
        <div class="field"><span>Versets choisis par l'église <i>les autres jours suivent le guide de lecture 2027</i></span>
          <div id="vodrows">${rows.map(([d, r]) => vodRow(d, r)).join("") || ""}</div>
          <button type="button" class="btn sm ghost" data-a="vod-add" style="margin-top:8px">＋ Programmer un verset</button></div></div>
      <div style="${box}"><h2 class="sec" style="margin-top:0">📣 Bandeau sur l'accueil</h2>
        <label class="check"><input type="checkbox" name="banOn" ${ban.on ? "checked" : ""}><span>Afficher un message en haut de l'accueil<small>Ex. « Culte spécial ce dimanche à 9h » ou « Joyeux Noël ».</small></span></label>
        <label class="field"><span>Message</span><input class="in" name="banText" maxlength="160" value="${esc(ban.text || "")}"></label>
        <label class="field"><span>Lien <i>facultatif</i></span><input class="in" type="url" name="banLink" value="${esc(ban.link || "")}" placeholder="https://"></label></div>
      <div style="${box}"><h2 class="sec" style="margin-top:0">🌐 Réseaux sociaux <span class="hint">(« Nous suivre »)</span></h2>
        ${SOC.map(([k, l, def]) => `<label class="field"><span>${l} <i>laisser vide pour masquer</i></span><input class="in" type="url" name="s_${k}" value="${esc(soc[k] !== undefined ? soc[k] : def)}" placeholder="https://"></label>`).join("")}</div>
      <div style="max-width:720px;display:flex;justify-content:flex-end;gap:10px"><span class="hint" style="align-self:center">${c.updatedBy ? "Dernière modification : " + esc(c.updatedBy) : ""}</span><button class="btn gold">Enregistrer les réglages</button></div>
      </form>`;
  }
  async function saveConfig(f) {
    const vod = {};
    $$(".vodrow", f).forEach(r => { const d = $('[name="vd"]', r).value, v = $('[name="vr"]', r).value.trim(); if (d && v) vod[d] = v; });
    const prev = await DB.getConfig();
    Object.entries(prev.vod || {}).forEach(([d, v]) => { if (d < today() && !(d in vod)) vod[d] = v; });
    const social = {}; SOC.forEach(([k]) => social[k] = f["s_" + k].value.trim());
    const c = { dayStartHour: +f.hour.value, vod, banner: { on: f.banOn.checked, text: f.banText.value.trim(), link: f.banLink.value.trim() }, social };
    if (badUrl(c.banner.link) || Object.values(social).some(badUrl)) return toast("Un des liens n'est pas valide : il doit commencer par https://");
    const btn = $("button.gold", f); btn.disabled = true;
    try { await DB.setConfig(c, me); toast("Réglages enregistrés · visibles dans l'application d'ici quelques minutes"); render(); }
    catch (e) { toast("Erreur : " + (e.message || e)); btn.disabled = false; }
  }

  /* ───────── Événements ───────── */
  document.addEventListener("click", async ev => {
    const t = ev.target;
    if (t.closest('[data-a="vod-add"]')) { $("#vodrows").insertAdjacentHTML("beforeend", vodRow(today(), "")); return; }
    if (t.closest('[data-a="vod-rm"]')) { t.closest(".vodrow").remove(); return; }
    const go = t.closest("[data-go]"); if (go) { view = go.dataset.go; location.hash = view; render(); window.scrollTo(0, 0); return; }
    const nw = t.closest("[data-new]"); if (nw) return openForm(nw.dataset.new);
    const ed = t.closest("[data-edit]"); if (ed) return openForm(ed.dataset.t, ed.dataset.edit);
    const pub = t.closest("[data-pub]"); if (pub) { const it = (await DB.list(pub.dataset.t)).find(x => x.id === pub.dataset.pub); if (it) { await DB.save({ ...it, published: pub.dataset.v === "1" }, me); toast(pub.dataset.v === "1" ? "Publié" : "Retiré de l'application"); render(); } return; }
    const del = t.closest("[data-del]"); if (del) { if (confirm("Supprimer définitivement ce contenu de l'application ?")) { await DB.remove(del.dataset.del); toast("Supprimé"); render(); } return; }
    const unr = t.closest("[data-unrole]"); if (unr) { if (confirm("Retirer l'accès au tableau de bord à cette personne ?")) { await DB.unsetRole(unr.dataset.unrole); toast("Accès retiré"); render(); } return; }
    const a = t.closest("[data-a]")?.dataset.a;
    if (a === "close" || t.classList.contains("modal")) { $("#modal-root").innerHTML = ""; return; }
    if (a === "google") { try { await DB.google(); } catch (e) { toast(e.message); } }
    if (a === "logout") { await DB.logout(); }
    if (a === "theme") setTheme(theme() === "dark" ? "light" : "dark");
    if (a === "csv") csv();
    if (a === "reset") { ev.preventDefault(); const e = $('[name="e"]')?.value; if (!e) return toast("Saisissez d'abord votre adresse e-mail."); try { await DB.reset(e); toast("Un e-mail de réinitialisation a été envoyé."); } catch (er) { toast(er.message); } }
  });
  document.addEventListener("change", async ev => {
    const r = ev.target.closest("[data-role]");
    if (r) { const cur = (await DB.roles()).find(x => x.id === r.dataset.role) || {}; const { id, updatedAt, ...rest } = cur; await DB.setRole(r.dataset.role, { ...rest, role: r.value }); toast("Rôle modifié"); }
  });
  document.addEventListener("input", ev => {
    if (ev.target.matches("[data-search]")) { const q = ev.target.value.toLowerCase(); $("#utable").innerHTML = usersTable(usersCache.filter(u => [u.name, u.email, u.phone, u.assembly].join(" ").toLowerCase().includes(q))); }
  });
  document.addEventListener("submit", async ev => {
    ev.preventDefault();
    const f = ev.target; const k = f.dataset.f;
    if (k === "login") { try { await DB.email(f.e.value.trim(), f.p.value); } catch (e) { toast(/wrong-password|invalid-credential|invalid-login/.test(e.code || "") ? "E-mail ou mot de passe incorrect." : /weak-password/.test(e.code || "") ? "Mot de passe trop court (6 caractères minimum)." : /invalid-email/.test(e.code || "") ? "Adresse e-mail invalide." : e.message); } }
    if (k === "item") saveForm(f);
    if (k === "config") saveConfig(f);
    if (k === "notif") { await DB.queue({ title: f.title.value.trim(), body: f.body.value.trim(), url: f.url.value, image: "" }, me); toast("Notification programmée · envoi dans quelques minutes"); render(); }
    if (k === "addrole") {
      const u = await DB.findUser(f.email.value);
      if (!u) return toast("Aucun inscrit avec cette adresse. La personne doit d'abord se connecter dans l'application.");
      await DB.setRole(u.id, { role: f.role.value, name: u.name || "", email: u.email || "", dept: f.dept.value.trim() });
      toast(`${u.name || u.email} a maintenant accès au tableau de bord`); render();
    }
  });
  window.addEventListener("hashchange", () => { const v = location.hash.slice(1) || "home"; if (v !== view) { view = v; render(); } });

  window.ADMIN = { me, head, esc, toast, $, $$, fmtD, fmtDT, render: () => render(), isSuper, today, badUrl, DB: () => DB };
  /* ───────── Démarrage ───────── */
  (async () => {
    try { await DB.init(); } catch (e) { loginView("Impossible de joindre Firebase. Vérifiez la connexion Internet."); return; }
    DB.onAuth(async u => {
      if (!u) { me.role = ""; loginView(); return; }
      me.uid = u.uid; me.name = u.displayName || u.email || "Administrateur"; me.email = u.email || "";
      me.role = await DB.role(u.uid);
      if (!me.role) return noAccessView();
      render();
    });
  })();
})();
