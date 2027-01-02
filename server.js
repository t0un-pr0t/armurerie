// Gestionnaire de personnages WoW Forever — lit l'armurerie officielle Blizzard.
// Aucune dépendance : Node >= 18 (fetch natif).
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const { convertirCombattant, arbresDe, cleEmplacement, ensembleDe, exemplaire, CLASSES } = require('./combattant.js');
const Equipement = require('./public/simulateur/js/equipement.js');
const Armurerie = require('./armurerie.js');
const Hv = require('./hv.js');
const Journal = require('./journal.js');
const Sauvegarde = require('./sauvegarde.js');
const Sac = require('./sac.js');
const Creneaux = require('./creneaux.js');
const Tournoi = require('./tournoi.js');
const Classements = require('./classements.js');
const Metiers = require('./public/metiers.js');
const Reputations = require('./public/reputations.js');
const { pageCachee, motDePasseOk } = require('./pages-cachees.js');
const { A_PART, situer, habiller } = require('./a-part.js');
const Guilde = require('./guilde.js');
const Lieux = require('./public/lieux.js');
const { creerRoster } = require('./roster.js');
const { creerArtisans } = require('./artisans.js');

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '0.0.0.0';
const REFRESH_MINUTES = Number(process.env.REFRESH_MINUTES) || 15;
const LOCALE = process.env.LOCALE || 'fr-fr';
const ARMORY = 'https://worldofwarcraft.blizzard.com';

const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
// Instances : chacune sa liste de personnages, à l'adresse /<nom>. Le cache des fiches est commun.
// L'ordre est celui du sélecteur. « labase » garde l'ancien fichier characters.json.
const INSTANCES = {
  'labase': 'characters.json',
  'reroll': 'characters-reroll.json',
  'jcjh2': 'characters-jcjh2.json',
  'jcjally': 'characters-jcjally.json',
};
const INSTANCE_DEFAUT = 'labase';
// Toutes les listes suivies : celles du site et celles des armureries à part (a-part.js), qui n'entrent ni dans le sélecteur ni
// au tournoi
const LISTES = { ...INSTANCES, ...Object.fromEntries(Object.entries(A_PART).map(([nom, a]) => [nom, a.fichier])) };
// Instances renommées : ancien nom → nouveau. Les anciennes adresses, cookies et ?instance= y mènent ; leurs données
// (liste, objets de l'hôtel des ventes, tournois, journal) sont reprises au démarrage (migrerRenommees).
const RENOMMEES = { pvp: 'jcjh2' };
const ANCIENS_FICHIERS = { pvp: 'characters-pvp.json' };
const nomActuel = (nom) => (Object.hasOwn(RENOMMEES, nom) ? RENOMMEES[nom] : nom);
const CACHE_FILE = path.join(DATA_DIR, 'cache.json');
const PUBLIC_DIR = path.join(__dirname, 'public');
const REGIONS = ['eu', 'us', 'kr', 'tw'];

// ---------- stockage ----------

function readJson(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return fallback; }
}
function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2));
  fs.renameSync(tmp, file);
}

// Reprend les données d'une instance renommée sous son nouveau nom, une fois : fichier de sa liste, puis son nom dans
// hv.json (listes d'objets), tournois.json (semaines jouées) et journal.json (événements de tournoi).
function migrerRenommees() {
  for (const [ancien, nouveau] of Object.entries(RENOMMEES)) {
    const de = path.join(DATA_DIR, ANCIENS_FICHIERS[ancien] || ''), vers = path.join(DATA_DIR, INSTANCES[nouveau]);
    if (ANCIENS_FICHIERS[ancien] && fs.existsSync(de) && !fs.existsSync(vers)) fs.renameSync(de, vers);
    const hv = path.join(DATA_DIR, 'hv.json'), listesHv = readJson(hv, null);
    if (listesHv && Object.hasOwn(listesHv, ancien)) {
      if (!Object.hasOwn(listesHv, nouveau)) listesHv[nouveau] = listesHv[ancien];
      delete listesHv[ancien];
      writeJson(hv, listesHv);
    }
    const tn = path.join(DATA_DIR, 'tournois.json'), t = readJson(tn, null);
    if (Array.isArray(t?.semaines) && t.semaines.some((x) => x?.instances && Object.hasOwn(x.instances, ancien))) {
      for (const x of t.semaines) {
        if (!x?.instances || !Object.hasOwn(x.instances, ancien)) continue;
        if (!Object.hasOwn(x.instances, nouveau)) x.instances[nouveau] = x.instances[ancien];
        delete x.instances[ancien];
      }
      writeJson(tn, t);
    }
    const jn = path.join(DATA_DIR, 'journal.json'), j = readJson(jn, null);
    if (Array.isArray(j?.evenements) && j.evenements.some((e) => e?.instance === ancien)) {
      for (const e of j.evenements) if (e?.instance === ancien) e.instance = nouveau;
      writeJson(jn, j);
    }
  }
}
migrerRenommees();

const listes = Object.fromEntries(Object.entries(LISTES)
  .map(([nom, fichier]) => [nom, readJson(path.join(DATA_DIR, fichier), [])])); // nom -> [{ region, name, surname }]
const enregistrer = (nom) => writeJson(path.join(DATA_DIR, LISTES[nom]), listes[nom]);
let cache = readJson(CACHE_FILE, {});     // key -> { status, error, fetchedAt, profile }
// Fiches lues avant que les cartes montrent les trois arbres : on complète ceux que la fiche omettait faute de points
const completerArbres = (profile) => {
  if (!Array.isArray(profile?.specs) || !profile.classSlug) return;
  profile.specs = arbresDe(profile.classSlug, profile.specs.map((s) => ({ name: s.name, spentPoints: s.points, icon: { url: s.icon } })),
    Equipement.NOMS_SPES[CLASSES[profile.classSlug]] || {}).map((s) => ({ name: s.nom, points: s.points, icon: s.icone }));
};
for (const e of Object.values(cache)) completerArbres(e?.profile);
// Journal d'activité (journal.js) : ce qui change d'une lecture de fiche à la suivante, commun aux instances
const journal = Journal.creerJournal({ fichier: path.join(DATA_DIR, 'journal.json'), readJson, writeJson });
// Une armurerie à part a son journal : sa centaine de personnages chasserait du journal du site ses propres événements
const journaux = Object.fromEntries(Object.keys(A_PART)
  .map((nom) => [nom, Journal.creerJournal({ fichier: path.join(DATA_DIR, `journal-${nom}.json`), readJson, writeJson })]));
// Objets déjà portés par chaque personnage (sac.js), pour le « ! » des cartes et l'arme qui remplace une canne à pêche.
// Les fiches du cache y entrent dès le démarrage : l'équipement d'avant la prochaine lecture n'est pas perdu.
const sac = Sac.creerSac({ fichier: path.join(DATA_DIR, 'sac.json'), readJson, writeJson });
for (const [key, e] of Object.entries(cache)) {
  try { if (e?.combattant) sac.noter(key, e.combattant.equipement, e.profile?.armoryUpdatedAt || e.combattant.majArmurerie); }
  catch (err) { console.error(`Sac : ${key} (${err.message})`); }
}
// Ce que l'armurerie ne donne pas et qu'on saisit sur les cartes, commun aux instances ; une armurerie à part a les siennes.
// Clé du personnage -> { <métier en anglais>: <clé de Metiers.SPECIALITES> }, ou { <faction de Reputations>: <rang atteint> }
const saisies = (nomFichier) => {
  const fichier = path.join(DATA_DIR, nomFichier), tout = readJson(fichier, {});
  const cle = (nom, key) => (Object.hasOwn(A_PART, nom) ? `${nom}:${key}` : key);
  return {
    de: (nom, key) => tout[cle(nom, key)] || {},
    noter(nom, key, quoi, valeur) { // valeur null : effacée
      const { [quoi]: _, ...reste } = tout[cle(nom, key)] || {}, neuf = valeur == null ? reste : { ...reste, [quoi]: valeur };
      if (Object.keys(neuf).length) tout[cle(nom, key)] = neuf; else delete tout[cle(nom, key)];
      writeJson(fichier, tout);
    },
  };
};
const specialites = saisies('specialites.json'), rangsNotes = saisies('reputations.json');
// Tournoi hebdomadaire (tournoi.js) : résultats et instantanés des combattants, 8 semaines
const tournois = Tournoi.creerTournois({ fichier: path.join(DATA_DIR, 'tournois.json'), readJson, writeJson });
// Classements des spés (sources publiées, simulation, veille des correctifs Blizzard) ; un correctif nouveau va au journal
const classements = Classements.creerClassements({ fichier: path.join(DATA_DIR, 'classements.json'), readJson, writeJson, journal });
// Copie quotidienne des données dans SAUVEGARDE_DIR (sauvegarde.js) ; rien sans ce dossier
const sauvegarde = Sauvegarde.creerSauvegarde({ source: DATA_DIR, dossier: process.env.SAUVEGARDE_DIR || null });

const slugOf = (c) => `${c.name}-${c.surname}`.toLowerCase().replace(/\s+/g, '');
const keyOf = (c) => `${c.region}/${slugOf(c)}`;
const armoryUrl = (c) =>
  `${ARMORY}/${LOCALE}/forever/${c.region}/armory/character/${encodeURIComponent(slugOf(c))}`;
const suitDans = (nom, key) => listes[nom].some((c) => keyOf(c) === key);
const surLeSite = (key) => Object.keys(INSTANCES).some((nom) => suitDans(nom, key));
// Armureries à part dont une page de guilde donne la liste (guilde.js)
const guildes = Object.fromEntries(Object.entries(A_PART).filter(([, a]) => a.guilde).map(([nom, a]) =>
  [nom, Guilde.creerGuilde({ adresse: a.guilde, fichier: path.join(DATA_DIR, `guilde-${nom}.json`), cleDe: keyOf, readJson, writeJson })]));
// Créneaux de jeu (creneaux.js) : dates de mise à jour des fiches, relevées à chaque lecture. Au premier lancement, le
// fichier part des dates déjà connues : celles des fiches en cache et du journal. Un événement du journal est daté de
// la fiche quand elle était nouvelle, sinon de la lecture : l'armurerie date à la seconde, la lecture au millième ; les
// heures de lecture, qui ne disent rien des heures de jeu, sont laissées de côté.
const creneaux = Creneaux.creerCreneaux({
  fichier: path.join(DATA_DIR, 'creneaux.json'), readJson, writeJson,
  amorce: () => {
    const dates = {};
    const ajouter = (cle, t) => { if (t && surLeSite(cle)) (dates[cle] = dates[cle] || []).push(t); };
    for (const e of readJson(path.join(DATA_DIR, 'journal.json'), null)?.evenements || []) {
      if (Date.parse(e?.t) % 1000 === 0) ajouter(e.cle, e.t);
    }
    for (const [cle, e] of Object.entries(cache)) ajouter(cle, e?.profile?.armoryUpdatedAt);
    return dates;
  },
});
// Présences d'une armurerie à part : les créneaux de jeu de ses personnages au-dessus d'un niveau, dans un
// fichier à elle. Au premier lancement, il part de la date des fiches déjà en cache.
const niveauDe = (c) => cache[keyOf(c)]?.profile?.level ?? c.guilde?.niveau ?? 0;
const presenceSuivie = (nom, niveau) => niveau > (A_PART[nom].presences || 0);
const presences = Object.fromEntries(Object.keys(A_PART).map((nom) => [nom, Creneaux.creerCreneaux({
  fichier: path.join(DATA_DIR, `creneaux-${nom}.json`), readJson, writeJson,
  amorce: () => Object.fromEntries(listes[nom].filter((c) => presenceSuivie(nom, niveauDe(c)))
    .map((c) => [keyOf(c), [cache[keyOf(c)]?.profile?.armoryUpdatedAt]])),
})]));

// ---------- lecture de l'armurerie ----------

function extractState(html) {
  const marker = 'var characterProfileInitialState = ';
  const start = html.indexOf(marker);
  if (start < 0) return null;
  const end = html.indexOf('</script>', start);
  const raw = html.slice(start + marker.length, end).trim().replace(/;\s*$/, '');
  return JSON.parse(raw);
}

// Grades JcJ (système d'honneur classique) : l'armurerie donne seulement le numéro (0 = aucun).
const GRADES_JCJ = {
  ALLIANCE: ['Soldat', 'Caporal', 'Sergent', 'Sergent-chef', 'Sergent-major', 'Chevalier',
    'Chevalier-lieutenant', 'Chevalier-capitaine', 'Chevalier-champion', 'Lieutenant-commandant',
    'Commandant', 'Maréchal', 'Grand maréchal', 'Connétable'],
  HORDE: ['Éclaireur', 'Grunt', 'Sergent', 'Sergent-chef', 'Adjudant', 'Garde de pierre',
    'Garde de sang', 'Légionnaire', 'Centurion', 'Champion', 'Lieutenant-général', 'Général',
    'Seigneur de guerre', 'Grand seigneur de guerre'],
};
function gradeJcj(c) {
  const rang = Number(c.pvp?.rank?.value) || 0;
  if (rang <= 0) return null;
  return { rang, nom: GRADES_JCJ[c.faction?.enum]?.[rang - 1] || null };
}

const icon = (o) => o?.media?.content?.assets?.find((a) => a.key === 'icon')?.value;

// Ne garde que ce que l'interface affiche.
function simplify(c) {
  const gear = Object.entries(c.gear || {}).map(([slot, it]) => ({
    slot: cleEmplacement(slot), // même clé que les améliorations (Equipement.aAmeliorer)
    slotName: it.slot?.name || slot,
    id: it.id,
    name: it.name,
    quality: it.quality?.type,
    icon: icon(it),
    wowhead: exemplaire(it) || undefined, // absent : l'objet tel quel
  }));
  const prof = (p) => ({
    name: p.name,
    icon: p.icon?.url,
    skill: p.tiers?.[0]?.skillPoints,
    max: p.tiers?.[0]?.maxSkillPoints,
  });
  const stat = (e) => c.stats?.overview?.find((s) => s.enum === e)?.value?.value;
  // Ensembles portés, une fois chacun (chaque pièce de la fiche répète son ensemble) : les pastilles sous
  // l'équipement, à l'icône de la première pièce. compte : bonus chiffré, compté dans la valeur des pièces (« ! »).
  const ensembles = new Map();
  for (const it of Object.values(c.gear || {})) {
    const e = it?.set && ensembleDe(it.set);
    if (e && !ensembles.has(e.id ?? e.nom)) {
      ensembles.set(e.id ?? e.nom, { id: e.id, nom: e.nom, portes: e.portes, total: e.total, icone: icon(it),
        effets: e.effets.map(({ n, texte, actif, stats }) => ({ n, texte, actif, ...(stats ? { compte: true } : {}) })) });
    }
  }
  return {
    name: c.name,
    surname: c.surname,
    region: c.region,
    level: c.level,
    race: c.race?.name,
    class: c.class?.name,
    classSlug: c.class?.slug,
    faction: c.faction?.enum,
    gender: c.gender?.name,
    ruleset: c.ruleset?.name,
    itemLevel: c.averageItemLevel,
    avatar: c.avatar?.url,
    render: c.render?.foreground?.url,
    // Les trois arbres dans l'ordre du jeu, même ceux que la fiche omet faute de points
    specs: arbresDe(c.class?.slug, c.specs, Equipement.NOMS_SPES[CLASSES[c.class?.slug]] || {})
      .map((s) => ({ name: s.nom, points: s.points, icon: s.icone })),
    professions: [
      ...(c.professions?.primaries || []).map(prof),
      ...(c.professions?.secondaries || []).map(prof),
    ],
    health: stat('HEALTH'),
    mana: stat('MANA'),
    crit: stat('CRITICALSTRIKE'), // % de coup critique (mêlée et distance)
    honorableKills: c.pvp?.honorableKills?.value,
    pvpRank: gradeJcj(c),
    gear,
    ensembles: [...ensembles.values()],
    armoryUpdatedAt: c.lastUpdatedTimestamp?.iso8601,
    isOutdated: c.isOutdated,
  };
}

// Donjons et raids terminés : même format que l'onglet « Donjons et raids » de l'armurerie.
// Pour Forever, Blizzard renvoie pour l'instant toujours {"expansions":[]}.
function simplifyInstances(data) {
  return (data?.expansions || []).flatMap((exp) =>
    (exp.raids || []).map((r) => ({
      expansion: exp.name,
      id: r.id,
      name: r.name,
      level: r.level,
      icon: r.icon?.url,
      difficulties: (r.difficulties || []).map((d) => ({
        name: d.name,
        count: d.count,
        total: d.total,
        bosses: (d.bosses || []).map((b) => ({ name: b.name, kills: b.killCount || 0 })),
      })),
    })));
}

// Champs de bataille (onglet JcJ, pvp.json) : l'armurerie ne liste que ceux déjà joués.
// Les trois de Forever sont toujours rendus, à zéro si besoin, dans cet ordre ; un autre éventuel suit.
const CHAMPS = [
  { cle: 'arathi', nom: "Bassin d'Arathi", re: /arathi/i },
  { cle: 'goulet', nom: 'Goulet des Chanteguerres', re: /chanteguerre|warsong/i },
  { cle: 'sombrelance', nom: 'Îles des Sombrelances', re: /sombrelance|darkspear/i },
];
function simplifyBattlegrounds(data) {
  const lus = (data?.battlegrounds || []).map((b) => ({
    name: b.name,
    wins: b.winCount || 0,
    losses: b.lossCount || 0,
    games: b.games || (b.winCount || 0) + (b.lossCount || 0),
  }));
  const connus = CHAMPS.map(({ cle, nom, re }) => {
    const b = lus.find((x) => re.test(x.name));
    return { cle, ...(b || { name: nom, wins: 0, losses: 0, games: 0 }) };
  });
  const autres = lus.filter((x) => !CHAMPS.some(({ re }) => re.test(x.name))).map((b) => ({ cle: null, ...b }));
  return [...connus, ...autres];
}

// File de requêtes, nouveaux essais, pause demandée par Blizzard et état de la source : armurerie.js
const lecteur = Armurerie.creerLecteur({ entetes: { 'User-Agent': 'Mozilla/5.0 (armurerie-forever)', 'Accept-Language': LOCALE } });

async function fetchInstances(c) {
  return simplifyInstances(await lecteur.demander(`${armoryUrl(c)}/pve/raids.json`));
}

async function fetchBattlegrounds(c) {
  return simplifyBattlegrounds(await lecteur.demander(`${armoryUrl(c)}/pvp.json`));
}

// Réputations (onglet Réputation, reputation.json) : seulement les factions déjà rencontrées, rangées par groupe
// (Forces de l'Alliance, Alliance, Cartel Gentepression…). Valeur et maximum comptés dans le rang en cours.
function simplifyReputations(data) {
  const r = [];
  const parcourir = (groupe, liste) => {
    for (const f of liste || []) {
      if (f.standingType?.enum) r.push({ id: f.id, nom: f.name, groupe, standing: f.standing || f.standingType.name || null,
        rang: f.standingType.enum, valeur: f.value || 0, max: f.maxValue || 0 });
      if (Array.isArray(f.reputations)) parcourir(f.name, f.reputations);
    }
  };
  parcourir(null, data?.reputations);
  return r;
}

async function fetchReputations(c) {
  return simplifyReputations(await lecteur.demander(`${armoryUrl(c)}/reputation.json`));
}

async function fetchCharacter(c) {
  const state = extractState(await lecteur.page(armoryUrl(c)));
  if (!state?.character) throw new Error('Format de page inattendu');
  return state.character;
}

// Toutes classes : fiche réduite pour le simulateur générique (public/simulateur/js/arene.js).
function combattantDe(c, raw) {
  try { return convertirCombattant({ key: keyOf(c), region: c.region, armoryUrl: armoryUrl(c) }, raw); }
  catch (e) { console.error(`Simulateur : ${keyOf(c)} non converti (${e.message})`); return null; }
}

const refreshing = new Map(); // key -> lecture en cours : deux demandes simultanées partagent la même

// force : relit aussi les onglets secondaires, même si Blizzard n'a pas mis la fiche à jour (bouton ⟳ d'une carte)
function refreshOne(c, options) {
  const key = keyOf(c);
  if (!refreshing.has(key)) refreshing.set(key, lireFiche(c, key, options));
  return refreshing.get(key);
}

async function lireFiche(c, key, { force = false } = {}) {
  const prev = cache[key] || {};
  try {
    const raw = await fetchCharacter(c);
    const profile = simplify(raw);
    // Onglets donjons, champs de bataille et réputations : sautés quand Blizzard n'a pas touché à la fiche depuis leur
    // dernière lecture complète. Un échec ne bloque pas la fiche : on garde les dernières valeurs connues (null tant
    // qu'on ne les a jamais lues). frais : champs de bataille et réputations lus tous les deux à cette lecture, seule
    // condition pour mesurer la réputation gagnée par partie.
    const avant = prev.profile || {};
    let frais = false;
    profile.onglets = avant.onglets || null;
    if (Armurerie.ongletsARelire(avant.onglets, profile.armoryUpdatedAt, { force })) {
      const [instances, champs, reputations] = await Promise.allSettled([fetchInstances(c), fetchBattlegrounds(c), fetchReputations(c)]);
      const valeur = (r, repli) => (r.status === 'fulfilled' ? r.value : repli);
      profile.instances = valeur(instances, avant.instances || []);
      profile.battlegrounds = valeur(champs, avant.battlegrounds || null);
      profile.reputations = valeur(reputations, avant.reputations || null);
      frais = champs.status === 'fulfilled' && reputations.status === 'fulfilled';
      // Lecture incomplète : refaite à la prochaine passe
      profile.onglets = frais && instances.status === 'fulfilled'
        ? { fiche: profile.armoryUpdatedAt || null, lu: new Date().toISOString() } : null;
    } else {
      profile.instances = avant.instances || [];
      profile.battlegrounds = avant.battlegrounds || null;
      profile.reputations = avant.reputations || null;
    }
    // VH relevés jour par jour, pour le verso JcJ des cartes (l'armurerie ne donne que le total)
    profile.vhSuivi = Journal.suivreVh(prev.profile?.vhSuivi, profile.honorableKills);
    // Réputation de chaque champ de bataille relevée avec ses parties, pour les points gagnés par partie
    profile.repSuivi = Journal.suivreRep(prev.profile?.repSuivi, profile, { frais });
    // Le journal ne fait jamais échouer une lecture
    const site = surLeSite(key), aPart = Object.keys(A_PART).filter((nom) => suitDans(nom, key));
    for (const j of [...(site ? [journal] : []), ...aPart.map((nom) => journaux[nom])]) {
      try { j.noter(key, prev.profile, profile); } catch (e) { console.error(`Journal : ${key} (${e.message})`); }
    }
    for (const x of [...(site ? [creneaux] : []), ...aPart.filter((nom) => presenceSuivie(nom, profile.level)).map((nom) => presences[nom])]) {
      try { x.noter(key, profile.armoryUpdatedAt); } catch (e) { console.error(`Créneaux : ${key} (${e.message})`); }
    }
    const combattant = combattantDe(c, raw);
    // Le sac non plus (avant de remplacer l'entrée : le « ! » de la nouvelle entrée le lit)
    try { if (combattant) sac.noter(key, combattant.equipement, profile.armoryUpdatedAt); } catch (e) { console.error(`Sac : ${key} (${e.message})`); }
    cache[key] = { status: 'ok', fetchedAt: new Date().toISOString(), profile, combattant };
  } catch (e) {
    cache[key] = {
      ...prev,
      status: e.notFound ? 'notfound' : 'error',
      error: e.message,
      attemptedAt: new Date().toISOString(),
    };
  } finally {
    refreshing.delete(key);
    writeJson(CACHE_FILE, cache);
  }
}

const lastFullRefresh = {}; // instance -> date
// Une instance du site, ou toutes (chaque personnage n'est lu qu'une fois même s'il est dans plusieurs listes)
async function refreshAll(nom) {
  const noms = nom ? [nom] : Object.keys(INSTANCES);
  const vus = new Set();
  const aLire = noms.flatMap((n) => listes[n]).filter((c) => !vus.has(keyOf(c)) && vus.add(keyOf(c)));
  await Armurerie.parLots(aLire, Armurerie.PARALLELE, (c) => refreshOne(c));
  const fin = new Date().toISOString();
  for (const n of noms) lastFullRefresh[n] = fin;
}

// Une armurerie à part se relit une fois par jour : la page de sa guilde, qui donne la liste, puis la fiche de chaque
// personnage lue depuis plus d'un jour. Toutes les heures : les fiches dont la lecture a échoué, et celles dont on suit les
// présences, rangées par heure (Blizzard ne donne que la dernière déconnexion : une lecture par jour n'en verrait qu'une).
// Celles que le site suit aussi sont déjà à jour. Appelée à chaque cycle, elle ne fait que ce qui est dû : un redémarrage ne
// relit rien. tout : demande à la main, toutes les fiches lues depuis plus de dix minutes ; la demande est ouverte à tous, des
// clics répétés n'accablent pas Blizzard.
const MIN = 60 * 1000, JOUR = 24 * 60 * MIN;
const CHAQUE_HEURE = 55 * MIN; // un peu moins d'une heure, pour qu'un cycle sur quatre tombe juste
const majEnCours = new Set();
const aRelire = (nom, c, tout) => {
  const { status, fetchedAt, attemptedAt } = cache[keyOf(c)] || {};
  const souvent = status === 'error' || (status !== 'notfound' && presenceSuivie(nom, niveauDe(c)));
  return Date.now() - Math.max(Date.parse(fetchedAt) || 0, Date.parse(attemptedAt) || 0) >= (tout ? Guilde.A_LA_MAIN : souvent ? CHAQUE_HEURE : JOUR);
};
async function majAPart(nom, { tout = false } = {}) {
  if (majEnCours.has(nom)) return;
  majEnCours.add(nom);
  try {
    const page = guildes[nom]?.aLire({ aLaMain: tout }) ? await guildes[nom].lire() : null;
    if (page) {
      const avant = [...listes[nom]];
      listes[nom].splice(0, Infinity, ...guildes[nom].fusionner(avant, page)); // sur place : une requête en cours tient cette liste
      enregistrer(nom);
      oublierFiches(avant.map(keyOf));
    }
    await Armurerie.parLots(listes[nom].filter((c) => aRelire(nom, c, tout)), Armurerie.PARALLELE, (c) => refreshOne(c));
  } catch (e) { console.error(`${nom} : ${e.message}`); }
  finally { majEnCours.delete(nom); }
}

// La fiche en cache reste tant qu'une liste suit ce personnage
function oublierFiches(cles) {
  const seules = cles.filter((key) => cache[key] && !Object.keys(LISTES).some((nom) => suitDans(nom, key)));
  for (const key of seules) delete cache[key];
  if (seules.length) writeJson(CACHE_FILE, cache);
}

// ---------- API ----------

function view(nom) {
  const sources = { armurerie: lecteur.vue(), hv: suiviHv.etat(), classements: classements.etat() };
  if (Object.hasOwn(A_PART, nom)) {
    const guilde = guildes[nom]?.vue();
    return {
      instance: nom, instances: [], refreshMinutes: JOUR / 60000, lastFullRefresh: guilde?.lu || null,
      sources: { ...(guilde ? { guilde } : {}), ...sources }, ...(guilde ? { guilde: { adresse: A_PART[nom].guilde, lu: guilde.lu } } : {}),
      characters: listes[nom].map(entreeLegere),
    };
  }
  return {
    instance: nom,
    instances: Object.keys(INSTANCES),
    refreshMinutes: REFRESH_MINUTES,
    lastFullRefresh: lastFullRefresh[nom] || null,
    sources,
    characters: listes[nom].map((c) => entree(nom, c)),
  };
}
// Un personnage avec tout ce que montre sa carte
const entree = (nom, c) => ({
  key: keyOf(c),
  ...c,
  armoryUrl: armoryUrl(c),
  refreshing: refreshing.has(keyOf(c)),
  ...sansCombattant(cache[keyOf(c)] || { status: 'pending' }),
  ameliorations: ameliorationsDe(cache[keyOf(c)]),
  jcj: jcjDe(cache[keyOf(c)]),
  specialites: specialites.de(nom, keyOf(c)),
  rangsNotes: rangsNotes.de(nom, keyOf(c)),
});
// Dans une armurerie à part, jusqu'à une centaine de personnages : la liste ne donne que les cartes pliées (40 Ko au lieu de
// 3 Mo, et aucun conseil d'équipement à calculer) ; la fiche entière vient à l'ouverture d'une carte. Ce que la page de la
// guilde dit d'un membre tient lieu de fiche tant que Blizzard ne le connaît pas.
const LEGER = ['name', 'surname', 'level', 'race', 'class', 'classSlug', 'faction', 'avatar', 'armoryUpdatedAt'];
function entreeLegere(c) {
  const { status = 'pending', error, fetchedAt, attemptedAt, profile } = cache[keyOf(c)] || {}, { region, name, surname, guilde: g } = c;
  return {
    key: keyOf(c), region, name, surname, legere: true, rang: g?.rang || null, refreshing: refreshing.has(keyOf(c)), status, error, fetchedAt, attemptedAt,
    profile: profile ? Object.fromEntries(LEGER.map((k) => [k, profile[k]])) : g?.classSlug ? { level: g.niveau, race: g.race, class: g.classe, classSlug: g.classSlug } : null,
  };
}
// Ce que l'interface n'affiche pas : la fiche du simulateur et les relevés de VH et de réputation
const sansCombattant = ({ druide, combattant, ...reste }) => {
  if (!reste.profile?.vhSuivi && !reste.profile?.repSuivi) return reste;
  const { vhSuivi, repSuivi, ...profile } = reste.profile;
  return { ...reste, profile };
};

// Objets portés nettement en dessous du meilleur objet accessible de leur emplacement, au niveau du personnage
// (« ! » jaune sur la carte), pour chaque spé de la classe (Equipement.ameliorationsParSpec) :
//   { defaut, specs: [{ id, nom, points, role, adequation,
//       objets: { <emplacement>: { objet, ratio, tranche, propose: [objets], enAttendant?: [objets] } } }] }
// ou null sans liste pour la classe. defaut : la spé à montrer d'abord (le plus de points de talent, ou celle à laquelle
// l'équipement porté convient nettement mieux). Chaque objet dit où en est la réputation qu'il demande (reputation),
// d'après les réputations lues dans l'armurerie ; enAttendant : ce qui s'achète tout de suite quand il faut encore en
// monter une. Listes de public/simulateur/data/bis (outils/bis.js), lues une fois ; calcul refait à chaque nouvelle
// lecture de fiche.
const BIS_DIR = path.join(PUBLIC_DIR, 'simulateur', 'data', 'bis');
const listesBis = {};
const donneesBis = (classe) => {
  if (!/^[a-z]+$/.test(classe || '')) return null;
  if (!(classe in listesBis)) listesBis[classe] = readJson(path.join(BIS_DIR, `${classe}.json`), null);
  return listesBis[classe];
};
const memoAmeliorations = new WeakMap(); // entrée du cache -> résultat
function ameliorationsDe(entree) {
  const p = entree?.combattant;
  if (!p) return null;
  if (!memoAmeliorations.has(entree)) {
    let r = null;
    try {
      // Réputations de la fiche : Révéré et Exalté seulement si atteints, points restants pour les autres ; sac : les
      // objets déjà portés (« Vous avez déjà mieux »). Le mémo tient : une lecture note le sac puis remplace l'entrée.
      r = Equipement.ameliorationsParSpec({ ...p, reputations: entree.profile?.reputations, sac: sac.objets(p.cle) }, donneesBis(p.classe));
    } catch (e) { console.error(`Améliorations : ${p.cle} (${e.message})`); }
    memoAmeliorations.set(entree, r);
  }
  return memoAmeliorations.get(entree);
}

// Verso JcJ des cartes : grade et grade suivant, VH du jour et de la semaine (relevés de Journal.suivreVh), taux de
// victoire et réputation par partie de chaque champ de bataille (Journal.bilanChamps, relevés de Journal.suivreRep)
// et, pour chaque spé, l'équipement des fournisseurs de champ de bataille qui améliore le plus l'équipement porté et,
// pour une spé à plusieurs arbres (l'Hybride JcJ du druide), où en sont les talents de la fiche (Equipement.jcjParSpec) :
//   { grade: { rang, nom, prochain, sur }, vh: Journal.bilanVh(…), champs: Journal.bilanChamps(…),
//     specs: [{ id, nom, conseils: { arathi: […], … }, build? }] | null }
// Les conseils sont refaits à chaque nouvelle lecture de fiche ; les VH, qui dépendent de l'heure, et les champs à
// chaque requête.
const memoJcj = new WeakMap(); // entrée du cache -> { grade, specs }
function jcjDe(entree) {
  const prof = entree?.profile;
  if (!prof) return null;
  if (!memoJcj.has(entree)) {
    const p = entree.combattant;
    const d = p && donneesBis(p.classe);
    let specs = null;
    if (d?.specs) {
      try {
        specs = Equipement.jcjParSpec({ ...p, reputations: prof.reputations }, d);
      } catch (e) { console.error(`JcJ : ${p.cle} (${e.message})`); specs = null; }
    }
    const grades = GRADES_JCJ[prof.faction] || GRADES_JCJ.ALLIANCE;
    const rang = prof.pvpRank?.rang || 0;
    memoJcj.set(entree, { grade: { rang, nom: prof.pvpRank?.nom || null, prochain: grades[rang] || null, sur: grades.length }, specs });
  }
  return { ...memoJcj.get(entree), vh: Journal.bilanVh(prof.vhSuivi, prof.honorableKills), champs: Journal.bilanChamps(prof.repSuivi, prof) };
}

// Suivi des prix de l'hôtel des ventes (hv.js) : une liste d'objets par instance, dans data/hv.json.
const suiviHv = Hv.creerSuivi({ dossier: DATA_DIR, readJson, writeJson });
// L'hôtel des ventes suivi est celui de la faction de la plupart des personnages de l'instance (Alliance à défaut).
function factionDe(nom) {
  const f = listes[nom].map((c) => cache[keyOf(c)]?.profile?.faction);
  return f.filter((x) => x === 'HORDE').length > f.filter((x) => x === 'ALLIANCE').length ? 'HORDE' : 'ALLIANCE';
}
const majHv = () => suiviHv.cycle(Object.keys(LISTES).map((n) => [n, factionDe(n)]));

// Les personnages d'une instance au format du simulateur générique. Lu canne à pêche en main, un personnage se bat
// avec la dernière arme qu'on lui a vu porter (Sac.remplacerOutil : armesDuSac, ou outil sans arme connue).
function combattants(nom) {
  return {
    capture: lastFullRefresh[nom] || null,
    personnages: listes[nom].map((c) => cache[keyOf(c)]?.combattant).filter(Boolean)
      .map((p) => Sac.remplacerOutil(p, sac.objets(p.cle))),
  };
}

// Les membres d'une armurerie à part, pour « Partir en donjon », « Partir en raid » et son onglet JcE (roster.js)
const roster = creerRoster({ donneesBis, tenue: (p) => Sac.remplacerOutil(p, sac.objets(p.cle)) });
const membresDe = (nom) => listes[nom].map((c) => ({ cle: keyOf(c), c, entree: cache[keyOf(c)] }));
// « J'ai besoin d'un craft » : qui, parmi eux, a le métier (artisans.js)
const artisans = creerArtisans();

// Tournoi de la semaine des instances qui ne l'ont pas encore : joué à la première lecture complète des fiches après
// mercredi 9 h, avec les personnages du simulateur. Tous les personnages suivis y entrent, de toutes les instances
// (labase, reroll, jcjh2, jcjally : Alliance et Horde ensemble), une seule fois chacun : chaque instance montre le même
// tournoi, joué une fois (les matchs sont partagés, tournoi.js). Les matchs laissent la main entre eux (setImmediate) :
// le serveur répond pendant le tournoi. Le vainqueur de chaque tranche entre au journal.
// refaire : synchronisation manuelle, le tournoi de la semaine est rejoué pour toutes les instances avec les fiches du
// moment, et ses vainqueurs déjà au journal en sont retirés.
async function tournoiDeLaSemaine({ refaire = false } = {}) {
  const noms = refaire ? Object.keys(INSTANCES) : tournois.manquantes(Object.keys(INSTANCES));
  if (!noms.length) return;
  const debut = Date.now();
  const tous = [...new Map(Object.keys(INSTANCES).flatMap((n) => combattants(n).personnages).map((p) => [p.cle, p])).values()];
  let res;
  try {
    res = await tournois.jouer(noms.map((n) => [n, tous]), { pause: () => new Promise((r) => setImmediate(r)), refaire });
  } catch (err) {
    console.error(`Tournoi : ${err.message}`);
    return;
  }
  if (refaire && !res.joue) throw new Error('un tournoi est déjà en cours de calcul');
  if (refaire) journal.oublier((e) => e.type === 'tournoi' && e.semaine === res.semaine);
  const joues = noms.filter((n) => !tournois.manquantes([n]).length);
  if (joues.length) console.log(`Tournoi de la semaine du ${res.semaine} : ${joues.join(', ')} (${((Date.now() - debut) / 1000).toFixed(1)} s)`);
  for (const v of res.vainqueurs) {
    const profil = cache[v.cle]?.profile;
    try {
      journal.ajouter(v.cle, { type: 'tournoi', instance: v.instance, semaine: res.semaine, tranche: v.tranche, gagnes: v.gagnes, matchs: v.matchs },
        { perso: [profil?.name, profil?.surname].filter(Boolean).join(' ') || v.cle, classe: profil?.classSlug || null });
    } catch (err) { console.error(`Journal : tournoi de ${v.cle} (${err.message})`); }
  }
}

// Synchronisation manuelle du tournoi (bouton de la page du tournoi) : relit toutes les fiches, puis rejoue le tournoi
// de la semaine. En tâche de fond ; la page suit `synchro` dans GET /api/tournois. Une à la fois, et pas plus d'une
// toutes les 2 minutes (les fiches viennent du site de Blizzard).
const PAUSE_SYNCHRO = 2 * 60 * 1000;
let synchro = null; // { debut, fin, erreur }
function lancerSynchro() {
  if (synchro && !synchro.fin) return { code: 202 };
  const depuis = synchro?.fin ? Date.now() - Date.parse(synchro.fin) : Infinity;
  if (depuis < PAUSE_SYNCHRO) return { code: 429, error: `Synchronisation faite il y a moins de 2 minutes : réessayez dans ${Math.ceil((PAUSE_SYNCHRO - depuis) / 1000)} s.` };
  synchro = { debut: new Date().toISOString(), fin: null, erreur: null };
  (async () => {
    try { await refreshAll(); await tournoiDeLaSemaine({ refaire: true }); } catch (e) { synchro.erreur = e.message; console.error(`Synchro du tournoi : ${e.message}`); }
    synchro.fin = new Date().toISOString();
  })();
  return { code: 202 };
}

function send(res, code, body, type = 'application/json; charset=utf-8', cacheControl = 'no-store', entetes = {}) {
  res.writeHead(code, { 'Content-Type': type, 'Cache-Control': cacheControl, ...entetes });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (d) => { data += d; if (data.length > 1e4) req.destroy(); });
    req.on('end', () => { try { resolve(data ? JSON.parse(data) : {}); } catch (e) { reject(e); } });
    req.on('error', reject);
  });
}

// Accepte « Ohm Let », « ohm-let » ou { name, surname }.
function parseCharacter(body) {
  let { name, surname, full } = body;
  const region = String(body.region || 'eu').toLowerCase();
  if (full && !surname) [name, surname] = String(full).trim().split(/[\s-]+/);
  name = String(name || '').trim();
  surname = String(surname || '').trim();
  if (!name || !surname) throw new Error('Il faut un prénom et un nom (« Prénom Nom »).');
  if (!REGIONS.includes(region)) throw new Error(`Région inconnue : ${region}`);
  const cap = (s) => s.charAt(0).toLocaleUpperCase('fr') + s.slice(1).toLocaleLowerCase('fr');
  return { region, name: cap(name), surname: cap(surname) };
}

// Instance demandée : paramètre ?instance=, sinon la dernière visitée (cookie), sinon labase
const COOKIE = 'instance';
function cookieInstance(req) {
  const m = String(req.headers.cookie || '').match(/(?:^|;\s*)instance=([^;]*)/);
  try { return m ? decodeURIComponent(m[1]) : null; } catch { return null; }
}
function instanceDe(req, url) {
  const brute = url.searchParams.get('instance');
  const demande = brute === null ? null : nomActuel(brute);
  if (demande !== null) {
    if (!(demande in INSTANCES)) throw Object.assign(new Error(`Instance inconnue : ${demande}`), { code: 404 });
    return demande;
  }
  const c = nomActuel(cookieInstance(req));
  return c in INSTANCES ? c : INSTANCE_DEFAUT;
}
const cookieDe = (nom) => `${COOKIE}=${encodeURIComponent(nom)}; Path=/; Max-Age=31536000; SameSite=Lax`;

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2',
};

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const lieu = situer(req.headers.host, url.pathname); // dans une armurerie à part (a-part.js) ; null : sur le site
  const p = lieu ? lieu.chemin : url.pathname;
  try {
    if (lieu?.page && req.method === 'GET') {
      return fs.readFile(path.join(__dirname, lieu.page.fichier), 'utf8', (err, html) =>
        err ? send(res, 500, 'Page absente', 'text/plain') : send(res, 200, habiller(html, lieu), MIME['.html']));
    }
    if (lieu && !lieu.api && !lieu.statique) return send(res, 404, 'Introuvable', 'text/plain');

    // Pages des instances, à /<nom> sans barre finale (/labase, /reroll…) ; / mène à la dernière visitée
    if (!lieu && req.method === 'GET' && !p.startsWith('/api/')) {
      let nom = null;
      try { nom = decodeURIComponent(p.slice(1).replace(/\/$/, '')); } catch { /* adresse mal encodée */ }
      const cachee = pageCachee(nom);
      if (cachee) {
        const attendu = process.env[cachee.variable];
        if (!attendu) return send(res, 404, 'Introuvable', 'text/plain');
        if (!motDePasseOk(req, attendu)) {
          return send(res, 401, 'Mot de passe requis', 'text/plain; charset=utf-8', 'no-store', { 'WWW-Authenticate': `Basic realm="${cachee.nom}", charset="UTF-8"` });
        }
        // Les images portent leur version dans l'adresse (?v=) : le navigateur les garde, lui seul (private)
        const type = path.extname(cachee.fichier), garde = type === '.webp' && url.searchParams.has('v') ? 'private, max-age=31536000, immutable' : 'no-store';
        return fs.readFile(cachee.fichier, (err, buf) => (err ? send(res, 404, 'Introuvable', 'text/plain')
          : send(res, 200, buf, MIME[type], garde, { 'X-Robots-Tag': 'noindex, nofollow' })));
      }
      if (p === '/') { res.writeHead(302, { Location: `/${instanceDe(req, url)}`, 'Cache-Control': 'no-store' }); return res.end(); }
      if (nom !== nomActuel(nom)) { res.writeHead(301, { Location: `/${encodeURIComponent(nomActuel(nom))}${url.search}` }); return res.end(); }
      if (nom in INSTANCES) {
        if (p.endsWith('/')) { res.writeHead(301, { Location: `/${nom}` }); return res.end(); }
        return fs.readFile(path.join(PUBLIC_DIR, 'index.html'), (err, buf) =>
          err ? send(res, 500, 'Page absente', 'text/plain')
              : send(res, 200, buf, MIME['.html'], 'no-store', { 'Set-Cookie': cookieDe(nom) }));
      }
    }

    const instance = !p.startsWith('/api/') ? null : lieu ? lieu.nom : instanceDe(req, url);
    const characters = instance ? listes[instance] : [];
    if (p === '/api/characters' && req.method === 'GET') return send(res, 200, view(instance));
    if (p === '/api/combattants' && req.method === 'GET') {
      const tous = combattants(instance), un = url.searchParams.get('perso'); // ?perso=<clé> : lui seul (quelques Ko au lieu de 600)
      return send(res, 200, un ? { ...tous, personnages: tous.personnages.filter((x) => x.cle === un) } : tous);
    }

    // Donjons et raids d'une armurerie à part : ses membres en bref, puis ceux d'un groupe (?membres=<clé>:<spé>,…) dans un lieu
    let m = p.match(/^\/api\/groupe(?:\/([a-z-]+))?$/);
    if (lieu && m && req.method === 'GET') {
      if (!m[1]) return send(res, 200, { membres: await roster.liste(membresDe(instance)) });
      const ou = Lieux.lieu(m[1]);
      if (!ou) return send(res, 404, { error: 'Donjon ou raid inconnu.' });
      const r = { lieu: ou.id, membres: {}, objets: {} };
      for (const x of (url.searchParams.get('membres') || '').split(',').slice(0, ou.taille + 10)) {
        const [cle, spe] = x.split(':'), d = characters.some((c) => keyOf(c) === cle) ? roster.detail(cache[cle], spe, ou) : null;
        if (!d) continue;
        r.membres[cle] = d.membre;
        Object.assign(r.objets, d.objets);
        await new Promise((ok) => setImmediate(ok)); // les autres requêtes passent entre deux personnages
      }
      return send(res, 200, r);
    }

    // « J'ai besoin d'un craft » d'une armurerie à part : ?quoi=<nom, numéro ou lien>, ou ?metier=&niveau=&specialite=
    if (lieu && p === '/api/craft' && req.method === 'GET') {
      return send(res, 200, artisans.repondre(Object.fromEntries(url.searchParams), membresDe(instance).map((x) => ({ ...x, specialites: specialites.de(instance, x.cle) }))));
    }

    if (p === '/api/characters' && req.method === 'POST') {
      const c = parseCharacter(await readBody(req));
      if (characters.some((x) => keyOf(x) === keyOf(c))) return send(res, 409, { error: 'Déjà dans la liste.' });
      if (guildes[instance]) { c.manuel = true; guildes[instance].inclure(keyOf(c)); } // reste, même hors de la guilde
      characters.push(c);
      enregistrer(instance);
      await refreshOne(c);
      return send(res, 201, view(instance));
    }

    m = p.match(/^\/api\/characters\/([a-z]{2})\/([^/]+)(\/refresh)?$/);
    if (m) {
      const key = `${m[1]}/${decodeURIComponent(m[2])}`;
      const c = characters.find((x) => keyOf(x) === key);
      if (!c) return send(res, 404, { error: 'Personnage absent de la liste.' });
      if (!m[3] && req.method === 'GET') return send(res, 200, entree(instance, c)); // fiche entière d'une liste légère
      if (m[3] && req.method === 'POST') { await refreshOne(c, { force: true }); return send(res, 200, view(instance)); }
      if (!m[3] && req.method === 'DELETE') {
        characters.splice(characters.indexOf(c), 1);
        enregistrer(instance);
        if (c.guilde) guildes[instance]?.exclure(key); // la page de la guilde ne le fera pas revenir
        oublierFiches([key]);
        return send(res, 200, view(instance));
      }
    }

    // Saisies sur une carte : la spécialisation d'un métier, { metier: 'Leatherworking', specialite: 'tribal' }, ou le rang atteint
    // avec une faction, { faction: 'argent', rang: 'HONORED' } ; specialite ou rang null pour l'effacer
    m = p.match(/^\/api\/characters\/([a-z]{2})\/([^/]+)\/(specialite|reputation)$/);
    if (m && req.method === 'PUT') {
      const key = `${m[1]}/${decodeURIComponent(m[2])}`;
      if (!characters.some((x) => keyOf(x) === key)) return send(res, 404, { error: 'Personnage absent de la liste.' });
      const { metier, specialite, faction, rang } = (await readBody(req)) || {};
      if (m[3] === 'specialite') {
        if (!Metiers.SPECIALITES[metier]) return send(res, 400, { error: "Ce métier n'a pas de spécialisation." });
        if (specialite != null && !Metiers.specialite(metier, specialite)) return send(res, 400, { error: 'Spécialisation inconnue.' });
        specialites.noter(instance, key, metier, specialite);
      } else {
        if (!Reputations.connue(faction)) return send(res, 400, { error: 'Réputation inconnue.' });
        if (rang != null && !Reputations.notable(rang)) return send(res, 400, { error: 'Rang inconnu.' });
        rangsNotes.noter(instance, key, faction, rang);
      }
      return send(res, 200, view(instance));
    }

    if (p === '/api/refresh' && req.method === 'POST') {
      // En tâche de fond ; l'interface interroge /api/characters
      if (lieu) majAPart(instance, { tout: true }); else refreshAll(instance);
      await new Promise((r) => setTimeout(r, 50));
      return send(res, 202, view(instance));
    }

    // Journal d'activité des personnages de l'instance, sur 7 jours (tournois : ceux de l'instance)
    // Avec les correctifs Blizzard relevés par la veille des classements (communs à toutes les instances)
    if (p === '/api/journal' && req.method === 'GET') {
      return send(res, 200, { evenements: lieu ? journaux[instance].liste(characters.map(keyOf)) : journal.liste([...characters.map(keyOf), 'classements'], { instance }) });
    }

    // Classements des classes et spés au niveau 60 (JcJ, JcE), avec leurs mouvements
    if (p === '/api/classements' && req.method === 'GET') return send(res, 200, classements.vue());

    // Créneaux de jeu des personnages de l'instance (8 semaines), avec le nom et la classe de chacun
    if (p === '/api/creneaux' && req.method === 'GET') {
      const suivis = lieu ? characters.filter((c) => presenceSuivie(instance, niveauDe(c))) : characters;
      const personnages = suivis.map((c) => ({ cle: keyOf(c), nom: `${c.name} ${c.surname}`, classe: cache[keyOf(c)]?.profile?.classSlug || null }));
      return send(res, 200, { ...(lieu ? presences[instance] : creneaux).grille(personnages.map((x) => x.cle)), personnages });
    }

    // Tournois de l'instance (8 semaines, sans les instantanés), puis une semaine avec les instantanés de ses
    // personnages, de quoi rejouer chaque duel
    if (p === '/api/tournois' && req.method === 'GET') return send(res, 200, { ...tournois.vue(instance), synchro });
    // Synchronisation manuelle : fiches relues, tournoi de la semaine rejoué (lancerSynchro)
    if (p === '/api/tournois/synchro' && req.method === 'POST') {
      const r = lancerSynchro();
      return send(res, r.code, r.error ? { error: r.error, synchro } : { synchro });
    }
    m = p.match(/^\/api\/tournois\/(\d{4}-\d{2}-\d{2})$/);
    if (m && req.method === 'GET') {
      const d = tournois.detail(instance, m[1]);
      return d ? send(res, 200, d) : send(res, 404, { error: 'Pas de tournoi cette semaine-là.' });
    }

    // Hôtel des ventes : prix des objets suivis, ajout (numéro, lien Wowhead ou Umbral, nom anglais), retrait
    if (p === '/api/hv' && req.method === 'GET') return send(res, 200, suiviHv.vue(instance, factionDe(instance)));
    if (p === '/api/hv' && req.method === 'POST') {
      await suiviHv.ajouter(instance, (await readBody(req))?.objet, factionDe(instance));
      return send(res, 201, suiviHv.vue(instance, factionDe(instance)));
    }
    m = p.match(/^\/api\/hv\/(\d+)$/);
    if (m && req.method === 'DELETE') {
      if (!suiviHv.retirer(instance, Number(m[1]))) return send(res, 404, { error: "Cet objet n'est pas suivi." });
      return send(res, 200, suiviHv.vue(instance, factionDe(instance)));
    }

    if (req.method === 'GET' && !p.startsWith('/api/')) {
      if (p === '/simulateur') { res.writeHead(301, { Location: '/simulateur/' + url.search }); return res.end(); }
      const file = path.join(PUBLIC_DIR, p.endsWith('/') ? path.normalize(p) + 'index.html' : path.normalize(p));
      if (!file.startsWith(PUBLIC_DIR)) return send(res, 403, 'Interdit', 'text/plain');
      const ext = path.extname(file);
      // Les images et la police ne changent pas : le navigateur les garde un jour.
      const cacheControl = ['.jpg', '.png', '.webp', '.woff2'].includes(ext) ? 'public, max-age=86400' : 'no-store';
      // Une page ouverte avec ?instance= (lien « Simuler ») en fait l'instance courante pour ses appels à l'API
      const demande = nomActuel(url.searchParams.get('instance'));
      const entetes = ext === '.html' && demande in INSTANCES ? { 'Set-Cookie': cookieDe(demande) } : {};
      return fs.readFile(file, (err, buf) =>
        err ? send(res, 404, 'Introuvable', 'text/plain')
            : send(res, 200, buf, MIME[ext] || 'application/octet-stream', cacheControl, entetes));
    }
    send(res, 404, { error: 'Route inconnue' });
  } catch (e) {
    // e.code n'est un statut HTTP que pour nos erreurs (des erreurs système portent un code texte)
    send(res, Number.isInteger(e.code) && e.code >= 400 && e.code < 600 ? e.code : 400, { error: e.message });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Armurerie Forever : http://localhost:${PORT} (réactualisation toutes les ${REFRESH_MINUTES} min)`);
  // Copie du jour avant la première lecture, puis vérifiée toutes les heures
  sauvegarde.verifier();
  setInterval(sauvegarde.verifier, 3600 * 1000);
  // Lecture de toutes les fiches, puis le tournoi de la semaine s'il manque
  // puis les classements (sources relues une fois par jour, simulation refaite quand le moteur change)
  // Les armureries à part, une fois par jour, sans retarder la suite ; leurs membres sont prêts pour qui prépare un groupe
  const cycle = async () => { await refreshAll(); for (const nom of Object.keys(A_PART)) majAPart(nom).then(() => roster.liste(membresDe(nom))); await tournoiDeLaSemaine(); await classements.maj(); };
  cycle();
  setInterval(cycle, REFRESH_MINUTES * 60 * 1000);
  // Prix de l'hôtel des ventes : publications vérifiées toutes les 10 min, chaque objet relu une fois par publication
  majHv();
  setInterval(majHv, 10 * 60 * 1000);
});
