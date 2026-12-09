/* ─────────────────────────────────────────────────────────────
   CONNEXION (Google / numéro de téléphone) — Firebase Authentication
   1. Créer un projet gratuit sur https://console.firebase.google.com
   2. Authentication > Méthode de connexion : activer Google et Téléphone
   3. Authentication > Paramètres > Domaines autorisés : ajouter akilitech-akl.github.io
   4. Paramètres du projet > Vos applications > Web : copier la configuration ici
   Tant que firebase vaut null, l'application fonctionne sans connexion.
   ───────────────────────────────────────────────────────────── */
window.PHILAPP_CONFIG = {
  firebase: null,
  // firebase: { apiKey: "…", authDomain: "….firebaseapp.com", projectId: "…", appId: "…" },
  requireLogin: true   // si Firebase est configuré : vidéos, podcast et photos réservés aux membres connectés
};
