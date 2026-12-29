/* ══════════ Philapp — mes versets : surlignés, à mémoriser, favoris ══════════
   S.hl  { "livre:chapitre:verset": couleur }   S.fav { …: date }   S.mem { …: { at, ok } } (ok = appris) */
(function () {
  const V = window.VIEWS;
  const en = () => S.lang === "en";
  const tx = (fr, e) => en() ? e : fr;
  const COLORS = [["gold", "Jaune", "Yellow"], ["blue", "Bleu", "Blue"], ["green", "Vert", "Green"], ["rose", "Rose", "Pink"]];
  window.hlName = c => { const x = COLORS.find(k => k[0] === c); return x ? tx(x[1], x[2]) : c; };

  /* Versets voisins réunis en un seul passage quand ils ont la même marque */
  function groups(map, mark) {
    const out = [];
    Object.keys(map).map(k => k.split(":").map(Number)).filter(k => BOOKS[k[0] - 1] && k[2])
      .sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2])
      .forEach(([b, c, v]) => {
        const m = mark(map[`${b}:${c}:${v}`]), l = out[out.length - 1];
        if (l && l.b === b && l.c === c && l.v2 === v - 1 && l.m === m) { l.v2 = v; l.keys.push(`${b}:${c}:${v}`); }
        else out.push({ b, c, v1: v, v2: v, m, val: map[`${b}:${c}:${v}`], keys: [`${b}:${c}:${v}`] });
      });
    return out;
  }
  const href = g => `#/bible/${g.b}/${g.c}?v=${g.v1}`;
  const data = g => `data-b="${g.b}" data-c="${g.c}" data-v1="${g.v1}" data-v2="${g.v2}"`;
  const removeBtn = (kind, g) => `<button class="iconbtn vx" data-act="verse-remove" data-kind="${kind}" data-keys="${g.keys.join(",")}" aria-label="${esc(tx("Retirer", "Remove"))} ${esc(refLabel(g))}">${icon("x", "xs")}</button>`;
  const empty = (ic, b, p) => `<div class="empty"><div class="badge-ico gold">${icon(ic, "lg")}</div><b>${esc(b)}</b><p>${esc(p)}</p></div>`;

  V.favorites = (q) => {
    const P = new URLSearchParams(q || ""), col = P.get("c") || "";
    const hl = groups(S.hl, x => x), fav = groups(S.fav, () => 1), mem = groups(S.mem, x => `${x.at}|${x.ok ? 1 : 0}`);
    const tab = P.get("t") || (hl.length ? "hl" : mem.length ? "mem" : fav.length ? "fav" : "hl");
    const tabs = [["hl", tx("Surlignés", "Highlighted"), hl.length], ["mem", tx("À mémoriser", "To memorise"), mem.length], ["fav", tx("Favoris", "Favourites"), fav.length]];
    const row = (g, kind, color) => `<div class="vrow" style="--vc:${color}"><a href="${href(g)}"><b>${esc(refLabel(g))}</b><p class="vt" ${data(g)}>…</p></a>${removeBtn(kind, g)}</div>`;
    let body;
    if (tab === "hl") {
      const list = hl.filter(g => !col || g.m === col);
      body = hl.length ? `<div class="chips" style="margin-top:14px"><button class="chip${!col ? " on" : ""}" data-go="#/favorites?t=hl">${esc(tx("Toutes", "All"))}</button>
          ${COLORS.filter(([k]) => hl.some(g => g.m === k)).map(([k]) => `<button class="chip${col === k ? " on" : ""}" data-go="#/favorites?t=hl&c=${k}"><i class="cdot" style="background:var(--hl-${k})"></i>${esc(hlName(k))} · ${hl.filter(g => g.m === k).length}</button>`).join("")}</div>
        <div class="vlist2">${list.map(g => row(g, "hl", `var(--hl-${g.m})`)).join("")}</div>`
        : empty("pen", tx("Aucun verset surligné", "No highlighted verses yet"), tx("Pendant la lecture, touchez un verset puis choisissez une couleur.", "While reading, tap a verse and choose a colour."));
    } else if (tab === "mem") {
      const by = f => mem.filter(f).sort((a, b) => b.val.at - a.val.at);
      const card = g => `<article class="mcardv${g.val.ok ? " ok" : ""}"><div class="mh"><a href="${href(g)}">${esc(refLabel(g))}</a>${removeBtn("mem", g)}</div>
        <p class="vt" ${data(g)}>…</p>
        <div class="ma"><button class="btn sm ghost" data-act="mem-hide" aria-pressed="false">${icon("eye", "xs")} <span>${esc(tx("Cacher le texte", "Hide the text"))}</span></button>
        <button class="btn sm ${g.val.ok ? "ghost" : "soft"}" data-act="mem-ok" data-keys="${g.keys.join(",")}">${icon(g.val.ok ? "refresh" : "check", "xs")} ${esc(g.val.ok ? tx("À revoir", "Review again") : tx("Je le connais", "I know it"))}</button></div></article>`;
      const todo = by(g => !g.val.ok), done = by(g => g.val.ok);
      body = mem.length ? `${todo.map(card).join("")}${done.length ? `<h3 class="sect">${esc(tx("Je les connais", "I know these"))} · ${done.length}</h3>${done.map(card).join("")}` : ""}`
        : empty("bookmark", tx("Aucun verset à mémoriser", "No verses to memorise yet"), tx("Pendant la lecture, touchez un verset puis « Mémoriser ».", "While reading, tap a verse and then “Memorise”."));
    } else body = fav.length ? `<div class="vlist2">${fav.map(g => row(g, "fav", "var(--gold)")).join("")}</div>` : empty("star", t("no_fav"), t("no_fav_sub"));
    return `${topbar(t("favorites"), { back: true })}
    <div class="page">
      <div class="seg3" role="tablist">${tabs.map(([k, l, n]) => `<button role="tab" aria-selected="${k === tab}" class="${k === tab ? "on" : ""}" data-go="#/favorites?t=${k}">${esc(l)}${n ? ` <small>${n}</small>` : ""}</button>`).join("")}</div>
      <div class="swipe-zone" id="swipe-zone">${body}</div>
    </div>`;
  };
  V.favorites.mount = async () => {
    /* un chapitre à la fois : pas d'avalanche de demandes au service de la Bible */
    const by = {};
    $$(".vt[data-b]").forEach(p => (by[`${p.dataset.b}/${p.dataset.c}`] = by[`${p.dataset.b}/${p.dataset.c}`] || []).push(p));
    for (const k in by) {
      if (!by[k][0].isConnected) return;
      const [b, c] = k.split("/").map(Number);
      let vs = null; try { vs = await Bible.chapter(S.version, b, c); } catch (e) {}
      by[k].forEach(p => { p.textContent = vs ? vs.filter(x => x.v >= +p.dataset.v1 && x.v <= +p.dataset.v2).map(x => Bible.clean(x.t)).join(" ") : t("offline_err"); });
    }
  };

  /* Le début de chaque mot reste visible : on récite en s'aidant des premières lettres */
  const firstLetters = s => s.replace(/[\p{L}\p{N}]+/gu, w => w[0] + "·".repeat(Math.min(w.length - 1, 6)));
  window.Versets = {
    remove(el) {
      if (!confirm(tx("Retirer ce verset de la liste ?", "Remove this verse from the list?"))) return;
      el.dataset.keys.split(",").forEach(k => { delete S[el.dataset.kind][k]; }); save(); rerender();
    },
    hide(el) {
      const p = el.closest(".mcardv").querySelector(".vt"), on = el.getAttribute("aria-pressed") !== "true";
      if (on) p.dataset.full = p.textContent;
      p.textContent = on ? firstLetters(p.dataset.full) : p.dataset.full;
      el.setAttribute("aria-pressed", on); el.querySelector("span").textContent = on ? tx("Montrer le texte", "Show the text") : tx("Cacher le texte", "Hide the text");
    },
    known(el) {
      const ks = el.dataset.keys.split(","), ok = !S.mem[ks[0]].ok;
      ks.forEach(k => { S.mem[k] = Object.assign({}, S.mem[k], { ok }); }); save(); rerender();
      if (ok) toast(tx("Bravo ! Verset appris.", "Well done! Verse learned."));
    },
    toggle(keys) {
      const all = keys.every(k => S.mem[k]), at = Date.now();
      keys.forEach(k => { if (all) delete S.mem[k]; else if (!S.mem[k]) S.mem[k] = { at, ok: false }; }); save();
      toast(all ? tx("Retiré des versets à mémoriser", "Removed from verses to memorise") : tx("Ajouté aux versets à mémoriser", "Added to verses to memorise"));
      return !all;
    }
  };
})();
