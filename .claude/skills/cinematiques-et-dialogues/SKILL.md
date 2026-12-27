---
name: cinematiques-et-dialogues
description: Écrire et mettre en scène l'histoire du jeu Pingouin Braisé. À utiliser dès qu'une tâche touche à une cinématique, un dialogue, une réplique, une scène entre personnages, l'arrivée ou la défaite d'un boss, un mouvement de caméra, un effet de mise en scène ou la façon dont les personnages se regardent et s'espacent.
---

# Cinématiques et dialogues

Emmanuel donne l'idée et laisse la mise en scène : **prendre des libertés** sur les plans, les répliques, les gestes et les effets, sans attendre qu'il les détaille.
Lui demander seulement ce qui changerait l'histoire (qui gagne, qui part, un nouveau personnage).

**Les modèles**, à relire avant d'en écrire une nouvelle :

| Scène | Fichier | Ce qu'elle montre bien |
|---|---|---|
| **Défaite de Bora** (« géniale », la référence) | `defaiteBora.js`, `scenes.defaiteBora` dans `hargeon.json` | jeu d'acteur, montée, disparition dans les flammes, silence |
| Naufrage | `naufrage.js`, `scenes.naufrage` | deux décors, invocation comme en combat, grande destruction |
| Enlèvement de Lucy | `enlevement.js`, `scenes.enlevement` dans `hakobe.json` | action rapide dans le lieu même, personnage porté |
| Clé de Tauros | `cleTombee.js`, `scenes.retrouvailles` | un objet qui raconte, gros plan, joie |
| Mur de glace | `murBrise.js` | coup en deux temps, retournement final |
| Quête du comte | `sceneGrille.js`, `scenesResidence.js`, `sceneVraiLivre.js` (acteurs : `troupe.js`) | longue histoire en scènes courtes, foule qui accourt, lettres qui volent |
| Roméo et Macao | `retrouvailles()` dans `index.js`, `etreinte.js` | émotion, personnages posés en cercle |

(Fichiers `.js` dans `src/worlds/fairy/`, textes dans `content/fairy/`.)

## 1. Ce qui fait une bonne scène

- **Montrer, ne pas raconter.** Jamais de « narration » ni d'action résumée en une ligne de texte (Emmanuel, sur l'ancien naufrage : « c'est statique, c'est pas très
  beau. Fais-moi une vraie cinématique »). Si le bateau coule, on le voit couler.
- **Ne pas dévoiler la suite** : l'épave ne se voit pas au fond avant le naufrage, le vaincu ne disparaît pas avant d'avoir parlé.
- **Partir de l'instant d'avant.** Après un combat, on reste au même endroit, à la même heure, avec le vaincu à genoux (`LIGNE_AFFAIBLI`), à sa place du combat.
- **La courbe de la défaite de Bora**, réutilisable pour tout boss :
  1. plan large, une seconde sans un mot, il vacille ;
  2. il tombe : choc, secousse, poussière ;
  3. une réplique très courte (« Im… possible… »), puis gros plan sur lui et sa version longue ;
  4. plan sur l'équipe : chacun répond **une** fois, dans son caractère, Happy avec une touche d'humour ;
  5. retour sur lui, un signe avant-coureur (étincelles) qu'il ne comprend pas ;
  6. le grand moment, sans texte ;
  7. le silence, ce qui reste (une trace noire), plan large, puis le noir, et l'histoire reprend.
- **Deux ou trois répliques, puis un geste** : un plan, un effet, un mouvement. Jamais quatre répliques de suite sur la même image dans un moment fort.
- **Un effet a une annonce, un choc et une suite** : il se ramasse avant de bondir, l'écran tremble à l'impact, la poussière retombe. Le mur de glace tremble au premier coup et éclate au second.
- **Laisser respirer** : 0,3 à 0,8 s avant une réplique importante, plus d'une seconde après le grand moment.
- Tout le monde réagit : ceux qui ne parlent pas prennent le coup, se tournent, reculent.

## 2. Écrire les répliques

- Une à deux phrases, qui tiennent dans la fenêtre. Tout dans `content/`, jamais dans `src/`.
- **Chacun sa voix** : Natsu fonce et provoque ; Happy lance souvent « Aye ! » et dit la vérité qui fâche ; Lucy s'indigne, s'émerveille et prend de l'assurance ;
  Balkan parle sans pronoms ni articles ; Bora est un vaniteux qui se croit invincible ; Aquarius est méprisante. Relire les scènes du personnage avant d'en écrire.
- **Du rôle, pas du mode d'emploi.** Les explications du jeu et les objets obtenus sont des messages neutres (`"qui": ""` : « Lucy a obtenu… ») ; le personnage réagit
  ensuite dans son rôle (« ce gros tapis va mordre la poussière ! »).
- Formule de Lucy : « Ouvre-toi, porte du Verseau ! », avec le nom de la constellation (« porte du Taureau »), et l'animation d'invocation du combat.
- Rester fidèle à Fairy Tail, avec les noms donnés par Emmanuel. Ses messages sont dictés : « Lucie » est Lucy, « API » Happy, « porte du verso » la porte du Verseau.
- Une réplique doit rester vraie : relire le décor et l'histoire (« la grotte est bouchée » alors qu'elle était ouverte, en face).

## 3. Placer, regarder, cadrer

- **Quand un personnage s'adresse à un autre, ils se regardent, sauf si Emmanuel dit le contraire** (sa demande). `src/engine/regards.js` s'en
  charge à chaque réplique : on répond à celui qui vient de parler. Quand ce n'est pas lui, préciser `"a"` dans la réplique (`"a": "Lucy"`,
  `"a": ["Natsu", "Happy"]`, ou `"a": ""` pour une pensée). Relire chaque nouvelle scène en se demandant à qui parle chacun. Un groupe qui
  parle d'une seule voix : `voix` dans sa fiche. Un public captivé (les admiratrices de Bora) : `regarde: '<id>'`, il ne quitte pas l'autre des
  yeux ; sans cela, un PNJ immobile tourne la tête au hasard. Cinématique (feuilles de combat, d'un seul côté) : `sprite.retourner()`.
- Personnages collés pendant un dialogue (retour d'Emmanuel : « Natsu est vraiment collé dans Lucy ») : `espacement.js` écarte tout seul le joueur et ses
  compagnons à chaque dialogue. Une place posée à la main (`placerCompagnon(…, true)`, PNJ, cinématique) n'est pas corrigée : au moins 1,35 unité côte à
  côte, 2,2 l'un derrière l'autre. Ajouter la scène à `tests/engine/espacement.test.js`.
- Personnage dont on parle dans une scène (retour d'Emmanuel : Lucy absente de son propre enlèvement) : il doit être **à l'image**, même s'il vient de
  quitter l'équipe. Le remettre en PNJ le temps de la scène ; modèle : `enlevement.js`.
- Scène entre personnages dans un lieu normal (exemple `retrouvailles` dans `index.js`) : sans mise en place, l'équipe et la bulle cachent
  tout. Faire un court fondu, poser chacun autour (`placerJoueur`, `placerCompagnon(…, true)`), serrer le cadre avec `plan`, et cacher les
  passants entre la caméra et la scène.
- Cinématique (`src/engine/cinematique.js`, exemple `naufrage.js`) : viser bas, car les répliques couvrent le bas de l'image ; éclairer les
  personnages de face (lampe basse, au sud) ; les poser avec `poserActeur()` (`acteurs.js`), sans que deux se
  chevauchent à l'image (demande d'Emmanuel : « espace les personnages ») ; vérifier avec des captures toutes les 0,5 s, et à 2 (chacun la voit, l'hôte attend l'autre).
- Personne dans une table, un mur ou un coffre ; cacher le coffre, les rôdeurs et les passants qui tombent derrière une tête (`cacherRodeurs`, `passantsCaches`).
- L'ennemi reste à gauche et l'équipe à droite, comme en combat.
- Cadrages utiles (`defaiteBora.js`) : `large`, `serre`, un sur le vaincu, un sur l'équipe. Passer de l'un à l'autre en 1 à 2,6 s avec `filmer()` ; `couper()` seulement
  pour changer de décor.

Scène à plusieurs dans un lieu : `creerTroupe()` (`troupe.js`) pose, fait marcher, sauter, surgir des acteurs et remet les joueurs à leur place à la fin. La boîte de dialogue
couvre le bas de l'écran : viser un point devant les personnages, pour que leurs pieds restent au-dessus d'elle, et décaler deux interlocuteurs placés l'un derrière l'autre.
Fenêtres de dialogue (choix d'Emmanuel : « notre design sombre ») : cadre `cadre-nuit` sur fond de nuit, comme l'ordre des tours, règle `.interface-nette .dialogue`.
Elle ne doit jamais cacher un personnage (retour d'Emmanuel : « ça masque Natsu ») : `remonteeDialogue()` (`cadrageDialogue.js`) remonte l'image juste assez.
Vérifier un dialogue avec le joueur tout en bas du lieu (porte de la guilde, entrée de Magnolia), pas seulement au milieu.

## 4. Choisir sa famille

| | Film | Scène dans le lieu |
|---|---|---|
| Pour | un grand moment : fin de boss, catastrophe, changement de décor | une rencontre, un objet, un retournement, là où l'on se promène |
| Moteur | `creerCinematique()` (`src/engine/cinematique.js`) : bandes noires, bouton « Passer » | l'exploration, avec `plan` pour la caméra et des effets |
| Personnages | feuilles de combat (`poserActeur()`), un seul côté | feuilles d'exploration, quatre directions, `marcherPnj()` |
| Temps | `c.animateur`, jamais `setTimeout` : tout s'arrête si on passe | `animer()` et `attendre()` de `cleTombee.js` |
| À deux | chacun la voit chez soi, l'hôte attend l'autre (`finCinematique()`) | l'hôte mène ; tout passe par `raconterPartage`, `fonduPartage`, `effetPartage` |

Dans les deux cas, l'ordre est dans le JSON : une liste de répliques `{ "qui", "a", "texte" }`, d'effets `{ "effet": "chute" }` et de fondus, jouée par `jouerScene()`
(`hargeon.js`). Chaque effet est une fonction du même nom dans le code. On relit et on corrige ainsi toute la scène au même endroit.

**Un nouveau film :**
1. La scène dans `content/fairy/<lieu>.json`, puis `src/worlds/fairy/<scene>.js` sur le modèle de `defaiteBora.js` : `PLACES`, `PLANS`, décor, lampe de face, `effets`, `liberer`.
2. Dans `index.js` : une fonction `scene…` sur le modèle de `sceneDefaiteBora`, la fin du combat qui y mène, et son nom dans la liste des lieux de test (`lieu`).
3. La partie est **sauvegardée avant** la scène, et `retenir()` permet de la reprendre : fermer la page ne perd rien.
4. Une scène déjà passée ne se rejoue pas dans une partie en cours : le dire à Emmanuel.

**Une nouvelle scène dans un lieu :** fondu court, `miseEnPlace`, répliques et effets, puis un effet de fin qui rend la caméra (`plan = null`) et remet chacun à sa place.
Si les vrais personnages gênent (à deux, chacun dirige le sien), les cacher et jouer avec des doublures (`murBrise.js`).

## 5. Effets déjà prêts, à réutiliser

| Effet | Où |
|---|---|
| Caméra qui glisse, change de décor, tremble ; voile de couleur ou éclair blanc | `filmer`, `couper`, `secouer`, `voiler` de `cinematique.js` |
| Étincelles, poussière, braises | `gerbe()` (`src/engine/decor.js`) |
| Flammes de toute couleur, derrière et devant quelqu'un | `creerFlammes()` (`src/engine/effets.js`) |
| Personnage qui se consume pixel par pixel ; trace de brûlé | `consumer()`, `traceBrulee()` (`defaiteBora.js`) |
| Clé lancée, cercle d'invocation, apparition d'un esprit ; planches qui volent | `naufrage.js` |
| Raz-de-marée et écume | `vagueGeante.js` |
| Bond avec élan, atterrissage et neige ; personnage porté sur l'épaule | `enlevement.js` |
| Objet qui tombe et rebondit, brille, est brandi ; saut de joie | `cleTombee.js` |
| Mur qui explose en morceaux ; ennemi qui se relève | `murBrise.js` |
| Étreinte qui respire, petits cœurs | `etreinte.js` |

Un effet qui sert à une deuxième scène sort de son fichier pour devenir commun, comme `poserActeur()`. Un nouveau s'ajoute à ce tableau.

## 6. Vérifier (obligatoire)

```
npm run dev -- --port 5173
node outils/jeu/cinematique.mjs --lieu defaiteBora --sortie /tmp/film
node outils/jeu/cinematique.mjs --lieu "hakobe&recit=enlevement&place=0,-43&equipe=natsu,happy" --sortie /tmp/film
```

L'outil joue la scène et la range sur des planches datées (une minute environ). **Ouvrir chaque planche** et chercher :

- [ ] personne ne se chevauche, n'est coupé par le bord ni caché par la fenêtre de dialogue ;
- [ ] ceux qui se parlent se regardent ; celui dont on parle est à l'image ;
- [ ] les visages sont éclairés, même la nuit ;
- [ ] même heure et même décor que juste avant et juste après ;
- [ ] rien d'immobile pendant plus de trois répliques ; rien ne traverse rien ;
- [ ] le grand moment se comprend **sans** lire le texte ;
- [ ] pas de nouvelle image nécessaire, ou un dessin provisoire en attendant.

Reprendre un passage rapide avec `--pas 0.1`. Puis jouer la vraie suite, du combat jusqu'au retour dans le lieu, essayer « Passer », et la voir à deux : aucun outil ne
couvre encore les scènes à deux. Joindre à la livraison une planche des moments forts.
