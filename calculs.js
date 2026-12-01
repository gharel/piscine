/* Calculs purs, sans accès à la page. Unités : volume en m³, concentrations en mg/L
   (1 mg/L dans 1 m³ = 1 g), sel en g/L (1 g/L dans 1 m³ = 1 kg), phosphates en ppb.
   Les saisies dans d'autres unités sont converties avant (UNITES). */
var Calc = (function () {
  'use strict';

  var MM = { NaHSO4: 120.06, HCl: 36.46, H2SO4: 98.08, Na2CO3: 105.99, CYA: 129.07, NaHCO3: 84.01, NaCl: 58.44,
    CaCO3: 100.09, CaCl2: 110.98 };
  var CACO3_EQ = 50.04;   // g de CaCO3 par équivalent : TAC (mg/L) / 50,04 = mmol/L
  var CYA_PKA = 6.88;     // acide cyanurique, première acidité

  // Densité des acides selon leur concentration massique (%)
  var DENSITE = {
    hcl: [[0, 0.998], [10, 1.048], [15, 1.073], [20, 1.098], [25, 1.124], [30, 1.149], [33, 1.164], [35, 1.174], [37, 1.184]],
    h2so4: [[0, 0.998], [10, 1.066], [15, 1.102], [20, 1.139], [25, 1.178], [30, 1.219], [35, 1.260], [37, 1.277],
      [40, 1.303], [50, 1.395], [60, 1.498], [70, 1.610], [80, 1.727], [90, 1.814], [98, 1.836]]
  };

  function interp(table, x) {
    if (x <= table[0][0]) return table[0][1];
    for (var i = 1; i < table.length; i++) {
      if (x <= table[i][0]) {
        var a = table[i - 1], b = table[i];
        return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]);
      }
    }
    return table[table.length - 1][1];
  }

  // Constantes apparentes selon la température (Plummer et Busenberg 1982, Harned)
  // et la salinité (coefficients d'activité de Davies).
  function constantes(tempC, selGL) {
    var T = tempC + 273.15;
    var lg = Math.log10(T);
    var logK1 = -356.3094 - 0.06091964 * T + 21834.37 / T + 126.8339 * lg - 1684915 / (T * T);
    var logK2 = -107.8871 - 0.03252849 * T + 5151.79 / T + 38.92561 * lg - 563713.9 / (T * T);
    var pKw = 4470.99 / T - 6.0875 + 0.01706 * T;
    var I = Math.max(0, selGL || 0) / MM.NaCl + 0.003;
    var A = 0.4918 + 0.00066 * tempC;
    var r = Math.sqrt(I);
    var dav = r / (1 + r) - 0.3 * I;
    var lg1 = -A * dav, lg2 = -4 * A * dav;
    return {
      I: I, g1: Math.pow(10, lg1), g2: Math.pow(10, lg2),
      pK1: -logK1 + lg1,
      pK2: -logK2 - lg1 + lg2,
      pKw: pKw + lg1,
      pKcya: CYA_PKA + lg1
    };
  }

  // À un pH donné : s = part d'alcalinité par mole de carbone, w = OH - H, f = part ionisée du stabilisant
  function especes(pH, k) {
    var aH = Math.pow(10, -pH);
    var K1 = Math.pow(10, -k.pK1), K2 = Math.pow(10, -k.pK2), Kc = Math.pow(10, -k.pKcya);
    var a1 = 1 / (1 + aH / K1 + K2 / aH);
    var a2 = a1 * K2 / aH;
    return {
      s: a1 + 2 * a2,
      w: Math.pow(10, -k.pKw) / aH - aH / k.g1,
      f: Kc / (Kc + aH)
    };
  }

  // Correction du pH. o = { pH, cible, tac (mg/L CaCO3), stab (mg/L), temp (°C), sel (g/L) }.
  // Résultat en mol/L : acide (équivalents H+) ou base (moles de carbonate de sodium).
  function ph(o) {
    var k = constantes(o.temp, o.sel);
    var cyaMol = Math.max(0, o.stab || 0) / (MM.CYA * 1000);
    var e0 = especes(o.pH, k), e1 = especes(o.cible, k);
    var alk0 = o.tac / (CACO3_EQ * 1000);
    var cya0 = cyaMol * e0.f, cya1 = cyaMol * e1.f;
    var carb0 = alk0 - cya0;
    var ct = (carb0 - e0.w) / e0.s;
    var tacFaible = false;
    if (!(ct > 0)) { ct = 0; tacFaible = true; }
    var alkCible = ct * e1.s + e1.w + cya1;   // alcalinité au pH visé, carbone inchangé
    var r = {
      k: k, e0: e0, e1: e1, cyaMol: cyaMol, alk0: alk0, cya0: cya0, cya1: cya1,
      carb0: carb0, ct: ct, tacFaible: tacFaible, acide: 0, base: 0, alk1: alk0
    };
    if (o.cible < o.pH) {
      r.acide = alk0 - alkCible;
      r.alk1 = alkCible;
    } else if (o.cible > o.pH) {
      // Na2CO3 : +2 équivalents d'alcalinité et +1 mole de carbone par mole
      r.base = (alkCible - alk0) / (2 - e1.s);
      r.alk1 = alk0 + 2 * r.base;
    }
    r.tacApres = r.alk1 * CACO3_EQ * 1000;
    return r;
  }

  // Indice de saturation de la calcite (équivalent à l'indice de Langelier) :
  // SI = log({Ca²⁺}·{CO₃²⁻} ÷ Ksp). Négatif : eau agressive ; positif : eau entartrante.
  // o = { pH, tac (mg/L CaCO3), stab (mg/L), temp (°C), sel (g/L), ca (dureté calcique, mg/L CaCO3) }.
  // Ksp de la calcite selon la température : Plummer et Busenberg 1982, comme pK1 et pK2.
  function saturation(o) {
    var k = constantes(o.temp, o.sel);
    var T = o.temp + 273.15;
    var logKsp = -171.9065 - 0.077993 * T + 2839.319 / T + 71.595 * Math.log10(T);
    var aH = Math.pow(10, -o.pH);
    var K1 = Math.pow(10, -k.pK1), K2 = Math.pow(10, -k.pK2);
    var a1 = 1 / (1 + aH / K1 + K2 / aH);
    var a2 = a1 * K2 / aH;                     // part du carbone sous forme de carbonate
    var e = especes(o.pH, k);
    var cya = Math.max(0, o.stab || 0) / (MM.CYA * 1000) * e.f;
    var carb = o.tac / (CACO3_EQ * 1000) - cya;
    var ct = Math.max(0, (carb - e.w) / e.s);
    var co3 = ct * a2;                         // mol/L
    var ca = Math.max(0, o.ca) / (MM.CaCO3 * 1000);
    var produit = k.g2 * ca * k.g2 * co3;
    var si = produit > 0 ? Math.log10(produit) - logKsp : -Infinity;
    return { k: k, logKsp: logKsp, ca: ca, co3: co3, ct: ct, si: si };
  }
  // Chlorure de calcium anhydre pur : g pour monter la dureté de (cible − mesure) mg/L de CaCO3
  function calcium(V, mesure, cible) { return (cible - mesure) / MM.CaCO3 * MM.CaCl2 * V; }

  // Pouvoir d'un pH moins : équivalents d'acide par unité (g pour la poudre, L pour un liquide)
  function acide(type, pct) {
    var p = pct / 100;
    if (type === 'hcl') {
      var dh = interp(DENSITE.hcl, pct);
      return { unite: 'L', densite: dh, eqParUnite: p * dh * 1000 / MM.HCl };
    }
    if (type === 'h2so4') {
      var ds = interp(DENSITE.h2so4, pct);
      return { unite: 'L', densite: ds, eqParUnite: 2 * p * ds * 1000 / MM.H2SO4 };
    }
    return { unite: 'g', eqParUnite: p / MM.NaHSO4 };
  }

  function sel(V, mesure, cible) { return (cible - mesure) * V; }                // kg
  function stabilisant(V, mesure, cible, purete) { return (cible - mesure) * V / (purete / 100); } // g
  function tacPlus(V, mesure, cible) { return (cible - mesure) / CACO3_EQ * MM.NaHCO3 * V; }  // g
  // Acide (moles d'équivalents) pour baisser le TAC, avec aération pour ramener le pH
  function tacMoins(V, mesure, cible) { return (mesure - cible) / CACO3_EQ * V; }

  // Chlore : g de chlore actif à apporter, puis quantité du produit
  function densiteChloreLiquide(pct) { return 1 + 0.0165 * pct; }
  function chlore(V, ecart, type, pct) {
    var actif = ecart * V; // g
    if (type === 'liquide') {
      var d = densiteChloreLiquide(pct);
      var gL = pct * 10 * d;
      return { actif: actif, unite: 'L', quantite: actif / gL, gParL: gL, densite: d, stabAjoute: 0 };
    }
    return {
      actif: actif, unite: 'g', quantite: actif / (pct / 100),
      stabAjoute: type === 'dichlore' ? 0.9 * ecart : 0
    };
  }
  function heuresElectrolyse(V, ecart, gParHeure) { return ecart * V / gParHeure; }

  // Entretien : part de l'eau renouvelée par an, déduite du sel ajouté (kg) au taux visé (g/L).
  // Le sel ne s'use pas (l'électrolyseur le recycle) : il ne part qu'avec l'eau.
  function renouvellement(kgSelAn, V, selGL) { return kgSelAn / (selGL * V); }

  // Anti-phosphates : dose de l'étiquette (ml pour m3 et ppb), proportionnelle au volume et à l'écart
  function phosphates(V, ecart, ml, m3, ppb) { return ml * (V / m3) * (ecart / ppb); }

  // Renouvellement d'eau pour passer de mesure à cible (eau neuve sans le produit)
  function dilution(V, mesure, cible) {
    var part = 1 - cible / mesure;
    return { part: part, m3: part * V };
  }

  // Unités des trousses d'analyse. f : valeur en unité de base pour 1 unité lue ; d : décimales utiles.
  // L'unité de base (la première de chaque liste) est celle des calculs.
  var UNITES = {
    cl: { base: 'mg/L', liste: [
      { id: 'mgl', court: 'mg/L', f: 1, d: 1 },
      { id: 'ppm', court: 'ppm', f: 1, d: 1 }
    ] },
    sel: { base: 'g/L', liste: [
      { id: 'gl', court: 'g/L', f: 1, d: 2 },
      { id: 'ppm', court: 'ppm', f: 0.001, d: 0 },          // 1 g/L = 1 000 ppm (mg/L)
      { id: 'ppt', court: 'ppt', f: 1, d: 2 },              // parties pour mille (‰), g/kg ≈ g/L
      { id: 'pct', court: '%', f: 10, d: 3 }                // 1 % = 10 g/L
    ] },
    stab: { base: 'mg/L', liste: [
      { id: 'mgl', court: 'mg/L', f: 1, d: 0 },
      { id: 'ppm', court: 'ppm', f: 1, d: 0 }
    ] },
    phos: { base: 'ppb', liste: [
      { id: 'ppb', court: 'ppb', f: 1, d: 0 },              // µg/L
      { id: 'ppm', court: 'ppm', f: 1000, d: 3 },
      { id: 'mgl', court: 'mg/L', f: 1000, d: 3 }
    ] },
    tac: { base: 'mg/L', liste: [
      { id: 'mgl', court: 'mg/L', f: 1, d: 0 },             // mg/L de CaCO3
      { id: 'ppm', court: 'ppm', f: 1, d: 0 },
      { id: 'f', court: '°f', f: 10, d: 1 },                // degré français
      { id: 'dh', court: '°dH', f: 17.848, d: 1 }           // degré allemand (KH)
    ] },
    th: { base: 'mg/L', liste: [                            // dureté calcique, en CaCO3, comme le TAC
      { id: 'mgl', court: 'mg/L', f: 1, d: 0 },
      { id: 'ppm', court: 'ppm', f: 1, d: 0 },
      { id: 'f', court: '°f', f: 10, d: 1 },
      { id: 'dh', court: '°dH', f: 17.848, d: 1 }
    ] }
  };
  function unite(p, id) {
    var l = UNITES[p].liste;
    for (var i = 0; i < l.length; i++) if (l[i].id === id) return l[i];
    return l[0];
  }

  return {
    UNITES: UNITES, unite: unite,
    MM: MM, CACO3_EQ: CACO3_EQ, interp: interp, constantes: constantes, especes: especes,
    ph: ph, acide: acide, sel: sel, stabilisant: stabilisant, tacPlus: tacPlus, tacMoins: tacMoins,
    chlore: chlore, densiteChloreLiquide: densiteChloreLiquide, heuresElectrolyse: heuresElectrolyse,
    renouvellement: renouvellement, phosphates: phosphates, dilution: dilution,
    saturation: saturation, calcium: calcium
  };
})();
