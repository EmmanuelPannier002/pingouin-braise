---
name: personnages-et-sprites
description: Ajouter, retoucher ou demander un personnage du jeu Pingouin Braisé. À utiliser dès qu'une tâche touche à une planche de sprites reçue, un prompt ChatGPT, le style ou le contour d'un personnage, ses poses de combat (à genoux, K.O.), le côté vers lequel il regarde, un habitant ou un personnage assis.
---

# Personnages et sprites

Le format exact des feuilles est dans `docs/SPRITES.md` (la fiche à donner à ChatGPT). Ici : les mettre dans le jeu, garder un seul style, et ne
pas gaspiller les crédits ChatGPT d'Emmanuel.

**L'ordre** : vérifier ce qui existe déjà (`ls assets/sprites/fairy`), retoucher ou dessiner en code si possible, demander une image en dernier recours.
Pour un personnage connu, regarder d'abord comment il est dans Fairy Tail ; Emmanuel veut y rester fidèle.

## 1. Une planche fournie par Emmanuel

1. Les fichiers reçus sont dans `/mnt/project-files/uploads/hearth/`, sans extension : les copier sous leur vrai nom
   (`<id>_combat.png`, `<id>_exploration.png`) dans un dossier temporaire.
2. `python3 outils/jeu/planche.py … --sortie /tmp/planches` (`--case 128` pour un grand), puis **ouvrir l'image de
   contrôle** : sens du regard (ennemi à droite, héros et esprit à gauche ; sinon `--miroir`), poses, taille constante.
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

## 2. Demander une image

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

- **Un bloc par image, prêt à copier**, avec le nom du fichier attendu, sans explications autour (Emmanuel, sur un document trop chargé : « illisible, envoie
  juste prompt par prompt »). S'il le demande dans la conversation, les lui envoyer un par un.
- Portes, meubles et objets : c'est à toi de calculer les dimensions et de les écrire dans le prompt (une porte reçue était bien trop grande).

## 3. Sens des sprites

- Exploration : lignes bas, gauche, droite, haut ; vérifier que gauche et droite ne sont pas inversées.
- Combat : héros et ennemis doivent se faire face **à l'écran**. Dans `assets/`, les feuilles sont déjà dans ce
  sens : ennemis vers la **droite**, héros et esprits vers la gauche (demande d'Emmanuel : « que les sprites soient faits directement dans le sens des
  ennemis », car ChatGPT les prend pour modèles). Le jeu ne les retourne plus (`regardeADroite()`, `src/worlds/fairy/sprites.js`).
- **Hyper important (demande d'Emmanuel) : pour chaque sprite de combat, se demander à chaque fois « de quel côté est-il tourné ? ».** Un
  ennemi est à gauche de l'écran et regarde à droite, vers l'équipe, dans **toutes** ses poses : garde, attaque, magie, dégâts, affaibli,
  et aussi quand il tombe et meurt.
- Le piège de la mort : regarder si le personnage est couché **sur le ventre ou sur le dos** (choix d'Emmanuel). Pour un ennemi, dans
  `assets/` comme à l'écran (l'inverse pour un héros) :
  - **sur le ventre**, il est tombé en avant : tête à **droite**, vers l'équipe (bandit, faux mage, balkan) ;
  - **sur le dos**, il est tombé en arrière : tête à **gauche**, pieds vers l'équipe (Bora).
  Bora, sur le dos, avait la tête vers l'équipe : il mourait comme un héros. Corrigé avec `outils/recaler_sprites.py --retourner-ko`.
  Ne pas retourner pour autant les bandits et les faux mages : essayé, refusé.
- Nouvel ennemi : ouvrir les six images de `combat.mjs`, surtout `ko`, et vérifier ce sens pour chacun avant de livrer.
- Bateau, animal, enseigne : l'avant va dans le sens du déplacement, et aucun texte ne se lit à l'envers.
- Cinématique : les feuilles de combat n'ont qu'un côté ; `sprite.retourner()` quand un personnage doit se tourner vers un autre.

## 4. Habitants et personnages dans un lieu

- PNJ assis : `assis: true` et `feuilleAssise()` (`src/engine/assis.js`) fabriquent la pose à partir de la feuille debout.
  Clients de la taverne : `taverne.clients` dans `hargeon.json` (table + côté), places dans `TABLES_TAVERNE`.
- Objet tenu en main : ne pas le redessiner en quelques pixels dans la feuille (retour d'Emmanuel : bières « pauvres », et à moitié dans la
  table). C'est la vraie image posée sur la table qui va dans la main (`animerChope()`, `MAINS` dans `assis.js`), toujours plus haut que le plateau.
- `teinte` : une forte rotation tache les cheveux roux, bruns ou blonds (pris pour de la peau) ; rester sous 30°.
- Les passants n'ont jamais l'apparence des mages de l'univers (demande d'Emmanuel). Les dessiner à partir d'une `apparence` (`src/engine/habitants.js`)
  ou d'une feuille générique, recolorée pour varier.
- Donner un caractère à leurs promenades, comme à la guilde : Loki près des femmes, Grey seul, Jet et Droy toujours ensemble (`src/engine/flanerie.js`).

## 5. Avant de livrer

- [ ] Planche passée dans `planche.py`, puis image de contrôle **ouverte et regardée**, à côté de Natsu et Lucy.
- [ ] Les six images de `combat.mjs` regardées : affaibli à genoux, couché seulement à la mort, bon côté dans chaque pose.
- [ ] Même taille de tête d'une image à l'autre : pas de tête qui grossit pendant l'attente (défaut vu sur Grey).
- [ ] En exploration : les quatre directions, et les pieds posés au sol.
- [ ] Noms écrits comme Emmanuel les donne.
