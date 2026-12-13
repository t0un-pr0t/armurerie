/*
 * Quêtes : où gagner de l'expérience à un niveau donné, et les quêtes de donjon qui valent le détour.
 * Zones : fourchettes de niveaux de Wowhead (Classic, et Forever pour les zones nouvelles) ; contestées sauf mention.
 * Donjons : window.QuetesDonjons (quetes-donnees.js, généré depuis pfQuest et Wowhead Forever), chaque quête avec
 * la suite de quêtes qui y mène, filtrée ici par faction et par classe.
 * Fonctionne dans Node (tests) et dans le navigateur (window.Quetes).
 */
(function (racine) {
  'use strict';

  // f : A (Alliance), H (Horde), C (contestée). camps : point de départ de chaque faction. nouveau : zone de Forever.
  const ZONES = [
    { nom: "Forêt d'Elwynn", de: 1, a: 10, f: 'A', camps: { A: "Comté-de-l'Or" } },
    { nom: 'Dun Morogh', de: 1, a: 10, f: 'A', camps: { A: 'Kharanos' } },
    { nom: 'Teldrassil', de: 1, a: 10, f: 'A', camps: { A: 'Dolanaar' } },
    { nom: 'Durotar', de: 1, a: 10, f: 'H', camps: { H: "Village de Sen'jin, Tranchecolline" } },
    { nom: 'Mulgore', de: 1, a: 10, f: 'H', camps: { H: 'Village de Sabot-de-Sang' } },
    { nom: 'Clairières de Tirisfal', de: 1, a: 10, f: 'H', camps: { H: 'Brill' } },
    { nom: 'Île de Zéphras', de: 1, a: 12, f: 'C', nouveau: true, camps: { A: 'Valanaar', H: 'Valanaar' },
      note: 'Nouvelle zone de départ, ouverte aux deux factions (« Vers Valanaar »).' },
    { nom: "Marche de l'Ouest", de: 10, a: 20, f: 'A', camps: { A: 'Colline des sentinelles' } },
    { nom: 'Loch Modan', de: 10, a: 20, f: 'A', camps: { A: 'Thelsamar' } },
    { nom: 'Sombrivage', de: 10, a: 20, f: 'A', camps: { A: 'Auberdine' } },
    { nom: 'Les Tarides', de: 10, a: 25, f: 'H', camps: { H: 'La Croisée, Cabestan' } },
    { nom: 'Forêt des Pins-Argentés', de: 10, a: 20, f: 'H', camps: { H: 'Le Sépulcre' } },
    { nom: 'Les Carmines', de: 15, a: 25, f: 'A', camps: { A: 'Lakeshire' } },
    { nom: 'Les Serres-Rocheuses', de: 15, a: 27, f: 'C' },
    { nom: 'Orneval', de: 18, a: 30, f: 'C', camps: { A: 'Astranaar', H: 'Avant-poste de Zoram\'gar' } },
    { nom: 'Bois de la Pénombre', de: 18, a: 30, f: 'A', camps: { A: 'Sombre-Comté' } },
    { nom: 'Les Paluns', de: 20, a: 30, f: 'A', camps: { A: 'Port de Menethil' } },
    { nom: 'Contreforts de Hautebrande', de: 20, a: 31, f: 'C', camps: { A: 'Austrivage', H: 'Moulin-de-Tarren' } },
    { nom: 'Mille pointes', de: 25, a: 35, f: 'C' },
    { nom: "Montagnes d'Alterac", de: 30, a: 39, f: 'C' },
    { nom: 'Hautes-terres Arathies', de: 30, a: 40, f: 'C', camps: { H: "Trépas-d'Orgrim" } },
    { nom: 'Désolace', de: 30, a: 39, f: 'C', camps: { A: 'Pointe de Nijel', H: "Village des Proies-de-l'ombre" } },
    { nom: 'Vallée de Strangleronce', de: 30, a: 45, f: 'C', camps: { A: 'Baie-du-Butin', H: "Grom'gol, Baie-du-Butin" } },
    { nom: "Marécage d'Âprefange", de: 35, a: 45, f: 'C', camps: { A: 'Theramore' } },
    { nom: 'Terres ingrates', de: 36, a: 45, f: 'C', camps: { H: 'Kargath' } },
    { nom: 'Marais des Chagrins', de: 36, a: 43, f: 'C', camps: { H: 'Pierrêche' } },
    { nom: 'Rives Claires', de: 36, a: 44, f: 'C', nouveau: true, camps: { A: 'Donjon de Fort-Lointain', H: "Avant-poste de Rog'mar" },
      note: "Alliance depuis Lakeshire, Horde depuis Kargath ou Pierrêche ; bateau du port de Steamwheedle. Lettres d'accueil : « Le rapport des rives Claires », « Rapport à Rog'mar »." },
    { nom: "Shen'dralas", de: 38, a: 43, f: 'C', nouveau: true, min: 35,
      note: "Niveau 35 requis. Alliance : capitaine Pentigast, Désolace (66, 11) ; Horde : « Vallée des Ossements » chez les centaures Magram ou Gelkis." },
    { nom: 'Feralas', de: 40, a: 50, f: 'C', camps: { A: 'Bastion de Plumelune', H: 'Camp Mojache' } },
    { nom: 'Les Hinterlands', de: 40, a: 50, f: 'C', camps: { A: "Nid-de-l'Aigle" } },
    { nom: 'Tanaris', de: 40, a: 50, f: 'C', camps: { A: 'Gadgetzan', H: 'Gadgetzan' } },
    { nom: 'Gorge des Vents brûlants', de: 43, a: 50, f: 'C' },
    { nom: 'Azshara', de: 45, a: 55, f: 'C' },
    { nom: 'Terres foudroyées', de: 45, a: 55, f: 'C' },
    { nom: "Cratère d'Un'Goro", de: 48, a: 55, f: 'C', camps: { A: 'Refuge des Marshal', H: 'Refuge des Marshal' } },
    { nom: 'Gangrebois', de: 48, a: 55, f: 'C' },
    { nom: 'Steppes ardentes', de: 50, a: 58, f: 'C', camps: { A: 'Veille de Morgan' } },
    { nom: "Maleterres de l'Ouest", de: 51, a: 58, f: 'C', camps: { A: 'Camp du Noroît', H: 'Le Rempart' } },
    { nom: "Maleterres de l'Est", de: 53, a: 60, f: 'C', camps: { A: "Chapelle de l'Espoir de Lumière", H: "Chapelle de l'Espoir de Lumière" } },
    { nom: "Berceau-de-l'Hiver", de: 55, a: 60, f: 'C', camps: { A: 'Long-Guet', H: 'Long-Guet' } },
    { nom: 'Silithus', de: 55, a: 60, f: 'C', camps: { A: 'Fort Cénarion', H: 'Fort Cénarion' } },
    { nom: 'Mont Hyjal', de: 55, a: 60, f: 'C', nouveau: true,
      note: "Par le Berceau-de-l'Hiver : « Des lettres au sommet » porte le courrier de Long-Guet à l'aubergiste Sebelia." },
  ];

  // Masque de classe du jeu (champ « classe » des quêtes réservées)
  const CLASSES = { warrior: 1, paladin: 2, hunter: 4, rogue: 8, priest: 16, shaman: 64, mage: 128, warlock: 256, druid: 1024 };
  const pourFaction = (f, horde) => !f || f === 'AH' || f === 'C' || f === (horde ? 'H' : 'A');
  const pourClasse = (cl, classe) => !cl || !CLASSES[classe] || (cl & CLASSES[classe]) !== 0;

  // Zones et donjons conseillés à ce niveau : ceux dont la fourchette le contient (un niveau de marge en dessous, deux
  // au-dessus : on y va un peu avant, on y reste un peu après), de la faction ou contestés. Au niveau maximal, rien
  // à gagner en expérience : les donjons de fin restent, pour leurs quêtes.
  function pour(niveau, { horde = false, classe = null } = {}, donjons = racine.QuetesDonjons || []) {
    const n = Number(niveau) || 1;
    const dedans = (x) => n >= x.de - 1 && n <= x.a + 2 && (!x.min || n >= x.min);
    const zones = ZONES.filter((z) => dedans(z) && pourFaction(z.f, horde))
      .map((z) => ({ ...z, camp: z.camps?.[horde ? 'H' : 'A'] || null }));
    const garde = (q) => pourFaction(q.f, horde) && pourClasse(q.cl, classe);
    const djs = donjons.filter((d) => n >= d.de - 2 && n <= d.a + 2).map((d) => ({
      ...d,
      quetes: d.quetes.filter(garde).map((q) => ({ ...q, av: (q.av || []).filter(garde) })),
    })).filter((d) => d.quetes.length || d.nouveau);
    return { zones, donjons: djs };
  }

  const Quetes = { ZONES, CLASSES, pour };
  if (typeof module !== 'undefined' && module.exports) module.exports = Quetes;
  else racine.Quetes = Quetes;
})(typeof window !== 'undefined' ? window : globalThis);
