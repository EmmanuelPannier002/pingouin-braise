---
name: combats-et-equilibrage
description: Créer ou régler un combat du jeu Pingouin Braisé. À utiliser dès qu'une tâche touche à un ennemi, un boss, un sort, une attaque, la mana, l'expérience, les niveaux, un objet ou son prix, un équipement, un esprit de Lucy, un fond de combat, l'interface de combat ou la difficulté.
---

# Combats et équilibrage

**Les chiffres changent souvent : les lire dans le code, jamais ici ni dans un ancien message.** Cette fiche dit où ils sont, comment les régler et ce qu'Emmanuel veut.

| Quoi | Où |
|---|---|
| Statistiques, gains par niveau et sorts des héros | `content/fairy/heros.json` |
| Coût, puissance et effet des sorts et attaques | `content/fairy/actions.json` |
| Ennemis et boss | `content/fairy/ennemis.json` |
| Esprits de Lucy | `content/fairy/esprits.json`, règles dans `src/progression/esprits.js` |
| Objets, équipements et clés | `content/fairy/objets.json`, `equipements.json` |
| Formules et liste de tous les effets possibles | en haut de `src/combat/combat.js` ; durées et ordre des tours : `frise.js` |
| Expérience et niveaux | `src/progression/progression.js` |
| Décisions déjà prises | `docs/VISION.md` : la mettre à jour quand une règle change |

## 1. Ce qu'Emmanuel veut

- **« Dur, mais pas impossible »**, et jamais « juste un sac à PV ». Pour un boss, l'échelle qu'il a donnée : presque infaisable un niveau trop tôt, très dur au
  niveau prévu si on joue bien, encore difficile mais faisable un niveau plus haut.
- **La surprise** : groupes tirés au hasard à chaque réapparition, avec au moins un ennemi de l'espèce qu'on a touchée ; nombre d'ennemis jamais annoncé.
- **De la variété chez un boss** : il emploie toutes ses attaques, et aucune ne revient sans cesse (Tapis écarlate, sauts du Balkan : trop fréquents).
- **Une attaque chargée tient sa promesse** : un tour à se préparer, puis elle part vraiment et fait très mal, même à quelqu'un qui se défend.
- **Une attaque à plusieurs coups ne s'enchaîne pas** quand le boss joue deux fois (`uneFoisParTour`).
- **On ne dit pas qui est visé** par un ennemi qui s'envole.
- **Se défendre ne change pas l'ordre des tours** : il sert à prévoir.
- **Les bonus durent aussi longtemps pour tout le monde**, rapide ou lent, et relancer un bonus remet son compteur sans l'additionner.
- **On ne fuit pas un combat de l'histoire**, et fuir ne soigne pas.
- **Un combat qui apprend quelque chose reste doux** : une variante d'ennemi (`…_frele`) plutôt que d'affaiblir l'ennemi partout.
- **Lucy ne paie que l'invocation** ; les sorts d'un esprit sont payés par sa propre jauge. Si elle tombe, ses esprits partent, sauf si Horlogium la sauve.
- Pas de message pour les petits gains de mana sur un coup reçu : la jauge suffit.

## 2. Équilibrer

- `equilibrage.mjs` **avant et après** le changement, avec les mêmes options. Donner à Emmanuel un petit tableau par niveau.
- Toujours deux cas : sans objet, et avec ce qu'un joueur a vraiment à ce moment (`--objets super_potion:3,ether:2`).
- Repères suivis jusqu'ici : un boss se gagne de justesse sans objet au niveau prévu et presque toujours avec des potions ;
  le combat final du mont Hakobe est prévu pour le niveau 3 ou 4 ; à niveau égal, un groupe ordinaire ne doit pas bloquer.
- Boss (demande d'Emmanuel) : dur, « pas juste un sac à PV ». Regarder « Tours par héros » (13 à 14 pour Balkan) et durcir par une mécanique qu'on voit venir
  (furie `doubleAction`, attaque chargée à parer) avant d'ajouter des PV. Simuler avec l'équipement réel du moment (`--equipement`, Tauros compris) et `--parade oui`.
- Pour un ennemi ordinaire, changer d'abord les PV, puis la force ou la magie. Un ennemi sert souvent dans plusieurs combats (`grep -rn '"<id>"' content`) : les resimuler tous.
- Le joueur automatique est moyen. À 5 points d'écart, ne rien conclure.
- Les chiffres demandés par Emmanuel s'appliquent tels quels ; l'avis tiré des simulations vient après.
- **Demande d'avis ou ordre ?** « Dis-moi ce que tu en penses » : donner un avis avec des chiffres simulés, sans toucher au jeu. Un chiffre donné ou un « vas-y » : l'appliquer.
- **Simuler l'équipe telle qu'elle sera** : tous les esprits, l'équipement des coffres, la météo du lieu. Oublier Tauros avait donné un boss beaucoup trop facile.
- **Simuler tous les changements ensemble.** Deux réglages corrects séparément (glace renforcée, attente avant de rappeler un esprit) ont divisé par deux les
  victoires contre le Balkan.
- Regarder aussi **ce qu'enlève un coup**, en part des PV, au niveau prévu : un sort qui enlève 2 PV est un bug pour le joueur, même si le taux de victoire est bon.
- Un combat ordinaire se juge aussi **en série**, entre deux cristaux, sans oublier la récupération d'après combat : c'est l'enchaînement qui est dur.
- Attaque trop fréquente : mesurer avec `--attaques oui`, et chercher la cause avant de baisser son poids. Un ennemi évite l'élément auquel sa cible résiste,
  même un peu, et se rabat toujours sur la même attaque ; `tetu` l'en empêche.
- Les statistiques sont recalculées à partir du niveau : changer un gain change aussi les parties en cours. Le dire à Emmanuel, et vérifier que rien d'autre n'y bouge.

## 3. Un ennemi

1. `content/fairy/ennemis.json` : copier l'ennemi le plus proche en force. `ia` : poids de chaque action ;
   `resistances` : -25 = craint de 25 %, 100 = insensible, plus de 100 = se soigne ; `xp`, `joyaux`. Bouclier : `"protection": 0.5`
   (moitié des dégâts, jusqu'à ce que le Poing d'acier du dragon le brise). Ne peut pas être sonné : `"immunites": ["sonne"]`.
2. Nouvelle attaque : `content/fairy/actions.json`. Tous les effets possibles sont décrits en haut de
   `src/combat/combat.js` ; un effet nouveau demande aussi son animation dans `src/engine/sceneCombat.js` et un test.
   Attaque de terre : `impactTerre()` fait jaillir des rochers en volume (`jaillirRochers()`) et trembler le sol. Ennemi qui n'évite pas les résistances vues : `"tetu": true`.
   Effets dessinés en code (mot magique, plante, graine, éclair) : `src/engine/effetsCombat.js`, choisis par `visuel` dans l'action. Toute
   `CanvasTexture` y passe en `SRGBColorSpace`, sinon elle sort toute pâle.
3. Le faire apparaître : `rodeurs`, `groupes` ou `combats` du fichier du lieu (`foret.json`, `hakobe.json`, `hargeon.json`), ou
   `rencontres` de `monde.json` pour la carte.
   **Ne jamais annoncer combien d'ennemis attendent dans un combat** (demande d'Emmanuel : « que ce soit vraiment la surprise à chaque fois ») :
   ni « ×2 » ni « +2 », au-dessus d'un groupe, sur le tableau des quêtes ou ailleurs avant le combat. Seul le nom s'affiche (`nomRodeur()` dans
   `rodeurs.js`, qui sert à tous les lieux). Le piège d'avant : « Ours blanc +2 » voulait dire 3 ennemis, et se lisait comme 2.
4. Équilibrer (section 2), puis `combat.mjs` avec **le plus gros groupe possible** : personne ne cache une tête ni ne passe sous le menu.

## 4. Un esprit de Lucy

Trois entrées : l'action (`actions.json`), la clé (`equipements.json` : `type: "cle"`, `rang`, `action`, `pour`) et, s'il a ses
propres statistiques ou reste sur le terrain, `esprits.json` (format en haut de `src/progression/esprits.js` ou, à défaut, `creerCombat`).

- Il passe et repart : `invocation: { id, nom… }` dans l'action ; feuille `<id>_combat.png` (en cases de 64 ou de 128, rien à déclarer).
- Il reste se battre : effet `renfort` avec `unite` et `duree`. Il se place derrière Lucy (`DERRIERE_INVOCATEUR`) ; vérifier avec `combat.mjs --commandes "Invocation>Clé d'or>…"`.
- Un seul esprit de `esprits.json` (clés d'or) sur le terrain à la fois ; le moteur grise les autres.
- Le menu « Invocation » de Lucy se remplit tout seul d'après les clés portées. Prévoir où l'on trouve la clé (coffre, boutique ; `arrivage` d'un marchand pour ne la vendre qu'après une mission).
- À 2, l'esprit est joué par le joueur de Lucy ; dans `colosse_2`, l'autre joueur regarde : essayer ce combat avec `deux-joueurs.mjs --commandes "Invocation>Clé d'or>…"`.

## 5. Un fond de combat

1. Image 3:2 (1536 × 1024) dans `assets/textures/fairy/fond_<lieu>.png`. Si le sol est peint dessus : `tableauEtSol()` dans
   `decorCombat.js`, avec `horizon` = ligne où le sol commence, en pixels / hauteur. Sinon `tableauDeFond()` et un sol à part.
2. Image très claire (neige) : l'assombrir avec `teinte`, sinon le halo efface les personnages.
3. Brancher le décor dans `src/worlds/fairy/index.js` : `sceneRencontre` (par lieu) **et** `sceneHistoire` (par `decor`).
4. **Un sol en relief, à chaque fond de combat, sans attendre qu'Emmanuel le demande** (sa demande : « que tu me fasses ça vraiment à chaque
   background de combat »). Un sol peint à plat, même joli, n'est pas fini. Modèles : `solGrotte()` et `solNeige()` (`solHakobe.js`),
   `solClairiere()` (`solCombat.js`). Pour un nouveau lieu, écrire dans le même esprit :
   - une fonction `lire(x, z)` qui donne la hauteur et la palette de la matière du lieu (dalles, vagues de neige, sable, planches…), prise dans
     les couleurs du tableau. `modeler()` en tire la lumière et les ombres du sol, et soulève vraiment les bords ;
   - le relief est **dans le sol** (fentes, arêtes, creux, plaques). Quelques petits objets seulement : Emmanuel a trouvé trop chargé un
     bord de chemin plein de cailloux ;
   - sous les combattants, le sol reste à y = 0 (`autourDuCombat()`) et aucun objet ne les cache, **même tombés à terre**
     (`cacheQuelquUn()` : une grande aiguille de glace cachait Lucy vaincue ; regarder l'image `ko`) ;
   - le sol à moins de 0,02 de haut : plus haut, il cache l'ombre ronde des personnages, qui semblent flotter ;
   - pierres à facettes et au contour brisé (un arrondi ressemble à une stèle), avec un petit tas de neige au pied sur la neige (`enneiger()`) ;
     pas de brins d'un seul pixel, ils deviennent une tache grise ;
   - même `teinte` que le tableau, et un bord du fond qui se défait en plaques : aucune ligne nette entre les deux.
5. **Le décor remplit tout l'écran, des deux côtés** (retour d'Emmanuel : « sur les côtés, il y a du blanc »). La fenêtre d'un navigateur est
   souvent plus large que 16:9 : une capture en 1280 × 720 ne montre pas ce défaut. `tableauDeFond()` continue l'image en miroir de chaque
   côté ; le sol et l'eau font au moins 48 de large. Vérifier avec `combat.mjs … --ecran 1680x720` puis `--ecran 1920x540`.
6. `combat.mjs` avec un héros et un ennemi clairs, puis sombres : tous se détachent du fond, et le sol a du relief au milieu aussi, pas
   seulement sur les bords. Comparer avec la clairière et la grotte.

## 6. Interface de combat et de victoire

Interface de l'écran de victoire (choix d'Emmanuel : « plus net et moins pixelisé ») : cadres lissés de `assets/interface/net/`, faits par
`outils/lisser_interface.py`. Les têtes gardent leurs pixels (lissées, elles perdent leurs yeux), agrandies d'un nombre **entier** de fois :
choisir d'abord la taille à l'écran, puis le cadrage dans la feuille. Une carte habillée d'une image a une hauteur fixe : un `min-height` oublié l'étire.

Interface de combat : même famille (`cadre-uni`, `cadre-nuit`), section « Combat (choix d'Emmanuel) » de `src/style.css`. Ni l'équipe ni les commandes ne
doivent cacher les pieds d'un combattant : vérifier à 3 et à 4 (Tauros invoqué), en 1280 × 720 et en 1440 × 810.

- Groupes de 3 ou 4 en combat : photographier avec le bouton « Fuir » (menu plus haut) ; personne ne cache une tête ni ne
  passe sous le menu (`PLACES_GROUPE` dans `sceneCombat.js`).

## 6 bis. Des boss avec leurs propres règles

Modèles de la quête du comte (`ennemis.json`, `tests/combat/residence.test.js`) : une **garde** qu'un seul coup brise (« il bloque toutes les attaques »), une furie qui ne vient
que lorsque le partenaire tombe, un boss qui appelle un esprit à un seuil de PV, et un héros qui **rejoint** le combat au même moment (`arrivee` de `creerCombat`).
Une règle qui coûte cher à chaque fois lasse (la garde revenait au bout de 3 tours : « n'abusons quand même pas », donc 5). Un handicap lié à l'histoire plaît s'il pousse à jouer
autrement : Lucy **lit** et joue un tour sur deux (`lecture` d'un héros), « le mieux, c'est de faire des invocations ». Il se voit : pose, icône, petit livre dans l'ordre des tours.
Rien de lumineux ni de haut (chandelier) devant la place d'un combattant : regarder le plus gros groupe dans le nouveau fond.

## 7. Vérifier

`combat.mjs` montre le menu et toutes les poses (25 s), `deux-joueurs.mjs` joue le combat des deux côtés : le lancer dès que la logique du combat change.
Outils et mode d'emploi : skill `jeu-a-deux-et-mise-en-ligne`. Puis `npm test`.
