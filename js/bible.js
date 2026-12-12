/* Moteur biblique : textes via l'API publique bolls.life, cache hors ligne dans IndexedDB,
   téléchargement complet d'une version (zip), recherche, dictionnaire Strong. */
(function () {
  const API = "https://bolls.life";

  window.VERSIONS = [
    { id: "FRLSG",   name: "Louis Segond 1910",        short: "LSG",    lang: "fr", size: "1,7 Mo", note: "Domaine public" },
    { id: "BDS",     name: "Bible du Semeur (2015)",   short: "Semeur", lang: "fr", size: "2,0 Mo" },
    { id: "FRPDV17", name: "Parole de Vie (2017)",     short: "PDV",    lang: "fr", size: "2,0 Mo" },
    { id: "NBS",     name: "Nouvelle Bible Segond",    short: "NBS",    lang: "fr", size: "1,9 Mo" },
    { id: "FRDBY",   name: "Darby (1890)",             short: "Darby",  lang: "fr", size: "1,7 Mo", note: "Domaine public" },
    { id: "KJV",     name: "King James Version",       short: "KJV",    lang: "en", size: "2,4 Mo", note: "Strong", strong: true },
    { id: "NKJV",    name: "New King James Version",   short: "NKJV",   lang: "en", size: "1,6 Mo" },
    { id: "NIV",     name: "New International Version",short: "NIV",    lang: "en", size: "1,6 Mo" },
    { id: "NLT",     name: "New Living Translation",   short: "NLT",    lang: "en", size: "1,6 Mo" },
    { id: "ESV",     name: "English Standard Version", short: "ESV",    lang: "en", size: "1,6 Mo" },
    { id: "WEB",     name: "World English Bible",      short: "WEB",    lang: "en", size: "1,6 Mo", note: "Domaine public" },
    { id: "SUV",     name: "Swahili Union Version",    short: "SUV",    lang: "sw", size: "1,5 Mo" }
  ];
  window.versionById = id => VERSIONS.find(v => v.id === id) || VERSIONS[0];

  /* ---------- IndexedDB ---------- */
  let dbp;
  function db() {
    if (!dbp) dbp = new Promise((res, rej) => {
      const r = indexedDB.open("philapp", 1);
      r.onupgradeneeded = () => {
        const d = r.result;
        d.createObjectStore("ch");      // clé "VER/b/c" -> [{v,t}]
        d.createObjectStore("meta");    // versions téléchargées, etc.
      };
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    return dbp;
  }
  async function idb(store, mode, fn) {
    const d = await db();
    return new Promise((res, rej) => {
      const tx = d.transaction(store, mode);
      const st = tx.objectStore(store);
      const out = fn(st);
      tx.oncomplete = () => res(out && "result" in out ? out.result : out);
      tx.onerror = () => rej(tx.error);
    });
  }
  const get = (store, k) => idb(store, "readonly", s => s.get(k)).catch(() => undefined);
  const put = (store, k, v) => idb(store, "readwrite", s => s.put(v, k)).catch(() => {});

  /* ---------- Nettoyage du texte ---------- */
  function clean(t, keepStrong) {
    t = String(t || "");
    if (keepStrong) t = t.replace(/<S>(\d+)<\/S>/g, "⁣$1⁣");
    else t = t.replace(/<S>\d+<\/S>/g, "");
    t = t.replace(/<br\s*\/?>/gi, " ").replace(/<sup>.*?<\/sup>/gi, "").replace(/<[^>]+>/g, "");
    const ta = document.createElement("textarea"); ta.innerHTML = t; t = ta.value;
    return t.replace(/\s+/g, " ").replace(/\s([,.;:!?])/g, (m, c) => (c === "," || c === ".") ? c : m).trim();
  }

  /* ---------- Chapitre ---------- */
  async function chapter(ver, b, c) {
    const key = `${ver}/${b}/${c}`;
    const cached = await get("ch", key);
    if (cached) return cached;
    const r = await (window.tfetch || fetch)(`${API}/get-chapter/${ver}/${b}/${c}/`, {}, 10000);
    if (!r.ok) throw new Error("http " + r.status);
    const j = await r.json();
    const out = j.map(x => ({ v: x.verse, t: x.text }));
    put("ch", key, out);
    return out;
  }

  async function verses(ver, ref) {
    const p = typeof ref === "string" ? parseRef(ref) : ref;
    if (!p) return [];
    const ch = await chapter(ver, p.b, p.c);
    if (!p.v1) return ch;
    return ch.filter(x => x.v >= p.v1 && x.v <= (p.v2 || p.v1));
  }

  /* ---------- Téléchargement complet ---------- */
  async function downloaded() { return (await get("meta", "downloaded")) || {}; }

  async function download(ver, onProgress) {
    if (!window.JSZip) await loadScript("https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js");
    const r = await fetch(`${API}/static/translations/${ver}.zip`);
    if (!r.ok) throw new Error("http " + r.status);
    const total = +r.headers.get("content-length") || 0;
    const reader = r.body.getReader();
    const chunks = []; let got = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value); got += value.length;
      onProgress && onProgress(total ? got / total * 0.8 : 0.4);
    }
    const blob = new Blob(chunks);
    const zip = await JSZip.loadAsync(blob);
    const name = Object.keys(zip.files)[0];
    const arr = JSON.parse(await zip.file(name).async("string"));
    onProgress && onProgress(0.85);
    const by = {};
    for (const x of arr) {
      const k = `${ver}/${x.book}/${x.chapter}`;
      (by[k] = by[k] || []).push({ v: x.verse, t: x.text });
    }
    const d = await db();
    await new Promise((res, rej) => {
      const tx = d.transaction("ch", "readwrite");
      const st = tx.objectStore("ch");
      for (const k in by) st.put(by[k].sort((a, b) => a.v - b.v), k);
      tx.oncomplete = res; tx.onerror = () => rej(tx.error);
    });
    const meta = await downloaded();
    meta[ver] = Date.now();
    await put("meta", "downloaded", meta);
    onProgress && onProgress(1);
    return true;
  }

  async function remove(ver) {
    const d = await db();
    await new Promise(res => {
      const tx = d.transaction("ch", "readwrite");
      const st = tx.objectStore("ch");
      const rq = st.openCursor(IDBKeyRange.bound(ver + "/", ver + "/￿"));
      rq.onsuccess = () => { const c = rq.result; if (c) { c.delete(); c.continue(); } };
      tx.oncomplete = res; tx.onerror = res;
    });
    const meta = await downloaded(); delete meta[ver];
    await put("meta", "downloaded", meta);
  }

  /* ---------- Recherche ---------- */
  async function search(ver, q, page = 1) {
    const meta = await downloaded();
    if (meta[ver] && !navigator.onLine) return localSearch(ver, q);
    try {
      const r = await fetch(`${API}/v2/find/${ver}?search=${encodeURIComponent(q)}&match_case=false&match_whole=false&limit=60&page=${page}`);
      const j = await r.json();
      return { total: (j.results || []).length, results: (j.results || []).map(x => ({ b: x.book, c: x.chapter, v: x.verse, t: x.text })) };
    } catch (e) {
      if (meta[ver]) return localSearch(ver, q);
      throw e;
    }
  }
  async function localSearch(ver, q) {
    const d = await db();
    const needle = q.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
    const results = [];
    await new Promise(res => {
      const tx = d.transaction("ch", "readonly");
      const rq = tx.objectStore("ch").openCursor(IDBKeyRange.bound(ver + "/", ver + "/￿"));
      rq.onsuccess = () => {
        const c = rq.result; if (!c || results.length >= 200) return res();
        const [, b, ch] = c.key.split("/");
        for (const x of c.value) {
          const plain = clean(x.t).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
          if (plain.includes(needle)) results.push({ b: +b, c: +ch, v: x.v, t: x.t });
        }
        c.continue();
      };
      rq.onerror = res;
    });
    results.sort((a, b) => a.b - b.b || a.c - b.c || a.v - b.v);
    return { total: results.length, results };
  }

  /* ---------- Strong ---------- */
  async function strong(num, book) {
    const code = (book < 40 ? "H" : "G") + num;
    const key = "strong/" + code;
    const c = await get("meta", key);
    if (c) return c;
    const r = await fetch(`${API}/dictionary-definition/BDBT/${code}/`);
    const j = await r.json();
    const out = { code, html: (j[0] && j[0].definition) || "" };
    put("meta", key, out);
    return out;
  }

  function loadScript(src) {
    return new Promise((res, rej) => { const s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
  }

  window.Bible = { chapter, verses, download, downloaded, remove, search, localSearch, strong, clean };
})();
