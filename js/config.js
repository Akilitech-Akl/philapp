/* ─────────────────────────────────────────────────────────────
   FIREBASE — comptes, tableau de bord, contenus et notifications
   Voir firebase/LISEZ-MOI.md pour la mise en place.
   Tant que firebase vaut null, l'application fonctionne sans connexion
   et le tableau de bord (/admin) affiche un mode démonstration.
   La configuration web Firebase n'est pas secrète : elle peut être publiée.
   ───────────────────────────────────────────────────────────── */
self.PHILAPP_CONFIG = {
  firebase: { apiKey: "AIzaSyBOV6flvNw71Cgxh4uz5x6P1NIEGStHZw8", authDomain: "philapp-cmp.firebaseapp.com", projectId: "philapp-cmp", storageBucket: "philapp-cmp.firebasestorage.app", messagingSenderId: "720590269486", appId: "1:720590269486:web:e99569e05aeee8c7f843bf" },
  // firebase: { apiKey: "…", authDomain: "….firebaseapp.com", projectId: "…", storageBucket: "….firebasestorage.app", messagingSenderId: "…", appId: "…" },
  vapidKey: "BN1pLA56_OD9VlbQwHDX8DgiwdKDt2Wa3d8uudJ7ei-_WlD86wDxr0oqFanzPSn5Y0Ght51otpUlbr65GMC7fYs",       // Paramètres du projet > Cloud Messaging > Certificats Web Push
  requireLogin: false   // true : vidéos, podcast et photos réservés aux membres connectés
};
