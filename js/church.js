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
    { name: "Pasteur Timothée MBENGELA", role: { fr: "Pasteur titulaire", en: "Senior pastor" }, photo: "", lead: true },
    { name: "Pasteure Tothy MBENGELA", role: { fr: "Pasteure · « Mes déclarations »", en: "Pastor · “My declarations”" }, photo: "icons/pastors/tothy.jpg" },
    { name: "Pasteur Zachée KABONGO", role: { fr: "Pasteur", en: "Pastor" }, photo: "" },
    { name: "Pasteur Henri-Fabrice BUKASA", role: { fr: "Pasteur · Le Cénacle", en: "Pastor · The Cenacle" }, photo: "" },
    { name: "Pasteur Alliance NKULU", role: { fr: "Pasteur", en: "Pastor" }, photo: "" },
    { name: "Pasteur Julio IMUANGA", role: { fr: "Pasteur", en: "Pastor" }, photo: "" },
    { name: "Pasteur Samy", role: { fr: "Pasteur", en: "Pastor" }, photo: "" }
  ],
  address: "17, avenue Nyangwe I, quartier Lido — Lubumbashi, RD Congo",
  mapsQuery: "Centre Missionnaire Philadelphie Lubumbashi Nyangwe Lido Golf",
  phone: "+243 816 681 958",
  whatsapp: "",                // format international sans + ni espaces, ex. "2439xxxxxxxx"
  email: "cmplubumbashi2016@gmail.com",
  /* Programme du culte. day : 0 = dimanche … 6 = samedi */
  schedule: [
    { day: 0, start: "07:00", end: "09:00", title: { fr: "Premier culte", en: "First service" }, place: { fr: "17, Nyangwe I, Lido", en: "17, Nyangwe I, Lido" }, color: "m3" },
    { day: 0, start: "09:00", end: "", title: { fr: "Cultes suivants", en: "Following services" }, place: { fr: "Horaires détaillés bientôt", en: "Detailed times soon" }, color: "m2" },
    { day: 0, start: "", end: "", title: { fr: "Congrégation anglaise (English congregation)", en: "English congregation" }, place: { fr: "Programme du mois dans Événements", en: "Monthly programme in Events" }, color: "m1" },
    { day: [1, 2, 3, 4, 5], start: "", end: "", title: { fr: "Veille une heure avec le Seigneur", en: "One hour with the Lord (prayer watch)" }, place: { fr: "En ligne · YouTube", en: "Online · YouTube" }, color: "m0" }
  ],
  /* Événements à venir (en plus des annonces publiées sur YouTube) */
  events: [
    { date: "2026-12-13", time: "13:00", title: { fr: "Congrégation anglaise · Culte spécial avec le Pasteur Timothée MBENGELA (13h–14h30)", en: "English congregation · Special service with Pastor Timothée MBENGELA (1–2:30 PM)" }, place: "Temple · CMP Lubumbashi" },
    { date: "2026-12-20", time: "10:00", title: { fr: "Congrégation anglaise · Étude biblique (10h–11h)", en: "English congregation · Bible study (10–11 AM)" }, place: "Salle de réunion · CMP Lubumbashi" },
    { date: "2026-12-27", time: "08:00", title: { fr: "Culte unique avec la congrégation principale (8h–11h)", en: "Unique service with the main congregation (8–11 AM)" }, place: "Temple · CMP Lubumbashi" },
    // { date: "2027-01-03", time: "08:00", title: { fr: "Culte d'ouverture 2027", en: "2027 opening service" }, place: "CMP Lubumbashi" },
  ],
  social: {
    youtube: "https://www.youtube.com/@CMPLubumbashi",
    youtubeChannelId: "UC3r6j8724Fn1V2vpvVwnUdA",
    facebook: "https://www.facebook.com/CMPLubumbashi",
    instagram: "https://www.instagram.com/cmplubumbashi",
    x: "https://x.com/cmplubumbashi",
    tiktok: "",
    whatsappChannel: "https://whatsapp.com/channel/0029VaChOC43WHTgxDDnhm1c",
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
    { title: { fr: "Le livre du Pasteur Henri-Fabrice Bukasa", en: "Pastor Henri-Fabrice Bukasa's book" }, author: "Pasteur Henri-Fabrice Bukasa", desc: { fr: "Titre, résumé et lien de commande à compléter dans js/church.js.", en: "Title, summary and order link to be added in js/church.js." }, link: "" }
  ],
  /* Pensée du jour rédigée par les pasteurs : clé = "MM-JJ" */
  thoughts: {},

  /* LE CÉNACLE — Département des Amis de la Bible.
     (Les numéros de téléphone ne sont volontairement pas publiés.) */
  cenacle: {
    title: { fr: "Le Cénacle", en: "The Cenacle" },
    sub: { fr: "Département des Amis de la Bible", en: "Friends of the Bible department" },
    intro: {
      fr: "Le Cénacle rassemble les Amis de la Bible du CMP Lubumbashi : des frères et sœurs qui lisent ensemble toute l'Écriture, jour après jour, la méditent et la partagent. Le Cénacle a conçu le guide de lecture 2027 que vous suivez dans Philapp.",
      en: "The Cenacle gathers CMP Lubumbashi's Friends of the Bible: brothers and sisters who read the whole of Scripture together, day after day, meditate on it and share it. The Cenacle designed the 2027 reading guide you follow in Philapp."
    },
    how: [
      { t: { fr: "Lire chaque jour", en: "Read every day" }, d: { fr: "Chacun suit le passage du jour du guide 2027, seul ou en famille.", en: "Everyone follows the day's passage from the 2027 guide, alone or with family." } },
      { t: { fr: "Méditer avec LAMPE", en: "Meditate with LAMPE" }, d: { fr: "Lire, Aimer, Méditer, Pratiquer, Étudier : cinq étapes simples pour laisser la Parole agir.", en: "Read, Love, Meditate, Practise, Study: five simple steps to let the Word work." } },
      { t: { fr: "Noter ses pensées", en: "Write your thoughts" }, d: { fr: "Après la lecture, écrivez « Mes pensées du jour » et ce que vous voulez apporter « Pour le Cénacle ».", en: "After reading, write “My thoughts of the day” and what you want to bring “For the Cenacle”." } },
      { t: { fr: "Partager en groupe", en: "Share as a group" }, d: { fr: "Lors des rencontres du Cénacle, chacun partage ce qu'il a reçu ; on prie et on avance ensemble.", en: "At Cenacle meetings everyone shares what they received; we pray and move forward together." } }
    ],
    team: [
      { name: "Félicité KAJ KABELENGA", role: { fr: "Responsable du département", en: "Head of department" }, lead: true },
      { name: "Gloire-Costa KADIMA KONDOKO", role: { fr: "Responsable adjoint", en: "Deputy head" }, lead: true },
      { name: "Pasteur Henri-Fabrice BUKASA", role: { fr: "Pasteur", en: "Pastor" } }
    ],
    members: ["Dieudonné LUKAKO", "Jacques MUTOMBO MBENDELA", "Lisa SULA", "Naomie KOKOPA", "Naomie MBINZ", "Philip NAWEJ KAYOMB", "Elvine ILUNGA", "Hurianne KAJ NAWEJ", "Olivier MBALA", "Grâce ZAÏNA"]
  },

  /* Albums photo hébergés dans l'application (en plus des albums automatiques) */
  albums: [
    { id: "femmes-2026-12", title: "Département des Femmes", date: "2026-12-09", source: "facebook", link: "https://www.facebook.com/CMPLubumbashi/photos",
      photos: Array.from({ length: 41 }, (_, i) => { const n = String(i + 1).padStart(2, "0"); return { src: `media/femmes-2026/p${n}.jpg`, thumb: `media/femmes-2026/t/p${n}.jpg` }; }) },
    ...[
      ["ecodim-2026", "ECODIM'S DAY 2026", "2026-01-04", "901206452265268"],
      ["ecodim-2025", "ECODIM'S DAY 2025", "2025-01-05", "622131346839448"],
      ["bapteme", "Baptême d'août 2024", "2024-08-18", "531144132604837"],
      ["culte-unique", "Culte unique du 25 août 2024", "2024-08-25", "531447772574473"],
      ["priere-mai", "Semaine de prière de mai 2024", "2024-05-10", "465976395788278"],
      ["seminaire-avril", "Séminaire biblique d'avril 2024", "2024-04-09", "447500900969161"],
      ["exode-2022", "Exode Célébration 2022", "2022-09-07", "2964870757139814"],
      ["aksanti-2019", "Aksanti Mungu 2019", "2019-12-15", "2225780861048811"]
    ].map(([dir, title, date, set]) => ({ id: dir, title, date, source: "facebook", link: `https://www.facebook.com/media/set/?set=a.${set}`,
      photos: Array.from({ length: 18 }, (_, i) => { const n = String(i + 1).padStart(2, "0"); return { src: `media/${dir}/p${n}.jpg`, thumb: `media/${dir}/t/p${n}.jpg` }; }) }))
  ]
};
