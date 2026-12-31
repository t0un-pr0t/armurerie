/*
 * Un groupe face à un donjon ou un raid (pages « Partir en donjon » et « Partir en raid ») : ce que chaque classe apporte à son
 * niveau, les forces et les faiblesses du groupe, et de quoi le compléter.
 *   membre : { cle, nom, niveau, classe, talents: [noms], specs: [{ id, nom, points, role, pre, bis }], defaut, spec, vu } ;
 *   role : 'tank', 'soins', 'physique' ou 'sorts' (Equipement.role) ; pre, bis : part du pré-BiS et du BiS portée.
 * Niveaux et noms des sorts : tables du jeu (SpellLevels, SpellName, 31 décembre 2026). Fonctionne dans Node et le navigateur.
 */
(function (racine) {
  'use strict';

  // Un sort : [classe, niveau, nom, icône, { talent, tank (vrai : en tank seulement, faux : jamais), genres, note }]. Le premier
  // que le personnage possède compte.
  const TOUS = ['humanoides', 'betes', 'morts', 'demons', 'elementaires', 'draconiens', 'mecaniques'];
  const OUTILS = {
    interruption: { nom: 'Interruption', manque: 'Aucune interruption', pourquoi: 'Les soins et les gros sorts ennemis passent.', icone: 'ability_kick', sorts: [
      ['voleur', 12, 'Coup de pied', 'ability_kick'], ['chaman', 4, 'Horion de terre', 'spell_nature_earthshock'],
      ['guerrier', 38, 'Volée de coups', 'inv_gauntlets_04', { tank: false }], ['guerrier', 12, 'Coup de bouclier', 'ability_warrior_shieldbash'],
      ['mage', 24, 'Contresort', 'spell_frost_iceshock'], ['demoniste', 36, 'Verrou magique', 'spell_shadow_mindrot', { note: 'chasseur corrompu' }],
      ['druide', 10, 'Charge farouche', 'ability_hunter_pet_bear', { talent: true, note: 'en ours' }], ['pretre', 10, 'Silence', 'spell_shadow_impphaseshift', { talent: true }]] },
    magie: { nom: 'Dissipation de la magie', manque: 'Personne ne dissipe la magie', icone: 'spell_holy_dispelmagic', sorts: [
      ['pretre', 18, 'Dissipation de la magie', 'spell_holy_dispelmagic'], ['paladin', 42, 'Épuration', 'spell_holy_renew'],
      ['demoniste', 30, 'Dévorer la magie', 'spell_nature_purge', { note: 'chasseur corrompu' }]] },
    poison: { nom: 'Soin du poison', manque: 'Personne ne soigne le poison', icone: 'spell_nature_nullifypoison', sorts: [
      ['chaman', 22, 'Totem de Purification du poison', 'spell_nature_poisoncleansingtotem'], ['chaman', 16, 'Guérison du poison', 'spell_nature_nullifypoison'],
      ['paladin', 8, 'Purification', 'spell_holy_purify'], ['druide', 14, 'Guérison du poison', 'spell_nature_nullifypoison']] },
    maladie: { nom: 'Soin des maladies', manque: 'Personne ne soigne les maladies', icone: 'spell_holy_nullifydisease', sorts: [
      ['pretre', 14, 'Guérison des maladies', 'spell_holy_nullifydisease'], ['paladin', 8, 'Purification', 'spell_holy_purify'],
      ['chaman', 22, 'Guérison des maladies', 'spell_nature_removedisease']] },
    malediction: { nom: 'Levée des malédictions', manque: 'Personne ne lève les malédictions', icone: 'spell_holy_removecurse', sorts: [
      ['mage', 18, 'Délivrance de la malédiction mineure', 'spell_nature_removecurse'], ['druide', 24, 'Délivrance de la malédiction', 'spell_holy_removecurse']] },
    purge: { nom: 'Purge des ennemis', manque: 'Personne ne purge les ennemis', icone: 'spell_nature_purge', sorts: [
      ['chaman', 12, 'Expiation', 'spell_nature_purge'], ['pretre', 18, 'Dissipation de la magie', 'spell_holy_dispelmagic'],
      ['demoniste', 30, 'Dévorer la magie', 'spell_nature_purge', { note: 'chasseur corrompu' }], ['guerrier', 10, 'Heurt de bouclier', 'inv_shield_05', { talent: true }]] },
    frenesie: { nom: 'Tir tranquillisant', manque: 'Pas de Tir tranquillisant', icone: 'spell_nature_drowsy', sorts: [
      ['chasseur', 60, 'Tir tranquillisant', 'spell_nature_drowsy', { note: 'à apprendre sur Mortebrise' }]] },
    peur: { nom: 'Contre la peur', manque: 'Rien contre la peur', icone: 'spell_nature_tremortotem', sorts: [
      ['chaman', 18, 'Totem de Séisme', 'spell_nature_tremortotem'], ['pretre', 20, 'Gardien de peur', 'spell_holy_excorcism']] },
    entraves: { nom: 'Contre les morts-vivants', manque: 'Rien pour écarter un mort-vivant', icone: 'spell_nature_slow', sorts: [
      ['pretre', 20, 'Entraves des morts-vivants', 'spell_nature_slow'], ['paladin', 24, 'Renvoi des morts-vivants', 'spell_holy_turnundead']] },
    controle: { nom: 'Contrôle', manque: 'Aucun contrôle', pourquoi: 'Chaque paquet se prend en entier.', icone: 'spell_nature_polymorph', sorts: [
      ['mage', 8, 'Métamorphose', 'spell_nature_polymorph', { genres: ['humanoides', 'betes'] }], ['pretre', 20, 'Entraves des morts-vivants', 'spell_nature_slow', { genres: ['morts'] }],
      ['chasseur', 20, 'Piège givrant', 'spell_frost_chainsofice', { genres: TOUS }], ['voleur', 10, 'Assommer', 'ability_sap', { genres: ['humanoides'], note: 'avant le combat' }],
      ['demoniste', 28, 'Bannir', 'spell_shadow_cripple', { genres: ['demons', 'elementaires'] }], ['demoniste', 26, 'Séduction', 'spell_shadow_mindsteal', { genres: ['humanoides'], note: 'succube' }],
      ['druide', 18, 'Hibernation', 'spell_nature_sleep', { genres: ['betes', 'draconiens'] }], ['paladin', 10, 'Repentir', 'spell_holy_prayerofhealing', { genres: ['humanoides'], talent: true }]] },
    resurrection: { nom: 'Résurrection', manque: 'Personne ne ressuscite', pourquoi: 'Chaque mort revient à pied depuis le cimetière.', icone: 'spell_holy_resurrection', sorts: [
      ['pretre', 10, 'Résurrection', 'spell_holy_resurrection'], ['paladin', 12, 'Rédemption', 'spell_holy_resurrection'], ['chaman', 12, 'Esprit ancestral', 'spell_nature_regenerate'],
      ['druide', 12, 'Ressusciter', 'spell_holy_resurrection']] },
    renaissance: { nom: 'Résurrection en plein combat', manque: 'Aucune résurrection en combat', icone: 'spell_nature_reincarnation', sorts: [
      ['druide', 20, 'Renaissance', 'spell_nature_reincarnation'], ['demoniste', 18, 'Pierre d’âme', 'inv_misc_orb_04']] },
    zone: { nom: 'Dégâts de zone', manque: 'Peu de dégâts de zone', icone: 'spell_frost_icestorm', sorts: [
      ['mage', 20, 'Blizzard', 'spell_frost_icestorm'], ['demoniste', 20, 'Pluie de feu', 'spell_shadow_rainoffire'], ['chasseur', 40, 'Salve', 'ability_marksmanship'],
      ['chasseur', 18, 'Flèches multiples', 'ability_upgrademoonglaive'], ['guerrier', 36, 'Tourbillon', 'ability_whirlwind', { tank: false }],
      ['voleur', 10, 'Déluge de lames', 'ability_warrior_punishingblow', { talent: true }], ['paladin', 20, 'Consécration', 'spell_holy_innerfire', { tank: true }],
      ['druide', 16, 'Balayage', 'inv_misc_monsterclaw_03', { tank: true }]] },
    ralentissement: { nom: 'Ralentissements', manque: 'Personne ne ralentit', icone: 'spell_frost_frostbolt02', sorts: [
      ['mage', 4, 'Éclair de givre', 'spell_frost_frostbolt02'], ['chasseur', 8, 'Trait de choc', 'spell_frost_stun'], ['chaman', 20, 'Horion de givre', 'spell_frost_frostshock'],
      ['guerrier', 8, 'Brise-genou', 'ability_shockwave'], ['voleur', 20, 'Poison affaiblissant', 'ability_poisonsting']] },
    etourdissement: { nom: 'Étourdissements', manque: 'Personne n’étourdit', icone: 'ability_rogue_kidneyshot', sorts: [
      ['voleur', 30, 'Aiguillon perfide', 'ability_rogue_kidneyshot'], ['paladin', 8, 'Marteau de la justice', 'spell_holy_sealofmight'],
      ['druide', 14, 'Sonner', 'ability_druid_bash', { note: 'en ours' }], ['guerrier', 10, 'Bourrasque', 'ability_thunderbolt', { talent: true }]] },
    ombre: { nom: 'Résistance à l’Ombre', manque: 'Sans résistance à l’Ombre', icone: 'spell_shadow_antishadow', sorts: [
      ['pretre', 30, 'Protection contre l’Ombre', 'spell_shadow_antishadow'], ['paladin', 28, 'Aura de résistance à l’Ombre', 'spell_shadow_sealofkings']] },
    givre: { nom: 'Résistance au Givre', manque: 'Sans résistance au Givre', icone: 'spell_frostresistancetotem_01', sorts: [
      ['paladin', 32, 'Aura de résistance au Givre', 'spell_frost_wizardmark'], ['chaman', 24, 'Totem de résistance au Givre', 'spell_frostresistancetotem_01']] },
    feu: { nom: 'Résistance au Feu', manque: 'Sans résistance au Feu', icone: 'spell_fireresistancetotem_01', sorts: [
      ['paladin', 36, 'Aura de résistance au Feu', 'spell_fire_sealoffire'], ['chaman', 28, 'Totem de résistance au Feu', 'spell_fireresistancetotem_01']] },
    nature: { nom: 'Résistance à la Nature', manque: 'Sans résistance à la Nature', icone: 'spell_nature_natureresistancetotem', sorts: [
      ['chasseur', 46, 'Aspect de la nature', 'spell_nature_protectionformnature'], ['chaman', 30, 'Totem de résistance à la Nature', 'spell_nature_natureresistancetotem']] },
  };
  // Les améliorations qu'une classe pose sur les autres ; raid : son absence se dit dans un raid
  const AMELIORATIONS = {
    robustesse: { nom: 'Robustesse', raid: true, sorts: [['pretre', 1, 'Mot de pouvoir : Robustesse', 'spell_holy_wordfortitude']] },
    fauve: { nom: 'Marque du fauve', raid: true, sorts: [['druide', 1, 'Marque du fauve', 'spell_nature_regeneration']] },
    intelligence: { nom: 'Intelligence des arcanes', raid: true, sorts: [['mage', 1, 'Intelligence des arcanes', 'spell_holy_magicalsentry']] },
    rois: { nom: 'Bénédiction des rois', raid: true, sorts: [['paladin', 20, 'Bénédiction des rois', 'spell_magic_magearmor']] },
    puissance: { nom: 'Cri de guerre', sorts: [['guerrier', 1, 'Cri de guerre', 'ability_warrior_battleshout']] },
    benediction: { nom: 'Bénédiction de puissance', sorts: [['paladin', 4, 'Bénédiction de puissance', 'spell_holy_fistofjustice']] },
    totems: { nom: 'Totems de chaman', raid: true, sorts: [['chaman', 32, 'Totem Furie-des-vents', 'spell_nature_windfury'], ['chaman', 10, 'Totem de Force de la Terre', 'spell_nature_earthbindtotem']] },
    esprit: { nom: 'Esprit divin', sorts: [['pretre', 30, 'Esprit divin', 'spell_holy_divinespirit']] },
    precision: { nom: 'Aura de précision', sorts: [['chasseur', 10, 'Aura de précision', 'ability_trueshot', { talent: true }]] },
    meute: { nom: 'Chef de la meute', sorts: [['druide', 10, 'Chef de la meute', 'spell_nature_unyeildingstamina', { talent: true }]] },
    innervation: { nom: 'Innervation', sorts: [['druide', 40, 'Innervation', 'spell_nature_lightning']] },
    pierres: { nom: 'Pierres de soins', raid: true, sorts: [['demoniste', 10, 'Pierre de soins', 'inv_stone_04']] },
  };
  const INVOCATION = ['demoniste', 20, 'Rituel d’invocation', 'spell_shadow_twilight'];
  // Qui soigne au besoin sans en avoir la spécialisation
  const SOIN_APPOINT = ['druide', 'chaman', 'paladin', 'pretre'];
  const NOMS_CLASSES = { guerrier: 'guerrier', paladin: 'paladin', chasseur: 'chasseur', voleur: 'voleur', pretre: 'prêtre', chaman: 'chaman', mage: 'mage', demoniste: 'démoniste', druide: 'druide' };

  const cleNom = (s) => String(s || '').toLowerCase().replace(/œ/g, 'oe').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’']/g, ' ').replace(/\s+/g, ' ').trim();
  const groupes = [...Object.values(OUTILS), ...Object.values(AMELIORATIONS)];
  // Les talents dont dépend un outil : les seuls que la page ait besoin de connaître
  const TALENTS = [...new Set(groupes.flatMap((g) => g.sorts).filter((s) => s[4]?.talent).map((s) => s[2]))];
  const talentUtile = (nom) => TALENTS.some((t) => cleNom(t) === cleNom(nom));

  const specDe = (m) => (m.specs || []).find((s) => s.id === m.spec) || (m.specs || []).find((s) => s.id === m.defaut) || (m.specs || [])[0] || null;
  const roleDe = (m) => specDe(m)?.role || (['guerrier', 'voleur', 'paladin', 'chasseur', 'chaman', 'druide'].includes(m.classe) ? 'physique' : 'sorts');
  // La place dans le groupe : 'tank', 'soins' ou 'degats'
  const placeDe = (m) => { const r = roleDe(m); return r === 'tank' || r === 'soins' ? r : 'degats'; };
  const aDistance = (m) => m.classe === 'chasseur' || ['sorts', 'soins'].includes(roleDe(m));
  function sortDe(m, sorts, genres) {
    const tank = roleDe(m) === 'tank';
    for (const [classe, niveau, nom, icone, plus = {}] of sorts) {
      if (classe !== m.classe || (m.niveau || 0) < niveau || (plus.tank !== undefined && plus.tank !== tank)) continue;
      if (plus.talent && !(m.talents || []).some((t) => cleNom(t) === cleNom(nom))) continue;
      if (genres && !(plus.genres || []).some((g) => genres.includes(g))) continue;
      return { nom, icone, note: plus.note || null };
    }
    return null;
  }
  // Qui possède cet outil : [{ cle, nom, sort, icone, note }]
  const quiPeut = (membres, sorts, genres) => membres.map((m) => ({ m, s: sortDe(m, sorts, genres) })).filter((x) => x.s)
    .map(({ m, s }) => ({ cle: m.cle, nom: m.nom, sort: s.nom, icone: s.icone, note: s.note }));
  const couvre = (membres, outil, lieu) => quiPeut(membres, OUTILS[outil].sorts, outil === 'controle' && lieu?.ennemis ? lieu.ennemis : null);

  const pct = (x) => `${Math.round(x * 100)} %`;
  const liste = (xs, et = 'et') => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} ${et} ${xs[xs.length - 1]}`);
  const majuscule = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const NOMBRES = ['aucun', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix'];
  const compte = (n, un, des) => `${NOMBRES[n] || n} ${n > 1 ? des : un}`;
  const enPlaces = (n) => (n > 1 ? compte(n, '', 'places') : 'une place');
  const prenom = (m) => String(m.nom || '').split(' ')[0];

  // Les places du lieu et ce qu'il en reste : { tank, soins, melee, distance, degats, total, taille, libres: [rôles], manque }
  function places(membres, lieu) {
    const par = { tank: 0, soins: 0, degats: 0 };
    let melee = 0, distance = 0;
    for (const m of membres) { const p = placeDe(m); par[p]++; if (p === 'degats') { if (aDistance(m)) distance++; else melee++; } }
    const reste = Math.max(0, lieu.taille - membres.length);
    const t = Math.min(reste, Math.max(0, lieu.tanks[0] - par.tank)), s = Math.min(reste - t, Math.max(0, lieu.soigneurs[0] - par.soins));
    const libres = [...Array(t).fill('tank'), ...Array(s).fill('soins'), ...Array(reste - t - s).fill('degats')];
    const manque = [t && compte(t, 'tank', 'tanks'), s && compte(s, 'soigneur', 'soigneurs')].filter(Boolean);
    return { ...par, melee, distance, total: membres.length, taille: lieu.taille, libres, enTrop: Math.max(0, membres.length - lieu.taille),
      manque: manque.length ? `il manque ${liste(manque)}` : null };
  }

  // Ce que demande le lieu, une fois par outil : [{ outil, pour, texte, utile }], du donjon entier ou des boss du raid
  function demandesDe(lieu) {
    const d = (lieu.besoins || []).map(([outil, qui, texte, utile]) => ({ outil, pour: qui, texte: `${majuscule(qui)} : ${texte.charAt(0).toLowerCase()}${texte.slice(1)}`, utile: !!utile, boss: 1 }));
    const par = new Map();
    for (const b of lieu.boss || []) for (const o of b.besoins || []) if (o !== 'distance') par.set(o, [...(par.get(o) || []), b.nom]);
    for (const [outil, boss] of par) {
      const pour = boss.length > 2 ? `${boss.length} boss, dont ${boss[0]}` : liste(boss);
      d.push({ outil, pour, texte: `Il en faut pour ${pour}.`, utile: false, boss: boss.length });
    }
    return d;
  }

  // Les forces et les faiblesses du groupe dans ce lieu, de la plus à la moins importante : { places, forces, faiblesses }.
  // Chacune : { cle, titre, texte, icone, qui: [cles], poids, gravite (faiblesses : 3 bloquant, 2 gênant, 1 utile) }.
  // Sans personne, les faiblesses sont ce que le lieu demande.
  const FAIBLE = 0.5, BON = 0.75;
  function analyser(membres, lieu) {
    const p = places(membres, lieu), forces = [], faiblesses = [], raid = lieu.taille > 5;
    const force = (cle, poids, titre, texte, icone, qui = []) => forces.push({ cle, poids, titre, texte, icone, qui });
    const faible = (cle, gravite, poids, titre, texte, icone, qui = []) => faiblesses.push({ cle, gravite, poids: gravite * 100 + poids, titre, texte, icone, qui });
    const fini = () => ({ places: p, forces: forces.sort((a, b) => b.poids - a.poids), faiblesses: faiblesses.sort((a, b) => b.poids - a.poids) });
    const cles = (xs) => xs.map((x) => x.cle), demandes = demandesDe(lieu);
    if (!membres.length) {
      for (const d of demandes) faible(`besoin-${d.outil}`, d.utile ? 1 : 2, d.boss, OUTILS[d.outil].nom, d.texte, OUTILS[d.outil].icone);
      return fini();
    }
    // Des noms, puis « 3 autres » ; ce que chacun fait, regroupé par sort : « Coup de pied (Ael) · Horion de terre (Bran et Cyr) »
    const nommer = (xs, max, f = prenom) => liste(xs.length > max ? [...xs.slice(0, max - 1).map(f), `${xs.length - max + 1} autres`] : xs.map(f));
    const faire = (xs) => {
      const par = new Map();
      for (const x of xs) par.set(x.sort, [...(par.get(x.sort) || []), x]);
      const l = [...par].map(([sort, ys]) => `${sort} (${nommer(ys, 3)}${ys[0].note ? `, ${ys[0].note}` : ''})`);
      return l.length > 3 ? `${l.slice(0, 3).join(' · ')} et d’autres` : l.join(' · ');
    };
    const de = (place) => membres.filter((m) => placeDe(m) === place);

    // Rôles et places
    const [t0, t1] = lieu.tanks, [s0, s1] = lieu.soigneurs;
    if (p.tank < t0) faible('tank', 3, 99, p.tank ? `Il manque ${compte(t0 - p.tank, 'tank', 'tanks')}` : 'Pas de tank', 'Guerrier ou paladin en protection, druide en ours.', 'ability_warrior_defensivestance');
    if (p.soins < s0) faible('soins', 3, 98, p.soins ? `Il manque ${compte(s0 - p.soins, 'soigneur', 'soigneurs')}` : 'Pas de soigneur', s1 > s0 ? `Comptez ${s0} à ${s1} soigneurs.` : 'Prêtre, paladin, chaman ou druide.', 'spell_holy_flashheal');
    if (p.enTrop) faible('trop', 3, 97, `${majuscule(compte(p.enTrop, 'personnage', 'personnages'))} de trop`, `On y entre à ${lieu.taille} au plus.`, 'inv_misc_groupneedmore');
    if (p.tank > t1) faible('tanks', 1, 60, `${majuscule(compte(p.tank, 'tank', 'tanks'))} pour ${enPlaces(t1)}`, 'L’un d’eux serait plus utile en dégâts.', 'ability_warrior_defensivestance', cles(de('tank')));
    if (p.soins > s1) faible('soigneurs', 1, 59, `${majuscule(compte(p.soins, 'soigneur', 'soigneurs'))} pour ${enPlaces(s1)}`, 'L’un d’eux serait plus utile en dégâts.', 'spell_holy_flashheal', cles(de('soins')));
    if (!p.libres.length && !p.enTrop && p.tank >= t0 && p.soins >= s0) {
      force('complet', 100, 'Groupe complet', `${majuscule(compte(p.tank, 'tank', 'tanks'))}, ${compte(p.soins, 'soigneur', 'soigneurs')}, ${compte(p.melee, 'en mêlée', 'en mêlée')} et ${compte(p.distance, 'à distance', 'à distance')}.`, 'inv_misc_groupneedmore', cles(membres));
    }

    // Niveaux
    const [bas, haut] = lieu.niveaux, entree = lieu.entree || (lieu.raid ? bas : 1), avecNiveau = (m) => `${prenom(m)} (${m.niveau})`;
    const dehors = membres.filter((m) => m.niveau < entree), jeunes = membres.filter((m) => m.niveau >= entree && m.niveau < bas), grands = membres.filter((m) => m.niveau > haut + 2);
    if (dehors.length) faible('entree', 3, 96, dehors.length > 1 ? `${dehors.length} ne peuvent pas entrer` : `${prenom(dehors[0])} ne peut pas entrer`, `Niveau ${entree} demandé : ${nommer(dehors, 4, avecNiveau)}.`, 'inv_misc_key_03', cles(dehors));
    if (jeunes.length) faible('niveau', 2, 90, 'Un peu juste en niveau', `${nommer(jeunes, 4, avecNiveau)}, pour des ennemis de ${bas} à ${haut}.`, 'spell_chargenegative', cles(jeunes));
    if (grands.length) faible('grand', 1, 40, 'Au-dessus du donjon', `${nommer(grands, 4, avecNiveau)} : à ce niveau, il ne rapporte plus grand-chose.`, 'spell_chargepositive', cles(grands));

    // Ce que le lieu demande, puis ce qui sert partout
    const vus = new Set(demandes.map((d) => d.outil));
    for (const d of demandes) {
      const x = couvre(membres, d.outil, lieu), out = OUTILS[d.outil];
      if (x.length) force(`besoin-${d.outil}`, (d.utile ? 60 : 85) + d.boss, out.nom, `${faire(x)}. Pour ${d.pour}.`, x[0].icone, cles(x));
      else faible(`besoin-${d.outil}`, d.utile ? 1 : 2, (d.utile ? 45 : 70) + d.boss, out.manque, d.texte, out.icone);
    }
    for (const [o, gravite, poids] of [['interruption', 1, 70], ['controle', 1, 68], ['resurrection', 2, 62], ['renaissance', 0, 50], ['zone', 0, 45]]) {
      if (vus.has(o) || (o === 'controle' && lieu.taille > 10)) continue;
      const x = couvre(membres, o, lieu), out = OUTILS[o];
      if (x.length) force(o, poids, out.nom, `${faire(x)}.`, x[0].icone, cles(x));
      else if (gravite && membres.length >= 4) faible(o, gravite, poids, out.manque, out.pourquoi, out.icone);
    }
    const autres = raid ? [] : [['poison', 'poison'], ['maladie', 'maladies'], ['malediction', 'malédictions'], ['magie', 'magie']].filter(([o]) => !vus.has(o)).map(([o, nom]) => ({ nom, x: couvre(membres, o, lieu) })).filter((y) => y.x.length);
    if (autres.length) force('dissipations', 40, 'Dissipations', `${majuscule(liste(autres.map((y) => y.nom)))}.`, autres[0].x[0].icone, [...new Set(autres.flatMap((y) => cles(y.x)))]);

    // Améliorations, et route jusqu'à l'entrée
    const am = Object.values(AMELIORATIONS).map((a) => ({ a, x: quiPeut(membres, a.sorts) })), la = am.filter((y) => y.x.length), sans = am.filter((y) => raid && y.a.raid && !y.x.length);
    if (la.length) force('ameliorations', 58, 'Améliorations', `${la.slice(0, 5).map((y) => y.a.nom).join(', ')}${la.length > 5 ? ` et ${la.length - 5} de plus` : ''}.`, la[0].x[0].icone, [...new Set(la.flatMap((y) => cles(y.x)))]);
    if (sans.length) faible('ameliorations', 1, 56, 'Des améliorations manquent', `${sans.map((y) => `${y.a.nom} (${NOMS_CLASSES[y.a.sorts[0][0]]})`).join(', ')}.`, sans[0].a.sorts[0][3]);
    if (lieu.terre && membres.some((m) => m.faction && m.faction.toLowerCase() !== lieu.terre)) {
      const inv = quiPeut(membres, [INVOCATION]), chez = `L’entrée est en terre ${lieu.terre === 'horde' ? 'de la Horde' : 'de l’Alliance'}, ${/^Clairières/.test(lieu.zone) ? 'dans les' : 'à'} ${lieu.zone}.`;
      if (inv.length) force('invocation', 48, 'Rituel d’invocation', `${nommer(inv, 3)} peut y appeler les autres, à trois sur place. ${chez}`, INVOCATION[3], cles(inv));
      else faible('terre', 1, 52, 'Une route dangereuse', chez, 'inv_banner_03');
    }

    // Équipement et talents
    const notes = membres.map((m) => ({ m, pre: specDe(m)?.pre })).filter((x) => x.pre != null), cle = (x) => placeDe(x.m) !== 'degats';
    const part = (x) => `${prenom(x.m)} (${cle(x) ? `${placeDe(x.m) === 'tank' ? 'tank' : 'soigneur'}, ` : ''}${pct(x.pre)})`;
    const legers = notes.filter((x) => x.pre < FAIBLE).sort((a, b) => cle(b) - cle(a) || a.pre - b.pre), forts = notes.filter((x) => x.pre >= BON).sort((a, b) => b.pre - a.pre);
    if (legers.length) faible('stuff', legers.some(cle) ? 2 : 1, 60, 'Équipement léger', `${nommer(legers, 4, part)} : ${legers.length > 1 ? 'leur' : 'sa'} part du pré-BiS.`, 'inv_chest_chain_05', legers.map((x) => x.m.cle));
    if (forts.length) force('stuff', 56, forts.length > 1 ? 'Bien équipés' : 'Bien équipé', `${nommer(forts, 4, part)} : ${forts.length > 1 ? 'leur' : 'sa'} part du pré-BiS.`, 'inv_chest_plate16', forts.map((x) => x.m.cle));
    const libres = membres.filter((m) => m.pointsLibres > 0);
    if (libres.length) faible('talents', 1, 57, 'Des talents à poser', `${nommer(libres, 4, (m) => `${prenom(m)} (${m.pointsLibres} ${m.pointsLibres > 1 ? 'points' : 'point'})`)}.`, 'inv_misc_book_09', cles(libres));

    // Équilibre
    if ((lieu.boss || []).some((b) => (b.besoins || []).includes('distance'))) {
      const texte = `${p.distance} à distance, ${p.melee} en mêlée : elle passe une partie du combat en l’air.`;
      if (p.distance && p.distance >= p.melee) force('distance', 57, 'Assez de distance', texte, 'ability_marksmanship', cles(membres.filter((m) => placeDe(m) === 'degats' && aDistance(m))));
      else if (membres.length > 4) faible('distance', 2, 62, 'Trop peu de distance', texte, 'ability_marksmanship');
    } else if (p.degats > 2 && p.melee > p.distance + (raid ? 1 : 2)) {
      faible('melee', 1, 45, 'Beaucoup de mêlée', `${p.melee} en mêlée, ${p.distance} à distance : plus de monde au contact, donc plus de dégâts à soigner.`, 'inv_sword_27', cles(membres.filter((m) => placeDe(m) === 'degats' && !aDistance(m))));
    }
    const appoint = raid ? [] : membres.filter((m) => placeDe(m) === 'degats' && SOIN_APPOINT.includes(m.classe));
    if (appoint.length) force('appoint', 42, 'Soins d’appoint', `${nommer(appoint, 3)} : de quoi tenir si le soigneur tombe.`, 'spell_holy_flashheal', cles(appoint));
    return fini();
  }

  // Un boss de raid face au groupe : { nom, note, tanks, soigneurs, assezTanks, assezSoigneurs, besoins: [{ outil, nom, qui }] }
  const bossParBoss = (membres, lieu) => (lieu.boss || []).map((b) => {
    const p = places(membres, lieu);
    return { nom: b.nom, note: b.note || '', tanks: b.tanks, soigneurs: b.soigneurs, assezTanks: p.tank >= b.tanks[0], assezSoigneurs: p.soins >= b.soigneurs[0],
      besoins: (b.besoins || []).map((o) => (o === 'distance' ? { outil: o, nom: 'Plus de distance que de mêlée', icone: 'ability_marksmanship', couvert: p.distance >= p.melee && p.distance > 0, qui: [] }
        : ((x) => ({ outil: o, nom: OUTILS[o].nom, icone: OUTILS[o].icone, couvert: x.length > 0, qui: x }))(couvre(membres, o, lieu)))) };
  });

  // Au niveau du lieu : assez haut pour y entrer et y tenir, pas au point de n'y rien gagner
  const auNiveau = (m, lieu) => m.niveau >= Math.max(lieu.niveaux[0], lieu.entree || 0) && m.niveau <= lieu.niveaux[1] + 2;

  // Qui prendre ensuite, du plus au moins utile au groupe (choisis) : d'après son équipement, ses talents, ce que le lieu demande et
  // que personne ne couvre encore, les classes déjà là et sa dernière connexion. place : pour ce rôle seulement ; outil : seulement
  // ceux qui l'ont ; vus : clé → fois déjà proposé (pour varier).
  //   → [{ cle, spec, note, apporte: [outils que personne n'a encore] }], une spé par personnage, la meilleure
  function classer(candidats, lieu, { choisis = [], place = null, outil = null, vus = new Map(), maintenant = Date.now() } = {}) {
    const demandes = demandesDe(lieu).map((d) => [d.outil, d.utile ? 0.2 : 0.5]);
    const partout = [['resurrection', 0.35], ['interruption', 0.3], ['controle', 0.25], ['zone', 0.1], ['renaissance', 0.1]].filter(([o]) => !demandes.some(([x]) => x === o));
    const manquent = [...demandes, ...partout].filter(([o]) => !couvre(choisis, o, lieu).length);
    const sans = Object.values(AMELIORATIONS).filter((a) => !quiPeut(choisis, a.sorts).length), p = places(choisis, lieu);
    const [bas, haut] = lieu.niveaux, res = [];
    for (const m of candidats) {
      if (choisis.some((x) => x.cle === m.cle)) continue;
      const points = (m.specs || []).filter((s) => s.id !== 'farouche-tank').reduce((t, s) => t + (s.points || 0), 0), jours = m.vu ? (maintenant - Date.parse(m.vu)) / 864e5 : 30;
      const commun = 0.2 * Math.max(-3, Math.min(1, (m.niveau - bas) / Math.max(1, haut - bas))) - choisis.filter((x) => x.classe === m.classe).length * (1.25 / lieu.taille)
        - Math.min(0.6, Math.max(0, jours - 2) * 0.03) - (vus.get(m.cle) || 0) * 0.8;
      let mieux = null;
      for (const s of m.specs || []) {
        const x = { ...m, spec: s.id };
        if ((place && placeDe(x) !== place) || (outil && !couvre([x], outil, lieu).length)) continue;
        const apporte = manquent.filter(([o]) => couvre([x], o, lieu).length);
        const note = commun + Math.min(1, s.pre || 0.3) + (points ? (0.6 * (s.points || 0)) / points : 0) + (s.id === m.defaut ? 0.4 : 0) + apporte.reduce((t, [, v]) => t + v, 0)
          + sans.reduce((t, a) => t + (quiPeut([x], a.sorts).length ? (a.raid ? 0.12 : 0.05) : 0), 0) - (placeDe(x) === 'degats' && !aDistance(x) && p.melee > p.distance ? 0.25 : 0);
        if (!mieux || note > mieux.note) mieux = { cle: m.cle, spec: s.id, note, apporte: apporte.map(([o]) => o) };
      }
      if (mieux) res.push(mieux);
    }
    return res.sort((a, b) => b.note - a.note);
  }
  // De quoi compléter le groupe, place par place : tanks, soigneurs, dégâts, puis un soigneur de plus s'il reste de la place.
  // ecartes : clés à ne pas proposer. → [{ cle, spec }]
  function proposer(candidats, lieu, { choisis = [], ecartes = new Set(), vus, maintenant } = {}) {
    const groupe = [...choisis], libres = candidats.filter((m) => auNiveau(m, lieu) && !ecartes.has(m.cle)), ajoutes = [];
    const prendre = (place) => {
      const x = groupe.length < lieu.taille && classer(libres, lieu, { choisis: groupe, place, vus, maintenant })[0];
      if (!x) return false;
      ajoutes.push({ cle: x.cle, spec: x.spec });
      return groupe.push({ ...libres.find((m) => m.cle === x.cle), spec: x.spec });
    };
    const combien = (place) => groupe.filter((m) => placeDe(m) === place).length;
    while (combien('tank') < lieu.tanks[0] && prendre('tank'));
    while (combien('soins') < lieu.soigneurs[0] && prendre('soins'));
    while (prendre('degats'));
    while (combien('soins') < lieu.soigneurs[1] && prendre('soins'));
    return ajoutes;
  }

  const Groupe = { OUTILS, AMELIORATIONS, TALENTS, NOMS_CLASSES, FAIBLE, BON, talentUtile, specDe, roleDe, placeDe, aDistance, couvre, places, analyser, bossParBoss, auNiveau, classer, proposer };
  racine.Groupe = Groupe;
  if (typeof module !== 'undefined' && module.exports) module.exports = Groupe;
})(typeof window !== 'undefined' ? window : globalThis);
