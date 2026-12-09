// Lancer avec : npm test
// Le sac connu (sac.js) : les objets déjà portés, et la dernière arme rendue à un personnage lu canne à pêche en main.
const test = require('node:test');
const assert = require('node:assert');
const { creerSac, remplacerOutil, MAX_OBJETS } = require('../sac.js');
const { convertirCombattant, equipement } = require('../combattant.js');

// Ohm Let, fiche figée du 25 novembre : niveau 36, canne à pêche en main (13-21, 3,0 s, 5,7 DPS), dégâts lus 46-54
const ohm = convertirCombattant({ key: 'eu/ohm-let', region: 'eu' }, require('./fixtures/ohm-let.json'));
// Son bâton, tel que sa fiche le donne le 9 décembre
const baton = { emplacement: 'weapon', id: 9527, emplacementNom: 'Main droite', type: 'TWOHWEAPON', nom: "Bâtonnet d'altération",
  qualite: 'UNCOMMON', niveauRequis: null, sousType: 'Bâton', armure: 0, stats: { INTELLECT: 17, STAMINA: 6 },
  arme: { min: 59, max: 90, vitesse: 2.7, dps: 27.6 }, icone: 'https://render.worldofwarcraft.com/forever-eu/icons/56/135473.jpg' };

// readJson et writeJson en mémoire, écritures comptées
function memoire(initial) {
  const fichiers = initial === undefined ? {} : { 'sac.json': initial };
  let ecritures = 0;
  return {
    readJson: (f, defaut) => (fichiers[f] === undefined ? defaut : JSON.parse(JSON.stringify(fichiers[f]))),
    writeJson: (f, v) => { ecritures++; fichiers[f] = JSON.parse(JSON.stringify(v)); },
    ecritures: () => ecritures,
  };
}
const lignes = (sac, cle) => sac.objets(cle).map((x) => [x.objet.nom, x.premier, x.dernier]);

test('noter : première et dernière fiche où l\'objet était porté, rien d\'écrit sans changement, le plus récent d\'abord', () => {
  const m = memoire();
  const sac = creerSac({ fichier: 'sac.json', ...m });
  const casque = { emplacement: 'head', id: 1, nom: 'Casque' }, bottes = { emplacement: 'foot', id: 2, nom: 'Bottes' };
  const d1 = '2026-12-01T10:00:00.000Z', d2 = '2026-12-05T18:00:00.000Z';
  assert.strictEqual(sac.noter('eu/a', [casque, bottes], '2026-12-01T10:00:00Z'), true);
  assert.strictEqual(m.ecritures(), 1);
  assert.deepStrictEqual(lignes(sac, 'eu/a'), [['Casque', d1, d1], ['Bottes', d1, d1]]);
  // Même fiche relue, fiche plus ancienne, fiche sans date, objet sans identifiant : rien ne change
  assert.strictEqual(sac.noter('eu/a', [casque, bottes], d1), false);
  assert.strictEqual(sac.noter('eu/a', [casque], '2026-11-01T10:00:00Z'), false);
  assert.strictEqual(sac.noter('eu/a', [{ ...casque, id: 3 }], undefined), false);
  assert.strictEqual(sac.noter('eu/a', [{ ...casque, id: 3 }], 'hier'), false);
  assert.strictEqual(sac.noter('eu/a', [{ emplacement: 'hand', nom: 'Gants' }], d2), false);
  assert.strictEqual(m.ecritures(), 1);
  // Fiche suivante : le casque toujours porté (sa dernière version gardée), des épaulières en plus, les bottes retirées
  assert.strictEqual(sac.noter('eu/a', [{ ...casque, nom: "Casque de l'aigle" }, { emplacement: 'shoulder', id: 4, nom: 'Épaulières' }], d2), true);
  assert.deepStrictEqual(lignes(sac, 'eu/a'), [["Casque de l'aigle", d1, d2], ['Épaulières', d2, d2], ['Bottes', d1, d1]]);
  assert.deepStrictEqual(sac.objets('eu/b'), []);
  // Relu depuis le fichier écrit
  assert.deepStrictEqual(lignes(creerSac({ fichier: 'sac.json', ...m }), 'eu/a'), lignes(sac, 'eu/a'));
  // Fichier illisible : sac vide
  assert.deepStrictEqual(creerSac({ fichier: 'sac.json', ...memoire([1, 2]) }).objets('eu/a'), []);
});

test('noter : oublie ce qui n\'a plus été porté depuis 90 jours avant la dernière fiche, 300 objets au plus', () => {
  const sac = creerSac({ fichier: 'sac.json', ...memoire() });
  const objet = (id) => ({ emplacement: 'head', id, nom: `Objet ${id}` });
  sac.noter('eu/a', [objet(1)], '2026-09-01T12:00:00Z');
  // 90 jours plus tard, il est encore là ; un jour de plus, il part
  sac.noter('eu/a', [objet(2)], '2026-11-30T12:00:00Z');
  assert.deepStrictEqual(sac.objets('eu/a').map((x) => x.objet.id), [2, 1]);
  sac.noter('eu/a', [objet(3)], '2026-12-01T12:00:00Z');
  assert.deepStrictEqual(sac.objets('eu/a').map((x) => x.objet.id), [3, 2]);
  // 300 au plus : les moins récemment portés partent
  sac.noter('eu/b', Array.from({ length: MAX_OBJETS }, (_, i) => objet(100 + i)), '2026-12-01T12:00:00Z');
  sac.noter('eu/b', Array.from({ length: 5 }, (_, i) => objet(1000 + i)), '2026-12-02T12:00:00Z');
  const ids = sac.objets('eu/b').map((x) => x.objet.id);
  assert.strictEqual(ids.length, MAX_OBJETS);
  assert.deepStrictEqual(ids.slice(0, 5), [1000, 1001, 1002, 1003, 1004]);
});

test('outil : la canne à pêche est un outil, pas les autres objets qui demandent un métier', () => {
  assert.deepStrictEqual(ohm.equipement.filter((o) => o.outil).map((o) => o.nom), ['Canne à pêche de la famille Blump']);
  const arme = { damage: { min_value: 1, max_value: 2 }, attack_speed: { value: 3000 }, dps: { value: 0.5 } };
  const [lunettes, canne, epee] = equipement({
    head: { name: 'Lunettes', inventory_type: { type: 'HEAD' }, requirements: { skill: { profession: { name: 'Ingénierie' } } }, stats: [] },
    main_hand: { name: 'Pole', inventory_type: { type: 'TWOHWEAPON' }, item_subclass: { name: 'Fishing Pole' }, weapon: arme, stats: [] },
    off_hand: { name: 'Épée', inventory_type: { type: 'WEAPON' }, item_subclass: { name: 'Épée' }, weapon: arme, stats: [] },
  });
  assert.deepStrictEqual([!!lunettes.outil, !!canne.outil, !!epee.outil], [false, true, false]);
});

test('remplacerOutil : canne à pêche en main, la dernière arme portée, avec le bonus de dégâts de la fiche', () => {
  const canne = ohm.equipement.find((o) => o.emplacement === 'weapon');
  const vu = (j) => `2026-${j}T18:00:00.000Z`;
  const sacOhm = [
    { objet: canne, premier: '2026-11-25T16:11:33.000Z', dernier: '2026-11-25T16:11:33.000Z' },
    { objet: baton, premier: vu('12-01'), dernier: vu('12-05') },
    { objet: { ...baton, id: 1, nom: 'Bâton noueux', arme: { min: 20, max: 30, vitesse: 3, dps: 8.3 } }, premier: vu('10-01'), dernier: vu('11-01') },
  ];
  const avant = JSON.stringify(ohm);
  const r = remplacerOutil(ohm, sacOhm);
  assert.strictEqual(JSON.stringify(ohm), avant, 'le combattant reçu n\'est pas modifié');
  // Bonus lu sur la fiche : (46 + 54) / 2 / 3 − 5,7 ≈ 10,97 de DPS, soit 29,6 par coup à 2,7 s
  assert.deepStrictEqual(r.stats.arme, { min: 89, max: 120, vitesse: 2.7 });
  assert.strictEqual(r.stats.pa, ohm.stats.pa);
  assert.deepStrictEqual(r.armesDuSac, { nom: "Bâtonnet d'altération", vu: vu('12-05') });
  assert.deepStrictEqual(r.outil, { nom: 'Canne à pêche de la famille Blump', sousType: 'Canne à pêche' });
  assert.deepStrictEqual(r.equipement.filter((o) => o.emplacement === 'weapon').map((o) => o.nom), ["Bâtonnet d'altération"]);
  assert.strictEqual(r.equipement.length, ohm.equipement.length);

  // Une arme à une main reprend la main gauche vue à la même lecture
  const epee = { emplacement: 'weapon', id: 10, nom: 'Épée courte', type: 'WEAPON', stats: {}, arme: { min: 10, max: 20, vitesse: 2, dps: 7.5 } };
  const tome = { emplacement: 'offHand', id: 11, nom: 'Tome', type: 'HOLDABLE', stats: { INTELLECT: 3 } };
  const orbe = { emplacement: 'offHand', id: 12, nom: 'Orbe', type: 'HOLDABLE', stats: {} };
  const r2 = remplacerOutil(ohm, [{ objet: epee, premier: vu('11-02'), dernier: vu('12-02') }, { objet: tome, premier: vu('12-02'), dernier: vu('12-02') },
    { objet: orbe, premier: vu('11-02'), dernier: vu('11-02') }]);
  assert.deepStrictEqual(r2.armesDuSac, { nom: 'Épée courte', vu: vu('12-02'), gauche: 'Tome' });
  assert.deepStrictEqual(r2.equipement.filter((o) => /^(weapon|offHand)$/.test(o.emplacement)).map((o) => o.nom), ['Épée courte', 'Tome']);
  assert.deepStrictEqual(r2.stats.arme, { min: 32, max: 42, vitesse: 2 });

  // Une fiche lue avant le marquage des outils : reconnue par son sous-type
  const { outil, ...ancienne } = canne;
  const lue = { ...ohm, equipement: ohm.equipement.map((o) => (o === canne ? ancienne : o)) };
  assert.strictEqual(remplacerOutil(lue, sacOhm).armesDuSac.nom, "Bâtonnet d'altération");
});

test('remplacerOutil : sans arme connue portable à son niveau, l\'outil reste et le combattant est marqué ; une vraie arme ne change rien', () => {
  const canne = ohm.equipement.find((o) => o.emplacement === 'weapon');
  const marque = { nom: 'Canne à pêche de la famille Blump', sousType: 'Canne à pêche' };
  for (const objets of [[], null, [{ objet: canne, premier: 'x', dernier: 'x' }], [{ objet: { ...baton, niveauRequis: 40 }, premier: 'x', dernier: 'x' }]]) {
    const r = remplacerOutil(ohm, objets);
    assert.deepStrictEqual(r.outil, marque);
    assert.ok(!('armesDuSac' in r));
    assert.strictEqual(r.stats, ohm.stats);
    assert.strictEqual(r.equipement, ohm.equipement);
  }
  const arme = { ...ohm, equipement: ohm.equipement.map((o) => (o === canne ? baton : o)) };
  assert.strictEqual(remplacerOutil(arme, [{ objet: canne, premier: 'x', dernier: 'x' }]), arme);
  assert.strictEqual(remplacerOutil({ cle: 'eu/x' }, []).cle, 'eu/x');
});
