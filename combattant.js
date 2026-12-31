// Fiche Blizzard d'un personnage (toutes classes) → combattant du simulateur (public/simulateur/js/arene.js).
// Le serveur l'appelle à chaque lecture ; GET /api/combattants renvoie le résultat.
'use strict';

const CLASSES = {
  warrior: 'guerrier', paladin: 'paladin', hunter: 'chasseur', rogue: 'voleur', priest: 'pretre',
  shaman: 'chaman', mage: 'mage', warlock: 'demoniste', druid: 'druide',
};
// Arbres de talents : slug Blizzard → identifiant du simulateur (les slugs « holy », « protection »… servent à plusieurs classes)
const ARBRES = {
  arms: 'armes', fury: 'fureur', protection: 'protection', holy: 'sacre', retribution: 'vindicte',
  'beast-mastery': 'maitrise', beastmastery: 'maitrise', marksmanship: 'precision', survival: 'survie',
  assassination: 'assassinat', combat: 'combat', subtlety: 'finesse', discipline: 'discipline', shadow: 'ombre',
  elemental: 'elementaire', enhancement: 'amelioration', restoration: 'restauration', arcane: 'arcanes',
  fire: 'feu', frost: 'givre', affliction: 'affliction', demonology: 'demonologie', destruction: 'destruction',
  balance: 'equilibre', 'feral-combat': 'farouche', feral: 'farouche',
};
// Quand la fiche ne donne pas l'identifiant de l'arbre : son nom français
const NOMS_ARBRES = {
  'magie de l ombre': 'ombre', ombre: 'ombre', 'combat farouche': 'farouche', feral: 'farouche', 'maitrise des betes': 'maitrise',
  arcane: 'arcanes', arcanes: 'arcanes', sacre: 'sacre', equilibre: 'equilibre',
  amelioration: 'amelioration', elementaire: 'elementaire', 'combat elementaire': 'elementaire', demonologie: 'demonologie',
};
const sansAccent = (s) => String(s || '').replace(/œ/gi, 'oe').replace(/æ/gi, 'ae').normalize('NFD')
  .replace(/[̀-ͯ]/g, '').replace(/[’']/g, ' ').toLowerCase().replace(/\s+/g, ' ').trim();

// Arbres affichés sous un autre nom que celui de la fiche (cartes, simulateur) : « Feral » plutôt que « Combat farouche »
const NOMS_AFFICHES = { farouche: 'Feral' };
// Identifiant (simulateur) et nom affiché d'un arbre de talents de la fiche
function arbreDe(sp) {
  const id = ARBRES[sp.id] || NOMS_ARBRES[sansAccent(sp.name)] || sansAccent(sp.name).replace(/\s+/g, '-');
  return { id, nom: NOMS_AFFICHES[id] || sp.name };
}

// Icône de chaque arbre (identifiants des icônes Blizzard), pour un arbre que la fiche omet faute de points
const ICONES_ARBRES = {
  guerrier: { armes: 132292, fureur: 132347, protection: 132341 },
  paladin: { sacre: 135920, protection: 135893, vindicte: 135873 },
  chasseur: { maitrise: 132164, precision: 132222, survie: 132215 },
  voleur: { assassinat: 132292, combat: 132090, finesse: 132320 },
  pretre: { discipline: 135987, sacre: 135920, ombre: 136207 },
  chaman: { elementaire: 136048, amelioration: 136051, restauration: 136052 },
  mage: { arcanes: 135932, feu: 135810, givre: 135846 },
  demoniste: { affliction: 136145, demonologie: 136172, destruction: 136186 },
  druide: { equilibre: 136096, farouche: 132276, restauration: 136041 },
};
// Les trois arbres de la classe dans l'ordre du jeu, avec leurs points : { id, nom, points, icone }. La fiche omet
// parfois un arbre à 0 point ; noms : ceux de la fiche, sinon `noms` (Equipement.NOMS_SPES de la classe).
function arbresDe(classeSlug, specs, noms = {}) {
  const lus = (specs || []).map((sp) => ({ ...arbreDe(sp), points: sp.spentPoints || 0, icone: sp.icon?.url || null }));
  const classe = CLASSES[classeSlug] || classeSlug;
  const ordre = Object.keys(ICONES_ARBRES[classe] || {});
  if (!ordre.length || lus.some((x) => !ordre.includes(x.id))) return lus;
  return ordre.map((id) => lus.find((x) => x.id === id) || { id, nom: noms[id] || id, points: 0,
    icone: `https://render.worldofwarcraft.com/forever-eu/icons/56/${ICONES_ARBRES[classe][id]}.jpg` });
}

function lireStats(st = {}) {
  const tout = [...(st.overview || []), ...(st.groups || []).flatMap((g) => g.stats || [])];
  const v = (e) => tout.find((s) => s.enum === e)?.value ?? null;
  const n = (e) => { const x = v(e); return x && typeof x.value === 'number' ? x.value : 0; };
  const dmg = v('DAMAGE');
  return {
    pv: n('HEALTH'), mana: n('MANA'), force: n('STRENGTH'), agilite: n('AGILITY'), endurance: n('STAMINA'),
    intelligence: n('INTELLECT'), esprit: n('SPIRIT'), pa: n('ATTACKPOWER'), critique: n('CRITICALSTRIKE'),
    esquive: n('DODGE'), parade: n('PARRY'), blocage: n('BLOCK'), armure: n('ARMOR'),
    puissanceSorts: n('SPELLPOWER'), regenMana: n('MANAREGEN'),
    degatsMin: dmg?.min ? dmg.min.value : 0, degatsMax: dmg?.max ? dmg.max.value : 0, dpsAttaque: n('ATTACKDPS'),
  };
}

const r1 = (x) => Math.round(x * 10) / 10;
// Objets portés : ce qu'il faut pour estimer leur valeur (public/simulateur/js/equipement.js)
// Effets « Équipé : augmente vos chances de coup critique de 1 % » (toucher, esquive…), en points de pourcentage.
// Même lecture que outils/bis.js pour les objets des listes BiS.
function pourcentages(descriptions) {
  const pct = {};
  for (const l of descriptions) {
    // « Équipé : augmente vos chances… » ou « Améliore de 1 % vos chances… », pas les effets d'un seul sort
    if (!/^[ÉE]quip[^:]*:\s*(?:augmente|améliore)(?: de \d+(?:[.,]\d+)?\s?%)? (vos|les) chances/i.test(l || '')) continue;
    if (/votre sort|vos prochains sorts|critique d[’']/i.test(l)) continue;
    const m = /(\d+(?:[.,]\d+)?)\s?%/.exec(l);
    if (!m) continue;
    const sorts = /sorts/.test(l);
    const k = /critique/.test(l) ? (sorts ? 'critSort' : 'crit') : /toucher/.test(l) ? (sorts ? 'touchSort' : 'toucher')
      : /esquiv/.test(l) ? 'esquive' : /parer/.test(l) ? 'parade' : /bloquer/.test(l) ? 'blocage' : null;
    if (k) pct[k] = (pct[k] || 0) + Number(m[1].replace(',', '.'));
  }
  return Object.keys(pct).length ? pct : undefined;
}

// Emplacements : clés de l'armurerie, sauf la main gauche (« offhand »), écrite « offHand » comme dans le simulateur
const cleEmplacement = (k) => (k === 'offhand' ? 'offHand' : k);

// Effet d'ensemble : « (2) Ensemble : +10 en Intelligence. », écrit « Complet : +10 en Intelligence. » une fois actif.
// Ce qui se chiffre est rendu dans les grandeurs des objets (stats Blizzard, armure, pourcentages) ; résistances,
// effets conditionnels (« contre les morts-vivants ») et déclenchés ne sont pas évalués : stats null, texte seul.
const CARACS = { intelligence: 'INTELLECT', force: 'STRENGTH', agilite: 'AGILITY', endurance: 'STAMINA', esprit: 'SPIRIT' };
const MOTIFS_ENSEMBLE = [
  [/^\+(\d+) (?:en|a l|a la|au|de) (intelligence|force|agilite|endurance|esprit)$/, (m) => ({ [CARACS[m[2]]]: +m[1] })],
  [/^\+(\d+) (?:a la|de) puissance d attaque$/, (m) => ({ ATTACK_POWER: +m[1] })],
  [/^defense augmentee de \+?(\d+)$/, (m) => ({ DEFENSE_SKILL_RATING: +m[1] })],
  [/^augmente les degats(?: infliges)? et les soins (?:produits|prodigues) par les sorts et effets magiques de (\d+) au maximum$/,
    (m) => ({ SPELL_POWER: +m[1] })],
  [/^augmente les soins (?:produits|prodigues) par les sorts et effets(?: magiques)? de (\d+) au maximum$/, (m) => ({ SPELL_HEALING_DONE: +m[1] })],
  [/^rend (\d+) points de mana toutes les 5 sec(?:ondes)?$/, (m) => ({ MANA_REGENERATION: +m[1] })],
];
function effetEnsemble(phrase) {
  const texte = String(phrase || '').replace(/^\s*(?:\(\d+\)\s*Ensemble|Complet)\s*:\s*/i, '').replace(/\s*\.\s*$/, '').trim();
  const s = sansAccent(texte);
  for (const [motif, stats] of MOTIFS_ENSEMBLE) {
    const m = motif.exec(s);
    if (m) return { texte, stats: stats(m) };
  }
  const armure = /^\+(\d+) a l armure$/.exec(s);
  if (armure) return { texte, stats: {}, armure: +armure[1] };
  const pct = pourcentages([`Équipé : ${texte}`]);
  return pct ? { texte, stats: {}, pct } : { texte, stats: null };
}
// Ensemble d'une pièce portée (o.set de la fiche) : pièces portées sur le total, identifiants de ses pièces, effets
// avec le nombre de pièces qu'ils demandent. Actif : signalé par la fiche, ou assez de pièces portées.
function ensembleDe(set) {
  if (!set?.item_set) return null;
  const items = set.items || [];
  const portes = items.filter((x) => x.is_equipped).length || Number(/\((\d+)\/\d+\)\s*$/.exec(set.display_string || '')?.[1]) || 0;
  const effets = (set.effects || []).map((e) => {
    const n = e.required_count || 0;
    return { n, actif: !!e.is_active || (n > 0 && n <= portes), ...effetEnsemble(e.display_string) };
  }).sort((a, b) => a.n - b.n);
  return { id: set.item_set.id ?? null, nom: set.item_set.name || '', portes, total: items.length,
    pieces: items.map((x) => x.item?.id).filter(Boolean), effets };
}

// L'exemplaire porté, tel que Wowhead le lit dans data-wowhead (public/wowhead.js) : suffixe aléatoire (« de l'ours »),
// enchantements et pièces portées de l'ensemble. null : rien de particulier.
function exemplaire(o) {
  const x = { bonus: o.bonus_list, ench: o.enchantments?.map((e) => e.enchantment_id),
    pcs: o.set?.items?.filter((p) => p.is_equipped).map((p) => p.item?.id) };
  return Object.entries(x).filter(([, l]) => l?.length).map(([k, l]) => `${k}=${l.join(':')}`).join('&') || null;
}

// Arme qui est un outil de métier (canne à pêche) : elle demande un métier pour être tenue, ou c'en est le sous-type.
// Les autres objets qui demandent un métier (lunettes d'ingénieur…) restent de l'équipement.
const outil = (o) => !!o.weapon && (!!o.requirements?.skill?.profession || /^(canne à pêche|fishing pole)$/i.test(o.item_subclass?.name || ''));

function equipement(gear) {
  return Object.entries(gear || {}).map(([cle, o]) => {
    const emplacement = cleEmplacement(cle);
    const stats = {};
    for (const s of o.stats || []) {
      const k = s.type?.type;
      if (k && typeof s.value === 'number') stats[k.replace(/,$/, '')] = (stats[k.replace(/,$/, '')] || 0) + s.value;
    }
    const w = o.weapon, wowhead = exemplaire(o);
    return {
      emplacement, id: o.item?.id || o.id || null, emplacementNom: o.slot?.name || emplacement, type: o.inventory_type?.type || null,
      nom: o.name, qualite: o.quality?.type || null, niveauRequis: o.requirements?.level?.value || null,
      sousType: o.item_subclass?.name || null, armure: o.armor?.value || 0, stats,
      arme: w ? { min: w.damage.min_value, max: w.damage.max_value, vitesse: w.attack_speed.value / 1000, dps: r1(w.dps.value) } : null,
      icone: o.media?.content?.assets?.find((a) => a.key === 'icon')?.value || null,
      pct: pourcentages((o.spells || []).map((x) => x.description)),
      ...(o.set ? { ensemble: ensembleDe(o.set) } : {}),
      ...(outil(o) ? { outil: true } : {}),
      ...(wowhead ? { wowhead } : {}),
    };
  });
}
const arme = (o) => {
  const w = o?.weapon;
  return w ? { min: w.damage.min_value, max: w.damage.max_value, vitesse: w.attack_speed.value / 1000, dps: r1(w.dps.value), nom: o.name } : null;
};

// entree : { key, region, armoryUrl } ; c : characterProfileInitialState.character
function convertirCombattant(entree, c) {
  const f = lireStats(c.stats);
  const specs = (c.specs || []).map((sp) => ({ ...arbreDe(sp), points: sp.spentPoints || 0, icone: sp.icon?.url || null }));
  const principale = specs.reduce((m, s) => (s.points > (m?.points ?? -1) ? s : m), null);
  const talents = (c.specs || []).flatMap((sp) => (sp.talents || []).map((t) => ({ nom: t.name, rang: t.rank || 0, icone: t.icon?.url || null })));
  const main = arme(c.gear?.weapon);
  const distance = arme(c.gear?.ranged);
  // La vitesse d'attaque de la fiche est souvent fausse (2,0) : on la déduit des dégâts et du DPS affichés
  const moyenne = (f.degatsMin + f.degatsMax) / 2;
  const vitesse = f.dpsAttaque > 0 && moyenne > 0 ? moyenne / f.dpsAttaque : main?.vitesse || 2;
  return {
    cle: entree.key,
    nom: [c.name, c.surname].filter(Boolean).join(' '),
    region: c.region || entree.region,
    niveau: c.level,
    classe: CLASSES[c.class?.slug] || c.class?.slug || null,
    classeNom: c.class?.name || null,
    race: c.race?.name || null,
    faction: c.faction?.name || null,
    guilde: c.guild ? c.guild.name : null,
    ilvl: c.averageItemLevel || null,
    portrait: c.avatar?.url || null,
    urlArmurerie: entree.armoryUrl || null,
    majArmurerie: c.lastUpdatedTimestamp?.iso8601 || null,
    spec: principale && principale.points > 0 ? principale.id : null,
    specs,
    talents,
    stats: {
      pv: f.pv, mana: f.mana, force: f.force, agilite: f.agilite, endurance: f.endurance, intelligence: f.intelligence,
      esprit: f.esprit, pa: f.pa, critique: r1(f.critique), esquive: r1(f.esquive),
      parade: r1(f.parade), blocage: r1(f.blocage), armure: f.armure,
      puissanceSorts: f.puissanceSorts, regenMana: f.regenMana,
      arme: { min: Math.round(f.degatsMin), max: Math.round(f.degatsMax), vitesse: Math.round(vitesse * 100) / 100 },
      distance,
    },
    equipement: equipement(c.gear),
  };
}

module.exports = { convertirCombattant, arbreDe, arbresDe, equipement, exemplaire, pourcentages, effetEnsemble, ensembleDe, lireStats, cleEmplacement, CLASSES, ARBRES, sansAccent };
