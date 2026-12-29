/* ══════════ Philapp — le réveil (un seul réveil, celui du téléphone) ══════════
   · La page « Réveil spirituel » est le seul endroit où l'on règle l'heure et les jours.
   · Le téléphone sonne (dossier native/). Le site ne sonne plus.
   · Site → téléphone : lien philapp://reglage (4.1) ou philapp://reveil (4.0).
   · Téléphone → site : l'application s'ouvre avec ?al=… (l'état réellement programmé).
   · iPhone / navigateur : rappels dans le calendrier, réglés à part (S.cal). */
(function () {
  const en = () => S.lang === "en";
  const tx = (fr, e) => en() ? e : fr;
  const V = window.VIEWS;

  /* ---------- Version de l'application Android : 0 (aucune), 3 (ancienne), 4, 5 ---------- */
  const params = new URLSearchParams(location.search);
  try { const m = /^android(\d+)$/.exec(params.get("app") || ""); if (m) sessionStorage.setItem("philapp:native", m[1]); } catch (e) {}
  let stored = ""; try { stored = sessionStorage.getItem("philapp:native") || ""; } catch (e) {}
  const APP = +stored || (document.referrer.indexOf("android-app://cd.cmplubumbashi.philapp") === 0 ? 3 : 0);

  /* ---------- Reprise des anciens réglages ----------
     Un réveil activé dans l'ancienne page, mais jamais sur le téléphone, ne sonnait qu'application
     ouverte : on garde son heure et ses jours, et on invite à l'enregistrer. */
  if (S.alarm.on && !S.alarm.native) { S.alarm.on = false; S.alarm.pending = true; save(); }

  /* ---------- État réel envoyé par le téléphone : al=1.0530.0123456.fr ou al=none ---------- */
  const al = params.get("al");
  if (al) {
    const m = /^([01])\.([01]\d|2[0-3])([0-5]\d)\.([0-6]{0,7})\.(fr|en)$/.exec(al);
    if (m) Object.assign(S.alarm, { on: m[1] === "1", native: true, pending: false, time: `${m[2]}:${m[3]}`, days: [...new Set([...m[4]].map(Number))], lang: m[5] });
    else if (al === "none" && S.alarm.on) Object.assign(S.alarm, { on: false, native: false, pending: true });
    save();
    /* On retire l'état de l'adresse : un rechargement ne doit pas remettre une ancienne heure */
    params.delete("al");
    const q = params.toString();
    history.replaceState(history.state, "", location.pathname + (q ? "?" + q : "") + location.hash);
  }

  const audioLang = () => S.alarm.lang || ((versionById(S.version) || {}).lang === "en" ? "en" : "fr");
  const url = (host, q) => `intent://${host}${q ? "?" + q : ""}#Intent;scheme=philapp;package=cd.cmplubumbashi.philapp;S.browser_fallback_url=${encodeURIComponent(location.origin + location.pathname + "android/")};end`;
  const open = u => { location.href = u; };

  const Reveil = window.Reveil = {
    app: APP,
    draft: null,
    linkFor(a) {
      return url(APP >= 5 ? "reglage" : "reveil", new URLSearchParams({ on: a.on ? "1" : "0", t: a.time, days: a.days.join(","), lang: a.lang, plan: S.plan === "en" ? "en" : "fr", name: S.name || "" }));
    },
    open,
    /* Enregistre ici ET sur le téléphone, d'un seul geste */
    commit(a) {
      Object.assign(S.alarm, a, { native: true, pending: false }); save();
      this.draft = null;
      this.open(this.linkFor(a));
    },
    /* Le plan de lecture a changé : le téléphone doit lire les bons chapitres */
    planChanged() { if (APP >= 5 && S.alarm.on) this.open(this.linkFor(cur())); },
    line() {
      if (APP < 4) return tx("Rappels dans le calendrier", "Calendar reminders");
      return S.alarm.on ? `${S.alarm.time.replace(":", "h")} · ${daysText(S.alarm.days)}` : S.alarm.pending ? tx("À activer sur le téléphone", "Turn on for this phone") : t("alarm_off_sub");
    }
  };

  const cur = () => ({ on: S.alarm.on, time: S.alarm.time, days: [...S.alarm.days], lang: audioLang() });
  const ORDER = [1, 2, 3, 4, 5, 6, 0];
  function daysText(d) {
    const s = new Set(d);
    if (s.size === 7) return tx("tous les jours", "every day");
    if (!s.size) return tx("aucun jour", "no day");
    return ORDER.filter(x => s.has(x)).map(x => t("days_short")[x]).join(" ");
  }
  function nextText(a) {
    if (!a.on) return tx("Réveil désactivé", "Alarm off");
    const [h, m] = a.time.split(":").map(Number);
    for (let i = 0; i < 8; i++) {
      const d = new Date(); d.setDate(d.getDate() + i); d.setHours(h, m, 0, 0);
      if (d > new Date() && a.days.includes(d.getDay())) return tx("Prochain réveil : ", "Next alarm: ") + d.toLocaleDateString(en() ? "en-GB" : "fr-FR", { weekday: "long", day: "numeric", month: "long" }) + tx(" à ", " at ") + a.time;
    }
    return tx("Choisissez au moins un jour", "Choose at least one day");
  }
  const same = (a, b) => a.time === b.time && a.lang === b.lang && [...a.days].sort().join() === [...b.days].sort().join();

  const hero = (time, sub, label) => `<section class="verse-card" style="text-align:center;padding:1.75rem 1.25rem"><span class="orb o1"></span><span class="orb o2"></span>
        <div class="eyebrow">${esc(label)}</div>
        <input type="time" value="${esc(time)}" data-rv="time" aria-label="${esc(t("alarm_time"))}" style="font-family:var(--serif);font-weight:300;font-size:3.75rem;border:0;background:none;text-align:center;width:100%;color:#fff;outline:none;color-scheme:dark;margin-top:6px">
        <p class="small" id="rv-next" style="opacity:.8">${esc(sub)}</p></section>`;
  const dayRow = days => `<div class="row" style="flex-direction:column;align-items:stretch"><b style="font-weight:650">${esc(t("alarm_days"))}</b>
          <div style="display:flex;gap:6px;margin-top:10px">${ORDER.map(d => `<button class="chip${days.includes(d) ? " on" : ""}" aria-pressed="${days.includes(d)}" style="flex:1;padding:0;justify-content:center" data-rv="day" data-d="${d}">${esc(t("days_short")[d])}</button>`).join("")}</div></div>`;
  const oldLog = () => S.alarmLog.length ? `<div class="section"><div class="section-head"><h2>${esc(t("alarm_history"))}</h2><span class="small muted">${S.alarmLog.length}</span></div>
        <div class="list">${S.alarmLog.slice(0, 30).map(l => `<div class="row"><span class="badge-ico ${l.kind === "read" ? "gold" : ""}">${icon(l.kind === "read" ? "book" : l.kind === "snooze" ? "alarm" : "bell", "sm")}</span><div class="t"><b>${esc(new Date(l.at).toLocaleString(en() ? "en-GB" : "fr-FR", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }))}</b><span>${esc(l.ref)}</span></div></div>`).join("")}</div></div>` : "";
  const head = () => `<header class="topbar"><div class="in"><button class="iconbtn back" data-act="back" aria-label="${esc(tx("Retour", "Back"))}">${icon("left")}</button><h1>${esc(t("alarm"))}</h1></div></header>`;

  /* ---------- Page : application Android ---------- */
  function phonePage() {
    const a = Reveil.draft = cur();
    return `<div class="page enter" id="rv">
      ${hero(a.time, nextText(a), tx("Je me réveille à", "Wake me at"))}
      ${S.alarm.pending ? `<div class="card pad" style="margin-top:12px"><b>${esc(tx("Votre réveil n'est pas encore sur le téléphone", "Your alarm is not on the phone yet"))}</b><p class="small muted" style="margin-top:4px">${esc(tx("Votre heure et vos jours sont conservés. Activez le réveil une fois et il sonnera même application fermée.", "Your time and days are kept. Turn the alarm on once and it will ring even when the app is closed."))}</p></div>` : ""}
      <div class="list" style="margin-top:12px">
        <div class="row"><div class="t"><b>${esc(t("alarm_on"))}</b></div><label class="toggle"><input type="checkbox" data-rv="on" aria-label="${esc(t("alarm_on"))}" ${a.on ? "checked" : ""}><i></i></label></div>
        ${dayRow(a.days)}
        <div class="row" style="flex-direction:column;align-items:stretch"><b style="font-weight:650">${esc(tx("Lecture audio", "Audio reading"))}</b>
          <div class="seg" style="margin-top:10px">${[["fr", "Louis Segond"], ["en", "King James"]].map(([k, n]) => `<button class="${a.lang === k ? "on" : ""}" data-rv="lang" data-v="${k}">${k === "fr" ? "Français" : "English"} · ${n}</button>`).join("")}</div></div>
      </div>
      <button class="btn sun block" data-rv="save" id="rv-save" style="margin-top:14px;height:54px" hidden>${icon("check", "sm")} <span></span></button>
      <p class="small muted" style="margin:12px 4px 0;line-height:1.6">${esc(tx("Le téléphone sonne à l'heure choisie, même quand Philapp est fermée et l'écran verrouillé, puis lit à voix haute les chapitres du jour. Sans connexion, sa sonnerie prend le relais.", "The phone rings at the chosen time, even when Philapp is closed and the screen is locked, then reads the day's chapters aloud. Without a connection, its ringtone takes over."))}</p>
      <div class="list" style="margin-top:14px">
        <button class="row" data-rv="perms"><span class="badge-ico gold">${icon("alarm", "sm")}</span><div class="t"><b>${esc(tx("Tester le réveil et vérifier les autorisations", "Test the alarm and check permissions"))}</b><span>${esc(tx("À faire une fois pour être sûr qu'il sonne", "Do this once to be sure it rings"))}</span></div>${icon("right", "sm chev")}</button>
        ${APP === 4 ? `<a class="row" href="android/"><span class="badge-ico sage">${icon("download", "sm")}</span><div class="t"><b>${esc(tx("Mettre à jour l'application", "Update the app"))}</b><span>${esc(tx("La version 4.1 n'a plus qu'un seul réglage du réveil", "Version 4.1 has a single alarm setting"))}</span></div>${icon("right", "sm chev")}</a>` : ""}
      </div>${oldLog()}</div>`;
  }

  /* ---------- Page : iPhone, navigateur, très ancienne application ---------- */
  function calendarPage() {
    const c = S.cal || { time: S.alarm.time, days: [...S.alarm.days] };
    Reveil.draft = { time: c.time, days: [...c.days] };
    const android = /Android/i.test(navigator.userAgent);
    return `<div class="page enter" id="rv">
      ${android ? `<div class="card pad"><b>${esc(tx("Le réveil sonne avec l'application Android", "The alarm rings with the Android app"))}</b><p class="small muted" style="margin:4px 0 12px">${esc(tx("Installez la dernière version : le téléphone sonne même application fermée, puis lit les chapitres du jour.", "Install the latest version: the phone rings even when the app is closed, then reads the day's chapters."))}</p><a class="btn sun block" href="android/">${icon("download", "sm")} ${esc(tx("Installer l'application", "Install the app"))}</a></div>`
        : `<p class="small muted" style="margin:0 4px 12px;line-height:1.6">${esc(tx("Sur cet appareil, Philapp ne peut pas sonner quand elle est fermée. Votre calendrier peut vous rappeler la lecture de chaque jour.", "On this device, Philapp cannot ring when it is closed. Your calendar can remind you of each day's reading."))}</p>`}
      ${hero(c.time, tx("Rappel de la lecture du jour", "Reminder of the day's reading"), tx("Rappel dans le calendrier", "Calendar reminder"))}
      <div class="list" style="margin-top:12px">${dayRow(c.days)}</div>
      <button class="btn ${android ? "ghost" : "sun"} block" data-rv="ics" style="margin-top:14px">${icon("calendar", "sm")} ${esc(t("alarm_ics"))}</button>
      <p class="small muted" style="margin:12px 4px 0;line-height:1.6">${esc(tx("Si vous changez l'heure plus tard, supprimez d'abord les anciens rappels dans votre calendrier.", "If you change the time later, delete the old reminders from your calendar first."))}</p>${oldLog()}</div>`;
  }
  V.alarmSettings = () => head() + (APP >= 4 ? phonePage() : calendarPage());

  /* ---------- Gestes ---------- */
  function refresh() {
    const a = Reveil.draft, b = $("#rv-save"); if (!b) return;
    const changed = !same(a, cur());
    b.hidden = !changed; b.disabled = !a.days.length;
    $("span", b).textContent = tx("Enregistrer le réveil à ", "Save alarm at ") + a.time;
    $("#rv-next").textContent = changed ? (a.days.length ? tx("Pas encore enregistré", "Not saved yet") : nextText({ ...a, on: true })) : nextText(a);
  }
  document.addEventListener("click", ev => {
    const el = ev.target.closest("#rv [data-rv]"); if (!el || el.tagName === "INPUT") return;
    const k = el.dataset.rv, a = Reveil.draft;
    if (k === "day") {
      const d = +el.dataset.d; a.days = a.days.includes(d) ? a.days.filter(x => x !== d) : [...a.days, d];
      el.classList.toggle("on"); el.setAttribute("aria-pressed", a.days.includes(d)); refresh();
    }
    if (k === "lang") { a.lang = el.dataset.v; $$("#rv [data-rv=lang]").forEach(x => x.classList.toggle("on", x === el)); refresh(); }
    if (k === "save") { if (!a.days.length) return; const n = { ...a, on: true }; Reveil.commit(n); rerender(); }
    if (k === "perms") open(url("reveil"));
    if (k === "ics") { if (!a.days.length) { toast(tx("Choisissez au moins un jour", "Choose at least one day")); return; } S.cal = { time: a.time, days: [...a.days] }; save(); ics(S.cal); }
  });
  document.addEventListener("change", ev => {
    const el = ev.target.closest && ev.target.closest("#rv input[data-rv]"); if (!el) return;
    const a = Reveil.draft;
    if (el.dataset.rv === "time") { if (!el.value) { el.value = a.time; return; } a.time = el.value; refresh(); }
    if (el.dataset.rv === "on") {
      if (el.checked && !a.days.length) { el.checked = false; toast(tx("Choisissez au moins un jour", "Choose at least one day")); return; }
      Reveil.commit(el.checked ? { ...a, on: true } : { ...cur(), on: false }); rerender();
    }
  });

  /* ---------- Rappels .ics ---------- */
  function ics(a) {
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
      const sum = (e.c ? t("catchup") : t("reading_of_day") + " · " + readingLabel(e));
      const desc = `${t("verse_of_day")} : ${refLabel(verseOfDay(m, dd))}\n${location.origin + location.pathname}#/read/${m + 1}/${dd}`;
      lines.push("BEGIN:VEVENT", `UID:philapp-${S.plan}-${ymd}@cmp-lubumbashi`, `DTSTAMP:${stamp}`, `DTSTART:${ymd}T${pad(h)}${pad(mi)}00`, "DURATION:PT30M",
        `SUMMARY:${fold(sum)}`, `DESCRIPTION:${fold(desc)}`, "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${fold(sum)}`, "TRIGGER:PT0M", "END:VALARM", "END:VEVENT");
      n++;
    }
    lines.push("END:VCALENDAR");
    download("philapp-lecture-quotidienne.ics", lines.join("\r\n"), "text/calendar");
  }
  Reveil.ics = ics;
})();
