/* ══════════ Philapp v2 — coquille, routeur, interactions ══════════ */
(function () {
  const app = document.getElementById("app");
  const NAV = [["today", "#/", "home"], ["bible", "#/bible", "book"], ["plan", "#/plan", "plan"], ["media", "#/media", "media"], ["cenacle", "#/cenacle", "users"], ["church", "#/church", "church"]];

  const ROUTES = [
    [/^$|^today$/, "today", () => VIEWS.today(), () => VIEWS.today.mount()],
    [/^read\/(\d+)\/(\d+)$/, "today", m => VIEWS.read(m[1], m[2]), (m, q) => VIEWS.read.mount(m[1], m[2], q)],
    [/^bible$/, "bible", () => { const l = S.last || { b: 43, c: 1 }; setTimeout(() => nav(`#/bible/${l.b}/${l.c}`, { replace: 1 })); return ""; }],
    [/^bible\/(\d+)\/(\d+)$/, "bible", (m, q) => VIEWS.chapter(m[1], m[2], q), (m, q) => VIEWS.chapter.mount(m[1], m[2], q)],
    [/^search$/, "bible", (m, q) => VIEWS.search(q), (m, q) => VIEWS.search.mount(q)],
    [/^favorites$/, "bible", () => VIEWS.favorites(), () => VIEWS.favorites.mount()],
    [/^plan$/, "plan", (m, q) => VIEWS.plan(q), (m, q) => VIEWS.plan.mount(q)],
    [/^book\/(\d+)$/, "plan", m => VIEWS.book(m[1])],
    [/^journal$/, "today", (m, q) => VIEWS.journal(q)],
    [/^note\/([\w-]+)$/, "today", (m, q) => VIEWS.note(m[1], q)],
    [/^media$/, "media", (m, q) => VIEWS.media(q), (m, q) => VIEWS.media.mount(q)],
    [/^cenacle$/, "cenacle", () => VIEWS.cenacle(), () => VIEWS.cenacle.mount && VIEWS.cenacle.mount()],
    [/^church$/, "church", () => VIEWS.church(), () => VIEWS.church.mount()],
    [/^settings$/, "church", () => VIEWS.settings(), () => VIEWS.settings.mount()],
    [/^versions$/, "church", () => VIEWS.versions(), () => VIEWS.versions.mount()],
    [/^alarm-settings$/, "today", () => VIEWS.alarmSettings()],
    [/^alarm$/, "today", () => { setTimeout(() => Alarm.ring(true), 50); return VIEWS.today(); }, () => VIEWS.today.mount()],
    [/^help$/, "church", () => VIEWS.help()],
    [/^onboarding$/, null, (m, q) => VIEWS.onboarding(q)]
  ];

  function shell(active, body) {
    const i = Math.max(0, NAV.findIndex(n => n[0] === active));
    return `<div class="shell">
      <nav class="rail" aria-label="Navigation">
        <a class="brand" href="#/">${wordmark("sm")}<small>${esc(CHURCH.short)}</small></a>
        ${NAV.map(([k, h, ic]) => `<a href="${h}" class="nav ${active === k ? "on" : ""}">${icon(ic)}${esc(t(k))}</a>`).join("")}
        <span class="grow"></span>
        <a href="#/journal" class="nav">${icon("pen")}${esc(t("notes_title"))}</a>
        <a href="#/settings" class="nav">${icon("settings")}${esc(t("settings"))}</a>
      </nav>
      <main class="main" id="view">${body}</main>
      <nav class="tabbar" aria-label="Navigation"><span class="ind" id="tab-ind" style="transform:translateX(${(window.__lastTab ?? i) * 100}%)"></span>
        ${NAV.map(([k, h, ic]) => `<a class="tab${active === k ? " on" : ""}" href="${h}">${icon(ic)}<span>${esc(t(k))}</span></a>`).join("")}
      </nav>
    </div>`;
  }

  /* ───────── Historique « comme une vraie app » ─────────
     L'historique ne contient jamais plus de 2 pages : l'Accueil, puis la page en cours.
     Retour → Accueil ; retour depuis l'Accueil → on quitte l'application. */
  const norm = h => { h = String(h || "").replace(/^#?\/?/, ""); return "#/" + h; };
  const isHome = h => /^#\/?(\?.*)?$/.test(h || "#/");
  const above = () => !!(history.state && history.state.ph);
  function nav(h, opt) {
    h = norm(h);
    if (h === norm(location.hash)) return route();
    if (isHome(h)) { if (above()) history.back(); else { history.replaceState(null, "", h); route(); } return; }
    if (!above() && isHome(location.hash) && !(opt && opt.replace)) history.pushState({ ph: 1 }, "", h);
    else history.replaceState(above() ? { ph: 1 } : null, "", h);
    route();
  }
  window.nav = nav;
  /* Image de secours (remplace les « onerror » en ligne, interdits par la politique de sécurité) */
  document.addEventListener("error", e => { const i = e.target; if (i && i.tagName === "IMG" && i.dataset.fb) { const f = i.dataset.fb; delete i.dataset.fb; i.src = f; } }, true);
  /* Liens internes (#/…) : passent par nav() */
  document.addEventListener("click", ev => {
    if (ev.defaultPrevented || ev.button || ev.metaKey || ev.ctrlKey || ev.shiftKey) return;
    const a = ev.target.closest("a[href^='#']");
    if (!a || a.target === "_blank") return;
    ev.preventDefault(); nav(a.getAttribute("href"));
  }, true);
  /* Ouverture directe sur une page intérieure (lien, notification) : on glisse l'Accueil dessous */
  if (!isHome(location.hash) && !above() && !/^#\/?onboarding/.test(location.hash)) {
    const target = location.hash;
    history.replaceState(null, "", "#/");
    history.pushState({ ph: 1 }, "", target);
  }

  let lastPath = null;
  function route() {
    Speech.stop(); stopAudioBar();
    closeSheet(); closeSelbar(); document.getElementById("picker")?.remove();
    const raw = location.hash.replace(/^#\/?/, "");
    const [path, q] = raw.split("?");
    if (!S.onboarded && path !== "onboarding") { history.replaceState(null, "", "#/onboarding"); return route(); }
    for (const [re, tab, view, mount] of ROUTES) {
      const m = path.match(re);
      if (!m) continue;
      const html = (window.Member && Member.guard(path)) || view(m, q);
      if (!html) return;
      const paint = () => {
        app.innerHTML = tab === null ? html : shell(tab, html);
        const i = NAV.findIndex(n => n[0] === tab);
        if (i >= 0) { requestAnimationFrame(() => { const ind = document.getElementById("tab-ind"); if (ind) ind.style.transform = `translateX(${i * 100}%)`; }); window.__lastTab = i; }
        if (path !== lastPath) window.scrollTo(0, 0);
        lastPath = path;
        mount && mount(m, q);
        const h = document.querySelector(".topbar h1, .page-title, .home-top h1");
        document.title = "Philapp" + (h && path ? " · " + h.textContent : "");
        onScroll();
      };
      const samePage = path === lastPath;
      /* Transition animée seulement si la page est visible ; repli si le navigateur l'annule */
      let painted = false; const once = () => { if (!painted) { painted = true; paint(); } };
      if (document.startViewTransition && !samePage && !document.hidden && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
        try { const vt = document.startViewTransition(once); vt.ready.catch(() => {}); vt.finished.catch(() => {}); vt.updateCallbackDone.catch(() => once()); } catch (e) { once(); }
        setTimeout(once, 400);
      } else once();
      return;
    }
    app.innerHTML = shell(null, VIEWS.notfound());
  }
  window.rerender = route;

  /* ───────── Défilement : barres qui se cachent, ombres ───────── */
  let lastY = 0;
  function onScroll() {
    const y = window.scrollY;
    const down = y > lastY + 4, up = y < lastY - 4;
    document.querySelector(".topbar")?.classList.toggle("scrolled", y > 8);
    const bb = document.getElementById("bible-bar");
    if (bb) { bb.classList.toggle("scrolled", y > 8); if (down && y > 120) bb.classList.add("hide"); if (up) bb.classList.remove("hide"); }
    const cn = document.getElementById("chapnav");
    if (cn) { if (down && y > 120) cn.classList.add("hide"); if (up || y + innerHeight > document.body.scrollHeight - 40) cn.classList.remove("hide"); }
    if (down || up) lastY = y;
  }
  window.addEventListener("scroll", onScroll, { passive: true });

  /* ───────── Sélection de versets ───────── */
  let sel = [];
  function closeSelbar() { sel.forEach(s => s.el.classList.remove("sel")); sel = []; document.getElementById("selbar")?.remove(); }
  function selKeys() { return sel.map(s => `${s.b}:${s.c}:${s.v}`); }
  function selText() {
    const ordered = [...sel].sort((a, b) => a.b - b.b || a.c - b.c || a.v - b.v);
    const f = ordered[0], l = ordered[ordered.length - 1];
    const ref = `${bookName(f.b)} ${f.c}:${f.v}${l.v !== f.v || l.c !== f.c ? "-" + (l.c !== f.c ? l.c + ":" : "") + l.v : ""}`;
    const txt = ordered.map(s => { const c = s.el.cloneNode(true); c.querySelectorAll("sup,.s,.fav").forEach(n => n.remove()); return c.textContent.trim(); }).join(" ");
    return { txt, ref, f };
  }
  function showSelbar() {
    let bar = document.getElementById("selbar");
    if (!sel.length) { bar && bar.remove(); return; }
    if (!bar) { bar = document.createElement("div"); bar.id = "selbar"; bar.className = "selbar"; document.body.appendChild(bar); }
    const { ref, f } = selText();
    const allFav = selKeys().every(k => S.fav[k]);
    bar.innerHTML = `<div class="hd"><b>${esc(ref)}</b><a class="btn sm ghost" href="${esc(safeUrl(YV.url(f.b, f.c, f.v)))}" target="_blank" rel="noopener">YouVersion ${icon("external", "xs")}</a><button class="iconbtn" data-act="sel-close" aria-label="${esc(t("cancel"))}">${icon("x")}</button></div>
      <div class="swatches">${["gold", "blue", "green", "rose"].map(c => `<button data-act="hl" data-c="${c}" style="background:var(--hl-${c})" aria-label="${c}"></button>`).join("")}
        <button data-act="hl" data-c="" style="display:grid;place-items:center;background:var(--surface)" aria-label="${esc(t("clear"))}">${icon("x", "xs")}</button></div>
      <div class="actgrid">
        <button data-act="sel-fav" class="${allFav ? "on" : ""}">${icon("star")}${esc(t("favorite"))}</button>
        <button data-act="sel-copy">${icon("copy")}${esc(t("copy"))}</button>
        <button data-act="sel-share">${icon("share")}${esc(t("share"))}</button>
        <button data-act="sel-img">${icon("wall")}${esc(t("verse_img"))}</button>
        <button data-act="sel-note">${icon("pen")}${esc(t("note"))}</button>
      </div>`;
  }

  /* ───────── Lecture audio (voix) avec mini-lecteur ───────── */
  function stopAudioBar() { try { hAudio && hAudio.pause(); } catch (e) {} document.getElementById("audiobar")?.remove(); document.body.classList.remove("has-audio"); }
  /* Bible lue par une voix humaine (enregistrements WordProject, un fichier par chapitre).
     Français : Louis Segond (7) · Anglais : King James (1). Sinon : voix de synthèse. */
  let hAudio;
  const HUMAN_LANG = { fr: 7, en: 1 };
  const humanUrl = (lang, b, c) => `https://www.wordproaudio.net/bibles/app/audio/${HUMAN_LANG[lang]}/${b}/${c}.mp3`;
  function listenHuman(root) {
    const lang = versionById(S.version).lang;
    if (!HUMAN_LANG[lang] || !navigator.onLine || S.voiceMode === "robot") return listenIn(root);
    if (document.getElementById("audiobar")) { hAudio && hAudio.pause(); Speech.stop(); stopAudioBar(); return; }
    const parts = $$(".text[data-b]", root).map(x => [+x.dataset.b, +x.dataset.c]);
    if (!parts.length) return;
    let i = 0;
    hAudio = hAudio || new Audio();
    const bar = document.createElement("div"); bar.id = "audiobar"; bar.className = "audiobar";
    document.body.appendChild(bar); document.body.classList.add("has-audio");
    const paint = () => {
      const [b, c] = parts[i];
      bar.innerHTML = `<div class="t"><b>${esc(bookName(b))} ${c}</b><span>${esc(t("audio_human"))} · <button data-au="robot" style="border:0;background:none;padding:0;text-decoration:underline;font-size:inherit;color:inherit">${esc(t("audio_robot"))}</button></span>
        <i class="pg"><i id="au-pg"></i></i></div>
        <button class="spd" data-au="rate">${hAudio.playbackRate}×</button>
        <button class="iconbtn" data-au="prev" aria-label="${esc(t("prev"))}" ${i ? "" : "disabled"}>${icon("left", "sm")}</button>
        <button class="iconbtn main-b" data-au="toggle" aria-label="${esc(t("listen"))}">${icon(hAudio.paused ? "play" : "pause", "sm")}</button>
        <button class="iconbtn" data-au="next" aria-label="${esc(t("next"))}" ${i < parts.length - 1 ? "" : "disabled"}>${icon("right", "sm")}</button>
        <button class="iconbtn" data-au="close" aria-label="${esc(t("stop"))}">${icon("x", "sm")}</button>`;
    };
    const play = k => {
      i = k; const [b, c] = parts[i];
      hAudio.src = humanUrl(lang, b, c); hAudio.playbackRate = S.audioRate || 1;
      hAudio.play().catch(() => { stopAudioBar(); listenIn(root); });
      paint();
      $(`.text[data-b="${b}"][data-c="${c}"]`, root)?.scrollIntoView({ block: "start", behavior: "smooth" });
    };
    hAudio.onplay = hAudio.onpause = () => { const tg = bar.querySelector('[data-au="toggle"]'); if (tg) tg.innerHTML = icon(hAudio.paused ? "play" : "pause", "sm"); };
    hAudio.ontimeupdate = () => { const p = document.getElementById("au-pg"); if (p && hAudio.duration) p.style.width = (hAudio.currentTime / hAudio.duration * 100) + "%"; };
    hAudio.onended = () => { if (i < parts.length - 1) play(i + 1); else paint(); };
    hAudio.onerror = () => { if (document.getElementById("audiobar") === bar) { stopAudioBar(); toast(t("offline_err").split(".")[0]); listenIn(root); } };
    bar.addEventListener("click", ev => {
      const k = ev.target.closest("[data-au]")?.dataset.au; if (!k) return;
      if (k === "toggle") hAudio.paused ? hAudio.play() : hAudio.pause();
      if (k === "prev") play(i - 1);
      if (k === "next") play(i + 1);
      if (k === "rate") { const r = [0.8, 0.9, 1, 1.15, 1.3]; S.audioRate = r[(r.indexOf(hAudio.playbackRate) + 1) % r.length] || 1; save(); hAudio.playbackRate = S.audioRate; paint(); }
      if (k === "robot") { hAudio.pause(); stopAudioBar(); listenIn(root); }
      if (k === "close") { hAudio.pause(); stopAudioBar(); }
    });
    play(0);
  }
  function listenIn(root) {
    const vs = $$(".text .v", root);
    if (!vs.length) return;
    if (document.getElementById("audiobar")) { Speech.stop(); stopAudioBar(); return; }
    const items = vs.map((el, i) => { const c = el.cloneNode(true); c.querySelectorAll("sup,.s,.fav").forEach(n => n.remove()); return { id: i, text: c.textContent.trim() }; });
    const tx = vs[0].closest(".text"); const b = +tx.dataset.b, c = +tx.dataset.c;
    let idx = 0, playing = false;
    const bar = document.createElement("div"); bar.id = "audiobar"; bar.className = "audiobar";
    document.body.appendChild(bar); document.body.classList.add("has-audio");
    const paint = () => {
      bar.innerHTML = `<div class="t"><b>${esc(bookName(b))} ${c}${vs[idx] ? ":" + vs[idx].dataset.v : ""}</b><span>${esc(versionById(S.version).short)} · <a href="${esc(safeUrl(YV.url(b, c, null, S.version, true)))}" target="_blank" rel="noopener" style="text-decoration:underline">${esc(t("listen_yv"))}</a></span></div>
        <button class="spd" data-au="rate">${S.rate}×</button>
        <button class="iconbtn" data-au="prev" aria-label="${esc(t("prev"))}">${icon("back15", "sm")}</button>
        <button class="iconbtn main-b" data-au="toggle" aria-label="${esc(t("listen"))}">${icon(playing ? "pause" : "play", "sm")}</button>
        <button class="iconbtn" data-au="next" aria-label="${esc(t("next"))}">${icon("fwd15", "sm")}</button>
        <button class="iconbtn" data-au="close" aria-label="${esc(t("stop"))}">${icon("x", "sm")}</button>`;
    };
    const mark = id => { vs.forEach(v => v.classList.remove("speaking")); if (id != null && vs[id]) { vs[id].classList.add("speaking"); vs[id].scrollIntoView({ block: "center", behavior: "smooth" }); } };
    const play = from => {
      idx = Math.max(0, Math.min(from, items.length - 1)); playing = true; paint();
      Speech.speak(items.slice(idx), { onVerse: id => { if (id == null) return; idx = id; mark(id); const bt = bar.querySelector(".t b"); if (bt) bt.textContent = `${bookName(b)} ${c}:${vs[id].dataset.v}`; }, onEnd: () => { if (Speech.idx >= Speech.queue.length) { playing = false; mark(null); paint(); } } });
    };
    const pause = () => { playing = false; Speech.stop(); paint(); mark(idx); };
    bar.addEventListener("click", ev => {
      const k = ev.target.closest("[data-au]")?.dataset.au; if (!k) return;
      if (k === "toggle") playing ? pause() : play(idx);
      if (k === "prev") play(idx - 1);
      if (k === "next") play(idx + 1);
      if (k === "rate") { const r = [0.8, 0.9, 1, 1.1, 1.25]; S.rate = r[(r.indexOf(S.rate) + 1) % r.length] || 1; save(); play(idx); }
      if (k === "close") { Speech.stop(); mark(null); stopAudioBar(); }
    });
    play(0);
  }

  /* ───────── Lecteur média ───────── */
  let audio;
  function playMedia(x) {
    if (x.yt) {
      sheet(`<h3 style="margin-bottom:12px">${esc(x.title)}</h3>
        <div class="player"><iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(x.yt)}?autoplay=1&rel=0&playsinline=1" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen title="${esc(x.title)}"></iframe></div>
        <p class="small muted" style="margin-top:10px">${esc(x.speaker || "")}${x.date ? " · " + esc(new Date(x.date).toLocaleDateString(S.lang === "en" ? "en-GB" : "fr-FR", { day: "numeric", month: "long", year: "numeric" })) : ""}</p>
        <div style="display:flex;gap:8px;margin-top:14px"><a class="btn ghost block" href="https://www.youtube.com/watch?v=${encodeURIComponent(x.yt)}" target="_blank" rel="noopener">${icon("youtube", "sm")} YouTube</a>
        <button class="btn soft block" data-act="share-media" data-u="https://www.youtube.com/watch?v=${esc(x.yt)}" data-t="${esc(x.title)}">${icon("share", "sm")} ${esc(t("share"))}</button></div>`);
      return;
    }
    if (x.audio) {
      if (!audio) audio = new Audio();
      audio.src = x.audio; audio.play().catch(() => {});
      const cl = x.lyr && window.Cloud ? Cloud.all().find(c => c.id === x.lyr) : null;
      sheet(`<div style="display:flex;gap:14px;align-items:center">${cl && cl.image ? `<img src="${esc(cl.image)}" alt="" style="width:64px;height:64px;border-radius:14px;object-fit:cover">` : `<span class="badge-ico terra" style="width:64px;height:64px;border-radius:18px">${icon(x.lyr ? "music" : "headphones", "lg")}</span>`}
        <div style="flex:1;min-width:0"><h3>${esc(x.title)}</h3><p class="small muted">${esc(x.speaker || "")}</p></div></div>
        <div class="progress" style="margin:18px 0 8px"><i id="au-seek" style="width:0"></i></div>
        <div style="display:flex;justify-content:center;gap:16px;margin-top:10px">
          <button class="iconbtn" data-act="au-back">${icon("back15")}</button>
          <button class="btn gold" style="width:64px;height:64px;border-radius:50%;padding:0" data-act="au-toggle" id="au-tg">${icon("pause", "lg")}</button>
          <button class="iconbtn" data-act="au-fwd">${icon("fwd15")}</button></div>${cl && cl.lyrics ? `<div class="lyrics"><div class="eyebrow">${esc(t("lyrics"))}</div><p>${esc(cl.lyrics)}</p></div>` : ""}`, { onClose: () => audio.pause() });
      audio.ontimeupdate = () => { const i = document.getElementById("au-seek"); if (i && audio.duration) i.style.width = (audio.currentTime / audio.duration * 100) + "%"; };
      audio.onplay = audio.onpause = () => { const b = document.getElementById("au-tg"); if (b) b.innerHTML = icon(audio.paused ? "play" : "pause", "lg"); };
    }
  }

  function openAlbum(a) {
    const el = document.createElement("div"); el.className = "lightbox";
    el.innerHTML = `<div class="lb-top"><b>${esc(a.title)}</b><button class="iconbtn" data-lb="close" aria-label="Fermer">${icon("x")}</button></div>
      <div class="strip">${a.photos.map(p => `<figure><img loading="lazy" src="${esc(p.src)}" ${p.fallback ? `data-fb="${esc(p.fallback)}"` : ""} alt=""></figure>`).join("")}</div>
      <div class="lb-foot"><span id="lb-n">1 / ${a.photos.length}</span>${a.photos[0].yt ? `<button class="btn sm white" data-lb="video">${icon("play", "xs")} ${S.lang === "en" ? "Watch" : "Voir la vidéo"}</button>` : a.link ? `<a class="btn sm white" href="${esc(safeUrl(a.link))}" target="_blank" rel="noopener">Facebook</a>` : ""}</div>`;
    document.body.appendChild(el);
    const strip = $(".strip", el);
    const cur = () => Math.round(strip.scrollLeft / strip.clientWidth);
    strip.addEventListener("scroll", () => { $("#lb-n", el).textContent = `${cur() + 1} / ${a.photos.length}`; }, { passive: true });
    el.addEventListener("click", ev => {
      const k = ev.target.closest("[data-lb]")?.dataset.lb;
      if (k === "close") el.remove();
      if (k === "video") { const p = a.photos[cur()]; el.remove(); playMedia({ yt: p.yt, title: a.title }); }
    });
  }

  function textSheet() {
    sheet(`<h3 style="margin-bottom:4px">${esc(t("text_size"))}</h3><div class="list" style="margin-top:12px;border:0">${textSettings()}</div>`);
  }

  function loginPhone() {
    const box = sheet(`<h3>${esc(t("login_phone"))}</h3><p class="small muted" style="margin-top:4px">${esc(t("login_sub"))}</p>
      <label class="field"><span>${S.lang === "en" ? "Phone number" : "Numéro de téléphone"}</span><input class="input" id="ph-n" type="tel" placeholder="${esc(t("phone_ph"))}" value="+243"></label>
      <button class="btn block" style="margin-top:12px" id="ph-send">${esc(t("send_code"))}</button>
      <div id="ph-step2" hidden><label class="field"><span>${esc(t("code_ph"))}</span><input class="input" id="ph-c" inputmode="numeric" autocomplete="one-time-code"></label>
      <button class="btn block sun" style="margin-top:12px" id="ph-ok">${esc(t("verify"))}</button></div><div id="recaptcha-box"></div>`);
    $("#ph-send", box).onclick = async () => { try { await Auth.phoneStart($("#ph-n", box).value.replace(/\s/g, "")); $("#ph-step2", box).hidden = false; } catch (e) { toast(e.message || "Erreur"); } };
    $("#ph-ok", box).onclick = async () => { try { await Auth.phoneVerify($("#ph-c", box).value.trim()); closeSheet(); } catch (e) { toast(e.message || "Code invalide"); } };
  }


  /* Connexion par e-mail (création du compte au premier passage) */
  function loginEmail() {
    const box = sheet(`<h3>${esc(t("login_email"))}</h3><p class="small muted" style="margin-top:4px">${esc(t("login_email_sub"))}</p>
      <label class="field"><span>${esc(t("name"))}</span><input class="input" id="em-name" autocomplete="name" value="${esc(S.name || "")}"></label>
      <label class="field"><span>${esc(t("email"))}</span><input class="input" id="em-mail" type="email" inputmode="email" autocomplete="email" value="${esc(S.email || "")}"></label>
      <label class="field"><span>${esc(t("password"))}</span><input class="input" id="em-pw" type="password" autocomplete="current-password" minlength="6"></label>
      <button class="btn block" style="margin-top:14px" id="em-go">${esc(t("login_go"))}</button>
      <button class="btn ghost block sm" style="margin-top:8px" id="em-reset">${esc(t("pw_forgot"))}</button>`);
    $("#em-go", box).onclick = async () => {
      const e = $("#em-mail", box).value.trim(), p = $("#em-pw", box).value, n = $("#em-name", box).value.trim();
      if (!e || p.length < 6) return toast(t("pw_short"));
      try { await Auth.emailLogin(e, p, n || e.split("@")[0]); if (n) S.name = n; S.email = e; save(); closeSheet(); toast(t("welcome")); }
      catch (er) { toast(/wrong-password|invalid-credential/.test(er.code || "") ? t("pw_wrong") : (er.message || "Erreur")); }
    };
    $("#em-reset", box).onclick = async () => { const e = $("#em-mail", box).value.trim(); if (!e) return toast(t("email")); try { await Auth.resetPw(e); toast(t("pw_sent")); } catch (er) { toast(er.message); } };
  }

  /* Détail d'une annonce */
  function openAnnounce(id) {
    const a = Cloud.all().find(x => x.id === id); if (!a) return;
    const d = a.eventDate ? new Date(a.eventDate + "T" + (a.eventTime || "12:00")) : null;
    const box = sheet(`${a.image ? `<img src="${esc(a.image)}" alt="" style="width:100%;border-radius:14px;margin-bottom:14px;max-height:52vh;object-fit:cover">` : ""}
      <div class="eyebrow" style="color:var(--gold-ink)">${esc(t("announces"))}</div>
      <h3 style="margin-top:4px">${esc(a.title)}</h3>
      ${d || a.place ? `<div class="ann-meta">${d ? `<span>${icon("calendar", "xs")} ${esc(fmtDate(d, { weekday: "long", day: "numeric", month: "long" }))}${a.eventTime ? " · " + esc(a.eventTime.replace(":", "h")) : ""}</span>` : ""}${a.place ? `<span>${icon("pin", "xs")} ${esc(a.place)}</span>` : ""}</div>` : ""}
      ${a.body ? `<p style="margin-top:12px;white-space:pre-line;font-size:.88rem;line-height:1.6">${esc(a.body)}</p>` : ""}
      <div style="display:flex;gap:8px;margin-top:16px;flex-wrap:wrap">
        ${a.link ? `<a class="btn block" href="${esc(safeUrl(a.link))}" target="_blank" rel="noopener">${icon("external", "sm")} ${esc(t("open_link"))}</a>` : ""}
        ${d ? `<button class="btn soft block" id="an-cal">${icon("calendar", "sm")} ${esc(t("add_cal"))}</button>` : ""}
        <button class="btn ghost block" id="an-share">${icon("share", "sm")} ${esc(t("share"))}</button></div>`);
    const sh = $("#an-share", box); if (sh) sh.onclick = () => shareText(`${a.title}${d ? "\n" + fmtDate(d, { weekday: "long", day: "numeric", month: "long" }) + (a.eventTime ? " · " + a.eventTime.replace(":", "h") : "") : ""}${a.place ? "\n" + a.place : ""}\n\n${a.body || ""}\n\nCMP Lubumbashi · Philapp`);
    const cal = $("#an-cal", box); if (cal) cal.onclick = () => {
      const p = n => String(n).padStart(2, "0"); const s = x => `${x.getFullYear()}${p(x.getMonth() + 1)}${p(x.getDate())}T${p(x.getHours())}${p(x.getMinutes())}00`;
      const end = new Date(d.getTime() + 2 * 36e5);
      const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Philapp//CMP Lubumbashi//FR", "BEGIN:VEVENT", `UID:${a.id}@philapp`, `DTSTAMP:${s(new Date())}`, a.eventTime ? `DTSTART:${s(d)}` : `DTSTART;VALUE=DATE:${a.eventDate.replace(/-/g, "")}`, a.eventTime ? `DTEND:${s(end)}` : "", `SUMMARY:${a.title}`, a.place ? `LOCATION:${a.place}` : "", `DESCRIPTION:${(a.body || "").replace(/\n/g, "\\n")}`, "END:VEVENT", "END:VCALENDAR"].filter(Boolean);
      const el = document.createElement("a"); el.href = URL.createObjectURL(new Blob([ics.join("\r\n")], { type: "text/calendar" })); el.download = "cmp-evenement.ics"; el.click();
    };
  }
  /* ───────── Actions ───────── */
  const A = {
    back: () => nav("#/"),
    "vod-listen": (el) => {
      const txt = $("#vod-text")?.dataset.text; if (!txt) return;
      if (Speech.on) { Speech.stop(); el.classList.remove("on"); return; }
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
    "vod-wall": async () => {
      const { m, d } = todayMD(); const r = verseOfDay(m, d);
      let txt = $("#vod-text")?.dataset.text;
      if (!txt) { try { txt = (await Bible.verses(S.version, r)).map(x => Bible.clean(x.t)).join(" "); } catch (e) { txt = refLabel(r); } }
      Wallpaper(txt, `${refLabel(r)} · ${versionById(S.version).short}`);
    },
    "mark-done": (el) => { S.done[doneKey(+el.dataset.m, +el.dataset.d)] = Date.now(); save(); $("#done-zone").innerHTML = doneZone(+el.dataset.m, +el.dataset.d, true); toast(t("marked_done")); setTimeout(() => $("#thoughts")?.scrollIntoView({ behavior: "smooth", block: "start" }), 600); },
    undone: (el) => { delete S.done[doneKey(+el.dataset.m, +el.dataset.d)]; save(); $("#done-zone").innerHTML = doneZone(+el.dataset.m, +el.dataset.d, false); },
    "toggle-done": (el) => { const k = doneKey(+el.dataset.m, +el.dataset.d); if (S.done[k]) delete S.done[k]; else S.done[k] = Date.now(); save(); el.classList.toggle("on", !!S.done[k]); el.closest(".dayrow")?.classList.toggle("done", !!S.done[k]); },
    "set-plan": (el) => { S.plan = el.dataset.v; save(); route(); },
    "open-picker": () => openPicker(),
    "pick-version": () => {
      Bible.downloaded().then(meta => {
        sheet(`<h3 style="margin-bottom:6px">${esc(t("version"))}</h3>${["fr", "en", "sw"].map(lg => `
          <div class="eyebrow" style="margin:16px 2px 8px">${lg === "fr" ? "Français" : lg === "en" ? "English" : "Kiswahili"}</div>
          <div class="list vlist">${VERSIONS.filter(v => v.lang === lg).map(v => `<button class="row${S.version === v.id ? " cur" : ""}" data-act="set-version" data-v="${v.id}">
            <div class="t"><b>${esc(v.name)}</b><span>${esc(v.short)}${meta[v.id] ? " · " + esc(t("downloaded")) : ""}</span></div>${S.version === v.id ? `<span style="color:var(--gold-ink)">${icon("check")}</span>` : ""}</button>`).join("")}</div>`).join("")}
          <a class="btn ghost block" style="margin-top:14px" href="#/versions">${icon("download", "sm")} ${esc(t("versions"))}</a>`);
      });
    },
    "set-version": (el) => { S.version = el.dataset.v; save(); closeSheet(); route(); },
    "dl-version": async (el) => {
      const id = el.dataset.v; const row = el.closest(".row"); const st = $(".dl-state", row);
      el.disabled = true;
      try { await Bible.download(id, p => { st.textContent = ` · ${t("downloading")} ${Math.round(p * 100)} %`; }); toast(versionById(id).name + " · " + t("downloaded")); VIEWS.versions.mount(); }
      catch (e) { st.textContent = " · " + t("offline_err").split(".")[0]; }
      el.disabled = false;
    },
    "rm-version": async (el) => { await Bible.remove(el.dataset.v); route(); },
    "listen-reading": () => listenHuman($("#reader")),
    "listen-chapter": () => listenHuman($(".reader")),
    "text-size": () => textSheet(),
    "ui-scale": (el) => { S.uiScale = +el.dataset.v; save(); applyTheme(); $$('[data-act="ui-scale"]').forEach(b => b.classList.toggle("on", b === el)); },
    lh: (el) => { S.lh = +el.dataset.v; save(); applyTheme(); $$('[data-act="lh"]').forEach(b => b.classList.toggle("on", b === el)); },
    font: (el) => { S.font = el.dataset.v; save(); $$('[data-act="font"]').forEach(b => b.classList.toggle("on", b === el)); $$(".text").forEach(x => x.classList.toggle("sans", S.font === "sans")); $$(".preview-text").forEach(p => p.style.fontFamily = S.font === "sans" ? "var(--sans)" : ""); },
    "voice-mode": (el) => { S.voiceMode = el.dataset.v; save(); $$('[data-act="voice-mode"]').forEach(b => b.classList.toggle("on", b === el)); },
    "voice-test": () => { Speech.speak([{ id: 0, text: t("voice_sample") }], { lang: versionById(S.version).lang }); },
    "nav-chapter": (el) => {
      const [, , b0, c0] = location.hash.match(/(bible)\/(\d+)\/(\d+)/) || []; let b = +b0, c = +c0 + (+el.dataset.dir);
      if (c < 1) { b--; c = BOOKS[b - 1][4]; } else if (c > BOOKS[b - 1][4]) { b++; c = 1; }
      nav(`#/bible/${b}/${c}`);
    },
    retry: () => route(),
    "sel-close": () => closeSelbar(),
    hl: (el) => { selKeys().forEach(k => { if (el.dataset.c) S.hl[k] = el.dataset.c; else delete S.hl[k]; }); save();
      sel.forEach(s => { s.el.className = "v" + (el.dataset.c ? " hl-" + el.dataset.c : ""); }); closeSelbar(); },
    "sel-fav": () => { const keys = selKeys(); const all = keys.every(k => S.fav[k]); keys.forEach(k => { if (all) delete S.fav[k]; else S.fav[k] = Date.now(); }); save();
      sel.forEach(s => { const f = s.el.querySelector(".fav"); if (all && f) f.remove(); if (!all && !f) s.el.querySelector("sup").insertAdjacentHTML("afterend", '<span class="fav"></span>'); }); closeSelbar(); toast("★ " + t("favorite")); },
    "sel-copy": () => { const { txt, ref } = selText(); copyText(`« ${txt} » — ${ref} (${versionById(S.version).short})`); closeSelbar(); },
    "sel-share": () => { const { txt, ref } = selText(); shareText(`« ${txt} »\n— ${ref} (${versionById(S.version).short})`); closeSelbar(); },
    "sel-img": () => { const { txt, ref } = selText(); closeSelbar(); Wallpaper(txt, `${ref} · ${versionById(S.version).short}`); },
    "sel-note": () => { const { ref } = selText(); closeSelbar(); nav(`#/note/new?ref=${encodeURIComponent(ref)}`); },
    "del-note": (el) => { if (!confirm(t("confirm_delete"))) return; S.notes = S.notes.filter(n => n.id !== el.dataset.id); save(); nav("#/journal"); },
    "share-cenacle": () => {
      const box = $("#thoughts"); const c = $('[data-f="cenacle"]', box).value.trim() || $('[data-f="text"]', box).value.trim();
      if (!c) { $('[data-f="cenacle"]', box).focus(); return; }
      const msg = `${t("cenacle_title")} · ${box.dataset.label}\n\n${c}\n\n— ${S.name || ""} · Philapp`;
      if (/Android|iPhone/i.test(navigator.userAgent)) window.open("https://wa.me/?text=" + encodeURIComponent(msg), "_blank"); else shareText(msg);
    },
    "play-video": (el) => playMedia({ yt: el.dataset.yt, audio: el.dataset.a, title: el.dataset.t, speaker: el.dataset.s, date: el.dataset.d, lyr: el.dataset.lyr }),
    "open-album": (el) => openAlbum(allAlbums()[+el.dataset.i]),
    "share-media": (el) => shareText(`${el.dataset.t}\n${el.dataset.u}`),
    "au-toggle": () => audio && (audio.paused ? audio.play() : audio.pause()),
    "au-back": () => audio && (audio.currentTime = Math.max(0, audio.currentTime - 15)),
    "au-fwd": () => audio && (audio.currentTime += 15),
    "login-google": () => Auth.google(),
    "login-phone": () => Auth.enabled ? loginPhone() : toast(t("login_off")),
    "login-email": () => Auth.enabled ? loginEmail() : toast(t("login_off")),
    "open-announce": (el) => openAnnounce(el.dataset.id),
    "push-on": async (el) => { if (el.checked) { const ok = await Cloud.enablePush().catch(e => { toast(e.message || "Erreur"); return false; }); el.checked = !!ok; if (ok) toast(t("push_on_ok")); else if (Notification.permission === "denied") toast(t("push_denied")); } else { S.pushToken = ""; save(); } },
    logout: () => Auth.logout(),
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
    "alarm-native": () => { S.alarm.on = true; S.alarm.native = true; save(); location.href = nativeAlarmUrl(); },
    "onb-plan": (el) => { S.plan = el.dataset.v; if (el.dataset.v === "en" && S.version === "FRLSG" && S.lang === "en") S.version = "KJV"; save(); route(); },
    "onb-profile": () => { const f = document.querySelector('[data-form="onb-profile"]'); S.name = f.name.value.trim(); S.email = f.email.value.trim(); S.phone = f.phone.value.trim(); S.assembly = f.assembly.value.trim() || S.assembly; save(); nav("#/onboarding?s=2"); },
    "onb-finish": async (el) => {
      if (el.dataset.alarm) { S.alarm.on = true; if ("Notification" in window && Notification.permission === "default") { try { await Notification.requestPermission(); } catch (e) {} } }
      S.onboarded = true; save(); nav("#/");
    }
  };

  document.addEventListener("click", ev => {
    const s = ev.target.closest(".s[data-s]");
    if (s) {
      ev.stopPropagation();
      const b = +s.closest(".text").dataset.b;
      const box = sheet(`<h3>${esc(t("strong"))} · ${b < 40 ? "H" : "G"}${s.dataset.s}</h3><div class="strong-def" id="strong-def" style="margin-top:10px;line-height:1.6"><div class="skeleton"></div><div class="skeleton"></div></div>`);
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
    const tb = ev.target.closest(".tabs [data-tab]");
    if (tb) {
      const tabs = tb.parentElement; const btns = $$("[data-tab]", tabs); const i = btns.indexOf(tb);
      btns.forEach(x => x.classList.toggle("on", x === tb));
      $(".ind", tabs).style.transform = `translateX(${i * 100}%)`;
      history.replaceState(history.state, "", "#/media?tab=" + tb.dataset.tab);
      const body = $("#media-body"); body.classList.remove("enter"); void body.offsetWidth; body.innerHTML = mediaBody(tb.dataset.tab, ""); body.classList.add("enter");
      return;
    }
    const go = ev.target.closest("[data-go]");
    if (go) { closeSheet(); nav(go.dataset.go); return; }
    const a = ev.target.closest("[data-act]");
    if (a && A[a.dataset.act] && !(a.tagName === "INPUT" || a.tagName === "SELECT")) { ev.preventDefault(); A[a.dataset.act](a, ev); }
    if (ev.target.closest("a[href^='#']")) closeSheet();
  });

  document.addEventListener("change", ev => {
    const a = ev.target.dataset.act; const el = ev.target;
    if (a === "alarm-time") { S.alarm.time = el.value; S.alarm.lastFired = ""; save(); if (S.alarm.on) toast(t("alarm_saved", { t: el.value })); }
    if (a === "alarm-on") { S.alarm.on = el.checked; save(); if (el.checked) { toast(t("alarm_saved", { t: S.alarm.time })); if ("Notification" in window && Notification.permission === "default") Notification.requestPermission(); } }
    if (a === "push-on") A["push-on"](el);
    if (a === "alarm-sound") { S.alarm.sound = el.checked; save(); }
    if (a === "alarm-voice") { S.alarm.voice = el.checked; save(); }
    if (a === "strong") { S.showStrong = el.checked; save(); }
    if (a === "voice") { S.voiceName = el.value; save(); A["voice-test"](); }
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
    if (a === "size") { S.size = +ev.target.value; save(); applyTheme(); $$("#size-v").forEach(x => x.textContent = S.size); }
    if (a === "rate") { S.rate = +ev.target.value; save(); const r = $("#rate-v"); if (r) r.textContent = S.rate + "×"; }
  });
  document.addEventListener("submit", ev => {
    const f = ev.target; const k = f.dataset.form; if (!k) return;
    ev.preventDefault();
    if (k === "search") { nav("#/search?q=" + encodeURIComponent(f.q.value.trim())); }
    if (k === "account") { S.name = f.name.value.trim(); S.email = f.email.value.trim(); S.phone = f.phone.value.trim(); save(); toast(t("account_saved")); route(); }
    if (k === "profile") { S.name = f.name.value.trim(); S.assembly = f.assembly.value.trim(); save(); closeSheet(); route(); }
    if (k === "note") {
      const id = f.dataset.id; let n = id ? S.notes.find(x => x.id === id) : null;
      if (!n) { n = { id: "n" + Date.now(), created: Date.now() }; S.notes.unshift(n); }
      n.title = f.title.value.trim(); n.cat = f.cat.value; n.ref = f.ref.value.trim(); n.text = f.text.value; n.cenacle = f.cenacle.value; n.lampe = {}; n.updated = Date.now();
      save(); nav("#/journal");
    }
  });
  document.addEventListener("keydown", ev => { if (ev.key === "Escape") { closeSheet(); closeSelbar(); document.getElementById("picker")?.remove(); document.querySelector(".lightbox")?.remove(); } });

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
    if (first) { sessionStorage.setItem("philapp:splash", "1"); setTimeout(() => { splash.classList.add("out"); setTimeout(() => splash.remove(), 600); }, 1800); }
    else splash.remove();
  }
  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    navigator.serviceWorker.register("sw.js").then(reg => { reg.update().catch(() => {}); }).catch(() => {});
    navigator.serviceWorker.addEventListener("message", e => { if (e.data && e.data.url) nav(e.data.url); });
    let reloaded = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => { if (reloaded || !sessionStorage.getItem("philapp:splash")) return; reloaded = true; location.reload(); });
  }
  Feed.load();

  /* ───────── Hors ligne : 48 heures d'avance ─────────
     Quand il y a du réseau (au plus toutes les 6 h) : lectures et verset d'aujourd'hui et de demain,
     vidéos, annonces et leurs images sont enregistrés sur le téléphone. */
  async function prepareOffline() {
    if (!navigator.onLine) return;
    const last = +localStorage.getItem("philapp:offline-at") || 0;
    if (Date.now() - last < 6 * 3600e3) return;
    try {
      for (const k of [0, 1]) {
        const { m, d } = todayMD(new Date(appNow().getTime() + k * 864e5));
        const e = planEntry(m, d);
        for (const [b, chs] of (e && e.p) || []) for (const c of chs) { try { await Bible.chapter(S.version, b, c); } catch (x) {} }
        try { await Bible.verses(S.version, verseOfDay(m, d)); } catch (x) {}
      }
      await Promise.all([Feed.load(), Cloud.load()]);
      const imgs = [
        ...Feed.get().videos.slice(0, 30).filter(v => v.yt).map(v => `https://i.ytimg.com/vi/${v.yt}/hqdefault.jpg`),
        ...Cloud.all().flatMap(x => [x.image, ...((x.photos || []).slice(0, 6).map(p => p.thumb || p.src))]).filter(u => /^https?:/.test(u || ""))
      ];
      const sw = navigator.serviceWorker && navigator.serviceWorker.controller;
      if (sw) { sw.postMessage({ prefetch: imgs.slice(0, 80) }); sw.postMessage("purge"); }
      localStorage.setItem("philapp:offline-at", String(Date.now()));
    } catch (x) {}
  }
  const idle = window.requestIdleCallback || (f => setTimeout(f, 2500));
  idle(() => prepareOffline(), { timeout: 6000 });
  window.addEventListener("online", () => { offlinePill(); prepareOffline(); Feed.load(true); Cloud.load(true); });
  window.addEventListener("offline", offlinePill);
  function offlinePill() {
    let p = document.getElementById("offline-pill");
    if (!p) { p = document.createElement("div"); p.id = "offline-pill"; p.className = "offline-pill"; p.setAttribute("role", "status"); document.body.appendChild(p); }
    p.textContent = S.lang === "en" ? "Offline · saved content" : "Hors ligne · contenu enregistré";
    p.hidden = navigator.onLine;
    if (!navigator.onLine) { clearTimeout(p._t); p._t = setTimeout(() => { p.hidden = true; }, 4000); }
  }
  if (!navigator.onLine) offlinePill();
  Alarm.check();
})();

/* Déverrouille la voix et le son dès le premier geste */
(function () {
  const unlock = () => {
    try { if ("speechSynthesis" in window && !speechSynthesis.speaking) { const u = new SpeechSynthesisUtterance(" "); u.volume = 0; speechSynthesis.speak(u); } } catch (e) {}
    try { const C = window.AudioContext || window.webkitAudioContext; if (C) { const c = new C(); c.resume && c.resume(); setTimeout(() => c.close && c.close(), 300); } } catch (e) {}
  };
  document.addEventListener("pointerdown", unlock, { once: true, capture: true });
})();
