#!/usr/bin/env node
// Récupère les listes BiS et l'équipement de montée de niveau de chaque spécialisation de WoW Forever,
// puis les stats Forever de chaque objet (infobulles Wowhead, en français).
//   node outils/bis.js [dossier de cache]
// Écrit public/simulateur/data/bis/<classe>.json (une liste par spé, le catalogue de la classe, et les objets cités).
//
// Sources :
//   - ForeverBattlegrounds (foreverbattlegrounds.com/gearing/<classe>/<spé>/) : BiS JcJ par tranche de
//     champ de bataille (19, 29, 39, 49, 59, 60), meilleur objet de chaque emplacement, toutes sources ;
//   - Timesaver (timesaver.gg/tools/wow-forever/leveling-gear/<classe>/<spé>) : meilleur objet de chaque
//     emplacement tous les 5 niveaux (quêtes, donjons, artisanat), et le pré-raid du niveau 60 ;
//   - le catalogue de Timesaver (timesaver.gg/tools/wow-forever/upgrade-finder) : tous les objets de Forever et
//     leurs sources. Ceux que la classe peut porter vont dans `catalogue`, avec la meilleure source de chaque
//     faction : sans eux, le choix se limitait aux listes (un gourdin de niveau 4 restait pré-BiS au niveau 46) ;
//   - WoWTBC.gg (wowtbc.gg/warcraftforever) : butin de chaque boss de raid (Barrow Deeps, Hyjal Summit, Onyxia's Lair),
//     ensembles T1 compris, que le catalogue n'a pas ou presque ; et la liste raid (« T1 ») de chaque spé, simulée par
//     le site, les objets de chaque emplacement du meilleur au moins bon ;
//   - Wowhead (nether.wowhead.com/forever/tooltip/item/<id>?locale=2) : nom français, stats Forever, chances de butin.
'use strict';

const fs = require('fs');
const path = require('path');
const os = require('os');

const CACHE = process.argv[2] || path.join(os.tmpdir(), 'armurerie-bis');
const SORTIE = path.join(__dirname, '..', 'public', 'simulateur', 'data', 'bis');
const UA = 'Mozilla/5.0 (armurerie-forever; listes BiS)';

// Classe et spé des sites (anglais) → identifiants du simulateur
const CLASSES = {
  warrior: 'guerrier', paladin: 'paladin', hunter: 'chasseur', rogue: 'voleur', priest: 'pretre',
  shaman: 'chaman', mage: 'mage', warlock: 'demoniste', druid: 'druide',
};
const SPECS = {
  warrior: { arms: 'armes', fury: 'fureur', protection: 'protection' },
  paladin: { holy: 'sacre', protection: 'protection', retribution: 'vindicte' },
  hunter: { 'beast-mastery': 'maitrise', marksmanship: 'precision', survival: 'survie' },
  rogue: { assassination: 'assassinat', combat: 'combat', subtlety: 'finesse' },
  priest: { discipline: 'discipline', holy: 'sacre', shadow: 'ombre' },
  shaman: { elemental: 'elementaire', enhancement: 'amelioration', restoration: 'restauration' },
  mage: { arcane: 'arcanes', fire: 'feu', frost: 'givre' },
  warlock: { affliction: 'affliction', demonology: 'demonologie', destruction: 'destruction' },
  druid: { balance: 'equilibre', feral: 'farouche', 'feral-tank': 'farouche-tank', restoration: 'restauration' },
};
// La page de liste raid de chaque spé sur WoWTBC.gg
const SPEC_WOWTBC = (classeEn, specEn) => (classeEn === 'druid' && specEn.startsWith('feral') ? `feral-${specEn === 'feral' ? 'dps' : 'tank'}-druid`
  : `${specEn}-${classeEn}`);
// Emplacements des sites → clés de l'équipement Blizzard (combattant.js)
const EMPLACEMENTS = {
  head: 'head', neck: 'neck', shoulder: 'shoulder', back: 'back', chest: 'chest', wrist: 'wrist',
  hands: 'hand', hand: 'hand', waist: 'waist', legs: 'leg', feet: 'foot', finger: 'finger', trinket: 'trinket',
  'main hand': 'weapon', 'two-hand': 'weapon', 'two hand': 'weapon', weapon: 'weapon', 'one-hand': 'weapon',
  'finger 1': 'finger', 'finger 2': 'finger', 'trinket 1': 'trinket', 'trinket 2': 'trinket',
  'off hand': 'offHand', 'off-hand': 'offHand', shield: 'offHand', 'held in off-hand': 'offHand',
  ranged: 'ranged', wand: 'ranged', thrown: 'ranged', relic: 'ranged', idol: 'ranged', libram: 'ranged', totem: 'ranged',
};
// Donjons et raids (classiques et nouveaux de Forever) : un objet qui en vient n'est pas du pré-BiS
const DONJONS = [
  'Ragefire Chasm', 'Wailing Caverns', 'Deadmines', 'Shadowfang Keep', 'Blackfathom Deeps', 'Stockade',
  'Gnomeregan', 'Razorfen Kraul', 'Razorfen Downs', 'Scarlet Monastery', 'Uldaman', "Zul'Farrak", 'Maraudon',
  'Sunken Temple', "Atal'Hakkar", 'Blackrock Depths', 'Blackrock Spire', 'Dire Maul', 'Stratholme', 'Scholomance',
  'Hall of Thanes', 'Ruins of Lordaeron', 'Excavation Site', 'City of Dalaran', 'Drowned City', "Krol'dok",
  'Alcaz Prison', 'Blackmaw Hold', "Shaper's Terrace", 'Barrow Deeps', 'Hyjal Summit', "Onyxia's Lair",
  'Molten Core', "Zul'Gurub", 'Dungeon drop', 'Drops in', 'dungeon bosses',
];
const RAIDS = ['Barrow Deeps', 'Hyjal Summit', "Onyxia's Lair", 'Molten Core', "Zul'Gurub"];

const attendre = (ms) => new Promise((r) => setTimeout(r, ms));
async function lire(url, fichier) {
  const f = path.join(CACHE, fichier);
  if (fs.existsSync(f)) return fs.readFileSync(f, 'utf8');
  for (let essai = 0; essai < 4; essai++) {
    const res = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'fr-FR,fr;q=0.9,en;q=0.5' } });
    if (res.ok) {
      const t = await res.text();
      fs.writeFileSync(f, t);
      await attendre(250);
      return t;
    }
    if (res.status === 404) return null;
    await attendre(2000 * (essai + 1));
  }
  throw new Error(`${url} : échec`);
}

const texte = (h) => String(h || '').replace(/<[^>]+>/g, ' ').replace(/&#x27;|&#39;/g, "'").replace(/&amp;/g, '&')
  .replace(/&quot;/g, '"').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
const emplacement = (s) => {
  const k = texte(s).toLowerCase();
  if (!(k in EMPLACEMENTS)) throw new Error(`emplacement inconnu : « ${k} »`);
  return EMPLACEMENTS[k];
};
const donjon = (src) => DONJONS.some((d) => src.includes(d));
const raid = (src) => RAIDS.some((d) => src.includes(d));
// Rang JcJ exigé (« PvP rank 13 (Field Marshal) ») : au-delà du rang 6, ce n'est plus de l'équipement d'avant donjon
const rang = (src) => { const m = /PvP rank (\d+)/.exec(src); return m ? Number(m[1]) : null; };
const entree = (id, nom, source) => ({ id: Number(id), nom, source, donjon: donjon(source), raid: raid(source), rang: rang(source) });

// ForeverBattlegrounds : une table par tranche (« Levels 10–19 » … « Levels 50–59 », « End-game PvP gear »)
function lireFbg(html) {
  const tranches = {};
  const parties = html.split(/<h2[^>]*>/).slice(1);
  for (const p of parties) {
    const titre = texte(p.slice(0, p.indexOf('</h2>')));
    // Le niveau 60 a deux tables : l'équipement JcJ de fin de jeu (sa tranche), et ce qu'on trouve en arrivant à 60,
    // sans honneur ni raid (« arrivee »)
    const m = /^End-game PvP gear$/i.test(titre) ? [titre, '60'] : /^Just dinged 60\b/i.test(titre) ? [titre, 'arrivee'] : titre.match(/^Levels? (?:\d+[–-])?(\d+)$/);
    if (!m) continue;
    const table = p.match(/<table class="gear">([\s\S]*?)<\/table>/);
    if (!table) continue;
    const lignes = [];
    for (const tr of table[1].match(/<tr>[\s\S]*?<\/tr>/g) || []) {
      const td = tr.match(/<td>([\s\S]*?)<\/td>/g);
      if (!td || td.length < 3) continue;
      const slot = emplacement(td[0].replace(/<span[\s\S]*$/, ''));
      const liens = [...td[1].matchAll(/item=(\d+)"[^>]*>([^<]+)<\/a>/g)];
      if (!liens.length) continue;
      const src = td[2].replace(/<\/td>$/, '');
      const [srcA, srcH] = src.split(/<span class="gear__horde">/);
      const classic = (s) => /tag--classic/.test(s || '');
      const a = entree(liens[0][1], texte(liens[0][2]), texte(srcA));
      a.classic = classic(srcA);
      const horde = td[1].includes('gear__horde') && liens[1] ? entree(liens[1][1], texte(liens[1][2]), texte((srcH || '').replace(/^Horde:\s*/, ''))) : null;
      if (horde) { horde.source = horde.source.replace(/^Horde:\s*/, ''); horde.classic = classic(srcH); Object.assign(horde, { donjon: donjon(horde.source), raid: raid(horde.source), rang: rang(horde.source) }); }
      const r = /Requires level (\d+)/.exec(td[1]);
      lignes.push({ slot, a, h: horde, niveau: r ? Number(r[1]) : null });
    }
    tranches[m[1]] = lignes;
  }
  return tranches;
}

// Timesaver : pré-raid du niveau 60, puis une table tous les 5 niveaux
function lireTs(html) {
  const niveaux = {};
  const lireTable = (t) => {
    const lignes = [];
    for (const tr of t.match(/<tr class="border-t[\s\S]*?<\/tr>/g) || []) {
      const th = /<th[^>]*>([\s\S]*?)<\/th>/.exec(tr);
      if (!th) continue;
      const slot = emplacement(th[1]);
      const tds = [...tr.matchAll(/<td([^>]*)>([\s\S]*?)<\/td>/g)];
      const cellule = (c) => {
        const l = /item=(\d+)"[^>]*>([^<]+)<\/a>/.exec(c);
        if (!l) return null;
        const s = /<span class="block[^>]*>([\s\S]*?)<\/span><\/span>|<span class="block[^>]*>([\s\S]*?)<\/span>/.exec(c);
        return entree(l[1], texte(l[2]), texte(s ? s[1] || s[2] : ''));
      };
      if (!tds.length) continue;
      const a = cellule(tds[0][2]);
      const h = tds[0][1].includes('colSpan="2"') ? null : cellule((tds[1] || [])[2] || '');
      if (!a && !h) continue;
      lignes.push({ slot, a: a || h, h: tds[0][1].includes('colSpan="2"') ? null : h });
    }
    return lignes;
  };
  const pre = html.match(/pre-raid BiS \(level 60\)[\s\S]*?<table[\s\S]*?<\/table>/);
  if (pre) niveaux.preraid = lireTable(pre[0]);
  for (const d of html.match(/<details[\s\S]*?<\/details>/g) || []) {
    const n = /Level <!-- -->(\d+)/.exec(d);
    if (n) niveaux[n[1]] = lireTable(d);
  }
  return niveaux;
}

// Infobulle Wowhead (Forever, français) → objet au format de combattant.js
const STATS = { 3: 'AGILITY', 4: 'STRENGTH', 5: 'INTELLECT', 6: 'SPIRIT', 7: 'STAMINA' };
// Notes de l'infobulle Wowhead. La puissance « contre les humanoïdes » (tout adversaire JcJ) et « contre les draconiens »
// (Onyxia) a sa propre clé : le moteur la compte selon l'adversaire (Equipement.statsObjet).
// La note 41 sert à deux phrases : « augmente les soins d'un maximum de N » (soins seuls) et « augmente les dégâts et
// les soins des sorts et effets magiques de N » (les deux : SPELL_POWER), voir lireInfobulle.
const NOTES = {
  12: 'DEFENSE_SKILL_RATING', 38: 'ATTACK_POWER', 39: 'RANGED_ATTACK_POWER', 41: 'SPELL_HEALING_DONE', 42: 'SPELL_DAMAGE_DONE',
  43: 'MANA_REGENERATION', 45: 'SPELL_POWER', 46: 'HEALTH_REGEN', 47: 'SPELL_PENETRATION', 48: 'BLOCK_VALUE',
  84: 'HOLY_SPELL_DAMAGE', 85: 'FIRE_SPELL_DAMAGE', 86: 'NATURE_SPELL_DAMAGE', 87: 'FROST_SPELL_DAMAGE', 88: 'SHADOW_SPELL_DAMAGE', 89: 'ARCANE_SPELL_DAMAGE',
  125: 'HUMANOID_ATTACK_POWER', 133: 'SPELL_DAMAGE_DONE', 129: 'DRAGONKIN_ATTACK_POWER', 137: 'DRAGONKIN_SPELL_DAMAGE',
};
// Bonus contre d'autres familles (démons, bêtes…) et dégâts d'arme : sans effet en duel ni contre Onyxia
const IGNORES = new Set(['83', '126', '127', '128', '131', '134', '130', '132', '135', '136']);
const QUALITES = ['POOR', 'COMMON', 'UNCOMMON', 'RARE', 'EPIC', 'LEGENDARY', 'ARTIFACT', 'HEIRLOOM'];
const TYPES = {
  'Tête': 'HEAD', 'Cou': 'NECK', 'Épaules': 'SHOULDER', 'Épaule': 'SHOULDER', 'Epaule': 'SHOULDER', 'Epaules': 'SHOULDER', 'Dos': 'CLOAK', 'Torse': 'CHEST', 'Robe': 'ROBE',
  'Poignets': 'WRIST', 'Mains': 'HAND', 'Taille': 'WAIST', 'Jambes': 'LEGS', 'Pieds': 'FEET', 'Doigt': 'FINGER',
  'Bijou': 'TRINKET', 'Deux mains': 'TWOHWEAPON', 'Une main': 'WEAPON', 'À une main': 'WEAPON', 'Main droite': 'WEAPONMAINHAND',
  'Main gauche': 'WEAPONOFFHAND', 'Tenu(e) en main gauche': 'HOLDABLE', 'Tenu en main gauche': 'HOLDABLE',
  'À distance': 'RANGED', 'Armes de jet': 'THROWN', 'Arme de jet': 'THROWN', 'Relique': 'RELIC', 'Chemise': 'BODY', 'Tabard': 'TABARD',
};
// Numéros de classe de Wowhead
const CLASSES_WOWHEAD = { 1: 'guerrier', 2: 'paladin', 3: 'chasseur', 4: 'voleur', 5: 'pretre', 7: 'chaman', 8: 'mage', 9: 'demoniste', 11: 'druide' };
const inconnus = new Map();
function lireInfobulle(id, d, nomAnglais) {
  const t = d.tooltip || '';
  const nombre = (re) => { const m = re.exec(t); return m ? Number(m[1]) : null; };
  const ty = /<table width="100%"><tr><td>([^<]+)<\/td>(?:<th>([\s\S]*?)<\/th>)?/.exec(t);
  let type = ty ? TYPES[ty[1].trim()] : null;
  const sousType = ty ? texte(ty[2]) || null : null;
  if (ty && !type) inconnus.set(`type ${ty[1]}`, (inconnus.get(`type ${ty[1]}`) || 0) + 1);
  if (type === 'WEAPONOFFHAND' && sousType === 'Bouclier') type = 'SHIELD';
  if (type === 'RANGED' && sousType === 'Baguette') type = 'RANGEDRIGHT';
  const stats = {};
  for (const m of t.matchAll(/<!--stat(\d+)-->([+-]\d+)/g)) {
    const k = STATS[m[1]];
    if (k) stats[k] = (stats[k] || 0) + Number(m[2]);
    else if (m[1] !== '124') inconnus.set(`stat${m[1]}`, (inconnus.get(`stat${m[1]}`) || 0) + 1);
  }
  for (const m of t.matchAll(/<!--rtg(\d+)-->(\d+)/g)) {
    let k = NOTES[m[1]];
    if (m[1] === '41') {
      const avant = t.slice(Math.max(0, m.index - 300), m.index);
      if (/dégâts et les soins/.test(avant.slice(avant.lastIndexOf('quipé')))) k = 'SPELL_POWER';
    }
    if (k) stats[k] = (stats[k] || 0) + Number(m[2]);
    else if (!IGNORES.has(m[1])) inconnus.set(`rtg${m[1]}`, (inconnus.get(`rtg${m[1]}`) || 0) + 1);
  }
  // Résistance au feu, seule ou avec toutes les autres (stat124) ; armure en plus (stat50, « +Armure : 40 »)
  // (les lignes « (2) Set : … » sont des bonus d'ensemble, pas de l'objet)
  const feu = t.split(/<br\s*\/?>|<\/span>|<\/div>/).map(texte).filter((l) => !/Set\s*:/.test(l)).reduce((s, l) => {
    const m = /\+(\d+) à la résistance (?:au )?feu|\+(\d+) à toutes les résistances|augmente toutes les résistances de (\d+)/i.exec(l);
    return m ? s + Number(m[1] || m[2] || m[3]) : s;
  }, 0);
  if (feu) stats.FIRE_RESISTANCE = feu;
  const armurePlus = nombre(/<!--stat50-->\+Armure\s*:\s*(\d+)/);
  if (armurePlus) stats.EXTRA_ARMOR = armurePlus;
  // Effets en pourcentage (« Équipé : augmente vos chances de coup critique de 1 % »)
  const pct = {};
  for (const ligne of t.split(/<br\s*\/?>|<\/span>|<\/div>/)) {
    const l = texte(ligne);
    // Phrase sans note (deux objets de Forever) : « augmente les dégâts infligés et les soins prodigués par les sorts
    // et effets magiques de 8 au maximum » (l'effet triplé en forêt n'est pas compté)
    const ps = /^[ÉE]quip[^:]*:\s*augmente les dégâts infligés et les soins prodigués par les sorts et effets magiques de (\d+) au maximum/i.exec(l);
    if (ps && !/<!--rtg/.test(ligne)) stats.SPELL_POWER = (stats.SPELL_POWER || 0) + Number(ps[1]);
    // Seulement « Équipé : augmente vos chances… », « Améliore de 1 % vos chances… » (pas « réduit les chances de
    // toucher des silences »), et pas les effets d'un seul sort (« critique de votre sort Éclair », « d'Éclair lumineux »)
    // ni ceux d'une cible presque morte
    if (!/^[ÉE]quip[^:]*:\s*(?:augmente|améliore)(?: de \d+(?:[.,]\d+)?\s?%)? (vos|les) chances/i.test(l)) continue;
    if (/votre sort|vos prochains sorts|critique d[’']|cibles ayant moins de/i.test(l)) continue;
    const m = /(\d+(?:[.,]\d+)?)\s?%/.exec(l);
    if (!m) continue;
    const v = Number(m[1].replace(',', '.'));
    const sorts = /sorts/.test(l);
    const k = /critique/.test(l) ? (sorts ? 'critSort' : 'crit') : /toucher/.test(l) ? (sorts ? 'touchSort' : 'toucher')
      : /esquiv/.test(l) ? 'esquive' : /parer/.test(l) ? 'parade' : /bloquer/.test(l) ? 'blocage' : null;
    if (k) pct[k] = (pct[k] || 0) + v;
  }
  // « Classes : Voleur » : objet réservé (le masque du catalogue l'ignore souvent)
  const reserve = /wowhead-tooltip-item-classes">([\s\S]*?)<\/div>/.exec(t);
  const classes = reserve ? [...reserve[1].matchAll(/class=(\d+)/g)].map((m) => CLASSES_WOWHEAD[m[1]]).filter(Boolean) : [];
  const dmg = /<!--dmg-->[^<\d]*(\d+) - (\d+)/.exec(t);
  const vitesse = nombre(/<!--spd-->([\d.]+)/);
  const dps = nombre(/<!--dps-->\(([\d.]+)/);
  const nom = /^\[.*\]$/.test(d.name) ? (nomAnglais || d.name.slice(1, -1)) : d.name;
  return {
    id, nom, qualite: QUALITES[d.quality] || 'COMMON', icone: d.icon || null, type, sousType,
    ilvl: nombre(/<!--ilvl-->(\d+)/), niveauRequis: nombre(/<!--rlvl-->(\d+)/), armure: nombre(/<!--amr-->[^<\d]*(\d+)/) || 0,
    stats, pct: Object.keys(pct).length ? pct : undefined, classes: classes.length ? classes : undefined,
    arme: dmg && vitesse ? { min: Number(dmg[1]), max: Number(dmg[2]), vitesse, dps: dps || Math.round((Number(dmg[1]) + Number(dmg[2])) / 2 / vitesse * 10) / 10 } : null,
  };
}

// Catalogue de Timesaver : les données de la page sont des modules JSON.parse('…') dans ses scripts. Un objet :
// [nom anglais, qualité, icône, type d'inventaire, classe (2 arme, 4 armure), sous-classe, niveau requis, vitesse,
// stats, sources, masque de classes, '', lié quand ramassé (1)] ; une source : [q quête, d butin de donjon,
// n butin d'un monstre, c artisanat ou v marchand ; quête, boss, monstre, métier ou marchand ; zone ; faction a, h
// ou b (les deux) ; id ; niveau ; 0]. Un autre module décrit les donjons : { name, bosses: [[boss, id, [objets]]],
// quests: [[quête, id, faction, [récompenses]]] }.
const URL_CATALOGUE = 'https://timesaver.gg/tools/wow-forever/upgrade-finder';
function modulesJson(js) {
  const res = [];
  const debut = "JSON.parse('";
  for (let i = js.indexOf(debut); i >= 0; i = js.indexOf(debut, i)) {
    let s = '';
    for (i += debut.length; i < js.length && js[i] !== "'"; i++) {
      if (js[i] !== '\\') { s += js[i]; continue; }
      const c = js[++i];
      if (c === 'u') { s += String.fromCharCode(parseInt(js.slice(i + 1, i + 5), 16)); i += 4; }
      else if (c === 'x') { s += String.fromCharCode(parseInt(js.slice(i + 1, i + 3), 16)); i += 2; }
      else s += { n: '\n', t: '\t', r: '\r', b: '\b', f: '\f', v: '\v', 0: '\0' }[c] ?? c;
    }
    try { res.push(JSON.parse(s)); } catch { /* pas du JSON de données */ }
  }
  return res;
}
async function lireCatalogue() {
  const page = await lire(URL_CATALOGUE, 'ts-upgrade-finder.html');
  const scripts = [...new Set(page.match(/\/_next\/static\/[\w/.-]+?\.js/g) || [])];
  let objets = null, donjons = null;
  for (const s of scripts) {
    const js = await lire(new URL(s, URL_CATALOGUE).href, `tsjs-${path.basename(s)}`);
    for (const v of modulesJson(js || '')) {
      if (!v || typeof v !== 'object' || Array.isArray(v)) continue;
      if (Array.isArray(v.dungeons)) donjons = v.dungeons;
      const xs = Object.values(v);
      if (xs.length > 1000 && xs.every((x) => Array.isArray(x) && x.length >= 13 && Array.isArray(x[9]))) objets = v;
    }
  }
  if (!objets) throw new Error(`${URL_CATALOGUE} : catalogue introuvable dans les scripts de la page`);
  // Un donjon du catalogue que DONJONS ne reconnaît pas passerait pour une zone ouverte
  for (const dj of donjons || []) if (!donjon(dj.name)) console.warn(`  donjon du catalogue absent de DONJONS : ${dj.name}`);
  // Butin des boss et récompenses des quêtes des donjons de Forever
  const butin = new Set((donjons || []).flatMap((dj) => [
    ...(dj.bosses || []).flatMap((b) => (Array.isArray(b[2]) ? b[2] : [])),
    ...(dj.quests || []).flatMap((q) => (Array.isArray(q[3]) ? q[3] : [])),
  ]));
  return { objets, butin };
}
// Ce que chaque classe porte : masque de classes ; sous-classes d'armure (1 tissu, 2 cuir, 3 mailles, 4 plaques,
// 6 bouclier, 7 libram, 8 idole, 9 totem ; 0 et moins : cou, doigts, bijoux, main gauche) et d'arme (0-1 hache,
// 2 arc, 3 arme à feu, 4-5 masse, 6 arme d'hast, 7-8 épée, 10 bâton, 13 pugilat, 15 dague, 16 arme de jet,
// 18 arbalète, 19 baguette), une et deux mains. Celles de Classic, plus les armes d'hast du druide (dans ses listes).
const PORT = {
  guerrier: { bit: 1, armures: [1, 2, 3, 4, 6], armes: [0, 1, 2, 3, 4, 5, 6, 7, 8, 10, 13, 15, 16, 18] },
  paladin: { bit: 2, armures: [1, 2, 3, 4, 6, 7], armes: [0, 1, 4, 5, 6, 7, 8] },
  chasseur: { bit: 4, armures: [1, 2, 3], armes: [0, 1, 2, 3, 6, 7, 8, 10, 13, 15, 16, 18] },
  voleur: { bit: 8, armures: [1, 2], armes: [2, 3, 4, 7, 13, 15, 16, 18] },
  pretre: { bit: 16, armures: [1], armes: [4, 10, 15, 19] },
  chaman: { bit: 64, armures: [1, 2, 3, 6, 9], armes: [0, 1, 4, 5, 10, 13, 15] },
  mage: { bit: 128, armures: [1], armes: [7, 10, 15, 19] },
  demoniste: { bit: 256, armures: [1], armes: [7, 10, 15, 19] },
  druide: { bit: 1024, armures: [1, 2, 8], armes: [4, 5, 6, 10, 13, 15] },
};
// Types d'inventaire qui s'équipent (pas les chemises, tabards, sacs ni munitions)
const EQUIPABLES = new Set([1, 2, 3, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 20, 21, 22, 23, 25, 26, 28]);
const ORDRE_SOURCES = { q: 0, v: 1, c: 2, n: 3, d: 4 };
// Texte d'une source, au format des listes de Timesaver (« Quest: … (zone) », « Donjon: boss »)
// Vendeurs du catalogue : seulement les intendants JcJ. Le grade exigé se lit dans le nom de l'objet (« Sergeant
// Major's … » : rang 5), écrit comme dans les listes (« PvP rank 5 (Sergeant Major) »).
const GRADES = { Sergeant: 3, 'Master Sergeant': 4, 'Senior Sergeant': 4, 'Sergeant Major': 5, 'First Sergeant': 5 };
const texteSource = (s, objet) => {
  const [type, nom, zone] = s;
  if (type === 'q') return zone ? `Quest: ${nom} (${zone})` : `Quest: ${nom}`;
  if (type === 'd') return `${zone}: ${nom}${s[7] && s[7].jeton ? ', tier 1 token' : ''}`;
  if (type === 'n') return zone ? `Drop: ${nom} (${zone})` : `Drop: ${nom}`;
  if (type === 'c') return `Crafted: ${nom}, or the Auction House`;
  const chez = zone ? `${nom} (${zone})` : nom;
  const g = /^((?:Master |Senior |First )?Sergeant(?: Major)?)'s /.exec(objet || '');
  return g && GRADES[g[1]] ? `PvP rank ${GRADES[g[1]]} (${g[1]}), from ${chez}` : `Vendor: ${chez}`;
};
// Les objets du catalogue que la classe porte, chacun avec la meilleure source de chaque faction : hors donjon
// d'abord (quête, marchand, artisanat, monstre), puis le donjon le plus bas. Écartés : la qualité commune et en
// dessous, l'artisanat lié quand ramassé (il faut le métier), la quête de test des développeurs, la quête réservée
// à une autre classe. Une entrée : { id, s } (même source pour les deux factions), sinon { id, a, h } (absente : pas
// pour cette faction) ; source : { source, donjon?, raid?, rang?, quete? } (quete : numéro de la quête dont l'objet
// est seulement une récompense).
function sourceCatalogue(x, port, f) {
  // (septième champ d'une source : les classes à qui la quête est réservée)
  const xs = x[9].filter((s) => !(s[0] === 'c' && x[12] === 1) && !(s[0] === 'q' && /\bTest Quest\b/i.test(s[1]))
    && !(s[6] && !(s[6] & port.bit)) && (s[3] === 'b' || s[3] === f));
  const s = xs.map((y) => ({ y, t: texteSource(y, x[0]) }))
    .sort((a, b) => donjon(a.t) - donjon(b.t) || ORDRE_SOURCES[a.y[0]] - ORDRE_SOURCES[b.y[0]] || (a.y[5] || 0) - (b.y[5] || 0))[0];
  if (!s) return null;
  const e = { source: s.t };
  if (donjon(s.t)) e.donjon = true;
  if (raid(s.t)) e.raid = true;
  if (rang(s.t)) e.rang = rang(s.t);
  // Butin de raid : chances de tomber, jeton d'ensemble à échanger (lireRaids)
  if (s.y[7]) Object.assign(e, s.y[7]);
  // Récompense d'une seule quête, sans autre source : elle exclut les autres récompenses de cette quête
  const quetes = new Set(xs.map((y) => (y[0] === 'q' ? y[4] : null)));
  if (quetes.size === 1 && !quetes.has(null)) e.quete = [...quetes][0];
  return e;
}
function catalogueDe(classe, cat) {
  const port = PORT[classe];
  const res = [];
  for (const [id, x] of Object.entries(cat)) {
    const [, qualite, , inv, cl, sc, , , , sources, masque] = x;
    if (qualite < 2 || !EQUIPABLES.has(inv) || !sources.length) continue;
    if (masque && !(masque & port.bit)) continue;
    if (cl === 4 ? sc > 0 && !port.armures.includes(sc) : cl === 2 ? !port.armes.includes(sc) : true) continue;
    const a = sourceCatalogue(x, port, 'a'), h = sourceCatalogue(x, port, 'h');
    if (!a && !h) continue;
    const memes = a && h && a.source === h.source && a.quete === h.quete;
    res.push(memes ? { id: Number(id), s: a } : { id: Number(id), ...(a && { a }), ...(h && { h }) });
  }
  return res;
}

// ------------------------------------------------------------------ raids (WoWTBC.gg)
// Les données de chaque page sont dans /page-data/<chemin>/page-data.json : `loot` (raid → boss → numéros d'objets, et
// quêtes), `gearData` (fiche de chaque objet cité : emplacement, type, classes, boss), et pour une spé `bisList.t1.gear`.
const URL_WOWTBC = 'https://wowtbc.gg/warcraftforever';
const PAGES_RAIDS = { 'Barrow Deeps': 'barrow-deeps', 'Hyjal Summit': 'hyjal-summit', "Onyxia's Lair": 'onyxia-s-lair' };
async function pageWowtbc(chemin, fichier) {
  const brut = await lire(`${URL_WOWTBC.replace('/warcraftforever', '/page-data/warcraftforever')}/${chemin}/page-data.json`, fichier);
  const c = brut && JSON.parse(brut).result.pageContext;
  if (!c || !Array.isArray(c.gearData)) throw new Error(`${URL_WOWTBC}/${chemin}/ : données introuvables, format de la page changé ?`);
  return c;
}
// Emplacement et type du site → type d'inventaire, classe et sous-classe du catalogue (voir PORT)
const INVENTAIRE = { head: 1, neck: 2, shoulder: 3, back: 16, chest: 5, waist: 6, legs: 7, feet: 8, wrist: 9, hands: 10, finger: 11, trinket: 12,
  'one-hand': 13, 'two-hand': 17, 'main hand': 21, 'off hand': 22, 'held in off-hand': 23, thrown: 25, ranged: 26, relic: 28 };
const SOUS_ARMURES = { cloth: 1, leather: 2, mail: 3, plate: 4, shield: 6, libram: 7, idol: 8, totem: 9 };
const SOUS_ARMES = { axe: 0, bow: 2, gun: 3, mace: 4, polearm: 6, sword: 7, staff: 10, 'fist weapon': 13, dagger: 15, thrown: 16, crossbow: 18, wand: 19 };
function genre(x) {
  const inv = x.type === 'shield' ? 14 : INVENTAIRE[x.slot];
  if (x.type in SOUS_ARMES) return [inv, 2, SOUS_ARMES[x.type] + (x.slot === 'two-hand' && ['axe', 'mace', 'sword'].includes(x.type) ? 1 : 0)];
  return [inv, 4, SOUS_ARMURES[x.type] || 0];
}
const masqueDe = (classes) => (classes || []).reduce((m, c) => m | PORT[CLASSES[c.toLowerCase()]].bit, 0);
const chanceButin = (tooltip) => { const m = /whtt-dropchance">[^<\d]*([\d.]+)\s?%/.exec(tooltip || ''); return m ? Number(m[1]) : null; };
// Range dans le catalogue tout le butin des raids : objets des boss, pièces des ensembles T1 (échangées contre un jeton
// du même boss, réservé à trois classes), récompenses des quêtes de raid (tête d'Onyxia). Une source « d » de raid porte
// en huitième champ { chance, jeton }.
const QUETES_RAID = { 'Celebrating Good Times': 7496, 'For All To See': 7491 };
async function lireRaids(cat) {
  let n = 0;
  const chance = async (id) => { const b = await lire(`https://nether.wowhead.com/forever/tooltip/item/${id}?locale=2`, `wh-${id}.json`); return b ? chanceButin(JSON.parse(b).tooltip) : null; };
  const poser = (x, source) => {
    const [inv, cl, sc] = genre(x);
    if (!inv) return;
    const deja = cat[x.id];
    // Les sources de raid du catalogue sont remplacées, les autres restent
    const autres = deja ? deja[9].filter((s) => !raid(texteSource(s, ''))) : [];
    cat[x.id] = [deja ? deja[0] : x.name, x.rarity === 'rare' ? 3 : 4, x.icon, inv, cl, sc, 60, 0, {}, [...autres, ...source],
      masqueDe((x.other_stats || {}).classes) || (deja ? deja[10] : 0), '', 0];
    n++;
  };
  // Les pièces d'ensemble T1 ne sont que dans les fiches des listes de chaque spé
  const pieces = new Map();
  for (const [classeEn, specs] of Object.entries(SPECS)) for (const specEn of Object.keys(specs)) {
    const page = SPEC_WOWTBC(classeEn, specEn);
    for (const x of (await pageWowtbc(`bis-list/${page}`, `wowtbc-bis-${page}.json`)).gearData) if (x.source_type in PAGES_RAIDS) pieces.set(x.id, x);
  }
  for (const [nom, page] of Object.entries(PAGES_RAIDS)) {
    const c = await pageWowtbc(`loot-tables/raids/${page}`, `wowtbc-${page}.json`);
    const fiches = new Map(c.gearData.map((x) => [x.id, x]));
    const boss = new Map();
    for (const b of (c.loot[0] || {}).bosses || []) for (const id of b.items) if (!boss.has(id)) boss.set(id, b.name);
    if (!boss.size) throw new Error(`${URL_WOWTBC}/loot-tables/raids/${page}/ : aucun butin, format de la page changé ?`);
    const jetons = [...boss].map(([id, b]) => ({ ...fiches.get(id), boss: b })).filter((x) => x.slot === 'token');
    for (const x of new Map([...pieces, ...fiches]).values()) {
      if (x.source_type !== nom || x.slot === 'token') continue;
      const b = boss.get(x.id) || x.source;
      const classes = (x.other_stats || {}).classes || [];
      // Pièce d'ensemble absente du butin : elle s'échange contre le jeton que ce boss laisse pour la classe
      const jeton = boss.has(x.id) ? null : jetons.find((j) => j.boss === b && classes.some((k) => j.other_stats.classes.includes(k)));
      const ch = await chance(jeton ? jeton.id : x.id);
      const plus = { ...(ch != null && { chance: ch }), ...(jeton && { jeton: jeton.id }) };
      poser(x, [['d', b === 'Trash' ? 'Trash drop' : b, nom, 'b', x.id, 60, 0, plus]]);
    }
    for (const q of (c.loot[0].quests || [])) for (const id of q.items) {
      const x = fiches.get(id);
      const f = q.faction === 'Horde' ? 'h' : q.faction === 'Alliance' ? 'a' : 'b';
      if (!(q.name in QUETES_RAID)) console.warn(`  quête de raid sans numéro : ${q.name}`);
      if (x) poser(x, [...((cat[id] || [])[9] || []).filter((s) => s[0] === 'q' && s[1] !== q.name && raid(texteSource(s, ''))), ['q', q.name, nom, f, QUETES_RAID[q.name] || 0, 60]]);
    }
  }
  return n;
}
// Source d'un objet de liste que le catalogue ne connaît pas, au format des autres listes, pour chaque faction : { a, h }
const REPS_ALLIANCE = ['Silverwing Sentinels', 'League of Arathor', 'Stormpike Guard', 'Theramore Expeditionary Force'];
const REPS_HORDE = ['Warsong Outriders', 'Defilers', 'Frostwolf Clan', 'Darkspear Raiders'];
function sourceWowtbc(x) {
  const t = x.source_type || '', s = x.source || '';
  const deux = (y) => ({ a: y, h: y });
  if (!s || t === 'Honor Vendor') return {}; // les rangs JcJ sont dans les listes de ForeverBattlegrounds
  if (!t) return deux(x.bind === 'bop' ? s : `${s}, or the Auction House`);
  if (t === 'Reputation') {
    const m = /^(.+) - (\w+)$/.exec(s);
    if (!m) return {};
    const noms = m[1].split(' / ').map((y) => y.replace(/^The /, ''));
    const pour = (autres) => { const y = noms.find((z) => !autres.includes(z)); return y ? `${y} ${m[2]}, reputation vendor` : null; };
    return { a: pour(REPS_HORDE), h: pour(REPS_ALLIANCE) };
  }
  if (/^Quest/.test(t)) {
    // Les quêtes de la vallée d'Alterac sont du JcJ (Equipement.estJcj reconnaît le lieu)
    const q = `Quest: ${s}${/Korrak|Stormpike|Frostwolf/.test(s) ? ', Alterac Valley' : ''}`;
    return { a: /Horde/.test(t) ? null : q, h: /Alliance/.test(t) ? null : q };
  }
  if (t === 'Crafted') return deux(x.bind === 'bop' ? `Crafted: ${s}` : `Crafted: ${s}, or the Auction House`);
  if (/Tarnished Undermine Real/.test(t)) return deux(`Pix Xizzix, Stranglethorn Vale, ${t}s (from dungeon bosses)`);
  const rare = /^(.+?) \(Rare Spawn/.exec(t);
  return deux(rare ? `Drop: ${s} (${rare[1]}, rare spawn)` : `${t}: ${s}`);
}
// La liste raid d'une spé : à chaque emplacement ses objets, du meilleur (rang 1) au moins bon. Les deux anneaux et les
// deux bijoux, deux colonnes du site, alternent : les rangs 1 et 2 sont les deux meilleurs.
async function lireListeRaid(classeEn, specEn, cat) {
  const page = SPEC_WOWTBC(classeEn, specEn);
  const c = await pageWowtbc(`bis-list/${page}`, `wowtbc-bis-${page}.json`);
  const gear = c.bisList && c.bisList.t1 && c.bisList.t1.gear;
  if (!gear) throw new Error(`${URL_WOWTBC}/bis-list/${page}/ : liste T1 introuvable, format de la page changé ?`);
  const fiches = new Map(c.gearData.map((x) => [x.id, x]));
  const port = PORT[CLASSES[classeEn]];
  const colonnes = {};
  for (const [k, xs] of Object.entries(gear)) (colonnes[emplacement(k)] = colonnes[emplacement(k)] || []).push(xs);
  const lignes = [];
  for (const [slot, cols] of Object.entries(colonnes)) {
    const ids = new Set();
    for (let i = 0; i < Math.max(...cols.map((x) => x.length)); i++) for (const col of cols) if (col[i]) ids.add(col[i].id);
    let r = 0;
    for (const id of ids) {
      const x = fiches.get(id);
      if (!x) continue;
      r++;
      const w = sourceWowtbc(x);
      const pour = (f) => {
        const e = cat[id] && cat[id][9].length ? sourceCatalogue(cat[id], port, f) : null;
        const { quete, ...reste } = e || {};
        return e || w[f] ? { ...entree(id, x.name, e ? e.source : w[f]), ...reste } : null;
      };
      const a = pour('a'), h = pour('h');
      // cote : l'objet n'existe que pour une faction (sans h, une ligne vaut pour les deux)
      if (a || h) lignes.push({ slot, rang: r, a, h: a && h && a.source === h.source ? null : h, ...(!h ? { cote: 'a' } : !a ? { cote: 'h' } : {}) });
    }
  }
  return { url: `${URL_WOWTBC}/bis-list/${page}/`, lignes };
}

// Pièces réservées à une classe (ensembles de donjon 2 de « Garder le meilleur pour la fin » et des autres quêtes
// d'Anthion, sceaux d'Eldre'Thalas…) : chaque classe a sa version de la quête, et les listes citent parfois celle d'une
// autre (le masque de Brume-funeste du démoniste pour le mage). Un objet réservé à d'autres classes est remplacé par
// la récompense, au même emplacement, de la version de la quête pour la classe et la faction (versions lues dans la recherche Wowhead), sinon retiré (null).
const MEME_EMPLACEMENT = (i) => (i === 20 ? 5 : i);
// Ensembles de donjon 2 (rares et épiques, niveau 58) : leurs pièces classiques n'ont pas de masque de classe dans le catalogue
const ENSEMBLES_DONJON_2 = [
  [/ of Heroism$/, 1], [/^Soulforge /, 2], [/^Beastmaster's /, 4], [/^Darkmantle /, 8], [/^Virtuous /, 16],
  [/ of The Five Thunders$/, 64], [/^Sorcerer's /, 128], [/^Deathmist /, 256], [/^Feralheart /, 1024],
];
// Classes qui portent un objet (masque, 0 : toutes) : son masque, sinon celui des objets de même nom, sinon son ensemble
function classesDe(id, cat, parNom) {
  const x = cat[id];
  if (!x) return 0;
  if (x[10]) return x[10];
  const m = (parNom.get(x[0]) || []).reduce((r, y) => r | (y[1][10] || 0), 0);
  if (m || x[1] < 3 || x[6] !== 58) return m;
  const e = ENSEMBLES_DONJON_2.find(([re]) => re.test(x[0]));
  return e ? e[1] : 0;
}
async function versionDeClasse(e, classe, faction, cat, parNom) {
  const bit = PORT[classe].bit;
  const x = cat[e.id];
  const m = classesDe(e.id, cat, parNom);
  if (!m || m & bit) return e;
  const q = /^Quest(?: reward)?: (.+?)(?=\s\(|,\s|$)/.exec(e.source);
  if (!q || !x) return null;
  const html = await lire(`https://www.wowhead.com/forever/search?q=${encodeURIComponent(q[1])}`, `wh-quete-${q[1].replace(/\W+/g, '-')}.html`);
  const choix = [];
  for (const v of (html || '').matchAll(/"id":(\d+),"itemrewards":(\[\[[\d,[\]]*\]\]),[^{}]*?"name":"((?:[^"\\]|\\.)*)"[^{}]*?"side":(\d)/g)) {
    if (JSON.parse(`"${v[3]}"`) !== q[1] || !(Number(v[4]) & (faction === 'h' ? 2 : 1))) continue;
    for (const [id] of JSON.parse(v[2])) {
      if (cat[id] && MEME_EMPLACEMENT(cat[id][3]) === MEME_EMPLACEMENT(x[3]) && classesDe(id, cat, parNom) & bit) choix.push({ id, quete: Number(v[1]) });
    }
  }
  // La version de Forever (réservée à la classe dans le catalogue) d'abord
  const c = choix.sort((a, b) => !!(cat[b.id][10] & bit) - !!(cat[a.id][10] & bit) || a.quete - b.quete)[0];
  if (!c) return null;
  const r = { ...e, id: c.id, nom: cat[c.id][0], lienQuete: c.quete };
  delete r.classic;
  return r;
}

async function parLots(xs, n, f) {
  const res = [];
  let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < xs.length) { const k = i++; res[k] = await f(xs[k], k); } }));
  return res;
}

(async () => {
  fs.mkdirSync(CACHE, { recursive: true });
  fs.mkdirSync(SORTIE, { recursive: true });
  const maj = new Date().toISOString().slice(0, 10);
  const { objets: cat, butin } = await lireCatalogue();
  console.log(`catalogue Timesaver : ${Object.keys(cat).length} objets, ${butin.size} au butin des donjons`);
  console.log(`butin des raids (WoWTBC.gg) : ${await lireRaids(cat)} objets`);
  // Présent dans le catalogue avec une source, ou au butin d'un donjon de Forever : l'objet existe dans Forever
  const parNom = new Map();
  for (const [id, x] of Object.entries(cat)) {
    if (!parNom.has(x[0])) parNom.set(x[0], []);
    parNom.get(x[0]).push([Number(id), x]);
  }
  const confirme = (id) => !!(cat[id] && cat[id][9].length) || butin.has(id);
  // Objet qui ne s'obtient qu'en donjon : toutes ses sources du catalogue, ou, sans source, le butin des donjons
  const deDonjon = (id) => (cat[id] && cat[id][9].length ? cat[id][9].every((x) => donjon(texteSource(x, cat[id][0]))) : butin.has(id));
  for (const [classeEn, classe] of Object.entries(CLASSES)) {
    const specs = {};
    const noms = new Map();
    for (const [specEn, spec] of Object.entries(SPECS[classeEn])) {
      const urlFbg = `https://foreverbattlegrounds.com/gearing/${classeEn}/${specEn}/`;
      const urlTs = `https://timesaver.gg/tools/wow-forever/leveling-gear/${classeEn}/${specEn}`;
      const fbg = await lire(urlFbg, `fbg-${classeEn}-${specEn}.html`);
      const ts = specEn === 'feral-tank' ? null : await lire(urlTs, `ts-${classeEn}-${specEn}.html`);
      const listeRaid = await lireListeRaid(classeEn, specEn, cat);
      specs[spec] = {
        sources: { bis: urlFbg, montee: ts ? urlTs : null, raid: listeRaid.url },
        tranches: fbg ? lireFbg(fbg) : {},
        montee: ts ? lireTs(ts) : {},
        raid: { 60: listeRaid.lignes },
      };
      const s = specs[spec];
      // Un titre changé sur le site ferait perdre une tranche sans bruit : mieux vaut s'arrêter avant d'écrire
      const manquent = ['19', '29', '39', '49', '59', '60'].filter((t) => !(s.tranches[t] || []).length);
      if (manquent.length) throw new Error(`${urlFbg} : tranche(s) ${manquent.join(', ')} introuvable(s), format de la page changé ?`);
      if (s.tranches.arrivee) { s.montee.arrivee = s.tranches.arrivee; delete s.tranches.arrivee; }
      // (la liste raid est déjà celle de la classe)
      for (const g of [s.tranches, s.montee]) {
        for (const [k, lignes] of Object.entries(g)) {
          for (const l of lignes) {
            for (const f of ['a', 'h']) {
              if (!l[f]) continue;
              const v = await versionDeClasse(l[f], classe, f, cat, parNom);
              if (v !== l[f]) console.log(`  ${spec} ${k} ${l.slot} : ${l[f].nom} (${l[f].id}) → ${v ? `${v.nom} (${v.id})` : 'retiré'}`);
              l[f] = v;
            }
          }
          g[k] = lignes.filter((l) => l.a || l.h);
        }
      }
      console.log(`${classe}/${spec} : tranches ${Object.keys(s.tranches).join(',')} · montée ${Object.keys(s.montee).join(',')}`);
      for (const l of [...Object.values(s.tranches), ...Object.values(s.montee), ...Object.values(s.raid)].flat()) for (const e of [l.a, l.h]) if (e) {
        noms.set(e.id, e.nom);
        if (e.classic && confirme(e.id)) delete e.classic;
        // La source des listes nomme parfois le boss ou la quête sans le donjon (« Kirtonos the Herald ») : le catalogue tranche
        if (!e.donjon && !e.raid && !e.rang && deDonjon(e.id)) {
          const lieu = ((cat[e.id] || [])[9] || []).map((x) => DONJONS.find((d) => texteSource(x, '').includes(d))).find(Boolean);
          e.donjon = true;
          if (lieu) e.source = `${e.source.replace(/\s*Classic$/, '')}, ${lieu}`;
          console.log(`  ${spec} : ${e.nom} (${e.id}) vient d'un donjon (${e.source})`);
        }
      }
    }
    let catalogue = catalogueDe(classe, cat);
    for (const c of catalogue) if (!noms.has(c.id)) noms.set(c.id, cat[c.id][0]);
    const ids = [...noms.keys()].sort((a, b) => a - b);
    const objets = {};
    await parLots(ids, 3, async (id) => {
      const brut = await lire(`https://nether.wowhead.com/forever/tooltip/item/${id}?locale=2`, `wh-${id}.json`);
      if (!brut) { console.warn(`  objet ${id} (${noms.get(id)}) introuvable sur Wowhead`); return; }
      const o = lireInfobulle(id, JSON.parse(brut), noms.get(id));
      // Niveau requis absent de l'infobulle : celui du catalogue
      if (o.niveauRequis == null && cat[id] && cat[id][6] > 0) o.niveauRequis = cat[id][6];
      objets[id] = o;
    });
    // Objets que leur infobulle réserve à d'autres classes : hors des listes, du catalogue et des objets
    const reserves = new Set(ids.filter((id) => objets[id] && objets[id].classes && !objets[id].classes.includes(classe)));
    for (const id of reserves) { console.log(`  ${classe} : ${objets[id].nom} (${id}) réservé à ${objets[id].classes.join(', ')}, retiré`); delete objets[id]; }
    for (const s of Object.values(specs)) for (const g of [s.tranches, s.montee, s.raid]) for (const [k, lignes] of Object.entries(g)) {
      for (const l of lignes) for (const f of ['a', 'h']) if (l[f] && reserves.has(l[f].id)) l[f] = null;
      g[k] = lignes.filter((l) => l.a || l.h);
    }
    const avant = catalogue.length;
    catalogue = catalogue.filter((c) => objets[c.id] && objets[c.id].type);
    const sortie = { classe, maj, specs, catalogue, objets };
    fs.writeFileSync(path.join(SORTIE, `${classe}.json`), JSON.stringify(sortie));
    console.log(`→ ${classe}.json : ${Object.keys(specs).length} spés, ${catalogue.length} objets du catalogue (${avant - catalogue.length} sans fiche), ${Object.keys(objets).length} objets`);
  }
  if (inconnus.size) console.log('Non reconnus :', [...inconnus].sort((a, b) => b[1] - a[1]).slice(0, 30));
})().catch((e) => { console.error(e); process.exit(1); });
