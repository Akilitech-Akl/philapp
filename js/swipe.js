/* ══════════ Philapp — changer de chapitre ou d'onglet en glissant le doigt ══════════
   Vers la gauche : chapitre suivant. Vers la droite : chapitre précédent.
   La page suit le doigt ; le défilement vertical reste celui du téléphone (touch-action: pan-y). */
(function () {
  const tx = (fr, e) => S.lang === "en" ? e : fr;
  const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const wait = ms => new Promise(r => setTimeout(r, ms));
  function near(b, c, dir) {
    c += dir;
    if (c < 1) return b > 1 ? [b - 1, BOOKS[b - 2][4]] : null;
    if (c > BOOKS[b - 1][4]) return b < 66 ? [b + 1, 1] : null;
    return [b, c];
  }
  /* Ce qu'on fait glisser, selon la page */
  function context() {
    const m = location.hash.match(/^#\/bible\/(\d+)\/(\d+)/);
    if (m) {
      const el = document.querySelector("article.reader");
      return el && { find: () => document.querySelector("article.reader"), to: d => near(+m[1], +m[2], d), go: n => nav(`#/bible/${n[0]}/${n[1]}`) };
    }
    if (/^#\/read\//.test(location.hash)) {   // lecture du jour : les chapitres se suivent sur la même page
      const all = [...document.querySelectorAll("#reader > section")];
      if (!all.length) return null;
      let i = 0; all.forEach((s, k) => { if (s.getBoundingClientRect().top < 140) i = k; });
      return { find: () => document.getElementById("reader"), to: d => { const s = all[i + d], x = s && s.querySelector(".text"); return x ? [+x.dataset.b, +x.dataset.c, s] : null; },
        go: n => window.scrollTo({ top: n[2].getBoundingClientRect().top + scrollY - 64, behavior: "instant" }) };
    }
    /* Écrans à onglets : le voisin de l'onglet actif */
    const T = [["#/media", ".tabs [data-tab]", "#media-body"], ["#/favorites", ".seg3 button", "#swipe-zone"], ["#/journal", "#nmonths .chip", "#swipe-zone"], ["#/plan", "#months .mcard", "#swipe-zone"]]
      .find(x => location.hash.split("?")[0] === x[0]);
    if (T) {
      const tabs = [...document.querySelectorAll(T[1])], i = tabs.findIndex(x => x.classList.contains("on"));
      if (i < 0 || !document.querySelector(T[2])) return null;
      return { find: () => document.querySelector(T[2]), to: d => tabs[i + d] ? [0, 0, tabs[i + d]] : null,
        label: n => ((n[2].querySelector(".mn") || n[2]).firstChild.nodeType === 3 || n[2].querySelector(".mn") ? (n[2].querySelector(".mn") || n[2].firstChild).textContent : n[2].textContent).trim(),
        go: n => {
          n[2].click();
          document.querySelectorAll(".enter").forEach(e => e.classList.remove("enter"));   // pas de seconde animation
          const z = document.querySelector(T[2]), top = z && z.getBoundingClientRect().top;
          if (z && top < 0) window.scrollTo({ top: Math.max(0, top + scrollY - 130), behavior: "instant" });
        } };
    }
    return null;
  }
  function pill(n, dir, ready, label) {
    let p = document.getElementById("swipe-pill");
    if (!n) { p && p.remove(); return; }
    if (!p) { p = document.createElement("div"); p.id = "swipe-pill"; document.body.appendChild(p); }
    p.className = (dir > 0 ? "r" : "l") + (ready ? " ready" : "");
    p.textContent = label ? label(n) : `${bookName(n[0])} ${n[1]}`;
  }
  let busy = false;
  async function slide(cx, n, dir) {
    if (busy) return; busy = true;
    const W = innerWidth, quick = calm();
    try {
      const el = cx.find();
      if (!quick) { el.style.transition = "transform .17s ease-in"; el.style.transform = `translate3d(${-dir * W}px,0,0)`; await wait(170); }
      pill();
      window.__slide = true; cx.go(n); window.__slide = false;
      if (el.isConnected) { el.style.transition = "none"; el.style.transform = ""; }
      const nx = cx.find();
      if (!quick && nx) {
        nx.classList.add("slid"); nx.style.transition = "none"; nx.style.transform = `translate3d(${dir * W}px,0,0)`;
        void nx.offsetWidth;
        nx.style.transition = "transform .26s cubic-bezier(.2,.8,.25,1)"; nx.style.transform = "translate3d(0,0,0)";
        await wait(270); nx.style.transition = nx.style.transform = "";
      }
    } finally { window.__slide = false; busy = false; }
  }
  const covered = () => document.querySelector("#picker, #bigplayer, #tuto, .lightbox, .sheet, .scrim, #selbar");

  let g = null;
  function cancel() { if (!g) return; const el = g.on && g.cx.find(); g = null; pill(); if (el) { el.style.transition = "transform .22s ease-out"; el.style.transform = "translate3d(0,0,0)"; setTimeout(() => { if (!busy) el.style.transition = el.style.transform = ""; }, 230); } }
  document.addEventListener("touchstart", e => {
    if (g) cancel();
    if (busy || e.touches.length !== 1 || !e.target.closest(".reader, .swipe-zone") || e.target.closest(".reader") && e.target.closest("button") || e.target.closest("textarea, input, select, iframe, audio, .chips, .hscroll, .mcards") || covered()) return;
    const p = e.touches[0];
    if (p.clientX < 24 || p.clientX > innerWidth - 24) return;   // bords : geste « retour » du téléphone
    const cx = context(); if (cx) g = { cx, x: p.clientX, y: p.clientY, t: e.timeStamp, dx: 0, on: false };
  }, { passive: true });
  document.addEventListener("touchmove", e => {
    if (!g) return;
    if (e.touches.length !== 1 || !(getSelection() || {}).isCollapsed && getSelection().toString()) return cancel();
    const dx = e.touches[0].clientX - g.x, dy = e.touches[0].clientY - g.y;
    if (!g.on) {
      if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) { g = null; return; }
      if (Math.abs(dx) < 14 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
      g.on = true; g.x += Math.sign(dx) * 14;
    }
    g.dx = e.touches[0].clientX - g.x;
    const dir = g.dx < 0 ? 1 : -1, n = g.cx.to(dir), el = g.cx.find();
    if (!el) { g = null; return; }
    el.style.transition = "none"; el.style.transform = `translate3d(${n ? g.dx : g.dx * .2}px,0,0)`;
    pill(n, dir, Math.abs(g.dx) > innerWidth * .24, g.cx.label);
  }, { passive: true });
  document.addEventListener("touchend", e => {
    if (!g) return;
    if (!g.on) { g = null; return; }
    const { dx, cx, t } = g, dir = dx < 0 ? 1 : -1, n = cx.to(dir), v = Math.abs(dx) / Math.max(1, e.timeStamp - t);
    if (n && (Math.abs(dx) > innerWidth * .24 || (Math.abs(dx) > 40 && v > .45))) { g = null; slide(cx, n, dir); } else cancel();
  }, { passive: true });
  document.addEventListener("touchcancel", cancel, { passive: true });

  window.Swipe = {
    /* Boutons ‹ › : même mouvement que le doigt */
    go(dir) { const cx = context(), n = cx && cx.to(dir); if (n) slide(cx, n, dir); },
    /* Les deux chapitres voisins sont préparés pour qu'ils s'affichent sans attendre */
    ready(b, c) {
      setTimeout(async () => {
        for (const d of [1, -1]) { const n = near(b, c, d); if (!n || !location.hash.startsWith(`#/bible/${b}/${c}`)) return; try { await Bible.chapter(S.version, n[0], n[1]); } catch (e) { return; } }
      }, 900);
      if (!S.swipeHint && matchMedia("(pointer: coarse)").matches) { S.swipeHint = 1; save(); setTimeout(() => toast(tx("Glissez le doigt pour changer de chapitre", "Swipe to change chapter")), 1500); }
    }
  };
})();
