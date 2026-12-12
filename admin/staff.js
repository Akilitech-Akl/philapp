/* ══════════ Tableau de bord Philapp — secrétariat des pasteurs, Cénacle, sauvegarde ══════════
   Rendez-vous (demandes, confirmation → billet dans l'application), disponibilités et bios des pasteurs,
   questions au Cénacle, jauge d'utilisation de la base et sauvegarde vers Google Drive (super admin). */
(function () {
  const A = () => window.ADMIN;
  const esc = s => A().esc(s);
  const fs = () => firebase.firestore();
  const FV = () => firebase.firestore.FieldValue;
  const DAYS = ["Dimanche", "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi"];
  const slug = s => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/^(pasteure?|pst)\s+/, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const fmtDay = s => { const d = new Date(s + "T12:00"); return isNaN(d) ? (s || "") : d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }); };
  const hm = s => String(s || "").replace(":", "h");
  const wa = p => String(p || "").replace(/\D/g, "");
  const pastors = () => ((window.CHURCH && CHURCH.pastors) || []).map(p => ({ key: slug(p.name), name: p.name, role: (p.role && p.role.fr) || "" }));
  const civ = c => c === "soeur" ? "Sœur" : "Frère";
  const box = "background:var(--surface);border:1px solid var(--line);border-radius:var(--r);padding:16px 18px;max-width:820px;margin-bottom:14px";
  let cache = { rdv: [], qs: [] };

  async function notifyUser(a, title, body, url) {
    const n = { title, body, url, image: "", sent: false, createdAt: FV().serverTimestamp(), by: A().me.name, byUid: A().me.uid };
    if (a.uid) n.toUid = a.uid; else if (a.email) n.toEmail = String(a.email).toLowerCase(); else return false;
    await fs().collection("outbox").add(n); return true;
  }

  /* ═════════ Rendez-vous ═════════ */
  async function rdvView(kind) {
    const s = await fs().collection("appointments").where("kind", "==", kind).get();
    const list = s.docs.map(d => ({ id: d.id, ...d.data() }));
    const order = { pending: 0, confirmed: 1, declined: 2, done: 3, cancelled: 4 };
    list.sort((a, b) => (order[a.status] ?? 5) - (order[b.status] ?? 5) || String(a.date || "").localeCompare(String(b.date || "")) || ((b.createdAt && b.createdAt.seconds) || 0) - ((a.createdAt && a.createdAt.seconds) || 0));
    cache.rdv = list;
    const filter = sessionStorage.getItem("rdv-filter") || "open";
    const shown = list.filter(a => filter === "all" ? true : filter === "open" ? a.status === "pending" || (a.status === "confirmed" && (a.date || "") >= ymd(new Date())) : a.status === filter);
    const pend = list.filter(a => a.status === "pending").length;
    const lbl = { pending: ["En attente", "wait"], confirmed: ["Confirmé", "on"], declined: ["Refusé", "off"], done: ["Passé", "off"], cancelled: ["Annulé par la personne", "off"] };
    return A().head(kind === "cenacle" ? "Le Cénacle" : "Pasteurs", kind === "cenacle" ? "Rencontres du Cénacle" : "Rendez-vous avec les pasteurs",
      `${pend ? `<b>${pend} demande(s) en attente.</b> ` : ""}Confirmez une demande : la personne reçoit une notification et un billet dans l'application, puis un rappel 2 heures avant. Ces informations sont confidentielles.`,
      `<button class="btn gold" data-s="rdv-manual" data-k="${kind}">+ Nouveau rendez-vous</button>`)
      + `<div class="tools"><div class="seg">${[["open", "À traiter et à venir"], ["confirmed", "Confirmés"], ["done", "Passés"], ["all", "Tous"]].map(([k, l]) => `<button class="${filter === k ? "on" : ""}" data-s="rdv-filter" data-v="${k}">${l}</button>`).join("")}</div></div>`
      + (shown.length ? `<div class="list">${shown.map(a => `<div class="item rdv-item">
          <div class="cv">${kind === "cenacle" ? "🤝" : "📅"}</div>
          <div class="t"><b>${esc(civ(a.civ))} ${esc(a.name || "—")}</b>
            <span>${esc(a.member || "")}${a.email ? " · " + esc(a.email) : ""}${a.phone ? ` · <a href="https://wa.me/${wa(a.phone)}" target="_blank" rel="noopener">${esc(a.phone)}</a>` : ""}</span>
            <span>${kind === "pastor" ? `<b>${esc(a.pastorName || "")}</b> · ` : ""}${esc(a.subject || "")}${a.preferred ? " · souhaité : " + esc(fmtDay(a.preferred)) : ""}</span>
            ${a.message ? `<span class="msg">« ${esc(a.message)} »</span>` : ""}
            ${a.status === "confirmed" ? `<span class="ok">✔ ${esc(fmtDay(a.date))} à ${esc(hm(a.time))}${a.place ? " · " + esc(a.place) : ""}${a.reminded ? " · rappel envoyé" : ""}</span>` : ""}
            ${a.status === "declined" && a.note ? `<span>Motif : ${esc(a.note)}</span>` : ""}
            <span class="small">Réf. ${esc(a.id.slice(0, 6).toUpperCase())}${a.createdAt ? " · demandé le " + esc(A().fmtDT(a.createdAt)) : ""}${a.handledBy ? " · traité par " + esc(a.handledBy) : ""}</span></div>
          <div class="acts"><span class="pill ${lbl[a.status] ? lbl[a.status][1] : "off"}">${lbl[a.status] ? lbl[a.status][0] : esc(a.status)}</span>
            ${a.status === "pending" || a.status === "confirmed" ? `<button class="btn sm gold" data-s="rdv-confirm" data-id="${a.id}">${a.status === "confirmed" ? "Modifier" : "Confirmer"}</button>` : ""}
            ${a.status === "pending" ? `<button class="btn sm bad" data-s="rdv-decline" data-id="${a.id}">Refuser</button>` : ""}
            ${a.status === "confirmed" ? `<button class="btn sm ghost" data-s="rdv-done" data-id="${a.id}">Marquer passé</button>` : ""}</div></div>`).join("")}</div>`
        : `<div class="empty"><b>Aucun rendez-vous ici</b>Les demandes envoyées depuis l'application apparaissent automatiquement.</div>`);
  }
  function confirmModal(a, kind) {
    const ps = pastors();
    const addr = (window.CHURCH && CHURCH.address) || "";
    $m(`<h2>${a.id ? "Confirmer le rendez-vous" : "Nouveau rendez-vous"}</h2>
      <form data-sf="rdv-save" data-id="${a.id || ""}" data-k="${kind}">
        ${a.id ? `<p class="hint">${esc(civ(a.civ))} ${esc(a.name)} · ${esc(a.subject || "")}${a.preferred ? " · souhaité : " + esc(fmtDay(a.preferred)) : ""}</p>`
          : `<div class="row2"><label class="field"><span>Civilité</span><select class="in" name="civ"><option value="frere">Frère</option><option value="soeur">Sœur</option></select></label>
             <label class="field"><span>Nom complet</span><input class="in" name="name" required></label></div>
             <div class="row2"><label class="field"><span>E-mail (Gmail de son compte Philapp)</span><input class="in" type="email" name="email"></label>
             <label class="field"><span>Téléphone</span><input class="in" name="phone" placeholder="+243…"></label></div>
             <label class="field"><span>Motif</span><input class="in" name="subject"></label>
             <p class="hint">L'application reconnaît la personne grâce à l'e-mail de son compte : elle verra son billet et recevra les notifications. Avec le téléphone seulement, prévenez-la vous-même.</p>`}
        ${kind === "pastor" ? `<label class="field"><span>Pasteur</span><select class="in" name="pastor">${ps.map(p => `<option value="${esc(p.key)}" ${p.key === a.pastorKey ? "selected" : ""}>${esc(p.name)}</option>`).join("")}</select></label>` : ""}
        <div class="row2"><label class="field"><span>Date</span><input class="in" type="date" name="date" required value="${esc(a.date || a.preferred || "")}" min="${ymd(new Date())}"></label>
          <label class="field"><span>Heure</span><input class="in" type="time" name="time" required value="${esc(a.time || "")}"></label></div>
        <label class="field"><span>Lieu</span><input class="in" name="place" value="${esc(a.place || addr)}"></label>
        <label class="field"><span>Note pour la personne <i>facultatif</i></span><input class="in" name="note" value="${esc(a.status === "confirmed" ? a.note || "" : "")}" placeholder="Ex. apportez votre Bible"></label>
        <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px"><button type="button" class="btn ghost" data-a="close">Annuler</button><button class="btn gold">Confirmer et prévenir</button></div>
      </form>`);
  }
  async function saveRdv(f) {
    const kind = f.dataset.k, id = f.dataset.id; const v = n => (f.elements[n] ? f.elements[n].value : "").trim();
    const p = kind === "pastor" ? pastors().find(x => x.key === v("pastor")) : null;
    const upd = { status: "confirmed", date: v("date"), day: v("date"), time: v("time"), place: v("place"), note: v("note"), reminded: false, handledBy: A().me.name, handledAt: FV().serverTimestamp() };
    if (p) { upd.pastorKey = p.key; upd.pastorName = p.name; }
    let a;
    if (id) { a = cache.rdv.find(x => x.id === id); await fs().doc("appointments/" + id).set(upd, { merge: true }); }
    else {
      if (!v("email") && !v("phone")) return A().toast("Indiquez l'e-mail ou le téléphone de la personne.");
      a = { kind, uid: "", civ: v("civ"), name: v("name"), email: v("email").toLowerCase(), phone: v("phone"), subject: v("subject"), member: "Ajouté par le secrétariat", createdAt: FV().serverTimestamp(), ...upd };
      const r = await fs().collection("appointments").add(a); a.id = r.id;
    }
    const who = kind === "cenacle" ? "le Cénacle" : (p ? p.name : a.pastorName);
    const sent = await notifyUser(a, "🎫 Rendez-vous confirmé", `Shalom ${civ(a.civ)} ${(a.name || "").split(" ")[0]} ! Votre rendez-vous avec ${who} est fixé au ${fmtDay(upd.date)} à ${hm(upd.time)}. Votre billet est dans l'application.`, kind === "cenacle" ? "#/cenacle" : "#/church");
    $("#modal-root").innerHTML = "";
    A().toast(sent ? "Rendez-vous confirmé · la personne est prévenue" : "Rendez-vous enregistré · prévenez la personne par téléphone");
    A().render();
  }

  /* ═════════ Disponibilités et bios ═════════ */
  async function dispoView() {
    const r = await fs().doc("config/pastors").get(); const c = r.exists ? r.data() : {};
    const P = c.pastors || {}, sec = c.secretariat || {}, cen = c.cenacle || {};
    return A().head("Pasteurs", "Disponibilités et présentations", "Ce que vous saisissez ici s'affiche quand un fidèle touche un pasteur dans l'onglet Église. Les jours remplis apparaissent en vert « Disponible ».")
      + `<form data-sf="dispo">
      ${pastors().map(p => { const x = P[p.key] || {}; const av = x.avail || {}; return `<div style="${box}" data-pk="${esc(p.key)}">
        <h2 class="sec" style="margin-top:0">${esc(p.name)}</h2>
        <div class="row2"><label class="field"><span>Titre exact</span><input class="in" name="title" value="${esc(x.title || "")}" placeholder="${esc(p.role)}"></label>
          <label class="field"><span>Photo <i>lien https:// facultatif</i></span><input class="in" type="url" name="photo" value="${esc(x.photo || "")}"></label></div>
        <label class="field"><span>Petite biographie</span><textarea class="in" name="bio" rows="3" maxlength="900" placeholder="Parcours, ministère, sujets sur lesquels le pasteur reçoit…">${esc(x.bio || "")}</textarea></label>
        <div class="field"><span>Jours et heures de réception <i>ex. 09:00-15:00 · laisser vide = indisponible</i></span>
          <div class="days">${[1, 2, 3, 4, 5, 6, 0].map(d => `<label><b>${DAYS[d].slice(0, 3)}</b><input class="in" name="d${d}" value="${esc(av[d] || av[String(d)] || "")}" placeholder="—" pattern="^$|^\\d{2}:\\d{2}\\s*-\\s*\\d{2}:\\d{2}$"></label>`).join("")}</div></div>
        <label class="check"><input type="checkbox" name="hidden" ${x.hidden ? "checked" : ""}><span>Masquer ce pasteur dans l'application</span></label></div>`; }).join("")}
      <div style="${box}"><h2 class="sec" style="margin-top:0">📞 Contacts qui reçoivent les demandes</h2>
        <p class="hint" style="margin-top:0">Le fidèle choisit WhatsApp ou e-mail : l'application prépare le message pour ces contacts.</p>
        <div class="row2"><label class="field"><span>WhatsApp du secrétariat <i>ex. 243816681958</i></span><input class="in" name="secWa" value="${esc(sec.whatsapp || "")}"></label>
          <label class="field"><span>E-mail du secrétariat</span><input class="in" type="email" name="secMail" value="${esc(sec.email || "")}"></label></div>
        <div class="row2"><label class="field"><span>WhatsApp du Cénacle</span><input class="in" name="cenWa" value="${esc(cen.whatsapp || "")}"></label>
          <label class="field"><span>E-mail du Cénacle</span><input class="in" type="email" name="cenMail" value="${esc(cen.email || "")}"></label></div></div>
      <div style="max-width:820px;display:flex;justify-content:flex-end;gap:10px"><span class="hint" style="align-self:center">${c.updatedBy ? "Dernière modification : " + esc(c.updatedBy) : ""}</span><button class="btn gold">Enregistrer</button></div></form>`;
  }
  async function saveDispo(f) {
    const out = { pastors: {}, secretariat: { whatsapp: wa(f.secWa.value), email: f.secMail.value.trim() }, cenacle: { whatsapp: wa(f.cenWa.value), email: f.cenMail.value.trim() }, updatedBy: A().me.name, updatedAt: FV().serverTimestamp() };
    for (const el of f.querySelectorAll("[data-pk]")) {
      const g = n => el.querySelector(`[name="${n}"]`); const avail = {};
      for (const d of [0, 1, 2, 3, 4, 5, 6]) { const v = g("d" + d).value.trim().replace(/h/gi, ":").replace(/\s+/g, ""); if (v) { if (!/^\d{1,2}:\d{2}-\d{1,2}:\d{2}$/.test(v)) return A().toast(`Horaire incorrect (${DAYS[d]}) : écrivez par exemple 09:00-15:00`); avail[d] = v; } }
      const photo = g("photo").value.trim(); if (A().badUrl(photo)) return A().toast("Le lien de la photo doit commencer par https://");
      out.pastors[el.dataset.pk] = { title: g("title").value.trim(), bio: g("bio").value.trim(), photo, avail, hidden: g("hidden").checked };
    }
    await fs().doc("config/pastors").set(out);
    A().toast("Enregistré · visible dans l'application d'ici quelques minutes"); A().render();
  }

  /* ═════════ Questions au Cénacle ═════════ */
  async function questionsView() {
    const s = await fs().collection("questions").get();
    const list = s.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (a.status === "open" ? 0 : 1) - (b.status === "open" ? 0 : 1) || ((b.createdAt && b.createdAt.seconds) || 0) - ((a.createdAt && a.createdAt.seconds) || 0));
    cache.qs = list;
    const open = list.filter(q => q.status === "open").length;
    return A().head("Le Cénacle", "Questions sur la Bible", `${open ? `<b>${open} question(s) en attente de réponse.</b> ` : ""}Votre réponse n'est visible que par la personne. Si elle l'a accepté, vous pouvez la partager à tous dans le Cénacle (avec son prénom seulement).`)
      + (list.length ? `<div class="list qlist">${list.map(q => `<form class="item q-item" data-sf="answer" data-id="${q.id}" style="display:block">
          <div style="display:flex;gap:10px;align-items:flex-start"><div class="cv">📖</div><div class="t" style="flex:1"><b>${q.ref ? esc(q.ref) + " · " : ""}${esc(q.name || "")}</b><span>${esc(q.email || "")}${q.createdAt ? " · " + esc(A().fmtDT(q.createdAt)) : ""}</span>
            <p style="margin:8px 0 0;white-space:pre-line">${esc(q.text)}</p></div>
            <span class="pill ${q.status === "open" ? "wait" : "on"}">${q.status === "open" ? "En attente" : q.public ? "Répondu · partagé" : "Répondu"}</span></div>
          <label class="field"><span>Réponse</span><textarea class="in" name="answer" rows="4" maxlength="4000">${esc(q.answer || "")}</textarea></label>
          <div style="display:flex;gap:12px;align-items:center;justify-content:space-between;flex-wrap:wrap;margin-top:8px">
            <label class="check" style="margin:0"><input type="checkbox" name="pub" ${q.public ? "checked" : ""} ${q.allowPublic ? "" : "disabled"}><span>${q.allowPublic ? "Partager à tous dans le Cénacle" : "La personne n'a pas autorisé le partage"}</span></label>
            <button class="btn sm gold">${q.status === "open" ? "Envoyer la réponse" : "Mettre à jour"}</button></div></form>`).join("")}</div>`
        : `<div class="empty"><b>Aucune question pour l'instant</b>Les questions posées dans l'onglet Cénacle apparaissent ici.</div>`);
  }
  async function saveAnswer(f) {
    const q = cache.qs.find(x => x.id === f.dataset.id); const answer = f.answer.value.trim();
    if (answer.length < 3) return A().toast("Écrivez la réponse.");
    const first = q.status === "open";
    await fs().doc("questions/" + q.id).set({ answer, status: "answered", public: !!(q.allowPublic && f.pub.checked), answeredBy: A().me.name, answeredAt: new Date().toISOString() }, { merge: true });
    if (first) await notifyUser(q, "📖 Le Cénacle vous a répondu", `${q.ref ? q.ref + " · " : ""}Votre question a reçu une réponse. Ouvrez l'onglet Cénacle pour la lire.`, "#/cenacle");
    A().toast(first ? "Réponse envoyée · la personne est prévenue" : "Réponse mise à jour"); A().render();
  }

  /* ═════════ Super admin : jauge d'utilisation et sauvegarde Google Drive ═════════ */
  window.STAFF_HOME = async () => {
    let u = {}; try { const r = await fs().doc("config/usage").get(); u = r.exists ? r.data() : {}; } catch (e) {}
    const pct = u.pct != null ? Math.round(u.pct) : null; const warn = pct != null && pct >= 80;
    const last = localStorage.getItem("philapp:last-backup");
    return `<h2 class="sec">Base de données et sauvegardes</h2>
      <div style="${box}">
        ${warn ? `<div class="notice" style="margin:0 0 12px;background:#FBE3DA;color:#8A2E12"><b>⚠️ Attention : ${pct} % de l'espace gratuit est utilisé.</b> Pensez à faire une sauvegarde sur Google Drive puis à passer à l'offre Blaze de Firebase (paiement à l'usage) avant d'atteindre 100 %.</div>` : ""}
        <div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap"><b>Espace utilisé (offre gratuite : 1 Go)</b><span class="hint">${pct != null ? `${pct} % · ${esc((u.mb || 0).toFixed ? u.mb.toFixed(1) : u.mb)} Mo · ${esc(u.docs || 0)} fiches · mesuré le ${esc(A().fmtDT(u.at))}` : "Première mesure dans les 24 heures"}</span></div>
        <div class="gauge"><i style="width:${Math.min(100, pct || 0)}%;background:${warn ? "#C8643E" : "#3F8F5A"}"></i></div>
        <p class="hint">Mesure automatique chaque jour. Au-delà de 80 %, vous recevez une notification sur votre téléphone.</p>
        <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-top:12px"><button class="btn gold" data-s="backup">☁️ Sauvegarder sur Google Drive</button>
          <span class="hint">${last ? "Dernière sauvegarde depuis cet ordinateur : " + esc(new Date(+last).toLocaleString("fr-FR")) : "Crée le dossier « Philapp — Sauvegardes » dans votre Drive : inscrits (Excel), rendez-vous, questions, contenus."}</span></div>
      </div>`;
  };
  const csv = (rows) => "﻿" + rows.map(r => r.map(v => { let s = String(v ?? ""); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; }).join(";")).join("\r\n");
  const plain = v => v && v.toDate ? v.toDate().toISOString() : v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, plain(x)])) : Array.isArray(v) ? v.map(plain) : v;
  async function backup(btn) {
    btn.disabled = true; btn.textContent = "Connexion à Google Drive…";
    try {
      const p = new firebase.auth.GoogleAuthProvider(); p.addScope("https://www.googleapis.com/auth/drive.file");
      const res = await firebase.auth().currentUser.reauthenticateWithPopup(p);
      const token = res.credential && res.credential.accessToken; if (!token) throw new Error("Autorisation Google Drive refusée.");
      btn.textContent = "Lecture des données…";
      const dump = {};
      for (const c of ["users", "appointments", "questions", "content", "roles", "config", "outbox"]) { const s = await fs().collection(c).get(); dump[c] = s.docs.map(d => ({ id: d.id, ...plain(d.data()) })); }
      dump.users.forEach(u => { delete u.state; delete u.avatar; });
      const H = { Authorization: "Bearer " + token };
      btn.textContent = "Envoi vers Google Drive…";
      let folder = localStorage.getItem("philapp:drive-folder");
      if (folder) { const r = await fetch(`https://www.googleapis.com/drive/v3/files/${folder}?fields=id,trashed`, { headers: H }); if (!r.ok || (await r.json()).trashed) folder = ""; }
      if (!folder) { const r = await fetch("https://www.googleapis.com/drive/v3/files?fields=id", { method: "POST", headers: { ...H, "Content-Type": "application/json" }, body: JSON.stringify({ name: "Philapp — Sauvegardes", mimeType: "application/vnd.google-apps.folder" }) }); folder = (await r.json()).id; localStorage.setItem("philapp:drive-folder", folder); }
      const stamp = new Date().toISOString().slice(0, 16).replace("T", " ").replace(":", "h");
      const up = async (name, mime, body, convert) => {
        const meta = { name, parents: [folder], ...(convert ? { mimeType: "application/vnd.google-apps.spreadsheet" } : {}) };
        const fd = new FormData(); fd.append("metadata", new Blob([JSON.stringify(meta)], { type: "application/json" })); fd.append("file", new Blob([body], { type: mime }));
        const r = await fetch("https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id", { method: "POST", headers: H, body: fd });
        if (!r.ok) throw new Error("Google Drive : " + (await r.text()).slice(0, 160));
      };
      const fdt = v => v ? new Date(v).toLocaleString("fr-FR") : "";
      await up(`Inscrits ${stamp}`, "text/csv", csv([["Civilité", "Nom", "E-mail", "Téléphone", "Statut", "Église", "Inscrit le", "Dernière visite"], ...dump.users.map(u => [u.civ === "soeur" ? "Sœur" : u.civ ? "Frère" : "", u.name, u.email, u.phone, u.status, u.assembly, fdt(u.createdAt), fdt(u.lastSeen)])]), true);
      await up(`Rendez-vous ${stamp}`, "text/csv", csv([["Type", "Statut", "Nom", "E-mail", "Téléphone", "Pasteur", "Motif", "Date", "Heure", "Lieu"], ...dump.appointments.map(a => [a.kind, a.status, a.name, a.email, a.phone, a.pastorName, a.subject, a.date, a.time, a.place])]), true);
      await up(`Philapp sauvegarde complète ${stamp}.json`, "application/json", JSON.stringify(dump, null, 1));
      localStorage.setItem("philapp:last-backup", Date.now());
      A().toast("Sauvegarde terminée · dossier « Philapp — Sauvegardes » dans votre Google Drive"); A().render();
    } catch (e) {
      btn.disabled = false; btn.textContent = "☁️ Sauvegarder sur Google Drive";
      A().toast(/popup-closed|cancelled/.test(e.code || "") ? "Sauvegarde annulée." : /has not been used|disabled/.test(e.message || "") ? "L'API Google Drive n'est pas encore activée pour le projet." : "Erreur : " + (e.message || e));
    }
  }

  /* ═════════ Branchements ═════════ */
  window.STAFF_VIEWS = { rdv: () => rdvView("pastor"), cnrdv: () => rdvView("cenacle"), dispo: dispoView, questions: questionsView };
  const $ = s => document.querySelector(s);
  const $m = html => { $("#modal-root").innerHTML = `<div class="modal"><div class="card">${html}</div></div>`; };
  document.addEventListener("click", async ev => {
    const el = ev.target.closest("[data-s]"); if (!el) return;
    const k = el.dataset.s; const kind = () => (A() && location.hash.slice(1) === "cnrdv") ? "cenacle" : "pastor";
    if (k === "rdv-filter") { sessionStorage.setItem("rdv-filter", el.dataset.v); A().render(); }
    if (k === "rdv-manual") confirmModal({}, el.dataset.k);
    if (k === "rdv-confirm") { const a = cache.rdv.find(x => x.id === el.dataset.id); confirmModal(a, a.kind || kind()); }
    if (k === "rdv-decline") {
      const a = cache.rdv.find(x => x.id === el.dataset.id); const why = prompt("Motif du refus (la personne le verra) :", "Le pasteur n'est pas disponible à cette période. Merci de refaire une demande plus tard.");
      if (why === null) return;
      await fs().doc("appointments/" + a.id).set({ status: "declined", note: why.trim(), handledBy: A().me.name, handledAt: FV().serverTimestamp() }, { merge: true });
      await notifyUser(a, "Demande de rendez-vous", `Shalom ${civ(a.civ)} ${(a.name || "").split(" ")[0]}, votre demande n'a pas pu être retenue. ${why.trim()}`, a.kind === "cenacle" ? "#/cenacle" : "#/church");
      A().toast("Demande refusée · la personne est prévenue"); A().render();
    }
    if (k === "rdv-done") { await fs().doc("appointments/" + el.dataset.id).set({ status: "done" }, { merge: true }); A().render(); }
    if (k === "backup") backup(el);
  });
  document.addEventListener("submit", ev => {
    const f = ev.target.closest("[data-sf]"); if (!f) return;
    ev.preventDefault(); ev.stopImmediatePropagation();
    const k = f.dataset.sf;
    const run = k === "rdv-save" ? saveRdv : k === "dispo" ? saveDispo : k === "answer" ? saveAnswer : null;
    if (run) run(f).catch(e => A().toast("Erreur : " + (e.message || e)));
  }, true);
})();
