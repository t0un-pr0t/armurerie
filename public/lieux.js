/*
 * Donjons et raids de WoW Forever, pour les pages « Partir en donjon », « Partir en raid » et les conseils de groupe (groupe.js).
 *   niveaux, taille : l'outil de recherche de groupe du jeu ; entree : niveau qu'il faut pour entrer ;
 *   source : son nom anglais dans les listes d'objets (data/bis), aile : les noms anglais des boss de cette aile (provenances.js) ;
 *   ennemis : les familles de monstres (GENRES), pour les contrôles de foule ;
 *   besoins : [outil de groupe.js, qui, pourquoi], relevés dans les guides de Warcraft Tavern (warcrafttavern.com/forever/guides,
 *   31 décembre 2026) ; un quatrième élément, vrai : utile sans être gênant ;
 *   terre : l'entrée est chez cette faction ; image : peinture de public/lieux (outils/lieux.js), ancre : sa partie à montrer.
 * Noms français : tables du jeu (Map, AreaTable, DungeonEncounter), et Wowhead pour les monstres qui n'y sont pas.
 * Fonctionne dans Node (serveur, tests) et dans le navigateur (window.Lieux).
 */
(function (racine) {
  'use strict';

  const GENRES = { humanoides: 'humanoïdes', betes: 'bêtes', morts: 'morts-vivants', demons: 'démons', elementaires: 'élémentaires', draconiens: 'draconiens', mecaniques: 'machines' };
  // Du plus bas au plus haut niveau. Sans taille : cinq joueurs, un tank et un soigneur
  const DONJONS = [
    { id: 'ragefeu', nom: 'Gouffre de Ragefeu', niveaux: [13, 18], entree: 10, zone: 'Orgrimmar', terre: 'horde', image: 'ragefeu', ancre: 0.5, source: 'Ragefire Chasm', ennemis: ['humanoides'] },
    { id: 'thanes', nom: 'La salle des Thanes', niveaux: [13, 20], zone: 'Forgefer', terre: 'alliance', image: 'thanes', ancre: 0.5, source: 'Hall of Thanes', ennemis: ['humanoides', 'morts'], besoins: [
      ['malediction', 'Faldrim Courbenclume', 'Pendant dix minutes, le tank frappe et incante 20 % moins vite.', true],
      ['peur', 'Durgen Mornemartel', 'Il fait fuir tout le groupe : videz la salle avant de l’engager.']] },
    { id: 'lordaeron', nom: 'Ruines de Lordaeron', niveaux: [15, 22], zone: 'Clairières de Tirisfal', terre: 'horde', image: 'lordaeron', ancre: 0.58, source: 'Ruins of Lordaeron', ennemis: ['morts', 'betes'], besoins: [
      ['maladie', 'les goules', 'La peste des goules dure 30 minutes : moins de dégâts et des pas plus lents.'],
      ['interruption', 'L’Abandonné, Rath’mael', 'Un drain de vie sur le tank, puis des flammes sous la mêlée.'],
      ['poison', 'Croc-Flétri, Viktor le Vil', 'Sur le tank seulement.', true]] },
    { id: 'lamentations', nom: 'Cavernes des Lamentations', niveaux: [15, 24], entree: 10, zone: 'Les Tarides', image: 'lamentations', ancre: 0.42, source: 'Wailing Caverns', ennemis: ['betes', 'humanoides'], besoins: [
      ['interruption', 'Dame Anacondra, Seigneur Pythas', 'Les seigneurs du Croc endorment le groupe et se soignent.']] },
    { id: 'mortemines', nom: 'Mortemines', niveaux: [17, 26], entree: 10, zone: 'Marche de l’Ouest', image: 'mortemines', ancre: 0.44, source: 'Deadmines', ennemis: ['humanoides'] },
    { id: 'ombrecroc', nom: 'Donjon d’Ombrecroc', niveaux: [20, 30], entree: 11, zone: 'Forêt des Pins argentés', image: 'ombrecroc', ancre: 0.36, source: 'Shadowfang Keep', ennemis: ['betes', 'humanoides', 'morts'] },
    { id: 'brassenoire', nom: 'Profondeurs de Brassenoire', niveaux: [24, 32], entree: 15, zone: 'Orneval', image: 'brassenoire', ancre: 0.42, source: 'Blackfathom Deeps', ennemis: ['humanoides'] },
    { id: 'prison', nom: 'Prison de Hurlevent', niveaux: [24, 32], entree: 15, zone: 'Hurlevent', terre: 'alliance', image: 'prison', ancre: 0.46, source: 'Stockade', ennemis: ['humanoides'] },
    { id: 'paluns', nom: 'Excavations : les Paluns', niveaux: [26, 33], zone: 'Les Paluns', image: 'paluns', ancre: 0.55, source: 'Excavation Site', ennemis: ['betes', 'draconiens', 'humanoides'], besoins: [
      ['maladie', 'les monstres', 'Plaies infectées, venin des Hautes-terres : à soigner tout de suite.'],
      ['peur', 'Dent-Sombre', 'Il fait fuir le groupe au milieu des raptors cachés.'],
      ['interruption', 'Horreur des hautes-terres', 'Elle se régénère si on la laisse faire.'],
      ['poison', 'les araignées', 'Elles s’ajoutent aux saignements des raptors.', true],
      ['malediction', 'les orcs', 'Une malédiction de faiblesse.', true]] },
    { id: 'dalaran', nom: 'Cité de Dalaran', niveaux: [28, 35], zone: 'Montagnes d’Alterac', image: 'dalaran', ancre: 0.7, source: 'City of Dalaran', ennemis: ['morts', 'elementaires'], besoins: [
      ['malediction', 'Lyn l’Ignoré', 'Une fois sur deux, le tank se blesse en frappant.']] },
    { id: 'gnomeregan', nom: 'Gnomeregan', niveaux: [29, 38], entree: 19, zone: 'Dun Morogh', terre: 'alliance', image: 'gnomeregan', ancre: 0.5, source: 'Gnomeregan', ennemis: ['humanoides', 'mecaniques'] },
    { id: 'kraal', nom: 'Kraal de Tranchebauge', niveaux: [29, 38], entree: 25, zone: 'Les Tarides', image: 'kraal', ancre: 0.52, source: 'Razorfen Kraul', ennemis: ['humanoides', 'betes'] },
    { id: 'monastere-cimetiere', nom: 'Monastère écarlate', partie: 'Cimetière', niveaux: [30, 38], entree: 20, zone: 'Clairières de Tirisfal', terre: 'horde', image: 'monastere', ancre: 0.62, source: 'Scarlet Monastery', ennemis: ['morts', 'humanoides'],
      aile: ['Interrogator Vishas', 'Bloodmage Thalnos', 'Azshir the Sleepless', 'Fallen Champion', 'Ironspine'] },
    { id: 'monastere-bibliotheque', nom: 'Monastère écarlate', partie: 'Bibliothèque', niveaux: [33, 41], entree: 20, zone: 'Clairières de Tirisfal', terre: 'horde', image: 'monastere', ancre: 0.62, source: 'Scarlet Monastery', ennemis: ['humanoides', 'betes'],
      aile: ['Houndmaster Loksey', 'Arcanist Doan'] },
    { id: 'submergee', nom: 'La cité Submergée', niveaux: [35, 42], zone: 'Vallée de Strangleronce', image: 'submergee', ancre: 0.44, source: 'Drowned City', ennemis: ['humanoides', 'elementaires', 'betes'], besoins: [
      ['peur', 'les monstres', 'Ils dispersent le groupe vers les paquets voisins.']] },
    { id: 'monastere-armurerie', nom: 'Monastère écarlate', partie: 'Armurerie', niveaux: [36, 44], entree: 20, zone: 'Clairières de Tirisfal', terre: 'horde', image: 'monastere', ancre: 0.62, source: 'Scarlet Monastery', ennemis: ['humanoides'], aile: ['Herod', 'Scarlet Defender', 'Scarlet Myrmidon'] },
    { id: 'souilles', nom: 'Souilles de Tranchebauge', niveaux: [37, 46], entree: 35, zone: 'Les Tarides', image: 'souilles', ancre: 0.46, source: 'Razorfen Downs', ennemis: ['morts', 'humanoides'], besoins: [
      ['interruption', 'Amnennar le Porte-Froid', 'Interrompu, son givre ne pose plus de problème.'],
      ['malediction', 'Tuten’kash', 'La plupart des groupes s’en passent.', true],
      ['poison', 'Tuten’kash', 'La plupart des groupes s’en passent.', true]] },
    { id: 'monastere-cathedrale', nom: 'Monastère écarlate', partie: 'Cathédrale', niveaux: [38, 46], entree: 20, zone: 'Clairières de Tirisfal', terre: 'horde', image: 'monastere', ancre: 0.62, source: 'Scarlet Monastery', ennemis: ['humanoides'],
      aile: ['High Inquisitor Fairbanks', 'Scarlet Commander Mograine', 'High Inquisitor Whitemane', 'Scarlet Champion', 'Scarlet Centurion'] },
    { id: 'kroldok', nom: 'Bastion Krol’dok', niveaux: [40, 47], taille: 10, tanks: [1, 2], soigneurs: [2, 3], zone: 'Rives Claires', image: 'kroldok', ancre: 0.6, source: 'Krol\'dok', ennemis: ['humanoides'], besoins: [
      ['peur', 'Dresseuse Ashka', 'Elle envoie le groupe courir dans la moitié du donjon : videz les alentours.'],
      ['magie', 'Nar’gurk', 'Ses démonistes posent beaucoup de dégâts sur la durée.']] },
    { id: 'uldaman', nom: 'Uldaman', niveaux: [41, 51], entree: 30, zone: 'Terres ingrates', image: 'uldaman', ancre: 0.5, source: 'Uldaman', ennemis: ['humanoides'] },
    { id: 'zulfarrak', nom: 'Zul’Farrak', niveaux: [44, 54], entree: 39, zone: 'Tanaris', image: 'zulfarrak', ancre: 0.57, source: 'Zul\'Farrak', ennemis: ['humanoides', 'morts'] },
    { id: 'maraudon', nom: 'Maraudon', niveaux: [46, 55], entree: 25, zone: 'Désolace', image: 'maraudon', ancre: 0.42, source: 'Maraudon', ennemis: ['elementaires', 'humanoides', 'betes'] },
    { id: 'alcaz', nom: 'Prison d’Alcaz', niveaux: [48, 55], zone: 'Marécage d’Âprefange', image: 'alcaz', ancre: 0.58, source: 'Alcaz Prison', ennemis: ['humanoides', 'draconiens'], besoins: [
      ['interruption', 'Maîtresse des marées Ca’zass, L’Interrogateur', 'Des volées de givre et des métamorphoses, puis un drain de vie.'],
      ['peur', 'Rugiflamme', 'Le dragon que devient Zarla fait fuir le groupe.']] },
    { id: 'temple', nom: 'Temple englouti', niveaux: [50, 60], entree: 45, zone: 'Marais des Chagrins', image: 'temple', ancre: 0.5, source: 'Atal\'Hakkar', alias: ['Sunken Temple'], ennemis: ['humanoides', 'draconiens'] },
    { id: 'rochenoire', nom: 'Profondeurs de Rochenoire', niveaux: [52, 60], entree: 42, zone: 'Mont Rochenoire', image: 'rochenoire', ancre: 0.42, source: 'Blackrock Depths', ennemis: ['humanoides', 'betes', 'elementaires', 'mecaniques'] },
    { id: 'haches-est', nom: 'Haches-Tripes', partie: 'Est', niveaux: [54, 60], entree: 31, zone: 'Féralas', image: 'haches', ancre: 0.4, source: 'Dire Maul', ennemis: ['demons', 'elementaires'],
      aile: ['Pusillin', 'Lethtendris', 'Pimgib', 'Hydrospawn', 'Zevrim Thornhoof', 'Alzzin the Wildshaper', 'Isalien', 'Phase Lasher'], besoins: [
        ['interruption', 'Lethtendris, Pusillin', 'Trait du Vide, volée de traits de l’ombre : interrompue, elle ne pose pas de problème.'],
        ['malediction', 'Lethtendris', 'Malédictions des langages et des épines.'],
        ['magie', 'Lethtendris', 'Son immolation.', true]] },
    { id: 'bas-pic', nom: 'Pic Rochenoire', partie: 'Bas du pic', niveaux: [55, 60], entree: 48, zone: 'Mont Rochenoire', image: 'pic', ancre: 0.38, source: 'Blackrock Spire', ennemis: ['humanoides', 'betes'],
      aile: ['Highlord Omokk', 'Shadow Hunter Vosh\'gajin', 'War Master Voone', 'Mother Smolderweb', 'Urok Doomhowl', 'Quartermaster Zigris', 'Gizrul the Slavener', 'Halycon', 'Overlord Wyrmthalak', 'Mor Grayhoof',
        'Spirestone Battle Lord', 'Spirestone Butcher', 'Spirestone Lord Magus', 'Bannok Grimaxe', 'Ghok Bashguud', 'Crystal Fang', 'Burning Felguard'], besoins: [
        ['poison', 'Matriarche Couveuse', 'Son venin étourdit le groupe. Sans soin du poison, gardez les poches de venin de ses araignées.']] },
    { id: 'noiregueules', nom: 'Repaire des Noiregueules', niveaux: [55, 60], zone: 'Azshara', image: 'noiregueules', ancre: 0.6, source: 'Blackmaw Hold', ennemis: ['humanoides', 'betes', 'demons'], besoins: [
      ['peur', 'Diablaan l’Enfermeur, Flétrigueule', 'Tous deux font fuir le groupe : videz la salle avant.'],
      ['interruption', 'Béhémoth noiregueule, Ancien chaman crin-de-sang', 'Un rugissement qui étourdit, une chaîne d’éclairs.'],
      ['maladie', 'Flétrigueule', 'Il en pose pendant tout le combat.']] },
    { id: 'haches-nord', nom: 'Haches-Tripes', partie: 'Nord', niveaux: [56, 60], entree: 31, zone: 'Féralas', image: 'haches', ancre: 0.4, source: 'Dire Maul', ennemis: ['humanoides'],
      aile: ['Guard Mol\'dar', 'Stomper Kreeg', 'Guard Fengus', 'Guard Slip\'kik', 'Captain Kromcrush', 'Cho\'Rush the Observer', 'King Gordok', 'Gordok Tribute'] },
    { id: 'haches-ouest', nom: 'Haches-Tripes', partie: 'Ouest', niveaux: [56, 60], entree: 31, zone: 'Féralas', image: 'haches', ancre: 0.4, source: 'Dire Maul', ennemis: ['morts', 'demons', 'elementaires'],
      aile: ['Tendris Warpwood', 'Ironbark Protector', 'Magister Kalendris', 'Tsu\'zee', 'Illyanna Ravenoak', 'Immol\'thar', 'Prince Tortheldrin', 'Lord Hel\'nurath'], besoins: [
        ['interruption', 'Magistère Kalendris', 'Attaque mentale et Fouet mental.'],
        ['ombre', 'Magistère Kalendris', 'C’est un prêtre de l’ombre.', true]] },
    { id: 'faconneur', nom: 'La terrasse du Façonneur', niveaux: [58, 60], zone: 'Cratère d’Un’Goro', image: 'faconneur', ancre: 0.6, source: 'Shaper\'s Terrace', ennemis: ['betes', 'humanoides', 'elementaires'], besoins: [
      ['peur', 'Titanosaure', 'Il fait fuir le groupe : le combat devient très simple avec un totem de Séisme.'],
      ['interruption', 'Sabot-Tonnerre', 'Ses éclairs se coupent.'],
      ['poison', 'Crête-venin, Vitrix', 'Crête-venin empoisonne tout le groupe, encore et encore.'],
      ['nature', 'Sabot-Tonnerre', 'À défaut d’interruption.', true]] },
    { id: 'scholomance', nom: 'Scholomance', niveaux: [58, 60], entree: 33, zone: 'Maleterres de l’Ouest', image: 'scholomance', ancre: 0.46, source: 'Scholomance', ennemis: ['morts', 'humanoides'], besoins: [
      ['interruption', 'Instructrice Malicia', 'Interrompue, elle ne fait presque rien.'],
      ['malediction', 'Kirtonos le Héraut', 'Sous sa forme humaine, il maudit le groupe.']] },
    { id: 'stratholme-porte', nom: 'Stratholme', partie: 'Grande porte', niveaux: [58, 60], entree: 37, zone: 'Maleterres de l’Est', image: 'stratholme', ancre: 0.44, source: 'Stratholme', ennemis: ['morts', 'humanoides'],
      aile: ['Skul', 'The Unforgiven', 'Hearthsinger Forresten', 'Postmaster Malown', 'Timmy the Cruel', 'Crimson Hammersmith', 'Cannon Master Willey', 'Archivist Galford', 'Grand Crusader Dathrohan', 'Balnazzar', 'Malor the Zealous', 'Ezra Grimm', 'Sothon and Jarien\'s Heirlooms'], besoins: [
        ['entraves', 'Postier Malown', 'Ses trois facteurs ne craignent que les Entraves et le Renvoi des morts-vivants.', true]] },
    { id: 'stratholme-service', nom: 'Stratholme', partie: 'Porte de service', niveaux: [58, 60], entree: 37, zone: 'Maleterres de l’Est', image: 'stratholme', ancre: 0.44, source: 'Stratholme', ennemis: ['morts'],
      aile: ['Nerub\'enkan', 'Stonespine', 'Black Guard Swordsmith', 'Baroness Anastari', 'Maleki the Pallid', 'Magistrate Barthilas', 'Ramstein the Gorger', 'Baron Rivendare'], besoins: [
        ['malediction', 'Baronne Anastari', 'Elle maudit, réduit au silence et possède un membre du groupe.']] },
    { id: 'sommet-pic', nom: 'Pic Rochenoire', partie: 'Sommet du pic', niveaux: [59, 60], entree: 48, taille: 10, tanks: [1, 2], soigneurs: [2, 3], acces: 'Accès à débloquer avant d’y aller.', zone: 'Mont Rochenoire', image: 'pic', ancre: 0.38, source: 'Blackrock Spire', ennemis: ['betes', 'humanoides', 'draconiens'],
      aile: ['Pyroguard Emberseer', 'Solakar Flamewreath', 'Goraluk Anvilcrack', 'Warchief Rend Blackhand', 'Gyth', 'The Beast', 'General Drakkisath', 'Lord Valthalak', 'Jed Runewatcher'] },
  ];

  // Raids : tanks et soigneurs, de tant à tant, en tout et par boss ; ordre du guide
  const RAIDS = [
    { id: 'saisons', nom: 'Les profondeurs des Saisons', niveaux: [60, 60], taille: 10, tanks: [2, 2], soigneurs: [2, 3], zone: 'Berceau-de-l’Hiver', image: 'saisons', ancre: 0.66, source: 'Barrow Deeps',
      acces: 'Les quatre derniers boss demandent la Broche des Gardiens.', boss: [
        { nom: 'Froidhurle', tanks: [2, 2], soigneurs: [2, 2], note: 'Les tanks se relaient. Trop de mêlée rend le combat difficile.' },
        { nom: 'Ancien Griffe-nouée', tanks: [1, 2], soigneurs: [2, 2], note: 'Le second tank ramasse les renforts. Il faut des dégâts rapides sur les totems.' },
        { nom: 'Khalith la Tisseffroi', tanks: [1, 1], soigneurs: [2, 2], besoins: ['poison', 'ralentissement'], note: 'Ralentie en permanence, et le poison à soigner sur tout le raid : un totem ne couvre que son groupe.' },
        { nom: 'Puits du chagrin', tanks: [1, 1], soigneurs: [2, 2], besoins: ['givre'], note: 'Beaucoup de dégâts tout le temps : le second tank passe en dégâts.' },
        { nom: 'Améthrax', tanks: [2, 2], soigneurs: [2, 2], note: 'Un tank devant, un tank derrière, et ils échangent.' },
        { nom: 'Del’lynar Chantebois', tanks: [2, 2], soigneurs: [2, 2], note: 'Trois joueurs entre le boss et le tank réduisent les dégâts de son orbe.' },
        { nom: 'Tourment des Sayaads', tanks: [2, 2], soigneurs: [2, 2], besoins: ['ombre'], note: 'Deux boss à tenir loin l’un de l’autre.' },
        { nom: 'Sonya Sanctombre', tanks: [2, 2], soigneurs: [2, 3], besoins: ['ombre'], note: 'Les tanks se relaient. Il faudra la ressusciter pour atteindre Umbrinoth.' },
        { nom: 'Umbrinoth', tanks: [1, 1], soigneurs: [3, 3], besoins: ['malediction', 'magie', 'ombre', 'feu', 'interruption', 'etourdissement', 'resurrection'], note: 'Sa Marque funeste tue si personne ne la lève. Un sort de résurrection sur Sonya ouvre le combat.' }] },
    { id: 'hyjal', nom: 'Sommet d’Hyjal', niveaux: [60, 60], taille: 20, tanks: [2, 2], soigneurs: [4, 5], zone: 'Mont Hyjal', image: 'hyjal', ancre: 0.6, source: 'Hyjal Summit', boss: [
      { nom: 'Bandalar, gardien du sommet', tanks: [2, 2], soigneurs: [4, 5], besoins: ['magie', 'nature', 'zone'], note: 'Un tank sur le boss, l’autre sur les renforts.' },
      { nom: 'Vieux Sombrerôdeur', tanks: [2, 2], soigneurs: [5, 5], besoins: ['nature'], note: 'Le raid entier prend de gros dégâts.' },
      { nom: 'Bataillon perdu dans le temps', tanks: [2, 2], soigneurs: [4, 5], besoins: ['magie', 'malediction', 'poison', 'zone'], note: 'Trois boss, dont deux à la fois.' },
      { nom: 'Sylvestris et Voltombre', tanks: [2, 2], soigneurs: [4, 5], besoins: ['malediction', 'nature'], note: 'Deux cibles à la fois.' },
      { nom: 'Prêtresse de l’éclipse', tanks: [2, 2], soigneurs: [5, 5], besoins: ['magie', 'ombre'], note: 'Les dissipations sont indispensables. Les tanks se relaient.' },
      { nom: 'La restauration d’Ala’ro', tanks: [2, 3], soigneurs: [5, 5], besoins: ['magie', 'poison', 'maladie', 'malediction'], note: 'Des vagues de renforts, et toutes les sortes d’affaiblissements.' },
      { nom: 'Pisteur Mortebrise', tanks: [2, 2], soigneurs: [4, 5], besoins: ['givre'], note: 'Une seule cible. C’est ici que les chasseurs apprennent le Tir tranquillisant.' },
      { nom: 'Ancien de la putréfaction', tanks: [2, 2], soigneurs: [5, 5], besoins: ['maladie', 'nature'], note: 'Les tanks se relaient : il réduit les soins reçus.' },
      { nom: 'Gharalis l’Abyssal', tanks: [2, 2], soigneurs: [4, 5], note: 'Une seule cible, beaucoup de soins sur le raid.' },
      { nom: 'Kathris la Hantée', tanks: [1, 1], soigneurs: [4, 4], besoins: ['interruption', 'peur', 'ombre', 'ralentissement', 'etourdissement', 'zone'], note: 'Une course aux dégâts : ralentir et étourdir ses renforts est obligatoire.' },
      { nom: 'Conseil des Épines', tanks: [2, 4], soigneurs: [4, 5], besoins: ['magie', 'poison', 'purge', 'frenesie', 'interruption'], note: 'Quatre boss. Il faut un chasseur qui a appris le Tir tranquillisant sur Mortebrise.' },
      { nom: 'Nythus le Ligerêve', tanks: [2, 2], soigneurs: [4, 5], besoins: ['nature'], note: 'Les tanks se relaient.' },
      { nom: 'Le roi sauvage', tanks: [2, 2], soigneurs: [4, 5], besoins: ['poison', 'magie', 'nature', 'peur'], note: 'Les chamans y brillent : purification du poison, séisme et résistance à la Nature.' }] },
    { id: 'onyxia', nom: 'Repaire d’Onyxia', niveaux: [60, 60], taille: 40, tanks: [2, 3], soigneurs: [6, 8], zone: 'Marécage d’Âprefange', image: 'onyxia', ancre: 0.6, source: 'Onyxia\'s Lair',
      acces: 'Il faut l’amulette Drakefeu, au bout de la suite de quêtes.', boss: [
        { nom: 'Onyxia', tanks: [2, 3], soigneurs: [6, 8], besoins: ['peur', 'zone', 'feu', 'distance'], note: 'Un tank sur elle, un ou deux sur les dragonnets. Elle passe une partie du combat en l’air : plus de distance que de mêlée.' }] },
  ];
  for (const r of RAIDS) r.raid = true;
  const TOUS = [...DONJONS, ...RAIDS];
  for (const l of TOUS) Object.assign(l, { taille: l.taille || 5, tanks: l.tanks || [1, 1], soigneurs: l.soigneurs || [1, 1], besoins: l.besoins || [], titre: l.partie ? `${l.nom} : ${l.partie}` : l.nom });
  const lieu = (id) => TOUS.find((l) => l.id === id) || null;

  const Lieux = { DONJONS, RAIDS, GENRES, TOUS, lieu };
  racine.Lieux = Lieux;
  if (typeof module !== 'undefined' && module.exports) module.exports = Lieux;
})(typeof window !== 'undefined' ? window : globalThis);
