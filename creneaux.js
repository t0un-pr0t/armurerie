// Créneaux de jeu : les heures où chaque personnage joue, d'après les mises à jour de sa fiche par l'armurerie
// (armoryUpdatedAt), relevées à chaque lecture dans data/creneaux.json (commun aux instances, comme le cache) :
//   { debut, persos: { <cle>: [dates ISO distinctes, de la plus ancienne à la plus récente] } }
// debut : création du fichier, c'est-à-dire le début des relevés. L'armurerie met la fiche à jour surtout quand le
// personnage se déconnecte : une date dit « a joué jusque vers cette heure-là ».
// grille(cles) range ces dates par jour de la semaine et par heure de Paris, pour le bloc « Créneaux de jeu ».
'use strict';

const JOUR = 24 * 3600 * 1000;
const SEMAINES = 8;     // dates plus anciennes oubliées
const MAX_DATES = 500;  // par personnage ; au-delà, les plus anciennes partent
const RANG_JOUR = { Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6 };
const PARIS = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Paris', weekday: 'short', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23',
});

// Jour de la semaine (0 : lundi), heure et date (AAAA-MM-JJ) de Paris d'un instant
function enParis(t) {
  const p = Object.fromEntries(PARIS.formatToParts(new Date(t)).map((x) => [x.type, x.value]));
  return { jour: RANG_JOUR[p.weekday], heure: Number(p.hour) % 24, date: `${p.year}-${p.month}-${p.day}` };
}

// fichier : data/creneaux.json ; readJson, writeJson : ceux du serveur ; maintenant : horloge (remplacée par les tests) ;
// amorce : appelée une seule fois, quand le fichier n'existe pas encore, pour le remplir avec les dates déjà connues
// ({ <cle>: [dates] } : celles du journal et des fiches en cache).
function creerCreneaux({ fichier, readJson, writeJson, maintenant = () => Date.now(), amorce = () => ({}) }) {
  const limite = () => maintenant() - SEMAINES * 7 * JOUR;
  const lu = readJson(fichier, null);
  const connu = lu && typeof lu === 'object' && lu.persos && typeof lu.persos === 'object' && !Array.isArray(lu.persos);
  const donnees = connu ? { debut: lu.debut || null, persos: lu.persos } : { debut: new Date(maintenant()).toISOString(), persos: {} };

  // Ajoute des dates aux relevés d'un personnage (doublons et dates illisibles ignorés), puis élague : 8 semaines,
  // 500 dates. → true si ses relevés ont changé
  function ajouter(cle, dates) {
    const avant = Array.isArray(donnees.persos[cle]) ? donnees.persos[cle] : [];
    const ts = new Set([...avant, ...dates].map((d) => Date.parse(d)));
    const garde = [...ts].filter((t) => Number.isFinite(t) && t >= limite()).sort((a, b) => a - b).slice(-MAX_DATES);
    if (garde.length === avant.length && garde.every((t, i) => t === Date.parse(avant[i]))) return false;
    if (garde.length) donnees.persos[cle] = garde.map((t) => new Date(t).toISOString());
    else delete donnees.persos[cle];
    return true;
  }

  if (!connu) {
    let dates = {};
    try { dates = amorce() || {}; } catch (e) { console.error(`Créneaux : amorce impossible (${e.message})`); }
    for (const [cle, ds] of Object.entries(dates)) if (cle && Array.isArray(ds)) ajouter(cle, ds);
    try { writeJson(fichier, donnees); } catch (e) { console.error(`Créneaux : ${e.message}`); }
  }

  // La date de la fiche d'un personnage à une lecture. Rien n'est écrit si elle est déjà connue. → true si nouvelle
  function noter(cle, majFiche) {
    if (!cle || !ajouter(cle, [majFiche])) return false;
    writeJson(fichier, donnees);
    return true;
  }

  // Les personnages `cles` (dans cet ordre), sur les 8 dernières semaines :
  //   { debut, semaines, releves, cases, meilleur }
  // cases[jour][heure] (jour 0 : lundi ; heure de Paris) : { persos: [cles vues dans ce créneau], vus: jours distincts } ;
  // meilleur : le créneau qui a le plus de personnages, à égalité celui vu le plus de jours, puis le premier de la
  // semaine : { jour, heure, persos, vus }, ou null sans relevé ; releves : nombre de dates comptées.
  function grille(cles) {
    const depuis = limite();
    const cases = Array.from({ length: 7 }, () => Array.from({ length: 24 }, () => ({ persos: new Set(), jours: new Set() })));
    let releves = 0;
    for (const cle of new Set(cles)) {
      for (const d of donnees.persos[cle] || []) {
        const t = Date.parse(d);
        if (!(t >= depuis)) continue;
        const { jour, heure, date } = enParis(t);
        cases[jour][heure].persos.add(cle);
        cases[jour][heure].jours.add(date);
        releves++;
      }
    }
    let meilleur = null;
    const sortie = cases.map((ligne, jour) => ligne.map((c, heure) => {
      const x = { persos: [...c.persos], vus: c.jours.size };
      if (x.persos.length && (!meilleur || x.persos.length > meilleur.persos.length
        || (x.persos.length === meilleur.persos.length && x.vus > meilleur.vus))) meilleur = { jour, heure, ...x };
      return x;
    }));
    return { debut: donnees.debut, semaines: SEMAINES, releves, cases: sortie, meilleur };
  }

  return { noter, grille };
}

module.exports = { creerCreneaux, enParis, SEMAINES, MAX_DATES };
