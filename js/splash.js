/* Philapp — démarrage : verset d'accueil en anglais si besoin, et protection contre l'affichage dans un cadre piégé */
(function () {
  if (window.top !== window.self) { try { window.top.location = window.location.href; } catch (e) { document.documentElement.style.display = "none"; } }
  try {
    if ((JSON.parse(localStorage.getItem("philapp:v1")) || {}).lang === "en") {
      const v = document.getElementById("splash-verse");
      if (v) v.innerHTML = "“Until I get there, focus on reading the Scriptures to the church, encouraging the believers, and teaching them.”<cite>1 TIMOTHY 4:13 (NLT)</cite>";
    }
  } catch (e) {}
})();
