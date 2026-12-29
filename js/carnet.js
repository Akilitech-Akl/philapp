/* ══════════ Philapp — « Mes notes » : le carnet ══════════
   Notes rangées par mois puis par semaine (lundi → dimanche, dans le mois), selon le calendrier du plan.
   Une note de lecture porte dayKey « plan:mois-jour » : elle va au jour du plan, même écrite en retard.
   Le stockage S.notes ne change pas. S.buddy = { name, phone } : reste sur ce téléphone. */
(function () {
  const V = window.VIEWS;
  const en = () => S.lang === "en";
  const tx = (fr, e) => en() ? e : fr;
  const mon = m => MONTHS[en() ? "en" : "fr"][m];
  const legacy = n => Object.values(n.lampe || {}).filter(Boolean).join("\n\n");
  const body = n => n.text || legacy(n) || "";
  const DRAFT = "philapp:brouillon";

  /* Jour du plan → date réelle : l'année qui rapproche le plus la date du moment où l'on a écrit */
  function planDate(key, at) {
    const p = String(key || "").match(/:(\d+)-(\d+)$/); if (!p) return null;
    const y = new Date(at).getFullYear();
    return [y - 1, y, y + 1].map(k => new Date(k, p[1] - 1, +p[2], 12)).sort((a, b) => Math.abs(a - at) - Math.abs(b - at))[0];
  }
  const dateOf = n => (n.dayKey && planDate(n.dayKey, n.created || Date.now())) || new Date(n.created || n.updated || Date.now());
  /* Semaine 1 = du 1er au premier dimanche, puis de lundi à dimanche (comme les dossiers des versets) */
  function weekOf(d) {
    const y = d.getFullYear(), m = d.getMonth(), first = (new Date(y, m, 1).getDay() + 6) % 7, last = new Date(y, m + 1, 0).getDate();
    const i = Math.floor((d.getDate() - 1 + first) / 7);
    return { i, a: Math.max(1, i * 7 - first + 1), z: Math.min(last, i * 7 - first + 7) };
  }
  window.noteWeek = n => { const d = dateOf(n), w = weekOf(d); return { month: d.getMonth(), year: d.getFullYear(), week: w.i + 1, from: w.a, to: w.z }; };

  /* Tout ce que contient le carnet : les notes, et les lectures faites qui attendent encore une note */
  function entries() {
    const out = S.notes.map(n => ({ n, d: dateOf(n) })), has = new Set(S.notes.map(n => n.dayKey).filter(Boolean));
    Object.keys(S.done).forEach(k => {
      const p = k.match(/^(\w+):(\d+)-(\d+)$/); if (!p || has.has(k)) return;
      const e = planEntry(p[2] - 1, +p[3], p[1]); if (!e || !e.p) return;
      out.push({ read: `#/read/${+p[2]}/${+p[3]}?notes=1`, plan: p[1], title: readingLabel(e), d: planDate(k, +S.done[k] || Date.now()) });
    });
    return out;
  }
  const noteTitle = n => n.title || (body(n) || n.cenacle || "").trim().split("\n")[0].slice(0, 60) || t("new_note");
  function page(x) {
    const day = fmtDate(x.d, { weekday: "short", day: "numeric" });
    if (x.read) return `<a class="leaf todo" href="${x.read}" data-plan="${x.plan}"><time>${esc(day)}</time><b>${esc(x.title)}</b><p>${icon("pen", "xs")} ${esc(tx("Lecture faite. Écrire ma note", "Reading done. Write my note"))}</p></a>`;
    const n = x.n, cat = n.cat && n.cat !== "meditation" ? (t("cats")[n.cat] || "") : "";
    return `<a class="leaf" href="#/note/${esc(n.id)}"><time>${esc(day)}</time><b>${esc(noteTitle(n))}</b>
      ${body(n) || n.cenacle ? `<p>${esc((body(n) || n.cenacle).slice(0, 260))}</p>` : ""}
      ${cat || (n.cenacle && n.cenacle.trim()) ? `<span class="tags">${cat ? `<i>${esc(cat)}</i>` : ""}${n.cenacle && n.cenacle.trim() ? `<i>${esc(t("cats").cenacle)}</i>` : ""}</span>` : ""}</a>`;
  }

  V.journal = (q) => {
    const P = new URLSearchParams(q || ""), cat = P.get("c") || "", now = appNow();
    let list = entries();
    if (cat) list = list.filter(x => x.n && (cat === "cenacle" ? (x.n.cenacle || "").trim() || x.n.cat === "cenacle" : x.n.cat === cat));
    const id = d => d.getFullYear() * 12 + d.getMonth();
    const cur = id(now), months = [...new Set(list.map(x => id(x.d)).concat(cat ? [] : cur))].sort((a, b) => a - b);
    const asked = P.get("m") != null ? +P.get("m") : NaN;
    const sel = months.includes(asked) ? asked : months.includes(cur) ? cur : months[months.length - 1];
    const mine = list.filter(x => id(x.d) === sel).sort((a, b) => b.d - a.d);
    const weeks = []; mine.forEach(x => { const w = weekOf(x.d), l = weeks[weeks.length - 1]; if (l && l.w.i === w.i) l.x.push(x); else weeks.push({ w, x: [x] }); });
    const name = sel != null ? mon(sel % 12) : "", yr = sel != null ? Math.floor(sel / 12) : "", low = name.toLowerCase();
    const head = tx(`Mes notes ${/^[aâeéioôuœ]/i.test(low) ? "d'" : "de "}${low}`, `My ${name} notes`);
    const many = new Set(months.map(m => Math.floor(m / 12))).size > 1;
    const catq = cat ? `&c=${cat}` : "", nb = S.notes.length, B = S.buddy;
    return `${topbar(t("notes_title"), { back: true })}
    <div class="page enter">
      <section class="cover"><i class="spine"></i>
        <div class="eyebrow">${esc(cat ? (t("cats")[cat] || "") : tx("Mon carnet", "My notebook"))}</div>
        <h2>${esc(nb ? tx(`${nb} note${nb > 1 ? "s" : ""} écrite${nb > 1 ? "s" : ""}`, `${nb} note${nb > 1 ? "s" : ""} written`) : tx("Votre carnet vous attend", "Your notebook is ready"))}</h2>
        <p>${esc(tx("Vos lectures arrivent ici toutes seules. Écrivez aussi librement, quand vous voulez.", "Your readings arrive here by themselves. Write freely too, whenever you like."))}</p>
        <a class="btn sun block" href="#/note/new">${icon("pen", "sm")} ${esc(tx("Écrire une note", "Write a note"))}</a>
      </section>
      <button class="buddy" data-act="buddy"><span class="badge-ico terra">${icon("users", "sm")}</span><span class="t"><b>${esc(B ? tx(`J'échange avec ${B.name}`, `I share with ${B.name}`) : tx("Échanger mes notes avec quelqu'un", "Share my notes with someone"))}</b>
        <span>${esc(B ? tx("Ouvrez une note, puis « Envoyer ».", "Open a note, then “Send”.") : tx("Choisissez un ami ou un partenaire de prière.", "Choose a friend or prayer partner."))}</span></span>${icon(B ? "pen" : "right", "sm chev")}</button>
      ${cat ? `<a class="btn sm ghost" style="margin-top:14px" href="#/journal">${icon("x", "xs")} ${esc(tx("Voir toutes mes notes", "See all my notes"))}</a>` : ""}
      ${months.length > 1 ? `<div class="chips" id="nmonths" style="margin-top:16px">${months.map(m => `<button class="chip${m === sel ? " on" : ""}" data-go="#/journal?m=${m}${catq}">${esc(mon(m % 12))}${many ? " " + Math.floor(m / 12) : ""}</button>`).join("")}</div>` : ""}
      <div class="swipe-zone" id="swipe-zone">
      ${sel != null ? `<div class="month-head"><h2>${esc(head)}</h2><span class="small muted">${yr}</span></div>` : ""}
      ${weeks.length ? weeks.map(g => `<section class="nweek"><h3>${esc(tx("Semaine", "Week"))} ${g.w.i + 1}<small>${esc(g.w.a === g.w.z ? tx(`le ${g.w.a} ${low}`, `${name} ${g.w.a}`) : tx(`du ${g.w.a} au ${g.w.z} ${low}`, `${name} ${g.w.a}–${g.w.z}`))}</small></h3>${g.x.map(page).join("")}</section>`).join("")
        : `<div class="empty"><div class="badge-ico terra">${icon("pen", "lg")}</div><b>${esc(tx("Aucune note ce mois-ci", "No notes this month"))}</b><p>${esc(tx("Terminez une lecture ou écrivez une note : elle se rangera ici.", "Finish a reading or write a note: it will be filed here."))}</p></div>`}
      </div>
    </div>`;
  };
  V.journal.mount = () => {
    const r = $("#nmonths"), on = r && $(".on", r); if (on) r.scrollLeft = on.offsetLeft - (r.clientWidth - on.offsetWidth) / 2;
    /* Une lecture d'un autre plan s'ouvre dans ce plan-là */
    $$(".leaf.todo").forEach(a => { if (a.dataset.plan !== S.plan) a.addEventListener("click", () => { S.plan = a.dataset.plan; save(); }); });
  };

  /* ───────── Une page du carnet ───────── */
  V.note = (id, q) => {
    const P = new URLSearchParams(q || ""), fresh = id === "new";
    let dr = null; if (fresh) { try { dr = JSON.parse(localStorage.getItem(DRAFT) || "null"); } catch (e) {} }
    const n = fresh ? Object.assign({ id: "", title: "", text: "", cenacle: "", ref: "", cat: "meditation", created: Date.now() }, dr || {}, P.get("ref") ? { ref: P.get("ref") } : {}, P.get("cat") ? { cat: P.get("cat") } : {}) : S.notes.find(x => x.id === id);
    if (!n) return V.notfound();
    const d = dateOf(n), w = weekOf(d), p = n.dayKey && n.dayKey.match(/^(\w+):(\d+)-(\d+)$/);
    const bar = topbar(fresh ? t("new_note") : tx("Ma note", "My note"), { back: true, right: fresh ? "" : `<button class="iconbtn" data-act="del-note" data-id="${esc(n.id)}" aria-label="${esc(t("delete"))}">${icon("trash")}</button>` }).replace('data-act="back"', 'data-go="#/journal"');
    return `${bar}
    <div class="page">
      <form data-form="note" data-id="${esc(n.id)}" id="note-form">
        <section class="paper">
          <div class="pd">${esc(fmtDate(d, { weekday: "long", day: "numeric", month: "long", year: "numeric" }))} · ${esc(tx("semaine", "week"))} ${w.i + 1}</div>
          <input class="pt" name="title" value="${esc(n.title || "")}" placeholder="${esc(tx("Titre (facultatif)", "Title (optional)"))}" aria-label="${esc(t("title"))}">
          <textarea class="px" name="text" aria-label="${esc(t("text"))}" placeholder="${esc(tx("Écrivez librement…", "Write freely…"))}">${esc(body(n))}</textarea>
        </section>
        ${p && p[1] === S.plan ? `<a class="btn sm ghost" style="margin-top:12px" href="#/read/${+p[2]}/${+p[3]}">${icon("bookopen", "xs")} ${esc(tx("Relire le passage", "Read the passage again"))}</a>` : ""}
        <div class="n2">
          <label class="field"><span>${esc(t("category"))}</span><select class="select" name="cat">${Object.entries(t("cats")).map(([k, v]) => `<option value="${k}"${n.cat === k ? " selected" : ""}>${esc(v)}</option>`).join("")}</select></label>
          <label class="field"><span>${esc(t("linked_verse"))}</span><input class="input" name="ref" value="${esc(n.ref || "")}" placeholder="${en() ? "John 3:16" : "Jean 3:16"}"></label>
        </div>
        <label class="field"><span>${esc(t("cenacle_title"))} · ${esc(t("cenacle_sub").toLowerCase())}</span><textarea class="textarea" name="cenacle" style="min-height:84px" placeholder="${esc(t("cenacle_ph"))}">${esc(n.cenacle || "")}</textarea></label>
        <button class="btn block" style="margin-top:18px">${icon("check", "sm")} ${esc(t("save"))}</button>
      </form>
      <button class="btn block soft" style="margin-top:10px" data-act="send-note">${icon("whatsapp", "sm")} ${esc(sendLabel())}</button>
    </div>`;
  };
  V.note.mount = () => {
    const f = $("#note-form"), x = f && f.elements.text; if (!f) return;
    const grow = () => { x.style.height = "auto"; x.style.height = x.scrollHeight + "px"; };
    grow(); f.addEventListener("input", () => {
      grow();
      /* Brouillon : quitter la page sans enregistrer ne fait pas perdre le texte */
      if (!f.dataset.id) { const v = formData(f); if (v.text.trim() || v.title || v.cenacle.trim()) localStorage.setItem(DRAFT, JSON.stringify(v)); else localStorage.removeItem(DRAFT); }
    });
  };
  const formData = f => { const e = f.elements; return { title: e.title.value.trim(), text: e.text.value, cenacle: e.cenacle.value, ref: e.ref.value.trim(), cat: e.cat.value }; };

  /* ───────── Échange avec une personne choisie (WhatsApp) ───────── */
  const sendLabel = () => S.buddy ? tx(`Envoyer à ${S.buddy.name}`, `Send to ${S.buddy.name}`) : tx("Envoyer à quelqu'un", "Send to someone");
  window.sendLabel = sendLabel;
  /* 0991234567, +243 99…, 00243… → 243991234567 ; vide si le numéro est incomplet */
  const phone = s => { let d = String(s).replace(/[^\d+]/g, "").replace(/^\+/, "").replace(/^00/, ""); if (/^0\d{9}$/.test(d)) d = "243" + d.slice(1); else if (/^[89]\d{8}$/.test(d)) d = "243" + d; return /^[1-9]\d{8,14}$/.test(d) ? d : ""; };

  window.Carnet = {
    phone,
    /* Enregistre la note du formulaire ; renvoie faux s'il n'y a rien d'écrit */
    save(f, quiet) {
      const v = formData(f), id = f.dataset.id;
      if (!v.text.trim() && !v.cenacle.trim() && !v.title) { toast(tx("Écrivez d'abord quelque chose", "Write something first")); f.elements.text.focus(); return false; }
      let n = id ? S.notes.find(x => x.id === id) : null;
      if (!n) { n = { id: "n" + Date.now(), created: Date.now() }; S.notes.unshift(n); localStorage.removeItem(DRAFT); f.dataset.id = n.id; }
      Object.assign(n, v, { lampe: {}, updated: Date.now() }); save();
      const d = dateOf(n);
      if (!quiet) toast(tx(`Rangée dans ${mon(d.getMonth()).toLowerCase()}, semaine ${weekOf(d).i + 1}`, `Filed in ${mon(d.getMonth())}, week ${weekOf(d).i + 1}`));
      return n;
    },
    where(n) { const d = dateOf(n); return `#/journal?m=${d.getFullYear() * 12 + d.getMonth()}`; },
    /* Choisir la personne */
    choose(then) {
      const B = S.buddy || { name: "", phone: "" };
      const box = sheet(`<h3>${esc(tx("Avec qui échanger mes notes ?", "Who will I share my notes with?"))}</h3>
        <p class="small muted" style="margin-top:4px">${esc(tx("Son nom et son numéro restent sur votre téléphone. Rien n'est envoyé sans vous.", "Their name and number stay on your phone. Nothing is sent without you."))}</p>
        <label class="field"><span>${esc(tx("Son prénom", "Their name"))}</span><input class="input" id="bd-n" autocomplete="off" value="${esc(B.name)}"></label>
        <label class="field"><span>${esc(tx("Son numéro WhatsApp", "Their WhatsApp number"))}</span><input class="input" id="bd-p" type="tel" inputmode="tel" autocomplete="off" placeholder="+243 99 000 00 00" value="${esc(B.phone ? "+" + B.phone : "")}"></label>
        <p class="small" id="bd-e" role="alert" style="color:var(--terra);margin-top:8px" hidden></p>
        <button class="btn block" style="margin-top:14px" id="bd-ok">${icon("check", "sm")} ${esc(t("save"))}</button>
        ${S.buddy ? `<button class="btn ghost block sm" style="margin-top:8px" id="bd-x">${esc(tx("Ne plus échanger avec cette personne", "Stop sharing with this person"))}</button>` : ""}`);
      $("#bd-ok", box).onclick = () => {
        const name = $("#bd-n", box).value.trim(), p = phone($("#bd-p", box).value), e = $("#bd-e", box);
        if (!name || !p) { e.hidden = false; e.textContent = !name ? tx("Écrivez son prénom.", "Enter their name.") : tx("Ce numéro semble incomplet. Exemple : +243 99 000 00 00", "This number looks incomplete. Example: +243 99 000 00 00"); return; }
        S.buddy = { name, phone: p }; save(); closeSheet(); if (then) then(); else rerender();
      };
      const x = $("#bd-x", box); if (x) x.onclick = () => { delete S.buddy; save(); closeSheet(); rerender(); };
    },
    /* Relire le message avant l'envoi : on peut enlever ce qui est trop personnel */
    send(n) {
      const txt = (body(n) || n.cenacle || "").trim();
      if (!txt) return toast(tx("Écrivez d'abord votre note", "Write your note first"));
      if (!S.buddy) return Carnet.choose(() => Carnet.send(n));
      const head = [noteTitle(n), n.ref && !noteTitle(n).includes(n.ref) ? n.ref : ""].filter(Boolean).join(" · ");
      const msg = `📖 ${head}\n\n${head.startsWith(txt.slice(0, 60)) && txt.length <= 60 ? "" : txt + "\n\n"}${tx("Et toi, qu'est-ce que ce passage te dit ?", "And you, what does this passage say to you?")}${S.name ? `\n— ${S.name}` : ""}`;
      const box = sheet(`<h3>${esc(sendLabel())}</h3><p class="small muted" style="margin-top:4px">${esc(tx("Relisez et changez ce que vous voulez avant d'envoyer.", "Read it over and change anything before sending."))}</p>
        <textarea class="textarea" id="sd-t" style="margin-top:12px;min-height:200px">${esc(msg)}</textarea>
        <button class="btn block" style="margin-top:12px" id="sd-ok">${icon("whatsapp", "sm")} ${esc(tx("Ouvrir WhatsApp", "Open WhatsApp"))}</button>
        <button class="btn ghost block sm" style="margin-top:8px" id="sd-c">${esc(tx("Choisir une autre personne", "Choose someone else"))}</button>`);
      $("#sd-ok", box).onclick = () => { window.open(`https://wa.me/${S.buddy.phone}?text=${encodeURIComponent($("#sd-t", box).value.trim())}`, "_blank", "noopener"); closeSheet(); };
      $("#sd-c", box).onclick = () => Carnet.choose(() => Carnet.send(n));
    }
  };
})();
