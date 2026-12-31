// « Partir en donjon » et « Partir en raid » : les lieux et leurs images (public/lieux.js), ce qu'un groupe y vaut et qui le
// complète (public/groupe.js), et d'où vient le butin (provenances.js). Personnages inventés.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const Lieux = require('../public/lieux.js');
const G = require('../public/groupe.js');
const { NOMS, QUETES, butinDuLieu } = require('../provenances.js');

const IMAGES = path.join(__dirname, '..', 'public', 'lieux');
const { mortemines, hyjal, onyxia } = Object.fromEntries(Lieux.TOUS.map((l) => [l.id, l]));
const ROLES = { 'guerrier protection': 'tank', 'paladin protection': 'tank', 'druide farouche-tank': 'tank', 'pretre sacre': 'soins', 'druide restauration': 'soins', 'voleur combat': 'physique', 'guerrier armes': 'physique', 'druide farouche': 'physique', 'chasseur survie': 'physique', 'paladin vindicte': 'physique' };
// perso('Ael', 'voleur', 'combat', 20) : une seule spé, qu'il joue, avec 60 % de son pré-BiS
const perso = (nom, classe, spec, niveau, plus = {}) => ({ cle: `eu/${nom.toLowerCase()}-essai`, nom: `${nom} Essai`, classe, niveau, faction: 'Alliance', talents: [], pointsLibres: 0, vu: '2026-12-30T10:00:00Z', defaut: spec, spec,
  specs: [{ id: spec, nom: spec, points: 10, role: ROLES[`${classe} ${spec}`] || 'sorts', pre: 0.6, bis: 0.5 }], ...plus });
const CINQ = [perso('Tor', 'guerrier', 'protection', 22), perso('Pia', 'pretre', 'sacre', 22), perso('Ael', 'voleur', 'combat', 22), perso('Mio', 'mage', 'givre', 22), perso('Cyr', 'chasseur', 'survie', 22)];
const force = (a, cle) => a.forces.find((x) => x.cle === cle), faiblesse = (a, cle) => a.faiblesses.find((x) => x.cle === cle);

test('lieux : chacun a son image, ses places et des besoins connus', () => {
  assert.equal(new Set(Lieux.TOUS.map((l) => l.id)).size, Lieux.DONJONS.length + Lieux.RAIDS.length);
  const connus = (outils) => outils.every((o) => o in G.OUTILS || o === 'distance');
  for (const l of Lieux.TOUS) {
    assert.match(l.id, /^[a-z-]+$/); // l'adresse /api/groupe/<lieu>
    assert.ok(l.titre && l.zone && l.source && l.ennemis?.every((g) => g in Lieux.GENRES) !== false, l.id);
    assert.ok(l.niveaux[0] <= l.niveaux[1] && l.niveaux[1] <= 60 && (l.entree || 1) <= l.niveaux[0], l.id);
    for (const [bas, haut] of [l.tanks, l.soigneurs]) assert.ok(bas >= 1 && bas <= haut, l.id);
    assert.ok(l.tanks[1] + l.soigneurs[1] < l.taille && [5, 10, 20, 40].includes(l.taille), l.id);
    assert.ok(connus(l.besoins.map((b) => b[0])) && connus((l.boss || []).flatMap((b) => b.besoins || [])), l.id);
    assert.equal(!!l.raid, !!l.boss?.length, l.id);
  }
  // Une image et sa vignette par lieu, et aucune de trop
  assert.deepEqual(fs.readdirSync(IMAGES).sort(), [...new Set(Lieux.TOUS.map((l) => l.image))].flatMap((i) => [`${i}-mini.webp`, `${i}.webp`]).sort());
});

test('butin : le boss ou la quête, en français, et seulement dans son lieu', () => {
  const de = (source, id, plus) => butinDuLieu({ source, ...plus }, Lieux.lieu(id));
  assert.deepEqual(de('Cookie, The Deadmines Classic', 'mortemines'), { sorte: 'boss', nom: 'Macaron' });
  assert.deepEqual(de("Onyxia's Lair: Onyxia, tier 1 token", 'onyxia'), { sorte: 'boss', nom: 'Onyxia' });
  assert.deepEqual(de('Quest: Underground Assault (The Deadmines)', 'mortemines', { lienQuete: 12 }), { sorte: 'quete', nom: 'Assaut souterrain', quete: 12 });
  assert.deepEqual(de('Barrow Deeps: Trash drop', 'saisons'), { sorte: 'zone', nom: 'monstres du raid' });
  assert.equal(de('Cookie, The Deadmines Classic', 'onyxia'), null);
  assert.equal(de('Crafted: Blacksmithing or auction house', 'mortemines'), null);
  // Un donjon à plusieurs ailes : le boss dit laquelle
  assert.equal(de('Bloodmage Thalnos, Scarlet Monastery Classic', 'monastere-cimetiere').nom, 'Mage de sang Thalnos');
  assert.equal(de('Bloodmage Thalnos, Scarlet Monastery Classic', 'monastere-cathedrale'), null);
  for (const [en, fr] of [...Object.entries(NOMS), ...Object.entries(QUETES)]) assert.ok(en && fr && !/['"]$/.test(fr.replace(/"l’Agile"$/, '')), en);
});

test('places : ce qui manque d’abord, puis des dégâts', () => {
  assert.deepEqual(G.places([], mortemines).libres, ['tank', 'soins', 'degats', 'degats', 'degats']);
  const p = G.places(CINQ.slice(1, 4), mortemines);
  assert.deepEqual([p.tank, p.soins, p.melee, p.distance, p.libres, p.manque], [0, 1, 1, 1, ['tank', 'degats'], 'il manque un tank']);
  assert.equal(G.places(CINQ, hyjal).manque, 'il manque un tank et trois soigneurs');
  // Trois dégâts et deux libres : les places du tank et du soigneur ; cinq dégâts : plus aucune
  const degats = [...CINQ.slice(2), perso('Bao', 'voleur', 'combat', 22), perso('Dex', 'mage', 'feu', 22)];
  assert.deepEqual(G.places(degats.slice(0, 3), mortemines).libres, ['tank', 'soins']);
  assert.deepEqual(G.places(degats, mortemines).libres, []);
});

test('un groupe complet : ses forces, avec qui fait quoi', () => {
  const a = G.analyser(CINQ, mortemines);
  assert.equal(a.forces[0].cle, 'complet');
  assert.equal(a.forces[0].texte, 'Un tank, un soigneur, un en mêlée et deux à distance.');
  assert.match(force(a, 'interruption').texte, /^Coup de bouclier \(Tor\) · Coup de pied \(Ael\)/);
  assert.deepEqual(force(a, 'resurrection').qui, ['eu/pia-essai']);
  assert.equal(a.faiblesses.filter((f) => f.gravite > 1).length, 0);
  for (const x of [...a.forces, ...a.faiblesses]) assert.ok(x.titre && x.texte && /^[a-z0-9_]+$/.test(x.icone) && !/undefined|NaN|null/.test(x.titre + x.texte), x.cle);
});

test('rôles, nombre et niveau : le plus grave en premier', () => {
  let a = G.analyser(CINQ.slice(2), mortemines);
  assert.deepEqual(a.faiblesses.slice(0, 2).map((f) => [f.cle, f.titre, f.gravite]), [['tank', 'Pas de tank', 3], ['soins', 'Pas de soigneur', 3]]);
  a = G.analyser([...CINQ, perso('Zoe', 'pretre', 'sacre', 22)], mortemines);
  assert.equal(faiblesse(a, 'trop').titre, 'Un personnage de trop');
  assert.equal(faiblesse(a, 'soigneurs').titre, 'Deux soigneurs pour une place');
  a = G.analyser([perso('Bas', 'mage', 'feu', 8), perso('Mid', 'mage', 'feu', 15), perso('Sup', 'mage', 'feu', 40)], mortemines);
  assert.equal(faiblesse(a, 'entree').titre, 'Bas ne peut pas entrer');
  assert.match(faiblesse(a, 'niveau').texte, /^Mid \(15\), pour des ennemis de 17 à 26/);
  assert.match(faiblesse(a, 'grand').texte, /^Sup \(40\)/);
  // Un raid : tout le monde au niveau 60
  assert.equal(faiblesse(G.analyser(CINQ, hyjal), 'entree').titre, '5 ne peuvent pas entrer');
});

test('un outil demande le bon niveau, le bon talent et le bon rôle', () => {
  const peut = (m, o, l) => G.couvre([m], o, l).map((x) => x.sort)[0] || null;
  assert.deepEqual([11, 12].map((n) => peut(perso('A', 'voleur', 'combat', n), 'interruption')), [null, 'Coup de pied']);
  // Un talent se reconnaît sans ses accents ni son apostrophe ; seuls ceux dont un outil dépend sont gardés
  const druide = (talents) => perso('A', 'druide', 'farouche', 30, { talents });
  assert.deepEqual([[], ['Charge farouche'], ['charge  FAROUCHE']].map((t) => peut(druide(t), 'interruption')), [null, 'Charge farouche', 'Charge farouche']);
  assert.deepEqual(['Charge farouche', 'Chef de la meute', 'Férocité'].map(G.talentUtile), [true, true, false]);
  // Volée de coups se donne sans bouclier, Coup de bouclier avec ; la Consécration sert au tank
  assert.deepEqual(['armes', 'protection'].map((s) => peut(perso('A', 'guerrier', s, 40), 'interruption')), ['Volée de coups', 'Coup de bouclier']);
  assert.deepEqual(['vindicte', 'protection'].map((s) => peut(perso('A', 'paladin', s, 40), 'zone')), [null, 'Consécration']);
  // Un contrôle vaut contre certains ennemis
  const mage = perso('A', 'mage', 'givre', 58), pretre = perso('B', 'pretre', 'sacre', 58);
  assert.deepEqual([peut(mage, 'controle', { ennemis: ['humanoides'] }), peut(mage, 'controle', { ennemis: ['morts'] }), peut(pretre, 'controle', { ennemis: ['morts'] })], ['Métamorphose', null, 'Entraves des morts-vivants']);
});

test('ce que le lieu demande : une faiblesse sans personne, une force sinon', () => {
  const lieu = Lieux.DONJONS.find((l) => l.besoins.some(([o, , , utile]) => !utile && o in G.OUTILS)), [outil] = lieu.besoins.find((b) => !b[3]);
  const vide = G.analyser([], lieu);
  assert.deepEqual([vide.forces, vide.faiblesses.length], [[], lieu.besoins.length]);
  const [classe, niveau, , , plus] = G.OUTILS[outil].sorts[0], n = Math.max(niveau, lieu.niveaux[0]);
  const qui = perso('Ila', classe, 'x', n, plus?.talent ? { talents: [G.OUTILS[outil].sorts[0][2]] } : {});
  assert.deepEqual(force(G.analyser([qui], lieu), `besoin-${outil}`).qui, [qui.cle]);
  assert.equal(faiblesse(G.analyser([perso('Ael', 'chasseur', 'survie', 1)], lieu), `besoin-${outil}`).gravite, 2);
  // Une entrée en terre adverse : une route dangereuse, ou un démoniste qui appelle
  const horde = Lieux.DONJONS.find((l) => l.terre === 'horde');
  assert.ok(faiblesse(G.analyser(CINQ, horde), 'terre'));
  const a = G.analyser([...CINQ.slice(0, 4), perso('Dov', 'demoniste', 'affliction', 22)], horde);
  assert.ok(!faiblesse(a, 'terre') && force(a, 'invocation').texte.startsWith('Dov peut'));
  assert.equal(faiblesse(G.analyser(CINQ.map((m) => ({ ...m, faction: 'Horde' })), horde), 'terre'), undefined);
});

test('équipement et talents : qui est léger, qui est prêt', () => {
  const avec = (m, pre, plus) => ({ ...m, ...plus, specs: [{ ...m.specs[0], pre }] });
  const a = G.analyser([avec(CINQ[0], 0.31), avec(CINQ[1], 0.9), avec(CINQ[2], 0.42, { pointsLibres: 2 }), CINQ[3], CINQ[4]], mortemines);
  assert.deepEqual([faiblesse(a, 'stuff').texte, faiblesse(a, 'stuff').gravite], ['Tor (tank, 31 %) et Ael (42 %) : leur part du pré-BiS.', 2]);
  assert.equal(force(a, 'stuff').texte, 'Pia (soigneur, 90 %) : sa part du pré-BiS.');
  assert.equal(faiblesse(a, 'talents').texte, 'Ael (2 points).');
  // Un membre dont la fiche n'a jamais été lue n'a pas de part : ni fort, ni léger
  assert.equal(faiblesse(G.analyser([avec(CINQ[2], null)], mortemines), 'stuff'), undefined);
});

test('raid, boss par boss : assez de monde, et qui couvre chaque besoin', () => {
  const l = G.bossParBoss([perso('Pia', 'pretre', 'sacre', 60), perso('Mio', 'mage', 'givre', 60)], onyxia)[0], besoin = (o) => l.besoins.find((b) => b.outil === o);
  assert.deepEqual([l.nom, l.assezTanks, l.assezSoigneurs], ['Onyxia', false, false]);
  assert.deepEqual([besoin('peur').couvert, besoin('peur').qui[0].sort, besoin('feu').couvert, besoin('distance').couvert], [true, 'Gardien de peur', false, true]);
  assert.equal(G.bossParBoss([], hyjal).length, hyjal.boss.length);
});

test('proposer : les rôles d’abord, au niveau du lieu, sans les écartés', () => {
  const candidats = [...CINQ, perso('Bao', 'voleur', 'combat', 22), perso('Uno', 'guerrier', 'protection', 60), perso('Duo', 'guerrier', 'protection', 9), perso('Kim', 'druide', 'restauration', 20)];
  const nu = (o) => G.proposer(candidats, mortemines, { maintenant: Date.parse('2026-12-31T10:00:00Z'), ...o }), cles = nu().map((x) => x.cle);
  assert.equal(cles.length, 5);
  assert.equal(new Set(cles).size, 5);
  assert.equal(cles[0], 'eu/tor-essai'); // le seul tank au niveau
  assert.ok(['eu/pia-essai', 'eu/kim-essai'].includes(cles[1]));
  assert.ok(!cles.includes('eu/uno-essai') && !cles.includes('eu/duo-essai'));
  // On garde ceux qu'on a choisis, on ne reprend pas ceux qu'on a retirés
  assert.deepEqual(nu({ choisis: CINQ.slice(0, 4) }).length, 1);
  assert.ok(!nu({ ecartes: new Set(['eu/tor-essai']) }).some((x) => x.cle === 'eu/tor-essai'));
  assert.deepEqual(nu({ choisis: CINQ }), []);
});

test('classer : le mieux équipé, celui qui apporte ce qui manque, et chacun dans la spé qui convient', () => {
  const mieux = (xs, o) => G.classer(xs, mortemines, { maintenant: Date.parse('2026-12-31T10:00:00Z'), ...o }).map((x) => x.cle.slice(3, 6));
  const avec = (nom, pre, vu) => { const m = perso(nom, 'voleur', 'combat', 22, vu && { vu }); m.specs[0].pre = pre; return m; };
  assert.deepEqual(mieux([avec('Ada', 0.3), avec('Bea', 0.9), avec('Cia', 0.6)]), ['bea', 'cia', 'ada']);
  assert.deepEqual(mieux([avec('Ada', 0.6, '2026-10-01T10:00:00Z'), avec('Bea', 0.6)]), ['bea', 'ada']); // vu récemment
  assert.deepEqual(mieux([perso('Ada', 'voleur', 'combat', 22), perso('Bea', 'mage', 'givre', 22)], { outil: 'malediction' }), ['bea']);
  // Un druide farouche n'est proposé en ours que pour la place du tank
  const druide = perso('Oda', 'druide', 'farouche', 22, { specs: [{ id: 'farouche', nom: 'Feral (félin)', points: 13, role: 'physique', pre: 0.6 }, { id: 'farouche-tank', nom: 'Feral (ours)', points: 13, role: 'tank', pre: 0.5 }] });
  assert.deepEqual([null, 'tank', 'soins'].map((place) => G.classer([druide], mortemines, { place })[0]?.spec), ['farouche', 'farouche-tank', undefined]);
});
