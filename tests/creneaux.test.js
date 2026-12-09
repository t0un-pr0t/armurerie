// Lancer avec : npm test
// Créneaux de jeu (creneaux.js) : dates de mise à jour des fiches, rangées par jour et par heure de Paris.
const test = require('node:test');
const assert = require('node:assert');
const { creerCreneaux, enParis, MAX_DATES } = require('../creneaux.js');

const JOUR = 24 * 3600 * 1000;
const MAINTENANT = Date.parse('2026-12-09T13:00:00Z'); // mercredi 9 décembre, 14 h à Paris

// readJson et writeJson en mémoire, écritures comptées
function memoire(initial) {
  const fichiers = initial === undefined ? {} : { 'creneaux.json': initial };
  let ecritures = 0;
  return {
    readJson: (f, defaut) => (fichiers[f] === undefined ? defaut : JSON.parse(JSON.stringify(fichiers[f]))),
    writeJson: (f, v) => { ecritures++; fichiers[f] = JSON.parse(JSON.stringify(v)); },
    ecritures: () => ecritures,
    contenu: () => fichiers['creneaux.json'],
  };
}
const creer = (m, options = {}) => creerCreneaux({ fichier: 'creneaux.json', ...m, maintenant: () => MAINTENANT, ...options });
const vide = { debut: '2026-12-09T08:00:00.000Z', persos: {} };
// Les cases non vides d'une grille : 'jour heure' -> [persos, vus]
const remplies = (g) => Object.fromEntries(g.cases.flatMap((ligne, j) => ligne.flatMap((c, h) =>
  (c.persos.length ? [[`${j} ${h}`, [c.persos, c.vus]]] : []))));

test('heure de Paris : jour de la semaine (lundi 0), heure et date, en hiver comme en été', () => {
  assert.deepStrictEqual(enParis(Date.parse('2026-01-13T20:30:00Z')), { jour: 1, heure: 21, date: '2026-01-13' }); // UTC+1
  assert.deepStrictEqual(enParis(Date.parse('2026-07-14T19:30:00Z')), { jour: 1, heure: 21, date: '2026-07-14' }); // UTC+2
  // Minuit passé à Paris, pas encore à Greenwich : déjà mercredi
  assert.deepStrictEqual(enParis(Date.parse('2026-12-08T23:30:00Z')), { jour: 2, heure: 0, date: '2026-12-09' });
  assert.deepStrictEqual(enParis(Date.parse('2026-12-13T22:59:59Z')), { jour: 6, heure: 23, date: '2026-12-13' });
  // Jour du changement d'heure (dimanche 29 mars 2026, 2 h → 3 h)
  assert.deepStrictEqual(enParis(Date.parse('2026-03-29T00:30:00Z')), { jour: 6, heure: 1, date: '2026-03-29' });
  assert.deepStrictEqual(enParis(Date.parse('2026-03-29T01:30:00Z')), { jour: 6, heure: 3, date: '2026-03-29' });
});

test('noter : une date par mise à jour de fiche, doublons et dates illisibles ignorés, 8 semaines, 500 dates', () => {
  const m = memoire(vide);
  const c = creer(m);
  assert.strictEqual(c.noter('eu/a', '2026-12-08T20:30:00Z'), true);
  assert.strictEqual(m.ecritures(), 1);
  // Même instant écrit autrement, date absente ou illisible, pas de personnage : rien n'est écrit
  assert.strictEqual(c.noter('eu/a', '2026-12-08T20:30:00.000Z'), false);
  assert.strictEqual(c.noter('eu/a', undefined), false);
  assert.strictEqual(c.noter('eu/a', 'hier'), false);
  assert.strictEqual(c.noter('', '2026-12-08T21:30:00Z'), false);
  assert.strictEqual(m.ecritures(), 1);
  // Une date d'avant les 8 semaines n'entre pas ; une plus ancienne que les autres, si
  assert.strictEqual(c.noter('eu/a', new Date(MAINTENANT - 57 * JOUR).toISOString()), false);
  assert.strictEqual(c.noter('eu/a', '2026-12-01T18:10:00Z'), true);
  assert.deepStrictEqual(m.contenu().persos['eu/a'], ['2026-12-01T18:10:00.000Z', '2026-12-08T20:30:00.000Z']);
  assert.strictEqual(m.contenu().debut, vide.debut);

  // Au-delà de 500 dates, les plus anciennes partent
  const d = creer(memoire(vide));
  for (let i = 0; i < MAX_DATES + 20; i++) d.noter('eu/b', new Date(MAINTENANT - (i + 1) * 3600 * 1000).toISOString());
  const g = d.grille(['eu/b']);
  assert.strictEqual(g.releves, MAX_DATES);
});

test('élagage : une date sortie des 8 semaines quitte la grille, puis le fichier à la lecture suivante', () => {
  let ici = MAINTENANT;
  const m = memoire(vide);
  const c = creerCreneaux({ fichier: 'creneaux.json', ...m, maintenant: () => ici });
  c.noter('eu/a', '2026-10-20T19:00:00Z'); // mardi 20 octobre, 21 h à Paris (heure d'été)
  c.noter('eu/a', '2026-12-08T20:00:00Z'); // mardi 8 décembre, 21 h à Paris
  assert.deepStrictEqual(remplies(c.grille(['eu/a'])), { '1 21': [['eu/a'], 2] });
  ici = Date.parse('2026-12-16T12:00:00Z'); // une semaine plus tard, le 20 octobre a plus de 8 semaines
  assert.deepStrictEqual(remplies(c.grille(['eu/a'])), { '1 21': [['eu/a'], 1] });
  assert.strictEqual(m.contenu().persos['eu/a'].length, 2);
  c.noter('eu/a', '2026-12-15T20:00:00Z');
  assert.deepStrictEqual(m.contenu().persos['eu/a'], ['2026-12-08T20:00:00.000Z', '2026-12-15T20:00:00.000Z']);
  // Un personnage dont toutes les dates ont vieilli disparaît du fichier
  c.noter('eu/z', '2026-10-01T10:00:00Z');
  assert.strictEqual('eu/z' in m.contenu().persos, false);
});

test('grille : personnages distincts par case, jours distincts, meilleur créneau et égalités', () => {
  const m = memoire({ debut: vide.debut, persos: {
    // Mardi 21 h – 22 h : a deux mardis, b un seul → 2 persos, vus 2 jours
    'eu/a': ['2026-12-01T20:05:00Z', '2026-12-01T20:50:00Z', '2026-12-08T20:30:00Z'],
    'eu/b': ['2026-12-08T20:10:00Z', '2026-12-05T13:00:00Z'],
    // Samedi 14 h – 15 h : b et c le même jour → 2 persos, vus 1 jour
    'eu/c': ['2026-12-05T13:45:00Z'],
    // Personnage d'une autre instance : pas compté
    'eu/x': ['2026-12-08T20:00:00Z', '2026-12-05T13:00:00Z'],
  } });
  const c = creer(m);
  const g = c.grille(['eu/a', 'eu/b', 'eu/c']);
  assert.deepStrictEqual(remplies(g), { '1 21': [['eu/a', 'eu/b'], 2], '5 14': [['eu/b', 'eu/c'], 1] });
  assert.strictEqual(g.cases.length, 7);
  assert.ok(g.cases.every((ligne) => ligne.length === 24));
  assert.strictEqual(g.releves, 6);
  assert.deepStrictEqual(g.meilleur, { jour: 1, heure: 21, persos: ['eu/a', 'eu/b'], vus: 2 });
  assert.strictEqual(g.debut, vide.debut);
  assert.strictEqual(g.semaines, 8);
  // L'ordre des personnages est celui demandé
  assert.deepStrictEqual(c.grille(['eu/b', 'eu/a']).meilleur.persos, ['eu/b', 'eu/a']);
  // Égalité parfaite (2 persos, 1 jour chacun) : le premier créneau de la semaine
  const e = creer(memoire({ debut: vide.debut, persos: {
    'eu/a': ['2026-12-06T19:00:00Z', '2026-12-02T09:00:00Z'], 'eu/b': ['2026-12-06T19:30:00Z', '2026-12-02T09:30:00Z'],
  } }));
  assert.deepStrictEqual(e.grille(['eu/a', 'eu/b']).meilleur, { jour: 2, heure: 10, persos: ['eu/a', 'eu/b'], vus: 1 });
  // Sans relevé
  const rien = creer(memoire(vide)).grille(['eu/a']);
  assert.strictEqual(rien.meilleur, null);
  assert.strictEqual(rien.releves, 0);
});

test('premier lancement : le fichier est rempli une fois avec les dates déjà connues (journal, fiches en cache)', () => {
  const m = memoire();
  let appels = 0;
  const amorce = () => {
    appels++;
    return { 'eu/a': ['2026-12-06T19:20:53.000Z', '2026-12-09T12:28:30.247Z', '2026-12-06T19:20:53Z'], 'eu/b': ['2026-11-26T22:20:13Z', null] };
  };
  const c = creer(m, { amorce });
  assert.strictEqual(appels, 1);
  assert.strictEqual(m.ecritures(), 1);
  assert.deepStrictEqual(m.contenu(), {
    debut: new Date(MAINTENANT).toISOString(),
    persos: { 'eu/a': ['2026-12-06T19:20:53.000Z', '2026-12-09T12:28:30.247Z'], 'eu/b': ['2026-11-26T22:20:13.000Z'] },
  });
  assert.strictEqual(c.grille(['eu/a', 'eu/b']).releves, 3);
  // Fichier présent : pas d'amorce, rien d'écrit
  creer(m, { amorce });
  assert.strictEqual(appels, 1);
  assert.strictEqual(m.ecritures(), 1);
  // Une amorce qui échoue n'empêche pas de démarrer
  const n = memoire();
  const erreur = console.error;
  console.error = () => {};
  try { creer(n, { amorce: () => { throw new Error('journal illisible'); } }); } finally { console.error = erreur; }
  assert.deepStrictEqual(n.contenu().persos, {});
});
