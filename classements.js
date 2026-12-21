// Classements des classes et spécialisations au niveau 60, en JcJ et en JcE, tenus à jour à chaque rééquilibrage.
//  - Sources publiées (Timesaver, ForeverSpec) : relues une fois par jour ; un instantané n'est gardé que si les
//    rangs changent, l'ancien sert à montrer les mouvements (▲ ▼) et chaque changement est noté dans l'historique.
//  - Notre simulation : tous les duels entre les spés types de l'arène (niveau 60), refaite seulement quand le moteur
//    change (empreinte de arene.js), c.-à-d. quand un correctif y a été transposé.
//  - Veille des correctifs Blizzard (notes de Timesaver) : un correctif nouveau est noté dans le journal, « à
//    transposer » tant qu'il n'est pas dans public/simulateur/data/correctifs.json.
// Tout est rangé dans data/classements.json.
'use strict';

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const Arene = require('./public/simulateur/js/arene.js');

const HEURE = 3600 * 1000;
const RELECTURE = 20 * HEURE;          // une lecture par jour des sources
const MAX_HISTORIQUE = 400;
const DUELS = 40;                      // duels par match de la simulation
const GRAINE = 20261216;
const MOTEUR = path.join(__dirname, 'public/simulateur/js/arene.js');
const TRANSPOSES = path.join(__dirname, 'public/simulateur/data/correctifs.json');

const TS = 'https://timesaver.gg/guides/wow-forever';
const FS = 'https://foreverspec.com/tier-lists';
const SOURCES = [
  { source: 'timesaver', categorie: 'jcj', format: 'timesaver', url: `${TS}/tier-list/pvp` },
  { source: 'timesaver', categorie: 'dps', format: 'timesaver', url: `${TS}/tier-list/dps` },
  { source: 'timesaver', categorie: 'soins', format: 'timesaver', url: `${TS}/tier-list/healers` },
  { source: 'timesaver', categorie: 'tank', format: 'timesaver', url: `${TS}/tier-list/tanks` },
  { source: 'foreverspec', categorie: 'jcj', format: 'foreverspec', url: `${FS}/pvp/` },
  { source: 'foreverspec', categorie: 'dps', format: 'foreverspec', url: `${FS}/pve-dps/` },
  { source: 'foreverspec', categorie: 'soins', format: 'foreverspec', url: `${FS}/pve-healer/` },
  { source: 'foreverspec', categorie: 'tank', format: 'foreverspec', url: `${FS}/pve-tank/` },
];
const NOMS_SOURCES = { timesaver: 'Timesaver', foreverspec: 'ForeverSpec' };
const CATEGORIES = { jcj: 'JcJ', dps: 'JcE · dégâts', soins: 'JcE · soins', tank: 'JcE · tank' };
const PATCHS = `${TS}/patch-notes`;

const CLASSES_EN = {
  warrior: 'guerrier', paladin: 'paladin', hunter: 'chasseur', rogue: 'voleur', priest: 'pretre',
  shaman: 'chaman', mage: 'mage', warlock: 'demoniste', druid: 'druide',
};
const SPECS_EN = {
  balance: 'equilibre', feral: 'farouche', restoration: 'restauration', 'beast-mastery': 'maitrise',
  marksmanship: 'precision', survival: 'survie', arcane: 'arcanes', fire: 'feu', frost: 'givre', holy: 'sacre',
  protection: 'protection', retribution: 'vindicte', discipline: 'discipline', shadow: 'ombre',
  assassination: 'assassinat', combat: 'combat', subtlety: 'finesse', elemental: 'elementaire',
  enhancement: 'amelioration', affliction: 'affliction', demonology: 'demonologie', destruction: 'destruction',
  arms: 'armes', fury: 'fureur',
};
const NOMS_SPECS = {
  equilibre: 'Équilibre', farouche: 'Farouche', 'farouche-tank': 'Farouche (ours)', restauration: 'Restauration',
  maitrise: 'Maîtrise des bêtes', precision: 'Précision', survie: 'Survie', arcanes: 'Arcanes', feu: 'Feu',
  givre: 'Givre', sacre: 'Sacré', protection: 'Protection', vindicte: 'Vindicte', discipline: 'Discipline',
  ombre: 'Ombre', assassinat: 'Assassinat', combat: 'Combat', finesse: 'Finesse', elementaire: 'Élémentaire',
  amelioration: 'Amélioration', affliction: 'Affliction', demonologie: 'Démonologie', destruction: 'Destruction',
  armes: 'Armes', fureur: 'Fureur',
};
const POINTS = { S: 5, A: 4, B: 3, C: 2, D: 1, F: 0 };
const MOIS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];

// « druid/feral » ou « Feral Druid » → « druide:farouche » (l'ours en tank), ou null pour une spé inconnue
function cleSpec(classeEn, specEn, categorie) {
  const classe = CLASSES_EN[classeEn], spec = SPECS_EN[specEn];
  if (!classe || !spec) return null;
  return `${classe}:${spec === 'farouche' && categorie === 'tank' ? 'farouche-tank' : spec}`;
}
const tierOk = (t) => Object.hasOwn(POINTS, t);
const sansBalises = (html) => html.replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, '').replace(/<[^>]*>/g, '\n')
  .replace(/&amp;/g, '&').replace(/&#x27;|&#39;|&rsquo;/g, "'").replace(/&nbsp;/g, ' ');
const jourIso = (d) => (Number.isFinite(d.getTime()) ? d.toISOString().slice(0, 10) : null);
// « 9 December 2026 » → « 2026-12-09 »
const dateEn = (j, mois, an) => {
  const m = MOIS.indexOf(String(mois).toLowerCase());
  return m < 0 ? null : jourIso(new Date(Date.UTC(Number(an), m, Number(j))));
};

// Page de Timesaver : les rangs sont dans les données de la page (« "list":"pvp","spec":"warrior/fury","tier":"S" »,
// échappées dans le flux Next.js). Patch : le numéro le plus cité (1.60.1).
//   → { date, patch, rangs: { 'guerrier:fureur': 'S', … } }
function lireTimesaver(html, categorie) {
  const brut = html.replace(/\\"/g, '"');
  const rangs = {};
  for (const m of brut.matchAll(/"list":"[a-z-]+","spec":"([a-z-]+)\/([a-z-]+)","tier":"([A-Z])"/g)) {
    const cle = cleSpec(m[1], m[2], categorie);
    if (cle && tierOk(m[3]) && !rangs[cle]) rangs[cle] = m[3];
  }
  const date = (brut.match(/"dateModified":"(\d{4}-\d{2}-\d{2})/) || [])[1] || null;
  const vus = {};
  for (const [p] of brut.matchAll(/\b1\.\d{1,3}\.\d{1,3}\b/g)) vus[p] = (vus[p] || 0) + 1;
  const patch = Object.entries(vus).sort((a, b) => b[1] - a[1])[0]?.[0] || null;
  return { date, patch, rangs };
}

// Page de ForeverSpec : « Updated 9 December 2026 », puis chaque lettre (S, A, B…) suivie de ses spés
// (« Subtlety Rogue »), jusqu'à « How we rank ».
function lireForeverSpec(html, categorie) {
  const lignes = sansBalises(html).split('\n').map((l) => l.trim()).filter(Boolean);
  const debut = lignes.findIndex((l) => /^Updated \d{1,2} [A-Za-z]+ \d{4}$/.test(l));
  const rangs = {};
  let date = null;
  if (debut >= 0) {
    const [, j, mois, an] = lignes[debut].match(/^Updated (\d+) (\w+) (\d+)$/);
    date = dateEn(j, mois, an);
    let tier = null;
    for (const l of lignes.slice(debut + 1)) {
      if (/^How we rank/i.test(l)) break;
      if (/^[SABCDF]$/.test(l)) { tier = l; continue; }
      const m = tier && l.match(/^([A-Za-z ]+) (Warrior|Paladin|Hunter|Rogue|Priest|Shaman|Mage|Warlock|Druid)$/);
      if (!m) continue;
      const cle = cleSpec(m[2].toLowerCase(), m[1].toLowerCase().replace(/ /g, '-'), categorie);
      if (cle && !rangs[cle]) rangs[cle] = tier;
    }
  }
  return { date, patch: null, rangs };
}

// Notes de correctifs de Timesaver : chaque titre « Hotfixes December 15: … » ou « Verdict for your spec: December 15
// tuning » est un correctif, avec le texte qui le suit (300 caractères). L'année est celle de `maintenant`, ou la
// précédente si la date tomberait plus tard.
//   → [{ id, titre, date, extrait }], du plus récent au plus ancien
function lireCorrectifs(html, maintenant = Date.now()) {
  const titres = [...html.matchAll(/<h2[^>]*\bid="([^"]+)"[^>]*>([\s\S]*?)<\/h2>/g)]
    .map((m) => ({ id: m[1], titre: sansBalises(m[2]).replace(/\s+/g, ' ').trim(), debut: m.index, fin: m.index + m[0].length }));
  const ici = new Date(maintenant);
  const res = [];
  titres.forEach((t, i) => {
    const m = t.titre.match(/^(?:Hotfixes|Verdict for your spec:)\s+([A-Za-z]+) (\d{1,2})\b/);
    if (!m) return;
    let date = dateEn(m[2], m[1], ici.getUTCFullYear());
    if (!date) return;
    if (Date.parse(date) > maintenant + 2 * 24 * HEURE) date = dateEn(m[2], m[1], ici.getUTCFullYear() - 1);
    const texte = sansBalises(html.slice(t.fin, titres[i + 1]?.debut ?? t.fin + 20000)).replace(/\s+/g, ' ').trim();
    res.push({ id: t.id, titre: t.titre, date, extrait: texte.slice(0, 300) });
  });
  return res.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
}

const tierDe = (score) => (score >= 4.5 ? 'S' : score >= 3.5 ? 'A' : score >= 2.5 ? 'B' : score >= 1.5 ? 'C' : 'D');
const nomSpec = (cle) => {
  const [classe, spec] = cle.split(':');
  return { cle, classe, spec, classeNom: Arene.CLASSES[classe]?.nom || classe, specNom: NOMS_SPECS[spec] || spec };
};

// Consensus d'une catégorie : moyenne des rangs des sources (S = 5 … D = 1), et son mouvement depuis l'instantané
// précédent de chaque source.
//   → [{ cle, classe, spec, classeNom, specNom, score, tier, avant, sources: { timesaver: { tier, avant } } }], du
//     meilleur au moins bon
function consensus(sources, categorie) {
  const lues = Object.entries(sources).filter(([, s]) => s.categorie === categorie);
  const cles = new Set(lues.flatMap(([, s]) => Object.keys(s.rangs)));
  const moyenne = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
  return [...cles].map((cle) => {
    const par = {};
    const maintenant = [], avant = [];
    for (const [, s] of lues) {
      const t = s.rangs[cle];
      if (!t) continue;
      const a = s.precedent?.rangs?.[cle] || null;
      par[s.source] = { tier: t, avant: a && a !== t ? a : null };
      maintenant.push(POINTS[t]);
      avant.push(POINTS[a || t]);
    }
    const score = moyenne(maintenant), score0 = moyenne(avant);
    return { ...nomSpec(cle), score: Math.round(score * 100) / 100, tier: tierDe(score),
      avant: Math.abs(score - score0) > 1e-9 ? Math.round(score0 * 100) / 100 : null, sources: par };
  }).sort((a, b) => b.score - a.score || a.classeNom.localeCompare(b.classeNom));
}

const memesRangs = (a, b) => {
  const ka = Object.keys(a || {}), kb = Object.keys(b || {});
  return ka.length === kb.length && ka.every((k) => a[k] === b[k]);
};
const empreinte = (texte) => crypto.createHash('sha256').update(texte).digest('hex').slice(0, 16);

function creerClassements({ fichier, readJson, writeJson, journal = null, maintenant = () => Date.now(),
  telecharger = defaut, moteur = () => fs.readFileSync(MOTEUR, 'utf8'), transposes = lireTransposes,
  adversaires = () => Arene.adversairesTypes(60) } = {}) {
  const lu = readJson(fichier, null) || {};
  const etat = { sources: lu.sources || {}, historique: lu.historique || [], correctifs: lu.correctifs || null,
    veille: lu.veille || null, simulation: lu.simulation || null };
  let enCours = null, simulationEnCours = false;
  let dernieresErreurs = []; // de la dernière mise à jour, pour etat()
  const ecrire = () => writeJson(fichier, etat);

  // Relit une source ; garde l'instantané précédent si les rangs ont changé et note chaque mouvement
  async function lireSource(def) {
    const cle = `${def.source}:${def.categorie}`;
    const html = await telecharger(def.url);
    const lu = (def.format === 'timesaver' ? lireTimesaver : lireForeverSpec)(html, def.categorie);
    if (!Object.keys(lu.rangs).length) throw new Error(`${cle} : aucun rang lu (page changée ?)`);
    const ici = new Date(maintenant()).toISOString();
    const ancien = etat.sources[cle];
    const change = ancien && !memesRangs(ancien.rangs, lu.rangs);
    if (change) {
      for (const k of new Set([...Object.keys(ancien.rangs), ...Object.keys(lu.rangs)])) {
        if (ancien.rangs[k] !== lu.rangs[k]) {
          etat.historique.push({ t: ici, date: lu.date, patch: lu.patch, source: def.source, categorie: def.categorie,
            cle: k, de: ancien.rangs[k] || null, a: lu.rangs[k] || null });
        }
      }
      etat.historique = etat.historique.slice(-MAX_HISTORIQUE);
    }
    etat.sources[cle] = {
      source: def.source, categorie: def.categorie, url: def.url, lu: ici, date: lu.date, patch: lu.patch,
      rangs: lu.rangs, depuis: change || !ancien ? ici : ancien.depuis,
      precedent: change ? { date: ancien.date, patch: ancien.patch, rangs: ancien.rangs } : ancien?.precedent || null,
    };
  }

  // Veille : les correctifs jamais vus sont notés dans le journal (pas à la toute première lecture, qui ne fait que
  // relever ceux qui existent déjà)
  async function veiller() {
    const lus = lireCorrectifs(await telecharger(PATCHS), maintenant());
    if (!lus.length) throw new Error('correctifs : aucun titre lu (page changée ?)');
    const premiere = !etat.correctifs;
    const connus = new Set((etat.correctifs || []).map((c) => c.id));
    const ici = new Date(maintenant()).toISOString();
    for (const c of lus) {
      if (connus.has(c.id)) continue;
      if (!premiere && journal) journal.ajouter('classements', { type: 'correctif', id: c.id, titre: c.titre, date: c.date });
      (etat.correctifs ||= []).push({ ...c, vu: ici });
    }
    etat.correctifs = (etat.correctifs || []).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)).slice(0, 60);
    etat.veille = ici;
  }

  // Tous les duels entre spés types au niveau 60, un match à la fois (le serveur répond entre deux)
  async function simuler() {
    const code = moteur();
    const id = empreinte(code);
    if (simulationEnCours || etat.simulation?.empreinte === id) return false;
    simulationEnCours = true;
    try {
      const types = adversaires();
      const gains = types.map(() => 0);
      for (let i = 0; i < types.length; i++) {
        for (let j = i + 1; j < types.length; j++) {
          await new Promise((r) => setImmediate(r));
          const r = Arene.serie(types[i], types[j], DUELS, GRAINE);
          gains[i] += r.taux + r.tauxNul / 2;
          gains[j] += 1 - r.taux - r.tauxNul / 2;
        }
      }
      const ancien = etat.simulation;
      const rangs = types.map((p, i) => ({ ...nomSpec(`${p.classe}:${p.spec}`), taux: Math.round(gains[i] / (types.length - 1) * 1000) / 1000 }))
        .sort((a, b) => b.taux - a.taux);
      etat.simulation = {
        empreinte: id, t: new Date(maintenant()).toISOString(), duels: DUELS, rangs,
        transposes: transposes().map((c) => c.id),
        precedent: ancien ? { t: ancien.t, transposes: ancien.transposes || [], rangs: ancien.rangs.map(({ cle, taux }) => ({ cle, taux })) } : null,
      };
      ecrire();
      return true;
    } finally { simulationEnCours = false; }
  }

  // Mise à jour : sources et veille si la dernière lecture date de plus de 20 h (ou `force`), simulation si le
  // moteur a changé. Une source illisible garde son dernier instantané. → { erreurs }
  function maj({ force = false } = {}) {
    if (enCours) return enCours;
    enCours = (async () => {
      const erreurs = [];
      const vieux = (t) => force || !t || maintenant() - Date.parse(t) > RELECTURE;
      for (const def of SOURCES) {
        if (!vieux(etat.sources[`${def.source}:${def.categorie}`]?.lu)) continue;
        try { await lireSource(def); } catch (e) { erreurs.push(e.message); }
      }
      if (vieux(etat.veille)) { try { await veiller(); } catch (e) { erreurs.push(e.message); } }
      ecrire();
      try { await simuler(); } catch (e) { erreurs.push(`simulation : ${e.message}`); }
      dernieresErreurs = erreurs;
      if (erreurs.length) console.warn('Classements :', erreurs.join(' ; '));
      return { erreurs };
    })().finally(() => { enCours = null; });
    return enCours;
  }

  // Ce que montre la page : consensus par catégorie, sources, simulation, correctifs (transposés ou non), historique
  function vue() {
    const faits = transposes();
    const fait = new Map(faits.map((c) => [c.id, c]));
    const simulation = etat.simulation && {
      ...etat.simulation,
      rangs: etat.simulation.rangs.map((r, i) => {
        const p = etat.simulation.precedent?.rangs;
        const j = p ? p.findIndex((x) => x.cle === r.cle) : -1;
        return { ...r, ...nomSpec(r.cle), place: i + 1, placeAvant: j >= 0 ? j + 1 : null, tauxAvant: j >= 0 ? p[j].taux : null };
      }),
    };
    return {
      categories: Object.entries(CATEGORIES).map(([id, nom]) => ({ id, nom, rangs: consensus(etat.sources, id) })),
      sources: Object.values(etat.sources).map(({ rangs, precedent, ...s }) => ({
        ...s, nom: NOMS_SOURCES[s.source], specs: Object.keys(rangs).length, precedent: precedent ? { date: precedent.date, patch: precedent.patch } : null })),
      simulation,
      correctifs: (etat.correctifs || []).map((c) => ({ ...c, transpose: fait.get(c.id) || null })),
      historique: etat.historique.slice(-120).reverse().map((h) => ({ ...h, ...nomSpec(h.cle), nomSource: NOMS_SOURCES[h.source] })),
      veille: etat.veille, enCours: !!enCours || simulationEnCours,
    };
  }

  // État des sources pour l'interface, comme Armurerie.vue() : la plus ancienne des lectures (une par jour)
  function sante() {
    const lus = SOURCES.map((d) => etat.sources[`${d.source}:${d.categorie}`]?.lu);
    const lu = lus.every(Boolean) ? lus.reduce((a, b) => (a < b ? a : b)) : null;
    return { etat: dernieresErreurs.length ? 'panne' : lu ? 'ok' : 'attente', lu, erreur: dernieresErreurs.join(' ; ') || null, reprise: null };
  }

  return { maj, vue, simuler, etat: sante };
}

// Correctifs déjà transposés dans le moteur : [{ id, date, resume }] (fichier du dépôt, tenu à la main)
function lireTransposes() {
  try { const x = JSON.parse(fs.readFileSync(TRANSPOSES, 'utf8')); return Array.isArray(x) ? x : []; } catch { return []; }
}

async function defaut(url) {
  const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (armurerie-forever)', 'Accept-Language': 'en' },
    signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw new Error(`${url} : HTTP ${r.status}`);
  return r.text();
}

module.exports = { creerClassements, lireTimesaver, lireForeverSpec, lireCorrectifs, consensus, cleSpec, tierDe, SOURCES };
