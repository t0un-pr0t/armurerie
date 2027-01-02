// Lancer avec : npm test
// Métiers : noms français et palier suivant (public/metiers.js), sur les métiers lus le 9 décembre.
const test = require('node:test');
const assert = require('node:assert');
const { METIERS, nom, prochainPalier } = require('../public/metiers.js');

const alliance = (niveau) => ({ niveau, horde: false });
const horde = (niveau) => ({ niveau, horde: true });

test('métiers : les 12 ont un nom français', () => {
  const anglais = ['Alchemy', 'Blacksmithing', 'Enchanting', 'Engineering', 'Herbalism', 'Leatherworking', 'Mining',
    'Skinning', 'Tailoring', 'Cooking', 'Fishing', 'First Aid'];
  assert.deepStrictEqual(Object.keys(METIERS).sort(), [...anglais].sort());
  for (const a of anglais) assert.ok(nom(a) && nom(a) !== a, a);
  assert.strictEqual(nom('Leatherworking'), 'Travail du cuir');
  assert.deepStrictEqual(['Cooking', 'Fishing', 'First Aid'], anglais.filter((a) => METIERS[a].secondaire));
  assert.strictEqual(nom('Archaeology'), 'Archaeology', 'inconnu : tel quel');
});

test('métiers : Cuisine bloquée à 225 (Goliathe, niveau 48) → quête d\'Artisan, la même pour les deux factions', () => {
  const cuisine = { name: 'Cooking', skill: 225, max: 225 };
  const a = prochainPalier(cuisine, alliance(48));
  assert.deepStrictEqual(a, {
    nom: 'Cuisine', palier: 'Artisan', max: 300, niveau: 35, competence: 225,
    ou: 'avec la quête « Surprise de palourdes » de Dirge Quikcleave, à Gadgetzan (Tanaris)', bloque: true, possible: true,
  });
  assert.deepStrictEqual(prochainPalier(cuisine, horde(48)), a);
  // Au niveau 30 : bloquée, pas encore apprenable
  const jeune = prochainPalier(cuisine, alliance(30));
  assert.strictEqual(jeune.bloque, true);
  assert.strictEqual(jeune.possible, false);
});

test('métiers : Cuisine bloquée à 150 (Grandlud) → livre d\'Expert, sans niveau requis, selon la faction', () => {
  const cuisine = { name: 'Cooking', skill: 150, max: 150 };
  const a = prochainPalier(cuisine, alliance(40));
  assert.strictEqual(a.palier, 'Expert');
  assert.strictEqual(a.niveau, null);
  assert.strictEqual(a.competence, 125);
  assert.match(a.ou, /Livre de cuisine pour expert.*Shandrina \(Orneval\)/);
  assert.match(prochainPalier(cuisine, horde(40)).ou, /Wulan \(Désolace\)/);
  assert.strictEqual(prochainPalier(cuisine, alliance(5)).possible, true, 'à tout niveau');
});

test('métiers : rien à dire sous la compétence demandée, ou au plafond de 300', () => {
  assert.strictEqual(prochainPalier({ name: 'Skinning', skill: 285, max: 300 }, alliance(47)), null);
  assert.strictEqual(prochainPalier({ name: 'Skinning', skill: 300, max: 300 }, alliance(60)), null);
  assert.strictEqual(prochainPalier({ name: 'Leatherworking', skill: 167, max: 225 }, alliance(47)), null);
  // Cuisine d'Ohm Let : l'Artisan des métiers secondaires demande 225, pas 200
  assert.strictEqual(prochainPalier({ name: 'Cooking', skill: 223, max: 225 }, alliance(47)), null);
  assert.strictEqual(prochainPalier({ name: 'Archaeology', skill: 75, max: 75 }, alliance(47)), null);
  assert.strictEqual(prochainPalier({ name: 'Cooking', skill: 0, max: 0 }, alliance(47)), null);
  // Compétence suffisante mais niveau trop bas, pas encore au plafond : on le dira une fois bloqué
  assert.strictEqual(prochainPalier({ name: 'Fishing', skill: 145, max: 150 }, alliance(15)), null);
  assert.strictEqual(prochainPalier({ name: 'Fishing', skill: 150, max: 150 }, alliance(15)).bloque, true);
});

test('métiers : apprenable avant le plafond, maître isolé selon la faction', () => {
  const cuir = prochainPalier({ name: 'Leatherworking', skill: 205, max: 225 }, alliance(47));
  assert.deepStrictEqual([cuir.palier, cuir.max, cuir.niveau, cuir.competence, cuir.bloque, cuir.possible],
    ['Artisan', 300, 35, 200, false, true]);
  assert.match(cuir.ou, /Drakk Stonehand, au Nid-de-l'Aigle/);
  assert.match(prochainPalier({ name: 'Leatherworking', skill: 205, max: 225 }, horde(47)).ou, /Hahrana Ironhide/);
  // Les autres paliers : chez un maître de capitale (Secourisme 50/75 de Ludopathe, niveau 19)
  const soins = prochainPalier({ name: 'First Aid', skill: 50, max: 75 }, alliance(19));
  assert.deepStrictEqual([soins.palier, soins.max, soins.niveau, soins.competence, soins.bloque, soins.possible],
    ['Compagnon', 150, 10, 50, false, true]);
  assert.strictEqual(soins.ou, 'chez un maître de Secourisme, dans une capitale');
  // Livre d'Expert de Pêche : niveau 20
  assert.strictEqual(prochainPalier({ name: 'Fishing', skill: 145, max: 150 }, alliance(40)).niveau, 20);
});

test('métiers : spécialisations saisies à la main', () => {
  const { specialite, SPECIALITES } = require('../public/metiers.js');
  assert.strictEqual(specialite('Leatherworking', 'tribal'), 'Tribal');
  assert.strictEqual(specialite('Blacksmithing', 'epees'), "Maître fabricant d'épées");
  assert.strictEqual(specialite('Leatherworking', 'gnome'), null);
  assert.strictEqual(specialite('Tailoring', 'tribal'), null);
  assert.deepStrictEqual(Object.keys(SPECIALITES).sort(), ['Blacksmithing', 'Engineering', 'Leatherworking']);
});

test('métiers : la spécialisation notée convient-elle à une recette', () => {
  const { convient } = require('../public/metiers.js');
  for (const [demandee, notee, attendu] of [
    [null, null, true], [null, 'tribal', true], ['tribal', 'tribal', true], ['tribal', 'ecailles', false], ['tribal', null, null],
    ['armes', 'epees', true], ['epees', 'armes', null], ['epees', 'haches', false], ['armes', 'armurier', false], ['armurier', 'epees', false], // un maître reste fabricant d'armes
  ]) assert.strictEqual(convient(demandee, notee), attendu, `${demandee} demandée, ${notee} notée`);
});
