// Tri et filtres des cartes de la page d'accueil (nom, classe, niveau). Navigateur et Node (tests).
'use strict';

const Filtres = (() => {
  const NIVEAUX = { 60: [60, 60], '40-59': [40, 59], '20-39': [20, 39], '1-19': [1, 19] };
  const TRIS = { liste: 'Ordre de la liste', activite: 'Dernière activité', niveau: 'Niveau', nom: 'Nom', classe: 'Classe' };
  // Au masculin : la fiche accorde la classe au personnage (« Prêtresse »)
  const NOMS_CLASSES = { druid: 'Druide', hunter: 'Chasseur', mage: 'Mage', paladin: 'Paladin', priest: 'Prêtre', rogue: 'Voleur',
    shaman: 'Chaman', warlock: 'Démoniste', warrior: 'Guerrier' };
  const DEFAUT = { texte: '', classe: '', niveau: '', tri: 'liste' };
  // « asclepios » trouve Asclépios
  const simple = (s) => String(s ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
  const nom = (c) => `${c.name} ${c.surname}`;
  const parNom = (a, b) => nom(a).localeCompare(nom(b), 'fr');
  const activite = (c) => Date.parse(c.profile?.armoryUpdatedAt) || 0;
  const nomClasse = (c) => NOMS_CLASSES[c.profile?.classSlug] || c.profile?.class || '';
  const COMPARER = {
    activite: (a, b) => activite(b) - activite(a),
    niveau: (a, b) => (b.profile?.level || 0) - (a.profile?.level || 0) || parNom(a, b),
    nom: parNom,
    // Un personnage jamais lu n'a pas de classe : à la fin
    classe: (a, b) => !a.profile - !b.profile || nomClasse(a).localeCompare(nomClasse(b), 'fr')
      || (b.profile?.level || 0) - (a.profile?.level || 0),
  };
  // Réglages relus du navigateur : une valeur inconnue revient au défaut
  function lire(x) {
    const r = { ...DEFAUT };
    if (typeof x?.classe === 'string') r.classe = x.classe;
    if (Object.hasOwn(NIVEAUX, x?.niveau)) r.niveau = x.niveau;
    if (Object.hasOwn(TRIS, x?.tri)) r.tri = x.tri;
    return r;
  }
  function appliquer(personnages, { texte, classe, niveau, tri } = DEFAUT) {
    const t = simple(texte), bornes = NIVEAUX[niveau];
    const vus = personnages.filter((c) => (!t || simple(nom(c)).includes(t))
      && (!classe || c.profile?.classSlug === classe)
      && (!bornes || (c.profile?.level >= bornes[0] && c.profile.level <= bornes[1])));
    return COMPARER[tri] ? vus.sort(COMPARER[tri]) : vus;
  }
  return { NIVEAUX, TRIS, NOMS_CLASSES, DEFAUT, lire, appliquer };
})();

if (typeof module !== 'undefined') module.exports = Filtres;
