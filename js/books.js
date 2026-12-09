/* Canon biblique — 66 livres. [fr, en, abréviation FR, abréviation EN, chapitres] */
window.BOOKS = [
  ["Genèse","Genesis","Gn","Gen",50],["Exode","Exodus","Ex","Exod",40],["Lévitique","Leviticus","Lv","Lev",27],
  ["Nombres","Numbers","Nb","Num",36],["Deutéronome","Deuteronomy","Dt","Deut",34],["Josué","Joshua","Jos","Josh",24],
  ["Juges","Judges","Jg","Judg",21],["Ruth","Ruth","Rt","Ruth",4],["1 Samuel","1 Samuel","1 S","1 Sam",31],
  ["2 Samuel","2 Samuel","2 S","2 Sam",24],["1 Rois","1 Kings","1 R","1 Kgs",22],["2 Rois","2 Kings","2 R","2 Kgs",25],
  ["1 Chroniques","1 Chronicles","1 Ch","1 Chr",29],["2 Chroniques","2 Chronicles","2 Ch","2 Chr",36],["Esdras","Ezra","Esd","Ezra",10],
  ["Néhémie","Nehemiah","Né","Neh",13],["Esther","Esther","Est","Esth",10],["Job","Job","Jb","Job",42],
  ["Psaumes","Psalms","Ps","Ps",150],["Proverbes","Proverbs","Pr","Prov",31],["Ecclésiaste","Ecclesiastes","Ec","Eccl",12],
  ["Cantique des Cantiques","Song of Songs","Ct","Song",8],["Ésaïe","Isaiah","És","Isa",66],["Jérémie","Jeremiah","Jr","Jer",52],
  ["Lamentations","Lamentations","Lm","Lam",5],["Ézéchiel","Ezekiel","Éz","Ezek",48],["Daniel","Daniel","Dn","Dan",12],
  ["Osée","Hosea","Os","Hos",14],["Joël","Joel","Jl","Joel",3],["Amos","Amos","Am","Amos",9],
  ["Abdias","Obadiah","Ab","Obad",1],["Jonas","Jonah","Jon","Jonah",4],["Michée","Micah","Mi","Mic",7],
  ["Nahum","Nahum","Na","Nah",3],["Habacuc","Habakkuk","Ha","Hab",3],["Sophonie","Zephaniah","So","Zeph",3],
  ["Aggée","Haggai","Ag","Hag",2],["Zacharie","Zechariah","Za","Zech",14],["Malachie","Malachi","Ml","Mal",4],
  ["Matthieu","Matthew","Mt","Matt",28],["Marc","Mark","Mc","Mark",16],["Luc","Luke","Lc","Luke",24],
  ["Jean","John","Jn","John",21],["Actes","Acts","Ac","Acts",28],["Romains","Romans","Rm","Rom",16],
  ["1 Corinthiens","1 Corinthians","1 Co","1 Cor",16],["2 Corinthiens","2 Corinthians","2 Co","2 Cor",13],["Galates","Galatians","Ga","Gal",6],
  ["Éphésiens","Ephesians","Ép","Eph",6],["Philippiens","Philippians","Ph","Phil",4],["Colossiens","Colossians","Col","Col",4],
  ["1 Thessaloniciens","1 Thessalonians","1 Th","1 Thess",5],["2 Thessaloniciens","2 Thessalonians","2 Th","2 Thess",3],["1 Timothée","1 Timothy","1 Tm","1 Tim",6],
  ["2 Timothée","2 Timothy","2 Tm","2 Tim",4],["Tite","Titus","Tt","Titus",3],["Philémon","Philemon","Phm","Phlm",1],
  ["Hébreux","Hebrews","Hé","Heb",13],["Jacques","James","Jc","Jas",5],["1 Pierre","1 Peter","1 P","1 Pet",5],
  ["2 Pierre","2 Peter","2 P","2 Pet",3],["1 Jean","1 John","1 Jn","1 John",5],["2 Jean","2 John","2 Jn","2 John",1],
  ["3 Jean","3 John","3 Jn","3 John",1],["Jude","Jude","Jud","Jude",1],["Apocalypse","Revelation","Ap","Rev",22]
];

/* Résolution d'un nom de livre (FR ou EN, avec ou sans accents) -> numéro 1..66 */
(function () {
  const norm = s => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
  const idx = {};
  BOOKS.forEach((b, i) => { [b[0], b[1], b[2], b[3]].forEach(n => idx[norm(n)] = i + 1); });
  Object.assign(idx, {
    [norm("Actes des Apôtres")]: 44, [norm("Cantique")]: 22, [norm("Psaume")]: 19,
    [norm("Esaie")]: 23, [norm("Song of Solomon")]: 22, [norm("Psalm")]: 19
  });
  window.bookId = name => idx[norm(name)] || 0;
  /* "Genèse 1:1" / "Romains 8:38-39" / "Lamentations 3:22-23" -> {b,c,v1,v2} */
  window.parseRef = ref => {
    const m = String(ref).trim().match(/^(.+?)\s+(\d+)(?::(\d+)(?:\s*[-–]\s*(\d+))?)?(?:\s*\(.*\))?$/);
    if (!m) return null;
    const b = bookId(m[1]); if (!b) return null;
    return { b, c: +m[2], v1: m[3] ? +m[3] : 0, v2: m[4] ? +m[4] : (m[3] ? +m[3] : 0) };
  };
})();
