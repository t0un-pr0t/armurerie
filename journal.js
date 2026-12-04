// Journal d'activité : ce qui a changé d'une lecture de l'armurerie à la suivante, pour chaque personnage
// (niveau, objet rare ou épique, grade JcJ, métier, réputation, VH, victoires en champ de bataille).
// Les événements sont rangés dans data/journal.json, communs aux instances comme le cache des fiches ;
// chaque instance ne lit que ceux de ses personnages.
'use strict';

const JOUR = 24 * 3600 * 1000;
const GARDE_JOURS = 90;        // événements plus anciens oubliés
const MAX_EVENEMENTS = 5000;   // au-delà, les plus anciens partent
const QUALITES_NOTEES = ['RARE', 'EPIC', 'LEGENDARY'];
const PALIERS_METIER = [75, 150, 225, 300];
const PALIERS_VH = [100, 250, 500, 1000, 2500, 5000, 10000, 25000, 50000];
const PALIERS_VICTOIRES = [1, 10, 25, 50, 100, 250, 500, 1000];
const RANGS_REP = ['HATED', 'HOSTILE', 'UNFRIENDLY', 'NEUTRAL', 'FRIENDLY', 'HONORED', 'REVERED', 'EXALTED'];
const AMICAL = RANGS_REP.indexOf('FRIENDLY');

// Plus haut palier franchi en passant de a à b (a exclu, b compris), ou null
const palierFranchi = (paliers, a, b) => paliers.filter((x) => a < x && x <= b).at(-1) ?? null;
const nombre = (x) => (Number.isFinite(x) ? x : null);

// Ce qui a changé entre deux fiches simplify() du même personnage, sans date ni personnage. Une catégorie absente de
// l'une des deux lectures ne donne rien (champs de bataille jamais lus, réputations des fiches lues avant leur ajout).
// Un palier par catégorie et par lecture : le plus haut franchi.
function evenements(avant, apres) {
  if (!avant || !apres) return [];
  const ev = [];

  const na = nombre(avant.level), nb = nombre(apres.level);
  if (na != null && nb != null && nb > na) ev.push({ type: 'niveau', de: na, a: nb });

  // Équipement vide avant (fiche lue pendant un incident de l'armurerie) : tout paraîtrait neuf, rien n'est noté
  if (Array.isArray(avant.gear) && Array.isArray(apres.gear) && avant.gear.length) {
    const portes = new Set(avant.gear.map((g) => g.id));
    for (const g of apres.gear) {
      if (g.id == null || portes.has(g.id) || !QUALITES_NOTEES.includes(g.quality)) continue;
      ev.push({ type: 'objet', id: g.id, nom: g.name, qualite: g.quality, icone: g.icon || null, emplacement: g.slotName || null });
    }
  }

  const ga = avant.pvpRank?.rang || 0, gb = apres.pvpRank?.rang || 0;
  if (gb > ga) ev.push({ type: 'grade', rang: gb, nom: apres.pvpRank.nom || null });

  if (Array.isArray(avant.professions) && Array.isArray(apres.professions)) {
    for (const m of apres.professions) {
      const a = avant.professions.find((x) => x.name === m.name);
      if (!a) { ev.push({ type: 'metier', nom: m.name, icone: m.icon || null, appris: true }); continue; }
      const palier = palierFranchi(PALIERS_METIER, a.skill ?? 0, m.skill ?? 0);
      if (palier) ev.push({ type: 'metier', nom: m.name, icone: m.icon || null, palier });
    }
  }

  const va = nombre(avant.honorableKills), vb = nombre(apres.honorableKills);
  if (va != null && vb != null) {
    const palier = palierFranchi(PALIERS_VH, va, vb);
    if (palier) ev.push({ type: 'vh', palier });
  }

  if (Array.isArray(avant.battlegrounds) && Array.isArray(apres.battlegrounds)) {
    for (const b of apres.battlegrounds) {
      const a = avant.battlegrounds.find((x) => (b.cle ? x.cle === b.cle : x.name === b.name));
      if (!a) continue;
      const palier = palierFranchi(PALIERS_VICTOIRES, a.wins || 0, b.wins || 0);
      if (palier) ev.push({ type: 'victoires', carte: b.cle || null, champ: b.name, palier });
    }
  }

  // Réputation : une faction déjà connue qui monte d'un rang, jusqu'à Amical ou au-delà
  if (Array.isArray(avant.reputations) && Array.isArray(apres.reputations)) {
    for (const f of apres.reputations) {
      const a = avant.reputations.find((x) => x.id === f.id);
      const ra = RANGS_REP.indexOf(a?.rang), rb = RANGS_REP.indexOf(f.rang);
      if (a && ra >= 0 && rb > ra && rb >= AMICAL) ev.push({ type: 'reputation', id: f.id, faction: f.nom, standing: f.standing, rang: f.rang });
    }
  }
  return ev;
}

// fichier : data/journal.json ; readJson, writeJson : ceux du serveur ; maintenant : horloge (remplacée par les tests).
function creerJournal({ fichier, readJson, writeJson, maintenant = () => Date.now() }) {
  const lu = readJson(fichier, null);
  let tous = Array.isArray(lu?.evenements) ? lu.evenements : [];

  // Note ce qui a changé entre deux lectures du personnage `cle`. Rien à la première lecture (pas de fiche avant).
  // Date : la mise à jour de la fiche par l'armurerie quand elle est nouvelle (le changement a eu lieu avant), sinon
  // l'heure de la lecture. Un objet déjà noté pour ce personnage ne l'est pas deux fois (changement d'ensemble).
  function noter(cle, avant, apres) {
    const ev = evenements(avant, apres).filter((e) =>
      e.type !== 'objet' || !tous.some((x) => x.cle === cle && x.type === 'objet' && x.id === e.id));
    if (!ev.length) return [];
    const ici = maintenant();
    const armurerie = Date.parse(apres.armoryUpdatedAt), precedente = Date.parse(avant.armoryUpdatedAt);
    const quand = Number.isFinite(armurerie) && armurerie <= ici && (!Number.isFinite(precedente) || armurerie > precedente) ? armurerie : ici;
    const t = new Date(quand).toISOString();
    const perso = [apres.name, apres.surname].filter(Boolean).join(' ');
    // Personnage en tête, puis l'événement ; un champ de l'événement du même nom n'écrase pas le personnage
    const qui = { t, cle, perso, classe: apres.classSlug || null };
    const notes = ev.map((e) => ({ ...qui, ...e, ...qui }));
    const limite = ici - GARDE_JOURS * JOUR;
    tous = [...tous, ...notes].filter((e) => Date.parse(e.t) >= limite)
      .sort((a, b) => Date.parse(a.t) - Date.parse(b.t)).slice(-MAX_EVENEMENTS);
    writeJson(fichier, { evenements: tous });
    return notes;
  }

  // Événements des personnages `cles` des `jours` derniers jours, du plus récent au plus ancien (`max` au plus).
  function liste(cles, { jours = 7, max = 200 } = {}) {
    const suivis = new Set(cles);
    const depuis = maintenant() - jours * JOUR;
    return tous.filter((e) => suivis.has(e.cle) && Date.parse(e.t) >= depuis)
      .sort((a, b) => Date.parse(b.t) - Date.parse(a.t)).slice(0, max);
  }

  return { noter, liste };
}

module.exports = { evenements, creerJournal, PALIERS_METIER, PALIERS_VH, PALIERS_VICTOIRES };
