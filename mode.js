// Mode d'affichage (simple ou avancé) posé avant le rendu, pour éviter un saut de mise en page
try { document.documentElement.dataset.mode = localStorage.getItem('calculateur-piscine-mode') === 'avance' ? 'avance' : 'simple'; }
catch (e) { document.documentElement.dataset.mode = 'simple'; }
