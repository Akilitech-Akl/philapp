/* Tableau de bord : thème clair / sombre (appliqué avant l'affichage pour éviter un flash) */
(function () {
  var t; try { t = localStorage.getItem("philapp:admin-theme"); } catch (e) {}
  if (t !== "light" && t !== "dark") t = window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  document.documentElement.setAttribute("data-theme", t);
})();
