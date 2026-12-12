/* ══════════ Philapp v2 — écrans ══════════ */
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
  const initials = n => (n || "").replace(/^(Pasteure?|Pst|Apôtre|Frère|Sœur)\s+/i, "").split(/\s+/).filter(Boolean).slice(0, 2).map(x => x[0]).join("").toUpperCase();
  window.topbar = (...a) => topbar(...a);
  const avatar = () => `<button class="avatar" data-go="#/settings" aria-label="${esc(t("settings"))}">${S.photo || (S.user && S.user.photo) ? `<img src="${esc(S.photo || S.user.photo)}" alt="">` : (initials(S.name) || icon("user", "sm"))}</button>`;
  const fmtDate = (d, opts) => d.toLocaleDateString(L() === "en" ? "en-GB" : "fr-FR", opts);
  window.fmtDate = fmtDate;
  const thumb = (id, hq) => `https://i.ytimg.com/vi/${id}/${hq ? "maxresdefault" : "hqdefault"}.jpg`;
  const shortDate = s => s ? fmtDate(new Date(s), { day: "numeric", month: "short" }) : "";
  const greet = () => { const h = new Date().getHours(); return h < 12 ? t("hello_m") : h < 18 ? t("hello_a") : t("hello_e"); };

  /* Carte vidéo */
  function vcard(x) {
    return `<button class="vcard" data-act="play-video" data-yt="${esc(x.yt || "")}" data-t="${esc(x.title)}" data-s="${esc(x.speaker || "")}" data-d="${esc(x.date || "")}" data-a="${esc(x.audio || "")}">
      <div class="th">${x.yt ? `<img loading="lazy" src="${thumb(x.yt)}" alt="">` : `<div style="position:absolute;inset:0;display:grid;place-items:center;background:var(--sun);color:#fff">${icon("headphones", "lg")}</div>`}
        <span class="play">${icon("play", "xs")}</span>${x.cat && t("mcats")[x.cat] ? `<span class="kind">${esc(t("mcats")[x.cat])}</span>` : ""}</div>
      <b>${esc(x.title)}</b><span>${esc(x.speaker || "")}${x.date ? " · " + esc(shortDate(x.date)) : ""}</span></button>`;
  }
  window.vcard = vcard;

  function lockCard() {
    return `<div class="lock"><div class="badge-ico gold">${icon("lock", "lg")}</div><b>${esc(t("login_needed"))}</b><p>${esc(t("login_sub"))}</p>
      <button class="gbtn" data-act="login-google">${icon("google", "sm")} ${esc(t("login_google"))}</button>
      <button class="gbtn" data-act="login-phone">${icon("phone", "sm")} ${esc(t("login_phone"))}</button></div>`;
  }

  /* ───────────────────────── Accueil ───────────────────────── */
  V.today = () => {
    const now = appNow();
    const { m, d } = todayMD(now);
    const e = planEntry(m, d);
    const vref = verseOfDay(m, d);
    const st = planStats();
    const first = (S.name || "").split(" ")[0];
    const done = isDone(m, d);
    const daysTo = Math.ceil((new Date(PLAN_YEAR, 0, 1) - now) / 864e5);
    const dayIndex = GUIDE[S.plan].slice(0, m).reduce((a, x) => a + x.length, 0) + d;
    const pct = Math.round(st.days / st.total * 100);
    const note = S.notes.find(n => n.dayKey === doneKey(m, d));
    const a = S.alarm;
    const fav = S.fav[`${vref.b}:${vref.c}:${vref.v1}`];
    return `
    <section class="hh">
      <img class="bg" src="media/femmes-2026/p07.jpg" alt="">
      <div class="hh-top">${wordmark("xs")}${avatar()}</div>
      <div class="hh-txt">
        <div class="date">${esc(fmtDate(now, { weekday: "long", day: "numeric", month: "long" }))}</div>
        <h1>${esc(greet())}${first ? `, <em>${esc(first)}</em>` : ""}</h1>
        ${now.getFullYear() < PLAN_YEAR && daysTo > 0 ? `<p class="cd"><b>J−${daysTo}</b> ${esc(t("starts_in", { n: daysTo }))}. ${esc(t("read_now"))}</p>` : ""}
      </div>
    </section>
    <div class="page enter home">
      ${(() => { const bn = (window.APP_SETTINGS || {}).banner; if (!bn || !bn.on || !bn.text) return ""; const tag = bn.link ? `a href="${esc(safeUrl(bn.link))}" target="_blank" rel="noopener"` : "div"; return `<${tag} class="banner">${icon("megaphone", "xs")}<span>${esc(bn.text)}</span>${bn.link ? icon("right", "xs") : ""}</${bn.link ? "a" : "div"}>`; })()}
      <section class="vod" aria-label="${esc(t("verse_of_day"))}">
        <div class="lbl">${esc(t("verse_of_day"))}</div>
        <blockquote id="vod-text"><span class="skeleton"></span><span class="skeleton" style="width:70%"></span></blockquote>
        <div class="vod-f">
          <span class="ref">${esc(refLabel(vref))} · ${esc(versionById(S.version).short)}</span>
          <button data-act="vod-listen" aria-label="${esc(t("listen"))}">${icon("speaker", "xs")}</button>
          <button data-act="vod-wall" aria-label="${esc(t("wallpaper"))}">${icon("wall", "xs")}</button>
          <button class="${fav ? "on" : ""}" data-act="vod-fav" aria-label="${esc(t("favorite"))}">${icon("star", "xs")}</button>
          <button data-act="vod-share" aria-label="${esc(t("share"))}">${icon("share", "xs")}</button>
        </div>
      </section>

      <a class="rd" href="#/read/${m + 1}/${d}">
        <span class="ringp sm" style="--p:${Math.max(pct, 2)}"><b>${dayIndex}</b></span>
        <span class="t"><small>${esc(t("reading_today"))}${done ? " · " + esc(t("done_today")) : ""}</small><b>${esc(e && e.c ? t("catchup") : readingLabel(e))}</b>
          <span>${st.streak ? `${st.streak} ${esc(t("streak"))}` : `${st.days}/${st.total} ${esc(t("days_read"))}`}</span></span>
        <span class="go">${icon(done ? "check" : "right", "sm")}</span>
      </a>

      <div class="lst">
        <a href="#/read/${m + 1}/${d}?notes=1"><span class="i">${icon("pen", "xs")}</span><span class="t"><b>${esc(t("my_thoughts"))}</b><span>${note && (note.text || note.cenacle) ? esc((note.text || note.cenacle).slice(0, 60)) + "…" : esc(t("thoughts_ph"))}</span></span>${icon("right", "xs chev")}</a>
        <div><span class="i">${icon("alarm", "xs")}</span><a class="t" href="#/alarm-settings"><b>${esc(t("alarm_short"))}</b><span>${a.on ? esc(a.time.replace(":", "h")) : esc(t("alarm_off_sub"))}</span></a>
          <label class="toggle sm"><input type="checkbox" data-act="alarm-on" ${a.on ? "checked" : ""}><i></i></label></div>
        ${Auth.enabled && !S.user ? `<a href="#/settings"><span class="i">${icon("user", "xs")}</span><span class="t"><b>${esc(t("join_title"))}</b><span>${esc(t("join_short"))}</span></span>${icon("right", "xs chev")}</a>` : ""}
        ${Cloud.pushState() === "ask" ? `<div><span class="i">${icon("bell", "xs")}</span><span class="t"><b>${esc(t("notifs_church"))}</b><span>${esc(t("notifs_sub"))}</span></span><label class="toggle sm"><input type="checkbox" data-act="push-on"><i></i></label></div>` : ""}
      </div>

      <div id="home-ann">${homeAnnounces()}</div>
      <section class="section" id="home-edify">${homeEdify()}</section>
      ${partners()}
    </div>`;
  };
  function homeEdify() {
    const vids = Feed.videos().slice(0, 8);
    if (!vids.length) return "";
    return `<div class="section-head"><h2>${esc(t("latest_media"))}</h2><a href="#/media">${esc(t("see_all"))}</a></div>
      ${Auth.locked ? lockCard() : `<div class="hscroll">${vids.map(vcard).join("")}</div>`}`;
  }
  V.today.mount = async () => {
    const { m, d } = todayMD();
    const vref = verseOfDay(m, d);
    const el = $("#vod-text");
    if (el) {
      try {
        const vs = await Bible.verses(S.version, vref);
        const txt = vs.map(x => Bible.clean(x.t)).join(" ");
        el.textContent = "« " + txt + " »"; el.dataset.text = txt; el.style.animation = "fadein .6s both";
      } catch (e) { el.textContent = refLabel(vref); }
    }
    const before = JSON.stringify(Feed.get().videos.slice(0, 8).map(v => v.yt));
    const annB = JSON.stringify(Cloud.announces().map(a => a.id + a.title));
    await Promise.all([Feed.load(), Cloud.load()]);
    const ab = $("#home-ann"); if (ab && JSON.stringify(Cloud.announces().map(a => a.id + a.title)) !== annB) ab.innerHTML = homeAnnounces();
    const box = $("#home-edify");
    if (box && JSON.stringify(Feed.get().videos.slice(0, 8).map(v => v.yt)) !== before) box.innerHTML = homeEdify();
  };

  /* ───────────────────── Lecture du jour ───────────────────── */
  V.read = (m, d) => {
    m = +m - 1; d = +d;
    const e = planEntry(m, d);
    if (!e) return V.notfound();
    const done = isDone(m, d);
    const label = readingLabel(e);
    const note = S.notes.find(n => n.dayKey === doneKey(m, d)) || {};
    const vref = verseOfDay(m, d);
    return `
    ${topbar(`${d} ${MONTHS[L()][m]}`, { back: true, right: `
      <button class="pill" data-act="pick-version">${esc(versionById(S.version).short)} ${icon("down", "xs")}</button>
      <button class="iconbtn" data-act="listen-reading" id="listen-btn" aria-label="${esc(t("listen_chapter"))}">${icon("headphones")}</button>
      <button class="iconbtn" data-act="text-size" aria-label="${esc(t("text_size"))}">${icon("aa")}</button>` })}
    <div class="reader" id="reader-wrap">
      <div class="bk"><small>${esc(t("reading_of_day"))}</small><b style="font-size:2rem;font-weight:400;line-height:1.2">${esc(e.c ? t("catchup") : label)}</b>
        ${e.m ? `<p class="small muted" style="margin-top:8px">${esc(t("reread"))}</p>` : ""}
        ${e.c ? `<p class="small muted" style="margin-top:8px">${esc(t("catchup_desc"))}</p>` : ""}
        <p class="small" style="margin-top:10px"><span class="muted">${esc(t("verse_of_day"))} ·</span> <a class="link" href="#/bible/${vref.b}/${vref.c}?v=${vref.v1}">${esc(refLabel(vref))}</a></p>
        <span class="orn"></span></div>
      <article id="reader">${e.c ? "" : '<div class="skeleton"></div>'.repeat(8)}</article>
      <div id="done-zone" style="margin-top:2rem">${doneZone(m, d, done)}</div>
      ${thoughtsBox(doneKey(m, d), label, note)}
    </div>`;
  };
  function thoughtsBox(key, label, note) {
    return `<section class="thoughts" id="thoughts" data-key="${esc(key)}" data-label="${esc(label)}">
        <div class="hd"><h3>${esc(t("my_thoughts"))}</h3><span class="saved" id="saved-ind"></span></div>
        <textarea class="textarea" data-f="text" placeholder="${esc(t("thoughts_ph"))}">${esc(note.text || Object.values(note.lampe || {}).filter(Boolean).join("\n\n"))}</textarea>
        <div class="cen">
          <h4>${icon("users", "sm")} ${esc(t("cenacle_title"))}</h4><p>${esc(t("cenacle_sub"))}</p>
          <textarea class="textarea" data-f="cenacle" placeholder="${esc(t("cenacle_ph"))}">${esc(note.cenacle || "")}</textarea>
        </div>
        <div class="acts">
          <button class="btn sm" data-act="share-cenacle">${icon("whatsapp", "xs")} ${esc(t("share_group"))}</button>
          <a class="btn sm ghost" href="#/journal">${icon("journal", "xs")} ${esc(t("all_notes"))}</a>
        </div>
      </section>`;
  }
  function doneZone(m, d, done) {
    return done
      ? `<div class="card pad" style="display:flex;align-items:center;gap:10px;color:var(--ok);font-weight:700">${icon("check")} <span style="flex:1">${esc(t("done_today"))}</span><button class="btn sm ghost" data-act="undone" data-m="${m}" data-d="${d}">${icon("x", "xs")}</button></div>`
      : `<button class="btn block sun" style="height:54px" data-act="mark-done" data-m="${m}" data-d="${d}">${icon("check", "sm")} ${esc(t("mark_done"))}</button>`;
  }
  window.doneZone = doneZone;
  V.read.mount = async (m, d, q) => {
    m = +m - 1; d = +d;
    const e = planEntry(m, d);
    bindThoughts();
    if (new URLSearchParams(q || "").get("notes")) setTimeout(() => $("#thoughts")?.scrollIntoView({ behavior: "smooth", block: "start" }), 250);
    const box = $("#reader");
    if (e && e.p) {
      const parts = [];
      for (const [b, chs] of e.p) for (const c of chs) parts.push([b, c]);
      box.innerHTML = parts.map(([b, c]) => `<section><h2 class="chap"><small>${esc(bookName(b))}</small>${esc(t("chapter"))} ${c}</h2><div class="text${S.font === "sans" ? " sans" : ""}" data-b="${b}" data-c="${c}"><div class="skeleton"></div><div class="skeleton"></div></div></section>`).join("");
      await Promise.all(parts.map(([b, c]) => fillChapter($(`.text[data-b="${b}"][data-c="${c}"]`, box), b, c)));
    }
  };
  function bindThoughts() {
    const box = $("#thoughts"); if (!box) return;
    let tmr;
    box.addEventListener("input", () => {
      clearTimeout(tmr);
      tmr = setTimeout(() => {
        const key = box.dataset.key;
        let n = S.notes.find(x => x.dayKey === key);
        const text = $('[data-f="text"]', box).value, cenacle = $('[data-f="cenacle"]', box).value;
        if (!n && !text.trim() && !cenacle.trim()) return;
        if (!n) { n = { id: "n" + Date.now(), dayKey: key, created: Date.now(), cat: "meditation", title: box.dataset.label, ref: box.dataset.label }; S.notes.unshift(n); }
        n.text = text; n.cenacle = cenacle; n.lampe = {}; n.updated = Date.now();
        save();
        $("#saved-ind").innerHTML = `${icon("check", "xs")} ${esc(t("autosaved"))}`;
      }, 450);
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
      if (focusV) { const t0 = $(`.v[data-v="${focusV}"]`, el); if (t0) { t0.classList.add("speaking"); setTimeout(() => t0.scrollIntoView({ block: "center", behavior: "smooth" }), 80); setTimeout(() => t0.classList.remove("speaking"), 2600); } }
    } catch (err) {
      el.innerHTML = `<div class="card pad" style="font-family:var(--sans);font-size:.875rem"><p class="muted">${esc(t("offline_err"))}</p>
        <div style="display:flex;gap:8px;margin-top:12px"><button class="btn sm" data-act="retry">${icon("refresh", "xs")} ${esc(t("retry"))}</button>
        <a class="btn sm ghost" href="#/versions">${icon("download", "xs")} ${esc(t("versions"))}</a></div></div>`;
    }
  }
  window.fillChapter = fillChapter;

  /* ───────────────────────── Bible (liseuse) ───────────────────────── */
  V.chapter = (b, c) => {
    b = +b; c = +c;
    const bk = BOOKS[b - 1]; if (!bk) return V.notfound();
    const ver = versionById(S.version);
    const last = b === 66 && c === 22, firstC = b === 1 && c === 1;
    return `
    <header class="bible-bar" id="bible-bar"><div class="in">
      <button class="pill ref" data-act="open-picker">${esc(bookName(b))} ${c} ${icon("down", "xs")}</button>
      <button class="pill" data-act="pick-version">${esc(ver.short)} ${icon("down", "xs")}</button>
      <span class="grow"></span>
      <button class="iconbtn" data-act="listen-chapter" id="listen-btn" aria-label="${esc(t("listen_chapter"))}">${icon("headphones")}</button>
      <button class="iconbtn" data-act="text-size" aria-label="${esc(t("text_size"))}">${icon("aa")}</button>
      <button class="iconbtn" data-go="#/search" aria-label="${esc(t("search"))}">${icon("search")}</button>
      <button class="iconbtn" data-go="#/favorites" aria-label="${esc(t("favorites"))}">${icon("star")}</button>
    </div></header>
    <article class="reader">
      <div class="bk"><small>${esc(bookName(b))}</small><b>${c}</b><span class="orn"></span></div>
      ${ver.strong && S.showStrong ? `<p class="small muted" style="text-align:center;margin:-10px 0 18px">${esc(t("strong_hint"))}</p>` : ""}
      <div class="text${S.font === "sans" ? " sans" : ""}" id="chap-text" data-b="${b}" data-c="${c}">${'<div class="skeleton"></div>'.repeat(10)}</div>
      <div class="reader-end">
        ${!last ? `<button class="btn block soft" data-act="nav-chapter" data-dir="1" style="height:54px">${esc(t("next_chapter"))} · ${esc(bookName(c >= bk[4] ? b + 1 : b))} ${c >= bk[4] ? 1 : c + 1} ${icon("right", "sm")}</button>` : ""}
        <a class="card yv-link" href="${esc(safeUrl(YV.url(b, c)))}" target="_blank" rel="noopener"><span class="yv">${icon("bookopen", "sm")}</span><div class="t"><b>${esc(t("open_yv"))}</b><span>${esc(t("open_yv_sub"))}</span></div>${icon("external", "sm chev")}</a>
        ${GUIDE.cards.fr[b] ? `<a class="card yv-link" href="#/book/${b}"><span class="badge-ico gold">${icon("info", "sm")}</span><div class="t"><b>${esc(t("open_card"))}</b><span>${esc(bookName(b))}</span></div>${icon("right", "sm chev")}</a>` : ""}
      </div>
    </article>
    <nav class="chapnav" id="chapnav">
      <button data-act="nav-chapter" data-dir="-1" ${firstC ? "disabled" : ""} aria-label="${esc(t("prev"))}">${icon("left")}</button>
      <button data-act="nav-chapter" data-dir="1" ${last ? "disabled" : ""} aria-label="${esc(t("next"))}">${icon("right")}</button>
    </nav>`;
  };
  V.chapter.mount = (b, c, q) => {
    S.last = { b: +b, c: +c }; save();
    const v = new URLSearchParams(q || "").get("v");
    fillChapter($("#chap-text"), +b, +c, S.version, v);
  };

  /* Sélecteur livre → chapitre (plein écran) */
  window.openPicker = () => {
    const cur = S.last || { b: 43, c: 1 };
    const el = document.createElement("div"); el.className = "picker"; el.id = "picker";
    const rows = (a, z) => BOOKS.slice(a, z).map((bk, i) => { const b = a + i + 1; return `<div class="bkw" data-name="${esc((bk[0] + " " + bk[1]).toLowerCase())}"><button class="bk-row${b === cur.b ? " cur" : ""}" data-b="${b}">${esc(bk[L() === "en" ? 1 : 0])}<small>${bk[4]}</small></button></div>`; }).join("");
    el.innerHTML = `<div class="ph"><input class="input" id="pk-q" placeholder="${esc(t("search_book"))}" autocomplete="off"><button class="iconbtn" data-pk="close" aria-label="Fermer">${icon("x")}</button></div>
      <div class="pb"><div class="tst">${esc(t("old_t"))}</div>${rows(0, 39)}<div class="tst">${esc(t("new_t"))}</div>${rows(39, 66)}</div>`;
    document.body.appendChild(el);
    const open = (b) => {
      const had = $(`.bk-row[data-b="${b}"]`, el).parentElement.querySelector(".chapgrid");
      $$(".chapgrid", el).forEach(g => g.remove());
      if (had) return;
      const w = $(`.bk-row[data-b="${b}"]`, el).parentElement;
      w.insertAdjacentHTML("beforeend", `<div class="chapgrid">${Array.from({ length: BOOKS[b - 1][4] }, (_, i) => `<button data-c="${i + 1}" data-b="${b}" class="${b === cur.b && i + 1 === cur.c ? "cur" : ""}">${i + 1}</button>`).join("")}</div>`);
      setTimeout(() => w.scrollIntoView({ block: "start", behavior: "smooth" }), 30);
    };
    el.addEventListener("click", ev => {
      if (ev.target.closest('[data-pk="close"]')) { el.remove(); return; }
      const ch = ev.target.closest(".chapgrid button");
      if (ch) { el.remove(); nav(`#/bible/${ch.dataset.b}/${ch.dataset.c}`); return; }
      const r = ev.target.closest(".bk-row"); if (r) open(+r.dataset.b);
    });
    $("#pk-q", el).addEventListener("input", ev => {
      const norm = s => s.normalize("NFD").replace(/[̀-ͯ]/g, "");
      const q = norm(ev.target.value.trim().toLowerCase());
      $$(".bkw", el).forEach(w => w.hidden = q && !norm(w.dataset.name).includes(q));
      $$(".tst", el).forEach(x => x.hidden = !!q);
    });
    setTimeout(() => open(cur.b), 50);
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
        return `<a class="row" href="#/bible/${x.b}/${x.c}?v=${x.v}"><div class="t"><b>${esc(bookName(x.b))} ${x.c}:${x.v}</b><span class="serif" style="font-size:.9375rem;color:var(--ink-2)">${txt}</span></div></a>`;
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
          <span style="width:6px;height:38px;border-radius:4px;flex:none;background:${S.hl[k] ? `var(--hl-${S.hl[k]})` : "var(--gold)"}"></span>
          <div class="t"><b>${esc(bookName(b))} ${c}:${v}</b><span class="serif vt" style="font-size:.9375rem;color:var(--ink-2)">…</span></div></a>`;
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
    const now = appNow();
    const cur = todayMD(now);
    const sel = +(new URLSearchParams(q || "").get("m") ?? cur.m);
    const days = GUIDE[S.plan][sel];
    const st = planStats();
    const books = monthBooks(sel);
    const pct = Math.round(st.days / st.total * 100);
    const mStat = i => { const all = GUIDE[S.plan][i].filter(x => !x.c); return [all.length, GUIDE[S.plan][i].filter((x, j) => !x.c && isDone(i, j + 1)).length]; };
    const [mt, md] = mStat(sel);
    return `
    <div class="page enter">
      <div><h1 class="page-title">${esc(t("plan_title"))}</h1><p class="page-sub">${esc(S.plan === "fr" ? t("plan_fr_sub") : t("plan_en_sub"))}</p></div>

      <section class="plan-hero"><span class="orb o1"></span><span class="orb o2"></span>
        <div class="ringbig" style="--p:${Math.max(pct, 1)}"><b>${pct}%<small>${esc(t("progress"))}</small></b></div>
        <div class="st">
          <div><b>${st.days}</b> <span>${esc(t("days_read"))} / ${st.total}</span></div>
          <div><b>${st.streak}</b> <span>${esc(t("streak_long"))} · ${esc(t("best"))} ${st.best}</span></div>
          <div><b>${st.chapters}</b> <span>${esc(t("chapters"))}</span></div>
        </div>
      </section>

      <div class="plan-choice">
        <button class="${S.plan === "fr" ? "on" : ""}" data-act="set-plan" data-v="fr"><b>${esc(t("plan_fr"))}</b><span>${esc(t("plan_fr_sub"))}</span><em class="tag" style="font-style:normal;background:rgba(44,62,110,.1);color:var(--navy-2)">${esc(t("plan_fr_tag"))}</em></button>
        <button class="${S.plan === "en" ? "on" : ""}" data-act="set-plan" data-v="en"><b>${esc(t("plan_en"))}</b><span>${esc(t("plan_en_sub"))}</span><em class="tag" style="font-style:normal">${esc(t("plan_en_tag"))}</em></button>
      </div>

      <div class="mcards" id="months">
        ${MONTHS[L()].map((mn, i) => {
          const [tot, dn] = mStat(i);
          const bks = monthBooks(i).map(b => bookName(b)).join(", ");
          return `<button class="mcard m${i}${i === sel ? " on" : ""}" data-go="#/plan?m=${i}">
            ${i === cur.m ? `<span class="now">${L() === "en" ? "Now" : "En cours"}</span>` : ""}
            <span class="mn">${esc(mn)}</span>
            <span><span class="bk">${esc(bks)}</span><span class="mp"><i style="width:${tot ? dn / tot * 100 : 0}%"></i></span><span class="cnt">${dn}/${tot}</span></span>
          </button>`;
        }).join("")}
      </div>

      <div class="month-head"><h2>${esc(MONTHS[L()][sel])} ${PLAN_YEAR}</h2><span class="small muted">${md}/${mt}</span></div>
      <div class="mbooks">${books.map(b => `<a href="#/book/${b}">${esc(bookName(b))}</a>`).join("")}</div>

      <div class="days">
        ${days.map((e, i) => {
          const d = i + 1; const dn = isDone(sel, d);
          const today = sel === cur.m && d === cur.d;
          const wd = new Date(PLAN_YEAR, sel, d).getDay();
          return `<div class="dayrow${today ? " today" : ""}${dn ? " done" : ""}">
            <div class="n"><b>${d}</b><small>${esc(t("days_short")[wd])}</small></div>
            <a class="t" href="#/read/${sel + 1}/${d}"><b>${esc(e.c ? t("catchup") : readingLabel(e))}</b>
              <span>${e.m ? esc(t("reread")) : e.c ? "" : esc(t("verse_of_day")) + " · " + esc(refLabel(verseOfDay(sel, d)))}</span></a>
            ${e.c ? "" : `<button class="check${dn ? " on" : ""}" data-act="toggle-done" data-m="${sel}" data-d="${d}" aria-label="${esc(t("mark_done"))}">${icon("check", "xs")}</button>`}
          </div>`;
        }).join("")}
      </div>
    </div>`;
  };
  V.plan.mount = (q) => {
    const on = $("#months .on"); on && on.scrollIntoView({ inline: "center", block: "nearest" });
    if (new URLSearchParams(q || "").get("m") == null) { const td = $(".dayrow.today"); td && setTimeout(() => td.scrollIntoView({ block: "center", behavior: "smooth" }), 500); }
  };

  V.book = (b) => {
    b = +b;
    const c = L() === "en" && GUIDE.cards.en[b] ? GUIDE.cards.en[b] : GUIDE.cards.fr[b];
    if (!c) return V.notfound();
    const blk = (ic, h, body) => body ? `<div class="blk"><h4>${icon(ic, "xs")} ${esc(h)}</h4>${body}</div>` : "";
    return `${topbar(c.name, { back: true })}
    <div class="page enter">
      <div class="card bookcard" style="margin-top:4px">
        <div class="hdr"><div class="eyebrow">${esc(c.genre)}${c.chapters ? " · " + c.chapters + " " + esc(t("chapters")) : ""}</div><h2>${esc(c.name)}</h2><p>${esc(c.intro)}</p></div>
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
      <a class="btn block sun" style="margin-top:14px" href="#/bible/${b}/1">${icon("bookopen", "sm")} ${esc(t("read_book"))}</a>
    </div>`;
  };

  /* ───────────────────────── Mes notes ───────────────────────── */
  V.journal = (q) => {
    const cat = new URLSearchParams(q || "").get("c") || "";
    const cats = t("cats");
    const list = S.notes.filter(n => !cat || n.cat === cat || (cat === "cenacle" && n.cenacle)).sort((a, b) => (b.updated || b.created) - (a.updated || a.created));
    const preview = n => cat === "cenacle" ? n.cenacle : (n.text || n.cenacle || Object.values(n.lampe || {}).filter(Boolean).join(" · "));
    return `${topbar(t("notes_title"), { back: true })}
    <div class="page enter">
      <p class="page-sub" style="margin-top:-4px">${esc(t("notes_sub"))}</p>
      <div class="chips" style="margin-top:14px">
        <button class="chip${!cat ? " on" : ""}" data-go="#/journal">${esc(t("all"))}</button>
        ${Object.entries(cats).map(([k, v]) => `<button class="chip${cat === k ? " on" : ""}" data-go="#/journal?c=${k}">${esc(v)}</button>`).join("")}
      </div>
      <div>${list.length ? list.map(n => `
        <a class="note-card" href="#/note/${n.id}">
          <div class="meta"><span class="cat${n.cat === "cenacle" ? " cenacle" : ""}">${esc(cats[n.cat] || n.cat)}</span>${n.cenacle && n.cat !== "cenacle" ? `<span class="cat cenacle">${esc(cats.cenacle)}</span>` : ""}${esc(fmtDate(new Date(n.updated || n.created), { day: "numeric", month: "short" }))}</div>
          <b>${esc(n.title || t("new_note"))}</b><p>${esc(preview(n) || "")}</p>
        </a>`).join("") : `<div class="empty"><div class="badge-ico terra">${icon("pen", "lg")}</div><b>${esc(t("no_notes"))}</b><p>${esc(t("no_notes_sub"))}</p></div>`}</div>
    </div>
    <a class="btn gold fab" href="#/note/new" aria-label="${esc(t("new_note"))}">${icon("plus")}</a>`;
  };

  V.note = (id, q) => {
    const params = new URLSearchParams(q || "");
    const n = id === "new" ? { id: "", title: "", text: "", cenacle: "", ref: params.get("ref") || "", cat: params.get("cat") || "meditation", created: Date.now() } : S.notes.find(x => x.id === id);
    if (!n) return V.notfound();
    const legacy = Object.values(n.lampe || {}).filter(Boolean).join("\n\n");
    return `${topbar(id === "new" ? t("new_note") : (n.title || t("journal")), { back: true, right: id !== "new" ? `<button class="iconbtn" data-act="del-note" data-id="${n.id}" aria-label="${esc(t("delete"))}">${icon("trash")}</button>` : "" })}
    <div class="page">
      <form data-form="note" data-id="${esc(n.id)}">
        <div class="small muted" style="margin-top:4px">${esc(fmtDate(new Date(n.created), { weekday: "long", day: "numeric", month: "long", year: "numeric" }))}</div>
        <label class="field"><span>${esc(t("title"))}</span><input class="input" name="title" value="${esc(n.title)}" required></label>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
          <label class="field"><span>${esc(t("category"))}</span><select class="select" name="cat">${Object.entries(t("cats")).map(([k, v]) => `<option value="${k}"${n.cat === k ? " selected" : ""}>${esc(v)}</option>`).join("")}</select></label>
          <label class="field"><span>${esc(t("linked_verse"))}</span><input class="input" name="ref" value="${esc(n.ref || "")}" placeholder="${L() === "en" ? "John 3:16" : "Jean 3:16"}"></label>
        </div>
        <section class="thoughts" style="margin-top:1.25rem">
          <h3>${esc(t("my_thoughts"))}</h3>
          <textarea class="textarea" name="text" placeholder="${esc(t("thoughts_ph"))}">${esc(n.text || legacy)}</textarea>
          <div class="cen"><h4>${icon("users", "sm")} ${esc(t("cenacle_title"))}</h4><p>${esc(t("cenacle_sub"))}</p>
            <textarea class="textarea" name="cenacle" placeholder="${esc(t("cenacle_ph"))}">${esc(n.cenacle || "")}</textarea></div>
        </section>
        <button class="btn block" style="margin-top:16px">${icon("check", "sm")} ${esc(t("save"))}</button>
      </form>
    </div>`;
  };

  /* ───────────────────────── Édification · Podcast · Images ───────────────────────── */
  const TABS_M = ["videos", "podcast", "songs", "gallery"];
  V.media = (q) => {
    const p = new URLSearchParams(q || "");
    const tab = TABS_M.includes(p.get("tab")) ? p.get("tab") : "videos";
    const i = TABS_M.indexOf(tab);
    return `
    <div class="page wide">
      <div><h1 class="page-title">${esc(t("media_title"))}</h1><p class="page-sub">${esc(t("media_sub"))}</p></div>
      <div class="tabs" role="tablist"><span class="ind" style="width:calc((100% - 8px) / 4);transform:translateX(${i * 100}%)"></span>
        <button class="${tab === "videos" ? "on" : ""}" data-tab="videos">${icon("media", "sm")} ${esc(t("edify_tab"))}</button>
        <button class="${tab === "podcast" ? "on" : ""}" data-tab="podcast">${icon("mic", "sm")} ${esc(t("podcast_tab"))}</button>
        <button class="${tab === "songs" ? "on" : ""}" data-tab="songs">${icon("music", "sm")} ${esc(t("songs_tab"))}</button>
        <button class="${tab === "gallery" ? "on" : ""}" data-tab="gallery">${icon("image", "sm")} ${esc(t("gallery_tab"))}</button>
      </div>
      <div id="media-body" class="enter">${mediaBody(tab, p.get("c") || "")}</div>
    </div>`;
  };
  function mediaBody(tab, cat) {
    if (Auth.locked) return lockCard();
    if (tab === "podcast") return podcastBody(cat);
    if (tab === "gallery") return galleryBody();
    if (tab === "songs") return songsBody();
    const all = Feed.videos();
    const cats = ["teaching", "declaration", "prayer", "worship"];
    const list = all.filter(v => !cat || v.cat === cat);
    const top = list[0];
    return `
      ${top ? `<div class="section" style="margin-top:1.25rem"><button class="feature" data-act="play-video" data-yt="${esc(top.yt)}" data-t="${esc(top.title)}" data-s="${esc(top.speaker || "")}" data-d="${esc(top.date || "")}">
        <img src="${thumb(top.yt, true)}" data-fb="${thumb(top.yt)}" alt=""><span class="play">${icon("play")}</span>
        <div class="cap"><div class="eyebrow">${Date.now() - new Date(top.date) < 36e5 * 30 ? '<span class="live-dot"></span>' : ""}${esc(t("latest_from"))} · ${esc(shortDate(top.date))}</div><b>${esc(top.title)}</b><span>${esc(top.speaker || "")}</span></div></button></div>` : ""}
      <div class="chips" style="margin-top:1.25rem">
        <button class="chip${!cat ? " on" : ""}" data-go="#/media?tab=videos">${esc(t("all"))}</button>
        ${cats.map(k => `<button class="chip${cat === k ? " on" : ""}" data-go="#/media?tab=videos&c=${k}">${esc(t("mcats")[k])}</button>`).join("")}
      </div>
      <div class="section" style="margin-top:1.25rem">${list.length > 1 ? `<div class="vgrid">${list.slice(1, 40).map(vcard).join("")}</div>` : `<div class="empty">${esc(L() === "en" ? "Content coming soon." : "Contenus bientôt disponibles.")}</div>`}</div>
      <div class="section"><div class="section-head"><h2>${esc(t("follow"))}</h2></div>${socialsHtml()}</div>`;
  }
  const POD = [["journey", "m11", "users"], ["testimony", "m3", "heart"], ["growth", "m2", "sparkle"], ["leadership", "m4", "flame"]];
  function podcastBody(cat) {
    const pool = [...(C().podcast || []), ...Cloud.items("podcast"), ...Feed.videos(null, null).filter(v => ["testimony", "journey", "growth", "leadership"].includes(v.cat))];
    const eps = pool.filter(x => !cat || x.cat === cat).sort((a, b) => (b.date || "").localeCompare(a.date || ""));
    const count = k => pool.filter(x => x.cat === k).length;
    return `
      <section class="pod-hero"><div class="wave" aria-hidden="true">${Array.from({ length: 9 }, (_, i) => `<i style="animation-delay:${(i * .13).toFixed(2)}s;height:${30 + (i * 37 % 60)}%"></i>`).join("")}</div>
        <div class="eyebrow">Podcast</div><h2>${esc(t("pod_title"))}</h2><p>${esc(t("pod_sub"))}</p></section>
      <div class="section" style="margin-top:1.25rem"><div class="pod-cats">${POD.map(([k, g, ic]) => `<button class="pod-cat ${g}${cat === k ? " on" : ""}" data-go="#/media?tab=podcast${cat === k ? "" : "&c=" + k}">${icon(ic, "sm")}<span><b>${esc(t("mcats")[k])}</b><br><span>${count(k) ? count(k) + (L() === "en" ? " episodes" : " épisodes") : esc(t("pod_cat_soon"))}</span></span></button>`).join("")}</div></div>
      <div class="section"><div class="section-head"><h2>${esc(cat ? t("mcats")[cat] : (L() === "en" ? "Episodes" : "Épisodes"))}</h2></div>
        ${eps.length ? eps.map(x => `<button class="ep" data-act="play-video" data-yt="${esc(x.yt || "")}" data-a="${esc(x.audio || "")}" data-t="${esc(x.title)}" data-s="${esc(x.speaker || "")}" data-d="${esc(x.date || "")}">
          <span class="cv">${x.yt ? `<img loading="lazy" src="${thumb(x.yt)}" alt="">` : x.image ? `<img loading="lazy" src="${esc(x.image)}" alt="">` : icon("headphones")}</span>
          <span class="t"><b>${esc(x.title)}</b><span>${esc(x.speaker || "")}${x.duration ? " · " + esc(x.duration) : ""}</span></span><span class="pl">${icon("play", "xs")}</span></button>`).join("")
          : `<div class="empty"><div class="badge-ico terra">${icon("mic", "lg")}</div><b>${esc(t("pod_soon"))}</b></div>`}
      </div>
      ${(C().books || []).length ? `<div class="section"><div class="section-head"><h2>${esc(t("pod_books"))}</h2></div>
        ${C().books.map(bk => `<${bk.link ? `a href="${esc(safeUrl(bk.link))}" target="_blank" rel="noopener"` : "div"} class="card bookpod"><span class="cover">${esc(bk.author.replace(/^Pasteur\s+/, ""))}</span><span class="t"><b>${esc(tr(bk.title))}</b><span>${esc(tr(bk.desc))}</span></span></${bk.link ? "a" : "div"}>`).join("")}</div>` : ""}`;
  }
  /* Chants des frères et sœurs (ajoutés depuis le tableau de bord) */
  function songsBody() {
    const songs = Cloud.items("song");
    return `<div class="section" style="margin-top:1.25rem"><div class="section-head"><h2>${esc(t("songs_title"))}</h2></div>
      <p class="small muted" style="margin:-8px 0 14px">${esc(t("songs_sub"))}</p>
      ${songs.length ? `<div class="songs">${songs.map(s => `<button class="song" data-act="play-video" data-a="${esc(s.audio || "")}" data-t="${esc(s.title)}" data-s="${esc(s.artist || "")}" data-d="${esc(s.date || "")}" data-lyr="${esc(s.id)}">
        <span class="cv">${s.image ? `<img loading="lazy" src="${esc(s.image)}" alt="">` : icon("music")}</span>
        <span class="t"><b>${esc(s.title)}</b><span>${esc(s.artist || "")}${s.duration ? " · " + esc(s.duration) : ""}</span></span><span class="pl">${icon("play", "xs")}</span></button>`).join("")}</div>`
        : `<div class="empty"><div class="badge-ico gold">${icon("music", "lg")}</div><b>${esc(t("songs_soon"))}</b><p>${esc(t("songs_soon_sub"))}</p></div>`}</div>`;
  }
  /* Annonces et événements (tableau de bord) */
  function homeAnnounces() {
    const list = Cloud.announces().slice(0, 4);
    if (!list.length) return "";
    return `<section class="section"><div class="section-head"><h2>${esc(t("announces"))}</h2></div>
      <div class="ann">${list.map(a => {
        const d = a.eventDate ? new Date(a.eventDate + "T12:00") : null;
        return `<button class="an" data-act="open-announce" data-id="${esc(a.id)}">
          ${a.image ? `<img loading="lazy" src="${esc(a.image)}" alt="">` : d ? `<span class="dt"><b>${d.getDate()}</b>${esc(d.toLocaleDateString(L() === "en" ? "en-GB" : "fr-FR", { month: "short" }))}</span>` : `<span class="dt ic">${icon("megaphone", "sm")}</span>`}
          <span class="t">${a.pinned ? `<small>${esc(t("pinned"))}</small>` : d ? `<small>${esc(fmtDate(d, { weekday: "long", day: "numeric", month: "long" }))}${a.eventTime ? " · " + esc(a.eventTime.replace(":", "h")) : ""}</small>` : ""}<b>${esc(a.title)}</b>${a.place ? `<span>${esc(a.place)}</span>` : a.body ? `<span>${esc(a.body.slice(0, 70))}</span>` : ""}</span>${icon("right", "xs chev")}</button>`;
      }).join("")}</div></section>`;
  }
  window.homeAnnounces = homeAnnounces;
  function allAlbums() { return [...Cloud.items("album"), ...(C().albums || []), ...(Feed.get().albums || [])].sort((a, b) => (b.date || "").localeCompare(a.date || "")); }
  window.allAlbums = allAlbums;
  function galleryBody() {
    const al = allAlbums();
    return `<div class="section" style="margin-top:1.25rem"><div class="section-head"><h2>${esc(t("gallery_title"))}</h2></div>
      <p class="small muted" style="margin:-8px 0 14px">${esc(t("gallery_sub"))}</p>
      ${al.length ? `<div class="albums">${al.map((a, i) => `<button class="album" data-act="open-album" data-i="${i}">
        <img loading="lazy" src="${esc(a.photos[0].thumb || a.photos[0].src)}" ${a.photos[0].fallback ? `data-fb="${esc(a.photos[0].fallback)}"` : ""} alt="">
        <span class="count">${a.photos.length} ${esc(t("photos"))}</span>
        <span class="cap"><b>${esc(a.title)}</b><span>${esc(shortDate(a.date))}</span></span></button>`).join("")}</div>`
        : `<div class="empty"><div class="badge-ico gold">${icon("image", "lg")}</div><b>${esc(t("gallery_title"))}</b><p>${esc(L() === "en" ? "Photos coming soon." : "Les photos arrivent bientôt.")}</p></div>`}</div>`;
  }
  window.mediaBody = mediaBody;
  V.media.mount = async (q) => {
    const p = new URLSearchParams(q || "");
    const before = Feed.get().updated + "|" + Cloud.all().length + (Cloud.all()[0] || {}).id;
    await Promise.all([Feed.load(), Cloud.load()]);
    if (Feed.get().updated + "|" + Cloud.all().length + (Cloud.all()[0] || {}).id !== before) { const b = $("#media-body"); if (b) b.innerHTML = mediaBody(TABS_M.includes(p.get("tab")) ? p.get("tab") : "videos", p.get("c") || ""); }
  };

  function socialsHtml() {
    const s = C().social;
    const items = [["youtube", "YouTube", s.youtube], ["facebook", "Facebook", s.facebook], ["instagram", "Instagram", s.instagram], ["whatsapp", "WhatsApp", s.whatsappChannel || (C().whatsapp ? "https://wa.me/" + C().whatsapp : "")],
      ["xlogo", "X", s.x], ["tiktok", "TikTok", s.tiktok], ["globe", "Site web", s.website]].filter(x => x[2]);
    return `<div class="socials">${items.map(([ic, n, u]) => `<a href="${esc(safeUrl(u))}" target="_blank" rel="noopener">${icon(ic)}${esc(n)}</a>`).join("")}</div>`;
  }

  /* ───────────────────────── Église ───────────────────────── */
  V.church = () => {
    const c = C();
    const f = Feed.get();
    const heroYt = (f.videos.find(v => v.cat === "worship" && v.source === "lubumbashi") || f.videos[0] || {}).yt;
    const sched = c.schedule.map(s => {
      const days = Array.isArray(s.day) ? s.day : [s.day];
      const when = days.length === 5 && days.join() === "1,2,3,4,5" ? t("weekdays") : days.map(d => t("days_long")[d]).join(", ");
      return `<div class="row"><div class="sched"><div class="when ${s.color || "m0"}"><b>${esc(days.length > 1 ? (L() === "en" ? "Mon–Fri" : "Lun–Ven") : t("days_short")[days[0]])}</b><span>${esc(s.start ? s.start.replace(":", "h") : "")}</span></div>
        <div class="t"><b>${esc(tr(s.title))}</b><span>${esc(when)}${s.start ? " · " + s.start.replace(":", "h") + (s.end ? " – " + s.end.replace(":", "h") : "") : ""}${s.place ? " · " + esc(tr(s.place)) : ""}</span></div></div></div>`;
    }).join("");
    const events = (c.events || []).filter(e => new Date(e.date) >= new Date(new Date().toDateString())).sort((a, b) => a.date.localeCompare(b.date));
    const ann = (f.announce || []).filter(a => Date.now() - new Date(a.date) < 10 * 864e5);
    const contact = [
      ["pin", t("directions"), "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(c.mapsQuery || c.address)],
      c.phone && ["phone", t("call"), "tel:" + c.phone.replace(/\s/g, "")],
      c.whatsapp && ["whatsapp", "WhatsApp", "https://wa.me/" + c.whatsapp],
      c.email && ["mail", "E-mail", "mailto:" + c.email]
    ].filter(Boolean);
    const grads = ["m0", "m11", "m3", "m4", "m6", "m1", "m2", "m9"];
    return `<div class="page">
      <section class="church-hero">
        ${heroYt ? `<img class="bg" src="${thumb(heroYt, true)}" data-fb="${thumb(heroYt)}" alt="">` : ""}
        ${wordmark("sm")}
        <button class="iconbtn gear" data-go="#/settings" aria-label="${esc(t("settings"))}">${icon("settings")}</button>
        <div class="eyebrow">${esc(c.short)}</div>
        <h2>${esc(c.name)}<br>${esc(c.city)}</h2>
        <p>${esc(tr(c.tagline))}</p>
      </section>

      <div class="enter">
      <section class="section"><p class="about">${tr(c.about)}</p></section>

      <section class="section"><div class="section-head"><h2>${esc(t("pastors"))}</h2></div>
        <div class="people">${c.pastors.map((p, i) => `<div class="person${p.lead ? " lead" : ""}"><div class="ph ${grads[i % grads.length]}">${p.photo ? `<img src="${esc(p.photo)}" alt="">` : esc(initials(p.name))}</div><div><b>${esc(p.name)}</b><span>${esc(tr(p.role))}</span></div></div>`).join("")}</div>
      </section>

      <section class="section"><div class="section-head"><h2>${esc(t("weekly"))}</h2></div><div class="list">${sched}</div>
        ${events.length || ann.length ? `<div class="section-head" style="margin-top:1.25rem"><h2 style="font-size:1rem">${esc(t("upcoming"))}</h2></div><div class="list">
          ${events.map(e => { const d = new Date(e.date + "T12:00"); return `<div class="row"><div class="sched"><div class="when m3"><b>${d.getDate()}</b><span>${esc(MONTHS[L()][d.getMonth()].slice(0, 3))}</span></div><div class="t"><b>${esc(tr(e.title))}</b><span>${esc(e.time || "")}${e.place ? " · " + esc(e.place) : ""}</span></div></div></div>`; }).join("")}
          ${ann.map(a => `<button class="row" data-act="play-video" data-yt="${esc(a.yt)}" data-t="${esc(a.title)}"><div class="sched"><div class="when m5">${icon("bell", "sm")}</div><div class="t"><b>${esc(a.title)}</b><span>${esc(t("events_from_yt"))} · ${esc(shortDate(a.date))}</span></div></div></button>`).join("")}
        </div>` : ""}
      </section>

      <section class="section"><div class="section-head"><h2>${esc(t("visit"))}</h2></div>
        <div class="card visit-card">
          <div class="map"><svg class="roads" viewBox="0 0 400 150" preserveAspectRatio="none" fill="none" stroke="rgba(200,100,62,.22)" stroke-width="6" stroke-linecap="round"><path d="M-10 110 C80 90 140 120 220 80 S340 40 420 60"/><path d="M120 -10 C140 40 170 90 160 160"/><path d="M260 -10 C250 50 300 100 330 160" stroke-width="4"/><path d="M-10 30 C60 40 120 20 200 35" stroke-width="3"/></svg>
            <span class="pin">${icon("pin")}</span></div>
          <div class="body"><b>${esc(c.short)}</b><p class="small muted" style="margin-top:2px">${esc(c.address)}</p>
            <div class="acts">${contact.map(([ic, l, u]) => `<a class="btn soft sm" href="${esc(safeUrl(u))}" target="_blank" rel="noopener">${icon(ic, "xs")} ${esc(l)}</a>`).join("")}
            <button class="btn sm gold" data-act="prayer">${icon("heart", "xs")} ${esc(t("prayer_req"))}</button></div>
          </div>
        </div>
      </section>

      <section class="section"><div class="card parent-card"><span class="orb" style="width:200px;height:200px;right:-70px;top:-80px;background:rgba(217,164,65,.35)"></span>
        <div class="eyebrow">${esc(t("parent_title"))}</div><h3>${esc(c.parent.name)} · ${esc(c.parent.city)}</h3><p>${esc(tr(c.parent.about))}</p>
        <div class="lead2">${c.parent.leaders.map(p => `<div><b>${esc(p.name)}</b>${esc(tr(p.role))}</div>`).join("")}</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">${c.parent.website ? `<a class="btn sm white" href="${esc(safeUrl(c.parent.website))}" target="_blank" rel="noopener">${icon("globe", "xs")} ${esc(t("parent_site"))}</a>` : ""}
        ${c.parent.youtube ? `<a class="btn sm" style="background:rgba(255,255,255,.12)" href="${esc(safeUrl(c.parent.youtube))}" target="_blank" rel="noopener">${icon("youtube", "xs")} YouTube</a>` : ""}</div>
      </div></section>

      <section class="section"><div class="section-head"><h2>${esc(t("follow"))}</h2></div>${socialsHtml()}</section>
      ${partners()}
      </div>
    </div>`;
  };
  V.church.mount = () => Feed.load();

  /* ───────────────────────── Paramètres ───────────────────────── */
  V.settings = () => {
    const ver = versionById(S.version);
    const notif = !("Notification" in window) ? "" : Notification.permission;
    const u = S.user;
    const ui = S.uiScale || 1;
    return `${topbar(t("settings"), { back: true })}
    <div class="page enter">
      <div class="card profile-card">
        <label class="avatar">${S.photo || (u && u.photo) ? `<img src="${esc(S.photo || u.photo)}" alt="">` : (initials(S.name) || icon("user"))}<input type="file" accept="image/*" data-act="photo" hidden></label>
        <div class="t"><b>${esc(S.name || (L() === "en" ? "Guest" : "Invité"))}</b><span>${esc(u ? (u.email || u.phone) : (S.email || S.phone || S.assembly))}</span></div>
        <button class="btn sm soft" data-act="edit-profile">${icon("pen", "xs")}</button>
      </div>

      <div class="card account" style="margin-top:12px">
        ${u ? `<b>${esc(t("account"))}</b><p>${esc(t("signed_as"))} · ${esc(u.email || u.phone)}<br><span class="small muted">${esc(t("synced"))}</span></p>
            <form data-form="account" class="acc-form">
              <label class="field"><span>${esc(t("name"))}</span><input class="input" name="name" value="${esc(S.name)}" autocomplete="name"></label>
              <input type="hidden" name="email" value="${esc(u.email || S.email || "")}">
              <label class="field"><span>${esc(t("phone"))}</span><input class="input" type="tel" name="phone" value="${esc(S.phone || u.phone || "")}" autocomplete="tel" placeholder="+243 …"></label>
              <button class="btn block sm" style="margin-top:12px">${esc(t("save_account"))}</button></form>
            <button class="gbtn" data-act="logout">${icon("logout", "sm")} ${esc(t("logout"))}</button>`
          : Auth.enabled ? `<b>${esc(t("join_title"))}</b><p>${esc(t("join_sub"))}</p>
            <button class="gbtn" data-act="login-google">${icon("google", "sm")} ${esc(t("login_google"))}</button>
            <button class="gbtn" data-act="login-email">${icon("mail", "sm")} ${esc(t("login_email"))}</button>
            <button class="gbtn" data-act="login-phone">${icon("phone", "sm")} ${esc(t("login_phone"))}</button>
            <p class="small muted" style="margin-top:10px">${esc(t("privacy_note"))}</p>`
          : `<b>${esc(t("account_title"))}</b><p>${esc(t("account_sub"))}</p>
          <form data-form="account" class="acc-form">
            <label class="field"><span>${esc(t("name"))}</span><input class="input" name="name" value="${esc(S.name)}" autocomplete="name"></label>
            <label class="field"><span>${esc(t("email"))}</span><input class="input" type="email" name="email" value="${esc(S.email || "")}" autocomplete="email" inputmode="email" placeholder="nom@gmail.com"></label>
            <label class="field"><span>${esc(t("phone"))}</span><input class="input" type="tel" name="phone" value="${esc(S.phone || "")}" autocomplete="tel" placeholder="+243 …"></label>
            <button class="btn block sm" style="margin-top:12px">${esc(t("save_account"))}</button>
          </form>`}
      </div>
      ${S.role && u ? `<a class="card admin-link" href="admin/" target="_blank" rel="noopener"><span class="badge-ico gold">${icon("shield", "sm")}</span><span class="t"><b>${esc(t("dashboard"))}</b><span>${esc(S.role === "super" ? t("role_super") : t("role_editor"))}</span></span>${icon("external", "sm chev")}</a>` : ""}
      ${Cloud.pushSupported() ? `<div class="set-group"><span class="eyebrow">${esc(t("notifs"))}</span><div class="list"><div class="row"><span class="badge-ico">${icon("bell", "sm")}</span><div class="t"><b>${esc(t("notifs_church"))}</b><span>${esc(Cloud.pushState() === "denied" ? t("push_denied") : t("notifs_sub"))}</span></div><label class="toggle"><input type="checkbox" data-act="push-on" ${Cloud.pushState() === "on" ? "checked" : ""}><i></i></label></div></div></div>` : ""}

      <div class="set-group"><span class="eyebrow">${esc(t("reading_settings"))}</span>
        <div class="list">
          <a class="row" href="#/versions"><span class="badge-ico">${icon("book", "sm")}</span><div class="t"><b>${esc(t("default_version"))}</b><span>${esc(ver.name)}</span></div>${icon("right", "sm chev")}</a>
          <a class="row" href="#/plan"><span class="badge-ico">${icon("plan", "sm")}</span><div class="t"><b>${esc(t("reading_plan"))}</b><span>${esc(S.plan === "fr" ? t("plan_fr") : t("plan_en") + " · " + t("plan_en_tag"))}</span></div>${icon("right", "sm chev")}</a>
          ${textSettings()}
          <div class="set-block"><b>${esc(t("voice"))}</b><span>${esc(t("audio_human_sub"))} · ${esc(t("audio_source"))}</span>
            <div class="seg" style="margin-top:10px"><button class="${S.voiceMode !== "robot" ? "on" : ""}" data-act="voice-mode" data-v="human">${esc(t("audio_human"))}</button><button class="${S.voiceMode === "robot" ? "on" : ""}" data-act="voice-mode" data-v="robot">${esc(t("audio_robot"))}</button></div>
            <div style="display:flex;gap:8px;margin-top:10px"><select class="select" data-act="voice" id="voice-sel" style="flex:1"><option value="">${esc(t("voice_auto"))}</option></select>
            <button class="btn soft sm" data-act="voice-test" style="height:46px" aria-label="${esc(t("voice_test"))}">${icon("play", "xs")}</button></div>
            <label class="field" style="margin-top:12px"><span>${esc(t("speed"))} · <em id="rate-v" style="font-style:normal">${S.rate}×</em></span><input type="range" min="0.6" max="1.4" step="0.1" value="${S.rate}" data-act="rate"></label>
          </div>
          ${ver.strong ? `<div class="row"><span class="badge-ico">${icon("key", "sm")}</span><div class="t"><b>${esc(t("strong"))}</b><span>${esc(t("strong_hint"))}</span></div><label class="toggle"><input type="checkbox" data-act="strong" ${S.showStrong ? "checked" : ""}><i></i></label></div>` : ""}
        </div>
      </div>

      <div class="set-group"><span class="eyebrow">${esc(t("general"))}</span>
        <div class="list">
          <div class="set-block"><b>${esc(t("ui_size"))}</b><div class="seg" style="margin-top:10px">${[[.92, 0], [1, 1], [1.1, 2]].map(([v, i]) => `<button class="${Math.abs(ui - v) < .01 ? "on" : ""}" data-act="ui-scale" data-v="${v}">${esc(t("ui_sizes")[i])}</button>`).join("")}</div></div>
          <div class="set-block"><b>${esc(t("language"))}</b><div class="seg" style="margin-top:10px"><button class="${L() === "fr" ? "on" : ""}" data-act="lang" data-v="fr">Français</button><button class="${L() === "en" ? "on" : ""}" data-act="lang" data-v="en">English</button></div></div>
          <div class="set-block"><b>${esc(t("theme"))}</b><div class="seg" style="margin-top:10px">${["light", "dark", "auto"].map(k => `<button class="${S.theme === k ? "on" : ""}" data-act="theme" data-v="${k}">${icon(k === "light" ? "sun" : k === "dark" ? "moon" : "refresh", "xs")} ${esc(t(k))}</button>`).join("")}</div></div>
        </div>
      </div>

      <div class="set-group"><span class="eyebrow">${esc(t("alarm"))}</span>
        <div class="list">
          <a class="row" href="#/alarm-settings"><span class="badge-ico gold">${icon("alarm", "sm")}</span><div class="t"><b>${esc(t("alarm"))}</b><span>${S.alarm.on ? esc(S.alarm.time.replace(":", "h")) + " · " + S.alarm.days.length + "/7" : esc(t("alarm_sub"))}</span></div>${icon("right", "sm chev")}</a>
          ${notif ? `<button class="row" data-act="notif"><span class="badge-ico">${icon("bell", "sm")}</span><div class="t"><b>${esc(t("notifications"))}</b><span>${esc(notif === "granted" ? t("notif_on") : notif === "denied" ? t("notif_off") : t("notif_allow"))}</span></div></button>` : ""}
          <button class="row" data-act="vod-wall"><span class="badge-ico terra">${icon("wall", "sm")}</span><div class="t"><b>${esc(t("wallpaper"))}</b><span>${esc(t("wallpaper_sub"))}</span></div></button>
        </div>
      </div>

      <div class="set-group"><span class="eyebrow">${esc(t("app_section"))}</span>
        <div class="list">
          <a class="row" href="#/journal"><span class="badge-ico terra">${icon("pen", "sm")}</span><div class="t"><b>${esc(t("notes_title"))}</b><span>${S.notes.length}</span></div>${icon("right", "sm chev")}</a>
          <a class="row" href="#/favorites"><span class="badge-ico gold">${icon("star", "sm")}</span><div class="t"><b>${esc(t("favorites"))}</b></div>${icon("right", "sm chev")}</a>
          <button class="row" data-act="install" id="install-row" ${window.__installEvt ? "" : "hidden"}><span class="badge-ico">${icon("download", "sm")}</span><div class="t"><b>${esc(t("install"))}</b><span>${esc(t("install_sub"))}</span></div></button>
          <a class="row" href="android/" target="_blank" rel="noopener"><span class="badge-ico sage">${icon("download", "sm")}</span><div class="t"><b>${esc(t("android_app"))}</b><span>${esc(t("android_app_sub"))}</span></div>${icon("external", "sm chev")}</a>
          <button class="row" data-act="share-app"><span class="badge-ico">${icon("share", "sm")}</span><div class="t"><b>${esc(t("share_app"))}</b></div></button>
          <button class="row" data-act="export"><span class="badge-ico">${icon("download", "sm")}</span><div class="t"><b>${esc(t("export"))}</b></div></button>
          <label class="row" style="cursor:pointer"><span class="badge-ico">${icon("refresh", "sm")}</span><div class="t"><b>${esc(t("import"))}</b></div><input type="file" accept="application/json" data-act="import" hidden></label>
        </div>
      </div>
      ${partners()}<p class="foot-note">${wordmark("xs")}<br>Version 2 · ${esc(t("footer"))}</p>
    </div>`;
  };
  function textSettings() {
    return `<div class="set-block"><b>${esc(t("read_size"))} · <em id="size-v" style="font-style:normal;color:var(--muted)">${S.size}</em></b>
      <div class="size-row"><span class="a1">A</span><input type="range" min="14" max="28" step="1" value="${S.size}" data-act="size"><span class="a2">A</span></div>
      <div class="seg" style="margin-top:12px">${[[1.55, L() === "en" ? "Tight" : "Serré"], [1.8, "Normal"], [2.1, L() === "en" ? "Airy" : "Aéré"]].map(([v, l]) => `<button class="${Math.abs((S.lh || 1.8) - v) < .01 ? "on" : ""}" data-act="lh" data-v="${v}">${esc(l)}</button>`).join("")}</div>
      <div class="seg" style="margin-top:8px"><button class="${S.font !== "sans" ? "on" : ""}" data-act="font" data-v="serif" style="font-family:var(--serif)">${esc(t("font_serif"))}</button><button class="${S.font === "sans" ? "on" : ""}" data-act="font" data-v="sans">${esc(t("font_sans"))}</button></div>
      <p class="preview-text" style="${S.font === "sans" ? "font-family:var(--sans)" : ""}"><sup style="font-family:var(--sans);font-size:.55em;color:var(--muted);font-weight:700">1</sup> ${esc(t("voice_sample"))}</p></div>`;
  }
  window.textSettings = textSettings;
  V.settings.mount = () => {
    const sel = $("#voice-sel"); if (!sel || !("speechSynthesis" in window)) return;
    const fill = () => {
      const want = versionById(S.version).lang === "en" ? "en" : "fr";
      const vs = Speech.ranked(want);
      sel.innerHTML = `<option value="">${esc(t("voice_auto"))}</option>` + vs.map(v => `<option value="${esc(v.name)}"${S.voiceName === v.name ? " selected" : ""}>${esc(v.name.replace(/Microsoft |Google /, ""))} · ${esc(v.lang)}</option>`).join("");
    };
    fill(); speechSynthesis.onvoiceschanged = fill;
  };

  V.versions = () => `${topbar(t("versions"), { back: true })}
    <div class="page"><div class="list" id="ver-list">${VERSIONS.map(v => `
      <div class="row" data-ver="${v.id}">
        <button data-act="set-version" data-v="${v.id}" style="border:0;background:none;padding:0;display:flex;gap:14px;align-items:center;flex:1;text-align:left">
          <span style="display:block;width:20px;height:20px;border-radius:50%;flex:none;border:${S.version === v.id ? "6px solid var(--gold)" : "2px solid var(--line)"}"></span>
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
    <div class="page enter">
      <section class="verse-card" style="text-align:center;padding:1.75rem 1.25rem"><span class="orb o1"></span><span class="orb o2"></span>
        <div class="eyebrow">${esc(t("alarm"))}</div>
        <input type="time" value="${esc(a.time)}" data-act="alarm-time" style="font-family:var(--serif);font-weight:300;font-size:3.75rem;border:0;background:none;text-align:center;width:100%;color:#fff;outline:none;color-scheme:dark;margin-top:6px">
        <p class="small" style="opacity:.75">${esc(t("alarm_sub"))}</p>
      </section>
      ${NATIVE_APP === "4"
        ? `<button class="btn block" data-act="alarm-native" style="margin-top:12px">${icon("alarm", "sm")} ${esc(L() === "en" ? "Phone alarm: rings even when the app is closed" : "Réveil du téléphone : sonne même application fermée")}</button>`
        : /Android/i.test(navigator.userAgent) ? `<a class="btn ghost block" href="android/" style="margin-top:12px">${icon("alarm", "sm")} ${esc(L() === "en" ? "Android app 4.0: the alarm rings even when the app is closed" : "Appli Android 4.0 : le réveil sonne même application fermée")}</a>` : ""}
      <div class="list" style="margin-top:12px">
        <div class="row"><div class="t"><b>${esc(t("alarm_on"))}</b></div><label class="toggle"><input type="checkbox" data-act="alarm-on" ${a.on ? "checked" : ""}><i></i></label></div>
        <div class="row" style="flex-direction:column;align-items:stretch"><b style="font-weight:650">${esc(t("alarm_days"))}</b>
          <div style="display:flex;gap:6px;margin-top:10px">${[1, 2, 3, 4, 5, 6, 0].map(d => `<button class="chip${a.days.includes(d) ? " on" : ""}" style="flex:1;padding:0;justify-content:center" data-act="alarm-day" data-d="${d}">${esc(t("days_short")[d])}</button>`).join("")}</div></div>
        <div class="row"><div class="t"><b>${esc(t("alarm_sound"))}</b></div><label class="toggle"><input type="checkbox" data-act="alarm-sound" ${a.sound ? "checked" : ""}><i></i></label></div>
        <div class="row"><div class="t"><b>${esc(t("alarm_voice"))}</b></div><label class="toggle"><input type="checkbox" data-act="alarm-voice" ${a.voice ? "checked" : ""}><i></i></label></div>
      </div>
      <p class="small muted" style="margin:12px 4px 0;line-height:1.6">${esc(t("alarm_note"))}</p>
      <div style="display:grid;gap:10px;margin-top:16px">
        <button class="btn sun" data-act="alarm-test">${icon("play", "sm")} ${esc(t("alarm_test"))}</button>
        <button class="btn ghost" data-act="alarm-ics">${icon("calendar", "sm")} ${esc(t("alarm_ics"))}</button>
      </div>
      <div class="section"><div class="section-head"><h2>${esc(t("alarm_history"))}</h2><span class="small muted">${S.alarmLog.length}</span></div>
        ${S.alarmLog.length ? `<div class="list">${S.alarmLog.slice(0, 30).map(l => `<div class="row"><span class="badge-ico ${l.kind === "read" ? "gold" : ""}">${icon(l.kind === "read" ? "book" : l.kind === "snooze" ? "alarm" : "bell", "sm")}</span><div class="t"><b>${esc(new Date(l.at).toLocaleString(L() === "en" ? "en-GB" : "fr-FR", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }))}</b><span>${esc(l.ref)}</span></div></div>`).join("")}</div>` : `<p class="muted small">${esc(t("no_history"))}</p>`}
      </div>
    </div>`;
  };

  /* ───────────────────────── Le Cénacle ───────────────────────── */
  V.cenacle = () => {
    const c = C().cenacle;
    const steps = STEPS[S.plan][L()];
    const mine = S.notes.filter(n => (n.cenacle || "").trim()).slice(0, 3);
    return `<div class="page enter">
      <header class="cn-hero">
        <img src="icons/partners/logo_cenacle.png" alt="" class="lg">
        <div class="lbl">${esc(tr(c.sub))}</div>
        <h1>${esc(tr(c.title))}</h1>
        <p>${esc(tr(c.intro))}</p>
      </header>

      <section class="section"><div class="section-head"><h2>${esc(t("lampe_title"))}</h2></div>
        <ol class="lampe">${steps.map((s, i) => `<li><i>${esc(s[0][0])}</i><div><b>${esc(s[0])}</b><span>${esc(s[1])}</span></div></li>`).join("")}</ol>
      </section>

      <section class="section"><div class="section-head"><h2>${esc(t("cenacle_how"))}</h2></div>
        <div class="how">${c.how.map((h, i) => `<div><span class="n">${i + 1}</span><b>${esc(tr(h.t))}</b><p>${esc(tr(h.d))}</p></div>`).join("")}</div>
      </section>

      <section class="section"><div class="section-head"><h2>${esc(t("cenacle_notes"))}</h2><a href="#/journal?c=cenacle">${esc(t("see_all"))}</a></div>
        <p class="hint">${esc(t("cenacle_notes_sub"))}</p>
        ${mine.length ? `<div class="lst">${mine.map(n => `<a href="#/note/${n.id}"><span class="i">${icon("users", "xs")}</span><span class="t"><b>${esc(n.title || "")}</b><span>${esc(n.cenacle.slice(0, 80))}</span></span>${icon("right", "xs chev")}</a>`).join("")}</div>`
          : `<a class="lst-empty" href="#/read/${todayMD().m + 1}/${todayMD().d}?notes=1">${icon("pen", "xs")} ${esc(t("my_thoughts"))}</a>`}
      </section>

      <section class="section"><div class="section-head"><h2>${esc(t("cenacle_team"))}</h2></div>
        <div class="team">${c.team.map(p => `<div><span class="av">${esc(initials(p.name))}</span><b>${esc(p.name)}</b><span>${esc(tr(p.role))}</span></div>`).join("")}</div>
      </section>

      <section class="section"><div class="section-head"><h2>${esc(t("cenacle_members"))}</h2><span class="small muted">${c.members.length + c.team.length}</span></div>
        <div class="members">${c.members.map(n => `<span>${esc(n)}</span>`).join("")}</div>
      </section>
      ${partners()}
    </div>`;
  };

  /* ───────────────────────── Accueil des nouveaux ───────────────────────── */
  V.onboarding = (q) => {
    const step = +(new URLSearchParams(q || "").get("s") || 0);
    const dots = `<div class="dots">${[0, 1, 2].map(i => `<i class="${i <= step ? "on" : ""}"></i>`).join("")}</div>`;
    if (step === 0) return `<div class="onb"><div class="hero">
      ${wordmark("xl")}${dots}
      <h1 class="h-xl">${esc(t("onb_1_t"))}</h1><p class="muted" style="margin-top:12px;line-height:1.65">${esc(t("onb_1_p"))}</p>
      <div class="seg" style="margin-top:24px"><button class="${L() === "fr" ? "on" : ""}" data-act="lang" data-v="fr">Français</button><button class="${L() === "en" ? "on" : ""}" data-act="lang" data-v="en">English</button></div>
      </div><div class="actions">
      ${Auth.enabled ? `<button class="gbtn" data-act="login-google" style="height:52px">${icon("google", "sm")} ${esc(t("login_google"))}</button>
        <button class="gbtn" data-act="login-phone" style="height:52px">${icon("phone", "sm")} ${esc(t("login_phone"))}</button><div class="or">${L() === "en" ? "or" : "ou"}</div>` : ""}
      <a class="btn block" href="#/onboarding?s=1" style="height:52px">${esc(t("onb_cta"))}</a>
      <p class="small muted" style="text-align:center">${esc(t("onb_privacy"))}</p></div></div>`;
    if (step === 1) return `<div class="onb"><div class="hero">${dots}
      <h1 class="h-xl">${esc(t("onb_2_t"))}</h1>
      <form data-form="onb-profile">
        <label class="field"><span>${esc(t("name"))}</span><input class="input" name="name" value="${esc(S.name)}" autocomplete="name" style="height:52px"></label>
        <label class="field"><span>${esc(t("email"))}</span><input class="input" type="email" name="email" value="${esc(S.email || "")}" autocomplete="email" inputmode="email" placeholder="nom@gmail.com" style="height:52px"></label>
        <label class="field"><span>${esc(t("phone"))}</span><input class="input" type="tel" name="phone" value="${esc(S.phone || "")}" autocomplete="tel" placeholder="+243 …" style="height:52px"></label>
        <label class="field"><span>${esc(t("assembly"))}</span><input class="input" name="assembly" value="${esc(S.assembly)}" style="height:52px"></label>
      </form></div>
      <div class="actions"><button class="btn block" data-act="onb-profile" style="height:52px">${esc(t("onb_next"))}</button></div></div>`;
    return `<div class="onb"><div class="hero">${dots}
      <h1 class="h-xl">${esc(t("onb_3_t"))}</h1>
      <div style="margin-top:16px">
        ${["fr", "en"].map(p => `<button class="choice${S.plan === p ? " on" : ""}" data-act="onb-plan" data-v="${p}"><div class="t"><b>${esc(t("plan_" + p))}</b><span>${esc(t("plan_" + p + "_sub"))} · ${esc(t("plan_" + p + "_tag"))}</span></div><span class="radio"></span></button>`).join("")}
      </div>
      <label class="field" style="margin-top:20px"><span>${esc(t("default_version"))}</span>
        <select class="select" data-act="onb-version" style="height:52px">${VERSIONS.map(v => `<option value="${v.id}"${S.version === v.id ? " selected" : ""}>${esc(v.name)}</option>`).join("")}</select></label>
      <label class="field"><span>${esc(t("remind_me"))}</span><input class="input" type="time" value="${esc(S.alarm.time)}" data-act="onb-time" style="height:52px"></label>
      </div><div class="actions"><button class="btn block sun" data-act="onb-finish" data-alarm="1" style="height:52px">${esc(t("onb_cta"))}</button>
      <button class="btn block ghost" data-act="onb-finish" style="height:46px">${esc(t("skip"))}</button></div></div>`;
  };

  V.notfound = () => `${topbar("Philapp", { back: true })}<div class="page"><div class="empty"><b>404</b><p><a class="link" href="#/">${esc(t("today"))}</a></p></div></div>`;
})();
