# armurerie

Gestionnaire web des personnages **WoW Forever**, alimenté par l'armurerie officielle
(`worldofwarcraft.blizzard.com/<langue>/forever/<région>/armory/character/<prénom>-<nom>`).

## Lancer

    npm start            # ou : node server.js

puis ouvrir http://localhost:3000 (redirige vers la dernière instance visitée, `/labase` par défaut). Aucune dépendance (Node ≥ 18).

Variables d'environnement facultatives :

| Variable          | Défaut  | Rôle                                      |
|-------------------|---------|-------------------------------------------|
| `PORT`            | `3000`  | port HTTP                                 |
| `HOST`            | `0.0.0.0` | adresse d'écoute                        |
| `REFRESH_MINUTES` | `15`    | intervalle de réactualisation automatique |
| `LOCALE`          | `fr-fr` | langue des noms (classes, objets…)        |

## Instances

Quatre listes de personnages indépendantes, chacune à son adresse : `/labase`, `/reroll`, `/jcjh2` et `/jcjally`
(sélecteur en haut de la page). Elles sont déclarées dans `INSTANCES` (`server.js`), dont l'ordre est celui du sélecteur.

- `labase` garde `data/characters.json`. Les autres ont chacune leur fichier, créé au premier personnage ajouté :
  `data/characters-reroll.json`, `data/characters-jcjh2.json` et `data/characters-jcjally.json`.
- Instance renommée (`RENOMMEES`) : `pvp` est devenue `jcjh2`. L'ancienne adresse, le cookie et `?instance=pvp` mènent à
  la nouvelle ; au démarrage, sa liste (`characters-pvp.json`), ses objets suivis à l'hôtel des ventes, ses tournois
  et leurs événements du journal passent sous le nouveau nom. L'instance `mana&mascara` a été retirée : son fichier
  `data/characters-mana-mascara.json` reste sur le disque, inutilisé.
- L'API prend l'instance en paramètre (`/api/characters?instance=jcjally`). Sans paramètre,
  elle prend la dernière instance ouverte (cookie `instance`), sinon `labase`. C'est ainsi que le simulateur
  et le comparateur montrent les personnages de l'instance d'où l'on vient.
- Le cache des fiches (`data/cache.json`) est commun. Un personnage présent dans plusieurs listes n'est lu
  qu'une fois. Retiré d'une liste, il garde sa fiche tant qu'une autre le suit.

## In Memoria, une armurerie à part

`/in-memoria` est une autre armurerie sur le même serveur (`a-part.js`) : son nom, sa liste
(`data/characters-in-memoria.json`), ses objets suivis à l'hôtel des ventes, et un menu de sept pages :
Personnages, JcE, Partir en donjon, Partir en raid, Comparateur d'objets, Classements, Hôtel des ventes. Aucun lien ne va du
site à elle, ni l'inverse.

- **Liste** (`guilde.js`) : les membres de la guilde In Memøria, lus une fois par jour sur
  [sa page d'Armory WoW Forever](https://armorywowforever.com/fr/g/forever/eu/normal/in-mem%C3%B8ria), puis la fiche de chacun
  dans l'armurerie de Blizzard (environ 360 lectures, trois à la fois : trois à quatre minutes). Les nouveaux membres
  entrent, ceux qui ont quitté la guilde partent. Page illisible : la liste reste, nouvel essai trois heures après. Moins de
  membres lus qu'annoncés : les nouveaux entrent, personne ne part. Un membre que Blizzard ne connaît pas encore garde le
  niveau, la race et la classe de la page de la guilde.
- **À la main** : un personnage ajouté reste, même hors de la guilde ; un membre retiré ne revient pas à la lecture suivante,
  sauf si on l'ajoute. « Tout réactualiser » relit la guilde et toutes les fiches, sauf ce qui a été lu depuis moins de dix
  minutes. Date de lecture, erreur et retraits : `data/guilde-in-memoria.json`.
- **Source** : le `robots.txt` d'Armory WoW Forever ouvre ses pages et ferme son `/api/`. S'en tenir à la page, une fois par
  jour, avec un client qui dit ce qu'il est ; le lien vers elle reste au-dessus de la liste.
- **Cartes** : pliées, une centaine de cartes entières étant trop lourde pour un téléphone. `GET /in-memoria/api/characters` ne
  donne que de quoi les remplir (`entreeLegere`, 40 Ko au lieu de 3 Mo) ; la fiche entière vient à l'ouverture d'une carte
  (`GET …/api/characters/<région>/<prénom-nom>`).
- **Présences** : les créneaux de jeu du site (voir plus bas), pour les seuls personnages au-dessus du niveau 40 (`presences`
  dans `A_PART`), avec leurs relevés à part (`data/creneaux-in-memoria.json`). Blizzard ne donne que la dernière mise à jour
  d'une fiche : celles-là sont relues toutes les heures (une requête chacune tant que rien n'a changé), les autres une fois par
  jour. Au-delà de douze personnages, chaque teinte de la grille couvre plusieurs nombres.
- **Bateaux** : les traversées du site. Sur ordinateur, présences et bateaux sont en haut de la dernière colonne, et les cartes
  continuent dessous ; sur téléphone, ils suivent la liste, avec un lien au-dessus d'elle.
- **J'ai besoin d'un craft** (bouton au-dessus de la liste : `public/craft.js`, `artisans.js`) : on donne un objet ou un
  enchantement, par son nom ou son lien Wowhead (dont seul le numéro sert : le site n'est pas lu), ou bien un métier, un
  niveau et une spécialisation. `GET …/api/craft?quoi=…` ou `?metier=&niveau=&specialite=` répond par les membres qui peuvent
  le faire, ceux vus depuis moins d'une semaine d'abord, et un clic mène à leur fiche.
  - L'armurerie ne donne ni les recettes connues ni les spécialisations. Une spécialisation se note sur la fiche ; tant
    qu'elle manque, le membre est proposé « à lui demander ». Une autre spécialisation notée l'écarte.
  - Un objet lié quand ramassé ne se fabrique que pour soi : la réponse le dit, avec le niveau qu'il faut, sans liste.
  - Les recettes (`a-part/recettes.json`) viennent des tables du jeu (wago.tools) :
    `node outils/recettes.js <dossier de cache>`, à relancer quand le jeu change de version (`VERSION` dans
    `outils/dressing/jeu.js`). Le niveau est celui du plan. Une recette sans plan, apprise chez un maître, n'a dans ces tables
    que le niveau où elle devient jaune : on affiche « 220 au plus », et un membre jusqu'à 30 points dessous reste à vérifier.
- **JcE** (`/jce`) : la page BiS du site, sans ses listes JcJ, avec les personnages de la guilde à côté
  (`simulateur/js/bis-guilde.js`). Chacun a la part de son pré-BiS et de son BiS qu'il porte déjà ; en choisir un met son
  équipement devant les deux, avec le gain de chaque objet et ce qu'il faut prendre d'abord. Les raids et Onyxia se comparent
  au niveau 60.
- **Partir en donjon, Partir en raid** (`/donjon`, `/raid` : `a-part/partir.html`, `public/partir.js`) : 35 donjons et 3 raids
  (`public/lieux.js`). On compose un groupe à la main ou on en demande un, et on le voit debout devant la peinture du lieu
  (`public/partir-scene.js`), avec les images de l'armurerie de Blizzard, à leur vraie taille. `public/groupe.js` en tire les
  forces et les faiblesses : rôles, niveaux, ce que le lieu demande et qui sait le faire (niveau et talents compris),
  améliorations, équipement. Dessous : les personnages, leurs pièces à remplacer, le butin utile à chacun, et pour un raid ses
  boss un par un. L'adresse contient le groupe : la copier suffit à le partager.
- **Leurs données** (`roster.js`) : `GET …/api/groupe` donne tous les membres en bref,
  `GET …/api/groupe/<lieu>?membres=<clé>:<spé>,…` les pièces et le butin de ceux d'un groupe. Un calcul par fiche lue, gardé
  jusqu'à la lecture suivante. `provenances.js` dit de quel boss ou de quelle quête vient un objet, en français. Les peintures
  (`public/lieux/`, 2,7 Mo) sont les écrans de chargement du jeu, refaits par `node outils/lieux.js`.
- **Séparation** : elle n'est ni dans le sélecteur, ni au tournoi, ni dans le cookie `instance`, et l'API du site ne la
  connaît pas (`?instance=in-memoria` répond 404). La sienne est sous `/in-memoria/api/`, sans tournoi, avec
  son propre journal (`data/journal-in-memoria.json`). Seule la lecture des sources est commune : un personnage des deux
  armureries n'est lu qu'une fois, au rythme du site.
- **Accès** : qui a l'adresse peut la voir et la modifier (ajouter, retirer, relire, suivre un objet), sans mot de passe.
- **Son propre domaine** : tout domaine qui commence par `in-memoria.` et mène au même port ne montre qu'elle, à la racine
  (`in-memoria.exemple.fr/classements`), sans autre réglage. En local : http://in-memoria.localhost:3000.
- **Pages** : celles du site, servies à son nom (`habiller`). Dans `public/index.html` et `public/simulateur/bis.html`, ce qui
  est entre `<!-- site -->` et `<!-- /site -->` n'est que pour le site, `<!-- à part … -->` que pour elle. `nav.js` pose
  `window.APart`, d'où les scripts tirent son nom et la racine de ses adresses. L'hôtel des ventes et les groupes ont leur
  page dans `a-part/`.
- Une autre armurerie à part s'ajoute dans `A_PART`. Sans `guilde`, sa liste se remplit à la main.

## Fonctionnement

- Chaque liste de personnages se modifie depuis l'interface.
- Le serveur lit la page d'armurerie de chaque personnage, en extrait les données
  (`characterProfileInitialState`) et les met en cache dans `data/cache.json`.
- Lecture (`armurerie.js`) : trois requêtes à la fois au plus pour toute l'application. Un échec passager (réseau, 5xx) est
  réessayé après 1 s puis 3 s ; un HTTP 429 met toutes les lectures en pause le temps demandé (`Retry-After`). La fiche
  d'un inconnu répond 500, comme une panne : l'onglet JcJ, qui répond même pour un inconnu, tranche entre
  « introuvable » et « en panne ».
- Les onglets donjons, JcJ et réputations ne sont relus que si Blizzard a mis la fiche à jour depuis leur dernière lecture
  complète, ou toutes les 6 h ; le ⟳ d'une carte les relit toujours.
- État des sources : le voyant en haut de la page (Blizzard, hôtel des ventes, classements) ; un clic donne la dernière
  lecture réussie et l'erreur en cours (`sources` dans `GET /api/characters`).
- Tri et filtres des cartes par nom, classe et niveau (`public/filtres.js`), retenus par instance dans le navigateur, sauf
  le nom cherché.
- Apparence : `public/theme.css` (couleurs, menu, boutons) et `public/nav.js` (menu) sont communs à toutes les pages,
  toujours en sombre. Une nouvelle page s'ajoute au menu dans `PAGES` de `nav.js`. `public/commun.js` : fonctions communes
  à la page des personnages et à l'hôtel des ventes (appel à l'API, instance).
- Infobulles : au survol d'un objet ou d'une quête, sa fiche du jeu en français, par le script officiel de Wowhead
  (`public/wowhead.js`). Le focus clavier la montre aussi ; sur un téléphone, une touche ouvre celle de l'objet en plein
  écran, avec un bouton vers sa page (une quête ouvre sa page directement).
  - L'objet est montré tel qu'il est porté : suffixe (« de l'ours »), enchantement, pièces d'ensemble. C'est le champ
    `wowhead` de l'objet (`exemplaire` dans `combattant.js`), écrit à chaque lecture de la fiche.
  - Une page qui montre des objets charge `/wowhead.js` avant ses scripts et écrit ses liens avec `Wowhead.lien(objet)`.
    Les pages Armurerie à part et les pages cachées l'ont aussi. À l'hôtel des ventes, le lien mène toujours à Umbral Market.
  - Le navigateur du visiteur charge le script et sa feuille de style (environ 100 Ko) chez wow.zamimg.com, puis chaque
    fiche chez nether.wowhead.com. Bloqué ou en panne : les liens restent, avec leur titre.
- Champs de bataille : victoires et défaites par carte (Bassin d'Arathi, Goulet des Chanteguerres,
  Îles des Sombrelances), lues dans l'onglet JcJ (`…/character/<slug>/pvp.json`). L'armurerie ne liste que les
  cartes déjà jouées ; les trois sont toujours affichées, à zéro si besoin.
- Verso JcJ : l'onglet « JcJ » de la carte, ou sa pastille VH ; l'onglet « Équipement » revient au recto.
  Le côté montré est retenu par personnage dans le navigateur (localStorage). La carte garde la taille de son recto :
  changer d'onglet ne déplace rien dans la page, et le détail JcJ défile dans la carte, entre l'en-tête et le pied. Le
  verso remplace l'équipement et les métiers par :
  - le grade en grand, avec son insigne, ses 14 rangs et le grade suivant ;
  - les VH : le total, ceux du jour, depuis mercredi (remise à zéro hebdomadaire) et de la semaine dernière.
    L'armurerie de Blizzard ne publie ni les points d'honneur ni les points de rang, seulement le total des VH : le
    serveur le relève à chaque lecture de fiche, jour par jour (heure de Paris, 21 jours gardés, `Journal.suivreVh`
    et `Journal.bilanVh`). Une période commencée avant le premier relevé n'est comptée qu'à partir de lui : chiffre
    marqué « + », case en pointillés ;
  - pour chaque carte : victoires, défaites et taux de victoire, puis la réputation de sa faction JcJ (celle de
    l'Alliance ou de la Horde selon le personnage), avec son rang, une barre de progression et les points qui manquent
    pour le rang suivant ;
    - le taux de victoire avec sa fourchette (`Journal.fourchette`, intervalle de Wilson à 95 %) : sous le taux, une
      barre montre où se trouve probablement le vrai taux (bande) et le taux mesuré (trait) ; en infobulle, « Sur 25
      parties, le vrai taux de victoire est probablement entre 27 % et 63 % ». Sous 10 parties, le taux est grisé et
      la fourchette écrite en clair (« Sur 5 parties : entre 4 % et 62 %, trop peu pour conclure. »). De même pour le
      total de toutes les cartes ;
    - la réputation gagnée par partie (`Journal.suivreRep`, `Journal.bilanChamps`). À chaque lecture de fiche où champs
      de bataille et réputations ont été lus tous les deux, le serveur relève, carte par carte, les parties et la
      réputation (points cumulés depuis Détesté 0, `Equipement.positionRep`, pour passer d'un rang à l'autre) : des
      parties en plus sans baisse de réputation donnent une mesure ; une réputation montée sans partie (quête) fait
      seulement avancer le relevé, une baisse le fait repartir. 60 jours et 200 mesures par carte gardés, dans le cache.
      Dès 5 parties mesurées : « ≈ 126 points par partie · mesuré sur vos 5 dernières parties » ; avant, dès 3 parties,
      la moyenne depuis Neutre 0 (« ≈ 112 points par partie · moyenne de vos 25 parties »). À ce rythme, les parties
      qu'il faut pour le rang suivant (« encore 210 pour Amical, ~2 parties »), pour un objet conseillé (« Révéré requis
      · encore 18 210 points · ~164 parties ») et, dans la bulle du « ! », pour un objet vendu contre la réputation
      d'un champ de bataille (« ~56 parties au Bassin d'Arathi ») ;
  - l'équipement conseillé pour chaque carte (`Equipement.jcjParChamp`) : parmi ce que vend le fournisseur de
    réputation de la carte, à la portée du niveau du personnage, au plus trois objets qui valent au moins 10 % de plus
    que ce qu'ils remplacent, du plus grand gain au plus petit. Ils sont évalués avec des poids de champ de bataille
    (`Equipement.poidsJcj`) : l'endurance devient la stat principale, les caractéristiques de la spé comptent aux trois
    quarts, l'esprit moitié moins encore, et l'armure deux fois et demie plus (sauf pour un tank, chez qui elle compte
    déjà pleinement). Révéré et Exalté compris, avec les points qui manquent ou « achetable ». Le gain s'affiche en
    « +24 % », puis en « ×2,4 » à partir du double ; les valeurs JcJ sont en infobulle. Bijoux et reliques à part,
    comme pour le « ! ». La spé choisie (« Équipement conseillé pour ») est la même qu'au recto ;
  - quand la spé Hybride JcJ du druide est choisie, ses talents face à ceux de la fiche (`Equipement.suiviBuild`) :
    pour chaque arbre, les points en place sur ceux du build et les talents pas encore au rang visé, puis les points
    placés hors du build (« À retirer »). Les talents sont comparés par leur nom.
- Verso Quêtes, jusqu'au niveau 59 : l'onglet « Quêtes » de la carte (même fonctionnement que le
  verso JcJ ; la face montrée est retenue dans le navigateur). Pour le niveau et la faction du personnage
  (`public/quetes.js`, `Quetes.pour`) :
  - les zones où gagner de l'expérience, avec le camp de la faction ; les zones ajoutées par Forever (Île de Zéphras,
    Rives Claires, Shen'dralas, Mont Hyjal) sont marquées « Nouveau », avec leur accès ;
  - les donjons du niveau, nouveaux compris (salle des Thanes, Ruines de Lordaeron, Excavations des Paluns, Cité de
    Dalaran, cité Submergée…), leur entrée et leurs quêtes importantes : où chacune commence (PNJ, zone, coordonnées)
    et, à déplier, toute la suite de quêtes qui y mène, dans l'ordre, sans les étapes d'une autre faction ou classe.
  - Données : `public/quetes-donnees.js`, généré (pfQuest de shagu pour les donjons d'origine : prérequis, donneurs,
    coordonnées, noms français ; infobulles de Wowhead Forever pour les nouveaux donjons).
- Verso Réputations, à la place des Quêtes au niveau 60 : les factions à monter, dans l'ordre le plus utile aux métiers
  du personnage, à leur spécialisation et au rôle choisi (`public/reputations.js`, `Reputations.pour`) :
  - fermé, chaque bloc dit jusqu'à quel rang aller, combien de recettes et de points, et pourquoi la faction passe avant
    la suivante ; ouvert, ce qu'elle vend rang par rang (d'abord ce qui sert au personnage, puis ce qui se vend), comment
    la gagner et où acheter. Un objet lié qui ne sert ni à la classe ni au rôle n'est pas montré ;
  - les factions qui ne se gagnent qu'en raid sont à part, et celles à laisser de côté disent pourquoi (aucune recette,
    raid fermé) ;
  - Blizzard ne publie pas ces réputations : le rang atteint se note à la main dans chaque bloc. Rangé dans
    `data/reputations.json` (`PUT /api/characters/<région>/<perso>/reputation`), comme les spécialisations ;
  - données : `public/reputations-donnees.js`, à corriger à la main (une recette par entrée). Quand un raid ouvre, sa
    faction passe de `FERMEES` à `FACTIONS`. `interet` (de 0,5 à 5) fait l'ordre : ce que valent, pour un métier, les
    recettes d'une faction.
- Réputations de la fiche : lues dans l'onglet Réputation (`…/character/<slug>/reputation.json`) à chaque lecture de
  fiche ; une faction jamais rencontrée n'y figure pas (comptée Neutre 0). Blizzard n'y met que les capitales, les
  gobelins et les champs de bataille.
- Pastilles colorées : PV en vert, mana en bleu, % de coup critique (mêlée et distance) en violet, VH en rouge.
- Métiers : en français (l'armurerie les nomme en anglais), avec une barre de progression sur 300, dorée à 300. « ⤴ » quand le palier suivant
  s'apprend déjà, avec une barre jaune si le métier est bloqué à son plafond (il ne monte plus). Un clic sur la pastille
  ouvre une bulle, comme le « ! » : où l'apprendre selon la faction, et ce qu'il demande (`public/metiers.js`,
  `Metiers.prochainPalier`).
  - Paliers de Classic : Compagnon (jusqu'à 150) au niveau 10 avec 50 dans le métier, Expert (225) au niveau 20 avec 125,
    Artisan (300) au niveau 35 avec 200. Chez un maître de capitale, sauf l'Artisan d'Alchimie, de Forge,
    d'Enchantement, d'Ingénierie, de Travail du cuir et de Couture, enseigné par un seul maître (Wowhead Classic).
  - Métiers secondaires : Expert par un livre (sans niveau requis pour la Cuisine et le Secourisme, niveau 20 pour la
    Pêche), Artisan par une quête de niveau 35, à 225 dans le métier.
  - Rien n'est signalé tant que le métier n'est ni bloqué ni apprenable : un Travail du cuir à 167/225 attend 200.
- Spécialisation de métier (Travail du cuir tribal, élémentaire ou d'écailles de dragon ; Forge : armurier, fabricant
  d'armes, maître d'une arme ; Ingénierie gnome ou gobelin) : l'armurerie ne la donne pas. Elle se choisit à la main dans
  le menu à côté du métier, proposé dès 225 en Travail du cuir et 200 en Forge et en Ingénierie. Rangée dans
  `data/specialites.json`, commune aux instances, sauf une armurerie à part, qui a les siennes
  (`PUT /api/characters/<région>/<perso>/specialite`).
- « ! » jaune sur un objet porté : il vaut 80 % ou moins du meilleur objet accessible de son emplacement au niveau
  du personnage, pour la spé choisie (`Equipement.aAmeliorer`). Un clic sur le « ! » (ou Entrée au clavier) ouvre une
  bulle qui propose cet objet (jamais le BiS) avec sa source, et dit pour quelle spé (« … au niveau 46 en
  Feral ») ; un second clic, un clic ailleurs ou Échap la referment.
  - Deux préconisations dans la bulle : « Vite fait », le plus simple à obtenir (quête hors donjon, marchand sans
    réputation, métier ou hôtel des ventes ; ni donjon, ni rang JcJ, ni réputation à monter) quand il diffère et vaut au
    moins 10 % de plus que l'objet porté, puis l'objectif, le meilleur accessible : « BiS » quand c'est aussi l'objet
    BiS de l'emplacement, « Pré-BiS » s'il s'obtient hors donjon, « BiS accessible » sinon.
  - Une liste par spé (`Equipement.ameliorationsParSpec`) : chaque spé classe les objets des listes de toutes les spés
    de la classe avec ses propres poids (`POIDS_SPES` : agilité et force en Feral, intelligence, esprit et
    soins en restauration, puissance des sorts et intelligence en équilibre, endurance en protection…).
    Les spés hybrides qui ne sont pas de soin (druide Équilibre et farouche, chaman Élémentaire et Amélioration,
    paladin Vindicte et Protection, prêtre Ombre) comptent quand même les bonus aux soins, puisqu'elles se soignent :
    un tiers de la stat principale en JcE et la moitié en JcJ pour les lanceurs, un dixième et un cinquième pour les
    combattants physiques.
  - Talents : une seule pastille « 2/11/26 », les trois arbres dans l'ordre du jeu avec leur icône, le plus fourni
    en clair, les noms dans l'infobulle. Un arbre que la fiche omet faute de points est ajouté à 0 (`arbresDe`,
    combattant.js), y compris pour les fiches déjà en cache.
  - « ? » au bout des pastilles du haut de la carte : ce qu'il faut privilégier pour la spé choisie dans
    « Améliorations pour », en donjon et en JcJ (`Equipement.priorites`, d'après ces poids), en trois paliers
    (d'abord, ensuite, en plus). Les caractéristiques (force, agilité, endurance, intelligence, esprit) d'un côté, les
    bonus des objets de l'autre : « +20 aux dégâts et aux soins des sorts », qui compte pour les deux, « +40 aux
    soins » seuls, puissance d'attaque.
  - « Améliorations pour » : une pastille par spé au-dessus de l'équipement. Des spés qui donnent les mêmes « ! » n'en
    font qu'une (« Discipline · Sacré ») ; si toutes donnent les mêmes, pas de pastilles (souvent le voleur et le
    chasseur). Le choix est retenu par personnage dans le navigateur (localStorage).
  - Spé montrée d'abord : celle qui a le plus de points de talent, sauf si l'équipement porté convient nettement mieux
    (0,15 de plus) à une spé d'un autre rôle (tank, soins, physique, sorts). C'est la double spécialisation :
    l'armurerie ne montre que les talents actifs, et un druide farouche passé en restauration pour soigner garde son
    cuir d'agilité. Sans points de talent lus : la spé à laquelle l'équipement convient le mieux.
  - Druide : une quatrième spé, « Hybride JcJ » (`SPES_HYBRIDES`), une tri-spé : Équilibre 18, Feral 11, Restauration 22,
    le build 05322201102-052021001-055330010311 du calculateur Icy Veins, lu dans l'ordre des arbres
    de Forever (warcraft.wiki.gg). Elle prend les listes de la restauration, avec ses propres poids : intelligence,
    soins, endurance, un peu d'esprit et de puissance des sorts. Elle est montrée d'abord quand chacun des trois
    arbres a au moins 10 points, jamais sinon.
  - Accessible : ni raid, ni rang JcJ supérieur à 6 ; réputations Révéré et Exalté seulement si le personnage les a
    déjà atteintes (Amical et Honoré restent toujours ; toutes deux écartées tant que ses réputations n'ont pas été lues).
  - Objet vendu contre une réputation : la bulle dit « ✓ … atteint : achetable », ou le rang actuel et les points qui
    manquent (« Honoré requis · Neutre 2 400/3 000, encore 6 600 points »). S'il en manque, elle ajoute « En attendant » :
    le meilleur objet achetable tout de suite, quand il vaut lui aussi nettement mieux que l'objet porté.
  - Les donjons comptent quand ils se font dans la tranche de champ de bataille du personnage (10-19 … 50-59, 60) :
    leur butin commence au plus tard au dernier niveau de la tranche, d'après les niveaux de
    [Timesaver](https://timesaver.gg/tools/wow-forever/dungeon-loot) (table `DONJONS` de `equipement.js`).
    Mortemines, Prison de Hurlevent, Gnomeregan et Hall of Thanes ne comptent que pour l'Alliance ;
    Gouffre de Ragefeu et Ruins of Lordaeron, que pour la Horde.
  - Bijoux et reliques ne sont pas évalués ; les deux anneaux sont appariés par valeur ; une arme à deux mains est
    comparée à l'ensemble une main et main gauche, et inversement.
  - Bonus d'ensemble : une pièce compte, en plus de ses stats, le bonus qui s'éteindrait si on la retirait (celui qui
    demande exactement le nombre de pièces portées : à 3/8, le bonus à 3 pièces ; à 1/5, aucun). Seuls les effets
    chiffrables comptent (caractéristiques, puissance d'attaque, armure, défense, sorts, soins, mana toutes les 5 s,
    toucher et critique) ; résistances, effets conditionnels (« contre les morts-vivants ») et déclenchés sont
    seulement décrits (`effetEnsemble` de `combattant.js`, `Equipement.valeurEnsemble`). Les totaux (adéquation à la
    spé, fiche comparée du simulateur) comptent chaque bonus une fois.
    - La bulle dit ce que remplacer l'objet désactive (« ⚠ Le remplacer ramène … à 2/8 et désactive : … ») et, sous
      un objet proposé qui est une pièce d'un ensemble porté, le bonus qu'il ajouterait (« Pièce de l'ensemble … :
      2/5 → +10 en Intelligence »), sans le compter dans le taux.
    - Sous l'équipement, une pastille par ensemble porté (« Habits du dévot 3/8 ») ; un clic ouvre, comme le « ! », la
      bulle de ses bonus, cochés quand ils sont actifs, et dit lequel compte dans la valeur des pièces.
    - La fiche écrit « (2) Ensemble : … » pour un bonus inactif, « Complet : … » pour un bonus actif.
  - Sac connu : chaque objet qu'un personnage a porté est noté à chaque nouvelle fiche, avec la première et la dernière
    fiche où il l'était (`sac.js`, `data/sac.json`, commun aux instances ; les fiches du cache y entrent au démarrage).
    Un objet plus porté depuis 90 jours avant la dernière fiche du personnage est oublié ; 300 objets au plus par
    personnage.
    - Quand l'un d'eux vaut plus que l'objet signalé, la bulle le montre (« Vous avez déjà mieux (s'il est encore dans
      vos sacs) », avec son taux et la date de la dernière fiche où il était porté) et ne propose plus que ce qui fait
      mieux que lui, « En attendant » compris ; plus rien s'il vaut au moins le meilleur objet accessible (« à
      remettre »).
    - Même emplacement (un anneau pour l'un ou l'autre doigt, une seule fois), même forme d'arme (sauf à la place d'une
      canne à pêche), portable au niveau, ni porté ni outil ; il vaut ses seules stats, sans le bonus d'ensemble qu'il
      tenait.
  - Le serveur fait le calcul pour chaque spé à chaque lecture de fiche, avec les listes de `public/simulateur/data/bis`.
- Réactualisation automatique côté serveur ; la page se met à jour toute seule chaque minute.
- Pied de carte : « Lu il y a 5 min » est la dernière lecture par le serveur, « fiche Blizzard d'il y a 3 h » la
  dernière mise à jour de la fiche par Blizzard (heure exacte en infobulle). Blizzard ne la met à jour que de temps
  en temps, le plus souvent quand le personnage se déconnecte : un niveau gagné en jeu n'apparaît qu'ensuite.
- Un personnage absent de l'armurerie (pas encore indexé, nom mal orthographié) est affiché
  « introuvable » et retenté à chaque passage.

## Journal d'activité

En haut de la page, un bandeau liste ce que les lectures de l'armurerie ont vu changer chez les personnages de
l'instance :

- niveau gagné ; nouvel objet rare, épique ou légendaire porté (noté une fois par personnage : changer d'ensemble ne
  le répète pas) ; grade JcJ ; métier appris, ou palier de 75, 150, 225 ou 300 ; réputation qui atteint un nouveau rang,
  d'Amical à Exalté ; VH (100, 250, 500, 1 000 … 50 000) ; victoires par carte (1re, 10e, 25e, 50e, 100e … 1 000e) ; chaque mercredi, le vainqueur du tournoi de chaque tranche
  (voir plus bas), dans le journal de l'instance du tournoi seulement.
  Un seul palier par catégorie et par lecture : le plus haut franchi.
  Une lecture précédente sans équipement ou sans métiers (fiche incomplète renvoyée par l'armurerie) ne donne ni
  objet ni métier appris : tout paraîtrait neuf.
- Date : la mise à jour de la fiche par l'armurerie quand elle est nouvelle, sinon l'heure de la lecture.
- Replié : les 6 derniers événements des 48 dernières heures ; « Voir 7 jours » montre la semaine, jour par jour.
  Le bandeau est relu chaque minute et à la fin de chaque réactualisation.
- Rien n'est noté à la première lecture d'un personnage, ni pour une catégorie absente de la lecture précédente
  (réputations des fiches lues avant leur ajout) : pas d'avalanche d'événements.
- `journal.js` ; `data/journal.json`, commun aux instances comme le cache (90 jours et 5 000 événements au plus).
  `GET /api/journal` renvoie les 7 derniers jours des personnages de l'instance (`?instance=`, comme les personnages).

## Hôtel des ventes

Après les personnages, dans leur grille (lien « Hôtel des ventes » de l'entête), une carte au fond bronze suit le prix
d'objets choisis. Elle a la largeur de trois cartes de personnage (toute la largeur quand la grille a moins de trois
colonnes) et prend la première place libre assez large : à gauche des traversées de l'Alliance quand la rangée a cinq
colonnes. Chaque instance a sa liste (`data/hv.json`, 25 objets au plus) ; une liste neuve commence avec l'Essence d'eau.

- **Ajout** : numéro d'objet (`7080`), lien d'une page d'objet Wowhead ou Umbral Market, ou nom anglais exact
  (`Essence of Water`). La recherche par nom ne connaît que les noms anglais des objets en vente en ce moment ;
  pour un nom français, coller le lien Wowhead. ✕ retire l'objet.
- **Colonnes** : valeur marchande actuelle (moyenne des 15 % d'unités les moins chères) et prix unitaire le plus bas ;
  moyenne de la valeur marchande sur 4 h, 24 h, 48 h et 96 h (un relevé par heure), avec l'écart du prix actuel
  (▲ au-dessus, ▼ au-dessous) ; courbe des 96 dernières heures, lisible au survol ou au clavier (flèches, Début, Fin).
- **Heures · 7 j** : heures de Paris où l'objet est en moyenne le moins cher (▼) et le plus cher (▲) sur les 7 jours
  d'Umbral (`meilleuresHeures`). Chaque relevé est comparé à la moyenne des 24 h qui l'entourent, pour que la tendance
  de la semaine ne compte pas ; les écarts sont moyennés par heure, puis lissés sur 3 h. Les heures ne s'affichent que
  si l'écart entre creux et pic dépasse celui de 95 % de 200 semaines où chaque journée est décalée au hasard (une
  heure qui revient vraiment d'un jour à l'autre), et atteint 1 % ; sinon « pas de cycle ». Moins de 4 jours : « — ».
- **Hôtel des ventes** : UE, royaumes Normal, faction de la plupart des personnages de l'instance (Alliance à défaut).
- **Source** : [Umbral Market](https://umbralmarket.com/forever), API gratuite et sans clé (historique horaire sur 7 jours).
  Noms français et icônes : Wowhead. Toutes les 10 min, le serveur regarde si Blizzard a publié un nouvel état de
  l'hôtel des ventes (environ une fois par heure) ; il ne relit alors que l'historique de chaque objet suivi (`hv.js`,
  cache dans `data/hv-cache.json`).
- **Conditions d'Umbral**, à respecter : lien « Data by Umbral Market » visible, noms d'objets liés à leur page Umbral,
  requêtes une à une et espacées avec un User-Agent qui nomme l'outil, pause en cas de HTTP 429, ni revente ni
  republication des données.
- API : `GET /api/hv`, `POST /api/hv` (`{ "objet": "7080" }`), `DELETE /api/hv/<numéro>` ; avec `?instance=`, comme
  les personnages.

## Créneaux de jeu

Après l'hôtel des ventes, dans la grille des personnages, une carte de chaleur montre les heures où jouent les
personnages de l'instance : jours en lignes, heures de Paris en colonnes, nombre de personnages vus dans chaque case sur
les 8 dernières semaines. Elle prend toute la largeur, puis celle de deux cartes quand la grille a au moins trois
colonnes (à droite de l'hôtel des ventes quand la rangée en a cinq).

- **Mesure** : la date de mise à jour de la fiche (`armoryUpdatedAt`), relevée à chaque lecture. Blizzard met la fiche
  à jour surtout quand le personnage se déconnecte : une case marque plutôt la fin d'une session de jeu. Une case compte
  les personnages distincts ; « vus 3 mardis » : les jours distincts où au moins l'un d'eux y a été vu.
- **Meilleur créneau** : celui qui réunit le plus de personnages, à égalité celui vu le plus de jours, puis le premier
  de la semaine. Un seul personnage dans l'instance : son créneau le plus fréquent.
- **Lecture** : bulle au survol, au toucher et au clavier (flèches, Début, Fin, Ctrl+Début, Ctrl+Fin) ; la grille est
  une vraie table, lue aussi par les lecteurs d'écran. Rampe or en 4 teintes (1, 2, 3, 4 personnages et plus), case
  vide en simple contour. Relue toutes les 10 minutes et à la fin de chaque réactualisation.
- `creneaux.js` ; `data/creneaux.json`, commun aux instances comme le cache : `{ debut, persos: { <clé>: [dates] } }`,
  8 semaines et 500 dates par personnage au plus, `debut` étant le début des relevés. Au premier lancement, il part des
  dates déjà connues : celles des fiches en cache, et celles du journal qui sont des dates de fiche (à la seconde ; les
  heures de lecture, au millième, ne disent rien des heures de jeu). `GET /api/creneaux` renvoie la grille de
  l'instance (`?instance=`, comme les personnages), avec le nom et la classe de chaque personnage.

## Simulateur

`/simulateur/` (dossier `public/simulateur`) : tout personnage de l'armurerie, de n'importe quelle classe,
se compare aux joueurs de son rang (niveau ± 3). Tout le calcul se fait dans le navigateur, en JavaScript
sans compilation.

- **Classement** : les personnages de l'armurerie du même rang, classés par taux de victoire moyen contre
  les 17 spécialisations jouées en duel (à leur propre niveau), avec le joueur type de la spécialisation comme repère.
- **Fiche comparée** : vos stats avec l'équipement porté, en pré-BiS (meilleur avant les donjons) et en BiS (suite épique de donjon),
  face au joueur type, avec votre place parmi les joueurs de votre rang et les victoires de chaque version.
- **Équipement** : chaque objet porté comparé aux deux paliers de votre niveau, les trois emplacements les plus
  en retard mis en avant (voir plus bas).
- **Duels** : 30 duels contre chaque spécialisation, 40 contre chaque vrai joueur du rang ;
  « Voir le duel » regroupe la série par issue (victoire, défaite, nul) et rejoue en cinématique le duel
  le plus typique de chacune, pour toutes les classes : cadres d'unité (PV, mana, rage ou énergie, points
  de combo, incantations, contrôles), arène vue de côté avec distance et chiffres flottants, formes du
  druide, familiers, lecture ×1 à ×8, frise des sorts et décomptes ; puis courbe des PV, dégâts par
  technique et journal (`public/simulateur/js/cinematique.js`, données de `Arene.scenarios` et `Arene.rejouer`).
- **Druide hors Feral** (Équilibre, Restauration) : contre chaque adversaire, `Arene.serie` essaie trois plans de jeu
  sur 48 duels d'essai chacun (`STYLES_DRUIDE`) et garde le meilleur : ours (Charge farouche, Enrager, Sonner) puis
  félin (Lambeau dans le dos pendant l'étourdissement) dès que Sonner est prêt, seulement pour couper un sort ou
  achever, ou jamais. Chaque forme coûte 55 % de la mana de base (la mana sans l'Intelligence), moins 10 % par rang
  de Changeforme naturel (`coutForme`). Le plan retenu s'affiche avec l'enchaînement.
- **Conseils** : gain en points de victoire avec un peu plus de PV, PA, dégâts d'arme, puissance des sorts,
  critique ou armure (mêmes duels avec et sans), adversaires difficiles, gain d'un rééquipement.

Fonctionnement :

- À chaque lecture, le serveur convertit la fiche Blizzard en combattant (`combattant.js` : classe,
  spécialisation principale, talents, stats, armes, objets portés) ; `GET /api/combattants` renvoie la liste.
- Canne à pêche en main : une fiche lue au retour de la pêche ne dit rien de l'arme du personnage. `GET /api/combattants`
  lui rend la dernière arme qu'on lui a vu porter, portable à son niveau, et la main gauche vue à la même lecture si
  elle se tient à une main (`Sac.remplacerOutil`, sac connu plus haut). Dégâts : ceux de l'arme, plus le bonus que la
  fiche ajoutait à ceux de la canne (sa puissance d'attaque) ; les autres stats de l'arme ne sont pas ajoutées. La page
  le dit sous le nom (« Fiche lue canne à pêche en main : combat avec … ») ; sans arme connue, la canne reste. Un outil
  est une arme qui demande un métier, ou une canne à pêche (`outil` dans `combattant.js`).
  Les fiches lues avant l'ajout des objets n'en ont pas jusqu'à leur prochaine lecture : la section
  Équipement l'indique.
- Le moteur toutes classes est `public/simulateur/js/arene.js` (Node et navigateur) : priorités par classe,
  sorts appris selon le niveau et les talents, contrôles et rendements décroissants, interruptions, familiers.
  Les joueurs types (`TYPES`, `SPECS_TYPES`) sont calés au niveau 60 puis ramenés au niveau voulu.
- Paliers d'équipement (`public/simulateur/js/equipement.js`), avec de vrais objets :
  - **porté** : la fiche telle quelle ;
  - **pré-BiS** : pour chaque emplacement, le meilleur objet obtenable sans donjon, raid ni rang JcJ
    supérieur à 6 (quêtes, réputations, artisanat, hôtel des ventes), portable au niveau du personnage ;
  - **BiS** : le meilleur objet, donjons compris ; à valeur proche, celui de la liste JcJ de la tranche
    de champ de bataille (19, 29, 39, 49, 59, 60) passe en premier.

  Une quête ne donne qu'une de ses récompenses : chaque jeu (pré-BiS, accessible, BiS) n'en garde qu'une par quête,
  celle qui laisse le meilleur total, et une quête dont le personnage porte déjà une récompense ne propose plus les
  autres. Le BiS peut donc faire moins bien que le pré-BiS à un emplacement parce qu'il prend l'autre récompense
  ailleurs ; la page des listes et le simulateur le disent sous l'objet (`queteAilleurs`). Les sources ne distinguent
  pas une récompense au choix d'un objet donné d'office : toutes sont traitées comme au choix.

  Les candidats viennent des listes de toutes les spés de la classe et du catalogue de la classe, dans
  `public/simulateur/data/bis/<classe>.json`, produits par `node outils/bis.js` à partir de cinq sources : listes
  BiS JcJ par tranche de [ForeverBattlegrounds](https://foreverbattlegrounds.com/gearing/), équipement de montée et
  pré-raid de [Timesaver](https://timesaver.gg/tools/wow-forever/leveling-gear/), catalogue de
  [Timesaver](https://timesaver.gg/tools/wow-forever/upgrade-finder), butin des raids et liste raid de chaque spé de
  [WoWTBC.gg](https://wowtbc.gg/warcraftforever/bis-list/), statistiques Forever de chaque objet sur
  [Wowhead](https://www.wowhead.com/forever) (noms en français quand ils existent).
  - Le catalogue apporte tous les objets de Forever que la classe peut porter, avec la meilleure source de chaque
    faction et le numéro de la quête quand elle est leur seule source. Armes, main gauche et distance n'y comptent
    qu'aux emplacements où la spé en porte dans ses listes ; mailles et plaques, qu'à partir du niveau 40 ; un objet
    de quête réservée à une autre classe en est écarté. Ses objets sont marqués « hors listes ».
  - WoWTBC.gg donne le butin de Barrow Deeps, d'Hyjal Summit et d'Onyxia's Lair boss par boss, pièces T1 comprises
    (`jeton` : le jeton à échanger ; `chance` : ses chances de tomber, lues sur Wowhead), et la liste raid « T1 » de
    chaque spé (`specs.<spé>.raid`, objets rangés du meilleur au moins bon).
  - Puissance d'attaque « contre les humanoïdes » et bonus « contre les draconiens » ont leur propre clé : les premiers
    comptent en duel et en JcJ, les seconds contre Onyxia seulement.
  - Le script garde les pages téléchargées dans un dossier de cache (`node outils/bis.js <dossier>`, par défaut
    `armurerie-bis` dans le dossier temporaire) et les réutilise : pour rafraîchir, partir d'un dossier vide.

  - Classe et rôle : un objet que son infobulle réserve à d'autres classes (`classes`) est retiré par le script et refusé
    par le moteur. `Equipement.duRole` écarte les pièces de l'autre rôle (intelligence, esprit ou soins chez un
    combattant ou un tank, force et agilité chez un lanceur de sorts) ; l'arme d'un combattant est jugée sur ses dégâts.
    Un objet sans valeur pour la spé n'est pas proposé, sauf un bijou de ses propres listes.
  - Un objet que le catalogue ne connaît qu'en donjon n'est pas du pré-BiS, même si la liste ne nomme que le boss.
  - Le script s'arrête sans écrire la classe si une tranche manque dans une page (format du site changé).

  La valeur d'un objet additionne ses statistiques pondérées pour la spé (répartition de `REPARTITION`,
  PA, soins, mana, défense et armure des tanks, critique, DPS d'arme). Un bonus « dégâts et soins » des sorts compte
  pour les soins comme pour les dégâts. Seules les phrases générales « augmente vos chances … » comptent comme critique
  ou toucher : un effet limité à un sort ne compte pas. Un objet porté que les listes connaissent
  vaut le meilleur de sa fiche d'armurerie et de sa fiche Wowhead : l'armurerie omet parfois un effet « Équipé »
  (soins et dégâts des sorts de la Main de la droiture), et seule elle connaît les suffixes aléatoires. Le personnage rééquipé
  (`profilObjets`) reçoit la différence de stats, d'armure et d'arme. Il garde race, talents, enchantements,
  bijoux et reliques. Il joue les mêmes duels, avec les mêmes graines, et apparaît comme repère dans le classement.
  Sans liste pour la classe, l'ancienne estimation par niveau d'objet (`profilPalier`) sert de repli.
- `/simulateur/bis.html` : le meilleur équipement de chaque classe et spé, au niveau et dans la faction choisis
  (`Equipement.choixBis`), selon ce qu'on en fait. En haut, les personnages de l'armurerie (`GET /api/combattants`)
  remplissent classe, spé, niveau et faction d'un clic. Un onglet par usage (`&onglet=`, `objectif` de `choixBis`) :
  - **Best JcJ** (`jcj`, par défaut) : sans donjon, puis toutes sources, avec les poids du champ de bataille (`poidsJcj`) ;
    l'objet de la liste JcJ de la tranche passe devant à 15 % près.
  - **Best raid** (`raid`, niveau 60) : ce qui se prend avant les raids, donjons compris, puis le BiS raids compris, et
    les boss à viser.
  - **Best JcE global** (`jce`, et les anciennes adresses `&jcj=0`) : sans donjon, puis donjons et raids compris, à tout
    niveau.
  - **Spécial Onyxia** (`onyxia`, niveau 60) : son butin utile à la spé (`butin`, avec les chances de tomber et le gain
    sur le meilleur objet d'avant les raids), puis l'équipement d'avant les raids pour la combattre. Les bonus contre
    les draconiens y comptent, et un point de résistance au feu vaut un point de la stat principale, ou deux avec
    « Résistance au feu : maximale » (`&feu=1`). C'est notre choix : Blizzard n'a pas publié de chiffre.

  Raid, JcE global et Onyxia écartent les pièces JcJ (`Equipement.estJcj` : rangs d'honneur, fournisseurs JcJ, réputations
  et quêtes des champs de bataille). Au niveau 60, Raid et JcE global suivent la liste raid de la spé dans son ordre ;
  nos poids comblent le reste. « Armure : … seulement » (`&armure=1`) ne garde que le type d'armure de la
  classe, sinon les pièces plus légères portent une étiquette ; « Seulement les emplacements à améliorer » (`&diff=1`) cache ceux dont
  le pré-BiS est déjà le BiS.
- `/simulateur/comparateur.html` : comparateur d'objets. Deux objets saisis à la main remplacent tour à tour l'objet porté
  dans un emplacement (même conversion que le pré-BiS et le BiS, `Equipement.profilObjets`) ; la page montre la fiche
  obtenue et les victoires contre chaque spécialisation, avec les mêmes tirages pour les deux objets (`js/comparateur.js`).
- Le bouton « Simuler » de chaque carte ouvre `/simulateur/?perso=<région>/<slug>&instance=<instance>`.

## Tournoi hebdomadaire

`/simulateur/tournoi.html` (lien « Tournoi » de l'accueil, qui transmet l'instance) : chaque mercredi, tous les
personnages suivis, de toutes les instances (labase, reroll, jcjh2, jcjally : Alliance et Horde ensemble), s'affrontent
dans leur tranche de niveau (10-19, 20-29 … 50-59, 60), chacun contre chacun. Chaque instance montre le même tournoi.

- **Quand** : à la fin de la première lecture complète des fiches après mercredi 9 h (heure de Paris), puis plus rien
  jusqu'au mercredi suivant ; au premier lancement, celui de la semaine en cours est joué tout de suite. La graine des
  duels est la date du mercredi (`20261209`).
- **Synchronisation manuelle** : le bouton « ⟳ Synchroniser » de la page (`POST /api/tournois/synchro`) relit toutes
  les fiches, puis rejoue le tournoi de la semaine en cours pour toutes les instances, avec de nouveaux instantanés
  (même graine) ; ses vainqueurs déjà notés au journal en sont retirés avant les nouveaux. En tâche de fond : la page
  suit `synchro` (`{ debut, fin, erreur }`) dans `GET /api/tournois`. Une à la fois, et pas plus d'une toutes les
  2 minutes (429 sinon).
- **Match** : 40 duels du moteur du simulateur (`Arene.serie`), dans la spécialisation principale de chacun, avec les
  personnages du simulateur (`combattants(nom)` : l'arme du sac remplace une canne à pêche). Il revient à celui qui
  gagne le plus de duels, nul à égalité. Classement : matchs gagnés, puis part des duels gagnés ; à égalité sur les
  deux, même rang, et pas de vainqueur si c'est pour la première place.
- **Page** : par tranche, le classement (matchs gagnés et perdus, part des duels gagnés) et la matrice des matchs (part
  des duels gagnés par la ligne contre la colonne). Chaque case rejoue le match en cinématique, avec les instantanés
  gardés par le serveur et la graine de la semaine : les mêmes duels que le tournoi, même si l'équipement a changé
  depuis. Un personnage seul dans sa tranche est signalé ; les 8 dernières semaines se choisissent en haut de la page
  (`?semaine=AAAA-MM-JJ`).
- **Journal** : le vainqueur de chaque tranche y entre (« remporte le tournoi des 40-49 (2 matchs sur 2) », avec un lien
  vers la page), dans le journal de l'instance du tournoi seulement.
- Un personnage suivi par deux instances est figé une fois par semaine : même équipement dans les deux tournois, et un
  match déjà joué n'est pas recalculé. Les matchs laissent la main entre eux (`setImmediate`) : le serveur répond
  pendant le tournoi (environ 3 s pour 9 matchs).
- `tournoi.js` ; `data/tournois.json`, commun aux instances : `{ semaines: [{ semaine, graine, n, combattants,
  instances }] }`, 8 semaines ; `combattants` garde l'instantané de chaque personnage (classe, spécialisation, talents,
  stats, armes), environ 6 Ko par personnage et par semaine. `GET /api/tournois` renvoie les semaines de l'instance
  (`?instance=`), sans les instantanés ; `GET /api/tournois/AAAA-MM-JJ`, une semaine avec ceux de ses personnages.
- Styles du duel raconté : `public/simulateur/css/cinematique.css`, communs au simulateur et au tournoi.

## Classements des spécialisations

`/simulateur/classements.html` (lien « Classements » de l'accueil) : les spés au niveau 60, en JcJ et en JcE (dégâts,
soins, tank), tenues à jour au fil des rééquilibrages.

- **Sources publiées**, relues une fois par jour (après le tournoi, dans le cycle de lecture des fiches) : les tier
  lists de [Timesaver](https://timesaver.gg/guides/wow-forever/tier-list/pvp) (données de la page) et de
  [ForeverSpec](https://foreverspec.com/tier-lists/pvp/) (texte de la page). Un instantané n'est remplacé que si les
  rangs changent : l'ancien reste pour afficher les mouvements (▲ ▼), et chaque changement entre dans l'historique
  (« Derniers mouvements »). Une source illisible garde son dernier instantané. Le consensus fait la moyenne des
  rangs (S = 5 … D = 1).
- **Simulation** (colonne JcJ) : les 17 spés types de l'arène s'affrontent en duel au niveau 60, 40 duels par match,
  un match à la fois (environ 30 s). Refaite seulement quand `arene.js` change, c.-à-d. quand un correctif y est
  transposé ; l'écart avec le calcul précédent s'affiche en points.
- **Veille des correctifs** : les titres « Hotfixes <jour> » et « Verdict for your spec » des
  [notes de Timesaver](https://timesaver.gg/guides/wow-forever/patch-notes). Un correctif jamais vu entre dans le journal
  de toutes les instances (« Correctif Blizzard du 15 décembre … à transposer ») ; il reste « à transposer » sur la page
  tant qu'il n'est pas dans `public/simulateur/data/correctifs.json` (`[{ id, date, resume }]`, tenu à la main quand un
  correctif est reporté dans le moteur). La toute première veille relève les correctifs existants sans rien noter.
- `classements.js` ; `data/classements.json` : `{ sources: { 'timesaver:jcj': { lu, date, patch, rangs, depuis,
  precedent } }, historique, correctifs, veille, simulation: { empreinte, t, rangs, transposes, precedent } }`.
  `GET /api/classements` : consensus par catégorie, sources, simulation, correctifs et historique.

Tests : `npm test` (arène, scénarios et cinématique, conversion des combattants sur les fiches figées
de `tests/fixtures/`, paliers d'équipement, listes BiS, objets à améliorer par spé et réputations, icônes du moteur, journal
d'activité, infobulles Wowhead : objet porté, liens et pages,
suivi de l'hôtel des ventes avec un faux Umbral Market et meilleures heures, sauvegarde quotidienne,
métiers et paliers, bonus d'ensemble, sac connu et arme rendue à la place d'une canne à pêche, réputation par partie et
fourchette des taux de victoire, créneaux de jeu, tournoi hebdomadaire, classements des spés, lecture de l'armurerie avec un faux Blizzard, tri et
filtres, armurerie à part : adresses et séparation sur un vrai serveur, recettes et artisans d'un craft, liste d'une guilde : page, rythme,
pannes, arrivées et départs, page cachée `/toun4me` : accès,
réputation des Grumegueules, parcours, cartes et plans, tenues et leurs images).

## Déploiement

En ligne sur https://armurerie.lefournilcreatif.fr :

- `docker compose up -d --build` : conteneur sur `127.0.0.1:3130`, données dans le volume `donnees` (`/data`) ;
- Caddy (`/etc/caddy/sites/armurerie.caddy`) assure le HTTPS ; les requêtes de modification
  (`/api/*` hors GET) demandent un mot de passe, rangé dans `.env` (non versionné).
- pages cachées `/toun4me` (dressing du druide et quêtes jusqu'au 60, voir plus bas) et `/goliathe` (plans de forge
  Armurier), dans `prive/<nom>.html`, leurs fichiers `.js` et `.css` dans `prive/<nom>/`, leurs images `.webp` dans
  `prive/<nom>/images/` (`pages-cachees.js`) : aucun lien n'y mène, et chacune demande son mot de passe de `.env`
  (`TOUN4ME_MOT_DE_PASSE`, `GOLIATHE_MOT_DE_PASSE` ; identifiant au choix). Sans sa variable, la page et ses fichiers
  répondent 404.

### Page `/toun4me`

Trois parties, sans dépendance (`prive/toun4me/`) :

- **Dressing** (`dressing.js`) : Ohm Let, avec son vrai visage, dans cinq spécialisations et sept tenues chacune
  (`tenues.js` : tenue actuelle lue par `/api/combattants`, JcJ bleue et épique de `ensembles.js`, BiS JcJ, avant les
  raids, raid et Onyxia de `data/bis/druide.json`). `scene.js` montre l'image de la tenue, de face ou de dos, devant une
  peinture du jeu ; l'image des zones dit quelle pièce est sous la souris.
- **Images** (`images/`, `rendus.js`) : dessinées d'avance par `outils/dressing/images.js` avec les modèles et les
  textures du jeu (wago.tools), dans la pose et le cadrage de l'image officielle de l'armurerie. `rendus.js` note les
  objets que montre chaque image. Quand Ohm Let change de pièce, « Ma tenue » passe à l'image officielle (la page en
  donne la date : Blizzard la refait après la fiche), et les autres tenues disent ce qui a changé. Pour tout redessiner (deux minutes, avec `ffmpeg` et le site en marche) :
  `ARMURERIE=http://127.0.0.1:3130 node outils/dressing/images.js <dossier de cache>`, suivi au besoin des
  spécialisations à refaire. L'apparence (visage, marque, coiffure) est dans `LOOK`. À relancer aussi quand les listes
  BiS du druide changent.
- **Grumegueules** (`grumegueules.js`) : ce qui manque à Ohm Let pour être Neutre, par quel moyen le gagner, et ce que
  ce rang ouvre. Rang et points se saisissent (gardés dans le navigateur) ; dès Neutre, `/api/characters` prend la suite,
  l'armurerie ne montrant pas les rangs plus bas. Prix lus sur Umbral Market par le navigateur, une fois par heure au plus,
  aux mêmes conditions que `hv.js`. Les quêtes que ce rang ouvre portent `"neutre":1` dans `quetes.js` ; un test vérifie
  que la section annonce les mêmes.
- **Quêtes** (`carnet.js`) : les boucles de `quetes.js` (positions, XP, consignes) sur des cartes dessinées par
  `cartes.js`, dans l'ordre du fichier ; la première est « Maintenant ». Un donjon peut avoir ses étapes (`dedans`) sur
  les plans de `plans.js`, tracés d'après les étages du jeu : pour l'instant le bas du Pic Rochenoire. Les cases cochées
  restent dans le navigateur ; `#parcours/<boucle>` et `#parcours/<boucle>/dedans` mènent droit au bon endroit.
- **Quand Ohm Let avance** : `depart` dans `quetes.js` est son niveau, à reporter dans les titres de `toun4me.html` (un
  test le vérifie). `"finie": "AAAA-MM-JJ"` sur une boucle coche ses quêtes une fois et la range dans « Terminé ».

`quetes.js` et `ensembles.js` sont des relevés de décembre 2026, à corriger à la main (une quête ou une pièce par ligne).

### Sauvegarde

Tout ce que Blizzard ne redonnera pas (listes de personnages, journal, VH jour par jour, réputation par partie, sac
connu, créneaux de jeu, tournois, suivi de l'hôtel des ventes) est dans le volume `donnees` : un `docker compose down -v` ou un changement de serveur l'effacerait.
Le serveur en fait donc une copie chaque jour (`sauvegarde.js`, sans dépendance) :

- au démarrage puis toutes les heures, s'il manque celle du jour (heure de Paris) : `armurerie-AAAA-MM-JJ.json.gz`,
  tous les fichiers JSON de `/data` compressés en un seul ; quelques dizaines de Ko ;
- dans `SAUVEGARDE_DIR` (`/sauvegardes` dans le conteneur, dossier `sauvegardes/` du dépôt sur l'hôte, ignoré par
  git) ; les 14 dernières sont gardées. Rien sans `SAUVEGARDE_DIR` (développement local) ;
- une erreur (dossier non inscriptible…) est écrite une fois dans le journal du conteneur, sans gêner le reste.

À faire une fois sur l'hôte, avant le premier `docker compose up` qui le monte (sans quoi Docker le crée en root et le
conteneur, qui tourne en uid 1000, ne peut pas y écrire) :

```sh
mkdir -p sauvegardes && setfacl -m u:1000:rwx sauvegardes
```

Le dossier survit à `docker compose down -v`, pas à un `git clean -x` : le copier ailleurs de temps en temps.

Restaurer une copie, serveur arrêté :

```sh
docker compose stop
docker compose run --rm armurerie node sauvegarde.js liste /sauvegardes/armurerie-2026-12-08.json.gz
docker compose run --rm armurerie node sauvegarde.js restaurer /sauvegardes/armurerie-2026-12-08.json.gz
docker compose start
```

`restaurer` réécrit les fichiers de la copie dans `/data` ; les autres n'y sont pas touchés.
