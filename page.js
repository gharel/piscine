(function () {
  'use strict';

  var CLE = 'calculateur-piscine-v1';
  var CLE_JOURNAL = 'calculateur-piscine-journal';
  var CLE_FAITS = 'calculateur-piscine-faits';
  // Le volume n'a pas de valeur par défaut : des doses calculées pour un bassin que l'on n'a pas saisi
  // seraient fausses sans prévenir. Une fois saisi, il est gardé d'une visite à l'autre (data-save).
  var DEFAUTS = {
    volume: '', temp: '',
    'vol-forme': 'rect', 'vol-l': '', 'vol-w': '', 'vol-d': '', 'vol-s': '', 'vol-pmin': '', 'vol-pmax': '',
    ph: '', 'ph-cible': '7,2', 'ph-produit': 'bisulfate', 'ph-pct': '93',
    cl: '', 'cl-total': '', 'cl-prod': '20', 'cl-heures': '8', 'cl-produit': 'hypo', 'cl-pct': '65',
    sel: '', stab: '',
    phos: '', 'phos-ml': '75', 'phos-m3': '10', 'phos-ppb': '500',
    tac: '', th: '',
    'ent-sel': '2', 'ent-mois': '3', 'ent-ph': '0,2'
  };
  // Mesures du jour : effacées par « Effacer les mesures » (le volume et les réglages restent)
  var MESURES = ['ph', 'cl', 'cl-total', 'sel', 'stab', 'phos', 'tac', 'th', 'temp'];
  // Paramètres à unité au choix : valeur visée conseillée et exemple, en unité de base (voir Calc.UNITES)
  var CIBLE = { cl: 2, sel: 4, stab: 30, phos: 0, tac: 90, th: 200 };
  var EXEMPLE = { cl: 0.8, sel: 3.5, stab: 15, phos: 500, tac: 110, th: 180 };
  var UNITE_DEFAUT = { cl: 'mgl', sel: 'ppm', stab: 'mgl', phos: 'ppb', tac: 'mgl', th: 'mgl' };
  // Unités des saisies enregistrées avant l'arrivée du choix d'unité
  var UNITE_ANCIENNE = { cl: 'mgl', sel: 'gl', stab: 'mgl', phos: 'ppb', tac: 'mgl', th: 'mgl' };
  var PARAMS = Object.keys(CIBLE);
  PARAMS.forEach(function (p) {
    DEFAUTS[p + '-unite'] = UNITE_DEFAUT[p];
    DEFAUTS[p + '-cible'] = texteChamp(CIBLE[p], Calc.unite(p, UNITE_DEFAUT[p]));
  });
  var PCT_ACIDE = { bisulfate: '93', hcl: '33', h2so4: '37' };
  var PCT_CHLORE = { hypo: '65', dichlore: '56', liquide: '12,5' };
  var NOM_ACIDE = { bisulfate: 'bisulfate de sodium', hcl: 'acide chlorhydrique', h2so4: 'acide sulfurique' };
  var NOM_CHLORE = { hypo: 'hypochlorite de calcium', dichlore: 'dichlore', liquide: 'chlore liquide' };
  var PURETE_STAB = 99, PURETE_CARBONATE = 99, SAC_SEL = 25;

  var $ = function (id) { return document.getElementById(id); };
  var tous = function (s, dans) { return Array.prototype.slice.call((dans || document).querySelectorAll(s)); };

  // Listes d'unités, remplies avant de relire les saisies enregistrées
  PARAMS.forEach(function (p) {
    $(p + '-unite').innerHTML = Calc.UNITES[p].liste.map(function (u) {
      return '<option value="' + u.id + '">' + (u.nom || u.court) + '</option>';
    }).join('');
  });

  var champs = tous('[data-save]');

  // ---------- Saisie et mémoire ----------
  function lireJson(cle, defaut) {
    try { var o = JSON.parse(localStorage.getItem(cle)); return o === null ? defaut : o; } catch (e) { return defaut; }
  }
  function ecrireJson(cle, o) {
    try { localStorage.setItem(cle, JSON.stringify(o)); } catch (e) { /* stockage indisponible */ }
  }
  function lireMemoire() { return lireJson(CLE, null); }
  function ecrireMemoire() {
    var o = {};
    champs.forEach(function (el) { o[el.id] = el.value; });
    ecrireJson(CLE, o);
  }
  function remplir(valeurs) {
    champs.forEach(function (el) {
      var v = DEFAUTS[el.id];
      if (valeurs) {
        if (Object.prototype.hasOwnProperty.call(valeurs, el.id)) v = valeurs[el.id];
        else if (/-unite$/.test(el.id)) v = UNITE_ANCIENNE[el.id.replace(/-unite$/, '')];
      }
      el.value = v === undefined ? '' : v;
      if (el.tagName === 'SELECT' && el.selectedIndex < 0) el.value = DEFAUTS[el.id];
    });
  }
  function nombre(id) {
    var t = String($(id).value).replace(/\s/g, '').replace(',', '.');
    if (t === '') return NaN;
    var n = Number(t);
    return isFinite(n) ? n : NaN;
  }

  // ---------- Bornes de saisie ----------
  // En unité de base (voir le README). Une valeur négative est refusée ; hors de la plage, elle est
  // jugée improbable (erreur de mesure, de saisie ou d'unité) : pas de dose dans les deux cas.
  var BORNES = {
    volume: [0, 1000], temp: [0, 40], ph: [6, 9],
    cl: [0, 20], sel: [0, 15], stab: [0, 300], phos: [0, 10000], tac: [0, 500], th: [0, 1000]
  };
  // Champs soumis aux bornes : id du champ → paramètre dont il suit les bornes et l'unité
  var BORNE_DE = {
    volume: 'volume', temp: 'temp', ph: 'ph', 'ph-cible': 'ph',
    cl: 'cl', 'cl-cible': 'cl', 'cl-total': 'cl', sel: 'sel', 'sel-cible': 'sel', stab: 'stab', 'stab-cible': 'stab',
    phos: 'phos', 'phos-cible': 'phos', tac: 'tac', 'tac-cible': 'tac', th: 'th', 'th-cible': 'th'
  };
  function cleDe(id) { return id.replace(/-(\w)/g, function (m, c) { return c.toUpperCase(); }); }   // ph-cible → phCible
  // Problème d'un champ : 'texte' (pas un nombre), 'negatif', 'nul' (volume) ou 'improbable' ; null sinon
  function probleme(id, x, borne) {
    if (String($(id).value).trim() === '') return null;
    if (isNaN(x)) return 'texte';
    if (x < 0) return 'negatif';
    if (id === 'volume' && x === 0) return 'nul';
    return x < borne[0] || x > borne[1] ? 'improbable' : null;
  }

  // ---------- Formats ----------
  function nf(x, d) {
    return x.toLocaleString('fr-FR', { maximumFractionDigits: d === undefined ? 2 : d });
  }
  function masse(g) {
    if (g >= 1000) return nf(g / 1000, 2) + ' kg';
    if (g >= 10) return nf(Math.round(g), 0) + ' g';
    return nf(g, 1) + ' g';
  }
  function volumeL(L) {
    if (L >= 1) return nf(L, 2) + ' L';
    return nf(Math.round(L * 1000), 0) + ' mL';
  }
  function duree(h) {
    var min = Math.round(h * 60);
    var hh = Math.floor(min / 60), mm = min % 60;
    if (hh === 0) return mm + ' min';
    return hh + ' h' + (mm ? ' ' + String(mm).padStart(2, '0') + ' min' : '');
  }
  function majuscule(t) { return /^pH/.test(t) ? t : t.charAt(0).toUpperCase() + t.slice(1); }   // « pH » reste en minuscule
  function fin(t) { return /\.$/.test(t) ? t : t + '.'; }   // point final, sans doubler celui de « déc. »
  function de(t) { return (/^[aeiouyhéè]/i.test(t) ? 'd’' : 'de ') + t; }
  function pct(x, d) { return nf(x * 100, d === undefined ? 0 : d) + ' %'; }
  function mmol(eq) { return nf(eq * 1000, 3) + ' mmol/L'; }
  function signe(x) { return (x > 0.005 ? '+' : x < -0.005 ? '−' : '') + nf(Math.abs(x), 2); }
  function texteBrut(html) { return String(html).replace(/<[^>]+>/g, ''); }
  // Dates : « 14 h 05 » aujourd'hui, « mer. 3 déc. à 14 h 05 » sinon
  function heure(t) { var d = new Date(t); return d.getHours() + ' h ' + String(d.getMinutes()).padStart(2, '0'); }
  function memeJour(a, b) { return new Date(a).toDateString() === new Date(b).toDateString(); }
  function dateCourte(t) { return new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }); }
  function moment(t) {
    if (memeJour(t, Date.now())) return 'aujourd’hui à ' + heure(t);
    return new Date(t).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' }) + ' à ' + heure(t);
  }
  function ilYa(jours) { return jours < 1 ? 'aujourd’hui' : jours < 2 ? 'hier' : 'il y a ' + jours + ' jours'; }

  // ---------- Unités ----------
  // Les calculs se font en unité de base (chlore, stabilisant, TAC et dureté en mg/L, sel en g/L, phosphates en ppb).
  // Saisies et affichage suivent l'unité choisie pour chaque paramètre.
  function uniteDe(p) { return Calc.unite(p, $(p + '-unite').value); }
  function base(p) { return Calc.UNITES[p].base; }
  function estBase(p) { return uniteDe(p).court === base(p); }
  // Valeur en unité de base, écrite dans un champ dans l'unité u
  function texteChamp(x, u) {
    var k = Math.pow(10, u.d + 1);
    return String(Math.round(x / u.f * k) / k).replace('.', ',');
  }
  // Valeur en unité de base, affichée dans l'unité choisie
  function enU(p, x, d) {
    var u = uniteDe(p);
    return nf(x / u.f, d === undefined ? u.d + 2 : d) + ' ' + u.court;
  }
  function approx(p, x) { return enU(p, x, uniteDe(p).d); }
  function plage(p, a, b) {
    var u = uniteDe(p);
    return nf(a / u.f, u.d + 1) + ' à ' + enU(p, b, u.d + 1);
  }
  // « 3 500\ ppm ÷ 1 000 = 3,5\ g/L », ou la seule valeur si l'unité choisie est l'unité de base
  function enBase(p, x) {
    var u = uniteDe(p), b = nf(x, 3) + ' ' + base(p);
    if (estBase(p)) return b;
    var op = u.f === 1 ? '' : (u.f > 1 ? ' × ' + nf(u.f, 3) : ' ÷ ' + nf(1 / u.f, 0));
    return enU(p, x) + op + ' = ' + b;
  }
  function etAussi(p, x) { return estBase(p) ? '' : ' (' + approx(p, x) + ')'; }
  function conversion(p, mesure, cible) {
    if (estBase(p)) return [];
    return ['Conversion en ' + base(p) + ' : mesuré ' + enBase(p, mesure) +
      (isNaN(cible) ? '' : ', visé ' + enBase(p, cible)) + '.'];
  }

  // Mesure plausible dans une autre unité de la trousse (3,5 lu en ppm au lieu de g/L) : bouton qui la
  // relit dans cette unité. Plages courantes en unité de base.
  var TYPIQUE = { cl: [0.3, 10], sel: [1.5, 8], stab: [5, 150], phos: [20, 5000], tac: [40, 300], th: [50, 600] };
  function autreUnite(p) {
    var n = nombre(p), cur = uniteDe(p), l = Calc.UNITES[p].liste;
    if (!(n > 0)) return null;
    for (var i = 0; i < l.length; i++) {
      var x = n * l[i].f;
      if (l[i].f !== cur.f && x >= TYPIQUE[p][0] && x <= TYPIQUE[p][1]) return l[i];
    }
    return null;
  }
  function boutonUnite(p) {
    var u = autreUnite(p);
    if (!u) return '';
    return '<button type="button" class="ui-btn ui-btn--outline ui-btn--sm" data-unite-p="' + p + '" data-unite-id="' + u.id + '">Lire ' +
      nf(nombre(p), 3) + ' en ' + u.court + '</button>';
  }
  // Bouton qui mène au champ à corriger, en passant au mode avancé s'il n'existe que là
  function boutonChamp(id) {
    var el = $(id);
    if (!el) return '';
    var avance = !!el.closest('.adv');
    return '<button type="button" class="ui-btn ui-btn--outline ui-btn--sm' + (avance ? ' simple' : '') + '" data-aller="' + id + '">' +
      (avance ? 'Corriger en mode avancé' : 'Corriger') + '</button>';
  }

  // Saisie refusée par les bornes : message pour la carte (titre, texte) et pour les listes
  function attendu(p) {
    var b = BORNES[p];
    if (p === 'volume') return 'jusqu’à ' + nf(b[1]) + ' m³';
    if (p === 'temp') return nf(b[0]) + ' à ' + nf(b[1]) + ' °C';
    if (p === 'ph') return nf(b[0]) + ' à ' + nf(b[1]);
    return plage(p, b[0], b[1]);
  }
  function message(pb, id) {
    var p = BORNE_DE[id], vise = /-cible$/.test(id);
    var quoi = p === 'volume' ? 'Le volume' : p === 'temp' ? 'La température' : vise ? 'Une valeur visée' : 'Une mesure';
    if (pb === 'texte') return { titre: 'Saisie illisible', texte: 'Saisissez un nombre, avec une virgule pour les décimales.' };
    if (pb === 'nul') return { titre: 'Volume nul', texte: 'Le volume doit être supérieur à 0 m³.' };
    if (pb === 'negatif') return { titre: 'Valeur impossible', texte: quoi + ' ne peut pas être négati' + (p === 'volume' ? 'f' : 've') + ' : corrigez la saisie.' };
    return {
      titre: p === 'volume' ? 'Volume improbable, vérifiez-le' : p === 'temp' ? 'Température improbable, vérifiez-la'
        : vise ? 'Valeur visée improbable, vérifiez-la' : 'Valeur improbable, vérifiez la mesure',
      texte: 'Valeur attendue : ' + attendu(p) + '.'
    };
  }
  function texteVolume(v) {
    if (!v.pb.volume) return 'Saisissez le volume du bassin (carte « Votre bassin ») : il reste enregistré sur cet appareil.';
    var m = message(v.pb.volume, 'volume');
    return m.titre + '. ' + m.texte;
  }
  // Premier champ refusé parmi ceux dont dépend le paramètre p (volume, température pour le pH, mesure, cible)
  function refus(v, p) {
    var ids = ['volume'].concat(p === 'ph' ? ['temp'] : [], [p, p + '-cible']);
    for (var i = 0; i < ids.length; i++) {
      var pb = v.pb[ids[i]];
      if (!pb) continue;
      var m = message(pb, ids[i]);
      return {
        etat: 'invalide', html: '<p class="dose">' + m.titre + '</p><p class="sub">' + m.texte + '</p>',
        detail: [], todo: m.titre + '. ' + m.texte,
        boutons: (pb === 'improbable' && ids[i] === p && TYPIQUE[p] ? boutonUnite(p) : '') + boutonChamp(ids[i])
      };
    }
    return null;
  }
  // Mesure saisie, mais un réglage dont dépend la dose manque (valeur visée, dose de l'étiquette) :
  // la ligne reste dans la liste, avec un bouton vers le réglage, au lieu de disparaître
  function manque(texte, champ) {
    return {
      etat: 'invalide', libelle: 'Réglage manquant',
      html: '<p class="dose">Réglage manquant</p><p class="sub">' + texte + '</p>',
      detail: [], todo: texte, boutons: boutonChamp(champ)
    };
  }

  var LIBELLE = { ok: 'Correct', low: 'Trop bas', high: 'Trop haut', bad: 'À corriger', empty: 'À mesurer', invalide: 'À vérifier' };

  // Pastille d'état (ui-badge) et résultat (ui-alert) du socle : variante et icône Lucide selon l'état
  var BADGE = { ok: 'success', low: 'warning', high: 'warning', bad: 'destructive', invalide: 'destructive', empty: 'secondary' };
  var ICONE = { ok: 'i-ok', low: 'i-attention', high: 'i-attention', bad: 'i-erreur', invalide: 'i-erreur', empty: 'i-info' };
  function badge(etat) { return 'ui-badge ui-badge--' + BADGE[etat]; }
  function icone(nom) {
    return '<svg aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
      '<use href="#' + nom + '"/></svg>';
  }

  function afficher(cle, r) {
    var chip = $('s-' + cle);
    chip.className = badge(r.etat);
    chip.textContent = r.libelle || LIBELLE[r.etat];
    var res = $('r-' + cle);
    res.className = 'ui-alert result ' + r.etat;
    res.innerHTML = icone(ICONE[r.etat]) + r.html + (r.boutons ? '<div class="r-btns">' + r.boutons + '</div>' : '');
    $('d-' + cle).innerHTML = (r.detail || []).map(function (l) { return '<li>' + l + '</li>'; }).join('')
      || '<li>Saisissez la mesure pour voir le calcul.</li>';
  }
  function vide(texte) {
    return { etat: 'empty', html: '<p class="sub">' + texte + '</p>', detail: [] };
  }
  function note(t) { return '<p class="note">' + t + '</p>'; }

  function lignesDilution(V, mesure, cible, nom, p) {
    var d = Calc.dilution(V, mesure, cible);
    return {
      d: d,
      texte: 'Renouveler ' + pct(d.part) + ' de l’eau, soit ' + nf(d.m3, 1) + ' m³',
      detail: 'Part d’eau à renouveler = 1 − cible ÷ mesure = 1 − ' + enU(p, cible) + ' ÷ ' + enU(p, mesure) +
        ' = ' + pct(d.part, 1) + ', soit ' + pct(d.part, 1) + ' × ' + nf(V) + ' m³ = ' + nf(d.m3, 1) +
        ' m³ (l’eau neuve ne contient pas de ' + nom + ').'
    };
  }

  // Quantité de pH moins (produit choisi dans « Mes produits ») pour eq moles d'acide, avec sa ligne de calcul
  function doseAcide(eq, v) {
    var prod = Calc.acide(v.phProduit, v.phPct);
    var q = eq / prod.eqParUnite;
    var r = {
      q: q, unite: prod.unite,
      txt: prod.unite === 'g' ? masse(q) : volumeL(q),
      nom: NOM_ACIDE[v.phProduit] + ' ' + nf(v.phPct, 1) + ' %'
    };
    if (v.phProduit === 'bisulfate') {
      r.ligne = 'Bisulfate de sodium (120,06 g/mol, pureté ' + nf(v.phPct, 1) + ' %) : ' + nf(eq, 2) + ' × 120,06 ÷ ' +
        nf(v.phPct / 100, 3) + ' = ' + masse(q) + '.';
    } else {
      r.ligne = majuscule(NOM_ACIDE[v.phProduit]) + ' à ' + nf(v.phPct, 1) + ' % (densité ' + nf(prod.densite, 3) + ') : ' +
        nf(v.phPct, 1) + ' % × ' + nf(prod.densite, 3) + ' × 1 000' + (v.phProduit === 'h2so4' ? ' × 2' : '') + ' ÷ ' +
        (v.phProduit === 'hcl' ? '36,46' : '98,08') + ' = ' + nf(prod.eqParUnite, 2) + ' mol d’acide par litre, donc ' +
        nf(eq, 2) + ' ÷ ' + nf(prod.eqParUnite, 2) + ' = ' + volumeL(q) + '.';
    }
    r.achat = { cle: 'phm-' + v.phProduit, nom: 'pH moins (' + r.nom + ')', q: q, unite: prod.unite };
    return r;
  }
  var GANTS = 'Gants et lunettes ; jamais en même temps que le chlore, ni au même endroit.';

  // ---------- Paramètres (valeurs en unité de base) ----------
  // Chaque résultat : etat, html (carte), detail, todo (ligne de la liste), et pour la liste : apres
  // (attente et précaution), attente (heures avant l'étape suivante), achat (liste de courses), boutons.
  function calcPh(v) {
    var refuse = refus(v, 'ph');
    if (refuse) return refuse;
    if (!(v.volume > 0)) return vide('Saisissez le volume du bassin.');
    if (isNaN(v.ph)) return vide('Saisissez le pH mesuré pour obtenir la dose.');
    if (isNaN(v.phCible)) return manque('Saisissez le pH visé.', 'ph-cible');
    var V = v.volume;
    var notes = [];
    var tac = v.tac;
    if (isNaN(tac)) { tac = 100; notes.push((v.pb.tac ? 'TAC à vérifier' : 'TAC non saisi') + ' : ' + approx('tac', 100) + ' pris par défaut. Mesurez-le pour un calcul juste.'); }
    else if (tac < 80 || tac > 120) notes.push('Corrigez d’abord le TAC (carte TAC), puis remesurez le pH : cette dose vaut pour le TAC actuel.');
    var stab = isNaN(v.stab) ? 0 : v.stab;
    var selGL = !isNaN(v.sel) ? v.sel : (!isNaN(v.selCible) ? v.selCible : 0);
    var temp = isNaN(v.temp) ? 25 : v.temp;
    var r = Calc.ph({ pH: v.ph, cible: v.phCible, tac: tac, stab: stab, temp: temp, sel: selGL });
    // Très loin de la plage : l'eau irrite et le chlore agit mal, l'état passe au rouge
    var etat = v.ph < 6.8 || v.ph > 8 ? 'bad' : v.ph < 7.0 ? 'low' : (v.ph > 7.4 ? 'high' : 'ok');
    var libelle = v.ph > 8 ? 'Bien trop haut' : v.ph < 6.8 ? 'Bien trop bas' : undefined;
    var k = r.k;
    var detail = [
      'Constantes à ' + nf(temp, 1) + ' °C' + (isNaN(v.temp) ? ' (température non saisie)' : '') + ' avec ' + nf(selGL, 2) + ' g/L de sel' + etAussi('sel', selGL) + ' (force ionique ' + nf(k.I, 3) +
        ' mol/L) : pK1 = ' + nf(k.pK1, 2) + ', pK2 = ' + nf(k.pK2, 2) + ', pKa du stabilisant = ' + nf(k.pKcya, 2) + '.',
      'Alcalinité totale : TAC ' + enBase('tac', tac) + ' ÷ 50,04 = ' + mmol(r.alk0) + '.',
      'Part du stabilisant : ' + enBase('stab', stab) + ' ÷ 129,07 = ' + mmol(r.cyaMol) + ', ionisé à ' + pct(r.e0.f) +
        ' à pH ' + nf(v.ph) + ', soit ' + mmol(r.cya0) + '.',
      'Alcalinité des carbonates : ' + nf(r.alk0 * 1000, 3) + ' − ' + nf(r.cya0 * 1000, 3) + ' = ' + mmol(r.carb0) +
        ', soit un carbone inorganique total de ' + mmol(r.ct) + ' (inchangé par l’acide).'
    ];
    if (r.tacFaible) notes.push('Le TAC saisi est plus bas que l’alcalinité due au stabilisant : vérifiez vos mesures.');

    var ecart = v.phCible - v.ph;
    var html, todo = null, apres = '', achat = [];
    if (Math.abs(ecart) < 0.05) {
      html = '<p class="dose">Rien à ajouter</p><p class="sub">Le pH est au niveau visé.</p>';
    } else if (ecart < 0) {
      var eq = r.acide * V * 1000;
      var a = doseAcide(eq, v);
      var qTxt = a.txt, nom = a.nom;
      html = '<p class="dose">Ajouter ' + qTxt + ' de pH moins</p><p class="sub">' + majuscule(nom) +
        ', pour passer de ' + nf(v.ph) + ' à ' + nf(v.phCible) + '. TAC après correction ≈ ' + approx('tac', r.tacApres) + '.</p>';
      if (ecart <= -0.3) html += '<p class="sub">Versez en 2 ou 3 fois, à quelques heures d’intervalle, et remesurez.</p>';
      detail.push('Au pH ' + nf(v.phCible) + ' : carbonates ' + nf(r.ct * r.e1.s * 1000, 3) + ' + stabilisant ' +
        nf(r.cya1 * 1000, 3) + ' + eau ' + nf(r.e1.w * 1000, 4) + ' = ' + mmol(r.alk1) + '.');
      detail.push('Acide à apporter : ' + nf(r.alk0 * 1000, 3) + ' − ' + nf(r.alk1 * 1000, 3) + ' = ' + mmol(r.acide) +
        ' × ' + nf(V * 1000, 0) + ' L = ' + nf(eq, 2) + ' mol.');
      detail.push(a.ligne);
      detail.push('TAC après correction : ' + nf(r.alk1 * 1000, 3) + ' mmol/L × 50,04 ≈ ' + nf(r.tacApres, 0) + ' mg/L' +
        etAussi('tac', r.tacApres) + '.');
      if (etat !== 'ok') {
        todo = 'Ajouter ' + qTxt + ' de pH moins (' + nom + ')' + (ecart <= -0.3 ? ', en 2 ou 3 fois' : '') + '.';
        apres = GANTS + ' Attendre 4 h, filtration en marche, avant le produit suivant.';
        achat = [a.achat];
      }
    } else {
      var mol = r.base * V * 1000;
      var g = mol * Calc.MM.Na2CO3 / (PURETE_CARBONATE / 100);
      html = '<p class="dose">Ajouter ' + masse(g) + ' de pH plus</p><p class="sub">Carbonate de sodium, pour passer de ' +
        nf(v.ph) + ' à ' + nf(v.phCible) + '. TAC après correction ≈ ' + approx('tac', r.tacApres) + '.</p>';
      detail.push('Le carbonate de sodium apporte 2 équivalents d’alcalinité et 1 mole de carbone par mole. Au pH ' +
        nf(v.phCible) + ', chaque mole de carbone porte ' + nf(r.e1.s, 4) + ' équivalent.');
      detail.push('Carbonate nécessaire = (carbone × ' + nf(r.e1.s, 4) + ' + stabilisant + eau − alcalinité actuelle) ÷ (2 − ' +
        nf(r.e1.s, 4) + ') = ' + mmol(r.base) + ' × ' + nf(V * 1000, 0) + ' L = ' + nf(mol, 2) + ' mol.');
      detail.push('Carbonate de sodium (105,99 g/mol, pureté ' + PURETE_CARBONATE + ' %) : ' + nf(mol, 2) + ' × 105,99 ÷ 0,99 = ' + masse(g) + '.');
      detail.push('TAC après correction : ' + nf(r.alk1 * 1000, 3) + ' mmol/L × 50,04 ≈ ' + nf(r.tacApres, 0) + ' mg/L' +
        etAussi('tac', r.tacApres) + '.');
      if (etat !== 'ok') {
        todo = 'Ajouter ' + masse(g) + ' de pH plus (carbonate de sodium).';
        apres = 'Dissous dans un seau d’eau. Attendre 4 h, filtration en marche, avant le produit suivant.';
        achat = [{ cle: 'php', nom: 'pH plus (carbonate de sodium)', q: g, unite: 'g' }];
      }
    }
    return { etat: etat, libelle: libelle, html: html + notes.map(note).join(''), detail: detail, todo: todo, apres: apres, attente: 4, achat: achat };
  }

  // Ligne de calcul du produit de chlore choc (liquide ou granulés)
  function ligneChlore(c, v) {
    if (v.clProduit === 'liquide') {
      return 'Chlore liquide à ' + nf(v.clPct, 1) + ' % de chlore actif (densité ≈ ' + nf(c.densite, 2) + ') : ' + nf(v.clPct, 1) +
        ' × 10 × ' + nf(c.densite, 2) + ' = ' + nf(c.gParL, 0) + ' g de chlore par litre (≈ ' + nf(c.gParL / 3.17, 0) +
        ' °chl), donc ' + nf(c.actif, 1) + ' ÷ ' + nf(c.gParL, 0) + ' = ' + volumeL(c.quantite) + '.';
    }
    return majuscule(NOM_CHLORE[v.clProduit]) + ' à ' + nf(v.clPct, 1) +
      ' % de chlore actif : ' + nf(c.actif, 1) + ' ÷ ' + nf(v.clPct / 100, 3) + ' = ' + masse(c.quantite) + '.';
  }

  function calcChlore(v) {
    var refuse = refus(v, 'cl');
    if (refuse) return refuse;
    if (!(v.volume > 0)) return vide('Saisissez le volume du bassin.');
    if (isNaN(v.cl)) return vide('Saisissez le chlore libre mesuré pour obtenir la dose.');
    if (isNaN(v.clCible)) return manque('Saisissez le chlore libre visé.', 'cl-cible');
    var V = v.volume;
    // Stabilisant attendu après traitement (pour la règle chlore / stabilisant)
    var stab = NaN;
    if (!isNaN(v.stab)) {
      stab = v.stab;
      if (!isNaN(v.stabCible) && (v.stab < 20 || v.stab > 50)) stab = v.stab > 50 ? Math.min(v.stabCible, 50) : v.stabCible;
    }
    var mini = Math.max(1, isNaN(stab) ? 0 : 0.05 * stab);
    var maxi = Math.max(3, mini + 1);
    // Sous 0,5 mg/L, l'eau n'est plus désinfectée : rouge
    var etat = v.cl < 0.5 ? 'bad' : v.cl < mini ? 'low' : (v.cl > maxi ? 'high' : 'ok');
    var libelle = v.cl < 0.5 ? 'Bien trop bas' : undefined;
    var notes = [];
    var detail = conversion('cl', v.cl, v.clCible);
    if (!isNaN(stab)) {
      detail.push('Avec ' + enU('stab', stab) + ' de stabilisant, le chlore libre doit rester au-dessus de 5 % de ce taux, soit ' +
        enU('cl', 0.05 * stab, 2) + ' (règle courante pour l’électrolyse ; 7,5 % en chloration manuelle). Plage retenue : ' +
        plage('cl', mini, maxi) + '.');
      if (v.clCible < 0.05 * stab) notes.push('Le chlore visé (' + enU('cl', v.clCible) + ') est trop bas pour ' + enU('stab', stab) +
        ' de stabilisant : visez au moins ' + enU('cl', 0.05 * stab, 1) + '.');
    } else {
      detail.push('Stabilisant non saisi : plage retenue ' + plage('cl', 1, 3) + '.');
    }
    // Chlore combiné (chloramines) = chlore total − chlore libre
    var cc = NaN;
    if (v.pb['cl-total']) {
      notes.push('Chlore total à vérifier : ' + message(v.pb['cl-total'], 'cl-total').texte);
    } else if (!isNaN(v.clTotal)) {
      if (v.clTotal - v.cl < -0.2) {
        notes.push('Le chlore total est plus bas que le chlore libre, alors qu’il le comprend : vérifiez les deux mesures.');
      } else {
        cc = Math.max(0, v.clTotal - v.cl);
        detail.push('Chlore combiné (chloramines) : total ' + enU('cl', v.clTotal) + ' − libre ' + enU('cl', v.cl) + ' = ' + enU('cl', cc, 2) +
          ' ; au-delà de ' + enU('cl', 0.6, 1) + ', un choc s’impose.');
      }
    }
    var prodInfo = '';
    if (v.clProd > 0 && v.clHeures > 0) {
      var parJour = v.clProd * v.clHeures / V;
      prodInfo = 'À 100 %, votre électrolyseur produit ' + nf(v.clProd * v.clHeures, 0) + ' g de chlore par jour, soit ' + enU('cl', parJour, 2) + ' par jour.';
      detail.push('Production par jour : ' + nf(v.clProd) + ' g/h × ' + nf(v.clHeures) + ' h = ' + nf(v.clProd * v.clHeures, 0) +
        ' g, ÷ ' + nf(V) + ' m³ = ' + nf(parJour, 2) + ' mg/L par jour à 100 %.');
    }
    var nomProduit = NOM_CHLORE[v.clProduit] + ' ' + nf(v.clPct, 1) + ' %';
    var conseil = v.clProduit === 'hypo'
      ? '<p class="sub">L’hypochlorite de calcium se dissout d’abord dans un seau d’eau ; il augmente un peu la dureté calcique.</p>'
      : '';
    var achatChoc = function (c) { return { cle: 'choc-' + v.clProduit, nom: 'chlore choc (' + nomProduit + ')', q: c.quantite, unite: c.unite }; };

    // Chloramines : choc au point de rupture, le chlore libre monte de 10 fois le chlore combiné
    if (cc > 0.6) {
      var hausse = Math.max(10 * cc, v.clCible - v.cl);
      var cs = Calc.chlore(V, hausse, v.clProduit, v.clPct);
      var qs = cs.unite === 'g' ? masse(cs.quantite) : volumeL(cs.quantite);
      detail.push('Choc au point de rupture : monter le chlore libre de 10 × ' + nf(cc, 2) + ' = ' + nf(10 * cc, 1) + ' mg/L' +
        (hausse > 10 * cc + 0.01 ? ', porté à ' + nf(hausse, 1) + ' mg/L pour atteindre le chlore visé' : '') + ', soit ' + nf(hausse, 1) +
        ' × ' + nf(V) + ' m³ = ' + nf(cs.actif, 1) + ' g de chlore actif.');
      detail.push(ligneChlore(cs, v));
      if (v.clProduit === 'dichlore') notes.push('Le dichlore ajoute aussi ' + enU('stab', cs.stabAjoute, 1) + ' de stabilisant (0,9 mg/L par mg/L de chlore).');
      var hs = v.clProd > 0 ? Calc.heuresElectrolyse(V, hausse, v.clProd) : NaN;
      return {
        etat: 'bad', libelle: 'Chloramines',
        html: '<p class="dose">Chlore choc : ' + qs + ' ' + de(nomProduit) + '</p><p class="sub">Chlore combiné ' + enU('cl', cc, 2) +
          ' (chloramines : odeur de chlore, yeux qui piquent). Le choc monte le chlore libre de ' + approx('cl', hausse) +
          ' : filtration 24 h, baignade quand il est revenu sous ' + approx('cl', 3) + '.</p>' +
          (hs > 0 ? '<p class="sub">L’électrolyseur seul mettrait ' + duree(hs) + ' à 100 % : le chlore choc est plus rapide.</p>' : '') +
          conseil + notes.map(note).join(''),
        detail: detail,
        todo: 'Chlore choc : ' + qs + ' ' + de(NOM_CHLORE[v.clProduit]) + ' contre les chloramines (chlore combiné ' + enU('cl', cc, 1) + '), le soir, filtration 24 h.',
        apres: 'Jamais en même temps que le pH moins. Baignade quand le chlore libre est revenu sous ' + approx('cl', 3) + '.',
        attente: 24, achat: [achatChoc(cs)]
      };
    }
    if (cc > 0.2) notes.push('Chlore combiné ' + enU('cl', cc, 2) + ' : à surveiller (au-delà de ' + approx('cl', 0.6) + ', un choc).');
    var ecart = v.clCible - v.cl;
    if (ecart > 0.05) {
      var c = Calc.chlore(V, ecart, v.clProduit, v.clPct);
      var qTxt = c.unite === 'g' ? masse(c.quantite) : volumeL(c.quantite);
      detail.push('Écart : ' + nf(v.clCible) + ' − ' + nf(v.cl) + ' = ' + nf(ecart) + ' mg/L ; 1 mg/L dans 1 m³ = 1 g, donc ' +
        nf(ecart) + ' × ' + nf(V) + ' m³ = ' + nf(c.actif, 1) + ' g de chlore actif.');
      var lignes = [];
      var todoTxt, apres, achat = [];
      if (v.clProd > 0) {
        var h = Calc.heuresElectrolyse(V, ecart, v.clProd);
        detail.push('Électrolyseur : ' + nf(c.actif, 1) + ' g ÷ ' + nf(v.clProd) + ' g/h = ' + nf(h, 2) + ' h de production à 100 %.');
        lignes.push('<p class="dose">' + duree(h) + ' d’électrolyse à 100 %</p>');
        lignes.push('<p class="sub">ou, en chlore choc : ' + qTxt + ' ' + de(nomProduit) + '.</p>');
        todoTxt = 'Remonter le chlore : ' + duree(h) + ' d’électrolyse à 100 % (mode boost), ou ' + qTxt + ' ' + de(NOM_CHLORE[v.clProduit]) + '.';
        apres = 'Filtration en marche. Le chlore choc, jamais en même temps que le pH moins.';
        if (v.clHeures > 0 && h > v.clHeures) lignes.push('<p class="sub">C’est plus qu’une journée de filtration : le chlore choc est plus rapide.</p>');
        if (v.clHeures > 0 && h > v.clHeures) achat = [achatChoc(c)];
      } else {
        lignes.push('<p class="dose">Ajouter ' + qTxt + ' de chlore choc</p><p class="sub">' + majuscule(nomProduit) + '.</p>');
        todoTxt = 'Ajouter ' + qTxt + ' ' + de(NOM_CHLORE[v.clProduit]) + '.';
        apres = 'Jamais en même temps que le pH moins ; filtration en marche.';
        achat = [achatChoc(c)];
      }
      detail.push(ligneChlore(c, v));
      if (v.clProduit === 'dichlore') {
        notes.push('Le dichlore ajoute aussi ' + enU('stab', c.stabAjoute, 1) + ' de stabilisant (0,9 mg/L par mg/L de chlore).');
        detail.push('Stabilisant apporté par le dichlore : 0,9 × ' + nf(ecart) + ' = ' + nf(c.stabAjoute, 1) + ' mg/L.');
      }
      return {
        etat: etat, libelle: libelle,
        html: lignes.join('') + (etat === 'ok' ? '<p class="sub">Facultatif : le taux est déjà dans la plage.</p>' : '') +
          (prodInfo ? '<p class="sub">' + prodInfo + '</p>' : '') + conseil + notes.map(note).join(''),
        detail: detail,
        todo: etat !== 'ok' ? todoTxt : null,
        apres: apres, attente: 0, achat: etat !== 'ok' ? achat : []
      };
    }
    if (etat === 'high') {
      return {
        etat: v.cl > 5 ? 'bad' : 'high', libelle: v.cl > 5 ? 'Bien trop haut' : undefined,
        html: '<p class="dose">Baisser la production</p><p class="sub">Réduisez le réglage de l’électrolyseur et laissez le taux redescendre (soleil, couverture ouverte).' +
          (v.cl > 5 ? ' Baignade déconseillée au-dessus de ' + approx('cl', 5) + '.' : '') + '</p>' + (prodInfo ? '<p class="sub">' + prodInfo + '</p>' : '') + notes.map(note).join(''),
        detail: detail.concat(['Mesure ' + enU('cl', v.cl) + ', au-dessus de ' + enU('cl', maxi, 1) + ' : pas d’ajout.']),
        todo: 'Baisser la production de l’électrolyseur jusqu’au retour du chlore sous ' + enU('cl', maxi, 1) + '.'
      };
    }
    return {
      etat: etat, libelle: libelle,
      html: '<p class="dose">Rien à ajouter</p><p class="sub">Le chlore libre est au niveau visé.</p>' +
        (prodInfo ? '<p class="sub">' + prodInfo + '</p>' : '') + notes.map(note).join(''),
      detail: detail
    };
  }

  // Sel saisi très bas (« 3,5 » en ppm) : confirmé par « Garder ppm » pour cette valeur et cette unité
  var confirmes = {};
  function calcSel(v) {
    var refuse = refus(v, 'sel');
    if (refuse) return refuse;
    if (!(v.volume > 0)) return vide('Saisissez le volume du bassin.');
    if (isNaN(v.sel)) return vide('Saisissez le sel mesuré pour obtenir la dose.');
    if (isNaN(v.selCible)) return manque('Saisissez le taux de sel visé (notice de l’électrolyseur).', 'sel-cible');
    var V = v.volume, mini = v.selCible - 0.5, maxi = v.selCible + 1;
    var etat = v.sel < mini ? 'low' : (v.sel > maxi ? 'high' : 'ok');
    var ecart = v.selCible - v.sel;
    var conv = conversion('sel', v.sel, v.selCible);
    if (ecart > 0.001) {
      var kg = Calc.sel(V, v.sel, v.selCible);
      var sacs = kg / SAC_SEL;
      var sacsTxt = nf(sacs, 1) + ' sac' + (sacs >= 2 ? 's' : '') + ' de 25 kg';
      if (Math.ceil(sacs) !== Math.round(sacs * 10) / 10) sacsTxt += ', ' + Math.ceil(sacs) + ' à acheter';
      var detail = conv.concat([
        'Écart : ' + nf(v.selCible, 3) + ' − ' + nf(v.sel, 3) + ' = ' + nf(ecart, 3) + ' g/L.',
        '1 g/L dans 1 m³ = 1 kg, donc ' + nf(ecart, 3) + ' × ' + nf(V) + ' m³ = ' + nf(kg, 1) + ' kg.',
        'Sacs de 25 kg : ' + nf(kg, 1) + ' ÷ 25 = ' + nf(sacs, 2) + '.'
      ]);
      // Moins de 0,5\ g/L : presque toujours une mesure lue dans une autre unité (3,5\ g/L saisi en ppm).
      // Pas de quantité à acheter tant que l'unité n'est pas confirmée ou corrigée.
      var tresBas = v.sel > 0 && v.sel < 0.5;
      if (tresBas && confirmes.sel !== $('sel').value + '|' + $('sel-unite').value) {
        return {
          etat: 'invalide', libelle: 'Unité à vérifier',
          html: '<p class="dose">Unité à vérifier</p><p class="sub">' + enU('sel', v.sel) + ', c’est très bas pour une piscine au sel (souvent ' +
            plage('sel', 3, 5) + ') : votre trousse affiche sans doute une autre unité. Avec ' + enU('sel', v.sel) + ', il faudrait ' + nf(kg, 1) + ' kg de sel.</p>',
          detail: detail,
          todo: 'Vérifier l’unité du sel : ' + enU('sel', v.sel) + ', c’est très bas pour une piscine au sel.',
          boutons: boutonUnite('sel') + '<button type="button" class="ui-btn ui-btn--ghost ui-btn--sm" data-confirmer="sel">Garder ' + uniteDe('sel').court + '</button>'
        };
      }
      var rappel = tresBas ? 'Taux mesuré très bas pour une piscine au sel : vérifiez que l’unité choisie est celle de la trousse.' : '';
      return {
        etat: etat,
        html: '<p class="dose">Ajouter ' + nf(kg, 1) + ' kg de sel</p><p class="sub">Soit ' + sacsTxt + ' ; pour passer de ' +
          enU('sel', v.sel) + ' à ' + enU('sel', v.selCible) + '.' + (etat === 'ok' ? ' Facultatif : le taux est déjà dans la plage.' : '') + '</p>' +
          (rappel ? note(rappel) : ''),
        detail: detail,
        todo: etat !== 'ok' ? 'Ajouter ' + nf(kg, 1) + ' kg de sel, soit ' + sacsTxt + '.' + (rappel ? ' ' + rappel : '') : null,
        apres: 'Électrolyseur arrêté 24 h, le temps de la dissolution ; sel réparti dans le bassin, filtration en marche.',
        attente: 24, achat: etat !== 'ok' ? [{ cle: 'sel', nom: 'sel', q: kg, unite: 'kg' }] : []
      };
    }
    if (etat === 'high') {
      var dl = lignesDilution(V, v.sel, v.selCible, 'sel', 'sel');
      return {
        etat: etat,
        html: '<p class="dose">' + dl.texte + '</p><p class="sub">Trop de sel peut mettre l’électrolyseur en défaut et attaquer les métaux.</p>',
        detail: [dl.detail],
        todo: dl.texte + ' pour baisser le sel, puis remesurer.'
      };
    }
    return {
      etat: etat,
      html: '<p class="dose">Rien à ajouter</p><p class="sub">Le taux est dans la plage (' + plage('sel', mini, maxi) + ').</p>',
      detail: ['Mesure ' + enU('sel', v.sel) + ', plage retenue : cible − ' + approx('sel', 0.5) + ' à cible + ' + approx('sel', 1) +
        ', soit ' + plage('sel', mini, maxi) + '.']
    };
  }

  function calcStab(v) {
    var refuse = refus(v, 'stab');
    if (refuse) return refuse;
    if (!(v.volume > 0)) return vide('Saisissez le volume du bassin.');
    if (isNaN(v.stab)) return vide('Saisissez le stabilisant mesuré pour obtenir la dose.');
    if (isNaN(v.stabCible)) return manque('Saisissez le stabilisant visé.', 'stab-cible');
    var V = v.volume;
    var etat = v.stab < 20 ? 'low' : (v.stab > 50 ? 'high' : 'ok');
    var ecart = v.stabCible - v.stab;
    if (ecart > 0) {
      var g = Calc.stabilisant(V, v.stab, v.stabCible, PURETE_STAB);
      return {
        etat: etat,
        html: '<p class="dose">Ajouter ' + masse(g) + ' de stabilisant</p><p class="sub">Acide cyanurique ' + PURETE_STAB +
          ' %, pour passer de ' + enU('stab', v.stab) + ' à ' + enU('stab', v.stabCible) + '.' + (etat === 'ok' ? ' Facultatif : le taux est déjà dans la plage.' : '') + '</p>',
        detail: conversion('stab', v.stab, v.stabCible).concat([
          'Écart : ' + nf(v.stabCible) + ' − ' + nf(v.stab) + ' = ' + nf(ecart) + ' mg/L.',
          '1 mg/L dans 1 m³ = 1 g, donc ' + nf(ecart) + ' × ' + nf(V) + ' m³ = ' + masse(ecart * V) + ' de stabilisant pur.',
          'Produit à ' + PURETE_STAB + ' % : ' + nf(ecart * V, 1) + ' ÷ 0,99 = ' + masse(g) + '.'
        ]),
        todo: etat !== 'ok' ? 'Ajouter ' + masse(g) + ' de stabilisant (acide cyanurique).' : null,
        apres: 'En chaussette dans le skimmer : il se dissout en 2 ou 3 jours ; pas de lavage du filtre pendant 48 h.',
        attente: 4, achat: etat !== 'ok' ? [{ cle: 'stab', nom: 'stabilisant (acide cyanurique)', q: g, unite: 'g' }] : []
      };
    }
    if (etat === 'high') {
      var cible = Math.min(v.stabCible, 50);
      var dl = lignesDilution(V, v.stab, cible, 'stabilisant', 'stab');
      var d50 = Calc.dilution(V, v.stab, 50);
      return {
        etat: etat,
        html: '<p class="dose">' + dl.texte + '</p><p class="sub">Le stabilisant ne s’élimine que par renouvellement d’eau. ' +
          (cible < 50 ? 'Au minimum ' + pct(d50.part) + ' (' + nf(d50.m3, 1) + ' m³) pour revenir à ' + approx('stab', 50) + '.' : '') + '</p>',
        detail: [dl.detail],
        todo: dl.texte + ' pour baisser le stabilisant, puis remesurer.'
      };
    }
    return {
      etat: etat,
      html: '<p class="dose">Rien à ajouter</p><p class="sub">Le taux est dans la plage conseillée.</p>',
      detail: ['Mesure ' + enU('stab', v.stab) + ', plage conseillée ' + plage('stab', 20, 50) + ' : aucune correction.']
    };
  }

  function calcPhos(v) {
    var refuse = refus(v, 'phos');
    if (refuse) return refuse;
    if (!(v.volume > 0)) return vide('Saisissez le volume du bassin.');
    if (isNaN(v.phos)) return vide('Saisissez les phosphates mesurés pour obtenir la dose.');
    if (!(v.phosMl > 0 && v.phosM3 > 0 && v.phosPpb > 0)) return manque('Saisissez la dose de l’étiquette de votre anti-phosphates (« Mes produits »).', 'phos-ml');
    var V = v.volume, cible = isNaN(v.phosCible) ? 0 : v.phosCible;
    var etat = v.phos > 100 ? 'high' : 'ok';
    var ecart = v.phos - cible;
    if (ecart <= 0) {
      return {
        etat: etat,
        html: '<p class="dose">Rien à ajouter</p><p class="sub">Les phosphates sont au niveau visé.</p>',
        detail: ['Mesure ' + enU('phos', v.phos) + ', visé ' + enU('phos', cible) + ' : aucun traitement.']
      };
    }
    var ml = Calc.phosphates(V, ecart, v.phosMl, v.phosM3, v.phosPpb);
    var parUnite = v.phosMl / (v.phosM3 * v.phosPpb);
    var etiquette = nf(v.phosMl) + ' mL pour ' + nf(v.phosM3) + ' m³ et ' + nf(v.phosPpb) + ' ppb';
    return {
      etat: etat,
      html: '<p class="dose">Verser ' + volumeL(ml / 1000) + ' d’anti-phosphates</p><p class="sub">Pour passer de ' + enU('phos', v.phos) +
        ' à ' + enU('phos', cible) + ', avec la dose de l’étiquette (' + etiquette + ').' + (etat === 'ok' ? ' Facultatif : le taux est déjà sous ' + approx('phos', 100) + '.' : '') +
        ' Ne dépassez pas la dose maximale par traitement de l’étiquette : au-delà, traitez en plusieurs fois.</p>',
      detail: conversion('phos', v.phos, cible).concat([
        'Dose de l’étiquette : ' + etiquette + ', soit ' + nf(parUnite, 4) + ' mL par m³ et par ppb.',
        'Écart : ' + nf(v.phos) + ' − ' + nf(cible) + ' = ' + nf(ecart) + ' ppb.',
        'Dose : ' + nf(v.phosMl) + ' × (' + nf(V) + ' ÷ ' + nf(v.phosM3) + ') × (' + nf(ecart) + ' ÷ ' + nf(v.phosPpb) + ') = ' +
          nf(ml, 0) + ' mL.'
      ]),
      todo: etat !== 'ok' ? 'Verser ' + volumeL(ml / 1000) + ' d’anti-phosphates (étiquette : ' + etiquette + ').' : null,
      apres: 'L’eau peut se troubler : filtration 24 h, puis lavage du filtre et nouvelle mesure.',
      attente: 24, achat: etat !== 'ok' ? [{ cle: 'phos', nom: 'anti-phosphates', q: ml, unite: 'mL' }] : []
    };
  }

  function calcTac(v) {
    var refuse = refus(v, 'tac');
    if (refuse) return refuse;
    if (!(v.volume > 0)) return vide('Saisissez le volume du bassin.');
    if (isNaN(v.tac)) return vide('Saisissez le TAC mesuré pour obtenir la dose.');
    if (isNaN(v.tacCible)) return manque('Saisissez le TAC visé.', 'tac-cible');
    var V = v.volume;
    var etat = v.tac < 80 ? 'low' : (v.tac > 120 ? 'high' : 'ok');
    var ecart = v.tacCible - v.tac;
    var conv = conversion('tac', v.tac, v.tacCible);
    if (ecart >= 1) {
      var g = Calc.tacPlus(V, v.tac, v.tacCible);
      return {
        etat: etat,
        html: '<p class="dose">Ajouter ' + masse(g) + ' de TAC plus</p><p class="sub">Bicarbonate de sodium, pour passer de ' +
          enU('tac', v.tac) + ' à ' + enU('tac', v.tacCible) + '. Il change peu le pH : remesurez-le quelques heures après.' +
          (etat === 'ok' ? ' Facultatif : le TAC est déjà dans la plage.' : '') + '</p>',
        detail: conv.concat([
          'Écart : ' + nf(v.tacCible) + ' − ' + nf(v.tac) + ' = ' + nf(ecart) + ' mg/L de CaCO₃, soit ' + nf(ecart) + ' ÷ 50,04 = ' +
            nf(ecart / 50.04, 3) + ' mmol/L.',
          'Bicarbonate de sodium (84,01 g/mol, 1 équivalent par mole) : 84,01 ÷ 50,04 = 1,68 g par m³ et par mg/L.',
          'Dose : ' + nf(ecart) + ' × 1,68 × ' + nf(V) + ' m³ = ' + masse(g) + '.'
        ]),
        todo: etat !== 'ok' ? 'Ajouter ' + masse(g) + ' de TAC plus (bicarbonate de sodium).' : null,
        apres: 'Attendre 6 h, filtration en marche, puis remesurer le pH.',
        attente: 6, achat: etat !== 'ok' ? [{ cle: 'tacp', nom: 'TAC plus (bicarbonate de sodium)', q: g, unite: 'g' }] : []
      };
    }
    if (etat === 'high') {
      var eq = Calc.tacMoins(V, v.tac, v.tacCible);
      var a = doseAcide(eq, v);
      return {
        etat: etat,
        html: '<p class="dose">Environ ' + a.txt + ' de pH moins au total</p><p class="sub">' + majuscule(a.nom) +
          ', pour baisser le TAC de ' + enU('tac', v.tac) + ' à ' + enU('tac', v.tacCible) + ', en plusieurs fois : descendez le pH vers 7,0, ' +
          'aérez l’eau (cascade, buses vers la surface) pour le faire remonter, puis recommencez. Ne descendez pas sous 7,0.</p>',
        detail: conv.concat([
          'Écart : ' + nf(v.tac) + ' − ' + nf(v.tacCible) + ' = ' + nf(-ecart) + ' mg/L de CaCO₃, soit ' + nf(-ecart) + ' ÷ 50,04 = ' +
            nf(-ecart / 50.04, 3) + ' mmol/L d’acide (l’aération chasse le CO₂ formé, le pH revient sans que le TAC remonte).',
          'Total : ' + nf(-ecart / 50.04, 3) + ' mmol/L × ' + nf(V * 1000, 0) + ' L = ' + nf(eq, 2) + ' mol.',
          a.ligne
        ]),
        todo: 'Baisser le TAC : environ ' + a.txt + ' de pH moins au total, en plusieurs fois avec aération entre deux, sans descendre sous pH 7,0.',
        apres: GANTS + ' Remesurer le pH après chaque apport.',
        attente: 6, achat: [a.achat]
      };
    }
    return {
      etat: etat,
      html: '<p class="dose">Rien à ajouter</p><p class="sub">Le TAC est dans la plage conseillée.' +
        (ecart < 0 ? ' Le pH moins le fera baisser peu à peu.' : '') + '</p>',
      detail: ['Mesure ' + enU('tac', v.tac) + ', plage conseillée ' + plage('tac', 80, 120) + ' : aucune correction.']
    };
  }

  // ---------- Dureté et équilibre (indice de saturation) ----------
  var TH_MINI = 100, TH_MAXI = 300, SI_BAS = -0.5, SI_HAUT = 0.5, SI_TRES_BAS = -1;
  function sens(si) { return si < SI_TRES_BAS ? 'agressive' : si < SI_BAS ? 'un peu agressive' : si > SI_HAUT ? 'entartrante' : 'équilibrée'; }
  function calcTh(v) {
    var refuse = refus(v, 'th');
    if (refuse) return refuse;
    if (!(v.volume > 0)) return vide('Saisissez le volume du bassin.');
    if (isNaN(v.th)) return vide('Saisissez la dureté calcique (TH, dans « Autres mesures ») pour l’équilibre de l’eau.');
    if (isNaN(v.thCible)) return manque('Saisissez le TH visé.', 'th-cible');
    var V = v.volume, detail = conversion('th', v.th, v.thCible), notes = [];
    var temp = isNaN(v.temp) ? 25 : v.temp;
    var stab = isNaN(v.stab) ? 0 : v.stab;
    var selGL = !isNaN(v.sel) ? v.sel : (!isNaN(v.selCible) ? v.selCible : 0);
    var si = NaN, siV = NaN;
    if (!isNaN(v.ph) && !isNaN(v.tac)) {
      if (isNaN(v.temp)) notes.push((v.pb.temp ? 'Température à vérifier' : 'Température non saisie') + ' : 25 °C pris par défaut. L’eau chaude entartre plus : saisissez-la pour un indice juste.');
      var r = Calc.saturation({ pH: v.ph, tac: v.tac, stab: stab, temp: temp, sel: selGL, ca: v.th });
      si = r.si;
      detail.push('Constantes à ' + nf(temp, 1) + ' °C : log Ksp de la calcite = ' + nf(r.logKsp, 2) + ' (Plummer et Busenberg) ; coefficient d’activité des ions doubles ' +
        nf(r.k.g2, 3) + ' (Davies, force ionique ' + nf(r.k.I, 3) + ' mol/L).');
      detail.push('Calcium : ' + enBase('th', v.th) + ' ÷ 100,09 = ' + mmol(r.ca) + ' ; carbonate au pH ' + nf(v.ph) + ' et au TAC ' + approx('tac', v.tac) +
        ' (stabilisant déduit) : ' + nf(r.co3 * 1e6, 1) + ' µmol/L.');
      detail.push('Indice = log(activité du calcium × activité du carbonate ÷ Ksp) = ' + signe(si) + ' : eau ' + sens(si) + '.');
      if (!isNaN(v.phCible) && !isNaN(v.tacCible) && (Math.abs(v.phCible - v.ph) >= 0.05 || Math.abs(v.tacCible - v.tac) >= 5)) {
        siV = Calc.saturation({ pH: v.phCible, tac: v.tacCible, stab: stab, temp: temp, sel: selGL, ca: v.th }).si;
        detail.push('Au pH ' + nf(v.phCible) + ' et au TAC ' + approx('tac', v.tacCible) + ' visés : indice ' + signe(siV) + '.');
      }
    }
    // L'équilibre qui compte : celui d'après les corrections du pH et du TAC, qui passent avant
    var siRef = !isNaN(siV) ? siV : si;
    var phrase = isNaN(si) ? '' : 'Indice de saturation ' + signe(si) + ' : eau ' + sens(si) +
      (isNaN(siV) ? '' : ' ; ' + signe(siV) + ' au pH et au TAC visés') + '.';
    // Agressive : à corriger quand la dureté est sous la plage ou l'indice sous −1. Entre −1 et −0,5 avec
    // une dureté dans la plage, c'est le cas courant à pH 7,2 : signalé sans étape à faire.
    var etat, libelle, unPeu = false;
    if (!isNaN(siRef)) {
      if (siRef < SI_BAS) {
        unPeu = v.th >= TH_MINI && siRef >= SI_TRES_BAS;
        etat = unPeu ? 'ok' : 'low';
        libelle = unPeu ? 'Un peu agressive' : siRef >= SI_TRES_BAS ? 'Trop douce' : 'Agressive';
      } else {
        etat = siRef > SI_HAUT ? 'high' : 'ok';
        libelle = etat === 'high' ? 'Entartrante' : 'Équilibrée';
      }
    } else {
      etat = v.th < TH_MINI ? 'low' : v.th > TH_MAXI ? 'high' : 'ok';
      notes.push('Saisissez le pH et le TAC pour l’indice de saturation.');
    }
    var titre, sub, todo = null, apres = '', achat = [];
    if (unPeu) {
      titre = 'Eau un peu agressive';
      sub = phrase + ' Rien d’urgent avec une dureté dans la plage : si les joints ou le liner s’abîment, visez le haut des plages du pH (7,4) et du TAC.';
    } else if (etat === 'low' && v.th < v.thCible) {
      var g = Calc.calcium(V, v.th, v.thCible);
      titre = 'Ajouter ' + masse(g) + ' de chlorure de calcium';
      sub = 'TH plus (chlorure de calcium anhydre), pour passer de ' + enU('th', v.th) + ' à ' + enU('th', v.thCible) +
        '. En paillettes dihydratées (77 %), comptez un tiers de plus. ' + phrase;
      detail.push('Chlorure de calcium anhydre (110,98 g/mol) : 1 mmol de calcium = 100,09 mg de CaCO₃, donc 110,98 ÷ 100,09 = 1,11 g par m³ et par mg/L ; ' +
        nf(v.thCible - v.th) + ' × 1,11 × ' + nf(V) + ' m³ = ' + masse(g) + '.');
      todo = 'Ajouter ' + masse(g) + ' de chlorure de calcium (TH plus) : eau ' + (isNaN(siRef) || siRef >= SI_TRES_BAS ? 'trop douce' : 'agressive') + '.';
      apres = 'Dissous peu à peu dans un seau d’eau (il chauffe), versé devant les buses de refoulement ; attendre 6 h.';
      achat = [{ cle: 'cacl2', nom: 'chlorure de calcium (TH plus)', q: g, unite: 'g' }];
    } else if (etat === 'low') {
      titre = 'Eau agressive';
      sub = phrase + ' La dureté est déjà au niveau visé : visez le haut des plages du pH (7,4) et du TAC (100 à 120 mg/L) pour équilibrer l’eau.';
      todo = 'Eau agressive : viser le haut des plages du pH (7,4) et du TAC.';
    } else if (etat === 'high') {
      titre = 'Eau entartrante';
      sub = phrase + (v.th > TH_MAXI ? ' La dureté est haute : renouvelez une partie de l’eau avec une eau moins calcaire, ou utilisez un séquestrant calcaire.'
        : ' Ramenez le pH et le TAC vers leur cible.') + ' Si la cellule de l’électrolyseur blanchit, détartrez-la (vinaigre blanc ou détartrant).';
      todo = 'Eau entartrante : ' + (v.th > TH_MAXI ? 'eau neuve moins calcaire ou séquestrant calcaire, ' : 'pH et TAC vers leur cible, ') + 'cellule de l’électrolyseur à surveiller.';
    } else {
      titre = isNaN(si) ? 'Dureté dans la plage' : 'Eau équilibrée';
      sub = phrase || ('Dureté dans la plage conseillée (' + plage('th', TH_MINI, TH_MAXI) + ').');
    }
    return {
      etat: etat, libelle: libelle,
      html: '<p class="dose">' + titre + '</p><p class="sub">' + sub + '</p>' + notes.map(note).join(''),
      detail: detail, todo: todo, apres: apres, attente: 6, achat: achat
    };
  }

  // ---------- Filtration ----------
  // Règle courante : la température de l'eau ÷ 2, en heures par jour ; hivernage actif sous 12 °C.
  function calcFiltration(v) {
    if (isNaN(v.temp)) return null;
    var hiver = v.temp < 12;
    var reco = hiver ? 4 : Math.min(24, Math.max(4, Math.round(v.temp) / 2));
    var h = v.clHeures;
    var etat = !(h > 0) ? 'low' : Math.abs(h - reco) <= 1 ? 'ok' : h < reco ? 'low' : 'high';
    var pourquoi = hiver ? 'hivernage actif, eau sous 12 °C' : 'température ' + nf(v.temp, 1) + ' °C ÷ 2';
    return {
      etat: etat, reco: reco, html: '', detail: [],
      texte: 'Filtration conseillée : ' + duree(reco) + ' par jour (' + pourquoi + ').',
      todo: etat === 'ok' ? null : 'Filtrer ' + duree(reco) + ' par jour (' + pourquoi + ')' + (h > 0 ? ' au lieu de ' + duree(h) : '') + '.',
      apres: v.temp < 15 ? 'Sous 15 °C, la plupart des électrolyseurs produisent peu ou s’arrêtent.' : 'Durée à régler dans « Mes produits et mon électrolyseur ».'
    };
  }

  // ---------- Entretien périodique ----------
  // Sel et stabilisant partent avec l'eau renouvelée (lavages du filtre, éclaboussures, débordements) :
  // le sel ajouté par an donne la part d'eau renouvelée, donc la perte de stabilisant. Le pH moins
  // compense chaque semaine la remontée due à l'électrolyse (dégazage du CO₂).
  var PERIODE = { 1: 'tous les mois', 2: 'tous les 2 mois', 3: 'tous les 3 mois', 4: 'tous les 4 mois', 6: 'tous les 6 mois' };
  function calcEntretien(v) {
    var V = v.volume, mois = v.entMois;
    var quand = PERIODE[mois] || 'tous les ' + mois + ' mois';
    var sur = mois === 1 ? 'sur un mois' : 'sur ' + mois + ' mois';
    var blocs = [], detail = [], notes = [];
    var avecStab = v.stabCible > 0;
    var tips = [
      '<strong>Sans mesure :</strong> le pH moins chaque semaine, le sel et le stabilisant ' + quand + '.',
      '<strong>Toutes les 2 semaines :</strong> pH et chlore libre à la bandelette. Si le pH reste au-dessus de 7,4, ' +
        'augmentez la remontée saisie ; s’il descend sous 7,0, réduisez-la. Si le chlore baisse, montez la production de l’électrolyseur.',
      '<strong>À chaque ajout de sel :</strong> une analyse complète (sel, stabilisant, TAC, phosphates, dureté), corrigée avec les cartes ci-dessus ' +
        'et enregistrée dans le journal. Si le sel mesuré reste bas ou monte d’un ajout à l’autre, ajustez le nombre de sacs par an.'
    ];
    if (v.selCible > 0) {
      tips.push('<strong>Après un débordement ou une vidange partielle :</strong> par m³ d’eau neuve, ' + nf(v.selCible, 2) + ' kg de sel' +
        (avecStab ? ' et ' + masse(Calc.stabilisant(1, 0, v.stabCible, PURETE_STAB)) + ' de stabilisant' : '') + ', sans attendre la date prévue.');
    }
    if (!(V > 0)) return { vide: true, html: '<p class="sub">' + texteVolume(v) + '</p>', detail: [], tips: tips };

    // Sel et stabilisant
    if (!(v.entSel >= 0)) {
      blocs.push('<p class="sub">Saisissez le sel ajouté par an pour les doses de sel et de stabilisant.</p>');
    } else if (!(v.selCible > 0)) {
      blocs.push('<p class="sub">Saisissez le sel visé (carte Sel) pour les doses de sel et de stabilisant.</p>');
    } else if (v.entSel === 0) {
      blocs.push('<p class="sub">Aucun sel ajouté par an : pas d’ajout périodique de sel ni de stabilisant.</p>');
    } else {
      var kgAn = v.entSel * SAC_SEL, stock = v.selCible * V;
      var r = Calc.renouvellement(kgAn, V, v.selCible);
      var kg = kgAn * mois / 12, sacs = kg / SAC_SEL;
      var selMin = Math.max(0, v.selCible - kg / V), selMinAn = Math.max(0, v.selCible - kgAn / V);
      detail.push('Le sel ne s’use pas : l’électrolyseur le change en chlore, qui redevient du sel. Il ne part qu’avec l’eau ' +
        '(lavages du filtre, éclaboussures, débordements, vidanges), et le stabilisant avec lui.');
      detail.push('Sel ajouté par an : ' + nf(v.entSel) + ' × 25 kg = ' + nf(kgAn, 1) + ' kg. Au taux visé (' + enBase('sel', v.selCible) +
        '), le bassin en contient ' + nf(v.selCible, 3) + ' × ' + nf(V) + ' m³ = ' + nf(stock, 1) + ' kg (1 g/L dans 1 m³ = 1 kg).');
      detail.push('Eau renouvelée par an : ' + nf(kgAn, 1) + ' ÷ ' + nf(stock, 1) + ' = ' + pct(r, 1) + ' du bassin, soit ' + nf(r * V, 1) + ' m³.');
      detail.push('Sel ' + quand + ' : ' + nf(kgAn, 1) + ' kg × ' + mois + ' ÷ 12 = ' + nf(kg, 1) + ' kg, soit ' + nf(sacs, 2) + ' sac' + (sacs >= 2 ? 's' : '') + ' de 25 kg.');
      var dose = majuscule(quand) + ' : ' + nf(kg, 1) + ' kg de sel';
      var sub = 'Sel : ' + nf(sacs, 2) + ' sac' + (sacs >= 2 ? 's' : '') + ' de 25 kg, électrolyseur arrêté jusqu’à dissolution.';
      var avant = 'le sel n’est descendu qu’à ' + approx('sel', selMin), avantAn = approx('sel', selMinAn);
      if (avecStab) {
        var perteAn = r * v.stabCible, perte = perteAn * mois / 12;
        var g = Calc.stabilisant(V, 0, perte, PURETE_STAB);
        var stabMin = Math.max(0, v.stabCible - perte), stabMinAn = Math.max(0, v.stabCible - perteAn);
        detail.push('Stabilisant parti avec la même eau : ' + pct(r, 1) + ' × ' + nf(v.stabCible) + ' mg/L = ' + nf(perteAn, 2) +
          ' mg/L par an, soit ' + nf(perteAn, 2) + ' × ' + mois + ' ÷ 12 = ' + nf(perte, 2) + ' mg/L ' + quand + '.');
        detail.push('Stabilisant ' + quand + ' : ' + nf(perte, 2) + ' mg/L × ' + nf(V) + ' m³ = ' + nf(perte * V, 1) +
          ' g pur, ÷ 0,99 = ' + masse(g) + ' d’acide cyanurique à ' + PURETE_STAB + ' %.');
        detail.push('Juste avant l’ajout : sel ' + nf(v.selCible, 3) + ' − ' + nf(kg, 1) + ' ÷ ' + nf(V) + ' = ' + nf(selMin, 3) +
          ' g/L, stabilisant ' + nf(v.stabCible) + ' − ' + nf(perte, 2) + ' = ' + nf(stabMin, 1) + ' mg/L. Avec un seul ajout par an : ' +
          nf(selMinAn, 3) + ' g/L et ' + nf(stabMinAn, 1) + ' mg/L.');
        dose += ' et ' + masse(g) + ' de stabilisant';
        sub += ' Stabilisant : acide cyanurique ' + PURETE_STAB + ' %, en chaussette dans le skimmer.';
        avant += ' et le stabilisant à ' + approx('stab', stabMin);
        avantAn += ' et ' + approx('stab', stabMinAn);
      } else {
        detail.push('Juste avant l’ajout : sel ' + nf(v.selCible, 3) + ' − ' + nf(kg, 1) + ' ÷ ' + nf(V) + ' = ' + nf(selMin, 3) +
          ' g/L ; avec un seul ajout par an : ' + nf(selMinAn, 3) + ' g/L.');
        sub += ' Stabilisant : saisissez le taux visé (carte Stabilisant) pour sa dose.';
      }
      blocs.push('<p class="dose">' + dose + '</p><p class="sub">' + sub + '</p><p class="sub">Juste avant chaque ajout, ' + avant +
        ', contre ' + avantAn + ' avec un seul ajout par an.</p>');
      if (r > 0.75) notes.push('Cela fait ' + pct(r) + ' de l’eau renouvelée par an : c’est beaucoup. Vérifiez les fuites et la durée des lavages du filtre.');
    }

    // pH moins, chaque semaine
    var phV = isNaN(v.phCible) ? 7.2 : v.phCible;
    if (isNaN(v.entPh)) {
      blocs.push('<p class="sub">Saisissez la remontée du pH par semaine pour la dose de pH moins.</p>');
    } else if (v.entPh <= 0) {
      blocs.push('<p class="dose">Pas de pH moins régulier</p><p class="sub">Le pH ne remonte pas d’une semaine à l’autre.</p>');
    } else {
      var tacSrc = v.tacCible > 0 ? 'visé' : (v.tac > 0 ? 'mesuré' : 'par défaut');
      var tac = v.tacCible > 0 ? v.tacCible : (v.tac > 0 ? v.tac : 90);
      var stab = avecStab ? v.stabCible : 0;
      var temp = isNaN(v.temp) ? 25 : v.temp;
      var selGL = v.selCible > 0 ? v.selCible : 0;
      var haut = phV + v.entPh;
      var rp = Calc.ph({ pH: haut, cible: phV, tac: tac, stab: stab, temp: temp, sel: selGL });
      var eq = rp.acide * V * 1000;
      var a = doseAcide(eq, v);
      var semaines = Math.round(mois * 52 / 12);
      var total = a.q * semaines;
      var totalTxt = a.unite === 'g' ? masse(total) : volumeL(total);
      var baisseTac = rp.acide * Calc.CACO3_EQ * 1000;   // mg/L de TAC par semaine
      detail.push('pH moins : chaque semaine, le pH remonte de ' + nf(v.entPh) + ' et revient de ' + nf(haut) + ' à ' + nf(phV) +
        '. Calcul au TAC ' + tacSrc + ' (' + enBase('tac', tac) + '), avec ' + nf(stab) + ' mg/L de stabilisant et ' + nf(selGL, 2) +
        ' g/L de sel, à ' + nf(temp, 1) + ' °C (modèle de la carte pH).');
      detail.push('Alcalinité : ' + mmol(rp.alk0) + ' à pH ' + nf(haut) + ', ' + mmol(rp.alk1) + ' à pH ' + nf(phV) + ' ; acide : ' +
        mmol(rp.acide) + ' × ' + nf(V * 1000, 0) + ' L = ' + nf(eq, 2) + ' mol par semaine.');
      detail.push(a.ligne);
      detail.push(majuscule(sur) + ' (' + semaines + ' semaines) : ' + semaines + ' × ' + a.txt + ' = ' + totalTxt + '.');
      detail.push('L’acide retire autant de TAC : ' + nf(rp.acide * 1000, 3) + ' mmol/L × 50,04 = ' + nf(baisseTac, 1) + ' mg/L par semaine, soit ' +
        nf(baisseTac * semaines, 0) + ' mg/L ' + sur + ' sans eau neuve.');
      blocs.push('<p class="dose">Chaque semaine : ' + a.txt + ' de pH moins</p><p class="sub">' + majuscule(a.nom) +
        ', pour ramener le pH de ' + nf(haut) + ' à ' + nf(phV) + '. Soit ' + totalTxt + ' ' + sur +
        ', à verser semaine après semaine : d’un coup, le pH chuterait.</p>');
      notes.push('Le pH moins consomme du TAC : environ ' + approx('tac', baisseTac) + ' par semaine, jusqu’à ' +
        approx('tac', baisseTac * semaines) + ' ' + sur + ' (moins avec l’eau neuve, qui en rapporte). ' +
        'Mesurez le TAC à chaque ajout de sel et remontez-le avec la carte TAC.');
    }
    return {
      vide: !detail.length,
      html: blocs.map(function (b) { return '<div class="bloc">' + b + '</div>'; }).join('') + notes.map(note).join(''),
      detail: detail, tips: tips
    };
  }
  function afficherEntretien(v) {
    var r = calcEntretien(v);
    var li = function (l) { return '<li>' + l + '</li>'; };
    var res = $('r-ent');
    res.className = 'ui-alert result' + (r.vide ? ' empty' : '');
    res.innerHTML = icone(r.vide ? 'i-info' : 'i-calendrier') + r.html;
    $('ent-tips').innerHTML = r.tips.map(li).join('');
    $('d-ent').innerHTML = r.detail.map(li).join('') || '<li>Saisissez le volume, le sel ajouté par an et la remontée du pH pour voir le calcul.</li>';
    // Estimations tirées du journal, proposées pour les champs de l'entretien
    var e = estimations(v), parts = [];
    var ligne = function (texte, id, val) {
      return '<div class="row"><span>' + texte + '</span>' + ($(id).value === val ? '' :
        '<button type="button" class="ui-btn ui-btn--outline ui-btn--sm" data-estim="' + id + '" data-val="' + val + '">Utiliser</button>') + '</div>';
    };
    if (!isNaN(e.ph)) {
      var ph = String(Math.round(e.ph * 20) / 20).replace('.', ',');
      parts.push(ligne('Le pH monte d’environ ' + ph + ' par semaine.', 'ent-ph', ph));
    }
    if (!isNaN(e.sel)) {
      var sel = String(Math.round(e.sel * 2) / 2).replace('.', ',');
      parts.push(ligne('Le sel baisse d’environ ' + sel + ' sac' + (e.sel >= 2 ? 's' : '') + ' de 25 kg par an.', 'ent-sel', sel));
    }
    $('ent-estim').hidden = !parts.length;
    $('ent-estim').innerHTML = parts.length ? '<strong>D’après votre journal</strong> (estimation, entre deux analyses rapprochées) :' + parts.join('') : '';
  }

  // ---------- Volume ----------
  function calcVolume() {
    var forme = $('vol-forme').value;
    $('vol-l-wrap').hidden = $('vol-w-wrap').hidden = !(forme === 'rect' || forme === 'ovale');
    $('vol-d-wrap').hidden = forme !== 'rond';
    $('vol-s-wrap').hidden = forme !== 'libre';
    var pmin = nombre('vol-pmin'), pmax = nombre('vol-pmax');
    if (isNaN(pmax)) pmax = pmin;
    if (isNaN(pmin)) pmin = pmax;
    var p = (pmin + pmax) / 2, surf = NaN, txt, dims;
    if (forme === 'rond') {
      var d = nombre('vol-d');
      surf = Math.PI * d * d / 4;
      txt = 'π × ' + nf(d) + '² ÷ 4';
      dims = ['vol-d'];
    } else if (forme === 'libre') {
      surf = nombre('vol-s');
      txt = nf(surf) + ' m²';
      dims = ['vol-s'];
    } else {
      var l = nombre('vol-l'), w = nombre('vol-w');
      surf = forme === 'ovale' ? Math.PI * l * w / 4 : l * w;
      txt = forme === 'ovale' ? 'π × ' + nf(l) + ' × ' + nf(w) + ' ÷ 4' : nf(l) + ' × ' + nf(w);
      dims = ['vol-l', 'vol-w'];
    }
    var V = surf * p;
    var out = $('vol-out'), btn = $('vol-use');
    var negatif = dims.concat(['vol-pmin', 'vol-pmax']).some(function (id) { return nombre(id) < 0; });
    out.classList.remove('calcule');   // consigne ; « calcule » : le volume obtenu, en gras
    if (negatif) {
      out.textContent = 'Une dimension ne peut pas être négative : corrigez la saisie.';
      btn.disabled = true;
    } else if (V > 0) {
      out.textContent = 'Volume : ' + txt + ' × ' + nf(p, 2) + ' m de profondeur moyenne = ' + nf(V, 1) + ' m³';
      out.classList.add('calcule');
      btn.disabled = false;
      btn.dataset.v = String(Math.round(V * 10) / 10).replace('.', ',');
    } else {
      out.textContent = 'Saisissez les dimensions. Profondeur moyenne = (mini + maxi) ÷ 2 ; un fond plat n’a besoin que d’une profondeur.';
      btn.disabled = true;
    }
  }

  // ---------- Verdict de baignade ----------
  // Chlore libre et pH (et chloramines si le chlore total est saisi) : possible, à surveiller, déconseillée
  function verdict(v) {
    if (isNaN(v.cl) || isNaN(v.ph)) {
      return { etat: 'empty', titre: 'Baignade : mesurez le chlore libre et le pH', texte: 'Le verdict s’affiche avec ces deux mesures.' };
    }
    var grave = 0, raisons = [];
    var ajoute = function (g, t) { grave = Math.max(grave, g); raisons.push(t); };
    if (v.cl < 0.5) ajoute(2, 'chlore libre à ' + enU('cl', v.cl) + ' : l’eau n’est plus désinfectée');
    else if (v.cl > 5) ajoute(2, 'chlore libre à ' + enU('cl', v.cl) + ', irritant');
    else if (v.cl < 1) ajoute(1, 'chlore libre un peu bas');
    else if (v.cl > 3) ajoute(1, 'chlore libre un peu haut');
    if (v.ph < 6.8 || v.ph > 8) ajoute(2, 'pH à ' + nf(v.ph) + ' : l’eau irrite et le chlore agit mal');
    else if (v.ph < 7 || v.ph > 7.6) ajoute(1, 'pH à ' + nf(v.ph) + ', hors de la plage');
    var cc = !isNaN(v.clTotal) && v.clTotal >= v.cl ? v.clTotal - v.cl : NaN;
    if (cc > 1) ajoute(2, 'chloramines (' + enU('cl', cc, 1) + ')');
    else if (cc > 0.6) ajoute(1, 'chloramines (' + enU('cl', cc, 1) + ')');
    if (!grave) return { etat: 'ok', titre: 'Baignade possible', texte: 'Chlore libre et pH dans leur plage.' };
    return {
      etat: grave === 2 ? 'bad' : 'low',
      titre: grave === 2 ? 'Baignade déconseillée' : 'Baignade possible, à surveiller',
      texte: majuscule(raisons.join(' ; ')) + '.'
    };
  }
  function afficherVerdict(vd) {
    var el = $('baignade');
    el.className = 'ui-alert result verdict ' + vd.etat;
    el.innerHTML = icone(vd.etat === 'ok' ? 'i-vagues' : ICONE[vd.etat]) + '<p class="dose">' + vd.titre + '</p><p class="sub">' + vd.texte + '</p>';
  }

  // ---------- « À faire, dans l'ordre » ----------
  // Étapes numérotées (paramètres à corriger ou à vérifier), avec l'attente et la précaution, une case
  // « Fait » horodatée ; les paramètres corrects tiennent en une ligne à la fin.
  var textesListe = {};
  function dose(e) { return texteBrut((e.html.match(/<p class="dose">([\s\S]*?)<\/p>/) || [])[1] || ''); }
  function quandFait(f, e) {
    return 'Fait ' + moment(f.t) + '.' + (e.attente > 0 ? ' Étape suivante possible ' + moment(f.t + e.attente * 36e5) + '.' : '');
  }
  function listeActions(v, res) {
    var ligne = function (etat, contenu, cls) {
      return '<li class="ui-alert ' + etat + (cls ? ' ' + cls : '') + '">' + icone(ICONE[etat]) + contenu + '</li>';
    };
    textesListe = {};
    if (!(v.volume > 0)) {
      return { html: ligne(v.pb.volume ? 'invalide' : 'empty', '<p class="r-txt">' + texteVolume(v) + '</p>' +
        (v.pb.volume ? '<div class="r-btns">' + boutonChamp('volume') + '</div>' : '')), etapes: [], corrects: [] };
    }
    var mesures = res.filter(function (r) { return r[1].etat !== 'empty'; });
    if (!mesures.length) return { html: ligne('empty', '<p class="r-txt">Saisissez vos mesures : les doses s’affichent ici.</p>'), etapes: [], corrects: [] };
    var etapes = mesures.filter(function (r) { return r[1].etat !== 'ok'; });
    var corrects = mesures.filter(function (r) { return r[1].etat === 'ok'; });
    var faits = lireJson(CLE_FAITS, {});
    var html = etapes.map(function (r, i) {
      var p = r[0], e = r[1];
      var texte = e.todo || (dose(e) + '.');
      textesListe[p] = texte;
      var nom = $('c-' + p) ? '<a class="adv" href="#c-' + p + '">' + r[2] + '</a><span class="simple">' + r[2] + '</span>' : r[2];
      var f = faits[p] && faits[p].sig === texte ? faits[p] : null;
      var caseFait = e.etat !== 'invalide' && p !== 'filt'
        ? '<label class="fait"><input type="checkbox" data-fait="' + p + '"' + (f ? ' checked' : '') + '>Fait</label>' +
          (f ? '<p class="fait-quand">' + quandFait(f, e) + '</p>' : '')
        : '';
      return ligne(e.etat, '<div class="r-head"><span class="r-num" aria-hidden="true">' + (i + 1) + '</span><span class="r-nom">' + nom +
        '</span><span class="' + badge(e.etat) + '">' + (e.libelle || LIBELLE[e.etat]) + '</span></div>' +
        '<p class="r-txt">' + texte + '</p>' + (e.apres ? '<p class="r-apres">' + e.apres + '</p>' : '') +
        (e.boutons ? '<div class="r-btns">' + e.boutons + '</div>' : '') + caseFait, f ? 'est-fait' : '');
    }).join('');
    if (corrects.length) {
      html += ligne('ok', '<p class="r-txt"><strong>Déjà correct :</strong> ' + corrects.map(function (r) { return r[2]; }).join(', ') + '.</p>');
    }
    return { html: html, etapes: etapes, corrects: corrects };
  }
  function noterFait(p, coche) {
    var faits = lireJson(CLE_FAITS, {});
    if (coche && textesListe[p]) faits[p] = { t: Date.now(), sig: textesListe[p] };
    else delete faits[p];
    ecrireJson(CLE_FAITS, faits);
    mettreAJour();
    var el = document.querySelector('[data-fait="' + p + '"]');
    if (el) el.focus();
  }

  // Liste de courses : quantités additionnées par produit (pH moins du TAC et du pH, etc.)
  function achats(etapes) {
    var tot = {}, ordre = [];
    etapes.forEach(function (r) {
      (r[1].achat || []).forEach(function (a) {
        if (!(a.q > 0)) return;
        if (!tot[a.cle]) { tot[a.cle] = { nom: a.nom, q: 0, unite: a.unite }; ordre.push(a.cle); }
        tot[a.cle].q += a.q;
      });
    });
    return ordre.map(function (k) {
      var a = tot[k];
      if (a.unite === 'kg') {
        var sacs = Math.ceil(a.q / SAC_SEL);
        return majuscule(a.nom) + ' : ' + nf(a.q, 1) + ' kg, soit ' + sacs + ' sac' + (sacs > 1 ? 's' : '') + ' de 25 kg';
      }
      return majuscule(a.nom) + ' : ' + (a.unite === 'g' ? masse(a.q) : a.unite === 'mL' ? volumeL(a.q / 1000) : volumeL(a.q));
    });
  }
  // Texte de la liste, pour la copier ou la partager (message, note, magasin)
  var derniereListe = { etapes: [], corrects: [] };
  function texteListe() {
    var v = lire();
    var lignes = ['Piscine' + (v.volume > 0 ? ' de ' + nf(v.volume) + ' m³' : '') + ', le ' +
      new Date().toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })];
    var vd = verdict(v);
    if (vd.etat !== 'empty') lignes.push(vd.titre + '. ' + vd.texte);
    if (derniereListe.etapes.length) {
      lignes.push('', 'À faire, dans l’ordre :');
      derniereListe.etapes.forEach(function (r, i) {
        lignes.push((i + 1) + '. ' + r[2] + ' : ' + texteBrut(textesListe[r[0]] || '') + (r[1].apres ? ' ' + texteBrut(r[1].apres) : ''));
      });
    }
    if (derniereListe.corrects.length) lignes.push('', 'Déjà correct : ' + derniereListe.corrects.map(function (r) { return r[2]; }).join(', ') + '.');
    var courses = achats(derniereListe.etapes);
    if (courses.length) {
      lignes.push('', 'Liste de courses :');
      courses.forEach(function (c) { lignes.push('- ' + c); });
    }
    return lignes.join('\n');
  }

  // ---------- Journal des analyses ----------
  // Une entrée par analyse enregistrée : date et mesures en unité de base, gardées sur l'appareil.
  var COLONNES = [
    { id: 'ph', nom: 'pH', plage: function () { return [7, 7.4]; } },
    { id: 'cl', nom: 'Chlore libre', p: 'cl', plage: function () { return [1, 3]; } },
    { id: 'clTotal', nom: 'Chlore total', p: 'cl' },
    { id: 'sel', nom: 'Sel', p: 'sel', plage: function (v) { return v.selCible > 0 ? [v.selCible - 0.5, v.selCible + 1] : [3.5, 5]; } },
    { id: 'stab', nom: 'Stabilisant', p: 'stab', plage: function () { return [20, 50]; } },
    { id: 'phos', nom: 'Phosphates', p: 'phos', plage: function () { return [0, 100]; } },
    { id: 'tac', nom: 'TAC', p: 'tac', plage: function () { return [80, 120]; } },
    { id: 'th', nom: 'Dureté', p: 'th', plage: function () { return [TH_MINI, TH_MAXI]; } },
    { id: 'temp', nom: 'Température', unite: '°C' }
  ];
  function lireJournal() {
    var j = lireJson(CLE_JOURNAL, []);
    return (Array.isArray(j) ? j : []).filter(function (e) { return e && typeof e.t === 'number'; }).sort(function (a, b) { return a.t - b.t; });
  }
  function ecrireJournal(j) { ecrireJson(CLE_JOURNAL, j.slice(-500)); }
  function valeurJ(c, x) {
    if (c.p) return enU(c.p, x, uniteDe(c.p).d + 1);
    return nf(x, c.id === 'ph' ? 2 : 1) + (c.unite ? ' ' + c.unite : '');
  }
  function courbe(c, j, v) {
    var pts = j.filter(function (e) { return typeof e[c.id] === 'number'; });
    if (!pts.length) return '';
    var der = pts[pts.length - 1][c.id];
    var tete = '<div class="courbe"><span>' + c.nom + '</span><b>' + valeurJ(c, der) + '</b>';
    if (pts.length < 2) return tete + '<span class="mini">' + fin('Une seule analyse, le ' + dateCourte(pts[0].t)) + '</span></div>';
    var W = 100, H = 40, ys = pts.map(function (e) { return e[c.id]; });
    var pl = c.plage ? c.plage(v) : null;
    var lo = Math.min.apply(null, ys.concat(pl ? [pl[0]] : [])), hi = Math.max.apply(null, ys.concat(pl ? [pl[1]] : []));
    if (hi - lo < 1e-9) { lo -= 1; hi += 1; }
    var marge = (hi - lo) * 0.1;
    lo -= marge; hi += marge;
    var t0 = pts[0].t, dt = (pts[pts.length - 1].t - t0) || 1;
    var X = function (t) { return ((t - t0) / dt * W).toFixed(1); };
    var Y = function (y) { return (H - (y - lo) / (hi - lo) * H).toFixed(1); };
    var d = pts.map(function (e, i) { return (i ? 'L' : 'M') + X(e.t) + ' ' + Y(e[c.id]); }).join(' ');
    var bande = pl ? '<rect class="bande" x="0" width="' + W + '" y="' + Y(pl[1]) + '" height="' + (Y(pl[0]) - Y(pl[1])).toFixed(1) + '"/>' : '';
    return tete + '<svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" role="img" aria-label="' + c.nom + ' : ' + pts.length +
      ' analyses, de ' + valeurJ(c, ys[0]) + ' le ' + dateCourte(t0) + ' à ' + valeurJ(c, der) + ' le ' + dateCourte(pts[pts.length - 1].t) + '">' +
      bande + '<path class="trace" d="' + d + '"/><path class="dernier" d="M' + X(pts[pts.length - 1].t) + ' ' + Y(der) + 'h0"/></svg></div>';
  }
  function resumeEntree(e) {
    return COLONNES.filter(function (c) { return typeof e[c.id] === 'number'; }).map(function (c) {
      return c.nom + ' ' + valeurJ(c, e[c.id]);
    }).join(' · ') + (e.volume ? ' · ' + nf(e.volume) + ' m³' : '');
  }
  function afficherJournal(v) {
    var j = lireJournal();
    var intro = $('journal-intro'), derniere = $('derniere');
    if (!j.length) {
      intro.textContent = 'Enregistrez vos mesures après chaque analyse (« Enregistrer dans le journal ») : le journal trace l’évolution de chaque paramètre et estime l’entretien.';
      $('courbes').innerHTML = '';
      $('journal-liste').hidden = true;
      derniere.hidden = true;
      return;
    }
    var der = j[j.length - 1];
    var jours = Math.floor((Date.now() - der.t) / 864e5);
    intro.textContent = fin(j.length + ' analyse' + (j.length > 1 ? 's enregistrées' : ' enregistrée') +
      (j.length > 1 ? ', du ' + dateCourte(j[0].t) + ' au ' + dateCourte(der.t) : ', le ' + dateCourte(der.t))) + ' Bande verte : la plage correcte.';
    derniere.hidden = false;
    derniere.textContent = 'Dernière analyse enregistrée : ' + dateCourte(der.t) + ' (' + ilYa(jours) + ').' + (jours >= 14 ? ' Pensez à refaire une analyse.' : '');
    $('courbes').innerHTML = COLONNES.map(function (c) { return courbe(c, j, v); }).join('');
    $('journal-titre').textContent = 'Toutes les analyses (' + j.length + ')';
    $('entrees').innerHTML = j.slice().reverse().map(function (e) {
      return '<li><div class="entree-txt"><b>' + majuscule(moment(e.t)) + '</b><span>' + resumeEntree(e) + '</span></div>' +
        '<button type="button" class="ui-btn ui-btn--ghost ui-btn--sm" data-suppr="' + e.t + '" aria-label="Supprimer l’analyse du ' +
        moment(e.t) + '">Supprimer</button></li>';
    }).join('');
    $('journal-liste').hidden = false;
  }
  function mediane(l) {
    var s = l.slice().sort(function (a, b) { return a - b; }), m = Math.floor(s.length / 2);
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
  }
  // Entretien estimé : remontée du pH par semaine (analyses à 2 à 21 jours d'écart où il monte) et sel
  // perdu par an (analyses à 7 à 120 jours d'écart où il baisse). Il faut au moins deux paires.
  function estimations(v) {
    var j = lireJournal(), ph = [], sel = [];
    for (var i = 1; i < j.length; i++) {
      var a = j[i - 1], b = j[i], jours = (b.t - a.t) / 864e5;
      if (typeof a.ph === 'number' && typeof b.ph === 'number' && jours >= 2 && jours <= 21 && b.ph > a.ph) ph.push((b.ph - a.ph) / jours * 7);
      if (typeof a.sel === 'number' && typeof b.sel === 'number' && jours >= 7 && jours <= 120 && b.sel < a.sel && v.volume > 0) {
        sel.push((a.sel - b.sel) * v.volume / jours * 365 / SAC_SEL);
      }
    }
    return { ph: ph.length >= 2 ? mediane(ph) : NaN, sel: sel.length >= 2 ? mediane(sel) : NaN };
  }
  function nombreCsv(x) { return typeof x === 'number' ? String(Math.round(x * 1000) / 1000).replace('.', ',') : ''; }
  function dateCsv(t) {
    var d = new Date(t), z = function (n) { return String(n).padStart(2, '0'); };
    return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()) + ' ' + z(d.getHours()) + ':' + z(d.getMinutes());
  }

  // ---------- Mise à jour ----------
  // Mesures et cibles converties en unité de base
  function lire() {
    var b = function (p, id) { return nombre(id) * uniteDe(p).f; };
    var v = {
      volume: nombre('volume'), temp: nombre('temp'),
      ph: nombre('ph'), phCible: nombre('ph-cible'),
      phProduit: $('ph-produit').value, phPct: nombre('ph-pct'),
      cl: b('cl', 'cl'), clTotal: b('cl', 'cl-total'), clCible: b('cl', 'cl-cible'), clProd: nombre('cl-prod'), clHeures: nombre('cl-heures'),
      clProduit: $('cl-produit').value, clPct: nombre('cl-pct'),
      sel: b('sel', 'sel'), selCible: b('sel', 'sel-cible'),
      stab: b('stab', 'stab'), stabCible: b('stab', 'stab-cible'),
      phos: b('phos', 'phos'), phosCible: b('phos', 'phos-cible'),
      phosMl: nombre('phos-ml'), phosM3: nombre('phos-m3'), phosPpb: nombre('phos-ppb'),
      tac: b('tac', 'tac'), tacCible: b('tac', 'tac-cible'),
      th: b('th', 'th'), thCible: b('th', 'th-cible'),
      entSel: nombre('ent-sel'), entMois: Number($('ent-mois').value) || 3, entPh: nombre('ent-ph')
    };
    // Champs hors bornes : problème noté (v.pb, par id de champ), valeur écartée des autres calculs
    v.pb = {};
    Object.keys(BORNE_DE).forEach(function (id) {
      var cle = cleDe(id);
      var pb = probleme(id, v[cle], BORNES[BORNE_DE[id]]);
      if (pb) { v.pb[id] = pb; v[cle] = NaN; }
    });
    if (!(v.phPct > 0)) v.phPct = Number(PCT_ACIDE[v.phProduit]);
    if (!(v.clPct > 0)) v.clPct = Number(PCT_CHLORE[v.clProduit].replace(',', '.'));
    return v;
  }

  // Libellés, exemples et valeurs conseillées dans les unités choisies
  function majUnites() {
    PARAMS.forEach(function (p) {
      // Exemple avec l'espace des milliers, comme les valeurs visées (« ex. 3 500 »)
      var u = uniteDe(p);
      $(p).placeholder = 'ex. ' + nf(EXEMPLE[p] / u.f, u.d + 1);
    });
    $('cl-total').placeholder = 'ex. ' + nf(1.2 / uniteDe('cl').f, 2);
    tous('[data-unite]').forEach(function (el) { el.textContent = uniteDe(el.dataset.unite).court; });
    tous('[data-uv]').forEach(function (el) {
      var p = el.dataset.uv, a = Number(el.dataset.a);
      el.textContent = el.dataset.b ? plage(p, a, Number(el.dataset.b)) : enU(p, a, uniteDe(p).d + 1);
    });
  }

  // Sous chaque mesure : la valeur visée, un conseil, ou le message de la saisie refusée (relié au champ
  // par aria-describedby). Dans les cartes du mode avancé : la valeur mesurée rappelée.
  function majChamps(v, filt) {
    var vise = function (p, x) { return 'visé ' + (isNaN(x) ? '—' : enU(p, x)); };
    var textes = {
      volume: v.volume > 0 ? 'Enregistré sur cet appareil : inutile de le ressaisir.' : 'À saisir une fois : il reste enregistré sur cet appareil.',
      ph: 'visé ' + (isNaN(v.phCible) ? '—' : nf(v.phCible)),
      cl: vise('cl', v.clCible), sel: vise('sel', v.selCible), stab: vise('stab', v.stabCible),
      phos: vise('phos', v.phosCible), tac: vise('tac', v.tacCible), th: vise('th', v.thCible),
      'cl-total': 'chlore combiné visé : moins de ' + approx('cl', 0.6),
      temp: filt ? filt.texte : 'Facultatif : pour le pH, l’équilibre et la filtration.'
    };
    Object.keys(textes).forEach(function (id) {
      var m = $('m-' + id), pb = v.pb[id];
      if (pb) {
        var msg = message(pb, id);
        m.textContent = msg.titre + '. ' + msg.texte;
        m.classList.add('erreur');
      } else {
        m.textContent = textes[id];
        m.classList.remove('erreur');
      }
    });
    Object.keys(BORNE_DE).forEach(function (id) {
      if (v.pb[id]) $(id).setAttribute('aria-invalid', 'true'); else $(id).removeAttribute('aria-invalid');
    });
    $('m-filt').textContent = filt ? 'Conseillé : ' + duree(filt.reco) + ' par jour (' + (v.temp < 12 ? 'hivernage actif' : 'température ÷ 2') + ').'
      : 'Conseillé : la température de l’eau ÷ 2, en heures par jour.';
    var lu = function (id, txt, pb) {
      var el = $('lu-' + id);
      el.textContent = pb ? 'à vérifier' : txt || 'non saisi';
      el.classList.toggle('vide', !txt || !!pb);
    };
    lu('ph', isNaN(v.ph) ? '' : nf(v.ph), v.pb.ph);
    ['cl', 'sel', 'stab', 'phos', 'tac', 'th'].forEach(function (p) { lu(p, isNaN(v[p]) ? '' : enU(p, v[p], uniteDe(p).d + 1), v.pb[p]); });
    lu('cl-total', isNaN(v.clTotal) ? '' : enU('cl', v.clTotal, 2), v.pb['cl-total']);
  }

  // Annonce pour les lecteurs d'écran : un résumé court, après une pause de saisie (pas à chaque chiffre)
  var minuteurAnnonce, derniereAnnonce = '';
  function annoncer(t) {
    clearTimeout(minuteurAnnonce);
    minuteurAnnonce = setTimeout(function () {
      if (t === derniereAnnonce) return;
      derniereAnnonce = t;
      $('annonce').textContent = t;
    }, 1000);
  }

  // Barre fixée en bas : le nombre d'étapes, quand la liste est hors de l'écran (masquée pendant la saisie,
  // pour ne pas couvrir le champ au-dessus du clavier)
  var nbEtapes = 0, dernierVerdict = null, listeVisible = true, saisieEnCours = false;
  function majBarre() {
    var montrer = nbEtapes > 0 && !listeVisible && !saisieEnCours;
    $('barre').hidden = !montrer;
    document.body.classList.toggle('avec-barre', montrer);
    if (montrer) {
      $('barre-txt').textContent = nbEtapes + ' étape' + (nbEtapes > 1 ? 's' : '') + ' à faire' +
        (dernierVerdict && dernierVerdict.etat === 'bad' ? ' · baignade déconseillée' : '');
    }
  }

  function mettreAJour() {
    var v = lire();
    majUnites();
    $('ph-pct-label').textContent = v.phProduit === 'bisulfate' ? 'Pureté (%)' : 'Concentration (%)';
    var filt = calcFiltration(v);
    // Ordre de traitement : le TAC, puis le pH, avant la dureté et les autres produits ; le chlore en dernier
    var res = [
      ['tac', calcTac(v), 'TAC'],
      ['ph', calcPh(v), 'pH'],
      ['th', calcTh(v), 'Dureté (TH)'],
      ['stab', calcStab(v), 'Stabilisant'],
      ['sel', calcSel(v), 'Sel'],
      ['phos', calcPhos(v), 'Anti-phosphates'],
      ['cl', calcChlore(v), 'Chlore']
    ];
    res.forEach(function (r) { afficher(r[0], r[1]); });
    if (filt) res.push(['filt', filt, 'Filtration']);
    // TAC à corriger : sa correction déplace le pH (le TAC moins est lui-même du pH moins). La liste ne
    // donne donc pas de dose de pH, calculée au TAC actuel, mais demande de le remesurer ensuite.
    // La carte pH garde sa dose, avec sa mise en garde.
    var tacR = res[0][1], phR = res[1][1];
    if (tacR.todo && /^(low|high)$/.test(tacR.etat) && /^(low|high|bad)$/.test(phR.etat)) {
      phR.todo = 'Remesurer le pH après la correction du TAC.';
      phR.apres = '';
      phR.achat = [];
    }
    majChamps(v, filt);
    afficherEntretien(v);
    var liste = listeActions(v, res);
    $('resume').innerHTML = liste.html;
    derniereListe = liste;
    var vd = verdict(v);
    afficherVerdict(vd);
    dernierVerdict = vd;
    nbEtapes = liste.etapes.length;
    majBarre();
    var aucune = !liste.etapes.length && !liste.corrects.length;
    $('copier').disabled = aucune;
    $('partager').disabled = aucune;
    $('enregistrer').disabled = !MESURES.some(function (id) { return !isNaN(v[cleDe(id)]); });
    annoncer((vd.etat === 'empty' ? '' : vd.titre + '. ') + (nbEtapes
      ? nbEtapes + ' étape' + (nbEtapes > 1 ? 's' : '') + ' : ' + liste.etapes.map(function (r) { return r[2]; }).join(', ') + '.'
      : liste.corrects.length ? 'Tout est correct.' : ''));
    afficherJournal(v);
    calcVolume();
    ecrireMemoire();
  }

  // ---------- Mode simple ou avancé ----------
  var CLE_MODE = 'calculateur-piscine-mode';
  var radiosMode = tous('input[name="mode"]');
  function appliquerMode(m) {
    document.documentElement.dataset.mode = m;
    radiosMode.forEach(function (r) { r.checked = r.value === m; });
    try { localStorage.setItem(CLE_MODE, m); } catch (e) { /* stockage indisponible */ }
  }
  appliquerMode(document.documentElement.dataset.mode === 'avance' ? 'avance' : 'simple');

  // ---------- Thème commun aux outils : système, clair, sombre ----------
  var CLE_THEME = 'skazy-outils:theme';
  var boutonTheme = $('bouton-theme');
  var NOMS_THEME = {
    systeme: 'Thème : celui du système. Changer de thème',
    light: 'Thème : clair. Changer de thème',
    dark: 'Thème : sombre. Changer de thème'
  };
  var ICONES_THEME = { systeme: '#i-systeme', light: '#i-soleil', dark: '#i-lune' };
  var metasTheme = document.querySelectorAll('meta[name="theme-color"]');
  function lireTheme() {
    try {
      var t = JSON.parse(localStorage.getItem(CLE_THEME));
      return t === 'light' || t === 'dark' ? t : null;
    } catch (e) { return null; }
  }
  var theme = lireTheme();
  function appliquerTheme(t) {
    theme = t;
    if (t) document.documentElement.dataset.theme = t;
    else delete document.documentElement.dataset.theme;
    var etat = t || 'systeme';
    boutonTheme.setAttribute('aria-label', NOMS_THEME[etat]);
    boutonTheme.title = NOMS_THEME[etat];
    boutonTheme.querySelector('use').setAttribute('href', ICONES_THEME[etat]);
    metasTheme.forEach(function (m, i) { m.content = t === 'dark' ? '#0a0a0a' : t === 'light' ? '#ffffff' : (i === 0 ? '#ffffff' : '#0a0a0a'); });
  }
  boutonTheme.addEventListener('click', function () {
    var suivant = theme === null ? 'light' : theme === 'light' ? 'dark' : null;
    try {
      if (suivant) localStorage.setItem(CLE_THEME, JSON.stringify(suivant));
      else localStorage.removeItem(CLE_THEME);
    } catch (e) { /* stockage indisponible : le thème vaut pour cette visite */ }
    appliquerTheme(suivant);
  });
  addEventListener('storage', function (e) { if (e.key === CLE_THEME || e.key === null) appliquerTheme(lireTheme()); });
  addEventListener('pageshow', function (e) { if (e.persisted) appliquerTheme(lireTheme()); });
  appliquerTheme(theme);

  // ---------- Changement d'unité ----------
  // L'unité est celle de la trousse : la mesure garde le nombre saisi, lu dans la nouvelle unité
  // (3,5 reste 3,5, en g/L au lieu de ppm). Seule la valeur visée, réglée par l'appli, est convertie ;
  // tant que ce champ n'est pas retouché, sa valeur exacte est gardée (pas de dérive d'arrondi en °f, °dH…).
  var unitesActives = {};
  function noterUnites() { PARAMS.forEach(function (p) { unitesActives[p] = uniteDe(p); }); }
  function changerUnite(p, id) {
    var avant = unitesActives[p];
    $(p + '-unite').value = id;
    var apres = uniteDe(p);
    if (avant && avant.f !== apres.f) {
      var el = $(p + '-cible');
      var x = el.dataset.texte === el.value ? Number(el.dataset.base) : nombre(p + '-cible') * avant.f;
      if (!isNaN(x)) {
        el.value = texteChamp(x, apres);
        el.dataset.texte = el.value;
        el.dataset.base = String(x);
      }
    }
    unitesActives[p] = apres;
  }

  // ---------- Messages éphémères (avec « Annuler » pour ce qui efface) ----------
  var minuteurToast, annulerToast = null;
  function toast(texte, annuler) {
    $('toast').hidden = false;
    $('toast-txt').textContent = texte;
    // Aussi dans la zone d'annonce : un message qui apparaît en même temps que son bloc n'est pas toujours lu
    clearTimeout(minuteurAnnonce);
    derniereAnnonce = texte;
    $('annonce').textContent = texte;
    annulerToast = annuler || null;
    $('toast-annuler').hidden = !annuler;
    clearTimeout(minuteurToast);
    minuteurToast = setTimeout(function () { $('toast').hidden = true; annulerToast = null; }, annuler ? 8000 : 3500);
  }
  $('toast-annuler').addEventListener('click', function () {
    var f = annulerToast;
    $('toast').hidden = true;
    annulerToast = null;
    if (f) f();
  });

  // Va au champ à corriger : passe au mode avancé s'il n'existe que là, ouvre son repli
  function allerA(id) {
    var el = $(id);
    if (!el) return;
    if (el.closest('.adv') && document.documentElement.dataset.mode !== 'avance') appliquerMode('avance');
    var d = el.closest('details');
    if (d) d.open = true;
    el.focus({ preventScroll: true });
    el.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }

  // ---------- Événements ----------
  remplir(lireMemoire());
  noterUnites();
  document.addEventListener('input', function (e) {
    var t = e.target;
    if (/-unite$/.test(t.id || '') || t.name === 'mode' || t.hasAttribute('data-fait')) return;   // traités à l'événement change
    mettreAJour();
  });
  document.addEventListener('change', function (e) {
    var t = e.target, id = t.id || '';
    if (t.name === 'mode') { appliquerMode(t.value); return; }
    if (t.hasAttribute('data-fait')) { noterFait(t.getAttribute('data-fait'), t.checked); return; }
    var m = /^(\w+)-unite$/.exec(id);
    if (m) changerUnite(m[1], t.value);
    if (id === 'ph-produit') $('ph-pct').value = PCT_ACIDE[t.value];
    if (id === 'cl-produit') $('cl-pct').value = PCT_CHLORE[t.value];
    mettreAJour();
  });
  // Entrée : champ suivant de la même carte ; après la dernière mesure, la liste « À faire »
  document.addEventListener('keydown', function (e) {
    var t = e.target;
    if (e.key !== 'Enter' || !t.matches || !t.matches('input.ui-input')) return;
    var carte = t.closest('.card');
    var liste = tous('input.ui-input', carte).filter(function (el) { return el.offsetParent !== null; });
    var i = liste.indexOf(t);
    e.preventDefault();
    if (i >= 0 && i < liste.length - 1) { liste[i + 1].focus(); return; }
    t.blur();
    if (carte && carte.contains($('resume'))) $('t-afaire').scrollIntoView({ block: 'start' });
  });
  document.addEventListener('focusin', function (e) {
    saisieEnCours = !!(e.target.matches && e.target.matches('input.ui-input, select'));
    majBarre();
  });
  document.addEventListener('focusout', function () { saisieEnCours = false; setTimeout(majBarre, 0); });
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('button');
    if (!b) return;
    var d = b.dataset;
    if (d.aller) {
      allerA(d.aller);
    } else if (d.uniteP) {
      changerUnite(d.uniteP, d.uniteId);
      mettreAJour();
      toast('Mesure relue en ' + uniteDe(d.uniteP).court + ' : l’unité de la trousse est enregistrée.');
      $(d.uniteP).focus();
    } else if (d.confirmer) {
      confirmes[d.confirmer] = $(d.confirmer).value + '|' + $(d.confirmer + '-unite').value;
      mettreAJour();
    } else if (d.estim) {
      $(d.estim).value = d.val;
      mettreAJour();
      toast('Valeur du journal reprise dans l’entretien.');
    } else if (d.suppr) {
      var t = Number(d.suppr), avant = lireJournal();
      ecrireJournal(avant.filter(function (x) { return x.t !== t; }));
      mettreAJour();
      toast('Analyse supprimée du journal.', function () { ecrireJournal(avant); mettreAJour(); });
    }
  });
  $('vol-use').addEventListener('click', function () {
    if (!this.dataset.v) return;
    $('volume').value = this.dataset.v;
    mettreAJour();
    toast('Volume de ' + this.dataset.v + ' m³ enregistré.');
  });
  $('reco-reset').addEventListener('click', function () {
    $('ph-cible').value = DEFAUTS['ph-cible'];
    PARAMS.forEach(function (p) { $(p + '-cible').value = texteChamp(CIBLE[p], uniteDe(p)); });
    mettreAJour();
    toast('Valeurs visées conseillées remises.');
  });
  // Effacer les mesures du jour (volume, produits et cibles restent), avec « Annuler »
  $('effacer').addEventListener('click', function () {
    var avant = {}, faitsAvant = lireJson(CLE_FAITS, {});
    MESURES.forEach(function (id) { avant[id] = $(id).value; });
    if (MESURES.every(function (id) { return !avant[id]; })) { toast('Aucune mesure à effacer.'); return; }
    MESURES.forEach(function (id) { $(id).value = ''; });
    ecrireJson(CLE_FAITS, {});
    confirmes = {};
    mettreAJour();
    toast('Mesures effacées ; volume et produits gardés.', function () {
      MESURES.forEach(function (id) { $(id).value = avant[id]; });
      ecrireJson(CLE_FAITS, faitsAvant);
      mettreAJour();
    });
  });
  // Tout réinitialiser : volume, produits, cibles et mesures ; le journal est gardé
  $('reset').addEventListener('click', function () {
    if (!confirm('Tout réinitialiser ? Le volume, vos produits, les valeurs visées et les mesures reviennent aux valeurs par défaut. Le journal est gardé.')) return;
    try { localStorage.removeItem(CLE); localStorage.removeItem(CLE_FAITS); } catch (e) { /* stockage indisponible */ }
    remplir(null);
    noterUnites();
    confirmes = {};
    mettreAJour();
    toast('Tout est réinitialisé ; le journal est gardé.');
  });
  $('enregistrer').addEventListener('click', function () {
    var v = lire(), e = { t: Date.now() }, n = 0;
    if (v.volume > 0) e.volume = v.volume;
    COLONNES.forEach(function (c) { if (!isNaN(v[c.id])) { e[c.id] = v[c.id]; n++; } });
    if (!n) { toast('Saisissez au moins une mesure à enregistrer.'); return; }
    ecrireJournal(lireJournal().concat([e]));
    mettreAJour();
    toast('Analyse enregistrée dans le journal.', function () {
      ecrireJournal(lireJournal().filter(function (x) { return x.t !== e.t; }));
      mettreAJour();
    });
  });
  $('copier').addEventListener('click', function () {
    var t = texteListe();
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(t).then(function () { toast('Liste copiée : collez-la dans un message ou une note.'); },
        function () { toast('Copie impossible dans ce navigateur.'); });
    } else {
      toast('Copie impossible dans ce navigateur.');
    }
  });
  if (navigator.share) {
    $('partager').hidden = false;
    $('partager').addEventListener('click', function () {
      navigator.share({ title: 'Piscine : à faire', text: texteListe() }).catch(function () { /* partage annulé */ });
    });
  }
  $('exporter').addEventListener('click', function () {
    var ids = ['volume', 'ph', 'cl', 'clTotal', 'sel', 'stab', 'phos', 'tac', 'th', 'temp'];
    var tete = ['Date', 'Volume (m³)', 'pH', 'Chlore libre (mg/L)', 'Chlore total (mg/L)', 'Sel (g/L)', 'Stabilisant (mg/L)',
      'Phosphates (ppb)', 'TAC (mg/L CaCO3)', 'Dureté calcique (mg/L CaCO3)', 'Température (°C)'];
    var lignes = [tete.join(';')].concat(lireJournal().map(function (e) {
      return [dateCsv(e.t)].concat(ids.map(function (k) { return nombreCsv(e[k]); })).join(';');
    }));
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['﻿' + lignes.join('\r\n')], { type: 'text/csv;charset=utf-8' }));
    a.download = 'journal-piscine.csv';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  });
  $('vider-journal').addEventListener('click', function () {
    var n = lireJournal().length;
    if (!confirm('Effacer tout le journal (' + n + ' analyse' + (n > 1 ? 's' : '') + ') ? Exportez-le avant pour le garder.')) return;
    try { localStorage.removeItem(CLE_JOURNAL); } catch (e) { /* stockage indisponible */ }
    mettreAJour();
    toast('Journal effacé.');
  });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) { listeVisible = es[0].isIntersecting; majBarre(); }).observe($('resume'));
  }
  mettreAJour();

  // ---------- Typographie française ----------
  // Espaces insécables à l'affichage : avant : ; ! ? » · % €, après «, entre un nombre et son unité, dans
  // « 14 h 05 ». Sur le texte et les attributs lus (aria-label, title, placeholder), au chargement puis à
  // chaque mise à jour de la page. Idempotente : un texte déjà corrigé ne change plus.
  var INSECABLE = '\u00a0';
  function typographier(t) {
    return t
      .replace(/ ([:;!?»·%€])/g, INSECABLE + '$1')
      .replace(/« /g, '«' + INSECABLE)
      .replace(/(\d) (?=\d{3}\b)/g, '$1' + INSECABLE)
      .replace(/(\d) (?=[^\s\d])/g, '$1' + INSECABLE)
      .replace(/\u00a0h (\d)/g, INSECABLE + 'h' + INSECABLE + '$1');
  }
  var ATTRIBUTS = ['aria-label', 'title', 'placeholder'];
  function corrigerTexte(n) {
    if (!n.parentElement || n.parentElement.closest('script, style, textarea, code, pre')) return;
    var c = typographier(n.data);
    if (c !== n.data) n.data = c;
  }
  function corrigerAttributs(el) {
    ATTRIBUTS.forEach(function (a) {
      var v = el.getAttribute(a);
      if (!v) return;
      var c = typographier(v);
      if (c !== v) el.setAttribute(a, c);
    });
  }
  function corrigerArbre(racine) {
    if (racine.nodeType === 3) return corrigerTexte(racine);
    if (racine.nodeType !== 1) return;
    corrigerAttributs(racine);
    racine.querySelectorAll('[aria-label], [title], [placeholder]').forEach(corrigerAttributs);
    var w = document.createTreeWalker(racine, NodeFilter.SHOW_TEXT);
    for (var n = w.nextNode(); n; n = w.nextNode()) corrigerTexte(n);
  }
  corrigerArbre(document.body);
  new MutationObserver(function (ms) {
    ms.forEach(function (m) {
      if (m.type === 'characterData') corrigerTexte(m.target);
      else if (m.type === 'attributes') corrigerAttributs(m.target);
      else m.addedNodes.forEach(corrigerArbre);
    });
  }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRIBUTS });

  // ---------- Hors connexion ----------
  // Service worker (sw.js) : la page s'ouvre sans réseau, au bord du bassin, et s'installe sur l'écran
  // d'accueil. Seulement en https (ou en local) : ouverte depuis un fichier, la page s'en passe.
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || /^(localhost|127\.0\.0\.1)$/.test(location.hostname))) {
    addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () { /* sans hors connexion */ }); });
  }
})();
