/* ══════════ Philapp — noyau : état, utilitaires, plan, voix, réveil ══════════ */
(function () {
  const KEY = "philapp:v1";
  const DEFAULTS = {
    onboarded: false, name: "", assembly: "CMP Lubumbashi", photo: "",
    lang: (navigator.language || "fr").startsWith("en") ? "en" : "fr",
    plan: "fr", version: "", theme: "auto", size: 19, rate: 1, showStrong: true,
    done: {}, notes: [], hl: {}, fav: {}, last: null,
    alarm: { on: false, time: "05:30", days: [0, 1, 2, 3, 4, 5, 6], sound: true, voice: true, lastFired: "", snoozeUntil: 0 },
    alarmLog: []
  };
  let S;
  try { S = Object.assign({}, DEFAULTS, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) { S = Object.assign({}, DEFAULTS); }
  S.alarm = Object.assign({}, DEFAULTS.alarm, S.alarm || {});
  if (!S.version) S.version = S.lang === "en" ? "KJV" : "FRLSG";
  window.S = S;
  window.save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };

  /* ---------- i18n ---------- */
  window.t = (k, vars) => {
    let s = (I18N[S.lang] && I18N[S.lang][k]) ?? I18N.fr[k] ?? k;
    if (vars && typeof s === "string") for (const v in vars) s = s.replace("{" + v + "}", vars[v]);
    return s;
  };
  window.esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  window.$ = (sel, root = document) => root.querySelector(sel);
  window.$$ = (sel, root = document) => [...root.querySelectorAll(sel)];

  /* ---------- Thème ---------- */
  window.applyTheme = () => {
    const r = document.documentElement;
    if (S.theme === "auto") r.removeAttribute("data-theme"); else r.setAttribute("data-theme", S.theme);
    r.style.setProperty("--read-size", S.size + "px");
    r.lang = S.lang;
    const dark = S.theme === "dark" || (S.theme === "auto" && matchMedia("(prefers-color-scheme: dark)").matches);
    const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = dark ? "#070D1F" : "#F5F6FA";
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
  window.todayMD = (date = new Date()) => {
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
  const Speech = {
    on: false, queue: [], idx: 0, onVerse: null, onEnd: null,
    voiceFor(lang) {
      const vs = speechSynthesis.getVoices();
      const want = lang === "en" ? "en" : lang === "sw" ? "sw" : "fr";
      return vs.find(v => v.lang.toLowerCase().startsWith(want) && /google|natural|neural|premium/i.test(v.name)) || vs.find(v => v.lang.toLowerCase().startsWith(want)) || null;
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
      const it = this.queue[this.idx];
      const u = new SpeechSynthesisUtterance(it.text);
      const v = this.voiceFor(this.lang); if (v) u.voice = v;
      u.lang = v ? v.lang : (this.lang === "en" ? "en-US" : this.lang === "sw" ? "sw-KE" : "fr-FR");
      u.rate = this.rate;
      u.onstart = () => this.onVerse && this.onVerse(it.id);
      u.onend = () => { this.idx++; this.next(); };
      u.onerror = () => { this.idx++; this.next(); };
      speechSynthesis.speak(u);
    },
    stop() { this.on = false; try { speechSynthesis.cancel(); } catch (e) {} this.onVerse && this.onVerse(null); this.onEnd && this.onEnd(); this.onVerse = this.onEnd = null; }
  };
  window.Speech = Speech;
  if ("speechSynthesis" in window) speechSynthesis.onvoiceschanged = () => {};

  /* ---------- Réveil ---------- */
  let ctx, chimeTimer;
  function chime() {
    try {
      ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
      const notes = [659.25, 783.99, 987.77, 1318.5];
      notes.forEach((f, i) => {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = "sine"; o.frequency.value = f;
        const t0 = ctx.currentTime + i * 0.28;
        g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(0.22, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.8);
        o.connect(g).connect(ctx.destination); o.start(t0); o.stop(t0 + 1.9);
      });
    } catch (e) {}
  }
  window.Alarm = {
    open: false,
    async ring(test) {
      if (this.open) return;
      this.open = true;
      const now = new Date();
      const { m, d } = todayMD(now);
      const vref = verseOfDay(m, d);
      const e = planEntry(m, d);
      const el = document.createElement("div");
      el.className = "alarm"; el.id = "alarm";
      el.innerHTML = `
        <div class="lbl">${esc(t("alarm"))}</div>
        <div class="clock">${now.toTimeString().slice(0, 5)}</div>
        <div class="muted" style="color:#B9C5E8;margin-top:8px">${esc(t("good_morning"))}${S.name ? ", " + esc(S.name.split(" ")[0]) : ""}</div>
        <div class="mid">
          <div class="ring"><svg viewBox="0 0 24 24" width="46" height="46" aria-hidden="true"><path d="M12 3c3.5 4 5.5 7 5 10.5-.5 3.5-2.7 6-5 6s-4.5-2.5-5-6C6.5 10 8.5 7 12 3Z" fill="#D9A441"/><path d="M12 11c1.4 1.6 2 2.9 1.8 4.2-.2 1.3-1 2.1-1.8 2.1s-1.6-.8-1.8-2.1C10 13.9 10.6 12.6 12 11Z" fill="#0B1F4D" opacity=".35"/></svg></div>
          <blockquote style="margin-top:28px" id="al-text"><span class="skeleton" style="display:block;opacity:.3"></span></blockquote>
          <div class="ref">${esc(refLabel(vref))} · ${esc(versionById(S.version).short)}</div>
          <div class="todo">${esc(t("reading_of_day"))} : ${esc(readingLabel(e))}</div>
        </div>
        <div class="acts">
          <button class="btn ghost" data-a="listen">${icon("speaker", "sm")} ${esc(t("listen_again"))}</button>
          <button class="btn ghost" data-a="snooze">${icon("alarm", "sm")} ${esc(t("snooze"))}</button>
          <button class="btn stop" data-a="start">${icon("book", "sm")} ${esc(t("stop_alarm"))}</button>
          <button class="btn ghost" data-a="stop" style="grid-column:1/-1;height:44px;border:0">${esc(t("dismiss"))}</button>
        </div>`;
      document.body.appendChild(el);
      let text = "";
      try { text = (await Bible.verses(S.version, vref)).map(x => Bible.clean(x.t)).join(" "); } catch (err) { text = ""; }
      $("#al-text", el).textContent = text ? "« " + text + " »" : refLabel(vref);
      const say = () => Speech.speak([{ id: 0, text: `${S.lang === "en" ? "Verse of the day" : "Verset du jour"}. ${refLabel(vref, vlang())}. ${text}. ${t("reading_of_day")} : ${readingLabel(e, vlang())}.` }]);
      if (S.alarm.sound) { chime(); chimeTimer = setInterval(chime, 4500); }
      if (S.alarm.voice) setTimeout(() => { clearInterval(chimeTimer); say(); }, S.alarm.sound ? 6000 : 300);
      const close = (kind) => {
        clearInterval(chimeTimer); Speech.stop(); el.remove(); this.open = false;
        if (!test) { S.alarmLog.unshift({ at: Date.now(), ref: refLabel(vref, "fr"), kind }); S.alarmLog = S.alarmLog.slice(0, 120); save(); }
      };
      el.addEventListener("click", ev => {
        const a = ev.target.closest("[data-a]"); if (!a) return;
        const k = a.dataset.a;
        if (k === "listen") { clearInterval(chimeTimer); say(); }
        if (k === "snooze") { S.alarm.snoozeUntil = Date.now() + 10 * 60 * 1000; save(); close("snooze"); toast(t("snoozed")); }
        if (k === "start") { close("read"); location.hash = `#/read/${m + 1}/${d}`; }
        if (k === "stop") close("stop");
      });
    },
    check() {
      const a = S.alarm; if (!a.on) return;
      const now = new Date();
      const ymd = now.toISOString().slice(0, 10);
      if (a.snoozeUntil && Date.now() >= a.snoozeUntil) { a.snoozeUntil = 0; save(); this.fire(); return; }
      if (a.lastFired === ymd || !a.days.includes(now.getDay())) return;
      const [h, mi] = a.time.split(":").map(Number);
      const target = new Date(now); target.setHours(h, mi, 0, 0);
      const diff = now - target;
      if (diff >= 0 && diff < 20 * 60 * 1000) { a.lastFired = ymd; save(); this.fire(); }
    },
    async fire() {
      if (document.hidden && "Notification" in window && Notification.permission === "granted") {
        const { m, d } = todayMD();
        const reg = await navigator.serviceWorker?.getRegistration();
        const body = `${refLabel(verseOfDay(m, d))} · ${t("reading_of_day")} : ${readingLabel(planEntry(m, d))}`;
        if (reg) reg.showNotification(t("good_morning"), { body, icon: "icons/icon-192.png", badge: "icons/icon-192.png", tag: "philapp-alarm", requireInteraction: true, data: { url: "#/alarm" } });
      }
      this.ring(false);
    },
    ics() {
      const a = S.alarm;
      const [h, mi] = a.time.split(":").map(Number);
      const pad = n => String(n).padStart(2, "0");
      const start = new Date(); start.setHours(12, 0, 0, 0);
      const end = new Date(PLAN_YEAR, 11, 31, 12);
      const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//CMP Lubumbashi//Philapp//FR", "CALSCALE:GREGORIAN", "X-WR-CALNAME:Philapp · Lecture biblique"];
      const stamp = new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
      const fold = s => s.replace(/[\\;,]/g, m => "\\" + m).replace(/\n/g, "\\n");
      let n = 0;
      for (let d = new Date(start); d <= end && n < 400; d.setDate(d.getDate() + 1)) {
        if (!a.days.includes(d.getDay())) continue;
        const { m, d: dd } = todayMD(d);
        const e = planEntry(m, dd); if (!e) continue;
        const ymd = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
        const dt = `${ymd}T${pad(h)}${pad(mi)}00`;
        const endT = `${ymd}T${pad(h)}${pad(Math.min(mi + 30, 59))}00`;
        const sum = (e.c ? t("catchup") : t("reading_of_day") + " · " + readingLabel(e));
        const desc = `${t("verse_of_day")} : ${refLabel(verseOfDay(m, dd))}\n${location.origin + location.pathname}#/read/${m + 1}/${dd}`;
        lines.push("BEGIN:VEVENT", `UID:philapp-${S.plan}-${ymd}@cmp-lubumbashi`, `DTSTAMP:${stamp}`, `DTSTART:${dt}`, `DTEND:${endT}`,
          `SUMMARY:${fold(sum)}`, `DESCRIPTION:${fold(desc)}`, "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${fold(sum)}`, "TRIGGER:PT0M", "END:VALARM", "END:VEVENT");
        n++;
      }
      lines.push("END:VCALENDAR");
      download("philapp-lecture-quotidienne.ics", lines.join("\r\n"), "text/calendar");
    }
  };
  setInterval(() => Alarm.check(), 15000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) Alarm.check(); });
})();
