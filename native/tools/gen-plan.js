// Génère app/src/main/assets/plan.json à partir du guide de lecture du site (js/plan.js, js/books.js).
// Pour chaque jour : liste des chapitres à lire [livre, chapitre] ; les jours de rattrapage
// reçoivent le chapitre du verset du jour (même logique que verseOfDay() dans js/core.js).
const fs = require("fs"), path = require("path"), vm = require("vm");
const root = path.resolve(__dirname, "../..");
const ctx = {}; ctx.window = ctx;
vm.createContext(ctx);
for (const f of ["js/books.js", "js/plan.js"]) vm.runInContext(fs.readFileSync(path.join(root, f), "utf8"), ctx);
const BOOKS = ctx.window.BOOKS, GUIDE = ctx.window.GUIDE;
if (!BOOKS || !GUIDE) throw new Error("BOOKS / GUIDE introuvables");

const norm = s => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
const names = [];
BOOKS.forEach((b, i) => [b[0], b[1], b[2], b[3]].forEach(n => names.push([norm(n), i + 1])));
names.sort((a, b) => b[0].length - a[0].length);
function parseRef(ref) {
  const s = norm(ref);
  for (const [n, b] of names) if (s.startsWith(n + " ")) { const c = parseInt(s.slice(n.length + 1), 10); if (c) return [b, c]; }
  return null;
}
const entry = (plan, m, d) => (GUIDE[plan][m] || [])[d - 1] || null;
function verseOfDay(m, d) {
  const e = entry("fr", m, d);
  if (e && e.v) return e.v;
  for (let k = d - 1; k > 0; k--) { const p = entry("fr", m, k); if (p && p.p) { const c = GUIDE.cards.fr[p.p[0][0]]; if (c && c.keyRef) return c.keyRef; } }
  return "Apocalypse 3:8";
}
const out = { books: BOOKS.map(b => [b[0], b[1]]) };
let warn = 0;
for (const plan of ["fr", "en"]) {
  out[plan] = GUIDE[plan].map((month, m) => month.map((e, i) => {
    const d = i + 1, v = verseOfDay(m, d);
    let ch = e && e.p ? e.p.flatMap(([b, chs]) => chs.map(c => [b, c])) : [];
    const day = { v };
    if (!ch.length) { const r = parseRef(v); if (r) { ch = [r]; day.r = 1; } else warn++; }
    day.c = ch;
    return day;
  }));
}
const dest = path.join(__dirname, "../app/src/main/assets/plan.json");
fs.mkdirSync(path.dirname(dest), { recursive: true });
fs.writeFileSync(dest, JSON.stringify(out));
console.log("plan.json :", fs.statSync(dest).size, "octets ; jours sans chapitre :", warn);
