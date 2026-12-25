# Recettes : ajouter ou régler du contenu

Les outils sont dans `.claude/skills/graphismes/scripts/` (mode d'emploi en haut de chacun). `combat.mjs`,
`deux-joueurs.mjs` et `captures.mjs` ont besoin du jeu lancé : `npm run dev -- --port 5173` (autre port : `JEU=http://localhost:5174/`).

| Besoin | Outil | Durée |
|---|---|---|
| Examiner une planche reçue | `planche.py` | 1 s |
| Mettre une planche au format | `outils/recaler_sprites.py` | 1 s |
| Voir un combat et toutes les poses | `combat.mjs` | 25 s |
| Taux de victoire par niveau | `equilibrage.mjs` | 1 s |
| Combat à 2 joué tout seul, comparé tour par tour | `deux-joueurs.mjs` | 25 s à 1 min |
| Voir un lieu | `captures.mjs` | quelques secondes par point |
| Quitter, reprendre, recharger à 2, avec la vraie connexion (après tout changement de `reseau.js` ou du salon) | `reprise-a-deux.mjs --suite reprise`, `combat`, `choix` (qui joue qui) et `chenille` (qui suit qui) | 1 min chacune |
| Contrôler le jeu publié | `en-ligne.mjs` | 3 s |

Relancer `npm run dev` après avoir modifié le code et avant un test à 2 : sinon la page charge des modules en double et les combats diffèrent à tort.

Ne pas réécrire ces outils dans un script jetable : s'il manque une option, l'ajouter ici.

## Une planche de sprites fournie par Emmanuel

1. Les fichiers reçus sont dans `/mnt/project-files/uploads/hearth/`, sans extension : les copier sous leur vrai nom
   (`<id>_combat.png`, `<id>_exploration.png`) dans un dossier temporaire.
2. `python3 .claude/skills/graphismes/scripts/planche.py … --sortie /tmp/planches` (`--case 128` pour un grand), puis **ouvrir l'image de
   contrôle** : sens du regard (gauche pour tout le monde, le jeu retourne les ennemis), poses, taille constante.
3. `python3 outils/recaler_sprites.py … --sortie assets/sprites/fairy` avec les options conseillées. Repasser `planche.py` sur le résultat.
   Image trop fine (pixels de 1 ou 2 px sur 1024) : l'accorder au style du jeu, voir « Même style » plus bas (`"finesse": 2` n'existe que pour `levy`).
   Animation reçue qui saute d'une image à l'autre : garder la meilleure pose et animer dans le jeu.
4. Rien à brancher : le jeu trouve `assets/sprites/fairy/<id>_*.png` d'après l'`id`, sinon d'après `sprite`. Une vraie
   feuille remplace le dessin fait en code (`bete`, `apparence`). `"taille": "grand"` si et seulement si la feuille de combat est en cases de 128.
5. `combat.mjs` : regarder les six images. **Affaibli = à genoux, K.O. = couché.** Si la pose fabriquée est laide,
   faire `<id>_affaibli.png` (256 × 64, ou 512 × 128) avec la meilleure image à genoux de la planche.

**Noms affichés : ceux qu'Emmanuel donne**, écrits comme lui. Un nom se change dans tous les textes de `content/fairy/`
(`grep -rn "Ancien nom" content docs/VISION.md`), jamais dans les `id` : les sauvegardes s'en servent.
Noms déjà donnés : **Balkan(s)** (jamais « Vulcain »), **Tauros**, **Macao**, **Reby**. Un test (`tests/fairy/noms.test.js`) refuse les anciens noms :
y ajouter chaque nouveau nom corrigé.

**Même style que Natsu et Lucy, toujours** : cases de 64, 24 couleurs au plus par planche, contour presque noir de 1 pixel, tête d'au moins
un tiers de la hauteur (Natsu : 49 px de haut). `planche.py` mesure les pixels et les couleurs ; le reste se juge en posant la planche
**à côté de Natsu et Lucy, avant de la montrer**. Kross, Lyra, Cancer et le câlin de Roméo, livrés trop fins, ont été refusés.
Contour trop épais (retour d'Emmanuel sur Horlogium : « ça fait baveux ») : un trait de 2 ou 3 pixels se voit surtout sur les grands, agrandis en
combat. `python3 outils/affiner_contour.py <feuille> --case 128` le ramène à 1 pixel. Comparer **toutes** les cases : l'attente était plus épaisse que le reste.
Trop fine : la retoucher, sans redemander d'image. Réduire tête et corps séparément (tête 1,2 à 1,7 fois plus grande), limiter les couleurs,
ajouter le contour, puis **redessiner à la main yeux et bouches**, que la réduction efface toujours. Scripts des retouches déjà faites :
`/mnt/project-files/nouvelles-cles/methode-retouche/` et `/mnt/project-files/hakobe/methode-retouche/`.
Puis regarder l'image à sa taille dans le jeu et nommer chaque forme : une tache sans jambe ni pli net devient autre chose (les genoux marron de
Macao passaient pour un chien). Séparer les jambes d'un trait sombre, marquer ceinture et chaussures, une seule teinte par vêtement.

**Demander une image à Emmanuel** : chaque image lui coûte des crédits ChatGPT, qui sont limités. Donc :

1. D'abord chercher à s'en passer : retoucher une image reçue, recolorer, dessiner en code. Ne demander que ce qui manque vraiment, et une seule fois.
2. Partir **mot pour mot** des modèles du document des prompts (https://claude.ai/artifact/DMt1Bt7vkwehynaW6WCztX) et y ajouter le nouveau : pas de
   prompt ailleurs, pas de style réinventé. Un bloc par image, avec le nom du fichier et l'image à joindre (`macao_combat.png`).
3. Avant d'envoyer, relire le prompt en face du tableau ci-dessous. Lui dire franchement si une formule n'a jamais été essayée.
4. Pour un nouveau style de demande, un seul personnage d'abord ; les suivants quand il a plu.

| Demandé | Reçu | Verdict |
|---|---|---|
| « blocs de 4 × 4 pixels, contour sombre, 24 couleurs maximum », 200 px de haut, tête de 72 px | Macao, Jet, Droy, Elfman, Loki | gardés tels quels |
| La même chose, sans image jointe, personnage de 180 px, avec un livre et des mots à dessiner | 1re Reby : bonne grille, mais dessin raide et visage grossier | refusée, « trop rétro » |
| « HD fin, blocs de 2 × 2 maximum, palette riche, surtout pas rétro » | Roméo, câlin, Kross, Lyra, Cancer : 5 000 à 33 000 couleurs, petites têtes | refusés, retouchés à la main |
| La même chose | 2e Reby | gardée, mais plus fine que les autres (`finesse: 2`) |
| Quatre poses presque identiques (câlin) | Les cœurs et les têtes sautent d'une image à l'autre | demander **une** pose, animer dans le jeu |

Leçon : une image refusée se corrige sur son défaut précis (ici le visage et la pose). Ne jamais renverser les règles de style de tous les prompts
à cause d'une seule image. Une image manquante ne bloque pas : garder le dessin provisoire et le dire.

## Un ennemi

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
4. Équilibrer (plus bas), puis `combat.mjs` avec **le plus gros groupe possible** : personne ne cache une tête ni ne passe sous le menu.

## Un esprit de Lucy

Trois entrées : l'action (`actions.json`), la clé (`equipements.json` : `type: "cle"`, `rang`, `action`, `pour`) et, s'il a ses
propres statistiques ou reste sur le terrain, `esprits.json` (format en haut de `src/progression/esprits.js` ou, à défaut, `creerCombat`).
- Il passe et repart : `invocation: { id, nom… }` dans l'action ; feuille `<id>_combat.png` (en cases de 64 ou de 128, rien à déclarer).
- Il reste se battre : effet `renfort` avec `unite` et `duree`. Il se place derrière Lucy (`DERRIERE_INVOCATEUR`) ; vérifier avec `combat.mjs --commandes "Invocation>Clé d'or>…"`.
- Un seul esprit de `esprits.json` (clés d'or) sur le terrain à la fois ; le moteur grise les autres.
- Le menu « Invocation » de Lucy se remplit tout seul d'après les clés portées. Prévoir où l'on trouve la clé (coffre, boutique ; `arrivage` d'un marchand pour ne la vendre qu'après une mission).
- À 2, l'esprit est joué par le joueur de Lucy ; dans `colosse_2`, l'autre joueur regarde : essayer ce combat avec `deux-joueurs.mjs --commandes "Invocation>Clé d'or>…"`.

## Un fond de combat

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

## Équilibrer

- `equilibrage.mjs` **avant et après** le changement, avec les mêmes options. Donner à Emmanuel un petit tableau par niveau.
- Toujours deux cas : sans objet, et avec ce qu'un joueur a vraiment à ce moment (`--objets super_potion:3,ether:2`).
- Repères suivis jusqu'ici : un boss se gagne de justesse sans objet au niveau prévu et presque toujours avec des potions ;
  le combat final du mont Hakobe est prévu pour le niveau 3 ou 4 ; à niveau égal, un groupe ordinaire ne doit pas bloquer.
- Boss (demande d'Emmanuel) : dur, « pas juste un sac à PV ». Regarder « Tours par héros » (13 à 14 pour Balkan) et durcir par une mécanique qu'on voit venir
  (furie `doubleAction`, attaque chargée à parer) avant d'ajouter des PV. Simuler avec l'équipement réel du moment (`--equipement`, Tauros compris) et `--parade oui`.
- Pour un ennemi ordinaire, changer d'abord les PV, puis la force ou la magie. Un ennemi sert souvent dans plusieurs combats (`grep -rn '"<id>"' content`) : les resimuler tous.
- Le joueur automatique est moyen. À 5 points d'écart, ne rien conclure.
- Les chiffres demandés par Emmanuel s'appliquent tels quels ; l'avis tiré des simulations vient après.

## À deux joueurs

Les deux navigateurs calculent le même combat ; seuls les choix passent par le réseau. Donc :
- dans la logique de combat, tout hasard vient de `etat.hasard`, jamais de `Math.random()` ;
- ce qui change la partie avant un combat (soin, clé, équipe) se fait **avant** `aller(…)`, sinon l'invité a d'autres données et le combat se bloque ;
- seul l'hôte change la partie et sauvegarde ; l'invité demande.

Lancer `deux-joueurs.mjs` dès que le combat, les esprits, l'équipe ou la sauvegarde changent. Les scènes et le choix
« Qui joue qui ? » ne sont pas couverts par le script : les essayer à la main s'ils changent.

## Livrer et publier

1. Plusieurs fils travaillent en même temps : `git fetch origin main` et fusionner avant de pousser. Prévenir les fils qui
   touchent aux mêmes fichiers. En cas de conflit dans `content/*.json`, garder les deux changements, puis `npm test`.
2. `npm test` et `npm run build`. Décision nouvelle : la noter dans `docs/VISION.md`.
3. Pull request avec captures. Fusionner quand Emmanuel le dit (« publie », « fusionne »).
4. Après la fusion : `git fetch origin main`, puis `en-ligne.mjs --textes "…" --images …` avec ce qui vient de changer. S'il répond que la
   publication est en cours, revenir plus tard. Donner ensuite le lien du jeu, et dire de recharger la page.
5. Si des chiffres ou des noms ont changé, prévenir le fil qui tient le bestiaire et le document des esprits.
