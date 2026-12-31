/*
 * Réputations utiles au niveau 60 de Forever : comment chacune se gagne, ce qu'elle vend à chaque métier, et ce qui la distingue
 * des autres. État du jeu au 31 décembre 2026 (version 1.60.1) : à revoir quand un raid ouvre.
 * Recettes, compétences, rangs et effets : tables du jeu (wago.tools) et infobulles françaises de Wowhead. Points à gagner et
 * vendeurs : guides de ConquestCapped et de RankedBoost.
 * Fonctionne dans Node (tests, serveur) et dans le navigateur (window.ReputationsDonnees).
 */
(function (racine) {
  'use strict';

  // Ce qu'une faction vend : rang demandé, métier (null : à acheter sans métier) et compétence, objet à montrer (l'objet
  // fabriqué ou, pour un enchantement, sa formule), nom, qualité, icône, effet. En plus : spe (spécialisation demandée), pour
  // (rôles à qui il sert ; sans lui, tout le monde), armure, classe (qui peut le manier), lie (lié quand ramassé : ne se vend pas),
  // cout (dans la monnaie de la faction ; sans lui, quelques pièces d'or)
  const g = (rang, metier, niveau, id, nom, qualite, icone, effet, plus) => ({ rang, metier, niveau, id, nom, qualite, icone, effet, ...plus });

  // Faction : nom, article (son nom dans une phrase) et vendeur (un texte, ou [Alliance, Horde]), depart (points d'un nouveau personnage,
  // 0 : Neutre), raid (ne se gagne guère qu'en raid), comment, atout (ce qu'elle a de plus que n'importe quelle autre), monnaie, conseils et gains.
  // Conseil d'un métier (« * » : sans métier) : rang où s'arrêter, interet de 0,5 à 5, texte, contre (ce qu'elle a de plus que
  // telle autre, quand les chiffres ne le disent pas), et ce que change une spécialisation (spe).
  const PARTOUT = 'des recettes qui servent partout, quand celles du Cercle cénarien misent sur les résistances';
  const ARMES = { interet: 3.5, contre: { cenarien: PARTOUT, argent: "des armes, quand l'Aube d'argent vend de l'armure" } };
  const FACTIONS = [
    {
      id: 'commerce', nom: ["Administration commerciale d'Azeroth", 'Transports logistiques Durotar'],
      article: ["l'Administration commerciale d'Azeroth", 'les Transports logistiques Durotar'], depart: 0,
      atout: 'trois quêtes suffisent', monnaie: 'Faveurs',
      comment: "Trois quêtes, une seule fois chacune, mènent droit à Honoré : une première Caisse détournée remplie (2 000 points), trois autres (3 000), puis " +
        "trois commissions livrées (4 000). Caisses et commissions tombent partout, ou s'achètent à l'hôtel des ventes : une soirée suffit. Chaque recette se paie " +
        "ensuite en Faveurs marchandes. Une caisse d'artisan remplie en rapporte 20, ou 40 si elle demande des produits fabriqués : ne prenez que les recettes qui " +
        "vous servent.",
      vendeur: ['Camp des Trois chemins, Les Carmines (10, 72) : un vendeur par métier.', 'Camp à côté de La Croisée, Les Tarides (50, 29) : un vendeur par métier.'],
      conseils: {
        Alchemy: { rang: 'HONORED', interet: 5, texte: "La seule faction qui vende de l'alchimie en nombre : quinze élixirs et potions à Honoré, d'autres dès " +
          "Amical, à boire en raid ou à vendre. Rien de plus au-delà d'Honoré : arrêtez-vous là." },
        Enchanting: { rang: 'HONORED', interet: 5, texte: "La plus grosse réserve de formules : armes à deux mains, brassards, gants, cape et main gauche à Honoré, " +
          "et les seuls enchantements de collier du jeu dès Amical. Rien de plus au-delà d'Honoré." },
        Engineering: { rang: 'HONORED', interet: 5, texte: "La seule faction ouverte qui vende des schémas d'ingénierie : gadgets, bijou et arme de jet. Rien de " +
          "plus au-delà d'Honoré." },
        Blacksmithing: { rang: 'HONORED', interet: 4, texte: "Le thorium enrichi d'un tank, le Glaive en légionite et un marteau de forgeron qui se lance : des " +
          "pièces à forger pour vous-même, liées dès leur création." },
        Leatherworking: { rang: 'HONORED', interet: 1, texte: "Un seul patron sert encore au niveau 60, le Renfort d'armure robuste mystique ; les autres " +
          "s'arrêtent au niveau 50. À prendre en passant, puisque trois quêtes suffisent." },
        Tailoring: { rang: 'FRIENDLY', interet: 1, texte: "Un sac de composants de 14 cases ; les habits, eux, s'arrêtent à 235 de Couture." },
        Cooking: { rang: 'HONORED', interet: 0.5, texte: 'Le Frappé pernicieux et ses 20 Esprit.' },
      },
      gains: [
        g('FRIENDLY', 'Alchemy', 175, 250341, 'Élixir magesang supérieur', 'COMMON', 'inv_potion_168',
          '20 mana toutes les 5 s, 30 min', { pour: 'sorts soins', cout: 120 }),
        g('FRIENDLY', 'Alchemy', 195, 250333, 'Élixir des clercs supérieur', 'COMMON', 'inv_potion_150',
          "Jusqu'à 40 aux soins, 30 min", { pour: 'soins', cout: 120 }),
        g('FRIENDLY', 'Alchemy', 200, 250335, 'Élixir de robustesse supérieure', 'COMMON', 'inv_potion_45',
          '400 points de vie, 30 min', { pour: 'tank', cout: 120 }),
        g('FRIENDLY', 'Alchemy', 245, 250953, 'Potion de feu draconique', 'COMMON', 'inv_potion_33',
          '280 dégâts de feu dans un cône, puis 35 toutes les 2 s', { cout: 120 }),
        g('HONORED', 'Alchemy', 300, 250351, 'Élixir du grizzly', 'COMMON', 'inv_potion_160',
          '25 Force et 2 % de critique, 30 min', { pour: 'physique tank', cout: 240 }),
        g('HONORED', 'Alchemy', 290, 250943, 'Potion de frénésie majeure', 'COMMON', 'inv_potione_6',
          "80 de puissance d'attaque, 30 s", { pour: 'physique', cout: 240 }),
        g('HONORED', 'Alchemy', 275, 250350, 'Élixir de férocité', 'COMMON', 'inv_potion_161',
          '18 Force et 18 Agilité, 30 min', { pour: 'physique tank', cout: 180 }),
        g('HONORED', 'Alchemy', 275, 250328, 'Élixir de ruse', 'COMMON', 'inv_potion_166',
          '25 Agilité et 25 Intelligence, 30 min', { cout: 180 }),
        g('HONORED', 'Alchemy', 250, 250329, 'Élixir de la phalange', 'COMMON', 'trade_alchemy_dpotion_a25',
          "400 points de vie et 500 d'armure, 30 min", { pour: 'tank', cout: 180 }),
        g('HONORED', 'Alchemy', 285, 250937, "Potion d'explosion de sorts majeure", 'COMMON', 'inv_potione_4',
          '47 aux dégâts des sorts, 30 s', { pour: 'sorts', cout: 180 }),
        g('HONORED', 'Alchemy', 280, 250337, 'Élixir de la chouette', 'COMMON', 'inv_potion_164',
          '25 Intelligence et 2 % de critique, 30 min', { pour: 'sorts soins', cout: 180 }),
        g('HONORED', 'Alchemy', 275, 250338, 'Élixir des sages', 'COMMON', 'inv_potion_165',
          '25 Esprit et 2 % de critique, 30 min', { pour: 'sorts soins', cout: 180 }),
        g('HONORED', 'Alchemy', 275, 250348, 'Élixir de la baleine', 'COMMON', 'inv_potion_163',
          '25 Esprit et 2 % de critique, 30 min', { pour: 'sorts soins', cout: 180 }),
        g('HONORED', 'Alchemy', 280, 250949, 'Potion de soigneur majeure', 'COMMON', 'inv_potione_2',
          '88 aux soins, 30 s', { pour: 'soins', cout: 180 }),
        g('HONORED', 'Alchemy', 285, 250336, 'Élixir de régénération maudite', 'COMMON', 'trade_alchemy_dpotion_a22',
          '9 points de vie et 10 mana toutes les 5 s, 30 min', { pour: 'sorts soins', cout: 180 }),
        g('HONORED', 'Alchemy', 285, 250343, 'Élixir de puissance de la nature', 'COMMON', 'inv_potion_97',
          '40 aux dégâts de Nature, 30 min', { pour: 'sorts', classe: 'druid shaman', cout: 180 }),
        g('HONORED', 'Alchemy', 280, 250954, "Potion de purge d'élémentaires", 'COMMON', 'inv_alchemy_80_potion02blue',
          '105 aux dégâts des sorts contre les élémentaires, 5 min', { pour: 'sorts', cout: 180 }),
        g('HONORED', 'Alchemy', 275, 250950, 'Potion de sang envenimé', 'COMMON', 'inv_potion_19',
          'Vos saignements reçus propagent un poison : 325 dégâts par dose', { pour: 'tank', cout: 180 }),
        g('HONORED', 'Alchemy', 265, 250951, 'Potion de brume caustique', 'COMMON', 'trade_alchemy_dpotion_c26',
          'Nuage de 12 s : 31 à 35 dégâts de Nature par seconde', { cout: 180 }),
        g('FRIENDLY', 'Enchanting', 210, 249504, 'Collier : Agilité', 'UNCOMMON', 'inv_misc_note_01',
          '5 Agilité sur un collier', { pour: 'physique tank', cout: 120 }),
        g('FRIENDLY', 'Enchanting', 210, 249496, 'Collier : Force', 'UNCOMMON', 'inv_misc_note_01',
          '5 Force sur un collier', { pour: 'physique tank', cout: 120 }),
        g('FRIENDLY', 'Enchanting', 210, 249502, 'Collier : Puissance des sorts', 'UNCOMMON', 'inv_misc_note_01',
          '6 aux dégâts et aux soins sur un collier', { pour: 'sorts', cout: 120 }),
        g('FRIENDLY', 'Enchanting', 210, 249503, 'Collier : Pouvoir de guérison', 'UNCOMMON', 'inv_misc_note_01',
          '11 aux soins sur un collier', { pour: 'soins', cout: 120 }),
        g('FRIENDLY', 'Enchanting', 210, 249505, 'Collier : Déviation', 'UNCOMMON', 'inv_misc_note_01',
          '5 Défense sur un collier', { pour: 'tank', cout: 120 }),
        g('FRIENDLY', 'Enchanting', 220, 249510, 'Plastron : Absorption', 'UNCOMMON', 'inv_misc_note_01',
          "Une chance sur quatre d'absorber 50 dégâts, toutes les 5 s", { pour: 'tank', cout: 120 }),
        g('HONORED', 'Enchanting', 300, 249526, 'Arme 2M : Pouvoir de guérison renforcé', 'UNCOMMON', 'inv_misc_note_01',
          '100 aux soins et 34 aux dégâts', { pour: 'soins', cout: 240 }),
        g('HONORED', 'Enchanting', 300, 274394, 'Arme 2M : Explosion de sort', 'RARE', 'inv_enchant_formulasuperior_01',
          '65 de puissance des sorts', { pour: 'sorts', cout: 240 }),
        g('HONORED', 'Enchanting', 300, 249525, 'Arme 2M : Puissance des sorts renforcée', 'UNCOMMON', 'inv_misc_note_01',
          '55 aux dégâts et aux soins', { pour: 'sorts soins', cout: 240 }),
        g('HONORED', 'Enchanting', 300, 274401, 'Brassards : Puissance des sorts supérieure', 'RARE', 'inv_enchant_formulasuperior_01',
          '16 aux dégâts des sorts', { pour: 'sorts', cout: 240 }),
        g('HONORED', 'Enchanting', 300, 249538, 'Brassards : Intelligence excellente', 'UNCOMMON', 'inv_misc_note_01',
          '9 Intelligence', { pour: 'sorts soins', cout: 240 }),
        g('HONORED', 'Enchanting', 300, 249539, 'Brassards : Déviation excellente', 'UNCOMMON', 'inv_misc_note_01',
          '9 Défense', { pour: 'tank', cout: 240 }),
        g('HONORED', 'Enchanting', 300, 274398, 'Gants : Force excellente', 'RARE', 'inv_enchant_formulasuperior_01',
          '15 Force', { pour: 'physique tank', cout: 240 }),
        g('HONORED', 'Enchanting', 300, 249534, 'Gants : Puissance arcanique', 'UNCOMMON', 'inv_misc_note_01',
          '20 aux dégâts des Arcanes', { pour: 'sorts', classe: 'druid mage', cout: 240 }),
        g('HONORED', 'Enchanting', 300, 249536, 'Gants : Puissance sacrée', 'UNCOMMON', 'inv_misc_note_01',
          '20 aux dégâts du Sacré', { pour: 'sorts', classe: 'paladin priest', cout: 240 }),
        g('HONORED', 'Enchanting', 300, 249535, 'Gants : Puissance naturelle', 'UNCOMMON', 'inv_misc_note_01',
          '20 aux dégâts de Nature', { pour: 'sorts', classe: 'druid shaman', cout: 240 }),
        g('HONORED', 'Enchanting', 300, 274399, 'Cape : Agilité', 'RARE', 'inv_enchant_formulasuperior_01',
          '5 Agilité', { pour: 'physique tank', cout: 240 }),
        g('HONORED', 'Enchanting', 280, 289560, 'Bottes : Vitesse', 'UNCOMMON', 'inv_misc_note_01',
          '8 % de vitesse de déplacement', { cout: 180 }),
        g('HONORED', 'Enchanting', 300, 274393, 'Main gauche : Sagesse', 'RARE', 'inv_enchant_formulasuperior_01',
          '6 Intelligence et 5 Esprit', { pour: 'sorts soins', cout: 240 }),
        g('HONORED', 'Enchanting', 275, 249385, 'Baguette brillante', 'RARE', 'inv_wand_07',
          'Baguette : 59,6 dégâts par seconde, 7 Intelligence, 9 aux sorts', { pour: 'sorts soins', classe: 'mage priest warlock', lie: true, cout: 180 }),
        g('HONORED', 'Enchanting', 300, 220606, 'Idole du Rêve', 'RARE', 'inv_relics_idolofferocity',
          'Relique de druide : Déchirure dure 2 s de plus', { pour: 'physique tank', classe: 'druid', lie: true, cout: 240 }),
        g('HONORED', 'Enchanting', 300, 228175, 'Libram de la sainte rapidité', 'RARE', 'inv_relics_libramofhope',
          'Relique de paladin : Horion sacré accélère Lumière sacrée de 0,2 s', { pour: 'soins', classe: 'paladin', lie: true, cout: 240 }),
        g('HONORED', 'Enchanting', 300, 228176, 'Totem du tonnerre', 'RARE', 'inv_relics_totemofrebirth',
          'Relique de chaman : 1 % de critique sur Éclair', { pour: 'sorts', classe: 'shaman', lie: true, cout: 240 }),
        g('HONORED', 'Engineering', 250, 260811, "Couteau de l'armée gnome", 'COMMON', 'inv_misc_enggizmos_swissarmy',
          'Clé plate, clé à molette, marteau et pioche en un seul objet', { cout: 270 }),
        g('HONORED', 'Engineering', 250, 260810, 'Parachute jetable SUR-T', 'COMMON', 'inv_misc_cape_11',
          'Ralentit la chute pendant 10 s, 3 charges', { cout: 270 }),
        g('HONORED', 'Engineering', 275, 260812, 'Plumerang', 'RARE', 'inv_eng_mechanicalboomerang',
          "Ramasse à distance le butin d'un cadavre", { cout: 270 }),
        g('HONORED', 'Engineering', 285, 285278, 'Sacoche de bombes en sombrefer', 'UNCOMMON', 'inv_misc_bag_07_black',
          'Arme de jet dont les coups explosent : 4 à 37 dégâts de feu', { pour: 'physique tank', classe: 'hunter rogue warrior', lie: true, cout: 270 }),
        g('HONORED', 'Engineering', 300, 260824, 'Pouletisateur gnome', 'RARE', 'inv_misc_enggizmos_06',
          'Bijou : change la cible en poulet pendant 15 s', { lie: true, cout: 360 }),
        g('HONORED', 'Engineering', 300, 260827, 'Camoufleur 52', 'UNCOMMON', 'inv_misc_enggizmos_04',
          "Invisible jusqu'à 1 min, hors combat", { cout: 360 }),
        g('HONORED', 'Engineering', 300, 260825, 'Planeur gobelin ultraléger', 'UNCOMMON', 'inv_misc_clothscrap_01',
          'Vol plané de 10 s', { cout: 360 }),
        g('HONORED', 'Engineering', 300, 260822, 'Batterie rechargeable super sûre', 'UNCOMMON', 'inv_gizmo_electrifiedether',
          'Rend 3 charges à un appareil SUR-T ou Ev-Lan', { cout: 360 }),
        g('HONORED', 'Blacksmithing', 250, 250614, 'Ceste en thorium', 'RARE', 'inv_gauntlets_11',
          "Pugilat : 36,5 dégâts par seconde, 9 Endurance, 16 de puissance d'attaque", { pour: 'physique', classe: 'druid hunter rogue shaman ' +
            'warrior', lie: true, cout: 90 }),
        g('HONORED', 'Blacksmithing', 250, 250613, 'Plombée en thorium', 'RARE', 'inv_hammer_10',
          'Masse 2M : 47,4 dégâts par seconde, 21 Force, 23 aux sorts', { pour: 'physique', classe: 'druid paladin shaman warrior', lie: true, cout: 90 }),
        g('HONORED', 'Blacksmithing', 270, 285281, 'Marteau de forgeron en arcanite', 'RARE', 'inv_hammer_20',
          'Se lance, étourdit 1 s, et sert de marteau de forgeron', { pour: 'physique tank', classe: 'hunter rogue warrior', lie: true, cout: 90 }),
        g('HONORED', 'Blacksmithing', 300, 250595, 'Cuirasse en thorium enrichi', 'RARE', 'inv_chest_plate11',
          'Torse, plaques : 25 Endurance, 9 Défense, 14 aux sorts', { armure: 'Plaques', pour: 'tank', lie: true, cout: 120 }),
        g('HONORED', 'Blacksmithing', 300, 250597, 'Heaume en thorium enrichi', 'RARE', 'inv_helmet_10',
          'Tête, plaques : 21 Endurance, 8 Défense, 23 aux sorts', { armure: 'Plaques', pour: 'tank', lie: true, cout: 120 }),
        g('HONORED', 'Blacksmithing', 300, 250596, 'Jambières en thorium enrichi', 'RARE', 'inv_pants_plate_10',
          'Jambes, plaques : 26 Endurance, 9 Défense, 14 aux sorts', { armure: 'Plaques', pour: 'tank', lie: true, cout: 120 }),
        g('HONORED', 'Blacksmithing', 300, 250619, 'Glaive en légionite', 'RARE', 'inv_spear_05',
          "Arme d'hast : 53,9 dégâts par seconde, 16 Agilité, 1 % de toucher, 54 de puissance d'attaque", { pour: 'physique', classe: 'hunter paladin ' +
            'warrior', lie: true, cout: 120 }),
        g('HONORED', 'Leatherworking', 235, 252487, "Renfort d'armure robuste mystique", 'UNCOMMON', 'inv_misc_armorkit_09',
          "6 aux sorts et 40 d'armure sur le torse, les jambes, les mains ou les pieds", { pour: 'sorts soins', cout: 90 }),
        g('FRIENDLY', 'Tailoring', 215, 254079, 'Sac de composants en étoffe runique', 'COMMON', 'inv_misc_bag_01',
          'Sac de composants de 14 cases', { cout: 60 }),
        g('HONORED', 'Cooking', 250, 249876, 'Frappé pernicieux', 'COMMON', 'inv_drink_15_color04',
          '3 525 mana en 30 s, puis 20 Esprit pendant 15 min', { pour: 'sorts soins', cout: 90 }),
      ],
    },
    {
      id: 'argent', nom: "Aube d'argent", article: "l'Aube d'argent", depart: 200,
      atout: 'elle se gagne dans des donjons que vous ferez de toute façon',
      comment: "Stratholme et Scholomance : 5 points par ennemi jusqu'à Révéré, 25 à 50 par boss jusqu'à Exalté, soit environ 450 par donjon rien qu'avec les boss. " +
        "Portez le Brevet de l'Aube d'argent (bijou, niveau 50) pour ramasser des Pierres du Fléau ; gardez-les pour après Révéré, sauf si vous vous arrêtez à Honoré.",
      vendeur: ["Lightspark, camp du Noroît, Maleterres de l'Ouest (43, 84), ou Miranda Breechlock, Maleterres de l'Est (72, 50).", "Hasana, Clairières de Tirisfal " +
        "(83, 68), ou Miranda Breechlock, Maleterres de l'Est (72, 50)."],
      conseils: {
        Alchemy: { rang: 'HONORED', interet: 3, texte: "Une seule recette d'alchimie, la Transmutation de l'Air en Feu, mais sans effort à part : Honoré vient en " +
          "faisant Stratholme et Scholomance, où se trouve aussi votre équipement." },
        Leatherworking: { rang: 'REVERED', interet: 4, texte: 'Deux patrons ouverts à toutes les spécialisations, et une réputation qui monte toute seule dans ' +
          'Stratholme et Scholomance.',
          spe: { tribal: { texte: "Deux patrons ouverts à toutes les spécialisations, gagnés en faisant Stratholme et Scholomance. Rien n'y est réservé aux " +
            "tribaux : le complément des Grumegueules, pas leur remplaçante." } } },
        Blacksmithing: { rang: 'REVERED', interet: 4, texte: 'Le Ceinturon à Honoré, les Gants à Révéré : de la Force pour guerriers et paladins, à porter ou à vendre.',
          spe: { armurier: { interet: 5, texte: "Les Épaulières du point du jour, le seul plan réservé aux armuriers dans une faction ouverte : 44 aux soins, pour " +
            "un paladin soigneur. Avec elles, le Ceinturon (Honoré) et les Gants de l'Aube " +
            "(Révéré)." }, armes: { interet: 3 }, haches: { interet: 3 }, marteaux: { interet: 3 }, epees: { interet: 3 } } },
        Tailoring: { rang: 'REVERED', interet: 4, texte: "Les Épaulières de l'Aube d'argent et leurs 25 aux sorts, à porter ou à vendre, et des Bottes dès Honoré." },
        Enchanting: { rang: 'REVERED', interet: 4, texte: 'Les deux enchantements de brassards que demandent les soigneurs : du mana à Honoré, 24 aux soins à Révéré.' },
        'First Aid': { rang: 'HONORED', interet: 0.5, texte: "L'Anti-venin puissant." },
        '*': { rang: 'REVERED', interet: 1.5, texte: 'À Révéré, des mantelets de résistance à poser sur vos épaules : leur seul enchantement avant les raids.' },
      },
      gains: [
        g('HONORED', 'Alchemy', 275, 13482, "Recette : Transmutation de l'Air en Feu", 'UNCOMMON', 'inv_scroll_06',
          "Une Essence d'air devient une Essence de feu"),
        g('HONORED', 'Leatherworking', 265, 19052, "Demi-bottes de l'aube", 'RARE', 'inv_boots_cloth_08',
          'Pieds, cuir : 9 Force, 14 Agilité, 18 Endurance', { armure: 'Cuir', pour: 'physique tank' }),
        g('REVERED', 'Leatherworking', 295, 19058, "Mantelet doré de l'Aube", 'RARE', 'inv_shoulder_26',
          'Épaules, cuir : 13 Force, 11 Agilité, 20 Endurance', { armure: 'Cuir', pour: 'physique tank' }),
        g('HONORED', 'Tailoring', 255, 19056, "Bottes de l'Aube d'argent", 'RARE', 'inv_boots_cloth_03',
          'Pieds, tissu : 21 Endurance, 8 aux sorts', { armure: 'Tissu', pour: 'sorts soins' }),
        g('REVERED', 'Tailoring', 290, 19059, "Épaulières de l'Aube d'argent", 'RARE', 'inv_shoulder_13',
          'Épaules, tissu : 7 Esprit, 25 aux sorts', { armure: 'Tissu', pour: 'sorts soins' }),
        g('HONORED', 'Blacksmithing', 265, 19051, "Ceinturon de l'Aube", 'RARE', 'inv_belt_11',
          'Taille, plaques : 21 Force, 9 Endurance', { armure: 'Plaques', pour: 'physique tank' }),
        g('REVERED', 'Blacksmithing', 265, 12625, 'Épaulières du point du jour', 'RARE', 'inv_shoulder_20',
          'Épaules, plaques : 10 Esprit, 44 aux soins', { spe: 'armurier', armure: 'Plaques', pour: 'soins' }),
        g('REVERED', 'Blacksmithing', 300, 19057, "Gants de l'Aube", 'RARE', 'inv_gauntlets_29',
          'Mains, plaques : 21 Force, 9 Endurance', { armure: 'Plaques', pour: 'physique tank' }),
        g('HONORED', 'Enchanting', 290, 19446, 'Brassards : Régénération de mana', 'COMMON', 'inv_misc_note_01',
          '4 mana toutes les 5 s', { pour: 'soins' }),
        g('REVERED', 'Enchanting', 300, 19447, 'Brassards : Pouvoir de guérison', 'COMMON', 'inv_misc_note_01',
          '24 aux soins et 8 aux dégâts', { pour: 'soins' }),
        g('HONORED', 'First Aid', 300, 19440, 'Anti-venin puissant', 'COMMON', 'inv_drink_14',
          "Guérit des poisons jusqu'au niveau 65"),
        g('REVERED', null, 0, 18169, "Mantelet de l'Aube de flammes", 'UNCOMMON', 'spell_fire_flameshock',
          '5 de résistance au Feu sur vos épaules, pour Onyxia', { lie: true }),
      ],
    },
    {
      id: 'grumegueules', nom: 'Les Grumegueules', article: 'les Grumegueules', depart: -3500,
      comment: "Furbolgs mort-bois (Gangrebois : 62, 9 et 48, 91) et tombe-hiver (Berceau-de-l'Hiver : 67, 37) : 5 points chacun jusqu'à Révéré, 15 à 25 pour leurs " +
        "chefs jusqu'à Exalté. Leurs plumes, rendues à Nafien (Gangrebois : 65, 8), et leurs perles, rendues à Salfa (Berceau-de-l'Hiver : 28, 34), valent 50 " +
        "points les cinq ; les cornes legashi et les Bourses noiregueules, à Azshara (42, 39), 100 points les cinq.",
      vendeur: 'Meilosh, dans le tunnel du Repaire des Grumegueules, Gangrebois (65, 3).',
      conseils: {
        Alchemy: { rang: 'FRIENDLY', interet: 2, texte: 'Une seule recette, la Transmutation de la Terre en Eau, et un départ à Hostile : 6 500 points de Furbolgs ' +
          'rien que pour elle.' },
        Leatherworking: { rang: 'REVERED', interet: 3.5, texte: "Deux patrons à Honoré et deux à Révéré, en cuir et en mailles. Le Harnais et les Jambières de " +
          "l'ours de guerre, eux, sont réservés aux tribaux.",
          contre: { cenarien: PARTOUT, commerce: 'du cuir et des mailles de niveau 60, que le commerce ne vend pas' },
          spe: { tribal: { interet: 5, texte: "La seule faction ouverte qui vende des patrons réservés aux tribaux : Harnais et Jambières de l'ours de guerre, dès " +
            "Amical. Le Pouvoir (Honoré) et les Batailleurs (Révéré) s'y ajoutent, ouverts à tous les travailleurs du cuir." } } },
        Tailoring: { rang: 'REVERED', interet: 3.5, texte: 'Pour les soins, la Sagesse à Honoré ; pour les sorts, le Mantelet à Révéré, avec 1 % de critique.',
          contre: { cenarien: PARTOUT, commerce: 'des habits de niveau 60, que le commerce ne vend pas' } },
        Enchanting: { rang: 'HONORED', interet: 3, texte: "L'Agilité sur les armes : 25 sur une arme à deux mains dès Amical, 15 sur toute arme de mêlée à Honoré. " +
          "À Révéré, la Loi de la nature pour les boucliers.",
          contre: { cenarien: PARTOUT } },
        Blacksmithing: { rang: 'REVERED', interet: 2, texte: 'Deux armes à 300 de Forge, à porter ou à vendre : Grave-Tempête et Bagh Nakh. Rien avant Révéré.',
          contre: { cenarien: PARTOUT }, spe: { armes: ARMES, haches: ARMES, marteaux: ARMES, epees: ARMES } },
        '*': { rang: 'NEUTRAL', interet: 0.5, texte: "À Neutre s'ouvrent les quêtes d'Azshara, puis celles du Repaire des Noiregueules. Le bijou d'Exalté, lui, est " +
          "très loin." },
      },
      gains: [
        g('FRIENDLY', 'Leatherworking', 250, 15064, "Harnais de l'ours de guerre", 'RARE', 'inv_chest_leather_04',
          'Torse, cuir : 11 Force, 18 Agilité, 27 Endurance', { spe: 'tribal', armure: 'Cuir', pour: 'physique tank' }),
        g('FRIENDLY', 'Leatherworking', 260, 15065, "Jambières de l'ours de guerre", 'RARE', 'inv_pants_wolf',
          'Jambes, cuir : 28 Force, 18 Agilité, 12 Endurance', { spe: 'tribal', armure: 'Cuir', pour: 'physique tank' }),
        g('HONORED', 'Leatherworking', 265, 19044, 'Pouvoir des Grumegueules', 'RARE', 'inv_belt_09',
          'Taille, cuir : 21 Force, 14 Agilité, 9 Endurance', { armure: 'Cuir', pour: 'physique tank' }),
        g('HONORED', 'Leatherworking', 265, 19043, 'Ceinture épaisse grumegueule', 'RARE', 'inv_belt_16',
          "Taille, mailles : 9 Endurance, 42 de puissance d'attaque", { armure: 'Mailles', pour: 'physique tank' }),
        g('REVERED', 'Leatherworking', 295, 19049, 'Batailleurs grumegueules', 'RARE', 'inv_gauntlets_26',
          'Mains, cuir : 21 Force, 14 Agilité, 9 Endurance', { armure: 'Cuir', pour: 'physique tank' }),
        g('REVERED', 'Leatherworking', 295, 19048, 'Bottes lourdes grumegueule', 'RARE', 'inv_boots_chain_10',
          "Pieds, mailles : 21 Endurance, 20 de puissance d'attaque", { armure: 'Mailles', pour: 'physique tank' }),
        g('FRIENDLY', 'Alchemy', 275, 13484, 'Recette : Transmutation de la Terre en Eau', 'UNCOMMON', 'inv_scroll_06',
          "Une Essence de terre devient une Essence d'eau"),
        g('HONORED', 'Tailoring', 255, 19047, 'Sagesse des Grumegueules', 'RARE', 'inv_belt_09',
          'Taille, tissu : 14 Intelligence, 9 Esprit, 31 aux soins', { armure: 'Tissu', pour: 'soins' }),
        g('REVERED', 'Tailoring', 290, 19050, 'Mantelet des Grumegueules', 'RARE', 'inv_shoulder_19',
          'Épaules, tissu : 13 Intelligence, 1 % de critique, 17 aux sorts', { armure: 'Tissu', pour: 'sorts soins' }),
        g('FRIENDLY', 'Enchanting', 290, 22392, 'Arme 2M : Agilité', 'COMMON', 'inv_misc_note_01',
          '25 Agilité', { pour: 'physique tank' }),
        g('HONORED', 'Enchanting', 290, 19445, 'Arme : Agilité', 'COMMON', 'inv_misc_note_01',
          '15 Agilité', { pour: 'physique tank' }),
        g('REVERED', 'Enchanting', 300, 228982, 'Bouclier : Loi de la nature', 'RARE', 'inv_misc_note_01',
          '55 aux soins et 30 aux dégâts', { pour: 'sorts soins', classe: 'paladin shaman' }),
        g('REVERED', 'Blacksmithing', 300, 250617, 'Grave-Tempête', 'RARE', 'inv_axe_04',
          'Hache 2M : 53,9 dégâts par seconde, 15 Force, 11 Endurance, 32 aux sorts', { pour: 'physique', classe: 'hunter paladin shaman warrior' }),
        g('REVERED', 'Blacksmithing', 300, 250618, 'Bagh Nakh', 'RARE', 'inv_misc_monsterclaw_03',
          'Pugilat : 41,5 dégâts par seconde, 13 Agilité, 5 Endurance', { pour: 'physique', classe: 'druid hunter rogue shaman warrior' }),
        g('HONORED', null, 0, 16769, 'Totem-médecine furbolg', 'UNCOMMON', 'inv_mace_11',
          'Masse : 31 dégâts par seconde, 6 Endurance, 6 Esprit', { classe: 'druid paladin priest shaman', pour: 'sorts soins', lie: true }),
        g('EXALTED', null, 0, 21326, 'Défenseur des Grumegueules', 'EPIC', 'inv_misc_horn_01',
          'Bijou : un ancêtre combat à vos côtés et vous soigne pendant 20 s', { lie: true }),
      ],
    },
    {
      id: 'cenarien', nom: 'Cercle cénarien', article: 'le Cercle cénarien', depart: 0,
      comment: 'Les quêtes de Silithus donnent environ 3 500 points, soit Amical et un peu plus. Ensuite : 100 points par Silithyste portée au camp de votre ' +
        'faction, 50 pour trois Blasons abyssaux, 100 pour trois Chevalières abyssales, 150 pour trois Sceptres abyssaux.',
      vendeur: 'Fort cénarien, Silithus : Mishta (Couture), Vargus (Forge), Kania (Enchantement), Aendel Windspear (Travail du cuir).',
      conseils: {
        Leatherworking: { rang: 'HONORED', interet: 3, texte: 'Douze patrons ouverts à toutes les spécialisations, avec de la résistance à la Nature pour les ' +
          'raids : gants dès Amical, ceintures et bottes à Honoré.' },
        Tailoring: { rang: 'HONORED', interet: 3, texte: "Gants, ceintures et bottes avec de la résistance à la Nature pour les raids, et deux sacs d'herbes : 26 " +
          "cases à Amical, 32 à Révéré." },
        Blacksmithing: { rang: 'HONORED', interet: 3, texte: 'Gants, ceintures et bottes de plaques, avec de la résistance à la Nature pour les raids.' },
        Enchanting: { rang: 'HONORED', interet: 1, texte: 'Deux formules de cape seulement : résistance au Feu dès Amical, à la Nature à Honoré.' },
      },
      gains: [
        g('FRIENDLY', 'Leatherworking', 285, 275610, 'Griffes de cloque-bilieuse', 'RARE', 'inv_gauntlets_25',
          'Mains, cuir : 19 Endurance, 11 Intelligence, 5 Nature', { armure: 'Cuir', pour: 'sorts soins' }),
        g('FRIENDLY', 'Leatherworking', 285, 275613, 'Griffes de saccage-essaim', 'RARE', 'inv_gauntlets_24',
          'Mains, cuir : 7 Agilité, 20 Endurance, 7 Nature', { armure: 'Cuir', pour: 'tank' }),
        g('FRIENDLY', 'Leatherworking', 285, 275616, 'Agrippeurs de tripécaille', 'RARE', 'inv_gauntlets_12',
          'Mains, mailles : 11 Agilité, 19 Endurance, 5 Nature', { armure: 'Mailles', pour: 'physique tank' }),
        g('FRIENDLY', 'Leatherworking', 285, 275619, 'Agrippeurs de garde-couvée', 'RARE', 'inv_gauntlets_13',
          'Mains, mailles : 20 Esprit, 16 aux soins, 7 Nature', { armure: 'Mailles', pour: 'soins' }),
        g('HONORED', 'Leatherworking', 290, 275611, 'Ceinturon de cloque-bilieuse', 'RARE', 'inv_belt_09',
          'Taille, cuir : 17 Endurance, 14 Intelligence, 6 Nature', { armure: 'Cuir', pour: 'sorts soins' }),
        g('HONORED', 'Leatherworking', 295, 275612, 'Bottes de cloque-bilieuse', 'RARE', 'inv_boots_06',
          'Pieds, cuir : 8 Esprit, 22 aux sorts, 8 Nature', { armure: 'Cuir', pour: 'sorts soins' }),
        g('HONORED', 'Leatherworking', 290, 275614, 'Ceinturon de saccage-essaim', 'RARE', 'inv_belt_15',
          'Taille, cuir : 7 Agilité, 21 Endurance, 4 Nature', { armure: 'Cuir', pour: 'tank' }),
        g('HONORED', 'Leatherworking', 295, 275615, 'Bottes de saccage-essaim', 'RARE', 'inv_boots_07',
          'Pieds, cuir : 19 Agilité, 10 Endurance, 4 Nature', { armure: 'Cuir', pour: 'physique tank' }),
        g('HONORED', 'Leatherworking', 290, 275617, 'Ceinture de tripécaille', 'RARE', 'inv_belt_20',
          'Taille, mailles : 14 Agilité, 17 Endurance, 6 Nature', { armure: 'Mailles', pour: 'physique tank' }),
        g('HONORED', 'Leatherworking', 295, 275618, 'Bottines de tripécaille', 'RARE', 'inv_boots_chain_11',
          "Pieds, mailles : 8 Agilité, 38 de puissance d'attaque, 8 Nature", { armure: 'Mailles', pour: 'physique tank' }),
        g('HONORED', 'Leatherworking', 290, 275620, 'Ceinture de garde-couvée', 'RARE', 'inv_belt_18',
          'Taille, mailles : 21 Endurance, 16 aux soins, 4 Nature', { armure: 'Mailles', pour: 'soins' }),
        g('HONORED', 'Leatherworking', 295, 275621, 'Bottines de garde-couvée', 'RARE', 'inv_boots_chain_12',
          'Pieds, mailles : 10 Endurance, 43 aux soins, 4 Nature', { armure: 'Mailles', pour: 'soins' }),
        g('FRIENDLY', 'Tailoring', 285, 275604, 'Gants de crache-venin', 'RARE', 'inv_gauntlets_18',
          'Mains, tissu : 19 Endurance, 11 Intelligence, 5 Nature', { armure: 'Tissu', pour: 'sorts soins' }),
        g('FRIENDLY', 'Tailoring', 285, 275607, 'Gants de couve-colonie', 'RARE', 'inv_gauntlets_17',
          'Mains, tissu : 20 Esprit, 16 aux soins, 7 Nature', { armure: 'Tissu', pour: 'soins' }),
        g('FRIENDLY', 'Tailoring', 230, 22251, "Sac d'herbes cénarien", 'UNCOMMON', 'inv_misc_bag_cenarionherbbag',
          "Sac d'herbes de 26 cases"),
        g('HONORED', 'Tailoring', 290, 275605, 'Corde de crache-venin', 'RARE', 'inv_belt_25',
          'Taille, tissu : 17 Endurance, 14 Intelligence, 6 Nature', { armure: 'Tissu', pour: 'sorts soins' }),
        g('HONORED', 'Tailoring', 295, 275606, 'Souliers de crache-venin', 'RARE', 'inv_boots_cloth_04',
          'Pieds, tissu : 8 Esprit, 22 aux sorts, 8 Nature', { armure: 'Tissu', pour: 'sorts soins' }),
        g('HONORED', 'Tailoring', 290, 275608, 'Corde de couve-colonie', 'RARE', 'inv_belt_03',
          'Taille, tissu : 21 Endurance, 16 aux soins, 4 Nature', { armure: 'Tissu', pour: 'soins' }),
        g('HONORED', 'Tailoring', 295, 275609, 'Souliers de couve-colonie', 'RARE', 'inv_boots_cloth_01',
          'Pieds, tissu : 10 Endurance, 43 aux soins, 4 Nature', { armure: 'Tissu', pour: 'soins' }),
        g('REVERED', 'Tailoring', 255, 22252, 'Sacoche de Cénarius', 'UNCOMMON', 'inv_misc_bag_satchelofcenarius',
          "Sac d'herbes de 32 cases"),
        g('FRIENDLY', 'Blacksmithing', 285, 275622, 'Poignes de sangtaille', 'RARE', 'inv_gauntlets_31',
          'Mains, plaques : 11 Force, 19 Endurance, 5 Nature', { armure: 'Plaques', pour: 'physique tank' }),
        g('FRIENDLY', 'Blacksmithing', 285, 275625, 'Poignes de couverain', 'RARE', 'inv_gauntlets_29',
          'Mains, plaques : 7 Force, 20 Endurance, 7 Nature', { armure: 'Plaques', pour: 'tank' }),
        g('HONORED', 'Blacksmithing', 290, 275623, 'Support de sangtaille', 'RARE', 'inv_belt_33',
          'Taille, plaques : 14 Force, 17 Endurance, 6 Nature', { armure: 'Plaques', pour: 'physique tank' }),
        g('HONORED', 'Blacksmithing', 290, 275626, 'Support de couverain', 'RARE', 'inv_belt_34',
          'Taille, plaques : 7 Force, 21 Endurance, 4 Nature', { armure: 'Plaques', pour: 'tank' }),
        g('HONORED', 'Blacksmithing', 295, 275624, 'Croquenots de sangtaille', 'RARE', 'inv_boots_plate_08',
          "Pieds, plaques : 8 Endurance, 38 de puissance d'attaque, 8 Nature", { armure: 'Plaques', pour: 'physique tank' }),
        g('HONORED', 'Blacksmithing', 295, 275627, 'Croquenots de couverain', 'RARE', 'inv_boots_plate_07',
          'Pieds, plaques : 19 Force, 10 Endurance, 4 Nature', { armure: 'Plaques', pour: 'physique tank' }),
        g('FRIENDLY', 'Enchanting', 300, 20732, 'Cape : Résistance au Feu supérieure', 'COMMON', 'inv_misc_note_01',
          '15 de résistance au Feu'),
        g('HONORED', 'Enchanting', 300, 20733, 'Cape : Résistance à la Nature supérieure', 'COMMON', 'inv_misc_note_01',
          '15 de résistance à la Nature'),
      ],
    },
    {
      id: 'ecorce', nom: "Terrier des Peau-d'écorce", article: "le Terrier des Peau-d'écorce", depart: -3400,
      atout: 'une sacoche de 18 cases, quel que soit votre métier', monnaie: 'perles',
      comment: "Mont Hyjal, dès le niveau 54. Les quêtes donnent environ 5 500 points, jusqu'à Neutre ; ensuite, seulement des Perles tribales mort-bois, qui ne " +
        "s'achètent pas : une toutes les deux victimes, et 150 points les huit, chez Brerufa (21, 71).",
      vendeur: 'Dala Fairmaw, Mont Hyjal (21, 79), payée en perles elle aussi : gardez-en.',
      conseils: {
        Alchemy: { rang: 'EXALTED', interet: 1, texte: 'La Pierre des alchimistes ne se vend nulle part ailleurs, mais à Exalté : plus de 2 100 perles, environ ' +
          '4 300 Furbolgs. Un projet au long cours, pas une priorité.' },
        Tailoring: { rang: 'HONORED', interet: 1.5, texte: 'Un seul patron, le Sac de composants en étoffe lunaire.' },
        Enchanting: { rang: 'HONORED', interet: 1, texte: 'Une seule formule, la Griffe du lotus, pour les herboristes qui cueillent à Hyjal.' },
        Cooking: { rang: 'FRIENDLY', interet: 0.5, texte: 'La Confiture patte-douce.' },
        '*': { rang: 'HONORED', interet: 1, texte: 'À Honoré, une sacoche de 18 cases pour 15 perles ; à Révéré, de quoi armer un personnage qui débute à 60.' },
      },
      gains: [
        g('EXALTED', 'Alchemy', 275, 13503, 'Pierre des alchimistes', 'UNCOMMON', 'inv_misc_orb_02',
          'Bijou : 4 Esprit, 20 % de plus sur vos potions de soins et de mana ; sert de pierre philosophale', { lie: true, cout: 10 }),
        g('HONORED', 'Enchanting', 295, 274424, 'Gants : Griffe du lotus', 'UNCOMMON', 'inv_misc_note_01',
          "Une faible chance de cueillir un Lotus mortifère sur les plantes d'Hyjal", { cout: 10 }),
        g('HONORED', 'Tailoring', 255, 254133, 'Sac de composants en étoffe lunaire', 'COMMON', 'inv_misc_bag_01',
          'Sac de composants de 18 cases', { cout: 10 }),
        g('FRIENDLY', 'Cooking', 275, 267341, 'Confiture patte-douce', 'COMMON', 'inv_misc_bowl_01',
          '2 585 points de vie en 30 s, puis 15 % de vitesse à Hyjal pendant 15 min', { cout: 5 }),
        g('HONORED', null, 0, 262801, "Sacoche peau-d'écorce", 'UNCOMMON', 'inv_misc_bag_01',
          'Sac de 18 cases', { lie: true, cout: 15 }),
        g('REVERED', null, 0, 274419, 'Aiguillon à ours', 'RARE', 'inv_staff_21',
          "Arme d'hast : 49,7 dégâts par seconde, 24 Agilité, 9 Endurance, 27 de puissance d'attaque", { classe: 'hunter paladin ' +
            'warrior', pour: 'physique', lie: true, cout: 20 }),
        g('REVERED', null, 0, 274420, 'Totem sage-patte', 'RARE', 'inv_staff_51',
          'Bâton : 19 Endurance, 23 Intelligence, 66 aux sorts', { classe: 'druid mage priest shaman warlock', pour: 'sorts soins', lie: true, cout: 20 }),
        g('REVERED', null, 0, 274417, "Colifichet peau-d'écorce", 'RARE', 'inv_misc_bag_10_black',
          'Main gauche : 10 Endurance, 10 Esprit, 22 aux soins', { pour: 'soins', lie: true, cout: 10 }),
        g('REVERED', null, 0, 274418, 'Barricade de terrier', 'RARE', 'inv_shield_16',
          "Bouclier : 1 994 d'armure, 36 de blocage, 15 Endurance", { classe: 'paladin shaman warrior', pour: 'tank', lie: true, cout: 10 }),
        g('EXALTED', null, 0, 268873, "Défenseur peau-d'écorce", 'EPIC', 'inv_misc_horn_02',
          'Bijou : un ancêtre combat à vos côtés et vous soigne pendant 20 s', { lie: true, cout: 25 }),
      ],
    },
    {
      id: 'hyjal', nom: "Gardiens et gardiennes d'Hyjal", depart: 0, raid: true,
      comment: "Huit quêtes donnent 1 250 points, dont 600 dans le raid. Le reste vient du sommet d'Hyjal, à 20 joueurs : ses ennemis jusqu'à Amical, puis 250 " +
        "points par boss, environ 3 250 par semaine.",
      vendeur: "Rhylin Stonethorn et Aisarra Nightmeadow, au sommet du Mont Hyjal (71, 51). Les patrons s'y paient en Essences malléables de la nature, tirées du " +
        "butin de raid désenchanté.",
      conseils: {
        Enchanting: { rang: 'FRIENDLY', texte: 'À Amical et à 300, une quête donne une de ces quatre formules, au choix et une seule fois.' },
        Leatherworking: { rang: 'FRIENDLY', texte: "À Amical et à 300, les patrons des jambières d'ensemble des druides, voleurs, chasseurs et chamans ; gants, " +
          "épaules et bottes à Honoré." },
        Tailoring: { rang: 'FRIENDLY', texte: "À Amical et à 300, les patrons des jambières d'ensemble des mages, prêtres et démonistes ; gants, épaules et bottes " +
          "à Honoré." },
        Blacksmithing: { rang: 'FRIENDLY', texte: "À Amical et à 300, les plans des jambières d'ensemble des guerriers et paladins ; gants, épaules et bottes à " +
          "Honoré." },
        '*': { rang: 'REVERED', texte: "À Révéré, la Cosse en éveil permet de porter deux pièces d'ensemble fabriquées au lieu d'une." },
      },
      gains: [
        g('FRIENDLY', 'Enchanting', 300, 274391, 'Main gauche : Intelligence excellente', 'RARE', 'inv_enchant_formulasuperior_01',
          '9 Intelligence', { pour: 'sorts soins' }),
        g('FRIENDLY', 'Enchanting', 300, 274392, 'Main gauche : Esprit remarquable', 'RARE', 'inv_enchant_formulasuperior_01',
          '12 Esprit', { pour: 'soins' }),
        g('FRIENDLY', 'Enchanting', 300, 274395, 'Bouclier : Endurance excellente', 'RARE', 'inv_enchant_formulasuperior_01',
          '12 Endurance', { pour: 'tank', classe: 'paladin shaman warrior' }),
        g('FRIENDLY', 'Enchanting', 300, 274400, 'Bouclier : Coup critique', 'RARE', 'inv_enchant_formulasuperior_01',
          '1 % de critique', { pour: 'physique sorts soins', classe: 'paladin shaman' }),
        g('REVERED', null, 0, 274379, 'Cosse en éveil', 'UNCOMMON', 'inv_farm_herbseed',
          "Porter deux pièces d'ensemble fabriquées au lieu d'une, donc leur bonus à 2 pièces", { lie: true }),
      ],
    },
    {
      id: 'guetteurs', nom: 'Les Guetteurs', depart: 0, raid: true,
      comment: "Seulement dans le raid des profondeurs des Saisons, à 10 joueurs : ses ennemis jusqu'à Amical, puis environ 700 points par boss, une fois par " +
        "semaine. La Statuette de hibou non souillée en donne 1 500, une seule fois : gardez-la pour après Amical.",
      vendeur: "Nelanna Keeneye, Berceau-de-l'Hiver (53, 40).",
      conseils: {
        '*': { rang: 'EXALTED', texte: 'Un anneau selon votre rôle dès Amical, qui se renforce à chaque rang ; à Honoré, de quoi ouvrir la porte des trois derniers ' +
          'boss.' },
      },
      gains: [
        g('FRIENDLY', null, 0, 275968, "Chevalière de férocité d'initiation", 'RARE', 'inv_jewelry_ring_25',
          "Anneau : 10 Endurance, 1 % de toucher, 20 de puissance d'attaque", { pour: 'physique', lie: true }),
        g('FRIENDLY', null, 0, 275969, "Chevalière de clairvoyance d'initiation", 'RARE', 'inv_jewelry_ring_09',
          'Anneau : 6 Endurance, 1 % de critique, 8 aux sorts', { pour: 'sorts', lie: true }),
        g('FRIENDLY', null, 0, 275970, "Chevalière de détermination d'initiation", 'RARE', 'inv_jewelry_ring_11',
          'Anneau : 10 Endurance, 10 Esprit, 22 aux soins', { pour: 'soins', lie: true }),
        g('FRIENDLY', null, 0, 275971, "Chevalière de vigilance d'initiation", 'RARE', 'inv_jewelry_ring_10',
          "Anneau : 10 Endurance, 6 Défense, 1 % de moins de parades et d'esquives", { pour: 'tank', lie: true }),
        g('EXALTED', null, 0, 275981, 'Chevalière de férocité de garde', 'EPIC', 'inv_jewelry_ring_25',
          "Anneau : 15 Endurance, 1 % de toucher, 35 de puissance d'attaque", { pour: 'physique', lie: true }),
        g('EXALTED', null, 0, 275982, 'Chevalière de clairvoyance de garde', 'EPIC', 'inv_jewelry_ring_09',
          'Anneau : 13 Endurance, 1 % de critique, 18 aux sorts', { pour: 'sorts', lie: true }),
        g('EXALTED', null, 0, 275983, 'Chevalière de détermination de garde', 'EPIC', 'inv_jewelry_ring_11',
          'Anneau : 10 Endurance, 15 Esprit, 39 aux soins', { pour: 'soins', lie: true }),
        g('EXALTED', null, 0, 275984, 'Chevalière de vigilance de garde', 'EPIC', 'inv_jewelry_ring_10',
          "Anneau : 19 Endurance, 8 Défense, 1 % de moins de parades et d'esquives", { pour: 'tank', lie: true }),
      ],
    },
  ];

  // Factions qu'on ne peut pas monter aujourd'hui : pourquoi, et ce qu'elles vendront à chaque métier (à chaque spécialisation)
  const FERMEES = [
    {
      nom: 'Confrérie du thorium', raison: "Bloquée avant Amical tant que le Cœur du Magma n'est pas ouvert",
      plusTard: {
        Alchemy: 'la Transmutation du feu élémentaire', Enchanting: "trois enchantements d'arme (Force, Esprit, Intelligence)", Tailoring: 'les habits Cœur-de-braise',
        Leatherworking: { tribal: 'les Bottes et la Ceinture du Magma, réservées aux tribaux', elementaire: 'le Casque et la Ceinture de la fournaise, réservés aux ' +
          'élémentaires',
          ecailles: 'les Bottes en écailles de dragon noir et les Gantelets chromatiques, réservés à votre spécialisation', '*': 'la Ceinture de lave' },
        Blacksmithing: { armurier: "l'armure en sombrefer, réservée aux armuriers", armes: "Amnistie noire et Fureur noire, réservées aux fabricants " +
          "d'armes", haches: 'le Destructeur en sombrefer et Crépuscule, réservés aux maîtres des haches',
          marteaux: "la Main d'ébène, réservée aux maîtres des marteaux", epees: 'le Déchireur en sombrefer et la Garde noire, réservés aux maîtres des ' +
            'épées', '*': "l'armure et les armes en sombrefer, selon la spécialisation" },
      },
    },
    {
      nom: 'Tribu Zandalar', raison: "Zul'Gurub n'est pas ouvert",
      plusTard: { Alchemy: "la Potion de vive action et trois autres recettes d'alchimie", Enchanting: 'des huiles pour les armes', Engineering: 'les Lunettes en ' +
        'vignesang', Tailoring: "l'ensemble en vignesang",
        Leatherworking: { '*': 'les pièces du tigre-sang et de chauve-souris primordiale' }, Blacksmithing: { '*': "les pièces d'âmesang et de ténébrâme" } },
    },
  ];

  const ReputationsDonnees = { FACTIONS, FERMEES };
  if (typeof module !== 'undefined' && module.exports) module.exports = ReputationsDonnees;
  else racine.ReputationsDonnees = ReputationsDonnees;
})(typeof window !== 'undefined' ? window : globalThis);
