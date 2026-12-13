// Lancer avec : npm test
// Fiche Blizzard d'un personnage de n'importe quelle classe → combattant du simulateur (combattant.js).
const test = require('node:test');
const assert = require('node:assert');
const { convertirCombattant, arbreDe, arbresDe, effetEnsemble, ensembleDe } = require('../combattant.js');

const ohm = convertirCombattant({ key: 'eu/ohm-let', region: 'eu' }, require('./fixtures/ohm-let.json'));
const goliathe = convertirCombattant({ key: 'eu/goliathe-latasse', region: 'eu' }, require('./fixtures/goliathe-latasse.json'));

test('druide farouche : classe, spécialisation et stats de la fiche', () => {
  assert.strictEqual(ohm.cle, 'eu/ohm-let');
  assert.strictEqual(ohm.classe, 'druide');
  assert.strictEqual(ohm.niveau, 36);
  assert.strictEqual(ohm.spec, 'farouche');
  assert.strictEqual(ohm.stats.pv, 1179);
  assert.strictEqual(ohm.stats.pa, 156);
  assert.ok(ohm.talents.length > 0);
  // « Combat farouche » de la fiche affiché « Feral » (cartes, simulateur) ; les autres arbres gardent leur nom
  assert.deepStrictEqual(ohm.specs.map((s) => [s.id, s.nom]), [['equilibre', 'Equilibre'], ['farouche', 'Feral'], ['restauration', 'Restauration']]);
  assert.deepStrictEqual(arbreDe({ id: 'feral-combat', name: 'Feral Combat' }), { id: 'farouche', nom: 'Feral' });
  assert.deepStrictEqual(arbreDe({ name: 'Combat farouche' }), { id: 'farouche', nom: 'Feral' });
});

test('paladin vindicte : arme lue sur la fiche, vitesse déduite du DPS', () => {
  assert.strictEqual(goliathe.classe, 'paladin');
  assert.strictEqual(goliathe.niveau, 44);
  assert.strictEqual(goliathe.spec, 'vindicte');
  assert.strictEqual(goliathe.stats.pv, 1957);
  assert.deepStrictEqual(goliathe.stats.arme, { min: 248, max: 307, vitesse: 3.4 });
});

test('pourcentages arrondis au dixième', () => {
  for (const p of [ohm, goliathe]) for (const k of ['critique', 'esquive', 'parade', 'blocage'])
    assert.strictEqual(p.stats[k], Math.round(p.stats[k] * 10) / 10, `${p.nom} ${k}`);
});

test('équipement porté : emplacement, qualité, stats et arme de chaque objet', () => {
  const torse = goliathe.equipement.find((o) => o.emplacement === 'chest');
  assert.ok(torse && torse.nom && torse.qualite);
  assert.ok(Object.keys(torse.stats).length > 0);
  for (const o of goliathe.equipement) for (const k of Object.keys(o.stats)) assert.ok(!k.endsWith(','), k);
  const arme = goliathe.equipement.find((o) => o.emplacement === 'weapon');
  assert.ok(arme.arme && arme.arme.dps > 0 && arme.arme.vitesse > 1);
});

test('ensembles des fiches figées : pièces portées, effets chiffrés ou seulement décrits', () => {
  const effets = (e) => e.effets.map((x) => [x.n, x.actif, x.stats, x.armure || 0, x.pct || null]);
  const vipere = ohm.equipement.find((o) => o.emplacement === 'foot').ensemble;
  assert.deepStrictEqual([vipere.id, vipere.nom, vipere.portes, vipere.total, vipere.pieces],
    [162, 'Etreinte de la vipère', 1, 5, [10412, 10411, 10413, 10410, 6473]]);
  assert.deepStrictEqual(effets(vipere), [[2, false, { INTELLECT: 10 }, 0, null], [3, false, { ATTACK_POWER: 10 }, 0, null],
    [4, false, null, 0, null], [5, false, null, 0, null]]);
  assert.strictEqual(vipere.effets[0].texte, '+10 en Intelligence', 'sans « (2) Ensemble : » ni point final');
  // Résistance et puissance d'attaque contre les morts-vivants : non chiffrées ; le toucher à 5 pièces l'est
  const ecarlate = goliathe.equipement.find((o) => o.emplacement === 'leg').ensemble;
  assert.deepStrictEqual([ecarlate.nom, ecarlate.portes, ecarlate.total], ['Cotte de mailles de la croisade écarlate', 1, 6]);
  assert.deepStrictEqual(effets(ecarlate), [[2, false, null, 0, null], [3, false, null, 0, null], [4, false, null, 0, null],
    [5, false, {}, 0, { toucher: 1 }], [6, false, null, 0, null]]);
  const krol = goliathe.equipement.find((o) => o.emplacement === 'shoulder').ensemble;
  assert.deepStrictEqual([krol.nom, krol.portes, krol.total], ['Tenue de combat de Krol’dok', 1, 5]);
  assert.deepStrictEqual(effets(krol).slice(0, 3), [[2, false, {}, 100, null], [3, false, { DEFENSE_SKILL_RATING: 5 }, 0, null], [4, false, null, 0, null]]);
  // Hors ensemble : pas de champ
  assert.ok(ohm.equipement.filter((o) => o.emplacement !== 'foot').every((o) => !('ensemble' in o)));
});

test('effets d\'ensemble : « Complet » une fois actif, apostrophes, ce qui ne se chiffre pas (fiches du 9 décembre)', () => {
  assert.deepStrictEqual(effetEnsemble('Complet : Augmente les dégâts et les soins produits par les sorts et effets magiques de 18 au maximum.'),
    { texte: 'Augmente les dégâts et les soins produits par les sorts et effets magiques de 18 au maximum', stats: { SPELL_POWER: 18 } });
  assert.deepStrictEqual(effetEnsemble('(6) Ensemble : Rend 8 points de mana toutes les 5 secondes.').stats, { MANA_REGENERATION: 8 });
  assert.deepStrictEqual(effetEnsemble('Complet : +15 en Force.').stats, { STRENGTH: 15 });
  assert.deepStrictEqual(effetEnsemble('(3) Ensemble : +15 à l’Endurance').stats, { STAMINA: 15 }, 'sans point final');
  assert.deepStrictEqual(effetEnsemble("(3) Ensemble : +10 à la puissance d'attaque.").stats, { ATTACK_POWER: 10 });
  for (const t of ['Complet : +8 à toutes les résistances.', '(6) Ensemble : Rend 15 points de vie toutes les 5 sec.',
    '(4) Ensemble : Épées augmentées de +1.', '(3) Ensemble : +30 de puissance d’attaque contre les morts-vivants.',
    '(5) Ensemble : Les attaques en mêlée ont une chance d’augmenter vos chances de coup critique de 2 % pendant 20 sec. Cet effet est doublé dans les marais.',
    '(5) Ensemble : Vos incantations de sorts ont 5 % de chances de vous donner 200 points de mana.'])
    assert.strictEqual(effetEnsemble(t).stats, null, t);
});

test('ensembleDe : actif d\'après la fiche (is_active) ou les pièces portées, pièces comptées sur « (n/total) » à défaut', () => {
  const pieces = [16696, 16691, 16697, 16693, 16692, 16695, 16694, 16690];
  const devot = ensembleDe({ item_set: { id: 182, name: 'Habits du dévot' }, display_string: 'Habits du dévot (3/8)',
    items: pieces.map((id) => ({ item: { id }, ...([16696, 16697, 16692].includes(id) ? { is_equipped: true } : {}) })),
    effects: [
      { required_count: 2, is_active: true, display_string: 'Complet : +8 à toutes les résistances.' },
      { required_count: 3, is_active: true, display_string: 'Complet : Augmente les dégâts et les soins produits par les sorts et effets magiques de 18 au maximum.' },
      { required_count: 6, display_string: '(6) Ensemble : Rend 8 points de mana toutes les 5 secondes.' },
    ] });
  assert.deepStrictEqual([devot.portes, devot.total, devot.pieces], [3, 8, pieces]);
  assert.deepStrictEqual(devot.effets.map((x) => [x.n, x.actif, x.stats]),
    [[2, true, null], [3, true, { SPELL_POWER: 18 }], [6, false, { MANA_REGENERATION: 8 }]]);
  const ancien = ensembleDe({ item_set: { id: 1, name: 'X' }, display_string: 'X (2/5)', items: pieces.slice(0, 5).map((id) => ({ item: { id } })),
    effects: [{ required_count: 2, display_string: '(2) Ensemble : +10 en Esprit.' }] });
  assert.deepStrictEqual([ancien.portes, ancien.effets[0].actif, ancien.effets[0].stats], [2, true, { SPIRIT: 10 }]);
  assert.strictEqual(ensembleDe(null), null);
});

test('arbresDe : les trois arbres dans l\'ordre du jeu, même celui que la fiche omet à 0 point', () => {
  const r = arbresDe('druid', [{ id: 'restoration', name: 'Restauration', spentPoints: 8 }, { id: 'balance', name: 'Équilibre', spentPoints: 36 }],
    { farouche: 'Feral' });
  assert.deepStrictEqual(r.map((x) => [x.id, x.nom, x.points]), [['equilibre', 'Équilibre', 36], ['farouche', 'Feral', 0], ['restauration', 'Restauration', 8]]);
  assert.match(r[1].icone, /132276\.jpg$/);
  // Fiche déjà simplifiée (cache) : le nom affiché « Feral » retrouve son arbre
  assert.deepStrictEqual(arbresDe('druid', [{ name: 'Feral', spentPoints: 5 }]).map((x) => x.points), [0, 5, 0]);
  // Classe inconnue : la fiche telle quelle
  assert.deepStrictEqual(arbresDe('inconnue', [{ name: 'X', spentPoints: 3 }]).map((x) => x.points), [3]);
});
