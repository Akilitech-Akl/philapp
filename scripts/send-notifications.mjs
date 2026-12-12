/* Robot Philapp (toutes les 5 minutes, action GitHub « notify ») :
   1. envoie les notifications du tableau de bord (à tous, ou à une personne : toUid / toEmail / toRole) ;
   2. rappelle les rendez-vous confirmés 2 heures avant (« Shalom Frère … arrivez 20 minutes avant ») ;
   3. une fois par jour, mesure l'espace utilisé dans Firestore (offre gratuite : 1 Go) et prévient le
      super administrateur au-delà de 80 %.
   Clé : secret GitHub FIREBASE_SERVICE_ACCOUNT (contenu du fichier JSON du compte de service). */
import { createSign } from "node:crypto";

const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
if (!raw || !raw.trim().startsWith("{")) { console.log("FIREBASE_SERVICE_ACCOUNT absent : rien à faire."); process.exit(0); }
const sa = JSON.parse(raw);
const PID = sa.project_id;
const ROOT = `projects/${PID}/databases/(default)/documents`;
const FS = `https://firestore.googleapis.com/v1/${ROOT}`;
const FREE_BYTES = 1024 ** 3;

const b64u = s => Buffer.from(s).toString("base64").replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
async function accessToken() {
  const now = Math.floor(Date.now() / 1000);
  const head = b64u(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const body = b64u(JSON.stringify({ iss: sa.client_email, scope: "https://www.googleapis.com/auth/datastore https://www.googleapis.com/auth/firebase.messaging", aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 }));
  const sig = createSign("RSA-SHA256").update(`${head}.${body}`).sign(sa.private_key).toString("base64").replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
  const r = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: `grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=${head}.${body}.${sig}` });
  const j = await r.json();
  if (!j.access_token) throw new Error("Jeton refusé : " + JSON.stringify(j));
  return j.access_token;
}
const H = { Authorization: `Bearer ${await accessToken()}`, "Content-Type": "application/json" };
const str = v => v == null ? "" : v.stringValue ?? String(v.integerValue ?? v.doubleValue ?? v.booleanValue ?? v.timestampValue ?? "");
const eq = (field, value) => ({ fieldFilter: { field: { fieldPath: field }, op: "EQUAL", value: typeof value === "boolean" ? { booleanValue: value } : { stringValue: value } } });
async function query(collectionId, filters, limit = 200) {
  const where = filters.length === 1 ? filters[0] : { compositeFilter: { op: "AND", filters } };
  const r = await fetch(`${FS}:runQuery`, { method: "POST", headers: H, body: JSON.stringify({ structuredQuery: { from: [{ collectionId }], where, limit } }) });
  const j = await r.json();
  if (!Array.isArray(j)) { console.log("Requête", collectionId, JSON.stringify(j).slice(0, 200)); return []; }
  return j.filter(x => x.document).map(x => ({ name: x.document.name, f: x.document.fields || {} }));
}
const patch = (name, fields) => fetch(`https://firestore.googleapis.com/v1/${name}?${Object.keys(fields).map(k => "updateMask.fieldPaths=" + k).join("&")}`, { method: "PATCH", headers: H, body: JSON.stringify({ fields }) });

/* Téléphones abonnés (chargés une seule fois, si besoin) */
let tokens = null;
async function allTokens() {
  if (tokens) return tokens;
  tokens = []; let page = "";
  do {
    const r = await fetch(`${FS}/tokens?pageSize=300&mask.fieldPaths=lang&mask.fieldPaths=uid${page ? "&pageToken=" + page : ""}`, { headers: H });
    const j = await r.json();
    (j.documents || []).forEach(d => tokens.push({ id: decodeURIComponent(d.name.split("/").pop()), name: d.name, lang: str((d.fields || {}).lang), uid: str((d.fields || {}).uid) }));
    page = j.nextPageToken || "";
  } while (page);
  return tokens;
}
async function uidsFor(t) {
  if (t.toUid) return [t.toUid];
  if (t.toEmail) return (await query("users", [eq("email", t.toEmail.toLowerCase())], 5)).map(d => d.name.split("/").pop());
  if (t.toRole) return (await query("roles", [eq("role", t.toRole)], 20)).map(d => d.name.split("/").pop());
  return null; // tout le monde
}
const dead = new Set();
async function send(data, uids) {
  const list = (await allTokens()).filter(t => !dead.has(t.id) && (!uids || (t.uid && uids.includes(t.uid))));
  let ok = 0;
  for (let i = 0; i < list.length; i += 25) {
    await Promise.all(list.slice(i, i + 25).map(async t => {
      const r = await fetch(`https://fcm.googleapis.com/v1/projects/${PID}/messages:send`, { method: "POST", headers: H, body: JSON.stringify({ message: { token: t.id, data, webpush: { headers: { Urgency: "high", TTL: "172800" } } } }) });
      if (r.ok) { ok++; return; }
      const e = await r.text();
      if (r.status === 404 || /UNREGISTERED|registration-token-not-registered|INVALID_ARGUMENT/.test(e)) dead.add(t.id);
      else console.log("Échec", r.status, e.slice(0, 160));
    }));
  }
  return ok;
}

/* 1. Notifications en attente */
const pending = await query("outbox", [eq("sent", false)], 20);
for (const m of pending) {
  const data = { title: str(m.f.title), body: str(m.f.body), url: str(m.f.url) || "#/", image: str(m.f.image), tag: str(m.f.ref) || m.name.split("/").pop() };
  const uids = await uidsFor({ toUid: str(m.f.toUid), toEmail: str(m.f.toEmail), toRole: str(m.f.toRole) });
  const ok = uids && !uids.length ? 0 : await send(data, uids);
  await patch(m.name, { sent: { booleanValue: true }, count: { integerValue: String(ok) }, sentAt: { timestampValue: new Date().toISOString() } });
  console.log(`« ${data.title} » envoyée à ${ok} téléphone(s)${uids ? " (personnelle)" : ""}.`);
}

/* 2. Rappels de rendez-vous : 2 heures avant (heure de Lubumbashi, UTC+2) */
const lshi = new Date(Date.now() + 2 * 3600e3);
const today = lshi.toISOString().slice(0, 10);
for (const a of await query("appointments", [eq("status", "confirmed"), eq("day", today)], 100)) {
  if (a.f.reminded && a.f.reminded.booleanValue) continue;
  const time = str(a.f.time); if (!/^\d{1,2}:\d{2}$/.test(time)) continue;
  const at = Date.parse(`${today}T${time.padStart(5, "0")}:00+02:00`); const left = at - Date.now();
  if (left <= 0 || left > 2 * 3600e3 + 5 * 60e3) continue;
  const civ = str(a.f.civ) === "soeur" ? "Sœur" : "Frère"; const first = str(a.f.name).split(" ")[0];
  const who = str(a.f.kind) === "cenacle" ? "le Cénacle" : str(a.f.pastorName);
  const data = { title: `Shalom ${civ} ${first} 🙏`, body: `Votre rendez-vous avec ${who} est aujourd'hui à ${time.replace(":", "h")}. Merci d'arriver 20 minutes avant pour être reçu à temps.`, url: str(a.f.kind) === "cenacle" ? "#/cenacle" : "#/church", image: "", tag: "rdv-" + a.name.split("/").pop() };
  const uids = await uidsFor({ toUid: str(a.f.uid), toEmail: str(a.f.email) });
  const ok = uids && uids.length ? await send(data, uids) : 0;
  await patch(a.name, { reminded: { booleanValue: true } });
  console.log(`Rappel de rendez-vous envoyé (${ok} téléphone(s)).`);
}

/* 3. Mesure quotidienne de l'espace utilisé */
const u = await (await fetch(`${FS}/config/usage`, { headers: H })).json();
const uf = u.fields || {};
const lastAt = Date.parse(str(uf.at)) || 0;
if (Date.now() - lastAt > 20 * 3600e3) {
  let bytes = 0, docs = 0;
  for (const c of ["users", "content", "appointments", "questions", "tokens", "outbox", "roles", "config"]) {
    let page = "";
    do {
      const r = await fetch(`${FS}/${c}?pageSize=300${page ? "&pageToken=" + page : ""}`, { headers: H });
      const j = await r.json();
      (j.documents || []).forEach(d => { docs++; bytes += d.name.length + 32 + JSON.stringify(d.fields || {}).length; });
      page = j.nextPageToken || "";
    } while (page);
  }
  bytes = Math.round(bytes * 1.3); // index et métadonnées
  const pct = bytes / FREE_BYTES * 100;
  const fields = { pct: { doubleValue: Math.round(pct * 10) / 10 }, mb: { doubleValue: Math.round(bytes / 1048576 * 10) / 10 }, docs: { integerValue: String(docs) }, at: { timestampValue: new Date().toISOString() } };
  const lastAlert = Date.parse(str(uf.alertAt)) || 0;
  if (pct >= 80 && Date.now() - lastAlert > 7 * 864e5) {
    const sent = await send({ title: "⚠️ Base Philapp presque pleine", body: `${Math.round(pct)} % de l'espace gratuit Firebase est utilisé. Faites une sauvegarde Google Drive et passez à l'offre Blaze.`, url: "#/settings", image: "", tag: "usage" }, await uidsFor({ toRole: "super" }));
    fields.alertAt = { timestampValue: new Date().toISOString() };
    console.log(`Alerte d'espace envoyée (${sent} téléphone(s)).`);
  } else if (uf.alertAt) fields.alertAt = uf.alertAt;
  await fetch(`${FS}/config/usage`, { method: "PATCH", headers: H, body: JSON.stringify({ fields }) });
  console.log(`Espace utilisé : ${(bytes / 1048576).toFixed(2)} Mo (${pct.toFixed(2)} %), ${docs} fiches.`);
}

/* 4. Nettoyage des téléphones désinstallés */
for (const id of dead) { const t = tokens.find(x => x.id === id); if (t) await fetch(`https://firestore.googleapis.com/v1/${t.name}`, { method: "DELETE", headers: H }); }
if (dead.size) console.log(`${dead.size} abonnement(s) expiré(s) supprimé(s).`);
if (!pending.length) console.log("Aucune notification en attente.");
