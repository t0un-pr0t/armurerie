// « J'ai besoin d'un craft » d'une armurerie à part (public/craft.js) : de ce qu'on demande à la recette, puis aux personnages qui
// peuvent la faire.
//   repondre({ quoi }, membres)                         un nom, un numéro d'objet ou un lien (Wowhead) ;
//   repondre({ metier, niveau, specialite }, membres)   à la main, pour une recette que l'on connaît.
// membres : [{ cle, c, entree, specialites }], c : le personnage de la liste, entree : sa fiche en cache, specialites : celles notées
// à la main sur sa carte (l'armurerie ne les donne pas). Elle ne dit pas non plus quelles recettes chacun connaît.
// Recettes : a-part/recettes.json, écrit par outils/recettes.js.
'use strict';
const Metiers = require('./public/metiers.js');

const SUGGESTIONS = 8, PROCHES = 3;
const MARGE = 30; // une recette sans plan s'apprend jusqu'à 30 points sous le niveau connu (outils/recettes.js)
const RECENT = 7 * 24 * 3600 * 1000; // vu depuis une semaine : il a des chances de répondre
const erreur = (message, code) => Object.assign(new Error(message), { code });
// « cape ecailles » trouve « Cape en écailles d'Onyxia »
const simple = (s) => String(s ?? '').replace(/œ/gi, 'oe').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const PETITS_MOTS = new Set('a au aux d de des du en et l la le les of the'.split(' '));

// Ce qu'on a saisi : { objet } ou { sort } par son numéro, sinon { nom }
function lireSaisie(texte) {
  const s = String(texte ?? '').trim(), lien = /\b(item|spell)[=/](\d{1,7})(?!\d)/i.exec(s), numero = /^#?(\d{1,7})$/.exec(s);
  if (lien) return lien[1].toLowerCase() === 'item' ? { objet: Number(lien[2]) } : { sort: Number(lien[2]) };
  if (numero) return { objet: Number(numero[1]) };
  if (/^https?:/i.test(s)) throw erreur("Ce lien ne mène ni à un objet ni à un enchantement : collez celui de la page de l'objet, sur Wowhead.", 400);
  if (!simple(s)) throw erreur("Indiquez le nom de l'objet ou son lien Wowhead.", 400);
  return { nom: s };
}

function creerArtisans({ donnees = require('./a-part/recettes.json'), maintenant = () => Date.now() } = {}) {
  const recettes = Object.entries(donnees.recettes).flatMap(([metier, liste]) => liste.map((r) => ({ metier, ...r, cles: [r.nom, r.anglais, ...(r.autres || [])].map(simple) })));

  // Les recettes qui répondent à une saisie, la plus proche d'abord ; à égalité, celles qu'un autre peut faire pour soi. Un nom
  // exact écarte les autres (« Etoffe lunaire », sans le sac ni la robe). Deux recettes du même objet qui demandent la même chose (Essence d'eau,
  // transmutée de la terre ou du non-mort) n'en font qu'une.
  function chercher({ objet, sort, nom }) {
    let trouvees;
    const vues = new Set();
    if (nom != null) {
      const q = simple(nom), tous = q.split(' '), grands = tous.filter((m) => !PETITS_MOTS.has(m)), mots = grands.length ? grands : tous;
      const rang = (cle) => (cle === q ? 0 : cle.startsWith(q) ? 1 : mots.every((m) => ` ${cle}`.includes(` ${m}`)) ? 2 : 3);
      const notees = recettes.map((r) => [Math.min(...r.cles.map(rang)), r]), exact = notees.some(([n]) => n === 0);
      trouvees = notees.filter(([n]) => n < (exact ? 1 : 3))
        .sort(([m, x], [n, y]) => m - n || !!x.lie - !!y.lie || x.nom.length - y.nom.length || x.nom.localeCompare(y.nom, 'fr')).map(([, r]) => r);
    } else if (sort) trouvees = recettes.filter((r) => r.sort === sort);
    else {
      trouvees = recettes.filter((r) => r.objet === objet);
      if (!trouvees.length) trouvees = recettes.filter((r) => r.plans?.includes(objet)); // le lien du plan, de la formule…
    }
    return trouvees.filter((r) => { const cle = [r.nom, r.metier, r.niveau, r.spe].join('|'); return !vues.has(cle) && vues.add(cle); });
  }

  // Qui peut faire une recette ({ metier, niveau, auPlus, spe }), le mieux placé d'abord :
  //   prets    niveau et spécialisation suffisants ;
  //   aVoir    il reste à lui demander aVerifier : sa spécialisation, ou son niveau quand on ne connaît que le plafond de la recette ;
  //   tropBas  les plus proches du niveau, avec les points qui leur manquent.
  // Une autre spécialisation notée ferme la recette.
  function classer(membres, r) {
    const res = { prets: [], aVoir: [], tropBas: [] };
    for (const { cle, c, entree, specialites } of membres) {
      const p = entree?.profile, m = p?.professions?.find((x) => x.name === r.metier), notee = specialites?.[r.metier] || null;
      const spe = Metiers.convient(r.spe, notee);
      if (!m || spe === false) continue;
      const competence = m.skill || 0, manque = Math.max(0, r.niveau - competence), peutEtre = manque > 0 && !!r.auPlus && manque <= MARGE;
      const aVerifier = [...(spe === null ? ['specialite'] : []), ...(peutEtre ? ['niveau'] : [])];
      res[manque && !peutEtre ? 'tropBas' : aVerifier.length ? 'aVoir' : 'prets'].push({
        cle, nom: [c.name, c.surname].filter(Boolean).join(' '), classe: p.classSlug || null, avatar: p.avatar || null, competence,
        max: m.max || null, specialite: Metiers.specialite(r.metier, notee), manque, aVerifier, vu: p.armoryUpdatedAt || null,
      });
    }
    const vu = (a) => Date.parse(a.vu) || 0, recent = (a) => maintenant() - vu(a) < RECENT;
    const ordre = (a, b) => recent(b) - recent(a) || a.aVerifier.length - b.aVerifier.length || a.manque - b.manque || b.competence - a.competence || vu(b) - vu(a);
    res.prets.sort(ordre);
    res.aVoir.sort(ordre);
    res.tropBas = res.tropBas.sort((a, b) => a.manque - b.manque || vu(b) - vu(a)).slice(0, PROCHES);
    return res;
  }

  // → { recettes, total, artisans }. Plusieurs recettes : à choisir, artisans null. Une seule : ses artisans, ou null si l'objet
  // est lié quand il est ramassé (lie), car chacun ne peut le fabriquer que pour lui-même.
  function repondre({ quoi, metier, niveau, specialite }, membres) {
    if (quoi != null) {
      const saisie = lireSaisie(quoi), trouvees = chercher(saisie);
      if (!trouvees.length) {
        throw erreur(saisie.nom ? "Aucune recette ne porte ce nom. Collez le lien Wowhead de l'objet, ou indiquez le métier et le niveau."
          : 'Aucune recette connue ne donne cet objet. Si vous connaissez le métier et le niveau, indiquez-les.', 404);
      }
      return { recettes: trouvees.slice(0, SUGGESTIONS).map(({ cles, autres, plans, ...r }) => r), total: trouvees.length,
        artisans: trouvees.length === 1 && !trouvees[0].lie ? classer(membres, trouvees[0]) : null };
    }
    if (!Object.hasOwn(Metiers.METIERS, metier ?? '')) throw erreur('Métier inconnu.', 400);
    const n = niveau ? Number(niveau) : 1;
    if (!Number.isInteger(n) || n < 1 || n > 300) throw erreur('Le niveau demandé va de 1 à 300.', 400);
    if (specialite && !Metiers.specialite(metier, specialite)) throw erreur('Spécialisation inconnue pour ce métier.', 400);
    return { recettes: [], total: 0, artisans: classer(membres, { metier, niveau: n, spe: specialite || null }) };
  }

  return { repondre, chercher, classer };
}

module.exports = { creerArtisans, lireSaisie };
