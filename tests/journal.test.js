// Lancer avec : npm test
// Journal d'activité (journal.js) : ce qui change d'une lecture de l'armurerie à la suivante.
const test = require('node:test');
const assert = require('node:assert');
const { evenements, creerJournal, suivreVh, bilanVh } = require('../journal.js');

const champs = (arathi = 0, goulet = 9, sombrelance = 0) => [
  { cle: 'arathi', name: "Bassin d'Arathi", wins: arathi, losses: 2, games: arathi + 2 },
  { cle: 'goulet', name: 'Goulet des Chanteguerres', wins: goulet, losses: 1, games: goulet + 1 },
  { cle: 'sombrelance', name: 'Îles des Sombrelances', wins: sombrelance, losses: 0, games: sombrelance },
];
const ligue = (rang, standing, valeur) => ({ id: 'the-league-of-arathor', nom: "La Ligue d'Arathor", groupe: "Forces de l'Alliance",
  standing, rang, valeur, max: 3000 });
// Fiche simplify() du serveur, réduite à ce que lit le journal
const fiche = (x = {}) => ({
  name: 'Ohm', surname: 'Let', classSlug: 'druid', level: 40, armoryUpdatedAt: '2026-12-01T10:00:00Z',
  gear: [{ slot: 'head', slotName: 'Tête', id: 1, name: 'Casque vert', quality: 'UNCOMMON', icon: 'i1' },
    { slot: 'leftFinger', slotName: 'Doigt', id: 2, name: 'Anneau bleu', quality: 'RARE', icon: 'i2' }],
  pvpRank: { rang: 2, nom: 'Caporal' },
  professions: [{ name: 'Couture', icon: 'ic', skill: 140, max: 150 }],
  honorableKills: 480,
  battlegrounds: champs(),
  reputations: [ligue('NEUTRAL', 'Neutre', 2400)],
  ...x,
});
const types = (ev) => ev.map((e) => e.type);

test('journal : niveau, objets rares et épiques, grade', () => {
  assert.deepStrictEqual(evenements(undefined, fiche()), [], 'première lecture : rien');
  assert.deepStrictEqual(evenements(fiche(), fiche()), []);
  assert.deepStrictEqual(evenements(fiche(), fiche({ level: 41 })), [{ type: 'niveau', de: 40, a: 41 }]);
  assert.deepStrictEqual(evenements(fiche(), fiche({ level: 43 })), [{ type: 'niveau', de: 40, a: 43 }]);
  assert.deepStrictEqual(evenements(fiche({ level: 41 }), fiche()), []);

  const gear = (...g) => fiche({ gear: [...fiche().gear, ...g] });
  assert.deepStrictEqual(evenements(fiche(), gear({ slot: 'back', slotName: 'Dos', id: 3, name: 'Cape du gardien', quality: 'RARE', icon: 'i3' })),
    [{ type: 'objet', id: 3, nom: 'Cape du gardien', qualite: 'RARE', icone: 'i3', emplacement: 'Dos' }]);
  assert.deepStrictEqual(types(evenements(fiche(), gear({ id: 4, name: 'Bâton', quality: 'EPIC' }))), ['objet']);
  assert.deepStrictEqual(evenements(fiche(), gear({ id: 5, name: 'Bottes vertes', quality: 'UNCOMMON' })), [], 'objet vert : rien');
  assert.deepStrictEqual(evenements(fiche({ gear: [] }), gear({ id: 4, name: 'Bâton', quality: 'EPIC' })), [], 'équipement vide avant : rien');
  // L'anneau bleu passé à l'autre doigt : déjà porté, rien
  assert.deepStrictEqual(evenements(fiche(), fiche({ gear: [fiche().gear[0], { ...fiche().gear[1], slot: 'rightFinger' }] })), []);

  assert.deepStrictEqual(evenements(fiche(), fiche({ pvpRank: { rang: 3, nom: 'Sergent' } })), [{ type: 'grade', rang: 3, nom: 'Sergent' }]);
  assert.deepStrictEqual(evenements(fiche({ pvpRank: null }), fiche({ pvpRank: { rang: 1, nom: 'Soldat' } })), [{ type: 'grade', rang: 1, nom: 'Soldat' }]);
  assert.deepStrictEqual(evenements(fiche(), fiche({ pvpRank: { rang: 1, nom: 'Soldat' } })), [], 'grade qui baisse : rien');
});

test('journal : métiers, VH, victoires par carte, réputations', () => {
  const metier = (skill, ...autres) => fiche({ professions: [{ name: 'Couture', icon: 'ic', skill, max: 225 }, ...autres] });
  assert.deepStrictEqual(evenements(fiche(), metier(150)), [{ type: 'metier', nom: 'Couture', icone: 'ic', palier: 150 }]);
  assert.deepStrictEqual(evenements(fiche(), metier(149)), []);
  assert.deepStrictEqual(evenements(fiche(), metier(140, { name: 'Pêche', icon: 'ip', skill: 1, max: 75 })),
    [{ type: 'metier', nom: 'Pêche', icone: 'ip', appris: true }]);

  assert.deepStrictEqual(evenements(fiche(), fiche({ honorableKills: 499 })), []);
  assert.deepStrictEqual(evenements(fiche(), fiche({ honorableKills: 1020 })), [{ type: 'vh', palier: 1000 }], 'le plus haut palier franchi');
  assert.deepStrictEqual(evenements(fiche({ honorableKills: undefined }), fiche({ honorableKills: 1020 })), []);

  assert.deepStrictEqual(evenements(fiche(), fiche({ battlegrounds: champs(1, 12) })), [
    { type: 'victoires', carte: 'arathi', champ: "Bassin d'Arathi", palier: 1 },
    { type: 'victoires', carte: 'goulet', champ: 'Goulet des Chanteguerres', palier: 10 }]);
  assert.deepStrictEqual(evenements(fiche({ battlegrounds: null }), fiche({ battlegrounds: champs(1, 12) })), [], 'jamais lus : rien');

  const reps = (...r) => fiche({ reputations: r });
  assert.deepStrictEqual(evenements(fiche(), reps(ligue('FRIENDLY', 'Amical', 100))),
    [{ type: 'reputation', id: 'the-league-of-arathor', faction: "La Ligue d'Arathor", standing: 'Amical', rang: 'FRIENDLY' }]);
  assert.deepStrictEqual(evenements(reps(ligue('UNFRIENDLY', 'Inamical', 10)), reps(ligue('NEUTRAL', 'Neutre', 10))), [], 'sous Amical : rien');
  assert.deepStrictEqual(evenements(fiche(), reps(ligue('NEUTRAL', 'Neutre', 2900))), []);
  assert.deepStrictEqual(evenements(fiche({ reputations: [] }), fiche({ reputations: [{ ...ligue('FRIENDLY', 'Amical', 0), id: 'darnassus' }] })), [],
    'faction rencontrée entre deux lectures : rien');
  assert.deepStrictEqual(evenements(fiche({ reputations: undefined }), reps(ligue('FRIENDLY', 'Amical', 100))), [],
    'fiche lue avant les réputations : rien');
});

test('journal : date, doublons, filtre par personnage, fenêtre et élagage', () => {
  const fichiers = {};
  let ici = Date.parse('2026-12-04T12:00:00Z');
  const j = creerJournal({ fichier: '/d/journal.json', readJson: (f, d) => fichiers[f] ?? d,
    writeJson: (f, v) => { fichiers[f] = structuredClone(v); }, maintenant: () => ici });

  // Fiche mise à jour par l'armurerie depuis la dernière lecture : date de l'armurerie
  const [n] = j.noter('eu/ohm-let', fiche(), fiche({ level: 41, armoryUpdatedAt: '2026-12-04T09:30:00Z' }));
  assert.deepStrictEqual(n, { t: '2026-12-04T09:30:00.000Z', cle: 'eu/ohm-let', perso: 'Ohm Let', classe: 'druid', type: 'niveau', de: 40, a: 41 });
  // Même date d'armurerie, ou date dans le futur : heure de la lecture
  assert.strictEqual(j.noter('eu/ohm-let', fiche(), fiche({ level: 42 }))[0].t, '2026-12-04T12:00:00.000Z');
  assert.strictEqual(j.noter('eu/ohm-let', fiche(), fiche({ level: 43, armoryUpdatedAt: '2026-12-05T00:00:00Z' }))[0].t, '2026-12-04T12:00:00.000Z');
  assert.strictEqual(fichiers['/d/journal.json'].evenements.length, 3);
  assert.deepStrictEqual(j.noter('eu/ohm-let', fiche(), fiche()), []);

  // Un objet ôté puis remis n'est noté qu'une fois ; le même objet chez un autre personnage l'est
  const cape = { slot: 'back', slotName: 'Dos', id: 3, name: 'Cape du gardien', quality: 'RARE', icon: 'i3' };
  const avecCape = fiche({ gear: [...fiche().gear, cape] });
  assert.strictEqual(j.noter('eu/ohm-let', fiche(), avecCape).length, 1);
  assert.deepStrictEqual(j.noter('eu/ohm-let', fiche(), avecCape), []);
  const goliathe = { name: 'Goliathe', surname: 'Latasse', classSlug: 'warrior' };
  assert.strictEqual(j.noter('eu/goliathe-latasse', fiche(goliathe), { ...avecCape, ...goliathe }).length, 1);
  // Chaque événement reste au personnage, quels que soient ses champs (victoires : la carte jouée)
  const [v] = j.noter('eu/goliathe-latasse', fiche(goliathe), fiche({ ...goliathe, battlegrounds: champs(0, 10) }));
  assert.deepStrictEqual([v.cle, v.carte, v.perso], ['eu/goliathe-latasse', 'goulet', 'Goliathe Latasse']);

  // Liste : du plus récent au plus ancien, seulement les personnages demandés, 7 jours par défaut
  assert.deepStrictEqual(j.liste(['eu/ohm-let']).map((e) => e.a ?? e.nom), [42, 43, 'Cape du gardien', 41]);
  assert.deepStrictEqual(j.liste(['eu/goliathe-latasse']).map((e) => [e.perso, e.type]), [['Goliathe Latasse', 'objet'], ['Goliathe Latasse', 'victoires']]);
  assert.deepStrictEqual(j.liste(['eu/inconnu']), []);
  assert.strictEqual(j.liste(['eu/ohm-let'], { max: 2 }).length, 2);
  ici += 8 * 24 * 3600 * 1000;
  assert.deepStrictEqual(j.liste(['eu/ohm-let']), [], 'plus de 7 jours');
  assert.strictEqual(j.liste(['eu/ohm-let'], { jours: 30 }).length, 4);

  // Élagage à 90 jours, à la prochaine note ; relu depuis le fichier
  ici += 90 * 24 * 3600 * 1000;
  j.noter('eu/ohm-let', fiche({ level: 50 }), fiche({ level: 51, armoryUpdatedAt: null }));
  assert.deepStrictEqual(fichiers['/d/journal.json'].evenements.map((e) => e.a), [51]);
  const relu = creerJournal({ fichier: '/d/journal.json', readJson: (f, d) => fichiers[f] ?? d, writeJson() {}, maintenant: () => ici });
  assert.deepStrictEqual(relu.liste(['eu/ohm-let']).map((e) => e.a), [51]);
});

test('VH : relevés par jour de Paris, VH du jour, depuis mercredi et de la semaine dernière', () => {
  const t = (iso) => Date.parse(iso);
  let r = null;
  for (const [iso, total] of [['2026-12-01T10:00:00Z', 100], ['2026-12-01T20:00:00Z', 120], ['2026-12-02T09:00:00Z', 130],
    ['2026-12-02T23:30:00Z', 150], ['2026-12-07T10:00:00Z', 170]]) r = suivreVh(r, total, t(iso));
  // Premier et dernier total de chaque jour ; 23 h 30 UTC le 2 décembre, c'est déjà le 3 à Paris
  assert.deepStrictEqual(r, { depuis: '2026-12-01T10:00:00.000Z',
    jours: { '2026-12-01': [100, 120], '2026-12-02': [130, 130], '2026-12-03': [150, 150], '2026-12-07': [170, 170] } });
  assert.strictEqual(suivreVh(r, undefined, t('2026-12-07T11:00:00Z')), r, 'total illisible : relevés inchangés');
  assert.strictEqual(suivreVh(null, NaN), null);

  // Lundi 7 décembre, 175 VH. Aujourd'hui : 175 − 150 (dernier relevé d'avant, le 3). Depuis mercredi 2 : 175 − 120
  // (dernier relevé du 1er). Semaine dernière : 120 − 100, comptée à partir du premier relevé seulement (partielle).
  const p = (n, partiel) => ({ n, partiel });
  const depuis = '2026-12-01T10:00:00.000Z';
  assert.deepStrictEqual(bilanVh(r, 175, t('2026-12-07T12:00:00Z')),
    { total: 175, jour: p(25, false), semaine: p(55, false), semaineDerniere: p(20, true), depuis });
  // Mercredi 9 : nouvelle semaine ; celle du 2 au 8 est entière (170 − 120)
  assert.deepStrictEqual(bilanVh(r, 175, t('2026-12-09T12:00:00Z')),
    { total: 175, jour: p(5, false), semaine: p(5, false), semaineDerniere: p(50, false), depuis });
  // Premier relevé aujourd'hui : jour et semaine partiels, pas de semaine dernière
  assert.deepStrictEqual(bilanVh({ depuis: 'x', jours: { '2026-12-07': [170, 175] } }, 175, t('2026-12-07T12:00:00Z')),
    { total: 175, jour: p(5, true), semaine: p(5, true), semaineDerniere: null, depuis: 'x' });
  assert.deepStrictEqual(bilanVh(null, 175), { total: 175, jour: null, semaine: null, semaineDerniere: null, depuis: null });
  assert.strictEqual(bilanVh(r, null), null);

  // 21 jours gardés au plus ; le premier relevé reste la date de départ
  let long = null;
  for (let i = 0; i < 25; i++) long = suivreVh(long, 1000 + i, t('2026-11-01T12:00:00Z') + i * 86400000);
  assert.deepStrictEqual([Object.keys(long.jours).length, Object.keys(long.jours)[0], long.depuis], [21, '2026-11-05', '2026-11-01T12:00:00.000Z']);
});
