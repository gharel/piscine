(function () {
  'use strict';

  var CLE = 'calculateur-piscine-v1';
  var DEFAUTS = {
    volume: '50', temp: '28',
    'vol-forme': 'rect', 'vol-l': '', 'vol-w': '', 'vol-d': '', 'vol-pmin': '', 'vol-pmax': '',
    ph: '', 'ph-cible': '7,2', 'ph-produit': 'bisulfate', 'ph-pct': '93',
    cl: '', 'cl-prod': '20', 'cl-heures': '8', 'cl-produit': 'hypo', 'cl-pct': '65',
    sel: '', stab: '',
    phos: '', 'phos-ml': '75', 'phos-m3': '10', 'phos-ppb': '500',
    tac: '',
    'ent-sel': '2', 'ent-mois': '3', 'ent-ph': '0,2'
  };
  // Paramètres à unité au choix : valeur visée conseillée et exemple, en unité de base (voir Calc.UNITES)
  var CIBLE = { cl: 2, sel: 4, stab: 30, phos: 0, tac: 90 };
  var EXEMPLE = { cl: 0.8, sel: 3.5, stab: 15, phos: 500, tac: 110 };
  var UNITE_DEFAUT = { cl: 'mgl', sel: 'ppm', stab: 'mgl', phos: 'ppb', tac: 'mgl' };
  // Unités des saisies enregistrées avant l'arrivée du choix d'unité
  var UNITE_ANCIENNE = { cl: 'mgl', sel: 'gl', stab: 'mgl', phos: 'ppb', tac: 'mgl' };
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
  var tous = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };

  // Listes d'unités, remplies avant de relire les saisies enregistrées
  PARAMS.forEach(function (p) {
    var options = Calc.UNITES[p].liste.map(function (u) {
      return '<option value="' + u.id + '">' + (u.nom || u.court) + '</option>';
    }).join('');
    tous('#' + p + '-unite, [data-lien="' + p + '-unite"]').forEach(function (s) { s.innerHTML = options; });
  });

  var champs = tous('[data-save]');

  // ---------- Saisie et mémoire ----------
  function lireMemoire() {
    try { return JSON.parse(localStorage.getItem(CLE)) || null; } catch (e) { return null; }
  }
  function ecrireMemoire() {
    var o = {};
    champs.forEach(function (el) { o[el.id] = el.value; });
    try { localStorage.setItem(CLE, JSON.stringify(o)); } catch (e) { /* stockage indisponible */ }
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
    cl: [0, 20], sel: [0, 15], stab: [0, 300], phos: [0, 10000], tac: [0, 500]
  };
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
    if (g >= 1000) return nf(g / 1000, 2) + '\u00a0kg';
    if (g >= 10) return nf(Math.round(g), 0) + '\u00a0g';
    return nf(g, 1) + '\u00a0g';
  }
  function volumeL(L) {
    if (L >= 1) return nf(L, 2) + '\u00a0L';
    return nf(Math.round(L * 1000), 0) + '\u00a0mL';
  }
  function duree(h) {
    var min = Math.round(h * 60);
    var hh = Math.floor(min / 60), mm = min % 60;
    if (hh === 0) return mm + '\u00a0min';
    return hh + '\u00a0h' + (mm ? ' ' + String(mm).padStart(2, '0') + '\u00a0min' : '');
  }
  function majuscule(t) { return t.charAt(0).toUpperCase() + t.slice(1); }
  function de(t) { return (/^[aeiouyhéè]/i.test(t) ? 'd’' : 'de ') + t; }
  function pct(x, d) { return nf(x * 100, d === undefined ? 0 : d) + '\u00a0%'; }
  function mmol(eq) { return nf(eq * 1000, 3) + '\u00a0mmol/L'; }

  // ---------- Unités ----------
  // Les calculs se font en unité de base (chlore, stabilisant et TAC en mg/L, sel en g/L, phosphates en ppb).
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
    return nf(x / u.f, d === undefined ? u.d + 2 : d) + '\u00a0' + u.court;
  }
  function approx(p, x) { return enU(p, x, uniteDe(p).d); }
  function plage(p, a, b) {
    var u = uniteDe(p);
    return nf(a / u.f, u.d + 1) + ' à ' + enU(p, b, u.d + 1);
  }
  // « 3 500\ ppm ÷ 1 000 = 3,5\ g/L », ou la seule valeur si l'unité choisie est l'unité de base
  function enBase(p, x) {
    var u = uniteDe(p), b = nf(x, 3) + '\u00a0' + base(p);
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

  // Saisie refusée par les bornes : message pour la carte (titre, texte) et pour les listes
  function attendu(p) {
    var b = BORNES[p];
    if (p === 'volume') return 'jusqu’à ' + nf(b[1]) + '\u00a0m³';
    if (p === 'temp') return nf(b[0]) + ' à ' + nf(b[1]) + '\u00a0°C';
    if (p === 'ph') return nf(b[0]) + ' à ' + nf(b[1]);
    return plage(p, b[0], b[1]);
  }
  function message(pb, id) {
    var p = id.replace(/-cible$/, ''), vise = p !== id;
    var quoi = p === 'volume' ? 'Le volume' : p === 'temp' ? 'La température' : vise ? 'Une valeur visée' : 'Une mesure';
    if (pb === 'texte') return { titre: 'Saisie illisible', texte: 'Saisissez un nombre, avec une virgule pour les décimales.' };
    if (pb === 'nul') return { titre: 'Volume nul', texte: 'Le volume doit être supérieur à 0\u00a0m³.' };
    if (pb === 'negatif') return { titre: 'Valeur impossible', texte: quoi + ' ne peut pas être négati' + (p === 'volume' ? 'f' : 've') + ' : corrigez la saisie.' };
    return {
      titre: p === 'volume' ? 'Volume improbable, vérifiez-le' : p === 'temp' ? 'Température improbable, vérifiez-la'
        : vise ? 'Valeur visée improbable, vérifiez-la' : 'Valeur improbable, vérifiez la mesure',
      texte: 'Valeur attendue : ' + attendu(p) + '.'
    };
  }
  function texteVolume(v) {
    if (!v.pb.volume) return 'Saisissez le volume du bassin.';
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
        detail: [], todo: m.titre + '. ' + m.texte
      };
    }
    return null;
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
    chip.textContent = LIBELLE[r.etat];
    var res = $('r-' + cle);
    res.className = 'ui-alert result ' + r.etat;
    res.innerHTML = icone(ICONE[r.etat]) + r.html;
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
      texte: 'Renouveler ' + pct(d.part) + ' de l’eau, soit ' + nf(d.m3, 1) + '\u00a0m³',
      detail: 'Part d’eau à renouveler = 1 − cible ÷ mesure = 1 − ' + enU(p, cible) + ' ÷ ' + enU(p, mesure) +
        ' = ' + pct(d.part, 1) + ', soit ' + pct(d.part, 1) + ' × ' + nf(V) + '\u00a0m³ = ' + nf(d.m3, 1) +
        '\u00a0m³ (l’eau neuve ne contient pas de ' + nom + ').'
    };
  }

  // Quantité de pH moins (produit choisi dans la carte pH) pour eq moles d'acide, avec sa ligne de calcul
  function doseAcide(eq, v) {
    var prod = Calc.acide(v.phProduit, v.phPct);
    var q = eq / prod.eqParUnite;
    var r = {
      q: q, unite: prod.unite,
      txt: prod.unite === 'g' ? masse(q) : volumeL(q),
      nom: NOM_ACIDE[v.phProduit] + ' ' + nf(v.phPct, 1) + '\u00a0%'
    };
    if (v.phProduit === 'bisulfate') {
      r.ligne = 'Bisulfate de sodium (120,06 g/mol, pureté ' + nf(v.phPct, 1) + '\u00a0%) : ' + nf(eq, 2) + ' × 120,06 ÷ ' +
        nf(v.phPct / 100, 3) + ' = ' + masse(q) + '.';
    } else {
      r.ligne = majuscule(NOM_ACIDE[v.phProduit]) + ' à ' + nf(v.phPct, 1) + '\u00a0% (densité ' + nf(prod.densite, 3) + ') : ' +
        nf(v.phPct, 1) + '\u00a0% × ' + nf(prod.densite, 3) + ' × 1\u202f000' + (v.phProduit === 'h2so4' ? ' × 2' : '') + ' ÷ ' +
        (v.phProduit === 'hcl' ? '36,46' : '98,08') + ' = ' + nf(prod.eqParUnite, 2) + '\u00a0mol d’acide par litre, donc ' +
        nf(eq, 2) + ' ÷ ' + nf(prod.eqParUnite, 2) + ' = ' + volumeL(q) + '.';
    }
    return r;
  }

  // ---------- Paramètres (valeurs en unité de base) ----------
  function calcPh(v) {
    var refuse = refus(v, 'ph');
    if (refuse) return refuse;
    if (!(v.volume > 0)) return vide('Saisissez le volume du bassin.');
    if (isNaN(v.ph)) return vide('Saisissez le pH mesuré pour obtenir la dose.');
    if (isNaN(v.phCible)) return vide('Saisissez le pH visé.');
    var V = v.volume;
    var notes = [];
    var tac = v.tac;
    if (isNaN(tac)) { tac = 100; notes.push((v.pb.tac ? 'TAC à vérifier' : 'TAC non saisi') + ' : ' + approx('tac', 100) + ' pris par défaut. Mesurez-le pour un calcul juste.'); }
    else if (tac < 80 || tac > 120) notes.push('Corrigez d’abord le TAC (dernière carte), puis remesurez le pH : cette dose vaut pour le TAC actuel.');
    var stab = isNaN(v.stab) ? 0 : v.stab;
    var selGL = !isNaN(v.sel) ? v.sel : (!isNaN(v.selCible) ? v.selCible : 0);
    var temp = isNaN(v.temp) ? 25 : v.temp;
    var r = Calc.ph({ pH: v.ph, cible: v.phCible, tac: tac, stab: stab, temp: temp, sel: selGL });
    var etat = v.ph < 7.0 ? 'low' : (v.ph > 7.4 ? 'high' : 'ok');
    var k = r.k;
    var detail = [
      'Constantes à ' + nf(temp, 1) + '\u00a0°C avec ' + nf(selGL, 2) + '\u00a0g/L de sel' + etAussi('sel', selGL) + ' (force ionique ' + nf(k.I, 3) +
        ' mol/L) : pK1 = ' + nf(k.pK1, 2) + ', pK2 = ' + nf(k.pK2, 2) + ', pKa du stabilisant = ' + nf(k.pKcya, 2) + '.',
      'Alcalinité totale : TAC ' + enBase('tac', tac) + ' ÷ 50,04 = ' + mmol(r.alk0) + '.',
      'Part du stabilisant : ' + enBase('stab', stab) + ' ÷ 129,07 = ' + mmol(r.cyaMol) + ', ionisé à ' + pct(r.e0.f) +
        ' à pH ' + nf(v.ph) + ', soit ' + mmol(r.cya0) + '.',
      'Alcalinité des carbonates : ' + nf(r.alk0 * 1000, 3) + ' − ' + nf(r.cya0 * 1000, 3) + ' = ' + mmol(r.carb0) +
        ', soit un carbone inorganique total de ' + mmol(r.ct) + ' (inchangé par l’acide).'
    ];
    if (r.tacFaible) notes.push('Le TAC saisi est plus bas que l’alcalinité due au stabilisant : vérifiez vos mesures.');

    var ecart = v.phCible - v.ph;
    var html, todo = null;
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
        ' × ' + nf(V * 1000, 0) + '\u00a0L = ' + nf(eq, 2) + '\u00a0mol.');
      detail.push(a.ligne);
      detail.push('TAC après correction : ' + nf(r.alk1 * 1000, 3) + '\u00a0mmol/L × 50,04 ≈ ' + nf(r.tacApres, 0) + '\u00a0mg/L' +
        etAussi('tac', r.tacApres) + '.');
      if (etat !== 'ok') todo = 'Ajouter ' + qTxt + ' de pH moins (' + nom + ')' + (ecart <= -0.3 ? ', en 2 ou 3 fois' : '') + '.';
    } else {
      var mol = r.base * V * 1000;
      var g = mol * Calc.MM.Na2CO3 / (PURETE_CARBONATE / 100);
      html = '<p class="dose">Ajouter ' + masse(g) + ' de pH plus</p><p class="sub">Carbonate de sodium, pour passer de ' +
        nf(v.ph) + ' à ' + nf(v.phCible) + '. TAC après correction ≈ ' + approx('tac', r.tacApres) + '.</p>';
      detail.push('Le carbonate de sodium apporte 2 équivalents d’alcalinité et 1 mole de carbone par mole. Au pH ' +
        nf(v.phCible) + ', chaque mole de carbone porte ' + nf(r.e1.s, 4) + ' équivalent.');
      detail.push('Carbonate nécessaire = (carbone × ' + nf(r.e1.s, 4) + ' + stabilisant + eau − alcalinité actuelle) ÷ (2 − ' +
        nf(r.e1.s, 4) + ') = ' + mmol(r.base) + ' × ' + nf(V * 1000, 0) + '\u00a0L = ' + nf(mol, 2) + '\u00a0mol.');
      detail.push('Carbonate de sodium (105,99 g/mol, pureté ' + PURETE_CARBONATE + '\u00a0%) : ' + nf(mol, 2) + ' × 105,99 ÷ 0,99 = ' + masse(g) + '.');
      detail.push('TAC après correction : ' + nf(r.alk1 * 1000, 3) + '\u00a0mmol/L × 50,04 ≈ ' + nf(r.tacApres, 0) + '\u00a0mg/L' +
        etAussi('tac', r.tacApres) + '.');
      if (etat !== 'ok') todo = 'Ajouter ' + masse(g) + ' de pH plus (carbonate de sodium).';
    }
    return { etat: etat, html: html + notes.map(note).join(''), detail: detail, todo: todo };
  }

  function calcChlore(v) {
    var refuse = refus(v, 'cl');
    if (refuse) return refuse;
    if (!(v.volume > 0)) return vide('Saisissez le volume du bassin.');
    if (isNaN(v.cl)) return vide('Saisissez le chlore libre mesuré pour obtenir la dose.');
    if (isNaN(v.clCible)) return vide('Saisissez le taux visé.');
    var V = v.volume;
    // Stabilisant attendu après traitement (pour la règle chlore / stabilisant)
    var stab = NaN;
    if (!isNaN(v.stab)) {
      stab = v.stab;
      if (!isNaN(v.stabCible) && (v.stab < 20 || v.stab > 50)) stab = v.stab > 50 ? Math.min(v.stabCible, 50) : v.stabCible;
    }
    var mini = Math.max(1, isNaN(stab) ? 0 : 0.05 * stab);
    var maxi = Math.max(3, mini + 1);
    var etat = v.cl < mini ? 'low' : (v.cl > maxi ? 'high' : 'ok');
    var notes = [];
    var detail = conversion('cl', v.cl, v.clCible);
    if (!isNaN(stab)) {
      detail.push('Avec ' + enU('stab', stab) + ' de stabilisant, le chlore libre doit rester au-dessus de 5\u00a0% de ce taux, soit ' +
        enU('cl', 0.05 * stab, 2) + ' (règle courante pour l’électrolyse ; 7,5\u00a0% en chloration manuelle). Plage retenue : ' +
        plage('cl', mini, maxi) + '.');
      if (v.clCible < 0.05 * stab) notes.push('Le chlore visé (' + enU('cl', v.clCible) + ') est trop bas pour ' + enU('stab', stab) +
        ' de stabilisant : visez au moins ' + enU('cl', 0.05 * stab, 1) + '.');
    } else {
      detail.push('Stabilisant non saisi : plage retenue ' + plage('cl', 1, 3) + '.');
    }
    var prodInfo = '';
    if (v.clProd > 0 && v.clHeures > 0) {
      var parJour = v.clProd * v.clHeures / V;
      prodInfo = 'À 100\u00a0%, votre électrolyseur produit ' + nf(v.clProd * v.clHeures, 0) + '\u00a0g de chlore par jour, soit ' + enU('cl', parJour, 2) + ' par jour.';
      detail.push('Production par jour : ' + nf(v.clProd) + '\u00a0g/h × ' + nf(v.clHeures) + '\u00a0h = ' + nf(v.clProd * v.clHeures, 0) +
        '\u00a0g, ÷ ' + nf(V) + '\u00a0m³ = ' + nf(parJour, 2) + '\u00a0mg/L par jour à 100\u00a0%.');
    }
    var ecart = v.clCible - v.cl;
    if (ecart > 0.05) {
      var c = Calc.chlore(V, ecart, v.clProduit, v.clPct);
      var qTxt = c.unite === 'g' ? masse(c.quantite) : volumeL(c.quantite);
      var nom = NOM_CHLORE[v.clProduit] + ' ' + nf(v.clPct, 1) + '\u00a0%';
      detail.push('Écart : ' + nf(v.clCible) + ' − ' + nf(v.cl) + ' = ' + nf(ecart) + '\u00a0mg/L ; 1\u00a0mg/L dans 1\u00a0m³ = 1\u00a0g, donc ' +
        nf(ecart) + ' × ' + nf(V) + '\u00a0m³ = ' + nf(c.actif, 1) + '\u00a0g de chlore actif.');
      var lignes = [];
      var todoTxt;
      if (v.clProd > 0) {
        var h = Calc.heuresElectrolyse(V, ecart, v.clProd);
        detail.push('Électrolyseur : ' + nf(c.actif, 1) + '\u00a0g ÷ ' + nf(v.clProd) + '\u00a0g/h = ' + nf(h, 2) + '\u00a0h de production à 100\u00a0%.');
        lignes.push('<p class="dose">' + duree(h) + ' d’électrolyse à 100\u00a0%</p>');
        lignes.push('<p class="sub">ou, en chlore choc : ' + qTxt + ' ' + de(nom) + '.</p>');
        todoTxt = 'Remonter le chlore : ' + duree(h) + ' d’électrolyse à 100\u00a0% (mode boost), ou ' + qTxt + ' ' + de(NOM_CHLORE[v.clProduit]) + '.';
        if (v.clHeures > 0 && h > v.clHeures) lignes.push('<p class="sub">C’est plus qu’une journée de filtration : le chlore choc est plus rapide.</p>');
      } else {
        lignes.push('<p class="dose">Ajouter ' + qTxt + ' de chlore choc</p><p class="sub">' + majuscule(nom) + '.</p>');
        todoTxt = 'Ajouter ' + qTxt + ' ' + de(NOM_CHLORE[v.clProduit]) + '.';
      }
      if (v.clProduit === 'liquide') {
        detail.push('Chlore liquide à ' + nf(v.clPct, 1) + '\u00a0% de chlore actif (densité ≈ ' + nf(c.densite, 2) + ') : ' + nf(v.clPct, 1) +
          ' × 10 × ' + nf(c.densite, 2) + ' = ' + nf(c.gParL, 0) + '\u00a0g de chlore par litre (≈ ' + nf(c.gParL / 3.17, 0) +
          '\u00a0°chl), donc ' + nf(c.actif, 1) + ' ÷ ' + nf(c.gParL, 0) + ' = ' + volumeL(c.quantite) + '.');
      } else {
        detail.push(majuscule(NOM_CHLORE[v.clProduit]) + ' à ' + nf(v.clPct, 1) +
          '\u00a0% de chlore actif : ' + nf(c.actif, 1) + ' ÷ ' + nf(v.clPct / 100, 3) + ' = ' + masse(c.quantite) + '.');
      }
      if (v.clProduit === 'dichlore') {
        notes.push('Le dichlore ajoute aussi ' + enU('stab', c.stabAjoute, 1) + ' de stabilisant (0,9\u00a0mg/L par mg/L de chlore).');
        detail.push('Stabilisant apporté par le dichlore : 0,9 × ' + nf(ecart) + ' = ' + nf(c.stabAjoute, 1) + '\u00a0mg/L.');
      }
      var conseil = v.clProduit === 'hypo'
        ? '<p class="sub">L’hypochlorite de calcium se dissout d’abord dans un seau d’eau ; il augmente un peu la dureté calcique.</p>'
        : '';
      return {
        etat: etat,
        html: lignes.join('') + (etat === 'ok' ? '<p class="sub">Facultatif : le taux est déjà dans la plage.</p>' : '') +
          (prodInfo ? '<p class="sub">' + prodInfo + '</p>' : '') + conseil + notes.map(note).join(''),
        detail: detail,
        todo: etat !== 'ok' ? todoTxt : null
      };
    }
    if (etat === 'high') {
      return {
        etat: v.cl > 5 ? 'bad' : 'high',
        html: '<p class="dose">Baisser la production</p><p class="sub">Réduisez le réglage de l’électrolyseur et laissez le taux redescendre (soleil, couverture ouverte).' +
          (v.cl > 5 ? ' Baignade déconseillée au-dessus de ' + approx('cl', 5) + '.' : '') + '</p>' + (prodInfo ? '<p class="sub">' + prodInfo + '</p>' : '') + notes.map(note).join(''),
        detail: detail.concat(['Mesure ' + enU('cl', v.cl) + ', au-dessus de ' + enU('cl', maxi, 1) + ' : pas d’ajout.']),
        todo: 'Baisser la production de l’électrolyseur jusqu’au retour du chlore sous ' + enU('cl', maxi, 1) + '.'
      };
    }
    return {
      etat: etat,
      html: '<p class="dose">Rien à ajouter</p><p class="sub">Le chlore libre est au niveau visé.</p>' +
        (prodInfo ? '<p class="sub">' + prodInfo + '</p>' : '') + notes.map(note).join(''),
      detail: detail
    };
  }

  function calcSel(v) {
    var refuse = refus(v, 'sel');
    if (refuse) return refuse;
    if (!(v.volume > 0)) return vide('Saisissez le volume du bassin.');
    if (isNaN(v.sel)) return vide('Saisissez le sel mesuré pour obtenir la dose.');
    if (isNaN(v.selCible)) return vide('Saisissez le taux visé (notice de l’électrolyseur).');
    var V = v.volume, mini = v.selCible - 0.5, maxi = v.selCible + 1;
    var etat = v.sel < mini ? 'low' : (v.sel > maxi ? 'high' : 'ok');
    var ecart = v.selCible - v.sel;
    var conv = conversion('sel', v.sel, v.selCible);
    if (ecart > 0.001) {
      var kg = Calc.sel(V, v.sel, v.selCible);
      var sacs = kg / SAC_SEL;
      var sacsTxt = nf(sacs, 1) + '\u00a0sac' + (sacs >= 2 ? 's' : '') + ' de 25\u00a0kg';
      if (Math.ceil(sacs) !== Math.round(sacs * 10) / 10) sacsTxt += ', ' + Math.ceil(sacs) + ' à acheter';
      // Moins de 0,5\ g/L : souvent une mesure lue dans une autre unité (3,5\ g/L saisi en ppm)
      var tresBas = v.sel > 0 && v.sel < 0.5
        ? 'Taux mesuré très bas pour une piscine au sel : vérifiez que l’unité choisie est celle de la trousse.' : '';
      return {
        etat: etat,
        html: '<p class="dose">Ajouter ' + nf(kg, 1) + '\u00a0kg de sel</p><p class="sub">Soit ' + sacsTxt + ' ; pour passer de ' +
          enU('sel', v.sel) + ' à ' + enU('sel', v.selCible) + '.' + (etat === 'ok' ? ' Facultatif : le taux est déjà dans la plage.' : '') + '</p>' +
          (tresBas ? note(tresBas) : ''),
        detail: conv.concat([
          'Écart : ' + nf(v.selCible, 3) + ' − ' + nf(v.sel, 3) + ' = ' + nf(ecart, 3) + '\u00a0g/L.',
          '1\u00a0g/L dans 1\u00a0m³ = 1\u00a0kg, donc ' + nf(ecart, 3) + ' × ' + nf(V) + '\u00a0m³ = ' + nf(kg, 1) + '\u00a0kg.',
          'Sacs de 25\u00a0kg : ' + nf(kg, 1) + ' ÷ 25 = ' + nf(sacs, 2) + '.'
        ]),
        todo: etat !== 'ok' ? 'Ajouter ' + nf(kg, 1) + '\u00a0kg de sel, soit ' + sacsTxt + ', électrolyseur arrêté.' + (tresBas ? ' ' + tresBas : '') : null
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
    if (isNaN(v.stabCible)) return vide('Saisissez le taux visé.');
    var V = v.volume;
    var etat = v.stab < 20 ? 'low' : (v.stab > 50 ? 'high' : 'ok');
    var ecart = v.stabCible - v.stab;
    if (ecart > 0) {
      var g = Calc.stabilisant(V, v.stab, v.stabCible, PURETE_STAB);
      return {
        etat: etat,
        html: '<p class="dose">Ajouter ' + masse(g) + ' de stabilisant</p><p class="sub">Acide cyanurique ' + PURETE_STAB +
          '\u00a0%, pour passer de ' + enU('stab', v.stab) + ' à ' + enU('stab', v.stabCible) + '.' + (etat === 'ok' ? ' Facultatif : le taux est déjà dans la plage.' : '') + '</p>',
        detail: conversion('stab', v.stab, v.stabCible).concat([
          'Écart : ' + nf(v.stabCible) + ' − ' + nf(v.stab) + ' = ' + nf(ecart) + '\u00a0mg/L.',
          '1\u00a0mg/L dans 1\u00a0m³ = 1\u00a0g, donc ' + nf(ecart) + ' × ' + nf(V) + '\u00a0m³ = ' + masse(ecart * V) + ' de stabilisant pur.',
          'Produit à ' + PURETE_STAB + '\u00a0% : ' + nf(ecart * V, 1) + ' ÷ 0,99 = ' + masse(g) + '.'
        ]),
        todo: etat !== 'ok' ? 'Ajouter ' + masse(g) + ' de stabilisant (acide cyanurique).' : null
      };
    }
    if (etat === 'high') {
      var cible = Math.min(v.stabCible, 50);
      var dl = lignesDilution(V, v.stab, cible, 'stabilisant', 'stab');
      var d50 = Calc.dilution(V, v.stab, 50);
      return {
        etat: etat,
        html: '<p class="dose">' + dl.texte + '</p><p class="sub">Le stabilisant ne s’élimine que par renouvellement d’eau. ' +
          (cible < 50 ? 'Au minimum ' + pct(d50.part) + ' (' + nf(d50.m3, 1) + '\u00a0m³) pour revenir à ' + approx('stab', 50) + '.' : '') + '</p>',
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
    if (!(v.phosMl > 0 && v.phosM3 > 0 && v.phosPpb > 0)) return vide('Saisissez la dose de l’étiquette.');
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
    return {
      etat: etat,
      html: '<p class="dose">Verser ' + volumeL(ml / 1000) + ' d’anti-phosphates</p><p class="sub">Pour passer de ' + enU('phos', v.phos) +
        ' à ' + enU('phos', cible) + '.' + (etat === 'ok' ? ' Facultatif : le taux est déjà sous ' + approx('phos', 100) + '.' : '') +
        ' Ne dépassez pas la dose maximale par traitement de l’étiquette : au-delà, traitez en plusieurs fois.</p>',
      detail: conversion('phos', v.phos, cible).concat([
        'Dose de l’étiquette : ' + nf(v.phosMl) + '\u00a0mL pour ' + nf(v.phosM3) + '\u00a0m³ et ' + nf(v.phosPpb) + '\u00a0ppb, soit ' +
          nf(parUnite, 4) + '\u00a0mL par m³ et par ppb.',
        'Écart : ' + nf(v.phos) + ' − ' + nf(cible) + ' = ' + nf(ecart) + '\u00a0ppb.',
        'Dose : ' + nf(v.phosMl) + ' × (' + nf(V) + ' ÷ ' + nf(v.phosM3) + ') × (' + nf(ecart) + ' ÷ ' + nf(v.phosPpb) + ') = ' +
          nf(ml, 0) + '\u00a0mL.'
      ]),
      todo: etat !== 'ok' ? 'Verser ' + volumeL(ml / 1000) + ' d’anti-phosphates, filtration 24\u00a0h, puis laver le filtre.' : null
    };
  }

  function calcTac(v) {
    var refuse = refus(v, 'tac');
    if (refuse) return refuse;
    if (!(v.volume > 0)) return vide('Saisissez le volume du bassin.');
    if (isNaN(v.tac)) return vide('Saisissez le TAC mesuré pour obtenir la dose.');
    if (isNaN(v.tacCible)) return vide('Saisissez le TAC visé.');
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
          'Écart : ' + nf(v.tacCible) + ' − ' + nf(v.tac) + ' = ' + nf(ecart) + '\u00a0mg/L de CaCO₃, soit ' + nf(ecart) + ' ÷ 50,04 = ' +
            nf(ecart / 50.04, 3) + '\u00a0mmol/L.',
          'Bicarbonate de sodium (84,01 g/mol, 1 équivalent par mole) : 84,01 ÷ 50,04 = 1,68\u00a0g par m³ et par mg/L.',
          'Dose : ' + nf(ecart) + ' × 1,68 × ' + nf(V) + '\u00a0m³ = ' + masse(g) + '.'
        ]),
        todo: etat !== 'ok' ? 'Ajouter ' + masse(g) + ' de TAC plus (bicarbonate de sodium), puis remesurer le pH.' : null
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
          'Écart : ' + nf(v.tac) + ' − ' + nf(v.tacCible) + ' = ' + nf(-ecart) + '\u00a0mg/L de CaCO₃, soit ' + nf(-ecart) + ' ÷ 50,04 = ' +
            nf(-ecart / 50.04, 3) + '\u00a0mmol/L d’acide (l’aération chasse le CO₂ formé, le pH revient sans que le TAC remonte).',
          'Total : ' + nf(-ecart / 50.04, 3) + '\u00a0mmol/L × ' + nf(V * 1000, 0) + '\u00a0L = ' + nf(eq, 2) + '\u00a0mol.',
          a.ligne
        ]),
        todo: 'Baisser le TAC : environ ' + a.txt + ' de pH moins au total, en plusieurs fois avec aération entre deux, sans descendre sous pH 7,0, puis remesurer le pH.'
      };
    }
    return {
      etat: etat,
      html: '<p class="dose">Rien à ajouter</p><p class="sub">Le TAC est dans la plage conseillée.' +
        (ecart < 0 ? ' Le pH moins le fera baisser peu à peu.' : '') + '</p>',
      detail: ['Mesure ' + enU('tac', v.tac) + ', plage conseillée ' + plage('tac', 80, 120) + ' : aucune correction.']
    };
  }

  // ---------- Entretien périodique ----------
  // Sel et stabilisant partent avec l'eau renouvelée (lavages du filtre, éclaboussures, débordements) :
  // le sel ajouté par an donne la part d'eau renouvelée, donc la perte de stabilisant. Le pH moins
  // compense chaque semaine la remontée due à l'électrolyse (dégazage du CO₂).
  var PERIODE = { 1: 'tous les mois', 2: 'tous les 2\u00a0mois', 3: 'tous les 3\u00a0mois', 4: 'tous les 4\u00a0mois', 6: 'tous les 6\u00a0mois' };
  function calcEntretien(v) {
    var V = v.volume, mois = v.entMois;
    var quand = PERIODE[mois] || 'tous les ' + mois + '\u00a0mois';
    var sur = mois === 1 ? 'sur un mois' : 'sur ' + mois + '\u00a0mois';
    var blocs = [], detail = [], notes = [];
    var avecStab = v.stabCible > 0;
    var tips = [
      '<strong>Sans mesure :</strong> le pH moins chaque semaine, le sel et le stabilisant ' + quand + '.',
      '<strong>Toutes les 2\u00a0semaines :</strong> pH et chlore libre à la bandelette. Si le pH reste au-dessus de 7,4, ' +
        'augmentez la remontée saisie ; s’il descend sous 7,0, réduisez-la. Si le chlore baisse, montez la production de l’électrolyseur.',
      '<strong>À chaque ajout de sel :</strong> une analyse complète (sel, stabilisant, TAC, phosphates), corrigée avec les cartes ci-dessus. ' +
        'Si le sel mesuré reste bas ou monte d’un ajout à l’autre, ajustez le nombre de sacs par an.'
    ];
    if (v.selCible > 0) {
      tips.push('<strong>Après un débordement ou une vidange partielle :</strong> par m³ d’eau neuve, ' + nf(v.selCible, 2) + '\u00a0kg de sel' +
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
      detail.push('Sel ajouté par an : ' + nf(v.entSel) + ' × 25\u00a0kg = ' + nf(kgAn, 1) + '\u00a0kg. Au taux visé (' + enBase('sel', v.selCible) +
        '), le bassin en contient ' + nf(v.selCible, 3) + ' × ' + nf(V) + '\u00a0m³ = ' + nf(stock, 1) + '\u00a0kg (1\u00a0g/L dans 1\u00a0m³ = 1\u00a0kg).');
      detail.push('Eau renouvelée par an : ' + nf(kgAn, 1) + ' ÷ ' + nf(stock, 1) + ' = ' + pct(r, 1) + ' du bassin, soit ' + nf(r * V, 1) + '\u00a0m³.');
      detail.push('Sel ' + quand + ' : ' + nf(kgAn, 1) + '\u00a0kg × ' + mois + ' ÷ 12 = ' + nf(kg, 1) + '\u00a0kg, soit ' + nf(sacs, 2) + '\u00a0sac' + (sacs >= 2 ? 's' : '') + ' de 25\u00a0kg.');
      var dose = majuscule(quand) + ' : ' + nf(kg, 1) + '\u00a0kg de sel';
      var sub = 'Sel : ' + nf(sacs, 2) + '\u00a0sac' + (sacs >= 2 ? 's' : '') + ' de 25\u00a0kg, électrolyseur arrêté jusqu’à dissolution.';
      var avant = 'le sel n’est descendu qu’à ' + approx('sel', selMin), avantAn = approx('sel', selMinAn);
      if (avecStab) {
        var perteAn = r * v.stabCible, perte = perteAn * mois / 12;
        var g = Calc.stabilisant(V, 0, perte, PURETE_STAB);
        var stabMin = Math.max(0, v.stabCible - perte), stabMinAn = Math.max(0, v.stabCible - perteAn);
        detail.push('Stabilisant parti avec la même eau : ' + pct(r, 1) + ' × ' + nf(v.stabCible) + '\u00a0mg/L = ' + nf(perteAn, 2) +
          '\u00a0mg/L par an, soit ' + nf(perteAn, 2) + ' × ' + mois + ' ÷ 12 = ' + nf(perte, 2) + '\u00a0mg/L ' + quand + '.');
        detail.push('Stabilisant ' + quand + ' : ' + nf(perte, 2) + '\u00a0mg/L × ' + nf(V) + '\u00a0m³ = ' + nf(perte * V, 1) +
          '\u00a0g pur, ÷ 0,99 = ' + masse(g) + ' d’acide cyanurique à ' + PURETE_STAB + '\u00a0%.');
        detail.push('Juste avant l’ajout : sel ' + nf(v.selCible, 3) + ' − ' + nf(kg, 1) + ' ÷ ' + nf(V) + ' = ' + nf(selMin, 3) +
          '\u00a0g/L, stabilisant ' + nf(v.stabCible) + ' − ' + nf(perte, 2) + ' = ' + nf(stabMin, 1) + '\u00a0mg/L. Avec un seul ajout par an : ' +
          nf(selMinAn, 3) + '\u00a0g/L et ' + nf(stabMinAn, 1) + '\u00a0mg/L.');
        dose += ' et ' + masse(g) + ' de stabilisant';
        sub += ' Stabilisant : acide cyanurique ' + PURETE_STAB + '\u00a0%, en chaussette dans le skimmer.';
        avant += ' et le stabilisant à ' + approx('stab', stabMin);
        avantAn += ' et ' + approx('stab', stabMinAn);
      } else {
        detail.push('Juste avant l’ajout : sel ' + nf(v.selCible, 3) + ' − ' + nf(kg, 1) + ' ÷ ' + nf(V) + ' = ' + nf(selMin, 3) +
          '\u00a0g/L ; avec un seul ajout par an : ' + nf(selMinAn, 3) + '\u00a0g/L.');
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
        '. Calcul au TAC ' + tacSrc + ' (' + enBase('tac', tac) + '), avec ' + nf(stab) + '\u00a0mg/L de stabilisant et ' + nf(selGL, 2) +
        '\u00a0g/L de sel, à ' + nf(temp, 1) + '\u00a0°C (modèle de la carte pH).');
      detail.push('Alcalinité : ' + mmol(rp.alk0) + ' à pH ' + nf(haut) + ', ' + mmol(rp.alk1) + ' à pH ' + nf(phV) + ' ; acide : ' +
        mmol(rp.acide) + ' × ' + nf(V * 1000, 0) + '\u00a0L = ' + nf(eq, 2) + '\u00a0mol par semaine.');
      detail.push(a.ligne);
      detail.push(majuscule(sur) + ' (' + semaines + '\u00a0semaines) : ' + semaines + ' × ' + a.txt + ' = ' + totalTxt + '.');
      detail.push('L’acide retire autant de TAC : ' + nf(rp.acide * 1000, 3) + '\u00a0mmol/L × 50,04 = ' + nf(baisseTac, 1) + '\u00a0mg/L par semaine, soit ' +
        nf(baisseTac * semaines, 0) + '\u00a0mg/L ' + sur + ' sans eau neuve.');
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
  }

  // ---------- Volume ----------
  function calcVolume() {
    var forme = $('vol-forme').value;
    $('vol-l-wrap').hidden = forme !== 'rect';
    $('vol-w-wrap').hidden = forme !== 'rect';
    $('vol-d-wrap').hidden = forme !== 'rond';
    var pmin = nombre('vol-pmin'), pmax = nombre('vol-pmax');
    if (isNaN(pmax)) pmax = pmin;
    if (isNaN(pmin)) pmin = pmax;
    var p = (pmin + pmax) / 2, surf = NaN, txt;
    if (forme === 'rond') {
      var d = nombre('vol-d');
      surf = Math.PI * d * d / 4;
      txt = 'π × ' + nf(d) + '² ÷ 4';
    } else {
      var l = nombre('vol-l'), w = nombre('vol-w');
      surf = l * w;
      txt = nf(l) + ' × ' + nf(w);
    }
    var V = surf * p;
    var out = $('vol-out'), btn = $('vol-use');
    var negatif = (forme === 'rond' ? ['vol-d'] : ['vol-l', 'vol-w']).concat(['vol-pmin', 'vol-pmax']).some(function (id) { return nombre(id) < 0; });
    out.classList.remove('calcule');   // consigne ; « calcule » : le volume obtenu, en gras
    if (negatif) {
      out.textContent = 'Une dimension ne peut pas être négative : corrigez la saisie.';
      btn.disabled = true;
    } else if (V > 0) {
      out.textContent = 'Volume : ' + txt + ' × ' + nf(p, 2) + '\u00a0m de profondeur moyenne = ' + nf(V, 1) + '\u00a0m³';
      out.classList.add('calcule');
      btn.disabled = false;
      btn.dataset.v = String(Math.round(V * 10) / 10).replace('.', ',');
    } else {
      out.textContent = 'Saisissez les dimensions. Profondeur moyenne = (mini + maxi) ÷ 2.';
      btn.disabled = true;
    }
  }

  // ---------- Mise à jour ----------
  // Mesures et cibles converties en unité de base
  function lire() {
    var b = function (p, id) { return nombre(id) * uniteDe(p).f; };
    var v = {
      volume: nombre('volume'), temp: nombre('temp'),
      ph: nombre('ph'), phCible: nombre('ph-cible'),
      phProduit: $('ph-produit').value, phPct: nombre('ph-pct'),
      cl: b('cl', 'cl'), clCible: b('cl', 'cl-cible'), clProd: nombre('cl-prod'), clHeures: nombre('cl-heures'),
      clProduit: $('cl-produit').value, clPct: nombre('cl-pct'),
      sel: b('sel', 'sel'), selCible: b('sel', 'sel-cible'),
      stab: b('stab', 'stab'), stabCible: b('stab', 'stab-cible'),
      phos: b('phos', 'phos'), phosCible: b('phos', 'phos-cible'),
      phosMl: nombre('phos-ml'), phosM3: nombre('phos-m3'), phosPpb: nombre('phos-ppb'),
      tac: b('tac', 'tac'), tacCible: b('tac', 'tac-cible'),
      entSel: nombre('ent-sel'), entMois: Number($('ent-mois').value) || 3, entPh: nombre('ent-ph')
    };
    // Champs hors bornes : problème noté (v.pb, par id de champ), valeur écartée des autres calculs
    v.pb = {};
    Object.keys(BORNES).forEach(function (p) {
      (p === 'volume' || p === 'temp' ? [p] : [p, p + '-cible']).forEach(function (id) {
        var cle = id.replace(/-(\w)/, function (m, c) { return c.toUpperCase(); });   // ph-cible → phCible
        var pb = probleme(id, v[cle], BORNES[p]);
        if (pb) { v.pb[id] = pb; v[cle] = NaN; }
      });
    });
    return v;
  }

  // Libellés, exemples et valeurs conseillées dans les unités choisies
  function majUnites() {
    PARAMS.forEach(function (p) {
      // Exemple avec l'espace des milliers, comme les valeurs visées (« ex. 3 500 »)
      var u = uniteDe(p), ex = 'ex. ' + nf(EXEMPLE[p] / u.f, u.d + 1);
      tous('#' + p + ', [data-lien="' + p + '"]').forEach(function (el) { el.placeholder = ex; });
    });
    tous('[data-unite]').forEach(function (el) { el.textContent = uniteDe(el.dataset.unite).court; });
    tous('[data-uv]').forEach(function (el) {
      var p = el.dataset.uv, a = Number(el.dataset.a);
      el.textContent = el.dataset.b ? plage(p, a, Number(el.dataset.b)) : enU(p, a, uniteDe(p).d + 1);
    });
  }

  function mettreAJour() {
    var v = lire();
    majUnites();
    $('ph-pct-label').textContent = v.phProduit === 'bisulfate' ? 'Pureté (%)' : 'Concentration (%)';
    if (!(v.phPct > 0)) v.phPct = Number(PCT_ACIDE[v.phProduit]);
    if (!(v.clPct > 0)) v.clPct = Number(PCT_CHLORE[v.clProduit].replace(',', '.'));
    // Ordre de traitement (le TAC avant le pH), différent de l'ordre de saisie
    var res = [
      ['tac', calcTac(v), 'TAC'],
      ['ph', calcPh(v), 'pH'],
      ['stab', calcStab(v), 'Stabilisant'],
      ['sel', calcSel(v), 'Sel'],
      ['phos', calcPhos(v), 'Anti-phosphates'],
      ['cl', calcChlore(v), 'Chlore']
    ];
    res.forEach(function (r) { afficher(r[0], r[1]); });
    // Champs refusés : bordure d'erreur (aria-invalid), sur le champ avancé et sa copie du mode simple
    Object.keys(BORNES).forEach(function (p) {
      [p, p + '-cible'].forEach(function (id) {
        tous('#' + id + ', [data-lien="' + id + '"]').forEach(function (el) {
          if (v.pb[id]) el.setAttribute('aria-invalid', 'true'); else el.removeAttribute('aria-invalid');
        });
      });
    });
    // TAC à corriger : sa correction déplace le pH (le TAC moins est lui-même du pH moins). La liste ne
    // donne donc pas de dose de pH, calculée au TAC actuel, mais demande de le remesurer ensuite.
    // La carte pH garde sa dose, avec sa mise en garde.
    var tacR = res[0][1], phR = res[1][1];
    if (tacR.todo && /^(low|high)$/.test(tacR.etat) && phR.etat !== 'empty' && phR.etat !== 'invalide') phR.todo = 'Remesurer le pH après la correction du TAC.';
    afficherEntretien(v);
    afficherSimple(v);
    // « À faire, dans l'ordre » : la même liste dans les deux modes (carte « Vos mesures » en simple,
    // carte dédiée en avancé)
    var actions = listeActions(v, res);
    $('resume').innerHTML = actions;
    $('todo').innerHTML = actions;
    calcVolume();
    ecrireMemoire();
  }

  // ---------- Mode simple : formulaire court et liste des actions ----------
  // Les champs du mode simple (data-lien) recopient les champs du mode avancé, seuls mémorisés.
  var liens = tous('[data-lien]');
  function afficherSimple(v) {
    // Recopie aussi le champ qui a le focus s'il diffère (réinitialisation, changement d'unité) :
    // à valeur égale, il n'est pas retouché, pour ne pas déplacer le curseur pendant la saisie.
    liens.forEach(function (el) {
      var source = $(el.dataset.lien).value;
      if (el.value !== source) el.value = source;
    });
    var vise = function (p, x) { return 'visé ' + (isNaN(x) ? '—' : enU(p, x)); };
    $('m-ph').textContent = 'visé ' + (isNaN(v.phCible) ? '—' : nf(v.phCible));
    $('m-cl').textContent = vise('cl', v.clCible);
    $('m-sel').textContent = vise('sel', v.selCible);
    $('m-stab').textContent = vise('stab', v.stabCible);
    $('m-phos').textContent = vise('phos', v.phosCible);
    $('m-tac').textContent = vise('tac', v.tacCible);
  }

  // Liste des actions, dans l'ordre de traitement : une ligne par paramètre mesuré (icône, nom, état, action)
  function listeActions(v, res) {
    var ligne = function (etat, contenu) {
      return '<li class="ui-alert ' + etat + '">' + icone(ICONE[etat]) + contenu + '</li>';
    };
    if (!(v.volume > 0)) return ligne(v.pb.volume ? 'invalide' : 'empty', '<p class="r-txt">' + texteVolume(v) + '</p>');
    var mesures = res.filter(function (r) { return r[1].etat !== 'empty'; });
    if (!mesures.length) return ligne('empty', '<p class="r-txt">Saisissez vos mesures : les doses s’affichent ici.</p>');
    return mesures.map(function (r) {
      var e = r[1];
      var dose = (e.html.match(/<p class="dose">([\s\S]*?)<\/p>/) || [])[1] || '';
      var texte = e.todo || (e.etat === 'ok' ? 'Rien à faire.' : dose + '.');
      return ligne(e.etat, '<div class="r-head"><span class="r-nom">' + r[2] + '</span><span class="' + badge(e.etat) + '">' +
        LIBELLE[e.etat] + '</span></div><p class="r-txt">' + texte + '</p>');
    }).join('');
  }

  // ---------- Mode simple ou avancé ----------
  var CLE_MODE = 'calculateur-piscine-mode';
  var interrupteur = $('mode-avance');
  function appliquerMode(m) {
    document.documentElement.dataset.mode = m;
    interrupteur.checked = m === 'avance';
    try { localStorage.setItem(CLE_MODE, m); } catch (e) { /* stockage indisponible */ }
  }
  interrupteur.addEventListener('change', function () { appliquerMode(this.checked ? 'avance' : 'simple'); });
  appliquerMode(document.documentElement.dataset.mode === 'avance' ? 'avance' : 'simple');

  // ---------- Thème commun aux outils : système, clair, sombre ----------
  var CLE_THEME = 'skazy-outils:theme';
  var boutonTheme = $('bouton-theme');
  var NOMS_THEME = {
    systeme: 'Thème : celui du système. Changer de thème',
    light: 'Thème : clair. Changer de thème',
    dark: 'Thème : sombre. Changer de thème'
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

  // ---------- Événements ----------
  remplir(lireMemoire());
  noterUnites();
  document.addEventListener('input', function (e) {
    var lien = e.target.dataset && e.target.dataset.lien;
    if (/-unite$/.test(lien || e.target.id || '')) return;   // traité à l'événement change
    if (lien) $(lien).value = e.target.value;
    mettreAJour();
  });
  document.addEventListener('change', function (e) {
    var cle = (e.target.dataset && e.target.dataset.lien) || e.target.id || '';
    var m = /^(\w+)-unite$/.exec(cle);
    if (m) changerUnite(m[1], e.target.value);
    if (e.target.id === 'ph-produit') $('ph-pct').value = PCT_ACIDE[e.target.value];
    if (e.target.id === 'cl-produit') $('cl-pct').value = PCT_CHLORE[e.target.value];
    mettreAJour();
  });
  $('vol-use').addEventListener('click', function () {
    if (!this.dataset.v) return;
    $('volume').value = this.dataset.v;
    mettreAJour();
  });
  $('reco-reset').addEventListener('click', function () {
    $('ph-cible').value = DEFAUTS['ph-cible'];
    PARAMS.forEach(function (p) { $(p + '-cible').value = texteChamp(CIBLE[p], uniteDe(p)); });
    mettreAJour();
  });
  $('reset').addEventListener('click', function () {
    try { localStorage.removeItem(CLE); } catch (e) { /* stockage indisponible */ }
    remplir(null);
    noterUnites();
    mettreAJour();
  });
  mettreAJour();
})();
