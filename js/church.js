/* ─────────────────────────────────────────────────────────────
   CONFIGURATION DE L'ÉGLISE — à modifier sans toucher au reste du code.
   Un champ laissé vide ("") est simplement masqué dans l'application.
   ───────────────────────────────────────────────────────────── */
window.CHURCH = {
  name: "Centre Missionnaire Philadelphie",
  short: "CMP Lubumbashi",
  city: "Lubumbashi",
  founded: "",                 // ex. "2009" : année d'implantation à Lubumbashi
  tagline: {
    fr: "Une famille qui lit, vit et partage la Parole.",
    en: "A family that reads, lives and shares the Word."
  },
  about: {
    fr: "Le CMP Lubumbashi est une extension du Centre Missionnaire Philadelphie, église née à Kinshasa sous le ministère de l'Apôtre Roland Dalo et conduite depuis 2016 par le Pasteur Ken Luamba. À Lubumbashi, l'église rassemble chaque dimanche ses fidèles pour le culte, et chaque semaine pour la prière, l'enseignement et la communion fraternelle.",
    en: "CMP Lubumbashi is an extension of the Centre Missionnaire Philadelphie, a church born in Kinshasa under the ministry of Apostle Roland Dalo and led since 2016 by Pastor Ken Luamba. In Lubumbashi the church gathers every Sunday for worship, and every week for prayer, teaching and fellowship."
  },
  pastors: [
    { name: "Pasteur Timothée Mbengela", role: { fr: "Pasteur titulaire", en: "Senior pastor" }, photo: "" }
    // { name: "Pasteur …", role: { fr: "Pasteur associé", en: "Associate pastor" }, photo: "img/pasteur.jpg" },
  ],
  leaders: [
    { name: "Pasteur Ken Luamba", role: { fr: "Pasteur principal du CMP", en: "Senior pastor, CMP" } },
    { name: "Apôtre Roland Dalo", role: { fr: "Fondateur du CMP", en: "Founder, CMP" } }
  ],
  address: "17, avenue Nyangwe 1, Lido Golf — Lubumbashi, RD Congo",
  mapsQuery: "Centre Missionnaire Philadelphie Lubumbashi Nyangwe Lido Golf",
  phone: "",                   // ex. "+243 9xx xxx xxx"
  whatsapp: "",                // numéro au format international sans + ni espaces, ex. "2439xxxxxxxx"
  email: "",
  /* Programme hebdomadaire. day : 0 = dimanche … 6 = samedi */
  schedule: [
    { day: 0, start: "08:00", end: "14:00", title: { fr: "Culte dominical", en: "Sunday service" }, live: true },
    { day: [1, 2, 3, 4, 5], start: "", end: "", title: { fr: "Veille une heure avec le Seigneur", en: "One hour with the Lord (prayer watch)" }, live: true }
  ],
  /* Événements à venir (affichés dans « Église » et dans l'accueil) */
  events: [
    // { date: "2027-01-03", time: "08:00", title: { fr: "Culte d'ouverture 2027", en: "2027 opening service" }, place: "CMP Lubumbashi" },
  ],
  social: {
    youtube: "https://www.youtube.com/@CMPLubumbashi",
    youtubeChannelId: "UC3r6j8724Fn1V2vpvVwnUdA",
    facebook: "https://www.facebook.com/CMPLubumbashi",
    x: "https://x.com/cmplubumbashi",
    instagram: "",
    tiktok: "",
    whatsappChannel: "",
    website: ""
  },
  parent: {
    name: "Centre Missionnaire Philadelphie (Kinshasa)",
    website: "https://eglisecmp.com",
    youtube: "https://www.youtube.com/channel/UCBIVcaYtQHKDbfvD2sh-AJw"
  },
  /* Bibliothèque d'édification : vidéos YouTube (id) ou audios (url mp3).
     cat : teaching | testimony | journey | growth | leadership | prayer | worship */
  media: [
    { cat: "teaching", title: "Les zélés de la maison de Dieu (6)", speaker: "Pasteur Timothée Mbengela", yt: "BiiHR-Tr4JU", date: "2026-11-29" },
    { cat: "worship", title: "Aksanti Mungu 2026", speaker: "Pasteur Timothée Mbengela", yt: "C31c0WNSrYo", date: "2026-12-06" },
    { cat: "prayer", title: "Veille une heure avec le Seigneur", speaker: "Frère Séverin Shinga", yt: "LB1oD30-_lQ", date: "2026-12-08" },
    { cat: "teaching", title: "Quand les vaillants se lèvent pour défendre leurs lentilles (Jour 20)", speaker: "Pasteur Tothy Mbengela", yt: "bkUJTZRYNnI", date: "2026-12-03" }
    // { cat: "testimony", title: "Mon parcours avec Dieu", speaker: "Pasteur …", audio: "https://…/episode.mp3", duration: "24 min" },
  ],
  /* Pensée du jour rédigée par les pasteurs : clé = "MM-JJ". Si vide, l'app propose la fiche du livre lu. */
  thoughts: {
    // "01-01": { author: "Pasteur Timothée Mbengela", fr: "…", en: "…", practice: { fr: "…", en: "…" } }
  }
};
