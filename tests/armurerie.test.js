// Lancer avec : npm test
// Lecture de l'armurerie (armurerie.js), avec un faux Blizzard et une horloge à la main.
const test = require('node:test');
const assert = require('node:assert');
const { creerLecteur, ongletsARelire, delaiRetry, parLots, PARALLELE } = require('../armurerie.js');

const FICHE = 'https://blizzard.test/character/ohm-let';
// reponses : url -> liste de réponses servies dans l'ordre (la dernière se répète) : statut, [statut, corps, en-têtes] ou Error
function monde(reponses) {
  let t = Date.parse('2026-12-21T20:00:00Z');
  const appels = [], attentes = [];
  const lecteur = creerLecteur({
    maintenant: () => t,
    attendre: async (ms) => { attentes.push(ms); t += ms; },
    recuperer: async (url) => {
      appels.push(url);
      const l = reponses[url];
      const r = l.length > 1 ? l.shift() : l[0];
      if (r instanceof Error) throw r;
      const [status, corps = {}, headers = {}] = [r].flat();
      return new Response(typeof corps === 'string' ? corps : JSON.stringify(corps), { status, headers });
    },
  });
  return { lecteur, appels, attentes, avancer: (ms) => { t += ms; } };
}

test('échec passager : nouvel essai, puis la source est à jour', async () => {
  const m = monde({ [FICHE]: [503, new Error('coupure'), [200, { ok: 1 }]] });
  assert.deepStrictEqual(await m.lecteur.demander(FICHE), { ok: 1 });
  assert.deepStrictEqual(m.attentes, [1000, 3000]);
  assert.strictEqual(m.lecteur.vue().etat, 'ok');
});

test('échec durable : trois essais, source en panne ; un 4xx n\'est pas réessayé', async () => {
  const m = monde({ [FICHE]: [503] });
  await assert.rejects(m.lecteur.demander(FICHE), /HTTP 503/);
  assert.strictEqual(m.appels.length, 3);
  assert.strictEqual(m.lecteur.vue().etat, 'panne');
  assert.match(m.lecteur.vue().erreur, /503/);
  const n = monde({ [FICHE]: [403] });
  await assert.rejects(n.lecteur.demander(FICHE), /HTTP 403/);
  assert.strictEqual(n.appels.length, 1);
});

test('429 : pause pour toutes les lectures, sans requête, jusqu\'au Retry-After', async () => {
  const m = monde({ [FICHE]: [[429, '', { 'retry-after': '90' }], [200, {}]] });
  await assert.rejects(m.lecteur.demander(FICHE), /pause/);
  await assert.rejects(m.lecteur.demander(FICHE), /encore 90 s/);
  assert.strictEqual(m.appels.length, 1);
  assert.strictEqual(m.lecteur.vue().etat, 'pause');
  assert.strictEqual(m.lecteur.vue().reprise, '2026-12-21T20:01:30.000Z');
  m.avancer(91000);
  await m.lecteur.demander(FICHE);
  assert.strictEqual(m.lecteur.vue().etat, 'ok');
});

test('fiche en 500 : introuvable si l\'onglet JcJ répond, panne sinon', async () => {
  const inconnu = monde({ [FICHE]: [500], [`${FICHE}/pvp.json`]: [200] });
  await assert.rejects(inconnu.lecteur.page(FICHE), (e) => e.notFound === true);
  assert.strictEqual(inconnu.lecteur.vue().etat, 'ok');
  const panne = monde({ [FICHE]: [500], [`${FICHE}/pvp.json`]: [500] });
  await assert.rejects(panne.lecteur.page(FICHE), (e) => !e.notFound && /en panne/.test(e.message));
  assert.strictEqual(panne.lecteur.vue().etat, 'panne');
  const absent = monde({ [FICHE]: [404] });
  await assert.rejects(absent.lecteur.page(FICHE), (e) => e.notFound === true);
});

test('jamais plus de trois requêtes à la fois', async () => {
  let actives = 0, max = 0;
  const lecteur = creerLecteur({ recuperer: async () => {
    max = Math.max(max, ++actives);
    await new Promise((r) => setTimeout(r, 5));
    actives--;
    return new Response('{}');
  } });
  await Promise.all(Array.from({ length: 12 }, (_, i) => lecteur.demander(`https://blizzard.test/${i}`)));
  assert.strictEqual(max, PARALLELE);
  assert.strictEqual(actives, 0);
});

test('onglets relus : fiche changée, demande explicite, lecture incomplète ou de plus de 6 h', () => {
  const maintenant = Date.parse('2026-12-21T20:00:00Z');
  const lus = { fiche: 'A', lu: '2026-12-21T19:00:00Z' };
  assert.strictEqual(ongletsARelire(lus, 'A', { maintenant }), false);
  assert.strictEqual(ongletsARelire(lus, 'B', { maintenant }), true);
  assert.strictEqual(ongletsARelire(lus, 'A', { maintenant, force: true }), true);
  assert.strictEqual(ongletsARelire(null, 'A', { maintenant }), true);
  assert.strictEqual(ongletsARelire({ fiche: null, lu: lus.lu }, undefined, { maintenant }), true);
  assert.strictEqual(ongletsARelire({ ...lus, lu: '2026-12-21T13:00:00Z' }, 'A', { maintenant }), true);
});

test('Retry-After : secondes, date, absent, borné', () => {
  const t = Date.parse('2026-12-21T20:00:00Z');
  assert.strictEqual(delaiRetry('5', t), 5000);
  assert.strictEqual(delaiRetry('Mon, 21 Dec 2026 20:00:30 GMT', t), 30000);
  assert.strictEqual(delaiRetry(null, t), 60000);
  assert.strictEqual(delaiRetry('999999', t), 15 * 60000);
});

test('parLots : chaque élément une fois', async () => {
  const vus = [];
  await parLots([1, 2, 3, 4, 5], 2, async (x) => { await null; vus.push(x); });
  assert.deepStrictEqual(vus.sort(), [1, 2, 3, 4, 5]);
  await parLots([], 3, () => assert.fail());
});
