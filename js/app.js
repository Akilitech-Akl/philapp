/* ══════════ Philapp — coquille, routeur, interactions ══════════ */
(function () {
  const app = document.getElementById("app");
  const NAV = [["today", "#/", "home"], ["bible", "#/bible", "book"], ["plan", "#/plan", "plan"], ["journal", "#/journal", "journal"], ["media", "#/media", "media"], ["church", "#/church", "church"]];
  const TABS = ["today", "bible", "plan", "media", "church"];

  const ROUTES = [
    [/^$|^today$/, "today", () => VIEWS.today(), () => VIEWS.today.mount()],
    [/^read\/(\d+)\/(\d+)$/, "today", m => VIEWS.read(m[1], m[2]), m => VIEWS.read.mount(m[1], m[2])],
    [/^bible$/, "bible", () => VIEWS.bible()],
    [/^bible\/(\d+)\/(\d+)$/, "bible", (m, q) => VIEWS.chapter(m[1], m[2], q), (m, q) => VIEWS.chapter.mount(m[1], m[2], q)],
    [/^search$/, "bible", (m, q) => VIEWS.search(q), (m, q) => VIEWS.search.mount(q)],
    [/^favorites$/, "bible", () => VIEWS.favorites(), () => VIEWS.favorites.mount()],
    [/^plan$/, "plan", (m, q) => VIEWS.plan(q), () => VIEWS.plan.mount()],
    [/^book\/(\d+)$/, "plan", m => VIEWS.book(m[1])],
    [/^journal$/, "journal", (m, q) => VIEWS.journal(q)],
    [/^note\/([\w-]+)$/, "journal", (m, q) => VIEWS.note(m[1], q)],
    [/^media$/, "media", (m, q) => VIEWS.media(q)],
    [/^church$/, "church", () => VIEWS.church()],
    [/^settings$/, "settings", () => VIEWS.settings()],
    [/^versions$/, "settings", () => VIEWS.versions(), () => VIEWS.versions.mount()],
    [/^alarm-settings$/, "settings", () => VIEWS.alarmSettings()],
    [/^alarm$/, "today", () => { setTimeout(() => Alarm.ring(true), 50); return VIEWS.today(); }, () => VIEWS.today.mount()],
    [/^onboarding$/, null, (m, q) => VIEWS.onboarding(q)]
  ];

  function shell(active, body) {
    const tabs = NAV.filter(n => TABS.includes(n[0]));
    return `<div class="shell">
      <nav class="rail" aria-label="Navigation">
        <a class="brand" href="#/" style="padding-left:10px"><img src="icons/logo.svg" alt=""><span>${wordmark("sm")}<small>${esc(CHURCH.short)}</small></span></a>
        ${NAV.map(([k, h, ic]) => `<a href="${h}" class="${active === k ? "on" : ""}">${icon(ic)}${esc(t(k))}</a>`).join("")}
        <a href="#/settings" class="${active === "settings" ? "on" : ""}">${icon("settings")}${esc(t("settings"))}</a>
        <span class="grow"></span>
        <a class="live" href="#/media" style="background:var(--navy);color:#fff"><span class="live-dot"></span>${esc(t("live"))}</a>
      </nav>
      <main class="main" id="view">${body}</main>
      <nav class="tabbar" aria-label="Navigation">
        ${tabs.map(([k, h, ic]) => `<a class="tab${active === k || (k === "church" && active === "settings") || (k === "today" && active === "journal") ? " on" : ""}" href="${h}">${icon(ic)}<span>${esc(t(k))}</span></a>`).join("")}
      </nav>
    </div>`;
  }

  let lastPath = null;
  function route() {
    Speech.stop();
    closeSheet(); closeSelbar();
    const raw = location.hash.replace(/^#\/?/, "");
    const [path, q] = raw.split("?");
    if (!S.onboarded && path !== "onboarding") { location.replace("#/onboarding"); return; }
    for (const [re, tab, view, mount] of ROUTES) {
      const m = path.match(re);
      if (!m) continue;
      const html = view(m, q);
      if (tab === null) app.innerHTML = html; else app.innerHTML = shell(tab, html);
      if (path !== lastPath) window.scrollTo(0, 0);
      lastPath = path;
      mount && mount(m, q);
      const h = document.querySelector(".topbar h1, .hello h1");
      document.title = "Philapp" + (h && path ? " · " + h.textContent : "");
      return;
    }
    app.innerHTML = shell(null, VIEWS.notfound());
  }
  window.rerender = route;

  /* ───────── Sélection de versets ───────── */
  let sel = []; // [{b,c,v,el}]
  function closeSelbar() { sel.forEach(s => s.el.classList.remove("sel")); sel = []; const b = document.getElementById("selbar"); b && b.remove(); }
  function selKeys() { return sel.map(s => `${s.b}:${s.c}:${s.v}`); }
  function selText() {
    const ordered = [...sel].sort((a, b) => a.b - b.b || a.c - b.c || a.v - b.v);
    const f = ordered[0], l = ordered[ordered.length - 1];
    const ref = `${bookName(f.b)} ${f.c}:${f.v}${l.v !== f.v || l.c !== f.c ? "-" + (l.c !== f.c ? l.c + ":" : "") + l.v : ""}`;
    return { txt: cleanSel(ordered), ref };
  }
  function cleanSel(ordered) {
    return ordered.map(s => { const c = s.el.cloneNode(true); c.querySelectorAll("sup,.s,.fav").forEach(n => n.remove()); return c.textContent.trim(); }).join(" ");
  }
  function showSelbar() {
    let bar = document.getElementById("selbar");
    if (!sel.length) { bar && bar.remove(); return; }
    if (!bar) { bar = document.createElement("div"); bar.id = "selbar"; bar.className = "sheet"; bar.style.boxShadow = "0 -10px 40px rgba(0,0,0,.15)"; document.body.appendChild(bar); }
    const { ref } = selText();
    const allFav = selKeys().every(k => S.fav[k]);
    bar.innerHTML = `<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px"><h3>${esc(ref)}</h3><button class="iconbtn" data-act="sel-close" aria-label="${esc(t("cancel"))}">${icon("x")}</button></div>
      <div class="swatches">${["gold", "blue", "green", "rose"].map(c => `<button data-act="hl" data-c="${c}" style="background:var(--hl-${c})" aria-label="${c}"></button>`).join("")}
        <button data-act="hl" data-c="" style="display:grid;place-items:center;background:var(--surface)" aria-label="${esc(t("clear"))}">${icon("x", "xs")}</button></div>
      <div class="actgrid">
        <button data-act="sel-fav" style="${allFav ? "color:var(--gold-ink)" : ""}">${icon("star")}${esc(t("favorite"))}</button>
        <button data-act="sel-copy">${icon("copy")}${esc(t("copy"))}</button>
        <button data-act="sel-share">${icon("share")}${esc(t("share"))}</button>
        <button data-act="sel-note">${icon("pen")}${esc(t("note"))}</button>
      </div>`;
  }

  /* ───────── Lecture audio d'un conteneur ───────── */
  function listenIn(root, btn) {
    if (Speech.on) { Speech.stop(); return; }
    const vs = $$(".text .v", root);
    if (!vs.length) return;
    const items = vs.map((el, i) => { const c = el.cloneNode(true); c.querySelectorAll("sup,.s,.fav").forEach(n => n.remove()); return { id: i, text: c.textContent.trim() }; });
    btn && (btn.innerHTML = icon("pause"), btn.classList.add("on"));
    Speech.speak(items, {
      onVerse: id => { vs.forEach(v => v.classList.remove("speaking")); if (id != null && vs[id]) { vs[id].classList.add("speaking"); vs[id].scrollIntoView({ block: "center", behavior: "smooth" }); } },
      onEnd: () => { vs.forEach(v => v.classList.remove("speaking")); const b = document.getElementById("listen-btn"); b && (b.innerHTML = icon("speaker"), b.classList.remove("on")); }
    });
  }

  /* ───────── Lecteur média ───────── */
  let audio;
  function playMedia(x) {
    if (x.yt) {
      sheet(`<h3 style="margin-bottom:12px">${esc(x.title)}</h3>
        <div class="player"><iframe src="https://www.youtube-nocookie.com/embed/${x.yt}?autoplay=1&rel=0" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen title="${esc(x.title)}"></iframe></div>
        <p class="small muted" style="margin-top:10px">${esc(x.speaker || "")}${x.date ? " · " + esc(new Date(x.date).toLocaleDateString(S.lang === "en" ? "en-GB" : "fr-FR", { day: "numeric", month: "long", year: "numeric" })) : ""}</p>
        <div style="display:flex;gap:8px;margin-top:14px"><a class="btn ghost block" href="https://www.youtube.com/watch?v=${x.yt}" target="_blank" rel="noopener">${icon("youtube", "sm")} ${esc(t("on_youtube"))}</a>
        <button class="btn soft block" data-act="share-media" data-u="https://www.youtube.com/watch?v=${x.yt}" data-t="${esc(x.title)}">${icon("share", "sm")} ${esc(t("share"))}</button></div>`);
      return;
    }
    if (x.audio) {
      if (!audio) audio = new Audio();
      audio.src = x.audio; audio.play().catch(() => {});
      let bar = document.querySelector(".audio-bar");
      if (!bar) { bar = document.createElement("div"); bar.className = "audio-bar"; document.body.appendChild(bar); }
      bar.innerHTML = `<div class="t"><b>${esc(x.title)}</b><span>${esc(x.speaker || "")}</span><div class="seek"><i></i></div></div>
        <button class="iconbtn" data-act="au-back" aria-label="-15 s">${icon("back15", "sm")}</button>
        <button class="iconbtn" data-act="au-toggle" aria-label="Lecture">${icon("pause")}</button>
        <button class="iconbtn" data-act="au-fwd" aria-label="+15 s">${icon("fwd15", "sm")}</button>
        <button class="iconbtn" data-act="au-dl" data-u="${esc(x.audio)}" aria-label="${esc(t("download"))}">${icon("download", "sm")}</button>
        <button class="iconbtn" data-act="au-close" aria-label="${esc(t("stop"))}">${icon("x", "sm")}</button>`;
      audio.ontimeupdate = () => { const i = bar.querySelector(".seek i"); if (i && audio.duration) i.style.width = (audio.currentTime / audio.duration * 100) + "%"; };
      audio.onplay = audio.onpause = () => { const b = bar.querySelector('[data-act="au-toggle"]'); if (b) b.innerHTML = icon(audio.paused ? "play" : "pause"); };
    }
  }

  /* ───────── Actions ───────── */
  const A = {
    back: () => history.length > 1 ? history.back() : (location.hash = "#/"),
    "vod-listen": (el) => {
      const txt = $("#vod-text")?.dataset.text; if (!txt) return;
      if (Speech.on) { Speech.stop(); return; }
      const { m, d } = todayMD();
      el.classList.add("on");
      Speech.speak([{ id: 0, text: refLabel(verseOfDay(m, d), versionById(S.version).lang) + ". " + txt }], { onEnd: () => el.classList.remove("on") });
    },
    "vod-fav": (el) => {
      const { m, d } = todayMD(); const r = verseOfDay(m, d);
      for (let v = r.v1; v <= (r.v2 || r.v1); v++) { const k = `${r.b}:${r.c}:${v}`; if (S.fav[k]) delete S.fav[k]; else S.fav[k] = Date.now(); }
      save(); el.classList.toggle("on"); toast(el.classList.contains("on") ? "★ " + t("favorite") : t("clear"));
    },
    "vod-share": () => { const { m, d } = todayMD(); const txt = $("#vod-text")?.dataset.text || ""; shareText(`« ${txt} »\n— ${refLabel(verseOfDay(m, d))} (${versionById(S.version).short})\n\n${t("verse_of_day")} · Philapp, ${CHURCH.short}`); },
    "mark-done": (el) => { S.done[doneKey(+el.dataset.m, +el.dataset.d)] = Date.now(); save(); $("#done-zone").innerHTML = doneHtml(true, el.dataset.m, el.dataset.d); toast(t("marked_done")); },
    undone: (el) => { delete S.done[doneKey(+el.dataset.m, +el.dataset.d)]; save(); $("#done-zone").innerHTML = doneHtml(false, el.dataset.m, el.dataset.d); },
    "toggle-done": (el) => { const k = doneKey(+el.dataset.m, +el.dataset.d); if (S.done[k]) delete S.done[k]; else S.done[k] = Date.now(); save(); el.classList.toggle("on", !!S.done[k]); },
    "set-plan": (el) => { S.plan = el.dataset.v; save(); route(); },
    "pick-book": (el) => {
      const b = +el.dataset.b;
      sheet(`<h3>${esc(bookName(b))}</h3><p class="small muted" style="margin-bottom:14px">${esc(t("choose_chapter"))}</p>
        <div class="chapgrid">${Array.from({ length: BOOKS[b - 1][4] }, (_, i) => `<button data-go="#/bible/${b}/${i + 1}">${i + 1}</button>`).join("")}</div>
        ${GUIDE.cards.fr[b] ? `<a class="btn soft block" style="margin-top:14px" href="#/book/${b}">${icon("info", "sm")} ${esc(t("open_card"))}</a>` : ""}`);
    },
    "pick-version": () => {
      Bible.downloaded().then(meta => {
        sheet(`<h3 style="margin-bottom:10px">${esc(t("version"))}</h3>${["fr", "en", "sw"].map(lg => `
          <div class="eyebrow" style="margin:14px 2px 6px">${lg === "fr" ? "Français" : lg === "en" ? "English" : "Kiswahili"}</div>
          <div class="list">${VERSIONS.filter(v => v.lang === lg).map(v => `<button class="row" data-act="set-version" data-v="${v.id}" data-close="1">
            <div class="t"><b>${esc(v.name)}</b><span>${esc(v.short)}${meta[v.id] ? " · " + esc(t("downloaded")) : ""}</span></div>${S.version === v.id ? `<span style="color:var(--blue)">${icon("check")}</span>` : ""}</button>`).join("")}</div>`).join("")}
          <a class="btn ghost block" style="margin-top:14px" href="#/versions">${icon("download", "sm")} ${esc(t("versions"))}</a>`);
      });
    },
    "set-version": (el) => { S.version = el.dataset.v; save(); closeSheet(); route(); },
    "dl-version": async (el) => {
      const id = el.dataset.v; const row = el.closest(".row"); const st = $(".dl-state", row);
      el.disabled = true;
      try {
        await Bible.download(id, p => { st.textContent = ` · ${t("downloading")} ${Math.round(p * 100)} %`; });
        toast(versionById(id).name + " · " + t("downloaded"));
        VIEWS.versions.mount();
      } catch (e) { st.textContent = " · " + t("offline_err").split(".")[0]; }
      el.disabled = false;
    },
    "rm-version": async (el) => { await Bible.remove(el.dataset.v); route(); },
    "listen-reading": (el) => listenIn($("#reader"), el),
    "listen-chapter": (el) => listenIn($(".reader"), el),
    "text-size": () => {
      sheet(`<h3>${esc(t("text_size"))}</h3><div style="display:flex;align-items:center;gap:14px;margin:18px 0">
        <span style="font-family:var(--serif);font-size:15px">A</span><input type="range" min="15" max="26" value="${S.size}" data-act="size" style="flex:1;accent-color:var(--blue)"><span style="font-family:var(--serif);font-size:26px">A</span></div>
        <label class="field"><span>${esc(t("reading_speed"))}</span><input type="range" min="0.6" max="1.4" step="0.1" value="${S.rate}" data-act="rate" style="width:100%;accent-color:var(--blue)"></label>`);
    },
    "nav-chapter": (el) => {
      const [, , b0, c0] = location.hash.match(/(bible)\/(\d+)\/(\d+)/) || []; let b = +b0, c = +c0 + (+el.dataset.dir);
      if (c < 1) { b--; c = BOOKS[b - 1][4]; } else if (c > BOOKS[b - 1][4]) { b++; c = 1; }
      location.hash = `#/bible/${b}/${c}`;
    },
    retry: () => route(),
    "goto-notes": () => { const f = $("#lampe-form"); f.scrollIntoView({ behavior: "smooth", block: "start" }); setTimeout(() => $("textarea", f).focus({ preventScroll: true }), 500); },
    "sel-close": () => closeSelbar(),
    hl: (el) => { selKeys().forEach(k => { if (el.dataset.c) S.hl[k] = el.dataset.c; else delete S.hl[k]; }); save();
      sel.forEach(s => { s.el.className = "v" + (el.dataset.c ? " hl-" + el.dataset.c : ""); }); closeSelbar(); },
    "sel-fav": () => { const keys = selKeys(); const all = keys.every(k => S.fav[k]); keys.forEach(k => { if (all) delete S.fav[k]; else S.fav[k] = Date.now(); }); save();
      sel.forEach(s => { const f = s.el.querySelector(".fav"); if (all && f) f.remove(); if (!all && !f) s.el.querySelector("sup").insertAdjacentHTML("afterend", '<span class="fav"></span>'); }); closeSelbar(); toast("★ " + t("favorite")); },
    "sel-copy": () => { const { txt, ref } = selText(); copyText(`« ${txt} » — ${ref} (${versionById(S.version).short})`); closeSelbar(); },
    "sel-share": () => { const { txt, ref } = selText(); shareText(`« ${txt} »\n— ${ref} (${versionById(S.version).short})`); closeSelbar(); },
    "sel-note": () => { const { ref } = selText(); closeSelbar(); location.hash = `#/note/new?ref=${encodeURIComponent(ref)}`; },
    "del-note": (el) => { if (!confirm(t("confirm_delete"))) return; S.notes = S.notes.filter(n => n.id !== el.dataset.id); save(); location.hash = "#/journal"; },
    "play-media": (el) => playMedia(CHURCH.media[+el.dataset.i]),
    "share-media": (el) => shareText(`${el.dataset.t}\n${el.dataset.u}`),
    "load-live": () => { const p = $("#live-player"); p.innerHTML = `<iframe src="${p.dataset.src}&autoplay=1" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen title="YouTube"></iframe>`; },
    "au-toggle": () => audio && (audio.paused ? audio.play() : audio.pause()),
    "au-back": () => audio && (audio.currentTime = Math.max(0, audio.currentTime - 15)),
    "au-fwd": () => audio && (audio.currentTime += 15),
    "au-close": () => { audio && audio.pause(); document.querySelector(".audio-bar")?.remove(); },
    "au-dl": async (el) => { try { const c = await caches.open("philapp-audio"); await c.add(el.dataset.u); toast(t("downloaded")); } catch (e) { window.open(el.dataset.u, "_blank"); } },
    prayer: () => {
      sheet(`<h3>${esc(t("prayer_req"))}</h3><p class="small muted">${esc(t("prayer_ph"))}</p>
        <textarea class="textarea" id="prayer-txt" style="margin-top:12px;min-height:140px"></textarea>
        <button class="btn block" style="margin-top:12px" data-act="prayer-send">${icon(CHURCH.whatsapp ? "whatsapp" : "share", "sm")} ${esc(t("send"))}</button>`);
    },
    "prayer-send": () => {
      const txt = ($("#prayer-txt").value || "").trim(); if (!txt) return;
      const msg = `${t("prayer_req")} — ${S.name || ""} (${S.assembly})\n\n${txt}`;
      if (CHURCH.whatsapp) window.open(`https://wa.me/${CHURCH.whatsapp}?text=${encodeURIComponent(msg)}`, "_blank");
      else if (CHURCH.email) location.href = `mailto:${CHURCH.email}?subject=${encodeURIComponent(t("prayer_req"))}&body=${encodeURIComponent(msg)}`;
      else { copyText(msg); window.open("https://m.me/CMPLubumbashi", "_blank"); }
      closeSheet(); toast(t("prayer_sent"));
    },
    "edit-profile": () => {
      sheet(`<h3>${esc(t("profile"))}</h3><form data-form="profile">
        <label class="field"><span>${esc(t("name"))}</span><input class="input" name="name" value="${esc(S.name)}"></label>
        <label class="field"><span>${esc(t("assembly"))}</span><input class="input" name="assembly" value="${esc(S.assembly)}"></label>
        <button class="btn block" style="margin-top:16px">${esc(t("save"))}</button></form>`);
    },
    lang: (el) => { S.lang = el.dataset.v; save(); applyTheme(); route(); },
    theme: (el) => { S.theme = el.dataset.v; save(); applyTheme(); route(); },
    notif: async () => { if (!("Notification" in window)) return; await Notification.requestPermission(); route(); },
    install: async () => { const e = window.__installEvt; if (!e) return; e.prompt(); await e.userChoice; window.__installEvt = null; route(); },
    "share-app": () => shareText(`Philapp — ${CHURCH.name}, ${CHURCH.city}\n${location.origin + location.pathname}`),
    export: () => { download(`philapp-sauvegarde-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(S, null, 1), "application/json"); toast(t("backup_done")); },
    "alarm-day": (el) => { const d = +el.dataset.d; const a = S.alarm; a.days = a.days.includes(d) ? a.days.filter(x => x !== d) : [...a.days, d]; save(); el.classList.toggle("on"); },
    "alarm-test": () => Alarm.ring(true),
    "alarm-ics": () => Alarm.ics(),
    "onb-plan": (el) => { S.plan = el.dataset.v; if (el.dataset.v === "en" && S.version === "FRLSG" && S.lang === "en") S.version = "KJV"; save(); route(); },
    "onb-profile": () => { const f = document.querySelector('[data-form="onb-profile"]'); S.name = f.name.value.trim(); S.assembly = f.assembly.value.trim() || S.assembly; save(); location.hash = "#/onboarding?s=2"; },
    "onb-finish": async (el) => {
      if (el.dataset.alarm) { S.alarm.on = true; if ("Notification" in window && Notification.permission === "default") { try { await Notification.requestPermission(); } catch (e) {} } }
      S.onboarded = true; save(); location.hash = "#/";
    }
  };
  function doneHtml(done, m, d) {
    return done
      ? `<div class="done-banner" style="margin-top:8px">${icon("check")} ${esc(t("done_today"))}<span style="flex:1"></span><button class="btn sm ghost" data-act="undone" data-m="${m}" data-d="${d}">${icon("x", "xs")}</button></div>`
      : `<button class="btn block gold" style="height:52px;margin-top:8px" data-act="mark-done" data-m="${m}" data-d="${d}">${icon("check", "sm")} ${esc(t("mark_done"))}</button>`;
  }

  document.addEventListener("click", ev => {
    const s = ev.target.closest(".s[data-s]");
    if (s) {
      ev.stopPropagation();
      const b = +s.closest(".text").dataset.b;
      const box = sheet(`<h3>${esc(t("strong"))} · ${b < 40 ? "H" : "G"}${s.dataset.s}</h3><div class="strong-def" id="strong-def"><div class="skeleton"></div><div class="skeleton"></div></div>`);
      Bible.strong(s.dataset.s, b).then(r => { const d = $("#strong-def", box); if (d) d.innerHTML = sanitize(r.html) || "—"; }).catch(() => { const d = $("#strong-def", box); if (d) d.textContent = t("offline_err"); });
      return;
    }
    const v = ev.target.closest(".text .v");
    if (v && !ev.target.closest("a")) {
      const tx = v.closest(".text"); const b = +tx.dataset.b, c = +tx.dataset.c, n = +v.dataset.v;
      const i = sel.findIndex(x => x.el === v);
      if (i >= 0) { v.classList.remove("sel"); sel.splice(i, 1); } else { v.classList.add("sel"); sel.push({ b, c, v: n, el: v }); }
      showSelbar(); return;
    }
    const go = ev.target.closest("[data-go]");
    if (go) { closeSheet(); location.hash = go.dataset.go; return; }
    const a = ev.target.closest("[data-act]");
    if (a && A[a.dataset.act] && !(a.tagName === "INPUT" && a.type !== "button")) { ev.preventDefault(); A[a.dataset.act](a, ev); }
    if (ev.target.closest("a[href^='#']")) closeSheet();
  });

  document.addEventListener("change", ev => {
    const a = ev.target.dataset.act; const el = ev.target;
    if (a === "alarm-time") { S.alarm.time = el.value; S.alarm.lastFired = ""; save(); if (S.alarm.on) toast(t("alarm_saved", { t: el.value })); }
    if (a === "alarm-on") { S.alarm.on = el.checked; S.alarm.lastFired = new Date().toISOString().slice(0, 10) === S.alarm.lastFired ? S.alarm.lastFired : ""; save(); if (el.checked) { toast(t("alarm_saved", { t: S.alarm.time })); if ("Notification" in window && Notification.permission === "default") Notification.requestPermission(); } }
    if (a === "alarm-sound") { S.alarm.sound = el.checked; save(); }
    if (a === "alarm-voice") { S.alarm.voice = el.checked; save(); }
    if (a === "strong") { S.showStrong = el.checked; save(); }
    if (a === "onb-version") { S.version = el.value; save(); }
    if (a === "onb-time") { S.alarm.time = el.value; save(); }
    if (a === "photo" && el.files[0]) {
      const img = new Image(); const r = new FileReader();
      r.onload = () => { img.onload = () => { const cv = document.createElement("canvas"); const sz = 240; cv.width = cv.height = sz; const k = Math.max(sz / img.width, sz / img.height); const w = img.width * k, h = img.height * k; cv.getContext("2d").drawImage(img, (sz - w) / 2, (sz - h) / 2, w, h); S.photo = cv.toDataURL("image/jpeg", 0.85); save(); route(); }; img.src = r.result; };
      r.readAsDataURL(el.files[0]);
    }
    if (a === "import" && el.files[0]) {
      el.files[0].text().then(txt => { try { const d = JSON.parse(txt); Object.assign(S, d); save(); applyTheme(); route(); toast(t("restore_done")); } catch (e) { toast("Fichier invalide"); } });
    }
  });
  document.addEventListener("input", ev => {
    const a = ev.target.dataset.act;
    if (a === "size") { S.size = +ev.target.value; save(); applyTheme(); }
    if (a === "rate") { S.rate = +ev.target.value; save(); }
  });
  document.addEventListener("submit", ev => {
    const f = ev.target; const k = f.dataset.form; if (!k) return;
    ev.preventDefault();
    if (k === "search") { location.hash = "#/search?q=" + encodeURIComponent(f.q.value.trim()); }
    if (k === "profile") { S.name = f.name.value.trim(); S.assembly = f.assembly.value.trim(); save(); closeSheet(); route(); }
    if (k === "note") {
      const id = f.dataset.id; let n = id ? S.notes.find(x => x.id === id) : null;
      if (!n) { n = { id: "n" + Date.now(), created: Date.now(), lampe: {} }; S.notes.unshift(n); }
      n.title = f.title.value.trim(); n.cat = f.cat.value; n.ref = f.ref.value.trim(); n.text = f.text.value; n.updated = Date.now();
      $$("textarea[name^='s']", f).forEach(ta => n.lampe[ta.name] = ta.value);
      save(); location.hash = "#/journal";
    }
  });
  document.addEventListener("keydown", ev => { if (ev.key === "Escape") { closeSheet(); closeSelbar(); } });

  function sanitize(html) {
    const d = document.createElement("div"); d.innerHTML = html;
    d.querySelectorAll("script,style,iframe,img,a").forEach(n => n.replaceWith(document.createTextNode(n.textContent)));
    d.querySelectorAll("*").forEach(n => [...n.attributes].forEach(at => n.removeAttribute(at.name)));
    return d.innerHTML;
  }

  /* ───────── Démarrage ───────── */
  window.addEventListener("hashchange", route);
  window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); window.__installEvt = e; const r = document.getElementById("install-row"); if (r) r.hidden = false; });
  matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change", applyTheme);
  applyTheme();

  const splash = document.getElementById("splash");
  const first = !sessionStorage.getItem("philapp:splash");
  route();
  if (splash) {
    if (first) { sessionStorage.setItem("philapp:splash", "1"); setTimeout(() => { splash.classList.add("out"); setTimeout(() => splash.remove(), 600); }, 1700); }
    else splash.remove();
  }
  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    navigator.serviceWorker.register("sw.js").catch(() => {});
    navigator.serviceWorker.addEventListener("message", e => { if (e.data && e.data.url) location.hash = e.data.url; });
  }
  Alarm.check();
})();

/* Déverrouille la voix et le son dès le premier geste, pour que le réveil
   puisse lancer la lecture audio tout seul plus tard dans la session. */
(function () {
  const unlock = () => {
    try { if ("speechSynthesis" in window && !speechSynthesis.speaking) { const u = new SpeechSynthesisUtterance(" "); u.volume = 0; speechSynthesis.speak(u); } } catch (e) {}
    try { const C = window.AudioContext || window.webkitAudioContext; if (C) { const c = new C(); c.resume && c.resume(); setTimeout(() => c.close && c.close(), 300); } } catch (e) {}
  };
  document.addEventListener("pointerdown", unlock, { once: true, capture: true });
})();
