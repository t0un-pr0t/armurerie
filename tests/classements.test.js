'use strict';
const test = require('node:test');
const assert = require('node:assert');
const C = require('../classements.js');
const Arene = require('../public/simulateur/js/arene.js');

// Pages réduites à ce que lisent les analyseurs
const timesaver = (rangs, date = '2026-12-16') => `<script>self.__next_f.push([1,"{\\"dateModified\\":\\"${date}\\"}"])</script>
  <p>Patch 1.60.1</p><p>1.60.1</p><p>1.59.0</p>
  <script>self.__next_f.push([1,"${Object.entries(rangs).map(([spec, tier]) => `{\\"list\\":\\"pvp\\",\\"spec\\":\\"${spec}\\",\\"tier\\":\\"${tier}\\"}`).join(',')}"])</script>`;
const foreverspec = `<main><p>Updated 9 December 2026</p><script>var e=1;</script>
  <h3>S</h3><a>Subtlety Rogue</a><a>Frost Mage</a><h3>A</h3><a>Feral Druid</a><a>Beast Mastery Hunter</a>
  <h3>B</h3><a>Fury Warrior</a><h2>How we rank</h2><h3>S</h3><a>Arms Warrior</a></main>`;
const patchs = (jours) => jours.map((j) => `<h2 id="hotfixes-december-${j}" class="x">Hotfixes December ${j}: Blizzard hotfix notes (live)</h2>
  <table><tr><td>Hunter</td><td>Arcane Shot damage reduced by 30%.</td></tr></table>`).join('')
  + '<h2 id="verdict-for-your-spec-december-4-class-tuning">Verdict for your spec: December 4 class tuning</h2><p>Rogue ↑ Buff</p><h2 id="faq">FAQ</h2>';

test('lecture des classements de Timesaver et de ForeverSpec', () => {
  const t = C.lireTimesaver(timesaver({ 'warrior/fury': 'S', 'hunter/beast-mastery': 'A', 'foo/bar': 'S' }), 'jcj');
  assert.deepStrictEqual(t, { date: '2026-12-16', patch: '1.60.1', rangs: { 'guerrier:fureur': 'S', 'chasseur:maitrise': 'A' } });
  const f = C.lireForeverSpec(foreverspec, 'jcj');
  assert.strictEqual(f.date, '2026-12-09');
  assert.deepStrictEqual(f.rangs, { 'voleur:finesse': 'S', 'mage:givre': 'S', 'druide:farouche': 'A', 'chasseur:maitrise': 'A', 'guerrier:fureur': 'B' });
  // Le druide farouche des listes de tanks est l'ours
  assert.deepStrictEqual(C.lireForeverSpec(foreverspec, 'tank').rangs['druide:farouche-tank'], 'A');
  assert.strictEqual(C.cleSpec('druid', 'feral', 'jcj'), 'druide:farouche');
});

test('veille des correctifs : titres datés, année de la veille', () => {
  const c = C.lireCorrectifs(patchs([15, 7]), Date.parse('2026-12-16T10:00:00Z'));
  assert.deepStrictEqual(c.map((x) => [x.date, x.id]), [
    ['2026-12-15', 'hotfixes-december-15'], ['2026-12-07', 'hotfixes-december-7'],
    ['2026-12-04', 'verdict-for-your-spec-december-4-class-tuning']]);
  assert.match(c[0].extrait, /Arcane Shot damage reduced by 30%/);
  // En janvier, un correctif de décembre est de l'année d'avant
  assert.strictEqual(C.lireCorrectifs(patchs([15]), Date.parse('2027-01-05'))[0].date, '2026-12-15');
});

test('consensus : moyenne des sources et mouvement depuis l’instantané précédent', () => {
  const sources = {
    'timesaver:jcj': { source: 'timesaver', categorie: 'jcj', rangs: { 'chasseur:precision': 'B', 'voleur:finesse': 'A' },
      precedent: { rangs: { 'chasseur:precision': 'S', 'voleur:finesse': 'B' } } },
    'foreverspec:jcj': { source: 'foreverspec', categorie: 'jcj', rangs: { 'chasseur:precision': 'B', 'voleur:finesse': 'S' } },
  };
  const [voleur, chasseur] = C.consensus(sources, 'jcj');
  assert.deepStrictEqual([voleur.cle, voleur.score, voleur.tier, voleur.avant], ['voleur:finesse', 4.5, 'S', 4]);
  assert.deepStrictEqual(voleur.sources.timesaver, { tier: 'A', avant: 'B' });
  assert.deepStrictEqual([chasseur.score, chasseur.tier, chasseur.avant], [3, 'B', 4]);
  assert.strictEqual(chasseur.sources.foreverspec.avant, null);
});

test('mises à jour : instantanés, historique, journal des correctifs, simulation refaite quand le moteur change', async () => {
  let ici = Date.parse('2026-12-16T09:00:00Z');
  let fichier = null;
  let pvp = { 'hunter/marksmanship': 'S', 'rogue/subtlety': 'B' };
  let jours = [7];
  let code = 'moteur v1';
  const notes = [];
  const pages = (url) => {
    if (url.includes('patch-notes')) return patchs(jours);
    if (url.includes('timesaver')) return timesaver(url.endsWith('/pvp') ? pvp : { 'warrior/fury': 'A' });
    return foreverspec;
  };
  const types = Arene.adversairesTypes(60).filter((p) => ['voleur', 'chasseur'].includes(p.classe)).slice(0, 2);
  const c = C.creerClassements({
    fichier: 'x', readJson: () => fichier, writeJson: (_, v) => { fichier = JSON.parse(JSON.stringify(v)); },
    journal: { ajouter: (cle, e) => notes.push([cle, e]) }, maintenant: () => ici,
    telecharger: async (url) => pages(url), moteur: () => code, transposes: () => [{ id: 'hotfixes-december-7', resume: 'test' }],
    adversaires: () => types,
  });
  assert.deepStrictEqual((await c.maj()).erreurs, []);
  let v = c.vue();
  assert.strictEqual(v.sources.length, C.SOURCES.length);
  assert.deepStrictEqual(v.historique, []);
  assert.deepStrictEqual(notes, []); // première veille : rien au journal
  assert.strictEqual(v.correctifs.find((x) => x.id === 'hotfixes-december-7').transpose.resume, 'test');
  assert.strictEqual(v.simulation.rangs.length, 2);
  assert.strictEqual(v.simulation.precedent, null);
  const empreinte = v.simulation.empreinte;

  // Le lendemain : nerf du chasseur, buff du voleur, nouveau correctif ; moteur inchangé
  ici += 24 * 3600 * 1000;
  pvp = { 'hunter/marksmanship': 'A', 'rogue/subtlety': 'A' };
  jours = [15, 7];
  await c.maj();
  v = c.vue();
  const jcj = v.categories.find((x) => x.id === 'jcj').rangs;
  assert.deepStrictEqual(jcj.find((r) => r.cle === 'chasseur:precision').sources.timesaver, { tier: 'A', avant: 'S' });
  assert.deepStrictEqual(jcj.find((r) => r.cle === 'voleur:finesse').sources.timesaver, { tier: 'A', avant: 'B' });
  assert.deepStrictEqual(v.historique.map((h) => [h.cle, h.de, h.a]).sort(), [['chasseur:precision', 'S', 'A'], ['voleur:finesse', 'B', 'A']]);
  assert.deepStrictEqual(notes.map(([cle, e]) => [cle, e.type, e.id]), [['classements', 'correctif', 'hotfixes-december-15']]);
  assert.strictEqual(v.correctifs[0].transpose, null);
  assert.strictEqual(v.simulation.empreinte, empreinte);

  // Relu dans l'heure : rien n'est retéléchargé ; moteur modifié : simulation refaite, la précédente gardée
  code = 'moteur v2';
  await c.maj();
  v = c.vue();
  assert.notStrictEqual(v.simulation.empreinte, empreinte);
  assert.ok(v.simulation.precedent);
  assert.ok(v.simulation.rangs.every((r) => r.tauxAvant != null && r.placeAvant != null));
  assert.strictEqual(notes.length, 1);
});
