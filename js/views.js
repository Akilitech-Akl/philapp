/* ══════════ Philapp — écrans ══════════ */
(function () {
  const V = window.VIEWS = {};
  const L = () => S.lang;
  const C = () => window.CHURCH;
  const tr = o => (o && typeof o === "object") ? (o[L()] || o.fr || "") : (o || "");
  const topbar = (title, { back, right = "", wide } = {}) => `
    <header class="topbar${wide ? " wide" : ""}"><div class="in">
      ${back ? `<button class="iconbtn back" data-act="back" aria-label="Retour">${icon("left")}</button>` : ""}
      <h1>${esc(title)}</h1>${right}
    </div></header>`;
  const initials = n => (n || "").split(/\s+/).filter(Boolean).slice(0, 2).map(x => x[0]).join("").toUpperCase() || "";
  const avatar = () => `<button class="avatar" data-go="#/settings" aria-label="${esc(t("settings"))}">${S.photo ? `<img src="${S.photo}" alt="">` : (initials(S.name) || icon("user", "sm"))}</button>`;
  const fmtDate = (d, opts) => d.toLocaleDateString(L() === "en" ? "en-GB" : "fr-FR", opts);
  const thumb = id => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;

  /* ───────────────────────── Accueil ───────────────────────── */
  V.today = () => {
    const now = new Date();
    const { m, d } = todayMD(now);
    const e = planEntry(m, d);
    const vref = verseOfDay(m, d);
    const st = planStats();
    const hr = now.getHours();
    const hello = hr < 12 ? t("hello_m") : hr < 18 ? t("hello_a") : t("hello_e");
    const first = (S.name || "").split(" ")[0];
    const done = isDone(m, d);
    const daysTo = Math.ceil((new Date(PLAN_YEAR, 0, 1) - now) / 864e5);
    const dayIndex = GUIDE[S.plan].slice(0, m).reduce((a, x) => a + x.length, 0) + d;
    const mainBook = e && e.p ? e.p[0][0] : monthBooks(m)[0];
    const card = GUIDE.cards[S.plan === "en" && GUIDE.cards.en[mainBook] ? "en" : "fr"][mainBook] || GUIDE.cards.fr[mainBook];
    const md = String(m + 1).padStart(2, "0") + "-" + String(d).padStart(2, "0");
    const thought = C().thoughts[md];
    const next = nextGathering();
    const steps = STEPS[S.plan][L()];
    const media = C().media.slice(0, 6);

    return `
    <div class="page">
      <div class="hello">
        <div class="t"><div class="date">${esc(fmtDate(now, { weekday: "long", day: "numeric", month: "long" }))}</div>
        <h1>${esc(hello)}${first ? ", " + esc(first) : ""}</h1></div>
        <button class="iconbtn" data-go="#/alarm-settings" aria-label="${esc(t("alarm"))}">${icon(S.alarm.on ? "alarm" : "bell")}</button>
        ${avatar()}
      </div>

      ${now.getFullYear() < PLAN_YEAR && daysTo > 0 ? `<p class="small muted" style="margin-top:6px">${esc(t("year_starts", { n: daysTo }))}</p>` : ""}

      <section class="verse-hero" aria-label="${esc(t("verse_of_day"))}">
        <div class="eyebrow"><span class="dot"></span>${esc(t("verse_of_day"))}</div>
        <blockquote id="vod-text"><span class="skeleton" style="display:block;opacity:.25"></span><span class="skeleton" style="display:block;width:70%;opacity:.25"></span></blockquote>
        <div class="ref">${esc(refLabel(vref))} <span style="color:#B9C5E8;font-weight:600">· ${esc(versionById(S.version).short)}</span></div>
        <div class="bar">
          <button data-act="vod-listen" id="vod-listen">${icon("speaker", "sm")} ${esc(t("listen"))}</button>
          <span class="sp"></span>
          <button data-act="vod-fav" aria-label="${esc(t("favorite"))}" class="${S.fav[`${vref.b}:${vref.c}:${vref.v1}`] ? "on" : ""}">${icon("star", "sm")}</button>
          <button data-act="vod-share" aria-label="${esc(t("share"))}">${icon("share", "sm")}</button>
        </div>
      </section>

      <section class="card reading-card">
        <div class="top">
          <div class="day"><b>${d}</b><small>${esc(MONTHS[L()][m].slice(0, 3))}</small></div>
          <div style="flex:1;min-width:0">
            <div class="eyebrow">${esc(t("reading_of_day"))} · ${esc(t("day"))} ${dayIndex}</div>
            <h3 style="margin-top:4px">${esc(e && e.c ? t("catchup") : readingLabel(e))}</h3>
            ${e && e.m ? `<div class="small muted">${esc(t("reread"))}</div>` : ""}
            ${e && e.c ? `<div class="small muted" style="margin-top:4px">${esc(t("catchup_desc"))}</div>` : ""}
          </div>
        </div>
        <div class="progress" aria-label="${esc(t("progress"))}"><i style="width:${(st.days / st.total * 100).toFixed(1)}%"></i></div>
        <div class="stats">
          <div class="stat"><b>${st.streak}</b><span>${esc(t("streak"))}</span></div>
          <div class="stat"><b>${st.days}<small class="muted" style="font-size:13px">/${st.total}</small></b><span>${esc(t("days_read"))}</span></div>
          <div class="stat"><b>${st.chapters}</b><span>${esc(t("chapters"))}</span></div>
        </div>
        ${done ? `<div class="done-banner">${icon("check")} ${esc(t("done_today"))}</div>` : ""}
        <a class="btn block ${done ? "soft" : ""}" href="#/read/${m + 1}/${d}">${icon("book", "sm")} ${esc(done ? t("read_again") : t("start_reading"))}</a>
      </section>

      ${thought ? `
      <section class="section"><div class="section-head"><h2>${esc(t("thought_of_day"))}</h2></div>
        <div class="card pad"><p class="serif" style="font-size:17px;line-height:1.6">${esc(tr(thought))}</p>
        ${thought.practice ? `<p class="small" style="margin-top:12px"><b>${esc(t("practice"))} :</b> ${esc(tr(thought.practice))}</p>` : ""}
        <p class="small muted" style="margin-top:10px">${esc(thought.author || "")}</p></div></section>` : ""}

      <section class="section">
        <div class="quick">
          <a href="#/bible"><span class="badge-ico">${icon("book")}</span>${esc(t("quick_bible"))}</a>
          <a href="#/plan"><span class="badge-ico">${icon("plan")}</span>${esc(t("quick_plan"))}</a>
          <a href="#/journal"><span class="badge-ico">${icon("journal")}</span>${esc(t("quick_journal"))}</a>
          <a href="#/alarm-settings"><span class="badge-ico gold">${icon("alarm")}</span>${esc(t("quick_alarm"))}</a>
        </div>
      </section>

      <section class="section">
        <a class="card live-card" href="#/media" style="display:flex">
          <span class="live-dot"></span>
          <div style="flex:1;min-width:0"><b style="display:block">${esc(t("live"))} · ${esc(C().short)}</b>
          <span class="small muted">${next ? esc(next) : esc(t("live_sub"))}</span></div>
          <span class="badge-ico" style="background:#FDECEC;color:#D93036">${icon("youtube")}</span>
        </a>
      </section>

      ${card ? `
      <section class="section">
        <div class="section-head"><h2>${esc(t("book_intro"))}</h2><a href="#/book/${card.b}">${esc(t("open_card"))}</a></div>
        <a class="card pad" href="#/book/${card.b}" style="display:block">
          <div class="eyebrow">${esc(card.genre)}${card.chapters ? " · " + card.chapters + " " + esc(t("chapters")) : ""}</div>
          <div class="h-lg" style="margin-top:4px">${esc(card.name)}</div>
          <p class="muted" style="margin-top:8px;line-height:1.6">${esc(card.intro)}</p>
        </a>
      </section>` : ""}

      <section class="section">
        <div style="margin-bottom:12px"><h2 class="h-md">${esc(t("lampe_title"))}</h2><span class="small muted">${esc(t("lampe_sub"))}</span></div>
        <div class="lampe" style="${steps.length === 4 ? "grid-template-columns:repeat(2,1fr)" : ""}">
          ${steps.map((s, i) => `<div><b><i>${i + 1}</i>${esc(s[0])}</b><span>${esc(s[1])}</span></div>`).join("")}
        </div>
      </section>

      ${media.length ? `
      <section class="section">
        <div class="section-head"><h2>${esc(t("latest_media"))}</h2><a href="#/media">${esc(t("see_all"))}</a></div>
        <div class="hscroll">${media.map(mediaCard).join("")}</div>
      </section>` : ""}

      ${partners()}
    </div>`;
  };
  V.today.mount = async () => {
    const { m, d } = todayMD();
    const vref = verseOfDay(m, d);
    const el = $("#vod-text"); if (!el) return;
    try {
      const vs = await Bible.verses(S.version, vref);
      const txt = vs.map(x => Bible.clean(x.t)).join(" ");
      el.textContent = "« " + txt + " »";
      el.dataset.text = txt;
    } catch (e) { el.textContent = refLabel(vref); }
  };

  function nextGathering() {
    const now = new Date();
    for (let i = 0; i < 8; i++) {
      const dd = new Date(now); dd.setDate(now.getDate() + i);
      for (const s of C().schedule) {
        const days = Array.isArray(s.day) ? s.day : [s.day];
        if (!days.includes(dd.getDay())) continue;
        if (i === 0 && s.end) { const [h, mi] = s.end.split(":").map(Number); if (now.getHours() * 60 + now.getMinutes() > h * 60 + mi) continue; }
        const when = i === 0 ? (L() === "en" ? "Today" : "Aujourd'hui") : i === 1 ? (L() === "en" ? "Tomorrow" : "Demain") : t("days_long")[dd.getDay()];
        return `${tr(s.title)} · ${when}${s.start ? " " + s.start.replace(":", "h") : ""}`;
      }
    }
    return "";
  }

  function mediaCard(x, i) {
    const idx = C().media.indexOf(x);
    return `<button class="media-card" data-act="play-media" data-i="${idx}">
      <div class="thumb">${x.yt ? `<img loading="lazy" src="${thumb(x.yt)}" alt="">` : `<div style="position:absolute;inset:0;display:grid;place-items:center;background:linear-gradient(160deg,#1B3A8A,#0B1F4D);color:#D9A441">${icon("speaker", "lg")}</div>`}
        <span class="play">${icon("play", "sm")}</span><span class="kind">${esc((t("mcats")[x.cat] || "").split(" ")[0])}</span></div>
      <b>${esc(x.title)}</b><span>${esc(x.speaker || "")}</span></button>`;
  }

  /* ───────────────────── Lecture du jour ───────────────────── */
  V.read = (m, d) => {
    m = +m - 1; d = +d;
    const e = planEntry(m, d);
    if (!e) return V.notfound();
    const done = isDone(m, d);
    const label = readingLabel(e);
    const steps = STEPS[S.plan][L()];
    const note = S.notes.find(n => n.dayKey === doneKey(m, d)) || { lampe: {} };
    const vref = verseOfDay(m, d);
    return `
    ${topbar(`${d} ${MONTHS[L()][m]}`, { back: true, wide: true, right: `
      <button class="verpick" data-act="pick-version">${esc(versionById(S.version).short)} ${icon("down", "xs")}</button>
      <button class="iconbtn" data-act="listen-reading" id="listen-btn" aria-label="${esc(t("listen_chapter"))}">${icon("speaker")}</button>` })}
    <div class="page wide">
      <div class="reader-wrap with-notes">
        <div>
          <div class="card pad" style="margin-top:4px">
            <div class="eyebrow">${esc(t("reading_of_day"))}</div>
            <div class="h-lg" style="margin-top:4px">${esc(e.c ? t("catchup") : label)}</div>
            ${e.m ? `<p class="small muted" style="margin-top:4px">${esc(t("reread"))}</p>` : ""}
            ${e.c ? `<p class="muted" style="margin-top:8px">${esc(t("catchup_desc"))}</p>` : ""}
            <p class="small" style="margin-top:10px"><span class="muted">${esc(t("verse_of_day"))} :</span> <a class="link" href="#/bible/${vref.b}/${vref.c}?v=${vref.v1}">${esc(refLabel(vref))}</a></p>
          </div>
          <article class="reader" id="reader" data-ver="${S.version}">
            ${e.c ? "" : `<div class="skeleton" style="width:40%;height:26px;margin-top:24px"></div>${'<div class="skeleton"></div>'.repeat(8)}`}
          </article>
          <div id="done-zone">${doneZone(m, d, done)}</div>
        </div>
        <aside class="notes-side">
          <div class="card pad lampe-form" id="lampe-form" data-key="${doneKey(m, d)}" data-label="${esc(label)}">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:10px">
              <h3 class="h-md">${esc(t("my_thoughts"))}</h3>
              <span class="saved" id="saved-ind"></span>
            </div>
            ${steps.map((s, i) => `
              <div class="step"><label><b>${i + 1} · ${esc(s[0])}</b><span>${esc(s[1])}</span>
              <textarea class="textarea" data-step="s${i + 1}" rows="2">${esc(note.lampe["s" + (i + 1)] || "")}</textarea></label></div>`).join("")}
          </div>
        </aside>
      </div>
    </div>
    <button class="btn gold fab-note" data-act="goto-notes">${icon("pen", "sm")} ${esc(t("write_thoughts"))}</button>`;
  };
  function doneZone(m, d, done) {
    return done
      ? `<div class="done-banner" style="margin-top:8px">${icon("check")} ${esc(t("done_today"))}<span style="flex:1"></span><button class="btn sm ghost" data-act="undone" data-m="${m}" data-d="${d}">${icon("x", "xs")}</button></div>`
      : `<button class="btn block gold" style="height:52px;margin-top:8px" data-act="mark-done" data-m="${m}" data-d="${d}">${icon("check", "sm")} ${esc(t("mark_done"))}</button>`;
  }
  V.read.mount = async (m, d) => {
    m = +m - 1; d = +d;
    const e = planEntry(m, d);
    const box = $("#reader");
    if (e && e.p) {
      const parts = [];
      for (const [b, chs] of e.p) for (const c of chs) parts.push([b, c]);
      box.innerHTML = "";
      for (const [b, c] of parts) {
        const sec = document.createElement("section");
        sec.innerHTML = `<h2 class="chap"><small>${esc(bookName(b))}</small>${esc(t("chapter"))} ${c}</h2><div class="text" data-b="${b}" data-c="${c}"><div class="skeleton"></div><div class="skeleton"></div></div>`;
        box.appendChild(sec);
      }
      await Promise.all(parts.map(([b, c]) => fillChapter($(`.text[data-b="${b}"][data-c="${c}"]`, box), b, c)));
    }
    bindLampe();
  };
  function bindLampe() {
    const form = $("#lampe-form"); if (!form) return;
    let tmr;
    form.addEventListener("input", () => {
      clearTimeout(tmr);
      tmr = setTimeout(() => {
        const key = form.dataset.key;
        let n = S.notes.find(x => x.dayKey === key);
        const vals = {}; $$("textarea[data-step]", form).forEach(ta => vals[ta.dataset.step] = ta.value);
        const empty = Object.values(vals).every(v => !v.trim());
        if (!n && empty) return;
        if (!n) { n = { id: "n" + Date.now(), dayKey: key, created: Date.now(), cat: "meditation", title: form.dataset.label, ref: "", text: "", lampe: {} }; S.notes.unshift(n); }
        n.lampe = vals; n.updated = Date.now();
        save();
        $("#saved-ind").innerHTML = `${icon("check", "xs")} ${esc(t("autosaved"))}`;
      }, 500);
    });
  }

  /* Remplit un conteneur avec le texte d'un chapitre */
  async function fillChapter(el, b, c, ver = S.version, focusV) {
    try {
      const vs = await Bible.chapter(ver, b, c);
      const strong = versionById(ver).strong && S.showStrong;
      el.innerHTML = vs.map(x => {
        const k = `${b}:${c}:${x.v}`;
        let txt = esc(Bible.clean(x.t, strong));
        if (strong) txt = txt.replace(/⁣(\d+)⁣/g, '<span class="s" data-s="$1">$1</span>');
        return `<span class="v${S.hl[k] ? " hl-" + S.hl[k] : ""}" data-v="${x.v}"><sup>${x.v}</sup>${S.fav[k] ? '<span class="fav"></span>' : ""}${txt} </span>`;
      }).join("");
      el.dataset.ver = ver;
      if (focusV) { const t0 = $(`.v[data-v="${focusV}"]`, el); if (t0) { t0.classList.add("speaking"); setTimeout(() => t0.scrollIntoView({ block: "center" }), 60); setTimeout(() => t0.classList.remove("speaking"), 2400); } }
    } catch (err) {
      el.innerHTML = `<div class="card pad" style="font-family:var(--sans);font-size:14px"><p class="muted">${esc(t("offline_err"))}</p>
        <div style="display:flex;gap:8px;margin-top:12px"><button class="btn sm" data-act="retry">${icon("refresh", "xs")} ${esc(t("retry"))}</button>
        <a class="btn sm ghost" href="#/versions">${icon("download", "xs")} ${esc(t("versions"))}</a></div></div>`;
    }
  }
  window.fillChapter = fillChapter;

  /* ───────────────────────── Bible ───────────────────────── */
  V.bible = () => {
    const last = S.last;
    const group = (a, z) => BOOKS.slice(a, z).map((bk, i) => `<button data-act="pick-book" data-b="${a + i + 1}">${esc(bk[L() === "en" ? 1 : 0])}<small>${bk[4]} ${esc(t("chapters"))}</small></button>`).join("");
    return `
    ${topbar(t("bible"), { right: `
      <button class="verpick" data-act="pick-version">${esc(versionById(S.version).short)} ${icon("down", "xs")}</button>
      <button class="iconbtn" data-go="#/search" aria-label="${esc(t("search"))}">${icon("search")}</button>
      <button class="iconbtn" data-go="#/favorites" aria-label="${esc(t("favorites"))}">${icon("star")}</button>` })}
    <div class="page">
      ${last ? `<a class="card pad" href="#/bible/${last.b}/${last.c}" style="display:flex;align-items:center;gap:14px;margin-top:6px">
        <span class="badge-ico gold">${icon("bookmark")}</span>
        <div style="flex:1"><div class="eyebrow">${esc(t("continue_reading"))}</div><b style="font-size:16px">${esc(bookName(last.b))} ${last.c}</b></div>${icon("right", "sm")}</a>` : ""}
      <div class="testament"><h3 class="h-md">${esc(t("old_t"))}</h3><div class="bookgrid">${group(0, 39)}</div></div>
      <div class="testament"><h3 class="h-md">${esc(t("new_t"))}</h3><div class="bookgrid">${group(39, 66)}</div></div>
      <p class="foot-note">${esc(t("footer"))}</p>
    </div>`;
  };

  V.chapter = (b, c, q) => {
    b = +b; c = +c;
    const bk = BOOKS[b - 1]; if (!bk) return V.notfound();
    const ver = versionById(S.version);
    return `
    ${topbar(`${bookName(b)} ${c}`, { back: true, right: `
      <button class="verpick" data-act="pick-version">${esc(ver.short)} ${icon("down", "xs")}</button>
      <button class="iconbtn" data-act="listen-chapter" id="listen-btn" aria-label="${esc(t("listen_chapter"))}">${icon("speaker")}</button>
      <button class="iconbtn" data-act="text-size" aria-label="${esc(t("text_size"))}">${icon("text")}</button>` })}
    <div class="page">
      <article class="reader">
        <h2 class="chap"><small>${esc(bookName(b))}</small>${esc(t("chapter"))} ${c}</h2>
        ${ver.strong && S.showStrong ? `<p class="small muted" style="margin:-6px 0 12px">${esc(t("strong_hint"))}</p>` : ""}
        <div class="text" id="chap-text" data-b="${b}" data-c="${c}">${'<div class="skeleton"></div>'.repeat(10)}</div>
        <div class="reader-foot">
          <button class="btn ghost" data-act="nav-chapter" data-dir="-1" ${b === 1 && c === 1 ? "disabled" : ""}>${icon("left", "sm")} ${esc(t("prev"))}</button>
          <button class="btn ghost" data-act="nav-chapter" data-dir="1" ${b === 66 && c === 22 ? "disabled" : ""}>${esc(t("next"))} ${icon("right", "sm")}</button>
        </div>
        ${GUIDE.cards.fr[b] ? `<a class="card pad" href="#/book/${b}" style="display:flex;gap:12px;align-items:center;margin-top:16px"><span class="badge-ico">${icon("info")}</span><span style="flex:1;font-weight:650">${esc(t("open_card"))} · ${esc(bookName(b))}</span>${icon("right", "sm")}</a>` : ""}
      </article>
    </div>`;
  };
  V.chapter.mount = (b, c, q) => {
    S.last = { b: +b, c: +c }; save();
    const v = new URLSearchParams(q || "").get("v");
    fillChapter($("#chap-text"), +b, +c, S.version, v);
  };

  V.search = (q) => {
    const term = new URLSearchParams(q || "").get("q") || "";
    return `${topbar(t("search"), { back: true })}
    <div class="page">
      <form data-form="search" style="display:flex;gap:8px;margin-top:4px">
        <input class="input" name="q" value="${esc(term)}" placeholder="${esc(t("search_ph"))}" autocomplete="off" enterkeyhint="search" autofocus>
        <button class="btn" aria-label="${esc(t("search"))}">${icon("search", "sm")}</button>
      </form>
      <p class="small muted" style="margin-top:8px">${esc(versionById(S.version).name)}</p>
      <div id="search-res" style="margin-top:14px"></div>
    </div>`;
  };
  V.search.mount = async (q) => {
    const term = new URLSearchParams(q || "").get("q");
    if (!term) return;
    const box = $("#search-res");
    box.innerHTML = '<div class="skeleton"></div>'.repeat(5);
    try {
      const r = await Bible.search(S.version, term);
      if (!r.results.length) { box.innerHTML = `<p class="muted">${esc(t("no_result"))}</p>`; return; }
      const needle = term.toLowerCase();
      box.innerHTML = `<p class="small muted" style="margin-bottom:10px">${r.total} ${esc(t("results"))}</p><div class="list">` + r.results.map(x => {
        let txt = esc(Bible.clean(x.t));
        const i = txt.toLowerCase().indexOf(needle);
        if (i >= 0) txt = txt.slice(0, i) + `<mark style="background:var(--hl-gold);color:inherit;border-radius:3px">${txt.slice(i, i + needle.length)}</mark>` + txt.slice(i + needle.length);
        return `<a class="row" href="#/bible/${x.b}/${x.c}?v=${x.v}"><div class="t"><b>${esc(bookName(x.b))} ${x.c}:${x.v}</b><span class="serif" style="font-size:15px;color:var(--ink-2)">${txt}</span></div></a>`;
      }).join("") + "</div>";
    } catch (e) { box.innerHTML = `<p class="muted">${esc(t("offline_err"))}</p>`; }
  };

  V.favorites = () => {
    const keys = [...new Set([...Object.keys(S.fav), ...Object.keys(S.hl)])]
      .map(k => k.split(":").map(Number)).sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
    return `${topbar(t("favorites"), { back: true })}
    <div class="page">
      ${keys.length ? `<div class="list" id="fav-list">${keys.map(([b, c, v]) => {
        const k = `${b}:${c}:${v}`;
        return `<a class="row" href="#/bible/${b}/${c}?v=${v}" data-k="${k}">
          <span style="width:10px;height:36px;border-radius:4px;flex:none;background:${S.hl[k] ? `var(--hl-${S.hl[k]})` : "var(--surface-2)"}"></span>
          <div class="t"><b>${esc(bookName(b))} ${c}:${v} ${S.fav[k] ? `<span style="color:var(--gold-ink)">★</span>` : ""}</b><span class="serif vt" style="font-size:15px;color:var(--ink-2)">…</span></div></a>`;
      }).join("")}</div>` : `<div class="empty"><div class="badge-ico gold">${icon("star", "lg")}</div><b>${esc(t("no_fav"))}</b><p>${esc(t("no_fav_sub"))}</p></div>`}
    </div>`;
  };
  V.favorites.mount = async () => {
    for (const row of $$("#fav-list .row")) {
      const [b, c, v] = row.dataset.k.split(":").map(Number);
      Bible.verses(S.version, { b, c, v1: v, v2: v }).then(vs => { $(".vt", row).textContent = vs.map(x => Bible.clean(x.t)).join(" "); }).catch(() => {});
    }
  };

  /* ───────────────────────── Plan ───────────────────────── */
  V.plan = (q) => {
    const now = new Date();
    const cur = todayMD(now);
    const sel = +(new URLSearchParams(q || "").get("m") ?? cur.m);
    const days = GUIDE[S.plan][sel];
    const st = planStats();
    const books = monthBooks(sel);
    return `${topbar(t("plan_title"))}
    <div class="page">
      <div class="seg" style="margin-top:4px">
        <button class="${S.plan === "fr" ? "on" : ""}" data-act="set-plan" data-v="fr">${esc(t("plan_fr"))}</button>
        <button class="${S.plan === "en" ? "on" : ""}" data-act="set-plan" data-v="en">${esc(t("plan_en"))}</button>
      </div>
      <p class="small muted" style="margin:8px 2px 0">${esc(S.plan === "fr" ? t("plan_fr_sub") : t("plan_en_sub"))}</p>

      <div class="card pad" style="margin-top:14px">
        <div style="display:flex;justify-content:space-between;align-items:baseline"><b>${esc(t("progress"))}</b><span class="small muted">${st.days} / ${st.total}</span></div>
        <div class="progress" style="margin:10px 0 14px"><i style="width:${(st.days / st.total * 100).toFixed(1)}%"></i></div>
        <div class="stats"><div class="stat"><b>${st.streak}</b><span>${esc(t("streak_long"))}</span></div><div class="stat"><b>${st.best}</b><span>${esc(t("best"))}</span></div><div class="stat"><b>${st.chapters}</b><span>${esc(t("chapters"))}</span></div></div>
      </div>

      <div class="months" style="margin-top:18px" id="months">
        ${MONTHS[L()].map((mn, i) => {
          const tot = GUIDE[S.plan][i].filter(x => !x.c).length;
          const dn = GUIDE[S.plan][i].filter((x, j) => !x.c && isDone(i, j + 1)).length;
          return `<button class="${i === sel ? "on" : ""}" data-go="#/plan?m=${i}">${esc(mn.slice(0, 3))}<small>${dn}/${tot}</small></button>`;
        }).join("")}
      </div>

      <div class="section-head" style="margin-top:12px"><h2>${esc(MONTHS[L()][sel])} ${PLAN_YEAR}</h2></div>
      <div class="chips" style="margin-bottom:12px">${books.map(b => `<a class="chip" href="#/book/${b}" style="display:inline-flex;align-items:center">${esc(bookName(b))}</a>`).join("")}</div>

      <div class="list">
        ${days.map((e, i) => {
          const d = i + 1; const dn = isDone(sel, d);
          const today = sel === cur.m && d === cur.d;
          const wd = new Date(PLAN_YEAR, sel, d).getDay();
          return `<div class="dayrow${today ? " today" : ""}">
            <div class="n"><b>${d}</b><small>${esc(t("days_short")[wd])}</small></div>
            <a class="t" href="#/read/${sel + 1}/${d}"><b>${esc(e.c ? t("catchup") : readingLabel(e))}</b>
              <span>${e.m ? esc(t("reread")) : e.c ? "" : esc(t("verse_of_day")) + " · " + esc(refLabel(verseOfDay(sel, d)))}</span></a>
            ${e.c ? "" : `<button class="check${dn ? " on" : ""}" data-act="toggle-done" data-m="${sel}" data-d="${d}" aria-label="${esc(t("mark_done"))}">${icon("check", "xs")}</button>`}
          </div>`;
        }).join("")}
      </div>
    </div>`;
  };
  V.plan.mount = () => { const on = $("#months .on"); on && on.scrollIntoView({ inline: "center", block: "nearest" }); };

  V.book = (b) => {
    b = +b;
    const c = (S.plan === "en" || L() === "en") && GUIDE.cards.en[b] && L() === "en" ? GUIDE.cards.en[b] : GUIDE.cards.fr[b];
    if (!c) return V.notfound();
    const blk = (ic, h, body) => body ? `<div class="blk"><h4>${icon(ic, "xs")} ${esc(h)}</h4>${body}</div>` : "";
    return `${topbar(c.name, { back: true })}
    <div class="page">
      <div class="card bookcard" style="overflow:hidden;margin-top:4px">
        <div class="hdr"><div class="eyebrow">${esc(c.genre)}${c.chapters ? " · " + c.chapters + " " + esc(t("chapters")) : ""}</div><h2>${esc(c.name)}</h2>
          <p style="margin-top:10px;color:#D5DCF0;line-height:1.6">${esc(c.intro)}</p></div>
        ${c.keyText ? `<div class="blk key"><h4>${icon("key", "xs")} ${esc(t("key_verse"))}</h4><blockquote>« ${esc(c.keyText)} »</blockquote>
          <div class="small" style="font-weight:700;color:var(--gold-ink)">${esc(c.keyRef)}${c.keyVer ? " (" + esc(c.keyVer) + ")" : ""}</div>
          ${c.why ? `<p class="small" style="margin-top:8px"><b>${esc(t("why_memo"))}</b> ${esc(c.why)}</p>` : ""}</div>` : ""}
        ${blk("bulb", t("did_you_know"), c.know ? `<p>${esc(c.know)}</p>` : "")}
        ${c.myth ? `<div class="blk"><div class="myth"><div><h4>${icon("x", "xs")} ${esc(t("myth"))}</h4><p>${esc(c.myth)}</p></div><div><h4>${icon("check", "xs")} ${esc(t("truth"))}</h4><p>${esc(c.truth)}</p></div></div></div>` : ""}
        ${blk("cross", t("reveals_jesus"), c.jesus ? `<p>${esc(c.jesus)}</p>` : "")}
        ${blk("help", t("question"), c.question ? `<p>${esc(c.question)}</p>` : "")}
        ${blk("eye", t("observe"), c.observe && c.observe.length ? `<ul>${c.observe.map(o => `<li>${esc(o)}</li>`).join("")}</ul>` : "")}
        ${blk("users", t("discuss"), c.discuss ? `<p>${esc(c.discuss)}</p>` : "")}
      </div>
      <a class="btn block" style="margin-top:14px" href="#/bible/${b}/1">${icon("book", "sm")} ${esc(t("read_book"))}</a>
      <div class="section"><div class="section-head"><h2>${esc(t("choose_chapter"))}</h2></div>
      <div class="chapgrid">${Array.from({ length: BOOKS[b - 1][4] }, (_, i) => `<button data-go="#/bible/${b}/${i + 1}">${i + 1}</button>`).join("")}</div></div>
    </div>`;
  };

  /* ───────────────────────── Journal ───────────────────────── */
  V.journal = (q) => {
    const cat = new URLSearchParams(q || "").get("c") || "";
    const cats = t("cats");
    const list = S.notes.filter(n => !cat || n.cat === cat).sort((a, b) => (b.updated || b.created) - (a.updated || a.created));
    const preview = n => n.text || Object.values(n.lampe || {}).filter(Boolean).join(" · ");
    return `${topbar(t("journal_title"), { right: `<button class="iconbtn" data-go="#/note/new" aria-label="${esc(t("new_note"))}">${icon("plus")}</button>` })}
    <div class="page">
      <div class="chips" style="margin:4px -16px 14px">
        <button class="chip${!cat ? " on" : ""}" data-go="#/journal">${esc(t("all"))}</button>
        ${Object.entries(cats).map(([k, v]) => `<button class="chip${cat === k ? " on" : ""}" data-go="#/journal?c=${k}">${esc(v)}</button>`).join("")}
      </div>
      ${list.length ? list.map(n => `
        <a class="note-card" href="#/note/${n.id}">
          <div class="meta"><span class="cat">${esc(cats[n.cat] || n.cat)}</span>${esc(fmtDate(new Date(n.updated || n.created), { day: "numeric", month: "short", year: "numeric" }))}${n.ref ? " · " + esc(n.ref) : ""}</div>
          <b>${esc(n.title || t("new_note"))}</b><p>${esc(preview(n))}</p>
        </a>`).join("") : `<div class="empty"><div class="badge-ico">${icon("journal", "lg")}</div><b>${esc(t("no_notes"))}</b><p>${esc(t("no_notes_sub"))}</p>
          <a class="btn" style="margin-top:16px" href="#/note/new">${icon("plus", "sm")} ${esc(t("new_note"))}</a></div>`}
    </div>
    <a class="btn gold" href="#/note/new" style="position:fixed;right:18px;bottom:calc(var(--nav-h) + var(--safe-b) + 18px);width:56px;height:56px;border-radius:18px;padding:0;box-shadow:var(--shadow);z-index:20" aria-label="${esc(t("new_note"))}">${icon("plus")}</a>`;
  };

  V.note = (id, q) => {
    const params = new URLSearchParams(q || "");
    const n = id === "new" ? { id: "", title: "", text: "", ref: params.get("ref") || "", cat: params.get("cat") || "meditation", lampe: {}, created: Date.now() } : S.notes.find(x => x.id === id);
    if (!n) return V.notfound();
    const steps = n.dayKey ? STEPS[n.dayKey.split(":")[0]][L()] : null;
    return `${topbar(id === "new" ? t("new_note") : (n.title || t("journal")), { back: true, right: id !== "new" ? `<button class="iconbtn" data-act="del-note" data-id="${n.id}" aria-label="${esc(t("delete"))}">${icon("trash")}</button>` : "" })}
    <div class="page">
      <form data-form="note" data-id="${esc(n.id)}" class="card pad" style="margin-top:4px">
        <div class="small muted">${esc(fmtDate(new Date(n.created), { weekday: "long", day: "numeric", month: "long", year: "numeric" }))}</div>
        <label class="field"><span>${esc(t("title"))}</span><input class="input" name="title" value="${esc(n.title)}" required></label>
        <label class="field"><span>${esc(t("category"))}</span><select class="select" name="cat">${Object.entries(t("cats")).map(([k, v]) => `<option value="${k}"${n.cat === k ? " selected" : ""}>${esc(v)}</option>`).join("")}</select></label>
        <label class="field"><span>${esc(t("linked_verse"))}</span><input class="input" name="ref" value="${esc(n.ref)}" placeholder="${L() === "en" ? "John 3:16" : "Jean 3:16"}"></label>
        ${steps ? steps.map((s, i) => `<label class="field"><span>${i + 1} · ${esc(s[0])} — ${esc(s[1])}</span><textarea class="textarea" name="s${i + 1}" style="min-height:70px">${esc(n.lampe["s" + (i + 1)] || "")}</textarea></label>`).join("") : ""}
        <label class="field"><span>${esc(t("text"))}</span><textarea class="textarea" name="text" style="min-height:200px">${esc(n.text)}</textarea></label>
        <div style="display:flex;gap:10px;margin-top:18px"><button class="btn block">${icon("check", "sm")} ${esc(t("save"))}</button></div>
      </form>
    </div>`;
  };

  /* ───────────────────────── Édification ───────────────────────── */
  V.media = (q) => {
    const cat = new URLSearchParams(q || "").get("c") || "";
    const cats = t("mcats");
    const used = [...new Set(C().media.map(x => x.cat))];
    const list = C().media.filter(x => !cat || x.cat === cat);
    const chId = C().social.youtubeChannelId;
    return `${topbar(t("media_title"), { wide: true })}
    <div class="page wide">
      <p class="muted" style="margin-top:-4px">${esc(t("media_sub"))}</p>
      <div class="section">
        <div class="section-head"><h2 style="display:flex;align-items:center;gap:10px"><span class="live-dot"></span>${esc(t("live"))} · ${esc(t("latest_uploads"))}</h2>
        <a href="${esc(C().social.youtube)}" target="_blank" rel="noopener">${esc(t("on_youtube"))}</a></div>
        <div class="player" id="live-player" data-src="https://www.youtube-nocookie.com/embed/videoseries?list=${chId.replace(/^UC/, "UU")}">
          <button data-act="load-live" style="position:absolute;inset:0;border:0;padding:0;background:linear-gradient(160deg,#1B3A8A,#0B1F4D);color:#fff;display:grid;place-items:center">
            ${C().media[0] && C().media[0].yt ? `<img src="${thumb(C().media[0].yt)}" alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:.45">` : ""}
            <span style="position:relative;display:grid;place-items:center;gap:10px"><span style="width:64px;height:64px;border-radius:50%;background:#fff;color:#0B1F4D;display:grid;place-items:center">${icon("play", "lg")}</span><b>${esc(nextGathering() || t("live_sub"))}</b></span>
          </button>
        </div>
      </div>
      <div class="chips" style="margin:22px -16px 16px">
        <button class="chip${!cat ? " on" : ""}" data-go="#/media">${esc(t("all"))}</button>
        ${Object.entries(cats).map(([k, v]) => `<button class="chip${cat === k ? " on" : ""}" data-go="#/media?c=${k}" ${used.includes(k) ? "" : 'style="opacity:.55"'}>${esc(v)}</button>`).join("")}
      </div>
      ${list.length ? `<div class="media-grid">${list.map(mediaCard).join("")}</div>` : `<div class="empty"><div class="badge-ico">${icon("media", "lg")}</div><b>${esc(cats[cat] || "")}</b><p>${L() === "en" ? "Content coming soon." : "Contenus bientôt disponibles."}</p></div>`}
      <div class="section"><div class="section-head"><h2>${esc(t("follow"))}</h2></div>${socialsHtml()}</div>
    </div>`;
  };

  function socialsHtml() {
    const s = C().social;
    const items = [["youtube", "YouTube", s.youtube], ["facebook", "Facebook", s.facebook], ["whatsapp", "WhatsApp", s.whatsappChannel || (C().whatsapp ? "https://wa.me/" + C().whatsapp : "")],
      ["xlogo", "X", s.x], ["instagram", "Instagram", s.instagram], ["tiktok", "TikTok", s.tiktok], ["globe", "Site web", s.website]].filter(x => x[2]);
    return `<div class="socials">${items.map(([ic, n, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${icon(ic)}${esc(n)}</a>`).join("")}</div>`;
  }

  /* ───────────────────────── Église ───────────────────────── */
  V.church = () => {
    const c = C();
    const years = c.founded ? new Date().getFullYear() - (+c.founded) : 0;
    const sched = c.schedule.map(s => {
      const days = Array.isArray(s.day) ? s.day : [s.day];
      const when = days.length === 5 && days.join() === "1,2,3,4,5" ? t("weekdays") : days.map(d => t("days_long")[d]).join(", ");
      return `<div class="row"><div class="sched" style="width:100%"><div class="when"><b>${esc(days.length > 1 ? (L() === "en" ? "Mon–Fri" : "Lun–Ven") : t("days_short")[days[0]])}</b><span>${esc(s.start ? s.start.replace(":", "h") : "")}</span></div>
        <div class="t"><b>${esc(tr(s.title))}</b><span>${esc(when)}${s.start ? " · " + s.start.replace(":", "h") + (s.end ? "–" + s.end.replace(":", "h") : "") : ""}${s.live ? " · " + esc(t("members_online")) : ""}</span></div></div></div>`;
    }).join("");
    const events = (c.events || []).filter(e => new Date(e.date) >= new Date(new Date().toDateString())).sort((a, b) => a.date.localeCompare(b.date));
    const contact = [
      ["pin", t("directions"), "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(c.mapsQuery || c.address)],
      c.phone && ["phone", t("call"), "tel:" + c.phone.replace(/\s/g, "")],
      c.whatsapp && ["whatsapp", t("whatsapp"), "https://wa.me/" + c.whatsapp],
      c.email && ["mail", t("email"), "mailto:" + c.email]
    ].filter(Boolean);
    return `${topbar(t("church_title"))}
    <div class="page">
      <section class="church-hero">
        <svg class="arches" width="220" height="200" viewBox="0 0 220 200" fill="none" stroke="#fff" stroke-width="14"><path d="M20 200V90a50 50 0 0 1 100 0v110"/><path d="M110 200V70a50 50 0 0 1 100 0v130"/></svg>
        <div class="eyebrow" style="color:#B9C5E8">${esc(c.short)}</div>
        <h2>${esc(c.name)}<br>${esc(c.city)}</h2>
        <p>${esc(tr(c.tagline))}</p>
        <div class="facts">
          ${c.founded ? `<div><b>${esc(c.founded)}</b><span>${esc(t("since"))}</span></div><div><b>${years}</b><span>${esc(t("years"))}</span></div>` : ""}
          <div><b>${esc(c.pastors.length ? c.pastors[0].name.replace(/^Pasteur\s+/, "Pst ") : "")}</b><span>${esc(c.pastors.length ? tr(c.pastors[0].role) : "")}</span></div>
        </div>
        <a class="btn" href="#/media" style="position:relative;margin-top:20px;background:#fff;color:#0B1F4D"><span class="live-dot"></span> ${esc(t("live_sub"))}</a>
      </section>

      <section class="section"><p style="line-height:1.7;color:var(--ink-2)">${esc(tr(c.about))}</p></section>

      <section class="section"><div class="section-head"><h2>${esc(t("pastors"))}</h2></div>
        <div class="people">${c.pastors.map(p => `<div class="card person"><div class="ph">${p.photo ? `<img src="${esc(p.photo)}" alt="">` : esc(initials(p.name.replace(/^Pasteur\s+/, "")))}</div><b>${esc(p.name)}</b><span>${esc(tr(p.role))}</span></div>`).join("")}</div>
      </section>

      <section class="section"><div class="section-head"><h2>${esc(t("weekly"))}</h2></div><div class="list">${sched}</div></section>

      ${events.length ? `<section class="section"><div class="section-head"><h2>${esc(t("events"))}</h2></div><div class="list">${events.map(e => {
        const d = new Date(e.date + "T12:00");
        return `<div class="row"><div class="sched" style="width:100%"><div class="when"><b>${d.getDate()}</b><span>${esc(MONTHS[L()][d.getMonth()].slice(0, 3))}</span></div><div class="t"><b>${esc(tr(e.title))}</b><span>${esc(e.time || "")}${e.place ? " · " + esc(e.place) : ""}</span></div></div></div>`;
      }).join("")}</div></section>` : ""}

      <section class="section"><div class="section-head"><h2>${esc(t("visit"))}</h2></div>
        <div class="card pad"><div style="display:flex;gap:12px"><span class="badge-ico">${icon("pin")}</span><div><b>${esc(c.short)}</b><p class="muted small" style="margin-top:2px">${esc(c.address)}</p></div></div>
          <div style="display:grid;grid-template-columns:repeat(${Math.min(contact.length, 3)},1fr);gap:8px;margin-top:14px">${contact.map(([ic, l, u]) => `<a class="btn soft sm" href="${esc(u)}" target="_blank" rel="noopener">${icon(ic, "xs")} ${esc(l)}</a>`).join("")}</div>
        </div>
        <button class="btn block gold" style="margin-top:12px" data-act="prayer">${icon("heart", "sm")} ${esc(t("prayer_req"))}</button>
      </section>

      <section class="section"><div class="section-head"><h2>${esc(t("leadership"))}</h2></div>
        <div class="list">${c.leaders.map(p => `<div class="row"><span class="badge-ico">${icon("user", "sm")}</span><div class="t"><b>${esc(p.name)}</b><span>${esc(tr(p.role))}</span></div></div>`).join("")}
          ${c.parent.website ? `<a class="row" href="${esc(c.parent.website)}" target="_blank" rel="noopener"><span class="badge-ico">${icon("globe", "sm")}</span><div class="t"><b>${esc(c.parent.name)}</b><span>${esc(c.parent.website.replace(/^https?:\/\//, ""))}</span></div>${icon("external", "sm")}</a>` : ""}
        </div>
      </section>

      <section class="section"><div class="section-head"><h2>${esc(t("follow"))}</h2></div>${socialsHtml()}</section>
      ${partners()}
    </div>`;
  };

  /* ───────────────────────── Réglages ───────────────────────── */
  V.settings = () => {
    const ver = versionById(S.version);
    const notif = !("Notification" in window) ? "" : Notification.permission;
    return `${topbar(t("settings"))}
    <div class="page">
      <div class="card pad" style="display:flex;align-items:center;gap:14px;margin-top:4px">
        <label class="avatar" style="width:64px;height:64px;font-size:20px;cursor:pointer">${S.photo ? `<img src="${S.photo}" alt="">` : (initials(S.name) || icon("user"))}<input type="file" accept="image/*" data-act="photo" hidden></label>
        <div style="flex:1;min-width:0"><b style="font-size:17px">${esc(S.name || (L() === "en" ? "Guest" : "Invité"))}</b><div class="small muted">${esc(S.assembly)}</div></div>
        <button class="btn sm soft" data-act="edit-profile">${icon("pen", "xs")}</button>
      </div>

      <div class="section"><div class="eyebrow" style="margin:0 4px 8px">${esc(t("stats"))}</div>${statsHtml()}</div>

      <div class="section"><div class="eyebrow" style="margin:0 4px 8px">${esc(t("bible"))}</div>
        <div class="list">
          <a class="row" href="#/versions"><span class="badge-ico">${icon("book", "sm")}</span><div class="t"><b>${esc(t("default_version"))}</b><span>${esc(ver.name)}</span></div>${icon("right", "sm chev")}</a>
          <a class="row" href="#/plan"><span class="badge-ico">${icon("plan", "sm")}</span><div class="t"><b>${esc(t("reading_plan"))}</b><span>${esc(S.plan === "fr" ? t("plan_fr") : t("plan_en"))}</span></div>${icon("right", "sm chev")}</a>
          <div class="row"><span class="badge-ico">${icon("text", "sm")}</span><div class="t"><b>${esc(t("text_size"))}</b><input type="range" min="15" max="26" value="${S.size}" data-act="size" style="width:100%;margin-top:8px;accent-color:var(--blue)"></div></div>
          ${ver.strong ? `<div class="row"><span class="badge-ico">${icon("key", "sm")}</span><div class="t"><b>${esc(t("strong"))}</b><span>${esc(t("strong_hint"))}</span></div><label class="toggle"><input type="checkbox" data-act="strong" ${S.showStrong ? "checked" : ""}><i></i></label></div>` : ""}
        </div>
      </div>

      <div class="section"><div class="eyebrow" style="margin:0 4px 8px">${esc(t("alarm"))}</div>
        <div class="list">
          <a class="row" href="#/alarm-settings"><span class="badge-ico gold">${icon("alarm", "sm")}</span><div class="t"><b>${esc(t("alarm"))}</b><span>${S.alarm.on ? esc(S.alarm.time.replace(":", "h")) + " · " + S.alarm.days.length + "/7" : esc(t("alarm_sub"))}</span></div>${icon("right", "sm chev")}</a>
          ${notif ? `<button class="row" data-act="notif"><span class="badge-ico">${icon("bell", "sm")}</span><div class="t"><b>${esc(t("notifications"))}</b><span>${esc(notif === "granted" ? t("notif_on") : notif === "denied" ? t("notif_off") : t("notif_allow"))}</span></div></button>` : ""}
        </div>
      </div>

      <div class="section"><div class="eyebrow" style="margin:0 4px 8px">${esc(t("language"))} · ${esc(t("theme"))}</div>
        <div class="card pad">
          <div class="seg"><button class="${L() === "fr" ? "on" : ""}" data-act="lang" data-v="fr">Français</button><button class="${L() === "en" ? "on" : ""}" data-act="lang" data-v="en">English</button></div>
          <div class="seg" style="margin-top:10px">${["light", "dark", "auto"].map(k => `<button class="${S.theme === k ? "on" : ""}" data-act="theme" data-v="${k}">${icon(k === "light" ? "sun" : k === "dark" ? "moon" : "refresh", "xs")} ${esc(t(k))}</button>`).join("")}</div>
        </div>
      </div>

      <div class="section"><div class="eyebrow" style="margin:0 4px 8px">${esc(t("data"))}</div>
        <div class="list">
          <button class="row" data-act="install" id="install-row" ${window.__installEvt ? "" : "hidden"}><span class="badge-ico">${icon("download", "sm")}</span><div class="t"><b>${esc(t("install"))}</b><span>${esc(t("install_sub"))}</span></div></button>
          <a class="row" href="android/" target="_blank" rel="noopener"><span class="badge-ico">${icon("download", "sm")}</span><div class="t"><b>${esc(t("android_app"))}</b><span>${esc(t("android_app_sub"))}</span></div>${icon("right", "sm chev")}</a>
          <button class="row" data-act="share-app"><span class="badge-ico">${icon("share", "sm")}</span><div class="t"><b>${esc(t("share_app"))}</b></div></button>
          <button class="row" data-act="export"><span class="badge-ico">${icon("download", "sm")}</span><div class="t"><b>${esc(t("export"))}</b></div></button>
          <label class="row" style="cursor:pointer"><span class="badge-ico">${icon("refresh", "sm")}</span><div class="t"><b>${esc(t("import"))}</b></div><input type="file" accept="application/json" data-act="import" hidden></label>
        </div>
      </div>
      ${partners()}<p class="foot-note">${wordmark("xs")}<br>${esc(t("footer"))}</p>
    </div>`;
  };
  function statsHtml() {
    const st = planStats();
    return `<div class="card pad"><div class="stats">
      <div class="stat"><b>${st.streak}</b><span>${esc(t("streak_long"))}</span></div>
      <div class="stat"><b>${st.days}</b><span>${esc(t("days_read"))}</span></div>
      <div class="stat"><b>${S.notes.length}</b><span>${esc(t("journal"))}</span></div>
    </div></div>`;
  }

  V.versions = () => `${topbar(t("versions"), { back: true })}
    <div class="page"><div class="list" id="ver-list">${VERSIONS.map(v => `
      <div class="row" data-ver="${v.id}">
        <button data-act="set-version" data-v="${v.id}" style="border:0;background:none;padding:0;display:flex;gap:14px;align-items:center;flex:1;text-align:left">
          <span class="choice" style="all:unset"><span class="radio" style="display:block;width:20px;height:20px;border-radius:50%;border:${S.version === v.id ? "6px solid var(--blue)" : "2px solid var(--line)"}"></span></span>
          <span class="t"><b>${esc(v.name)}</b><span>${v.lang.toUpperCase()} · ${esc(v.size)}${v.note ? " · " + esc(v.note) : ""} <em class="dl-state" style="font-style:normal"></em></span></span>
        </button>
        <button class="btn sm ghost dl-btn" data-act="dl-version" data-v="${v.id}">${icon("download", "xs")}</button>
      </div>`).join("")}</div>
      <p class="foot-note">${esc(t("footer"))}</p></div>`;
  V.versions.mount = async () => {
    const meta = await Bible.downloaded();
    $$("#ver-list .row").forEach(r => {
      const id = r.dataset.ver;
      if (meta[id]) {
        $(".dl-state", r).innerHTML = ` · <span style="color:var(--ok)">${esc(t("downloaded"))}</span>`;
        const b = $(".dl-btn", r); b.dataset.act = "rm-version"; b.innerHTML = icon("trash", "xs"); b.title = t("remove");
      }
    });
  };

  V.alarmSettings = () => {
    const a = S.alarm;
    return `${topbar(t("alarm"), { back: true })}
    <div class="page">
      <div class="card pad" style="text-align:center;margin-top:4px;padding:26px 18px">
        <div class="badge-ico gold" style="width:56px;height:56px;border-radius:18px;margin:0 auto 12px">${icon("alarm", "lg")}</div>
        <input type="time" value="${esc(a.time)}" data-act="alarm-time" style="font-family:var(--serif);font-size:54px;border:0;background:none;text-align:center;width:100%;color:var(--ink);outline:none">
        <p class="small muted">${esc(t("alarm_sub"))}</p>
      </div>
      <div class="list" style="margin-top:12px">
        <div class="row"><div class="t"><b>${esc(t("alarm_on"))}</b></div><label class="toggle"><input type="checkbox" data-act="alarm-on" ${a.on ? "checked" : ""}><i></i></label></div>
        <div class="row" style="flex-direction:column;align-items:stretch"><b>${esc(t("alarm_days"))}</b>
          <div style="display:flex;gap:6px;margin-top:10px">${[1, 2, 3, 4, 5, 6, 0].map(d => `<button class="chip${a.days.includes(d) ? " on" : ""}" style="flex:1;padding:0" data-act="alarm-day" data-d="${d}">${esc(t("days_short")[d])}</button>`).join("")}</div></div>
        <div class="row"><div class="t"><b>${esc(t("alarm_sound"))}</b></div><label class="toggle"><input type="checkbox" data-act="alarm-sound" ${a.sound ? "checked" : ""}><i></i></label></div>
        <div class="row"><div class="t"><b>${esc(t("alarm_voice"))}</b></div><label class="toggle"><input type="checkbox" data-act="alarm-voice" ${a.voice ? "checked" : ""}><i></i></label></div>
      </div>
      <p class="small muted" style="margin:12px 4px 0;line-height:1.6">${esc(t("alarm_note"))}</p>
      <div style="display:grid;gap:10px;margin-top:16px">
        <button class="btn gold" data-act="alarm-ics">${icon("calendar", "sm")} ${esc(t("alarm_ics"))}</button>
        <p class="small muted" style="margin:-2px 4px 4px">${esc(t("alarm_ics_sub"))}</p>
        <button class="btn ghost" data-act="alarm-test">${icon("play", "sm")} ${esc(t("alarm_test"))}</button>
      </div>
      <div class="section"><div class="section-head"><h2>${esc(t("alarm_history"))}</h2><span class="small muted">${S.alarmLog.length}</span></div>
        ${S.alarmLog.length ? `<div class="list">${S.alarmLog.slice(0, 30).map(l => `<div class="row"><span class="badge-ico ${l.kind === "read" ? "gold" : ""}">${icon(l.kind === "read" ? "book" : l.kind === "snooze" ? "alarm" : "bell", "sm")}</span><div class="t"><b>${esc(new Date(l.at).toLocaleString(L() === "en" ? "en-GB" : "fr-FR", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }))}</b><span>${esc(l.ref)}</span></div></div>`).join("")}</div>` : `<p class="muted small">${esc(t("no_history"))}</p>`}
      </div>
    </div>`;
  };

  /* ───────────────────────── Onboarding ───────────────────────── */
  V.onboarding = (q) => {
    const step = +(new URLSearchParams(q || "").get("s") || 0);
    const dots = `<div class="dots">${[0, 1, 2].map(i => `<i class="${i <= step ? "on" : ""}"></i>`).join("")}</div>`;
    if (step === 0) return `<div class="onb"><div class="hero">
      ${wordmark("xl")}${dots}
      <h1 class="h-xl">${esc(t("onb_1_t"))}</h1><p class="muted" style="margin-top:12px;line-height:1.65;font-size:16px">${esc(t("onb_1_p"))}</p>
      <div class="seg" style="margin-top:24px"><button class="${L() === "fr" ? "on" : ""}" data-act="lang" data-v="fr">Français</button><button class="${L() === "en" ? "on" : ""}" data-act="lang" data-v="en">English</button></div>
      </div><div class="actions"><a class="btn block" href="#/onboarding?s=1" style="height:52px">${esc(t("onb_cta"))}</a>
      <button class="btn block ghost" data-act="onb-finish" style="height:52px">${esc(t("onb_guest"))}</button>
      <p class="small muted" style="text-align:center">${esc(t("onb_privacy"))}</p></div></div>`;
    if (step === 1) return `<div class="onb"><div class="hero">${dots}
      <h1 class="h-xl">${esc(t("onb_2_t"))}</h1>
      <form data-form="onb-profile">
        <label class="field"><span>${esc(t("name"))}</span><input class="input" name="name" value="${esc(S.name)}" autocomplete="name" style="height:52px"></label>
        <label class="field"><span>${esc(t("assembly"))}</span><input class="input" name="assembly" value="${esc(S.assembly)}" style="height:52px"></label>
      </form></div>
      <div class="actions"><button class="btn block" data-act="onb-profile" style="height:52px">${esc(t("onb_next"))}</button></div></div>`;
    return `<div class="onb"><div class="hero">${dots}
      <h1 class="h-xl">${esc(t("onb_3_t"))}</h1>
      <div style="margin-top:16px">
        ${["fr", "en"].map(p => `<button class="choice${S.plan === p ? " on" : ""}" data-act="onb-plan" data-v="${p}"><div class="t"><b>${esc(t("plan_" + p))}</b><span>${esc(t("plan_" + p + "_sub"))}</span></div><span class="radio"></span></button>`).join("")}
      </div>
      <label class="field" style="margin-top:20px"><span>${esc(t("default_version"))}</span>
        <select class="select" data-act="onb-version" style="height:52px">${VERSIONS.map(v => `<option value="${v.id}"${S.version === v.id ? " selected" : ""}>${esc(v.name)}</option>`).join("")}</select></label>
      <label class="field"><span>${esc(t("remind_me"))}</span><input class="input" type="time" value="${esc(S.alarm.time)}" data-act="onb-time" style="height:52px"></label>
      </div><div class="actions"><button class="btn block" data-act="onb-finish" data-alarm="1" style="height:52px">${esc(t("onb_cta"))}</button>
      <button class="btn block ghost" data-act="onb-finish" style="height:46px">${esc(t("skip"))}</button></div></div>`;
  };

  V.notfound = () => `${topbar("Philapp", { back: true })}<div class="page"><div class="empty"><b>404</b><p><a class="link" href="#/">${esc(t("today"))}</a></p></div></div>`;
})();
