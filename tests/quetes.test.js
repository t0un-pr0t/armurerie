// Lancer avec : npm test
// Quêtes : zones et donjons conseillés selon le niveau, la faction et la classe (public/quetes.js).
const test = require('node:test');
const assert = require('node:assert');
globalThis.window = globalThis;
require('../public/quetes-donnees.js');
delete globalThis.window;
const { pour } = require('../public/quetes.js');
const donjons = globalThis.QuetesDonjons;

const noms = (l) => l.map((x) => x.nom);
const quete = (r, id) => r.donjons.flatMap((d) => d.quetes).find((q) => q.id === id);

test('zones de la faction ou contestées, nouvelles comprises', () => {
  const a = pour(40, { horde: false }, donjons), h = pour(40, { horde: true }, donjons);
  assert.ok(noms(a.zones).includes('Rives Claires'));
  assert.ok(a.zones.find((z) => z.nom === 'Rives Claires').camp.includes('Fort-Lointain'));
  assert.ok(h.zones.find((z) => z.nom === 'Rives Claires').camp.includes("Rog'mar"));
  assert.ok(!noms(pour(15, { horde: true }, donjons).zones).includes('Les Carmines'));
  assert.ok(!noms(pour(30, {}, donjons).zones).includes("Shen'dralas"), 'niveau 35 requis');
});

test('quêtes de donjon filtrées par faction, suites comprises', () => {
  const a = pour(20, { horde: false }, donjons), h = pour(20, { horde: true }, donjons);
  const defias = quete(a, 166);
  assert.ok(defias && defias.av.length >= 5);
  assert.ok(!quete(h, 166));
  assert.ok(quete(h, 914).av.every((x) => x.f !== 'A'));
  assert.ok(noms(a.donjons).includes('La salle des Thanes'));
});

test('étapes de classe gardées pour la seule classe', () => {
  const pal = quete(pour(60, { classe: 'paladin' }, donjons), 8945).av;
  const ma = quete(pour(60, { classe: 'mage' }, donjons), 8945).av;
  assert.ok(pal.every((x) => !x.cl || x.cl & 2));
  assert.ok(ma.every((x) => !x.cl || x.cl & 128));
  assert.notDeepStrictEqual(pal.map((x) => x.id), ma.map((x) => x.id));
});
