/* ══════════ Philapp — plan de lecture et présentation des livres ══════════ */
(function () {
  const V = window.VIEWS;
  const en = () => S.lang === "en";
  const tx = (fr, e) => en() ? e : fr;
  const chip = (ic, k, v) => v ? `<div><dt>${icon(ic, "xs")} ${esc(k)}</dt><dd>${esc(v)}</dd></div>` : "";

  /* ───────── Repères dans le plan ───────── */
  /* Jour où le plan ouvre un livre : { livre: [mois, jour] } */
  const startsMemo = {};
  function starts(plan = S.plan) {
    if (startsMemo[plan]) return startsMemo[plan];
    const out = {};
    GUIDE[plan].forEach((mo, m) => mo.forEach((e, i) => (e.p || []).forEach(([b]) => { if (!out[b]) out[b] = [m, i + 1]; })));
    return startsMemo[plan] = out;
  }
  const newBookOn = (m, d) => { const s = starts(); const b = Object.keys(s).find(k => s[k][0] === m && s[k][1] === d); return b ? +b : 0; };
  /* Avancement dans un livre, en jours de lecture */
  function bookDays(b) {
    let total = 0, done = 0;
    GUIDE[S.plan].forEach((mo, m) => mo.forEach((e, i) => { if ((e.p || []).some(x => x[0] === b)) { total++; if (isDone(m, i + 1)) done++; } }));
    return { total, done };
  }
  /* Livre du jour (ou, un jour de rattrapage, celui qu'on vient de lire) */
  function currentBook(m, d) {
    for (let mm = m, dd = d; mm >= 0; mm--, dd = (GUIDE[S.plan][mm] || []).length) for (let k = dd; k > 0; k--) { const e = planEntry(mm, k); if (e && e.p) return e.p[e.p.length - 1][0]; }
    return GUIDE[S.plan][0][0].p[0][0];
  }
  const n2 = (n, one, many) => `${n} ${n > 1 ? many : one}`;

  /* Quand le plan arrive à un nouveau livre, sa présentation s'ouvre une fois avant la lecture. */
  window.bookGate = (m, d, q) => {
    m = +m - 1; d = +d;
    if (new URLSearchParams(q || "").get("notes") || isDone(m, d)) return false;
    const b = newBookOn(m, d);
    if (!b || !GUIDE.cards.fr[b] || (S.introSeen || {})[`${S.plan}:${b}`]) return false;
    setTimeout(() => nav(`#/book/${b}?day=${m + 1}-${d}`, { replace: 1 }));
    return true;
  };

  /* ───────── Plan ───────── */
  function hero() {
    const st = planStats(), left = st.total - st.days, pct = Math.round(st.days / st.total * 100);
    const days = Math.ceil((new Date(PLAN_YEAR, 0, 1) - appNow()) / 864e5);
    const goal = S.plan === "fr" ? tx("Lire la Bible entière, de la Genèse à l'Apocalypse, en un an.", "Read the whole Bible, from Genesis to Revelation, in one year.")
      : tx("Lire les 13 lettres de Paul, de Romains à Philémon, un chapitre à la fois.", "Read Paul's 13 letters, from Romans to Philemon, one chapter at a time.");
    return `<section class="ph" id="plan-hero"><span class="orb o1"></span><span class="orb o2"></span>
      <div class="eyebrow">${esc(t("plan_title"))}</div>
      <h1 class="page-title">${esc(t(S.plan === "fr" ? "plan_fr" : "plan_en"))}</h1>
      <div class="goal">${icon("target")}<p><small>${esc(tx("Mon objectif", "My goal"))}</small>${esc(goal)}</p></div>
      <div class="nums">
        <div><b>${st.days}</b><span>${esc(st.days > 1 ? tx("jours faits", "days done") : tx("jour fait", "day done"))}</span></div>
        <div><b>${left}</b><span>${esc(left > 1 ? tx("jours restants", "days left") : tx("jour restant", "day left"))}</span></div>
      </div>
      <div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}" aria-label="${esc(t("progress"))}"><i style="width:${st.days ? Math.max(pct, 1.5) : 0}%"></i></div>
      <div class="ft"><span>${pct}% · ${esc(n2(st.chapters, tx("chapitre lu", "chapter read"), tx("chapitres lus", "chapters read")))}</span>
        <span>${days > 0 ? esc(tx(`Début dans ${n2(days, "jour", "jours")}`, `Starts in ${n2(days, "day", "days")}`)) : st.streak ? icon("flame", "xs") + " " + esc(tx(`${n2(st.streak, "jour", "jours")} de suite`, `${n2(st.streak, "day", "days")} in a row`)) : esc(tx(`Fin le 31 décembre ${PLAN_YEAR}`, `Ends 31 December ${PLAN_YEAR}`))}</span></div>
    </section>`;
  }
  function todayCards(cur) {
    const e = planEntry(cur.m, cur.d), done = isDone(cur.m, cur.d), b = currentBook(cur.m, cur.d), bd = bookDays(b);
    const facts = (BOOK_FACTS[b] || {})[en() ? "en" : "fr"] || [];
    return `<div id="plan-today">
      <a class="ptoday${done ? " done" : ""}" href="#/read/${cur.m + 1}/${cur.d}">
        <span class="t"><small>${esc(done ? t("done_today") : t("reading_today"))}</small><b>${esc(e && e.c ? t("catchup") : readingLabel(e))}</b></span>
        <span class="go">${icon(done ? "check" : "right", "sm")}</span></a>
      <a class="pbook" href="#/book/${b}"><span class="badge-ico gold">${icon("bookopen", "sm")}</span>
        <span class="t"><small>${esc(tx("Livre en cours", "Current book"))}</small><b>${esc(bookName(b))}</b>${facts[3] ? `<span>${esc(facts[3])}</span>` : ""}
          <span class="mini"><i style="width:${bd.total ? bd.done / bd.total * 100 : 0}%"></i></span><em>${esc(tx(`${bd.done} sur ${n2(bd.total, "jour", "jours")}`, `${bd.done} of ${n2(bd.total, "day", "days")}`))}</em></span>
        ${icon("right", "sm chev")}</a>
    </div>`;
  }
  const mStat = i => { let tot = 0, dn = 0; GUIDE[S.plan][i].forEach((x, j) => { if (!x.c) { tot++; if (isDone(i, j + 1)) dn++; } }); return [tot, dn]; };

  V.plan = (q) => {
    const cur = todayMD(appNow());
    const asked = new URLSearchParams(q || "").get("m");
    const sel = asked != null && GUIDE[S.plan][+asked] ? +asked : cur.m;
    const [mt, md] = mStat(sel);
    return `
    <div class="page enter">
      ${hero()}
      ${todayCards(cur)}

      <div class="mcards" id="months">
        ${MONTHS[S.lang === "en" ? "en" : "fr"].map((mn, i) => {
          const [tot, dn] = mStat(i);
          return `<button class="mcard m${i}${i === sel ? " on" : ""}" data-go="#/plan?m=${i}" data-m="${i}">
            ${i === cur.m ? `<span class="now">${tx("En cours", "Now")}</span>` : ""}
            <span class="mn">${esc(mn)}</span>
            <span><span class="bk">${esc(monthBooks(i).map(b => bookName(b)).join(", "))}</span><span class="mp"><i style="width:${tot ? dn / tot * 100 : 0}%"></i></span><span class="cnt">${dn}/${tot}</span></span>
          </button>`;
        }).join("")}
      </div>

      <div class="month-head"><h2>${esc(MONTHS[S.lang === "en" ? "en" : "fr"][sel])} ${PLAN_YEAR}</h2><span class="small muted" id="month-cnt">${md}/${mt}</span></div>

      <div class="days">
        ${GUIDE[S.plan][sel].map((e, i) => {
          const d = i + 1, dn = isDone(sel, d), nb = newBookOn(sel, d);
          const today = sel === cur.m && d === cur.d;
          const wd = new Date(PLAN_YEAR, sel, d).getDay();
          return `${nb ? `<a class="newbook" href="#/book/${nb}?day=${sel + 1}-${d}">${icon("bookopen", "xs")}<span>${esc(tx("Nouveau livre", "New book"))} · <b>${esc(bookName(nb))}</b></span>${icon("right", "xs")}</a>` : ""}
          <div class="dayrow${today ? " today" : ""}${dn ? " done" : ""}">
            <div class="n"><b>${d}</b><small>${esc(t("days_short")[wd])}</small></div>
            <a class="t" href="#/read/${sel + 1}/${d}"><b>${esc(e.c ? t("catchup") : readingLabel(e))}</b>
              <span>${e.m ? esc(t("reread")) : e.c ? "" : esc(t("verse_of_day")) + " · " + esc(refLabel(verseOfDay(sel, d)))}</span></a>
            ${e.c ? "" : `<button class="check${dn ? " on" : ""}" data-act="toggle-done" data-m="${sel}" data-d="${d}" aria-pressed="${dn}" aria-label="${esc(t("mark_done"))} · ${d}">${icon("check", "xs")}</button>`}
          </div>`;
        }).join("")}
      </div>

      <h3 class="sect">${esc(tx("Choisir mon plan", "Choose my plan"))}</h3>
      <div class="plan-choice">
        ${["fr", "en"].map(p => `<button class="${S.plan === p ? "on" : ""}" aria-pressed="${S.plan === p}" data-act="set-plan" data-v="${p}"><b>${esc(t("plan_" + p))}</b><span>${esc(t(`plan_${p}_sub`))}</span><em class="tag" style="font-style:normal">${esc(t(`plan_${p}_tag`))}</em></button>`).join("")}
      </div>
    </div>`;
  };
  V.plan.mount = () => {
    const on = $("#months .on"), row = $("#months");
    if (on && row) row.scrollLeft = on.offsetLeft - (row.clientWidth - on.offsetWidth) / 2;
  };
  /* Après une case cochée : chiffres à jour sans recharger la page */
  V.plan.refresh = (m) => {
    const h = $("#plan-hero"), c = $("#plan-today"); if (!h || !c) return;
    h.outerHTML = hero(); c.outerHTML = todayCards(todayMD(appNow()));
    const [tot, dn] = mStat(m), card = $(`#months [data-m="${m}"]`);
    $("#month-cnt").textContent = `${dn}/${tot}`;
    if (card) { $(".cnt", card).textContent = `${dn}/${tot}`; $(".mp i", card).style.width = dn / tot * 100 + "%"; }
  };

  /* ───────── Présentation d'un livre ───────── */
  V.book = (b, q) => {
    b = +b;
    const c = en() && GUIDE.cards.en[b] ? GUIDE.cards.en[b] : GUIDE.cards.fr[b];
    if (!c) return V.notfound();
    const f = (window.BOOK_FACTS[b] || {})[en() ? "en" : "fr"] || [];
    const day = (new URLSearchParams(q || "").get("day") || "").match(/^(\d{1,2})-(\d{1,2})$/);
    const e = day && planEntry(day[1] - 1, +day[2]);
    const href = e && e.p ? `#/read/${+day[1]}/${+day[2]}` : `#/bible/${b}/1`;
    const start = `<a class="btn block sun start" href="${href}">${icon("bookopen", "sm")} ${esc(tx("Commencer la lecture", "Start reading"))}</a>`;
    const blk = (ic, h, body) => body ? `<div class="blk"><h4>${icon(ic, "xs")} ${esc(h)}</h4>${body}</div>` : "";
    const nch = BOOKS[b - 1][4];
    return `${topbar(bookName(b), { back: true })}
    <div class="page enter book">
      <section class="bhero"><span class="orb o1"></span><span class="orb o2"></span>
        <div class="eyebrow">${e && e.p ? esc(tx("Nouveau livre", "New book")) + " · " : ""}${esc(c.genre)}</div>
        <h2>${esc(bookName(b))}</h2>
        <p class="meta">${esc(n2(nch, tx("chapitre", "chapter"), tx("chapitres", "chapters")))}${e && e.p ? ` · ${esc(tx("aujourd'hui", "today"))} : ${esc(readingLabel(e))}` : ""}</p>
        <p>${esc(c.intro)}</p>
        ${start}
      </section>
      ${f.length ? `<dl class="facts">
        ${chip("pen", tx("Auteur", "Author"), f[0])}${chip("calendar", tx("Époque", "Period"), f[1])}
        ${chip("users", tx("Destinataires", "Written to"), f[2])}${chip("key", tx("Thème principal", "Main theme"), f[3])}</dl>` : ""}
      ${c.know ? `<section class="know"><h3>${icon("bulb", "sm")} ${esc(t("did_you_know"))}</h3><p>${esc(c.know)}</p></section>` : ""}
      <h3 class="sect">${esc(tx("Pour aller plus loin", "Going further"))}</h3>
      <div class="card bookcard">
        ${c.keyText ? `<div class="blk key"><h4>${icon("star", "xs")} ${esc(t("key_verse"))}</h4><blockquote>« ${esc(c.keyText)} »</blockquote>
          <div class="small" style="font-weight:700;color:var(--gold-ink)">${esc(c.keyRef)}${c.keyVer ? " (" + esc(c.keyVer) + ")" : ""}</div>
          ${c.why ? `<p class="small" style="margin-top:8px"><b>${esc(t("why_memo"))}</b> ${esc(c.why)}</p>` : ""}</div>` : ""}
        ${c.myth ? `<div class="blk"><div class="myth"><div><h4>${icon("x", "xs")} ${esc(t("myth"))}</h4><p>${esc(c.myth)}</p></div><div><h4>${icon("check", "xs")} ${esc(t("truth"))}</h4><p>${esc(c.truth)}</p></div></div></div>` : ""}
        ${blk("cross", t("reveals_jesus"), c.jesus ? `<p>${esc(c.jesus)}</p>` : "")}
        ${blk("help", t("question"), c.question ? `<p>${esc(c.question)}</p>` : "")}
        ${blk("eye", t("observe"), c.observe && c.observe.length ? `<ul>${c.observe.map(o => `<li>${esc(o)}</li>`).join("")}</ul>` : "")}
        ${blk("users", t("discuss"), c.discuss ? `<p>${esc(c.discuss)}</p>` : "")}
      </div>
      <div style="margin-top:16px">${start}</div>
    </div>`;
  };
  V.book.mount = (b, q) => {
    if (!new URLSearchParams(q || "").get("day")) return;
    S.introSeen = Object.assign({}, S.introSeen, { [`${S.plan}:${+b}`]: Date.now() }); save();
  };
})();
