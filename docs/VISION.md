# Pingouin Braisé — vision du jeu

*Pingouin Braisé, c'est aussi le nom du futur studio d'Emmanuel.*

## L'idée

Un jeu « bac à sable » multi-mondes, jouable avec un simple lien, entre amis répartis dans
plusieurs pays (France, Australie…). On arrive dans un **hub** commun, et des **portails** mènent
à des **mondes** au gameplay différent, avec la même direction artistique partout.
Chaque joueur garde sa progression dans chaque monde.

## Les mondes

| Monde | Gameplay | Priorité |
|---|---|---|
| **Fairy Tail** | RPG : guildes de mages, missions, histoire, combats au tour par tour | 1 |
| **Île** | construction de son île (récolte, construction, décoration), à plusieurs | 2 |
| **One Piece** | pirates : bateau, exploration d'îles, équipage | 3 |

D'autres mondes pourront s'ajouter comme des modules.

## Monde Fairy Tail

- **Pas d'avatar** (décision de décembre 2026) : on joue directement les mages de l'univers. La partie commence
  en ville avec Natsu et Happy, niveau 1 ; on dirige Natsu, Happy le suit. D'autres mages rejoindront l'équipe.
- **Mode histoire** : l'histoire principale, avec les personnages de l'univers. Jouable seul ou en groupe
  (l'avancement du leader fait foi ; tout le monde gagne expérience et argent).
- **Mode aventure** : se balader librement dans le monde, prendre des missions au tableau de la guilde,
  jouer à des mini-jeux. Les mages de l'univers sont des PNJ ; on y joue avec ses amis.
- **Combats au tour par tour** façon Final Fantasy :
  - l'ordre des tours dépend de la **vitesse**, affiché sur une frise (façon FF X) ;
    des sorts peuvent ralentir ou accélérer, d'où la stratégie ;
  - **Le sablier** (choix d'Emmanuel, `src/combat/frise.js`) : les durées ne dépendent d'aucun personnage. Un petit sablier avance dans
    l'ordre des tours, à un rythme fixé au début du combat (attente moyenne des combattants). À chaque passage, tous les effets de tout
    le monde, ennemis compris, perdent 1. Restent comptés en tours du personnage : Défense, Horlogium, étourdissement, présence d'un esprit.
    Durées : Filet violet 4, Hermès 2, Silence 4, les autres 3.
  - **Limite de vitesse** (demande d'Emmanuel) : personne ne va plus de 2 fois plus vite que le plus lent du combat ; seuls les sorts
    de vitesse et de lenteur dépassent cette limite. Un ennemi très lent bride donc toute l'équipe : ne pas descendre sous 10 de vitesse.
    Vitesse de Happy : 20, 22, 24, 25, 27, 28, 29, 30 du niveau 1 au niveau 8.
  - à plusieurs, chacun joue son personnage à son tour, avec un temps limite (~30 s) ;
    l'ordinateur joue à la place d'un joueur absent ou parti ;
  - plus tard : **duels** entre joueurs avec le même système.
- **Progression** (décembre 2026) : niveaux 1 à 8 pour l'instant, courbe d'expérience lente
  (400 / 1 200 / 2 800 / 5 600 / 10 000 / 16 400 / 25 200 XP au total). Seuls les héros partis au combat et encore debout gagnent
  l'expérience (pas de partage). Chaque héros a ses gains par niveau (`croissance`) et apprend des techniques
  à certains niveaux (`competences`). Logique pure dans `src/progression/`.
  **Gains variés** (demande d'Emmanuel) : chaque héros a pour chaque statistique une liste de gains fixée d'avance, sans hasard, qui recommence
  après sa fin. Profils voulus par Emmanuel : **Natsu** complet, solide partout et sans faiblesse, force et magie proches ; **Macao**, un Natsu en moins
  fort, bon en magie mais loin derrière Lucy et Reby ; **Lucy et Reby** en magie ; **Happy et Jet** en vitesse ; **Droy** en PV et défense.
  Natsu (niveaux 1 à 8) : force 20, 23, 26, 29, 31, 34, 37, 40 (avant : +4 par niveau) ; magie 16, 19, 21, 24, 27, 29, 32, 34 (avant : +3 par niveau) ;
  un peu plus de défense, d'esprit et de résistance. Macao : +2,7 en magie en moyenne (avant : +4). Pour les autres statistiques et les autres héros,
  le total au niveau 8 est au moins celui des anciens gains réguliers et aucun niveau n'est en dessous.
- **Statistiques** : PV, PM, Force (attaque physique), Défense, Magie (attaque magique et soins),
  Esprit (défense magique), Résistance (contre les altérations), Précision (réussir les altérations),
  Chance (coups critiques), Vitesse (frise des tours).
- **Éléments** : chaque combattant a une **résistance par élément** (en %) : négative = faiblesse
  (-50 : +50 % de dégâts), 0 à 100 = dégâts réduits, 100 = immunisé, **au-delà de 100 l'élément soigne**
  (PV, et la moitié en PM). Natsu commence à 150 en feu : il mange le feu.
  Éléments : feu, glace, foudre, terre, eau. La glace craint le feu, la foudre craint la terre.
  Happy : foudre -25, et +1 en feu à chaque niveau gagné (0 au niveau 1).
- **Menus de combat** : Attaque, le menu propre au héros, Objets, Défense. Natsu : « Magie » (Poing de feu,
  Souffle de feu) et « Magie de chasseur de dragon » (grisé avant le niveau 5) ; Happy : « Compétences »
  (Vol, Poisson, Lévitation) ; Lucy : « Invocation » › « Clé d'or » / « Clé d'argent ». Défini par `attaque` et `menus`
  dans `content/fairy/heros.json`. Une commande sans cible possible (ennemi envolé) est grisée.
- **Poing d'acier du dragon** (Natsu, niveau 5, 40 PM, physique de feu, ×2,5) : brise le bouclier ou la protection de l'ennemi
  (`protection` dans `ennemis.json` : part des dégâts arrêtée ; aucun ennemi n'en a encore). Sans protection, l'ennemi est **sonné** à
  coup sûr : il passe son prochain tour et perd l'attaque qu'il chargeait, sauf s'il est immunisé (`"immunites": ["sonne"]`, personne pour l'instant).
- **Lévitation** (Happy, niveau 4, 16 PM) : +50 % de résistance à la terre pour un personnage au choix, pendant 3 passages du sablier.
- **Mana fixe** (demande d'Emmanuel, à l'essai) : Natsu et Happy 100, Lucy 120, Reby 110, Macao et Droy 100, Jet 90. Rien à chaque niveau, seulement
  +10 PM tous les 10 niveaux (`PM_PAR_PALIER`), pour que les premiers sorts restent utiles et que les suivants ne se lancent pas à l'infini. Les coûts
  (`actions.json`) sont réglés sur ces jauges : on doit pouvoir enchaîner les petits sorts (Poing de feu : 8 fois par barre). Les trois mots élémentaires de
  Reby coûtent pareil et frappent aussi fort (×1,7) : seul l'élément change (demande d'Emmanuel). Une ancienne partie garde tout et repart une fois avec sa mana pleine (`version_mana`).
  L'ancien système est gardé dans la branche `sauvegarde-ancienne-mana`, au cas où l'essai ne plaît pas.
- **Difficulté** (demande d'Emmanuel) : un jeu technique et assez difficile, où il faut réfléchir, sans être impossible. Ne pas affaiblir un boss parce
  qu'un réglage le rend plus dur : demander d'abord.
- **Lucy** (rejoint l'équipe à la fin de Hargeon) : peu de PV (plus que Happy), beaucoup de PM, Coup de fouet.
  À partir du niveau 4, elle gagne plus de PV (+24 aux niveaux 4 et 5, puis +18 ; +12 avant), demande d'Emmanuel : dès le niveau 5,
  elle dépasse un Happy qui porte deux Pins d'endurance. Happy reste très fragile : son but est de ne pas se faire toucher.
  Ses **clés** s'équipent : 1 clé d'or et 1 clé d'argent, +1 emplacement d'argent au niveau 3, +1 d'or au niveau 5. L'esprit apparaît
  derrière elle le temps de l'action. Aquarius (or, de départ, 50 PM) : raz-de-marée d'eau sur **tout le monde**,
  alliés et Lucy compris. Plue (argent, Lucy l'a dès le départ) : +25 à tous les éléments (eau comprise) pour l'équipe, 3 passages du sablier.
  Horlogium (argent, 6 000 J au magasin de magie de Hargeon) : un allié dans l'horloge 1 tour (ne joue pas, ni blessé ni soigné,
  +20 % des PV et +10 % des PM) ; équipée, la clé sauve aussi un allié d'un coup fatal, une fois par combat (2 tours, +20 % des PV et +10 % des PM à chacun) ;
  après ce sauvetage, Horlogium n'est plus utilisable jusqu'à la fin du combat.
  Si tous les ennemis n'ont plus que lui à viser, ils le frappent pour rien : « Insensible ! » (demande d'Emmanuel).
  Pendant la protection, le héros est dessiné à genoux derrière la vitre de l'horloge (`src/engine/abri.js`, réglages `abri` de l'action),
  puis il en ressort à sa place.
- **Équipement** (`content/fairy/equipements.json`, logique dans `src/progression/equipement.js`) :
  chaque héros a ses emplacements (`emplacements` dans `heros.json`) : Natsu 3 pins et 2 bracelets ; Happy 3 pins, 1 baluchon et 1 foulard ; Lucy 3 pins,
  1 fouet et ses clés ; Macao 3 pins, 1 bracelet et 1 cigarette. Les pins sont communs à tous et donnent de petits bonus ; le reste est propre à
  chacun et change la façon de jouer. **Jamais deux fois le même pin sur un héros** ; un pin « plus » (à venir) compte comme un autre pin.
  **Foulards de Happy** : **douillet** (+4 Défense, +4 Esprit), en vente 2 000 J chez la couturière de Shirotsume.
  Prêts dans le jeu mais introuvables pour l'instant, à placer plus tard (3 000 J) : **courants d'air** (+10 points d'esquive), **aviateur** (dégâts du Vol +25 %),
  **léger** (Vol et Lévitation : -25 % de PM). Rien de trop fort au début : le jeu sera long, et le prix oblige à choisir.
  Son baluchon reste vide pour l'instant (idée : renforcer ses soins). Pins : +3 Force, Défense, Esprit ; +3 Précision ; +4 Chance ;
  +20 PV ; +10 PM ; +2 Vitesse. Bracelets : +25 en feu, foudre, glace ou terre ; guerrier +6 Force -2 Défense ;
  runique +6 Magie +10 PM ; vitalité +60 PV ; **feu** (Natsu seulement) +30 % aux dégâts de feu **magiques**, donc Souffle de feu mais pas Poing de feu, qui est physique
  (`degatsMagiques` dans `equipements.json`). Lucy part avec un Fouet usé (+1 Force), Macao avec sa cigarette (+2 Force, Magie et Esprit).
  **En vente : les 8 pins**, au magasin de magie de Hargeon et au magasin d'équipement de Magnolia
  (place de la fontaine ; on y entre : l'armurier au comptoir, un soldat et un aventurier qui flânent).
  **Au mont Hakobe**, dans des coffres : Pin de givre (+10 en glace) et Pin d'endurance au début du chemin, Fouet tressé
  (+4 Force, +3 Magie) juste avant Balkan, Bracelet de feu dans les hauteurs, avant la grotte.
  Si les emplacements d'un héros ou ces règles changent, ce qu'il porte en trop retourne dans le sac au chargement ; un nouvel équipement de départ
  est donné aux parties déjà commencées. Page « Équipement » du menu : le héros au centre, un carré par emplacement ; toucher un
  carré ouvre une petite fenêtre à côté pour équiper, remplacer ou retirer.
- **Bora de Prominens** (boss de Hargeon, futur personnage jouable) : Tapis écarlate (s'envole puis pique),
  Enfer de la protubérance (son attaque ultime : un tour de charge où l'on voit qui est visé, puis un rayon,
  jamais critique : environ 80 PV à Lucy sans protection, 60 avec Plue, 30 si elle se défend en plus, demande d'Emmanuel : elle ne doit
  pas tomber d'un coup avec une résistance ; les autres prennent 25 %), Fouet de la protubérance
  (atteint en vol, plus fort contre Happy), Douche écarlate (feu sur tous : environ la moitié du Crâne écarlate à chacun), Crâne écarlate (feu, très fort).
  Il ne lance pas de feu sur Natsu, mais la petite résistance de Happy ne l'arrête pas (`tetu`). **Tapis écarlate reste rare** (demande d'Emmanuel) :
  environ une attaque sur dix au port, une sur six au bateau. Au bateau, les deux derniers seulement sous la moitié de ses PV (`iaAffaibli`).
  Au port, toutes ses attaques servent dès le début et restent variées même sur une cible qui résiste au feu
  (`attaquesVariees`), et sous 35 % de ses PV il entre en furie : deux actions par tour (`doubleAction`), jamais deux Crânes écarlates dans le même tour, sans jamais redécoller juste après avoir atterri.
  Résiste au feu, un peu faible à l'eau. On ne peut fuir aucun des deux combats.
  Phase 1 sur le pont du bateau (fond `fond_pont_bateau`) : Natsu a le **mal des transports**, il est hors combat ;
  Lucy (niveau 1) et Happy se battent seuls, il faut Happy au moins niveau 2 pour avoir une chance (réglé par simulation).
  Phase 2 sur le port (intact, seule l'épave fume) : Bora furieux **rôde** comme un ennemi normal, avec deux faux mages tirés au hasard ;
  le toucher lance la scène puis le combat, très dur (pensé pour une équipe de niveau 3 à 4). Il a 350 PV, et sa
  vitesse passe de 12 à 14 quand ses deux faux mages sont tombés (`accelerationSeul`).
- **Faux mages de Fairy Tail** (port de Hargeon) : feu, glace, foudre, terre, plus forts que les bandits.
  À la première visite du port, Natsu et Happy sont seuls : ils ont **95 PV** (`faux_mage_*_frele`, dans `rodeursPort`). Dès que Lucy
  rejoint l'équipe, ils en ont **115** (`faux_mage_*`, dans `rodeursRuines` et avec Bora). Tout le reste est identique.
- **Esquive** : contre les attaques physiques, selon la vitesse (par rapport à l'attaquant) et la chance, 30 % au plus.
- **Ennemis visibles** (décembre 2026, à la place des combats aléatoires) : sur la carte du royaume (bandits)
  et au port de Hargeon (faux mages), on voit les ennemis. Ils se baladent, foncent sur un joueur qui passe près
  d'eux et abandonnent s'ils s'éloignent trop de chez eux : on peut les esquiver. S'ils touchent un des joueurs
  (à 2, n'importe lequel), le combat se lance. Vaincus, ils disparaissent et reviennent après **2 minutes
  d'exploration** (le temps des combats ne compte pas). Logique pure dans `src/progression/rodeurs.js`,
  positions dans `content/fairy/monde.json` (« rodeurs ») et `content/fairy/hargeon.json`.
  Au port, les faux mages sont de types **tirés au hasard** à chaque apparition : 2 et 2 à l'entrée,
  puis 2 (à gauche) et 3 (à droite) plus loin, 3 sur le ponton ouest ; les 3 gardes du
  ponton sont tirés au hasard aussi, à battre une fois pour monter à bord. Le groupe change à chaque
  réapparition, après chaque défaite et après chaque fuite (jamais deux fois de suite le même). Sur la carte, tous les faux mages se ressemblent : on découvre leurs éléments en entrant en combat.
  Le **nombre d'ennemis n'est jamais annoncé** avant un combat, dans aucun lieu ni sur le tableau des quêtes : c'est une surprise. Menu ou dialogue ouvert :
  les ennemis s'arrêtent. Ils ne s'acharnent plus contre un obstacle (ils changent de but).
- **Fuir** (décembre 2026) : contre les ennemis visibles, la commande « Fuir » ramène à l'exploration ;
  l'ennemi est repoussé et reste **sonné 3 secondes** (💫) avant de reprendre la chasse. Pas de fuite
  dans les combats de l'histoire.
- **Soin** : après chaque combat **gagné**, chaque héros de l'équipe récupère **15 % de ses PV max** (demande d'Emmanuel, 25 % avant), sans dépasser le maximum.
  Fuir ne rend ni PV ni PM (demande d'Emmanuel) : on garde l'état du combat, et un héros K.O. se relève avec 1 PV.
- **Mana** : après chaque combat **gagné**, chaque héros récupère **35 % de ses PM max** (demande d'Emmanuel, 65 % avant), sans dépasser le maximum ; en combat, un héros
  qui prend des dégâts récupère des PM selon la part de vie perdue (demande d'Emmanuel) : **PM max × part des PV max perdue × 0,25**, au moins 1 par coup
  (perdre 20 % de sa vie rend 5 % du mana total ; « +X PM » s'affiche).
- **Sauvegardes** : l'écran de choix de la partie permet de **copier** une sauvegarde (« … (copie) »).
- **Game over** : on perd **10 % des joyaux** et l'équipe se réveille, soignée, à la **dernière auberge où
  l'on a parlé à l'aubergiste** (même sans se faire soigner ; Magnolia par défaut) ou à la dernière lacryma touchée. On reprend aussi la partie à cette auberge (`histoire.derniere_auberge`).
- **IA et résistances** : les ennemis ne connaissent pas les résistances des héros. Ils essaient (une boule de
  feu sur Natsu…), voient qu'elle ne marche pas, puis évitent cet élément sur lui et l'attaquent avec ce
  qu'ils ont de plus puissant. La mémoire dure le temps du combat.
- **Décors** : les maisons restent opaques ; un personnage caché derrière un mur apparaît en silhouette colorée.
- **Objets** : Potion (50 PV), Super potion (150), Giga potion (500), Éther (25 % des PM, 500 J), Éther plus (50 %, 1 000 J), Éther X (75 %) et
  Éther max (100 %). Les deux derniers ne se trouvent encore nulle part : prévus en coffres et en quêtes. Les autres sont vendus par l'apothicaire de la ville et le marchand du port de Hargeon ; l'auberge de Magnolia et la taverne
  de Hargeon soignent l'équipe pour 100 J (l'écran devient noir un instant). Menu (Échap / M / bouton) : équipe, stats, objets,
  équipement, attribution des personnages. Donner un objet : on le choisit dans le sac, puis on touche le cadre du personnage
  (ses PV et PM, et ce que l'objet lui rendrait) ; la jauge monte, et on peut en donner un autre à la suite.
- **Début du jeu** : une nouvelle partie s'ouvre devant la guilde ; Natsu et Happy sont contents d'être rentrés et vont
  voir le tableau (`debut` dans `ville.json`, `sceneDebut()`). `histoire.debut` n'existe que dans les parties créées depuis : les anciennes ne la jouent pas.
- **Filtres du tableau** (demande d'Emmanuel) : on ouvre sur « En cours » (tout ce qui n'est pas terminé, accepté ou non), avec deux autres onglets, « Terminées » et « Toutes ».
- **Tableau des quêtes** : au début, une seule mission, l'imposteur de Hargeon (5 000 J). Quand Lucy est entrée dans la
  guilde (`"si": "lucy_membre"`), deux autres apparaissent : la chasse aux bandits (2 500 J) et l'avis de recherche de Macao.
  Récompenses volontairement modestes : de quoi s'équiper un peu, pas devenir riche (demande d'Emmanuel).
  Les anciennes missions restent dans `missions.json` (`"affichee": false`) pour les tests.
- **Chasse aux bandits** (quête secondaire, `content/fairy/foret.json`, `foret.js`, `decorForet.js`) : le bois de Magnolia,
  à l'est de la ville sur la carte du royaume. Deux zones (demande d'Emmanuel) : la lisière (`foret`, groupes de 3), puis le fond du
  bois (`foret_fond`, groupes de 4, rarement 3), avec une lacryma juste avant le camp de Barbak. Les groupes sont tirés au sort
  parmi Bandit, Bandit costaud et Mage bandit (`groupes` de `foret.json`) ; celui qu'on voit est toujours dans le combat. Deux coffres
  par zone. La récompense est versée à la victoire ; le bois reste ouvert, les bandits y reviennent, pas Barbak. À remplacer par des
  images plus tard : sapin, tente, rocher, souche, feu de camp (dessinés en code), Barbak et le Mage bandit (feuilles recolorées).
- **Équipe Shadow Gear** (demande d'Emmanuel) : accepter la chasse aux bandits impose de partir avec Jet, Droy et Reby (`"equipe"` de la
  mission, équipes dans `guilde.json`), niveau 1 au départ. À tout moment, Maître Makarov échange les deux équipes ; chacune garde ses niveaux
  (`histoire.equipe_active`, `histoire.equipe_attente`). Les scènes de l'histoire de Natsu demandent `equipeActive()` nul. Une
  quête déjà commencée avant ce changement se finit avec n'importe quelle équipe. « Reby » est le nom voulu ; son identifiant reste `levy`.
  - Jet : fragile et rapide. Dash Jet (niv. 2, rejoue aussitôt, bloqué pendant ce tour en plus), Hermès (niv. 5, vitesse ×1,4, esquive +15 %).
  - Droy : beaucoup de PV, craint le feu (-25). Petite graine (30 % de sa magie prise et rendue à chaque tour de l'ennemi ; à renforcer plus
    tard), Boxing Plant (niv. 4, 80 % d'une attaque normale sur tous).
  - Reby, menu « Solid Script » : Silence (4 passages du sablier, attaque de base seulement), Feu (niv. 3), Foudre (niv. 4), Pierre (niv. 5, terre).
  - Repères d'équilibrage : un groupe de la lisière se gagne au niveau 1 (99 %), un groupe du fond à 74 % au niveau 1 et 100 % au niveau 2 ;
    Barbak sans objet : 0 % au niveau 1, environ 90 % au niveau 2, 100 % au niveau 3.
- **Mode libre** (demande d'Emmanuel) : une fois Macao rentré (`mage_rentre`), on parle à Mirajane pour composer son équipe, de 1 à 4 mages
  (2 au moins à deux joueurs) parmi Natsu, Lucy, Happy, Macao, Reby, Jet et Droy (`modeLibre` dans `guilde.json`, action `composerEquipe`).
  Une équipe composée vaut `equipe_active: "libre"` ; si ce sont exactement Natsu, Lucy et Happy, ou Shadow Gear, elle redevient cette équipe-là.
  Une mission peut exiger son équipe (`equipeConvient`, `missions.js`) : `avec` = ces héros et personne d'autre (le comte Ebar, à l'acceptation et
  devant la grille), `auMoins` = ceux-là et qui on veut. Les bandits demandent Shadow Gear. Répliques et objectifs selon l'équipe :
  drapeaux `avec:<héros>` et `en_route:<équipe>` (`drapeauxPartie`). Le mont Hakobe, une fois fini, se revisite avec n'importe qui.
- **« Let's Fishing »** (demande d'Emmanuel, `content/fairy/peche.json`) : quête secondaire au tableau dès que Macao est rentré (`mage_rentre`),
  dans les anciennes parties aussi. 3 000 joyaux, 5 potions, repas à volonté et un sort pour Happy. Happy est obligatoire (`auMoins`), les autres places sont libres.
  - **Client** : Papi Goujon, dans la cabane de pêcheurs du quartier ajouté à droite du port de Hargeon (`quartierPecheurs.js`). La nuit de Bora, elle est fermée.
  - **Lieu secret** : le client ne donne qu'un indice. La Cascade des poissons volants est sur la carte du monde (`monde.secrets`), entre trois rochers, à la source
    de la rivière de l'ouest : ni nom, ni marqueur, ni étoile, et des rochers pareils à la source de l'est pour tromper. On ne peut y entrer qu'après l'indice.
  - **Combat** : 8 poissons volants, qui s'envolent puis frappent ; la terre ne leur fait rien. Mesuré avec Natsu, Happy, Lucy et Reby :
    perdu au niveau 3, environ 1 chance sur 3 au niveau 6, 8 à 9 sur 10 au niveau 7, presque sûr au niveau 8.
  - **Poisson volant** (Happy, 40 PM, le double de Poisson) : il s'envole, lâche un poisson à son tour suivant en restant en l'air, puis un second en redescendant.
    Il ne s'apprend que par cette quête (`techniques` dans la fiche du héros, gardé dans la sauvegarde).
- **Disparition de Macao** : accepter l'avis joue la scène de Roméo et de Maître Makarov à la guilde, puis la quête reste
  « En cours » et ouvre le mont Hakobe.
- **Quête du comte Ebar** (`comte_ebar`) : l'affiche apparaît une fois Macao rentré (`mage_rentre`), aussi dans les parties où
  le mont Hakobe était déjà fini. Elle demande seulement une servante blonde ; c'est Lucy qui le traite de pervers obsédé quand on accepte
  (demande d'Emmanuel). Elle se fait avec Natsu, Lucy et Happy (`avec` dans `missions.json`). Le client est **Kaby Melon**. À Shirotsume :
  1. **Kaby Melon** : il ouvre la porte de son petit manoir, à l'est de la ville. Dans son salon, avec son épouse, il demande de **brûler un livre**,
     « Daybreak », gardé à la résidence Ebar, et la récompense passe de 200 000 à **2 millions** de joyaux (`recompenses` dans `missions.json`) ;
  2. **la tenue** (obligatoire seulement après Kaby Melon, demande d'Emmanuel) : la couturière vend une tenue de servante (800 J, moins que la bourse
     de départ). Lucy la porte partout, en promenade comme en combat (`lucy_servante_*.png`, `suivreTenues` dans `sprites.js`) ; la cabine sert à l'enlever ou à la remettre ;
  3. **la grille** (`sceneGrille.js`) : Lucy sonne seule. La grosse servante ouvre, le comte la trouve moche et montre ses quatre « jolies filles » ;
  4. **la petite colline** (`colline.js`), à l'est de la terrasse : entre les arbres, une fenêtre entrouverte de l'annexe mène à la bibliothèque ;
  5. **la bibliothèque** (`bibliothequeEbar.js`) : « des intrus ! », combat contre la grosse servante et les quatre autres. On fouille trois endroits, Lucy trouve
     Daybreak, le comte jaillit du plancher, dit que le livre est nul, et des servantes sortent d'un passage secret. Nouveau combat, puis tout le monde s'échappe par ce passage ;
  6. **le grand manoir** (`planResidence.js`, `decorResidence.js`) : dix pièces à explorer librement, des groupes de servantes, six coffres, une lacryma.
     La **clé d'or de la trappe** est dans le secrétaire de la chambre du comte ;
  7. **la cachette** sous la bibliothèque (`souterrainEbar.js`) : Natsu, Lucy et Happy affrontent les **frères Vanish** (niveau 5 conseillé), Lucy toujours plongée dans son livre ;
  8. les deux frères sont blessés : Natsu reste les finir (« partez devant »). En haut, **Lucy et Happy seuls contre le comte Ebar** ; à 70 % de ses PV il appelle Virgo, et Natsu arrive avec toute sa vie et toute sa magie ;
  9. **la clé d'or de Virgo** tombe de la ceinture du comte (objet clé). Ses statistiques d'esprit de Lucy restent à décider par Emmanuel ;
  10. **le vrai livre** (`sceneVraiLivre.js`) : Kaby Melon voulait des cendres, Lucy insiste, les lettres de « DAYBREAK » se rangent en « DEAR KABY » puis tout le texte
      sort des pages. Natsu refuse les 2 millions ; Maître Makarov ne donne que **2 500 joyaux**.
  L'étape de la mission reste `acceptee` ; l'avancée tient dans des drapeaux (`melon_rencontre`, `tenue_servante`, `lucy_en_servante`, puis ceux de
  `residence.json` › `drapeaux`), donc une partie où la quête était déjà acceptée continue là où elle en était, même si la tenue avait été achetée en premier.
  - **Frères Vanish** : ils tapent fort et jouent ensemble. Celui à la poêle **bloque toutes les attaques** jusqu'à ce que le Poing d'acier du dragon brise
    sa garde ; il la reprend après cinq de ses tours (« n'abusons quand même pas » : le sort coûte cher). Il est immunisé à l'étourdissement. L'autre saute souvent. La **furie** ne vient que quand l'un des deux tombe.
  - **Lecture** (idée d'Emmanuel) : de la fuite dans le manoir jusqu'à la victoire sur les frères Vanish, Lucy lit Daybreak et ne joue qu'**un tour sur deux**, dans tous
    les combats. Ses esprits, eux, jouent à chaque tour : c'est le moment de les appeler. Contre le comte, elle a fini le livre et joue normalement (`residence.json` › `lecture`).
  - **Comte Ebar** : tout en terre, donc la Lévitation de Happy sert. Il creuse des tunnels et ressort sous quelqu'un ; **Rebond de terre** : il se met en boule et
    touche 4 fois au hasard. **Virgo** reste 3 tours : grosse gifle, ou elle s'enterre.
  - Repères (simulation, `outils/jeu/equilibrage.mjs`) : frères Vanish sans objet environ 1 chance sur 2 au niveau 5, 8 sur 10 au niveau 6 (presque sûr avec deux éthers et deux potions) ; comte Ebar 1 sur 2 au niveau 5, presque 9 sur 10 au niveau 6.
  - **Images provisoires** : servantes, comte, frères Vanish et Virgo sont dessinés par un script, à remplacer par celles de ChatGPT (même nom, même découpage).
- **Objets clés** (demande d'Emmanuel : « c'est un peu RPG ») : une section à part dans l'onglet Objets, remplie par `content/fairy/objetsCles.json`
  (un objet = un drapeau de l'histoire ; rien de plus dans la sauvegarde). Tenue de servante, Daybreak, clé de la trappe, clé de Virgo.
- **Mont Hakobe** (`content/fairy/hakobe.json`, `decorHakobe.js`, `neige.js`, scène commune avec le bois dans `foret.js`) :
  au nord de Magnolia. **Blizzard** : tous les dégâts de feu −25 %, pour les deux camps (`meteo`, rappelé sous l'ordre des tours).
  Dans la **grotte**, le froid fait la même chose (`grotte.meteo`, demande d'Emmanuel), combats de l'histoire compris (`meteoDe`).
  **Sorts** (dont ceux de glace) : l'esprit de la cible n'en arrête jamais plus de la moitié (`ESPRIT_ARRETE_MAX`), sinon ils ne faisaient que 2 à Lucy. Souffle de givre ×1,2 et Boule de neige ×1,5 (demande d'Emmanuel). En échange,
  Balkan (150 PV) et ses deux mini-yétis (100 PV) sont moins endurants dans `colosse_2`, qui reste à peu près aussi dur qu'avant.
  Bêtes : mini-yéti (beaucoup de PV ; force 20 et magie 18 depuis qu'Emmanuel l'a trouvé trop doux, sauf les deux du combat de Lucy et Tauros, `mini_yeti_frele`), tigre à dents de sabre (très rapide, fragile, griffe et morsure), ours blanc
  (gros PV, vitesse normale, trois attaques). Combats ordinaires **au hasard** (règle d'Emmanuel, `groupes.betes` dans `hakobe.json`) :
  2 bêtes (15 %), 3 (65 %) ou 4 (20 %), l'ours, plus puissant, un peu plus rare (29 %, contre 36 % pour chacune des deux autres), dont toujours celle qu'on a touchée sur la carte ; chaque retour sur la carte retire
  tout au hasard. Les trois combats contre le colosse gardent leur composition. Images d'Emmanuel : les trois bêtes
  (`<id>_combat.png`, `<id>_exploration.png`) et les fonds de combat `fond_hakobe_neige` et `fond_hakobe_grotte`, dont le sol
  peint est repris sur le sol 3D (`tableauEtSol`). Décor en images aussi : `sol_neige`, `sapin_neige`, `sol_roche_grotte`,
  `stalagmite_glace`, `cristaux_glace` ; encore dessinés en code : `rocher_neige` et `paroi_grotte`. Une lacryma au pied (soin et point de retour), trois coffres.
  Partie 1 (faite) : du pied à la grotte, premier combat contre le colosse des neiges (niveau 3 conseillé), qui enlève Lucy :
  elle quitte l'équipe. Partie 2 (faite) : la suite de la montagne et la grotte, l'esprit taureau qui reste 3 tours sur le terrain,
  les deux derniers combats. Partie 3 (faite) : le mage aux flammes violettes, jouable au niveau 2, et le retour à la guilde.
  Le boss est **Balkan** (`balkan_combat.png` et `balkan_exploration.png` d'Emmanuel, cases de 128 : il est deux fois plus grand
  sur la carte aussi) ; ses identifiants restent `colosse_*`.
  Une image nommée d'après leur `id` ou leur `sprite` (`balkan_combat.png`…) remplace toujours le dessin en code.
- **Mont Hakobe, suite** : Balkan charge Lucy sur son épaule et s'enfuit par le **chemin de la corniche** (`enlevement.js`, `cheminCorniche.js`),
  qui mène aux **hauteurs** (`PLANS_HAKOBE` dans `decorHakobe.js`, encore le blizzard, Natsu et Happy seuls : tant que Lucy est prisonnière, groupes
  de 2 (60 %) ou 3 (40 %) ici et dans la grotte, puis les groupes de base partout, `groupeSansLucy`, demande d'Emmanuel), puis la **grotte** (entrée :
  `entreeGrotte.js` ; dedans : `decorGrotte.js`, sans blizzard mais avec le froid, une seule lacryma, à l'entrée : celle du fond a été retirée, demande d'Emmanuel).
  La **clé de Tauros** n'est plus dans un coffre (demande d'Emmanuel) : quand on retrouve Lucy, Balkan est avec elle, la clé tombe de ses poils et
  Lucy la ramasse (`cleTombee.js`, `grotte.sceneCle`). Les parties qui l'avaient prise dans l'ancien coffre la rendent jusqu'à cette scène ;
  celles qui l'ont déjà passée la gardent (`corrigerCleGrotte`). Lucy l'équipe elle-même si on a oublié de le faire (`garantirCle`) : on ne peut pas rester bloqué. Ensuite `colosse_2` (Lucy et l'esprit ; en cas de défaite,
  Natsu et Happy repartent sans elle de l'entrée de la grotte), Natsu brise le mur de glace sous nos yeux et Lucy les rejoint (`murBrise.js`, `grotte.sceneMur`), toute l'équipe soignée, puis `colosse_3`. Perdre le 3e combat ne fait pas refaire le 2e.
  Dans ce 3e combat seulement (demande d'Emmanuel), Balkan a deux attaques de plus : **Cri de guerre** (+15 % d'attaque physique
  pour lui et ses ours pendant 3 passages du sablier, jamais relancé tant qu'il l'a) et **Marteler** (3 coups, chacun sur un héros au hasard).
  **Furie** (demande d'Emmanuel : dur, « pas juste un sac à PV ») : sous 60 % de ses 640 PV (750 avant que le froid n'affaiblisse Natsu), il joue deux fois par tour ; sous la moitié, il prépare
  pendant un tour le **Poing de l'avalanche** (énorme sur un héros, un quart sur les autres : il faut se défendre). Il ne peut pas être sonné.
  **Attaques de terre** (demande d'Emmanuel : que la Lévitation de Happy serve) : **Séisme** (nouveau, toute l'équipe, 3e combat seulement),
  Bond de la falaise et Poing de l'avalanche. **Marteler** : une seule fois par tour, même en furie (`uneFoisParTour`). Le Souffle de givre reste de glace ; Poing de colosse et Marteler restent sans élément, pour que la
  Lévitation ne pare pas tout. **Aucun ennemi qui s'envole ou saute ne dit qui il vise** (demande d'Emmanuel : Bond de la falaise, Tapis écarlate, Vol plané) ; seules les attaques chargées, où il prend quelqu'un pour cible pendant un tour, le montrent (Enfer de la protubérance, Poing de l'avalanche) ; léviter et se défendre se cumulent (un quart des dégâts). Il est `tetu` : il
  continue ses attaques de terre sur un héros qui lévite. Le Bond est deux fois moins fréquent qu'avant (demande d'Emmanuel), dans les deux combats.
  Visé : infaisable ou presque au niveau 3, très dur au niveau 4 (66 % en jouant bien), difficile mais faisable au niveau 5 (environ 90 %).
- **Esprit en renfort** (`content/fairy/esprits.json`, effet `renfort` d'une action) : il se bat pendant `duree` de **ses** tours avec ses
  propres PV, puis repart ; il a l'attribut `invocateur`. À deux, il est toujours joué par le joueur
  de Lucy ; quand elle se bat seule (`colosse_2`), l'autre joueur regarde (demande d'Emmanuel).
- **Niveaux des esprits** (clés d'or, `src/progression/esprits.js`, demande d'Emmanuel) : chaque esprit a son niveau, jamais au-dessus de
  celui de Lucy. Il gagne la même XP que les héros à chaque combat gagné où il apparaît (même s'il est tombé), et il ne lui en faut que 75 %
  par niveau. Au plafond, sa barre se remplit et attend Lucy. Une clé trouvée en route donne un esprit au niveau de Lucy.
  **Un seul esprit de clé d'or à la fois** (demande d'Emmanuel) : tant que Tauros ou Cancer est là, Lucy ne peut appeler ni l'autre ni Aquarius.
  Si Lucy tombe, ses esprits disparaissent aussitôt, sauf si Horlogium la sauve du coup (demande d'Emmanuel).
  Dans l'horloge d'Horlogium, dès son apparition (même au milieu de Marteler), aucun ennemi ne peut plus viser ni toucher celui qu'elle abrite ;
  une attaque déjà lancée sur lui se perd.
  **Trois tours d'attente** (demande d'Emmanuel, `TOURS_REPOS`) : reparti, tombé ou passé en coup de vent (Aquarius), un esprit de clé d'or ne revient
  qu'après trois tours de Lucy sans lui ; ses autres clés d'or restent libres, et les clés d'argent n'ont aucune attente. Un esprit venu se battre se tient **derrière Lucy**, pour ne pas la cacher.
  **Prix fixe** (demande d'Emmanuel) : un esprit qui gagne des niveaux devient plus fort sans coûter plus. Tauros 58 PM, Aquarius 50 (à revoir quand elle
  restera se battre : elle doit devenir une « machine de guerre »).
  À garder : au niveau 3, Lucy doit pouvoir appeler l'esprit taureau deux fois, sinon `colosse_2` devient impossible sans objets.
  Mêmes statistiques de base que Lucy (sans son équipement), sauf Aquarius (magie +4, puis +1 par niveau) et l'esprit taureau
  (force +18, puis +3 par niveau ; PV +20, puis +4 ; défense +3 ; vitesse -2). Les clés d'argent n'ont pas de niveau : leurs effets et leur coût sont fixes.
  **Meuh love** (taureau, niveau 4, 32 PM **pris à Tauros**, rien à Lucy : elle ne paie que l'invocation (demande d'Emmanuel), effet `garde`) : il encaisse toutes les attaques qui visent un personnage féminin de l'équipe
  (Lucy, Reby ; `genre: "feminin"` dans `heros.json`, à mettre sur chaque nouvelle héroïne), jusqu'à son prochain tour ; impossible à
  son dernier tour. **Tous les 10 niveaux de l'invocatrice**, un esprit venu se battre (Tauros, Cancer) reste 1 tour de plus : 4 tours au
  niveau 10 (`dureeRenfort`). C'est déjà codé, mais sans effet tant que le niveau maximum est 8. Plus tard, Aquarius pourra rester en combat : lui donner des `actions` et un effet `renfort`.
- **Kross, Lyra et Cancer** : trois clés vendues une fois la mission du mont Hakobe accomplie, à l'armurier de Magnolia et chez la vendeuse
  de clés de Hargeon (`arrivage` d'un marchand : `{ mission, articles, accueil }`). Prix : 2 200, 4 000 et 10 000 joyaux.
  - **Kross** (argent, 6 PM, effet `analyse`) : révèle un ennemi jusqu'à la fin du combat.
  - **Lyra** (argent, 28 PM, effet `hasard`) : une musique au hasard pour toute l'équipe. Attaque et magie +15 % (28 %), défense et esprit
    +50 % (28 %), soin de 0,8 × la magie de Lucy (32 %), esquive +15 points (12 %). Les bonus durent 3 passages du sablier. Pas de musique de chance.
  - **Cancer** (or, 65 PM, effet `renfort`, 3 tours) : statistiques de Lucy, avec force +5 (puis +1 par niveau) et vitesse +4.
    Soin de renaissance capillaire : 80 % des PV et 50 % des PM d'un allié, pour tous ses PM (jauge pleine exigée). À garder : l'invoquer coûte plus que la moitié des
    PM de Lucy, sinon il lui rendrait plus de magie qu'il n'en coûte.
  Leurs planches ont été accordées à celles des héros (cases de 64, 24 couleurs, contour sombre, tête agrandie).
- **Combat au clavier** : flèches ou ZQSD pour choisir, Espace ou Entrée pour valider, Échap (ou gauche) pour revenir, 1 à 9 en
  raccourci. Souris et clavier partagent le même curseur (`curseur.js`) : une seule entrée en surbrillance. La souris et le doigt suffisent toujours.
- **PV des ennemis cachés** : on ne voit que leur barre de vie. Toucher un ennemi (ou son nom) ouvre son panneau (`panneauEnnemi.js`) ; PV, PM,
  faiblesses et résistances n'y sont écrits que s'il a été analysé par Kross.
- **Macao, le mage retrouvé** (`heros.json`, identifiant `mauvefeu` gardé pour les sauvegardes) : c'est lui, sous un mauvais sort,
  qui était Balkan. Après le 3e combat, Balkan devient blanc et disparaît, Macao apparaît à genoux (`metamorphose` dans `index.js`) et
  rejoint tout de suite l'équipe au niveau 2. On redescend à pied avec lui. La quête se termine devant la porte de la guilde (demande
  d'Emmanuel) : Roméo y attend, on lui parle, son père le serre dans ses bras (`retrouvailles` dans `index.js`, places dans `devantGuilde`
  de `hakobe.json`), Mirajane paie, et le drapeau `mage_rentre` est posé.
  **Macao quitte alors l'équipe** (demande d'Emmanuel : on ne peut plus le jouer pour le moment) : action `departMage`, drapeau `mage_parti`,
  aussi au chargement des parties où la quête était déjà finie. Il garde son niveau, sa magie et sa cigarette ; l'équipement prêté revient
  dans le sac. On le retrouve à la guilde à côté de Roméo. Pour le faire revenir un jour : `rejoindreEquipe('mauvefeu')`. Une partie arrêtée juste après le 3e combat, sans Macao
  dans l'équipe, reprend au récit de la grotte (`allerAuberge`). Coup de poing et Flammes violettes,
  Filet violet au niveau 3 (lenteur sur tous les ennemis), Pluie violette au niveau 5 : 5 petits coups au hasard (`coups` et `part` d'un
  effet de dégâts), environ 1,7 fois les Flammes en tout. Ses images (Emmanuel) : `macao_combat.png` et `macao_exploration.png`.
- **Appartement de Lucy** (`content/fairy/ville.json` › `appartement`, `appartementLucy.js`, `sceneAppartement` dans `index.js`) : après
  les retrouvailles de Macao et Roméo, un fondu mène chez Lucy, qui vient d'emménager dans la maison rose de la place de la fontaine.
  Scène avec Natsu, Lucy et Happy seulement (drapeau `appartement_lucy`) : Macao est resté avec son fils. Il y fait
  grand jour (demande d'Emmanuel) : six fenêtres, taches de soleil, parquet clair, option `jour` de `piece()`. Tout y est en relief (`relief.js`), avec
  des ombres portées. Une porte à gauche mène à la salle de bain (`salleDeBain.js`, meubles remontés en volume avec la planche `meubles_salle_de_bain`). Meubles dessinés par Emmanuel : `canape_rose`,
  `carton_ferme`, `carton_ouvert`, `fenetre_cathedrale` (une seule, au-dessus du bureau), `fenetre_toits` (la même sans la cathédrale, partout ailleurs), `buffet`, `bureau`.
  Ensuite on y entre librement (`mage_rentre`). Partie où la quête était déjà finie : Lucy l'annonce une fois en ville
  (`appartement_annonce`), l'étoile de la mini-carte montre Magnolia, et la scène se joue en entrant.
- **Mages de la guilde** : Erza et Wendy sont retirées pour l'instant (`"absent": true` dans `guilde.json`) ; Loki, Jet et Droy sont arrivés.
  Elfman et Loki ont leurs feuilles d'exploration et de combat, mais ne sont pas encore jouables (statistiques à décider).
  Les répliques changent avec l'histoire (`dialogueSi`).
  Ils se promènent dans la salle selon leur caractère (`flane` dans `guilde.json`, règles dans `src/engine/flanerie.js`) : Loki reste
  près d'une femme (`genre: "f"`), Grey cherche les coins vides, Droy ne quitte pas Jet, Elfman va partout, Cana tourne autour de son
  tonneau. Mirajane, Makarov et Roméo restent à leur place. À deux, c'est l'hôte qui les fait bouger.
- **Carte du royaume** façon JRPG : en sortant de la ville, on marche « en grand » entre maquettes de villes,
  forêts et montagnes (`content/fairy/monde.json`, coordonnées de la carte de référence). Pour l'instant :
  Magnolia, Shirotsume au nord-ouest, Hargeon au sud et le bois de Magnolia à l'est (ces deux-là ouverts une fois leur mission
  acceptée), et un portail vers le hub.
  Les dessins (`carte_*.png`) sont ceux d'Emmanuel. Le terrain a un vrai relief : collines, plages, rivières que l'on
  traverse à gué (`reliefCarte.js`), arbres, montagnes et villes en volume avec leur ombre, mer animée (`decorCarte.js`).
  Magnolia et Hargeon y sont posées bâtiment par bâtiment (`content/fairy/villesCarte.json`) ; on y entre en touchant leur place pavée.
  **Mini-carte** en bas à droite (clic ou touche C pour l'agrandir) : villes en rouge, bois en vert, montagnes en gris-bleu,
  étoile sur l'objectif. Tout lieu de `monde.json` (`lieux`) y apparaît ; l'étoile suit la liste `objectifs`
  du même fichier (le premier dont les conditions `si` sont remplies, voir `src/worlds/fairy/objectifs.js`).
- **Shirotsume** (`content/fairy/shirotsume.json`, `planShirotsume.js`, `decorShirotsume.js`, `manoir.js`, scène `shirotsume.js`) :
  petite ville du sud, à l'ouest du mont Hakobe (le chemin part de celui de la montagne), ouverte à tous. Une place à fontaine,
  une vigne, un jardin, et le **manoir du comte Ebar** en haut du grand escalier (à son flanc est, une petite colline boisée) : la caméra lève les yeux à mesure qu'on monte
  (option `vue` de `exploration.js`). À l'est, une rue mène au **petit manoir de Kaby Melon** (`construirePetitManoir`, salon dans `salonMelon.js`), en face d'un verger. Une **auberge** où l'on
  mange et dort (100 J, point de sauvegarde) et un **magasin de vêtements** (la tenue de la quête du comte, et le Foulard douillet de Happy)
  (`interieursShirotsume.js`). Chaque maison a son image (`facade_sud_ocre`, `facade_auberge`, `facade_manoir`…) sur le découpage d'une façade de Magnolia
  ou de Hargeon (`declarerFacade`) : une image de remplacement doit garder la place des portes et des fenêtres. Seule la maison
  de Kaby Melon attend encore la sienne (`facade_melon`, repeinte par `repeindre.js`).
  Les pierres sculptées du manoir (`manoir_*.png`) et les enseignes des commerces de toutes les villes (`enseigne_nom_*.png`) sont
  dessinées en pixel art par `outils/dessiner_manoir.py` et `outils/dessiner_enseignes.py`.
- **Ajouter un lieu à la carte** : le noter dans `recents` de `monde.json` ; les arbres et montagnes déjà semés ne bougent pas.
- **Hargeon, 1re mission de l'histoire** (`content/fairy/hargeon.json`, scènes dans `src/worlds/fairy/hargeon.js`) :
  sur la place, Lucy et des admiratrices autour du faux Salamandre (ses flammes violettes, puis tout le monde
  disparaît dans les flammes, sauf Lucy) ; Lucy invite Natsu et Happy au Goéland Doré (le port est fermé :
  « Lucy nous attend ») ; le repas, à l'intérieur (« Plus tard… », les piles d'assiettes vides, Lucy s'en va) ;
  la nuit tombe, Natsu et Happy s'endorment à table dans la taverne ; une vieille dame affolée entre les réveiller
  et raconte l'enlèvement ; la nuit, on ne peut plus quitter la ville (« quelque chose de louche se trame ») ;
  le port, de nuit (faux mages visibles, 5 coffres, combats sur les quais de nuit) ;
  le bateau : on entre dans la cale (une **lacryma** soigne l'équipe et sert de **point de sauvegarde** :
  après une défaite, on revient là ; on peut ressortir sur le port), en avançant on arrive face à Bora et Lucy,
  la scène, puis « Qui joue qui ? » et la phase 1 (Happy et Lucy contre Bora ; Natsu, malade, reste accroupi
  dans la cale et ne combat pas) ; une **cinématique**
  (`scenes.naufrage`, `naufrage.js`, moteur `src/engine/cinematique.js`) : sur le pont intact, Bora à genoux, Lucy lance sa
  clé, Aquarius apparaît, puis, vu du quai, son raz-de-marée brise le navire ; on continue sur le ponton, l'épave au fond ; Bora s'enfuit ;
  Natsu se remet et **Lucy fait équipe** (l'expérience se partage en trois) ; les ruines du port, la nuit :
  des groupes de 2 à 4 faux mages (3 le plus souvent, puis 4, puis 2) et Bora qui rôde (phase 2) ;
  la fin : Natsu révèle qu'il est de Fairy Tail et invite Lucy. Il fait encore nuit, mais on peut quitter
  Hargeon ; au retour, il fait jour et il n'y a plus de faux mages. Pour continuer, il faut parler à
  **Maître Makarov** à la guilde : la mission est rendue (récompense) et Lucy entre dans la guilde.
  L'avancée est dans `partie.histoire` (sauvegardée).
- **Jeu à 2 : qui joue qui ?** L'hôte est le Joueur 1, l'invité le Joueur 2. Un seul panneau, le même partout et chez les
  deux joueurs (`src/engine/panneauJoueurs.js`) : au salon, dans le menu (ou en cliquant sur « À 2 » en haut à droite) et
  avant chaque combat de l'histoire. Une ligne par personnage, deux boutons : « Joueur 1 », « Joueur 2 ». Un clic est
  appliqué tout de suite et **ne change que ce personnage** : jamais d'échange automatique (demande d'Emmanuel). Un joueur
  peut tout prendre ; l'autre regarde alors les combats. Les boutons marchent pour les deux joueurs, et le choix est sauvegardé.
  L'hôte lance le combat (quel que soit le joueur qui a parlé au bateau ou à Bora).
  Lucy arrive au niveau 1. Les deux navigateurs jouent le même combat : toute donnée qui change avant un
  combat doit être modifiée avant le changement de lieu (sinon ils se désynchronisent et le jeu se bloque).
  En solo, on dirige tout le monde.
- **Se retrouver à 2** : la partie est sauvegardée chez l'hôte. L'ami en garde une copie dans sa liste, avec « Rejoindre » :
  le lien ne sert que la première fois. L'ordre d'arrivée ne compte pas, et toute coupure se répare seule (`src/engine/reseau.js`).
  Une partie ouverte dans une 2e page s'arrête dans la première. Celui qui revient pendant un combat attend la fin
  (l'hôte joue pour lui), puis rejoint le lieu suivant. Deux versions différentes du jeu : on demande de recharger.
- **Attribution, les détails** (`src/progression/roles.js`) : les personnages qu'un joueur a pris le suivent
  en promenade, derrière celui qu'il dirige (2e clic sur un personnage à soi : on le dirige). Donné à l'autre pendant la promenade, un personnage
  **court le rejoindre** en contournant les obstacles (`src/engine/rejoindre.js`), aussi loin soit-il (demande d'Emmanuel). Changer ne téléporte personne : on
  prend la main là où se tient le personnage. Chaque joueur fait marcher les siens et envoie leurs positions. Un nouveau venu va à celui qui en a le moins ; celui dont le seul héros quitte l'équipe en retrouve un ; un héros
  absent retrouve son joueur en revenant ; un esprit invoqué suit son invocateur. Seul, l'onglet « Attribuer personnages » choisit le meneur.
  Tout ce qu'un joueur fait se voit chez l'autre : dialogues de l'histoire, dialogues des PNJ (en haut de l'écran
  de l'autre, sans l'arrêter), écran noir de l'auberge, coffres, achats, habitants et pigeons. Une nouveauté visible
  passe par `raconterPartage`, `fonduPartage`, `effetPartage`, ou `userData.partage` pour un objet animé du décor.
- **Pas de boîte « Narration »** : ce qui se passe se voit (effets, fondus au noir avec un court texte).
  Les scènes de `hargeon.json` mêlent répliques `{ qui, texte }`, fondus `{ fondu }` et effets `{ effet }`.
- **Hargeon, en ville** : après la scène de la place, des passants se baladent (comme à Magnolia) ;
  le Goéland Doré devient une taverne ; le magasin de magie « Magie & Esprits » a deux vendeurs
  (pins ; clés : Horlogium) ; le marchand du port ne vend que des objets.
- **Autour des villes** (choix d'Emmanuel, décembre 2026) : la ville continue tout autour, sur trois **terrasses** de pierre à Magnolia (murs de soutènement,
  escaliers fermés par des portails, maisons, rues pavées) et derrière des **canaux** à Hargeon (barques, quais, maisons d'en face). Le joueur est arrêté par ces
  murs, portails et balustrades. **Prévu** : ouvrir les terrasses de Magnolia à l'exploration ; leur plan et la marche à suivre sont dans `planTerrasses.js`.
- **Sauvegardes** : `partie.histoire.version_hargeon` ; une sauvegarde plus ancienne arrêtée entre la place et
  le port reprend juste avant la scène de la place.
- **Phase 2 contre Bora** : il est accompagné de deux faux mages tirés au hasard.
- **Lucy** : grosse magie et gros esprit, le plus de PM de l'équipe, peu de PV (un peu plus que Happy),
  faible force et défense, lente.

## Style graphique : HD-2D

Façon Octopath Traveler : personnages en sprites pixel art dans des décors 3D, éclairage,
flou de profondeur, particules. On commence par les **scènes de combat** (caméra fixe, le meilleur
rendu pour le moins d'effort), puis l'exploration.

**Les sprites sont faits par ChatGPT**, le jeu par Claude. Une fiche technique (`docs/SPRITES.md`,
à écrire) fixe le format : taille, 4 directions, nombre d'images par animation, fond transparent.

**Décors : images posées sur de vrais volumes.** Ce qui a de l'épaisseur (caisses, tonneaux, murs,
toits, pontons, comptoirs, panneaux) est en volume 3D habillé du pixel art de ChatGPT, avec du relief
(la texture sert aussi de carte de relief) ; les objets fins ou découpés (filets, bouées, cordages,
arbres, étals, stands) restent des images debout, posées sur une ombre au sol. Les façades d'un seul
niveau (port de Hargeon) sont recomposées à l'échelle : porte à taille humaine, fenêtres aux étages.
La liste de ce qui reste dessiné en code est dans `docs/SPRITES.md` (section 9).

## Multijoueur

- **Hub** : toujours ouvert, sans leader. Chacun voit les autres se promener et la liste
  des parties en cours (« Partie Fairy Tail de Léa, 2 joueurs — rejoindre »).
- **Dans un monde** : on rejoint une partie en cours ou on en crée une (on en devient le leader).
  Tout le monde peut inviter tout le monde.
- Le navigateur du leader fait tourner la partie. **S'il part, un autre joueur prend le relais.**
  Sauvegarde automatique toutes les quelques secondes ; si plus personne n'est là, la partie
  s'arrête mais tout est sauvegardé.
- On joue en petit comité, entre amis : pas d'anti-triche poussé.
- **Fait (décembre 2026) : le jeu à 2 par lien**, dans le monde Fairy Tail. En entrant dans le monde,
  on choisit sa partie : reprendre une sauvegarde, nouvelle partie solo ou nouvelle partie à 2.
  Chaque partie a sa propre sauvegarde (on peut avoir une partie avec son frère, une autre avec sa copine…).
  À 2, l'hôte reçoit un lien ; l'ami l'ouvre et arrive dans le salon, où chacun choisit son personnage
  (Natsu ou Happy). Ensuite chacun dirige le sien ; les changements de lieu passent par l'hôte
  (si l'un entre dans la guilde, les deux y vont). En combat, les deux navigateurs jouent le même combat
  (même graine de hasard) et ne s'envoient que les choix de leurs héros. Si l'ami se déconnecte,
  l'hôte joue à sa place. La sauvegarde reste chez l'hôte (dans son navigateur, en attendant Supabase).
  En solo, rien ne change : Happy suit Natsu.

## Comptes et sauvegardes

- Connexion par compte (inscriptions fermées : seuls les invités d'Emmanuel).
- En arrivant : on se connecte, on voit **la liste de ses personnages**, on en crée ou on en choisit un.
- **Profil** commun à tous les mondes (apparence, succès, éventuellement une monnaie commune)
  + **une sauvegarde par monde**. Les mondes de groupe (îles) ont une sauvegarde de groupe,
  que n'importe quel membre peut rouvrir.

## Services (tous gratuits)

| Besoin | Service | Limites à surveiller |
|---|---|---|
| Hébergement du jeu | GitHub Pages (dépôt public) | — |
| Comptes, sauvegardes, liste des parties | Supabase, plan gratuit | 500 Mo de base, 5 Go de trafic/mois, pause après 7 jours sans activité, pas de sauvegarde automatique |
| Jeu en direct entre joueurs | WebRTC de navigateur à navigateur avec **PeerJS** (licence MIT) et son serveur de mise en relation gratuit `0.peerjs.com` | service gratuit sans garantie ; certains réseaux (4G, entreprise) bloquent le direct : il faudrait alors un relais TURN |
| Sauvegarde de la base + maintien actif | tâche GitHub Actions hebdomadaire | gratuit sur dépôt public |
| Tests, compilation et déploiement | GitHub Actions (`.github/workflows/deploiement.yml`) | gratuit sur dépôt public |

Bibliothèques (toutes libres et gratuites, licence MIT) : **Three.js** (rendu 3D), **Vite** (développement
et compilation), **Vitest** (tests), **PeerJS** (jeu à 2).

## Droits

Projet de fan, non commercial. Tout le contenu des univers sous licence est isolé dans `content/`
et `assets/` pour pouvoir le remplacer par un univers original si le jeu doit un jour sortir
officiellement (l'App Store, par exemple, refuserait un jeu Fairy Tail sans licence).

## Étapes

1. ✅ **Base** (en cours de relecture) : projet Vite + Three.js, déploiement GitHub Pages, hub simple, et un **premier combat
   au tour par tour en HD-2D** (ordre selon la vitesse, 3–4 magies, formes simples à la place des sprites).
   Plus la fiche des sprites pour ChatGPT.
2. **Comptes et sauvegardes** (Supabase) + la tâche GitHub de sauvegarde hebdomadaire.
3. **Monde Fairy Tail** : création de personnage, ville de la guilde, une zone, missions, progression.
   - ✅ La guilde : grande salle (bar, tables, scène, balcon de l'étage réservé au rang S, escalier barré),
     mages à qui parler, mur de quêtes dont les missions lancent un combat et rapportent des joyaux
     (non sauvegardés tant que l'étape 2 n'est pas faite).
   - ✅ La ville de la guilde (« Magnolia », design original) : Grand-Rue, place de la fontaine, marché,
     chapelle, canal et ponts, gare (départ des futures missions lointaines), parc, porte vers le hub.
     Habitants originaux dessinés en code à partir d'une « apparence » (voir `content/fairy/ville.json`
     et `src/engine/habitants.js`), pour ne pas réutiliser les mages de l'univers comme passants.
   - ✅ Premiers vrais sprites de ChatGPT (Natsu, Grey, Lucy, Mirajane, Makarov, Cana, Elfman, Loki, Jet, Droy), en exploration et en combat.
   - ✅ **Magnolia en images** (ChatGPT, dans `assets/textures/fairy/`) : sols pavés et herbe, eau du canal,
     toits (ardoises, tuiles), façades (maisons, guilde, gare, cathédrale), muret des quais, étals du marché,
     fontaine, arbres (cerisier, saule, grand arbre) et buissons. Les objets en image sont des panneaux face
     à la caméra (`panneau()` dans `decorVille.js`) : les arbres se balancent, l'eau de la fontaine ondule et
     éclabousse, les horloges de la gare et de la cathédrale donnent l'heure. La cathédrale regarde désormais
     la place (parvis au sud) ; la gare, la porte, le kiosque et les maisons au sud d'une rue s'effacent quand
     on passe derrière (ils cacheraient toute la rue), les autres bâtiments gardent les silhouettes.
     Pigeons animés (planche `pigeon.png`, 4 × 4 cases de 64 px) : ils picorent, se promènent, regardent
     autour d'eux et s'envolent quand on approche (place, parc, parvis de la guilde).
     Sans les images, le décor garde ses volumes dessinés en code.
   - ✅ Ordre des tours avec la tête des personnages (découpée dans la 1re image de leur feuille de combat,
     `src/engine/portraits.js`) ; les ennemis du même nom gardent leur lettre (A, B…) en pastille.
   - ✅ Hargeon au style de Magnolia : pavés, herbe et mer en images, façades (en attendant les façades bleues
     du port `facade_port_a/b`, celles de Magnolia légèrement bleuies), toits d'ardoise sur les entrepôts,
     étal en image, arbres et buissons qui se balancent, pigeons sur la place.
   - ✅ Sprites de combat de ChatGPT : bandit, faux mage (une feuille rouge, recolorée par élément via
     `"sprite": "faux_mage"` + `"teinte"`), Bora (combat et exploration), esprits Aquarius (grande, 128 px)
     et Plue (apparaît devant Lucy, `"position": "devant"`, danse puis disparaît en étincelles : ligne « ko »).
     Les feuilles d'esprit sont chargées sous `esprit:<id>` d'après les `invocation.id` des actions.
   - ✅ Fonds de combat peints (`fond_port_nuit`, `fond_clairiere`) posés juste derrière le sol 3D ;
     façades bleues du port (`facade_port_a/b`), objets du port en images (caisses, tonneaux, coffres
     fermés/ouverts, lampadaires, bittes, cordages, filets, casiers, ancre, bouée…), barques en images.
   - ✅ Barres de vie et de mana en images (`assets/interface/jauges.png`) : cadre doré, cœur et goutte,
     trace claire qui montre les dégâts reçus, reflet qui passe sur les jauges.
   - ✅ Écran de victoire (`src/engine/finCombat.js`) : une carte par héros (tête, niveau, PV, PM, statistiques, barre
     d'XP qui se remplit), la bourse qui augmente, puis une annonce par niveau gagné avec tout ce qu'il débloque.
     Cadres tirés de `assets/interface/interface_victoire.png` (`src/engine/habillageInterface.js`).
     Sur l'écran de victoire, ces cadres sont lissés, sans escaliers (`outils/lisser_interface.py`), et les portraits montrent le buste.
   - ✅ Interface de combat dans le même style (choix d'Emmanuel) : commandes (petites, pour voir les ennemis) et équipe sur
     parchemin avec portraits, ordre des tours sur fond de nuit. À 4 : deux par deux ; jusqu'à 3 : l'un sous l'autre.
   - ✅ Menu, boutique, écrans de partie et grande carte dans le même style : parchemin, bordures dorées, gemmes bleues.
   - ✅ Niveaux, stats, objets, boutique, auberge, menu ; kits de Natsu et Happy ; carte du royaume et entrée de Hargeon.
   - ✅ **Jouer à 2** par lien (choix des personnages, une sauvegarde par partie).
   - ✅ Esquive, résistances par élément, combats aléatoires sur la carte, flammes du Poing de feu.
   - Plus tard : une jauge
     de lien entre deux héros qui débloque une attaque spéciale (idée d'Emmanuel, pas pour l'instant).
4. **Multijoueur** : hub partagé, parties à plusieurs, relais du leader.
5. **Mode histoire** : premier chapitre, jouable en coop.
6. Mini-jeux, duels, nouvelles magies et zones, puis les mondes Île et One Piece.
7. Plus tard : version téléphone (commandes tactiles), éventuellement une appli.
