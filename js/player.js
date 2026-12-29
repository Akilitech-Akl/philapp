/* ══════════ Philapp — lecteur audio de la Bible ══════════
   · Barre toujours présente sur les pages de lecture ; elle suit l'utilisateur partout dès que l'écoute a commencé.
   · Un appui sur le titre (ou un glissement vers le haut) ouvre le grand lecteur.
   · Voix : lecteur homme enregistré (WordProject, un fichier par chapitre) ou voix du téléphone, au choix.
   · Le changement de page n'arrête jamais l'écoute. */
(function () {
  const en = () => S.lang === "en";
  const tx = (fr, e) => en() ? e : fr;
  const HUMAN = { fr: 7, en: 1 };
  const RATES = [0.75, 0.9, 1, 1.15, 1.3, 1.5];
  const STEP = 10;
  const url = (l, b, c) => `https://www.wordproaudio.net/bibles/app/audio/${HUMAN[l]}/${b}/${c}.mp3`;
  const store = { get() { try { return JSON.parse(localStorage.getItem("philapp:audio")) || {}; } catch (e) { return {}; } }, set(v) { try { localStorage.setItem("philapp:audio", JSON.stringify(v)); } catch (e) {} } };

  const A = new Audio(); A.preload = "auto"; A.preservesPitch = true;
  let next = null;                        // préparation du chapitre suivant
  let st = { on: false, state: "idle", b: 0, c: 0, list: null, engine: "human", lang: "fr", vs: [], v: 0 };
  let page = null;                        // chapitres affichés à l'écran : { kind, parts }
  let tok = 0, slowT, failT, sleepT, sleep = 0, dragging = false, savedAt = 0, big = false;

  /* ---------- Chapitres ---------- */
  const same = (x, b, c) => x && x[0] === b && x[1] === c;
  function around(d) {
    if (st.list) return st.list[st.list.findIndex(p => same(p, st.b, st.c)) + d] || null;
    let b = st.b, c = st.c + d;
    if (c < 1) { b--; if (b < 1) return null; c = chapters(b); }
    else if (c > chapters(b)) { b++; c = 1; if (b > 66) return null; }
    return [b, c];
  }
  const chapters = b => BOOKS[b - 1][4];

  /* ---------- Chargement et lecture ---------- */
  const clearT = () => { clearTimeout(slowT); clearTimeout(failT); };
  function set(state, msg = "") { st.state = state; st.msg = msg; if (state !== "loading") clearT(); paint(); media(); }
  function halt() { tok++; clearT(); try { A.pause(); } catch (e) {} if (st.engine === "phone") Speech.stop(); mark(null); }

  function start(b, c, list = null, at = null) {
    halt();
    const lang = (versionById(S.version) || {}).lang || "fr";
    st = { on: true, state: "loading", b, c, list, lang, engine: HUMAN[lang] && S.voiceMode !== "robot" ? "human" : "phone", vs: [], v: 0 };
    st.engine === "human" ? human(at) : phone(0);
    follow();
  }
  function human(at) {
    const k = ++tok, m = store.get();
    const from = at != null ? at : same([m.b, m.c], st.b, st.c) && m.l === st.lang && m.t > 15 ? m.t : 0;
    st.from = from;
    set("loading");
    A.src = url(st.lang, st.b, st.c);
    A.defaultPlaybackRate = A.playbackRate = S.audioRate || 1;
    wait(k);
    A.play().catch(e => { if (k !== tok || e.name === "AbortError") return; if (e.name === "NotAllowedError") set("paused"); else fail(); });
  }
  function wait(k) {
    clearT();
    slowT = setTimeout(() => { if (k === tok && st.state === "loading") { st.msg = tx("Connexion lente, un instant…", "Slow connection, one moment…"); paint(); } }, 7000);
    failT = setTimeout(() => { if (k === tok && st.state === "loading") fail(); }, 45000);
  }
  function fail() {
    if (!st.on) return;
    st.at = A.currentTime || st.from || 0;
    tok++; try { A.pause(); } catch (e) {}
    set("error", navigator.onLine ? tx("L'audio ne répond pas", "The audio is not responding") : tx("Pas de connexion Internet", "No Internet connection"));
  }
  const live = () => st.on && st.engine === "human";
  A.addEventListener("loadedmetadata", () => { if (live() && st.from) { if (st.from < A.duration - 15) A.currentTime = st.from; st.from = 0; } A.playbackRate = S.audioRate || 1; tick(); });
  A.addEventListener("playing", () => { if (live()) { set("playing"); warm(); } });
  A.addEventListener("waiting", () => { if (live() && st.state === "playing") { set("loading"); wait(tok); } });
  A.addEventListener("pause", () => { if (live() && st.state === "playing" && !A.ended) { remember(); set("paused"); } });
  A.addEventListener("error", () => { if (live() && A.getAttribute("src") && st.state !== "error") fail(); });
  A.addEventListener("ended", () => { if (live()) ended(); });
  A.addEventListener("timeupdate", () => { if (live()) { tick(); if (Math.abs(A.currentTime - savedAt) > 5) remember(); } });
  function remember() { savedAt = A.currentTime; if (st.on && st.engine === "human" && A.currentTime) store.set({ b: st.b, c: st.c, l: st.lang, t: Math.floor(A.currentTime) }); }
  /* Prépare le chapitre suivant pour enchaîner sans attente (sauf économie de données) */
  function warm() {
    const n = around(1); if (!n || (navigator.connection && navigator.connection.saveData)) return;
    const u = url(st.lang, n[0], n[1]); if (next && next.src === u) return;
    next = new Audio(); next.preload = "metadata"; next.src = u;
  }

  async function phone(from) {
    const k = ++tok; set("loading");
    if (!("speechSynthesis" in window)) return set("error", tx("Ce téléphone n'a pas de voix", "This phone has no voice"));
    if (!st.vs.length) {
      try { const r = await Bible.chapter(S.version, st.b, st.c); if (k !== tok) return; st.vs = r.map(x => ({ v: x.v, t: Bible.clean(x.t, false) })); }
      catch (e) { if (k === tok) set("error", tx("Texte indisponible sans Internet", "Text unavailable offline")); return; }
    }
    st.v = Math.max(0, Math.min(from, st.vs.length - 1));
    const t0 = Date.now(), items = st.vs.slice(st.v).map((x, i) => ({ id: st.v + i, text: x.t }));
    set("playing");
    Speech.speak(items, {
      lang: st.lang,
      onVerse: id => { if (k !== tok || id == null) return; st.v = id; mark(st.vs[id].v); tick(); },
      onEnd: () => {
        if (k !== tok || Speech.idx < Speech.queue.length) return;
        tok++;
        if (Date.now() - t0 < 1000) return set("error", tx("Ce téléphone n'a pas de voix pour cette langue", "This phone has no voice for this language"));
        ended();
      }
    });
  }
  /* Verset lu : surligné seulement si le chapitre est affiché */
  function mark(v) {
    $$(".text .v.speaking").forEach(n => n.classList.remove("speaking"));
    if (v == null) return;
    const n = $(`.text[data-b="${st.b}"][data-c="${st.c}"] .v[data-v="${v}"]`);
    if (n) { n.classList.add("speaking"); if (!big) n.scrollIntoView({ block: "center", behavior: "smooth" }); }
  }

  function ended() {
    mark(null); store.set({});
    if (sleep === "end") { setSleep(0); return rest(); }
    if (S.audioEnd === "repeat") return start(st.b, st.c, st.list, 0);
    const n = S.audioEnd === "stop" ? null : around(1);
    n ? start(n[0], n[1], st.list, 0) : rest();
  }
  function rest() { st.v = 0; st.done = true; set("paused"); }

  function pause() { if (!st.on || st.state === "paused" || st.state === "error") return; if (st.engine === "human") remember(); halt(); set("paused"); }
  function play() {
    if (!st.on) return playPage();
    if (st.state === "error") return st.engine === "human" ? human(st.at || 0) : phone(st.v);
    if (st.done) { st.done = false; return start(st.b, st.c, st.list, 0); }
    if (st.engine === "phone") return phone(st.v);
    const k = ++tok; set("loading"); wait(k);
    A.play().catch(e => { if (k === tok && e.name !== "AbortError") e.name === "NotAllowedError" ? set("paused") : fail(); });
  }
  const toggle = () => (st.state === "playing" || st.state === "loading") ? pause() : play();
  function jump(d) {
    if (!st.on) return;
    if (st.engine === "phone") { const v = Math.max(0, Math.min(st.v + (d < 0 ? -1 : 1), st.vs.length - 1)); if (st.state === "playing") phone(v); else { st.v = v; mark(st.vs[v] && st.vs[v].v); tick(); } return; }
    seek((A.currentTime || 0) + d);
  }
  function seek(x) { if (st.engine === "phone") { if (st.state === "playing") phone(Math.round(x)); else { st.v = Math.round(x); tick(); } return; } if (A.duration) { st.done = false; A.currentTime = Math.max(0, Math.min(x, A.duration - 1)); tick(); remember(); } }
  function chapter(d) {
    const n = around(d); if (!n) return;
    if (!st.on) { if (page && page.kind === "bible") nav(`#/bible/${n[0]}/${n[1]}`, { replace: 1 }); return; }
    start(n[0], n[1], st.list, 0);
  }
  function stop() { halt(); A.removeAttribute("src"); try { A.load(); } catch (e) {} setSleep(0); st.on = false; st.state = "idle"; closeBig(); if ("mediaSession" in navigator) navigator.mediaSession.metadata = null; idle(); }

  /* ---------- Lien avec la page affichée ---------- */
  function playPage() {
    if (!page) return;
    if (st.on && page.parts.some(p => same(p, st.b, st.c))) return toggle();
    const p = page.parts[0]; start(p[0], p[1], page.kind === "day" ? page.parts : null);
  }
  /* L'écran suit la lecture seulement si l'on regardait déjà le chapitre écouté */
  let shown = null;
  function follow() {
    if (!page) return;
    if (page.kind === "day") { $(`.text[data-b="${st.b}"][data-c="${st.c}"]`)?.closest("section")?.scrollIntoView({ block: "start", behavior: "smooth" }); return; }
    const p = page.parts[0];
    if (shown && same(shown, p[0], p[1]) && !same(p, st.b, st.c)) { keep = true; nav(`#/bible/${st.b}/${st.c}`, { replace: 1 }); }
    shown = [st.b, st.c];
  }
  let keep = false;
  function onPage() {
    const parts = $$(".text[data-b][data-c]", document.getElementById("app")).map(x => [+x.dataset.b, +x.dataset.c]);
    page = parts.length ? { kind: document.getElementById("chap-text") ? "bible" : "day", parts } : null;
    if (big && !keep) closeBig(); keep = false;
    if (!st.on) idle();
    else { paint(); if (st.engine === "phone" && st.vs[st.v] && st.state === "playing") setTimeout(() => mark(st.vs[st.v].v), 600); }
  }
  function idle() {
    if (page) { st = { on: false, state: "idle", b: page.parts[0][0], c: page.parts[0][1], list: page.kind === "day" ? page.parts : null, lang: (versionById(S.version) || {}).lang || "fr", vs: [], v: 0 }; st.engine = HUMAN[st.lang] && S.voiceMode !== "robot" ? "human" : "phone"; }
    paint();
  }

  /* ---------- Réglages ---------- */
  function setRate(r) { S.audioRate = r; S.rate = r; save(); A.defaultPlaybackRate = A.playbackRate = r; if (st.on && st.engine === "phone" && st.state === "playing") phone(st.v); paint(); }
  function setVoice(m) { if ((S.voiceMode || "human") === m) return; S.voiceMode = m; save(); if (st.on) start(st.b, st.c, st.list, 0); else idle(); }
  function setSleep(m) { clearTimeout(sleepT); sleep = m; if (m > 0) sleepT = setTimeout(() => { sleep = 0; pause(); toast(tx("Minuterie terminée : lecture en pause", "Timer finished: paused")); }, m * 60000); paint(); }

  /* ---------- Affichage ---------- */
  const fmt = s => { s = Math.max(0, Math.floor(s || 0)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
  const title = () => `${bookName(st.b)} ${st.c}`;
  const voiceName = () => st.engine === "phone" ? tx("Voix du téléphone", "Phone voice") : st.lang === "en" ? "King James" : "Louis Segond";
  function times() {
    if (st.engine === "phone") return { cur: st.v, max: Math.max(1, st.vs.length - 1), l: st.vs[st.v] ? `v. ${st.vs[st.v].v}` : "", r: st.vs.length ? tx(`${st.vs.length} versets`, `${st.vs.length} verses`) : "" };
    const known = st.on && A.duration && isFinite(A.duration);
    return { cur: st.on ? (st.from || A.currentTime || 0) : 0, max: known ? A.duration : 1, l: fmt(st.on ? A.currentTime : 0), r: known ? fmt(A.duration) : "–:––" };
  }
  const sub = () => st.msg ? st.msg : st.state === "loading" ? tx("Chargement…", "Loading…") : st.on && st.engine === "human" && A.duration ? `${fmt(A.currentTime)} / ${fmt(A.duration)}` : st.on && st.engine === "phone" && st.vs[st.v] ? tx("Verset ", "Verse ") + st.vs[st.v].v : tx("Écouter · ", "Listen · ") + voiceName();
  const mainIcon = c => st.state === "loading" ? `<i class="pl-spin"></i>` : icon(st.state === "playing" ? "pause" : st.state === "error" ? "refresh" : "play", c);
  const mainLabel = () => st.state === "playing" || st.state === "loading" ? "Pause" : st.state === "error" ? t("retry") : t("listen");
  const btn = (k, ic, label, off, cls = "") => `<button class="iconbtn ${cls}" data-pl="${k}" aria-label="${esc(label)}"${off ? " disabled" : ""}>${ic}</button>`;
  const ten = (ic, c) => st.engine === "phone" ? icon(ic, c) : `${icon(ic, c)}<em>${STEP}</em>`;
  const L = { back: () => st.engine === "phone" ? tx("Verset précédent", "Previous verse") : tx("Reculer de 10 secondes", "Back 10 seconds"), fwd: () => st.engine === "phone" ? tx("Verset suivant", "Next verse") : tx("Avancer de 10 secondes", "Forward 10 seconds"), prev: () => tx("Chapitre précédent", "Previous chapter"), next: () => tx("Chapitre suivant", "Next chapter") };

  function paint() {
    let bar = document.getElementById("audiobar");
    const show = st.on || !!page;
    document.body.classList.toggle("has-audio", show);
    if (!show) { bar && bar.remove(); closeBig(); return; }
    if (!bar) { bar = document.createElement("section"); bar.id = "audiobar"; bar.className = "audiobar"; bar.setAttribute("aria-label", tx("Lecteur audio", "Audio player")); document.body.appendChild(bar); swipe(bar, -1, openBig); }
    const away = !page && (st.state === "paused" || st.state === "error");
    bar.innerHTML = `<i class="pg"><i></i></i>
      <button class="t" data-pl="open" aria-label="${esc(tx("Ouvrir le grand lecteur", "Open the full player"))}"><b>${esc(title())}</b><span>${esc(sub())}</span></button>
      ${away ? "" : btn("prev", icon("skipb", "sm"), L.prev(), !around(-1)) + btn("back", ten("back15", "sm"), L.back(), !st.on, "n")}
      ${btn("toggle", mainIcon("sm"), mainLabel(), false, "main-b")}
      ${away ? btn("stop", icon("x", "sm"), tx("Fermer le lecteur", "Close the player")) : btn("fwd", ten("fwd15", "sm"), L.fwd(), !st.on, "n") + btn("next", icon("skipf", "sm"), L.next(), !around(1))}`;
    if (big) paintBig();
    tick();
  }
  function tick() {
    const x = times(), p = Math.min(100, x.cur / x.max * 100);
    const g = $("#audiobar .pg i"); if (g) g.style.width = p + "%";
    const s = $("#audiobar .t span"); if (s) { const v = sub(); if (s.textContent !== v) s.textContent = v; }
    const r = $("#pl-seek"); if (!r) return;
    if (!dragging) { r.max = x.max; r.value = x.cur; r.style.setProperty("--p", p + "%"); $("#pl-l").textContent = x.l; }
    $("#pl-r").textContent = x.r;
  }

  function openBig() {
    if (big) return; big = true;
    const el = document.createElement("div"); el.id = "bigplayer"; el.className = "bigplayer"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", tx("Lecteur audio", "Audio player"));
    document.body.appendChild(el); document.body.classList.add("pl-open"); swipe(el, 1, closeBig); paint();
    const f = $('[data-pl="min"]', el); f && f.focus({ preventScroll: true });
  }
  function closeBig() { if (!big) return; big = false; dragging = false; document.body.classList.remove("pl-open"); const el = document.getElementById("bigplayer"); if (el) { el.classList.add("out"); setTimeout(() => el.remove(), 260); el.id = ""; } }
  const chips = (k, cur, opts) => `<div class="pl-chips">${opts.map(([v, l]) => `<button class="${v === cur ? "on" : ""}" aria-pressed="${v === cur}" data-pl="${k}" data-v="${v}">${esc(l)}</button>`).join("")}</div>`;
  function paintBig() {
    const el = document.getElementById("bigplayer"); if (!el || dragging) return;
    const top = el.querySelector(".pl-in")?.scrollTop || 0, focus = document.activeElement && el.contains(document.activeElement) ? document.activeElement : null, fk = focus && focus.dataset.pl, fv = focus && focus.dataset.v;
    const min = tx(" min", " min");
    el.innerHTML = `<div class="pl-in"><div class="pl-top">${btn("min", icon("down"), tx("Réduire le lecteur", "Minimise the player"))}<span class="eyebrow">${esc(st.list ? t("reading_of_day") : tx("Bible audio", "Audio Bible"))}</span>${btn("stop", icon("x"), tx("Fermer le lecteur", "Close the player"))}</div>
      <div class="pl-title"><small>${esc(bookName(st.b))}</small><b>${st.c}</b><span>${esc(st.msg || (st.state === "loading" ? tx("Chargement…", "Loading…") : voiceName()))}</span></div>
      <input type="range" id="pl-seek" min="0" max="1" step="1" value="0" ${st.on ? "" : "disabled"} aria-label="${esc(tx("Position dans le chapitre", "Position in the chapter"))}">
      <div class="pl-time"><span id="pl-l"></span><span id="pl-r"></span></div>
      <div class="pl-ctl">${btn("prev", icon("skipb"), L.prev(), !around(-1))}${btn("back", ten("back15", "lg"), L.back(), !st.on, "n")}${btn("toggle", mainIcon("lg"), mainLabel(), false, "main-b")}${btn("fwd", ten("fwd15", "lg"), L.fwd(), !st.on, "n")}${btn("next", icon("skipf"), L.next(), !around(1))}</div>
      ${st.state === "error" && st.engine === "human" ? `<button class="btn block" data-pl="voice" data-v="robot">${esc(tx("Continuer avec la voix du téléphone", "Continue with the phone voice"))}</button>` : ""}
      <h4>${esc(t("speed"))}</h4>${chips("rate", S.audioRate || 1, RATES.map(r => [r, String(r).replace(".", en() ? "." : ",") + "×"]))}
      <h4>${esc(tx("À la fin du chapitre", "At the end of the chapter"))}</h4>${chips("end", S.audioEnd || "next", [["next", tx("Continuer", "Continue")], ["repeat", tx("Répéter", "Repeat")], ["stop", tx("S'arrêter", "Stop")]])}
      <h4>${esc(tx("Minuterie de sommeil", "Sleep timer"))}</h4>${chips("sleep", sleep, [[0, tx("Aucune", "Off")], [15, "15" + min], [30, "30" + min], [45, "45" + min], ["end", tx("Ce chapitre", "This chapter")]])}
      ${HUMAN[st.lang] ? `<h4>${esc(t("voice"))}</h4>${chips("voice", S.voiceMode === "robot" ? "robot" : "human", [["human", tx("Lecteur (homme)", "Narrator (man)")], ["robot", tx("Voix du téléphone", "Phone voice")]])}` : ""}
      ${page && page.parts.some(p => same(p, st.b, st.c)) ? "" : `<button class="btn block pl-text" data-pl="text">${icon("book", "sm")} ${esc(tx("Voir le texte", "Show the text"))}</button>`}</div>`;
    el.querySelector(".pl-in").scrollTop = top;
    if (fk) { const n = [...el.querySelectorAll(`[data-pl="${fk}"]`)].find(x => x.dataset.v === fv); n && n.focus({ preventScroll: true }); }
  }

  /* ---------- Gestes ---------- */
  document.addEventListener("click", ev => {
    const el = ev.target.closest("#audiobar [data-pl], #bigplayer [data-pl]"); if (!el) return;
    const k = el.dataset.pl, v = el.dataset.v;
    if (k === "open") openBig(); if (k === "min") closeBig(); if (k === "stop") stop();
    if (k === "toggle") toggle(); if (k === "back") jump(-STEP); if (k === "fwd") jump(STEP);
    if (k === "prev") chapter(-1); if (k === "next") chapter(1);
    if (k === "rate") setRate(+v); if (k === "end") { S.audioEnd = v; save(); paint(); }
    if (k === "sleep") setSleep(v === "end" ? v : +v); if (k === "voice") setVoice(v);
    if (k === "text") { closeBig(); shown = [st.b, st.c]; nav(`#/bible/${st.b}/${st.c}`); }
  });
  document.addEventListener("input", ev => { if (ev.target.id !== "pl-seek") return; dragging = true; const x = +ev.target.value; ev.target.style.setProperty("--p", x / ev.target.max * 100 + "%"); $("#pl-l").textContent = st.engine === "phone" ? "v. " + (st.vs[x] || {}).v : fmt(x); });
  document.addEventListener("change", ev => { if (ev.target.id !== "pl-seek") return; dragging = false; seek(+ev.target.value); });
  document.addEventListener("keydown", ev => { if (big && ev.key === "Escape") closeBig(); });
  function swipe(el, dir, fn) {
    let y = null;
    el.addEventListener("touchstart", e => { const sc = el.querySelector(".pl-in"); y = e.target.id === "pl-seek" || (sc && sc.scrollTop > 0) ? null : e.touches[0].clientY; }, { passive: true });
    el.addEventListener("touchend", e => { if (y != null && (e.changedTouches[0].clientY - y) * dir > 60) fn(); y = null; }, { passive: true });
  }

  /* ---------- Écran verrouillé, écouteurs, voiture ---------- */
  function media() {
    if (!("mediaSession" in navigator) || !st.on) return;
    const ms = navigator.mediaSession;
    try {
      ms.metadata = new MediaMetadata({ title: title(), artist: voiceName(), album: "Philapp", artwork: [{ src: new URL("icons/icon-192.png", document.baseURI).href, sizes: "192x192", type: "image/png" }] });
      ms.playbackState = st.state === "playing" || st.state === "loading" ? "playing" : "paused";
      const h = { play, pause, stop, seekbackward: () => jump(-STEP), seekforward: () => jump(STEP), previoustrack: around(-1) ? () => chapter(-1) : null, nexttrack: around(1) ? () => chapter(1) : null, seekto: d => seek(d.seekTime) };
      for (const k in h) try { ms.setActionHandler(k, h[k]); } catch (e) {}
    } catch (e) {}
  }

  window.Player = { onPage, playPage, pause, stop, refresh: () => st.on ? paint() : idle(), usesSpeech: () => st.on && st.engine === "phone" && st.state === "playing", get state() { return { ...st, t: A.currentTime, d: A.duration, rate: A.playbackRate, sleep }; } };
})();
