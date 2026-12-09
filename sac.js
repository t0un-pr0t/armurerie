// Le sac connu : chaque objet qu'un personnage a déjà porté, relevé à chaque lecture de sa fiche, dans data/sac.json
// (commun aux instances, comme le cache des fiches) :
//   { <cle>: { <id>: { objet, premier, dernier } } }
// objet : l'entrée de combattant.equipement (combattant.js), ensemble compris ; premier, dernier : dates des fiches
// (armoryUpdatedAt) où il était porté la première et la dernière fois.
// Il sert au « ! » des cartes (equipement.js, evaluer : « Vous avez déjà mieux ») et, quand la fiche est lue canne à pêche
// en main, rend au personnage sa dernière vraie arme pour le simulateur et le tournoi (remplacerOutil).
'use strict';

const { estOutil } = require('./public/simulateur/js/equipement.js');

const JOUR = 24 * 3600 * 1000;
const GARDE_JOURS = 90;   // objets plus portés depuis 90 jours de jeu (avant la dernière fiche) oubliés
const MAX_OBJETS = 300;   // par personnage ; au-delà, les moins récemment portés partent

const date = (x) => Date.parse(x) || 0;
const plusRecent = (a, b) => date(b.dernier) - date(a.dernier);

// Les objets d'un personnage portés dans les 90 jours qui précèdent sa dernière fiche, 300 au plus. La référence est
// sa dernière fiche, pas l'horloge : un personnage qu'on ne joue plus garde son sac.
function elaguer(objets) {
  const xs = Object.entries(objets).sort((a, b) => plusRecent(a[1], b[1]));
  const recent = xs.length ? date(xs[0][1].dernier) : 0;
  return Object.fromEntries(xs.filter(([, e]) => recent - date(e.dernier) <= GARDE_JOURS * JOUR).slice(0, MAX_OBJETS));
}

// fichier : data/sac.json ; readJson, writeJson : ceux du serveur.
function creerSac({ fichier, readJson, writeJson }) {
  const lu = readJson(fichier, null);
  const sac = lu && typeof lu === 'object' && !Array.isArray(lu) ? lu : {};

  // Les objets portés à une lecture : combattant.equipement, et la date de la fiche. Rien n'est écrit si la fiche
  // n'a pas changé (même date, mêmes objets) ; une fiche sans date n'est pas notée. → true si le sac a changé
  function noter(cle, equipement, majFiche) {
    const t = Date.parse(majFiche);
    if (!cle || !Array.isArray(equipement) || !Number.isFinite(t)) return false;
    const vu = new Date(t).toISOString();
    const objets = { ...(sac[cle] || {}) };
    let change = false;
    for (const o of equipement) {
      if (!o || o.id == null) continue;
      const e = objets[o.id];
      if (!e) objets[o.id] = { objet: o, premier: vu, dernier: vu };
      else if (t > date(e.dernier)) objets[o.id] = { objet: o, premier: e.premier, dernier: vu };
      else continue;
      change = true;
    }
    if (!change) return false;
    sac[cle] = elaguer(objets);
    writeJson(fichier, sac);
    return true;
  }

  // Les objets connus d'un personnage, du plus récemment porté au plus ancien : [{ objet, premier, dernier }]
  const objets = (cle) => Object.values(sac[cle] || {}).sort(plusRecent);

  return { noter, objets };
}

// Le combattant lu outil en main (canne à pêche…), pour le simulateur et le tournoi : il se bat avec la dernière vraie
// arme qu'on lui a vu porter, à son niveau, et, si elle se tient à une main, avec la main gauche vue à la même lecture.
// Dégâts : ceux de l'arme, plus le bonus que la fiche ajoute à ceux de l'outil (sa puissance d'attaque ; à défaut,
// PA / 14 par seconde), comme Equipement.profilObjets. Les autres stats de l'arme ne sont pas ajoutées.
// outil : { nom, sousType } de l'outil lu ; armesDuSac : { nom, vu, gauche? } quand une arme le remplace. Sans arme
// connue, le combattant garde l'outil. Fonction pure : le combattant reçu n'est pas modifié.
function remplacerOutil(c, objets) {
  const eq = Array.isArray(c?.equipement) ? c.equipement : [];
  const tenu = eq.find((o) => o.emplacement === 'weapon');
  if (!tenu || !estOutil(tenu)) return c;
  const outil = { nom: tenu.nom, sousType: tenu.sousType || null };
  const connus = (Array.isArray(objets) ? objets : []).filter((x) => x && x.objet && x.objet.id !== tenu.id && !estOutil(x.objet));
  const arme = connus.filter((x) => x.objet.emplacement === 'weapon' && x.objet.arme && !(x.objet.niveauRequis > (c.niveau || 60)))
    .sort(plusRecent)[0];
  if (!arme) return { ...c, outil };
  const deuxMains = arme.objet.type === 'TWOHWEAPON';
  const gauche = deuxMains ? null
    : connus.find((x) => x.objet.emplacement === 'offHand' && x.dernier === arme.dernier && !(x.objet.niveauRequis > (c.niveau || 60)));
  const st = c.stats || {};
  const fiche = st.arme && st.arme.vitesse > 0 && tenu.arme ? (st.arme.min + st.arme.max) / 2 / st.arme.vitesse - tenu.arme.dps : NaN;
  const bonus = Math.max(0, Number.isFinite(fiche) ? fiche : (st.pa || 0) / 14);
  const w = arme.objet.arme;
  const equipement = eq.filter((o) => o.emplacement !== 'weapon' && !(o.emplacement === 'offHand' && (deuxMains || gauche)))
    .concat([arme.objet], gauche ? [gauche.objet] : []);
  return {
    ...c,
    stats: { ...st, arme: { min: Math.round(w.min + bonus * w.vitesse), max: Math.round(w.max + bonus * w.vitesse), vitesse: w.vitesse } },
    equipement,
    outil,
    armesDuSac: { nom: arme.objet.nom, vu: arme.dernier, ...(gauche ? { gauche: gauche.objet.nom } : {}) },
  };
}

module.exports = { creerSac, remplacerOutil, elaguer, GARDE_JOURS, MAX_OBJETS };
