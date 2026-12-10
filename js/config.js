/* ─────────────────────────────────────────────────────────────
   FIREBASE — comptes, tableau de bord, contenus et notifications
   Voir firebase/LISEZ-MOI.md pour la mise en place.
   Tant que firebase vaut null, l'application fonctionne sans connexion
   et le tableau de bord (/admin) affiche un mode démonstration.
   La configuration web Firebase n'est pas secrète : elle peut être publiée.
   ───────────────────────────────────────────────────────────── */
self.PHILAPP_CONFIG = {
  firebase: null,
  // firebase: { apiKey: "…", authDomain: "….firebaseapp.com", projectId: "…", storageBucket: "….firebasestorage.app", messagingSenderId: "…", appId: "…" },
  vapidKey: null,       // Paramètres du projet > Cloud Messaging > Certificats Web Push
  requireLogin: false   // true : vidéos, podcast et photos réservés aux membres connectés
};
