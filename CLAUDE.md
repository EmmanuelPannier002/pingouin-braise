# Pingouin Braisé — consignes pour Claude

Jeu multi-mondes jouable dans le navigateur, entre amis. La vision complète est dans
[`docs/VISION.md`](docs/VISION.md) : la lire avant toute grosse décision, et la tenir à jour
quand une décision change.

## Règles absolues

- **100 % gratuit.** Aucun service payant, aucun abonnement, aucune carte bancaire.
  Avant d'ajouter un service ou une bibliothèque, vérifier qu'il reste gratuit pour notre usage
  et le noter dans `docs/VISION.md` (section « Services »).
- **Tout en français** : interface du jeu, commentaires, docs, messages de commit.
- **Le contenu sous licence (Fairy Tail, One Piece…) reste séparé du code.** Noms, textes,
  dialogues et sprites des univers vont dans `content/` (données) et `assets/` (images, sons),
  jamais en dur dans `src/`. On doit pouvoir remplacer un univers par un univers original
  sans toucher au moteur. Projet de fan, non commercial.
- **Aucun secret dans le dépôt** (il est public). Côté client, seule la clé publique (« anon »)
  de Supabase est autorisée ; la sécurité repose sur les règles RLS de la base.
  Jamais la clé `service_role` dans le code ni dans un commit.

## Pile technique (décidée)

- **JavaScript (modules ES)** + **Vite** pour le développement et la compilation.
- **Three.js** pour le rendu « HD-2D » (façon Octopath Traveler) : personnages en sprites
  pixel art dans des décors 3D, lumières, flou de profondeur, particules.
  Interface (menus, combat, dialogues) en HTML/CSS par-dessus le canvas.
- **Hébergement : GitHub Pages**, déployé automatiquement par GitHub Actions à chaque push sur `main`.
- **Supabase (plan gratuit)** pour les comptes et les sauvegardes uniquement :
  - inscriptions libres **fermées** : seuls les comptes créés ou invités par Emmanuel peuvent jouer ;
  - seulement des données de jeu (JSON) : profils, personnages, inventaires, progression,
    état des mondes de groupe (îles…). **Jamais d'images ni de sons** (ils sont dans `assets/`).
- **Multijoueur en direct : de navigateur à navigateur (WebRTC, ex. PeerJS)**, le navigateur
  du leader fait autorité. Supabase sert seulement à lister les parties ouvertes, pas à faire
  transiter le jeu (limite de messages du plan gratuit).
- **Tâche GitHub Actions hebdomadaire** (à faire) : exporte la base Supabase en sauvegarde
  et la garde active (les projets gratuits se mettent en pause après 7 jours sans activité).

## Organisation du code (cible)

```
src/
  engine/      moteur commun : rendu HD-2D, entrées, scènes, audio, UI, sauvegarde, réseau
  combat/      combat au tour par tour (logique pure, testable sans rendu)
  hub/         le hub commun avec les portails vers les mondes
  worlds/      un dossier par monde (fairy/, ile/, pirates/…), chacun branché sur le moteur
content/       données des univers (JSON) : personnages, magies, ennemis, dialogues, missions
assets/        sprites, textures, sons (les sprites sont faits par ChatGPT, voir docs/SPRITES.md)
docs/          VISION.md, décisions, fiche des sprites
```

- La logique de jeu (combat, progression, inventaire) ne dépend ni de Three.js ni du DOM :
  elle doit tourner et se tester dans Node.
- Un monde = un module qui déclare ses scènes, ses règles et son format de sauvegarde.
  Ajouter un monde ne doit pas obliger à modifier les autres.
- En attendant les vrais sprites, utiliser des formes simples ou des sprites générés en code
  (même taille et même découpage que les futurs sprites).

## Façon de travailler

- Avancer par petites étapes jouables (voir « Étapes » dans `docs/VISION.md`).
- Une branche par tâche, puis une pull request vers `main`. Messages de commit en français.
- Après chaque fusion d'une pull request, donner à Emmanuel le lien du jeu en ligne :
  https://emmanuelpannier002.github.io/pingouin-braise/
- **Avant de coder, lire le skill du domaine** (`.claude/skills/<nom>/SKILL.md`), et suivre sa vérification avant de livrer. Une tâche peut en demander deux :
  - `decors-et-villes` : lieux, bâtiments, meubles, sols, relief, caméra ;
  - `personnages-et-sprites` : planches, prompts ChatGPT, style, poses, sens du regard ;
  - `cinematiques-et-dialogues` : scènes, répliques, mise en scène, effets ;
  - `combats-et-equilibrage` : ennemis, boss, sorts, esprits, fonds de combat, difficulté ;
  - `jeu-a-deux-et-mise-en-ligne` : tests à deux, parties en cours, publication, et la liste des outils de `outils/jeu/`.
- **Nourrir ces skills.** Quand Emmanuel corrige ou valide quelque chose qui resservira, ajouter la leçon au bon skill, dans la même pull request : une ou deux
  phrases, avec ses mots entre guillemets et le fichier modèle. Compléter la ligne qui en parle déjà plutôt que d'en ajouter une ; retirer ce qui n'est plus vrai.
  Aucun chiffre d'équilibrage recopié (il est dans `content/`). Un outil refait deux fois va dans `outils/jeu/`.
- Tester avant de livrer : tests unitaires (Vitest) pour la logique, et vérification du jeu
  dans un navigateur (`npm run dev`).
- Les sprites de ChatGPT arrivent souvent mal alignés : passer par l'outil de découpage
  et de recalage (`outils/recaler_sprites.py`) plutôt que de corriger à la main.
- **Sprites de combat, pour TOUS les personnages (héros, ennemis, boss, esprits) :** quand les PV
  sont bas (ligne « affaibli »), le personnage est **accroupi / à genoux**, comme Natsu ; il n'est
  **couché qu'à la mort** (ligne « ko »). Les feuilles des ennemis regardent vers la **droite**, celles
  des héros et des esprits vers la gauche, **y compris couché** : un ennemi fait toujours face à l'équipe, même quand il meurt.
  Vérifier ces deux poses et le sens de chaque pose à chaque nouvelle feuille.
- Penser au jeu sur téléphone plus tard : ne pas rendre l'interface dépendante du seul clavier.
