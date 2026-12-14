// Tournoi hebdomadaire : chaque semaine (du mercredi 9 h, heure de Paris, au mercredi suivant), les personnages
// s'affrontent dans leur tranche de niveau (Equipement.TRANCHES : 10-19, 20-29… 50-59, 60), chacun contre chacun ;
// le serveur y fait entrer tous les personnages suivis, de toutes les instances. Un match : 40 duels simulés (Arene.serie, spécialisation principale du personnage, graine de la
// semaine). Classement : matchs gagnés, puis part des duels gagnés. Les résultats et l'instantané de chaque combattant
// (de quoi rejouer ses duels) sont gardés 8 semaines dans data/tournois.json.
'use strict';

const Arene = require('./public/simulateur/js/arene.js');
const Equipement = require('./public/simulateur/js/equipement.js');
const { enParis } = require('./creneaux.js');

const JOUR = 24 * 3600 * 1000;
const N_DUELS = 40;
const SEMAINES = 8;      // tournois gardés
const MERCREDI = 2;      // enParis : lundi 0
const HEURE_DEBUT = 9;   // le mercredi, heure de Paris

const decaler = (j, n) => new Date(Date.parse(`${j}T00:00:00Z`) + n * JOUR).toISOString().slice(0, 10);

// Semaine du tournoi qui contient l'instant t : la date ('AAAA-MM-JJ') du mercredi où elle commence, à 9 h à Paris
function semaineDe(t) {
  const { jour, heure, date } = enParis(t);
  return decaler(date, -((jour - MERCREDI + 7) % 7 || (heure < HEURE_DEBUT ? 7 : 0)));
}
// Graine des duels de la semaine : la date du mercredi (2026-12-09 → 20261209)
const graineDe = (semaine) => Number(semaine.replace(/-/g, ''));

// Tranche d'un niveau : sa borne haute (Equipement.TRANCHES), et son nom (« 40-49 », « 60 »), comme la page BiS
const trancheDe = (niveau) => Equipement.TRANCHES.find((t) => t >= niveau) || 60;
const nomTranche = (max) => (max === 60 ? '60' : `${max - 9}-${max}`);

// Personnage qui peut se battre (même filtre que le simulateur)
const valide = (p) => !!(p && p.cle && Arene.CLASSES[p.classe] && p.niveau && p.stats && p.stats.pv > 0);

// Instantané d'un combattant : ce que lit le moteur d'arène (nom, classe, niveau, spécialisations, talents,
// statistiques), plus de quoi l'afficher ; sans la liste d'équipement, déjà comptée dans les statistiques.
const CHAMPS = ['cle', 'nom', 'niveau', 'classe', 'classeNom', 'race', 'faction', 'portrait', 'ilvl', 'majArmurerie',
  'spec', 'specs', 'talents', 'stats', 'armesDuSac', 'outil'];
const instantane = (p) => JSON.parse(JSON.stringify(Object.fromEntries(CHAMPS.filter((k) => p[k] !== undefined).map((k) => [k, p[k]]))));

// Classement d'une tranche : matchs gagnés (plus de duels gagnés que l'adversaire), puis duels gagnés (tous les
// membres d'une tranche jouent autant de duels) ; à égalité sur les deux, même rang.
//   → [{ cle, rang, gagnes, nuls, perdus, victoires, duels }], du premier au dernier
function classer(cles, matchs) {
  const lignes = new Map(cles.map((cle) => [cle, { cle, rang: 0, gagnes: 0, nuls: 0, perdus: 0, victoires: 0, duels: 0 }]));
  for (const m of matchs) {
    const [a, b] = [lignes.get(m.a), lignes.get(m.b)];
    const [va, vb] = m.victoires;
    const n = va + vb + m.nuls;
    a.victoires += va; b.victoires += vb;
    a.duels += n; b.duels += n;
    if (va > vb) { a.gagnes++; b.perdus++; } else if (vb > va) { b.gagnes++; a.perdus++; } else { a.nuls++; b.nuls++; }
  }
  const tri = [...lignes.values()].sort((x, y) => y.gagnes - x.gagnes || y.victoires - x.victoires || (x.cle < y.cle ? -1 : 1));
  tri.forEach((l, i) => {
    const p = tri[i - 1];
    l.rang = p && p.gagnes === l.gagnes && p.victoires === l.victoires ? p.rang : i + 1;
  });
  return tri;
}

// Vainqueur d'une tranche : seul premier d'une tranche d'au moins deux personnages, ou null
function vainqueur(t) {
  const [premier, second] = t.classement;
  return second && second.rang !== premier.rang ? premier : null;
}

// Tournoi d'une instance. combattants : personnages au format du simulateur (GET /api/combattants) ; graine : celle de
// la semaine ; n : duels par match ; pause : attendue avant chaque match (setImmediate sur le serveur : un match dure
// moins d'une seconde, la boucle n'est jamais bloquée plus longtemps) ; memo : matchs déjà joués pendant ce passage,
// pour qu'un personnage suivi par deux instances ne soit pas recalculé.
//   → { tranches: [{ tranche, max, classement, matchs: [{ a, b, victoires: [va, vb], nuls, duree }] }] }
// Tranches de la plus haute à la plus basse ; dans un match, a précède b dans l'ordre des clés, et les victoires
// sont celles de a puis de b sur les n duels.
async function jouerTournoi(combattants, { graine, n = N_DUELS, pause = async () => {}, memo = new Map() } = {}) {
  const groupes = new Map(); // borne haute de la tranche -> combattants
  const vus = new Set();
  for (const p of combattants || []) {
    if (!valide(p) || vus.has(p.cle)) continue;
    vus.add(p.cle);
    const t = trancheDe(p.niveau);
    if (!groupes.has(t)) groupes.set(t, []);
    groupes.get(t).push(p);
  }
  const tranches = [];
  for (const max of [...groupes.keys()].sort((x, y) => y - x)) {
    const membres = groupes.get(max).sort((x, y) => (x.cle < y.cle ? -1 : 1));
    const matchs = [];
    for (let i = 0; i < membres.length; i++) {
      for (let j = i + 1; j < membres.length; j++) {
        const [a, b] = [membres[i], membres[j]];
        const cle = `${a.cle}|${b.cle}|${graine}|${n}`;
        if (!memo.has(cle)) {
          await pause();
          const s = Arene.serie(a, b, n, graine);
          const va = Math.round(s.taux * n), nuls = Math.round(s.tauxNul * n);
          memo.set(cle, { a: a.cle, b: b.cle, victoires: [va, n - va - nuls], nuls, duree: Math.round(s.duree * 10) / 10 });
        }
        matchs.push({ ...memo.get(cle) });
      }
    }
    tranches.push({ tranche: nomTranche(max), max, classement: classer(membres.map((p) => p.cle), matchs), matchs });
  }
  return { tranches };
}

// Tournois de chaque semaine, dans data/tournois.json :
//   { semaines: [{ semaine, graine, n, combattants: { <cle>: instantané }, instances: { <nom>: { joue, tranches } } }] }
// fichier, readJson, writeJson : ceux du serveur ; maintenant : horloge (remplacée par les tests).
function creerTournois({ fichier, readJson, writeJson, maintenant = () => Date.now() }) {
  const lu = readJson(fichier, null);
  let semaines = (Array.isArray(lu?.semaines) ? lu.semaines : [])
    .filter((s) => s && typeof s.semaine === 'string' && s.instances && s.combattants);
  let enCours = false;

  const courante = () => semaineDe(maintenant());
  const trouver = (semaine) => semaines.find((s) => s.semaine === semaine) || null;

  // Instances (parmi noms) dont le tournoi de la semaine n'est pas encore joué
  const manquantes = (noms) => noms.filter((nom) => !trouver(courante())?.instances[nom]);

  // Joue le tournoi de la semaine des instances qui ne l'ont pas encore. entrees : [[nom, combattants]]. Une instance
  // sans personnage valable est laissée pour le passage suivant. Un personnage déjà photographié cette semaine (par une
  // autre instance) se bat avec son instantané : chacun garde l'équipement de sa première lecture de la semaine.
  // Le fichier est écrit une fois, à la fin. Un passage déjà en cours : rien (joue : false).
  // refaire (synchronisation manuelle) : la semaine repart de zéro, avec de nouveaux instantanés (même graine).
  //   → { semaine, joue, vainqueurs: [{ instance, cle, tranche, gagnes, matchs }] }
  async function jouer(entrees, { pause, refaire = false } = {}) {
    const semaine = courante();
    const vainqueurs = [];
    if (enCours) return { semaine, joue: false, vainqueurs };
    enCours = true;
    try {
      const s = (!refaire && trouver(semaine)) || { semaine, graine: graineDe(semaine), n: N_DUELS, combattants: {}, instances: {} };
      const memo = new Map();
      let joues = 0;
      for (const [nom, liste] of entrees) {
        const persos = (liste || []).filter(valide);
        if (s.instances[nom] || !persos.length) continue;
        const res = await jouerTournoi(persos.map((p) => (s.combattants[p.cle] ||= instantane(p))), { graine: s.graine, n: s.n, pause, memo });
        s.instances[nom] = { joue: new Date(maintenant()).toISOString(), tranches: res.tranches };
        joues++;
        for (const t of res.tranches) {
          const v = vainqueur(t);
          if (v) vainqueurs.push({ instance: nom, cle: v.cle, tranche: t.tranche, gagnes: v.gagnes, matchs: t.classement.length - 1 });
        }
      }
      if (joues) {
        semaines = [s, ...semaines.filter((x) => x.semaine !== semaine)]
          .sort((x, y) => (x.semaine < y.semaine ? 1 : -1)).slice(0, SEMAINES);
        writeJson(fichier, { semaines });
      }
      return { semaine, joue: joues > 0, vainqueurs };
    } finally {
      enCours = false;
    }
  }

  // Une semaine vue par une instance, sans les instantanés : tranches, et pour chaque personnage classé ce qu'il faut
  // pour l'afficher (nom, classe, niveau, spécialisation, portrait ; l'outil lu en main et l'arme du sac qui l'a
  // remplacé, comme dans le simulateur : sac.js, remplacerOutil).
  function resume(s, nom) {
    const r = s.instances[nom];
    const persos = {};
    for (const t of r.tranches) {
      for (const { cle } of t.classement) {
        const p = s.combattants[cle] || {};
        persos[cle] = {
          nom: p.nom || cle, classe: p.classe || null, classeNom: p.classeNom || null, niveau: p.niveau || null,
          spec: (p.specs || []).find((x) => x.id === p.spec)?.nom || null, portrait: p.portrait || null,
          outil: p.outil || null, armesDuSac: p.armesDuSac || null,
        };
      }
    }
    return { semaine: s.semaine, graine: s.graine, n: s.n, joue: r.joue, persos, tranches: r.tranches };
  }

  // Les tournois d'une instance, du plus récent au plus ancien, et la semaine en cours (son tournoi peut manquer)
  const vue = (nom) => ({
    courante: courante(),
    semaines: semaines.filter((s) => s.instances[nom]).map((s) => resume(s, nom)),
  });

  // Une semaine d'une instance avec les instantanés de ses personnages, pour rejouer les duels ; null si absente
  function detail(nom, semaine) {
    const s = trouver(semaine);
    if (!s?.instances[nom]) return null;
    const r = resume(s, nom);
    return { ...r, combattants: Object.fromEntries(Object.keys(r.persos).map((cle) => [cle, s.combattants[cle]])) };
  }

  return { jouer, manquantes, vue, detail };
}

module.exports = { creerTournois, jouerTournoi, semaineDe, classer, vainqueur, instantane, N_DUELS, SEMAINES };
