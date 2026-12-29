/* ══════════ Philapp — noyau : état, utilitaires, plan, voix, réveil ══════════ */
(function () {
  const KEY = "philapp:v1";
  const DEFAULTS = {
    onboarded: false, name: "", assembly: "CMP Lubumbashi", photo: "",
    lang: (navigator.language || "fr").startsWith("en") ? "en" : "fr",
    plan: "fr", version: "", theme: "auto", size: 18, rate: 1, showStrong: true, uiScale: 1, lh: 1.8, font: "serif", voiceName: "", user: null,
    done: {}, introSeen: {}, notes: [], hl: {}, fav: {}, mem: {}, last: null,
    alarm: { on: false, time: "05:30", days: [0, 1, 2, 3, 4, 5, 6], sound: true, voice: true, lastFired: "", snoozeUntil: 0 },
    alarmLog: []
  };
  let S;
  try { S = Object.assign({}, DEFAULTS, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) { S = Object.assign({}, DEFAULTS); }
  S.alarm = Object.assign({}, DEFAULTS.alarm, S.alarm || {});
  if (!S.version) S.version = S.lang === "en" ? "KJV" : "FRLSG";
  if (S.uiScale === 1.1) S.uiScale = 1.25; // ancien réglage « Grande », presque invisible
  window.S = S;
  window.save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };

  /* ---------- i18n ---------- */
  window.t = (k, vars) => {
    let s = (I18N[S.lang] && I18N[S.lang][k]) ?? I18N.fr[k] ?? k;
    if (vars && typeof s === "string") for (const v in vars) s = s.replace("{" + v + "}", vars[v]);
    return s;
  };
  window.esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  /* Liens venant du tableau de bord : seuls http(s), mail, téléphone, WhatsApp et liens internes sont permis */
  window.safeUrl = u => { const s = String(u ?? "").trim(); const k = s.replace(/[\x00-\x20]/g, ""); return /^[a-z][a-z0-9+.-]*:/i.test(k) && !/^(https?|mailto|tel|sms|whatsapp):/i.test(k) ? "#" : s; };
  window.$ = (sel, root = document) => root.querySelector(sel);
  window.$$ = (sel, root = document) => [...root.querySelectorAll(sel)];

  /* ---------- Thème ---------- */
  window.applyTheme = () => {
    const r = document.documentElement;
    const dark = S.theme === "dark" || (S.theme === "auto" && matchMedia("(prefers-color-scheme: dark)").matches);
    r.setAttribute("data-theme", dark ? "dark" : "light");
    r.style.setProperty("--read-size", S.size * (S.uiScale || 1) + "px");
    r.style.setProperty("--read-lh", S.lh || 1.8);
    r.style.setProperty("--ui-scale", S.uiScale || 1); r.classList.toggle("txt-l", S.uiScale > 1);
    r.lang = S.lang;
    const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = dark ? "#14110E" : "#FBF7F1";
  };

  /* ---------- Livres & références ---------- */
  window.bookName = (b, lang = S.lang) => BOOKS[b - 1] ? BOOKS[b - 1][lang === "en" ? 1 : 0] : "";
  const vlang = () => versionById(S.version).lang;
  window.refLabel = (p, lang = S.lang) => {
    if (typeof p === "string") p = parseRef(p);
    if (!p) return "";
    let s = bookName(p.b, lang) + " " + p.c;
    if (p.v1) s += ":" + p.v1 + (p.v2 && p.v2 !== p.v1 ? "-" + p.v2 : "");
    return s;
  };
  const ranges = chs => {
    const out = []; let a = chs[0], z = chs[0];
    for (let i = 1; i <= chs.length; i++) {
      if (chs[i] === z + 1) { z = chs[i]; continue; }
      out.push(a === z ? "" + a : a + "–" + z); a = z = chs[i];
    }
    return out.join(", ");
  };

  /* ---------- Plan ---------- */
  const DIM = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  window.PLAN_YEAR = 2027;
  window.MONTHS = {
    fr: ["Janvier", "Février", "Mars", "Avril", "Mai", "Juin", "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"],
    en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]
  };
  window.planEntry = (m, d, plan = S.plan) => (GUIDE[plan][m] || [])[d - 1] || null;
  /* Heure de début du « jour » choisie dans le tableau de bord (0 = minuit) */
  window.appNow = () => new Date(Date.now() - ((+(window.APP_SETTINGS || {}).dayStartHour) || 0) * 36e5);
  window.todayMD = (date = appNow()) => {
    let m = date.getMonth(), d = date.getDate();
    if (m === 1 && d === 29) d = 28;
    return { m, d };
  };
  window.doneKey = (m, d, plan = S.plan) => `${plan}:${m + 1}-${d}`;
  window.isDone = (m, d, plan) => !!S.done[doneKey(m, d, plan)];
  window.readingLabel = (e, lang = S.lang) => {
    if (!e) return "";
    if (e.c) return t("catchup");
    return e.p.map(([b, chs]) => bookName(b, lang) + " " + ranges(chs)).join(" · ");
  };
  window.verseOfDay = (m, d) => {
    /* Verset programmé par l'église dans le tableau de bord */
    const ov = (window.APP_SETTINGS || {}).vod;
    if (ov) { const key = `${appNow().getFullYear()}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`; const r = ov[key] && parseRef(ov[key]); if (r) return r; }
    const e = planEntry(m, d, "fr");
    if (e && e.v) return parseRef(e.v);
    // jour de rattrapage : verset clé du livre en cours
    for (let k = d - 1; k > 0; k--) { const p = planEntry(m, k, "fr"); if (p && p.p) { const c = GUIDE.cards.fr[p.p[0][0]]; if (c && c.keyRef) return parseRef(c.keyRef); } }
    return parseRef("Apocalypse 3:8");
  };
  window.monthBooks = (m, plan = S.plan) => {
    const set = [];
    (GUIDE[plan][m] || []).forEach(e => (e.p || []).forEach(([b]) => { if (!set.includes(b)) set.push(b); }));
    return set;
  };
  window.planStats = (plan = S.plan) => {
    let days = 0, chapters = 0, total = 0;
    GUIDE[plan].forEach((month, m) => month.forEach((e, i) => {
      if (e.c) return; total++;
      if (isDone(m, i + 1, plan)) { days++; if (!e.m) e.p.forEach(([, chs]) => chapters += chs.length); }
    }));
    // série : jours consécutifs (dates réelles) dont la lecture est faite ; un jour de rattrapage ne casse pas la série
    let streak = 0, best = 0, run = 0;
    const d = new Date(); d.setHours(12);
    const { m: m0, d: d0 } = todayMD(d);
    if (!isDone(m0, d0, plan)) d.setDate(d.getDate() - 1);
    for (let i = 0; i < 400; i++) {
      const { m, d: dd } = todayMD(d);
      const e = planEntry(m, dd, plan);
      if (e && e.c) { d.setDate(d.getDate() - 1); continue; }
      if (isDone(m, dd, plan)) streak++; else break;
      d.setDate(d.getDate() - 1);
    }
    GUIDE[plan].forEach((month, m) => month.forEach((e, i) => {
      if (e.c) return;
      if (isDone(m, i + 1, plan)) { run++; best = Math.max(best, run); } else run = 0;
    }));
    return { days, chapters, total, streak, best: Math.max(best, streak) };
  };
  window.DIM = DIM;

  /* ---------- Toast / feuilles ---------- */
  let toastT;
  window.toast = msg => {
    $$(".toast").forEach(n => n.remove());
    const n = document.createElement("div"); n.className = "toast"; n.setAttribute("role", "status"); n.textContent = msg;
    document.body.appendChild(n); clearTimeout(toastT); toastT = setTimeout(() => n.remove(), 2600);
  };
  window.sheet = (html, opts = {}) => {
    closeSheet();
    const scrim = document.createElement("div"); scrim.className = "scrim"; scrim.dataset.sheet = "1";
    const el = document.createElement("div"); el.className = "sheet"; el.dataset.sheet = "1"; el.setAttribute("role", "dialog");
    el.innerHTML = `<div class="grab"></div>` + html;
    scrim.onclick = () => { closeSheet(); opts.onClose && opts.onClose(); };
    document.body.append(scrim, el);
    return el;
  };
  window.closeSheet = () => $$("[data-sheet]").forEach(n => n.remove());

  window.copyText = async s => { try { await navigator.clipboard.writeText(s); toast(t("copied")); } catch (e) { toast(s); } };
  window.shareText = async (text, title = "Philapp") => {
    if (navigator.share) { try { await navigator.share({ title, text }); return; } catch (e) { if (e.name === "AbortError") return; } }
    copyText(text);
  };
  window.download = (name, content, type = "text/plain") => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([content], { type }));
    a.download = name; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  };

  /* ---------- Voix (synthèse vocale) ---------- */
  /* L'église a choisi des voix d'homme : on les met en premier et on ne propose pas les voix de femme connues */
  const MAN = /\b(henri|r[eé]my|claude|paul|thomas|guy|ryan|daniel|david|mark|george|alain|nicolas|eric|brian|christopher|roger|steffan|andrew|james|alex|fred|aaron|arthur|gerard|j[eé]r[oô]me|antoine|fabrice|jean|thierry|jacques|rafiki|daudi|male)\b/i;
  const WOMAN = /\b(denise|vivienne|[eé]lo[iï]se|hortense|julie|am[eé]lie|audrey|aur[eé]lie|marie|virginie|chantal|sylvie|charline|ariane|caroline|brigitte|c[eé]leste|coralie|jacqueline|jos[eé]phine|yvette|aria|jenny|sonia|libby|maisie|zira|hazel|susan|samantha|karen|moira|tessa|victoria|kate|serena|ava|allison|emma|michelle|ana|zuri|rehema|female)\b/i;
  const Speech = {
    on: false, queue: [], idx: 0, onVerse: null, onEnd: null,
    voiceFor(lang) {
      const vs = speechSynthesis.getVoices();
      const want = lang === "en" ? "en" : lang === "sw" ? "sw" : "fr";
      const mine = S.voiceName && vs.find(v => v.name === S.voiceName && v.lang.toLowerCase().startsWith(want));
      if (mine) return mine;
      return Speech.ranked(want)[0] || null;
    },
    /* Classe les voix de la plus naturelle Ã  la plus robotique */
    ranked(want) {
      const score = v => (/natural|neural|online|premium|enhanced|wavenet/i.test(v.name) ? 40 : 0) + (/google/i.test(v.name) ? 20 : 0)
        + (MAN.test(v.name) ? 60 : WOMAN.test(v.name) ? -30 : 0) + (v.localService ? 0 : 5)
        + (/-(FR|CD|BE|CA)/i.test(v.lang) ? 2 : 0) - (/espeak|compact|robot/i.test(v.name) ? 50 : 0);
      const all = speechSynthesis.getVoices().filter(v => v.lang.toLowerCase().startsWith(want)).sort((a, b) => score(b) - score(a));
      const men = all.filter(v => !WOMAN.test(v.name) || v.name === S.voiceName);
      return men.length ? men : all;
    },
    speak(items, { lang = vlang(), onVerse, onEnd, rate } = {}) {
      if (!("speechSynthesis" in window)) { toast("Synthèse vocale indisponible sur cet appareil"); return; }
      this.stop();
      this.queue = items; this.idx = 0; this.on = true; this.onVerse = onVerse; this.onEnd = onEnd;
      this.lang = lang; this.rate = rate || S.rate;
      this.next();
    },
    next() {
      if (!this.on) return;
      if (this.idx >= this.queue.length) { this.on = false; this.onEnd && this.onEnd(); return; }
      const it = this.queue[this.idx], q = this.queue;
      const step = () => { if (this.queue !== q || !this.on) return; this.idx++; this.next(); }; // ignore la fin d'une lecture déjà interrompue
      const u = new SpeechSynthesisUtterance(it.text);
      const v = this.voiceFor(this.lang); if (v) u.voice = v;
      u.lang = v ? v.lang : (this.lang === "en" ? "en-US" : this.lang === "sw" ? "sw-KE" : "fr-FR");
      u.rate = this.rate * 0.96; u.pitch = 1;
      u.onstart = () => this.onVerse && this.onVerse(it.id);
      u.onend = u.onerror = step;
      speechSynthesis.speak(u);
    },
    stop() { this.on = false; try { speechSynthesis.cancel(); } catch (e) {} this.onVerse && this.onVerse(null); this.onEnd && this.onEnd(); this.onVerse = this.onEnd = null; }
  };
  window.Speech = Speech;
  if ("speechSynthesis" in window) speechSynthesis.onvoiceschanged = () => {};

})();

/* ---------- Identité : lettrage et logos partenaires ---------- */
window.wordmark = (cls = "") => `<span class="wordmark ${cls}" role="img" aria-label="Philapp"><span class="wm" aria-hidden="true">Phil<span class="a">app</span></span><svg class="sw" viewBox="0 0 240 22" preserveAspectRatio="none" aria-hidden="true"><path d="M3 17C62 3 148 1 214 8 150 6 66 9 3 17Z"/><path d="M226 1.5c3.4 3.9 5 6.6 4.6 9.3-.4 2.6-2.3 4.1-4.6 4.1s-4.2-1.5-4.6-4.1c-.4-2.7 1.2-5.4 4.6-9.3Z"/></svg></span>`;
window.partners = () => `<footer class="partners" aria-label="CMP Lubumbashi · Cénacle">
  <div class="pg"><img src="icons/partners/logo_cmp.png" alt="CMP Lubumbashi"><img src="icons/partners/logo_ad.png" alt="Assemblées de Dieu"><img src="icons/partners/logo_cenacle.png" alt="Cénacle"></div>
  <p>© ${new Date().getFullYear()} Centre Missionnaire Philadelphie Lubumbashi · Le Cénacle<br>${S.lang === "en" ? "All rights reserved" : "Tous droits réservés"}</p>
</footer>`;
