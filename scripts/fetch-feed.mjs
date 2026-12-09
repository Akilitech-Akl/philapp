/* Récupère automatiquement les dernières vidéos YouTube (et, si un jeton est
   configuré, les albums photo Facebook) puis écrit data/feed.json.
   Lancé toutes les 30 minutes par GitHub Actions : rien à faire à la main. */
import { readFile, writeFile, mkdir } from "node:fs/promises";

const OUT = "data/feed.json";
const CHANNELS = [
  { id: "UC3r6j8724Fn1V2vpvVwnUdA", source: "lubumbashi" },
  { id: "UCBIVcaYtQHKDbfvD2sh-AJw", source: "kinshasa" },
  { id: "UCLp18bcg9ZMQWXaaqtqJn_A", source: "tothy" }
];

const decode = s => s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
const pick = (xml, tag) => { const m = xml.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`)); return m ? decode(m[1].trim()) : ""; };

function classify(title) {
  const t = title.toLowerCase();
  if (/d[ée]claration/.test(t)) return "declaration";
  if (/rejoignez|invitation|programme|ce dimanche|ce mercredi|ce vendredi|annonce/.test(t)) return "announce";
  if (/veill|pri[eè]re|intercession|je[uû]ne/.test(t)) return "prayer";
  if (/t[ée]moignage/.test(t)) return "testimony";
  if (/parcours|histoire de|mon chemin/.test(t)) return "journey";
  if (/leadership|leader/.test(t)) return "leadership";
  if (/d[ée]veloppement|croissance personnelle|finances|famille|couple|jeunesse/.test(t)) return "growth";
  if (/culte|aksanti|adoration|louange|c[ée]l[ée]bration|sainte c[eè]ne|bapt[eê]me|conf[ée]rence|convention/.test(t)) return "worship";
  return "teaching";
}
function speakerOf(title) {
  const parts = title.split("|").map(s => s.trim());
  return parts.find(p => /^(pasteur|pasteure|pst|fr[eè]re|s[oœ]eur|ap[oô]tre|proph[eè]te|r[ée]v[ée]rend|docteur|dr)\b/i.test(p)) || "";
}
function cleanTitle(title) {
  return title.split("|").map(s => s.trim()).filter(p => p && p !== speakerOf(title)).join(" · ");
}
const eventName = title => title.split("|")[0].trim().replace(/\s+\d{4}$/, m => m);

async function youtube(ch) {
  const urls = [`https://www.youtube.com/feeds/videos.xml?channel_id=${ch.id}`, `https://www.youtube.com/feeds/videos.xml?playlist_id=UU${ch.id.slice(2)}`];
  let xml = "";
  for (let i = 0; i < 6 && !xml.includes("<entry>"); i++) {
    try {
      const r = await fetch(urls[i % 2], { headers: { "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36", "accept-language": "fr-FR,fr;q=0.9" } });
      if (r.ok) xml = await r.text(); else console.warn(`YouTube ${ch.id} : ${r.status}`);
    } catch (e) { console.warn(e.message); }
    if (!xml.includes("<entry>")) await new Promise(res => setTimeout(res, 3000));
  }
  if (!xml.includes("<entry>")) throw new Error(`YouTube ${ch.id} : aucune réponse`);
  return xml.split("<entry>").slice(1).map(e => {
    const title = pick(e, "title");
    return {
      yt: pick(e, "yt:videoId"), title: cleanTitle(title), raw: title, speaker: speakerOf(title),
      cat: classify(title), date: pick(e, "published"), source: ch.source,
      desc: pick(e, "media:description").slice(0, 600)
    };
  });
}

async function facebook() {
  const { FB_PAGE_ID: page, FB_TOKEN: token } = process.env;
  if (!page || !token) return null;
  const u = `https://graph.facebook.com/v19.0/${page}/albums?fields=name,created_time,link,photos.limit(40){images,link,created_time}&limit=20&access_token=${token}`;
  const r = await fetch(u);
  if (!r.ok) { console.warn("Facebook :", r.status, await r.text()); return null; }
  const j = await r.json();
  return (j.data || []).filter(a => a.photos && a.photos.data && a.photos.data.length).map(a => ({
    id: "fb-" + a.id, title: a.name, date: a.created_time, link: a.link, source: "facebook",
    photos: a.photos.data.map(p => ({ src: (p.images.find(i => i.width <= 1280) || p.images[0]).source, link: p.link }))
  }));
}

let old = { videos: [], albums: [] };
try { old = JSON.parse(await readFile(OUT, "utf8")); } catch (e) {}

const fresh = [];
for (const ch of CHANNELS) { try { fresh.push(...await youtube(ch)); } catch (e) { console.warn(e.message); } }
const byId = new Map();
for (const v of [...fresh, ...(old.videos || [])]) if (v.yt && !byId.has(v.yt)) byId.set(v.yt, v);
const videos = [...byId.values()].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 300);

/* Retour en images : chaque culte ou événement devient un album
   (vignettes YouTube haute définition, ou albums Facebook si configuré). */
const groups = new Map();
for (const v of videos.filter(v => v.source === "lubumbashi" && (v.cat === "worship" || v.cat === "announce"))) {
  const name = eventName(v.raw || v.title);
  const g = groups.get(name) || { id: "yt-" + name.toLowerCase().replace(/[^a-z0-9]+/g, "-"), title: name, date: v.date, source: "youtube", photos: [] };
  g.photos.push({ src: `https://i.ytimg.com/vi/${v.yt}/maxresdefault.jpg`, fallback: `https://i.ytimg.com/vi/${v.yt}/hqdefault.jpg`, yt: v.yt });
  if (v.date > g.date) g.date = v.date;
  groups.set(name, g);
}
const fb = await facebook();
const albums = [...(fb || []), ...groups.values()].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 60);

const announce = videos.filter(v => v.cat === "announce" && v.source === "lubumbashi").slice(0, 5)
  .map(v => ({ title: v.title, date: v.date, yt: v.yt }));

const out = { updated: new Date().toISOString(), videos, albums, announce };
const same = JSON.stringify({ ...old, updated: 0 }) === JSON.stringify({ ...out, updated: 0 });
await mkdir("data", { recursive: true });
if (!videos.length) { console.warn("Aucune vidéo récupérée : feed.json inchangé."); process.exit(0); }
if (!same) { await writeFile(OUT, JSON.stringify(out, null, 1)); console.log(`feed.json : ${videos.length} vidéos, ${albums.length} albums`); }
else console.log("Rien de nouveau.");
