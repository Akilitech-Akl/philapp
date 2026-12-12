/* ══════════ Philapp — noyau : état, utilitaires, plan, voix, réveil ══════════ */
(function () {
  const KEY = "philapp:v1";
  const DEFAULTS = {
    onboarded: false, name: "", assembly: "CMP Lubumbashi", photo: "",
    lang: (navigator.language || "fr").startsWith("en") ? "en" : "fr",
    plan: "fr", version: "", theme: "auto", size: 18, rate: 1, showStrong: true, uiScale: 1, lh: 1.8, font: "serif", voiceName: "", user: null,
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
  /* Liens venant du tableau de bord : seuls http(s), mail, téléphone, WhatsApp et liens internes sont permis */
  window.safeUrl = u => { const s = String(u ?? "").trim(); const k = s.replace(/[\x00-\x20]/g, ""); return /^[a-z][a-z0-9+.-]*:/i.test(k) && !/^(https?|mailto|tel|sms|whatsapp):/i.test(k) ? "#" : s; };
  window.$ = (sel, root = document) => root.querySelector(sel);
  window.$$ = (sel, root = document) => [...root.querySelectorAll(sel)];

  /* ---------- Thème ---------- */
  window.applyTheme = () => {
    const r = document.documentElement;
    const dark = S.theme === "dark" || (S.theme === "auto" && matchMedia("(prefers-color-scheme: dark)").matches);
    r.setAttribute("data-theme", dark ? "dark" : "light");
    r.style.setProperty("--read-size", S.size + "px");
    r.style.setProperty("--read-lh", S.lh || 1.8);
    r.style.setProperty("--ui-scale", S.uiScale || 1);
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
        + (/denise|vivienne|henri|eloise|remy|aria|jenny|guy|sonia|libby/i.test(v.name) ? 10 : 0) + (v.localService ? 0 : 5)
        + (/-(FR|CD|BE|CA)/i.test(v.lang) ? 2 : 0) - (/espeak|compact|robot/i.test(v.name) ? 50 : 0);
      return speechSynthesis.getVoices().filter(v => v.lang.toLowerCase().startsWith(want)).sort((a, b) => score(b) - score(a));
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
      u.rate = this.rate * 0.96; u.pitch = 1;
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
  /* Application Android 4.0 (réveil natif) : elle ouvre le site avec ?app=android4.
     Le réveil du téléphone sonne alors même application fermée (voir native/). */
  try { if (new URLSearchParams(location.search).get("app") === "android4") sessionStorage.setItem("philapp:native", "4"); } catch (e) {}
  window.NATIVE_APP = sessionStorage.getItem("philapp:native") || (document.referrer.indexOf("android-app://cd.cmplubumbashi.philapp") === 0 ? "twa" : "");
  window.nativeAlarmUrl = () => {
    const a = S.alarm, vl = (versionById(S.version) || {}).lang;
    const q = new URLSearchParams({ on: "1", t: a.time, days: a.days.join(","), lang: vl === "en" ? "en" : "fr", plan: S.plan === "en" ? "en" : "fr", name: S.name || "" });
    return `intent://reveil?${q}#Intent;scheme=philapp;package=cd.cmplubumbashi.philapp;S.browser_fallback_url=${encodeURIComponent(location.origin + location.pathname + "android/")};end`;
  };
  window.Alarm = {
    open: false,
    /* Réveil audio : une courte sonnerie, puis la lecture du jour commence
       d'elle-même, verset après verset (ex. « Psaume 1 » → v.1, v.2…). */
    async ring(test) {
      if (this.open) return;
      this.open = true;
      const now = appNow();
      const { m, d } = todayMD(now);
      const vref = verseOfDay(m, d);
      const e = planEntry(m, d);
      const lang = vlang();
      const el = document.createElement("div");
      el.className = "alarm"; el.id = "alarm";
      el.innerHTML = `
        <div class="al-top">
          <div class="lbl">${esc(t("alarm"))}</div>
          <div class="clock">${new Date().toTimeString().slice(0, 5)}</div>
          <div class="hi">${esc(t("good_morning"))}${S.name ? ", " + esc(S.name.split(" ")[0]) : ""}</div>
        </div>
        <div class="mid">
          <div class="now"><span class="eq" aria-hidden="true"><i></i><i></i><i></i></span><span id="al-ref">${esc(e && e.c ? t("catchup") : readingLabel(e))}</span></div>
          <blockquote id="al-text"><span class="skeleton" style="display:block;opacity:.3"></span><span class="skeleton" style="display:block;width:70%;opacity:.3"></span></blockquote>
          <div class="al-prog"><i id="al-bar"></i></div>
          <div class="al-player">
            <button class="al-pbtn" data-a="prev" aria-label="${esc(t("prev"))}">${icon("left")}</button>
            <button class="al-pbtn al-main" data-a="toggle" id="al-play" aria-label="${esc(t("listen"))}">${icon("pause", "lg")}</button>
            <button class="al-pbtn" data-a="next" aria-label="${esc(t("next"))}">${icon("right")}</button>
          </div>
          <div class="tap" id="al-tap" hidden>${esc(t("tap_to_listen"))}</div>
        </div>
        <div class="acts">
          <button class="btn ghost" data-a="snooze">${icon("alarm", "sm")} ${esc(t("snooze"))}</button>
          <button class="btn ghost" data-a="stop">${icon("x", "sm")} ${esc(t("dismiss"))}</button>
          <button class="btn stop" data-a="start">${icon("book", "sm")} ${esc(t("stop_alarm"))}</button>
        </div>`;
      document.body.appendChild(el);
      let wake = null;
      try { wake = await navigator.wakeLock?.request("screen"); } catch (err) {}

      /* File de lecture : verset du jour (jour de rattrapage) ou chapitres du jour */
      const items = [];
      const ver = versionById(S.version);
      const chapters = e && e.p ? e.p.flatMap(([b, chs]) => chs.map(c => [b, c])) : [];
      const greet = `${t("wake_hello")}${S.name ? " " + S.name.split(" ")[0] : ""}. `;
      try {
        if (chapters.length) {
          const all = await Promise.all(chapters.map(([b, c]) => Bible.chapter(S.version, b, c).catch(() => [])));
          chapters.forEach(([b, c], i) => {
            const label = refLabel({ b, c }, lang);
            all[i].forEach((x, j) => items.push({ id: items.length, ref: `${label}:${x.v}`, show: Bible.clean(x.t),
              text: (j === 0 ? (items.length === 0 ? greet + t("reading_of_day") + ". " : "") + label + ". " : "") + Bible.clean(x.t) }));
          });
        }
        if (!items.length) {
          const vs = await Bible.verses(S.version, vref);
          const txt = vs.map(x => Bible.clean(x.t)).join(" ");
          items.push({ id: 0, ref: refLabel(vref, lang), show: txt, text: `${greet}${t("verse_of_day")}. ${refLabel(vref, lang)}. ${txt}` });
        }
      } catch (err) {}
      if (!items.length) items.push({ id: 0, ref: refLabel(vref, lang), show: refLabel(vref, lang), text: greet + refLabel(vref, lang) });

      let idx = 0, playing = false, closed = false;
      const show = i => {
        const it = items[i]; if (!it) return;
        $("#al-ref", el).textContent = `${it.ref} · ${ver.short}`;
        const q = $("#al-text", el); q.classList.remove("in"); void q.offsetWidth;
        q.textContent = it.show; q.classList.add("in");
        $("#al-bar", el).style.width = ((i + 1) / items.length * 100).toFixed(1) + "%";
      };
      const setBtn = () => { $("#al-play", el).innerHTML = icon(playing ? "pause" : "play", "lg"); el.classList.toggle("paused", !playing); };
      const play = (from = idx) => {
        if (closed) return;
        clearInterval(chimeTimer);
        idx = Math.max(0, Math.min(from, items.length - 1));
        playing = true; setBtn(); show(idx);
        $("#al-tap", el).hidden = true;
        const run = { done: false };
        this._run = run;
        Speech.speak(items.slice(idx), {
          lang,
          onVerse: id => { if (id == null || run.done) return; idx = id; show(id); },
          onEnd: () => { if (this._run !== run || run.done) return; run.done = true; if (Speech.idx >= Speech.queue.length && playing) { playing = false; setBtn(); } }
        });
        /* Si le navigateur bloque la voix sans geste de l'utilisateur, on invite à toucher l'écran */
        setTimeout(() => { if (!closed && playing && "speechSynthesis" in window && !speechSynthesis.speaking) { playing = false; setBtn(); $("#al-tap", el).hidden = false; } }, 2500);
      };
      const pause = () => { playing = false; if (this._run) this._run.done = true; Speech.stop(); setBtn(); show(idx); };
      show(0);

      if (S.alarm.sound) { chime(); chimeTimer = setInterval(chime, 4500); }
      if (S.alarm.voice) setTimeout(() => play(0), S.alarm.sound ? 2600 : 200);
      else { playing = false; setBtn(); }

      const close = (kind) => {
        closed = true; clearInterval(chimeTimer); if (this._run) this._run.done = true; Speech.stop(); el.remove(); this.open = false;
        try { wake && wake.release(); } catch (err) {}
        if (!test) { S.alarmLog.unshift({ at: Date.now(), ref: readingLabel(e, "fr") || refLabel(vref, "fr"), kind }); S.alarmLog = S.alarmLog.slice(0, 120); save(); }
      };
      el.addEventListener("click", ev => {
        const a = ev.target.closest("[data-a]");
        if (!a) { if (!playing && !$("#al-tap", el).hidden) play(idx); return; }
        const k = a.dataset.a;
        if (k === "toggle") playing ? pause() : play(idx);
        if (k === "prev") play(idx - 1);
        if (k === "next") play(idx + 1);
        if (k === "snooze") { S.alarm.snoozeUntil = Date.now() + 10 * 60 * 1000; save(); close("snooze"); toast(t("snoozed")); }
        if (k === "start") { close("read"); nav(`#/read/${m + 1}/${d}`); }
        if (k === "stop") close("stop");
      });
    },
    check() {
      const a = S.alarm; if (!a.on || (NATIVE_APP === "4" && a.native)) return;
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

/* ---------- Identité : lettrage et logos partenaires ---------- */
window.wordmark = (cls = "") => `<span class="wordmark ${cls}" role="img" aria-label="Philapp"><span class="wm" aria-hidden="true">Phil<span class="a">app</span></span><svg class="sw" viewBox="0 0 240 22" preserveAspectRatio="none" aria-hidden="true"><path d="M3 17C62 3 148 1 214 8 150 6 66 9 3 17Z"/><path d="M226 1.5c3.4 3.9 5 6.6 4.6 9.3-.4 2.6-2.3 4.1-4.6 4.1s-4.2-1.5-4.6-4.1c-.4-2.7 1.2-5.4 4.6-9.3Z"/></svg></span>`;
window.partners = () => `<footer class="partners" aria-label="CMP Lubumbashi · Cénacle">
  <div class="pg"><img src="icons/partners/logo_cmp.png" alt="CMP Lubumbashi"><img src="icons/partners/logo_ad.png" alt="Assemblées de Dieu"><img src="icons/partners/logo_cenacle.png" alt="Cénacle"></div>
  <p>© ${new Date().getFullYear()} Centre Missionnaire Philadelphie Lubumbashi · Le Cénacle<br>${S.lang === "en" ? "All rights reserved" : "Tous droits réservés"}</p>
</footer>`;
