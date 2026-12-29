/* ══════════ Philapp — espace membres ══════════
   Statut (membre CMP, autre église, invité) et droits · tutoriel d'ouverture · Aide (FAQ)
   Pasteurs : bio, disponibilités, rendez-vous · Cénacle : questions et rendez-vous · tons de couleur */
(function () {
  const CFG = self.PHILAPP_CONFIG || {};
  const FB = CFG.firebase;
  const V = window.VIEWS;
  const L = () => S.lang;
  const EN = () => S.lang === "en";
  const tx = (fr, en) => EN() ? en : fr;
  const tr = o => (o && typeof o === "object") ? (o[L()] || o.fr || "") : (o || "");
  const ini = n => (n || "").replace(/^(Pasteure?|Pst|Apôtre|Frère|Sœur)\s+/i, "").split(/\s+/).filter(Boolean).slice(0, 2).map(x => x[0]).join("").toUpperCase();
  const DAYS = () => EN() ? ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] : ["Dimanche", "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi"];
  const hm = s => String(s || "").replace(":", "h");
  const slug = s => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/^(pasteure?|pst)\s+/, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const fmtDay = s => { const d = new Date(s + "T12:00"); return isNaN(d) ? s : d.toLocaleDateString(EN() ? "en-GB" : "fr-FR", { weekday: "long", day: "numeric", month: "long" }); };
  const topbar = title => window.topbar ? window.topbar(title, { back: true }) : `<header class="topbar"><h1>${esc(title)}</h1></header>`;

  /* ═════════ 1. Statut et droits ═════════ */
  const STATUS = {
    "cmp-lshi": { fr: "Membre CMP Lubumbashi", en: "Member · CMP Lubumbashi" },
    "cmp-kin": { fr: "Membre CMP Kinshasa", en: "Member · CMP Kinshasa" },
    "other": { fr: "Membre d'une autre église", en: "Member of another church" },
    "guest": { fr: "Invité (visite)", en: "Guest (just visiting)" }
  };
  const Member = window.Member = {
    STATUS,
    status() { return S.status || (S.onboarded ? "" : "guest"); },
    label(s = this.status()) { return STATUS[s] ? tr(STATUS[s]) : tx("Profil à compléter", "Profile to complete"); },
    isCMP() { return ["cmp-lshi", "cmp-kin"].includes(this.status()); },
    isGuest() { return this.status() === "guest"; },
    /* Invités : lecture seulement. Autre église : tout sauf les rendez-vous. Membres CMP : tout. */
    can(f) {
      const s = this.status();
      if (s === "guest") return false;
      if (f === "appointment" || f === "cenacle-meet") return this.isCMP();
      return true;
    },
    hello() { const first = (S.name || "").trim().split(/\s+/)[0] || ""; const c = S.civ === "soeur" ? tx("Sœur", "Sister") : tx("Frère", "Brother"); return `${c} ${first}`.trim(); }
  };
  const applyBodyClass = () => document.body && document.body.classList.toggle("is-guest", Member.isGuest());

  const lockHtml = (feature) => {
    const appt = feature === "appointment" || feature === "cenacle-meet";
    return `<div class="lock m-lock"><div class="badge-ico gold">${icon("lock", "lg")}</div>
      <b>${esc(appt ? tx("Réservé aux membres du CMP", "For CMP members only") : tx("Réservé aux membres", "For members only"))}</b>
      <p>${esc(appt ? tx("Les rendez-vous sont ouverts aux membres du CMP (Lubumbashi ou Kinshasa) connectés avec leur compte.", "Appointments are open to CMP members (Lubumbashi or Kinshasa) signed in with their account.")
        : tx("En tant qu'invité, vous pouvez lire et découvrir l'application. Complétez votre profil pour profiter du réveil, des notes, des favoris et des questions.", "As a guest you can read and explore. Complete your profile to use the alarm, notes, favourites and questions."))}</p>
      <button class="btn" data-m="profile-status">${icon("user", "sm")} ${esc(tx("Compléter mon profil", "Complete my profile"))}</button>
      <a class="link small" href="#/help" style="margin-top:10px;display:inline-block">${esc(tx("En savoir plus", "Learn more"))}</a></div>`;
  };
  Member.lockSheet = f => sheet(lockHtml(f));

  /* Pages interdites aux invités */
  Member.guard = path => {
    if (!Member.isGuest()) return "";
    if (/^(alarm-settings|alarm|journal|favorites)$|^note\//.test(path)) return `${topbar("Philapp")}<div class="page enter">${lockHtml()}</div>`;
    return "";
  };
  /* Actions interdites aux invités */
  const GUEST_BLOCK = /^(alarm-|sel-fav|sel-mem|mem-|verse-remove|buddy$|send-note|vod-fav|sel-note|mark-done|toggle-done|undone|share-cenacle|del-note|hl$)/;
  document.addEventListener("click", ev => {
    const el = ev.target.closest("[data-act]");
    if (!el || !Member.isGuest() || !GUEST_BLOCK.test(el.dataset.act)) return;
    ev.preventDefault(); ev.stopImmediatePropagation(); Member.lockSheet();
  }, true);
  document.addEventListener("change", ev => {
    const el = ev.target.closest("[data-act]");
    if (!el || !Member.isGuest() || !/^alarm-/.test(el.dataset.act)) return;
    ev.stopImmediatePropagation(); el.checked = false; Member.lockSheet();
  }, true);

  /* ═════════ 2. Inscription à l'ouverture ═════════ */
  const origOnb = V.onboarding;
  V.onboarding = q => {
    const step = +(new URLSearchParams(q || "").get("s") || 0);
    if (step !== 1) return origOnb(q);
    const dots = `<div class="dots">${[0, 1, 2].map(i => `<i class="${i <= 1 ? "on" : ""}"></i>`).join("")}</div>`;
    return `<div class="onb"><div class="hero">${dots}
      <h1 class="h-xl">${esc(tx("Faisons connaissance", "Let's get to know you"))}</h1>
      <form data-mform="onb" novalidate>
        ${profileFields(true)}
      </form></div>
      <div class="actions"><button class="btn block" data-m="onb-save" style="height:52px">${esc(t("onb_next"))}</button>
        <button class="btn block ghost" data-m="onb-guest" style="height:46px">${esc(tx("Continuer en tant qu'invité", "Continue as a guest"))}</button>
        <p class="small muted privacy">${icon("shield", "xs")} ${esc(PRIVACY())}</p></div></div>`;
  };
  const PRIVACY = () => tx("Vos informations sont utilisées uniquement dans le cadre de l'église (CMP Lubumbashi). Si elles devaient servir à autre chose, vous en seriez informé au préalable.",
    "Your information is used only within the church (CMP Lubumbashi). If it were ever to be used for anything else, you would be informed beforehand.");
  function profileFields(big) {
    const h = big ? ' style="height:52px"' : "";
    const st = S.status && S.status !== "guest" ? S.status : "";
    return `<div class="seg m-civ" role="radiogroup">${[["frere", tx("Frère", "Brother")], ["soeur", tx("Sœur", "Sister")]].map(([v, l]) => `<button type="button" class="${(S.civ || "frere") === v ? "on" : ""}" data-m="civ" data-v="${v}">${esc(l)}</button>`).join("")}</div>
      <input type="hidden" name="civ" value="${esc(S.civ || "frere")}">
      <label class="field"><span>${esc(tx("Nom complet", "Full name"))} <em class="req">*</em></span><input class="input" name="name" value="${esc(S.name)}" autocomplete="name" required${h}></label>
      <label class="field"><span>${esc(t("email"))}</span><input class="input" type="email" name="email" value="${esc(S.email || (S.user && S.user.email) || "")}" autocomplete="email" inputmode="email" placeholder="nom@gmail.com"${h}></label>
      <label class="field"><span>${esc(t("phone"))}</span><input class="input" type="tel" name="phone" value="${esc(S.phone || "")}" autocomplete="tel" placeholder="+243 …"${h}></label>
      <label class="field"><span>${esc(tx("Vous êtes", "You are"))} <em class="req">*</em></span>
        <select class="select" name="status" data-m="status-sel"${h}><option value="">${esc(tx("Choisissez…", "Choose…"))}</option>${["cmp-lshi", "cmp-kin", "other", "guest"].map(k => `<option value="${k}"${st === k ? " selected" : ""}>${esc(tr(STATUS[k]))}</option>`).join("")}</select></label>
      <label class="field m-church"${st === "other" ? "" : " hidden"}><span>${esc(tx("Nom de votre église", "Your church"))}</span><input class="input" name="church" value="${esc(S.church || "")}"${h}></label>`;
  }
  function readProfile(f) {
    const v = n => (f.elements[n] ? f.elements[n].value : "").trim();
    const p = { civ: v("civ") || "frere", name: v("name"), email: v("email"), phone: v("phone"), status: v("status"), church: v("church") };
    if (!p.status) return toast(tx("Dites-nous qui vous êtes (membre, autre église ou invité).", "Tell us who you are (member, other church or guest).")), null;
    if (p.status !== "guest" && p.name.split(/\s+/).filter(Boolean).length < 2) return toast(tx("Entrez votre nom complet (prénom et nom).", "Enter your full name (first and last name).")), null;
    if (p.email && !/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(p.email)) return toast(tx("Adresse e-mail invalide.", "Invalid e-mail address.")), null;
    if (p.phone && p.phone.replace(/\D/g, "").length < 9) return toast(tx("Numéro de téléphone incomplet.", "Phone number looks incomplete.")), null;
    if (p.status !== "guest" && !p.email && !p.phone) return toast(tx("Indiquez au moins votre e-mail ou votre téléphone.", "Give at least your e-mail or phone number.")), null;
    return p;
  }
  function storeProfile(p) {
    Object.assign(S, { civ: p.civ, name: p.name || S.name, email: p.email, phone: p.phone, status: p.status, church: p.church });
    S.assembly = p.status === "cmp-lshi" ? "CMP Lubumbashi" : p.status === "cmp-kin" ? "CMP Kinshasa" : p.status === "other" ? (p.church || tx("Autre église", "Other church")) : tx("Invité", "Guest");
    save(); applyBodyClass();
    if (window.Cloud && Cloud.syncNow) Cloud.syncNow(true);
  }

  /* ═════════ 3. Tutoriel d'ouverture ═════════ */
  const TUTO = () => [
    ["sparkle", tx("Bienvenue sur Philapp", "Welcome to Philapp"), tx("L'application du CMP Lubumbashi pour lire la Bible chaque jour, grandir et rester en lien avec l'église. Voici un petit tour en 1 minute.", "CMP Lubumbashi's app to read the Bible daily, grow and stay connected with the church. Here is a one-minute tour.")],
    ["home", tx("Accueil", "Home"), tx("Chaque jour : le verset du jour (à écouter, partager ou mettre en fond d'écran) et la lecture du jour du guide 2027. Touchez « Lecture du jour » pour lire, puis marquez-la comme lue.", "Every day: the verse of the day (listen, share or set as wallpaper) and the day's reading from the 2027 guide. Tap “Reading of the day”, read, then mark it as done.")],
    ["book", tx("Bible", "Bible"), tx("Toute la Bible en plusieurs versions, avec écoute audio. Touchez un verset pour le surligner, le mémoriser ou écrire une note. Glissez le doigt pour changer de chapitre.", "The whole Bible in several versions, with audio. Tap a verse to highlight it, memorise it or write a note. Swipe to change chapter.")],
    ["plan", tx("Plan de lecture", "Reading plan"), tx("Le parcours de l'année, jour après jour. Votre progression s'affiche ici.", "The year's journey, day by day. Your progress shows here.")],
    ["media", tx("Édification", "Edification"), tx("Cultes, enseignements, prières, podcasts, chants et albums photo de l'église.", "Services, teachings, prayers, podcasts, songs and church photo albums.")],
    ["users", tx("Le Cénacle", "The Cenacle"), tx("La méthode LAMPE pour méditer, et un espace pour poser vos questions sur la Bible ou demander un rendez-vous avec le Cénacle.", "The LAMPE method to meditate, and a place to ask your Bible questions or request a meeting with the Cenacle.")],
    ["church", tx("Église et pasteurs", "Church and pastors"), tx("Le programme, l'adresse et les pasteurs : touchez un pasteur pour voir sa présentation, ses jours de disponibilité et demander un rendez-vous.", "Schedule, address and pastors: tap a pastor to see their profile, availability and request an appointment.")],
    ["help", tx("Besoin d'aide ?", "Need help?"), tx("Le bouton « ? » en haut de l'accueil ouvre l'Aide : toutes les réponses aux questions fréquentes. Vous pouvez revoir ce tutoriel à tout moment.", "The “?” button at the top of Home opens Help: answers to frequent questions. You can replay this tour any time.")]
  ];
  Member.tutorial = (i = 0) => {
    document.getElementById("tuto")?.remove();
    const all = TUTO(); const s = all[i]; if (!s) { S.tutoDone = true; save(); return; }
    const el = document.createElement("div"); el.id = "tuto"; el.className = "tuto"; el.setAttribute("role", "dialog");
    el.innerHTML = `<div class="tuto-card enter">
      <div class="tuto-ico">${icon(s[0], "lg")}</div>
      <h2>${esc(s[1])}</h2><p>${esc(s[2])}</p>
      <div class="dots">${all.map((_, k) => `<i class="${k <= i ? "on" : ""}"></i>`).join("")}</div>
      <div class="tuto-acts"><button class="btn ghost sm" data-m="tuto-skip">${esc(tx("Passer", "Skip"))}</button>
        <button class="btn sm" data-m="tuto-next" data-i="${i + 1}">${esc(i === all.length - 1 ? tx("C'est parti !", "Let's go!") : tx("Suivant", "Next"))} ${icon("right", "xs")}</button></div></div>`;
    document.body.appendChild(el);
  };

  /* ═════════ 4. Aide (FAQ) ═════════ */
  const FAQ = () => [
    [tx("Présentation", "About the app"), [
      [tx("À quoi sert Philapp ?", "What is Philapp for?"), tx("Philapp est l'application du Centre Missionnaire Philadelphie de Lubumbashi. Elle vous accompagne dans la lecture quotidienne de la Bible (guide 2027 du Cénacle), vous donne le verset du jour, les cultes et enseignements en vidéo, les annonces de l'église, et vous met en relation avec les pasteurs et le Cénacle.", "Philapp is the app of the Centre Missionnaire Philadelphie in Lubumbashi. It guides your daily Bible reading (Cenacle 2027 guide), gives the verse of the day, services and teachings on video, church announcements, and connects you with the pastors and the Cenacle.")],
      [tx("Qui peut utiliser quoi ?", "Who can use what?"), tx("Invité : vous pouvez lire et découvrir (Bible, verset, vidéos, église). Membre d'une autre église : en plus, réveil, notes, favoris, progression et questions au Cénacle. Membre du CMP (Lubumbashi ou Kinshasa) : tout, y compris les rendez-vous avec les pasteurs et le Cénacle.", "Guest: read and explore (Bible, verse, videos, church). Member of another church: also alarm, notes, favourites, progress and questions to the Cenacle. CMP member (Lubumbashi or Kinshasa): everything, including appointments with pastors and the Cenacle.")],
      [tx("Comment changer mon statut ou mes informations ?", "How do I change my status or details?"), tx("Paramètres › touchez votre nom en haut (bouton crayon). Vous pouvez y changer votre nom, e-mail, téléphone et statut.", "Settings › tap your name at the top (pencil). You can change your name, e-mail, phone and status.")],
      [tx("Mes données sont-elles protégées ?", "Is my data protected?"), PRIVACY() + " " + tx("Seuls le super administrateur et, pour les rendez-vous, le secrétariat des pasteurs peuvent voir vos coordonnées.", "Only the super administrator and, for appointments, the pastors' secretariat can see your contact details.")]
    ]],
    [tx("Compte", "Account"), [
      [tx("Pourquoi créer un compte ?", "Why create an account?"), tx("Le compte sauvegarde vos notes, favoris et progression (vous les retrouvez sur un nouveau téléphone) et il est nécessaire pour poser une question au Cénacle ou demander un rendez-vous.", "An account backs up your notes, favourites and progress (you get them back on a new phone) and is needed to ask the Cenacle a question or request an appointment.")],
      [tx("Comment me connecter ?", "How do I sign in?"), tx("Paramètres › « Se connecter avec Google » (recommandé, avec votre adresse Gmail), ou avec un e-mail et un mot de passe, ou avec votre numéro de téléphone.", "Settings › “Sign in with Google” (recommended, with your Gmail), or with e-mail and password, or with your phone number.")],
      [tx("Comment changer ma photo de profil ?", "How do I change my profile picture?"), tx("Paramètres › touchez votre photo (ou « Changer la photo ») et choisissez une image de votre téléphone. Par défaut, c'est la photo de votre compte Google.", "Settings › tap your picture (or “Change photo”) and pick an image. By default it is your Google account picture.")]
    ]],
    [tx("Rendez-vous avec un pasteur", "Appointments with a pastor"), [
      [tx("Comment demander un rendez-vous ?", "How do I request an appointment?"), tx("1. Onglet Église › touchez le pasteur. 2. Regardez ses jours disponibles (en vert). 3. Touchez « Demander un rendez-vous », choisissez le jour souhaité et écrivez le motif. 4. Choisissez WhatsApp ou e-mail : l'application prépare le message, il vous reste à l'envoyer au secrétariat. 5. Votre demande apparaît « En traitement » dans Église › Mes rendez-vous.", "1. Church tab › tap the pastor. 2. Check their available days (green). 3. Tap “Request an appointment”, pick the day and write the reason. 4. Choose WhatsApp or e-mail: the app prepares the message, you just send it to the secretariat. 5. Your request shows “In progress” in Church › My appointments.")],
      [tx("Le bouton de rendez-vous ne marche pas", "The appointment button doesn't work"), tx("Vérifiez trois choses : vous êtes connecté avec votre compte (Paramètres), votre statut est « Membre CMP Lubumbashi » ou « Membre CMP Kinshasa », et vous avez Internet. Les invités et les membres d'autres églises ne peuvent pas prendre rendez-vous.", "Check three things: you are signed in (Settings), your status is “CMP Lubumbashi member” or “CMP Kinshasa member”, and you are online. Guests and members of other churches cannot book.")],
      [tx("Comment savoir si mon rendez-vous est accepté ?", "How do I know my appointment is confirmed?"), tx("Dès que le secrétariat le confirme, vous recevez une notification et un billet apparaît dans Église › Mes rendez-vous, avec le pasteur, le jour et l'heure. Le jour même, un rappel arrive 2 heures avant. Arrivez 20 minutes en avance pour être reçu à temps.", "As soon as the secretariat confirms, you get a notification and a ticket appears in Church › My appointments with the pastor, day and time. On the day, a reminder comes 2 hours before. Arrive 20 minutes early to be received on time.")],
      [tx("Je ne reçois pas les notifications", "I don't get notifications"), tx("Paramètres › Notifications de l'église : activez-les et acceptez quand le téléphone le demande. Connectez-vous avec votre compte pour recevoir les messages qui vous sont personnels (rendez-vous, réponses).", "Settings › Church notifications: turn them on and accept when asked. Sign in to receive personal messages (appointments, answers).")]
    ]],
    [tx("Le Cénacle", "The Cenacle"), [
      [tx("Comment poser une question sur la Bible ?", "How do I ask a Bible question?"), tx("Onglet Cénacle › « Poser une question ». Indiquez le passage (ex. Romains 8:28) et votre question. Le responsable du Cénacle vous répond : la réponse n'est visible que par vous, sauf si vous acceptez qu'elle soit partagée pour édifier tout le monde.", "Cenacle tab › “Ask a question”. Enter the passage (e.g. Romans 8:28) and your question. The Cenacle leader answers: only you see it, unless you agree to share it for everyone's benefit.")],
      [tx("Qu'est-ce que la méthode LAMPE ?", "What is the LAMPE method?"), tx("Cinq étapes pour chaque lecture : Lire, Aimer, Méditer, Pratiquer, Étudier.", "Five steps for each reading: Read, Love, Meditate, Practise, Study.")],
      [tx("Rencontrer le Cénacle en personne", "Meeting the Cenacle in person"), tx("Onglet Cénacle › « Demander une rencontre ». Réservé aux membres du CMP connectés.", "Cenacle tab › “Request a meeting”. For signed-in CMP members.")]
    ]],
    [tx("Lecture et réveil", "Reading and alarm"), [
      [tx("Le réveil spirituel ne sonne pas", "The spiritual alarm doesn't ring"), tx("Le réveil sonne avec l'application Android 4.1 (Paramètres › Application Android). Ouvrez Accueil › Réveil spirituel, choisissez l'heure et enregistrez, puis touchez « Tester le réveil et vérifier les autorisations » : tout doit être en vert. Sur iPhone et dans un navigateur, utilisez les rappels du calendrier.", "The alarm rings with the Android app 4.1 (Settings › Android app). Open Home › Spiritual alarm, choose the time and save, then tap “Test the alarm and check permissions”: everything should be green. On iPhone and in a browser, use calendar reminders.")],
      [tx("Lire sans Internet", "Reading offline"), tx("Ouvrez l'application une fois par jour avec Internet : elle garde 48 heures de lectures et de contenus. Pour toute la Bible hors ligne : Paramètres › Version par défaut › bouton de téléchargement.", "Open the app once a day online: it keeps 48 hours of readings and content. For the whole Bible offline: Settings › Default version › download button.")],
      [tx("Changer l'apparence", "Change the look"), tx("Paramètres › Général : thème clair ou sombre, et ton de couleur (Café, Noir, Bleu, Émeraude). Vous pouvez aussi agrandir le texte.", "Settings › General: light or dark theme and colour tone (Coffee, Black, Blue, Emerald). You can also enlarge the text.")]
    ]]
  ];
  V.help = () => `${topbar(tx("Aide", "Help"))}
    <div class="page enter help">
      <div class="card help-hero"><div class="badge-ico gold">${icon("help", "sm")}</div><div><b>${esc(tx("Comment pouvons-nous vous aider ?", "How can we help?"))}</b><p class="small muted">${esc(tx("Les réponses aux questions fréquentes. Touchez une question pour lire la réponse.", "Answers to frequent questions. Tap a question to read the answer."))}</p></div></div>
      <button class="btn soft block" data-m="tuto-replay" style="margin-top:12px">${icon("play", "xs")} ${esc(tx("Revoir le tutoriel", "Replay the tour"))}</button>
      ${FAQ().map(([h, qs]) => `<div class="set-group"><span class="eyebrow">${esc(h)}</span><div class="faq">${qs.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join("")}</div></div>`).join("")}
      <div class="card" style="margin-top:18px"><b>${esc(tx("Toujours bloqué ?", "Still stuck?"))}</b><p class="small muted" style="margin:4px 0 10px">${esc(tx("Écrivez à l'église, nous vous répondrons.", "Write to the church, we'll get back to you."))}</p>
        <a class="btn sm soft" href="mailto:${esc(CHURCH.email)}?subject=${encodeURIComponent("Philapp · Aide")}">${icon("mail", "xs")} ${esc(CHURCH.email)}</a></div>
    </div>`;

  /* ═════════ 5. Tons de couleur ═════════ */
  const TONES = [["cafe", tx("Café", "Coffee"), "#3A2A1E", "#D9A441"], ["noir", tx("Noir", "Black"), "#0E0E10", "#C9A45C"], ["bleu", tx("Bleu", "Blue"), "#14213D", "#5B8DEF"], ["emeraude", tx("Émeraude", "Emerald"), "#0F2A22", "#3FA37A"]];
  window.toneSettings = () => `<div class="set-block"><b>${esc(tx("Ton de l'application", "App colour tone"))}</b><span>${esc(tx("Les couleurs s'adaptent au ton choisi, en clair comme en sombre.", "Colours adapt to the chosen tone, in light and dark."))}</span>
    <div class="tones">${TONES.map(([k, l, a, b]) => `<button class="tone${(S.tone || "cafe") === k ? " on" : ""}" data-m="tone" data-v="${k}" aria-label="${esc(l)}"><i style="background:linear-gradient(135deg, ${a} 0 55%, ${b} 55%)"></i><span>${esc(l)}</span></button>`).join("")}</div></div>`;
  const applyTone = () => document.documentElement.setAttribute("data-tone", S.tone || "cafe");
  const origTheme = window.applyTheme;
  window.applyTheme = () => { origTheme(); applyTone(); };
  applyTone();

  /* ═════════ 6. Firestore (comptes connectés) et lecture publique ═════════ */
  const FBV = "10.12.2";
  const loadScript = src => new Promise((res, rej) => { if ([...document.scripts].some(s => s.src === src)) return res(); const s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
  async function db() {
    await Auth.init();
    if (!firebase.firestore) await loadScript(`https://www.gstatic.com/firebasejs/${FBV}/firebase-firestore-compat.js`);
    return firebase.firestore();
  }
  const currentUser = async () => { await Auth.init(); const a = firebase.auth(); if (a.currentUser) return a.currentUser; return new Promise(r => { const un = a.onAuthStateChanged(u => { un(); r(u); }); setTimeout(() => r(a.currentUser), 4000); }); };
  const base = () => `https://firestore.googleapis.com/v1/projects/${FB.projectId}/databases/(default)/documents`;
  const dec = v => v == null ? null : "stringValue" in v ? v.stringValue : "integerValue" in v ? +v.integerValue : "doubleValue" in v ? v.doubleValue
    : "booleanValue" in v ? v.booleanValue : "timestampValue" in v ? v.timestampValue : "nullValue" in v ? null
    : "arrayValue" in v ? (v.arrayValue.values || []).map(dec) : "mapValue" in v ? decMap(v.mapValue.fields || {}) : null;
  const decMap = f => Object.fromEntries(Object.entries(f).map(([k, v]) => [k, dec(v)]));
  const tfetch = (u, o, ms) => (window.tfetch || fetch)(u, o, ms);
  const cacheGet = k => { try { return JSON.parse(localStorage.getItem("philapp:" + k) || "null"); } catch (e) { return null; } };
  const cacheSet = (k, v) => { try { localStorage.setItem("philapp:" + k, JSON.stringify(v)); } catch (e) {} };

  /* Pasteurs : fiche de church.js + bio et disponibilités saisies par le secrétariat (config/pastors) */
  let pcfg = (cacheGet("pastors") || {}).data || {};
  async function loadPastors(force) {
    if (!FB) return;
    const c = cacheGet("pastors");
    if (!force && c && Date.now() - c.at < 10 * 60e3) return;
    try {
      const r = await tfetch(`${base()}/config/pastors?key=${FB.apiKey}`);
      const before = JSON.stringify(pcfg);
      pcfg = r.status === 404 ? {} : r.ok ? decMap((await r.json()).fields || {}) : pcfg;
      cacheSet("pastors", { at: Date.now(), data: pcfg });
      return JSON.stringify(pcfg) !== before;
    } catch (e) {}
  }
  Member.pastors = () => CHURCH.pastors.map((p, i) => {
    const key = slug(p.name); const x = (pcfg.pastors || {})[key] || {};
    return { key, i, name: p.name, lead: p.lead, title: x.title || tr(p.role), bio: x.bio || "", photo: x.photo || p.photo || "", avail: x.avail || {}, hidden: x.hidden };
  }).filter(p => !p.hidden);
  Member.secretariat = () => Object.assign({ name: tx("Secrétariat des pasteurs", "Pastors' secretariat"), whatsapp: (CHURCH.whatsapp || CHURCH.phone || "").replace(/\D/g, ""), email: CHURCH.email }, Object.fromEntries(Object.entries(pcfg.secretariat || {}).filter(([, v]) => v)));
  Member.cenacleContact = () => Object.assign({}, Member.secretariat(), Object.fromEntries(Object.entries(pcfg.cenacle || {}).filter(([, v]) => v)));

  const availRows = p => [1, 2, 3, 4, 5, 6, 0].map(d => {
    const v = String(p.avail[d] || p.avail[String(d)] || "").trim();
    return `<div class="av-row${v ? " free" : ""}"><b>${esc(DAYS()[d])}</b><span>${v ? `<i class="dot"></i>${esc(tx("Disponible", "Available"))} · ${esc(v.split(/\s*[-–]\s*/).map(hm).join(" – "))}` : esc(tx("Indisponible", "Not available"))}</span></div>`;
  }).join("");
  const freeDays = p => [0, 1, 2, 3, 4, 5, 6].filter(d => String(p.avail[d] || p.avail[String(d)] || "").trim());

  function pastorSheet(key) {
    const p = Member.pastors().find(x => x.key === key); if (!p) return;
    const fd = freeDays(p);
    sheet(`<div class="pastor-sheet">
      <div class="ps-head"><div class="ph m0">${p.photo ? `<img src="${esc(p.photo)}" alt="">` : esc(ini(p.name))}</div>
        <div><h3>${esc(p.name)}</h3><span class="eyebrow">${esc(p.title)}</span></div></div>
      ${p.bio ? `<p class="ps-bio">${esc(p.bio)}</p>` : `<p class="ps-bio muted">${esc(tx("La présentation du pasteur sera bientôt ajoutée par le secrétariat.", "The pastor's profile will soon be added by the secretariat."))}</p>`}
      <h4 class="ps-h">${icon("calendar", "xs")} ${esc(tx("Disponibilités de la semaine", "Weekly availability"))}</h4>
      <div class="avail">${availRows(p)}</div>
      ${fd.length ? "" : `<p class="small muted" style="margin-top:8px">${esc(tx("Les jours de réception ne sont pas encore publiés.", "Reception days are not published yet."))}</p>`}
      <button class="btn block" data-m="appt-new" data-p="${esc(p.key)}" style="margin-top:16px">${icon("calendar", "sm")} ${esc(tx("Demander un rendez-vous", "Request an appointment"))}</button>
      <p class="small muted" style="text-align:center;margin-top:8px">${esc(tx("Réservé aux membres du CMP connectés à leur compte.", "For CMP members signed in to their account."))}</p></div>`);
  }

  /* ═════════ 7. Rendez-vous ═════════ */
  let appts = cacheGet("appts") || [];
  const apptState = a => a.status === "confirmed" ? ["ok", tx("Confirmé", "Confirmed")] : a.status === "declined" ? ["bad", tx("Non retenu", "Declined")] : a.status === "cancelled" ? ["off", tx("Annulé", "Cancelled")] : a.status === "done" ? ["off", tx("Passé", "Past")] : ["wait", tx("En traitement", "In progress")];
  async function loadAppts() {
    if (!FB || !S.user) return appts;
    try {
      const d = await db(); const u = await currentUser(); if (!u) return appts;
      const qs = [d.collection("appointments").where("uid", "==", u.uid).get()];
      if (u.email && u.emailVerified) qs.push(d.collection("appointments").where("email", "==", u.email).get());
      const res = await Promise.all(qs.map(p => p.catch(() => null)));
      const map = {};
      res.filter(Boolean).forEach(s => s.forEach(doc => { const x = doc.data(); map[doc.id] = { id: doc.id, ...x, createdAt: x.createdAt && x.createdAt.toMillis ? x.createdAt.toMillis() : x.createdAt }; }));
      const before = JSON.stringify(appts.map(a => a.id + a.status + (a.date || "") + (a.time || "")));
      appts = Object.values(map).sort((a, b) => (b.date || "9").localeCompare(a.date || "9") || (b.createdAt || 0) - (a.createdAt || 0));
      cacheSet("appts", appts);
      const after = JSON.stringify(appts.map(a => a.id + a.status + (a.date || "") + (a.time || "")));
      if (before !== after) { notifyChanges(JSON.parse(before || "[]")); refreshAppts(); }
    } catch (e) { console.warn("rdv", e); }
    return appts;
  }
  function notifyChanges() {
    const seen = cacheGet("appts-seen") || {};
    appts.forEach(a => {
      const k = a.id + ":" + a.status;
      if (seen[a.id] === a.status) return;
      if (seen[a.id] !== undefined && a.status === "confirmed") toast(tx(`🎫 Rendez-vous confirmé : ${fmtDay(a.date)} à ${hm(a.time)}`, `🎫 Appointment confirmed: ${fmtDay(a.date)} at ${hm(a.time)}`));
      seen[a.id] = a.status; void k;
    });
    cacheSet("appts-seen", seen);
  }
  const ticket = a => {
    const [cls, lab] = apptState(a);
    const who = a.kind === "cenacle" ? tx("Le Cénacle", "The Cenacle") : a.pastorName || "";
    if (a.status === "confirmed") return `<div class="ticket">
      <div class="tk-l"><span class="eyebrow">${esc(tx("Billet de rendez-vous", "Appointment ticket"))}</span>
        <b>${esc(who)}</b><span>${esc(fmtDay(a.date))}</span><span class="tk-time">${esc(hm(a.time))}</span>
        ${a.place ? `<span class="small">${icon("pin", "xs")} ${esc(a.place)}</span>` : ""}
        <span class="small tk-note">${esc(tx("Arrivez 20 minutes avant pour être reçu à temps.", "Arrive 20 minutes early to be received on time."))}</span>
        ${a.note ? `<span class="small">${esc(a.note)}</span>` : ""}</div>
      <div class="tk-r"><span>${esc(Member.hello())}</span><i>${esc((a.id || "").slice(0, 6).toUpperCase())}</i></div></div>`;
    return `<div class="row appt"><span class="badge-ico">${icon(a.kind === "cenacle" ? "users" : "calendar", "sm")}</span><div class="t"><b>${esc(who)}</b>
      <span>${esc(a.subject || "")}${a.preferred ? " · " + esc(tx("souhaité : ", "preferred: ") + fmtDay(a.preferred)) : ""}</span>
      ${a.status === "declined" && a.note ? `<span class="small">${esc(a.note)}</span>` : ""}</div><span class="pill ${cls}">${esc(lab)}</span></div>`;
  };
  const apptsHtml = (kind) => {
    const list = appts.filter(a => (kind ? (a.kind || "pastor") === kind : true) && a.status !== "cancelled" && !(a.status === "confirmed" && a.date && a.date < ymd(new Date(Date.now() - 864e5))));
    if (!S.user || !list.length) return "";
    return `<section class="section" id="appts-${kind || "all"}"><div class="section-head"><h2>${esc(tx("Mes rendez-vous", "My appointments"))}</h2></div><div class="list appts">${list.map(ticket).join("")}</div></section>`;
  };
  Member.apptsHtml = apptsHtml;
  function refreshAppts() { ["pastor", "cenacle"].forEach(k => { const el = document.getElementById("appts-slot-" + k); if (el) el.innerHTML = apptsHtml(k); }); }

  function apptForm(kind, key) {
    if (!Member.can(kind === "cenacle" ? "cenacle-meet" : "appointment")) return Member.lockSheet("appointment");
    if (!S.user) return sheet(`<div class="lock"><div class="badge-ico gold">${icon("user", "lg")}</div><b>${esc(tx("Connectez-vous d'abord", "Sign in first"))}</b><p>${esc(tx("Pour demander un rendez-vous, connectez-vous avec votre compte Gmail. Votre demande et votre billet y seront rattachés.", "To request an appointment, sign in with your Gmail account. Your request and ticket will be linked to it."))}</p>
      <button class="gbtn" data-act="login-google">${icon("google", "sm")} ${esc(t("login_google"))}</button></div>`);
    const ps = Member.pastors();
    const p = ps.find(x => x.key === key);
    const days = [];
    if (kind === "pastor" && p) { const fd = freeDays(p); for (let k = 1; k <= 28 && days.length < 8; k++) { const d = new Date(Date.now() + k * 864e5); if (fd.includes(d.getDay())) days.push(ymd(d)); } }
    sheet(`<h3>${esc(kind === "cenacle" ? tx("Rencontrer le Cénacle", "Meet the Cenacle") : tx("Demande de rendez-vous", "Appointment request"))}</h3>
      <form data-mform="appt" data-kind="${kind}" class="m-form">
        ${kind === "pastor" ? `<label class="field"><span>${esc(tx("Pasteur", "Pastor"))}</span><select class="select" name="pastor">${ps.map(x => `<option value="${esc(x.key)}"${x.key === key ? " selected" : ""}>${esc(x.name)}</option>`).join("")}</select></label>` : ""}
        <label class="field"><span>${esc(tx("Motif (court)", "Reason (short)"))} <em class="req">*</em></span><input class="input" name="subject" maxlength="120" required placeholder="${esc(kind === "cenacle" ? tx("Ex. comprendre l'Apocalypse", "E.g. understanding Revelation") : tx("Ex. conseil, prière, mariage…", "E.g. counsel, prayer, marriage…"))}"></label>
        <label class="field"><span>${esc(tx("Jour souhaité", "Preferred day"))}</span>${days.length ? `<select class="select" name="preferred">${days.map(d => `<option value="${d}">${esc(fmtDay(d))}</option>`).join("")}<option value="">${esc(tx("Peu importe", "Any day"))}</option></select>` : `<input class="input" type="date" name="preferred" min="${ymd(new Date(Date.now() + 864e5))}">`}</label>
        <label class="field"><span>${esc(tx("Message (facultatif)", "Message (optional)"))}</span><textarea class="textarea" name="message" maxlength="600" rows="3"></textarea></label>
        <div class="field"><span>${esc(tx("Envoyer au secrétariat par", "Send to the secretariat via"))}</span>
          <div class="seg"><button type="button" class="on" data-m="chan" data-v="whatsapp">${icon("whatsapp", "xs")} WhatsApp</button><button type="button" data-m="chan" data-v="email">${icon("mail", "xs")} E-mail</button></div>
          <input type="hidden" name="channel" value="whatsapp"></div>
        <button class="btn block" style="margin-top:14px">${esc(tx("Préparer et envoyer ma demande", "Prepare and send my request"))}</button>
      </form>`);
  }
  async function submitAppt(f) {
    const kind = f.dataset.kind; const v = n => (f.elements[n] ? f.elements[n].value : "").trim();
    if (!v("subject")) return toast(tx("Indiquez le motif du rendez-vous.", "Give the reason for the appointment."));
    const p = kind === "pastor" ? Member.pastors().find(x => x.key === v("pastor")) : null;
    const u = window.firebase && firebase.auth && await currentUser(); if (!u) return toast(tx("Connectez-vous d'abord.", "Sign in first."));
    const btn = f.querySelector("button:not([type])"); btn.disabled = true;
    const doc = { kind, uid: u.uid, name: S.name || u.displayName || "", civ: S.civ || "frere", email: u.email || S.email || "", phone: S.phone || u.phoneNumber || "", status: "pending",
      pastorKey: p ? p.key : "", pastorName: p ? p.name : "", subject: v("subject"), preferred: v("preferred"), message: v("message"), channel: v("channel"), member: Member.label(), createdAt: firebase.firestore.FieldValue.serverTimestamp() };
    let id = "";
    try { const d = await db(); const r = await d.collection("appointments").add(doc); id = r.id; }
    catch (e) { btn.disabled = false; return toast(/permission/i.test(e.code || e.message || "") ? tx("Demande refusée : vérifiez que votre statut est « Membre CMP » (Paramètres).", "Request refused: check your status is “CMP member” (Settings).") : tx("Pas de connexion : réessayez.", "No connection: try again.")); }
    const ref = id.slice(0, 6).toUpperCase();
    const c = kind === "cenacle" ? Member.cenacleContact() : Member.secretariat();
    const msg = [tx("Shalom 🙏", "Shalom 🙏"),
      tx(`Je suis ${Member.hello().split(" ")[0]} ${S.name} (${Member.label()}).`, `I am ${S.name} (${Member.label()}).`),
      kind === "cenacle" ? tx("Je souhaite rencontrer le Cénacle en présentiel.", "I would like to meet the Cenacle in person.") : tx(`Je souhaite un rendez-vous avec ${p.name}.`, `I would like an appointment with ${p.name}.`),
      tx("Motif : ", "Reason: ") + doc.subject,
      doc.preferred ? tx("Jour souhaité : ", "Preferred day: ") + fmtDay(doc.preferred) : "",
      doc.message ? tx("Message : ", "Message: ") + doc.message : "",
      tx("Contact : ", "Contact: ") + [doc.email, doc.phone].filter(Boolean).join(" · "),
      tx(`Référence Philapp : ${ref}`, `Philapp reference: ${ref}`)].filter(Boolean).join("\n");
    closeSheet();
    appts.unshift({ id, ...doc, createdAt: Date.now() }); cacheSet("appts", appts); refreshAppts();
    toast(tx("Votre demande de rendez-vous est en traitement 🙏", "Your appointment request is being processed 🙏"));
    setTimeout(() => {
      if (doc.channel === "email" || !c.whatsapp) location.href = `mailto:${c.email}?subject=${encodeURIComponent((kind === "cenacle" ? "Rencontre Cénacle" : "Demande de rendez-vous") + " · " + ref)}&body=${encodeURIComponent(msg)}`;
      else window.open(`https://wa.me/${c.whatsapp}?text=${encodeURIComponent(msg)}`, "_blank");
    }, 500);
  }
  /* Rappel local le jour J, 2 h avant (en plus de la notification envoyée par le serveur) */
  function localReminder() {
    const now = new Date(); const today = ymd(now); const done = cacheGet("appts-reminded") || {};
    appts.filter(a => a.status === "confirmed" && a.date === today && a.time && !done[a.id]).forEach(a => {
      const at = new Date(`${a.date}T${a.time}`); const diff = at - now;
      if (diff > 0 && diff <= 2 * 3600e3) {
        done[a.id] = 1; cacheSet("appts-reminded", done);
        const who = a.kind === "cenacle" ? tx("le Cénacle", "the Cenacle") : a.pastorName;
        const body = tx(`Shalom ${Member.hello()} 🙏 Votre rendez-vous avec ${who} est aujourd'hui à ${hm(a.time)}. Arrivez 20 minutes avant pour être reçu à temps.`, `Shalom ${Member.hello()} 🙏 Your appointment with ${who} is today at ${hm(a.time)}. Please arrive 20 minutes early.`);
        sheet(`<div class="lock"><div class="badge-ico gold">${icon("calendar", "lg")}</div><b>${esc(tx("Rappel de rendez-vous", "Appointment reminder"))}</b><p>${esc(body)}</p><button class="btn" data-m="close">OK</button></div>`);
        if ("Notification" in window && Notification.permission === "granted" && navigator.serviceWorker) navigator.serviceWorker.ready.then(r => r.showNotification("Philapp", { body, icon: "icons/icon-192.png", tag: "rdv-" + a.id })).catch(() => {});
      }
    });
  }

  /* ═════════ 8. Cénacle : questions ═════════ */
  let myQs = cacheGet("questions") || [];
  let pubQs = (cacheGet("questions-pub") || {}).list || [];
  async function loadQuestions() {
    if (FB) try {
      const c = cacheGet("questions-pub");
      if (!c || Date.now() - c.at > 10 * 60e3) {
        const r = await tfetch(`${base()}:runQuery?key=${FB.apiKey}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ structuredQuery: { from: [{ collectionId: "questions" }], where: { fieldFilter: { field: { fieldPath: "public" }, op: "EQUAL", value: { booleanValue: true } } }, limit: 40 } }) });
        if (r.ok) { pubQs = (await r.json()).filter(x => x.document).map(x => ({ id: x.document.name.split("/").pop(), ...decMap(x.document.fields || {}) })).sort((a, b) => String(b.answeredAt || "").localeCompare(String(a.answeredAt || ""))); cacheSet("questions-pub", { at: Date.now(), list: pubQs }); }
      }
    } catch (e) {}
    if (FB && S.user) try {
      const d = await db(); const u = await currentUser();
      if (u) {
        const s = await d.collection("questions").where("uid", "==", u.uid).get();
        const seen = cacheGet("questions-seen") || {};
        myQs = []; s.forEach(doc => { const x = doc.data(); myQs.push({ id: doc.id, ...x, createdAt: x.createdAt && x.createdAt.toMillis ? x.createdAt.toMillis() : 0 }); });
        myQs.sort((a, b) => b.createdAt - a.createdAt); cacheSet("questions", myQs);
        myQs.filter(q => q.status === "answered" && !seen[q.id]).forEach(q => { seen[q.id] = 1; if (Object.keys(seen).length > 1 || myQs.length) toast(tx("📖 Le Cénacle a répondu à votre question", "📖 The Cenacle answered your question")); });
        cacheSet("questions-seen", seen);
      }
    } catch (e) {}
    const el = document.getElementById("cn-qa"); if (el) el.innerHTML = qaHtml();
  }
  const qaHtml = () => `
    ${myQs.length ? `<div class="section-head" style="margin-top:6px"><h2 style="font-size:1rem">${esc(tx("Mes questions", "My questions"))}</h2></div>
      <div class="qa">${myQs.map(q => `<details${q.status === "answered" ? " open" : ""}><summary><span class="pill ${q.status === "answered" ? "ok" : "wait"}">${esc(q.status === "answered" ? tx("Répondu", "Answered") : tx("En attente", "Waiting"))}</span> ${q.ref ? `<b>${esc(q.ref)}</b> · ` : ""}${esc((q.text || "").slice(0, 70))}${(q.text || "").length > 70 ? "…" : ""}</summary>
        <p class="q">${esc(q.text)}</p>${q.answer ? `<div class="a"><span class="eyebrow">${esc(tx("Réponse du Cénacle", "Cenacle's answer"))}${q.answeredBy ? " · " + esc(q.answeredBy) : ""}</span><p>${esc(q.answer)}</p></div>` : ""}</details>`).join("")}</div>` : ""}
    ${pubQs.length ? `<div class="section-head" style="margin-top:14px"><h2 style="font-size:1rem">${esc(tx("Questions-réponses partagées", "Shared Q&A"))}</h2><span class="small muted">${pubQs.length}</span></div>
      <div class="qa">${pubQs.slice(0, 12).map(q => `<details><summary>${q.ref ? `<b>${esc(q.ref)}</b> · ` : ""}${esc((q.text || "").slice(0, 80))}${(q.text || "").length > 80 ? "…" : ""}</summary>
        <p class="q">${esc(q.text)}<br><span class="small muted">— ${esc(q.askerLabel || tx("Un membre", "A member"))}</span></p><div class="a"><span class="eyebrow">${esc(tx("Réponse du Cénacle", "Cenacle's answer"))}</span><p>${esc(q.answer || "")}</p></div></details>`).join("")}</div>` : ""}`;
  function questionForm() {
    if (!Member.can("question")) return Member.lockSheet();
    if (!S.user) return sheet(`<div class="lock"><div class="badge-ico gold">${icon("user", "lg")}</div><b>${esc(tx("Connectez-vous d'abord", "Sign in first"))}</b><p>${esc(tx("La réponse du Cénacle vous sera envoyée sur votre compte.", "The Cenacle's answer will be sent to your account."))}</p><button class="gbtn" data-act="login-google">${icon("google", "sm")} ${esc(t("login_google"))}</button></div>`);
    sheet(`<h3>${esc(tx("Poser une question au Cénacle", "Ask the Cenacle"))}</h3><p class="small muted">${esc(tx("Un verset ou un passage vous tracasse ? Le responsable du Cénacle vous répondra personnellement.", "A verse or passage troubles you? The Cenacle leader will answer you personally."))}</p>
      <form data-mform="question" class="m-form">
        <label class="field"><span>${esc(tx("Passage (facultatif)", "Passage (optional)"))}</span><input class="input" name="ref" maxlength="60" placeholder="${esc(tx("Ex. Romains 8:28", "E.g. Romans 8:28"))}"></label>
        <label class="field"><span>${esc(tx("Votre question", "Your question"))} <em class="req">*</em></span><textarea class="textarea" name="text" rows="5" maxlength="2000" required></textarea></label>
        <label class="check"><input type="checkbox" name="allow"><span>${esc(tx("J'accepte que la question et la réponse soient partagées (avec mon prénom seulement) pour édifier tout le monde.", "I agree that the question and answer may be shared (first name only) for everyone's benefit."))}</span></label>
        <button class="btn block" style="margin-top:14px">${esc(tx("Envoyer ma question", "Send my question"))}</button></form>`);
  }
  async function submitQuestion(f) {
    const text = f.elements.text.value.trim(); if (text.length < 8) return toast(tx("Écrivez votre question.", "Write your question."));
    const u = window.firebase && firebase.auth && await currentUser(); if (!u) return toast(tx("Connectez-vous d'abord.", "Sign in first."));
    const btn = f.querySelector("button"); btn.disabled = true;
    const q = { uid: u.uid, name: S.name || u.displayName || "", email: u.email || "", askerLabel: Member.hello(), ref: f.elements.ref.value.trim(), text, allowPublic: f.elements.allow.checked, public: false, status: "open", createdAt: firebase.firestore.FieldValue.serverTimestamp() };
    try { const d = await db(); const r = await d.collection("questions").add(q); myQs.unshift({ id: r.id, ...q, createdAt: Date.now() }); cacheSet("questions", myQs); }
    catch (e) { btn.disabled = false; return toast(tx("Envoi impossible : vérifiez la connexion.", "Could not send: check your connection.")); }
    closeSheet(); toast(tx("Question envoyée au Cénacle 🙏 Vous serez prévenu de la réponse.", "Question sent to the Cenacle 🙏 You'll be notified of the answer."));
    const el = document.getElementById("cn-qa"); if (el) el.innerHTML = qaHtml();
  }

  /* ═════════ 9. Ajouts dans les pages existantes ═════════ */
  /* Église : pasteurs cliquables + mes rendez-vous */
  const origChurch = V.church; const origChurchMount = V.church.mount;
  V.church = () => {
    let h = origChurch();
    const grads = ["m0", "m11", "m3", "m4", "m6", "m1", "m2", "m9"];
    const people = `<div class="people">${Member.pastors().map((p, i) => `<button class="person${p.lead ? " lead" : ""}" data-m="pastor" data-p="${esc(p.key)}"><div class="ph ${grads[i % grads.length]}">${p.photo ? `<img src="${esc(p.photo)}" alt="">` : esc(ini(p.name))}</div><div><b>${esc(p.name)}</b><span>${esc(p.title)}</span>${freeDays(p).length ? `<em class="free-tag"><i class="dot"></i>${esc(freeDays(p).map(d => DAYS()[d].slice(0, 3)).join(" · "))}</em>` : ""}</div>${icon("right", "xs chev")}</button>`).join("")}</div>
      <p class="small muted" style="margin-top:8px">${icon("info", "xs")} ${esc(tx("Touchez un pasteur pour voir sa présentation, ses disponibilités et demander un rendez-vous.", "Tap a pastor to see their profile, availability and request an appointment."))}</p>
      <div id="appts-slot-pastor">${apptsHtml("pastor")}</div>`;
    return h.replace(/<div class="people">[\s\S]*?<\/div>\s*<\/section>/, people + "</section>");
  };
  V.church.mount = (...a) => { origChurchMount && origChurchMount(...a); loadPastors().then(ch => { if (ch && /^#\/church/.test(location.hash) && !document.querySelector(".sheet")) window.rerender ? rerender() : route(); }); loadAppts().then(localReminder); };

  /* Cénacle : questions + rencontre */
  const origCenacle = V.cenacle;
  V.cenacle = () => {
    const h = origCenacle();
    const block = `<section class="section cn-ask"><div class="section-head"><h2>${esc(tx("Une question sur la Bible ?", "A question about the Bible?"))}</h2></div>
      <div class="card ask-card"><p>${esc(tx("Un verset ou un passage vous tracasse ? Posez votre question : le responsable du Cénacle vous répond personnellement.", "A verse or passage troubles you? Ask: the Cenacle leader answers you personally."))}</p>
        <div class="acts"><button class="btn sm" data-m="question">${icon("chat", "xs")} ${esc(tx("Poser une question", "Ask a question"))}</button>
        <button class="btn sm soft" data-m="appt-cenacle">${icon("calendar", "xs")} ${esc(tx("Demander une rencontre", "Request a meeting"))}</button></div></div>
      <div id="cn-qa">${qaHtml()}</div><div id="appts-slot-cenacle">${apptsHtml("cenacle")}</div></section>`;
    return h.replace(/(<section class="section"><div class="section-head"><h2>[^<]*<\/h2><a href="#\/journal\?c=cenacle")/, block + "$1");
  };
  V.cenacle.mount = () => { loadQuestions(); loadAppts(); };

  /* Accueil : bouton Aide à côté du compte + billet du jour */
  const origToday = V.today; const origTodayMount = V.today.mount;
  V.today = () => {
    let h = origToday();
    h = h.replace(/(<div class="hh-top">[\s\S]*?)(<button class="avatar")/, `$1<span class="hh-acts"><a class="iconbtn help-btn" href="#/help" aria-label="${esc(tx("Aide", "Help"))}">${icon("help", "sm")}</a>$2`).replace(/(<div class="hh-top">[\s\S]*?<button class="avatar"[\s\S]*?<\/button>)/, "$1</span>");
    const today = ymd(new Date()); const up = appts.find(a => a.status === "confirmed" && a.date >= today);
    if (up) h = h.replace('<div class="page enter home">', `<div class="page enter home"><a class="banner rdv-banner" href="#/church">${icon("calendar", "xs")}<span>${esc(tx(`Rendez-vous ${up.date === today ? "aujourd'hui" : fmtDay(up.date)} à ${hm(up.time)} · ${up.kind === "cenacle" ? "Cénacle" : up.pastorName}`, `Appointment ${up.date === today ? "today" : fmtDay(up.date)} at ${hm(up.time)} · ${up.kind === "cenacle" ? "Cenacle" : up.pastorName}`))}</span>${icon("right", "xs")}</a>`);
    return h;
  };
  V.today.mount = (...a) => { origTodayMount && origTodayMount(...a); if (S.onboarded && !S.tutoDone && !document.getElementById("tuto")) setTimeout(() => Member.tutorial(0), 600); else if (S.onboarded && !S.status && !Member._asked) { Member._asked = 1; setTimeout(statusSheet, 900); } if (S.user) loadAppts().then(localReminder); };

  /* Paramètres : statut, aide, ton, photo */
  const origSettings = V.settings;
  V.settings = () => {
    let h = origSettings();
    h = h.replace(/(<div class="card profile-card">[\s\S]*?<div class="t"><b>[^<]*<\/b><span>)([^<]*)(<\/span>)/, `$1$2$3<span class="status-pill${Member.isGuest() ? " guest" : ""}">${esc(Member.label())}</span><label class="small link photo-link">${esc(tx("Changer la photo", "Change photo"))}<input type="file" accept="image/*" data-act="photo" hidden></label>`);
    h = h.replace(/<button class="btn sm soft" data-act="edit-profile">/, `<button class="btn sm soft" data-m="profile-status">`);
    h = h.replace(/(<div class="set-group"><span class="eyebrow">[^<]*<\/span>\s*<div class="list">\s*<a class="row" href="#\/versions">)/, `<a class="card admin-link help-link" href="#/help"><span class="badge-ico gold">${icon("help", "sm")}</span><span class="t"><b>${esc(tx("Aide et questions fréquentes", "Help & FAQ"))}</b><span>${esc(tx("Présentation de l'application, rendez-vous, compte…", "About the app, appointments, account…"))}</span></span>${icon("right", "sm chev")}</a>$1`);
    h = h.replace(/(data-act="theme" data-v="auto"[\s\S]*?<\/div><\/div>)/, `$1${toneSettings()}`);
    return h;
  };

  /* Feuille « mon profil » (statut, coordonnées) */
  function statusSheet() {
    sheet(`<h3>${esc(tx("Mon profil", "My profile"))}</h3>
      <form data-mform="profile" class="m-form" novalidate>${profileFields(false)}
        <button class="btn block" style="margin-top:14px">${esc(t("save_account") || "Enregistrer")}</button>
        <p class="small muted privacy" style="margin-top:10px">${icon("shield", "xs")} ${esc(PRIVACY())}</p></form>`);
  }

  /* ═════════ 10. Événements ═════════ */
  document.addEventListener("click", ev => {
    const el = ev.target.closest("[data-m]"); if (!el) return;
    const m = el.dataset.m;
    if (m === "civ") { const f = el.closest("form"); f.elements.civ.value = el.dataset.v; el.parentNode.querySelectorAll("button").forEach(b => b.classList.toggle("on", b === el)); return; }
    if (m === "chan") { const f = el.closest("form"); f.elements.channel.value = el.dataset.v; el.parentNode.querySelectorAll("button").forEach(b => b.classList.toggle("on", b === el)); return; }
    if (m === "onb-save") { const p = readProfile(document.querySelector('[data-mform="onb"]')); if (!p) return; storeProfile(p); nav("#/onboarding?s=2"); return; }
    if (m === "onb-guest") { const f = document.querySelector('[data-mform="onb"]'); storeProfile({ civ: f.elements.civ.value, name: f.elements.name.value.trim(), email: "", phone: "", status: "guest", church: "" }); nav("#/onboarding?s=2"); return; }
    if (m === "tuto-next") { Member.tutorial(+el.dataset.i); return; }
    if (m === "tuto-skip") { document.getElementById("tuto")?.remove(); S.tutoDone = true; save(); return; }
    if (m === "tuto-replay") { Member.tutorial(0); return; }
    if (m === "tone") { S.tone = el.dataset.v; save(); applyTone(); document.querySelectorAll(".tone").forEach(b => b.classList.toggle("on", b === el)); return; }
    if (m === "pastor") { pastorSheet(el.dataset.p); return; }
    if (m === "appt-new") { closeSheet(); apptForm("pastor", el.dataset.p); return; }
    if (m === "appt-cenacle") { apptForm("cenacle"); return; }
    if (m === "question") { questionForm(); return; }
    if (m === "profile-status") { closeSheet(); statusSheet(); return; }
    if (m === "close") { closeSheet(); return; }
  });
  document.addEventListener("change", ev => {
    if (ev.target.matches('[data-m="status-sel"]')) { const f = ev.target.closest("form"); const c = f.querySelector(".m-church"); if (c) c.hidden = ev.target.value !== "other"; }
  });
  document.addEventListener("submit", ev => {
    const f = ev.target.closest("[data-mform]"); if (!f) return;
    ev.preventDefault(); ev.stopImmediatePropagation();
    const k = f.dataset.mform;
    if (k === "profile") { const p = readProfile(f); if (!p) return; storeProfile(p); closeSheet(); toast(tx("Profil enregistré", "Profile saved")); window.rerender ? rerender() : route(); }
    if (k === "appt") submitAppt(f);
    if (k === "question") submitQuestion(f);
  }, true);

  applyBodyClass();
  document.addEventListener("DOMContentLoaded", applyBodyClass);
  window.addEventListener("online", () => { loadAppts(); });
  setInterval(() => { if (S.user && document.visibilityState === "visible") loadAppts().then(localReminder); }, 5 * 60e3);
  setTimeout(() => loadPastors(), 2500);
  Member.reload = () => { loadAppts(); loadQuestions(); };
})();
