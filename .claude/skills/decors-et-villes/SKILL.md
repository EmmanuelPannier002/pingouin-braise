---
name: decors-et-villes
description: Construire ou corriger un lieu du jeu Pingouin Braisé. À utiliser avant de coder et avant de livrer, dès qu'une tâche touche à une ville, une maison, une boutique, un intérieur, un arbre, un sol, un meuble, un bateau, une grotte, la carte du monde, une texture, le relief, l'éclairage ou la caméra d'un lieu.
---

# Décors et villes

Comment poser les images dans la scène 3D pour que ce soit beau **vu par le joueur**, et comment le vérifier.
Fond de combat : skill `combats-et-equilibrage`. Personnages et feuilles de sprites : skill `personnages-et-sprites`.

**Ce qu'Emmanuel aime** : un mélange de 2D et de 3D façon Octopath Traveler, avec le plus de relief possible, des lieux vivants (eau, feuillages,
passants, drapeaux) et remplis, mais jamais encombrés. Modèles qu'il a validés : le port et ses bateaux (« magnifique »), Magnolia, Shirotsume, l'armurerie, l'appartement de Lucy.
Pour un grand changement de style, lui montrer d'abord une image de proposition.

## 1. Volume ou panneau plat ?

La caméra est derrière et au-dessus du joueur, tournée vers le nord : elle voit le **dessus** des objets.

- **Panneau plat** (`panneau()` dans `decorVille.js`, `image()` dans `decorGuilde.js`) : seulement pour ce qui est
  très mince ou lointain : affiche, poteau indicateur. Arbre, buisson, étal et lampadaire ont leur volume (section 6).
- **Volume habillé de l'image** : tout ce qui a un dessus ou une profondeur : table, banc, lit, comptoir, caisse,
  tonneau, bateau, maison. On découpe l'image (dessus, tranche, pied) et on met chaque morceau sur la bonne face.
  Exemples : `matieresTable()` dans `decorGuilde.js`, `morceau()` et `matImage()` dans `decorHargeon.js`, `composerFacade()` dans `decorVille.js`.
- Une image dessinée en perspective (on y voit déjà le dessus) posée debout paraît trop haute, chevauche la rangée
  de derrière et cache les personnages. C'était le bug des tables de la guilde : augmenter l'espacement ne suffit
  pas, il faut passer en volume.
- Petit objet dessiné vu d'en haut, posé sur une table (assiette, chope, pile) : image **penchée face à la caméra**, avec
  `vaisselle()` / `tablee()` (`src/worlds/fairy/vaisselle.js`). La liste `VAISSELLE` est réutilisable sur toute table ;
  hors des intérieurs de Hargeon, régler `pente` selon la caméra du lieu. Le plat d'un client : `plat` dans `hargeon.json`.

## 2. Échelle

- 32 px de sprite = 1 unité (`PIXELS_PAR_UNITE`). Un personnage debout fait environ 1,6 unité : tout se mesure à lui.
- Repères : porte ~2,3 ; plateau de table ~0,85 ; assise ~0,5.
- Choisir la taille réelle de l'objet, puis en déduire la taille de l'image, jamais l'inverse.
- Ne pas étirer : garder le rapport largeur/hauteur, et répéter la texture (`repeter()`) selon la taille de la surface.
  Les pixels doivent avoir à peu près la même taille sur deux surfaces voisines.
- Textures de décor réglées par `filtrerDecor()` (`src/engine/textures.js`) et en `SRGBColorSpace` : déjà fait par
  `chargerTextures`, à refaire pour toute `CanvasTexture`. Jamais `NearestFilter` en `minFilter` : murs et pavés
  grésilleraient dès que la caméra bouge. Image découpée (`alphaTest`) : ajouter `alphaToCoverage: true`.

## 3. Placement

- Au moins 1,5 unité libre entre deux meubles, bancs compris, là où l'on doit passer ; une allée vers chaque PNJ,
  porte et panneau.
- Lampadaires d'une allée : deux rangées droites, face à face, sur les côtés (`LAMPADAIRES_PORT`), jamais semés au milieu. Repère : 17 unités
  entre les rangées, 27 entre les murs ; plus large, l'allée paraît vide (retour d'Emmanuel sur le port).
- Quais ou murs déplacés : une partie en cours peut reprendre à l'ancien endroit. `placeLibre()` (`collisions.js`) pose le joueur à côté ;
  vérifier aussi que coffres, ennemis et sorties restent accessibles.
- Déplacer ou redimensionner un objet = mettre à jour **aussi** son rectangle de collision et les PNJ autour
  (positions dans `content/<monde>/*.json`).
- Bord d'un lieu à sentier (retour d'Emmanuel : « je veux qu'on puisse un peu aller dans le décor, pas trop ») : `creerBordure()`
  (`sentier.js`) met le mur invisible au milieu du premier rang du décor, et chaque objet planté déclare son `pied()` ou son `rond()`.
  Ne jamais ajouter de cailloux ni de buissons pour cacher cette limite : essayé, refusé (« horriblement moche »). Un problème de
  collision se règle sans toucher au décor.
- Décor répété (retour d'Emmanuel : « les cailloux, c'est un peu toujours les mêmes ») : **remplacer** une partie des objets par d'autres images, jamais en
  ajouter. Modèle : `semerHakobe()` (`decorHakobe.js`), avec son propre hasard pour que le reste ne bouge pas. Pied d'un objet posé dans la neige : une
  congère au bord irrégulier (`textureRocherNeige`), jamais une base coupée droit ni un trait sombre dessous.
- Coffre (retour d'Emmanuel : « trop sur la route, mets-les sur les côtés ») : au bord de la clairière, dos au décor (`hors` entre -0,75 et 0), jamais au
  milieu du chemin, et rien de planté devant lui (`surCoffre` dans `decorHakobe.js`).
- Un objet qui bouge (barque, passant) : suivre tout son trajet, il ne doit traverser aucun décor. Sous un pont, il faut
  une vraie ouverture plus haute que lui (`profilPont.js`), pas un tablier plat posé au ras de l'eau.
- Sol en relief (pont bombé) : le décrire dans `carte.hauteurSol(x, z)` ; les personnages, leur ombre et le clic suivent.
- Port après le naufrage (`port&etape=ruines`) : décor identique au port normal, seule l'épave fume. Pas de flammes ni de
  caisses renversées : une caisse penchée traverse le sol et ses voisines. Vérifier chaque version d'un lieu selon l'histoire.
- Rien ne flotte ni ne s'enfonce : base à y = 0, ombre au sol. Deux surfaces au même endroit clignotent :
  les décaler de 0,02.
- Rues pavées qui se croisent (retour d'Emmanuel : « le sol au milieu tremble ») : chacune à sa hauteur, et la même texture calée
  sur le monde avec `calerAuMonde()`, pour que le croisement ne se voie pas. Aucune capture fixe ne montre ce défaut : après tout
  changement de sol, lancer `node outils/jeu/sols.mjs [lieu …]`, qui liste les sols superposés.
- Bout de chemin (retour d'Emmanuel : « il s'arrête de manière un peu brute ») : jamais de coupure ni de bout arrondi dans l'herbe. Sur la carte du
  royaume, ajouter la route à `fondus` (`content/fairy/monde.json`) : elle continue jusqu'au lieu (montagne, bois) en s'effaçant par taches.
- Herbe contre pavés ou terre (retour d'Emmanuel : « la frontière est trop nette ») : jamais de ligne droite. `creerLisiere()`
  (`src/worlds/fairy/lisiere.js`) fait déborder l'herbe, jusque dans les joints. Une nouvelle rue s'ajoute à ses `sols`, l'eau et les quais à ses `neutres`.

## 4. Personnages toujours visibles

- Aucun PNJ derrière un meuble ou un mur vu du sud, ni à moitié dans un objet.
- La silhouette bleue (`activerSilhouette`) est un secours pour le joueur derrière une maison, pas une excuse pour un
  meuble mal placé.
- Tout bâtiment qui peut se trouver entre la caméra et le joueur doit s'effacer : `creerEffaceur()` (`decorVille.js`,
  utilisé à Hargeon et au port) ou `masquables` avec `devant` (Magnolia). L'enseigne s'efface avec son bâtiment.
- Ne pas bloquer la caméra (`cadrer`) pour éviter un toit : le joueur sortirait de l'écran.
- Un personnage éclairé seulement par derrière est tout noir : prévoir une lampe côté caméra (sud) près de lui.
- Intérieur en plein jour (retour d'Emmanuel : « trop sombre, il fait jour dehors ») : plusieurs fenêtres, dont une sur chaque mur visible,
  taches de soleil au sol, parquet et lambris clairs, et l'option `jour` de `piece()` (lumière blanche du ciel, lampes orange presque
  éteintes). Exemple : `appartementLucy.js`. Puis vérifier que rien n'éblouit : cheminée (`chemineeImage(o, 0.25)`), murs presque blancs.
- PNJ assis, objet tenu en main, recoloration d'un habitant : skill `personnages-et-sprites`. Scène entre personnages : `cinematiques-et-dialogues`.

## 5. Aucune face oubliée

Passer en revue **chaque** face de l'objet : avant, arrière, deux côtés, dessus, les deux pans du toit, **les deux
pignons**, dessous d'auvent, tranches. Une couleur unie (`plat(...)`) sur une grande surface à côté d'une image se voit
tout de suite. Côtés et arrières : `murAvecFenetres()` ; pignon : `murNu()` ; muraille : `matPierre()` (`decorVille.js`).
Une nouvelle façade = une nouvelle entrée dans `MURS_IMAGE`. Pignon visible de la rue : une lucarne en relief et
des écailles d'enduit (`oculus`, modèle : `decorShirotsume.js`), sinon il paraît nu.
Enseignes : « vraiment plus pixel art, plus stylé », jamais une planche unie avec une police lisse (« un vieux truc 3D pas beau ») :
`outils/dessiner_enseignes.py`. « Il faut varier » : un style par commerce d'une même ville, selon la taille du bâtiment, jamais
d'étendard à logo (« horrible »). Elle ne rentre ni dans un store (`HAUT_STORE`), ni dans des volets ou des fleurs. Stores en pixel art aussi
(`toileStore`). « N'abusons pas de fenêtres » : une tour n'en a que de face, et aucune (volets compris) ne
rentre dans une tour, un toit ou un mur voisin : donner à `maison()` la partie dégagée du mur (`libre`, `cotesAveugles`, modèle : `manoir.js`). Colonne, cadre, blason ou lucarne : une image en pixel art mise en volume, pas une forme de couleur
unie, et des pierres qui se rejoignent autour d'une tour (modèle : `manoir.js`, `outils/dessiner_manoir.py`).

Autres pièges déjà rencontrés :

- le motif répété se voit : pas de fenêtre, de poutre ni d'ombre dans le morceau `mur` ; jamais de grosses pierres en
  miroir (effet kaléidoscope) ; un enduit se pose par touches mélangées (`enduit: true`) ;
- deux toits voisins qui ne se touchent pas laissent voir une ligne claire : les coller ;
- deux sols qui ne se rejoignent pas laissent voir le ciel : vérifier le bord des pelouses, des quais et de l'eau ;
- une particule (fumée) sans image est un carré, énorme près de la caméra : lui donner une image et l'estomper de près ;
- retourner une image avec une échelle négative (`scale.x = -1`, `InstancedMesh`) la rend toute noire, car sa face
  éclairée passe derrière : retourner les UV, ou s'en passer ;
- une grande tache blanche qui n'apparaît que d'un seul endroit : un mur à `bumpMap` vu par la tranche donne un pixel invalide, que le halo étale. Retirer le
  `bumpMap` des maisons lointaines (`lotir()` dans `alentours.js`) ;
- une lampe posée sur la neige éblouit tout l'écran : baisser son intensité (lacryma du mont Hakobe) ;
- une image presque blanche (fond de combat enneigé) déclenche le halo du rendu et efface les personnages : l'assombrir
  avec `teinte` (`tableauEtSol` dans `decorCombat.js`, `color` du sol dans `decorHakobe.js`) ; `tableauEtSol` reprend aussi le sol peint du tableau sur le sol 3D, sans raccord ;
- une image existe déjà dans `assets/textures/<monde>/` mais le code dessine encore un bloc : lister le dossier avant.

## 6. Relief

**Façades** (`src/worlds/fairy/facadesVille.js`) : une image de façade ne se colle plus sur un mur. Décrire ses éléments dans `PLANS`
(poutre, fenêtre, volets, porte, enduit… en pixels de l'image) et `construireFacade()` les sort ou les creuse : vitres et porte en retrait,
volets entrouverts, store tendu, vitrine creusée et garnie. Une boutique : `etalage` (`vitrine_potions`, `vitrine_armes`, planches de quatre
colonnes) dans `poserMaison`, `rayures` pour la couleur du store, `nomEnseigne` pour l'enseigne. Les morceaux pris dans l'image ne doivent
contenir ni tache, ni ombre, ni feuille : ils se répètent. Pas d'ombres portées en ville : elles sont peintes sur le mur (`ombre`).
Garder le jeu fluide : une façade = peu d'objets (tout fusionné par image). `enRelief()` suit chaque pixel du contour : le garder pour
quelques objets vus de près, jamais pour ce qui se répète partout (fleurs des fenêtres : `bouquet()`). Un mur tourné au nord reste plat.

**Principe d'Emmanuel, pour tout le jeu : mieux vaut trop de relief que pas assez. Rien de plat dès qu'on peut faire autrement.**

- **Partir du relief, toujours** (demande d'Emmanuel : « pars du principe que tu mets du relief plutôt que mettre en 2D collé »). Dès qu'on
  ajoute ou retouche un objet, grand ou petit, proche ou au loin, le bâtir en volume du premier coup, sans attendre qu'il le demande. Une
  image posée debout est une exception, à justifier.
- Bateaux (`navires.js`) : `navire()` (voilier ; `epave`, `peinture`, `largeur`, `vent`), `barqueEnVolume()` (barque, ou bateau de pêche avec
  `peche`), posés par `flotte()` dans `decorHargeon.js` avec leur écume (`sillage()`), leurs amarres et leur tangage. Nouveau voilier : une
  couleur dans `PEINTURES`, sans nouvelle image. La méthode sert pour tout grand objet dessiné de côté : projeter le dessin sur une forme
  galbée, puis refaire en vrai ce qui dépasse (lisses, balustres, mâts, voiles, toit), le tout placé en pixels du dessin.
- **Fond de combat : toujours un sol en relief, pour chaque nouveau fond** (demande d'Emmanuel). Recette et modèles dans
  le skill `combats-et-equilibrage`, « Un fond de combat ».
- Extérieur : un sol vallonné avec un chemin creusé et des talus (`reliefForet.js`, `epouserRelief()`), à déclarer dans `carte.hauteurSol`.
  Assombrir les creux et éclairer les bosses par sommet : vu de haut, le relief seul se devine à peine.
- Arbres, buissons, étals et lampadaires (retour d'Emmanuel : « collé et en 2D, c'est moyen ») : `volumesVille.js` les bâtit à partir de
  leur image. `vegetal()` (`decorVille.js`) pour un arbre ou un buisson, `etalEnVolume()`, `lampadaire()` ; nouvelle image = une entrée
  dans `VEGETAUX`, `LIGNES_ETAL` ou `LAMPADAIRES`. Toujours une `ombreDouce()` dessous : la ville n'a pas d'ombres portées.
- Aucune racine sur les pavés (demande d'Emmanuel) : arbre assez loin dans l'herbe (`piedArbre()` donne la place prise), sinon
  `planterEnBac()`, un carré d'herbe bordé de pierre.
- Fenêtre plate sur un mur rond (retour d'Emmanuel : « les fenêtres se fondent dans le mur ») : le mur bombe au milieu et recouvre le vitrage.
  L'avancer de ce bombement (`creux` de `fenetreHaute()` dans `manoir.js`) et laisser de la pierre entre deux cadres.
- Pas de panneau avec un nom sur une maison habitée (demande d'Emmanuel) : les enseignes sont pour les commerces.
- Forme bâtie en code avec `side: DoubleSide` : si les triangles tournent à l'envers, la face devient toute noire. Inverser leur sens.
- Arbre lointain ou forêt entière : `volumeImage()` (`decorCarte.js`) bombe le dessin, bien plus léger. Trop bombée (`epaisseur` au-delà de 0,3), une image à
  petits détails ronds (baies, bout d'un tronc) s'étire. Sapin, rocher, souche, tronc, tente, fougère, champignons :
  déjà modelés dans `objetsForet.js`, à réutiliser.
- Dessins bombés serrés (retour d'Emmanuel : « le sapin est un peu fondu dans les cailloux ») : un gros rocher bombé avance de plus de deux unités et
  traverse ses voisins. `trierParPied()` (`profondeur.js`) garde le relief mais range chaque objet selon son pied, avec `solAuFond()` pour un sol plat et la
  même `penche` pour tous. Et ne pas planter un tronc dans la pierre : `degagerSapins()` (`decorHakobe.js`).
- Un arbre en volume posé sur un talus cache bien plus loin qu'un panneau : l'effacer jusqu'à 13 unités au sud du joueur.
- Intérieur, rideaux et tapis compris : une image de face prend de l'épaisseur avec `enRelief()` (`src/worlds/fairy/relief.js`), et se compose en couches plus ou moins avancées
  avec `meubleEnCouches()` (cheminée, bibliothèque, buffet). `bosses` fait onduler les plis d'un rideau ou d'un coussin.
  Objet rond (baignoire, panier) : une forme tournée (`tournee()` dans `salleDeBain.js`) habillée de sa propre image vue de face ; pattes, robinet et mousse
  en morceaux détourés à part. Meuble contre un mur de côté : on n'en voit que la tranche, tourner vers la caméra ce qu'il porte.
- Objet lourd posé dehors (ancre) : **couché**, jamais debout tout seul sur les pavés. `enRelief()` avec `bombe` arrondit l'image comme une
  barre de métal ; la coucher (`rotation.x = -π/2`) avec une ombre à sa forme. Exemple : `ancreCouchee()` dans `decorHargeon.js`.
- Boutique (retour d'Emmanuel : « ça fait vide, et ça manque de relief ») : aucune image d'étal collée dans un cadre ni couchée sur une table. Détourer
  chaque objet (`arme_*.png`), puis `arme()`, `bouclier()`, `tourner()` (heaume, cuirasse : l'image enroulée sur une forme ronde). Mobilier déjà prêt dans
  `armurerie.js` : `presentoir()` incliné, `ratelierMural()`, `armure()`, `etagere()`, `coussin()`, `forge()`, `enclume()`, `meule()`. Garnir comptoirs, angles et murs de
  côté ; sur un mur de côté, tourner les objets vers la caméra. Grands meubles contre les murs : au milieu, ils cachent le joueur.
- Tapis d'allée (plus long que large) : dessiner `tapis()` en largeur puis le tourner, sinon son motif se casse ; `enLong` met les franges aux bons bouts.
- Tapis : `tapis()` (motif tissé, 32 px par unité) posé avec `poserTapisEpais()` (`interieursHargeon.js`) : tranche, franges, et le sol relevé
  dans `carte.hauteurSol` pour que les ombres restent dessus. Jamais de grands aplats de couleur.
- Meuble dessiné avec son dessus (bureau, carton) : le découper et rebâtir plateau, face et pieds. Une seule image debout met les pieds
  du fond « dans le mur » (bug du bureau de Lucy).
- Paroi rocheuse, entrée de grotte, défilé (retour d'Emmanuel sur l'ancienne arche de rochers empilés : « très moche ») : jamais des images de rochers
  superposées devant un rond noir. `panDeMontagne()` (`pansMontagne.js`) bâtit un pan de blocs à facettes enneigés à partir d'une liste ; modèles :
  `entreeGrotte.js` (vraie ouverture, tunnel qui s'éteint, glaçons) et `cheminCorniche.js` (chemin qui grimpe entre plusieurs pans, du fond vers l'avant).
- Grand intérieur à plusieurs pièces : le manoir du comte (`planResidence.js` pour le plan, testé dans Node ; `decorResidence.js`). Les murs entre la caméra et le joueur
  s'abaissent, et le test vérifie que chaque pièce, coffre et point utile s'atteint à pied.
- Murs : plinthe, cimaise, corniche, lattes en saillie. Les ombres portées (`ombres: true` dans `creerSceneInterieur`) font ressortir
  le tout ; ce qui est accroché au mur d'où vient le soleil ne doit pas en porter.

Une façade plate ne suffit pas : ajouter des volumes devant (encadrement de porte, marche, jardinières, corniche,
tonneaux, lanterne ; voir `ornerMur()`), en plus du `bumpMap`. Si un détail passe en volume, l'enlever de l'image
pour ne pas le voir deux fois.

**Autour d'une ville** (retour d'Emmanuel : « autour, c'est vraiment assez vide, c'est très plat, avec des plaines ») : jamais de pelouse vide au bord. La ville
continue derrière un séparateur crédible qui arrête le joueur. Il a choisi des **terrasses** à Magnolia (« on aura de l'exploration à faire plus dans la ville plus
tard ») et des **canaux** à Hargeon. `alentours.js` donne `mur()`, `ligne()` (balustrade ou portail), `escalier()`, `quai()` et `lotir()`, qui copie quelques maisons
modèles ; modèles : `terrassesMagnolia.js` et `canauxHargeon.js`. La zone de marche s'arrête au pied du séparateur. Pour ouvrir une terrasse de Magnolia : lire l'en-tête
de `planTerrasses.js`.

Façade peinte à plat (exemple : la guilde, `reliefGuilde.js`) : pas besoin d'une nouvelle image. Une carte de profondeurs dit ce qui avance
(poutres, arche, appuis, piliers) et ce qui recule (vitres, porte), `geometrieRelief()` en fait un vrai mur, et les ombres sont calculées
d'après ces profondeurs (il n'y a pas d'ombres portées en ville). Ce qui se détache du mur (lanterne, bannière) est effacé de l'image et refait
en volume. Un mur voisin reprend une travée de la même façade, jamais des pierres en miroir. Bannière ou drapeau : `ventBanniere()`.
Des marches se montent : les déclarer dans `carte.hauteurSol`. Un toit proche de la caméra : `devant` avec une petite marge (`poserMaison`).

Carte du royaume (`decorCarte.js`) : un dessin (arbre, montagne, ville) y devient un volume avec `formeVolume()`, qui
bombe l'image et la penche vers la caméra. Bombement doux au bord, sinon le contour se déchire en dents de scie. Le
relief du sol vient de `reliefCarte.js` : poser tout objet avec `relief.hauteur(x, z)`, jamais à y = 0, et vérifier qu'il
n'est pas dans une rivière. Une ville posée d'un seul bloc fait « collage » : la
découper bâtiment par bâtiment (`content/fairy/villesCarte.json`, `construireVille()`), chacun avec son ombre et son pied au sol,
autour de pavés au bord irrégulier, avec de l'espace entre les maisons. Regarder le résultat du nord, du sud, de l'est et de l'ouest.
Un bâtiment caché en partie sur le dessin se complète avec `ajouts` (bas de mur, porte, trait de contour) ; un quai se bâtit en vrai
(`pontons`), et un bateau porte `flotte`.
Les ombres portées (`shadowMap`) ne sont allumées que sur cette carte, chez Lucy et à l'armurerie.
Un sol ou une mer qui disparaît d'un coup = une erreur de shader : lire la console du navigateur, pas seulement `pageerror`.

## 7. Cohérence 2D / 3D

Même palette, même taille de pixels, même lumière (d'en haut à gauche) et même contour sombre que les voisins.
Pas de volume lisse et uni à côté de pixel art : l'habiller d'un morceau d'image. S'il manque une image, le dire à
Emmanuel avec le message prêt pour ChatGPT, plutôt que de livrer un bloc de couleur sans prévenir.

## 8. Vérifier depuis la caméra du joueur (obligatoire)

La caméra ne tourne pas : c'est en déplaçant le joueur qu'on change d'angle. Photographier **au moins 4 endroits** :
devant l'objet, à sa gauche, à sa droite (pignons et côtés), et derrière lui.

```
npm run dev -- --port 5173
node outils/jeu/captures.mjs hargeon /tmp/captures "-13,-8" "-20,-8" "-5,-8" "-13,-20"
```

Le script prévient si un point est inaccessible au joueur : en choisir un autre. Pour un combat : `combat.mjs`
(skill `combats-et-equilibrage`), qui photographie le menu et toutes les poses.
Avant de livrer, faire aussi **la visite complète** (tous les lieux, une à deux minutes) : une brique de
`decorVille.js` sert dans plusieurs lieux.

```
node outils/jeu/captures.mjs tour /tmp/tour
```

Quand Emmanuel signale un bug que la visite n'a pas montré : ajouter le point dans `TOUR` (dans le script) et la leçon ici.

Puis **ouvrir et regarder chaque capture**, en cherchant : face unie ou étirée, chevauchement, objet flottant,
personnage caché, texte à l'envers, taille incohérente avec Natsu. Regarder toute l'image, pas seulement l'objet
modifié. Corriger, reprendre les captures, recommencer.

Ensuite, marcher dans le jeu jusqu'aux PNJ et aux portes voisines si les collisions ont changé, puis `npm test` et
`npm run build`.

## 9. Liste de contrôle d'une ville (demande d'Emmanuel : « fais bien attention à tous les détails »)

Chaque ligne vient d'une de ses remarques. À passer en revue pour **chaque nouvelle ville**, et pour toute zone modifiée :

- [ ] **Portes à la taille des personnages** : ouverture de 2,2 à 2,4 unités (personnage : 1,6), quels que soient la largeur et le nombre
      d'étages de la maison. Ne jamais étirer une façade : une maison plus grande a plus de mur, pas une plus grande porte.
- [ ] **Rien en double** : pas d'étal devant une boutique qui a déjà sa vitrine ; la vitrine montre ce que la boutique vend.
- [ ] **Relief des boutiques et des maisons** : store qui avance, vitrine creusée, porte et fenêtres en retrait, poutres et appuis en saillie.
- [ ] **Relief des arbres, des étals et des lampadaires** : pas d'image plate « collée » dans le décor.
- [ ] **Relief des bateaux et de tout ce qui se voit au loin** (phare, voiliers) : coque creuse, écume à la ligne d'eau, amarres.
- [ ] **Lampadaires alignés** sur les deux côtés de l'allée, et allée pas trop large. Peu nombreux : une paire au milieu d'une rue suffit (Emmanuel en a fait retirer à Shirotsume).
- [ ] **Racines** : elles ne dépassent pas sur les pavés.
- [ ] **Bord entre l'herbe et les pavés** : fondu et irrégulier, jamais une ligne nette.
- [ ] **Sol stable** : marcher et regarder les pavés bouger ; ils ne doivent ni trembler ni grésiller (aliasing). Une photo ne le montre pas.
- [ ] **Objets posés comme dans la réalité** : une ancre est couchée, pas debout ; se demander comment l'objet tient.
- [ ] **Objets tenus ou posés** (chopes, plats) : aussi détaillés que le reste, et ils ne traversent pas la table.
- [ ] **Tapis et tissus** : une vraie matière, dans le style du lieu, pas un aplat de couleur.
- [ ] **Pas d'herbe à travers une marche, un seuil ou un quai.**
- [ ] **Bacs et pots de fleurs en volume** : vraie cuve ronde avec son rebord, et plusieurs touffes bombées du fond vers l'avant (`bacFleuri`), jamais l'image seule.
- [ ] **Escalier lisible** : de longues dalles claires au nez brillant et des contremarches sombres. Une texture de petites pierres sur
      chaque marche donne un quadrillage plat (vu à Shirotsume).
- [ ] **Un bâtiment qui domine la ville se voit dès l'entrée** : régler `vue` (la caméra lève les yeux) et la brume, qui l'effaçait.
- [ ] **Maison d'une autre ville reprise** : la repeindre (`repeindre.js`), sinon on croit être dans la même ville.

## 10. Livrer

Relire la demande d'Emmanuel phrase par phrase et ses captures, zone par zone : chaque remarque est corrigée, ou
signalée comme non faite. Joindre une capture après correction prise du même point de vue que la sienne.
Publication : skill `jeu-a-deux-et-mise-en-ligne`.
