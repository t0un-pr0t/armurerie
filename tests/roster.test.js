// Les membres d'une armurerie à part pour « Partir en donjon », « Partir en raid » et l'onglet JcE (roster.js), puis l'API du
// vrai serveur. Les fiches sont celles des essais, sous d'autres noms.
const test = require('node:test');
const assert = require('node:assert');
const { convertirCombattant } = require('../combattant.js');
const { creerRoster } = require('../roster.js');
const { demarrer } = require('./serveur.js');
const E = require('../public/simulateur/js/equipement.js');
const Lieux = require('../public/lieux.js');

const brute = { druide: require('./fixtures/ohm-let.json'), paladin: require('./fixtures/goliathe-latasse.json') };
const entree = (cle, fiche) => ({ status: 'ok', profile: { reputations: [] }, combattant: convertirCombattant({ key: cle, region: 'eu' }, fiche) });
const membre = (nom, fiche, guilde) => { const [name, surname] = nom.split(' '), cle = `eu/${name}-${surname}`.toLowerCase(); return { cle, c: { region: 'eu', name, surname, guilde }, entree: fiche && entree(cle, fiche) }; };
const lus = [];
const donneesBis = (classe) => { lus.push(classe); return require(`../public/simulateur/data/bis/${classe}.json`); };

test('liste : la part du pré-BiS et du BiS de chaque spé, comme la page BiS les compte', async () => {
  const roster = creerRoster({ donneesBis }), membres = [membre('Ila Essai', brute.druide, { rang: 'Rang 2' }), membre('Orm Essai', brute.paladin)];
  const [ila, orm] = await roster.liste(membres), p = membres[0].entree.combattant;
  assert.deepEqual([ila.cle, ila.nom, ila.rang, ila.niveau, ila.classe], ['eu/ila-essai', 'Ila Essai', 'Rang 2', p.niveau, 'druide']);
  assert.deepEqual(ila.specs.map((s) => [s.id, s.role]), [['equilibre', 'sorts'], ['farouche', 'physique'], ['farouche-tank', 'tank'], ['restauration', 'soins']]);
  assert.equal(ila.specs[1].points, ila.specs[2].points); // l'ours a les talents du farouche
  for (const s of ila.specs) {
    const q = { ...p, spec: s.id, objectif: 'jce' }, a = E.analyserBis(q, E.choixBis(q, donneesBis('druide')));
    assert.ok(Math.abs(s.pre - a.horsDonjon) < 0.001 && Math.abs(s.bis - a.donjon) < 0.001, s.id);
  }
  assert.ok(orm.specs.some((s) => s.id === orm.defaut) && ila.defaut !== 'farouche-tank');
  // Sous le niveau 60, rien sur les raids ; rien non plus de la fiche entière
  assert.ok(ila.specs.every((s) => !s.raid) && !('equipement' in ila));
  // Une fiche déjà calculée ne l'est pas deux fois ; relue, elle l'est de nouveau
  lus.length = 0;
  assert.deepEqual(await roster.liste(membres), [ila, orm]);
  assert.deepEqual(lus, []);
  await roster.liste([{ ...membres[0], entree: entree('eu/ila-essai', brute.druide) }]);
  assert.deepEqual(lus, ['druide']);
});

test('liste : au niveau 60, la part d’avant les raids et de raid en plus', async () => {
  const roster = creerRoster({ donneesBis }), m = membre('Orm Essai', { ...brute.paladin, level: 60 });
  const [orm] = await roster.liste([m]);
  assert.ok(orm.specs.every((s) => s.raid.length === 2 && s.raid[1] <= s.raid[0] + 0.001));
});

test('liste : sans fiche, ce que dit la page de la guilde ; une fiche illisible n’arrête pas les autres', async (t) => {
  const erreurs = t.mock.method(console, 'error', () => {}).mock;
  const sans = membre('Bao Essai', null, { rang: 'Rang 1', niveau: 12, race: 'Nain', classSlug: 'priest' }), vide = membre('Cyr Essai', null);
  const cassee = { ...membre('Dov Essai', null), entree: { combattant: { classe: 'druide', specs: 3 } } };
  const res = await creerRoster({ donneesBis }).liste([sans, cassee, vide]);
  assert.deepEqual(res.map((m) => m.nom), ['Bao Essai', 'Cyr Essai']);
  assert.deepEqual([res[0].niveau, res[0].classe, res[0].vu, res[0].specs.map((s) => s.pre)], [12, 'pretre', null, [null, null, null]]);
  assert.deepEqual([res[1].niveau, res[1].classe, res[1].specs], [0, null, []]);
  assert.equal(erreurs.callCount(), 1);
});

test('détail : ses pièces, ce qui les remplace, et le butin de ce lieu seulement', () => {
  const roster = creerRoster({ donneesBis }), { entree: e } = membre('Ila Essai', brute.druide), n = e.combattant.niveau;
  const lieu = Lieux.DONJONS.find((l) => l.niveaux[0] <= n && l.niveaux[1] >= n && !l.partie), { membre: m, objets } = roster.detail(e, 'farouche', lieu);
  // Tout ce qu'il porte, même là où les listes n'ont rien à ce niveau, sauf la chemise et le tabard
  const portees = m.pieces.filter((x) => x.porte).map((x) => x.emplacement);
  assert.deepEqual(portees.sort(), e.combattant.equipement.map((o) => o.emplacement).filter((x) => !['shirt', 'tabard'].includes(x)).sort());
  for (const x of m.pieces) for (const c of [x.objetPre, x.objetBis].filter(Boolean)) assert.ok(objets[c.id].nom && c.source, x.emplacement);
  for (const b of m.butin) {
    assert.ok(objets[b.id].nom && objets[b.id].niveauRequis <= n + 2 && ['boss', 'quete', 'zone'].includes(b.de.sorte), b.id);
    assert.ok(b.gain == null || b.gain >= 0.1, `${b.id} : ${b.gain}`);
  }
  assert.equal(new Set(m.butin.map((b) => b.id)).size, m.butin.length);
  assert.strictEqual(roster.detail(e, 'farouche', lieu), roster.detail(e, 'farouche', lieu)); // calculé une fois
  assert.equal(roster.detail(e, 'givre', lieu), null);
  assert.equal(roster.detail(undefined, 'farouche', lieu), null);
});

test('l’arme à compter : celle que tenue() rend', async () => {
  const m = membre('Ila Essai', brute.druide), arme = (p) => p.equipement.find((o) => o.emplacement === 'weapon');
  const forte = { ...arme(m.entree.combattant), id: 1, nom: 'Bâton d’essai', type: 'TWOHWEAPON', sousType: 'Bâton', stats: { AGILITY: 40, STAMINA: 40, STRENGTH: 40 }, arme: { dps: 60, min: 150, max: 210, vitesse: 3 } };
  const tenue = (p) => ({ ...p, equipement: p.equipement.map((o) => (o.emplacement === 'weapon' ? forte : o)) });
  const [[sans], [avec]] = await Promise.all([creerRoster({ donneesBis }).liste([m]), creerRoster({ donneesBis, tenue }).liste([m])]);
  assert.ok(avec.specs[1].pre > sans.specs[1].pre + 0.05);
});

test('serveur : le groupe d’une armurerie à part, et d’elle seule', async (t) => {
  const manuel = (name) => ({ region: 'eu', name, surname: 'Essai', manuel: true });
  const { demander } = await demarrer(t, { donnees: { 'characters-in-memoria.json': [manuel('Ila'), manuel('Orm')], 'characters.json': [{ region: 'eu', name: 'Autre', surname: 'Part' }] },
    fiches: { 'ila-essai': { ...brute.druide, name: 'Ila', surname: 'Essai' }, 'orm-essai': { ...brute.paladin, name: 'Orm', surname: 'Essai' } } });
  const voir = async (chemin, o) => { const r = await demander('GET', chemin, o); return r.code === 200 ? r.json : r.code; };
  let membres = [];
  for (let i = 0; i < 100 && !(membres.length === 2 && membres.every((m) => m.vu)); i++) { await new Promise((r) => setTimeout(r, 100)); ({ membres } = await voir('/in-memoria/api/groupe')); }
  assert.deepEqual(membres.map((m) => [m.nom, m.classe]), [['Ila Essai', 'druide'], ['Orm Essai', 'paladin']]);
  assert.ok(membres.every((m) => m.specs.some((s) => s.pre > 0)));

  // Un groupe dans un lieu : ceux de la liste, dans une spé de leur classe
  const g = await voir('/in-memoria/api/groupe/mortemines?membres=eu/ila-essai:farouche-tank,eu/orm-essai:givre,eu/autre-part:armes,eu/ila-essai');
  assert.deepEqual([g.lieu, Object.keys(g.membres), g.membres['eu/ila-essai'].spec], ['mortemines', ['eu/ila-essai'], 'farouche-tank']);
  assert.ok(g.membres['eu/ila-essai'].pieces.every((x) => !x.objetPre || g.objets[x.objetPre.id]));
  assert.deepEqual((await voir('/in-memoria/api/groupe/mortemines')).membres, {});
  assert.equal(await voir('/in-memoria/api/groupe/nulle-part'), 404);
  assert.deepEqual((await voir('/api/groupe', { Host: 'in-memoria.exemple.fr' })).membres.length, 2);
  for (const x of ['/api/groupe', '/api/groupe/mortemines', '/donjon', '/raid', '/jce']) assert.equal(await voir(x), 404, x); // le site n'en a pas

  // Un seul personnage, pour l'onglet JcE
  const un = await voir('/in-memoria/api/combattants?perso=eu/orm-essai');
  assert.deepEqual(un.personnages.map((p) => [p.cle, p.classe, p.equipement.length > 10]), [['eu/orm-essai', 'paladin', true]]);
  assert.deepEqual((await voir('/in-memoria/api/combattants?perso=eu/inconnu')).personnages, []);
  assert.equal((await voir('/in-memoria/api/combattants')).personnages.length, 2);
});
