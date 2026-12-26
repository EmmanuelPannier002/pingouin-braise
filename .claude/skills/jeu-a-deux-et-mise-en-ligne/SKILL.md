---
name: jeu-a-deux-et-mise-en-ligne
description: Tester, sauvegarder et publier le jeu Pingouin Braisé. À utiliser avant de livrer ou de fusionner, quand Emmanuel dit « publie » ou « fusionne », et dès qu'une tâche touche au jeu à deux, au réseau, aux sauvegardes ou aux parties en cours. Contient la liste de tous les outils de test.
---

# Jeu à deux, tests et mise en ligne

## 1. Les outils

Ils sont dans `outils/jeu/` (mode d'emploi en haut de chacun). `combat.mjs`, `deux-joueurs.mjs`, `cinematique.mjs`, `sols.mjs` et `captures.mjs` ont besoin
du jeu lancé : `npm run dev -- --port 5173` (autre port : `JEU=http://localhost:5174/`).

| Besoin | Outil | Durée |
|---|---|---|
| Examiner une planche reçue | `planche.py` | 1 s |
| Mettre une planche au format | `outils/recaler_sprites.py` | 1 s |
| Voir un combat et toutes les poses | `combat.mjs` | 25 s |
| Taux de victoire par niveau | `equilibrage.mjs` | 1 s |
| Combat à 2 joué tout seul, comparé tour par tour | `deux-joueurs.mjs` | 25 s à 1 min |
| Voir un lieu | `captures.mjs` | quelques secondes par point |
| Voir une cinématique du début à la fin | `cinematique.mjs` | 1 min |
| Jouer toute la quête du comte, seul ou à 2 (`--duo oui`) | `quete-comte.mjs` (en deux moitiés : `--jusqua`, `--deja`) | 1 min par moitié |
| Trouver les sols qui tremblent | `sols.mjs` | 1 min |
| Quitter, reprendre, recharger à 2, avec la vraie connexion (après tout changement de `reseau.js` ou du salon) | `reprise-a-deux.mjs --suite reprise`, `combat`, `choix` (qui joue qui) et `chenille` (qui suit qui) | 1 min chacune |
| Contrôler le jeu publié | `en-ligne.mjs` | 3 s |

Relancer `npm run dev` après avoir modifié le code et avant un test à 2 : sinon la page charge des modules en double et les combats diffèrent à tort.

Ne pas réécrire ces outils dans un script jetable : s'il manque une option, l'ajouter ici.

## 2. À deux joueurs

Les deux navigateurs calculent le même combat ; seuls les choix passent par le réseau. Donc :

- dans la logique de combat, tout hasard vient de `etat.hasard`, jamais de `Math.random()` ;
- ce qui change la partie avant un combat (soin, clé, équipe) se fait **avant** `aller(…)`, sinon l'invité a d'autres données et le combat se bloque ;
- seul l'hôte change la partie et sauvegarde ; l'invité demande.

Avant un test, **relancer `npm run dev`** si `src/` a changé depuis : sinon l'outil règle une vieille copie de la partie (esprits au niveau 1 chez un seul joueur, faux « combats différents »).
Lancer `deux-joueurs.mjs` dès que le combat, les esprits, l'équipe ou la sauvegarde changent. Les scènes et le choix
« Qui joue qui ? » ne sont pas couverts par le script : les essayer à la main s'ils changent.
- Tout ce qu'un joueur voit de l'histoire, l'autre le voit aussi (demande d'Emmanuel) : dialogues, fondus, soins, pigeons qui s'envolent.

## 3. Parties en cours : jamais cassées

Règle d'Emmanuel : aucun changement ne doit casser ou faire perdre une sauvegarde.

- Ne jamais renommer un `id` (héros, objet, action, étape, drapeau) : les sauvegardes s'en servent. Seuls les noms affichés changent.
- Un objet ou une étape retirés : penser aux trois cas, avant, pendant et après le moment concerné. Modèle : la clé de Tauros, retirée de son coffre, puis
  donnée par une scène, et gardée par ceux qui l'avaient déjà passée.
- Un lieu modifié : une partie peut reprendre à l'ancien endroit (`placeLibre()`, `src/engine/collisions.js`).
- Dire à Emmanuel ce qu'il verra dans sa partie à lui : une scène déjà passée ne se rejoue pas.

## 4. Livrer et publier

1. Plusieurs fils travaillent en même temps : `git fetch origin main` et fusionner avant de pousser. Prévenir les fils qui
   touchent aux mêmes fichiers. En cas de conflit dans `content/*.json`, garder les deux changements, puis `npm test`.
2. `npm test` et `npm run build`. Décision nouvelle : la noter dans `docs/VISION.md`.
3. Pull request avec captures. Fusionner quand Emmanuel le dit (« publie », « fusionne »).
4. Après la fusion : `git fetch origin main`, puis `en-ligne.mjs --textes "…" --images …` avec ce qui vient de changer. S'il répond que la
   publication est en cours, revenir plus tard. Donner ensuite le lien du jeu, et dire de recharger la page.
5. Si des chiffres ou des noms ont changé, prévenir le fil qui tient le bestiaire et le document des esprits.
