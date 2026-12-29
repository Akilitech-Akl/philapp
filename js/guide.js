/* ══════════ Philapp — guide de départ ══════════
   Le guide se promène dans l'application elle-même : il éclaire un élément, dit à quoi il sert,
   et on avance en touchant cet élément ou « Suivant ». Il ne coche, n'enregistre et ne lance rien. */
(function () {
  const tx = (fr, e) => S.lang === "en" ? e : fr;
  const wait = ms => new Promise(r => setTimeout(r, ms));
  /* Lecture montrée : celle du jour (ou la suivante si c'est un jour de rattrapage) */
  function reading() {
    let { m, d } = todayMD(appNow());
    for (let i = 0; i < 8; i++) { const e = planEntry(m, d); if (e && e.p) break; if (GUIDE[S.plan][m][d]) d++; else { m = (m + 1) % 12; d = 1; } }
    return `#/read/${m + 1}/${d}?guide=1`;
  }
  const vis = sel => () => [...document.querySelectorAll(sel)].find(e => e.getClientRects().length);
  const STEPS = () => [
    { intro: 1 },
    { page: "#/", el: vis(".rd"), t: tx("Lire", "Read"), p: tx("Touchez cette carte : elle ouvre la lecture du jour.", "Tap this card: it opens today's reading.") },
    { page: reading(), el: vis("#listen-btn"), t: tx("Écouter", "Listen"), p: tx("Ce casque lit le passage à voix haute, puis continue avec le chapitre suivant.", "The headphones read the passage aloud, then carry on with the next chapter.") },
    { page: reading(), el: vis("#reader .v"), slow: 1, t: tx("Toucher un verset", "Tap a verse"), p: tx("Touchez ce verset pour voir ce qu'on peut en faire.", "Tap this verse to see what you can do with it."), act: el => el.click() },
    { page: reading(), before: () => { if (!document.getElementById("selbar")) { const v = vis("#reader .v")(); if (v) v.click(); } }, el: vis("#selbar"), t: tx("Surligner et mémoriser", "Highlight and memorise"), p: tx("Une couleur pour surligner, « Mémoriser » pour l'apprendre, « Noter » pour écrire.", "A colour to highlight, “Memorise” to learn it, “Note” to write.") },
    { page: reading(), el: vis("#thoughts .textarea"), member: 1, t: tx("Noter", "Write"), p: tx("Écrivez ici ce que Dieu vous dit. Votre note se range toute seule dans « Mes notes », en bas de l'écran.", "Write here what God is telling you. Your note is filed by itself in “My notes”, at the bottom of the screen.") },
    { page: "#/plan", el: vis('.tabbar a[href="#/plan"], .rail a[href="#/plan"]'), t: tx("Suivre le guide de lecture", "Follow the reading guide"), p: tx("Touchez « Guide » pour voir les jours faits, les jours restants et le livre en cours.", "Tap “Guide” to see days done, days left and the current book.") },
    { page: "#/plan", el: vis(".quick"), t: tx("Toujours en haut", "Always at the top"), p: tx("L'aide, l'église, et votre compte avec les réglages.", "Help, the church, and your account with the settings.") },
    { end: 1 }
  ].filter(s => !s.member || !Member.isGuest());   // les notes demandent un profil

  let G = null;   // { i, steps, box }
  const layer = () => document.getElementById("tuto");
  function close(done) {
    if (!G) return;
    G = null; layer()?.remove(); document.body.classList.remove("guiding");
    document.querySelector('#selbar [data-act="sel-close"]')?.click();
    S.tutoDone = true; save();
    if (done !== "stay") nav("#/");
  }
  const dots = () => `<div class="dots" aria-hidden="true">${G.steps.map((_, k) => `<i class="${k <= G.i ? "on" : ""}"></i>`).join("")}</div>`;

  function card(html) {
    let el = layer();
    if (!el) { el = document.createElement("div"); el.id = "tuto"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); document.body.appendChild(el); }
    el.className = "tuto"; el.setAttribute("aria-label", tx("Tutoriel", "Tutorial")); el.innerHTML = `<div class="tuto-card enter">${html}</div>`;
    el.querySelector("[data-g=next]")?.focus({ preventScroll: true });
  }
  const line = (ic, b, s) => `<li><span class="badge-ico gold">${icon(ic, "sm")}</span><span><b>${esc(b)}</b>${esc(s)}</span></li>`;
  function intro() {
    card(`<h2>${esc(tx("Bienvenue sur Philapp", "Welcome to Philapp"))}</h2>
      <ul class="tuto-list">
        ${line("bookopen", tx("La Bible chaque jour", "The Bible every day"), tx("avec un guide clair pour l'année", "with a clear guide for the year"))}
        ${line("headphones", tx("À lire ou à écouter", "Read or listen"), tx("à la maison comme en route", "at home or on the way"))}
        ${line("pen", tx("Vos notes bien rangées", "Your notes, well kept"), tx("à relire et à partager", "to read again and share"))}
        ${line("church", tx("Votre église tout près", "Your church close by"), tx("cultes, Cénacle et pasteurs", "services, Cenacle and pastors"))}
      </ul>
      <button class="btn block" data-g="next">${esc(tx("Me montrer, en moins d'une minute", "Show me, in under a minute"))}</button>
      <button class="btn ghost block sm" data-g="skip">${esc(tx("Passer", "Skip"))}</button>`);
  }
  function end() {
    card(`<div class="tuto-ico">${icon("check", "lg")}</div><h2>${esc(tx("À vous de jouer !", "Over to you!"))}</h2>
      <p>${esc(tx("Une astuce : dans la Bible et dans les onglets, glissez le doigt pour passer au suivant.", "One tip: in the Bible and in tabs, swipe to move to the next one."))}</p>
      <p class="small muted">${esc(tx("Pour revoir ce tutoriel : FAQ, ou Paramètres.", "To see this tutorial again: FAQ, or Settings."))}</p>
      ${dots()}<button class="btn block" data-g="next">${esc(tx("Commencer", "Start"))}</button>`);
  }

  /* Place la lumière sur l'élément et la bulle là où il y a de la place */
  function place() {
    if (!G || !G.el) return;
    const el = layer(); if (!el || !G.el.isConnected) return;
    const r = G.el.getBoundingClientRect(), W = innerWidth, H = innerHeight, pad = 6;
    let x = Math.max(4, r.left - pad), y = Math.max(4, r.top - pad), w = Math.min(W - 4, r.right + pad) - x, h = Math.min(H - 4, r.bottom + pad, y + H * .42) - y;
    const hole = el.querySelector(".g-hole"), b = el.querySelector(".g-card");
    const bh = b.offsetHeight;
    if (y + h + bh + 24 > H && y < bh + 24) h = Math.max(60, H - y - bh - 24);   // petit écran : on éclaire seulement le haut de l'élément
    Object.assign(hole.style, { left: x + "px", top: y + "px", width: w + "px", height: h + "px" });
    const below = H - (y + h) - 14;
    b.style.top = Math.max(10, Math.min(H - bh - 10, below >= bh + 10 ? y + h + 14 : y - bh - 14)) + "px";
  }
  function bubble(s, target) {
    G.el = target;
    let el = layer();
    if (!el) { card(""); el = layer(); }
    el.className = "tuto spot";
    el.innerHTML = `<button class="g-hole" data-g="next" aria-label="${esc(s.t)}"></button><div class="g-card" aria-live="polite"><h2>${esc(s.t)}</h2><p>${esc(s.p)}</p>
      <div class="g-foot"><button class="btn ghost sm" data-g="skip">${esc(tx("Passer", "Skip"))}</button>${dots()}<button class="btn sm" data-g="next">${esc(tx("Suivant", "Next"))} ${icon("right", "xs")}</button></div></div>`;
    place(); el.querySelector(".g-card [data-g=next]").focus({ preventScroll: true });
  }

  async function show() {
    const me = G, s = G.steps[G.i];
    if (!s) return close();
    if (s.intro) return intro();
    if (s.end) { G.el = null; return end(); }
    G.busy = true;
    if (location.hash.split("?")[0].replace(/^#\/?$/, "#/").replace(/^$/, "#/") !== s.page.split("?")[0]) { G.moving = Date.now(); nav(s.page); await wait(450); }
    if (G !== me) return;
    /* Le texte biblique peut mettre un instant à arriver ; s'il n'arrive pas (hors ligne), on passe à la suite */
    let target = null;
    for (let k = 0; k < (s.slow ? 30 : 6) && !target; k++) { if (s.before) s.before(); target = s.el(); if (!target) await wait(120); if (G !== me) return; }
    if (!target) { G.busy = false; G.i++; return show(); }
    const r = target.getBoundingClientRect();
    if (r.top < 70 || r.bottom > innerHeight - 70) { target.scrollIntoView({ block: "center", behavior: "instant" }); await wait(60); }
    if (G !== me) return;
    bubble(s, target);
    await wait(260); if (G === me) { place(); G.busy = false; }   // après l'arrivée animée de la page
  }
  function next() {
    if (!G || G.busy) return;
    const s = G.steps[G.i], el = G.el;
    if (s.end) return close();
    if (s.act && el) s.act(el); else document.querySelector('#selbar [data-act="sel-close"]')?.click();
    G.i++; show();
  }
  document.addEventListener("click", ev => {
    const b = ev.target.closest("[data-g]"); if (!b || !G) return;
    ev.stopPropagation(); if (b.dataset.g === "skip") close(); else next();
  }, true);
  document.addEventListener("keydown", ev => { if (G && ev.key === "Escape") close(); });
  addEventListener("popstate", () => { if (G && Date.now() - (G.moving || 0) > 1200) close("stay"); });   // bouton « retour » du téléphone
  addEventListener("resize", place); addEventListener("scroll", place, { passive: true });

  window.Guide = {
    get on() { return !!G; },
    start() { if (G) return; closeSheet(); document.body.classList.add("guiding"); G = { i: 0, steps: STEPS(), el: null }; show(); }
  };
})();
