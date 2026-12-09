/* ─────────────────────────────────────────────────────────────
   CONFIGURATION DE L'ÉGLISE — à modifier sans toucher au reste du code.
   Un champ laissé vide ("") est simplement masqué dans l'application.
   Les vidéos YouTube et les albums photo arrivent tout seuls via
   data/feed.json (mis à jour toutes les 30 minutes par GitHub).
   ───────────────────────────────────────────────────────────── */
window.CHURCH = {
  name: "Centre Missionnaire Philadelphie",
  short: "CMP Lubumbashi",
  city: "Lubumbashi",
  tagline: {
    fr: "Une famille qui lit, vit et partage la Parole.",
    en: "A family that reads, lives and shares the Word."
  },
  about: {
    fr: "Le <b>CMP Lubumbashi est une extension du Centre Missionnaire Philadelphie</b>, église née à Kinshasa. À Lubumbashi, la famille se rassemble chaque dimanche pour le culte, et chaque semaine pour la prière, l'enseignement et la communion fraternelle, sous la conduite du Pasteur Timothée Mbengela.",
    en: "<b>CMP Lubumbashi is an extension of the Centre Missionnaire Philadelphie</b>, a church born in Kinshasa. In Lubumbashi the family gathers every Sunday for worship, and every week for prayer, teaching and fellowship, led by Pastor Timothée Mbengela."
  },
  /* Photo : déposer l'image dans icons/pastors/ puis indiquer le chemin, ex. "icons/pastors/timothee.jpg" */
  pastors: [
    { name: "Pasteur Timothée Mbengela", role: { fr: "Pasteur titulaire", en: "Senior pastor" }, photo: "", lead: true },
    { name: "Pasteure Tothy Mbengela", role: { fr: "Pasteure", en: "Pastor" }, photo: "" },
    { name: "Pasteur Zachée", role: { fr: "Pasteur", en: "Pastor" }, photo: "" },
    { name: "Pasteur Henri Fabrice Bukassa", role: { fr: "Pasteur", en: "Pastor" }, photo: "" },
    { name: "Pasteur Alliance Nkulu", role: { fr: "Pasteur", en: "Pastor" }, photo: "" },
    { name: "Pasteur Julio", role: { fr: "Pasteur", en: "Pastor" }, photo: "" }
  ],
  address: "17, avenue Nyangwe 1, Lido Golf — Lubumbashi, RD Congo",
  mapsQuery: "Centre Missionnaire Philadelphie Lubumbashi Nyangwe Lido Golf",
  phone: "",                   // ex. "+243 9xx xxx xxx"
  whatsapp: "",                // format international sans + ni espaces, ex. "2439xxxxxxxx"
  email: "",
  /* Programme du culte. day : 0 = dimanche … 6 = samedi */
  schedule: [
    { day: 0, start: "08:00", end: "14:00", title: { fr: "Culte dominical", en: "Sunday service" }, place: { fr: "17, Nyangwe 1, Lido Golf", en: "17, Nyangwe 1, Lido Golf" }, color: "m3" },
    { day: [1, 2, 3, 4, 5], start: "", end: "", title: { fr: "Veille une heure avec le Seigneur", en: "One hour with the Lord (prayer watch)" }, place: { fr: "En ligne · YouTube", en: "Online · YouTube" }, color: "m0" }
  ],
  /* Événements à venir (en plus des annonces publiées sur YouTube) */
  events: [
    // { date: "2027-01-03", time: "08:00", title: { fr: "Culte d'ouverture 2027", en: "2027 opening service" }, place: "CMP Lubumbashi" },
  ],
  social: {
    youtube: "https://www.youtube.com/@CMPLubumbashi",
    youtubeChannelId: "UC3r6j8724Fn1V2vpvVwnUdA",
    facebook: "https://www.facebook.com/CMPLubumbashi",
    instagram: "",
    x: "https://x.com/cmplubumbashi",
    tiktok: "",
    whatsappChannel: "",
    website: ""
  },
  parent: {
    name: "Centre Missionnaire Philadelphie",
    city: "Kinshasa",
    about: {
      fr: "Église mère, née à Kinshasa sous le ministère de l'Apôtre Roland Dalo et conduite depuis 2016 par le Pasteur Ken Luamba. Le CMP rayonne aujourd'hui à travers ses extensions en RD Congo et à l'étranger, dont Lubumbashi.",
      en: "The mother church, born in Kinshasa under the ministry of Apostle Roland Dalo and led since 2016 by Pastor Ken Luamba. CMP now reaches out through its extensions in DR Congo and abroad, including Lubumbashi."
    },
    leaders: [
      { name: "Pasteur Ken Luamba", role: { fr: "Pasteur principal", en: "Senior pastor" } },
      { name: "Apôtre Roland Dalo", role: { fr: "Fondateur", en: "Founder" } }
    ],
    website: "https://eglisecmp.com",
    youtube: "https://www.youtube.com/channel/UCBIVcaYtQHKDbfvD2sh-AJw"
  },
  /* Vidéos de secours si data/feed.json n'est pas encore disponible */
  media: [
    { cat: "teaching", title: "Quand les vaillants se lèvent pour défendre leurs lentilles (Jour 21)", speaker: "Pasteur Timothée Mbengela", yt: "1REkSp43NmE", date: "2026-12-09" },
    { cat: "prayer", title: "Veille une heure avec le Seigneur · Mercredi 9 décembre", speaker: "Pasteur Alliance Nkulu", yt: "LB1oD30-_lQ", date: "2026-12-09" },
    { cat: "worship", title: "Aksanti Mungu 2026", speaker: "Pasteur Timothée Mbengela", yt: "rDfst0uzf3w", date: "2026-12-06" }
  ],
  /* PODCAST — parcours des pasteurs, témoignages, développement personnel,
     leadership chrétien, livres. audio : lien .mp3 ; yt : id YouTube. */
  podcast: [
    // { cat: "journey", title: "Mon parcours avec Dieu", speaker: "Pasteur …", audio: "https://…/episode.mp3", duration: "32 min", date: "2027-01-10" },
  ],
  books: [
    { title: { fr: "Le livre du Pasteur Henri Fabrice Bukassa", en: "Pastor Henri Fabrice Bukassa's book" }, author: "Pasteur Henri Fabrice Bukassa", desc: { fr: "Titre, résumé et lien de commande à compléter dans js/church.js.", en: "Title, summary and order link to be added in js/church.js." }, link: "" }
  ],
  /* Pensée du jour rédigée par les pasteurs : clé = "MM-JJ" */
  thoughts: {}
};
