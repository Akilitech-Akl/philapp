/* ══════════ Philapp — flux en ligne, connexion, YouVersion, fond d'écran ══════════ */
(function () {
  /* ---------- Flux automatique (YouTube / Facebook via data/feed.json) ---------- */
  const FKEY = "philapp:feed";
  let cache = null;
  try { cache = JSON.parse(localStorage.getItem(FKEY) || "null"); } catch (e) {}
  const fallback = () => ({ videos: CHURCH.media.map(m => ({ ...m, source: "lubumbashi" })), albums: [], announce: [], updated: "" });
  window.Feed = {
    get() { return cache || fallback(); },
    async load(force) {
      if (!force && cache && Date.now() - (cache._at || 0) < 10 * 60 * 1000) return cache;
      try {
        const r = await (window.tfetch || fetch)("data/feed.json?t=" + Math.floor(Date.now() / 600000), { cache: "no-store" });
        if (!r.ok) throw 0;
        const j = await r.json();
        if (!j.videos || !j.videos.length) throw 0;
        j._at = Date.now();
        cache = j; try { localStorage.setItem(FKEY, JSON.stringify(j)); } catch (e) {}
      } catch (e) {}
      return this.get();
    },
    videos(cat, source = "lubumbashi") {
      return this.get().videos.filter(v => v.cat !== "announce" && (!source || v.source === source || (source === "lubumbashi" && v.source === "tothy")) && (!cat || v.cat === cat));
    }
  };

  /* ---------- Connexion Google / téléphone (Firebase, optionnel) ---------- */
  const CFG = self.PHILAPP_CONFIG || {};
  let fb = null;
  const loadScript = src => new Promise((res, rej) => { const s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
  window.Auth = {
    enabled: !!CFG.firebase,
    get user() { return S.user; },
    get locked() { return this.enabled && CFG.requireLogin && !S.user; },
    async init() {
      if (!this.enabled || fb) return fb;
      const v = "10.12.2";
      await loadScript(`https://www.gstatic.com/firebasejs/${v}/firebase-app-compat.js`);
      await loadScript(`https://www.gstatic.com/firebasejs/${v}/firebase-auth-compat.js`);
      firebase.initializeApp(CFG.firebase);
      fb = firebase.auth();
      fb.languageCode = S.lang;
      fb.onAuthStateChanged(u => {
        const was = !!S.user;
        S.user = u ? { uid: u.uid, name: u.displayName || "", email: u.email || "", phone: u.phoneNumber || "", photo: u.photoURL || "" } : null;
        if (u && !S.name && u.displayName) S.name = u.displayName;
        save();
        if (u && window.Cloud) Cloud.onLogin(u);
        if (!u) S.role = "";
        if (was !== !!u) window.rerender && rerender();
      });
      try { await fb.getRedirectResult(); } catch (e) {}
      return fb;
    },
    async google() {
      if (!this.enabled) { toast(t("login_off")); return; }
      await this.init();
      const p = new firebase.auth.GoogleAuthProvider();
      try { await fb.signInWithPopup(p); } catch (e) { if (/popup/i.test(e.code || "")) await fb.signInWithRedirect(p); else toast(e.message); }
    },
    async phoneStart(num) {
      await this.init();
      if (!this._rc) this._rc = new firebase.auth.RecaptchaVerifier("recaptcha-box", { size: "invisible" });
      this._conf = await fb.signInWithPhoneNumber(num, this._rc);
    },
    async phoneVerify(code) { if (this._conf) await this._conf.confirm(code); },
    async emailLogin(email, pw, name) {
      await this.init();
      try { await fb.signInWithEmailAndPassword(email, pw); }
      catch (e) {
        if (name && /user-not-found|invalid-credential|invalid-login/.test(e.code || "")) { const c = await fb.createUserWithEmailAndPassword(email, pw); await c.user.updateProfile({ displayName: name }); S.name = S.name || name; }
        else throw e;
      }
    },
    async resetPw(email) { await this.init(); await fb.sendPasswordResetEmail(email); },
    async logout() { if (window.Cloud) await Cloud.syncNow(); if (fb) await fb.signOut(); S.user = null; S.role = ""; save(); rerender(); }
  };
  if (Auth.enabled) setTimeout(() => Auth.init().catch(() => {}), 800);

  /* ---------- YouVersion (bible.com) ---------- */
  const USFM = "GEN EXO LEV NUM DEU JOS JDG RUT 1SA 2SA 1KI 2KI 1CH 2CH EZR NEH EST JOB PSA PRO ECC SNG ISA JER LAM EZK DAN HOS JOL AMO OBA JON MIC NAM HAB ZEP HAG ZEC MAL MAT MRK LUK JHN ACT ROM 1CO 2CO GAL EPH PHP COL 1TH 2TH 1TI 2TI TIT PHM HEB JAS 1PE 2PE 1JN 2JN 3JN JUD REV".split(" ");
  const YVID = { FRLSG: 93, BDS: 21, FRPDV17: 133, NBS: 104, FRDBY: 93, KJV: 1, NKJV: 114, NIV: 111, NLT: 116, ESV: 59, WEB: 206, SUV: 1 };
  window.YV = {
    url(b, c, v, ver = S.version, audio) {
      const id = YVID[ver] || (versionById(ver).lang === "en" ? 1 : 93);
      return `https://www.bible.com/${audio ? "audio-bible" : "bible"}/${id}/${USFM[b - 1]}.${c}${v && !audio ? "." + v : ""}`;
    }
  };

  /* ---------- Fond d'écran du verset (écran de verrouillage) ---------- */
  function wrap(ctx, text, maxW) {
    const words = text.split(" "); const lines = []; let line = "";
    for (const w of words) { const test = line ? line + " " + w : w; if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = w; } else line = test; }
    if (line) lines.push(line); return lines;
  }
  window.Wallpaper = async (text, ref) => {
    try { await document.fonts.load("italic 500 60px Fraunces"); await document.fonts.load("400 60px Fraunces"); } catch (e) {}
    const W = 1080, H = 2340, cv = document.createElement("canvas"); cv.width = W; cv.height = H;
    const x = cv.getContext("2d");
    const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, "#2C3E6E"); g.addColorStop(.55, "#1C2A4F"); g.addColorStop(1, "#3A2A4F");
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    const orb = (cx, cy, r, col) => { const rg = x.createRadialGradient(cx, cy, 0, cx, cy, r); rg.addColorStop(0, col); rg.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = rg; x.fillRect(0, 0, W, H); };
    orb(900, 420, 620, "rgba(238,154,98,.55)"); orb(120, 2050, 700, "rgba(217,164,65,.35)"); orb(540, 1300, 900, "rgba(184,86,107,.18)");
    x.textAlign = "center"; x.fillStyle = "#fff";
    let size = 64; x.font = `400 ${size}px Fraunces, Georgia, serif`;
    let lines = wrap(x, "« " + text + " »", 860);
    while (lines.length * size * 1.45 > 900 && size > 40) { size -= 4; x.font = `400 ${size}px Fraunces, Georgia, serif`; lines = wrap(x, "« " + text + " »", 860); }
    const top = 1250 - lines.length * size * 1.45 / 2;
    lines.forEach((l, i) => x.fillText(l, W / 2, top + i * size * 1.45));
    x.fillStyle = "#F0C978"; x.font = "700 38px Manrope, system-ui, sans-serif";
    x.fillText(ref.toUpperCase(), W / 2, top + lines.length * size * 1.45 + 60);
    x.fillStyle = "rgba(255,255,255,.9)"; x.font = "italic 600 64px Fraunces, Georgia, serif";
    x.fillText("Philapp", W / 2, H - 230);
    x.fillStyle = "rgba(255,255,255,.55)"; x.font = "600 26px Manrope, system-ui, sans-serif";
    x.fillText("CMP LUBUMBASHI", W / 2, H - 180);
    const blob = await new Promise(r => cv.toBlob(r, "image/jpeg", .92));
    const file = new File([blob], "philapp-verset-du-jour.jpg", { type: "image/jpeg" });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: ref }); toast(t("wallpaper_done")); return; } catch (e) { if (e.name === "AbortError") return; } }
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = file.name; document.body.appendChild(a); a.click(); setTimeout(() => a.remove(), 500);
    toast(t("wallpaper_done"));
  };
})();
