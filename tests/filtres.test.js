// Lancer avec : npm test
// Tri et filtres des cartes (public/filtres.js)
const test = require('node:test');
const assert = require('node:assert');
const Filtres = require('../public/filtres.js');

const perso = (name, classSlug, level, armoryUpdatedAt) => ({ name, surname: 'Test', profile: classSlug ? { classSlug, level, armoryUpdatedAt } : undefined });
const TOUS = [perso('Goliathe', 'paladin', 56, '2026-12-21T10:00:00Z'), perso('Asclépios', 'warrior', 21, '2026-12-11T10:00:00Z'),
  perso('Neuf'), perso('Bella', 'rogue', 60, '2026-12-14T10:00:00Z')];
const noms = (r) => Filtres.appliquer(TOUS, { ...Filtres.DEFAUT, ...r }).map((c) => c.name);

test('sans réglage : la liste, dans son ordre, sans la modifier', () => {
  assert.deepStrictEqual(noms({}), ['Goliathe', 'Asclépios', 'Neuf', 'Bella']);
  noms({ tri: 'nom' });
  assert.strictEqual(TOUS[0].name, 'Goliathe');
});

test('filtres : nom sans accents, classe, niveau', () => {
  assert.deepStrictEqual(noms({ texte: ' ascle' }), ['Asclépios']);
  assert.deepStrictEqual(noms({ classe: 'rogue' }), ['Bella']);
  assert.deepStrictEqual(noms({ niveau: '40-59' }), ['Goliathe']);
  assert.deepStrictEqual(noms({ niveau: '60', classe: 'paladin' }), []);
});

test('tris : un personnage jamais lu passe à la fin', () => {
  assert.deepStrictEqual(noms({ tri: 'niveau' }), ['Bella', 'Goliathe', 'Asclépios', 'Neuf']);
  assert.deepStrictEqual(noms({ tri: 'activite' }), ['Goliathe', 'Bella', 'Asclépios', 'Neuf']);
  assert.deepStrictEqual(noms({ tri: 'classe' }), ['Asclépios', 'Goliathe', 'Bella', 'Neuf']);
  assert.deepStrictEqual(noms({ tri: 'nom' }), ['Asclépios', 'Bella', 'Goliathe', 'Neuf']);
});

test('réglages relus : valeurs inconnues au défaut', () => {
  assert.deepStrictEqual(Filtres.lire({ niveau: 'x', tri: 'constructor', classe: 3 }), Filtres.DEFAUT);
  assert.deepStrictEqual(Filtres.lire(null), Filtres.DEFAUT);
  assert.strictEqual(Filtres.lire({ tri: 'niveau' }).tri, 'niveau');
});
