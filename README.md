# Calculateur piscine au sel

Page web unique pour doser les produits d'une piscine au sel avec électrolyseur, selon le volume du bassin et les mesures du jour : pH, chlore libre et total, sel, stabilisant, anti-phosphates, TAC et dureté calcique. Chaque mesure se saisit dans l'unité de la trousse d'analyse, et chaque résultat affiche le détail de son calcul. La page dit si la baignade est possible, liste les étapes dans l'ordre avec l'attente entre deux produits, tient un journal des analyses et s'ouvre hors connexion.

En ligne : https://gharel.github.io/piscine/

## Utilisation

Ouvrez `index.html` dans un navigateur (en ligne ou en local). Saisissez le volume une fois, puis vos mesures. Les saisies restent dans le navigateur (localStorage) d'une visite à l'autre : le volume, les produits et les valeurs visées ne se ressaisissent pas.

### En-tête

En haut de la page, l'en-tête commun des applis perso : l'icône de l'appli (trois vagues) et son nom, puis à droite :

- le **bouton de thème**, à trois états qui se suivent à chaque appui : thème du système (par défaut), clair, sombre. L'icône (demi-cercle, soleil, lune) et le libellé du bouton disent l'état en cours. Le choix est rangé dans la clé commune `skazy-outils:theme`, partagée par les outils de gharel.github.io, et posé avant l'affichage par `mode.js` ; le mode nuit de Brave (Dark Reader) est désactivé (`darkreader-lock`) ;
- le **lien « gh. »**, le logo de la page perso, qui mène à https://gharel.github.io/perso/.

### Modes

Deux onglets sous le titre, **Simple** (par défaut) et **Avancé** (boutons radio : les flèches du clavier passent de l'un à l'autre). Le choix est gardé et posé avant l'affichage par `mode.js`.

- **Mode simple** : la carte « Votre bassin », la carte « Vos mesures » avec la liste « À faire, dans l'ordre », le journal et les précautions. Les cibles sont les valeurs conseillées.
- **Mode avancé** : en plus, une carte par paramètre, dans l'ordre de traitement (TAC, pH, dureté et équilibre, stabilisant, sel, anti-phosphates, chlore), avec la valeur mesurée rappelée, la valeur visée réglable, le conseil, le résultat et le détail du calcul ; puis l'entretien périodique et le tableau des valeurs recommandées (replié). Dans la liste « À faire », le nom de chaque paramètre mène à sa carte.

Les mesures se saisissent au même endroit dans les deux modes ; la liste « À faire » est en haut de page dans les deux.

### Votre bassin

- **Volume** : vide à la première visite (des doses calculées pour un volume par défaut seraient fausses sans prévenir), puis gardé sur l'appareil. Tant qu'il manque, la liste le demande.
- **Calculer le volume** (repli) : bassin rectangulaire, rond, ovale (π × L × l ÷ 4) ou de forme libre (surface de l'eau en m²), avec les profondeurs mini et maxi (une seule suffit pour un fond plat) ; « Utiliser ce volume » le reporte dans le champ.
- **Mes produits et mon électrolyseur** (repli, dans les deux modes) : le pH moins (poudre de bisulfate de sodium, acide chlorhydrique ou sulfurique) et sa pureté ou concentration, le chlore choc (hypochlorite de calcium, dichlore, chlore liquide) et sa teneur en chlore actif, la production de l'électrolyseur (g/h), la durée de filtration (h/jour, avec la durée conseillée en dessous) et la dose de l'étiquette de l'anti-phosphates. Réglés une fois, ils valent pour les deux modes.

### Vos mesures

pH, chlore libre, sel, stabilisant, phosphates, TAC et température de l'eau ; dans « Autres mesures (facultatif) », le chlore total et la dureté calcique (TH). Sous chaque champ : la valeur visée, ou, si la saisie est refusée, son message (relié au champ pour les lecteurs d'écran). La touche Entrée passe au champ suivant ; après la dernière mesure, elle mène à la liste.

- **Effacer les mesures** vide les mesures du jour (le volume, les produits et les cibles restent), avec « Annuler » pendant quelques secondes.
- La date de la dernière analyse enregistrée dans le journal est rappelée en haut de la carte, avec un rappel au-delà de 14 jours.

### À faire, dans l'ordre

1. **Le verdict de baignade**, d'après le chlore libre, le pH et, si le chlore total est saisi, les chloramines :
   - *possible* : chlore libre de 1 à 3 mg/L et pH de 7,0 à 7,6 ;
   - *possible, à surveiller* : chlore libre de 0,5 à 1 ou de 3 à 5 mg/L, pH de 6,8 à 7,0 ou de 7,6 à 8,0, chlore combiné de 0,6 à 1 mg/L ;
   - *déconseillée* : chlore libre sous 0,5 ou au-dessus de 5 mg/L, pH sous 6,8 ou au-dessus de 8,0, chlore combiné au-dessus de 1 mg/L.
2. **Une étape numérotée par paramètre à corriger ou à vérifier**, dans l'ordre de traitement (TAC, pH, dureté, stabilisant, sel, anti-phosphates, chlore, filtration), avec son état, l'action, puis l'attente avant le produit suivant et la précaution utile (gants et lunettes pour les acides, jamais d'acide avec le chlore, électrolyseur arrêté pour le sel…). Quand le TAC est à corriger, l'étape du pH demande de le remesurer après, sans dose (la correction du TAC déplace le pH). Les paramètres corrects tiennent en une ligne à la fin (« Déjà correct : … »).
3. **La case « Fait »** de chaque étape note l'heure et l'heure à partir de laquelle passer à l'étape suivante (TAC 6 h, pH 4 h, dureté 6 h, stabilisant 4 h, sel et anti-phosphates 24 h). Elle se décoche d'elle-même si l'action change (nouvelle mesure).
4. **Les états graves passent au rouge** : chlore libre sous 0,5 mg/L, pH sous 6,8 ou au-dessus de 8,0, chloramines.
5. **Copier la liste** et **Partager** (sur les appareils qui le permettent) donnent un texte prêt à envoyer : le verdict, les étapes et une **liste de courses** qui additionne les quantités par produit (le sel en sacs de 25 kg).
6. Quand la liste est hors de l'écran, une barre fixée en bas rappelle le nombre d'étapes et y ramène (« Voir ») ; elle se cache pendant la saisie.

Une saisie refusée ou un réglage manquant (valeur visée, dose de l'étiquette) ne fait plus disparaître la ligne : elle reste, avec un bouton « Corriger » qui mène au champ (en passant au mode avancé s'il n'existe que là, et en ouvrant son repli). Pour les lecteurs d'écran, un seul résumé (verdict et étapes) est annoncé, après une pause dans la saisie.

### Chlore combiné (chloramines)

Avec le chlore total, chlore combiné = total − libre. Au-dessus de 0,6 mg/L, la carte et la liste demandent un choc au point de rupture : monter le chlore libre de 10 fois le chlore combiné (au moins jusqu'au chlore visé), avec le chlore choc choisi, filtration 24 h, baignade quand le chlore libre est revenu sous 3 mg/L. Entre 0,2 et 0,6 mg/L, une note demande de le surveiller. Un chlore total plus bas que le chlore libre est signalé comme une erreur de mesure.

### Dureté et équilibre de l'eau

Avec la dureté calcique, le pH, le TAC et la température, la carte calcule l'indice de saturation de la calcite (équivalent à l'indice de Langelier), au pH et au TAC mesurés puis aux valeurs visées, car leurs corrections passent avant :

- au-dessus de +0,5 : eau **entartrante** (calcaire sur la cellule de l'électrolyseur) ; conseils : pH et TAC vers leur cible, eau neuve moins calcaire ou séquestrant si la dureté dépasse 300 mg/L, détartrage de la cellule ;
- de −0,5 à +0,5 : eau **équilibrée** ;
- de −1 à −0,5 avec une dureté dans la plage : eau **un peu agressive**, sans étape à faire (c'est le cas courant à pH 7,2) ;
- sous −0,5 avec une dureté sous 100 mg/L (**trop douce**), ou sous −1 : chlorure de calcium jusqu'au TH visé.

### Filtration

Avec la température de l'eau, la durée conseillée est la température ÷ 2, en heures par jour (4 h au moins), et 4 h en hivernage actif sous 12 °C. Une étape « Filtration » apparaît quand la durée réglée s'en écarte de plus d'une heure ; sous 15 °C, elle rappelle que la plupart des électrolyseurs produisent peu.

### Journal

« Enregistrer dans le journal » garde l'analyse du jour (date, volume et mesures en unité de base), avec « Annuler ». La carte « Journal » (dans les deux modes) montre une petite courbe par paramètre, avec la plage correcte en bande verte, et la liste des analyses (chacune supprimable, avec « Annuler »). « Exporter (CSV) » donne un fichier pour un tableur (séparateur point-virgule, virgule décimale) ; « Effacer le journal » demande confirmation. Le journal reste sur l'appareil, et « Tout réinitialiser » le garde.

À partir du journal, la carte d'entretien propose (« Utiliser ») :

- la **remontée du pH par semaine** : médiane des hausses entre deux analyses à 2 à 21 jours d'écart ;
- le **sel perdu par an** : médiane des baisses entre deux analyses à 7 à 120 jours d'écart, en sacs de 25 kg.

Il faut au moins deux paires d'analyses pour chaque estimation.

### Entretien périodique (mode avancé)

Plutôt qu'un gros ajout par an, des doses régulières qui gardent le sel et le stabilisant près de leur cible (un sel qui baisse fait chuter la production de l'électrolyseur, un stabilisant qui baisse laisse le soleil détruire le chlore : l'eau verdit). À partir du sel ajouté par an (en sacs de 25 kg), de la fréquence choisie (tous les 1 à 6 mois, 3 par défaut) et de la remontée du pH par semaine, la carte donne :

- le sel et le stabilisant à ajouter à chaque échéance, et le taux le plus bas atteint juste avant, comparé à un seul ajout par an ;
- la dose de pH moins de chaque semaine et le total à prévoir sur la période, avec la baisse du TAC qu'elle entraîne ;
- un rythme de contrôle léger (bandelette pH et chlore toutes les 2 semaines, analyse complète à chaque ajout de sel, enregistrée dans le journal) et la dose de sel et de stabilisant par m³ d'eau neuve après un débordement ou une vidange.

### Hors connexion

Sur le site en ligne (https), un service worker (`sw.js`) garde une copie de la page : elle s'ouvre sans réseau, et le manifeste (`manifest.webmanifest`) permet de l'installer sur l'écran d'accueil. Il sert toujours la dernière version publiée quand le réseau répond (en moins de 4 s), la copie sinon. Ouverte depuis un fichier local, la page s'en passe.

### Réinitialiser

« Tout réinitialiser », en bas de page, remet le volume, les produits, les valeurs visées et les mesures aux valeurs par défaut, après confirmation. Le journal est gardé.

## Valeurs recommandées

| Paramètre | À viser | Plage correcte |
|---|---|---|
| pH | 7,2 | 7,0 à 7,4 |
| Chlore libre | 2 mg/L | 1 à 3 mg/L, et au moins 5 % du stabilisant |
| Chlore combiné | 0 | moins de 0,6 mg/L |
| Sel | 4 à 5 g/L (4 000 à 5 000 ppm) | selon la notice ; 1,5 à 2 g/L en basse salinité |
| Stabilisant | 30 à 40 mg/L | 20 à 50 mg/L |
| Phosphates | 0 ppb après traitement | moins de 100 ppb |
| TAC | 80 à 90 mg/L | 80 à 120 mg/L (8 à 12 °f) |
| Dureté calcique | 200 mg/L (20 °f) | 100 à 300 mg/L ; indice de saturation −0,5 à +0,5 |

## Unités

Chaque mesure (sauf le pH et la température) a un choix d'unité, celle affichée par la trousse d'analyse. Changer d'unité garde le nombre saisi et le lit dans la nouvelle unité (3,5 en ppm devient 3,5 g/L) : on choisit l'unité de sa trousse, avant ou après la saisie, sans changer la dose. Seule la valeur visée, réglée par l'appli, est convertie. Les calculs se font en unité de base, et le détail du calcul montre la conversion. Le chlore total suit l'unité du chlore libre.

| Paramètre | Unités proposées | Base des calculs |
|---|---|---|
| Chlore libre et total | mg/L, ppm (identiques) | mg/L |
| Sel | ppm (par défaut), g/L, ppt (‰), % | g/L : 1 g/L = 1 000 ppm = 1 ppt = 0,1 % |
| Stabilisant | mg/L, ppm (identiques) | mg/L |
| Phosphates | ppb, ppm, mg/L | ppb : 1 ppm = 1 mg/L = 1 000 ppb |
| TAC | mg/L, ppm, °f, °dH | mg/L de CaCO₃ : 1 °f = 10 mg/L, 1 °dH = 17,85 mg/L |
| Dureté calcique | mg/L, ppm, °f, °dH | mg/L de CaCO₃, comme le TAC |

**Unité probablement mal choisie** : quand une mesure est improbable dans l'unité choisie mais courante dans une autre (3 500 saisi en g/L pour le sel, 140 saisi en °f pour le TAC), la ligne propose un bouton « Lire … en … » qui change l'unité. Un sel mesuré entre 0 et 0,5 g/L (hors 0), presque toujours lu dans une autre unité (3,5 g/L saisi en ppm), n'affiche pas de quantité à acheter : la ligne « Unité à vérifier » propose de relire la mesure dans l'unité plausible, ou de garder l'unité choisie (la dose s'affiche alors, avec un rappel).

Les saisies enregistrées avant l'arrivée des unités sont relues dans leurs anciennes unités (sel en g/L).

## Bornes de saisie

Une valeur qui n'est pas un nombre ou qui est négative est refusée ; hors des bornes ci-dessous, elle est jugée improbable (erreur de mesure, de saisie ou d'unité). Dans les deux cas, le champ passe en rouge, son message s'affiche sous le champ, et la carte comme la liste l'affichent à la place de la dose (« Valeur improbable, vérifiez la mesure » et la plage attendue). Les valeurs visées suivent les mêmes bornes que les mesures.

| Champ | Bornes (unité de base) | Pourquoi |
|---|---|---|
| Volume | plus de 0, jusqu'à 1 000 m³ | piscine privée ; 0 est refusé |
| Température de l'eau | 0 à 40 °C | eau liquide d'un bassin |
| pH | 6 à 9 | au-delà, trousse ou saisie en cause |
| Chlore libre et total | 0 à 20 mg/L | au-dessus des chocs courants (10 à 15 mg/L) |
| Sel | 0 à 15 g/L | trois fois le haut des électrolyseurs ; 3 500 saisi en g/L est refusé |
| Stabilisant | 0 à 300 mg/L | au-dessus des taux relevés après des années de dichlore |
| Phosphates | 0 à 10 000 ppb | 10 ppm, au-delà des trousses courantes |
| TAC | 0 à 500 mg/L | quatre fois le haut de la plage |
| Dureté calcique | 0 à 1 000 mg/L | eaux très calcaires comprises |

Dans l'aide au volume, une dimension négative est refusée.

## Calculs

V = volume en m³. 1 mg/L dans 1 m³ = 1 g ; 1 g/L dans 1 m³ = 1 kg.

| Paramètre | Calcul |
|---|---|
| TAC | Monter : bicarbonate de sodium, g = écart × 1,68 × V. Baisser : acide, mol = écart ÷ 50,04 × V, en plusieurs fois avec aération (le pH revient sans que le TAC remonte). |
| Sel | kg = (cible − mesure) × V, en sacs de 25 kg |
| Stabilisant (acide cyanurique 99 %) | g = (cible − mesure) × V ÷ 0,99 |
| Chlore libre | g de chlore actif = écart × V ; électrolyseur : heures = g ÷ production (g/h) ; choc : g ÷ teneur en chlore actif. Le dichlore ajoute 0,9 mg/L de stabilisant par mg/L de chlore. Minimum conseillé : 5 % du stabilisant. |
| Chlore combiné | Total − libre ; au-delà de 0,6 mg/L, choc au point de rupture : hausse du chlore libre = 10 × chlore combiné (au moins jusqu'au chlore visé), dosée comme le chlore choc. |
| pH | Modèle des carbonates : l'acide (ou le carbonate de sodium) nécessaire est la variation d'alcalinité des carbonates et du stabilisant entre le pH mesuré et le pH visé, à carbone total constant. Constantes corrigées selon la température (Plummer et Busenberg 1982) et la salinité (Davies). Température non saisie : 25 °C. Produits : bisulfate de sodium, acide chlorhydrique, acide sulfurique ; carbonate de sodium pour le pH plus. |
| Indice de saturation | SI = log({Ca²⁺} × {CO₃²⁻} ÷ Ksp) : carbonate tiré du TAC (part du stabilisant déduite) au pH et à la température, avec les constantes du modèle du pH ; Ksp de la calcite selon la température (Plummer et Busenberg 1982) ; activités des ions doubles par Davies. |
| Dureté calcique | Chlorure de calcium anhydre : g = écart (mg/L de CaCO₃) × 110,98 ÷ 100,09 × V, soit 1,11 g par m³ et par mg/L ; un tiers de plus en paillettes dihydratées à 77 %. |
| Filtration | Heures par jour = température ÷ 2 (arrondi à la demi-heure, 4 h au moins) ; 4 h sous 12 °C. |
| Anti-phosphates | mL = dose de l'étiquette × (V ÷ volume de l'étiquette) × (écart ÷ taux de l'étiquette). Par défaut 75 mL pour 10 m³ et 500 ppb. |
| Valeur trop haute | Part d'eau à renouveler = 1 − cible ÷ mesure |
| Entretien : sel et stabilisant | Le sel ne s'use pas (l'électrolyseur le recycle) : il part avec l'eau renouvelée, et le stabilisant avec lui. Part d'eau renouvelée par an = sel ajouté par an (kg) ÷ (sel visé × V). Par échéance de n mois : sel = kg par an × n ÷ 12 ; stabilisant (g) = part renouvelée × stabilisant visé × V × n ÷ 12 ÷ 0,99. |
| Entretien : pH moins | Acide pour ramener chaque semaine le pH de (visé + remontée) au pH visé, avec le modèle du pH, au TAC, stabilisant et sel visés. Il retire autant de TAC : acide (mmol/L) × 50,04 mg/L par semaine. |

Valeurs indicatives : la notice des produits et de l'électrolyseur prime.

## Données gardées dans le navigateur

| Clé localStorage | Contenu |
|---|---|
| `calculateur-piscine-v1` | les champs (volume, produits, valeurs visées, mesures, entretien, unités) |
| `calculateur-piscine-mode` | le mode, simple ou avancé |
| `calculateur-piscine-journal` | le journal des analyses (500 au plus) |
| `calculateur-piscine-faits` | les étapes cochées « Fait », avec l'heure |
| `skazy-outils:theme` | le thème, commun aux outils de gharel.github.io |

## Fichiers et publication

- `index.html` : la page et ses styles ;
- `mode.js` : le mode d'affichage (simple ou avancé) et le thème choisi, posés avant le rendu ;
- `socle-shadcn.css` : le socle commun des applis perso (shadcn/ui en CSS pur), copie du maître `perso/socle/socle-shadcn.css` ;
- `polices/` : la police Inter (sous-ensembles latin et latin étendu), servie par le site ;
- `calculs.js` : les calculs purs, sans accès à la page (`Calc`) ;
- `page.js` : la lecture des saisies, l'affichage des résultats, la liste, le journal et l'enregistrement dans le navigateur, et la typographie française à l'affichage (espaces insécables avant `: ; ! ? » · % €`, après `«`, entre un nombre et son unité, dans le texte comme dans les attributs `aria-label`, `title` et `placeholder`) ;
- `sw.js` : le service worker (hors connexion) ; sa constante `CACHE` change avec la liste des fichiers qu'il garde ;
- `manifest.webmanifest` et `icones/` : le manifeste et les icônes de l'appli installée (192 et 512 px, masquable, Apple).

Aucun script n'est écrit dans `index.html` : sa politique de sécurité (balise `Content-Security-Policy`) n'accepte que les scripts de ces fichiers.

Chaque push sur `main` publie le site sur GitHub Pages par le workflow `.github/workflows/publier.yml`, qui ne copie que ces fichiers et les dossiers `polices/` et `icones/` (pas ce README) : un nouveau fichier du site s'ajoute à sa liste, et à celle de `sw.js` s'il doit marcher hors connexion.
