// Lancer avec : npm test
// Suivi des prix de l'hôtel des ventes (hv.js), avec un faux Umbral Market et un faux Wowhead.
const test = require('node:test');
const assert = require('node:assert');
const { creerSuivi, lireSaisie, fenetres, aRelire, meilleuresHeures } = require('../hv.js');

const T = 1796324400; // dernière publication de l'hôtel des ventes (s)
const MIN = 60 * 1000;
// Relevés horaires sur 5 jours : la valeur marchande monte de 10 pc par heure, jusqu'à 2190 pc
const historique = () => Array.from({ length: 120 }, (_, i) => [T - (119 - i) * 3600, 900 + i, 1000 + i * 10, 1100, 50]);
// 7 jours de relevés jusqu'au 3 décembre 2026 (Paris = UTC+1) : hausse de 0,05 % par heure, bruit fixe de ±2 % et,
// avec `cycle`, une variation quotidienne de ±cycle, au plus bas à 3 h UTC (4 h à Paris), au plus haut à 15 h UTC (16 h)
const semaine = (cycle) => {
  let graine = 7;
  const alea = () => (graine = (graine * 48271) % 2147483647) / 2147483647;
  return Array.from({ length: 168 }, (_, i) => {
    const ts = T - (167 - i) * 3600;
    const h = new Date(ts * 1000).getUTCHours();
    const mkt = Math.round(10000 * (1 + 0.0005 * i) * (1 + cycle * Math.cos((2 * Math.PI * (h - 15)) / 24)) * (1 + (alea() - 0.5) * 0.04));
    return [ts, mkt - 100, mkt, mkt, 40];
  });
};
const OBJETS = {
  7080: { id: 7080, name: 'Essence of Water', q: 2, icon: 'spell_nature_acid_01' },
  7078: { id: 7078, name: 'Essence of Fire', q: 2, icon: 'spell_fire_volcano' },
};

function monde({ histoire = () => [200, { res: '1h', fields: ['ts', 'minp', 'mkt', 'med', 'qty'], points: historique() }] } = {}) {
  const fichiers = {};
  const appels = [];
  const routes = [
    [/\/houses\?region=eu$/, () => [200, { sets: [{ set: 'B', ruleset: 'Normal', updated: T, houses: { alliance: 111, horde: 114, neutral: 117 } }] }]],
    [/\/item\/(\d+)\?region=eu$/, (m) => (OBJETS[m[1]] ? [200, { item: OBJETS[m[1]] }] : [404, { error: 'unknown item' }])],
    [/tooltip\/item\/7080\?locale=2$/, () => [200, { name: "Essence d'eau", quality: 2, icon: 'spell_nature_acid_01' }]],
    [/tooltip\/item\/\d+\?locale=2$/, () => [404, {}]],
    [/\/search\?q=([^&]*)&/, (m) => [200, { items: Object.values(OBJETS)
      .filter((x) => x.name.toLowerCase().includes(decodeURIComponent(m[1]).toLowerCase())) }]],
    [/\/history\/\d+\?region=eu&house=\d+&period=7d$/, histoire],
  ];
  const recuperer = async (url) => {
    appels.push(url);
    for (const [re, f] of routes) {
      const m = url.match(re);
      if (!m) continue;
      const [status, corps, entetes = {}] = f(m);
      return { status, ok: status < 400, headers: { get: (h) => entetes[h] ?? null }, json: async () => corps };
    }
    throw new Error(`adresse inattendue : ${url}`);
  };
  const suivi = creerSuivi({ dossier: '/d', readJson: (f, defaut) => fichiers[f] ?? defaut,
    writeJson: (f, v) => { fichiers[f] = structuredClone(v); }, recuperer, journal: { error() {} }, espacement: 0 });
  const vider = () => appels.splice(0).map((u) => u.replace(/^https:\/\/[^/]+/, ''));
  return { suivi, fichiers, vider };
}

test('objet saisi : numéro, lien Wowhead ou Umbral, nom anglais', () => {
  assert.deepStrictEqual(lireSaisie(' 7080 '), { id: 7080 });
  assert.deepStrictEqual(lireSaisie('#7080'), { id: 7080 });
  assert.deepStrictEqual(lireSaisie('https://www.wowhead.com/forever/fr/item=7080/essence-deau'), { id: 7080 });
  assert.deepStrictEqual(lireSaisie('https://umbralmarket.com/forever/item/7080'), { id: 7080 });
  assert.deepStrictEqual(lireSaisie('Essence of Water'), { nom: 'Essence of Water' });
  assert.throws(() => lireSaisie('  '), { code: 400 });
  assert.throws(() => lireSaisie('https://www.wowhead.com/forever/fr/'), /numéro d'objet/);
});

test('moyennes sur 4, 24, 48 et 96 h, écart du dernier prix', () => {
  const pts = historique();
  const [h4, h24, , h96] = fenetres(pts);
  // 4 derniers relevés : 2160, 2170, 2180, 2190
  assert.deepStrictEqual({ ...h4, ecart: undefined }, { heures: 4, moyenne: 2175, min: 2160, max: 2190, releves: 4, ecart: undefined });
  assert.ok(Math.abs(h4.ecart - (2190 / 2175 - 1)) < 1e-12);
  assert.strictEqual(h24.releves, 24);
  assert.strictEqual(h96.releves, 96);
  assert.strictEqual(h96.min, 2190 - 95 * 10);
  // Heures sans vente : la fenêtre compte les relevés présents
  const trous = pts.filter((p, i) => i % 2 === 0);
  assert.strictEqual(fenetres(trous)[1].releves, 12);
  // Fenêtres ancrées à la dernière publication : un objet absent depuis 5 h n'a rien sur 4 h
  assert.strictEqual(fenetres(pts, T + 5 * 3600)[0].moyenne, null);
  assert.strictEqual(fenetres(pts, T + 5 * 3600)[1].releves, 19);
  assert.deepStrictEqual(fenetres([])[3], { heures: 96, moyenne: null, min: null, max: null, releves: 0, ecart: null });
});

test('meilleures heures : cycle quotidien net, bruit seul, trop peu de jours, hausse régulière', () => {
  const aUneHeurePres = (h, attendue) => Math.min(Math.abs(h - attendue), 24 - Math.abs(h - attendue)) <= 1;
  const r = meilleuresHeures(semaine(0.04));
  assert.strictEqual(r.marque, true);
  assert.strictEqual(r.jours, 7);
  assert.ok(aUneHeurePres(r.creux.heure, 4), `creux à ${r.creux.heure} h`);
  assert.ok(aUneHeurePres(r.pic.heure, 16), `pic à ${r.pic.heure} h`);
  assert.ok(r.creux.ecart < -0.03 && r.pic.ecart > 0.03, JSON.stringify(r));
  // Même bruit sans cycle : les heures extrêmes ne reviennent pas d'un jour à l'autre
  assert.strictEqual(meilleuresHeures(semaine(0)).marque, false);
  // Trois jours de relevés : rien
  assert.strictEqual(meilleuresHeures(semaine(0.04).slice(-72)), null);
  assert.strictEqual(meilleuresHeures([]), null);
  // Hausse parfaitement régulière : aucun écart à la tendance, pas de cycle
  assert.strictEqual(meilleuresHeures(historique()).marque, false);
});

test("relecture d'un historique : une par publication, une seconde si Umbral était en retard", () => {
  const maintenant = Date.now();
  assert.strictEqual(aRelire(undefined, T, maintenant), true);
  const lu = (minutes, h) => ({ lu: maintenant - minutes * MIN, publie: T, dernier: T, relu: false, erreur: null, ...h });
  assert.strictEqual(aRelire(lu(10, { erreur: 'HTTP 500' }), T, maintenant), false); // moins de 15 min : jamais
  assert.strictEqual(aRelire(lu(20, { erreur: 'HTTP 500' }), T, maintenant), true);
  assert.strictEqual(aRelire(lu(50), T, maintenant), false);           // déjà la dernière publication
  assert.strictEqual(aRelire(lu(20), T + 3600, maintenant), true);     // nouvelle publication
  assert.strictEqual(aRelire(lu(20, { dernier: T - 3600 }), T, maintenant), true); // relevé pas encore intégré
  assert.strictEqual(aRelire(lu(20, { dernier: T - 3600, relu: true }), T, maintenant), false);
  assert.strictEqual(aRelire(lu(50), null, maintenant), false);        // publications inconnues : une fois par heure
  assert.strictEqual(aRelire(lu(61), null, maintenant), true);
});

test('suivi : Essence d\'eau au départ, une lecture par publication', async () => {
  const { suivi, fichiers, vider } = monde();
  assert.deepStrictEqual(suivi.vue('labase', 'ALLIANCE').objets.map((o) => o.id), [7080]);
  assert.strictEqual(fichiers['/d/hv.json'], undefined); // liste de départ, enregistrée au premier changement
  await suivi.cycle([['labase', 'ALLIANCE'], ['autre', 'ALLIANCE']]);
  assert.deepStrictEqual(vider(), ['/api/forever/v1/houses?region=eu', '/api/forever/v1/item/7080?region=eu',
    '/forever/tooltip/item/7080?locale=2', '/api/forever/v1/history/7080?region=eu&house=111&period=7d']);
  const [o] = suivi.vue('labase', 'ALLIANCE').objets;
  assert.strictEqual(o.nom, "Essence d'eau");
  assert.strictEqual(o.nomEn, 'Essence of Water');
  assert.strictEqual(o.qualite, 'UNCOMMON');
  assert.strictEqual(o.lien, 'https://umbralmarket.com/forever/item/7080');
  assert.deepStrictEqual(o.actuel, { minp: 1019, mkt: 2190, med: 1100, qty: 50 });
  assert.deepStrictEqual(o.fenetres.map((f) => f.releves), [4, 24, 48, 96]);
  assert.strictEqual(o.courbe.points.length, 96); // 96 h gardées sur les 7 jours d'Umbral
  assert.strictEqual(o.releve, new Date(T * 1000).toISOString());
  assert.strictEqual(o.heures.marque, false); // hausse régulière : pas de cycle
  await suivi.cycle([['labase', 'ALLIANCE']]);
  assert.deepStrictEqual(vider(), ['/api/forever/v1/houses?region=eu']); // rien de neuf à relire
});

test('suivi : meilleures heures calculées sur les 7 jours, aucune sans historique', async () => {
  let reponse = [200, { res: '1h', fields: ['ts', 'minp', 'mkt', 'med', 'qty'], points: semaine(0.04) }];
  const { suivi } = monde({ histoire: () => reponse });
  await suivi.cycle([['labase', 'ALLIANCE']]);
  const [o] = suivi.vue('labase', 'ALLIANCE').objets;
  assert.strictEqual(o.courbe.points.length, 96);
  assert.deepStrictEqual(o.heures, meilleuresHeures(semaine(0.04)));
  assert.strictEqual(o.heures.jours, 7);
  reponse = [500, {}];
  await suivi.ajouter('labase', '7078', 'ALLIANCE'); // historique en échec : pas d'heures
  const [eau, feu] = suivi.vue('labase', 'ALLIANCE').objets;
  assert.strictEqual(eau.heures.marque, true);
  assert.strictEqual(feu.heures, null);
});

test('suivi : ajout par nom anglais ou numéro, refus expliqués, retrait', async () => {
  const { suivi, fichiers, vider } = monde();
  assert.strictEqual(await suivi.ajouter('labase', 'essence of fire', 'ALLIANCE'), 7078);
  assert.deepStrictEqual(vider(), ['/api/forever/v1/search?q=essence%20of%20fire&limit=8', '/api/forever/v1/item/7078?region=eu',
    '/forever/tooltip/item/7078?locale=2', '/api/forever/v1/history/7078?region=eu&house=111&period=7d']);
  assert.deepStrictEqual(fichiers['/d/hv.json'], { labase: [7080, 7078] });
  assert.strictEqual(suivi.vue('labase', 'ALLIANCE').objets[1].nom, 'Essence of Fire'); // pas de nom français : anglais
  await assert.rejects(suivi.ajouter('labase', '7078', 'ALLIANCE'), { code: 409, message: /Déjà suivi : Essence of Fire/ });
  await assert.rejects(suivi.ajouter('labase', '999999', 'ALLIANCE'), { code: 404, message: /inconnu d'Umbral Market/ });
  await assert.rejects(suivi.ajouter('labase', 'essence of', 'ALLIANCE'), { code: 400, message: /\(Essence of Fire, Essence of Water\)/ });
  await assert.rejects(suivi.ajouter('labase', "essence d'eau", 'ALLIANCE'), { code: 404, message: /nom anglais/ });
  vider();
  // Instance de la Horde : son propre hôtel des ventes
  await suivi.ajouter('horde', 'https://www.wowhead.com/forever/item=7078', 'HORDE');
  assert.deepStrictEqual(vider(), ['/api/forever/v1/history/7078?region=eu&house=114&period=7d']);
  assert.strictEqual(suivi.vue('horde', 'HORDE').maison.id, 114);
  // Retrait : les données partent quand plus personne ne suit l'objet
  assert.strictEqual(suivi.retirer('labase', 7078), true);
  assert.strictEqual(suivi.retirer('labase', 7078), false);
  assert.ok(fichiers['/d/hv-cache.json'].objets[7078]);
  suivi.retirer('horde', 7078);
  assert.strictEqual(fichiers['/d/hv-cache.json'].objets[7078], undefined);
  assert.deepStrictEqual(Object.keys(fichiers['/d/hv-cache.json'].historiques).filter((k) => k.endsWith(':7078')), []);
  assert.deepStrictEqual(fichiers['/d/hv.json'], { labase: [7080], horde: [7080] });
});

test('suivi : Umbral en panne ou qui demande une pause', async () => {
  let reponse = [500, {}];
  const { suivi, vider } = monde({ histoire: () => reponse });
  await suivi.cycle([['labase', 'ALLIANCE']]);
  assert.match(suivi.vue('labase', 'ALLIANCE').objets[0].erreur, /HTTP 500/);
  vider();
  // HTTP 429 : plus aucune requête à Umbral avant la fin du Retry-After
  reponse = [429, {}, { 'retry-after': '120' }];
  await suivi.ajouter('labase', '7078', 'ALLIANCE'); // ajouté ; son historique attendra
  assert.match(suivi.vue('labase', 'ALLIANCE').objets[1].erreur, /trop de requêtes/);
  vider();
  await assert.rejects(suivi.ajouter('labase', 'Essence of Water', 'ALLIANCE'), { code: 503, message: /pause \(encore 1[12]\d s\)/ });
  await suivi.cycle([['labase', 'ALLIANCE']]);
  assert.deepStrictEqual(vider(), []);
});
