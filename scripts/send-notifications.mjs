/* Envoie les notifications programmées depuis le tableau de bord Philapp.
   Lit Firestore « outbox » (sent == false), envoie à chaque téléphone de « tokens »
   via Firebase Cloud Messaging (API HTTP v1), puis marque le message comme envoyé.
   Clé : secret GitHub FIREBASE_SERVICE_ACCOUNT (contenu du fichier JSON du compte de service). */
import { createSign } from "node:crypto";

const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
if (!raw || !raw.trim().startsWith("{")) { console.log("FIREBASE_SERVICE_ACCOUNT absent : rien à faire."); process.exit(0); }
const sa = JSON.parse(raw);
const PID = sa.project_id;
const FS = `https://firestore.googleapis.com/v1/projects/${PID}/databases/(default)/documents`;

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
const tok = await accessToken();
const H = { Authorization: `Bearer ${tok}`, "Content-Type": "application/json" };
const str = v => v == null ? "" : v.stringValue ?? String(v.integerValue ?? v.booleanValue ?? v.timestampValue ?? "");

/* 1. Messages en attente */
const q = await fetch(`${FS}:runQuery`, { method: "POST", headers: H, body: JSON.stringify({ structuredQuery: { from: [{ collectionId: "outbox" }], where: { fieldFilter: { field: { fieldPath: "sent" }, op: "EQUAL", value: { booleanValue: false } } }, limit: 20 } }) });
const pending = (await q.json()).filter(x => x.document).map(x => ({ name: x.document.name, f: x.document.fields || {} }));
if (!pending.length) { console.log("Aucune notification en attente."); process.exit(0); }

/* 2. Téléphones abonnés */
const tokens = [];
let page = "";
do {
  const r = await fetch(`${FS}/tokens?pageSize=300&mask.fieldPaths=lang${page ? "&pageToken=" + page : ""}`, { headers: H });
  const j = await r.json();
  (j.documents || []).forEach(d => tokens.push({ id: decodeURIComponent(d.name.split("/").pop()), name: d.name, lang: str((d.fields || {}).lang) }));
  page = j.nextPageToken || "";
} while (page);
console.log(`${pending.length} message(s), ${tokens.length} téléphone(s).`);

/* 3. Envoi */
const dead = new Set();
for (const m of pending) {
  const data = { title: str(m.f.title), body: str(m.f.body), url: str(m.f.url) || "#/", image: str(m.f.image), tag: str(m.f.ref) || m.name.split("/").pop() };
  let ok = 0;
  for (let i = 0; i < tokens.length; i += 25) {
    await Promise.all(tokens.slice(i, i + 25).filter(t => !dead.has(t.id)).map(async t => {
      const r = await fetch(`https://fcm.googleapis.com/v1/projects/${PID}/messages:send`, { method: "POST", headers: H, body: JSON.stringify({ message: { token: t.id, data, webpush: { headers: { Urgency: "high", TTL: "172800" } } } }) });
      if (r.ok) { ok++; return; }
      const e = await r.text();
      if (r.status === 404 || /UNREGISTERED|registration-token-not-registered|INVALID_ARGUMENT/.test(e)) dead.add(t.id);
      else console.log("Échec", r.status, e.slice(0, 160));
    }));
  }
  await fetch(`https://firestore.googleapis.com/v1/${m.name}?updateMask.fieldPaths=sent&updateMask.fieldPaths=count&updateMask.fieldPaths=sentAt`, {
    method: "PATCH", headers: H, body: JSON.stringify({ fields: { sent: { booleanValue: true }, count: { integerValue: String(ok) }, sentAt: { timestampValue: new Date().toISOString() } } })
  });
  console.log(`« ${data.title} » envoyée à ${ok} téléphone(s).`);
}
/* 4. Nettoyage des téléphones désinstallés */
for (const id of dead) { const t = tokens.find(x => x.id === id); if (t) await fetch(`https://firestore.googleapis.com/v1/${t.name}`, { method: "DELETE", headers: H }); }
if (dead.size) console.log(`${dead.size} abonnement(s) expiré(s) supprimé(s).`);
