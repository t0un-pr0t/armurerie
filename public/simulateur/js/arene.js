/*
 * Arène : duel entre deux personnages de n'importe quelle classe, à partir de leur fiche d'armurerie
 * (ou d'un « joueur type » de la classe au même niveau).
 *
 * Modèle détaillé, au pas de 0,1 s sur une ligne :
 *  - tables d'attaque de Classic (raté, esquive, parade, blocage, critique ; un jet pour les coups blancs,
 *    deux pour les techniques ; ni esquive ni parade dans le dos ou contre une cible étourdie) ;
 *  - sorts : toucher selon l'écart de niveau, résistances partielles par quarts, sorts binaires, critiques
 *    à ×1,5 (×2 avec Éclats de glace, Ruine, Fureur élémentaire, Vengeance) ;
 *  - armure effective (Lucioles, Fracasser armure, Malédiction de témérité, Enrager), absorptions par école,
 *    soins réduits (Frappe mortelle, Visée, Poison douloureux), recul des incantations dégressif ;
 *  - ressources réelles : énergie par tranches de 20 toutes les 2 s, mana par tics de 2 s avec la règle des
 *    5 secondes, rage selon les dégâts infligés et subis ;
 *  - contrôles par familles de rendements décroissants, dissipation (magie, poison, maladie, malédiction),
 *    interruptions qui verrouillent une école, immunités ;
 *  - rangs des sorts selon le niveau, talents lus sur la fiche (ou build type de la spécialisation),
 *    auto-améliorations (Marque du fauve, Armure de glace, Armure démoniaque…) ;
 *  - familiers avec leurs propres points de vie et techniques (Verrou magique, Séduction, Intimidation…).
 * Utilisable dans le navigateur (window.Arene) et dans Node (require).
 */
(function (racine) {
  'use strict';

  const PAS = 0.1;
  const DUREE_MAX = 150;
  const MELEE = 5;
  // Latitude de mêlée : quand les deux combattants courent, la portée de mêlée s'allonge
  const LATITUDE = 2.66;
  const BORNES = [-45, 65];

  // ------------------------------------------------------------ outils
  function creerAlea(graine) {
    let a = (graine >>> 0) || 1;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const borne = (x, a, b) => Math.max(a, Math.min(b, x));
  // Valeurs fixes calées au niveau 60, ramenées au niveau du personnage
  const ech = (n, x) => Math.pow(borne(n, 8, 60) / 60, x || 1.7);
  const sansAccent = (s) => String(s || '').replace(/œ/gi, 'oe').normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[’']/g, ' ').toLowerCase().replace(/\s+/g, ' ').trim();
  const facteurRage = (n) => 0.0091107836 * n * n + 3.225598133 * n + 4.2652911;
  const r1 = (x) => Math.round(x * 10) / 10;

  // ------------------------------------------------------------ classes
  const CLASSES = {
    guerrier: { nom: 'Guerrier', icone: 'classicon_warrior', ressource: 'rage', melee: true, couleur: '#c69b6d' },
    paladin: { nom: 'Paladin', icone: 'classicon_paladin', ressource: 'mana', melee: true, couleur: '#f48cba' },
    chasseur: { nom: 'Chasseur', icone: 'classicon_hunter', ressource: 'mana', melee: false, distance: [10, 30], couleur: '#aad372' },
    voleur: { nom: 'Voleur', icone: 'classicon_rogue', ressource: 'energie', melee: true, couleur: '#fff468' },
    pretre: { nom: 'Prêtre', icone: 'classicon_priest', ressource: 'mana', melee: false, distance: [12, 28], couleur: '#d8d8d8' },
    chaman: { nom: 'Chaman', icone: 'classicon_shaman', ressource: 'mana', melee: true, couleur: '#0070dd' },
    mage: { nom: 'Mage', icone: 'classicon_mage', ressource: 'mana', melee: false, distance: [14, 28], couleur: '#3fc7eb' },
    demoniste: { nom: 'Démoniste', icone: 'classicon_warlock', ressource: 'mana', melee: false, distance: [14, 28], couleur: '#8788ee' },
    druide: { nom: 'Druide', icone: 'classicon_druid', ressource: 'mana', melee: false, distance: [12, 28], couleur: '#ff7c0a' },
  };
  // Classes qui peuvent parer (les autres n'ont pas la compétence)
  const PARADE = { guerrier: 1, paladin: 1, chasseur: 1, voleur: 1 };

  // Joueur type au niveau 60 (équipement de donjon), ramené au niveau voulu par profilType
  const TYPES = {
    guerrier: { pv: 4500, mana: 0, armure: 5000, pa: 950, force: 280, agilite: 110, intelligence: 40, crit: 14, esquive: 6, parade: 6, blocage: 0, ps: 0, regen: 0, arme: [260, 340, 3.5] },
    paladin: { pv: 4100, mana: 4000, armure: 4800, pa: 850, force: 250, agilite: 90, intelligence: 180, crit: 12, esquive: 5, parade: 5, blocage: 0, ps: 120, regen: 150, arme: [250, 330, 3.5] },
    chasseur: { pv: 3900, mana: 3800, armure: 2800, pa: 550, force: 90, agilite: 330, intelligence: 140, crit: 15, esquive: 9, parade: 4, blocage: 0, ps: 0, regen: 120, arme: [110, 160, 2.7], distance: [120, 180, 3.0] },
    voleur: { pv: 3600, mana: 0, armure: 2200, pa: 900, force: 120, agilite: 300, intelligence: 40, crit: 22, esquive: 12, parade: 6, blocage: 0, ps: 0, regen: 0, arme: [150, 220, 2.6] },
    pretre: { pv: 3300, mana: 5500, armure: 1200, pa: 100, force: 40, agilite: 50, intelligence: 280, crit: 4, esquive: 3, parade: 0, blocage: 0, ps: 320, regen: 220, arme: [80, 120, 2.8] },
    chaman: { pv: 4000, mana: 4200, armure: 3600, pa: 800, force: 220, agilite: 100, intelligence: 180, crit: 12, esquive: 5, parade: 5, blocage: 0, ps: 200, regen: 160, arme: [240, 330, 3.6] },
    mage: { pv: 3500, mana: 6000, armure: 1100, pa: 60, force: 35, agilite: 45, intelligence: 300, crit: 4, esquive: 3, parade: 0, blocage: 0, ps: 430, regen: 180, arme: [80, 120, 2.8] },
    demoniste: { pv: 3600, mana: 5500, armure: 1500, pa: 60, force: 45, agilite: 50, intelligence: 260, crit: 4, esquive: 3, parade: 0, blocage: 0, ps: 360, regen: 170, arme: [80, 120, 2.8] },
    druide: { pv: 4300, mana: 4200, armure: 2600, pa: 520, force: 120, agilite: 160, intelligence: 200, crit: 14, esquive: 12, parade: 0, blocage: 0, ps: 220, regen: 180, arme: [90, 130, 2.8] },
  };

  // Spécialisations jouées en duel (adversaires types)
  const SPECS_TYPES = [
    { classe: 'guerrier', spec: 'armes', nom: 'Armes' },
    { classe: 'paladin', spec: 'vindicte', nom: 'Vindicte' },
    { classe: 'paladin', spec: 'sacre', nom: 'Sacré', mods: { pa: 0.6, ps: 1.8, mana: 1.2 } },
    { classe: 'chasseur', spec: 'precision', nom: 'Précision' },
    { classe: 'chasseur', spec: 'survie', nom: 'Survie' },
    { classe: 'voleur', spec: 'combat', nom: 'Combat' },
    { classe: 'voleur', spec: 'finesse', nom: 'Finesse' },
    { classe: 'pretre', spec: 'ombre', nom: 'Ombre' },
    { classe: 'pretre', spec: 'discipline', nom: 'Discipline' },
    { classe: 'chaman', spec: 'amelioration', nom: 'Amélioration' },
    { classe: 'chaman', spec: 'elementaire', nom: 'Élémentaire', mods: { pa: 0.4, ps: 1.7, arme: 0.8 } },
    { classe: 'mage', spec: 'givre', nom: 'Givre' },
    { classe: 'mage', spec: 'arcanes', nom: 'Arcanes' },
    { classe: 'demoniste', spec: 'affliction', nom: 'Affliction' },
    { classe: 'demoniste', spec: 'demonologie', nom: 'Démonologie' },
    { classe: 'druide', spec: 'farouche', nom: 'Feral', mods: { ps: 0.5 } },
    { classe: 'druide', spec: 'equilibre', nom: 'Équilibre', mods: { pa: 0.5, ps: 1.8 } },
  ];

  function profilType(classe, spec, niveau, nomSpec, mods) {
    const T = TYPES[classe];
    const n = borne(Math.round(niveau || 60), 10, 60);
    const m = mods || (SPECS_TYPES.find((x) => x.classe === classe && x.spec === spec) || {}).mods || {};
    const k = (x) => m[x] || 1;
    const r = n / 60;
    const vers = (v60, v1) => Math.round((v1 + (v60 - v1) * r) * 10) / 10;
    const pa = Math.round(T.pa * ech(n, 1.4) * k('pa'));
    // Comme sur la fiche Blizzard, les dégâts affichés comprennent la puissance d'attaque
    const moy = (T.arme[0] + T.arme[1]) / 2 * ech(n, 1.5) * k('arme') + pa / 14 * T.arme[2];
    const stats = {
      pv: Math.round(T.pv * ech(n, 1.8)), mana: Math.round(T.mana * ech(n, 1.6) * k('mana')),
      force: Math.round(T.force * ech(n, 1.3)), agilite: Math.round(T.agilite * ech(n, 1.3)),
      endurance: 0, intelligence: Math.round(T.intelligence * ech(n, 1.3)), esprit: 0,
      pa, critique: vers(T.crit, 5), esquive: vers(T.esquive, 5),
      parade: vers(T.parade, T.parade ? 5 : 0), blocage: 0, armure: Math.round(T.armure * ech(n, 1.6)),
      puissanceSorts: Math.round(T.ps * ech(n, 1.6) * k('ps')), regenMana: Math.round(T.regen * ech(n, 1.4)),
      arme: { min: Math.round(moy * 0.88), max: Math.round(moy * 1.12), vitesse: T.arme[2] },
      distance: T.distance ? { min: Math.round(T.distance[0] * ech(n, 1.5)), max: Math.round(T.distance[1] * ech(n, 1.5)), vitesse: T.distance[2] } : null,
    };
    const nom = `${CLASSES[classe].nom} ${nomSpec || spec}`;
    return {
      cle: `type:${classe}:${spec}`, type: true, nom, niveau: n, classe, classeNom: CLASSES[classe].nom, spec,
      specs: [{ id: spec, nom: nomSpec || spec, points: Math.max(0, n - 9) }], talents: [], stats,
    };
  }

  // ------------------------------------------------------------ talents
  // clé: 'arbre|palier|rang max|nom français|autres noms'. Un « ! » devant le palier marque un talent
  // décisif : si la fiche ne donne pas le détail des talents, il est supposé pris dès que l'arbre a assez de points.
  const TALENTS = {
    guerrier: {
      deviation: 'armes|1|5|Déviation', chargeAm: 'armes|2|2|Charge améliorée', maitriseTactique: 'armes|2|5|Maîtrise tactique',
      fulguranceAm: 'armes|3|2|Fulgurance améliorée', colereControlee: 'armes|3|1|Colère contrôlée|Gestion de la colère',
      blessuresProfondes: 'armes|3|3|Blessures profondes', spe2m: 'armes|4|5|Spécialisation Arme à deux mains|Spécialisation arme 2M',
      empaler: 'armes|4|2|Empaler', speHache: 'armes|5|5|Spécialisation Hache', speMasse: 'armes|5|5|Spécialisation Masse',
      speEpee: 'armes|5|5|Spécialisation Épée', briseGenouAm: 'armes|6|3|Brise-genou amélioré', frappeMortelle: 'armes|!7|1|Frappe mortelle',
      cruaute: 'fureur|1|5|Cruauté', rageDebridee: 'fureur|2|5|Rage débridée|Courroux débridé', crPercant: 'fureur|3|1|Hurlement perçant|Cri perçant',
      executionAm: 'fureur|4|2|Exécution améliorée', enrager: 'fureur|4|5|Enrager|Enragé', rafale: 'fureur|6|5|Rafale|Frénésie',
      sanguinaire: 'fureur|!7|1|Sanguinaire', dernierRempart: 'protection|3|1|Dernier rempart', robustesse: 'protection|2|5|Robustesse',
    },
    paladin: {
      forceDivine: 'sacre|1|5|Force divine', intelDivine: 'sacre|1|5|Intelligence divine', lumiereGuerisseuse: 'sacre|2|3|Lumière guérisseuse',
      illumination: 'sacre|3|5|Illumination', faveurDivine: 'sacre|!3|1|Faveur divine', puissanceSacree: 'sacre|5|5|Puissance sacrée',
      horionSacre: 'sacre|!7|1|Horion sacré', marteauAm: 'protection|3|3|Marteau de la justice amélioré',
      faveurGardien: 'protection|2|2|Faveur du gardien', concentrationAm: 'protection|2|3|Aura de concentration améliorée',
      benediction: 'vindicte|1|5|Bénédiction', jugementAm: 'vindicte|1|2|Jugement amélioré', conviction: 'vindicte|2|5|Conviction',
      sceauAutorite: 'vindicte|!3|1|Sceau d\'autorité', poursuite: 'vindicte|3|2|Poursuite de la justice', spe2m: 'vindicte|4|3|Spécialisation Arme 2M|Spécialisation arme à deux mains',
      repentir: 'vindicte|!7|1|Repentir', vengeance: 'vindicte|5|5|Vengeance',
    },
    chasseur: {
      faucon: 'maitrise|1|5|Aspect du faucon amélioré', endurance: 'maitrise|1|5|Endurance de la bête|Endurance farouche',
      ferocite: 'maitrise|3|5|Férocité', intimidation: 'maitrise|!4|1|Intimidation', frenesie: 'maitrise|6|5|Frénésie',
      courroux: 'maitrise|!7|1|Courroux bestial', choc: 'precision|1|5|Trait de choc amélioré|Tir commotionnant amélioré',
      efficacite: 'precision|1|5|Efficacité', vise: 'precision|!3|1|Visée|Tir visé', tirsMortels: 'precision|3|5|Tirs mortels',
      dispersion: 'precision|!5|1|Flèche de dispersion|Tir de dispersion', oeilFaucon: 'precision|3|5|Œil de faucon', speDistance: 'precision|6|5|Spécialisation Arme à distance',
      aura: 'precision|!7|1|Aura de précision', piedSur: 'survie|4|3|Pied sûr', contreAttaque: 'survie|!5|1|Contre-attaque',
      dissuasion: 'survie|!3|1|Dissuasion', coupureAm: 'survie|3|3|Coupure d\'aile améliorée', reflexes: 'survie|6|5|Réflexes éclair',
      instinct: 'survie|4|3|Instinct meurtrier|Instinct du tueur', wyverne: 'survie|!7|1|Piqûre de wyverne', sauvagerie: 'survie|2|5|Sauvagerie',
    },
    voleur: {
      evisAm: 'assassinat|1|3|Éviscération améliorée', malice: 'assassinat|1|5|Malice', impitoyable: 'assassinat|2|3|Impitoyable|Implacabilité',
      meurtre: 'assassinat|2|2|Meurtre', implacables: 'assassinat|3|1|Coups implacables', letalite: 'assassinat|3|5|Létalité',
      poisonsAm: 'assassinat|4|5|Poisons améliorés', sangFroid: 'assassinat|!5|1|Sang froid|Sang-froid', destin: 'assassinat|!7|1|Scelle-destin|Sceller le destin', vigueur: 'assassinat|6|1|Vigueur',
      surinerAm: 'combat|1|3|Suriner amélioré', pernicieuseAm: 'combat|1|2|Attaque pernicieuse améliorée', reflexes: 'combat|1|5|Réflexes éclair',
      precision: 'combat|2|5|Précision', coupDePiedAm: 'combat|3|2|Coup de pied amélioré', endurance: 'combat|3|2|Endurance',
      ambidextrie: 'combat|3|5|Spécialisation Ambidextrie', deluge: 'combat|!5|1|Déluge de lames', speEpee: 'combat|5|5|Spécialisation Épée',
      agressivite: 'combat|6|3|Agressivité', adrenaline: 'combat|!7|1|Poussée d\'adrénaline', opportunite: 'finesse|1|5|Opportunité',
      insaisissable: 'finesse|2|2|Insaisissable', camouflage: 'finesse|2|5|Camouflage', initiative: 'finesse|3|3|Initiative',
      embuscadeAm: 'finesse|3|3|Embuscade améliorée', fantomatique: 'finesse|!3|1|Frappe fantomatique', preparation: 'finesse|!5|1|Préparation',
      hemorragie: 'finesse|!5|1|Hémorragie', premeditation: 'finesse|!7|1|Préméditation', saleCoups: 'finesse|5|2|Sales coups|Coups bas',
    },
    pretre: {
      volonte: 'discipline|1|5|Volonté inflexible', bouclierAm: 'discipline|2|3|Mot de pouvoir : Bouclier amélioré', martyre: 'discipline|2|2|Martyre',
      focalisation: 'discipline|!3|1|Focalisation intérieure', meditation: 'discipline|3|3|Méditation', agilite: 'discipline|4|5|Agilité mentale',
      force: 'discipline|5|5|Force mentale', infusion: 'discipline|!7|1|Infusion de puissance', focalSoins: 'sacre|1|2|Focalisation des soins',
      fureurDivine: 'sacre|2|5|Fureur divine', specSacre: 'sacre|2|5|Spécialisation Sacré', guerisonSpi: 'sacre|6|5|Guérison spirituelle',
      connexion: 'ombre|1|5|Connexion spirituelle', blackout: 'ombre|1|5|Aveuglement|Black-out', motDouleurAm: 'ombre|2|2|Mot de l\'ombre : Douleur amélioré',
      focalOmbre: 'ombre|2|5|Focalisation de l\'ombre', criAm: 'ombre|3|2|Cri psychique amélioré', attaqueAm: 'ombre|3|5|Attaque mentale améliorée',
      fouet: 'ombre|!3|1|Fouet mental', tissage: 'ombre|5|5|Tissage de l\'ombre', silence: 'ombre|!5|1|Silence',
      etreinte: 'ombre|!4|1|Étreinte vampirique', tenebres: 'ombre|6|5|Ténèbres', formeOmbre: 'ombre|!7|1|Forme d\'Ombre|Forme d\'ombre',
    },
    chaman: {
      convection: 'elementaire|1|5|Convection', commotion: 'elementaire|1|5|Commotion', focalElem: 'elementaire|3|1|Focalisation élémentaire',
      reverberation: 'elementaire|3|5|Réverbération', appelFoudre: 'elementaire|3|5|Appel de la foudre', oeil: 'elementaire|4|3|Œil de la tempête',
      fureurElem: 'elementaire|!6|1|Fureur élémentaire', maitriseFoudre: 'elementaire|6|5|Maîtrise de la foudre', maitriseElem: 'elementaire|!7|1|Maîtrise élémentaire',
      frappesFoudroyantes: 'amelioration|2|5|Frappes foudroyantes', loupAm: 'amelioration|2|2|Loup fantôme amélioré', anticipation: 'amelioration|3|5|Anticipation',
      rafale: 'amelioration|3|5|Rafale', robustesse: 'amelioration|3|5|Robustesse', armesElem: 'amelioration|4|3|Armes élémentaires',
      parade: 'amelioration|!5|1|Parade', maitriseArmes: 'amelioration|6|5|Maîtrise des armes', frappeTempete: 'amelioration|!7|1|Frappe-tempête|Frappe tempête',
      guideNature: 'restauration|2|3|Guide de la nature', focalSoins: 'restauration|2|5|Focalisation des soins', maitriseFlots: 'restauration|5|5|Maîtrise des flots',
      rapidite: 'restauration|!5|1|Rapidité de la nature', vagueAm: 'restauration|1|5|Vague de soins améliorée',
    },
    mage: {
      focalArcanes: 'arcanes|1|5|Focalisation des Arcanes', concentration: 'arcanes|2|5|Concentration des Arcanes', contresortAm: 'arcanes|3|2|Contresort amélioré',
      meditation: 'arcanes|4|3|Méditation des Arcanes', presence: 'arcanes|!5|1|Présence spirituelle', esprit: 'arcanes|5|5|Esprit des Arcanes',
      colereArcanes: 'arcanes|!4|1|Colère des arcanes|Arcane Wrath', instabilite: 'arcanes|6|3|Instabilité des Arcanes', pouvoir: 'arcanes|!7|1|Pouvoir des Arcanes', bouleAm: 'feu|1|5|Boule de feu améliorée',
      impact: 'feu|1|5|Impact', enflammer: 'feu|2|5|Enflammer', traitAm: 'feu|2|3|Trait de feu amélioré', incineration: 'feu|3|2|Incinération',
      pyro: 'feu|!3|1|Explosion pyrotechnique|Pyroblast', ame: 'feu|3|2|Âme ardente', masse: 'feu|5|3|Masse critique', vague: 'feu|!5|1|Vague explosive',
      puissanceFeu: 'feu|6|5|Puissance du feu', combustion: 'feu|!7|1|Combustion', eclairAm: 'givre|1|5|Éclair de givre amélioré',
      precisionElem: 'givre|2|3|Précision élémentaire', eclats: 'givre|2|5|Éclats de glace', engelure: 'givre|2|3|Engelure|Morsure du givre',
      novaAm: 'givre|3|2|Nova de givre améliorée', permafrost: 'givre|3|3|Permafrost|Gel prolongé', glacePercante: 'givre|3|3|Glace perçante',
      morsureGlace: 'givre|!4|1|Morsure de glace|Morsure glaciale', fracasser: 'givre|4|5|Fracasser', bloc: 'givre|!5|1|Bloc de glace',
      coneAm: 'givre|5|3|Cône de froid amélioré', doigts: 'givre|5|3|Doigts de givre', barriere: 'givre|!7|1|Barrière de glace',
    },
    demoniste: {
      suppression: 'affliction|1|5|Suppression', corruptionAm: 'affliction|1|5|Corruption améliorée', connexionAm: 'affliction|2|2|Connexion améliorée',
      agonieAm: 'affliction|2|3|Malédiction d\'agonie améliorée', gangreconcentration: 'affliction|3|5|Gangreconcentration', crepuscule: 'affliction|4|2|Crépuscule',
      siphon: 'affliction|!4|1|Siphon de vie', epuisement: 'affliction|!5|1|Malédiction d\'épuisement', maitriseOmbre: 'affliction|6|5|Maîtrise de l\'ombre',
      pacte: 'affliction|!7|1|Pacte noir', pierreAm: 'demonologie|1|2|Pierre de soins améliorée', etreinte: 'demonologie|1|5|Étreinte démoniaque',
      succubeAm: 'demonologie|3|3|Succube améliorée', gangredomination: 'demonologie|!3|1|Gangredomination', puissanceImpie: 'demonologie|5|5|Puissance impie',
      sacrifice: 'demonologie|!5|1|Sacrifice démoniaque', maitreDemono: 'demonologie|6|5|Maître démonologue', lien: 'demonologie|!7|1|Lien d\'âme',
      traitAm: 'destruction|1|5|Trait de l\'ombre amélioré', cataclysme: 'destruction|1|5|Cataclysme', fleau: 'destruction|2|5|Fléau',
      devastation: 'destruction|3|5|Dévastation', brulure: 'destruction|!3|1|Brûlure de l\'ombre', intensite: 'destruction|3|2|Intensité',
      pyroclasme: 'destruction|5|2|Pyroclasme', ruine: 'destruction|!5|1|Ruine', tempete: 'destruction|6|5|Tempête ardente', conflagration: 'destruction|!7|1|Conflagration',
    },
    druide: {
      colereAm: 'equilibre|1|5|Colère améliorée', emprise: 'equilibre|!1|1|Emprise de la nature', empriseAm: 'equilibre|2|4|Emprise de la nature améliorée',
      sarmentsAm: 'equilibre|2|3|Sarments améliorés', eclatAm: 'equilibre|2|5|Éclat lunaire amélioré', augure: 'equilibre|!3|1|Augure de clarté',
      vengeance: 'equilibre|4|5|Vengeance', feuStellaireAm: 'equilibre|4|5|Feu stellaire amélioré (Classic)', grace: 'equilibre|5|1|Grâce de la nature',
      fureurLunaire: 'equilibre|6|5|Fureur lunaire', selenien: 'equilibre|!7|1|Forme de sélénien', ferocite: 'farouche|1|5|Férocité',
      agressivite: 'farouche|1|5|Agressivité farouche', impactBrutal: 'farouche|2|2|Impact brutal', peauEpaisse: 'farouche|2|5|Peau épaisse',
      rapiditeFeline: 'farouche|3|2|Rapidité féline', chargeFarouche: 'farouche|!3|1|Charge farouche', griffesAcerees: 'farouche|3|3|Griffes acérées',
      lambeauAm: 'farouche|4|2|Lambeau amélioré', frappesPredatrices: 'farouche|4|3|Frappes prédatrices|Frappes de prédateur',
      // Noms et rangs propres à Forever : Célérité farouche (2 rangs : +15 % de vitesse et +2 % d'esquive en félin par rang),
      // Griffes aiguisées (2 rangs à +3 % de critique)
      celeriteFarouche: 'farouche|3|2|Célérité farouche', griffesAiguisees: 'farouche|3|2|Griffes aiguisées', frenesieSanglante: 'farouche|4|2|Frénésie sanglante',
      furiePrimitive: 'farouche|4|2|Furie primitive', furieSauvage: 'farouche|5|2|Furie sauvage', lucioles: 'farouche|!5|1|Lucioles (farouche)|Lucioles farouches',
      coeur: 'farouche|6|5|Cœur de fauve|Coeur du fauve', chef: 'farouche|!7|1|Chef de la meute', furie: 'restauration|1|5|Furie|Fureur',
      naturaliste: 'restauration|2|5|Naturaliste', toucherAm: 'restauration|2|5|Toucher guérisseur amélioré', focusNature: 'restauration|2|5|Focalisation de la nature',
      enragerAm: 'restauration|2|2|Enrager amélioré', reflexion: 'restauration|3|3|Réflexion', recupAm: 'restauration|4|3|Récupération améliorée',
      rapiditeNature: 'restauration|!5|1|Rapidité de la nature', changeforme: 'restauration|3|3|Changeforme naturel', donNature: 'restauration|5|5|Don de la nature', prompte: 'restauration|!7|1|Prompte guérison',
      // Arbres de Forever (calculateur de talents Wowhead Forever) : talents propres à Forever ou au nouvel effet
      colereStellaire: 'equilibre|1|5|Colère stellaire', genese: 'equilibre|1|5|Genèse', lueur: 'equilibre|2|3|Lueur de la lune',
      luneEtoiles: 'equilibre|2|2|Lune et étoiles', majeste: 'equilibre|2|2|Majesté de la nature', allonge: 'equilibre|2|2|Allonge de la nature',
      splendeur: 'equilibre|3|1|Splendeur de la nature', essaim: 'equilibre|4|1|Essaim d\'insectes', stellaireSonne: 'equilibre|4|2|Feu stellaire amélioré',
      lacis: 'equilibre|5|2|Lacis', instinctNaturel: 'farouche|5|2|Instinct naturel', reactionNaturelle: 'farouche|6|5|Réaction naturelle',
      renvoi: 'restauration|2|3|Renvoi', floraison: 'restauration|3|1|Floraison', tranquillite: 'restauration|4|5|Tranquillité de l\'esprit',
      espritVif: 'restauration|5|3|Esprit vif', retablissementAm: 'restauration|6|5|Rétablissement amélioré', croissance: 'restauration|7|1|Croissance sauvage',
    },
  };
  // Builds JcJ des joueurs types, dans l'ordre où les points sont dépensés en montant de niveau
  const BUILDS = {
    guerrier: {
      armes: 'deviation:3 chargeAm:2 maitriseTactique:5 fulguranceAm:2 colereControlee:1 blessuresProfondes:3 spe2m:3 empaler:2 speHache:5 briseGenouAm:3 frappeMortelle:1 cruaute:5 rageDebridee:5 crPercant:1 executionAm:2 enrager:5 robustesse:2',
      fureur: 'cruaute:5 rageDebridee:5 crPercant:1 executionAm:2 enrager:5 rafale:5 sanguinaire:1 deviation:5 chargeAm:2 maitriseTactique:5 fulguranceAm:2 blessuresProfondes:3 empaler:2 colereControlee:1',
    },
    paladin: {
      vindicte: 'benediction:5 jugementAm:2 conviction:5 sceauAutorite:1 poursuite:2 spe2m:3 vengeance:5 repentir:1 forceDivine:5 intelDivine:5 marteauAm:3 faveurGardien:2 concentrationAm:3 lumiereGuerisseuse:3 illumination:5',
      sacre: 'forceDivine:5 intelDivine:5 lumiereGuerisseuse:3 illumination:5 faveurDivine:1 puissanceSacree:5 horionSacre:1 marteauAm:3 faveurGardien:2 concentrationAm:3 benediction:5 jugementAm:2 conviction:5 sceauAutorite:1 poursuite:2',
    },
    chasseur: {
      precision: 'efficacite:5 choc:5 vise:1 tirsMortels:5 oeilFaucon:3 dispersion:1 speDistance:5 aura:1 faucon:5 endurance:5 sauvagerie:5 piedSur:3 dissuasion:1 coupureAm:2',
      survie: 'sauvagerie:5 dissuasion:1 coupureAm:3 piedSur:3 instinct:3 contreAttaque:1 reflexes:5 wyverne:1 efficacite:5 choc:5 vise:1 tirsMortels:5 oeilFaucon:3 dispersion:1 speDistance:5 faucon:4',
      maitrise: 'faucon:5 endurance:5 ferocite:5 intimidation:1 frenesie:5 courroux:1 efficacite:5 choc:3 vise:1 tirsMortels:5 sauvagerie:5 piedSur:3 dissuasion:1 coupureAm:2 oeilFaucon:4',
    },
    voleur: {
      combat: 'surinerAm:3 pernicieuseAm:2 reflexes:5 precision:5 coupDePiedAm:2 endurance:2 ambidextrie:5 deluge:1 speEpee:5 agressivite:3 adrenaline:1 malice:5 evisAm:3 impitoyable:3 meurtre:2 implacables:1 letalite:3',
      finesse: 'opportunite:5 insaisissable:2 camouflage:3 initiative:3 embuscadeAm:3 fantomatique:1 saleCoups:2 preparation:1 hemorragie:1 premeditation:1 malice:5 impitoyable:3 meurtre:2 implacables:1 letalite:5 sangFroid:1 evisAm:3 vigueur:1 poisonsAm:3 surinerAm:3 reflexes:3',
      assassinat: 'malice:5 evisAm:3 impitoyable:3 meurtre:2 implacables:1 letalite:5 poisonsAm:5 sangFroid:1 vigueur:1 destin:1 surinerAm:3 pernicieuseAm:2 reflexes:5 precision:5 coupDePiedAm:2 endurance:2 ambidextrie:5',
    },
    pretre: {
      ombre: 'connexion:5 blackout:5 motDouleurAm:2 focalOmbre:5 criAm:2 attaqueAm:5 fouet:1 etreinte:1 silence:1 tissage:2 tenebres:2 formeOmbre:1 volonte:5 bouclierAm:3 martyre:2 focalisation:1 meditation:3 agilite:2',
      discipline: 'volonte:5 bouclierAm:3 martyre:2 focalisation:1 meditation:3 agilite:5 force:5 infusion:1 connexion:5 blackout:5 motDouleurAm:2 focalOmbre:3 criAm:2 attaqueAm:5 fouet:1 silence:1 etreinte:1 focalSoins:1',
    },
    chaman: {
      amelioration: 'frappesFoudroyantes:5 loupAm:2 anticipation:3 rafale:5 robustesse:2 armesElem:3 parade:1 maitriseArmes:5 frappeTempete:1 convection:5 commotion:5 focalElem:1 appelFoudre:5 reverberation:3',
      elementaire: 'convection:5 commotion:5 focalElem:1 reverberation:5 appelFoudre:5 oeil:3 fureurElem:1 maitriseFoudre:5 maitriseElem:1 guideNature:3 focalSoins:5 vagueAm:5 maitriseFlots:5 rapidite:1 frappesFoudroyantes:1',
      restauration: 'vagueAm:5 guideNature:3 focalSoins:5 maitriseFlots:5 rapidite:1 convection:5 commotion:5 focalElem:1 reverberation:5 appelFoudre:5 oeil:3 frappesFoudroyantes:5 loupAm:2 anticipation:1',
    },
    mage: {
      givre: 'eclairAm:5 precisionElem:3 eclats:5 engelure:3 novaAm:2 permafrost:3 glacePercante:2 morsureGlace:1 fracasser:5 bloc:1 coneAm:2 doigts:3 barriere:1 focalArcanes:2 concentration:5 contresortAm:2 meditation:3 presence:1 esprit:1',
      arcanes: 'focalArcanes:5 concentration:5 contresortAm:2 meditation:3 colereArcanes:1 presence:1 esprit:5 instabilite:3 pouvoir:1 eclairAm:5 precisionElem:3 eclats:5 engelure:3 novaAm:2 permafrost:3 glacePercante:3 morsureGlace:1',
      feu: 'bouleAm:5 impact:5 enflammer:5 traitAm:3 incineration:2 pyro:1 ame:2 masse:3 vague:1 puissanceFeu:5 combustion:1 focalArcanes:2 concentration:5 contresortAm:2 meditation:3 eclairAm:5 precisionElem:1',
    },
    demoniste: {
      affliction: 'suppression:5 corruptionAm:5 connexionAm:2 agonieAm:3 gangreconcentration:2 crepuscule:2 siphon:1 epuisement:1 maitriseOmbre:5 pacte:1 pierreAm:2 etreinte:5 succubeAm:3 gangredomination:1 puissanceImpie:3 traitAm:5 cataclysme:5',
      demonologie: 'pierreAm:2 etreinte:5 succubeAm:3 gangredomination:1 puissanceImpie:5 sacrifice:1 maitreDemono:5 lien:1 suppression:5 corruptionAm:5 connexionAm:2 agonieAm:3 gangreconcentration:3 crepuscule:2 siphon:1 epuisement:1 maitriseOmbre:1',
      destruction: 'traitAm:5 cataclysme:5 fleau:5 devastation:5 brulure:1 intensite:2 pyroclasme:2 ruine:1 tempete:4 conflagration:1 suppression:5 corruptionAm:5 connexionAm:2 agonieAm:3 crepuscule:2 siphon:1 maitriseOmbre:2',
    },
    druide: {
      farouche: 'ferocite:5 impactBrutal:2 peauEpaisse:3 rapiditeFeline:2 chargeFarouche:1 griffesAcerees:3 lambeauAm:2 frappesPredatrices:3 frenesieSanglante:2 furieSauvage:2 lucioles:1 coeur:5 chef:1 furie:5 naturaliste:5 enragerAm:2 reflexion:3 recupAm:3 focusNature:1',
      equilibre: 'colereAm:5 emprise:1 empriseAm:4 sarmentsAm:3 eclatAm:5 augure:1 vengeance:5 feuStellaireAm:5 grace:1 selenien:1 furie:5 toucherAm:5 focusNature:5 reflexion:3 recupAm:1 rapiditeNature:1',
      restauration: 'furie:5 toucherAm:5 focusNature:5 reflexion:3 recupAm:3 rapiditeNature:1 donNature:5 prompte:1 colereAm:5 emprise:1 empriseAm:4 sarmentsAm:3 eclatAm:5 augure:1 naturaliste:4',
    },
  };
  // Lecture des talents : ceux de la fiche (nom et rang), sinon le build type de la spécialisation
  function lireTalents(p, classe, n) {
    const defs = TALENTS[classe] || {};
    const t = {}, points = {};
    for (const sp of p.specs || []) points[sp.id] = sp.points || 0;
    const parNom = new Map();
    for (const [cle, def] of Object.entries(defs)) for (const nom of def.split('|').slice(3)) parNom.set(sansAccent(nom), cle);
    const fiche = (p.talents || []).filter((x) => x && (typeof x === 'string' || x.nom));
    if (fiche.length) {
      for (const x of fiche) {
        const nom = sansAccent(typeof x === 'string' ? x : x.nom);
        const cle = parNom.get(nom);
        if (cle) t[cle] = Math.max(t[cle] || 0, typeof x === 'string' ? 1 : x.rang || 1);
      }
      // Les talents décisifs absents de la liste (nom différent sur Forever) : supposés pris si l'arbre le permet
      for (const [cle, def] of Object.entries(defs)) {
        const [arbre, palier] = def.split('|');
        if (palier[0] === '!' && !t[cle] && (points[arbre] || 0) >= 5 * (Number(palier.slice(1)) - 1) + 1 && (points[arbre] || 0) >= 11) {
          // Seulement si aucun talent de la fiche ne porte un nom proche
          if (!fiche.some((x) => sansAccent(typeof x === 'string' ? x : x.nom) === sansAccent(def.split('|')[3]))) t[cle] = 0;
        }
      }
      return { t, points };
    }
    const builds = BUILDS[classe] || {};
    const build = builds[p.spec] || Object.values(builds)[0] || '';
    let reste = Math.max(0, n - 9);
    const pts = {};
    for (const morceau of build.split(/\s+/).filter(Boolean)) {
      if (reste <= 0) break;
      const [cle, r] = morceau.split(':');
      const def = defs[cle];
      if (!def) continue;
      const [arbre, palier] = def.split('|');
      // Un palier demande 5 points par rang de palier dans l'arbre : ceux qui manquent vont dans des
      // talents que le moteur ne simule pas (Frappe héroïque améliorée, Tueur de bêtes…)
      const manque = 5 * (Number(palier.replace('!', '')) - 1) - (pts[arbre] || 0);
      if (manque > 0) {
        const f = Math.min(manque, reste);
        reste -= f; pts[arbre] = (pts[arbre] || 0) + f;
        if (reste <= 0) break;
      }
      const x = Math.min(Number(r), reste);
      t[cle] = x; reste -= x; pts[arbre] = (pts[arbre] || 0) + x;
    }
    // Les points par arbre du joueur type viennent de son build
    return { t, points: Object.keys(pts).length ? pts : points };
  }
  const talent = (c, cle) => c.t[cle] || 0;

  // Rang d'un sort au niveau du personnage : [niveau, valeurs…], le plus haut rang appris
  function rangDe(c, table) {
    let r = null;
    for (const x of table) if (x[0] <= c.niveau) r = x;
    return r;
  }

  // ------------------------------------------------------------ état
  function aura(s, c, id) { const a = c.auras[id]; return a && a.fin > s.t ? a : null; }
  function retirer(c, id) { delete c.auras[id]; }
  function autre(s, c) { return s.c[1 - c.cote]; }
  function distance(s) { return Math.abs(s.c[0].x - s.c[1].x); }
  function pct(c) { return c.pv / c.pvMax; }
  const CONTROLES = ['etourdi', 'peur', 'incap', 'horreur', 'bloc'];
  function controle(s, c) { return CONTROLES.some((id) => aura(s, c, id)); }
  function cc(s, c) { return CONTROLES.find((id) => aura(s, c, id) && id !== 'bloc') || null; }
  function enracine(s, c) { return !!aura(s, c, 'racine'); }
  // Contrôle rompu par les dégâts (Métamorphose, Cécité, Repentir, Séduction…) : on ne frappe pas la cible
  function fragile(s, c) {
    for (const id of ['incap', 'peur']) { const a = aura(s, c, id); if (a && a.casse) return true; }
    return false;
  }
  function dotsSur(s, c) { return Object.keys(c.auras).some((id) => id.startsWith('dot_') && c.auras[id].fin > s.t && !c.auras[id].soin); }
  function immunise(s, c, ecole) {
    if (aura(s, c, 'bloc') || aura(s, c, 'bulle')) return true;
    return ecole === 'physique' && !!aura(s, c, 'protection');
  }
  function furtif(s, c) { return !!aura(s, c, 'furtif'); }
  // Un personnage camouflé reste invisible tant qu'on n'est pas presque à son contact
  function visible(s, c) { return c.pv > 0 && (!furtif(s, c) || distance(s) < 2.5); }
  function occupe(c) { return !!(c.incant || c.canal); }
  // Ralentissement : seul le plus fort compte (comme en jeu)
  function ralenti(s, c) {
    if (aura(s, c, 'liberte')) return 1;
    let f = 1;
    for (const id in c.auras) { const a = c.auras[id]; if (a.fin > s.t && a.ralenti) f = Math.min(f, a.ralenti); }
    if (c.lienSubi) f = Math.min(f, 0.5);
    return f;
  }
  function rang(c, arbre) { return c.points[arbre] || 0; }
  function connait(c, ab) {
    if (c.niveau < (ab.niveau || 1)) return false;
    if (ab.spec && c.spec !== ab.spec) return false;
    if (ab.talent) {
      if (typeof ab.talent === 'string') return (c.t || {})[ab.talent] > 0;
      const nom = sansAccent(ab.talent.nom);
      if (c.talents && c.talents.has(nom)) return true;
      return rang(c, ab.talent.arbre) >= ab.talent.points;
    }
    return true;
  }
  const meleeDe = (c) => CLASSES[c.classe].melee || c.forme === 'felin' || c.forme === 'ours' || (c.classe === 'chaman' && c.spec === 'amelioration');
  // Portée de mêlée : plus longue quand les deux combattants sont en mouvement
  function aPortee(s, c, portee) {
    const d = distance(s);
    const e = autre(s, c);
    return d <= portee + (portee <= MELEE && c.bouge && e.bouge ? LATITUDE : 0);
  }

  function log(s, c, type, texte, icone) {
    if (s.journal) s.journal.push({ t: r1(s.t), cote: c ? c.cote : null, type, texte, icone: icone || null });
  }
  // Cinématique : coups reçus (chiffres flottants) et sorts lancés (frise), seulement en mode journal
  function coup(s, cible, nom, icone, m, genre) {
    if (s.coups && cible.cote != null) s.coups.push({ t: s.t, cible: cible.cote, nom, icone: icone || null, m: Math.round(m || 0), genre });
  }
  function action(s, c, ab) {
    if (s.actions) s.actions.push({ t: s.t, camp: c.cote, nom: ab.nom, icone: ab.icone || null, genre: /^Forme/.test(ab.nom) ? 'forme' : ab.cible === 'soi' ? 'soi' : 'cible' });
  }
  function compter(c, cle, nom, x, icone) {
    const b = c.bilan[cle];
    if (!b[nom]) b[nom] = { total: 0, n: 0, icone: icone || null };
    b[nom].total += x; b[nom].n++;
  }
  // Le familier compte dans le bilan de son maître
  const maitre = (s, c) => (c.maitre != null ? s.c[c.maitre] : c);

  // ------------------------------------------------------------ contrôles
  // Rendements décroissants par famille : 100 %, 50 %, 25 %, puis immunité, remis à zéro 18 s après le dernier effet.
  // Les étourdissements aléatoires (Impact, Spécialisation Masse), les immobilisations aléatoires (Engelure,
  // Brise-genou amélioré) et les silences n'en ont pas.
  const DR = { etourdi: 1, etourdiAlea: 1, peur: 1, mouton: 1, incap: 1, cecite: 1, racine: 1, horreur: 1 };
  // Immunités de mécanique : Rage berserker (peur, incapacité), Liberté (immobilisation, ralentissement)
  function insensibleA(s, c, cat) {
    if ((cat === 'peur' || cat === 'incap') && aura(s, c, 'rageBerserker')) return 'Rage berserker';
    if (cat === 'racine' && aura(s, c, 'liberte')) return 'Liberté';
    if (cat === 'peur' && aura(s, c, 'gardePeur')) { retirer(c, 'gardePeur'); return 'Gardien de peur'; }
    return null;
  }
  function poser(s, src, cible, id, duree, data) {
    data = data || {};
    if (cible.pv <= 0) return false;
    const nefaste = data.nefaste !== false && src !== cible;
    if (nefaste && immunise(s, cible, data.ecole)) return false;
    const cat = data.cat || null;
    if (nefaste && cat) {
      const imm = insensibleA(s, cible, cat);
      if (imm) { log(s, cible, 'info', `${data.nom || id} : ${cible.nom} est insensible (${imm})`); coup(s, cible, data.nom || id, data.icone, 0, 'insensible'); return false; }
    }
    if (nefaste && data.ralenti && aura(s, cible, 'liberte')) return false;
    const groupe = data.dr === undefined ? (DR[cat] ? cat : null) : data.dr;
    if (nefaste && groupe && !data.sansDR) {
      const d = cible.dr[groupe] || (cible.dr[groupe] = { n: 0, fin: 0 });
      if (d.fin < s.t) d.n = 0;
      if (d.n >= 3) { log(s, cible, 'info', `${data.nom || id} : ${cible.nom} est insensible (rendements décroissants)`); coup(s, cible, data.nom || id, data.icone, 0, 'insensible'); return false; }
      duree *= [1, 0.5, 0.25][d.n];
      d.n++; d.fin = s.t + duree + 18;
    }
    const id2 = cat && id !== cat ? cat : id;
    cible.auras[id2] = Object.assign({ fin: s.t + duree, debut: s.t, src: src.cote != null ? src.cote : src.maitre, nom: data.nom || id, subis: 0, nefaste }, data);
    if (cat && CONTROLES.includes(id2)) {
      annuler(s, cible, null);
      if (cible.prochainCoup && cible.classe !== 'druide') cible.prochainCoup = null;
      cible.bilan.cc[data.nom || id2] = (cible.bilan.cc[data.nom || id2] || 0) + duree;
      if (s.journal) s.evenements.push({ t: s.t, cote: cible.cote, texte: `${data.nom || id2} ${r1(duree)} s` });
      log(s, src.cote != null ? src : s.c[src.maitre], 'cc', `${data.nom || id2} : ${cible.nom} ${r1(duree)} s`);
    }
    if (cat === 'racine' && cible.forme && cible.classe === 'druide') cible.racineDepuis = s.t;
    return true;
  }
  function retirerEntraves(s, c) {
    for (const id of Object.keys(c.auras)) if (c.auras[id].ralenti || id === 'racine') delete c.auras[id];
  }
  // Dissipation : retire jusqu'à n effets du type voulu (magie, poison, maladie, malédiction)
  function dissiper(s, src, cible, types, n, nefastes, nom) {
    let k = 0;
    for (const id of Object.keys(cible.auras)) {
      if (k >= n) break;
      const a = cible.auras[id];
      if (!a || a.fin <= s.t || !a.disp || !types.includes(a.disp)) continue;
      if (!!a.nefaste !== nefastes) continue;
      delete cible.auras[id]; k++;
      if (id === 'racine' || a.cat) log(s, src, 'info', `${nom} : ${a.nom} dissipé`);
      else log(s, src, 'info', `${nom} : ${a.nom} retiré à ${cible.nom}`);
    }
    return k;
  }
  const aDissiper = (s, c, types, nefastes) => Object.values(c.auras).some((a) => a.fin > s.t && a.disp && types.includes(a.disp) && !!a.nefaste === nefastes && !a.mineur);

  // ------------------------------------------------------------ incantations
  function annuler(s, c, raison) {
    if (c.incant) { if (raison) log(s, c, 'echec', `${c.incant.ab.nom} interrompu (${raison})`, c.incant.ab.icone); c.incant = null; }
    if (c.canal) { if (raison) log(s, c, 'echec', `${c.canal.ab.nom} interrompu (${raison})`, c.canal.ab.icone); c.canal = null; }
  }
  // Interruption : coupe le sort et verrouille son école
  function interrompre(s, src, cible, duree, nom) {
    const ab = cible.incant ? cible.incant.ab : cible.canal ? cible.canal.ab : null;
    if (!ab || !ab.sort) return false;
    annuler(s, cible, nom);
    cible.auras.verrou = { fin: s.t + duree, ecole: ab.ecole, nom: 'Verrouillage', nefaste: true };
    log(s, src.cote != null ? src : s.c[src.maitre], 'cc', `${nom} : école ${ECOLES[ab.ecole] || ab.ecole} verrouillée ${duree} s`);
    if (s.journal) s.evenements.push({ t: s.t, cote: cible.cote, texte: `${nom} (${duree} s)` });
    return true;
  }
  const RECUL = [1.0, 0.8, 0.6, 0.4, 0.2];
  // Recul d'incantation : chaque coup repousse le sort (dégressif), une canalisation perd 25 % de sa durée
  function reculer(s, c, src) {
    if (!c.incant && !c.canal) return;
    const ab = (c.incant || c.canal).ab;
    if (c.antiRecul && s.alea() < c.antiRecul(s, ab)) return;
    if (c.incant) {
      const k = c.incant;
      const x = RECUL[Math.min(k.recul, 4)];
      // Le sort ne revient pas en arrière au-delà de son début
      k.fin = Math.min(k.fin + x, s.t + (k.fin - k.debut));
      k.recul++;
    } else {
      const k = c.canal;
      k.fin -= k.ab.canal * 0.25;
      if (k.fin <= s.t) c.canal = null;
    }
    void src;
  }

  // ------------------------------------------------------------ tables d'attaque
  // Écart de compétence : 5 points par niveau, 0,04 % par point sur chaque ligne de la table
  const ECOLES = { physique: 'physique', arcane: 'des Arcanes', feu: 'du Feu', givre: 'du Givre', nature: 'de la Nature', ombre: 'de l\'Ombre', sacre: 'du Sacré' };
  const LIBELLES = { rate: 'raté', esquive: 'esquivé', parade: 'paré', bloque: 'bloqué', resiste: 'résisté' };
  // Dans le dos : ouverture depuis le camouflage, cible contrôlée ou en fuite
  function dansLeDos(s, src, cible, o) {
    return !!(o.dos || o.ouverture || aura(s, cible, 'etourdi') || aura(s, cible, 'incap') || aura(s, cible, 'peur') || aura(s, cible, 'horreur'));
  }
  function critMelee(s, src, cible, o) {
    let crit = o.distance ? src.critDistance : src.forme === 'felin' || src.forme === 'ours' ? src.critFelin : src.crit;
    crit += o.critBonus || 0;
    crit -= Math.max(0, cible.niveau - src.niveau) * 5 * 0.04;
    if (aura(s, cible, 'etourdi') && src.t && src.t.instinct) crit += 0;
    return crit;
  }
  function jetMelee(s, src, cible, o) {
    o = o || {};
    const diff = (cible.niveau - src.niveau) * 5;
    const dos = dansLeDos(s, src, cible, o);
    const etourdi = !!(aura(s, cible, 'etourdi') || aura(s, cible, 'incap'));
    let rate = Math.max(0, 5 + diff * 0.04 - (o.distance ? src.toucherDistance : src.toucher));
    if (o.blanc && src.ambidextre) rate += 19;
    let esq = 0, par = 0, blo = 0;
    if (!o.inesquivable && !dos && !etourdi && !o.distance) esq = Math.max(0, cible.esquive + diff * 0.04 + (aura(s, cible, 'evasion') ? 50 : 0) - (src.reductionEsquive || 0));
    if (!o.inesquivable && !dos && !etourdi && !o.distance && (PARADE[cible.classe] || cible.peutParer) && !(cible.forme)) par = Math.max(0, cible.parade + diff * 0.04 + (aura(s, cible, 'dissuasion') ? 25 : 0));
    if (!dos && !etourdi && cible.bouclier) blo = Math.max(0, cible.blocage + diff * 0.04);
    const crit = Math.max(0, critMelee(s, src, cible, o));
    const r = s.alea() * 100;
    if (o.blanc) {
      // Coup blanc : un seul jet sur toute la table
      let x = rate; if (r < x) return { r: 'rate' };
      if (r < (x += esq)) return { r: 'esquive' };
      if (r < (x += par)) return { r: 'parade' };
      if (r < (x += blo)) return { r: 'touche', bloque: true };
      if (r < x + crit) return { r: 'touche', crit: true };
      return { r: 'touche' };
    }
    // Technique : raté, esquive, parade sur un premier jet ; blocage puis critique ensuite
    let x = rate; if (r < x) return { r: 'rate' };
    if (r < (x += esq)) return { r: 'esquive' };
    if (r < (x += par)) return { r: 'parade' };
    const bloque = blo > 0 && s.alea() * 100 < blo;
    let estCrit = s.alea() * 100 < crit;
    if (aura(s, src, 'sangFroid') && !o.distance) { estCrit = true; retirer(src, 'sangFroid'); }
    return { r: 'touche', crit: estCrit, bloque };
  }
  // Toucher des sorts : 4/5/6 % de raté à +0/+1/+2 niveaux, puis 7 % de plus par niveau (au moins 1 %)
  function rateSort(src, cible) {
    const ecart = cible.niveau - src.niveau;
    const base = ecart <= 0 ? Math.max(1, 4 + ecart) : ecart <= 2 ? 4 + ecart : 6 + 7 * (ecart - 2);
    return borne(base - (src.toucherSorts || 0), 1, 99);
  }
  // Atténuation moyenne d'une résistance, tirée par quarts (0, 25, 50, 75 %)
  function resistance(s, src, cible, ecole) {
    if (!ecole || ecole === 'physique' || ecole === 'sacre') return 0;
    const R = Math.max(0, (cible.res[ecole] || 0) + resAura(s, cible, ecole) - (src.penetration || 0));
    return Math.min(0.75, 0.75 * R / (5 * Math.max(src.niveau, 20)));
  }
  function resAura(s, c, ecole) {
    let r = 0;
    for (const id in c.auras) { const a = c.auras[id]; if (a.fin > s.t && a.res) r += a.res[ecole] || a.res.tout || 0; }
    return r;
  }
  function quartResiste(s, moy) {
    if (moy <= 0) return 0;
    const x = moy * 4, bas = Math.floor(x);
    return Math.min(3, bas + (s.alea() < x - bas ? 1 : 0)) / 4;
  }

  // ------------------------------------------------------------ dégâts, soins
  function reduction(armure, niveau) { const a = Math.max(0, armure); return Math.min(0.75, a / (a + 400 + 85 * niveau)); }
  function armureEffective(s, c) {
    let a = c.armure * (c.multArmure || 1);
    for (const id in c.auras) { const x = c.auras[id]; if (x.fin > s.t) { if (x.armure) a += x.armure; if (x.multArmure) a *= x.multArmure; } }
    return Math.max(0, a);
  }
  function multiplicateur(s, src, cible, o) {
    let m = 1;
    const ec = o.ecole || 'physique';
    if (aura(s, src, 'pouvoirArcanes') && ec !== 'physique') m *= 1.3;
    if (aura(s, src, 'infusion') && ec !== 'physique') m *= 1.2;
    if (aura(s, src, 'courrouxBestial')) m *= 1.5;
    if (aura(s, src, 'enrage') && ec === 'physique') m *= 1 + 0.05 * Math.max(1, talent(src, 'enrager'));
    if (src.multDegats) m *= src.multDegats;
    if (src.multEcole && src.multEcole[ec]) m *= src.multEcole[ec];
    if (ec === 'ombre' && aura(s, src, 'formeOmbre')) m *= 1.15;
    if (o.periodique && src.multDot && src.multDot[ec]) m *= src.multDot[ec];
    // Côté cible
    if (aura(s, cible, 'ecorce')) m *= 0.8;
    if (ec === 'physique' && aura(s, cible, 'formeOmbre')) m *= 0.85;
    if (aura(s, cible, 'postureDefensive')) m *= 0.9;
    if (aura(s, cible, 'rageBerserker') || aura(s, cible, 'postureBerserker')) m *= 1.1;
    if (aura(s, cible, 'enrage')) m *= 1;
    const tissage = aura(s, cible, 'tissage');
    if (tissage && ec === 'ombre') m *= 1 + 0.03 * tissage.n;
    const vuln = aura(s, cible, 'vulnerabilite');
    if (vuln && vuln.ecole === ec) m *= 1 + vuln.x;
    for (const id of ['maledictionElements', 'maledictionOmbre']) {
      const a = aura(s, cible, id);
      if (a && a.ecoles.includes(ec)) m *= 1 + a.x;
    }
    const givre = aura(s, cible, 'hiver');
    if (givre && ec === 'givre') m *= 1;
    if (cible.multSubis) m *= cible.multSubis;
    if (cible.multSubisEcole && cible.multSubisEcole[ec]) m *= cible.multSubisEcole[ec];
    return m;
  }
  // Absorptions : Mot de pouvoir : Bouclier, Barrière de glace, Bouclier de mana, Gardes (feu, givre, ombre), Sacrifice…
  function absorber(s, cible, m, ecole) {
    let absorbe = 0;
    for (const id of Object.keys(cible.auras)) {
      if (m <= 0) break;
      const b = aura(s, cible, id);
      if (!b || b.reste == null || (b.ecoles && !b.ecoles.includes(ecole))) continue;
      let x = Math.min(Math.round(b.reste), m);
      if (b.mana) { x = Math.min(x, Math.floor(cible.mana / b.mana)); cible.mana -= x * b.mana; }
      b.reste -= x; m -= x; absorbe += x;
      if (b.reste < 1 || (b.mana && cible.mana < b.mana)) retirer(cible, id);
    }
    return { m, absorbe };
  }
  function degats(s, src, cible, montant, o) {
    const auteur = maitre(s, src);
    auteur.absorbe = 0;
    if (cible.pv <= 0 || (auteur.pv <= 0 && !o.periodique)) return 0;
    if (cible.maitre != null) return degatsFamilier(s, src, cible, montant, o);
    const ec = o.ecole || 'physique';
    if (immunise(s, cible, ec)) { log(s, auteur, 'echec', `${o.nom} : ${cible.nom} est insensible`, o.icone); coup(s, cible, o.nom, o.icone, 0, 'insensible'); return 0; }
    let m = montant * multiplicateur(s, src, cible, o);
    if (ec === 'physique' && !o.saignement) m *= 1 - reduction(armureEffective(s, cible), src.niveau);
    if (o.crit) m *= o.multCrit || (ec === 'physique' ? 2 : 1.5);
    if (o.resiste) m *= 1 - o.resiste;
    if (o.bloque) m = Math.max(0, m - cible.valeurBlocage);
    m = m > 0 ? Math.max(1, Math.round(m)) : 0;
    // Lien d'âme : 20 % des dégâts passent au familier
    const lien = cible.familier && cible.familier.pv > 0 && aura(s, cible, 'lienAme');
    if (lien && m > 1) { const x = Math.round(m * 0.2); m -= x; degatsFamilier(s, src, cible.familier, x, { nom: 'Lien d\'âme', ecole: 'ombre', brut: true }); }
    const ab = absorber(s, cible, m, ec);
    m = ab.m;
    auteur.absorbe = ab.absorbe;
    cible.pv -= m;
    cible.dernierCombat = s.t; auteur.dernierCombat = s.t;
    coup(s, cible, o.nom, o.icone, m || ab.absorbe, m ? (o.crit ? 'crit' : 'degat') : 'absorbé');
    compter(auteur, 'degats', o.nom, m, o.icone);
    // Rage : 7,5 × d / c pour les coups blancs donnés, 2,5 × d / c pour les dégâts reçus
    if (o.blanc && (src.classe === 'guerrier' || src.forme === 'ours') && src.maitre == null) src.rage = Math.min(100, src.rage + 7.5 * m / facteurRage(src.niveau));
    if ((cible.classe === 'guerrier' || cible.forme === 'ours') && m > 0) cible.rage = Math.min(100, cible.rage + 2.5 * m / facteurRage(cible.niveau) * (cible.t.rageDebridee && cible.classe === 'guerrier' ? 1 : 1));
    if (m > 0 && o.zone !== undefined) void 0;
    // Ce qui cède aux dégâts
    if (m > 0 || ab.absorbe > 0) {
      if (furtif(s, cible) && !o.periodiqueMasque) { retirer(cible, 'furtif'); log(s, cible, 'info', `${cible.nom} sort de l'ombre`); }
      if (aura(s, cible, 'guepard') && !o.periodique) { retirer(cible, 'guepard'); poser(s, src, cible, 'hebete', 4, { ralenti: 0.5, nom: 'Hébété' }); }
      for (const id of ['incap', 'peur', 'racine', 'horreur']) {
        const a = aura(s, cible, id);
        if (!a) continue;
        if (a.casse && !(o.periodique && a.resistePeriodique)) { retirer(cible, id); log(s, cible, 'info', `${a.nom} rompu par les dégâts`); if (a.apres) a.apres(s, cible); continue; }
        if (a.seuil) { a.subis += m + ab.absorbe; if (a.subis >= a.seuil) { retirer(cible, id); log(s, cible, 'info', `${a.nom} rompu par les dégâts`); } }
      }
      if (m > 0) reculer(s, cible, src);
      if (m > 0 && cible.surDegats) cible.surDegats(s, cible, src, m, o);
      if (m > 0 && auteur.surDegatsFaits) auteur.surDegatsFaits(s, auteur, cible, m, o);
    }
    if (cible.pv <= 0) { cible.pv = 0; s.fin = true; }
    return m;
  }
  // Familiers : leurs points de vie, leur armure ; leurs dégâts comptent pour le maître
  function degatsFamilier(s, src, f, montant, o) {
    if (f.pv <= 0) return 0;
    let m = montant;
    if (!o.brut) {
      m *= multiplicateur(s, src, f, o);
      if ((o.ecole || 'physique') === 'physique' && !o.saignement) m *= 1 - reduction(f.armure, src.niveau);
      if (o.crit) m *= o.ecole === 'physique' ? 2 : 1.5;
    }
    m = Math.max(1, Math.round(m));
    f.pv -= m;
    compter(maitre(s, src), 'degats', `${o.nom} (familier)`, m, o.icone);
    if (f.pv <= 0) {
      f.pv = 0;
      const m2 = s.c[f.maitre];
      log(s, m2, 'info', `${f.nom} de ${m2.nom} meurt`);
      retirer(m2, 'lienAme');
    }
    return m;
  }
  // Effet de zone autour de src : touche aussi le familier adverse s'il est au contact
  function zone(s, src, cible, rayon, f) {
    const fam = cible.familier;
    if (fam && fam.pv > 0 && fam.melee && distance(s) <= rayon) f(fam);
  }
  function soigner(s, c, montant, nom, icone, crit, src) {
    if (c.pv <= 0) return 0;
    let m = montant * (crit ? 1.5 : 1);
    let red = 1;
    for (const id in c.auras) { const a = c.auras[id]; if (a.fin > s.t && a.soinsRecus) red = Math.min(red, a.soinsRecus); }
    m *= red * (c.multSoinsRecus || 1);
    m = Math.round(Math.max(0, Math.min(m, c.pvMax - c.pv)));
    c.pv += m;
    if (m > 0) coup(s, c, nom, icone, m, 'soin');
    compter(src || c, 'soins', nom, m, icone);
    return m;
  }

  // Technique physique : le jet décide, puis les dégâts ; renvoie le résultat du jet ou null si raté
  const absorbeTexte = (c) => (c.absorbe ? ` (${c.absorbe} absorbés)` : '');
  function echecTexte(s, c, e, ab, j) {
    log(s, c, 'echec', `${ab.nom} : ${LIBELLES[j]}`, ab.icone);
    coup(s, e, ab.nom, ab.icone, 0, LIBELLES[j]);
    if (j === 'esquive') c.esquiveSubie = s.t;
    if (j === 'parade') e.paradeFaite = s.t;
    if (j === 'esquive' || j === 'parade') { e.evitement = s.t; e.esquiveFaite = s.t; }
  }
  function frappe(s, c, e, ab, montant, o) {
    o = o || {};
    const j = o.jet || jetMelee(s, c, e, o);
    if (j.r !== 'touche') { echecTexte(s, c, e, ab, j.r); return null; }
    const x = degats(s, c, e, montant, Object.assign({ nom: ab.nom, icone: ab.icone, ecole: 'physique', crit: j.crit, bloque: j.bloque, multCrit: j.crit ? c.multCritMelee(ab, o) : 1 }, o));
    log(s, c, 'degat', `${ab.nom} : ${x}${j.crit ? ' (critique)' : ''}${j.bloque ? ' (bloqué)' : ''}${absorbeTexte(c)}`, ab.icone);
    if (j.crit && c.surCritique) c.surCritique(s, c, e, ab);
    if (j.crit && e.surCritSubi) e.surCritSubi(s, e, c);
    if (c.surTouche) c.surTouche(s, c, e, ab, x, o);
    return j;
  }
  // Jet seul (techniques sans dégâts directs) : renvoie vrai si elle touche
  function touche(s, c, e, ab, o) {
    const j = jetMelee(s, c, e, o || {});
    if (j.r !== 'touche') { echecTexte(s, c, e, ab, j.r); return false; }
    return true;
  }
  // Sort de dégâts : raté selon le niveau, résistance partielle, critique, absorptions
  function sortTouche(s, c, e, ab, o) {
    o = o || {};
    if (aura(s, e, 'glebe') && ab.sort && ab.ecole !== 'physique') {
      // Totem de glèbe : le premier sort hostile est détourné sur le totem
      retirer(e, 'glebe');
      log(s, c, 'echec', `${ab.nom} : détourné par le Totem de glèbe`, ab.icone); coup(s, e, ab.nom, ab.icone, 0, 'absorbé');
      return false;
    }
    let rate = rateSort(c, e) - (c.toucherEcole ? c.toucherEcole[ab.ecole] || 0 : 0);
    if (o.binaire || ab.binaire) rate += resistance(s, c, e, ab.ecole) * 100;
    if (s.alea() * 100 < rate) { log(s, c, 'echec', `${ab.nom} : résisté`, ab.icone); coup(s, e, ab.nom, ab.icone, 0, 'résisté'); return false; }
    return true;
  }
  function sortDegats(s, c, e, ab, montant, o) {
    o = o || {};
    if (!o.dejaTouche && !sortTouche(s, c, e, ab, o)) return null;
    const ecole = o.ecole || ab.ecole;
    let crit = s.alea() * 100 < c.critSort + (c.critEcole ? c.critEcole[ecole] || 0 : 0) + (o.critBonus || 0);
    if (aura(s, c, 'maitrise') && !o.sansMaitrise) { crit = true; retirer(c, 'maitrise'); }
    if (o.sansCrit) crit = false;
    const resiste = o.binaire || ab.binaire ? 0 : quartResiste(s, resistance(s, c, e, ecole));
    const coef = o.coef != null ? o.coef : ab.coef || 0;
    const x = degats(s, c, e, montant + coef * c.psEcole(ecole), Object.assign({ nom: ab.nom, icone: ab.icone, ecole, crit, resiste, multCrit: crit ? c.multCritSort(ecole) : 1 }, o));
    log(s, c, 'degat', `${ab.nom} : ${x}${crit ? ' (critique)' : ''}${resiste ? ` (${Math.round(resiste * 100)} % résisté)` : ''}${absorbeTexte(c)}`, ab.icone);
    if (crit) c.dernierCrit = x;
    if (crit && c.surCritSort) c.surCritSort(s, c, e, ab);
    return { x, crit };
  }
  function sortSoin(s, c, ab, montant, o) {
    o = o || {};
    const crit = s.alea() * 100 < c.critSort + (c.critSoin || 0) + (o.critBonus || 0);
    const coef = o.coef != null ? o.coef : ab.coef || 0;
    const x = soigner(s, c, (montant + coef * c.psSoins) * c.multSoins, ab.nom, ab.icone, crit);
    log(s, c, 'soin', `${ab.nom} : +${x}${crit ? ' (critique)' : ''}`, ab.icone);
    return x;
  }
  // Effet périodique (dégâts ou soins) posé comme une aura ; le bonus de puissance des sorts est réparti sur les tics
  function periodique(s, c, cible, ab, total, duree, periode, o) {
    o = o || {};
    const id = 'dot_' + (o.id || ab.id);
    const n = Math.max(1, Math.round(duree / periode));
    const ecole = o.ecole || ab.ecole || 'physique';
    const bonus = o.coefDot != null ? o.coefDot : ab.coefDot || 0;
    const ps = o.soin ? c.psSoins : ecole === 'physique' ? 0 : c.psEcole(ecole);
    if (c.classe === 'druide' && !o.saignement) total *= 1 + 0.02 * talent(c, 'genese');
    cible.auras[id] = {
      fin: s.t + duree + 0.01, src: c.cote != null ? c.cote : c.maitre, nom: ab.nom, icone: ab.icone, periode, prochain: s.t + periode,
      montant: (total + bonus * ps) * (o.soin ? c.multSoins : 1) / n, ecole, soin: !!o.soin, drain: !!o.drain, montee: o.montee || null, tic: 0, n,
      saignement: !!o.saignement, nefaste: !o.soin, disp: o.disp || (o.soin ? 'magie' : o.saignement ? null : ab.disp || 'magie'), ralenti: o.ralenti,
      resistePeriodique: true, auteur: c,
    };
    return cible.auras[id];
  }

  // ------------------------------------------------------------ capacités
  // Valeurs : rangs réels quand ils sont connus (table [niveau, min, max…]), sinon valeur du niveau 60 × ech(niveau)
  const n_ = (c, v, x) => v * ech(c.niveau, x);
  const moyArme = (c) => (c.arme.min + c.arme.max) / 2;
  const tirage = (s, c) => c.arme.min + (c.arme.max - c.arme.min) * s.alea();
  // Dégâts d'un rang [niveau, min, max] tirés entre min et max ; au-dessous du premier rang, rien
  function rgDeg(s, c, table) {
    const r = rangDe(c, table);
    if (!r) return 0;
    return r[1] + (r[2] - r[1]) * s.alea();
  }
  const rgVal = (c, table, i) => { const r = rangDe(c, table); return r ? r[i || 1] : 0; };
  // Normalisation de la puissance d'attaque des techniques (Classic : vitesse réelle de l'arme)
  const arme = (s, c, bonus) => tirage(s, c) + (bonus || 0);

  // Changement de posture du guerrier : la rage au-delà de Maîtrise tactique est perdue
  function changerPosture(s, c, p) {
    if (c.posture === p) return true;
    if ((c.cd.posture || 0) > s.t || aura(s, c, 'etourdi') || aura(s, c, 'incap')) return false;
    c.posture = p;
    c.cd.posture = s.t + 1;
    c.rage = Math.min(c.rage, 5 * talent(c, 'maitriseTactique'));
    for (const id of ['postureCombat', 'postureBerserker', 'postureDefensive']) retirer(c, id);
    const id = { combat: 'postureCombat', berserker: 'postureBerserker', defensive: 'postureDefensive' }[p];
    c.auras[id] = { fin: 1e9, nefaste: false, nom: { combat: 'Posture de combat', berserker: 'Posture berserker', defensive: 'Posture défensive' }[p] };
    if (s.actions) s.actions.push({ t: s.t, camp: c.cote, nom: c.auras[id].nom, icone: { combat: 'ability_warrior_innerrage', berserker: 'ability_racial_bearform', defensive: 'ability_warrior_punishingblow' }[p], genre: 'soi' });
    log(s, c, 'sort', c.auras[id].nom, null);
    return true;
  }
  const armeAuPoing = (s, c) => !aura(s, c, 'desarme');
  const porteArme = (e) => ['guerrier', 'voleur', 'paladin', 'chaman'].includes(e.classe) && !(e.classe === 'chaman' && e.spec === 'elementaire');

  const KITS = {
    // ---------------------------------------------------------------- guerrier
    guerrier: {
      init(c) {
        c.posture = 'combat'; c.auras.postureCombat = { fin: 1e9, nefaste: false, nom: 'Posture de combat' };
        // Cri de guerre (entretenu pendant le duel)
        c.pa += rgVal(c, [[1, 20], [12, 40], [22, 57], [32, 93], [42, 138], [52, 193], [60, 232]]) * (1 + 0.05 * talent(c, 'commandement'));
        c.crit += talent(c, 'speHache') + talent(c, 'cruaute');
        c.multDegats *= 1 + 0.01 * talent(c, 'spe2m');
        c.critMultMelee = 2 + 0.1 * talent(c, 'empaler');
        c.surCritique = (s, c2, e) => {
          // Blessures profondes : saignement de 20 % de l'arme par rang sur 12 s
          if (talent(c2, 'blessuresProfondes')) periodique(s, c2, e, { id: 'blessures', nom: 'Blessures profondes', icone: 'ability_gouge' }, moyArme(c2) * 0.2 * talent(c2, 'blessuresProfondes'), 12, 3, { saignement: true, ecole: 'physique', disp: null });
          if (talent(c2, 'rafale')) c2.rafaleCharges = 3;
        };
        c.surCritSubi = (s, c2) => { if (talent(c2, 'enrager')) c2.auras.enrage = { fin: s.t + 12, nefaste: false, nom: 'Enrager' }; };
      },
      capacites: {
        charge: { nom: 'Charge', icone: 'ability_warrior_charge', niveau: 4, rage: 0, portee: 25, min: 8, recharge: 15, gcd: 0, posture: ['combat'],
          condition: (s, c) => !c.enCombat(s) && !enracine(s, c),
          effet(s, c, e) { c.x = e.x + Math.sign(c.x - e.x) * 2; c.rage = Math.min(100, c.rage + rgVal(c, [[4, 9], [26, 12], [46, 15]]) + 3 * talent(c, 'chargeAm')); poser(s, c, e, 'etourdi', 1, { cat: 'etourdi', sansDR: true, nom: 'Charge' }); } },
        interception: { nom: 'Interception', icone: 'ability_rogue_sprint', niveau: 30, rage: 10, portee: 25, min: 8, recharge: 30, posture: ['berserker'],
          condition: (s, c) => !enracine(s, c),
          effet(s, c, e) { c.x = e.x + Math.sign(c.x - e.x) * 2; poser(s, c, e, 'etourdi', 3, { cat: 'etourdi', nom: 'Interception' }); degats(s, c, e, rgVal(c, [[30, 25], [42, 45], [52, 65]]), { nom: 'Interception', icone: 'ability_rogue_sprint', ecole: 'physique' }); } },
        rageBerserker: { nom: 'Rage berserker', icone: 'spell_nature_ancestralguardian', niveau: 32, rage: 0, recharge: 30, gcd: 0, cible: 'soi', sousControle: ['peur', 'incap'], posture: ['berserker'],
          condition: (s, c) => aura(s, c, 'peur') || (aura(s, c, 'incap') && !aura(s, c, 'incap').mouton && !aura(s, c, 'incap').cecite),
          effet(s, c) { retirer(c, 'peur'); if (aura(s, c, 'incap') && !aura(s, c, 'incap').mouton) retirer(c, 'incap'); c.auras.rageBerserker = { fin: s.t + 10, nefaste: false, nom: 'Rage berserker' }; } },
        volee: { nom: 'Volée de coups', icone: 'inv_gauntlets_04', niveau: 38, rage: 10, portee: MELEE, recharge: 10, gcd: 0, posture: ['berserker'],
          condition: (s, c, e) => occupe(e) && (e.incant || e.canal).ab.sort,
          effet(s, c, e) { if (touche(s, c, e, this)) interrompre(s, c, e, 4, 'Volée de coups'); } },
        cri: { nom: 'Cri d\'intimidation', icone: 'ability_golemthunderclap', niveau: 22, rage: 25, portee: 8, recharge: 180,
          condition: (s, c, e) => !controle(s, e) && (occupe(e) && !pret(s, c, 'volee') || pct(c) < 0.35 || e.classe === 'pretre' && pct(e) < 0.5),
          effet(s, c, e) { poser(s, c, e, 'peur', 8, { cat: 'peur', nom: 'Cri d\'intimidation', seuil: e.pvMax * 0.1, icone: 'ability_golemthunderclap' }); } },
        hurlement: { nom: 'Hurlement perçant', icone: 'spell_shadow_deathscream', niveau: 20, talent: 'crPercant', rage: 10, portee: 10,
          condition: (s, c, e) => ralenti(s, e) > 0.6 && !aura(s, e, 'liberte'),
          effet(s, c, e) { poser(s, c, e, 'hurlement', 6, { ralenti: 0.5, nom: 'Hurlement perçant', disp: null }); } },
        desarmement: { nom: 'Désarmement', icone: 'ability_warrior_punishingblow', niveau: 18, rage: 20, portee: MELEE, recharge: 60, posture: ['defensive'],
          condition: (s, c, e) => porteArme(e) && !controle(s, e) && (e.classe === 'voleur' || e.classe === 'guerrier' || pct(c) < 0.5) && c.rage >= 30,
          effet(s, c, e) { if (touche(s, c, e, this)) poser(s, c, e, 'desarme', 10, { nom: 'Désarmement' }); } },
        frappeMortelle: { nom: 'Frappe mortelle', icone: 'ability_warrior_savageblow', niveau: 40, talent: 'frappeMortelle', rage: 30, portee: MELEE, recharge: 6,
          effet(s, c, e) { if (frappe(s, c, e, this, arme(s, c, rgVal(c, [[40, 85], [48, 110], [54, 135], [60, 160]])))) poser(s, c, e, 'frappeMortelle', 10, { nom: 'Frappe mortelle', soinsRecus: 0.5 }); } },
        sanguinaire: { nom: 'Sanguinaire', icone: 'spell_nature_bloodlust', niveau: 40, talent: 'sanguinaire', rage: 30, portee: MELEE, recharge: 6,
          effet(s, c, e) { frappe(s, c, e, this, 0.45 * c.pa); } },
        execution: { nom: 'Exécution', icone: 'inv_sword_48', niveau: 24, rage: 15, portee: MELEE, posture: ['combat', 'berserker'],
          condition: (s, c, e) => pct(e) < 0.2,
          effet(s, c, e) { const r = rangDe(c, [[24, 125, 3], [32, 200, 6], [40, 325, 9], [48, 450, 12], [56, 600, 15]]); const x = c.rage; c.rage = 0; frappe(s, c, e, this, r[1] + r[2] * x); } },
        fulgurance: { nom: 'Fulgurance', icone: 'ability_meleedamage', niveau: 12, rage: 5, portee: MELEE, recharge: 5, posture: ['combat'],
          condition: (s, c) => c.esquiveSubie > s.t - 5,
          effet(s, c, e) { c.esquiveSubie = -99; frappe(s, c, e, this, arme(s, c, rgVal(c, [[12, 5], [28, 15], [44, 25], [60, 35]])), { inesquivable: true, critBonus: 25 * talent(c, 'fulguranceAm') }); } },
        brise: { nom: 'Brise-genou', icone: 'ability_shockwave', niveau: 8, rage: 10, portee: MELEE, posture: ['combat', 'berserker'],
          condition: (s, c, e) => ralenti(s, e) > 0.6 && !aura(s, e, 'liberte'),
          effet(s, c, e) {
            if (frappe(s, c, e, this, rgVal(c, [[8, 5], [32, 18], [54, 45]]))) {
              poser(s, c, e, 'brise', 15, { ralenti: 0.5, nom: 'Brise-genou', disp: null });
              if (s.alea() < 0.05 * talent(c, 'briseGenouAm')) poser(s, c, e, 'racine', 5, { cat: 'racine', dr: null, nom: 'Brise-genou amélioré', disp: null });
            } } },
        tourbillon: { nom: 'Tourbillon', icone: 'ability_whirlwind', niveau: 36, rage: 25, portee: 8, recharge: 10, posture: ['berserker'],
          effet(s, c, e) { frappe(s, c, e, this, tirage(s, c)); zone(s, c, e, 8, (f) => degatsFamilier(s, c, f, tirage(s, c), { nom: 'Tourbillon', ecole: 'physique' })); } },
        pourfendre: { nom: 'Pourfendre', icone: 'ability_gouge', niveau: 4, rage: 10, portee: MELEE, posture: ['combat', 'defensive'],
          condition: (s, c, e) => !aura(s, e, 'dot_pourfendre') && pct(e) > 0.25,
          effet(s, c, e) { if (touche(s, c, e, this)) { periodique(s, c, e, this, rgVal(c, [[4, 15], [10, 28], [20, 45], [30, 66], [40, 98], [50, 126], [60, 147]]) * (1 + 0.15 * talent(c, 'pourfendreAm')), 21, 3, { saignement: true, ecole: 'physique', disp: null }); log(s, c, 'degat', this.nom, this.icone); } } },
        frappeHeroique: { nom: 'Frappe héroïque', icone: 'ability_rogue_ambush', niveau: 1, rage: 0, portee: MELEE, gcd: 0,
          condition: (s, c) => !c.prochainCoup && c.rage >= 60,
          effet(s, c) { c.prochainCoup = { nom: 'Frappe héroïque', icone: 'ability_rogue_ambush', rage: 15 - talent(c, 'frappeHeroiqueAm'), bonus: rgVal(c, [[1, 11], [8, 21], [16, 32], [24, 44], [32, 58], [40, 80], [48, 111], [56, 138]]) }; } },
      },
      ia(s, c, e, d, T) {
        if (aura(s, c, 'peur') || aura(s, c, 'incap')) return T('rageBerserker');
        if (controle(s, c)) return false;
        if (d > MELEE) {
          if (T('charge') || T('interception')) return true;
          return d < 10 && T('hurlement');
        }
        if (T('volee') || T('execution')) return true;
        if (T('fulgurance') || T('frappeMortelle') || T('sanguinaire') || T('cri')) return true;
        if (CLASSES[e.classe].melee === false || e.forme === 'felin' || ralenti(s, e) > 0.6) { if (T('brise') || T('hurlement')) return true; }
        if (T('desarmement')) return true;
        // Garde 30 de rage pour la grosse technique si elle revient bientôt
        const grosse = ['frappeMortelle', 'sanguinaire'].find((id) => connait(c, c.kit.capacites[id]));
        const reserve = grosse && (c.cd[grosse] || 0) - s.t < 1.5 ? 30 : 0;
        if (c.rage - reserve < 10) return false;
        if (c.posture === 'defensive' && changerPosture(s, c, 'combat')) return true;
        return T('pourfendre') || T('tourbillon') || T('frappeHeroique');
      },
    },

    // ---------------------------------------------------------------- paladin
    paladin: {
      init(c) {
        const sacre = c.spec === 'sacre';
        // Bénédiction de puissance (ou de sagesse), aura de dévotion (ou de concentration)
        if (sacre) c.mp5 += rgVal(c, [[14, 10], [24, 15], [34, 20], [44, 25], [54, 30], [60, 33]]);
        else c.pa += rgVal(c, [[4, 20], [12, 35], [22, 55], [32, 85], [42, 115], [52, 155], [60, 185]]) * (1 + 0.04 * talent(c, 'benediction'));
        if (sacre && c.niveau >= 22) c.antiRecul = () => 0.35 + 0.05 * talent(c, 'concentrationAm');
        else c.armure += rgVal(c, [[1, 55], [10, 165], [20, 275], [30, 390], [40, 505], [50, 620], [60, 735]]);
        c.crit += talent(c, 'conviction');
        c.multDegats *= 1 + 0.02 * talent(c, 'spe2m');
        c.vitesseBonus *= 1 + 0.04 * talent(c, 'poursuite');
        c.sceau = c.niveau >= 20 && talent(c, 'sceauAutorite') ? 'autorite' : 'piete';
        c.auras.sceau = { fin: 1e9, nefaste: false, nom: c.sceau === 'autorite' ? 'Sceau d\'autorité' : 'Sceau de piété' };
        c.critSoin = 0;
        c.surCritique = (s, c2) => { if (talent(c2, 'vengeance')) c2.auras.vengeance = { fin: s.t + 8, nefaste: false, nom: 'Vengeance' }; };
        c.surCritSort = c.surCritique;
      },
      // Sceau : dégâts du Sacré sur chaque coup (piété) ou 7 coups par minute à 70 % de l'arme (autorité)
      surCoupBlanc(s, c, e, x, j) {
        if (!aura(s, c, 'sceau') || x <= 0 && j.r !== 'touche') return;
        if (c.sceau === 'piete') degats(s, c, e, n_(c, 75, 1.4) * c.arme.vitesse / 3.5 + 0.1 * c.ps, { nom: 'Sceau de piété', icone: 'ability_thunderbolt', ecole: 'sacre' });
        else if (s.alea() < 7 * c.arme.vitesse / 60) {
          const k = jetMelee(s, c, e, {});
          if (k.r === 'touche') degats(s, c, e, tirage(s, c) * 0.7 + 0.2 * c.ps, { nom: 'Sceau d\'autorité', icone: 'ability_warrior_innerrage', ecole: 'sacre', crit: k.crit, multCrit: 2 });
        }
      },
      capacites: {
        sceau: { nom: 'Sceau', icone: 'ability_thunderbolt', niveau: 1, mana: 0.03, cible: 'soi',
          condition: (s, c) => !aura(s, c, 'sceau'),
          effet(s, c) { c.auras.sceau = { fin: s.t + 30, nefaste: false, nom: c.sceau === 'autorite' ? 'Sceau d\'autorité' : 'Sceau de piété' }; } },
        jugement: { nom: 'Jugement', icone: 'spell_holy_righteousfury', niveau: 4, mana: 0.03, portee: 10, recharge: (c) => 10 - talent(c, 'jugementAm'), sort: true, ecole: 'sacre', gcd: 0,
          condition: (s, c, e) => !!aura(s, c, 'sceau') && (c.sceau !== 'autorite' || controle(s, e) || pct(e) < 0.3 || (c.cd.marteau || 0) - s.t > 10),
          effet(s, c, e) {
            retirer(c, 'sceau');
            if (c.sceau === 'autorite') {
              const x = rgDeg(s, c, [[20, 46, 50], [30, 73, 80], [40, 117, 128], [50, 171, 186], [56, 228, 251]]) * (controle(s, e) ? 2 : 1);
              sortDegats(s, c, e, this, x, { coef: 0.43, binaire: false, critBonus: 0 });
            } else sortDegats(s, c, e, this, n_(c, 235), { coef: 0.5 });
          } },
        marteau: { nom: 'Marteau de la justice', icone: 'spell_holy_sealofmight', niveau: 8, mana: 0.03, portee: 10, recharge: (c) => 60 - 5 * talent(c, 'marteauAm'), sort: true, ecole: 'sacre',
          condition: (s, c, e) => !controle(s, e) && (occupe(e) || pct(c) < 0.5 || pct(e) < 0.5 || c.sceau === 'autorite' && pret(s, c, 'jugement') && aura(s, c, 'sceau')),
          effet(s, c, e) { poser(s, c, e, 'etourdi', rgVal(c, [[8, 3], [24, 4], [40, 5], [54, 6]]), { cat: 'etourdi', nom: 'Marteau de la justice', disp: 'magie' }); } },
        repentir: { nom: 'Repentir', icone: 'spell_holy_prayerofhealing', niveau: 30, talent: 'repentir', mana: 0.05, portee: 20, recharge: 60, sort: true, ecole: 'sacre',
          condition: (s, c, e) => !controle(s, e) && (pct(c) < 0.45 || occupe(e)),
          effet(s, c, e) { poser(s, c, e, 'incap', 6, { cat: 'incap', nom: 'Repentir', casse: true, disp: 'magie' }); } },
        bouclier: { nom: 'Bouclier divin', icone: 'spell_holy_divineintervention', niveau: 6, mana: 0.05, recharge: 300, cible: 'soi', sort: true, ecole: 'sacre', sousControle: [],
          condition: (s, c, e) => pct(c) < 0.25 && !aura(s, c, 'longanimite') && !(cc(s, c) === 'etourdi' || cc(s, c) === 'incap' || cc(s, c) === 'peur' || cc(s, c) === 'horreur'),
          effet(s, c) {
            for (const id of Object.keys(c.auras)) if (c.auras[id].nefaste) delete c.auras[id];
            // Protection divine (6-8 s) avant le niveau 34, Bouclier divin (10-12 s) ensuite
            const duree = rgVal(c, [[6, 6], [18, 8], [34, 10], [50, 12]]);
            poser(s, c, c, 'bulle', duree, { nefaste: false, nom: c.niveau >= 34 ? 'Bouclier divin' : 'Protection divine' });
            c.auras.longanimite = { fin: s.t + 60, nefaste: false, nom: 'Longanimité' };
          } },
        protection: { nom: 'Bénédiction de protection', icone: 'spell_holy_sealofvalor', niveau: 10, mana: 0.06, recharge: 300, cible: 'soi', sort: true, ecole: 'sacre',
          condition: (s, c, e) => pct(c) < 0.35 && meleeDe(e) && !aura(s, c, 'longanimite') && !aura(s, c, 'bulle'),
          effet(s, c) { poser(s, c, c, 'protection', rgVal(c, [[10, 6], [24, 8], [38, 10]]), { nefaste: false, nom: 'Bénédiction de protection' }); c.auras.longanimite = { fin: s.t + 60, nefaste: false, nom: 'Longanimité' }; } },
        liberte: { nom: 'Bénédiction de liberté', icone: 'spell_holy_sealofvalor', niveau: 18, mana: 0.04, recharge: 20, cible: 'soi', sort: true, ecole: 'sacre', sousControle: [],
          condition: (s, c, e, d) => (enracine(s, c) || ralenti(s, c) < 0.8) && (d > MELEE || CLASSES[e.classe].melee === false),
          effet(s, c) { retirerEntraves(s, c); c.auras.liberte = { fin: s.t + 10, nefaste: false, nom: 'Liberté', disp: 'magie' }; } },
        epuration: { nom: 'Épuration', icone: 'spell_holy_renew', niveau: 8, mana: 0.05, cible: 'soi', sort: true, ecole: 'sacre',
          condition: (s, c) => aDissiper(s, c, c.niveau >= 42 ? ['magie', 'poison', 'maladie'] : ['poison', 'maladie'], true) && (enracine(s, c) || ralenti(s, c) < 0.8 || pct(c) < 0.7),
          effet(s, c) { dissiper(s, c, c, c.niveau >= 42 ? ['magie', 'poison', 'maladie'] : ['poison', 'maladie'], 2, true, this.nom); } },
        imposition: { nom: 'Imposition des mains', icone: 'spell_holy_layonhands', niveau: 10, mana: 0, recharge: 3600, cible: 'soi', sort: true, ecole: 'sacre',
          condition: (s, c) => pct(c) < 0.15, effet(s, c) { c.mana = 0; soigner(s, c, c.pvMax, this.nom, this.icone); log(s, c, 'soin', `${this.nom} : vie rendue`, this.icone); } },
        eclair: { nom: 'Éclair lumineux', icone: 'spell_holy_flashheal', niveau: 20, mana: 0.035, incant: 1.5, cible: 'soi', sort: true, ecole: 'sacre', coef: 0.43,
          condition: (s, c) => pct(c) < 0.7,
          effet(s, c) { sortSoin(s, c, this, rgDeg(s, c, [[20, 67, 77], [26, 102, 117], [34, 153, 171], [42, 206, 231], [50, 278, 310], [58, 348, 389]]), { critBonus: aura(s, c, 'faveur') ? 100 : 0 }); retirer(c, 'faveur'); } },
        lumiere: { nom: 'Lumière sacrée', icone: 'spell_holy_holybolt', niveau: 1, mana: 0.12, incant: 2.5, cible: 'soi', sort: true, ecole: 'sacre', coef: 0.71,
          condition: (s, c) => pct(c) < 0.5,
          effet(s, c) { sortSoin(s, c, this, rgDeg(s, c, [[1, 42, 51], [6, 81, 96], [14, 167, 196], [22, 322, 368], [30, 506, 569], [38, 717, 799], [46, 968, 1076], [54, 1272, 1414], [60, 1590, 1770]]), { critBonus: aura(s, c, 'faveur') ? 100 : 0 }); retirer(c, 'faveur'); } },
        faveur: { nom: 'Faveur divine', icone: 'spell_holy_heal', niveau: 30, talent: 'faveurDivine', mana: 0.03, recharge: 120, cible: 'soi', gcd: 0,
          condition: (s, c) => pct(c) < 0.5, effet(s, c) { c.auras.faveur = { fin: 1e9, nefaste: false, nom: 'Faveur divine' }; } },
        horion: { nom: 'Horion sacré', icone: 'spell_holy_searinglight', niveau: 40, talent: 'horionSacre', mana: 0.06, portee: 20, recharge: 30, sort: true, ecole: 'sacre', coef: 0.43,
          effet(s, c, e) {
            if (pct(c) < 0.6) sortSoin(s, c, this, rgDeg(s, c, [[40, 351, 379], [48, 480, 518], [56, 644, 696]]));
            else sortDegats(s, c, e, this, rgDeg(s, c, [[40, 204, 220], [48, 279, 301], [56, 365, 395]]));
          } },
      },
      ia(s, c, e, d, T) {
        const enBulle = aura(s, c, 'bulle') || aura(s, c, 'protection') && meleeDe(e);
        if (T('imposition') || T('bouclier') || T('protection')) return true;
        if (enBulle && pct(c) < 0.9) return T('faveur') || T('lumiere') || T('eclair');
        if (T('liberte') || T('epuration')) return true;
        if (T('marteau')) return true;
        if (aura(s, e, 'etourdi') && T('jugement')) return true;
        if (T('repentir')) return true;
        // On se soigne quand l'adversaire ne peut pas l'empêcher
        const sur = controle(s, e) || d > 12 && !meleeDe(e) === false || enracine(s, e) && d > 8;
        if (sur && pct(c) < 0.7 && (T('faveur') || T('lumiere') || T('eclair'))) return true;
        if (pct(c) < 0.3 && T('eclair')) return true;
        return T('horion') || T('jugement') || T('sceau');
      },
    },

    // ---------------------------------------------------------------- chasseur
    chasseur: {
      init(c) {
        c.critDistance = c.crit + talent(c, 'tirsMortels') * 0;
        c.multCritDistance = 2 + 0.06 * talent(c, 'tirsMortels');
        c.pad += rgVal(c, [[10, 20], [18, 35], [28, 50], [38, 70], [48, 90], [58, 120]]);
        c.toucher += talent(c, 'piedSur'); c.toucherDistance += talent(c, 'piedSur');
        c.multEcole.physique = (c.multEcole.physique || 1) * (1 + 0.01 * talent(c, 'speDistance'));
        c.aspect = 'faucon';
        const maitrise = c.spec === 'maitrise' ? 1.25 : 1;
        // Familier : loup (Hurlement furieux) ; maîtrise des bêtes : plus résistant et plus fort
        c.familier = creerFamilier(c, {
          nom: c.niveau >= 30 && c.spec !== 'maitrise' ? 'Félin' : 'Loup', icone: c.spec === 'maitrise' ? 'ability_hunter_pet_wolf' : 'ability_hunter_pet_wolf',
          pv: 0.55 * maitrise, armure: 0.9, degats: 0.85 * maitrise * (1 + 0.04 * talent(c, 'ferocite') * 0 + 0.04 * talent(c, 'frenesie') * 0), vitesse: 2, crit: 5 + 3 * talent(c, 'ferocite'), melee: true,
        });
      },
      capacites: {
        aspectSinge: { nom: 'Aspect du singe', icone: 'ability_hunter_pet_bear', niveau: 4, mana: 0.02, cible: 'soi', gcd: 1,
          condition: (s, c, e, d) => c.aspect !== 'singe' && d < 8 && meleeDe(e) && !controle(s, e) && !enracine(s, e),
          effet(s, c) { c.aspect = 'singe'; c.auras.aspect = { fin: 1e9, nefaste: false, nom: 'Aspect du singe' }; c.esquive += 8; c.pad -= c.padFaucon; } },
        aspectFaucon: { nom: 'Aspect du faucon', icone: 'spell_nature_ravenform', niveau: 10, mana: 0.02, cible: 'soi', gcd: 1,
          condition: (s, c, e, d) => c.aspect !== 'faucon' && (d >= 12 || !meleeDe(e)),
          effet(s, c) { c.aspect = 'faucon'; c.auras.aspect = { fin: 1e9, nefaste: false, nom: 'Aspect du faucon' }; c.esquive -= 8; c.pad += c.padFaucon; } },
        morsure: { nom: 'Morsure de serpent', icone: 'ability_hunter_quickshot', niveau: 4, mana: 0.035, portee: 35, min: 8, ecole: 'nature',
          condition: (s, c, e) => !aura(s, e, 'dot_morsure') && !aura(s, e, 'dot_vipere') && pct(e) > 0.15,
          effet(s, c, e) { if (jetMelee(s, c, e, { distance: true }).r !== 'rate') { periodique(s, c, e, this, rgVal(c, [[4, 20], [10, 40], [18, 80], [26, 140], [34, 210], [42, 290], [50, 385], [58, 490]]), 15, 3, { disp: 'poison' }); log(s, c, 'degat', this.nom, this.icone); } else echecTexte(s, c, e, this, 'rate'); } },
        vipere: { nom: 'Morsure de vipère', icone: 'inv_spear_07', niveau: 32, mana: 0.04, portee: 35, min: 8, ecole: 'nature',
          condition: (s, c, e) => e.manaMax > 0 && e.mana > e.manaMax * 0.25 && !aura(s, e, 'dot_vipere') && !aura(s, e, 'dot_morsure') && ['mage', 'pretre', 'demoniste', 'druide', 'chaman', 'paladin'].includes(e.classe) && !meleeDe(e),
          effet(s, c, e) {
            if (jetMelee(s, c, e, { distance: true }).r === 'rate') { echecTexte(s, c, e, this, 'rate'); return; }
            const a = periodique(s, c, e, this, 0, 8, 2, { disp: 'poison' });
            a.mana = rgVal(c, [[32, 25], [44, 45], [56, 75]]) * 2;
            log(s, c, 'degat', this.nom, this.icone);
          } },
        arcanes: { nom: 'Tir des arcanes', icone: 'ability_impalingbolt', niveau: 6, mana: 0.03, portee: 35, min: 8, recharge: 6, ecole: 'arcane',
          effet(s, c, e) {
            const j = jetMelee(s, c, e, { distance: true });
            if (j.r === 'rate') { echecTexte(s, c, e, this, 'rate'); return; }
            const x = degats(s, c, e, rgVal(c, [[6, 13], [12, 21], [20, 33], [28, 59], [36, 83], [44, 115], [52, 145], [60, 183]]) + 0.15 * c.pad, { nom: this.nom, icone: this.icone, ecole: 'arcane', crit: j.crit, multCrit: c.multCritDistance, resiste: quartResiste(s, resistance(s, c, e, 'arcane')) });
            log(s, c, 'degat', `${this.nom} : ${x}${j.crit ? ' (critique)' : ''}`, this.icone);
          } },
        choc: { nom: 'Trait de choc', icone: 'spell_frost_stun', niveau: 8, mana: 0.02, portee: 35, min: 8, recharge: 12,
          condition: (s, c, e) => ralenti(s, e) > 0.6 && meleeDe(e) && !aura(s, e, 'liberte'),
          effet(s, c, e) {
            if (jetMelee(s, c, e, { distance: true }).r === 'rate') { echecTexte(s, c, e, this, 'rate'); return; }
            poser(s, c, e, 'choc', 4, { ralenti: 0.5, nom: 'Trait de choc', disp: 'magie' });
            if (s.alea() < 0.04 * talent(c, 'choc')) poser(s, c, e, 'etourdi', 3, { cat: 'etourdi', dr: 'etourdiAlea', nom: 'Trait de choc amélioré' });
            log(s, c, 'degat', this.nom, this.icone);
          } },
        visee: { nom: 'Visée', icone: 'ability_hunter_aimedshot', niveau: 20, talent: 'vise', mana: 0.06, portee: 35, min: 8, recharge: 6, incant: 3, ecole: 'physique',
          condition: (s, c, e, d) => controle(s, e) || enracine(s, e) || d > 20 || !meleeDe(e),
          effet(s, c, e) { if (frappe(s, c, e, this, c.tirDistance(s) + rgVal(c, [[20, 70], [28, 125], [36, 200], [44, 330], [52, 460], [60, 600]]), { distance: true })) poser(s, c, e, 'visee', 10, { nom: 'Visée', soinsRecus: 0.5 }); } },
        multiples: { nom: 'Flèches multiples', icone: 'ability_upgrademoonglaive', niveau: 18, mana: 0.05, portee: 35, min: 8, recharge: 10, ecole: 'physique',
          effet(s, c, e) { frappe(s, c, e, this, c.tirDistance(s) + rgVal(c, [[18, 0], [30, 40], [42, 80], [54, 120]]), { distance: true }); } },
        dispersion: { nom: 'Flèche de dispersion', icone: 'ability_golemstormbolt', niveau: 30, talent: 'dispersion', mana: 0.03, portee: 15, recharge: 30,
          condition: (s, c, e, d) => d < 10 && !controle(s, e) && meleeDe(e),
          effet(s, c, e) { if (jetMelee(s, c, e, { distance: true }).r !== 'rate') poser(s, c, e, 'incap', 4, { cat: 'incap', dr: null, nom: 'Flèche de dispersion', casse: true }); } },
        wyverne: { nom: 'Piqûre de wyverne', icone: 'inv_spear_02', niveau: 40, talent: 'wyverne', mana: 0.05, portee: 35, min: 8, recharge: 120,
          condition: (s, c, e) => !controle(s, e) && (meleeDe(e) && e.x !== c.x || occupe(e)),
          effet(s, c, e) {
            if (jetMelee(s, c, e, { distance: true }).r === 'rate') return;
            const ab = this;
            poser(s, c, e, 'incap', 12, { cat: 'incap', dr: null, nom: 'Piqûre de wyverne', casse: true, disp: 'poison', apres: (s2, cible) => periodique(s2, c, cible, ab, rgVal(c, [[40, 300], [50, 420], [60, 600]]), 12, 3, { disp: 'poison', ecole: 'nature' }) });
          } },
        feinte: { nom: 'Feindre la mort', icone: 'ability_rogue_feint', niveau: 30, mana: 0.02, cible: 'soi', recharge: 30, gcd: 0,
          condition: (s, c, e, d) => d < 8 && meleeDe(e) && pret(s, c, 'piege') && !controle(s, e),
          effet(s, c, e) { if (e.incant) annuler(s, e, 'cible perdue'); c.auras.feinte = { fin: s.t + 1.5, nefaste: false, nom: 'Feindre la mort' }; c.horsCombat = s.t; } },
        piege: { nom: 'Piège givrant', icone: 'spell_frost_chainsofice', niveau: 20, mana: 0.04, portee: MELEE, recharge: 15, ecole: 'givre', gcd: 1,
          condition: (s, c, e) => !controle(s, e) && !c.enCombat(s),
          effet(s, c, e) { if (s.alea() * 100 >= rateSort(c, e)) poser(s, c, e, 'incap', rgVal(c, [[20, 10], [40, 15], [60, 20]]), { cat: 'incap', dr: 'incap', nom: 'Piège givrant', casse: true, disp: 'magie' }); else log(s, c, 'echec', 'Piège givrant : résisté', this.icone); } },
        coupure: { nom: 'Coupure d\'ailes', icone: 'ability_rogue_trip', niveau: 12, mana: 0.02, portee: MELEE,
          condition: (s, c, e) => ralenti(s, e) > 0.6 && !aura(s, e, 'liberte'),
          effet(s, c, e) {
            if (frappe(s, c, e, this, rgVal(c, [[12, 5], [38, 25], [60, 50]]))) {
              poser(s, c, e, 'coupure', 10, { ralenti: 0.5, nom: 'Coupure d\'ailes', disp: null });
              if (s.alea() < [0, 0.04, 0.07, 0.1][talent(c, 'coupureAm')]) poser(s, c, e, 'racine', 5, { cat: 'racine', dr: null, nom: 'Coupure d\'ailes améliorée' });
            } } },
        contreAttaque: { nom: 'Contre-attaque', icone: 'ability_warrior_charge', niveau: 30, talent: 'contreAttaque', mana: 0.02, portee: MELEE, recharge: 5,
          condition: (s, c) => c.paradeFaite > s.t - 5,
          effet(s, c, e) { c.paradeFaite = -99; if (frappe(s, c, e, this, rgVal(c, [[30, 40], [42, 70], [54, 100]]))) poser(s, c, e, 'racine', 5, { cat: 'racine', dr: null, nom: 'Contre-attaque' }); } },
        dissuasion: { nom: 'Dissuasion', icone: 'spell_shadow_shadowward', niveau: 20, talent: 'dissuasion', mana: 0, recharge: 300, cible: 'soi', gcd: 0,
          condition: (s, c, e, d) => d < 8 && meleeDe(e) && pct(c) < 0.6,
          effet(s, c) { c.auras.dissuasion = { fin: s.t + 10, nefaste: false, nom: 'Dissuasion' }; c.auras.evasion = { fin: s.t + 10, nefaste: false, nom: 'Dissuasion' }; } },
        raptor: { nom: 'Attaque du raptor', icone: 'ability_meleedamage', niveau: 1, mana: 0.025, portee: MELEE, recharge: 6, gcd: 0,
          condition: (s, c) => !c.prochainCoup,
          effet(s, c) { c.prochainCoup = { nom: 'Attaque du raptor', icone: 'ability_meleedamage', bonus: rgVal(c, [[1, 5], [8, 11], [16, 21], [24, 34], [32, 50], [40, 70], [48, 90], [56, 140]]) }; } },
        mangouste: { nom: 'Morsure de la mangouste', icone: 'ability_hunter_pet_bear', niveau: 16, mana: 0.02, portee: MELEE, recharge: 5,
          condition: (s, c) => c.esquiveFaite > s.t - 5,
          effet(s, c, e) { c.esquiveFaite = -99; frappe(s, c, e, this, rgVal(c, [[16, 25], [30, 45], [44, 65], [58, 85]]) + 0.2 * c.pa, { inesquivable: true }); } },
        intimidation: { nom: 'Intimidation', icone: 'ability_devour', niveau: 30, talent: 'intimidation', mana: 0.03, portee: 100, recharge: 60, gcd: 0,
          condition: (s, c, e, d) => !controle(s, e) && c.familier && c.familier.pv > 0 && (d < 8 && meleeDe(e) || occupe(e)),
          effet(s, c, e) { poser(s, c, e, 'etourdi', 3, { cat: 'etourdi', nom: 'Intimidation' }); } },
        courroux: { nom: 'Courroux bestial', icone: 'ability_druid_ferociousbite', niveau: 40, talent: 'courroux', mana: 0.05, recharge: 120, cible: 'soi', gcd: 0,
          condition: (s, c) => c.familier && c.familier.pv > 0,
          effet(s, c) { c.familier.auras.courrouxBestial = { fin: s.t + 18, nefaste: false, nom: 'Courroux bestial' }; } },
      },
      ia(s, c, e, d, T) {
        if (T('dissuasion')) return true;
        if (d < 8) {
          if (meleeDe(e)) {
            if (T('intimidation') || T('dispersion') || T('feinte') || T('piege')) return true;
            if (T('aspectSinge') || T('coupure') || T('contreAttaque') || T('mangouste')) return true;
            if (aura(s, c, 'racine') || enracine(s, e) || controle(s, e)) return T('raptor');
            return T('raptor');
          }
          return T('coupure') || T('raptor') || T('mangouste');
        }
        if (T('aspectFaucon') || T('courroux') || T('intimidation') || T('wyverne')) return true;
        if (T('vipere') || T('choc') || T('morsure')) return true;
        return T('visee') || T('arcanes') || T('multiples');
      },
    },

    // ---------------------------------------------------------------- voleur
    voleur: {
      init(c) {
        c.furtifDebut = true;
        c.ambidextre = c.niveau >= 10;
        // Main gauche : arme plus légère, dégâts réduits de moitié (Spécialisation Ambidextrie : +10 % par rang)
        c.mainGauche = { min: c.arme.min * 0.7, max: c.arme.max * 0.7, vitesse: Math.max(1.4, c.arme.vitesse * 0.75), mult: 0.5 + 0.05 * talent(c, 'ambidextrie') };
        c.toucher += talent(c, 'precision');
        c.crit += talent(c, 'malice');
        c.esquive += talent(c, 'reflexes');
        c.critMultLetal = 2 + 0.06 * talent(c, 'letalite');
        c.surCritique = (s, c2, e, ab) => { if (ab && ab.generateur && talent(c2, 'destin')) gagnerCp(c2, 1); };
      },
      // Poisons : instantané sur la main droite, affaiblissant sur la main gauche (niveau 20)
      surCoupArme(s, c, e, main) {
        if (c.niveau < 20 || e.pv <= 0) return;
        if (main === 'droite') {
          if (s.alea() < 0.2 + 0.02 * talent(c, 'poisonsAm') && s.alea() * 100 >= rateSort(c, e)) {
            const x = degats(s, c, e, rgDeg(s, c, [[20, 19, 25], [28, 30, 38], [36, 44, 56], [44, 67, 85], [52, 92, 118], [60, 112, 148]]), { nom: 'Poison instantané', icone: 'ability_poisons', ecole: 'nature', resiste: quartResiste(s, resistance(s, c, e, 'nature')) });
            log(s, c, 'degat', `Poison instantané : ${x}`, 'ability_poisons');
          }
        } else if (s.alea() < 0.3 && !aura(s, e, 'affaiblissant') && s.alea() * 100 >= rateSort(c, e)) {
          poser(s, c, e, 'affaiblissant', 12, { ralenti: 0.5, nom: 'Poison affaiblissant', disp: 'poison' });
        }
      },
      capacites: {
        coupBas: { nom: 'Coup bas', icone: 'ability_cheapshot', niveau: 26, energie: 60, portee: MELEE, furtif: true,
          effet(s, c, e) { if (touche(s, c, e, this, { ouverture: true })) { poser(s, c, e, 'etourdi', 4, { cat: 'etourdi', nom: 'Coup bas' }); gagnerCp(c, 2 + (s.alea() < 0.25 * talent(c, 'initiative') ? 1 : 0)); } } },
        embuscade: { nom: 'Embuscade', icone: 'ability_rogue_ambush', niveau: 18, energie: 60, portee: MELEE, furtif: true, generateur: true,
          condition: (s, c) => c.spec === 'finesse' || !connait(c, c.kit.capacites.coupBas),
          effet(s, c, e) { if (frappe(s, c, e, this, (tirage(s, c) * 2.5 + rgVal(c, [[18, 70], [26, 100], [34, 140], [42, 180], [50, 250], [58, 290]])) * (1 + 0.04 * talent(c, 'opportunite')), { ouverture: true, critBonus: 15 * talent(c, 'embuscadeAm') })) gagnerCp(c, 1 + (s.alea() < 0.25 * talent(c, 'initiative') ? 1 : 0)); } },
        hemorragie: { nom: 'Hémorragie', icone: 'spell_shadow_lifedrain', niveau: 30, talent: 'hemorragie', energie: 35, portee: MELEE, generateur: true, letal: true,
          effet(s, c, e) { if (frappe(s, c, e, this, tirage(s, c) + c.pa / 14 * 2.4)) gagnerCp(c, 1); } },
        pernicieuse: { nom: 'Attaque pernicieuse', icone: 'spell_shadow_ritualofsacrifice', niveau: 1, energie: 45, portee: MELEE, generateur: true, letal: true,
          condition: (s, c) => !connait(c, c.kit.capacites.hemorragie),
          effet(s, c, e) { if (frappe(s, c, e, this, tirage(s, c) + c.pa / 14 * 2.4 + rgVal(c, [[1, 3], [6, 6], [12, 10], [20, 15], [28, 22], [36, 33], [44, 52], [52, 68], [60, 80]]))) gagnerCp(c, 1); } },
        evisceration: { nom: 'Éviscération', icone: 'ability_rogue_eviscerate', niveau: 1, energie: 35, portee: MELEE,
          condition: (s, c, e) => c.cp >= 5 || c.cp >= 3 && pct(e) < 0.2 || c.cp >= 1 && pct(e) < 0.08 || c.cp >= 4 && !pret(s, c, 'rein') && (c.cd.rein || 0) - s.t > 6,
          effet(s, c, e) {
            const cp = c.cp; finir(s, c);
            const x = (n_(c, 54, 1.5) + n_(c, 170, 1.5) * cp) * (0.9 + 0.2 * s.alea()) * (1 + 0.05 * talent(c, 'evisAm')) + 0.03 * c.pa * cp;
            frappe(s, c, e, this, x);
          } },
        rein: { nom: 'Aiguillon perfide', icone: 'ability_rogue_kidneyshot', niveau: 30, energie: 25, portee: MELEE, recharge: 20,
          condition: (s, c, e) => !controle(s, e) && (c.cp >= 4 || c.cp >= 2 && occupe(e) && !pret(s, c, 'coupDePied')),
          effet(s, c, e) { const cp = c.cp; if (touche(s, c, e, this)) { finir(s, c); poser(s, c, e, 'etourdi', 1 + cp, { cat: 'etourdi', nom: 'Aiguillon perfide' }); } } },
        suriner: { nom: 'Suriner', icone: 'ability_gouge', niveau: 6, energie: 45, portee: MELEE, recharge: 10,
          condition: (s, c, e) => !controle(s, e) && (occupe(e) && !pret(s, c, 'coupDePied') || pct(c) < 0.4 && e.classe !== 'voleur' || CLASSES[e.classe].ressource === 'mana' && pct(e) < 0.5 && c.energie > 80),
          effet(s, c, e) { if (touche(s, c, e, this)) { poser(s, c, e, 'incap', 4 + 0.5 * talent(c, 'surinerAm'), { cat: 'incap', nom: 'Suriner', casse: true }); gagnerCp(c, 1); } } },
        coupDePied: { nom: 'Coup de pied', icone: 'ability_kick', niveau: 12, energie: 25, portee: MELEE, recharge: 10, gcd: 0,
          condition: (s, c, e) => occupe(e) && (e.incant || e.canal).ab.sort,
          effet(s, c, e) { if (touche(s, c, e, this) && interrompre(s, c, e, 5, 'Coup de pied') && s.alea() < 0.5 * talent(c, 'coupDePiedAm')) poser(s, c, e, 'silence', 2, { nom: 'Coup de pied amélioré' }); } },
        evasion: { nom: 'Évasion', icone: 'spell_shadow_shadowward', niveau: 8, recharge: 300, gcd: 0, cible: 'soi', sousControle: [],
          condition: (s, c, e, d) => d < 8 && meleeDe(e) && pct(c) < 0.6 && !cc(s, c),
          effet(s, c) { c.auras.evasion = { fin: s.t + 15, nefaste: false, nom: 'Évasion' }; } },
        sprint: { nom: 'Sprint', icone: 'ability_rogue_sprint', niveau: 10, recharge: 300, gcd: 0, cible: 'soi',
          condition: (s, c, e, d) => d > MELEE + 6 && !enracine(s, c) && (vitesse(s, e) >= 6 || ralenti(s, c) < 1),
          effet(s, c) { c.auras.sprint = { fin: s.t + 15, nefaste: false, nom: 'Sprint', vitesse: 1.7 }; } },
        cecite: { nom: 'Cécité', icone: 'spell_shadow_mindsteal', niveau: 34, energie: 30, portee: 10, recharge: (c) => 300 - 45 * talent(c, 'insaisissable'),
          condition: (s, c, e) => !controle(s, e) && (pct(c) < 0.35 && pct(e) > 0.3 || occupe(e) && (e.incant || e.canal).ab.cible === 'soi' && !pret(s, c, 'coupDePied')),
          effet(s, c, e) { if (s.alea() * 100 >= rateSort(c, e)) poser(s, c, e, 'incap', 10, { cat: 'incap', dr: 'cecite', nom: 'Cécité', casse: true, cecite: true, disp: 'poison' }); else log(s, c, 'echec', 'Cécité : résisté', this.icone); } },
        disparition: { nom: 'Disparition', icone: 'ability_vanish', niveau: 22, recharge: (c) => 300 - 45 * talent(c, 'insaisissable'), gcd: 0, cible: 'soi',
          condition: (s, c, e, d) => pct(c) < 0.3 && pct(e) > 0.25 || enracine(s, c) && d > MELEE && meleeDe(c) && pct(c) < 0.6,
          effet(s, c, e) {
            retirerEntraves(s, c);
            for (const id of Object.keys(c.auras)) if (id.startsWith('dot_') || c.auras[id].nefaste && !c.auras[id].cat) delete c.auras[id];
            c.auras.furtif = { fin: s.t + 10, nefaste: false, nom: 'Camouflage' };
            if (e.incant || e.canal) annuler(s, e, 'cible perdue');
            c.horsCombat = s.t;
          } },
        preparation: { nom: 'Préparation', icone: 'spell_shadow_antishadow', niveau: 30, talent: 'preparation', recharge: 600, gcd: 0, cible: 'soi',
          condition: (s, c) => (c.cd.disparition || 0) - s.t > 60 && (c.cd.evasion || 0) - s.t > 60,
          effet(s, c) { for (const id of ['evasion', 'sprint', 'disparition', 'cecite', 'sangFroid']) c.cd[id] = 0; } },
        adrenaline: { nom: 'Poussée d\'adrénaline', icone: 'spell_shadow_shadowworddominate', niveau: 40, talent: 'adrenaline', recharge: 300, gcd: 0, cible: 'soi',
          condition: (s, c, e, d) => d <= MELEE,
          effet(s, c) { c.auras.adrenaline = { fin: s.t + 15, nefaste: false, nom: 'Poussée d\'adrénaline' }; } },
        deluge: { nom: 'Déluge de lames', icone: 'ability_warrior_punishingblow', niveau: 30, talent: 'deluge', energie: 25, recharge: 120, cible: 'soi',
          condition: (s, c, e, d) => d <= MELEE && !controle(s, e),
          effet(s, c) { c.auras.deluge = { fin: s.t + 15, nefaste: false, nom: 'Déluge de lames', hate: 1.2 }; } },
        sangFroid: { nom: 'Sang-froid', icone: 'spell_ice_lament', niveau: 30, talent: 'sangFroid', recharge: 180, gcd: 0, cible: 'soi',
          condition: (s, c) => c.cp >= 4 && c.energie >= 35,
          effet(s, c) { c.auras.sangFroid = { fin: 1e9, nefaste: false, nom: 'Sang-froid' }; } },
      },
      ia(s, c, e, d, T) {
        if (furtif(s, c)) return d <= MELEE && (T('coupBas') || T('embuscade') || (!connait(c, c.kit.capacites.coupBas) && !connait(c, c.kit.capacites.embuscade) && (T('hemorragie') || T('pernicieuse'))));
        if (T('disparition') || T('evasion') || T('preparation') || T('coupDePied')) return true;
        if (d > MELEE) return T('sprint');
        if (T('adrenaline') || T('deluge') || T('cecite')) return true;
        if (T('rein') || T('suriner')) return true;
        if (c.cp >= 4 && !aura(s, c, 'sangFroid') && T('sangFroid')) return true;
        if (T('evisceration')) return true;
        // Garde de l'énergie pour l'Aiguillon perfide qui revient
        if (c.cp >= 4 && (c.cd.rein || 0) - s.t < 2 && c.energie < 60) return false;
        if (c.cp >= 5) return false;
        return T('hemorragie') || T('pernicieuse');
      },
    },

    // ---------------------------------------------------------------- prêtre
    pretre: {
      init(c) {
        // Mot de pouvoir : Robustesse et Feu intérieur entretenus
        c.pvMax += rgVal(c, [[1, 3], [12, 8], [24, 20], [36, 32], [48, 43], [60, 54]]) * 10;
        c.armure += rgVal(c, [[12, 315], [20, 445], [30, 580], [40, 720], [50, 860], [60, 1000]]);
        c.multEcole.ombre = (c.multEcole.ombre || 1) * (1 + 0.02 * talent(c, 'tenebres'));
        c.toucherEcole.ombre = 2 * talent(c, 'focalOmbre');
        c.critEcole.sacre = talent(c, 'specSacre');
        c.multSoins *= 1 + 0.02 * talent(c, 'guerisonSpi');
        if (talent(c, 'formeOmbre')) c.auras.formeOmbre = { fin: 1e9, nefaste: false, nom: 'Forme d\'Ombre', disp: null };
        c.antiRecul = (s, ab) => (ab.ecole === 'ombre' ? 0.08 * talent(c, 'focalOmbre') * 0 : 0) + (ab.ecole === 'sacre' ? 0.14 * talent(c, 'focalSoins') : 0) + (ab.id === 'fouet' ? 0 : 0);
        // Étreinte vampirique, Tissage de l'ombre, Aveuglement
        c.surDegatsFaits = (s, c2, e, m, o) => {
          if (o.ecole !== 'ombre') return;
          const et = aura(s, e, 'etreinte');
          if (et && et.src === c2.cote) soigner(s, c2, m * 0.2, 'Étreinte vampirique', 'spell_shadow_vampiricaura');
          if (!o.periodique && s.alea() < 0.02 * talent(c2, 'blackout')) poser(s, c2, e, 'etourdi', 3, { cat: 'etourdi', dr: 'etourdiAlea', nom: 'Aveuglement' });
        };
      },
      capacites: {
        bouclier: { nom: 'Mot de pouvoir : Bouclier', icone: 'spell_holy_powerwordshield', niveau: 6, mana: 0.1, cible: 'soi', sort: true, ecole: 'sacre', recharge: 4,
          condition: (s, c) => !aura(s, c, 'ameAffaiblie') && !aura(s, c, 'pwb'),
          effet(s, c) {
            const x = rgVal(c, [[6, 44], [12, 88], [18, 158], [24, 234], [30, 301], [36, 381], [42, 484], [48, 605], [54, 763], [60, 942]]) * (1 + 0.05 * talent(c, 'bouclierAm')) + 0.1 * c.ps;
            c.auras.pwb = { fin: s.t + 30, nefaste: false, nom: 'Mot de pouvoir : Bouclier', reste: x, disp: 'magie' };
            c.auras.ameAffaiblie = { fin: s.t + 15, nefaste: true, nom: 'Âme affaiblie', disp: null };
          } },
        cri: { nom: 'Cri psychique', icone: 'spell_shadow_psychicscream', niveau: 14, mana: 0.06, portee: 8, recharge: (c) => 30 - 2 * talent(c, 'criAm'), sort: true, ecole: 'ombre',
          condition: (s, c, e, d) => !controle(s, e) && (meleeDe(e) && d < 8 || occupe(e)),
          effet(s, c, e) { poser(s, c, e, 'peur', 8, { cat: 'peur', nom: 'Cri psychique', seuil: e.pvMax * 0.08, disp: 'magie' }); } },
        silence: { nom: 'Silence', icone: 'spell_shadow_impphaseshift', niveau: 30, talent: 'silence', mana: 0.06, portee: 20, recharge: 45, sort: true, ecole: 'ombre', gcd: 0,
          condition: (s, c, e) => occupe(e) && (e.incant || e.canal).ab.sort,
          effet(s, c, e) { if (sortTouche(s, c, e, this, { binaire: true })) { annuler(s, e, 'Silence'); poser(s, c, e, 'silence', 5, { nom: 'Silence', disp: 'magie' }); } } },
        formeOmbre: { nom: 'Forme d\'Ombre', icone: 'spell_shadow_shadowform', niveau: 40, talent: 'formeOmbre', mana: 0.13, cible: 'soi', sort: true, ecole: 'ombre',
          condition: (s, c) => !aura(s, c, 'formeOmbre') && pct(c) > 0.6,
          effet(s, c) { c.auras.formeOmbre = { fin: 1e9, nefaste: false, nom: 'Forme d\'Ombre' }; } },
        quitterOmbre: { nom: 'Forme d\'Ombre (annulée)', icone: 'spell_shadow_shadowform', niveau: 40, cible: 'soi', gcd: 0,
          condition: (s, c, e) => aura(s, c, 'formeOmbre') && pct(c) < 0.35 && (controle(s, e) && aura(s, e, CONTROLES.find((id) => aura(s, e, id))).fin - s.t > 2.6),
          effet(s, c) { retirer(c, 'formeOmbre'); } },
        dissipationSoi: { nom: 'Dissipation de la magie', icone: 'spell_nature_purge', niveau: 18, mana: 0.07, cible: 'soi', sort: true, ecole: 'sacre',
          condition: (s, c, e, d) => aDissiper(s, c, ['magie'], true) && (enracine(s, c) && d < 8 && meleeDe(e) || ralenti(s, c) < 0.8 && meleeDe(e) || aura(s, c, 'silence')),
          effet(s, c) { dissiper(s, c, c, ['magie'], 1, true, this.nom); } },
        dissipation: { nom: 'Dissipation de la magie', icone: 'spell_nature_purge', niveau: 18, mana: 0.07, portee: 30, sort: true, ecole: 'sacre',
          condition: (s, c, e) => aDissiper(s, e, ['magie'], false),
          effet(s, c, e) { if (sortTouche(s, c, e, this, { binaire: true })) dissiper(s, c, e, ['magie'], c.niveau >= 36 ? 2 : 1, false, this.nom); } },
        etreinte: { nom: 'Étreinte vampirique', icone: 'spell_shadow_vampiricaura', niveau: 30, talent: 'etreinte', mana: 0.02, portee: 30, sort: true, ecole: 'ombre',
          condition: (s, c, e) => !aura(s, e, 'etreinte'),
          effet(s, c, e) { if (sortTouche(s, c, e, this)) { poser(s, c, e, 'etreinte', 60, { nom: 'Étreinte vampirique', disp: 'magie' }); tisser(s, c, e); } } },
        motDouleur: { nom: 'Mot de l\'ombre : Douleur', icone: 'spell_shadow_shadowwordpain', niveau: 4, mana: 0.06, portee: 30, sort: true, ecole: 'ombre', coefDot: 1.1,
          condition: (s, c, e) => !aura(s, e, 'dot_motDouleur') && pct(e) > 0.06,
          effet(s, c, e) {
            if (!sortTouche(s, c, e, this)) return;
            periodique(s, c, e, this, rgVal(c, [[4, 30], [10, 66], [18, 132], [26, 234], [34, 366], [42, 510], [50, 672], [58, 852]]) * (1 + talent(c, 'motDouleurAm') / 6), 18 + 3 * talent(c, 'motDouleurAm'), 3);
            tisser(s, c, e);
            log(s, c, 'degat', this.nom, this.icone);
          } },
        attaque: { nom: 'Attaque mentale', icone: 'spell_shadow_unholyfrenzy', niveau: 10, mana: 0.07, incant: 1.5, portee: 30, sort: true, ecole: 'ombre', coef: 0.43, recharge: (c) => 8 - 0.5 * talent(c, 'attaqueAm'),
          effet(s, c, e) { if (sortDegats(s, c, e, this, rgDeg(s, c, [[10, 42, 46], [16, 76, 84], [22, 117, 125], [28, 174, 184], [34, 225, 239], [40, 288, 306], [46, 356, 376], [52, 437, 461], [58, 508, 536]]))) tisser(s, c, e); } },
        brulureMana: { nom: 'Brûlure de mana', icone: 'spell_shadow_mindrot', niveau: 24, mana: 0.07, incant: 3, portee: 30, sort: true, ecole: 'arcane',
          condition: (s, c, e, d) => e.manaMax > 0 && e.mana > e.manaMax * 0.25 && !meleeDe(e) && (d > 10 || controle(s, e)) && c.mana > c.manaMax * 0.3,
          effet(s, c, e) {
            if (!sortTouche(s, c, e, this, { binaire: true })) return;
            const x = Math.min(e.mana, rgDeg(s, c, [[24, 99, 121], [32, 165, 195], [40, 244, 286], [48, 317, 371], [56, 408, 476]]));
            e.mana -= x;
            const m = degats(s, c, e, x * 0.5, { nom: this.nom, icone: this.icone, ecole: 'arcane' });
            log(s, c, 'degat', `${this.nom} : ${Math.round(x)} mana, ${m}`, this.icone);
          } },
        fouet: { nom: 'Fouet mental', icone: 'spell_shadow_siphonmana', niveau: 20, talent: 'fouet', mana: 0.07, portee: 20, canal: 3, ticks: 3, sort: true, ecole: 'ombre', coefDot: 0.45,
          debut(s, c, e) { if (!sortTouche(s, c, e, this)) return false; tisser(s, c, e); return true; },
          tick(s, c, e) {
            const tot = rgVal(c, [[20, 75], [28, 126], [36, 186], [44, 261], [52, 330], [60, 426]]);
            degats(s, c, e, (tot + 0.45 * c.psEcole('ombre')) / 3, { nom: this.nom, icone: this.icone, ecole: 'ombre', resiste: quartResiste(s, resistance(s, c, e, 'ombre')) });
            poser(s, c, e, 'fouet', 1.1, { ralenti: 0.5, nom: 'Fouet mental', disp: 'magie' });
          } },
        chatiment: { nom: 'Châtiment', icone: 'spell_holy_holysmite', niveau: 1, mana: 0.06, incant: (c) => 2.5 - 0.1 * talent(c, 'fureurDivine'), portee: 30, sort: true, ecole: 'sacre', coef: 0.714,
          condition: (s, c) => !aura(s, c, 'formeOmbre'),
          effet(s, c, e) { sortDegats(s, c, e, this, rgDeg(s, c, [[1, 13, 17], [6, 25, 31], [14, 54, 63], [22, 91, 105], [30, 150, 170], [38, 212, 240], [46, 287, 323], [54, 371, 415]])); } },
        renovation: { nom: 'Rénovation', icone: 'spell_holy_renew', niveau: 8, mana: 0.05, cible: 'soi', sort: true, ecole: 'sacre', coefDot: 1,
          condition: (s, c) => !aura(s, c, 'formeOmbre') && pct(c) < 0.8 && !aura(s, c, 'dot_renovation'),
          effet(s, c) { periodique(s, c, c, this, rgVal(c, [[8, 45], [14, 100], [20, 175], [26, 245], [32, 315], [38, 400], [44, 510], [50, 650], [56, 810], [60, 970]]), 15, 3, { soin: true }); } },
        soinRapide: { nom: 'Soins rapides', icone: 'spell_holy_flashheal', niveau: 20, mana: 0.08, incant: 1.5, cible: 'soi', sort: true, ecole: 'sacre', coef: 0.43,
          condition: (s, c) => !aura(s, c, 'formeOmbre') && pct(c) < 0.6,
          effet(s, c) { sortSoin(s, c, this, rgDeg(s, c, [[20, 193, 237], [26, 258, 314], [32, 327, 393], [38, 400, 478], [44, 518, 616], [50, 644, 764], [56, 812, 958]])); } },
        grandSoin: { nom: 'Soins supérieurs', icone: 'spell_holy_heal', niveau: 16, mana: 0.14, incant: (c) => 3 - 0.1 * talent(c, 'fureurDivine'), cible: 'soi', sort: true, ecole: 'sacre', coef: 0.857,
          condition: (s, c, e) => !aura(s, c, 'formeOmbre') && pct(c) < 0.5 && (controle(s, e) || distance(s) > 15 && meleeDe(e) && ralenti(s, e) < 0.8),
          effet(s, c) { sortSoin(s, c, this, rgDeg(s, c, [[16, 295, 341], [22, 429, 491], [28, 566, 642], [34, 712, 804], [40, 899, 1013], [46, 1149, 1289], [52, 1437, 1609], [58, 1798, 2012]])); } },
        infusion: { nom: 'Infusion de puissance', icone: 'spell_holy_powerinfusion', niveau: 40, talent: 'infusion', mana: 0.04, recharge: 180, gcd: 0, cible: 'soi',
          condition: (s, c, e) => pct(e) < 0.7 || controle(s, e),
          effet(s, c) { c.auras.infusion = { fin: s.t + 15, nefaste: false, nom: 'Infusion de puissance', disp: 'magie' }; } },
      },
      ia(s, c, e, d, T) {
        if (T('bouclier')) return true;
        if (T('silence') || T('cri') || T('dissipationSoi')) return true;
        if (T('quitterOmbre')) return true;
        // Soins quand l'adversaire ne peut pas les empêcher, sinon pression
        if (!aura(s, c, 'formeOmbre')) {
          if (pct(c) < 0.6 && (controle(s, e) || d > 12 && ralenti(s, e) < 0.8)) { if (T('grandSoin') || T('soinRapide') || T('renovation')) return true; }
          if (pct(c) < 0.3 && T('soinRapide')) return true;
          if (T('renovation')) return true;
        }
        if (T('dissipation') || T('infusion') || T('formeOmbre')) return true;
        if (T('etreinte') || T('motDouleur') || T('attaque')) return true;
        if (T('brulureMana')) return true;
        return T('fouet') || T('chatiment');
      },
    },

    // ---------------------------------------------------------------- chaman
    chaman: {
      init(c) {
        const amel = c.spec === 'amelioration';
        c.crit += talent(c, 'frappesFoudroyantes');
        c.esquive += talent(c, 'anticipation');
        if (talent(c, 'parade')) c.peutParer = true;
        c.multDegats *= 1 + 0.02 * talent(c, 'maitriseArmes') * (amel ? 1 : 0);
        for (const ec of ['nature', 'feu', 'givre']) c.multEcole[ec] = (c.multEcole[ec] || 1) * (1 + 0.01 * talent(c, 'commotion'));
        c.critEcole.nature = talent(c, 'appelFoudre');
        c.reducMana = 1 - 0.02 * talent(c, 'convection');
        c.multSoins *= 1 + 0.02 * talent(c, 'guideNature') * 0 + 0.02 * talent(c, 'focalSoins') * 0;
        c.antiRecul = (s, ab) => (ab.cible === 'soi' ? 0.14 * talent(c, 'focalSoins') : 0) + (ab.id === 'eclair' ? 0.07 * talent(c, 'oeil') * 0 : 0);
        c.impregnation = c.niveau >= 30 && amel ? 'furie' : c.niveau >= 1 && amel ? 'roc' : null;
        if (c.niveau >= 8) c.auras.bouclierFoudre = bouclierFoudre(c);
      },
      // Arme imprégnée : Furie-des-vents (deux attaques supplémentaires) ou Croque-roc
      surCoupArme(s, c, e, main, blanc) {
        if (!c.impregnation || main !== 'droite') return;
        if (c.impregnation === 'roc') { degats(s, c, e, n_(c, 40, 1.3) * c.arme.vitesse / 3.6, { nom: 'Croque-roc', icone: 'spell_nature_rockbiter', ecole: 'physique' }); return; }
        if (!blanc || (c.cd.furie || 0) > s.t || s.alea() >= 0.2) return;
        c.cd.furie = s.t + 3;
        const bonus = rgVal(c, [[30, 104], [40, 219], [50, 333], [60, 445]]) / 14 * c.arme.vitesse;
        for (let i = 0; i < 2; i++) {
          const j = jetMelee(s, c, e, { blanc: true });
          if (j.r !== 'touche') { coup(s, e, 'Furie-des-vents', 'spell_nature_cyclone', 0, LIBELLES[j.r]); continue; }
          const x = degats(s, c, e, tirage(s, c) + bonus, { nom: 'Furie-des-vents', icone: 'spell_nature_cyclone', ecole: 'physique', crit: j.crit, bloque: j.bloque, multCrit: 2 });
          log(s, c, 'degat', `Furie-des-vents : ${x}${j.crit ? ' (critique)' : ''}`, 'spell_nature_cyclone');
          if (j.crit && talent(c, 'rafale')) c.rafaleCharges = 3;
        }
      },
      capacites: {
        bouclierFoudre: { nom: 'Bouclier de foudre', icone: 'spell_nature_lightningshield', niveau: 8, mana: 0.04, cible: 'soi', sort: true, ecole: 'nature',
          condition: (s, c) => !aura(s, c, 'bouclierFoudre'),
          effet(s, c) { c.auras.bouclierFoudre = bouclierFoudre(c, s.t); } },
        terre: { nom: 'Horion de terre', icone: 'spell_nature_earthshock', niveau: 4, mana: 0.05, portee: 20, recharge: (c) => 6 - 0.2 * talent(c, 'reverberation'), partage: 'horion', sort: true, ecole: 'nature', coef: 0.386, gcd: 1.5,
          condition: (s, c, e) => occupe(e) && (e.incant || e.canal).ab.sort || c.mana > c.manaMax * 0.4 && (c.spec !== 'elementaire' || meleeDe(e) && ralenti(s, e) < 0.8 || pct(e) < 0.3),
          effet(s, c, e) {
            const lancait = occupe(e);
            const r = sortDegats(s, c, e, this, rgDeg(s, c, [[4, 19, 22], [8, 35, 38], [14, 65, 69], [24, 126, 134], [36, 235, 249], [48, 372, 394], [60, 517, 545]]));
            if (r && lancait && e.pv > 0) interrompre(s, c, e, 2, 'Horion de terre');
          } },
        givre: { nom: 'Horion de givre', icone: 'spell_frost_frostshock', niveau: 20, mana: 0.06, portee: 20, recharge: (c) => 6 - 0.2 * talent(c, 'reverberation'), partage: 'horion', sort: true, ecole: 'givre', coef: 0.386,
          condition: (s, c, e) => meleeDe(e) && ralenti(s, e) > 0.6 && !aura(s, e, 'liberte') || pct(e) < 0.2,
          effet(s, c, e) { if (sortDegats(s, c, e, this, rgDeg(s, c, [[20, 95, 101], [34, 215, 230], [46, 345, 366], [58, 486, 514]]))) poser(s, c, e, 'horionGivre', 8, { ralenti: 0.5, nom: 'Horion de givre', disp: 'magie' }); } },
        flammes: { nom: 'Horion de flammes', icone: 'spell_fire_flameshock', niveau: 10, mana: 0.06, portee: 20, recharge: (c) => 6 - 0.2 * talent(c, 'reverberation'), partage: 'horion', sort: true, ecole: 'feu', coef: 0.15, coefDot: 0.5,
          condition: (s, c, e) => !aura(s, e, 'dot_flammes') && pct(e) > 0.3 && !(occupe(e)),
          effet(s, c, e) { const r = rangDe(c, [[10, 25, 28], [18, 51, 48], [28, 95, 96], [40, 164, 168], [52, 245, 256], [60, 292, 320]]); if (sortDegats(s, c, e, this, r[1])) periodique(s, c, e, this, r[2], 12, 3); } },
        eclair: { nom: 'Éclair', icone: 'spell_nature_lightning', niveau: 1, mana: 0.06, portee: 30, sort: true, ecole: 'nature',
          incant: (c) => (c.niveau < 8 ? 1.5 : c.niveau < 14 ? 2 : c.niveau < 20 ? 2.5 : 3) - 0.2 * talent(c, 'maitriseFoudre'),
          coef: 0.794,
          condition: (s, c, e, d) => c.spec === 'elementaire' || d > MELEE + 3 || controle(s, e),
          effet(s, c, e) { sortDegats(s, c, e, this, rgDeg(s, c, [[1, 15, 17], [8, 28, 33], [14, 48, 57], [20, 88, 100], [26, 131, 149], [32, 179, 202], [38, 235, 264], [44, 291, 326], [50, 357, 400], [56, 428, 477]])); } },
        vagueMineure: { nom: 'Vague de soins inférieurs', icone: 'spell_nature_healingwavelesser', niveau: 20, mana: 0.07, incant: 1.5, cible: 'soi', sort: true, ecole: 'nature', coef: 0.43,
          condition: (s, c, e) => pct(c) < 0.5 || pct(c) < 0.7 && controle(s, e),
          effet(s, c) { sortSoin(s, c, this, rgDeg(s, c, [[20, 170, 195], [28, 257, 292], [36, 347, 391], [44, 473, 529], [52, 649, 723], [60, 832, 928]])); } },
        vague: { nom: 'Vague de soins', icone: 'spell_nature_magicimmunity', niveau: 1, mana: 0.12, incant: (c) => (c.niveau < 6 ? 1.5 : c.niveau < 12 ? 2 : 3) - 0.1 * talent(c, 'vagueAm'), cible: 'soi', sort: true, ecole: 'nature', coef: 0.857,
          condition: (s, c, e) => pct(c) < 0.45 && (aura(s, c, 'presence') || controle(s, e) || distance(s) > 15 && ralenti(s, e) < 0.8 || c.niveau < 20),
          effet(s, c) { sortSoin(s, c, this, rgDeg(s, c, [[1, 36, 47], [6, 69, 83], [12, 136, 163], [18, 279, 328], [24, 389, 454], [32, 552, 639], [40, 759, 874], [48, 1040, 1191], [56, 1389, 1583], [60, 1620, 1850]])); } },
        rapidite: { nom: 'Rapidité de la nature', icone: 'spell_nature_ravenform', niveau: 30, talent: 'rapidite', recharge: 180, gcd: 0, cible: 'soi',
          condition: (s, c) => pct(c) < 0.35,
          effet(s, c) { c.auras.presence = { fin: 1e9, nefaste: false, nom: 'Rapidité de la nature' }; } },
        maitrise: { nom: 'Maîtrise élémentaire', icone: 'spell_nature_wispheal', niveau: 40, talent: 'maitriseElem', recharge: 180, gcd: 0, cible: 'soi',
          condition: (s, c, e) => pct(e) < 0.6 || controle(s, e),
          effet(s, c) { c.auras.maitrise = { fin: 1e9, nefaste: false, nom: 'Maîtrise élémentaire' }; } },
        purge: { nom: 'Purge', icone: 'spell_nature_purge', niveau: 12, mana: 0.06, portee: 30, sort: true, ecole: 'nature',
          condition: (s, c, e) => aDissiper(s, e, ['magie'], false),
          effet(s, c, e) { if (sortTouche(s, c, e, this, { binaire: true })) dissiper(s, c, e, ['magie'], c.niveau >= 32 ? 2 : 1, false, this.nom); } },
        frappeTempete: { nom: 'Frappe-tempête', icone: 'spell_holy_sealofmight', niveau: 40, talent: 'frappeTempete', mana: 0.06, portee: MELEE, recharge: 20,
          effet(s, c, e) { if (frappe(s, c, e, this, tirage(s, c))) poser(s, c, e, 'vulnerabilite', 12, { nom: 'Frappe-tempête', ecole: 'nature', x: 0.2, disp: 'magie' }); } },
        loup: { nom: 'Loup fantôme', icone: 'ability_mount_jungletiger', niveau: 20, mana: 0.03, incant: (c) => 3 - talent(c, 'loupAm'), cible: 'soi', sort: true, ecole: 'nature',
          condition: (s, c, e, d) => !aura(s, c, 'loup') && d > 14 && meleeDe(c) && !enracine(s, c) && !occupe(e),
          effet(s, c) { c.auras.loup = { fin: 1e9, nefaste: false, nom: 'Loup fantôme', vitesse: 1.4 }; } },
        seisme: { nom: 'Totem de séisme', icone: 'spell_nature_tremortotem', niveau: 18, mana: 0.03, cible: 'soi', gcd: 1,
          condition: (s, c, e) => ['pretre', 'demoniste', 'guerrier'].includes(e.classe) && (!c.seisme || c.seisme.fin < s.t + 5),
          effet(s, c) { c.seisme = { prochain: s.t + 4, fin: s.t + 120, x: c.x }; } },
        lien: { nom: 'Totem de lien terrestre', icone: 'spell_nature_strengthofearthtotem02', niveau: 6, mana: 0.03, cible: 'soi', recharge: 15, gcd: 1,
          condition: (s, c, e, d) => meleeDe(e) && !meleeDe(c) && d < 18 && !c.lien,
          effet(s, c) { c.lien = { x: c.x, fin: s.t + 45 }; } },
        glebe: { nom: 'Totem de glèbe', icone: 'spell_nature_natureswrath', niveau: 30, mana: 0.03, cible: 'soi', recharge: 15, gcd: 1,
          condition: (s, c, e) => !meleeDe(e) && !aura(s, c, 'glebe'),
          effet(s, c) { c.auras.glebe = { fin: s.t + 45, nefaste: false, nom: 'Totem de glèbe' }; } },
      },
      ia(s, c, e, d, T) {
        if (aura(s, c, 'loup') && d <= MELEE + 2) retirer(c, 'loup');
        if (occupe(e) && T('terre')) return true;
        if (pct(c) < 0.35 && (T('rapidite') || aura(s, c, 'presence') && T('vague'))) return true;
        if (T('seisme') || T('glebe') || T('bouclierFoudre')) return true;
        if (c.spec === 'amelioration') {
          if (d > MELEE) return T('loup') || T('givre') || T('eclair');
          if (T('frappeTempete') || T('purge')) return true;
          if (pct(c) < 0.35 && (T('vagueMineure') || T('vague'))) return true;
          return T('givre') || T('flammes') || T('terre');
        }
        if (T('lien') || T('givre') || T('purge')) return true;
        if (T('vagueMineure') || T('vague')) return true;
        if (T('maitrise') || T('flammes')) return true;
        if (d <= MELEE && T('terre')) return true;
        return T('eclair') || T('terre');
      },
    },

    // ---------------------------------------------------------------- mage
    mage: {
      init(c) {
        // Intelligence des Arcanes, Armure de givre / de glace entretenues
        c.manaMax = Math.round(c.manaMax * (1 + 0.02 * talent(c, 'esprit')) + rgVal(c, [[1, 2], [14, 7], [28, 15], [42, 22], [56, 31]]) * 15);
        c.armure += rgVal(c, [[1, 30], [10, 110], [20, 200], [30, 290], [40, 380], [50, 470], [60, 560]]);
        c.armureGivre = c.niveau >= 1;
        c.toucherEcole.givre = 2 * talent(c, 'precisionElem'); c.toucherEcole.feu = 2 * talent(c, 'precisionElem');
        c.toucherEcole.arcane = 2 * talent(c, 'focalArcanes');
        c.multEcole.givre = (c.multEcole.givre || 1) * (1 + 0.02 * talent(c, 'glacePercante'));
        c.multEcole.feu = (c.multEcole.feu || 1) * (1 + 0.02 * talent(c, 'puissanceFeu'));
        c.multDegats *= 1 + 0.01 * talent(c, 'instabilite');
        c.critSort += talent(c, 'instabilite');
        c.critEcole.feu = 2 * talent(c, 'masse');
        c.regenIncant = 0.05 * talent(c, 'meditation');
        c.antiRecul = (s, ab) => (ab.ecole === 'feu' ? 0.35 * talent(c, 'ame') : 0);
        // Enflammer : 8 % des dégâts critiques de feu par rang, en 4 s
        c.surCritSort = (s, c2, e, ab) => {
          if (ab.ecole === 'feu' && talent(c2, 'enflammer') && c2.dernierCrit) periodique(s, c2, e, { id: 'enflammer', nom: 'Enflammer', icone: 'spell_fire_flameshock' }, c2.dernierCrit * 0.08 * talent(c2, 'enflammer'), 4, 2, { ecole: 'feu', coefDot: 0 });
        };
        // Armure de givre : ralentit qui frappe le mage au corps à corps
        c.surCoupSubi = (s, c2, src) => { if (c2.armureGivre && src.maitre == null) poser(s, c2, src, 'armureGivre', 5, { ralenti: 0.7, nom: 'Armure de givre', disp: 'magie', hate: 0.8 }); };
      },
      capacites: {
        transfert: { nom: 'Transfert', icone: 'spell_arcane_blink', niveau: 20, mana: 0.05, recharge: 15, gcd: 0, cible: 'soi', sousControle: ['etourdi'], sort: true, ecole: 'arcane',
          condition: (s, c, e, d) => meleeDe(e) && (cc(s, c) === 'etourdi' && aura(s, c, 'etourdi').fin - s.t > 1.5 || enracine(s, c) && d < 8 || d < 6 && (enracine(s, e) || controle(s, e)) && pct(c) < 0.8),
          effet(s, c, e) { retirer(c, 'etourdi'); retirer(c, 'racine'); const dir = Math.sign(c.x - e.x) || 1; c.x = borne(c.x + dir * 20, BORNES[0], BORNES[1]); if (Math.abs(c.x - e.x) < 10) c.x = borne(c.x - dir * 40, BORNES[0], BORNES[1]); } },
        bloc: { nom: 'Bloc de glace', icone: 'spell_frost_frost', niveau: 30, talent: 'bloc', recharge: 300, gcd: 0, cible: 'soi',
          condition: (s, c, e) => pct(c) < 0.18 && pct(e) > 0.15 || pct(c) < 0.35 && dotsSur(s, c) && aura(s, e, 'etourdi') == null && meleeDe(e) && pct(e) > 0.5,
          effet(s, c) {
            annuler(s, c, null);
            for (const id of Object.keys(c.auras)) if (c.auras[id].nefaste && c.auras[id].disp !== null) delete c.auras[id];
            poser(s, c, c, 'bloc', 10, { nefaste: false, nom: 'Bloc de glace' });
          } },
        sortirBloc: { nom: 'Bloc de glace (annulé)', icone: 'spell_frost_frost', niveau: 30, talent: 'bloc', gcd: 0, cible: 'soi', sousControle: ['bloc'],
          condition: (s, c, e, d) => aura(s, c, 'bloc') && s.t - aura(s, c, 'bloc').debut > 4 && !dotsSur(s, c) && (d > 12 || controle(s, e)),
          effet(s, c) { retirer(c, 'bloc'); } },
        morsure: { nom: 'Morsure de glace', icone: 'spell_frost_stun', niveau: 30, talent: 'morsureGlace', recharge: 600, gcd: 0, cible: 'soi',
          condition: (s, c) => !pret(s, c, 'nova') && !pret(s, c, 'bloc') && (c.cd.bloc || 0) - s.t > 60 && pct(c) < 0.5,
          effet(s, c) { for (const id of ['nova', 'cone', 'bloc', 'barriere']) c.cd[id] = 0; } },
        barriere: { nom: 'Barrière de glace', icone: 'spell_ice_lament', niveau: 40, talent: 'barriere', mana: 0.07, recharge: 30, cible: 'soi', sort: true, ecole: 'givre',
          condition: (s, c) => !aura(s, c, 'barriere'),
          effet(s, c) { c.auras.barriere = { fin: s.t + 60, nefaste: false, nom: 'Barrière de glace', reste: rgVal(c, [[40, 438], [46, 549], [52, 678], [58, 818]]) + 0.1 * c.ps, disp: 'magie' }; } },
        contresort: { nom: 'Contresort', icone: 'spell_frost_iceshock', niveau: 24, mana: 0.04, portee: 30, recharge: 24, gcd: 0, sort: true, ecole: 'arcane',
          condition: (s, c, e) => occupe(e) && (e.incant || e.canal).ab.sort && ((e.incant || e.canal).ab.cible === 'soi' || (e.incant && e.incant.fin - s.t < 1.2) || e.canal),
          effet(s, c, e) { if (interrompre(s, c, e, 10, 'Contresort') && s.alea() < 0.5 * talent(c, 'contresortAm')) poser(s, c, e, 'silence', 4, { nom: 'Contresort amélioré', disp: 'magie' }); } },
        nova: { nom: 'Nova de givre', icone: 'spell_frost_frostnova', niveau: 10, mana: 0.06, portee: 10, recharge: (c) => 25 - 2 * talent(c, 'novaAm'), sort: true, ecole: 'givre', coef: 0.043,
          condition: (s, c, e, d) => d < 9 && meleeDe(e) && !controle(s, e) && !enracine(s, e) && !aura(s, e, 'liberte'),
          effet(s, c, e) {
            if (!sortTouche(s, c, e, this)) return;
            sortDegats(s, c, e, this, rgDeg(s, c, [[10, 19, 22], [26, 33, 38], [40, 52, 59], [54, 71, 80]]), { dejaTouche: true });
            poser(s, c, e, 'racine', 8, { cat: 'racine', nom: 'Nova de givre', gel: true, seuil: e.pvMax * 0.15, disp: 'magie' });
          } },
        cone: { nom: 'Cône de froid', icone: 'spell_frost_glacier', niveau: 26, mana: 0.09, portee: 10, recharge: 10, sort: true, ecole: 'givre', coef: 0.193,
          condition: (s, c, e, d) => d < 9 && (ralenti(s, e) > 0.6 || pct(e) < 0.25) && !aura(s, e, 'racine'),
          effet(s, c, e) { if (sortDegats(s, c, e, this, rgDeg(s, c, [[26, 98, 108], [34, 146, 160], [42, 203, 223], [50, 264, 290], [58, 335, 365]]) * (1 + 0.15 * talent(c, 'coneAm')))) refroidir(s, c, e, this, 8, 0.5); } },
        mouton: { nom: 'Métamorphose', icone: 'spell_nature_polymorph', niveau: 8, mana: 0.08, incant: 1.5, portee: 30, sort: true, ecole: 'arcane',
          condition: (s, c, e, d) => !controle(s, e) && !e.forme && !dotsSur(s, e) && (meleeDe(e) && d < 12 && !pret(s, c, 'nova') && !enracine(s, e) || occupe(e) && (e.incant || e.canal).ab.cible === 'soi' && !pret(s, c, 'contresort') || pct(c) < 0.4 && pct(e) > 0.4),
          effet(s, c, e) { if (sortTouche(s, c, e, this, { binaire: true })) poser(s, c, e, 'incap', rgVal(c, [[8, 20], [20, 30], [40, 40], [60, 50]]), { cat: 'incap', dr: 'mouton', nom: 'Métamorphose', casse: true, mouton: true, disp: 'magie' }); } },
        javelot: { nom: 'Javelot de glace', icone: 'spell_frost_frostblast', niveau: 20, mana: 0, portee: 30, recharge: 8, partage: 'traitFeu', sort: true, ecole: 'givre', coef: 0.43,
          condition: (s, c, e) => gele(s, e) || aura(s, c, 'doigts'),
          effet(s, c, e) { c.mana = Math.max(0, c.mana - 150 * ech(c.niveau, 1)); retirer(c, 'doigts'); sortDegats(s, c, e, this, 200 * ech(c.niveau) * 4, { critBonus: gele(s, e) ? 10 * talent(c, 'fracasser') : 0 }); } },
        traitFeu: { nom: 'Trait de feu', icone: 'spell_fire_fireball', niveau: 6, mana: 0.07, portee: 20, recharge: (c) => 8 - 0.5 * talent(c, 'traitAm'), sort: true, ecole: 'feu', coef: 0.429,
          condition: (s, c, e) => pct(e) < 0.25 || c.spec === 'feu' || meleeDe(e) && distance(s) < 20 && !enracine(s, e),
          effet(s, c, e) { sortDegats(s, c, e, this, rgDeg(s, c, [[6, 27, 35], [14, 62, 76], [22, 110, 134], [30, 160, 192], [38, 221, 265], [46, 301, 359], [54, 446, 524]]), { critBonus: 2 * talent(c, 'incineration') + (gele(s, e) ? 10 * talent(c, 'fracasser') : 0) }); } },
        vagueExplosive: { nom: 'Vague explosive', icone: 'spell_fire_flameshock', niveau: 30, talent: 'vague', mana: 0.1, portee: 10, recharge: 45, sort: true, ecole: 'feu', coef: 0.129,
          condition: (s, c, e, d) => d < 9,
          effet(s, c, e) { if (sortDegats(s, c, e, this, rgDeg(s, c, [[30, 160, 192], [36, 208, 248], [44, 285, 339], [52, 374, 444], [60, 462, 546]]))) poser(s, c, e, 'vagueExplosive', 6, { ralenti: 0.5, nom: 'Vague explosive', disp: null }); } },
        presence: { nom: 'Présence spirituelle', icone: 'spell_nature_enchantarmor', niveau: 30, talent: 'presence', recharge: 180, gcd: 0, cible: 'soi',
          condition: (s, c, e, d) => d < 20 && meleeDe(e) || pct(e) < 0.5,
          effet(s, c) { c.auras.presence = { fin: 1e9, nefaste: false, nom: 'Présence spirituelle' }; } },
        pouvoir: { nom: 'Pouvoir des arcanes', icone: 'spell_nature_lightning', niveau: 40, talent: 'pouvoir', recharge: 180, gcd: 0, cible: 'soi',
          condition: (s, c, e) => pct(e) < 0.75 && c.mana > c.manaMax * 0.4,
          effet(s, c) { c.auras.pouvoirArcanes = { fin: s.t + 15, nefaste: false, nom: 'Pouvoir des arcanes', disp: 'magie' }; } },
        pyro: { nom: 'Explosion pyrotechnique', icone: 'spell_fire_fireball02', niveau: 20, talent: 'pyro', mana: 0.1, incant: 6, portee: 35, sort: true, ecole: 'feu', coef: 1, coefDot: 0.2,
          condition: (s, c, e, d) => aura(s, c, 'presence') || controle(s, e) && aura(s, e, CONTROLES.find((id) => aura(s, e, id))).fin - s.t > 6,
          effet(s, c, e) { const r = rangDe(c, [[20, 148, 195, 56], [24, 193, 250, 72], [30, 270, 343, 96], [36, 347, 437, 124], [42, 427, 536, 156], [48, 525, 654, 188], [54, 625, 776, 228], [60, 716, 890, 268]]); if (sortDegats(s, c, e, this, r[1] + (r[2] - r[1]) * s.alea())) periodique(s, c, e, this, r[3], 12, 3); } },
        // Colère des arcanes (WoW Forever) : talent de 16 points, 3,5 s, 6 s de recharge, + 5 % du mana max en dégâts des sorts.
        // Rangs 1 (niv. 25, 108-132) et 4 (niv. 60, 406-496) connus ; rangs 2 et 3 interpolés
        colereArcanes: { nom: 'Colère des arcanes', icone: 'spell_arcane_starfire', niveau: 25, talent: 'colereArcanes', mana: 0.08, incant: 3.5, recharge: 6, portee: 30, sort: true, ecole: 'arcane', coef: 1,
          // 3,5 s d'incantation : pas sous les DoT ni sous les coups d'un familier (recul), et contre la mêlée
          // seulement sur une cible déjà ralentie (Éclair de givre d'abord), contrôlée ou enracinée
          condition: (s, c, e, d) => aura(s, c, 'presence') || !dotsSur(s, c) && !(e.familier && e.familier.pv > 0)
            && (!meleeDe(e) || controle(s, e) || enracine(s, e) || d >= 10 && ralenti(s, e) < 0.9),
          effet(s, c, e) { sortDegats(s, c, e, this, rgDeg(s, c, [[25, 108, 132], [37, 207, 253], [48, 305, 373], [60, 406, 496]]) + 0.05 * c.manaMax); } },
        projectiles: { nom: 'Projectiles des arcanes', icone: 'spell_nature_starfall', niveau: 8, mana: 0.1, portee: 30, canal: 5, ticks: 5, sort: true, ecole: 'arcane',
          condition: (s, c, e, d) => c.spec === 'arcanes' && (d > 12 || controle(s, e)),
          debut(s, c, e) { return sortTouche(s, c, e, this); },
          tick(s, c, e) { sortDegats(s, c, e, this, rgVal(c, [[8, 26], [16, 38], [24, 58], [32, 86], [40, 118], [48, 155], [56, 196]]), { coef: 0.24, dejaTouche: true }); } },
        eclairGivre: { nom: 'Éclair de givre', icone: 'spell_frost_frostbolt02', niveau: 4, mana: 0.06, portee: 30, sort: true, ecole: 'givre', coef: 0.814,
          incant: (c) => (c.niveau < 8 ? 1.5 : c.niveau < 14 ? 1.8 : c.niveau < 20 ? 2.2 : c.niveau < 26 ? 2.6 : 3) - 0.1 * talent(c, 'eclairAm'),
          condition: (s, c) => c.spec !== 'feu' || c.niveau < 12,
          effet(s, c, e) {
            const r = sortDegats(s, c, e, this, rgDeg(s, c, [[4, 18, 20], [8, 31, 35], [14, 51, 57], [20, 74, 82], [26, 126, 138], [32, 174, 190], [38, 227, 245], [44, 292, 316], [50, 353, 383], [56, 429, 463]]), { critBonus: gele(s, e) ? 10 * talent(c, 'fracasser') : 0 });
            if (!r) return;
            refroidir(s, c, e, this, rgVal(c, [[4, 5], [8, 6], [20, 7], [32, 8], [44, 9]]), 0.6);
            if (talent(c, 'doigts') && s.alea() < 0.05 * talent(c, 'doigts')) { c.auras.doigts = { fin: s.t + 15, nefaste: false, nom: 'Doigts de givre' }; log(s, c, 'info', 'Doigts de givre'); }
          } },
        bouleFeu: { nom: 'Boule de feu', icone: 'spell_fire_fireball02', niveau: 1, mana: 0.08, portee: 35, sort: true, ecole: 'feu', coef: 1,
          incant: (c) => (c.niveau < 6 ? 1.5 : c.niveau < 12 ? 2 : c.niveau < 18 ? 2.5 : c.niveau < 24 ? 3 : 3.5) - 0.1 * talent(c, 'bouleAm'),
          condition: (s, c) => c.spec === 'feu' || c.niveau < 4,
          effet(s, c, e) { const r = sortDegats(s, c, e, this, rgDeg(s, c, [[1, 14, 22], [6, 31, 45], [12, 53, 73], [18, 84, 116], [24, 139, 187], [30, 199, 265], [36, 255, 335], [42, 318, 414], [48, 392, 506], [54, 475, 609]])); if (r) periodique(s, c, e, { id: 'bouleFeu', nom: 'Boule de feu', icone: this.icone }, n_(c, 76, 1.5), 8, 2, { ecole: 'feu', coefDot: 0 }); } },
      },
      ia(s, c, e, d, T) {
        if (aura(s, c, 'bloc')) return T('sortirBloc');
        if (T('transfert') || T('bloc') || T('morsure') || T('contresort')) return true;
        if (T('barriere')) return true;
        if (d < 10 && meleeDe(e)) {
          if (T('nova') || T('vagueExplosive')) return true;
          if (enracine(s, e) && T('javelot')) return true;
          if (T('cone') || T('mouton')) return true;
          if (T('traitFeu') || T('javelot')) return true;
          // Sans interruption en face (paladin, Liberté…), le mage incante quand même au contact
        }
        if (T('presence') && (T('pyro') || T('colereArcanes') || T('eclairGivre') || T('bouleFeu'))) return true;
        if (T('pouvoir') || T('mouton') || T('javelot')) return true;
        if (T('pyro') || T('colereArcanes') || T('projectiles')) return true;
        if (pct(e) < 0.12 && T('traitFeu')) return true;
        return T('eclairGivre') || T('bouleFeu') || T('traitFeu');
      },
    },

    // ---------------------------------------------------------------- démoniste
    demoniste: {
      init(c) {
        // Armure démoniaque (Peau de démon avant le niveau 20)
        c.armure += rgVal(c, [[1, 90], [10, 135], [20, 210], [30, 300], [40, 390], [50, 480], [60, 570]]);
        c.regenPv = rgVal(c, [[1, 2], [10, 3], [20, 6], [30, 9], [40, 12], [50, 15], [60, 18]]) / 5;
        c.toucherEcole.ombre = 2 * talent(c, 'suppression') * 0;
        c.multEcole.ombre = (c.multEcole.ombre || 1) * (1 + 0.02 * talent(c, 'maitriseOmbre'));
        c.multEcole.feu = (c.multEcole.feu || 1) * (1 + 0.02 * talent(c, 'devastation') * 0 + 0.02 * talent(c, 'tempete'));
        c.multEcole.ombre *= 1 + 0.02 * talent(c, 'tempete');
        c.critEcole.ombre = talent(c, 'devastation'); c.critEcole.feu = talent(c, 'devastation');
        c.antiRecul = (s, ab) => 0.14 * talent(c, 'intensite') * (ab.ecole === 'feu' || ab.ecole === 'ombre' ? 1 : 0);
        c.surDegatsFaits = (s, c2, e, m, o) => {
          // Crépuscule : les tics de Corruption ou de Drain de vie offrent un Trait de l'ombre instantané
          if (o.periodique && (o.nom === 'Corruption' || o.nom === 'Drain de vie') && s.alea() < 0.02 * talent(c2, 'crepuscule')) c2.auras.presence = { fin: s.t + 10, nefaste: false, nom: 'Transe de l\'ombre', seulement: 'trait' };
        };
      },
      // Le familier est choisi selon l'adversaire : chasseur corrompu contre les lanceurs, succube contre la mêlée
      avantDuel(c, e) {
        const lanceur = !meleeDe(e) || e.classe === 'paladin' || e.classe === 'chaman';
        let type = c.niveau < 10 ? 'diablotin' : c.niveau < 20 ? 'marcheur' : c.niveau >= 30 && lanceur ? 'chasseurCorrompu' : 'succube';
        if (talent(c, 'sacrifice') && talent(c, 'ruine') && !talent(c, 'lien')) {
          // Sacrifice démoniaque : la succube sacrifiée augmente les dégâts d'ombre de 15 %
          c.multEcole.ombre *= 1.15;
          c.auras.sacrifice = { fin: 1e9, nefaste: false, nom: 'Sacrifice démoniaque', disp: null };
          return;
        }
        const f = FAMILIERS[type];
        const maitrise = 1 + 0.02 * talent(c, 'maitreDemono') * 0;
        c.familier = creerFamilier(c, Object.assign({}, f, { pv: f.pv * (1 + 0.05 * talent(c, 'gangredomination') * 0) * maitrise }));
        c.familier.type = type;
        if (talent(c, 'lien')) c.auras.lienAme = { fin: 1e9, nefaste: false, nom: 'Lien d\'âme', disp: null };
        if (type === 'succube' || type === 'marcheur' || type === 'diablotin') c.multDegats *= 1 + 0.02 * talent(c, 'maitreDemono');
      },
      capacites: {
        voile: { nom: 'Voile mortel', icone: 'spell_shadow_deathcoil', niveau: 42, mana: 0.1, portee: 30, recharge: 120, sort: true, ecole: 'ombre', coef: 0.214,
          condition: (s, c, e, d) => !controle(s, e) && (meleeDe(e) && d < 8 || occupe(e) || pct(c) < 0.3),
          effet(s, c, e) { const r = sortDegats(s, c, e, this, rgVal(c, [[42, 301], [50, 391], [58, 476]])); if (r) { soigner(s, c, r.x, this.nom, this.icone); poser(s, c, e, 'horreur', 3, { cat: 'horreur', nom: 'Voile mortel', disp: 'magie' }); } } },
        hurlement: { nom: 'Hurlement de terreur', icone: 'spell_shadow_deathscream', niveau: 40, mana: 0.08, incant: 1.5, portee: 10, recharge: 40, sort: true, ecole: 'ombre',
          condition: (s, c, e, d) => d < 8 && !controle(s, e) && pret(s, c, 'peur') === false,
          effet(s, c, e) { if (sortTouche(s, c, e, this)) poser(s, c, e, 'peur', rgVal(c, [[40, 10], [54, 15]]) * 0.6, { cat: 'peur', nom: 'Hurlement de terreur', seuil: e.pvMax * 0.12, disp: 'magie' }); } },
        peur: { nom: 'Peur', icone: 'spell_shadow_possession', niveau: 8, mana: 0.06, incant: 1.5, portee: 20, recharge: 0, sort: true, ecole: 'ombre',
          condition: (s, c, e, d) => !controle(s, e) && !aura(s, e, 'rageBerserker') && (meleeDe(e) && d < 14 || occupe(e) && (e.incant || e.canal).ab.cible === 'soi' || pct(c) < 0.5),
          effet(s, c, e) { if (sortTouche(s, c, e, this)) poser(s, c, e, 'peur', rgVal(c, [[8, 10], [32, 15], [56, 20]]), { cat: 'peur', nom: 'Peur', seuil: e.pvMax * 0.12, disp: 'magie' }); } },
        agonie: { nom: 'Malédiction d\'agonie', icone: 'spell_shadow_curseofsargeras', niveau: 8, mana: 0.05, portee: 30, sort: true, ecole: 'ombre', coefDot: 1.2,
          condition: (s, c, e) => !aura(s, e, 'dot_agonie') && !aura(s, e, 'epuisement') && pct(e) > 0.1 && !(meleeDe(e) && connait(c, c.kit.capacites.epuisement) && distance(s) < 20),
          effet(s, c, e) {
            if (!sortTouche(s, c, e, this)) return;
            for (const id of ['epuisement', 'langues']) retirer(e, id);
            // L'agonie monte : 1/12 de la somme les 4 premiers tics, 1/6 les 4 suivants, 1/4 les 4 derniers
            const a = periodique(s, c, e, this, rgVal(c, [[8, 84], [18, 180], [28, 324], [38, 504], [48, 780], [58, 1044]]) * (1 + 0.02 * talent(c, 'agonieAm')), 24, 2, { disp: 'malediction' });
            a.montee = [0.5, 0.5, 0.5, 0.5, 1, 1, 1, 1, 1.5, 1.5, 1.5, 1.5];
            log(s, c, 'degat', this.nom, this.icone);
          } },
        epuisement: { nom: 'Malédiction d\'épuisement', icone: 'spell_shadow_grimward', niveau: 30, talent: 'epuisement', mana: 0.04, portee: 30, sort: true, ecole: 'ombre',
          condition: (s, c, e) => meleeDe(e) && !aura(s, e, 'epuisement') && !aura(s, e, 'liberte'),
          effet(s, c, e) { if (sortTouche(s, c, e, this)) { retirer(e, 'dot_agonie'); poser(s, c, e, 'epuisement', 12, { ralenti: 0.7, nom: 'Malédiction d\'épuisement', disp: 'malediction' }); } } },
        langues: { nom: 'Malédiction des langages', icone: 'spell_shadow_curse', niveau: 26, mana: 0.04, portee: 30, sort: true, ecole: 'ombre',
          condition: (s, c, e) => !meleeDe(e) && !aura(s, e, 'langues') && !aura(s, e, 'dot_agonie') && false,
          effet(s, c, e) { if (sortTouche(s, c, e, this)) poser(s, c, e, 'langues', 30, { nom: 'Malédiction des langages', lenteur: 1.5, disp: 'malediction' }); } },
        corruption: { nom: 'Corruption', icone: 'spell_shadow_abominationexplosion', niveau: 4, mana: 0.06, portee: 30, incant: (c) => Math.max(0, 2 - 0.4 * talent(c, 'corruptionAm')), sort: true, ecole: 'ombre', coefDot: 1,
          condition: (s, c, e) => !aura(s, e, 'dot_corruption') && pct(e) > 0.08,
          effet(s, c, e) { if (sortTouche(s, c, e, this)) { periodique(s, c, e, this, rgVal(c, [[4, 40], [14, 90], [24, 222], [34, 324], [44, 486], [54, 666], [60, 822]]), c.niveau < 14 ? 12 : c.niveau < 24 ? 15 : 18, 3); log(s, c, 'degat', this.nom, this.icone); } } },
        siphon: { nom: 'Siphon de vie', icone: 'spell_shadow_requiem', niveau: 30, talent: 'siphon', mana: 0.06, portee: 30, sort: true, ecole: 'ombre', coefDot: 0.5,
          condition: (s, c, e) => !aura(s, e, 'dot_siphon'),
          effet(s, c, e) { if (sortTouche(s, c, e, this)) { periodique(s, c, e, this, rgVal(c, [[30, 150], [38, 220], [48, 300], [58, 450]]), 30, 3, { drain: true }); log(s, c, 'degat', this.nom, this.icone); } } },
        immolation: { nom: 'Immolation', icone: 'spell_fire_immolation', niveau: 1, mana: 0.07, incant: 2, portee: 30, sort: true, ecole: 'feu', coef: 0.2, coefDot: 0.65,
          condition: (s, c, e) => !aura(s, e, 'dot_immolation') && (c.spec === 'destruction' || controle(s, e) || c.niveau < 10) && pct(e) > 0.2,
          effet(s, c, e) { const r = rangDe(c, [[1, 11, 20], [10, 24, 40], [20, 53, 90], [30, 101, 165], [40, 148, 255], [50, 207, 365], [60, 279, 510]]); if (sortDegats(s, c, e, this, r[1])) periodique(s, c, e, this, r[2], 15, 3); } },
        drain: { nom: 'Drain de vie', icone: 'spell_shadow_lifedrain02', niveau: 14, mana: 0.09, portee: 20, canal: 5, ticks: 5, sort: true, ecole: 'ombre', coefDot: 0.5,
          condition: (s, c, e) => pct(c) < 0.65 && (controle(s, e) || !meleeDe(e) || enracine(s, e) || distance(s) > MELEE),
          debut(s, c, e) { return sortTouche(s, c, e, this); },
          tick(s, c, e) {
            const x = degats(s, c, e, (rgVal(c, [[14, 10], [22, 17], [30, 29], [38, 41], [46, 55], [54, 71]]) + 0.1 * c.psEcole('ombre')) * (1 + 0.02 * talent(c, 'gangreconcentration') * 0), { nom: this.nom, icone: this.icone, ecole: 'ombre', periodique: true, resiste: quartResiste(s, resistance(s, c, e, 'ombre')) });
            if (x) soigner(s, c, x, this.nom, this.icone);
          } },
        trait: { nom: 'Trait de l\'ombre', icone: 'spell_shadow_shadowbolt', niveau: 1, mana: 0.07, portee: 30, sort: true, ecole: 'ombre', coef: 0.857,
          incant: (c) => (c.niveau < 6 ? 1.7 : c.niveau < 12 ? 2.2 : c.niveau < 20 ? 2.8 : 3) - 0.1 * talent(c, 'traitAm'),
          effet(s, c, e) { sortDegats(s, c, e, this, rgDeg(s, c, [[1, 13, 18], [6, 26, 32], [12, 52, 61], [20, 92, 104], [28, 150, 170], [36, 213, 240], [44, 292, 327], [52, 373, 415], [60, 482, 538]])); } },
        brulure: { nom: 'Brûlure de l\'ombre', icone: 'spell_shadow_shadowward', niveau: 20, talent: 'brulure', mana: 0.07, portee: 20, recharge: 15, sort: true, ecole: 'ombre', coef: 0.429,
          condition: (s, c, e) => pct(e) < 0.25,
          effet(s, c, e) { sortDegats(s, c, e, this, rgDeg(s, c, [[20, 91, 104], [24, 123, 140], [32, 196, 221], [40, 274, 307], [48, 365, 408], [56, 462, 514]])); } },
        connexion: { nom: 'Connexion', icone: 'spell_shadow_lifedrain', niveau: 6, cible: 'soi', sort: true, ecole: 'ombre',
          condition: (s, c, e) => c.mana < c.manaMax * 0.25 && pct(c) > 0.5 || c.mana < c.manaMax * 0.1 && pct(c) > 0.3,
          effet(s, c) { const x = rgVal(c, [[6, 30], [16, 75], [26, 140], [36, 220], [46, 310], [56, 424]]); c.pv = Math.max(1, c.pv - x); c.mana = Math.min(c.manaMax, c.mana + x * (1 + 0.1 * talent(c, 'connexionAm'))); } },
        garde: { nom: 'Gardien de l\'ombre', icone: 'spell_shadow_antishadow', niveau: 32, mana: 0.05, recharge: 30, cible: 'soi', sort: true, ecole: 'ombre',
          condition: (s, c, e) => (e.classe === 'pretre' && e.spec === 'ombre' || e.classe === 'demoniste') && !aura(s, c, 'gardeOmbre'),
          effet(s, c) { c.auras.gardeOmbre = { fin: s.t + 30, nefaste: false, nom: 'Gardien de l\'ombre', reste: rgVal(c, [[32, 290], [42, 470], [52, 675], [60, 875]]), ecoles: ['ombre'], disp: 'magie' }; } },
      },
      ia(s, c, e, d, T) {
        if (T('voile') || T('garde')) return true;
        if (T('peur') || T('hurlement')) return true;
        if (T('connexion')) return true;
        if (T('epuisement') || T('agonie') || T('corruption') || T('siphon') || T('immolation')) return true;
        if (T('drain')) return true;
        if (T('brulure')) return true;
        return T('trait');
      },
    },

    // ---------------------------------------------------------------- druide
    druide: {
      init(c) {
        c.felin = c.spec === 'farouche' && c.niveau >= 20;
        c.ours = c.spec === 'farouche' && c.niveau >= 10 && c.niveau < 20;
        c.furtifDebut = c.felin;
        // Équilibre et Restauration : ours pour Charge farouche et Sonner, félin pour Lambeau pendant l'étourdissement
        // (style choisi par serie() selon l'adversaire : 'formes', 'opportun' ou 'sorts')
        c.hybride = estHybride(c) && c.style !== 'sorts';
        // Marque du fauve entretenue
        const mdf = rgVal(c, [[1, 0, 25], [10, 2, 65], [20, 4, 105], [30, 6, 150], [40, 8, 195], [50, 10, 240], [60, 12, 285]]);
        const r = rangDe(c, [[1, 0, 25], [10, 2, 65], [20, 4, 105], [30, 6, 150], [40, 8, 195], [50, 10, 240], [60, 12, 285]]);
        c.pvMax += r[1] * 10; c.armure += r[2]; c.paFelin += r[1] * 3; void mdf;
        c.armure *= 1 + 0.02 * talent(c, 'peauEpaisse');
        c.critFelin += 2 * talent(c, 'griffesAcerees') + 3 * talent(c, 'griffesAiguisees') + (talent(c, 'chef') ? 3 : 0);
        if (c.felin) c.esquive += 2 * talent(c, 'celeriteFarouche');
        c.paFelin += c.niveau * 0.5 * talent(c, 'frappesPredatrices');
        c.multFelin = 1 + 0.1 * talent(c, 'furieSauvage');
        c.multEcole.nature = (c.multEcole.nature || 1) * (1 + 0.02 * talent(c, 'fureurLunaire'));
        c.multEcole.arcane = (c.multEcole.arcane || 1) * (1 + 0.02 * talent(c, 'fureurLunaire'));
        c.multSoins *= 1 + 0.02 * talent(c, 'donNature');
        // Forever : Focalisation de la nature (14 % par rang de ne pas perdre de temps d'incantation, sorts d'arcane et de nature)
        c.antiRecul = (s, ab) => (aura(s, c, 'ecorce') ? 1 : ab.ecole === 'nature' || ab.ecole === 'arcane' ? 0.14 * talent(c, 'focusNature') : 0);
        // Cœur de fauve : +2 % d'intelligence par rang (mana, critique des sorts) ; Instinct naturel : soins + 12,5 % de
        // l'intelligence par rang, +10 % de dégâts critiques en mêlée par rang
        // (les stats d'une fiche les comprennent déjà : seuls les joueurs types les reçoivent ici)
        const int = c.intelligence || 0;
        const intBonus = c.fiche ? 0 : int * 0.02 * talent(c, 'coeur');
        c.manaMax += Math.round(15 * intBonus); c.critSort += intBonus / Math.max(10, c.niveau);
        c.psSoinsBonus = (int + intBonus) * 0.125 * talent(c, 'instinctNaturel');
        c.critMultMelee += 0.1 * talent(c, 'instinctNaturel');
        // Naturaliste : +2 % de dégâts par rang ; Majesté de la nature : +2 % de critique (sorts et mêlée) par rang ;
        // Allonge de la nature : +2 % de toucher des sorts par rang ; Réaction naturelle : +2 % d'esquive par rang
        c.multDegats *= 1 + 0.02 * talent(c, 'naturaliste');
        c.critSort += 2 * talent(c, 'majeste');
        if (!c.fiche) { c.crit += 2 * talent(c, 'majeste'); c.critFelin += 2 * talent(c, 'majeste'); c.esquive += 2 * talent(c, 'reactionNaturelle'); }
        for (const ec of ['nature', 'arcane']) c.toucherEcole[ec] = (c.toucherEcole[ec] || 0) + 2 * talent(c, 'allonge');
        // Renvoi : 1/6 de la régénération de mana continue pendant l'incantation par rang (la moitié au rang 3) ;
        // Esprit vif : +5 % d'esprit par rang (régénération, Floraison)
        c.regenIncant = Math.min(0.5, talent(c, 'renvoi') / 6 + 0.05 * talent(c, 'reflexion') * 0);
        if (!c.fiche) { c.esprit = (c.esprit || 0) * (1 + 0.05 * talent(c, 'espritVif')); c.regen *= 1 + 0.05 * talent(c, 'espritVif'); }
        c.surCritique = (s, c2, e, ab) => { if (ab && ab.generateur && s.alea() < 0.5 * talent(c2, 'frenesieSanglante')) gagnerCp(c2, 1); };
        // Grâce de la nature : un critique de sort réduit de 0,5 s la prochaine incantation
        c.surCritSort = (s, c2) => { if (talent(c2, 'grace')) c2.auras.grace = { fin: 1e9, nefaste: false, nom: 'Grâce de la nature' }; };
      },
      capacites: {
        felin: { nom: 'Forme de félin', icone: 'ability_druid_catform', niveau: 20, mana: 'forme', cible: 'soi', gcd: 1.5, sousControle: [],
          condition: (s, c, e) => (c.felin && c.forme !== 'felin' && (!c.retourHumain || pct(c) > 0.6 || controle(s, e) === false && meleeDe(e))
            || c.hybride && c.forme === 'ours') && !aura(s, c, 'incap'),
          effet(s, c) { changerForme(s, c, 'felin'); } },
        decaler: { nom: 'Forme de félin', icone: 'ability_druid_catform', niveau: 20, mana: 'forme', cible: 'soi', gcd: 1.5, forme: ['felin'],
          condition: (s, c, e, d) => d > MELEE && (enracine(s, c) || ralenti(s, c) < 0.75) && c.mana > c.manaMax * 0.3 && !furtif(s, c),
          effet(s, c) { changerForme(s, c, null); changerForme(s, c, 'felin'); } },
        ours: { nom: 'Forme d\'ours', icone: 'ability_racial_bearform', niveau: 10, mana: 'forme', cible: 'soi', gcd: 1.5,
          condition: (s, c, e, d) => c.forme !== 'ours' && (c.ours || c.felin && talent(c, 'furie') >= 5 && d <= MELEE && occupe(e) && (e.incant || e.canal).ab.sort && (e.incant ? e.incant.fin - s.t > 1.6 : true) && pret(s, c, 'sonner') && c.mana > c.manaMax * 0.25
            || c.hybride && !c.forme && comboOurs(s, c, e, d)),
          effet(s, c) { changerForme(s, c, 'ours'); if (c.felin) c.retourFelin = true; } },
        humanoide: { nom: 'Forme humaine', icone: 'classicon_druid', niveau: 10, cible: 'soi', gcd: 0, forme: ['felin', 'ours', 'selenien'],
          condition: (s, c, e, d) => !furtif(s, c) && c.mana > c.manaMax * 0.2 && (pct(c) < 0.35 && (controle(s, e) || d > 15 || !meleeDe(e)) || pct(c) < 0.2),
          effet(s, c) { changerForme(s, c, null); c.retourHumain = true; } },
        revenir: { nom: 'Forme humaine', icone: 'classicon_druid', niveau: 10, cible: 'soi', gcd: 0, forme: ['felin', 'ours'],
          effet(s, c) { changerForme(s, c, null); } },
        bond: { nom: 'Bond', icone: 'ability_druid_supriseattack', niveau: 36, energie: 50, portee: MELEE, furtif: true, forme: ['felin'],
          effet(s, c, e) {
            if (!touche(s, c, e, this, { ouverture: true })) return;
            poser(s, c, e, 'etourdi', 2 + 0.5 * talent(c, 'impactBrutal'), { cat: 'etourdi', nom: 'Bond' });
            periodique(s, c, e, this, rgVal(c, [[36, 270], [46, 330], [56, 450]]) + 0.18 * c.paFelin, 18, 3, { saignement: true, ecole: 'physique', disp: null });
            gagnerCp(c, 1); log(s, c, 'degat', this.nom, this.icone);
          } },
        ravage: { nom: 'Ravager', icone: 'ability_druid_ravage', niveau: 32, energie: 60, portee: MELEE, furtif: true, forme: ['felin'], generateur: true,
          condition: (s, c) => c.niveau < 36,
          effet(s, c, e) { if (frappe(s, c, e, this, (c.coupFelin(s) * 3.5 + rgVal(c, [[32, 147], [42, 217], [50, 273], [58, 385]])) * c.multFelin, { ouverture: true })) gagnerCp(c, 1); } },
        griffure: { nom: 'Griffure', icone: 'ability_druid_disembowel', niveau: 24, energie: 40, portee: MELEE, forme: ['felin'], generateur: true,
          condition: (s, c, e) => !aura(s, e, 'dot_griffure') && pct(e) > 0.15,
          effet(s, c, e) { if (frappe(s, c, e, this, rgVal(c, [[24, 19], [34, 28], [44, 43], [54, 58]]) * c.multFelin)) { periodique(s, c, e, this, rgVal(c, [[24, 39], [34, 57], [44, 84], [54, 99]]) * c.multFelin, 9, 3, { saignement: true, ecole: 'physique', disp: null }); gagnerCp(c, 1); } } },
        lambeau: { nom: 'Lambeau', icone: 'spell_shadow_vampiricaura', niveau: 22, energie: 60, portee: MELEE, forme: ['felin'], generateur: true,
          condition: (s, c, e) => dansLeDos(s, c, e, {}) && !fragile(s, e),
          effet(s, c, e) { if (frappe(s, c, e, this, (c.coupFelin(s) * 2.25 + rgVal(c, [[22, 54], [30, 72], [38, 99], [46, 144], [54, 180]])) * c.multFelin)) gagnerCp(c, 1); } },
        griffe: { nom: 'Griffe', icone: 'ability_druid_rake', niveau: 20, energie: 45, portee: MELEE, forme: ['felin'], generateur: true,
          effet(s, c, e) { if (frappe(s, c, e, this, (c.coupFelin(s) + rgVal(c, [[20, 27], [28, 39], [38, 57], [48, 88], [58, 115]])) * c.multFelin)) gagnerCp(c, 1); } },
        eventrer: { nom: 'Éventrer', icone: 'ability_ghoulfrenzy', niveau: 20, energie: 30, portee: MELEE, forme: ['felin'],
          condition: (s, c, e) => c.cp >= 4 && !aura(s, e, 'dot_eventrer') && pct(e) > 0.35,
          effet(s, c, e) { const cp = c.cp; if (touche(s, c, e, this)) { finir(s, c); periodique(s, c, e, this, (n_(c, 170, 1.5) * cp + 0.04 * c.paFelin * cp) * c.multFelin, 12, 2, { saignement: true, ecole: 'physique', disp: null }); log(s, c, 'degat', `${this.nom} (${cp} points)`, this.icone); } } },
        morsure: { nom: 'Morsure féroce', icone: 'ability_druid_ferociousbite', niveau: 32, energie: 35, portee: MELEE, forme: ['felin'],
          condition: (s, c, e) => c.cp >= 5 || c.cp >= 3 && pct(e) < 0.25 || c.cp >= 1 && pct(e) < 0.08,
          effet(s, c, e) {
            const cp = c.cp; finir(s, c);
            const surplus = c.energie; c.energie = 0;
            frappe(s, c, e, this, ((n_(c, 50, 1.5) + n_(c, 140, 1.5) * cp) * (0.9 + 0.2 * s.alea()) + 2.5 * surplus + 0.03 * c.paFelin * cp) * c.multFelin);
          } },
        lucioles: { nom: 'Lucioles (farouche)', icone: 'spell_nature_faeriefire', niveau: 30, talent: 'lucioles', portee: 30, recharge: 6, forme: ['felin', 'ours'],
          condition: (s, c, e) => !aura(s, e, 'lucioles') && (['voleur', 'druide'].includes(e.classe) || c.forme === 'ours') && !furtif(s, c),
          effet(s, c, e) { if (sortTouche(s, c, e, this)) poser(s, c, e, 'lucioles', 40, { nom: 'Lucioles', armure: -rgVal(c, [[30, 175], [42, 285], [54, 395]]), antiFurtif: true, disp: 'magie' }); } },
        celerite: { nom: 'Célérité', icone: 'ability_druid_dash', niveau: 26, recharge: 300, gcd: 0, cible: 'soi', forme: ['felin'],
          condition: (s, c, e, d) => !furtif(s, c) && d > MELEE + 8 && !enracine(s, c),
          effet(s, c) { c.auras.sprint = { fin: s.t + 15, nefaste: false, nom: 'Célérité', vitesse: 1.6 }; } },
        sonner: { nom: 'Sonner', icone: 'ability_druid_bash', niveau: 14, rage: 10, portee: MELEE, recharge: (c) => 60 - 15 * talent(c, 'impactBrutal'), forme: ['ours'],
          condition: (s, c, e) => !controle(s, e) && (c.hybride || occupe(e) || pct(e) < 0.6 || pct(c) < 0.4),
          effet(s, c, e) { if (touche(s, c, e, this)) { if (occupe(e)) annuler(s, e, 'Sonner'); poser(s, c, e, 'etourdi', rgVal(c, [[14, 2], [30, 3], [46, 4]]) + 0.5 * talent(c, 'impactBrutal'), { cat: 'etourdi', nom: 'Sonner' }); } } },
        chargeFarouche: { nom: 'Charge farouche', icone: 'ability_hunter_pet_bear', niveau: 20, talent: 'chargeFarouche', rage: 5, portee: 25, min: 8, recharge: 15, forme: ['ours'],
          condition: (s, c) => !enracine(s, c),
          effet(s, c, e) { c.x = e.x + Math.sign(c.x - e.x) * 2; if (occupe(e)) interrompre(s, c, e, 4, 'Charge farouche'); poser(s, c, e, 'racine', 4, { cat: 'racine', dr: null, nom: 'Charge farouche', disp: null }); } },
        enrager: { nom: 'Enrager', icone: 'ability_druid_enrage', niveau: 12, recharge: 60, gcd: 0, cible: 'soi', forme: ['ours'],
          condition: (s, c) => c.rage < 30,
          effet(s, c) { c.rage = Math.min(100, c.rage + 10); c.auras.enrageDruide = { fin: s.t + 10, nefaste: false, nom: 'Enrager', multArmure: 0.73, rageTic: 4 }; } },
        mutiler: { nom: 'Mutilation', icone: 'ability_druid_maul', niveau: 10, rage: 0, portee: MELEE, gcd: 0, forme: ['ours'],
          condition: (s, c) => !c.prochainCoup && c.rage >= 15 - talent(c, 'ferocite') + (pret(s, c, 'sonner') ? 10 : 0),
          effet(s, c) { c.prochainCoup = { nom: 'Mutilation', icone: 'ability_druid_maul', rage: 15 - talent(c, 'ferocite'), bonus: rgVal(c, [[10, 18], [18, 27], [26, 37], [34, 49], [42, 71], [50, 101], [58, 128]]), multArme: 1 }; } },
        balayage: { nom: 'Rugissement démoralisant', icone: 'ability_druid_demoralizingroar', niveau: 10, rage: 10, portee: 10, forme: ['ours'],
          condition: (s, c, e) => meleeDe(e) && !aura(s, e, 'demoralisant'),
          effet(s, c, e) { poser(s, c, e, 'demoralisant', 30, { nom: 'Rugissement démoralisant', disp: null, pa: -rgVal(c, [[10, 40], [20, 60], [32, 75], [42, 110], [52, 140]]) }); } },
        ecorce: { nom: 'Écorce', icone: 'spell_nature_stoneclawtotem', niveau: 44, mana: 0.05, recharge: 60, gcd: 0, cible: 'soi', forme: ['humain', 'selenien'], sousControle: ['etourdi'],
          condition: (s, c, e, d) => pct(c) < 0.7 && (meleeDe(e) && d < 10 || !meleeDe(e)),
          effet(s, c) { c.auras.ecorce = { fin: s.t + 15, nefaste: false, nom: 'Écorce', disp: 'magie' }; } },
        selenien: { nom: 'Forme de sélénien', icone: 'spell_nature_ravenform', niveau: 40, talent: 'selenien', mana: 0.1, cible: 'soi', forme: ['humain'],
          condition: (s, c) => pct(c) > 0.55,
          effet(s, c) { changerForme(s, c, 'selenien'); } },
        innervation: { nom: 'Innervation', icone: 'spell_nature_lightning', niveau: 40, mana: 0.03, recharge: 360, cible: 'soi', sort: true, ecole: 'nature', forme: ['humain', 'selenien'],
          condition: (s, c) => c.mana < c.manaMax * 0.3,
          effet(s, c) { c.auras.innervation = { fin: s.t + 20, nefaste: false, nom: 'Innervation', disp: 'magie' }; } },
        emprise: { nom: 'Emprise de la nature', icone: 'spell_nature_natureswrath', niveau: 10, talent: 'emprise', mana: 0.05, recharge: 60, gcd: 0, cible: 'soi', forme: ['humain', 'selenien'],
          condition: (s, c, e, d) => meleeDe(e) && d < 15 && !aura(s, c, 'emprise'),
          effet(s, c) { c.auras.emprise = { fin: s.t + 45, nefaste: false, nom: 'Emprise de la nature', disp: 'magie' }; } },
        rapidite: { nom: 'Rapidité de la nature', icone: 'spell_nature_ravenform', niveau: 30, talent: 'rapiditeNature', recharge: 180, gcd: 0, cible: 'soi', forme: ['humain'],
          condition: (s, c) => pct(c) < 0.35,
          effet(s, c) { c.auras.presence = { fin: 1e9, nefaste: false, nom: 'Rapidité de la nature' }; } },
        sarments: { nom: 'Sarments', icone: 'spell_nature_stranglevines', niveau: 8, mana: 0.06, manaMult: (c) => 1 - talent(c, 'lueur') / 12, incant: 1.5, portee: 30, sort: true, ecole: 'nature', forme: ['humain', 'selenien'],
          condition: (s, c, e, d) => meleeDe(e) && !enracine(s, e) && !controle(s, e) && !aura(s, e, 'liberte') && d > 4 && d < 25 && !e.forme,
          effet(s, c, e) {
            if (!sortTouche(s, c, e, this)) return;
            // Sarments améliorés (Forever) : +25 % de dégâts par rang, et la cible encaisse 25 % de plus par rang avant de se libérer
            const am = 1 + 0.25 * talent(c, 'sarmentsAm');
            poser(s, c, e, 'racine', rgVal(c, [[8, 12], [18, 15], [28, 18], [38, 21], [48, 24], [58, 27]]), { cat: 'racine', nom: 'Sarments', seuil: e.pvMax * 0.15 * am, disp: 'magie' });
            periodique(s, c, e, this, rgVal(c, [[8, 20], [18, 50], [28, 90], [38, 135], [48, 180], [58, 225]]) * am, 12, 3, { coefDot: 0.1 });
          } },
        recuperation: { nom: 'Récupération', icone: 'spell_nature_rejuvenation', niveau: 4, mana: 0.07, cible: 'soi', sort: true, ecole: 'nature', coefDot: 0.8, forme: ['humain'],
          condition: (s, c) => pct(c) < 0.8 && !aura(s, c, 'dot_recuperation'),
          // Récupération améliorée (Forever) : +5 % par rang ; Splendeur de la nature : 3 s de plus (un tic de plus)
          effet(s, c) {
            const duree = 12 + 3 * talent(c, 'splendeur');
            const a = periodique(s, c, c, this, rgVal(c, [[4, 32], [10, 56], [16, 116], [22, 180], [28, 244], [34, 304], [40, 388], [46, 488], [52, 608], [58, 756]]) * duree / 12 * (1 + 0.05 * talent(c, 'recupAm')), duree, 3, { soin: true });
            floraison(c, a);
          } },
        prompte: { nom: 'Prompte guérison', icone: 'inv_relics_idolofrejuvenation', niveau: 1, talent: 'prompte', manaBase: 0.2, recharge: 15, cible: 'soi', sort: true, ecole: 'nature', forme: ['humain'],
          condition: (s, c) => pct(c) < 0.5 && (aura(s, c, 'dot_recuperation') || aura(s, c, 'dot_retablissement')),
          // Consomme Récupération (sinon Rétablissement) et rend d'un coup ce qu'elle aurait soigné sur toute sa durée
          effet(s, c) {
            const id = aura(s, c, 'dot_recuperation') ? 'dot_recuperation' : 'dot_retablissement';
            const a = c.auras[id]; delete c.auras[id];
            sortSoin(s, c, this, a.montant * a.n / c.multSoins, { coef: 0 });
          } },
        retablissement: { nom: 'Rétablissement', icone: 'spell_nature_resistnature', niveau: 12, mana: 0.14, incant: 2, cible: 'soi', sort: true, ecole: 'nature', coef: 0.5, coefDot: 0.5, forme: ['humain'],
          condition: (s, c) => pct(c) < 0.55 && !aura(s, c, 'dot_retablissement'),
          effet(s, c) { const r = rangDe(c, [[12, 93, 107, 98], [18, 176, 201, 175], [24, 255, 290, 259], [30, 336, 378, 343], [36, 425, 479, 427], [42, 534, 600, 546], [48, 672, 761, 686], [54, 839, 944, 861], [60, 1003, 1119, 1064]]); sortSoin(s, c, this, r[1] + (r[2] - r[1]) * s.alea(), { critBonus: 10 * talent(c, 'retablissementAm') }); const duree = 21 + 6 * talent(c, 'splendeur'); floraison(c, periodique(s, c, c, this, r[3] * duree / 21, duree, 3, { soin: true })); } },
        toucher: { nom: 'Toucher guérisseur', icone: 'spell_nature_healingtouch', niveau: 1, mana: 0.15, manaMult: (c) => 1 - 0.02 * talent(c, 'tranquillite'), cible: 'soi', sort: true, ecole: 'nature', coef: 1, forme: ['humain'],
          incant: (c) => (c.niveau < 8 ? 1.5 : c.niveau < 14 ? 2 : c.niveau < 20 ? 2.5 : c.niveau < 26 ? 3 : 3.5) - 0.1 * (talent(c, 'toucherAm') + talent(c, 'naturaliste')),
          condition: (s, c, e) => pct(c) < 0.5 && (aura(s, c, 'presence') || controle(s, e) || enracine(s, e) && distance(s) > 8 || c.niveau < 12),
          effet(s, c) { sortSoin(s, c, this, rgDeg(s, c, [[1, 40, 55], [8, 94, 119], [14, 204, 253], [20, 376, 459], [26, 589, 712], [32, 762, 914], [38, 958, 1143], [44, 1225, 1453], [50, 1545, 1826], [56, 1916, 2257], [60, 2267, 2677]])); } },
        feuLunaire: { nom: 'Éclat lunaire', icone: 'spell_nature_starfall', niveau: 4, mana: 0.07, manaMult: (c) => 1 - talent(c, 'lueur') / 12, portee: 30, sort: true, ecole: 'arcane', coef: 0.15, coefDot: 0.52, forme: ['humain', 'selenien'],
          condition: (s, c, e) => !aura(s, e, 'dot_feuLunaire') && pct(e) > 0.08,
          effet(s, c, e) { const r = rangDe(c, [[4, 10, 12], [10, 32, 32], [16, 52, 52], [22, 80, 84], [28, 107, 108], [34, 140, 144], [40, 177, 180], [46, 220, 220], [52, 260, 264], [58, 305, 384]]); const m = 1 + 0.02 * talent(c, 'eclatAm') + 0.05 * talent(c, 'luneEtoiles'); if (sortDegats(s, c, e, this, r[1] * m, { critBonus: 2 * talent(c, 'eclatAm') })) periodique(s, c, e, this, r[2] * m, c.niveau < 10 ? 9 : 12, 3); } },
        stellaire: { nom: 'Feu stellaire', icone: 'spell_arcane_starfire', niveau: 20, mana: 0.1, manaMult: (c) => 1 - talent(c, 'lueur') / 12, portee: 30, sort: true, ecole: 'arcane', coef: 1, forme: ['humain', 'selenien'],
          incant: (c) => 3.5 - 0.1 * (talent(c, 'feuStellaireAm') + talent(c, 'colereStellaire')),
          condition: (s, c, e, d) => controle(s, e) || enracine(s, e) && d > 8 || d > 20 || !meleeDe(e),
          effet(s, c, e) {
            if (sortDegats(s, c, e, this, rgDeg(s, c, [[20, 95, 115], [26, 146, 177], [34, 212, 253], [42, 293, 348], [50, 378, 445], [58, 463, 543]]))
              && e.pv > 0 && s.alea() < 0.075 * talent(c, 'stellaireSonne')) poser(s, c, e, 'etourdi', 3, { cat: 'etourdi', nom: 'Feu stellaire amélioré' });
          } },
        colere: { nom: 'Colère', icone: 'spell_nature_abolishmagic', niveau: 1, mana: 0.05, manaMult: (c) => (1 - talent(c, 'lueur') / 12) * (1 - 0.1 * talent(c, 'colereStellaire')), portee: 30, sort: true, ecole: 'nature', coef: 0.571, forme: ['humain', 'selenien'],
          incant: (c) => (c.niveau < 6 ? 1.5 : c.niveau < 14 ? 1.7 : 2) - 0.1 * (talent(c, 'colereAm') + talent(c, 'colereStellaire')),
          effet(s, c, e) { sortDegats(s, c, e, this, rgDeg(s, c, [[1, 13, 16], [6, 28, 33], [14, 48, 57], [22, 69, 79], [30, 108, 123], [38, 148, 167], [46, 198, 221], [54, 248, 277]])); } },
      },
      ia(s, c, e, d, T) {
        // Camouflé : rien avant l'ouverture (Bond, ou Ravager avant le niveau 36)
        if (furtif(s, c)) return d <= MELEE && (T('bond') || T('ravage') || (c.niveau < 32 && (T('griffure') || T('griffe'))));
        if (!c.forme) {
          if (T('ecorce') || T('innervation') || T('emprise')) return true;
          if (pct(c) < 0.35 && T('rapidite') && T('toucher')) return true;
          if (aura(s, c, 'presence') && T('toucher')) return true;
          if (T('prompte') || T('recuperation') || T('retablissement') || T('toucher')) return true;
          if (T('ours')) return true;
          if (c.felin || c.ours) return T(c.felin ? 'felin' : 'ours');
          if (T('selenien') || T('sarments')) return true;
          return T('feuLunaire') || T('stellaire') || T('colere');
        }
        if (c.forme === 'selenien') {
          if (T('ecorce') || T('innervation') || T('emprise')) return true;
          if (pct(c) < 0.35 && (controle(s, e) || d > 15) && T('humanoide')) return true;
          if (T('ours')) return true;
          return T('sarments') || T('feuLunaire') || T('stellaire') || T('colere');
        }
        if (c.hybride) {
          // Ours : Charge farouche, Sonner (Enrager s'il manque la rage), puis félin
          const etourdi = aura(s, e, 'etourdi');
          if (c.forme === 'ours') {
            if (!etourdi && (T('chargeFarouche') || T('sonner'))) return true;
            if (!etourdi && pret(s, c, 'sonner') && c.rage < 10 && T('enrager')) return true;
            if (etourdi || !pret(s, c, 'sonner') || s.t - c.depuisForme > 6) {
              if (c.niveau >= 20 && etourdi && c.mana >= coutForme(c)) return T('felin');
              if (!etourdi && pret(s, c, 'sonner')) c.comboApres = s.t + 15;   // raté : pas d'autre essai tout de suite
              return T('revenir');
            }
            return T('mutiler');
          }
          // Félin : Lambeau dans le dos tant que la cible est étourdie, puis retour aux sorts
          if (controle(s, e)) return T('lambeau') || T('griffe');
          return T('revenir');
        }
        if (T('humanoide')) return true;
        if (c.forme === 'ours') {
          if (T('chargeFarouche') || T('sonner')) return true;
          if (c.retourFelin && (!pret(s, c, 'sonner') || !occupe(e))) { c.retourFelin = false; c.forme = 'ours'; if (T('felin')) return true; }
          if (T('enrager') || T('lucioles') || T('balayage')) return true;
          return T('mutiler');
        }
        // Félin
        if (T('decaler') || T('celerite')) return true;
        if (T('ours')) return true;
        if (T('lucioles')) return true;
        if (c.cp >= 4 && (T('eventrer') || T('morsure'))) return true;
        if (T('morsure')) return true;
        if (c.cp >= 5) return false;
        return T('griffure') || T('lambeau') || T('griffe');
      },
    },
  };

  // ------------------------------------------------------------ aides des kits
  function gagnerCp(c, n) { c.cp = Math.min(5, c.cp + n); }
  // Coup de grâce : Coups implacables (20 % par point de rendre 25 énergie), Impitoyable (20 % par rang de garder un point)
  function finir(s, c) {
    const cp = c.cp; c.cp = 0;
    if (talent(c, 'implacables') && s.alea() < 0.2 * cp) c.energie = Math.min(100, c.energie + 25);
    if (s.alea() < 0.2 * talent(c, 'impitoyable')) c.cp = 1;
  }
  // Tissage de l'ombre : +3 % de dégâts d'ombre subis par charge (5 au plus), 15 s
  function tisser(s, c, e) {
    if (!talent(c, 'tissage') || s.alea() >= 0.2 * talent(c, 'tissage')) return;
    const a = aura(s, e, 'tissage');
    e.auras.tissage = { fin: s.t + 15, nefaste: true, nom: 'Vulnérabilité à l\'ombre', n: Math.min(5, a ? a.n + 1 : 1), disp: null };
  }
  function bouclierFoudre(c, t) {
    return { fin: (t || 0) + 600, nefaste: false, nom: 'Bouclier de foudre', charges: 3, montant: rgVal(c, [[8, 13], [16, 29], [24, 51], [32, 80], [40, 114], [48, 154], [56, 198]]), disp: 'magie' };
  }
  // Effet de froid : ralentissement (Permafrost), et Engelure qui peut immobiliser
  function refroidir(s, c, e, ab, duree, x) {
    if (e.pv <= 0) return;
    poser(s, c, e, 'refroidi', duree + talent(c, 'permafrost'), { ralenti: Math.max(0.3, x - 0.04 * talent(c, 'permafrost')), nom: ab.nom, disp: 'magie' });
    if (s.alea() < 0.05 * talent(c, 'engelure') && !enracine(s, e)) poser(s, c, e, 'racine', 5, { cat: 'racine', dr: null, nom: 'Engelure', gel: true, seuil: e.pvMax * 0.1, disp: 'magie' });
  }
  const gele = (s, e) => { const a = aura(s, e, 'racine'); return !!(a && a.gel); };
  // Floraison (Forever) : quand Récupération ou Rétablissement arrive à son terme, la cible récupère l'équivalent de l'esprit
  function floraison(c, a) {
    if (talent(c, 'floraison') && c.esprit) a.surFin = (s) => { const x = soigner(s, c, c.esprit * c.multSoins, 'Floraison', 'inv_misc_herb_whiptail'); log(s, c, 'soin', `Floraison : +${x}`, 'inv_misc_herb_whiptail'); };
  }
  // Formes du druide : le félin garde une partie de son énergie (Fureur), l'ours repart de 0 rage (Fureur : 10 rage)
  // Druide Équilibre ou Restauration : passer en ours pour étourdir, s'il reste de quoi payer l'ours, le félin et un soin
  function comboOurs(s, c, e, d) {
    if (!pret(s, c, 'sonner') || controle(s, e) || furtif(s, c) || furtif(s, e) || pct(c) < 0.4 || s.t < (c.comboApres || 0)) return false;
    // L'ours arrive sans rage (Fureur : 10 rage une fois sur cinq) : Enrager doit être prêt
    if (c.niveau >= 12 && !pret(s, c, 'enrager')) return false;
    const formes = coutForme(c) * (c.niveau >= 20 ? 2 : 1);
    if (c.mana < formes + 0.3 * c.manaMax) return false;
    // Opportun : seulement pour couper un sort, ou quand l'adversaire est plus entamé que soi
    if (c.style === 'opportun' && !(occupe(e) && (e.incant || e.canal).ab.sort || pct(e) < 0.6 && pct(e) < pct(c))) return false;
    const charge = c.niveau >= 20 && talent(c, 'chargeFarouche') && pret(s, c, 'chargeFarouche') && !enracine(s, c) && d >= 8 && d <= 25;
    return d <= MELEE || charge;
  }
  const estHybride = (p) => p.classe === 'druide' && p.spec !== 'farouche' && (p.niveau || 60) >= 14;
  // Formes : 55 % de la mana de base, 10 % de moins par rang de Changeforme naturel
  function coutForme(c) { return Math.round(0.55 * c.manaBase * (1 - 0.1 * talent(c, 'changeforme'))); }
  function changerForme(s, c, f) {
    const avant = c.forme;
    c.depuisForme = s.t;
    if (avant === 'felin') c.sortiFelin = s.t;
    c.forme = f;
    c.prochainCoup = null;
    retirerEntraves(s, c);
    for (const id of ['incap']) { const a = aura(s, c, id); if (a && a.mouton) retirer(c, id); }
    const k = talent(c, 'furie');
    if (f === 'felin') {
      const absent = s.t - (c.sortiFelin == null ? -99 : c.sortiFelin);
      c.energie = Math.min(100, 0.2 * k * c.energie + Math.min(20 * k, 2 * k * absent) + (s.alea() < 0.2 * k ? 0 : 0));
      if (!k) c.energie = 0;
      c.swing = Math.max(c.swing, s.t + 0.5);
    }
    if (f === 'ours') { c.rage = s.alea() < 0.2 * k ? 10 : 0; c.multArmure = c.niveau >= 40 ? 4.6 : 2.8; c.swing = Math.max(c.swing, s.t + 0.5); }
    else c.multArmure = f === 'selenien' ? 3.6 : 1;
    if (f === 'selenien') c.critSortForme = 3; else c.critSortForme = 0;
  }

  // Familiers types : points de vie et dégâts rapportés à ceux du maître
  const FAMILIERS = {
    diablotin: { nom: 'Diablotin', icone: 'spell_shadow_summonimp', pv: 0.35, armure: 0.3, degats: 0, melee: false, eclair: true },
    marcheur: { nom: 'Marcheur du Vide', icone: 'spell_shadow_summonvoidwalker', pv: 0.9, armure: 1.6, degats: 0.45, vitesse: 2, melee: true, sacrifice: true },
    succube: { nom: 'Succube', icone: 'spell_shadow_shadowworddominate', pv: 0.55, armure: 0.9, degats: 0.6, vitesse: 2, melee: true, seduction: true },
    chasseurCorrompu: { nom: 'Chasseur corrompu', icone: 'spell_shadow_summonfelhunter', pv: 0.6, armure: 1, degats: 0.55, vitesse: 2, melee: true, verrou: true },
  };

  // ------------------------------------------------------------ marquage des capacités
  const DOUX = ['marteau', 'repentir', 'choc', 'dispersion', 'wyverne', 'piege', 'intimidation', 'cecite', 'coupDePied', 'volee', 'cri', 'charge', 'interception', 'contresort', 'nova', 'mouton', 'silence', 'peur', 'hurlement', 'sarments', 'seisme', 'lien', 'sonner', 'coupBas', 'suriner', 'rein', 'voile', 'chargeFarouche', 'terre', 'bond'];
  const CASSE = ['repentir', 'dispersion', 'wyverne', 'cecite', 'mouton', 'suriner'];
  for (const cl in KITS) for (const id in KITS[cl].capacites) {
    const ab = KITS[cl].capacites[id];
    ab.id = id;
    const src = (ab.effet ? ab.effet.toString() : '') + (ab.tick ? ab.tick.toString() : '');
    ab.seLogue = src.includes('log(') || src.includes('sortDegats') || src.includes('frappe(') || src.includes('sortSoin');
    ab.degatsLogues = src.includes('sortDegats') || src.includes('frappe(');
    if (DOUX.includes(id)) ab.doux = true;
    if (CASSE.includes(id)) ab.casseIncap = true;
  }
  function pret(s, c, id) { return (c.cd[id] || 0) <= s.t; }
  const INTERRUPTIONS = ['volee', 'coupDePied', 'terre', 'contresort', 'silence', 'sonner'];
  function peutInterrompre(s, e, d) {
    if (e.pv <= 0 || controle(s, e) || fragile(s, e) || !visible(s, e)) return false;
    const fam = e.familier;
    if (fam && fam.pv > 0 && fam.verrou && (fam.cd.verrou || 0) <= s.t) return true;
    return INTERRUPTIONS.some((id) => {
      const ab = e.kit.capacites[id];
      return ab && connait(e, ab) && pret(s, e, ab.partage || id) && d <= (ab.portee || MELEE) && d <= 10
        && (!ab.forme || ab.forme.includes(e.forme || 'humain'))
        && (!ab.energie || e.energie >= ab.energie - 10) && (!ab.rage || e.rage >= ab.rage);
    });
  }

  // ------------------------------------------------------------ combattants
  function creerCombattant(p, cote, x) {
    const st = p.stats || {};
    const n = p.niveau || 60;
    const cl = CLASSES[p.classe] ? p.classe : 'guerrier';
    const pvMax = Math.max(50, Math.round(st.pv || 100));
    const lus = lireTalents(p, cl, n);
    const c = {
      cote, x, cle: p.cle, nom: p.nom, classe: cl, spec: p.spec || null, niveau: n, kit: KITS[cl], style: p.styleDruide || 'formes',
      pvMax, pv: pvMax, manaMax: st.mana || 0, mana: st.mana || 0, intelligence: st.intelligence || 0, esprit: st.esprit || 0,
      // Les stats d'une fiche Blizzard comprennent déjà les talents qui les augmentent (intelligence, esprit, esquive…)
      fiche: !p.type,
      manaBase: Math.max((st.mana || 0) * 0.25, (st.mana || 0) - Math.min(20, st.intelligence || 0) - 15 * Math.max(0, (st.intelligence || 0) - 20)), rage: 0, energie: 100, cp: 0,
      armure: st.armure || 0, esquive: st.esquive || 0, parade: st.parade || 0, blocage: st.blocage || 0,
      valeurBlocage: n_({ niveau: n }, 40, 1.2),
      crit: st.critique || 5, critSortBase: 2 + (st.intelligence || 0) / Math.max(10, n) + (st.critSorts || 0), critSortForme: 0,
      critDistance: st.critique || 5, critSoin: 0,
      pa: st.pa || 0, ps: st.puissanceSorts || 0, psEcoles: {},
      pad: n * 2 + 2 * (st.agilite || 0) - 10,
      arme: st.arme && st.arme.max ? Object.assign({}, st.arme) : { min: n, max: n * 1.5, vitesse: 2 },
      distance: st.distance || null,
      regen: (st.regenMana || 0) / 5, mp5: 0, regenIncant: 0, regenPv: 0,
      auras: {}, cd: {}, dr: {}, gcdFin: 0, incant: null, canal: null, swing: 0.5, swingG: 0.8, tir: 0.5,
      forme: null, posture: null, esquiveSubie: -99, esquiveFaite: -99, paradeFaite: -99, evitement: -99,
      prochainCoup: null, dernierMana: -99, dernierCombat: -99, horsCombat: -99, bouge: false,
      t: lus.t, points: lus.points,
      talents: new Set((p.talents || []).map((t) => sansAccent(typeof t === 'string' ? t : t.nom))),
      toucher: 0, toucherDistance: 0, toucherSorts: 0,
      critMultMelee: 2, critMultLetal: 2, multCritDistance: 2,
      multSoins: 1, multDegats: 1, multEcole: {}, multDot: {}, toucherEcole: {}, critEcole: {}, res: Object.assign({}, st.resistances || {}),
      vitesseBonus: 1, reducMana: 1, rafaleCharges: 0, multFelin: 1,
      bilan: { degats: {}, soins: {}, cc: {} },
    };
    // Chance de critique des sorts : celle de la fiche, plus la forme (Sélénien)
    Object.defineProperty(c, 'critSort', {
      get() { return this.critSortBase + (this.critSortForme || 0); },
      set(v) { this.critSortBase = v - (this.critSortForme || 0); },
      enumerable: true,
    });
    c.rafaleX = 0.05 + 0.05 * talent(c, 'rafale');
    c.padFaucon = c.classe === 'chasseur' ? rgVal(c, [[10, 20], [18, 35], [28, 50], [38, 70], [48, 90], [58, 120]]) : 0;
    c.bouclier = c.blocage > 0 && ['guerrier', 'paladin', 'chaman'].includes(cl) && c.arme.vitesse < 3;
    c.psEcole = (ec) => c.ps + (c.psEcoles[ec] || 0);
    Object.defineProperty(c, 'psSoins', { get() { return this.ps + (this.psSoinsBonus || 0); }, enumerable: true });
    c.multCritMelee = (ab, o) => (o && o.distance ? c.multCritDistance : ab && ab.letal ? c.critMultLetal : c.critMultMelee);
    // Critiques des sorts : ×1,5, ×2 avec Éclats de glace, Ruine, Fureur élémentaire ou Vengeance
    c.multCritSort = (ecole) => {
      if (c.classe === 'mage' && ecole === 'givre') return 1.5 + 0.1 * talent(c, 'eclats');
      if (c.classe === 'demoniste' && (ecole === 'ombre' || ecole === 'feu') && talent(c, 'ruine')) return 2;
      if (c.classe === 'chaman' && ['feu', 'givre', 'nature'].includes(ecole) && talent(c, 'fureurElem')) return 2;
      if (c.classe === 'druide' && (ecole === 'arcane' || ecole === 'nature')) return 1.5 + 0.1 * talent(c, 'vengeance');
      return 1.5;
    };
    // En combat : dégâts donnés ou reçus depuis moins de 6 s, sans Disparition ni Feindre la mort depuis
    c.enCombat = (s) => c.dernierCombat > c.horsCombat && s.t - c.dernierCombat < 6;
    // Arme à distance : dégâts de l'arme + puissance d'attaque à distance / 14 × vitesse
    c.tirDistance = (s) => {
      const w = c.distance || { min: c.arme.min * 0.5, max: c.arme.max * 0.5, vitesse: 3 };
      return w.min + (w.max - w.min) * s.alea() + c.pad / 14 * w.vitesse;
    };
    // Félin : la fiche est lue en forme humanoïde ; le félin ajoute Agilité + 2 × niveau à la puissance d'attaque
    c.paFelin = c.pa + (st.agilite || 0) + 2 * n;
    c.critFelin = c.crit;
    c.coupFelin = (s) => (n_(c, 55, 1) + c.paFelin / 14) * (0.9 + 0.2 * s.alea());
    if (c.kit.init) c.kit.init(c);
    c.pv = c.pvMax;
    c.mana = c.manaMax;
    return c;
  }

  // Familier : une entité avec ses points de vie, son armure, sa position et ses techniques
  function creerFamilier(c, f) {
    const pvMax = Math.max(30, Math.round(c.pvMax * f.pv));
    return {
      nom: f.nom, icone: f.icone, maitre: c.cote, niveau: c.niveau, pv: pvMax, pvMax,
      armure: Math.round(n_(c, 2600, 1.4) * (f.armure || 1)),
      coup: n_(c, 120, 1.5) * (f.degats || 0) * (f.vitesse || 2) / 2, vitesse: f.vitesse || 2,
      crit: f.crit || 5, melee: f.melee !== false, eclair: !!f.eclair, verrou: !!f.verrou, seduction: !!f.seduction, sacrifice: !!f.sacrifice,
      x: c.x, prochain: 1.5, prochainSpecial: 4, auras: {}, cd: {}, t: {}, toucher: 0, multDegats: 1, multEcole: {}, forme: null, classe: 'familier',
    };
  }

  // ------------------------------------------------------------ actions
  function coutDe(c, ab) {
    if (ab.mana === 'forme') return { res: 'mana', x: coutForme(c) };
    if (ab.manaBase) return { res: 'mana', x: Math.round(ab.manaBase * c.manaBase * c.reducMana) };
    if (ab.mana) return { res: 'mana', x: Math.round(ab.mana * c.manaMax * (ab.sort || ab.ecole ? c.reducMana : 1) * (ab.manaMult ? ab.manaMult(c) : 1)) };
    if (ab.rage) return { res: 'rage', x: ab.rage };
    if (ab.energie) {
      let x = ab.energie;
      if (ab.id === 'pernicieuse') x -= 2 * talent(c, 'pernicieuseAm');
      if (ab.id === 'griffe' || ab.id === 'griffure') x -= talent(c, 'ferocite');
      return { res: 'energie', x };
    }
    return null;
  }
  // Fin du contrôle fragile posé sur e (Métamorphose, Cécité, Séduction…)
  function finFragile(s, e) {
    let f = 0;
    for (const id of ['incap', 'peur']) { const a = aura(s, e, id); if (a && a.casse) f = Math.max(f, a.fin); }
    return f;
  }
  // Un contrôle long (Métamorphose, Séduction) rend des PV à la cible : on le rompt soi-même une fois
  // remis (mana remonté, recharges revenues), au plus tard après 15 s
  function rompreFragile(s, c, e) {
    let debut = Infinity;
    for (const id of ['incap', 'peur']) { const a = aura(s, e, id); if (a && a.casse) debut = Math.min(debut, a.debut); }
    const ecoule = s.t - debut;
    if (ecoule < 6) return false;
    return ecoule >= 15 || !c.manaMax || c.mana >= c.manaMax * 0.85;
  }
  function essayer(s, c, id) {
    const ab = c.kit.capacites[id];
    if (!ab || !connait(c, ab)) return false;
    if (!pret(s, c, ab.partage || id)) return false;
    if (ab.gcd !== 0 && c.gcdFin > s.t) return false;
    if (occupe(c)) return false;
    const ctl = cc(s, c);
    if (ctl && !(ab.sousControle && ab.sousControle.includes(ctl))) return false;
    if (aura(s, c, 'bloc') && !(ab.sousControle && ab.sousControle.includes('bloc'))) return false;
    if (aura(s, c, 'feinte')) return false;
    if (ab.sort && (aura(s, c, 'silence') || (aura(s, c, 'verrou') && aura(s, c, 'verrou').ecole === ab.ecole))) return false;
    if (ab.forme && !ab.forme.includes(c.forme || 'humain')) return false;
    if (!ab.forme && c.forme && c.classe === 'druide' && ab.sort) return false;
    if (ab.furtif && !furtif(s, c)) return false;
    // Posture du guerrier : changer coûte la rage au-delà de Maîtrise tactique
    const posture = ab.posture && !ab.posture.includes(c.posture) ? ab.posture[0] : null;
    if (posture && ((c.cd.posture || 0) > s.t || aura(s, c, 'etourdi') || aura(s, c, 'incap'))) return false;
    const e = autre(s, c);
    const d = distance(s);
    if (ab.cible !== 'soi') {
      if (!visible(s, e) || aura(s, e, 'feinte')) return false;
      if (!aPortee(s, c, ab.portee || MELEE) || d < (ab.min || 0)) return false;
      if (immunise(s, e, ab.sort ? ab.ecole : 'physique')) return false;
    }
    let tempsIncant = typeof ab.incant === 'function' ? ab.incant(c) : ab.incant || 0;
    const langues = aura(s, c, 'langues');
    if (tempsIncant && langues) tempsIncant *= langues.lenteur || 1;
    const grace = tempsIncant > 0 && aura(s, c, 'grace');
    if (grace) tempsIncant = Math.max(0, tempsIncant - 0.5);
    const pres = aura(s, c, 'presence');
    const instant = tempsIncant > 0 && pres && (!pres.seulement || pres.seulement === id);
    if (instant) tempsIncant = 0;
    // Pendant un contrôle fragile, on ne lance qu'un sort qui partira à la fin du contrôle
    if (ab.cible !== 'soi' && fragile(s, e) && !ab.doux && !(tempsIncant && s.t + tempsIncant >= finFragile(s, e) - 0.3) && !rompreFragile(s, c, e)) return false;
    // On évite d'incanter au contact d'un adversaire qui a une interruption prête (sauf en dernier recours)
    if (tempsIncant > 0 && !ab.doux && pct(c) > 0.2 && peutInterrompre(s, e, d)) return false;
    if (ab.casseIncap && dotsSur(s, e)) return false;
    if (ab.condition && !ab.condition(s, c, e, d)) return false;
    const cout = coutDe(c, ab);
    const disponible = cout ? (posture && cout.res === 'rage' ? Math.min(c.rage, 5 * talent(c, 'maitriseTactique')) : c[cout.res]) : 0;
    if (cout && disponible < cout.x) return false;
    if (posture && !changerPosture(s, c, posture)) return false;
    // Le mana d'un sort incanté est payé à la fin de l'incantation
    const differe = cout && cout.res === 'mana' && tempsIncant > 0;
    if (cout && !differe) { c[cout.res] -= cout.x; if (cout.res === 'mana' && cout.x > 0) c.dernierMana = s.t; }
    const rech = typeof ab.recharge === 'function' ? ab.recharge(c) : ab.recharge || 0;
    if (rech) c.cd[ab.partage || id] = s.t + rech;
    if (ab.gcd !== 0) c.gcdFin = s.t + (ab.gcd || (c.ressource === 'energie' || c.forme === 'felin' ? 1 : 1.5));
    if (furtif(s, c) && !ab.gardeFurtif && !(ab.cible === 'soi' && !ab.sort)) retirer(c, 'furtif');
    if (id !== 'loup') retirer(c, 'loup');
    if (instant) retirer(c, 'presence');
    if (grace) retirer(c, 'grace');
    if (ab.cible !== 'soi') { c.dernierCombat = s.t; e.dernierCombat = s.t; }
    action(s, c, ab);
    if (ab.canal) {
      if (ab.debut && !ab.debut.call(ab, s, c, e)) return true;
      c.canal = { ab, cible: e, fin: s.t + ab.canal, debut: s.t, prochain: s.t + ab.canal / ab.ticks };
      log(s, c, 'sort', `${ab.nom} (canalisé)`, ab.icone);
    } else if (tempsIncant > 0) {
      c.incant = { ab, cible: e, fin: s.t + tempsIncant, debut: s.t, recul: 0, cout: differe ? cout.x : 0 };
    } else {
      if (ab.cible === 'soi' || !ab.seLogue) log(s, c, 'sort', ab.nom, ab.icone);
      ab.effet.call(ab, s, c, e);
    }
    return true;
  }

  // ------------------------------------------------------------ déplacements
  function vitesse(s, c) {
    if (controle(s, c) && !aura(s, c, 'peur')) return 0;
    if (enracine(s, c)) return 0;
    let v = 7 * ralenti(s, c);
    let bonus = 1;
    for (const id in c.auras) { const a = c.auras[id]; if (a.fin > s.t && a.vitesse && !a.nefaste) bonus = Math.max(bonus, a.vitesse); }
    v *= bonus * (c.vitesseBonus || 1);
    if (c.forme === 'felin') v *= 1 + 0.15 * (talent(c, 'rapiditeFeline') + talent(c, 'celeriteFarouche'));
    if (furtif(s, c)) v *= c.classe === 'voleur' ? 0.7 + 0.03 * talent(c, 'camouflage') : 0.7;
    return v;
  }
  function deplacer(s) {
    for (const c of s.c) {
      c.bouge = false;
      if (c.pv <= 0 || occupe(c)) continue;
      const e = autre(s, c);
      const d = distance(s);
      const dir = Math.sign(e.x - c.x) || 1;
      const v = vitesse(s, c) * PAS;
      if (!v) continue;
      const x0 = c.x;
      if (aura(s, c, 'peur')) { c.x = borne(c.x - dir * v, BORNES[0], BORNES[1]); c.bouge = c.x !== x0; continue; }
      const veutMelee = meleeDe(c);
      let [min, max] = veutMelee ? [0, 3.5] : (CLASSES[c.classe].distance || [12, 28]);
      if (c.classe === 'chaman' && !veutMelee) [min, max] = [12, 25];
      if (!visible(s, e)) {
        // Adversaire camouflé : la mêlée va au contact de sa dernière position, les autres gardent leur distance
        if (veutMelee && d > 2) c.x += dir * Math.min(v, d - 2);
        else if (!veutMelee && d > max) c.x += dir * Math.min(v, d - max);
        c.bouge = c.x !== x0;
        continue;
      }
      // Le personnage à distance recule s'il est plus rapide ou si la cible ne peut pas le suivre
      const libre = controle(s, e) || enracine(s, e) || vitesse(s, e) < v / PAS * 0.85;
      if (d > max) c.x += dir * Math.min(v, d - max);
      else if (d < min && libre && meleeDe(e)) c.x = borne(c.x - dir * v, BORNES[0], BORNES[1]);
      c.bouge = c.x !== x0;
    }
  }

  // ------------------------------------------------------------ attaques automatiques
  function hateDe(s, c, distance) {
    let h = 1;
    for (const id in c.auras) { const a = c.auras[id]; if (a.fin > s.t && (distance ? a.hateDistance : a.hate)) h *= distance ? a.hateDistance : a.hate; }
    if (!distance && c.rafaleCharges > 0) h *= 1 + c.rafaleX;
    return h;
  }
  // Ce qui réagit à un coup de mêlée reçu : Bouclier de foudre, Armure de givre, Emprise de la nature
  function reactions(s, c, e) {
    const bf = aura(s, e, 'bouclierFoudre');
    if (bf && bf.charges > 0) {
      bf.charges--;
      const x = degats(s, e, c, bf.montant, { nom: 'Bouclier de foudre', icone: 'spell_nature_lightningshield', ecole: 'nature', resiste: quartResiste(s, resistance(s, e, c, 'nature')) });
      log(s, e, 'degat', `Bouclier de foudre : ${x}`, 'spell_nature_lightningshield');
      if (bf.charges <= 0) retirer(e, 'bouclierFoudre');
    }
    if (e.surCoupSubi) e.surCoupSubi(s, e, c);
    const em = aura(s, e, 'emprise');
    if (em && s.alea() < 0.35 + 0.16 * talent(e, 'empriseAm')) {
      retirer(e, 'emprise');
      poser(s, e, c, 'racine', rgVal(e, [[10, 12], [20, 15], [30, 18], [40, 21], [50, 24]]) * 0.5, { cat: 'racine', nom: 'Emprise de la nature', seuil: c.pvMax * 0.15, disp: 'magie' });
    }
  }
  function coupBlanc(s, c, e, main) {
    const felin = c.forme === 'felin', ours = c.forme === 'ours';
    let pc = main === 'droite' ? c.prochainCoup : null;
    if (pc && pc.rage && c.rage < pc.rage) pc = null;
    if (main === 'droite') c.prochainCoup = null;
    if (pc && pc.rage) c.rage -= pc.rage;
    const j = jetMelee(s, c, e, { blanc: !pc });
    const nom = pc ? pc.nom : main === 'gauche' ? 'Attaque (main gauche)' : 'Attaque';
    const icone = pc ? pc.icone : felin ? 'ability_druid_catform' : ours ? 'ability_racial_bearform' : 'inv_sword_04';
    if (c.rafaleCharges > 0) c.rafaleCharges--;
    if (j.r !== 'touche') {
      coup(s, e, nom, icone, 0, LIBELLES[j.r]);
      if (pc) log(s, c, 'echec', `${nom} : ${LIBELLES[j.r]}`, icone);
      if (j.r === 'esquive') c.esquiveSubie = s.t;
      if (j.r === 'parade') e.paradeFaite = s.t;
      if (j.r === 'esquive' || j.r === 'parade') { e.evitement = s.t; e.esquiveFaite = s.t; }
      return;
    }
    let m;
    if (felin) m = c.coupFelin(s) * c.multFelin;
    else if (ours) m = c.coupFelin(s) * 2.5;
    else if (main === 'gauche') m = (c.mainGauche.min + (c.mainGauche.max - c.mainGauche.min) * s.alea()) * c.mainGauche.mult;
    else m = tirage(s, c);
    if (!felin && !ours && !armeAuPoing(s, c)) m *= 0.3;
    if (pc) m += pc.bonus || 0;
    const x = degats(s, c, e, m, { nom, icone, ecole: 'physique', crit: j.crit, bloque: j.bloque, multCrit: j.crit ? c.multCritMelee(pc, {}) : 1, blanc: !pc });
    if (pc) log(s, c, 'degat', `${nom} : ${x}${j.crit ? ' (critique)' : ''}${j.bloque ? ' (bloqué)' : ''}${absorbeTexte(c)}`, icone);
    if (j.crit) {
      if (c.surCritique) c.surCritique(s, c, e, pc || null);
      if (c.classe === 'chaman' && talent(c, 'rafale')) c.rafaleCharges = 3;
      if (e.surCritSubi) e.surCritSubi(s, e, c);
    }
    if (c.kit.surCoupBlanc && main === 'droite') c.kit.surCoupBlanc(s, c, e, x, j);
    if (c.kit.surCoupArme && !felin && !ours) c.kit.surCoupArme(s, c, e, main, !pc);
    reactions(s, c, e);
  }
  function attaquesAuto(s) {
    const d = distance(s);
    for (const c of s.c) {
      const e = autre(s, c);
      if (c.pv <= 0 || e.pv <= 0 || s.fin) continue;
      if (controle(s, c) || occupe(c) || !visible(s, e) || furtif(s, c) || aura(s, c, 'loup') || aura(s, c, 'feinte') || aura(s, e, 'feinte')) continue;
      if (immunise(s, e, 'physique') || fragile(s, e)) continue;
      if (aPortee(s, c, MELEE)) {
        const h = hateDe(s, c, false);
        if (s.t >= c.swing) {
          const vit = c.forme === 'felin' ? 1 : c.forme === 'ours' ? 2.5 : c.arme.vitesse;
          c.swing = s.t + vit / h;
          coupBlanc(s, c, e, 'droite');
        }
        if (c.mainGauche && !c.forme && s.t >= c.swingG && !s.fin && e.pv > 0) {
          c.swingG = s.t + c.mainGauche.vitesse / h;
          coupBlanc(s, c, e, 'gauche');
        }
      } else if (c.classe === 'chasseur' && d >= 8 && d <= 35 && s.t >= c.tir) {
        const w = c.distance || { vitesse: 3 };
        c.tir = s.t + w.vitesse / hateDe(s, c, true);
        const j = jetMelee(s, c, e, { distance: true, blanc: true });
        if (j.r !== 'touche') { coup(s, e, 'Tir automatique', 'inv_weapon_bow_05', 0, LIBELLES[j.r]); continue; }
        degats(s, c, e, c.tirDistance(s), { nom: 'Tir automatique', icone: 'inv_weapon_bow_05', ecole: 'physique', crit: j.crit, multCrit: c.multCritDistance });
      }
    }
  }

  // ------------------------------------------------------------ familiers
  function familiers(s) {
    for (const c of s.c) {
      const f = c.familier;
      const e = autre(s, c);
      if (!f || f.pv <= 0 || c.pv <= 0 || e.pv <= 0 || s.fin) continue;
      for (const id of Object.keys(f.auras)) if (f.auras[id].fin <= s.t) delete f.auras[id];
      const bloque = aura(s, f, 'etourdi') || aura(s, f, 'incap') || aura(s, f, 'peur');
      const cache = furtif(s, e) || aura(s, e, 'feinte');
      const df = Math.abs(f.x - e.x);
      // Déplacement : au contact de la cible pour les familiers de mêlée, à 25 m pour le diablotin
      if (!bloque && !aura(s, f, 'racine') && s.t > 0.5) {
        const but = f.melee ? 2 : 25;
        const v = 7.5 * PAS * ralenti(s, f);
        if (cache) { const dm = Math.abs(f.x - c.x); if (dm > 3) f.x += Math.sign(c.x - f.x) * Math.min(v, dm - 3); }
        else if (df > but) f.x += Math.sign(e.x - f.x) * Math.min(v, df - but);
      }
      if (bloque || cache || s.t < 1) continue;
      // Verrou magique (chasseur corrompu) : coupe un sort et verrouille son école
      if (f.verrou && occupe(e) && (e.incant || e.canal).ab.sort && df <= 30 && (f.cd.verrou || 0) <= s.t
        && (e.canal || e.incant.fin - s.t < 0.8 || (e.incant.ab.cible === 'soi'))) {
        f.cd.verrou = s.t + 24;
        if (interrompre(s, f, e, c.niveau >= 52 ? 8 : 6, 'Verrou magique')) {
          poser(s, f, e, 'silence', 3, { nom: 'Verrou magique', disp: 'magie' });
          if (s.actions) s.actions.push({ t: s.t, camp: c.cote, nom: 'Verrou magique', icone: 'spell_shadow_mindrot', genre: 'cible' });
        }
      }
      // Dévorer la magie : retire un effet magique néfaste du démoniste
      if (f.verrou && (f.cd.devorer || 0) <= s.t && aDissiper(s, c, ['magie'], true)) {
        f.cd.devorer = s.t + 8;
        dissiper(s, f, c, ['magie'], 1, true, 'Dévorer la magie');
      }
      // Séduction (succube) : contrôle de 15 s rompu par les dégâts ; jamais sur une cible déjà sous un effet périodique
      if (f.seduction && (f.cd.seduction || 0) <= s.t && df <= 30 && !controle(s, e) && !dotsSur(s, e) && !aura(s, e, 'rageBerserker')
        && (meleeDe(e) && distance(s) < 10 || occupe(e) && (e.incant || e.canal).ab.cible === 'soi' || pct(c) < 0.4)) {
        f.cd.seduction = s.t + 15;
        if (s.alea() * 100 >= rateSort(f, e) + resistance(s, f, e, 'ombre') * 100) {
          poser(s, f, e, 'seduction', 15, { cat: 'incap', dr: 'peur', nom: 'Séduction', casse: true, disp: 'magie' });
          if (s.actions) s.actions.push({ t: s.t, camp: c.cote, nom: 'Séduction', icone: 'spell_shadow_mindsteal', genre: 'cible' });
        } else { log(s, c, 'echec', 'Séduction : résisté', 'spell_shadow_mindsteal'); coup(s, e, 'Séduction', 'spell_shadow_mindsteal', 0, 'résisté'); }
      }
      // Sacrifice (marcheur du Vide) : bouclier pour le démoniste au bord de la mort
      if (f.sacrifice && pct(c) < 0.25 && dotsSur(s, c) === false || f.sacrifice && pct(c) < 0.15) {
        c.auras.sacrificeVide = { fin: s.t + 30, nefaste: false, nom: 'Sacrifice', reste: rgVal(c, [[16, 305], [24, 510], [32, 770], [40, 1095], [48, 1470], [56, 1905]]), disp: 'magie' };
        log(s, c, 'sort', `${f.nom} : Sacrifice`, 'spell_shadow_summonvoidwalker');
        f.pv = 0;
        continue;
      }
      if (fragile(s, e) || immunise(s, e, 'physique')) continue;
      if (s.t < f.prochain) continue;
      if (f.eclair) {
        // Diablotin : Éclair de feu toutes les 2,5 s
        if (df > 30) continue;
        f.prochain = s.t + 2.5;
        if (s.alea() * 100 < rateSort(f, e)) { coup(s, e, 'Éclair de feu', 'spell_fire_fireball', 0, 'résisté'); continue; }
        const crit = s.alea() < 0.05;
        degats(s, f, e, n_(c, 95, 1.5), { nom: 'Éclair de feu', icone: 'spell_fire_fireball', ecole: 'feu', crit, multCrit: 1.5, resiste: quartResiste(s, resistance(s, f, e, 'feu')) });
        continue;
      }
      if (df > MELEE) continue;
      f.prochain = s.t + f.vitesse;
      const j = jetMelee(s, f, e, {});
      if (j.r !== 'touche') { coup(s, e, f.nom, f.icone, 0, LIBELLES[j.r]); continue; }
      let m = f.coup * (0.9 + 0.2 * s.alea());
      // Technique du familier toutes les 8 à 10 s (Morsure, Fouet de la douleur, Tourment)
      if (s.t >= f.prochainSpecial) { f.prochainSpecial = s.t + 9; m *= 1.8; }
      degats(s, f, e, m, { nom: f.nom, icone: f.icone, ecole: 'physique', crit: j.crit, multCrit: 2, bloque: j.bloque });
    }
  }

  // ------------------------------------------------------------ effets périodiques, ressources, totems
  function periodiques(s) {
    for (const c of s.c) {
      const e = autre(s, c);
      for (const id of Object.keys(c.auras)) {
        const a = c.auras[id];
        if (!a) continue;
        if (a.periode) {
          while (c.auras[id] === a && a.prochain <= s.t + 1e-9 && a.prochain <= a.fin) {
            a.prochain += a.periode;
            const src = s.c[a.src];
            const k = a.montee ? a.montee[a.tic] || 1 : 1;
            a.tic++;
            if (a.soin) { soigner(s, c, a.montant * k, a.nom, a.icone, false, src); continue; }
            if (a.mana && c.manaMax) {
              // Morsure de vipère : draine le mana de la cible au profit du chasseur
              const x = Math.min(c.mana, a.mana);
              c.mana -= x;
              if (src.manaMax) src.mana = Math.min(src.manaMax, src.mana + x);
              coup(s, c, a.nom, a.icone, x, 'mana');
            }
            if (a.montant > 0) {
              const x = degats(s, a.auteur || src, c, a.montant * k, { nom: a.nom, icone: a.icone, ecole: a.ecole, periodique: true, saignement: a.saignement });
              if (a.drain && x) soigner(s, src, x, a.nom, a.icone);
            }
            if (s.fin) return;
          }
        }
        if (c.auras[id] === a && a.fin <= s.t) { delete c.auras[id]; if (a.surFin && c.pv > 0) a.surFin(s); }
      }
      // Ressources : énergie par tranches de 20 toutes les 2 s, mana et vie par tics de 2 s
      if (s.t >= c.ticRes) {
        c.ticRes += 2;
        if (c.classe === 'voleur' || c.forme === 'felin') c.energie = Math.min(100, c.energie + (aura(s, c, 'adrenaline') ? 40 : 20));
        const enr = c.forme === 'ours' && aura(s, c, 'enrageDruide');
        if (enr && enr.rageTic) c.rage = Math.min(100, c.rage + enr.rageTic);
        if (c.manaMax) {
          const libre = s.t - c.dernierMana >= 5;
          let x = c.regen * 2 * (libre ? 1 : c.regenIncant || 0) + c.mp5 * 0.4;
          if (aura(s, c, 'innervation')) x += c.regen * 2 * 4 + (libre ? 0 : c.regen * 2 * (1 - (c.regenIncant || 0)));
          c.mana = Math.min(c.manaMax, c.mana + x);
        }
        if (c.regenPv && c.pv > 0) c.pv = Math.min(c.pvMax, c.pv + c.regenPv * 2);
      }
      // La métamorphose rend rapidement des points de vie
      const inc = aura(s, c, 'incap');
      if (inc && inc.mouton) c.pv = Math.min(c.pvMax, c.pv + c.pvMax * 0.03 * PAS);
      // Totems : Totem de lien terrestre (ralentit dans 10 m), Totem de séisme (dissipe peur et séduction)
      if (c.lien) {
        if (s.t > c.lien.fin) { c.lien = null; e.lienSubi = false; }
        else e.lienSubi = Math.abs(e.x - c.lien.x) < 10 && !aura(s, e, 'liberte');
      } else e.lienSubi = false;
      if (c.seisme) {
        if (s.t > c.seisme.fin) c.seisme = null;
        else if (s.t >= c.seisme.prochain) {
          c.seisme.prochain = s.t + 4;
          if (Math.abs(c.x - c.seisme.x) < 30) {
            const inc2 = aura(s, c, 'incap');
            if (aura(s, c, 'peur')) { retirer(c, 'peur'); log(s, c, 'info', 'Totem de séisme : peur dissipée'); }
            if (inc2 && inc2.nom === 'Séduction') { retirer(c, 'incap'); log(s, c, 'info', 'Totem de séisme : séduction dissipée'); }
          }
        }
      }
    }
  }
  function incantations(s) {
    for (const c of s.c) {
      const e = autre(s, c);
      if (c.incant && s.t >= c.incant.fin) {
        const k = c.incant;
        const ab = k.ab;
        c.incant = null;
        if (ab.cible !== 'soi' && (!visible(s, e) || distance(s) > (ab.portee || 30) + 3)) { log(s, c, 'echec', `${ab.nom} : cible hors de portée`, ab.icone); continue; }
        if (k.cout) {
          if (c.mana < k.cout) { log(s, c, 'echec', `${ab.nom} : pas assez de mana`, ab.icone); continue; }
          c.mana -= k.cout; c.dernierMana = s.t;
        }
        if (ab.cible !== 'soi' && !ab.degatsLogues) log(s, c, 'sort', ab.nom, ab.icone);
        ab.effet.call(ab, s, c, e);
        if (s.fin) return;
      }
      if (c.canal) {
        const k = c.canal;
        if (!visible(s, e) || distance(s) > (k.ab.portee || 30) + 3 || (k.ab.sort && aura(s, c, 'silence'))) { annuler(s, c, 'cible perdue'); continue; }
        while (c.canal === k && s.t >= k.prochain - 1e-9 && k.prochain <= k.fin + 1e-9) {
          k.prochain += k.ab.canal / k.ab.ticks;
          k.ab.tick.call(k.ab, s, c, e);
          if (s.fin) return;
        }
        if (c.canal === k && s.t >= k.fin - 1e-9) c.canal = null;
      }
    }
  }

  // Image de la cinématique : ce que montrent les cadres d'unité et l'arène à l'instant t
  function image(s) {
    return {
      t: s.t,
      c: s.c.map((c) => {
        const forme = c.forme === 'felin' || c.forme === 'ours' ? c.forme : null;
        const res = forme === 'felin' ? 'energie' : forme === 'ours' ? 'rage' : c.ressource;
        const v = res === 'mana' ? (c.manaMax ? c.mana / c.manaMax : 0) : c[res] / 100;
        const k = c.incant || c.canal;
        const ctl = CONTROLES.find((id) => aura(s, c, id)) || (enracine(s, c) ? 'racine' : null);
        return {
          x: Math.round(c.x * 100) / 100, pv: Math.round(Math.max(0, Math.min(c.pvMax, c.pv))), pvMax: c.pvMax,
          res, r: Math.round(Math.max(0, Math.min(1, v)) * 1000) / 1000, rv: Math.round(res === 'mana' ? c.mana : c[res]),
          mana: forme && c.manaMax ? Math.round(c.mana / c.manaMax * 1000) / 1000 : null,
          cp: c.cp || 0, forme, furtif: furtif(s, c), fam: !!c.familier && c.familier.pv > 0 && c.pv > 0,
          inc: k ? { nom: k.ab.nom, icone: k.ab.icone || null, p: c.incant ? Math.min(1, (s.t - k.debut) / Math.max(0.1, k.fin - k.debut)) : Math.max(0, Math.min(1, (k.fin - s.t) / k.ab.canal)), canal: !c.incant } : null,
          cc: ctl ? { id: ctl, nom: aura(s, c, ctl).nom } : null,
        };
      }),
    };
  }

  function creerDuel(p1, p2, options) {
    options = options || {};
    const s = {
      t: 0, alea: creerAlea(options.graine || 1), fin: false,
      journal: options.journal ? [] : null, evenements: [], courbe: options.journal ? [] : null,
      images: options.journal ? [] : null, actions: options.journal || options.actions ? [] : null, coups: options.journal ? [] : null,
    };
    s.c = [creerCombattant(p1, 0, 0), creerCombattant(p2, 1, 20)];
    for (const c of s.c) {
      const e = autre(s, c);
      c.ressource = c.classe === 'voleur' ? 'energie' : CLASSES[c.classe].ressource;
      if (c.kit.avantDuel) c.kit.avantDuel(c, e);
      if (c.familier) { c.familier.x = c.x; c.familier.prochain = 1.5; }
      // Tic des ressources : chacun a sa phase
      c.ticRes = 0.1 + Math.floor(s.alea() * 20) / 10;
      // En JcJ, le druide ne peut pas toujours se camoufler (saignements, malédictions, combat déjà engagé) :
      // avec options.camouflage === false, il commence à découvert, déjà en félin.
      if (c.furtifDebut && c.classe === 'druide' && options.camouflage === false) { c.forme = 'felin'; c.ouverture = 'combat'; }
      else if (c.furtifDebut) {
        c.auras.furtif = { fin: 9999, nefaste: false, nom: 'Camouflage' };
        if (c.classe === 'druide') { c.forme = 'felin'; c.ouverture = 'camouflage'; }
      }
      if (c.classe === 'druide' && c.forme === 'felin') c.multArmure = 1;
      if (c.classe === 'druide' && c.ours) { c.forme = 'ours'; c.multArmure = c.niveau >= 40 ? 4.6 : 2.8; }
    }
    return s;
  }
  function pas(s) {
    s.t = Math.round((s.t + PAS) * 1000) / 1000;
    periodiques(s);
    if (s.fin) return;
    incantations(s);
    if (s.fin) return;
    // L'ordre d'action alterne pour ne favoriser personne
    const ordre = Math.round(s.t * 10) % 2 ? [s.c[0], s.c[1]] : [s.c[1], s.c[0]];
    for (const c of ordre) {
      if (c.pv <= 0 || s.fin) continue;
      const e = autre(s, c);
      const T = (id) => essayer(s, c, id);
      c.kit.ia(s, c, e, distance(s), T);
    }
    if (s.fin) return;
    attaquesAuto(s);
    if (s.fin) return;
    familiers(s);
    if (s.fin) return;
    deplacer(s);
    if (s.courbe && Math.round(s.t * 10) % 5 === 0) s.courbe.push([s.t, pct(s.c[0]), pct(s.c[1])]);
    if (s.images) s.images.push(image(s));
  }
  function resultat(s) {
    const [a, b] = s.c;
    const vainqueur = a.pv <= 0 && b.pv > 0 ? 1 : b.pv <= 0 && a.pv > 0 ? 0 : null;
    const r = { vainqueur, duree: s.t, pv: [pct(a), pct(b)], bilans: [a.bilan, b.bilan], ouvertures: [a.ouverture || null, b.ouverture || null] };
    if (s.journal) {
      r.journal = s.journal; r.courbe = s.courbe; r.evenements = s.evenements; r.noms = [a.nom, b.nom];
      r.images = s.images; r.actions = s.actions; r.coups = s.coups;
      r.familiers = s.c.map((c) => (c.familier ? { nom: c.familier.nom, icone: c.familier.icone } : null));
    } else if (s.actions) r.actions = s.actions;
    return r;
  }
  function duel(p1, p2, options) {
    const s = creerDuel(p1, p2, options);
    if (s.courbe) s.courbe.push([0, 1, 1]);
    if (s.images) s.images.push(image(s));
    while (!s.fin && s.t < DUREE_MAX) pas(s);
    if (s.courbe) s.courbe.push([s.t, pct(s.c[0]), pct(s.c[1])]);
    return resultat(s);
  }

  // i-ème duel d'une série : sa graine, le côté de départ qui alterne, et le camouflage du druide
  // (deux duels sur quatre, chaque côté de départ avec et sans)
  function tirageSerie(graine, i) { return { g: (graine || 7) * 7919 + i * 104729, inverse: i % 2 === 1, camouflage: Math.floor(i / 2) % 2 === 0 }; }

  // Série de duels : taux de victoire de p1, nuls, durée moyenne, PV restants du vainqueur.
  // options.enchainement : relève aussi les sorts de p1 pour en tirer son meilleur enchaînement.
  // Druide Équilibre ou Restauration : le style de jeu qui gagne le plus contre cet adversaire, sur des duels d'essai
  // (autres graines que la série). L'ours et le félin coûtent cher en mana : rentables contre certains, pas contre d'autres.
  // Choix gardé par personnage et adversaire : les variantes d'équipement (conseils, paliers) gardent le style de la base.
  const STYLES_DRUIDE = ['formes', 'opportun', 'sorts'];
  const stylesChoisis = new Map();
  function choisirStyle(p, adv, graine) {
    if (!estHybride(p) || p.styleDruide) return p;
    const id = (x) => `${x.cle || x.nom}/${x.classe}/${x.spec}/${x.niveau}`;
    const cle = `${id(p)}|${id(adv)}|${adv.styleDruide || ''}|${graine}`;
    if (stylesChoisis.has(cle)) return Object.assign({}, p, { styleDruide: stylesChoisis.get(cle) });
    let meilleur = null, max = -1;
    for (const style of STYLES_DRUIDE) {
      const q = Object.assign({}, p, { styleDruide: style });
      let v = 0;
      for (let i = 0; i < 48; i++) {
        const { g, inverse, camouflage } = tirageSerie((graine || 7) + 1000, i);
        const r = inverse ? duel(adv, q, { graine: g, camouflage }) : duel(q, adv, { graine: g, camouflage });
        if (r.vainqueur === (inverse ? 1 : 0)) v++;
      }
      if (v > max) { max = v; meilleur = q; }
    }
    if (stylesChoisis.size > 5000) stylesChoisis.clear();
    stylesChoisis.set(cle, meilleur.styleDruide);
    return meilleur;
  }
  function avecStyles(p1, p2, graine) { const q2 = choisirStyle(p2, p1, graine); return [choisirStyle(p1, q2, graine), q2]; }

  function serie(p1, p2, n, graine, options) {
    n = n || 100;
    [p1, p2] = avecStyles(p1, p2, graine);
    const releve = options && options.enchainement ? [] : null;
    let v = 0, nuls = 0, duree = 0, pvFin = 0;
    const degats = {};
    let meilleur = null;
    for (let i = 0; i < n; i++) {
      // Le côté de départ alterne : chacun commence une fois sur deux à gauche
      const { g, inverse, camouflage } = tirageSerie(graine, i);
      const o = { graine: g, camouflage, actions: !!releve };
      const r = inverse ? duel(p2, p1, o) : duel(p1, p2, o);
      const moi = inverse ? 1 : 0;
      if (r.vainqueur === moi) { v++; pvFin += r.pv[moi]; } else if (r.vainqueur == null) nuls++;
      if (releve) releve.push({ gagne: r.vainqueur === moi, nul: r.vainqueur == null, pvAdv: r.pv[1 - moi], ouverture: r.ouvertures[moi], seq: sequence(r.actions.filter((a) => a.camp === moi)) });
      duree += r.duree;
      for (const [nom, x] of Object.entries(r.bilans[moi].degats)) degats[nom] = (degats[nom] || 0) + x.total / n;
      if (!meilleur) meilleur = { graine: g, inverse };
    }
    const r = { n, taux: v / n, tauxNul: nuls / n, duree: duree / n, pvVainqueur: v ? pvFin / v : 0, degats, styles: [p1.styleDruide || null, p2.styleDruide || null] };
    if (releve) {
      r.enchainement = enchainement(releve);
      // Druide : un enchaînement depuis le camouflage, un autre à découvert
      if (releve.some((d) => d.ouverture)) {
        r.ouvertures = ['camouflage', 'combat'].map((k) => {
          const ds = releve.filter((d) => d.ouverture === k);
          return ds.length ? Object.assign({ ouverture: k, taux: ds.filter((d) => d.gagne).length / ds.length }, enchainement(ds)) : null;
        }).filter(Boolean);
      }
    }
    return r;
  }

  // Sorts lancés, les répétitions consécutives regroupées (Griffe, Griffe → Griffe ×2)
  function sequence(actions) {
    const seq = [];
    for (const a of actions) {
      const d = seq[seq.length - 1];
      if (d && d.nom === a.nom) d.fois++;
      else seq.push({ nom: a.nom, icone: a.icone, genre: a.genre, fois: 1, t: a.t });
    }
    return seq;
  }
  // Meilleur enchaînement d'ouverture : étape par étape, le sort qui suit le plus souvent dans vos
  // victoires (ou, sans victoire, dans le tiers de vos duels où l'adversaire finit le plus bas).
  const LONGUEUR_ENCHAINEMENT = 8;
  function enchainement(duels) {
    const victoires = duels.filter((d) => d.gagne);
    const base = victoires.length ? 'victoire' : 'serre';
    const groupe = victoires.length ? victoires
      : duels.slice().sort((a, b) => a.pvAdv - b.pvAdv).slice(0, Math.max(1, Math.ceil(duels.length / 3)));
    let suivis = groupe;
    const etapes = [];
    for (let k = 0; k < LONGUEUR_ENCHAINEMENT; k++) {
      const parNom = new Map();
      for (const d of suivis) if (d.seq[k]) {
        if (!parNom.has(d.seq[k].nom)) parNom.set(d.seq[k].nom, []);
        parNom.get(d.seq[k].nom).push(d);
      }
      if (!parNom.size) break;
      // Le plus suivi ; à égalité, celui qui vient le plus tôt
      const tMoyen = (ds) => ds.reduce((s, d) => s + d.seq[k].t, 0) / ds.length;
      const [nom, ds] = [...parNom].sort((a, b) => b[1].length - a[1].length || tMoyen(a[1]) - tMoyen(b[1]))[0];
      // Au-delà de trois étapes, on s'arrête quand l'enchaînement ne représente plus 30 % du groupe
      if (k >= 3 && ds.length < Math.max(2, Math.ceil(groupe.length * 0.3))) break;
      const fois = ds.map((d) => d.seq[k].fois).sort((a, b) => a - b)[Math.floor(ds.length / 2)];
      etapes.push({ nom, icone: ds[0].seq[k].icone, forme: ds[0].seq[k].genre === 'forme', fois, t: Math.round(tMoyen(ds) * 10) / 10 });
      suivis = ds;
    }
    // Tous les duels (gagnés ou non) qui commencent ainsi : leur taux de victoire
    const ouvrent = duels.filter((d) => etapes.every((e, k) => d.seq[k] && d.seq[k].nom === e.nom));
    return {
      base, etapes, appui: suivis.length, groupe: groupe.length, n: duels.length,
      ouvrent: ouvrent.length, tauxOuverture: ouvrent.length ? ouvrent.filter((d) => d.gagne).length / ouvrent.length : 0,
    };
  }

  // Les duels d'une série (mêmes graines que serie) regroupés par issue pour p1, la plus fréquente d'abord.
  // Chaque issue garde son duel le plus typique : durée et PV du vainqueur les plus proches de la médiane.
  function scenarios(p1, p2, n, graine) {
    n = n || 30;
    [p1, p2] = avecStyles(p1, p2, graine);
    const groupes = new Map();
    for (let i = 0; i < n; i++) {
      const { g, inverse, camouflage } = tirageSerie(graine, i);
      const r = inverse ? duel(p2, p1, { graine: g, camouflage }) : duel(p1, p2, { graine: g, camouflage });
      const moi = inverse ? 1 : 0;
      const issue = r.vainqueur == null ? 'nul' : r.vainqueur === moi ? 'victoire' : 'defaite';
      if (!groupes.has(issue)) groupes.set(issue, []);
      groupes.get(issue).push({ graine: g, inverse, camouflage, duree: r.duree, pvMoi: r.pv[moi], pvAdv: r.pv[1 - moi], pvVainqueur: r.vainqueur == null ? 0 : r.pv[r.vainqueur] });
    }
    const mediane = (xs) => { const t = xs.slice().sort((a, b) => a - b); return t[Math.floor(t.length / 2)]; };
    return [...groupes].map(([issue, ds]) => {
      const md = mediane(ds.map((d) => d.duree)), mp = mediane(ds.map((d) => d.pvVainqueur));
      const ecart = (d) => Math.abs(d.duree - md) / 10 + Math.abs(d.pvVainqueur - mp);
      const representant = ds.reduce((m, d) => (ecart(d) < ecart(m) ? d : m));
      return { issue, n: ds.length, part: ds.length / n, dureeMediane: md, representant };
    }).sort((a, b) => b.n - a.n || (a.issue < b.issue ? -1 : 1));
  }
  // Rejoue le représentant d'un scénario avec la cinématique ; moi : côté de p1 dans ce duel
  function rejouer(p1, p2, sc, graine) {
    if (graine != null) [p1, p2] = avecStyles(p1, p2, graine);
    const d = sc.representant;
    const o = { graine: d.graine, camouflage: d.camouflage, journal: true };
    const r = d.inverse ? duel(p2, p1, o) : duel(p1, p2, o);
    r.moi = d.inverse ? 1 : 0;
    return r;
  }

  // Un duel raconté : on rejoue des graines jusqu'à tomber sur l'issue la plus fréquente
  function duelRaconte(p1, p2, issue, graine) {
    let dernier = null;
    for (let i = 0; i < 40; i++) {
      const r = duel(p1, p2, { graine: (graine || 3) * 31 + i * 977, journal: true });
      dernier = r;
      if (issue == null || r.vainqueur === issue) return r;
    }
    return dernier;
  }

  // Adversaires types du niveau
  function adversairesTypes(niveau) {
    return SPECS_TYPES.map((x) => profilType(x.classe, x.spec, niveau, x.nom, x.mods));
  }
  // Variante d'un profil (conseils) : stats multipliées
  function variante(p, mods) {
    const q = JSON.parse(JSON.stringify(p));
    for (const [k, f] of Object.entries(mods)) {
      if (k === 'arme') { q.stats.arme.min *= f; q.stats.arme.max *= f; if (q.stats.distance) { q.stats.distance.min *= f; q.stats.distance.max *= f; } }
      else if (typeof q.stats[k] === 'number') q.stats[k] = k === 'critique' || k === 'esquive' ? q.stats[k] + f : q.stats[k] * f;
    }
    return q;
  }

  const Arene = { CLASSES, TYPES, SPECS_TYPES, KITS, STYLES_DRUIDE, coutForme, profilType, adversairesTypes, duel, serie, scenarios, rejouer, duelRaconte, variante, creerAlea, ech, connait, creerCombattant, sansAccent, DUREE_MAX };
  racine.Arene = Arene;
  if (typeof module !== 'undefined' && module.exports) module.exports = Arene;
})(typeof window !== 'undefined' ? window : globalThis);
