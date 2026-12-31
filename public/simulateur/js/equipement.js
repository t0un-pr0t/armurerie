/*
 * Équipement : ce que vaut chaque objet porté, et le personnage rééquipé selon trois paliers.
 *   - porté        : la fiche Blizzard telle quelle ;
 *   - pré-BiS      : le meilleur obtenable avant les donjons (bleus de quête, d'artisanat, de l'hôtel des ventes) ;
 *   - BiS          : le meilleur en donjon, la suite épique des donjons de son niveau.
 * La fiche ne donne pas le niveau d'objet : on l'estime par le « budget » de stats de l'objet
 * (règle de conception de WoW classique : somme des stats pondérées en norme 1,5, selon la qualité
 * et l'emplacement). Le personnage rééquipé garde sa fiche (race, talents, enchantements) et reçoit
 * seulement la différence de stats entre l'équipement porté et celui du palier.
 * Fonctionne dans Node (tests) et dans le navigateur (window.Equipement).
 */
(function (racine) {
  'use strict';

  // Coût d'un point de chaque stat, en points de caractéristique
  const POIDS = {
    STRENGTH: 1, AGILITY: 1, STAMINA: 1, INTELLECT: 1, SPIRIT: 1,
    ATTACK_POWER: 0.5, RANGED_ATTACK_POWER: 0.4,
    SPELL_POWER: 0.86, SPELL_DAMAGE_DONE: 0.86, SPELL_HEALING_DONE: 0.45,
    HIT_RATING: 1, CRIT_RATING: 1, SPELL_HIT_RATING: 1, SPELL_CRIT_RATING: 1,
    DODGE_RATING: 1, PARRY_RATING: 1, BLOCK_RATING: 1, DEFENSE_SKILL_RATING: 1,
    BLOCK_VALUE: 0.15, EXTRA_ARMOR: 0.07, HEALTH_REGEN: 1, MANA_REGENERATION: 2.5, SPELL_PENETRATION: 0.8,
    FIRE_RESISTANCE: 1, FROST_RESISTANCE: 1, SHADOW_RESISTANCE: 1, NATURE_RESISTANCE: 1, ARCANE_RESISTANCE: 1,
  };
  // Part du budget d'un objet selon son emplacement (1 = tête, torse, jambes, arme à deux mains)
  const EMPLACEMENTS = {
    HEAD: 1, CHEST: 1, ROBE: 1, LEGS: 1, TWOHWEAPON: 1,
    SHOULDER: 0.77, HAND: 0.77, WAIST: 0.77, FEET: 0.77, TRINKET: 0.7,
    WRIST: 0.56, NECK: 0.56, CLOAK: 0.56, FINGER: 0.56, HOLDABLE: 0.56, SHIELD: 0.56,
    WEAPON: 0.42, WEAPONMAINHAND: 0.42, WEAPONOFFHAND: 0.42,
    RANGED: 0.32, RANGEDRIGHT: 0.32, THROWN: 0.32, RELIC: 0.3,
  };
  // Valeur d'un emplacement complet selon la qualité et le niveau d'objet, et l'inverse
  const QUALITES = {
    POOR: { v: (i) => (i - 8) / 3, i: (v) => 3 * v + 8, armure: 0.8 },
    COMMON: { v: (i) => (i - 6) / 2.5, i: (v) => 2.5 * v + 6, armure: 0.9 },
    UNCOMMON: { v: (i) => (i - 4) / 2, i: (v) => 2 * v + 4, armure: 1 },
    RARE: { v: (i) => (i - 1.84) / 1.6, i: (v) => 1.6 * v + 1.84, armure: 1.1 },
    EPIC: { v: (i) => (i - 1.3) / 1.3, i: (v) => 1.3 * v + 1.3, armure: 1.25 },
    LEGENDARY: { v: (i) => (i - 1.3) / 1.2, i: (v) => 1.2 * v + 1.3, armure: 1.35 },
  };
  const qualite = (q) => QUALITES[q] || QUALITES.COMMON;
  const NOMS_QUALITE = { POOR: 'médiocre', COMMON: 'commun', UNCOMMON: 'inhabituel', RARE: 'rare', EPIC: 'épique', LEGENDARY: 'légendaire' };

  // Paliers d'équipement : qualité et niveau d'objet en fonction du niveau du personnage
  const PALIERS = [
    { id: 'porte', nom: 'Porté', court: 'porté' },
    {
      id: 'horsDonjon', nom: 'Pré-BiS', court: 'pré-BiS', qualite: 'RARE', ilvl: (n) => n,
      texte: 'objets rares (bleus) de niveau d\'objet égal à votre niveau : récompenses de quête, artisanat, hôtel des ventes',
    },
    {
      id: 'donjon', nom: 'BiS', court: 'BiS', qualite: 'EPIC', ilvl: (n) => n + 5,
      texte: 'suite épique (violette) de niveau d\'objet égal à votre niveau + 5 : les meilleurs butins des donjons de votre niveau',
    },
  ];

  // Emplacements d'un équipement complet (en plus des armes, reprises de l'équipement porté)
  const ARMURE = [
    ['head', 'HEAD', 'Tête'], ['neck', 'NECK', 'Cou'], ['shoulder', 'SHOULDER', 'Épaules'], ['back', 'CLOAK', 'Dos'],
    ['chest', 'CHEST', 'Torse'], ['wrist', 'WRIST', 'Poignets'], ['hand', 'HAND', 'Mains'], ['waist', 'WAIST', 'Taille'],
    ['leg', 'LEGS', 'Jambes'], ['foot', 'FEET', 'Pieds'], ['leftFinger', 'FINGER', 'Doigt'], ['rightFinger', 'FINGER', 'Doigt'],
  ];
  // Bijoux et reliques (idoles, librams, totems) restent ceux du personnage : leurs effets ne sont pas simulés
  const GARDES = ['TRINKET', 'RELIC'];
  // Outil de métier tenu en main (canne à pêche) : marqué par combattant.js ; le sous-type rattrape les objets lus
  // avant ce marquage. Jamais proposé à la place d'une arme (sac.js, evaluer).
  const estOutil = (o) => !!o && (!!o.outil || /^(canne à pêche|fishing pole)$/i.test(o.sousType || ''));
  const ARMES = ['TWOHWEAPON', 'WEAPON', 'WEAPONMAINHAND', 'WEAPONOFFHAND', 'SHIELD', 'HOLDABLE', 'RANGED', 'RANGEDRIGHT', 'THROWN', 'RELIC'];
  // Armes par défaut quand le personnage n'en porte pas
  const ARMES_DEFAUT = {
    guerrier: [['weapon', 'TWOHWEAPON', 'Arme'], ['ranged', 'THROWN', 'Distance']],
    paladin: [['weapon', 'TWOHWEAPON', 'Arme']],
    chaman: [['weapon', 'TWOHWEAPON', 'Arme']],
    druide: [['weapon', 'TWOHWEAPON', 'Arme']],
    chasseur: [['weapon', 'TWOHWEAPON', 'Arme'], ['ranged', 'RANGED', 'Distance']],
    voleur: [['weapon', 'WEAPON', 'Arme'], ['offHand', 'WEAPONOFFHAND', 'Main gauche'], ['ranged', 'THROWN', 'Distance']],
    pretre: [['weapon', 'TWOHWEAPON', 'Arme'], ['ranged', 'RANGEDRIGHT', 'Baguette']],
    mage: [['weapon', 'TWOHWEAPON', 'Arme'], ['ranged', 'RANGEDRIGHT', 'Baguette']],
    demoniste: [['weapon', 'TWOHWEAPON', 'Arme'], ['ranged', 'RANGEDRIGHT', 'Baguette']],
  };

  // Répartition du budget des objets d'un palier (en points de caractéristique), par classe et spécialisation
  const REPARTITION = {
    guerrier: { defaut: { force: 0.45, endurance: 0.3, agilite: 0.2, pa: 0.05 }, protection: { endurance: 0.45, force: 0.3, agilite: 0.25 } },
    paladin: {
      defaut: { force: 0.45, endurance: 0.3, agilite: 0.1, intelligence: 0.15 },
      sacre: { intelligence: 0.4, endurance: 0.2, esprit: 0.1, ps: 0.3 },
      protection: { endurance: 0.45, force: 0.25, intelligence: 0.15, agilite: 0.15 },
    },
    chasseur: { defaut: { agilite: 0.5, endurance: 0.25, intelligence: 0.15, pa: 0.1 } },
    voleur: { defaut: { agilite: 0.5, endurance: 0.25, force: 0.15, pa: 0.1 } },
    pretre: { defaut: { intelligence: 0.35, endurance: 0.2, esprit: 0.2, ps: 0.25 }, ombre: { intelligence: 0.3, endurance: 0.3, esprit: 0.1, ps: 0.3 } },
    chaman: {
      defaut: { force: 0.35, agilite: 0.2, endurance: 0.25, intelligence: 0.2 },
      elementaire: { intelligence: 0.35, endurance: 0.25, esprit: 0.05, ps: 0.35 },
      restauration: { intelligence: 0.4, endurance: 0.2, esprit: 0.1, ps: 0.3 },
    },
    mage: { defaut: { intelligence: 0.35, endurance: 0.25, esprit: 0.05, ps: 0.35 } },
    demoniste: { defaut: { endurance: 0.35, intelligence: 0.3, ps: 0.35 } },
    druide: {
      defaut: { force: 0.3, agilite: 0.3, endurance: 0.3, intelligence: 0.1 },
      equilibre: { intelligence: 0.35, endurance: 0.25, esprit: 0.1, ps: 0.3 },
      restauration: { intelligence: 0.35, esprit: 0.2, endurance: 0.2, ps: 0.25 },
    },
  };
  const COUT = { force: 1, agilite: 1, endurance: 1, intelligence: 1, esprit: 1, pa: 0.5, ps: 0.86 };
  const STAT_VERS = {
    STRENGTH: 'force', AGILITY: 'agilite', STAMINA: 'endurance', INTELLECT: 'intelligence', SPIRIT: 'esprit',
    ATTACK_POWER: 'pa', SPELL_POWER: 'ps', SPELL_DAMAGE_DONE: 'ps',
    HUMANOID_ATTACK_POWER: 'pa', // « contre les humanoïdes » : tous les adversaires d'un duel ou d'un champ de bataille
  };
  // Puissance d'attaque par point de Force et d'Agilité ; Agilité pour 1 % de critique au niveau 60
  const PA_PAR = {
    guerrier: [2, 0], paladin: [2, 0], chaman: [2, 0], druide: [2, 0], voleur: [1, 1], chasseur: [1, 1],
    pretre: [1, 0], mage: [1, 0], demoniste: [1, 0],
  };
  const AGI_CRIT_60 = { voleur: 29, chasseur: 53 };
  const agiParCrit = (classe, n) => (AGI_CRIT_60[classe] || 20) * (n + 10) / 70;

  // Valeur d'un ensemble de stats en points de caractéristique (norme 1,5)
  function budget(stats) {
    let s = 0;
    for (const [k, v] of Object.entries(stats || {})) if (POIDS[k] && v > 0) s += Math.pow(v * POIDS[k], 1.5);
    return Math.pow(s, 2 / 3);
  }
  // Niveau d'objet estimé d'un objet porté
  function niveauObjet(o, niveauPerso) {
    const mod = EMPLACEMENTS[o.type] || 0;
    const b = budget(o.stats);
    // Arme : le DPS dit mieux son niveau que ses stats
    const parDps = o.arme && FACTEUR_ARME[o.type]
      ? (o.arme.dps / ((QUALITE_ARME[o.qualite] || 0.8) * FACTEUR_ARME[o.type]) - 1.5) / 0.72 : 0;
    if (mod && (b > 0 || parDps > 0)) return Math.max(1, Math.round(Math.max(b > 0 ? qualite(o.qualite).i(b / mod) : 0, parDps)));
    if (o.niveauRequis) return o.niveauRequis + 5;
    return Math.max(1, (niveauPerso || 1) - 5);
  }
  // DPS d'arme d'un palier (approximation de WoW classique selon le niveau d'objet)
  const FACTEUR_ARME = { TWOHWEAPON: 1, WEAPON: 0.88, WEAPONMAINHAND: 0.88, WEAPONOFFHAND: 0.88, RANGED: 0.75, RANGEDRIGHT: 0.75, THROWN: 0.6 };
  const QUALITE_ARME = { UNCOMMON: 0.88, RARE: 1, EPIC: 1.12 };
  const dpsArme = (ilvl, q, type) => (0.72 * ilvl + 1.5) * (QUALITE_ARME[q] || 1) * (FACTEUR_ARME[type] || 0.8);
  const facteurArmure = (ilvl, q) => (ilvl + 20) * qualite(q).armure;

  const palierDe = (id) => PALIERS.find((x) => x.id === id);
  const repartition = (p) => { const r = REPARTITION[p.classe] || REPARTITION.guerrier; return r[p.spec] || r.defaut; };

  // Emplacements à remplir pour le personnage : armure complète + ses armes (ou celles de sa classe)
  function emplacements(p) {
    const objets = (p.equipement || []).filter((o) => EMPLACEMENTS[o.type] && !GARDES.includes(o.type));
    const armes = objets.filter((o) => ARMES.includes(o.type)).map((o) => [o.emplacement, o.type, o.emplacementNom]);
    const pris = new Set(armes.map((a) => a[0]));
    for (const d of ARMES_DEFAUT[p.classe] || ARMES_DEFAUT.guerrier) {
      if (pris.has(d[0])) continue;
      // Pas de main gauche à côté d'une arme à deux mains
      if (d[0] === 'offHand' && armes.some((a) => a[1] === 'TWOHWEAPON')) continue;
      if (d[0] === 'weapon' && armes.some((a) => a[0] === 'weapon')) continue;
      armes.push(d);
    }
    return [...ARMURE, ...armes];
  }

  // Objet par objet : valeur estimée face aux paliers
  function analyser(p) {
    if (!Array.isArray(p.equipement)) return null;
    const n = p.niveau || 1;
    const parEmp = new Map((p.equipement || []).map((o) => [o.emplacement, o]));
    const valeurPalier = (pal) => Math.max(0.1, qualite(pal.qualite).v(pal.ilvl(n)));
    const vh = valeurPalier(palierDe('horsDonjon')), vd = valeurPalier(palierDe('donjon'));
    const lignes = emplacements(p).map(([emp, type, nomEmp]) => {
      const o = parEmp.get(emp);
      const mod = EMPLACEMENTS[(o && EMPLACEMENTS[o.type] ? o.type : type)];
      // Arme : on retient le meilleur de ses stats et de son DPS (ramené au niveau d'objet)
      let valeur = o ? budget(o.stats) / mod : 0;
      if (o && o.arme && FACTEUR_ARME[o.type]) valeur = Math.max(valeur, qualite(o.qualite).v(niveauObjet(o, n)));
      const typeArme = FACTEUR_ARME[(o && o.type) || type] && !(o && o.sousType === 'Baguette') ? (o ? o.type : type) : null;
      return {
        emplacement: emp, emplacementNom: (o && o.emplacementNom) || nomEmp, type: o ? o.type : type, objet: o || null,
        dps: typeArme ? (o && o.arme ? o.arme.dps : 0) : null,
        dpsHorsDonjon: typeArme ? dpsArme(palierDe('horsDonjon').ilvl(n), 'RARE', typeArme) : null,
        dpsDonjon: typeArme ? dpsArme(palierDe('donjon').ilvl(n), 'EPIC', typeArme) : null,
        ilvl: o ? niveauObjet(o, n) : null, valeur,
        horsDonjon: valeur / vh, donjon: valeur / vd,
        manque: Math.max(0, vh - valeur) * mod, manqueDonjon: Math.max(0, vd - valeur) * mod,
      };
    });
    const somme = (f) => lignes.reduce((s, l) => s + f(l), 0);
    const mods = lignes.map((l) => EMPLACEMENTS[l.type] || 0);
    const total = somme((l) => l.valeur * (EMPLACEMENTS[l.type] || 0));
    return {
      lignes,
      horsDonjon: total / (vh * mods.reduce((s, x) => s + x, 0)),
      donjon: total / (vd * mods.reduce((s, x) => s + x, 0)),
    };
  }

  // Stats apportées par l'équipement porté (celles que le simulateur utilise)
  function statsPortees(p) {
    const t = { force: 0, agilite: 0, endurance: 0, intelligence: 0, esprit: 0, pa: 0, ps: 0, armure: 0 };
    for (const o of p.equipement || []) {
      if (GARDES.includes(o.type)) continue;
      for (const [k, v] of Object.entries(o.stats || {})) {
        if (STAT_VERS[k]) t[STAT_VERS[k]] += v;
        else if (k === 'SPELL_HEALING_DONE') t.ps += v * 0.5;
        else if (k === 'EXTRA_ARMOR') t.armure += v;
      }
    }
    return t;
  }

  // Le personnage rééquipé au palier voulu (copie ; « porte » renvoie le profil inchangé)
  function profilPalier(p, id) {
    const pal = palierDe(id);
    if (!pal || !pal.qualite) return p;
    if (!Array.isArray(p.equipement)) return null;
    const n = p.niveau || 1;
    const ilvl = pal.ilvl(n);
    const vSlot = Math.max(0.1, qualite(pal.qualite).v(ilvl));
    const emps = emplacements(p);
    // Budget total du palier, réparti selon la classe. Un objet porte 2 ou 3 stats :
    // en norme 1,5, k stats égales valent k^(1/3) fois le budget en points (2,5 stats → × 1,36)
    const B = emps.reduce((s, [, type]) => s + vSlot * (EMPLACEMENTS[type] || 0), 0);
    const rep = repartition(p);
    const T = B * Math.cbrt(2.5);
    const neuf = { force: 0, agilite: 0, endurance: 0, intelligence: 0, esprit: 0, pa: 0, ps: 0 };
    for (const [k, part] of Object.entries(rep)) neuf[k] = part * T / COUT[k];
    const avant = statsPortees(p);
    const d = {};
    for (const k of Object.keys(neuf)) d[k] = neuf[k] - avant[k];

    const q = JSON.parse(JSON.stringify(p));
    const s = q.stats;
    const r = (x) => Math.round(x);
    s.pv = Math.max(1, r(s.pv + 10 * d.endurance));
    if (s.mana > 0) s.mana = Math.max(0, r(s.mana + 15 * d.intelligence));
    for (const k of ['force', 'agilite', 'endurance', 'intelligence', 'esprit']) s[k] = Math.max(0, r((s[k] || 0) + d[k]));
    const [paF, paA] = PA_PAR[p.classe] || [1, 0];
    const dPa = paF * d.force + paA * d.agilite + d.pa;
    s.pa = Math.max(0, r(s.pa + dPa));
    const dCrit = d.agilite / agiParCrit(p.classe, n);
    s.critique = Math.max(0, Math.round((s.critique + dCrit) * 10) / 10);
    s.esquive = Math.max(0, Math.round((s.esquive + dCrit) * 10) / 10);
    s.puissanceSorts = Math.max(0, r((s.puissanceSorts || 0) + d.ps));

    // Armure : chaque pièce rapportée au niveau d'objet et à la qualité du palier ; bonus d'armure retiré
    let armureObjets = 0, armurePalier = 0;
    const fp = facteurArmure(ilvl, pal.qualite);
    for (const o of p.equipement || []) {
      if (!o.armure || GARDES.includes(o.type)) continue;
      armureObjets += o.armure;
      armurePalier += o.armure * fp / facteurArmure(niveauObjet(o, n), o.qualite);
    }
    s.armure = Math.max(0, r(s.armure + armurePalier - armureObjets - avant.armure + 2 * d.agilite));

    // Armes : DPS du palier à la place du DPS de l'arme portée, plus la nouvelle puissance d'attaque
    const objet = (emp) => (p.equipement || []).find((o) => o.emplacement === emp);
    const main = objet('weapon');
    const typeMain = main ? main.type : ((ARMES_DEFAUT[p.classe] || [])[0] || [])[1] || 'TWOHWEAPON';
    if (s.arme && s.arme.vitesse) {
      const v = s.arme.vitesse;
      const dpsAvant = main && main.arme ? main.arme.dps : Math.max(0, (s.arme.min + s.arme.max) / 2 / v - p.stats.pa / 14);
      const delta = (dpsArme(ilvl, pal.qualite, typeMain) - dpsAvant) * v + dPa / 14 * v;
      s.arme = { min: Math.max(1, r(s.arme.min + delta)), max: Math.max(2, r(s.arme.max + delta)), vitesse: v };
    }
    const dist = objet('ranged');
    if (s.distance && dist && dist.arme && FACTEUR_ARME[dist.type]) {
      const f = dpsArme(ilvl, pal.qualite, dist.type) / Math.max(1, dist.arme.dps);
      s.distance = { min: r(s.distance.min * f), max: r(s.distance.max * f), vitesse: s.distance.vitesse };
    }
    q.cle = `${p.cle}#${id}`;
    q.nom = `${p.nom} (${pal.court})`;
    q.palier = id;
    return q;
  }

  // ------------------------------------------------------------------ listes BiS réelles
  // data/bis/<classe>.json (outils/bis.js) : pour chaque spé, le BiS JcJ par tranche de champ de bataille
  // (ForeverBattlegrounds) et le meilleur objet tous les 5 niveaux (Timesaver), avec les stats Forever des objets ;
  // pour la classe, le catalogue de Timesaver (tous les objets de Forever qu'elle porte, hors listes compris).
  // Pré-BiS : le meilleur objet obtenable sans donjon, raid ni haut rang JcJ, au niveau du personnage.
  // BiS : l'objet conseillé par la liste JcJ de sa tranche, sauf si la réserve de la spé a nettement mieux.
  // Accessible (améliorations proposées sur la page d'accueil) : sans raid, donjons de la tranche compris, réputations
  // Révéré et Exalté seulement si le personnage les a atteintes (accessibleDans). Immédiat : la même chose sans aucune
  // réputation encore à monter, calculé seulement quand les réputations du personnage sont connues.
  const TRANCHES = [19, 29, 39, 49, 59, 60];
  const SLOTS = {
    head: ['head'], neck: ['neck'], shoulder: ['shoulder'], back: ['back'], chest: ['chest'], wrist: ['wrist'], hand: ['hand'],
    waist: ['waist'], leg: ['leg'], foot: ['foot'], finger: ['leftFinger', 'rightFinger'], trinket: ['leftTrinket', 'rightTrinket'],
    weapon: ['weapon'], offHand: ['offHand'], ranged: ['ranged'],
  };
  const NOMS_SLOTS = {
    head: 'Tête', neck: 'Cou', shoulder: 'Épaules', back: 'Dos', chest: 'Torse', wrist: 'Poignets', hand: 'Mains', waist: 'Taille',
    leg: 'Jambes', foot: 'Pieds', leftFinger: 'Doigt', rightFinger: 'Doigt', leftTrinket: 'Bijou', rightTrinket: 'Bijou',
    weapon: 'Arme', offHand: 'Main gauche', ranged: 'Distance',
  };
  const ORDRE = ['head', 'neck', 'shoulder', 'back', 'chest', 'wrist', 'hand', 'waist', 'leg', 'foot', 'leftFinger', 'rightFinger',
    'leftTrinket', 'rightTrinket', 'weapon', 'offHand', 'ranged'];
  const SOIGNEURS = { pretre: ['sacre', 'discipline'], paladin: ['sacre'], chaman: ['restauration'], druide: ['restauration', 'hybride-jcj'] };
  const estSoigneur = (p) => (SOIGNEURS[p.classe] || []).includes(p.spec);
  // Les autres spés de ces classes savent se soigner (Équilibre, farouche, Élémentaire, Amélioration, Vindicte, Ombre…) :
  // leurs bonus aux soins comptent un peu. Lanceurs de sorts : un tiers de la stat principale en JcE, la moitié en JcJ,
  // où l'on se soigne seul entre deux adversaires. Combattants physiques (farouche, Amélioration, Vindicte) : un dixième
  // et un cinquième, sinon une pièce d'intelligence et d'esprit passerait devant leur agilité.
  const HYBRIDES_SOIN = ['druide', 'chaman', 'paladin', 'pretre'];
  const SOIN_HYBRIDE = { sorts: 1 / 3, physique: 0.1 }, SOIN_HYBRIDE_JCJ = { sorts: 0.5, physique: 0.2 };
  const soinHybride = (p) => !estSoigneur(p) && HYBRIDES_SOIN.includes(p.classe);
  // Part de chaque école de magie dans les dégâts de la spé (bonus « dégâts de feu » etc.)
  const ECOLES = {
    mage: { defaut: { FIRE: 0.5, FROST: 0.5 }, feu: { FIRE: 1 }, givre: { FROST: 1 }, arcanes: { ARCANE: 0.5, FROST: 0.3, FIRE: 0.2 } },
    demoniste: { defaut: { SHADOW: 0.8, FIRE: 0.2 }, destruction: { SHADOW: 0.6, FIRE: 0.4 } },
    pretre: { defaut: { SHADOW: 0.5, HOLY: 0.5 }, ombre: { SHADOW: 1 } },
    chaman: { defaut: { NATURE: 0.7, FIRE: 0.3 } },
    druide: { defaut: { NATURE: 0.5, ARCANE: 0.5 } },
    paladin: { defaut: { HOLY: 1 } },
  };
  const partEcoles = (p) => { const e = ECOLES[p.classe]; return e ? e[p.spec] || e.defaut : {}; };
  const iconeObjet = (nom) => (!nom ? null : /^https?:/.test(nom) ? nom : `https://render.worldofwarcraft.com/forever-eu/icons/56/${nom}.jpg`);
  const niveauDispo = (o) => (o.niveauRequis != null ? o.niveauRequis : Math.max(1, (o.ilvl || 1) - 4));
  // Source d'un objet en HTML, le nom de chaque quête en lien Wowhead : sa page quand on en connaît le numéro (quete,
  // une seule quête dans la source), une recherche sinon. « Quest: Sweet Amber (Westfall) », « Quest: Arugal Must Die,
  // Shadowfang Keep », « Quest reward: X (level 27…) », plusieurs séparées par « · ». Même chose dans public/app.js.
  const QUETE_SOURCE = /^(Quest(?: reward)?: )(.+?)(?=\s\(|,\s|$)/;
  const escHtml = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function sourceHtml(source, quete) {
    const parts = String(source || '').replace(/\s*Classic\s*$/, '').split(' · ');
    const une = parts.filter((x) => QUETE_SOURCE.test(x)).length === 1;
    return parts.map((x) => {
      const m = QUETE_SOURCE.exec(x);
      if (!m) return escHtml(x);
      const url = une && quete != null ? `https://www.wowhead.com/forever/fr/quest=${encodeURIComponent(quete)}`
        : `https://www.wowhead.com/forever/search?q=${encodeURIComponent(m[2])}`;
      return `${escHtml(m[1])}<a class="quete" href="${url}" target="_blank" rel="noopener" title="La quête sur Wowhead">${escHtml(m[2])}</a>${escHtml(x.slice(m[0].length))}`;
    }).join(' · ');
  }
  // Les mots courants des sources, écrites en anglais par les sites (les noms propres restent)
  const MOTS = [[/\bQuest reward: /g, 'Récompense de quête : '], [/\bQuest: /g, 'Quête : '], [/\bCrafted: /g, 'Artisanat : '], [/\bDrop: /g, 'Butin : '],
    [/\bVendor: /g, 'Marchand : '], [/, or the Auction House/g, ' ou hôtel des ventes'], [/\bPvP rank (\d+)/g, 'rang JcJ $1'], [/\bDrops in /g, 'Butin de '],
    [/\bBlacksmithing\b/g, 'Forge'], [/\bLeatherworking\b/g, 'Travail du cuir'], [/\bTailoring\b/g, 'Couture'], [/\bEngineering\b/g, 'Ingénierie'],
    [/, tier 1 token/g, ", contre un jeton d'ensemble T1"], [/\bTrash drop\b/g, 'monstres de la zone'], [/\bWorld drop\b/g, 'Butin rare de tout Azeroth'], [/, rare spawn\)/g, ', monstre rare)'],
    [/, reputation vendor/g, ', intendant de la faction'], [/\bAlchemy\b/g, 'Alchimie'], [/\bEnchanting\b/g, 'Enchantement'], [/\bJewelcrafting\b/g, 'Joaillerie']];
  // (hors des balises : les liens de quête gardent leur adresse)
  const sourceFr = (html) => html.split(/(<[^>]*>)/).map((x, i) => (i % 2 ? x : MOTS.reduce((t, [de, vers]) => t.replace(de, vers), x))).join('');
  // Source donnée pour les deux factions (« Quest: For The Horde! (…) (Horde) · Quest: General Drakkisath's Demise (…)
  // (Alliance) ») : on garde les parties du côté du personnage, sans leur marque de faction
  function sourceDeFaction(source, horde) {
    const parts = String(source).split(' · ');
    const autre = horde ? /\s*\(Alliance\)\s*$/ : /\s*\(Horde\)\s*$/;
    const sienne = horde ? /\s*\(Horde\)\s*$/ : /\s*\(Alliance\)\s*$/;
    const gardees = parts.filter((x) => !autre.test(x));
    if (!gardees.length || gardees.length === parts.length && !parts.some((x) => sienne.test(x))) return source;
    // Même quête sans marque et avec la marque du personnage (« Khan Hratha (Desolace) · … (Alliance) ») : une seule
    return [...new Set(gardees.map((x) => x.replace(sienne, '')))].join(' · ');
  }
  const avantDonjon = (e) => !e.donjon && !e.raid && !(e.rang > 6);
  // Objet JcJ : rang d'honneur, fournisseur JcJ (intendant, marques des champs, officier des villes), réputation d'un
  // champ de bataille, ou quête de la vallée d'Alterac. Écartés du pré-BiS et du BiS pour qui ne joue qu'en JcE (jcj : false).
  const REPS_JCJ = ['warsong-outriders', 'silverwing-sentinels', 'league-of-arathor', 'defilers', 'theramore-expeditionary-force',
    'darkspear-raiders', 'stormpike-guard', 'frostwolf-clan'];
  const estJcj = (c) => c.rang > 0 || (!!c.reputation && REPS_JCJ.includes(slugFaction(c.reputation.faction)))
    || /^PvP |Alterac Valley|^Vendor: (Officer Areyn|Sergeant Ba'sha)\b/.test(c.source || '');
  // Objets proposés en amélioration sur la page d'accueil (palier « accessible ») : ni raid, ni rang JcJ supérieur
  // à 6, ni réputation Révéré ou Exalté que le personnage n'a pas encore (toutes écartées quand ses réputations ne sont
  // pas connues) ; un donjon compte s'il se fait dans la tranche de champ de bataille du personnage, c'est-à-dire si
  // son butin commence au plus tard au dernier niveau de la tranche.
  // Niveaux requis du butin de chaque donjon de Forever : Timesaver (timesaver.gg/tools/wow-forever/dungeon-loot,
  // relevé du 13 novembre 2026). Deadmines, Stockade, Gnomeregan et Hall of Thanes ne comptent que pour l'Alliance,
  // Ragefire Chasm et Ruins of Lordaeron que pour la Horde (trop loin en terre adverse). Un lieu absent de la table
  // (la vallée d'Alterac, un champ de bataille) est écarté.
  const DONJONS = [
    ['Ragefire Chasm', 9, 13, 'horde'], ['Hall of Thanes', 9, 13, 'alliance'], ['Wailing Caverns', 10, 20],
    ['Deadmines', 11, 19, 'alliance'], ['Ruins of Lordaeron', 15, 19, 'horde'], ['Shadowfang Keep', 16, 23],
    ['Blackfathom Deeps', 17, 26], ['Gnomeregan', 20, 31, 'alliance'], ['Razorfen Kraul', 21, 31],
    ['Stockade', 21, 26, 'alliance'], ['Excavation Site', 24, 28], ['Scarlet Monastery', 25, 39],
    ['Razorfen Downs', 28, 40], ['Drowned City', 30, 37], ['Uldaman', 30, 44], ['Maraudon', 35, 49],
    ["Krol'dok", 38, 42], ['Sunken Temple', 38, 52], ["Atal'Hakkar", 38, 52] /* le même temple */, ["Zul'Farrak", 40, 45],
    ['Blackmaw Hold', 45, 57], ['Alcaz Prison', 47, 50], ['Blackrock Depths', 47, 55], ['Blackrock Spire', 50, 60],
    ['Dire Maul', 50, 59], ['Scholomance', 52, 58], ['Stratholme', 52, 60], ["Shaper's Terrace", 55, 59],
  ].map(([nom, min, max, faction]) => ({ nom, min, max, faction: faction || null }));
  // Rangée avec les donjons par les listes, la cité de Dalaran est une zone ouverte (quêtes, élites, marchands)
  const ZONES_OUVERTES = ['City of Dalaran'];
  const REPUTATION_DIFFICILE = /\b(?:Revered|Exalted)\b/;
  const donjonDe = (source) => DONJONS.find((dj) => source.includes(dj.nom)) || null;

  // Réputations. Les sources des listes la disent en tête : « League of Arathor Revered, vendor in Refuge Pointe… »
  // (nom anglais de la faction, rang requis). L'armurerie donne pour chaque faction rencontrée son id (slug anglais,
  // « the-league-of-arathor »), son rang (HATED … EXALTED) et les points gagnés dans ce rang (`valeur` sur `max`).
  const RANGS_REP = ['HATED', 'HOSTILE', 'UNFRIENDLY', 'NEUTRAL', 'FRIENDLY', 'HONORED', 'REVERED', 'EXALTED'];
  const TAILLES_REP = [36000, 3000, 3000, 3000, 6000, 12000, 21000, 1000];
  const NOMS_REP = ['Détesté', 'Hostile', 'Inamical', 'Neutre', 'Amical', 'Honoré', 'Révéré', 'Exalté'];
  const RANG_ANGLAIS = { Friendly: 'FRIENDLY', Honored: 'HONORED', Revered: 'REVERED', Exalted: 'EXALTED' };
  const reputationDe = (source) => {
    const m = /^(.+?) (Friendly|Honored|Revered|Exalted)(?:,|$)/.exec(source || '');
    return m ? { faction: m[1], rang: RANG_ANGLAIS[m[2]] } : null;
  };
  // « The Defilers », « the-defilers » et « defilers » se valent
  const slugFaction = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').replace(/^the-/, '');
  // Points cumulés d'une réputation de la fiche ({ rang, valeur }) depuis Détesté 0 : Neutre 0 vaut 42 000, Amical 0
  // 45 000. Deux lectures se comparent ainsi d'un rang à l'autre. null pour un rang inconnu.
  function positionRep(f) {
    const i = f ? RANGS_REP.indexOf(f.rang) : -1;
    if (i < 0) return null;
    return TAILLES_REP.slice(0, i).reduce((s, x) => s + x, 0) + Math.max(0, f.valeur || 0);
  }
  // Où en est le personnage d'une réputation requise `req` ({ faction, rang }), d'après les réputations de sa fiche ;
  // null quand on ne les connaît pas (simulateur, fiche lue avant leur ajout). Faction absente de la fiche : pas encore
  // rencontrée, Neutre 0/3 000. `manque` : reste du rang en cours, puis rangs intermédiaires entiers ; `slug` : la
  // faction au format de FACTIONS_CHAMPS, pour retrouver son champ de bataille.
  function etatReputation(reputations, req) {
    if (!req || !Array.isArray(reputations)) return null;
    const cle = slugFaction(req.faction);
    const f = reputations.find((x) => slugFaction(x.id) === cle) || null;
    const ia = f ? RANGS_REP.indexOf(f.rang) : RANGS_REP.indexOf('NEUTRAL');
    const ir = RANGS_REP.indexOf(req.rang);
    if (ia < 0 || ir < 0) return null;
    const valeur = f ? Math.max(0, f.valeur || 0) : 0;
    const max = f && f.max > 0 ? f.max : TAILLES_REP[ia];
    const atteinte = ia >= ir;
    let manque = 0;
    if (!atteinte) {
      manque = Math.max(0, max - valeur);
      for (let i = ia + 1; i < ir; i++) manque += TAILLES_REP[i];
    }
    return { faction: f ? f.nom || req.faction : req.faction, slug: cle, requis: req.rang, requisNom: NOMS_REP[ir],
      actuel: RANGS_REP[ia], actuelNom: (f && f.standing) || NOMS_REP[ia], valeur, max, manque, atteinte, connue: !!f };
  }
  const DIFFICILES = ['REVERED', 'EXALTED'];

  // Révéré et Exalté : seulement quand la fiche dit le rang atteint ; Amical et Honoré restent permis (sans
  // réputations connues, comme avant leur lecture). Une source où le rang n'a pas été lu mais qui dit Revered ou
  // Exalted est écartée.
  const accessibleDans = (tranche, horde, reputations) => (e) => {
    const src = e.source || '';
    if (e.raid || e.rang > 6) return false;
    const rep = e.reputation || null;
    if (rep ? DIFFICILES.includes(rep.rang) && !(etatReputation(reputations, rep) || {}).atteinte : REPUTATION_DIFFICILE.test(src)) return false;
    if (!e.donjon || ZONES_OUVERTES.some((z) => src.includes(z))) return true;
    const dj = donjonDe(src);
    return !!dj && dj.min <= tranche && (!dj.faction || dj.faction === (horde ? 'horde' : 'alliance'));
  };

  // Ce que vaut chaque caractéristique pour la spé, en points de sa caractéristique principale (1). Sert à choisir et à
  // comparer les objets : améliorations proposées sur la page d'accueil, pré-BiS et BiS. À ne pas confondre avec
  // REPARTITION, qui dit comment le budget d'un objet type se partage (les paliers du simulateur). Les listes sont
  // celles des champs de bataille : l'endurance compte pour tous, sans passer devant les caractéristiques de la spé.
  // « soins » (soigneurs seulement) : le bonus aux soins ; « ps » : les dégâts des sorts, que les objets de soigneur
  // donnent aussi (« soins +20 et dégâts +7 ») et qui comptent peu pour un soigneur. Les spés absentes prennent
  // « defaut ».
  const POIDS_SPES = {
    guerrier: {
      defaut: { force: 1, agilite: 0.6, endurance: 0.5 }, // armes, fureur
      protection: { endurance: 1, agilite: 0.7, force: 0.55 },
    },
    paladin: {
      defaut: { force: 1, agilite: 0.55, endurance: 0.5, intelligence: 0.35, ps: 0.2 }, // vindicte
      sacre: { intelligence: 1, soins: 0.9, endurance: 0.45, esprit: 0.25, ps: 0.15 },
      protection: { endurance: 1, force: 0.55, agilite: 0.55, intelligence: 0.4, ps: 0.35 },
    },
    chasseur: { defaut: { agilite: 1, endurance: 0.5, intelligence: 0.35 } },
    voleur: { defaut: { agilite: 1, force: 0.5, endurance: 0.5 } },
    pretre: {
      defaut: { intelligence: 1, soins: 0.85, esprit: 0.8, endurance: 0.45, ps: 0.25 }, // discipline, sacré
      ombre: { ps: 1, intelligence: 0.75, endurance: 0.75, esprit: 0.4 },
    },
    chaman: {
      defaut: { force: 1, agilite: 0.6, endurance: 0.5, intelligence: 0.35 }, // amélioration
      elementaire: { ps: 1, intelligence: 0.85, endurance: 0.55, esprit: 0.15 },
      restauration: { intelligence: 1, soins: 0.9, endurance: 0.45, esprit: 0.35, ps: 0.2 },
    },
    mage: { defaut: { ps: 1, intelligence: 0.9, endurance: 0.6, esprit: 0.2 } },
    demoniste: { defaut: { ps: 1, endurance: 0.85, intelligence: 0.7, esprit: 0.15 } },
    druide: {
      defaut: { agilite: 1, force: 0.9, endurance: 0.5, intelligence: 0.15 }, // farouche (félin)
      'farouche-tank': { endurance: 1, agilite: 0.8, force: 0.55 },
      equilibre: { ps: 1, intelligence: 0.85, endurance: 0.5, esprit: 0.35 },
      restauration: { intelligence: 1, esprit: 0.9, soins: 0.85, endurance: 0.4, ps: 0.15 },
      // Hybride JcJ (SPES_HYBRIDES) : soigneur avant tout, plus endurant que le restauration en champ de bataille,
      // un peu de dégâts des sorts pour ses 18 points d'équilibre, de l'esprit pour Renvoi (régénération en incantant)
      'hybride-jcj': { intelligence: 1, soins: 0.75, endurance: 0.6, esprit: 0.45, ps: 0.35 },
    },
  };
  // Poids de chaque stat pour la spé (1 = sa stat principale)
  function poids(p) {
    const t = POIDS_SPES[p.classe] || POIDS_SPES.guerrier;
    const rep = t[p.spec] || t.defaut;
    const max = Math.max(...Object.values(rep));
    const w = {};
    for (const [k, v] of Object.entries(rep)) w[k] = v / max;
    w.physique = Math.max(w.force || 0, w.agilite || 0, w.pa || 0);
    // Pour un combattant physique, 2 PA coûtent un point de caractéristique (COUT.pa) et valent presque autant :
    // sans ce plancher, une pièce « +18 puissance d'attaque » compterait pour rien chez le druide farouche ou le paladin
    if (w.physique >= 0.5) w.pa = Math.max(w.pa || 0, 0.9 * w.physique);
    w.soins = estSoigneur(p) ? (w.soins || w.ps || 0.8) : soinHybride(p) ? SOIN_HYBRIDE[w.physique >= 0.5 ? 'physique' : 'sorts'] : 0;
    w.tank = p.spec === 'protection' || p.spec === 'farouche-tank' ? 1 : 0;
    // La régénération de mana compte autant que l'intelligence pour la spé : pleinement pour un lanceur de sorts, peu
    // pour un druide farouche (sinon une pièce « mana toutes les 5 s » de soigneur passerait devant son cuir)
    w.mana = Math.min(1, 1.5 * (w.intelligence || 0));
    // Lanceur de sorts : le « coup critique » d'un objet qui porte à la fois des stats physiques et de lanceur est le sien
    w.lanceur = Math.max(w.ps || 0, w.soins) >= 0.5 && w.physique < 0.5;
    return w;
  }
  // Poids des stats pour l'équipement conseillé sur le verso JcJ de la carte : la survie avant tout, puisqu'en champ de
  // bataille on encaisse les coups de plusieurs joueurs sans tank devant. L'endurance devient la stat principale (1),
  // les caractéristiques de la spé passent aux trois quarts, l'esprit en perd encore la moitié (on ne régénère guère
  // entre deux combats) et l'armure compte deux fois et demie plus (0,025 par point : 100 points d'armure retirent
  // environ 2 % des dégâts physiques vers le niveau 50, ce que donnent deux ou trois points d'endurance). POIDS_SPES et
  // poids() ne changent pas : le reste de l'armurerie garde ses poids.
  function poidsJcj(p) {
    const w = { ...poids(p) };
    for (const k of ['force', 'agilite', 'intelligence', 'esprit', 'pa', 'ps', 'soins', 'physique', 'mana']) if (w[k]) w[k] *= 0.75;
    if (w.esprit) w.esprit *= 0.5;
    w.endurance = 1;
    w.armure = w.tank ? 0.05 : 0.025;
    if (soinHybride(p)) w.soins = SOIN_HYBRIDE_JCJ[w.physique >= 0.5 ? 'physique' : 'sorts'];
    return w;
  }
  // Les poids de chaque onglet de la page BiS (p.objectif de choixBis). « contre » : la famille des adversaires, pour les
  // bonus « contre les humanoïdes » et « contre les draconiens » (statsObjet).
  //   jcj    : ceux du champ de bataille (poidsJcj) ;
  //   jce, raid : ceux de la spé, sans les bonus contre les humanoïdes ;
  //   onyxia : ceux de la spé, bonus contre les draconiens compris, et la résistance au feu : le feu fait plus de la
  //            moitié des dégâts qu'elle inflige (journaux de Timesaver, 10 décembre 2026). Blizzard conseille d'en
  //            porter sans donner de chiffre : ici un point vaut un point de la stat principale, ce qui donne 50 à 100
  //            de résistance pour 3 à 10 % de statistiques en moins. p.feu === 'max' : le double, 150 à 225 pour 15 à 35 %.
  const OBJECTIFS = ['jcj', 'raid', 'jce', 'onyxia'];
  function poidsObjectif(p) {
    if (p.objectif === 'jcj') return poidsJcj(p);
    const w = poids(p);
    if (!OBJECTIFS.includes(p.objectif)) return w;
    if (p.objectif !== 'onyxia') return { ...w, contre: null };
    return { ...w, contre: 'draconiens', feu: p.feu === 'max' ? 2 : 1 };
  }
  // Ce qu'il faut privilégier pour la spé (poids de la spé, ou du JcJ), du plus utile au moins utile, sans ce qui ne
  // compte presque pas : { stats, bonus }. stats : les caractéristiques (force, agilité, endurance, intelligence,
  // esprit) ; bonus : ce que donnent les objets en plus, « +20 aux dégâts et aux soins des sorts » (compte pour les
  // dégâts comme pour les soins), « +40 aux soins » seuls, puissance d'attaque. Chaque entrée : { cle, nom, poids }.
  const NOMS_STATS = { force: 'Force', agilite: 'Agilité', endurance: 'Endurance', intelligence: 'Intelligence', esprit: 'Esprit' };
  function priorites(p, jcj = false) {
    const w = jcj ? poidsJcj(p) : poidsObjectif(p);
    const tri = (l) => l.filter((x) => x.poids >= 0.1).map((x) => ({ ...x, poids: Math.round(x.poids * 100) / 100 }))
      .sort((a, b) => b.poids - a.poids);
    return {
      stats: tri(Object.keys(NOMS_STATS).map((k) => ({ cle: k, nom: NOMS_STATS[k], poids: w[k] || 0 }))),
      bonus: tri([
        { cle: 'sorts', nom: 'Dégâts et soins des sorts', poids: Math.max(w.ps || 0, w.soins || 0) },
        { cle: 'soins', nom: 'Soins seuls', poids: w.soins || 0 },
        { cle: 'pa', nom: "Puissance d'attaque", poids: w.pa || 0 },
        { cle: 'feu', nom: 'Résistance au feu', poids: w.feu || 0 },
      ]),
    };
  }
  // Stats d'un objet en grandeurs du simulateur (endurance, pa, ps, régénération…). « sp » : un bonus « dégâts et
  // soins » (SPELL_POWER), compté dans ps pour les dégâts et repris ici pour les soins d'un soigneur.
  // w.contre : la famille des adversaires (humanoïdes sans précision, voir poidsObjectif).
  function statsObjet(o, p, w) {
    const contre = w && w.contre !== undefined ? w.contre : 'humanoides';
    const t = { force: 0, agilite: 0, endurance: 0, intelligence: 0, esprit: 0, pa: 0, ps: 0, soins: 0, sp: 0, armure: 0, mp5: 0, defense: 0, feu: 0 };
    const ecoles = partEcoles(p);
    for (const [k, v] of Object.entries(o.stats || {})) {
      if (k === 'HUMANOID_ATTACK_POWER') { if (contre === 'humanoides') t.pa += v; }
      else if (k === 'DRAGONKIN_ATTACK_POWER') { if (contre === 'draconiens') t.pa += v; }
      else if (k === 'DRAGONKIN_SPELL_DAMAGE') { if (contre === 'draconiens') t.ps += v; }
      else if (k === 'FIRE_RESISTANCE') t.feu += v;
      else if (STAT_VERS[k]) { t[STAT_VERS[k]] += v; if (k === 'SPELL_POWER') t.sp += v; }
      else if (k === 'SPELL_HEALING_DONE') t.soins += v;
      else if (k === 'EXTRA_ARMOR') t.armure += v;
      else if (k === 'RANGED_ATTACK_POWER') { if (p.classe === 'chasseur') t.pa += v; }
      else if (k === 'MANA_REGENERATION') t.mp5 += v;
      else if (k === 'DEFENSE_SKILL_RATING' || k === 'BLOCK_VALUE') t.defense += v;
      else if (/_SPELL_DAMAGE$/.test(k)) t.ps += v * (ecoles[k.replace('_SPELL_DAMAGE', '')] || 0);
    }
    return t;
  }
  // Les objets Forever disent « coup critique » sans distinguer physique et sorts : on tranche selon les
  // caractéristiques de l'objet (Robe de l'archimage : sorts ; Blackhand's Breadth, sans stat de lanceur :
  // physique), et selon la spé seulement quand l'objet porte les deux
  const LANCEUR = /^(INTELLECT|SPIRIT|SPELL_|MANA_REGENERATION$)|_SPELL_DAMAGE$/;
  // (« chances de toucher » de même : les Black Court Bindings, endurance et dégâts de feu, sont pour les sorts)
  const PHYSIQUE = /^(STRENGTH|AGILITY|ATTACK_POWER|RANGED_ATTACK_POWER|HUMANOID_ATTACK_POWER|DRAGONKIN_ATTACK_POWER)$/;
  const critiques = (o, w) => {
    const x = { ...(o.pct || {}) };
    if (!x.crit && !x.toucher) return x;
    const cles = Object.keys(o.stats || {});
    const sorts = cles.some((k) => LANCEUR.test(k)), physique = cles.some((k) => PHYSIQUE.test(k));
    if (sorts && (!physique || w.lanceur)) {
      x.critSort = (x.critSort || 0) + (x.crit || 0); x.crit = 0;
      x.touchSort = (x.touchSort || 0) + (x.toucher || 0); x.toucher = 0;
    }
    return x;
  };
  // Valeur d'un objet pour la spé, en points de caractéristique principale
  function valeurObjet(o, p, w = poids(p)) {
    if (!o) return 0;
    const t = statsObjet(o, p, w);
    const n = p.niveau || 60;
    let v = t.feu * (w.feu || 0);
    for (const k of ['force', 'agilite', 'endurance', 'intelligence', 'esprit', 'pa', 'ps']) v += t[k] * COUT[k] * (w[k] || 0);
    v += (t.soins + t.sp) * 0.45 * w.soins + t.mp5 * 2.5 * w.mana * 0.5 + t.defense * w.tank + ((o.armure || 0) + t.armure) * (w.armure ?? (w.tank ? 0.05 : 0.01));
    const pct = critiques(o, w);
    // 1 % de critique ou de toucher ≈ 12 points de stat principale au niveau 60 (moins à bas niveau)
    const critPhys = 12 * (n + 10) / 70 * w.physique;
    v += (pct.crit || 0) * critPhys + (pct.toucher || 0) * critPhys * 0.6;
    // Critique des sorts : dégâts ou soins ; toucher des sorts : dégâts seulement
    v += ((pct.critSort || 0) * Math.max(w.ps || 0, w.soins) + (pct.touchSort || 0) * 0.6 * (w.ps || 0)) * 12 * (n + 10) / 70;
    v += ((pct.esquive || 0) + (pct.parade || 0) + (pct.blocage || 0) * 0.5) * 12 * w.tank;
    if (o.arme && o.arme.dps && p.classe !== 'druide') {
      const distance = ['RANGED', 'RANGEDRIGHT', 'THROWN'].includes(o.type) && o.sousType !== 'Baguette';
      // 1 point de DPS d'arme vaut 14 de puissance d'attaque, soit 7 points de caractéristique
      const part = p.classe === 'chasseur' ? (distance ? 1 : 0.25) : distance ? 0.3 : w.physique;
      v += o.arme.dps * 7 * part;
    }
    return v;
  }

  // Emplacements des listes où va un objet du catalogue, selon son type (une arme à une main aussi en main gauche)
  const SLOTS_TYPE = {
    HEAD: ['head'], NECK: ['neck'], SHOULDER: ['shoulder'], CLOAK: ['back'], CHEST: ['chest'], ROBE: ['chest'], WRIST: ['wrist'],
    HAND: ['hand'], WAIST: ['waist'], LEGS: ['leg'], FEET: ['foot'], FINGER: ['finger'], TRINKET: ['trinket'], TWOHWEAPON: ['weapon'],
    WEAPON: ['weapon', 'offHand'], WEAPONMAINHAND: ['weapon'], WEAPONOFFHAND: ['offHand'], SHIELD: ['offHand'], HOLDABLE: ['offHand'],
    RANGED: ['ranged'], RANGEDRIGHT: ['ranged'], THROWN: ['ranged'], RELIC: ['ranged'],
  };
  // Objet réservé à certaines classes (« Classes : Voleur » de l'infobulle, champ classes) : jamais pour une autre
  const deLaClasse = (o, classe) => !o || !o.classes || o.classes.includes(classe);
  // Objet fait pour le rôle de la spé. Un combattant (tank compris) n'a que faire d'une pièce d'intelligence, d'esprit ou
  // de soins, un lanceur de sorts d'une pièce de force et d'agilité : avant ce tri, l'endurance ou l'armure suffisaient à
  // les faire passer devant (épaulières d'intelligence du voleur, bâton de soins de l'ours). Refusé : ce qui n'a que des
  // stats de l'autre rôle, et, hors des listes de la spé (propre), ce qui en a plus du double. L'arme d'un combattant est
  // gardée : elle vaut par ses dégâts. Les dégâts des sorts servent au paladin Protection (menace).
  function duRole(o, p, w, propre = false) {
    const lanceur = !!w.lanceur || w.physique < 0.5;
    const distance = ['RANGED', 'RANGEDRIGHT', 'THROWN'].includes(o.type);
    if (o.arme && !lanceur && p.classe !== 'druide' && (p.classe === 'chasseur' ? distance : !distance)) return true;
    const t = statsObjet(o, p, w), pct = critiques(o, w);
    const degats = t.ps * COUT.ps;
    const sorts = t.intelligence + t.esprit + t.mp5 * 2.5 + t.soins * 0.45;
    const physique = t.force + t.agilite + t.pa * COUT.pa + ((pct.crit || 0) + (pct.toucher || 0)) * 8;
    const defense = t.defense + ((pct.esquive || 0) + (pct.parade || 0) + (pct.blocage || 0)) * 8;
    const degatsUtiles = !lanceur && w.tank && (w.ps || 0) >= 0.3;
    const utile = lanceur ? sorts + degats + ((pct.critSort || 0) + (pct.touchSort || 0)) * 8
      : physique + (w.tank ? defense : 0) + (degatsUtiles ? degats : 0);
    const autre = lanceur ? physique + defense : sorts + (degatsUtiles ? 0 : degats) + ((pct.critSort || 0) + (pct.touchSort || 0)) * 8;
    return autre <= 0 || (utile > 0 && (propre || autre <= 2 * utile));
  }
  // Type d'armure de la classe au niveau n (le plus lourd qu'elle sache porter)
  const armureDe = (classe, n) => (['pretre', 'mage', 'demoniste'].includes(classe) ? 'Tissu' : ['voleur', 'druide'].includes(classe) ? 'Cuir'
    : n >= 40 ? ARMURE_40[classe] : ['guerrier', 'paladin'].includes(classe) ? 'Mailles' : 'Cuir');
  const TYPES_ARMURE = ['Tissu', 'Cuir', 'Mailles', 'Plaques'];
  // Pièce d'un type d'armure plus léger que celui de la classe (les capes, en tissu pour tous, ne comptent pas)
  const armureLegere = (o, classe, n) => o.type !== 'CLOAK' && TYPES_ARMURE.includes(o.sousType)
    && TYPES_ARMURE.indexOf(o.sousType) < TYPES_ARMURE.indexOf(armureDe(classe, n));

  // Mailles des chasseurs et chamans, plaques des guerriers et paladins : à partir du niveau 40, comme dans Classic
  // (les listes n'en donnent pas avant)
  const ARMURE_40 = { chasseur: 'Mailles', chaman: 'Mailles', guerrier: 'Plaques', paladin: 'Plaques' };
  // Ce que le personnage peut porter à un emplacement des listes (réserve r), au niveau n : niveau requis atteint,
  // mailles et plaques à partir de 40, armes des seuls types que la spé porte dans ses propres listes (bouclier du tank,
  // deux mains du vindicte…)
  const famille = (t) => (['WEAPON', 'WEAPONMAINHAND', 'WEAPONOFFHAND'].includes(t) ? 'UNE_MAIN' : t);
  const portable = (r, p, n) => (slot, o) => {
    if (!deLaClasse(o, p.classe)) return false;
    if (niveauDispo(o) > n || (n < 40 && ARMURE_40[p.classe] && o.sousType === ARMURE_40[p.classe])) return false;
    const propres = r.typesPropres[slot];
    if (!['weapon', 'offHand', 'ranged'].includes(slot) || !propres) return true;
    if (slot === 'weapon' && o.type === 'WEAPONOFFHAND') return false;
    if (slot === 'offHand' && o.type === 'WEAPONMAINHAND') return false;
    return [...propres].some((t) => famille(t) === famille(o.type));
  };

  // Ce qu'a la spé dans les listes, puis dans le catalogue de la classe : une entrée par objet et par emplacement, du
  // côté de la faction
  function reserve(d, p) {
    const spec = listesDe(d, p.classe, p.spec) || d.specs[Object.keys(d.specs).find((k) => !/tank/.test(k))];
    if (!spec) return null;
    const horde = /horde/i.test(p.faction || '');
    const n = Math.min(60, p.niveau || 60);
    const tranche = TRANCHES.find((t) => t >= n) || 60;
    const parSlot = {};
    const typesPropres = {};
    // (ligne sans objet d'un côté : a ou h nul ; lienQuete : la version de la quête pour la classe, voir outils/bis.js)
    const ajouter = (l, origine, conseille, propre) => {
      if (l.cote && l.cote !== (horde ? 'h' : 'a')) return;
      const e0 = horde && l.h ? l.h : l.a;
      const e = e0 && e0.source ? { ...e0, source: sourceDeFaction(e0.source, horde) } : e0;
      const o = e && d.objets[e.id];
      if (!o) return;
      if (propre) (typesPropres[l.slot] = typesPropres[l.slot] || new Set()).add(o.type);
      const liste = (parSlot[l.slot] = parSlot[l.slot] || new Map());
      const deja = liste.get(o.id);
      if (deja) { deja.conseille = deja.conseille || conseille; deja.rangRaid = deja.rangRaid || l.rang || null; return; }
      liste.set(o.id, { objet: { ...o, icone: iconeObjet(o.icone) }, source: e.source, donjon: e.donjon, raid: e.raid, rang: e.rang,
        reputation: reputationDe(e.source), classic: !!e.classic, origine, conseille, propre, rangRaid: l.rang || null,
        ...(e.lienQuete ? { lienQuete: e.lienQuete } : {}), ...(e.chance != null ? { chance: e.chance } : {}), ...(e.jeton ? { jeton: e.jeton } : {}) });
    };
    // Listes de la spé d'abord, puis celles des autres spés de la classe (mêmes armures et armes portables)
    const cle = Object.keys(d.specs).find((k) => d.specs[k] === spec);
    // Onglets JcE de la page BiS, au niveau 60 : la liste raid de la spé avant les autres, avec le rang de chaque objet
    if (OBJECTIFS.includes(p.objectif) && p.objectif !== 'jcj' && n === 60) {
      for (const l of (spec.raid || {})[60] || []) ajouter(l, 'liste raid', false, true);
    }
    for (const k of [cle, ...Object.keys(d.specs).filter((x) => x !== cle)]) {
      const sp = d.specs[k], autre = k === cle ? '' : ' (autre spé)';
      for (const [t, lignes] of Object.entries(sp.tranches)) for (const l of lignes) ajouter(l, `BiS JcJ ${t === '60' ? 'niveau 60' : `tranche ${t}`}${autre}`, !autre && Number(t) === tranche, !autre);
      for (const [niv, lignes] of Object.entries(sp.montee)) for (const l of lignes) ajouter(l, `${niv === 'preraid' ? 'pré-raid niveau 60' : niv === 'arrivee' ? 'arrivée au niveau 60' : `montée, niveau ${niv}`}${autre}`, false, !autre);
    }
    // Le catalogue : tous les objets de Forever que porte la classe (entrée { id, s } pour les deux factions, sinon
    // { id, a, h }), les objets des listes compris, dont l'entrée de liste, déjà posée, reste. Armes, main gauche et
    // distance seulement aux emplacements où la spé en porte dans ses listes. Il dit aussi de quelle quête un objet
    // est la seule récompense (quete), listes comprises.
    const quetes = new Map();
    for (const c of d.catalogue || []) {
      const s = c.s || (horde ? c.h : c.a);
      if (s && s.quete != null) quetes.set(c.id, s.quete);
      const o = s && d.objets[c.id];
      if (!o) continue;
      for (const slot of SLOTS_TYPE[o.type] || []) {
        if (['weapon', 'offHand', 'ranged'].includes(slot) && !typesPropres[slot]) continue;
        ajouter({ slot, a: { id: c.id, ...s } }, 'catalogue', false, false);
      }
    }
    for (const liste of Object.values(parSlot)) for (const c of liste.values()) c.quete = quetes.get(c.objet.id) ?? null;
    return { spec, tranche, parSlot, typesPropres, cle, quetes, listeRaid: Object.values(parSlot).some((l) => [...l.values()].some((c) => c.rangRaid)) };
  }

  // Le pré-BiS et le BiS de chaque emplacement pour ce personnage (classe, spé, niveau, faction), et le meilleur
  // objet accessible (propositions d'amélioration de la page d'accueil, voir accessibleDans). Avec les réputations
  // de la fiche (`p.reputations`), aussi le palier « immediat » : l'accessible sans réputation encore à monter.
  function choixBis(p, d) {
    if (!d || !d.specs) return null;
    const r = reserve(d, p);
    if (!r) return null;
    const n = Math.min(60, p.niveau || 60);
    const objectif = OBJECTIFS.includes(p.objectif) ? p.objectif : null;
    const w = poidsObjectif(p);
    const horde = /horde/i.test(p.faction || '');
    const reputations = Array.isArray(p.reputations) ? p.reputations : null;
    const accessible = accessibleDans(r.tranche, horde, reputations);
    const immediat = reputations ? (c) => accessible(c) && (!c.reputation || etatReputation(reputations, c.reputation).atteinte) : null;
    // Le plus simple à obtenir, pour améliorer vite (« rapide » des améliorations) : l'accessible sans donjon, sans
    // raid, sans rang JcJ et sans réputation à monter (sans réputations connues : aucune). Restent les quêtes hors
    // donjon, les marchands sans réputation, les métiers et l'hôtel des ventes.
    const facile = (c) => accessible(c) && avantDonjon(c) && !(c.rang > 0)
      && (!c.reputation || !!(etatReputation(reputations, c.reputation) || {}).atteinte);
    // Sans JcJ (p.jcj === false, et les onglets JcE) : objets JcJ écartés, et plus de préférence pour la liste JcJ de la
    // tranche
    const sansJcj = p.jcj === false || (!!objectif && objectif !== 'jcj');
    // Onglets Raid et JcE global au niveau 60 : la liste raid de la spé, simulée, passe avant nos poids ; ses objets
    // viennent dans leur ordre, et le reste, à sa valeur, comble les emplacements qu'elle ne remplit pas
    const parListe = (objectif === 'raid' || objectif === 'jce') && r.listeRaid;
    // Bijoux et reliques valent souvent par leur seul effet, que les stats ne disent pas : ceux d'une liste reçoivent la
    // valeur d'un bijou à stats de même rang (à peu près 22 points au niveau 60, un peu moins à chaque rang)
    const effet = (slot, c) => {
      if (!['trinket', 'ranged'].includes(slot) || c.objet.arme || (slot === 'ranged' && c.objet.type !== 'RELIC')) return 0;
      const max = 22 * (n + 10) / 70;
      if (objectif === 'onyxia') return c.rangRaid ? Math.max(0, max * (1 - (c.rangRaid - 1) * 0.07)) : 0;
      return objectif === 'jcj' && c.conseille ? max : 0;
    };
    const porteOk = portable(r, p, n);
    // Les candidats portables au niveau du personnage, chacun avec sa valeur (calculée une fois), rangés du meilleur au
    // moins bon ; pour le BiS (bonus), l'objet de la liste JcJ de la tranche passe devant à 15 % près
    const score = (c, bonus) => c.valeur * (bonus && c.conseille && !sansJcj ? 1.15 : 1);
    const note = (c) => (parListe && c.rangRaid ? 10000 - c.rangRaid : c.valeur);
    const rangs = { false: {}, true: {} };
    for (const [slot, liste] of Object.entries(r.parSlot)) {
      // Sans valeur pour la spé (hameçon de pêche, sifflet…) : écarté, sauf un bijou de ses propres listes, qui vaut par
      // son effet. Avec p.armureClasse, seul le type d'armure de la classe reste.
      const xs = [...liste.values()].filter((c) => porteOk(slot, c.objet) && !(sansJcj && estJcj(c)) && duRole(c.objet, p, w, c.propre)
        && !(p.armureClasse && armureLegere(c.objet, p.classe, n)))
        .map((c) => ({ ...c, valeur: valeurObjet(c.objet, p, w) + effet(slot, c) }))
        .filter((c) => c.valeur >= 0.1 || (c.propre && slot === 'trinket') || (parListe && c.rangRaid));
      if (parListe) {
        rangs.false[slot] = rangs.true[slot] = xs.sort((a, b) => note(b) - note(a));
        continue;
      }
      rangs.false[slot] = xs.slice().sort((a, b) => b.valeur - a.valeur);
      rangs.true[slot] = xs.sort((a, b) => score(b, true) - score(a, true));
    }
    // Les k meilleurs candidats d'un emplacement qui passent le filtre
    const meilleurs = (slot, filtre, k, bonus) => {
      const res = [];
      for (const c of rangs[bonus][slot] || []) if (filtre(c) && res.push(c) >= k) break;
      return res;
    };
    const somme = (xs) => xs.reduce((s, x) => s + (x ? note(x) : 0), 0);
    // Armes : une arme à deux mains, ou une à une main et la main gauche, selon ce qui vaut le plus
    const armes = (filtre, bonus) => {
      const deux = meilleurs('weapon', (c) => c.objet.type === 'TWOHWEAPON' && filtre(c), 1, bonus)[0];
      const une = meilleurs('weapon', (c) => c.objet.type !== 'TWOHWEAPON' && filtre(c), 1, bonus)[0];
      const mg = meilleurs('offHand', (c) => (!une || c.objet.id !== une.objet.id) && filtre(c), 1, bonus)[0];
      // (liste raid : la mieux classée des deux armes décide)
      const listee = parListe && (deux?.rangRaid || une?.rangRaid);
      return deux && (!une || (listee ? note(deux) >= note(une) : deux.valeur >= somme([une, mg]))) ? { weapon: deux, offHand: null } : { weapon: une || null, offHand: mg || null };
    };
    // Un jeu d'objets : le meilleur de chaque emplacement parmi les candidats qui passent le filtre, sauf les autres
    // récompenses d'une quête dont l'objet est déjà choisi (gardees : quête → objet). Le BiS ne fait jamais moins bien,
    // emplacement par emplacement, que les objets hors donjon.
    const jeu = (filtre, bonus, gardees) => {
      const ok = (c) => (!filtre || filtre(c)) && (c.quete == null || !gardees.has(c.quete) || gardees.get(c.quete) === c.objet.id);
      const okPre = (c) => avantDonjon(c) && ok(c);
      const res = {};
      for (const slot of Object.keys(SLOTS)) {
        if (slot === 'weapon' || slot === 'offHand') continue;
        const k = SLOTS[slot].length;
        let xs = meilleurs(slot, ok, k, bonus);
        if (bonus) { const pre = meilleurs(slot, okPre, k, false); if (somme(xs) < somme(pre)) xs = pre; }
        SLOTS[slot].forEach((emp, i) => { res[emp] = xs[i] || null; });
      }
      let a = armes(ok, bonus);
      if (bonus && !parListe) { const ap = armes(okPre, false); if (somme([ap.weapon, ap.offHand]) > somme([a.weapon, a.offHand])) a = ap; }
      return Object.assign(res, a);
    };
    // Une quête ne donne qu'une de ses récompenses : un jeu n'en prend qu'une par quête, celle qui laisse le meilleur
    // jeu ; et une quête dont le personnage porte déjà une récompense ne propose plus les autres
    const portees = new Map();
    for (const o of p.equipement || []) if (o && r.quetes.has(o.id)) portees.set(r.quetes.get(o.id), o.id);
    const choisir = (filtre, bonus) => {
      let gardees = portees;
      for (let tour = 0; tour < 12; tour++) {
        const j = jeu(filtre, bonus, gardees);
        const parQuete = new Map();
        for (const c of Object.values(j)) if (c && c.quete != null) parQuete.set(c.quete, new Set([...(parQuete.get(c.quete) || []), c.objet.id]));
        const conflit = [...parQuete].find(([, ids]) => ids.size > 1);
        if (!conflit) return j;
        let mieux = null;
        for (const id of conflit[1]) {
          const g = new Map(gardees).set(conflit[0], id);
          const t = somme(Object.values(jeu(filtre, bonus, g)));
          if (!mieux || t > mieux.t) mieux = { t, g };
        }
        gardees = mieux.g;
      }
      return jeu(filtre, bonus, gardees);
    };
    // Colonne de départ : sans donjon ; pour les raids et Onyxia, ce qui se prend avant les raids, donjons compris
    const avantRaid = (c) => !c.raid && !(c.rang > 6);
    const choix = { pre: choisir(objectif === 'raid' || objectif === 'onyxia' ? avantRaid : avantDonjon, false), accessible: choisir(accessible, false), bis: choisir(null, true),
      immediat: immediat ? choisir(immediat, false) : null, facile: choisir(facile, false) };
    // Le BiS fait moins bien que le pré-BiS à un emplacement parce qu'il prend ailleurs une autre récompense de la
    // quête de l'objet pré-BiS : queteAilleurs dit laquelle, et où
    const ailleurs = (emp) => {
      const pre = choix.pre[emp], bis = choix.bis[emp];
      if (!pre || pre.quete == null || (bis && note(bis) >= note(pre))) return null;
      const e = ORDRE.find((x) => x !== emp && choix.bis[x] && choix.bis[x].quete === pre.quete && choix.bis[x].objet.id !== pre.objet.id);
      return e ? { emplacement: e, emplacementNom: NOMS_SLOTS[e], objet: choix.bis[e].objet } : null;
    };
    const lignes = ORDRE.filter((emp) => choix.pre[emp] || choix.bis[emp])
      .map((emp) => ({ emplacement: emp, emplacementNom: NOMS_SLOTS[emp], pre: choix.pre[emp], bis: choix.bis[emp], queteAilleurs: ailleurs(emp) }));
    // Fiche des listes de chaque objet porté qu'elles connaissent (voir valeurPortee)
    const connus = {};
    for (const o of p.equipement || []) if (o.id != null && d.objets[o.id]) connus[o.id] = d.objets[o.id];
    return { spec: r.cle, tranche: r.tranche, niveau: n, horde, sources: r.spec.sources, maj: d.maj, lignes, objectif,
      ...(objectif === 'onyxia' ? { feu: Object.values(choix.pre).reduce((t, c) => t + ((c && c.objet.stats && c.objet.stats.FIRE_RESISTANCE) || 0), 0),
        butin: butinOnyxia(p, r, porteOk) } : {}),
      pre: choix.pre, accessible: choix.accessible, bis: choix.bis, immediat: choix.immediat, facile: choix.facile, connus };
  }

  // Ce qu'Onyxia laisse d'utile à la spé (onglet Onyxia de la page BiS), pour tous les raids et non pour elle seule : les
  // objets de sa liste raid d'abord, dans leur ordre (`rangRaid` ; `meilleur` : le premier de son emplacement, ou l'un des deux
  // premiers anneaux ou bijoux), puis les autres. gain : la valeur en plus du meilleur objet d'avant les raids au même
  // emplacement (arme de la même famille), en part de celui-ci ; null sans point de comparaison ou quand l'objet vaut par
  // son effet. Un objet loin dans la liste (après le 5ᵉ rang) ou hors liste n'est proposé que s'il fait mieux que cet
  // objet-là, ou s'il est d'un ensemble T1.
  const ONYXIA = "Onyxia's Lair";
  function butinOnyxia(p, r, porteOk) {
    const w = { ...poids(p), contre: null };
    const res = new Map();
    for (const [slot, liste] of Object.entries(r.parSlot)) {
      const xs = [...liste.values()].filter((c) => porteOk(slot, c.objet) && !estJcj(c) && duRole(c.objet, p, w, c.propre)
        && !(p.armureClasse && armureLegere(c.objet, p.classe, 60)));
      const valeur = (c) => valeurObjet(c.objet, p, w);
      for (const c of xs.filter((x) => x.raid && x.source.includes(ONYXIA))) {
        const v = valeur(c), arme = ['weapon', 'offHand', 'ranged'].includes(slot);
        const avant = xs.filter((x) => !x.raid && !(x.rang > 6) && (!arme || famille(x.objet.type) === famille(c.objet.type)))
          .map((x) => ({ x, v: valeur(x) })).sort((a, b) => b.v - a.v)[SLOTS[slot].length - 1];
        const gain = slot !== 'trinket' && avant && avant.v > 1 && v > 1 ? v / avant.v - 1 : null;
        if (!(c.rangRaid && c.rangRaid <= 5) && !c.jeton && !(gain > 0.02)) continue;
        // Une arme à une main compte pour les deux mains : on garde son meilleur emplacement
        const deja = res.get(c.objet.id);
        if (deja && (deja.rangRaid || 99) <= (c.rangRaid || 99)) continue;
        res.set(c.objet.id, { ...c, valeur: v, emplacement: slot, emplacementNom: NOMS_SLOTS[slot] || NOMS_SLOTS[SLOTS[slot][0]],
          meilleur: !!c.rangRaid && c.rangRaid <= SLOTS[slot].length, gain, avant: gain == null ? null : avant.x.objet });
      }
    }
    return [...res.values()].sort((a, b) => (a.rangRaid || 99) - (b.rangRaid || 99) || (b.gain || 0) - (a.gain || 0));
  }

  // Le personnage rééquipé avec les objets d'un choix (« pre » ou « bis ») ; bijoux et reliques gardés
  function profilObjets(p, choix, id) {
    if (!Array.isArray(p.equipement) || !choix) return null;
    const pal = id === 'horsDonjon' ? 'pre' : 'bis';
    const neufs = choix[pal];
    const n = p.niveau || 1;
    const w = poids(p);
    const porte = new Map(p.equipement.map((o) => [o.emplacement, o]));
    const nouveau = new Map(porte);
    for (const [emp, c] of Object.entries(neufs)) {
      if (!c || GARDES.includes(c.objet.type)) continue;
      nouveau.set(emp, { ...c.objet, emplacement: emp, emplacementNom: NOMS_SLOTS[emp] });
    }
    const main = nouveau.get('weapon');
    if (main && main.type === 'TWOHWEAPON') nouveau.delete('offHand');
    else if (neufs.offHand === null && neufs.weapon && porte.get('offHand') && porte.get('weapon') && porte.get('weapon').type === 'TWOHWEAPON') nouveau.delete('offHand');
    const total = (objets) => {
      const t = { force: 0, agilite: 0, endurance: 0, intelligence: 0, esprit: 0, pa: 0, ps: 0, soins: 0, sp: 0, armure: 0, mp5: 0, defense: 0, objetsArmure: 0, crit: 0, critSort: 0, esquive: 0 };
      for (const o of objets) {
        if (GARDES.includes(o.type)) continue;
        const s = statsObjet(o, p);
        for (const k of Object.keys(s)) t[k] += s[k];
        t.objetsArmure += o.armure || 0;
        const pct = critiques(o, w);
        t.crit += pct.crit || 0; t.critSort += pct.critSort || 0; t.esquive += pct.esquive || 0;
      }
      return t;
    };
    const a = total(porte.values()), b = total(nouveau.values());
    const d = {};
    for (const k of Object.keys(a)) d[k] = b[k] - a[k];
    // Le simulateur compte les soins pour moitié dans la puissance des sorts (comme statsPortees)
    d.ps += d.soins * 0.5;

    const q = JSON.parse(JSON.stringify(p));
    const s = q.stats;
    const r = (x) => Math.round(x);
    s.pv = Math.max(1, r(s.pv + 10 * d.endurance));
    if (s.mana > 0) s.mana = Math.max(0, r(s.mana + 15 * d.intelligence));
    for (const k of ['force', 'agilite', 'endurance', 'intelligence', 'esprit']) s[k] = Math.max(0, r((s[k] || 0) + d[k]));
    const [paF, paA] = PA_PAR[p.classe] || [1, 0];
    const dPa = paF * d.force + paA * d.agilite + d.pa;
    s.pa = Math.max(0, r(s.pa + dPa));
    const dCrit = d.agilite / agiParCrit(p.classe, n);
    s.critique = Math.max(0, Math.round((s.critique + dCrit + d.crit) * 10) / 10);
    s.esquive = Math.max(0, Math.round((s.esquive + dCrit + d.esquive) * 10) / 10);
    s.critSorts = Math.round(((s.critSorts || 0) + d.critSort) * 10) / 10;
    s.puissanceSorts = Math.max(0, r((s.puissanceSorts || 0) + d.ps));
    s.regenMana = Math.max(0, r((s.regenMana || 0) + d.mp5));
    s.armure = Math.max(0, r(s.armure + d.objetsArmure + d.armure + 2 * d.agilite));

    // Arme : les dégâts de la nouvelle arme, plus la puissance d'attaque (14 PA = 1 DPS)
    const ancienne = porte.get('weapon');
    if (s.arme && s.arme.vitesse) {
      const v = s.arme.vitesse;
      const base = Math.max(0, (s.arme.min + s.arme.max) / 2 / v - p.stats.pa / 14);
      if (main && main.arme && (!ancienne || ancienne.id !== main.id || ancienne.nom !== main.nom)) {
        const extra = ancienne && ancienne.arme ? Math.max(0, base - ancienne.arme.dps) : 0;
        const nv = main.arme.vitesse;
        const plus = (extra + s.pa / 14) * nv;
        s.arme = { min: Math.max(1, r(main.arme.min + plus)), max: Math.max(2, r(main.arme.max + plus)), vitesse: nv };
      } else {
        s.arme = { min: Math.max(1, r(s.arme.min + dPa / 14 * v)), max: Math.max(2, r(s.arme.max + dPa / 14 * v)), vitesse: v };
      }
    }
    const distA = porte.get('ranged'), distB = nouveau.get('ranged');
    if (s.distance && distA && distA.arme && distB && distB.arme && distB !== distA) {
      const f = distB.arme.dps / Math.max(1, distA.arme.dps);
      s.distance = { min: r(s.distance.min * f), max: r(s.distance.max * f), vitesse: distB.arme.vitesse || s.distance.vitesse };
    }
    q.equipement = [...nouveau.values()];
    q.cle = `${p.cle}#${id}`;
    const pa = palierDe(id);
    q.nom = `${p.nom} (${pa ? pa.court : id})`;
    q.palier = id;
    return q;
  }

  // Bonus d'ensemble d'une pièce portée (o.ensemble, combattant.js) : les effets actifs qui demandent exactement le
  // nombre de pièces portées, ceux qui s'éteignent si on la retire. À 3/8, le bonus à 3 pièces (celui à 2 reste) ;
  // à 1/5, aucun. valeurEnsemble : leur valeur pour la spé, effets chiffrés seulement (stats, armure, pourcentages).
  const effetsEnJeu = (e) => (e && Array.isArray(e.effets) ? e.effets.filter((x) => x.actif && x.n === e.portes) : []);
  const idEnsemble = (e) => e.id ?? e.nom;
  // Valeur d'effets d'ensemble chiffrés, comme un objet qui aurait leurs stats
  function valeurEffets(effets, p, w) {
    const chiffres = effets.filter((x) => x.stats);
    if (!chiffres.length) return 0;
    const pseudo = { stats: {}, armure: 0, pct: {} };
    for (const x of chiffres) {
      for (const [k, v] of Object.entries(x.stats)) pseudo.stats[k] = (pseudo.stats[k] || 0) + v;
      for (const [k, v] of Object.entries(x.pct || {})) pseudo.pct[k] = (pseudo.pct[k] || 0) + v;
      pseudo.armure += x.armure || 0;
    }
    return valeurObjet(pseudo, p, w);
  }
  const valeurEnsemble = (o, p, w = poids(p)) => valeurEffets(effetsEnJeu(o && o.ensemble), p, w);
  // Tous les bonus actifs de l'équipement porté, chaque ensemble une fois : pour les totaux (adequation, analyserBis),
  // où le bonus compté sur chacune de ses pièces le serait plusieurs fois
  function valeurEnsembles(equipement, p, w) {
    const vus = new Map();
    for (const o of equipement || []) if (o && o.ensemble && Array.isArray(o.ensemble.effets)) vus.set(idEnsemble(o.ensemble), o.ensemble);
    let v = 0;
    for (const e of vus.values()) v += valeurEffets(e.effets.filter((x) => x.actif), p, w);
    return v;
  }

  // Valeur d'un objet porté pour la spé. L'armurerie omet parfois un effet « Équipé » (les soins et dégâts des sorts
  // de la Main de la droiture) que donne la fiche Wowhead des listes : on garde la meilleure des deux lectures, un
  // suffixe aléatoire (« de l'aigle »…) n'étant, lui, que dans celle de l'armurerie. valeurPortee y ajoute le bonus
  // d'ensemble que l'objet tient : c'est ce que vaut le garder, face à l'objet qui le remplacerait.
  function valeurSeule(o, p, w, choix) {
    if (!o) return 0;
    const connu = choix && choix.connus && o.id != null ? choix.connus[o.id] : null;
    return Math.max(valeurObjet(o, p, w), connu ? valeurObjet(connu, p, w) : 0);
  }
  const valeurPortee = (o, p, w, choix) => (o ? valeurSeule(o, p, w, choix) + valeurEnsemble(o, p, w) : 0);

  // Objet par objet : l'objet porté comparé au pré-BiS et au BiS de son emplacement (valeur pour la spé)
  function analyserBis(p, choix) {
    if (!Array.isArray(p.equipement) || !choix) return null;
    const w = poidsObjectif(p); // ceux du choix (p.objectif), pour que l'objet porté et le conseillé se comptent pareil
    const porte = new Map(p.equipement.map((o) => [o.emplacement, o]));
    const lignes = choix.lignes.map((l) => {
      const o = porte.get(l.emplacement) || null;
      const v = valeurPortee(o, p, w, choix), seule = valeurSeule(o, p, w, choix);
      const vp = l.pre ? l.pre.valeur : 0, vb = l.bis ? l.bis.valeur : 0;
      const garde = GARDES.includes((l.bis || l.pre || {}).objet?.type) || /Trinket/.test(l.emplacement);
      const dps = (x) => (x && x.objet.arme ? x.objet.arme.dps : null);
      return {
        ...l, objet: o, valeur: v, seule, garde,
        ilvl: o ? niveauObjet(o, p.niveau) : null,
        horsDonjon: vp > 0 ? Math.min(1.5, v / vp) : null, donjon: vb > 0 ? Math.min(1.5, v / vb) : null,
        manque: garde ? 0 : Math.max(0, vp - v), manqueDonjon: garde ? 0 : Math.max(0, vb - v),
        dps: o && o.arme ? o.arme.dps : (dps(l.pre) || dps(l.bis) ? 0 : null), dpsHorsDonjon: dps(l.pre), dpsDonjon: dps(l.bis),
        identiquePre: !!(o && l.pre && (o.id === l.pre.objet.id || o.nom === l.pre.objet.nom)),
        identiqueBis: !!(o && l.bis && (o.id === l.bis.objet.id || o.nom === l.bis.objet.nom)),
      };
    });
    const comptees = lignes.filter((l) => !l.garde);
    const somme = (f) => comptees.reduce((s, l) => s + f(l), 0);
    const vp = somme((l) => (l.pre ? l.pre.valeur : 0)), vb = somme((l) => (l.bis ? l.bis.valeur : 0));
    const v = somme((l) => (l.pre || l.bis ? l.seule : 0)) + valeurEnsembles(p.equipement, p, w);
    return { lignes, horsDonjon: vp ? v / vp : null, donjon: vb ? v / vb : null, reel: true, choix };
  }
  // Les pièces portées là où les listes n'ont rien à ce niveau (une relique, la main gauche d'un chasseur) : des lignes comme
  // celles d'analyserBis, sans conseil. Ni chemise, ni tabard
  const lignesSansConseil = (p, lignes) => p.equipement.filter((o) => NOMS_SLOTS[o.emplacement] && !lignes.some((l) => l.emplacement === o.emplacement))
    .map((o) => ({ emplacement: o.emplacement, emplacementNom: NOMS_SLOTS[o.emplacement], objet: o, garde: true, pre: null, bis: null, horsDonjon: null, donjon: null, identiquePre: false, identiqueBis: false }));

  // Les objets portés qui valent nettement moins que le meilleur objet accessible de leur emplacement, au niveau du
  // personnage (page d'accueil : « ! » jaune sur l'objet) : valeur pour la spé ≤ seuil × celle de l'objet proposé,
  // soit 20 % de moins par défaut. Bijoux et reliques sont laissés de côté (leurs effets ne sont pas évalués), comme
  // les emplacements vides. Les deux anneaux sont appariés du meilleur au meilleur, quel que soit le doigt, après avoir
  // mis de côté celui qui est déjà proposé ; les armes sont comparées en ensemble quand le porté et le proposé n'ont
  // pas la même forme (deux mains contre une main et main gauche), et signalées sur l'arme principale.
  // Avec les réputations de la fiche, chaque objet proposé dit où en est sa réputation (`reputation`) ; quand l'un
  // d'eux en demande une pas encore atteinte, `enAttendant` propose le meilleur objet sans réputation à monter, s'il
  // passe le même seuil.
  // Ensembles : l'objet signalé qui tient un bonus d'ensemble (compté dans sa valeur, valeurPortee) dit ce que le
  // remplacer éteint (`ensemble`) ; un objet proposé qui est une pièce d'un ensemble porté dit le bonus qu'il ajoute
  // (`pieceEnsemble`), sans qu'il entre dans sa valeur.
  // Sac (p.sac, sac.js : objets déjà portés) : quand l'un d'eux vaut plus que l'objet signalé, `dejaMieux` le dit
  // ({ id, nom, icone, qualite, vu, ratio }, ratio sur la même échelle que celui de l'objet porté) et seules restent
  // les propositions qui font mieux que lui ; aucune s'il vaut déjà le meilleur objet accessible (« à remettre »).
  // Deux propositions par objet signalé : `propose`, le meilleur objet accessible, avec `objectif` 'bis' s'il est
  // aussi le BiS de l'emplacement, 'pre-bis' s'il s'obtient hors donjon, 'bis-accessible' sinon (donjon, quand le BiS
  // demande un raid, un rang JcJ ou une réputation pas encore atteinte) ; et `rapide`, le plus simple à obtenir (palier « facile » de
  // choixBis), s'il est autre et vaut au moins 10 % de plus que l'objet porté (SEUIL_RAPIDE), avec son `ratioRapide` ;
  // `aussiRapide` quand le meilleur accessible est lui-même le plus simple à obtenir.
  const SEUIL_AMELIORATION = 0.8, SEUIL_RAPIDE = 0.9;
  const memeObjet = (o, x) => (o.id != null && o.id === x.id) || (!!o.nom && o.nom === x.nom);
  function aAmeliorer(p, choix, seuil = SEUIL_AMELIORATION) {
    if (!Array.isArray(p.equipement) || !choix) return [];
    const reputations = Array.isArray(p.reputations) ? p.reputations : null;
    const ensembles = new Map(p.equipement.filter((o) => o.ensemble && Array.isArray(o.ensemble.pieces))
      .map((o) => [idEnsemble(o.ensemble), o.ensemble]));
    // Pièces de l'ensemble e parmi les objets retirés
    const retiresDe = (e, retires) => retires.filter((o) => o.ensemble && idEnsemble(o.ensemble) === idEnsemble(e)).length;
    const pieceEnsemble = (c, retires) => {
      const e = c.objet.id == null ? null : [...ensembles.values()].find((x) => x.pieces.includes(c.objet.id));
      const a = e ? e.portes + 1 - retiresDe(e, retires) : 0;
      if (!e || a <= e.portes) return null;
      return { nom: e.nom, de: e.portes, a, total: e.total, gagne: e.effets.filter((x) => x.n === a).map((x) => x.texte) };
    };
    const objet = (retires) => (c) => {
      const piece = pieceEnsemble(c, retires);
      return {
        id: c.objet.id, nom: c.objet.nom, icone: c.objet.icone, qualite: c.objet.qualite,
        niveauRequis: c.objet.niveauRequis ?? null, source: c.source || '', quete: c.quete ?? c.lienQuete ?? null, classic: !!c.classic,
        reputation: etatReputation(reputations, c.reputation), ...(piece ? { pieceEnsemble: piece } : {}),
      };
    };
    // Ce que retirer ces objets éteint : les effets actifs entre les pièces qui restent et celles portées. compte : effet
    // chiffré, déjà dans la valeur de l'objet porté.
    const perte = (retires) => {
      for (const e of ensembles.values()) {
        const k = retiresDe(e, retires);
        const perdus = k ? e.effets.filter((x) => x.actif && x.n > e.portes - k && x.n <= e.portes) : [];
        if (perdus.length) return { nom: e.nom, de: e.portes, a: e.portes - k, total: e.total, perdus: perdus.map((x) => ({ texte: x.texte, compte: !!x.stats })) };
      }
      return null;
    };
    const aMonter = (c) => { const r = etatReputation(reputations, c.reputation); return !!r && !r.atteinte; };
    const immediats = reputations && choix.immediat
      ? new Map(evaluer(p, choix, 'immediat', seuil).map((x) => [x.emplacement, x])) : new Map();
    const faciles = choix.facile ? new Map(evaluer(p, choix, 'facile', SEUIL_RAPIDE).map((x) => [x.emplacement, x])) : new Map();
    const memes = (a, b) => a.length === b.length && a.every((x, i) => x.objet.id === b[i].objet.id);
    return evaluer(p, choix, 'accessible', seuil).map(({ candidats, retires, vDeja, ...x }) => {
      // Des propositions qui font mieux que l'objet du sac, s'il y en a un
      const mieux = (cs) => vDeja == null || cs.reduce((s, c) => s + c.valeur, 0) > vDeja;
      const r = { ...x, propose: mieux(candidats) ? candidats.map(objet(retires)) : [] };
      const i = candidats.some(aMonter) ? immediats.get(x.emplacement) : null;
      if (i && r.propose.length && mieux(i.candidats)) r.enAttendant = i.candidats.map(objet(retires));
      if (r.propose.length) {
        const bis = candidats.every((c) => Object.values(choix.bis || {}).some((b) => b && b.objet.id === c.objet.id));
        r.objectif = bis ? 'bis' : candidats.every(avantDonjon) ? 'pre-bis' : 'bis-accessible';
      }
      const f = faciles.get(x.emplacement);
      if (f && r.propose.length && memes(f.candidats, candidats)) r.aussiRapide = true;
      else if (f && !memes(f.candidats, candidats) && mieux(f.candidats)) {
        r.rapide = f.candidats.map(objet(f.retires));
        r.ratioRapide = f.ratio;
      }
      const e = perte(retires);
      if (e) r.ensemble = e;
      return r;
    });
  }
  // Les objets portés à améliorer d'après un palier de choixBis (« accessible » ou « immediat »)
  function evaluer(p, choix, palier, seuil) {
    const w = poids(p);
    const val = (o) => valeurPortee(o, p, w, choix);
    const porte = new Map(p.equipement.map((o) => [o.emplacement, o]));
    const acc = choix[palier] || {};
    const garde = (o) => GARDES.includes(o.type);
    const res = [];
    const comparer = (emp, portes, candidats) => {
      const vp = candidats.reduce((s, c) => s + c.valeur, 0);
      if (!(vp > 0)) return;
      const ratio = portes.reduce((s, o) => s + val(o), 0) / vp;
      if (ratio > seuil) return;
      res.push({ emplacement: emp, objet: porte.get(emp).nom, ratio, tranche: choix.tranche, candidats, retires: portes });
    };
    for (const emp of ['head', 'neck', 'shoulder', 'back', 'chest', 'wrist', 'hand', 'waist', 'leg', 'foot', 'ranged']) {
      const o = porte.get(emp), c = acc[emp];
      if (o && c && !garde(o) && !garde(c.objet)) comparer(emp, [o], [c]);
    }
    // Anneaux
    const libres = ['leftFinger', 'rightFinger'].map((e) => acc[e]).filter(Boolean).sort((a, b) => b.valeur - a.valeur);
    const anneaux = [];
    for (const emp of ['leftFinger', 'rightFinger']) {
      const o = porte.get(emp);
      if (!o) continue;
      const i = libres.findIndex((c) => memeObjet(o, c.objet));
      if (i >= 0) libres.splice(i, 1);
      else anneaux.push({ emp, o, v: val(o) });
    }
    anneaux.sort((a, b) => b.v - a.v).forEach((a, i) => { if (libres[i]) comparer(a.emp, [a.o], [libres[i]]); });
    // Armes
    const main = porte.get('weapon'), gauche = porte.get('offHand');
    const pm = acc.weapon, pg = acc.offHand;
    const deuxMains = (o) => o.type === 'TWOHWEAPON';
    if (main && pm) {
      if (deuxMains(main) === deuxMains(pm.objet)) {
        comparer('weapon', [main], [pm]);
        if (gauche && pg && !garde(gauche)) comparer('offHand', [gauche], [pg]);
      } else {
        comparer('weapon', [main, gauche].filter((o) => o && !garde(o)), [pm, pg].filter(Boolean));
      }
    }
    // Le sac : pour chaque objet signalé, le meilleur objet déjà porté qui irait à sa place (même emplacement, un anneau
    // pour un anneau ; même forme d'arme, sauf à la place d'un outil ; portable au niveau du personnage ; ni porté ni
    // outil), s'il vaut plus que lui. Sa valeur est la sienne seule : le bonus d'ensemble qu'il tenait alors ne compte
    // pas. vDeja : ce que vaudraient les objets comparés avec lui (aAmeliorer). Les objets les plus faibles d'abord,
    // pour qu'un anneau du sac aille au plus faible des deux, une seule fois.
    const sac = Array.isArray(p.sac) ? p.sac : [];
    if (sac.length && res.length) {
      const portes = new Set(p.equipement.map((o) => o.id).filter((id) => id != null));
      const doigts = ['leftFinger', 'rightFinger'];
      const place = (a, b) => a === b || (doigts.includes(a) && doigts.includes(b));
      const pris = new Set();
      for (const r of res.slice().sort((a, b) => a.ratio - b.ratio)) {
        const o = porte.get(r.emplacement);
        let meilleur = null;
        for (const x of sac) {
          const k = x && x.objet;
          if (!k || k.id == null || portes.has(k.id) || pris.has(k.id) || estOutil(k) || garde(k) || !place(k.emplacement, r.emplacement)) continue;
          if (k.niveauRequis != null && k.niveauRequis > (p.niveau || 60)) continue;
          if (r.emplacement === 'weapon' && !estOutil(o) && deuxMains(k) !== deuxMains(o)) continue;
          const v = valeurSeule(k, p, w, choix);
          if (!meilleur || v > meilleur.v) meilleur = { x, v };
        }
        if (!meilleur || !(meilleur.v > val(o))) continue;
        const k = meilleur.x.objet;
        const reste = r.retires.reduce((s, y) => s + (y === o ? 0 : val(y)), 0);
        pris.add(k.id);
        r.vDeja = meilleur.v + reste;
        r.dejaMieux = { id: k.id, nom: k.nom, icone: k.icone || null, qualite: k.qualite || null, vu: meilleur.x.dernier || null,
          ratio: r.vDeja / r.candidats.reduce((s, c) => s + c.valeur, 0), ...(k.wowhead ? { wowhead: k.wowhead } : {}) };
      }
    }
    return res;
  }

  // Les arbres de talents de chaque classe, dans l'ordre du jeu, sous leur nom français (clés des listes BiS ; le
  // druide farouche y est en félin, l'agilité et la force d'abord, comme la spé « farouche » des listes)
  const NOMS_SPES = {
    guerrier: { armes: 'Armes', fureur: 'Fureur', protection: 'Protection' },
    paladin: { sacre: 'Sacré', protection: 'Protection', vindicte: 'Vindicte' },
    chasseur: { maitrise: 'Maîtrise des bêtes', precision: 'Précision', survie: 'Survie' },
    voleur: { assassinat: 'Assassinat', combat: 'Combat', finesse: 'Finesse' },
    pretre: { discipline: 'Discipline', sacre: 'Sacré', ombre: 'Ombre' },
    chaman: { elementaire: 'Élémentaire', amelioration: 'Amélioration', restauration: 'Restauration' },
    mage: { arcanes: 'Arcanes', feu: 'Feu', givre: 'Givre' },
    demoniste: { affliction: 'Affliction', demonologie: 'Démonologie', destruction: 'Destruction' },
    druide: { equilibre: 'Équilibre', farouche: 'Feral', restauration: 'Restauration' },
  };
  // Les spés à plusieurs arbres : une de plus dans les améliorations du « ! » et l'équipement conseillé du verso JcJ,
  // avec ses poids (POIDS_SPES) et les listes BiS d'une spé de la classe (listes). Choisie d'office quand chacun de ses
  // arbres a au moins `minimum` points (ameliorationsParSpec). Ses talents, au rang visé, se comparent à ceux de la
  // fiche (suiviBuild) ; ceux de `libres` sont des points au choix.
  // L'Hybride JcJ du druide, une tri-spé (Équilibre 18, Feral 11, Restauration 22), soigne en champ de
  // bataille, avec la charge et l'étourdissement de l'ours et les dégâts d'appoint de l'équilibre. C'est le build
  // 05322201102-052021001-055330010311 du calculateur Icy Veins, lu dans l'ordre des arbres de Forever (warcraft.wiki.gg,
  // « Druid abilities (Forever) ») : la 3ᵉ case farouche est Célérité farouche (2 rangs) ; Instinct farouche (3 rangs)
  // est la suivante.
  // Noms français : la fiche ne liste que les talents qui ont des points ; ceux du farouche, de la restauration et Genèse
  // sont vérifiés sur une fiche réelle, pas encore les autres de l'équilibre. Un nom faux sortirait manquant et « à retirer ».
  const SPES_HYBRIDES = {
    druide: {
      'hybride-jcj': {
        nom: 'Hybride JcJ', listes: 'restauration', minimum: 10, libres: ['Feu stellaire amélioré'],
        arbres: {
          equilibre: { 'Genèse': 5, 'Lueur de la lune': 3, 'Lune et étoiles': 2, 'Majesté de la nature': 2, 'Allonge de la nature': 2,
            'Splendeur de la nature': 1, "Essaim d'insectes": 1, 'Feu stellaire amélioré': 2 },
          farouche: { 'Fureur': 5, 'Célérité farouche': 2, 'Impact brutal': 2, 'Peau épaisse': 1, 'Charge farouche': 1 },
          restauration: { 'Cœur de fauve': 5, 'Naturaliste': 5, 'Renvoi': 3, 'Changeforme naturel': 3, 'Floraison': 1,
            'Récupération améliorée': 3, 'Prompte guérison': 1, 'Rapidité de la nature': 1 },
        },
      },
    },
  };
  // Les spés de la classe : ses arbres, puis ses spés à plusieurs arbres → [[id, nom]]
  const spesDe = (classe) => [...Object.entries(NOMS_SPES[classe] || {}),
    ...Object.entries(SPES_HYBRIDES[classe] || {}).map(([id, h]) => [id, h.nom])];
  // Les listes BiS d'une spé : les siennes, ou celles qu'emprunte une spé à plusieurs arbres
  const listesDe = (d, classe, spec) => d.specs[spec] || d.specs[(SPES_HYBRIDES[classe] || {})[spec]?.listes];

  // Les talents de la fiche face à ceux d'une spé à plusieurs arbres (verso JcJ des cartes), comparés par leur nom sans
  // accents, casse ni apostrophe typographique (p.talents : [{ nom, rang }], voir combattant.js) :
  //   → { nom, vise, faits, arbres: [{ id, nom, vise, faits, manque: [{ nom, rang, vise, libre? }] }],
  //       aRetirer: [{ nom, rang, points }] }
  // faits : les points de la fiche que le build met au même endroit (rang plafonné au rang visé) ; manque : ses talents
  // pas encore au rang visé ; aRetirer : les talents de la fiche hors du build, ou au-delà du rang visé (points de trop).
  const cleTalent = (s) => String(s || '').toLowerCase().replace(/œ/g, 'oe').normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[’']/g, ' ').replace(/\s+/g, ' ').trim();
  function suiviBuild(p, id) {
    const h = (SPES_HYBRIDES[p.classe] || {})[id];
    if (!h || !Array.isArray(p.talents)) return null;
    const rangs = new Map(p.talents.map((t) => [cleTalent(t.nom), t.rang || 0]));
    const vises = new Map();
    const arbres = Object.entries(h.arbres).map(([arbre, talents]) => {
      let vise = 0, faits = 0;
      const manque = [];
      for (const [nom, v] of Object.entries(talents)) {
        const r = rangs.get(cleTalent(nom)) || 0;
        vises.set(cleTalent(nom), v);
        vise += v;
        faits += Math.min(r, v);
        if (r < v) manque.push({ nom, rang: r, vise: v, ...((h.libres || []).includes(nom) ? { libre: true } : {}) });
      }
      return { id: arbre, nom: NOMS_SPES[p.classe][arbre], vise, faits, manque };
    });
    const aRetirer = p.talents.filter((t) => (t.rang || 0) > (vises.get(cleTalent(t.nom)) || 0))
      .map((t) => ({ nom: t.nom, rang: t.rang, points: t.rang - (vises.get(cleTalent(t.nom)) || 0) }));
    const somme = (k) => arbres.reduce((s, a) => s + a[k], 0);
    return { nom: h.nom, vise: somme('vise'), faits: somme('faits'), arbres, aRetirer };
  }
  // Le rôle de la spé : « tank », « soins », « physique » ou « sorts »
  function role(p) {
    const w = poids(p);
    return w.tank ? 'tank' : estSoigneur(p) ? 'soins' : w.physique >= 0.5 ? 'physique' : 'sorts';
  }
  // À quel point l'équipement porté convient à la spé : sa valeur pour elle rapportée à celle des meilleurs objets
  // accessibles (choix.accessible), de 0 à 1 et un peu plus. Bijoux et reliques à part ; armes comptées ensemble (une
  // arme à deux mains contre une arme et une main gauche) ; chaque emplacement plafonné à 1,5 fois l'accessible, pour
  // qu'une pièce exceptionnelle ne masque pas le reste. Les bonus d'ensemble actifs s'ajoutent une fois chacun.
  function adequation(p, choix) {
    if (!Array.isArray(p.equipement) || !choix) return null;
    const w = poids(p);
    const porte = new Map(p.equipement.map((o) => [o.emplacement, o]));
    const acc = choix.accessible || {};
    const garde = (o) => !!o && GARDES.includes(o.type);
    let v = 0, total = 0;
    const ajouter = (portes, candidats) => {
      const va = candidats.reduce((s, c) => s + c.valeur, 0);
      if (!(va > 0)) return;
      total += va;
      v += Math.min(1.5 * va, portes.reduce((s, o) => s + valeurSeule(o, p, w, choix), 0));
    };
    for (const emp of ORDRE) {
      if (emp === 'weapon' || emp === 'offHand') continue;
      const c = acc[emp], o = porte.get(emp);
      if (c && !garde(c.objet) && !garde(o)) ajouter(o ? [o] : [], [c]);
    }
    ajouter(['weapon', 'offHand'].map((e) => porte.get(e)).filter((o) => o && !garde(o)),
      [acc.weapon, acc.offHand].filter((c) => c && !garde(c.objet)));
    v += valeurEnsembles(p.equipement, p, w);
    return total > 0 ? v / total : null;
  }

  // Les objets à améliorer pour chaque spé de la classe (page d'accueil), et la spé à montrer d'abord : celle qui a le
  // plus de points de talent, sauf quand l'équipement porté convient nettement mieux (ECART_ROLE) à une spé d'un autre
  // rôle. C'est la double spécialisation : l'armurerie ne montre que les talents actifs, et un druide farouche passé en
  // restauration pour soigner garde son cuir d'agilité. Sans aucun point de talent : la spé à laquelle l'équipement
  // convient le mieux. `p.specs` donne les points ([{ id, points }], voir combattant.js).
  // Les spés à plusieurs arbres (SPES_HYBRIDES) viennent après les arbres, avec les points de tous leurs arbres : montrées
  // d'abord d'office quand chacun de leurs arbres a son minimum de points, jamais sinon.
  //   → { defaut, specs: [{ id, nom, points, role, adequation, objets: { <emplacement>: objet de aAmeliorer } }] }
  const ECART_ROLE = 0.15;
  // La spé à montrer d'abord parmi specs ([{ id, points, role, adequation }], points de talents compris), voir ameliorationsParSpec
  function speDefaut(p, specs) {
    const points = new Map((p.specs || []).map((s) => [s.id, s.points || 0]));
    const hybrides = SPES_HYBRIDES[p.classe] || {};
    const suivie = specs.find((s) => hybrides[s.id]
      && Object.keys(hybrides[s.id].arbres).every((a) => (points.get(a) || 0) >= hybrides[s.id].minimum));
    if (suivie) return suivie.id;
    const arbres = specs.some((s) => !hybrides[s.id]) ? specs.filter((s) => !hybrides[s.id]) : specs;
    const mieux = (a, b) => ((b.adequation || 0) > (a.adequation || 0) ? b : a);
    const principale = arbres.filter((s) => s.points > 0).reduce((m, s) => (!m || s.points > m.points ? s : m), null);
    let defaut = principale || arbres.reduce(mieux);
    if (principale) {
      const seuilAutre = (principale.adequation || 0) + ECART_ROLE;
      const autres = arbres.filter((s) => s.role !== principale.role && (s.adequation || 0) >= seuilAutre);
      if (autres.length) defaut = autres.reduce(mieux);
    }
    return defaut.id;
  }
  function ameliorationsParSpec(p, d, seuil = SEUIL_AMELIORATION) {
    if (!d || !d.specs || !Array.isArray(p.equipement)) return null;
    const points = new Map((p.specs || []).map((s) => [s.id, s.points || 0]));
    const hybrides = SPES_HYBRIDES[p.classe] || {};
    const specs = [];
    for (const [id, nom] of spesDe(p.classe)) {
      if (!listesDe(d, p.classe, id)) continue;
      const q = { ...p, spec: id };
      const choix = choixBis(q, d);
      if (!choix) continue;
      const objets = {};
      for (const { emplacement, ...x } of aAmeliorer(q, choix, seuil)) objets[emplacement] = x;
      const pts = hybrides[id] ? Object.keys(hybrides[id].arbres).reduce((s, a) => s + (points.get(a) || 0), 0) : points.get(id) || 0;
      specs.push({ id, nom, points: pts, role: role(q), adequation: adequation(q, choix), objets,
        priorites: { jce: priorites(q), jcj: priorites(q, true) } });
    }
    if (!specs.length) return null;
    return { defaut: speDefaut(p, specs), specs };
  }

  // Factions JcJ de chaque champ de bataille, côté Alliance et côté Horde (id de l'armurerie sans « the- » en tête,
  // comparés avec slugFaction au nom anglais des sources des listes : « League of Arathor Honored, vendor in… »)
  const FACTIONS_CHAMPS = {
    arathi: { alliance: 'league-of-arathor', horde: 'defilers' },
    goulet: { alliance: 'silverwing-sentinels', horde: 'warsong-outriders' },
    sombrelance: { alliance: 'theramore-expeditionary-force', horde: 'darkspear-raiders' },
  };
  // L'équipement JcJ de chaque champ de bataille (verso JcJ des cartes) : parmi ce que vend le fournisseur de la
  // faction de la carte, du côté du personnage, ce qui améliore le plus son équipement porté, à son niveau et avec les
  // poids du champ de bataille (poidsJcj). Un objet n'est conseillé que s'il vaut au moins 10 % de plus que ce qu'il
  // remplace (JCJ_SEUIL) ; au plus JCJ_MAX par carte, du plus grand gain au plus petit, quelle que soit la réputation
  // demandée (`reputation` dit où en est le personnage). Un même objet existe pour plusieurs tranches : seul le
  // meilleur à son niveau est gardé. Bijoux et reliques à part, comme pour le « ! ». Un anneau du fournisseur remplace
  // d'abord son homonyme d'une tranche plus basse, puis le plus faible des anneaux portés ; une arme à deux mains
  // remplace l'arme et la main gauche, et une main gauche ne se conseille pas avec une arme à deux mains.
  //   → { arathi: [{ emplacement, emplacementNom, objet, gain, remplace, requis, reputation }], goulet: […], sombrelance: […] }
  const JCJ_MAX = 3;
  const JCJ_SEUIL = 0.9;
  function jcjParChamp(p, d) {
    if (!d || !d.specs || !Array.isArray(p.equipement)) return null;
    const r = reserve(d, p);
    if (!r) return null;
    const n = Math.min(60, p.niveau || 60);
    const horde = /horde/i.test(p.faction || '');
    const w = poidsJcj(p);
    const porteOk = portable(r, p, n);
    const reputations = Array.isArray(p.reputations) ? p.reputations : null;
    const connus = {};
    for (const o of p.equipement) if (o && o.id != null && d.objets[o.id]) connus[o.id] = d.objets[o.id];
    const val = (o) => valeurPortee(o, p, w, { connus });
    const porte = new Map(p.equipement.filter(Boolean).map((o) => [o.emplacement, o]));
    const garde = (o) => !!o && GARDES.includes(o.type);
    const meme = (o, x) => !!o && (o.id != null ? o.id === x.id : !!o.nom && o.nom === x.nom);
    const res = {};
    for (const [cle, f] of Object.entries(FACTIONS_CHAMPS)) {
      const faction = horde ? f.horde : f.alliance;
      // Les objets du fournisseur à chaque emplacement des listes, le meilleur de chaque nom, du meilleur au moins bon
      const vend = {};
      for (const [slot, liste] of Object.entries(r.parSlot)) {
        const m = new Map();
        for (const c of liste.values()) {
          if (!c.reputation || slugFaction(c.reputation.faction) !== faction || garde(c.objet) || !porteOk(slot, c.objet)) continue;
          const v = valeurObjet(c.objet, p, w);
          const x = m.get(c.objet.nom);
          if (!x || v > x.valeur) m.set(c.objet.nom, { ...c, valeur: v });
        }
        vend[slot] = [...m.values()].sort((a, b) => b.valeur - a.valeur);
      }
      const conseils = [];
      const conseiller = (emp, c, remplaces) => {
        const vr = remplaces.reduce((s, o) => s + val(o), 0);
        if (!(c.valeur > 0) || vr > JCJ_SEUIL * c.valeur) return false;
        const i = RANGS_REP.indexOf(c.reputation.rang);
        conseils.push({
          emplacement: emp, emplacementNom: NOMS_SLOTS[emp],
          objet: { id: c.objet.id, nom: c.objet.nom, icone: c.objet.icone, qualite: c.objet.qualite,
            niveauRequis: c.objet.niveauRequis ?? null, sousType: c.objet.sousType || null },
          gain: c.valeur - vr, ratio: vr / c.valeur, remplace: remplaces.map((o) => o.nom).filter(Boolean),
          requis: { rang: c.reputation.rang, nom: NOMS_REP[i] || c.reputation.rang },
          reputation: etatReputation(reputations, c.reputation),
        });
        return true;
      };
      for (const emp of ['head', 'neck', 'shoulder', 'back', 'chest', 'wrist', 'hand', 'waist', 'leg', 'foot', 'ranged']) {
        const o = porte.get(emp) || null, c = (vend[emp] || [])[0];
        if (c && !garde(o) && !meme(o, c.objet)) conseiller(emp, c, o ? [o] : []);
      }
      // Anneaux
      const libres = (vend.finger || []).slice();
      const autres = [];
      for (const emp of ['leftFinger', 'rightFinger']) {
        const o = porte.get(emp) || null;
        const i = o ? libres.findIndex((c) => c.objet.nom === o.nom) : -1;
        if (i < 0) { autres.push({ emp, o, v: val(o) }); continue; }
        const [c] = libres.splice(i, 1);
        if (!meme(o, c.objet)) conseiller(emp, c, [o]);
      }
      autres.sort((a, b) => a.v - b.v).forEach((a, i) => { if (libres[i]) conseiller(a.emp, libres[i], a.o ? [a.o] : []); });
      // Armes
      const main = porte.get('weapon') || null, gauche = porte.get('offHand') || null;
      const deuxMains = (o) => !!o && o.type === 'TWOHWEAPON';
      const enMain = (c) => (deuxMains(c.objet) ? [main, gauche] : [main]).filter((o) => o && !garde(o));
      const armes = (vend.weapon || []).filter((c) => !meme(main, c.objet))
        .map((c) => ({ c, gain: c.valeur - enMain(c).reduce((s, o) => s + val(o), 0) })).sort((a, b) => b.gain - a.gain);
      const arme = armes.find((a) => conseiller('weapon', a.c, enMain(a.c)));
      const mg = (vend.offHand || []).find((c) => !meme(gauche, c.objet) && !(arme && arme.c.objet.id === c.objet.id));
      if (mg && !garde(gauche) && !(arme ? deuxMains(arme.c.objet) : deuxMains(main))) conseiller('offHand', mg, gauche ? [gauche] : []);
      res[cle] = conseils.sort((a, b) => b.gain - a.gain).slice(0, JCJ_MAX);
    }
    return res;
  }
  // Ce qu'un donjon ou un raid laisse d'utile au personnage (« Partir en donjon », roster.js) : parmi les objets des listes dont
  // garder(entrée) dit la provenance, ceux qu'il peut porter, à `avance` niveaux près, et qui valent au moins 10 % de plus que ce
  // qu'ils remplacent (JCJ_SEUIL) : le plus faible de ses anneaux, l'arme et la main gauche pour une arme à deux mains. Bijoux et
  // reliques, dont l'effet ne s'évalue pas : seulement ceux des listes de la spé, sans gain. Une récompense par quête, la meilleure ;
  // rien de plus léger que l'armure de la classe pour un tank.
  //   → [{ objet, emplacement, emplacementNom, provenance, gain, plus, remplace: [noms], bis, rangRaid?, jeton?, chance? }]
  // gain : 0,35 pour 35 % de mieux, null sans rien à comparer ; plus : l'écart de valeur, qui range la liste ; bis : le BiS de choix.
  function butinUtile(p, d, choix, garder, avance = 0) {
    const r = choix && d && d.specs && Array.isArray(p.equipement) ? reserve(d, p) : null;
    if (!r) return [];
    const n = Math.min(60, (p.niveau || 60) + avance), w = poidsObjectif(p), porteOk = portable(r, p, n);
    const porte = new Map(p.equipement.filter(Boolean).map((o) => [o.emplacement, o]));
    const val = (o) => valeurPortee(o, p, w, choix), garde = (o) => !!o && GARDES.includes(o.type);
    const main = porte.get('weapon'), gauche = porte.get('offHand'), deuxMains = (o) => !!o && o.type === 'TWOHWEAPON';
    const doigt = SLOTS.finger.map((e) => porte.get(e)).sort((a, b) => val(a) - val(b))[0];
    const bis = new Set(Object.values(choix.bis).filter(Boolean).map((c) => c.objet.id));
    const res = new Map();
    for (const [slot, liste] of Object.entries(r.parSlot)) {
      for (const c of liste.values()) {
        const provenance = garder(c);
        if (!provenance || estJcj(c) || !porteOk(slot, c.objet) || p.equipement.some((o) => o && memeObjet(o, c.objet)) || !duRole(c.objet, p, w, c.propre)) continue;
        if (w.tank && armureLegere(c.objet, p.classe, n)) continue;
        if (slot === 'offHand' && deuxMains(main)) continue;
        const effet = garde(c.objet);
        if (effet && !c.propre) continue;
        const remplaces = effet ? [] : (slot === 'finger' ? [doigt] : slot === 'weapon' && deuxMains(c.objet) ? [main, gauche] : [porte.get(slot)]).filter((o) => o && !garde(o));
        const v = valeurObjet(c.objet, p, w), vr = remplaces.reduce((s, o) => s + val(o), 0);
        if (!effet && (v < 1 || vr > JCJ_SEUIL * v)) continue;
        const cle = c.quete != null ? `q${c.quete}` : c.objet.id, plus = effet ? 0 : v - vr, deja = res.get(cle);
        if (deja && deja.plus >= plus) continue;
        const o = c.objet;
        res.set(cle, { objet: { id: o.id, nom: o.nom, icone: o.icone, qualite: o.qualite, niveauRequis: o.niveauRequis ?? null },
          emplacement: slot, emplacementNom: NOMS_SLOTS[slot] || NOMS_SLOTS[SLOTS[slot][0]].replace(/ \d$/, ''), provenance,
          gain: !effet && vr > 1 ? v / vr - 1 : null, plus, remplace: remplaces.map((x) => x.nom).filter(Boolean), bis: bis.has(o.id),
          ...(c.rangRaid ? { rangRaid: c.rangRaid } : {}), ...(c.jeton ? { jeton: c.jeton } : {}), ...(c.chance != null ? { chance: c.chance } : {}) });
      }
    }
    return [...res.values()].sort((a, b) => b.plus - a.plus || (a.rangRaid || 99) - (b.rangRaid || 99));
  }

  // L'équipement conseillé de chaque spé de la classe (verso JcJ des cartes, jcjParChamp) et, pour une spé à plusieurs
  // arbres, où en sont les talents de la fiche (suiviBuild) :
  //   → [{ id, nom, conseils: { arathi: […], … }, build? }], ou null sans liste pour la classe
  function jcjParSpec(p, d) {
    if (!d || !d.specs) return null;
    const res = [];
    for (const [id, nom] of spesDe(p.classe)) {
      if (!listesDe(d, p.classe, id)) continue;
      const conseils = jcjParChamp({ ...p, spec: id }, d);
      if (!conseils) continue;
      const build = suiviBuild(p, id);
      res.push(build ? { id, nom, conseils, build } : { id, nom, conseils });
    }
    return res;
  }

  const Equipement = {
    PALIERS, EMPLACEMENTS, QUALITES, NOMS_QUALITE, GARDES, TRANCHES, budget, niveauObjet, analyser, profilPalier, statsPortees, dpsArme,
    choixBis, duRole, deLaClasse, armureDe, armureLegere, estJcj, sourceHtml, sourceFr, sourceDeFaction, profilObjets, analyserBis, lignesSansConseil, valeurObjet, valeurEnsemble, poids, iconeObjet, aAmeliorer, SEUIL_AMELIORATION, estOutil,
    NOMS_SPES, SPES_HYBRIDES, suiviBuild, role, adequation, speDefaut, ameliorationsParSpec, butinUtile,
    RANGS_REP, TAILLES_REP, NOMS_REP, reputationDe, slugFaction, positionRep, etatReputation,
    poidsJcj, poidsObjectif, OBJECTIFS, priorites, FACTIONS_CHAMPS, jcjParChamp, jcjParSpec,
  };
  racine.Equipement = Equipement;
  if (typeof module !== 'undefined' && module.exports) module.exports = Equipement;
})(typeof window !== 'undefined' ? window : globalThis);
