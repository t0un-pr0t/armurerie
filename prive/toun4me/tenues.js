/*
 * Les tenues du dressing, calculées pareil par la page (dressing.js) et par le générateur d'images (outils/dressing) :
 * cinq spécialisations, sept tenues chacune. Les pièces viennent des listes du site (data/bis/druide.json, choixBis), de
 * ensembles.js (JcJ bleu et épique) et de /api/combattants (ce que porte Ohm Let).
 */
(function () {
  'use strict';
  const E = window.Equipement, { familles } = window.ENSEMBLES;

  // accent : couleur de la spécialisation ; vues : totaux montrés sous la scène
  const SPECS = [
    { id: 'restauration', nom: 'Restauration', role: 'Soigner', accent: '#6fdc8c', famille: 'reve', vues: ['SOINS', 'INTELLECT', 'SPIRIT', 'MANA_REGENERATION', 'STAMINA', 'DEGATS', 'CRIT', 'armure'] },
    { id: 'hybride-jcj', nom: 'Hybride JcJ', role: 'Soigner et se battre', accent: '#f2b45f', famille: 'reve', vues: ['STAMINA', 'SOINS', 'DEGATS', 'INTELLECT', 'SPIRIT', 'CRIT', 'MANA_REGENERATION', 'armure'] },
    { id: 'equilibre', nom: 'Équilibre', role: 'Frapper de loin', accent: '#9aa5ff', famille: 'lunaire', vues: ['DEGATS', 'CRIT', 'TOUCHER', 'INTELLECT', 'STAMINA', 'SPIRIT', 'MANA_REGENERATION', 'armure'] },
    { id: 'farouche', nom: 'Félin', role: 'Frapper en mêlée', accent: '#e58ad0', famille: 'bete', vues: ['STRENGTH', 'AGILITY', 'ATTACK_POWER', 'CRIT', 'TOUCHER', 'STAMINA', 'ESQUIVE', 'armure'] },
    { id: 'farouche-tank', nom: 'Ours', role: 'Encaisser', accent: '#ff8d6b', famille: 'bete', vues: ['STAMINA', 'armure', 'AGILITY', 'ESQUIVE', 'DEFENSE_SKILL_RATING', 'STRENGTH', 'ATTACK_POWER', 'TOUCHER'] },
  ];
  const EMP = { head: 'Tête', neck: 'Cou', shoulder: 'Épaules', back: 'Dos', chest: 'Torse', wrist: 'Poignets', hand: 'Mains', waist: 'Taille', leg: 'Jambes', foot: 'Pieds', leftFinger: 'Anneau', rightFinger: 'Anneau', leftTrinket: 'Bijou', rightTrinket: 'Bijou', weapon: 'Arme', offHand: 'Main gauche', ranged: 'Idole' };
  const TENUES = ['moi', 'bleu', 'epique', 'jcj', 'avant', 'raid', 'onyxia']; // dans l'ordre des vignettes
  // Ce qui se voit sur le personnage ; tabard et chemise ne comptent que dans « Ma tenue »
  const VISIBLES = ['head', 'shoulder', 'back', 'chest', 'wrist', 'hand', 'waist', 'leg', 'foot', 'weapon', 'offHand', 'tabard', 'shirt'], ORDRE = Object.keys(EMP);

  const portees = (perso, listes) => (perso?.equipement || []).filter((o) => EMP[o.emplacement]).map((o) => ({ emp: o.emplacement, objet: { ...o, pct: o.pct || listes?.objets[o.id]?.pct }, portee: true }));

  /** listes : data/bis/druide.json, perso : Ohm Let dans /api/combattants (chacun peut manquer) → [{ id, nom, niveau, texte, pieces: [{ emp, objet, source… }] }] */
  function tenues(spec, listes, perso) {
    const f = familles[spec.famille], moi = portees(perso, listes), completer = (l, autres) => [...l, ...autres.filter((c) => !l.some((x) => x.emp === c.emp))];
    const choix = (objectif, col) => {
      const c = listes && E.choixBis({ classe: 'druide', spec: spec.id, niveau: 60, faction: 'alliance', objectif }, listes);
      return (c?.lignes || []).filter((l) => l[col]).map((l) => ({ emp: l.emplacement, ...l[col] }));
    };
    const ensemble = (version) => Object.entries(f[version].pieces).map(([emp, objet]) => ({ emp, objet, bleue: version === 'bleu' })), jcj = choix('jcj', 'bis');
    const l = [
      { id: 'moi', nom: 'Ma tenue', niveau: perso?.niveau, texte: 'Ce que tu portes en ce moment, lu sur l’armurerie.', pieces: moi },
      { id: 'bleu', nom: 'JcJ bleue', niveau: 55, texte: `Les huit pièces ${f.nom}, à prendre tout de suite. Le reste est ce que tu portes déjà.`, pieces: completer(ensemble('bleu'), moi), famille: f, version: 'bleu' },
      { id: 'epique', nom: 'JcJ épique', niveau: 60, texte: `Le même ensemble ${f.nom} en épique : chaque pièce bleue, plus un sceau réservé à un grade. Le reste vient du BiS JcJ.`, pieces: completer(ensemble('epique'), jcj), famille: f, version: 'epique' },
      { id: 'jcj', nom: 'BiS JcJ', niveau: 60, texte: 'Le meilleur pour les champs de bataille, butin des raids compris.', pieces: jcj, onglet: 'jcj' },
      { id: 'avant', nom: 'Avant les raids', niveau: 60, texte: 'Le meilleur sans mettre un pied en raid : donjons, métiers, quêtes et réputations.', pieces: choix('raid', 'pre'), onglet: 'raid' },
      { id: 'raid', nom: 'BiS raid', niveau: 60, texte: 'Le meilleur de Hyjal Summit et de Barrow Deeps.', pieces: choix('raid', 'bis'), onglet: 'raid' },
      { id: 'onyxia', nom: 'Onyxia', niveau: 60, texte: 'De quoi entrer chez Onyxia sans butin de raid, avec de la résistance au feu.', pieces: choix('onyxia', 'pre'), onglet: 'onyxia' },
    ].filter((t) => t.pieces.length);
    for (const t of l) t.pieces.sort((a, b) => ORDRE.indexOf(a.emp) - ORDRE.indexOf(b.emp));
    return l;
  }
  // Ce que montre l'image d'une tenue : { head: 9534, … }. « Ma tenue » ajoute le tabard et la chemise
  function vues(tenue, perso) {
    const l = tenue.id === 'moi' ? (perso?.equipement || []).map((o) => [o.emplacement, o.id]) : tenue.pieces.map((c) => [c.emp, c.objet.id]);
    return Object.fromEntries(l.filter(([emp]) => VISIBLES.includes(emp)).sort((a, b) => VISIBLES.indexOf(a[0]) - VISIBLES.indexOf(b[0])));
  }

  window.Tenues = { SPECS, TENUES, EMP, VISIBLES, portees, tenues, vues };
})();
