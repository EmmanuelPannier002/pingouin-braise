# Fiche technique des sprites

Cette fiche est à donner telle quelle à ChatGPT (ou à tout dessinateur) pour qu'il produise
des sprites directement utilisables par le jeu. Le jeu découpe les images automatiquement :
**si le format n'est pas respecté au pixel près, les animations tremblent ou se coupent.**

Les sprites provisoires générés par le code (`src/engine/spritesProvisoires.js`) suivent déjà
exactement ce format : on peut les remplacer un par un.

---

## 1. Règles communes à toutes les images

| Règle | Valeur |
|---|---|
| Format de fichier | **PNG** avec **fond transparent** (canal alpha), pas de JPEG |
| Style | **pixel art** façon Octopath Traveler / jeux SNES : pixels nets, **aucun anticrénelage** (pas de bords flous, pas de demi-transparence sauf pour les effets) |
| Contour | contour sombre de 1 pixel autour du personnage (`#1a1420` ou une version très foncée de la couleur voisine) |
| Lumière | venant **d'en haut à gauche** sur tous les sprites |
| Palette | 16 à 24 couleurs maximum par personnage |
| Taille d'une case | **64 × 64 px** (personnages et ennemis normaux) ou **128 × 128 px** (grands ennemis) |
| Position dans la case | personnage **centré horizontalement**, **pieds posés sur la ligne y = 60** (4 px de marge en bas), même position dans toutes les cases |
| Taille du personnage | environ 36 à 44 px de large, 48 à 56 px de haut dans une case de 64 (les cheveux et armes peuvent dépasser un peu, jamais sortir de la case) |
| Grille | cases collées les unes aux autres, **sans marge ni espace** entre elles, pas de quadrillage dessiné |
| Ombre au sol | **ne pas dessiner d'ombre** : le jeu ajoute la sienne |
| Texte | aucun texte, aucun numéro, aucune signature sur l'image |

> Astuce : demander une image à la **taille exacte** (par exemple 256 × 320 px). Si l'outil
> produit une image plus grande (par exemple × 4 = 1024 × 1280), elle reste utilisable **à condition
> que ce soit un multiple entier exact** : l'outil de découpage et de recalage (`outils/recaler_sprites.py`) la réduira
> et corrigera les petits décalages.

---

## 2. Feuille de combat — `<id>_combat.png`

Utilisée pendant les combats au tour par tour (caméra fixe, vue de côté légèrement plongeante).

- **Tout le monde regarde vers la GAUCHE**, ennemis compris : le jeu retourne lui-même les feuilles des ennemis.
- 5 lignes (une par animation) × 4 colonnes (4 images par animation), lues de gauche à droite.

| Ligne | Animation | Contenu des 4 images | Lecture |
|---|---|---|---|
| 1 | `attente` | respiration en garde : légère montée/descente du buste (images 2 et 4 décalées de 1 px vers le haut) | en boucle, 4 images/s |
| 2 | `attaque` | 1 : préparation · 2 : coup porté, bras tendu vers l'avant · 3 : coup prolongé · 4 : retour en garde | une fois, 10 images/s |
| 3 | `magie` | 1 : concentration · 2-3 : bras levés, énergie magique autour des mains · 4 : relâchement | une fois, 8 images/s |
| 4 | `degats` | 1-2 : recul, visage crispé · 3-4 : retour progressif | une fois, 8 images/s |
| 5 | `ko` | chute en 4 étapes, **de préférence** : 1 vacille · 2 à genoux / accroupi · 3 tombe · 4 couché | une fois, 6 images/s, la dernière reste affichée |

**Règle pour tous les personnages :** à peu de PV (pose « affaibli »), le personnage est **accroupi / à genoux** ;
il n'est **couché qu'à la mort**. Le jeu prend la 2e image de `ko` comme pose affaiblie ; si elle est déjà
couchée (feuilles de bandit, faux mage, Bora), il fabrique une pose accroupie à partir de la garde.
On peut aussi fournir `<id>_affaibli.png` (1 ligne de 4 images, 256 × 64).

**Dimensions de la feuille :**
- personnage ou ennemi normal : **256 × 320 px** (4 × 64 de large, 5 × 64 de haut) ;
- grand ennemi (ex. : Vulcain) : **512 × 640 px** (cases de 128 × 128, pieds sur y = 124).

```
            image 1   image 2   image 3   image 4
          +---------+---------+---------+---------+
attente   |         |         |         |         |   y = 0
          +---------+---------+---------+---------+
attaque   |         |         |         |         |   y = 64
          +---------+---------+---------+---------+
magie     |         |         |         |         |   y = 128
          +---------+---------+---------+---------+
degats    |         |         |         |         |   y = 192
          +---------+---------+---------+---------+
ko        |         |         |         |         |   y = 256
          +---------+---------+---------+---------+
          x = 0     64        128       192       256
```

---

## 3. Feuille d'exploration — `<id>_exploration.png`

Utilisée dans le hub et les mondes (le personnage se déplace dans le décor).

- 4 lignes (une par direction) × 4 colonnes (cycle de marche).
- **L'image 1 de chaque ligne sert aussi quand le personnage est immobile** : elle doit être une pose debout neutre.
- Cycle de marche : 1 neutre · 2 pied gauche en avant · 3 neutre · 4 pied droit en avant.

| Ligne | Direction | Vue |
|---|---|---|
| 1 | `bas` | de face (marche vers la caméra) |
| 2 | `gauche` | de profil, regarde à gauche |
| 3 | `droite` | de profil, regarde à droite (peut être le miroir exact de la ligne 2) |
| 4 | `haut` | de dos |

**Dimensions : 256 × 256 px** (cases de 64 × 64). Lecture : en boucle, 8 images/s.

---

## 4. Noms de fichiers et rangement

- Les fichiers vont dans `assets/sprites/<monde>/`, par exemple `assets/sprites/fairy/natsu_combat.png`.
- `<id>` = l'identifiant du personnage dans `content/<monde>/*.json`
  (`natsu`, `grey`, `wendy`, `vulcain`, `mage_noir`…), en minuscules, sans accent ni espace.
- Les grands ennemis sont marqués `"taille": "grand"` dans `content/<monde>/ennemis.json`.

---

## 5. Message type à envoyer à ChatGPT

> Dessine une feuille de sprites en **pixel art** pour un jeu vidéo, style Octopath Traveler.
> Personnage : **[description : nom, vêtements, couleurs, coiffure, arme/magie]**.
>
> Format strict :
> - image PNG de **256 × 320 pixels**, **fond transparent** ;
> - grille de **4 colonnes × 5 lignes** de cases de **64 × 64 pixels**, collées, sans marge ni trait de grille ;
> - le personnage **regarde vers la gauche** (vue de profil, légèrement de trois quarts) ;
> - dans chaque case : personnage centré horizontalement, **pieds sur la ligne à 4 pixels du bas**, même taille et même position d'une case à l'autre ;
> - ligne 1 : respiration en garde (4 images) ; ligne 2 : attaque au corps à corps (4 images) ;
>   ligne 3 : lancement de magie, bras levés (4 images) ; ligne 4 : recul après un coup (4 images) ;
>   ligne 5 : à terre, KO (4 images) ;
> - pixels nets sans anticrénelage, contour sombre de 1 pixel, lumière venant d'en haut à gauche, 24 couleurs maximum ;
> - pas d'ombre au sol, pas de texte, pas de décor.

Pour un **ennemi**, garder aussi « regarde vers la gauche » : le jeu le retourne.
Pour un **grand ennemi**, demander **512 × 640 pixels** et des cases de **128 × 128**.
Pour la **feuille d'exploration**, demander **256 × 256 pixels**, 4 lignes (face, profil gauche,
profil droit, dos) × 4 images de marche, l'image 1 de chaque ligne étant une pose debout neutre.

---

## 6. Vérifier un sprite avant de l'ajouter

1. L'image fait exactement la bonne taille (ou un multiple entier exact).
2. Le fond est transparent (pas de damier blanc et gris « dessiné » dans l'image !).
3. En superposant toutes les cases d'une ligne, les pieds tombent au même endroit.
4. Rien ne dépasse d'une case sur sa voisine.

Si un de ces points coince, passer par l'outil de découpage et de recalage (`outils/recaler_sprites.py`) plutôt que de corriger à la main.

---

## 7. Ajouter un sprite au jeu

```
python3 outils/recaler_sprites.py chemin/vers/natsu_combat.png chemin/vers/natsu_exploration.png --respiration --sortie assets/sprites/fairy
```

Le script réduit l'image à la taille de la fiche (si elle est agrandie ×2, ×4…), rend la transparence
nette et pose les pieds sur la ligne y = 60. Avec `--respiration`, la ligne « attente » des feuilles
de combat est refaite à partir de sa première image (ChatGPT redessine souvent la tête d'une image à l'autre,
ce qui fait trembler le personnage). Pour un personnage qui vole (Happy), `--flottement` fait plutôt
monter et descendre tout le corps (0, 1, 2, 1 pixels). Le jeu trouve ensuite tout seul les fichiers
`assets/sprites/<monde>/<id>_combat.png` et `<id>_exploration.png` ; sans fichier, il garde le sprite provisoire.

**Habitants** : les passants de la ville ne sont pas des personnages de l'univers. Ils sont dessinés
par le code à partir d'une apparence décrite dans `content/<monde>/*.json` :

```json
{ "id": "fleuriste", "apparence": { "peau": "#f6d2b0", "cheveux": "#e0b850", "coiffure": "long", "haut": "#c86bd8", "tenue": "robe" } }
```

Un personnage peut aussi emprunter la feuille d'un autre et en changer les couleurs
(`"sprite": "lucy", "teinte": { "rotation": 280 }`), la peau étant protégée automatiquement.

---

## 8. Sprites à demander : Bora de Prominens

Bora est le boss de Hargeon et deviendra plus tard un personnage jouable : on le dessine donc
**comme un héros** (cases de 64 × 64, **regard vers la gauche**). En combat ennemi, le jeu le retourne
tout seul. Fichiers attendus : `assets/sprites/fairy/bora_combat.png` et `bora_exploration.png`
(la phase 2, `bora_furieux`, emprunte la même feuille). En attendant, il a un sprite provisoire.

**Message pour la feuille de combat :**

> Dessine une feuille de sprites en **pixel art** pour un jeu vidéo, style Octopath Traveler.
> Personnage : **Bora de Prominens**, mage escroc d'une trentaine d'années, grand et mince, cheveux
> **bleu nuit** coiffés en arrière avec une mèche, petit sourire arrogant, tatouage au-dessus de l'œil droit.
> Il porte une **longue cape blanche à col haut** ouverte sur une **tenue violet foncé** (veste croisée, ceinture
> dorée), pantalon sombre, bottes, bagues aux doigts. Sa magie : des **flammes violettes**.
>
> Format strict :
> - image PNG de **256 × 320 pixels**, **fond transparent** ;
> - grille de **4 colonnes × 5 lignes** de cases de **64 × 64 pixels**, collées, sans marge ni trait de grille ;
> - le personnage **regarde vers la gauche** (vue de profil, légèrement de trois quarts) ;
> - dans chaque case : personnage centré horizontalement, **pieds sur la ligne à 4 pixels du bas**,
>   même taille et même position d'une case à l'autre (environ 40 px de large, 54 px de haut) ;
> - ligne 1 : en garde, la cape qui flotte légèrement, **tout le corps** monte et descend d'1 pixel (4 images) ;
> - ligne 2 : attaque, un **fouet de flammes violettes** jaillit de sa main tendue vers la gauche (4 images) ;
> - ligne 3 : magie, les deux bras levés, une **boule de flammes violettes** grossit au-dessus de ses mains (4 images) ;
> - ligne 4 : recul après un coup, cape soulevée, grimace (4 images) ;
> - ligne 5 : à terre, KO, la cape étalée (4 images) ;
> - pixels nets sans anticrénelage, contour sombre de 1 pixel, lumière venant d'en haut à gauche, 24 couleurs maximum ;
> - pas d'ombre au sol, pas de texte, pas de décor.

**Message pour la feuille d'exploration :**

> Même personnage (Bora de Prominens, cape blanche à col haut, tenue violet foncé, cheveux bleu nuit,
> pixel art style Octopath Traveler). Feuille de marche :
> - image PNG de **256 × 256 pixels**, **fond transparent**, grille de **4 colonnes × 4 lignes** de cases de **64 × 64**, sans marge ;
> - ligne 1 : de face, ligne 2 : profil vers la gauche, ligne 3 : profil vers la droite, ligne 4 : de dos ;
> - dans chaque ligne, 4 images de marche : 1 debout neutre, 2 pied gauche en avant, 3 neutre, 4 pied droit en avant ;
> - personnage centré, pieds à 4 pixels du bas, même taille partout (environ 36 px de large, 54 px de haut) ;
> - pixels nets, contour sombre de 1 pixel, lumière d'en haut à gauche, pas d'ombre, pas de texte, pas de décor.

Une fois les images reçues : les passer dans `outils/recaler_sprites.py` (voir section 6).

## 9. Décors encore dessinés en code (à passer en images)

Hargeon et le port (décembre 2026) :

| Lieu | Élément | Image prévue |
|---|---|---|
| Hargeon | tables de terrasse avec parasol | `table_parasol_rouge`, `table_parasol_bleu` (planche mobilier) |
| Hargeon | bancs | `banc` (planche mobilier) |
| Hargeon, port | phare | `phare` (planche mobilier) |
| Hargeon, port | bateau de Bora et son épave | à faire plus tard (grand décor) |
| Port | piliers de la jetée, poteaux de l'entrée | restent en volumes |
| Taverne | comptoir, étagère de bouteilles, tables rondes et tabourets, tonneau à robinet, cheminée, tableau d'affiches, gouvernail | planche mobilier |
| Magie & Esprits | boule de cristal, bibliothèque de grimoires, présentoir à clés, chandelier | planche mobilier |
| Intérieurs | murs, sols, lambris | planche de textures (`parquet_taverne`, `mur_taverne`, `mur_magie`) |
| Port | planches des pontons | `sol_ponton` (planche de textures) ; en attendant, tirées de `panneau_bois` |

Déjà passés en volumes habillés d'images : caisses (et piles), tonneaux, lampadaires (fonte + halo),
bittes d'amarrage, panneau de bois, pontons, toits (tuiles, ardoises), murs en relief.

Vaisselle (planche « assiettes », en place dans la taverne) : `plat_poulet`, `plat_omelette`, `plat_salade`,
`plat_spaghettis`, `assiette_vide`, `assiette_os`, `assiette_arete`, `chope_biere`, `pile_assiettes_5` / `_8` / `_11` / `_14`.

Les planches d'objets arrivent en **1024 × 1024, fond transparent, grille 4 × 4 de cases de 256 px**,
un objet par case, vu de face, posé sur le bas de sa case : le jeu les découpe par la grille.
