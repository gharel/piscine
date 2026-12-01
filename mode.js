// Mode d'affichage (simple ou avancé) posé avant le rendu, pour éviter un saut de mise en page
try { document.documentElement.dataset.mode = localStorage.getItem('calculateur-piscine-mode') === 'avance' ? 'avance' : 'simple'; }
catch (e) { document.documentElement.dataset.mode = 'simple'; }
// Thème commun aux outils de gharel.github.io : choix explicite posé avant l'affichage
try {
  var themeChoisi = JSON.parse(localStorage.getItem('skazy-outils:theme'));
  if (themeChoisi === 'light' || themeChoisi === 'dark') document.documentElement.dataset.theme = themeChoisi;
} catch (e) { /* pas de choix : thème du système */ }
