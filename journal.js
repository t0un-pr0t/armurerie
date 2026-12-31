// Journal d'activité : ce qui a changé d'une lecture de l'armurerie à la suivante, pour chaque personnage
// (niveau, objet rare ou épique, grade JcJ, métier, réputation, VH, victoires en champ de bataille).
// Les événements sont rangés dans data/journal.json, communs aux instances comme le cache des fiches ;
// chaque instance ne lit que ceux de ses personnages.
'use strict';

const Equipement = require('./public/simulateur/js/equipement.js');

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
      ev.push({ type: 'objet', id: g.id, nom: g.name, qualite: g.quality, icone: g.icon || null, emplacement: g.slotName || null,
        ...(g.wowhead ? { wowhead: g.wowhead } : {}) });
    }
  }

  const ga = avant.pvpRank?.rang || 0, gb = apres.pvpRank?.rang || 0;
  if (gb > ga) ev.push({ type: 'grade', rang: gb, nom: apres.pvpRank.nom || null });

  // Métiers vides avant (fiche renvoyée sans métiers par l'armurerie) : tous paraîtraient appris, rien n'est noté
  if (Array.isArray(avant.professions) && Array.isArray(apres.professions) && avant.professions.length) {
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
  // Faux « appris » notés avant la garde des métiers vides (evenements) : réécrits sans eux une fois pour toutes
  const sains = sansFauxApprentissages(tous);
  if (sains.length !== tous.length) { tous = sains; writeJson(fichier, { evenements: tous }); }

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
    ranger(notes, ici);
    return notes;
  }

  // Événement qui ne vient pas d'une fiche (vainqueur du tournoi de la semaine), daté de maintenant. Le même événement
  // (mêmes champs, hors personnage et date) déjà noté pour ce personnage ne l'est pas deux fois.
  //   → l'événement noté, ou null
  function ajouter(cle, evenement, { perso = '', classe = null } = {}) {
    const champs = propres(evenement);
    if (!cle || tous.some((x) => x.cle === cle && propres(x) === champs)) return null;
    const ici = maintenant();
    const qui = { t: new Date(ici).toISOString(), cle, perso, classe };
    const note = { ...qui, ...evenement, ...qui };
    ranger([note], ici);
    return note;
  }

  // Ajoute des événements, oublie ceux de plus de 90 jours (5000 au plus), puis écrit le fichier
  function ranger(notes, ici) {
    const limite = ici - GARDE_JOURS * JOUR;
    tous = [...tous, ...notes].filter((e) => Date.parse(e.t) >= limite)
      .sort((a, b) => Date.parse(a.t) - Date.parse(b.t)).slice(-MAX_EVENEMENTS);
    writeJson(fichier, { evenements: tous });
  }

  // Événements des personnages `cles` des `jours` derniers jours, du plus récent au plus ancien (`max` au plus).
  // Un événement propre à une instance (tournoi) n'apparaît que dans celle-ci.
  function liste(cles, { jours = 7, max = 200, instance } = {}) {
    const suivis = new Set(cles);
    const depuis = maintenant() - jours * JOUR;
    return tous.filter((e) => suivis.has(e.cle) && Date.parse(e.t) >= depuis && (!e.instance || !instance || e.instance === instance))
      .sort((a, b) => Date.parse(b.t) - Date.parse(a.t)).slice(0, max);
  }

  // Retire les événements pour lesquels filtre(e) est vrai (vainqueurs d'un tournoi rejoué) ; → combien retirés
  function oublier(filtre) {
    const avant = tous.length;
    tous = tous.filter((e) => !filtre(e));
    if (tous.length !== avant) writeJson(fichier, { evenements: tous });
    return avant - tous.length;
  }

  return { noter, ajouter, liste, oublier };
}

// Événements sans les faux apprentissages de métier : trois métiers ou plus « appris » à la même lecture d'un personnage,
// signe d'une fiche précédente renvoyée sans métiers par l'armurerie (Goliathe et Hayanne le 9 décembre 2026)
const FAUX_APPRIS = 3;
function sansFauxApprentissages(evenements) {
  const appris = (e) => e.type === 'metier' && e.appris;
  const groupe = (e) => `${e.cle} ${e.t}`;
  const compte = new Map();
  for (const e of evenements) if (appris(e)) compte.set(groupe(e), (compte.get(groupe(e)) || 0) + 1);
  return evenements.filter((e) => !appris(e) || compte.get(groupe(e)) < FAUX_APPRIS);
}

// Champs d'un événement sans le personnage ni la date, dans un ordre fixe : de quoi reconnaître un doublon
const QUI = new Set(['t', 'cle', 'perso', 'classe']);
const propres = (e) => JSON.stringify(Object.entries(e).filter(([k]) => !QUI.has(k)).sort(([a], [b]) => (a < b ? -1 : 1)));

// ---------- VH du jour et de la semaine ----------
// L'armurerie ne donne que le total des victoires honorables (ni points d'honneur ni points de rang) : on relève ce
// total à chaque lecture, jour par jour (heure de Paris), pour en tirer les VH du jour et de la semaine.
// Relevés : { depuis: <premier relevé, ISO>, jours: { 'AAAA-MM-JJ': [premier total du jour, dernier total du jour] } }.
const JOURS_VH = 21; // de quoi couvrir la semaine dernière entière
const JOUR_PARIS = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' });
const jourParis = (t) => JOUR_PARIS.format(new Date(t)); // 'AAAA-MM-JJ'
const decaler = (j, n) => new Date(Date.parse(`${j}T00:00:00Z`) + n * JOUR).toISOString().slice(0, 10);

// Relevés mis à jour avec le total lu maintenant (relevés inchangés si le total manque)
function suivreVh(releves, total, maintenant = Date.now()) {
  if (!Number.isFinite(total)) return releves || null;
  const jours = { ...(releves?.jours || {}) };
  const j = jourParis(maintenant);
  jours[j] = [jours[j]?.[0] ?? total, total];
  const gardes = Object.keys(jours).sort().slice(-JOURS_VH);
  return { depuis: releves?.depuis || new Date(maintenant).toISOString(), jours: Object.fromEntries(gardes.map((k) => [k, jours[k]])) };
}

// VH d'aujourd'hui, depuis mercredi (remise à zéro hebdomadaire) et de la semaine dernière (de mercredi à mercredi).
// Le total au début d'un jour J est le dernier relevé d'avant J, sinon le premier relevé à partir de J : une période
// commencée avant le premier relevé est comptée à partir de lui (partiel). Semaine dernière : null sans relevé avant
// mercredi.
//   → { total, jour: { n, partiel }, semaine: { n, partiel }, semaineDerniere: { n, partiel } | null, depuis }
function bilanVh(releves, total, maintenant = Date.now()) {
  if (!Number.isFinite(total)) return null;
  const jours = Object.entries(releves?.jours || {}).sort(([a], [b]) => a.localeCompare(b));
  if (!jours.length) return { total, jour: null, semaine: null, semaineDerniere: null, depuis: null };
  const debut = (j) => {
    let avant = null;
    for (const [k, [premier, dernier]] of jours) {
      if (k >= j) return avant ?? premier;
      avant = dernier;
    }
    return avant;
  };
  const premierJour = jours[0][0];
  const aujourdhui = jourParis(maintenant);
  const mercredi = decaler(aujourdhui, -((new Date(`${aujourdhui}T00:00:00Z`).getUTCDay() + 4) % 7));
  const mercrediAvant = decaler(mercredi, -7);
  const periode = (a, b, debutPeriode) => ({ n: Math.max(0, a - b), partiel: premierJour >= debutPeriode });
  return {
    total,
    jour: periode(total, debut(aujourdhui), aujourdhui),
    semaine: periode(total, debut(mercredi), mercredi),
    semaineDerniere: premierJour >= mercredi ? null : periode(debut(mercredi), debut(mercrediAvant), mercrediAvant),
    depuis: releves.depuis || null,
  };
}

// ---------- Réputation par partie et taux de victoire des champs de bataille ----------
// L'armurerie donne les parties jouées et gagnées de chaque champ de bataille, et la réputation de chaque faction
// rencontrée. À chaque lecture, on relève pour chaque carte ses parties et la réputation de sa faction, du côté du
// personnage (Equipement.FACTIONS_CHAMPS) : d'une lecture à la suivante, les points gagnés par partie.
// Suivi : { <carte>: { base: { t, parties, victoires, rep, connue }, mesures: [{ t, parties, victoires, rep }] } }
// base : la dernière lecture valable (rep : points cumulés depuis Détesté 0, Equipement.positionRep ; connue : faction
// présente sur la fiche) ; mesure : parties, victoires et points gagnés entre deux lectures valables.
const JOURS_REP = 60;          // mesures plus anciennes oubliées
const MAX_MESURES = 200;       // par carte
const PARTIES_RELEVES = 5;     // à partir de 5 parties mesurées, leur moyenne remplace celle depuis Neutre 0
const PARTIES_MOYENNE = 3;     // en dessous, pas d'estimation
const PARTIES_FIABLE = 10;     // en dessous, un taux de victoire ne permet pas de conclure
const NEUTRE_0 = Equipement.positionRep({ rang: 'NEUTRAL', valeur: 0 });

// La réputation de la faction d'une carte sur la fiche, du côté du personnage ; undefined si pas encore rencontrée
const factionDeCarte = (profil, cle) => {
  const ids = Equipement.FACTIONS_CHAMPS[cle];
  if (!ids || !Array.isArray(profil?.reputations)) return undefined;
  const id = /horde/i.test(profil.faction || '') ? ids.horde : ids.alliance;
  return profil.reputations.find((f) => Equipement.slugFaction(f.id) === id);
};

// Suivi mis à jour avec la fiche lue maintenant (profil : simplify() du serveur, champs de bataille et réputations
// compris). frais : champs de bataille et réputations lus tous les deux à cette lecture ; sinon (repli sur l'ancienne
// réputation, parties fraîches : « 0 point pour N parties ») le suivi est gardé tel quel. Pour chaque carte :
// parties en plus, réputation qui ne baisse pas → une mesure ; réputation montée sans partie (quête) → la base avance,
// sans mesure ; parties ou réputation en baisse → la base repart de cette lecture. Une faction qui disparaît de la
// fiche (lecture douteuse) garde la base. Cartes sans faction connue (Alterac) ignorées.
function suivreRep(suivi, profil, { frais = true, maintenant = Date.now() } = {}) {
  if (!frais || !Array.isArray(profil?.battlegrounds) || !Array.isArray(profil?.reputations)) return suivi || null;
  const avant = suivi && typeof suivi === 'object' ? suivi : {};
  const limite = maintenant - JOURS_REP * JOUR;
  const res = {};
  for (const cle of Object.keys(Equipement.FACTIONS_CHAMPS)) {
    const s = avant[cle] || null;
    const f = factionDeCarte(profil, cle);
    if (!f && s?.base?.connue) { res[cle] = s; continue; }
    const b = profil.battlegrounds.find((x) => x.cle === cle) || {};
    const rep = f ? Equipement.positionRep(f) : NEUTRE_0;
    if (rep == null) { if (s) res[cle] = s; continue; }
    const lu = { t: maintenant, parties: b.games || 0, victoires: b.wins || 0, rep, connue: !!f };
    let mesures = Array.isArray(s?.mesures) ? s.mesures : [];
    if (s?.base) {
      const dp = lu.parties - s.base.parties, dr = lu.rep - s.base.rep;
      if (dp > 0 && dr >= 0) mesures = [...mesures, { t: maintenant, parties: dp, victoires: Math.max(0, lu.victoires - s.base.victoires), rep: dr }];
    }
    res[cle] = { base: lu, mesures: mesures.filter((m) => m.t >= limite).slice(-MAX_MESURES) };
  }
  return res;
}

// Intervalle de confiance à 95 % (Wilson) d'un taux de victoire : v victoires sur n parties → [bas, haut] entre 0 et 1,
// null sans partie. Sur 25 parties dont 11 gagnées : [0,27 ; 0,63].
function fourchette(v, n, z = 1.96) {
  if (!(n > 0) || !(v >= 0) || v > n) return null;
  const p = v / n, z2 = z * z, d = 1 + z2 / n;
  const centre = (p + z2 / (2 * n)) / d;
  const marge = (z * Math.sqrt((p * (1 - p)) / n + z2 / (4 * n * n))) / d;
  return [Math.max(0, centre - marge), Math.min(1, centre + marge)];
}

// Pour le verso JcJ : chaque champ de bataille de la fiche, dans son ordre, et le total.
//   → { cartes: [{ cle, name, parties, victoires, fourchette, fiable, rep }], total: { parties, victoires, fourchette, fiable } }
// fiable : au moins 10 parties. rep : { parPartie, sur, mode, prochain: { nom, points, parties } | null } ou null
// (faction inconnue ou Exalté) ; mode 'releves' (moyenne des mesures, dès 5 parties mesurées) ou 'moyenne' (points
// gagnés depuis Neutre 0, divisés par toutes les parties de la carte, dès 3 parties et un gain) ; sur : les parties
// comptées ; prochain : points qui restent dans le rang et parties qu'il faut à ce rythme.
function bilanChamps(suivi, profil) {
  if (!Array.isArray(profil?.battlegrounds)) return null;
  const taux = (v, n) => ({ parties: n, victoires: v, fourchette: fourchette(v, n), fiable: n >= PARTIES_FIABLE });
  const cartes = profil.battlegrounds.map((b) => {
    const r = { cle: b.cle || null, name: b.name, ...taux(b.wins || 0, b.games || 0), rep: null };
    const f = b.cle ? factionDeCarte(profil, b.cle) : undefined;
    const i = f ? Equipement.RANGS_REP.indexOf(f.rang) : -1;
    if (i < 0 || f.rang === 'EXALTED') return r;
    const mesures = Array.isArray(suivi?.[b.cle]?.mesures) ? suivi[b.cle].mesures : [];
    const mp = mesures.reduce((s, m) => s + m.parties, 0);
    let parPartie, sur, mode;
    if (mp >= PARTIES_RELEVES) {
      [parPartie, sur, mode] = [mesures.reduce((s, m) => s + m.rep, 0) / mp, mp, 'releves'];
    } else {
      const gain = Equipement.positionRep(f) - NEUTRE_0;
      if (r.parties < PARTIES_MOYENNE || !(gain > 0)) return r;
      [parPartie, sur, mode] = [gain / r.parties, r.parties, 'moyenne'];
    }
    const points = f.max > 0 ? Math.max(0, f.max - (f.valeur || 0)) : null;
    const prochain = points == null ? null
      : { nom: Equipement.NOMS_REP[i + 1], points, parties: parPartie > 0 ? Math.ceil(points / parPartie) : null };
    return { ...r, rep: { parPartie, sur, mode, prochain } };
  });
  const v = cartes.reduce((s, c) => s + c.victoires, 0), n = cartes.reduce((s, c) => s + c.parties, 0);
  return { cartes, total: taux(v, n) };
}

module.exports = {
  evenements, creerJournal, suivreVh, bilanVh, jourParis, suivreRep, bilanChamps, fourchette,
  PALIERS_METIER, PALIERS_VH, PALIERS_VICTOIRES, PARTIES_FIABLE,
};
