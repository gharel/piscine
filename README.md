# Calculateur piscine au sel

Page web unique pour doser les produits d'une piscine au sel avec électrolyseur, selon le volume du bassin et les mesures du jour : pH, chlore libre, sel, stabilisant, anti-phosphates et TAC. Chaque mesure se saisit dans l'unité de la trousse d'analyse, et chaque résultat affiche le détail de son calcul.

En ligne : https://gharel.github.io/piscine/

## Utilisation

Ouvrez `index.html` dans un navigateur (en ligne ou en local, hors connexion). Saisissez le volume, puis vos mesures. Les saisies restent dans le navigateur (localStorage).

### En-tête

En haut de la page, l'en-tête commun des applis perso : l'icône de l'appli (trois vagues) et son nom, puis à droite :

- le **bouton de thème**, à trois états qui se suivent à chaque appui : thème du système (par défaut), clair, sombre. L'icône (demi-cercle, soleil, lune) et le libellé du bouton disent l'état en cours. Le choix est rangé dans la clé commune `skazy-outils:theme`, partagée par les outils de gharel.github.io, et posé avant l'affichage par `mode.js` ; le mode nuit de Brave (Dark Reader) est désactivé (`darkreader-lock`) ;
- le **lien « gh. »**, le logo de la page perso, qui mène à https://gharel.github.io/perso/.

### Modes

Un interrupteur « Mode avancé » sous le titre choisit l'affichage :

- **Mode simple** (par défaut) : le volume et un formulaire court de six mesures (pH, chlore, sel, stabilisant, phosphates, TAC), avec l'unité au choix et la cible rappelée sous chacune, puis la liste « À faire, dans l'ordre » : une ligne par mesure, dans l'ordre de traitement (le TAC avant le pH), avec son état et l'action. Quand le TAC est à corriger, la ligne du pH demande de le remesurer après la correction du TAC, sans dose (la correction du TAC déplace le pH). Les cibles et produits sont ceux du mode avancé, réglés par défaut sur les valeurs conseillées.
- **Mode avancé** : une carte par paramètre avec la température, les cibles, le choix et la concentration des produits, la production de l'électrolyseur, la dose de l'étiquette anti-phosphates, le tableau des valeurs recommandées, l'explication du TAC, l'entretien périodique et le détail de chaque calcul. La liste « À faire, dans l'ordre » y est la même qu'en mode simple ; la carte pH garde sa dose, avec une mise en garde quand le TAC est hors plage.

### Entretien périodique (mode avancé)

Plutôt qu'un gros ajout par an, des doses régulières qui gardent le sel et le stabilisant près de leur cible (un sel qui baisse fait chuter la production de l'électrolyseur, un stabilisant qui baisse laisse le soleil détruire le chlore : l'eau verdit). À partir du sel ajouté par an (en sacs de 25 kg), de la fréquence choisie (tous les 1 à 6 mois, 3 par défaut) et de la remontée du pH par semaine, la carte donne :

- le sel et le stabilisant à ajouter à chaque échéance, et le taux le plus bas atteint juste avant, comparé à un seul ajout par an ;
- la dose de pH moins de chaque semaine et le total à prévoir sur la période, avec la baisse du TAC qu'elle entraîne ;
- un rythme de contrôle léger (bandelette pH et chlore toutes les 2 semaines, analyse complète à chaque ajout de sel) et la dose de sel et de stabilisant par m³ d'eau neuve après un débordement ou une vidange.

## Valeurs recommandées

| Paramètre | À viser | Plage correcte |
|---|---|---|
| pH | 7,2 | 7,0 à 7,4 |
| Chlore libre | 2 mg/L | 1 à 3 mg/L, et au moins 5 % du stabilisant |
| Sel | 4 à 5 g/L (4 000 à 5 000 ppm) | selon la notice ; 1,5 à 2 g/L en basse salinité |
| Stabilisant | 30 à 40 mg/L | 20 à 50 mg/L |
| Phosphates | 0 ppb après traitement | moins de 100 ppb |
| TAC | 80 à 90 mg/L | 80 à 120 mg/L (8 à 12 °f) |

## Unités

Chaque mesure (sauf le pH) a un choix d'unité, celle affichée par la trousse d'analyse. Changer d'unité garde le nombre saisi et le lit dans la nouvelle unité (3,5 en ppm devient 3,5 g/L) : on choisit l'unité de sa trousse, avant ou après la saisie, sans changer la dose. Seule la valeur visée, réglée par l'appli, est convertie. Les calculs se font en unité de base, et le détail du calcul montre la conversion.

| Paramètre | Unités proposées | Base des calculs |
|---|---|---|
| Chlore libre | mg/L, ppm (identiques) | mg/L |
| Sel | ppm (par défaut), g/L, ppt (‰), % | g/L : 1 g/L = 1 000 ppm = 1 ppt = 0,1 % |
| Stabilisant | mg/L, ppm (identiques) | mg/L |
| Phosphates | ppb, ppm, mg/L | ppb : 1 ppm = 1 mg/L = 1 000 ppb |
| TAC | mg/L, ppm, °f, °dH | mg/L de CaCO₃ : 1 °f = 10 mg/L, 1 °dH = 17,85 mg/L |

Les saisies enregistrées avant l'arrivée des unités sont relues dans leurs anciennes unités (sel en g/L).

## Bornes de saisie

Une valeur qui n'est pas un nombre ou qui est négative est refusée ; hors des bornes ci-dessous, elle est jugée improbable (erreur de mesure, de saisie ou d'unité). Dans les deux cas, le champ passe en rouge et la carte comme la liste affichent un message à la place de la dose (« Valeur improbable, vérifiez la mesure » et la plage attendue). Les valeurs visées suivent les mêmes bornes que les mesures.

| Champ | Bornes (unité de base) | Pourquoi |
|---|---|---|
| Volume | plus de 0, jusqu'à 1 000 m³ | piscine privée ; 0 est refusé |
| Température de l'eau | 0 à 40 °C | eau liquide d'un bassin |
| pH | 6 à 9 | au-delà, trousse ou saisie en cause |
| Chlore libre | 0 à 20 mg/L | au-dessus des chocs courants (10 à 15 mg/L) |
| Sel | 0 à 15 g/L | trois fois le haut des électrolyseurs ; 3 500 saisi en g/L est refusé |
| Stabilisant | 0 à 300 mg/L | au-dessus des taux relevés après des années de dichlore |
| Phosphates | 0 à 10 000 ppb | 10 ppm, au-delà des trousses courantes |
| TAC | 0 à 500 mg/L | quatre fois le haut de la plage |

Un sel mesuré entre 0 et 0,5 g/L (hors 0) garde sa dose, avec un rappel : c'est souvent une mesure lue dans une autre unité (3,5 g/L saisi en ppm). Dans l'aide au volume, une dimension négative est refusée.

## Calculs

V = volume en m³. 1 mg/L dans 1 m³ = 1 g ; 1 g/L dans 1 m³ = 1 kg.

| Paramètre | Calcul |
|---|---|
| TAC | Monter : bicarbonate de sodium, g = écart × 1,68 × V. Baisser : acide, mol = écart ÷ 50,04 × V, en plusieurs fois avec aération (le pH revient sans que le TAC remonte). |
| Sel | kg = (cible − mesure) × V, en sacs de 25 kg |
| Stabilisant (acide cyanurique 99 %) | g = (cible − mesure) × V ÷ 0,99 |
| Chlore libre | g de chlore actif = écart × V ; électrolyseur : heures = g ÷ production (g/h) ; choc : g ÷ teneur en chlore actif. Le dichlore ajoute 0,9 mg/L de stabilisant par mg/L de chlore. Minimum conseillé : 5 % du stabilisant. |
| pH | Modèle des carbonates : l'acide (ou le carbonate de sodium) nécessaire est la variation d'alcalinité des carbonates et du stabilisant entre le pH mesuré et le pH visé, à carbone total constant. Constantes corrigées selon la température (Plummer et Busenberg 1982) et la salinité (Davies). Produits : bisulfate de sodium, acide chlorhydrique, acide sulfurique ; carbonate de sodium pour le pH plus. |
| Anti-phosphates | mL = dose de l'étiquette × (V ÷ volume de l'étiquette) × (écart ÷ taux de l'étiquette). Par défaut 75 mL pour 10 m³ et 500 ppb. |
| Valeur trop haute | Part d'eau à renouveler = 1 − cible ÷ mesure |
| Entretien : sel et stabilisant | Le sel ne s'use pas (l'électrolyseur le recycle) : il part avec l'eau renouvelée, et le stabilisant avec lui. Part d'eau renouvelée par an = sel ajouté par an (kg) ÷ (sel visé × V). Par échéance de n mois : sel = kg par an × n ÷ 12 ; stabilisant (g) = part renouvelée × stabilisant visé × V × n ÷ 12 ÷ 0,99. |
| Entretien : pH moins | Acide pour ramener chaque semaine le pH de (visé + remontée) au pH visé, avec le modèle du pH, au TAC, stabilisant et sel visés. Il retire autant de TAC : acide (mmol/L) × 50,04 mg/L par semaine. |

Valeurs indicatives : la notice des produits et de l'électrolyseur prime.

## Fichiers et publication

- `index.html` : la page et ses styles ;
- `mode.js` : le mode d'affichage (simple ou avancé) et le thème choisi, posés avant le rendu ;
- `socle-shadcn.css` : le socle commun des applis perso (shadcn/ui en CSS pur), copie du maître `perso/socle/socle-shadcn.css` ;
- `polices/` : la police Inter (sous-ensembles latin et latin étendu), servie par le site ;
- `calculs.js` : les calculs purs, sans accès à la page (`Calc`) ;
- `page.js` : la lecture des saisies, l'affichage des résultats et l'enregistrement dans le navigateur.

Aucun script n'est écrit dans `index.html` : sa politique de sécurité (balise `Content-Security-Policy`) n'accepte que les scripts de ces fichiers.

Chaque push sur `main` publie le site sur GitHub Pages par le workflow `.github/workflows/publier.yml`, qui ne copie que ces cinq fichiers et le dossier `polices/` (pas ce README) : un nouveau fichier du site s'ajoute à sa liste.
