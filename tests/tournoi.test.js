// Lancer avec : npm test
// Tournoi hebdomadaire (tournoi.js) : semaine du mercredi, tranches de niveau, matchs, classement, semaines gardées.
const test = require('node:test');
const assert = require('node:assert');
const A = require('../public/simulateur/js/arene.js');
const { convertirCombattant } = require('../combattant.js');
const { creerTournois, jouerTournoi, semaineDe, classer, vainqueur, instantane, N_DUELS, SEMAINES } = require('../tournoi.js');

const goliathe = convertirCombattant({ key: 'eu/goliathe-latasse', region: 'eu' }, require('./fixtures/goliathe-latasse.json')); // paladin 44
const ohm = convertirCombattant({ key: 'eu/ohm-let', region: 'eu' }, require('./fixtures/ohm-let.json')); // druide 36
// Joueurs types du simulateur, sous un nom de personnage
const type = (classe, spec, niveau, nom) => ({ ...A.profilType(classe, spec, niveau), cle: `eu/${nom.toLowerCase()}`, nom });
const givre = type('mage', 'givre', 45, 'Givre');
const lame = type('voleur', 'combat', 47, 'Lame');
const hache = type('guerrier', 'armes', 33, 'Hache');
const ombre = type('pretre', 'ombre', 19, 'Ombre');
const GRAINE = 20261209;
const MERCREDI = Date.parse('2026-12-09T13:00:00Z'); // mercredi 9 décembre, 14 h à Paris

// readJson et writeJson en mémoire, écritures comptées
function memoire(initial) {
  const fichiers = initial === undefined ? {} : { 'tournois.json': initial };
  let ecritures = 0;
  return {
    readJson: (f, defaut) => (fichiers[f] === undefined ? defaut : JSON.parse(JSON.stringify(fichiers[f]))),
    writeJson: (f, v) => { ecritures++; fichiers[f] = JSON.parse(JSON.stringify(v)); },
    ecritures: () => ecritures,
    contenu: () => fichiers['tournois.json'],
  };
}

test('semaine du tournoi : du mercredi 9 h (heure de Paris) au mercredi suivant, en hiver comme en été', () => {
  const s = (iso) => semaineDe(Date.parse(iso));
  // Hiver (UTC+1) : le mercredi 9 décembre à 8 h 59 à Paris, encore la semaine du 2 ; à 9 h, celle du 9
  assert.strictEqual(s('2026-12-09T07:59:59Z'), '2026-12-02');
  assert.strictEqual(s('2026-12-09T08:00:00Z'), '2026-12-09');
  // Minuit passé à Paris, pas encore à Greenwich : mercredi 0 h 30, avant 9 h
  assert.strictEqual(s('2026-12-08T23:30:00Z'), '2026-12-02');
  assert.strictEqual(s('2026-12-13T22:59:59Z'), '2026-12-09'); // dimanche 23 h 59
  assert.strictEqual(s('2026-12-16T07:59:59Z'), '2026-12-09'); // mercredi suivant, 8 h 59
  // Été (UTC+2) : 9 h à Paris, 7 h à Greenwich
  assert.strictEqual(s('2026-07-15T06:59:59Z'), '2026-07-08');
  assert.strictEqual(s('2026-07-15T07:00:00Z'), '2026-07-15');
  // Semaine du passage à l'heure d'hiver (dimanche 25 octobre), et du nouvel an
  assert.strictEqual(s('2026-10-27T12:00:00Z'), '2026-10-21');
  assert.strictEqual(s('2027-01-01T12:00:00Z'), '2026-12-30');
});

test('tournoi : chacun contre chacun dans sa tranche de niveau, de la plus haute à la plus basse', async () => {
  let pauses = 0;
  const invalides = [null, { cle: 'eu/vide', classe: 'druide', niveau: 30, stats: { pv: 0 } },
    { cle: 'eu/moine', classe: 'moine', niveau: 30, stats: { pv: 900 } }, { ...hache, cle: undefined }];
  const options = { graine: GRAINE, pause: async () => { pauses++; } };
  const r = await jouerTournoi([ohm, goliathe, ombre, lame, hache, givre, ...invalides, givre], options);
  assert.deepStrictEqual(r.tranches.map((t) => [t.tranche, t.max, t.classement.map((l) => l.cle).sort()]), [
    ['40-49', 49, ['eu/givre', 'eu/goliathe-latasse', 'eu/lame']],
    ['30-39', 39, ['eu/hache', 'eu/ohm-let']],
    ['10-19', 19, ['eu/ombre']],
  ]);
  // n(n − 1)/2 matchs par tranche, a avant b dans l'ordre des clés, une pause avant chacun
  assert.deepStrictEqual(r.tranches.map((t) => t.matchs.map((m) => `${m.a} ${m.b}`)),
    [['eu/givre eu/goliathe-latasse', 'eu/givre eu/lame', 'eu/goliathe-latasse eu/lame'], ['eu/hache eu/ohm-let'], []]);
  assert.strictEqual(pauses, 4);
  for (const m of r.tranches.flatMap((t) => t.matchs)) assert.strictEqual(m.victoires[0] + m.victoires[1] + m.nuls, N_DUELS);
  // Un match : les 40 duels d'Arene.serie, victoires de a puis de b
  const [m] = r.tranches[1].matchs;
  const s = A.serie(hache, ohm, N_DUELS, GRAINE);
  assert.deepStrictEqual([m.victoires[0], m.nuls, m.duree], [Math.round(s.taux * N_DUELS), Math.round(s.tauxNul * N_DUELS), Math.round(s.duree * 10) / 10]);
  // Seul dans sa tranche : classé, sans match
  assert.deepStrictEqual(r.tranches[2].classement, [{ cle: 'eu/ombre', rang: 1, gagnes: 0, nuls: 0, perdus: 0, victoires: 0, duels: 0 }]);
  assert.strictEqual(vainqueur(r.tranches[2]), null);
  // Même graine, même tournoi
  assert.deepStrictEqual(await jouerTournoi([givre, hache, ombre, ohm, lame, goliathe], { graine: GRAINE }), r);
});

test('tournoi : un match déjà joué pendant le passage (memo) n\'est pas recalculé', async () => {
  const memo = new Map();
  let pauses = 0;
  const pause = async () => { pauses++; };
  const premier = await jouerTournoi([givre, lame], { graine: GRAINE, memo, pause });
  const second = await jouerTournoi([lame, hache, givre], { graine: GRAINE, memo, pause });
  assert.strictEqual(pauses, 1);
  assert.deepStrictEqual(second.tranches[0], premier.tranches[0]);
  await jouerTournoi([givre, lame], { graine: GRAINE + 7, memo, pause });
  assert.strictEqual(pauses, 2, 'autre graine : autre match');
});

test('classement : matchs gagnés, puis duels gagnés ; égalité parfaite, même rang ; vainqueur seul premier', () => {
  const m = (a, b, va, vb, nuls = 0) => ({ a, b, victoires: [va, vb], nuls, duree: 30 });
  const lignes = (c) => c.map((l) => [l.cle, l.rang, l.gagnes, l.nuls, l.perdus, l.victoires, l.duels]);
  // Un match gagné chacun : départagés par les duels gagnés
  assert.deepStrictEqual(lignes(classer(['a', 'b', 'c'], [m('a', 'b', 25, 15), m('a', 'c', 10, 30), m('b', 'c', 22, 18)])),
    [['c', 1, 1, 0, 1, 48, 80], ['b', 2, 1, 0, 1, 37, 80], ['a', 3, 1, 0, 1, 35, 80]]);
  // Plus de duels gagnés que l'adversaire, nuls à part : match gagné ; autant : match nul
  const c = classer(['a', 'b', 'c', 'd'], [m('a', 'b', 19, 18, 3), m('a', 'c', 20, 20), m('a', 'd', 30, 10),
    m('b', 'c', 20, 20), m('b', 'd', 30, 10), m('c', 'd', 40, 0)]);
  assert.deepStrictEqual(lignes(c), [['a', 1, 2, 1, 0, 69, 120], ['c', 2, 1, 2, 0, 80, 120], ['b', 3, 1, 1, 1, 68, 120], ['d', 4, 0, 0, 3, 20, 120]]);
  assert.strictEqual(vainqueur({ classement: c }).cle, 'a');
  // Égalité parfaite (un match gagné chacun, autant de duels) : même rang, dans l'ordre des clés ; pas de vainqueur
  const cycle = [m('e', 'f', 30, 10), m('f', 'g', 30, 10), m('e', 'g', 10, 30)];
  const egaux = classer(['g', 'f', 'e'], cycle);
  assert.deepStrictEqual(egaux.map((l) => [l.cle, l.rang]), [['e', 1], ['f', 1], ['g', 1]]);
  assert.strictEqual(vainqueur({ classement: egaux }), null);
  // Égalité derrière un premier seul : rang partagé, le suivant prend le rang de sa place
  const d = classer(['a', 'e', 'f', 'g', 'h'], [...cycle, ...['e', 'f', 'g', 'h'].map((x) => m('a', x, 40, 0)),
    m('e', 'h', 40, 0), m('f', 'h', 40, 0), m('g', 'h', 40, 0)]);
  assert.deepStrictEqual(d.map((l) => [l.cle, l.rang]), [['a', 1], ['e', 2], ['f', 2], ['g', 2], ['h', 5]]);
  assert.strictEqual(vainqueur({ classement: d }).cle, 'a');
  // Match nul à deux : pas de vainqueur
  assert.strictEqual(vainqueur({ classement: classer(['a', 'b'], [m('a', 'b', 18, 18, 4)]) }), null);
});

test('instantané : sans la liste d\'équipement, il rejoue les mêmes duels que la fiche complète', () => {
  const [a, b] = [instantane(goliathe), instantane(lame)];
  assert.strictEqual(a.equipement, undefined);
  assert.ok(JSON.stringify(a).length < JSON.stringify(goliathe).length / 2);
  assert.deepStrictEqual(A.serie(a, b, 12, GRAINE), A.serie(goliathe, lame, 12, GRAINE));
  const scenarios = A.scenarios(a, b, 12, GRAINE);
  assert.deepStrictEqual(scenarios, A.scenarios(goliathe, lame, 12, GRAINE));
  assert.deepStrictEqual(A.rejouer(a, b, scenarios[0]), A.rejouer(goliathe, lame, scenarios[0]));
  // Une arme prise au sac à la place d'une canne à pêche reste notée
  const peche = { ...ohm, outil: { nom: 'Canne à pêche solide', sousType: 'Canne à pêche' }, armesDuSac: { nom: 'Bâtonnet', vu: '2026-12-05T10:00:00.000Z' } };
  assert.deepStrictEqual([instantane(peche).outil, instantane(peche).armesDuSac], [peche.outil, peche.armesDuSac]);
});

test('vue : l\'outil lu en main et l\'arme du sac qui l\'a remplacé, pour la note de la page', async () => {
  const peche = { ...ohm, outil: { nom: 'Canne à pêche solide', sousType: 'Canne à pêche' }, armesDuSac: { nom: 'Bâtonnet', vu: '2026-12-05T10:00:00.000Z' } };
  const t = creerTournois({ fichier: 'tournois.json', ...memoire(), maintenant: () => MERCREDI });
  await t.jouer([['labase', [peche, hache]]]);
  const { persos } = t.vue('labase').semaines[0];
  assert.deepStrictEqual([persos[ohm.cle].outil, persos[ohm.cle].armesDuSac], [peche.outil, peche.armesDuSac]);
  assert.deepStrictEqual([persos['eu/hache'].outil, persos['eu/hache'].armesDuSac], [null, null]);
});

test('semaines : chaque instance jouée une fois par semaine, instantanés de la première lecture, vue et détail', async () => {
  let ici = MERCREDI;
  const m = memoire();
  const t = creerTournois({ fichier: 'tournois.json', ...m, maintenant: () => ici });
  const noms = ['labase', 'reroll', 'vide'];
  assert.deepStrictEqual(t.manquantes(noms), noms);
  assert.deepStrictEqual(t.vue('labase'), { courante: '2026-12-09', semaines: [] });

  const r = await t.jouer([['labase', [goliathe, givre, ombre]], ['reroll', [givre, lame]], ['vide', [null]]]);
  assert.strictEqual(r.semaine, '2026-12-09');
  assert.strictEqual(m.ecritures(), 1, 'une écriture par passage');
  assert.deepStrictEqual(t.manquantes(noms), ['vide'], 'sans personnage valable : laissée au passage suivant');
  // Vainqueurs : seul premier d'une tranche d'au moins deux personnages (Ombre, seul en 10-19, n'en est pas un)
  const attendus = (nom) => t.detail(nom, '2026-12-09').tranches.flatMap((tr) => {
    const v = vainqueur(tr);
    return v ? [{ instance: nom, cle: v.cle, tranche: tr.tranche, gagnes: v.gagnes, matchs: tr.classement.length - 1 }] : [];
  });
  assert.deepStrictEqual(r.vainqueurs, [...attendus('labase'), ...attendus('reroll')]);
  assert.deepStrictEqual(r.vainqueurs.map((v) => [v.instance, v.tranche, v.matchs]), [['labase', '40-49', 1], ['reroll', '40-49', 1]]);

  // Déjà jouée cette semaine : rien
  assert.deepStrictEqual((await t.jouer([['labase', [goliathe, lame]]])).vainqueurs, []);
  assert.strictEqual(m.ecritures(), 1);

  // Vue : sans instantanés, de quoi afficher chaque personnage
  const v = t.vue('labase');
  assert.deepStrictEqual(v.semaines.map((s) => [s.semaine, s.graine, s.n, s.joue]), [['2026-12-09', GRAINE, N_DUELS, new Date(MERCREDI).toISOString()]]);
  assert.strictEqual(v.semaines[0].combattants, undefined);
  assert.deepStrictEqual(v.semaines[0].persos['eu/goliathe-latasse'], { nom: 'Goliathe Latasse', classe: 'paladin', classeNom: 'Paladin',
    niveau: 44, spec: 'Vindicte', portrait: goliathe.portrait || null, outil: null, armesDuSac: null });
  assert.deepStrictEqual(v.semaines[0].tranches.map((x) => x.tranche), ['40-49', '10-19']);
  // Détail : les instantanés des personnages de l'instance seulement
  assert.deepStrictEqual(Object.keys(t.detail('labase', '2026-12-09').combattants).sort(), ['eu/givre', 'eu/goliathe-latasse', 'eu/ombre']);
  assert.deepStrictEqual(t.detail('labase', '2026-12-09').combattants['eu/givre'], instantane(givre));
  assert.strictEqual(t.detail('labase', '2026-12-02'), null);
  assert.strictEqual(t.detail('inconnue', '2026-12-09'), null);

  // Instance jouée plus tard dans la semaine : un personnage déjà photographié garde son instantané
  ici += 2 * 24 * 3600 * 1000;
  const givreChange = { ...givre, stats: { ...givre.stats, pv: givre.stats.pv * 3 } };
  await t.jouer([['pvp', [givreChange, lame]]]);
  assert.deepStrictEqual(t.detail('pvp', '2026-12-09').combattants['eu/givre'], instantane(givre));
  assert.deepStrictEqual(t.detail('pvp', '2026-12-09').tranches, t.detail('reroll', '2026-12-09').tranches);

  // Synchronisation manuelle (refaire) : la semaine repart de zéro, nouveaux instantanés, même graine ; les instances
  // non rejouées disparaissent de la semaine
  const re = await t.jouer([['labase', [givreChange, lame, goliathe]]], { refaire: true });
  assert.strictEqual(re.joue, true);
  assert.strictEqual(t.detail('labase', '2026-12-09').combattants['eu/givre'].stats.pv, givre.stats.pv * 3);
  assert.strictEqual(t.detail('labase', '2026-12-09').graine, GRAINE);
  assert.strictEqual(t.detail('pvp', '2026-12-09'), null);
  await t.jouer([['pvp', [givreChange, lame]], ['reroll', [givre, lame]]]); // les autres, au passage suivant

  // Semaine suivante (mercredi 16, 9 h 30) : nouveau tournoi, nouvel instantané ; la plus récente en tête
  ici = Date.parse('2026-12-16T08:30:00Z');
  assert.deepStrictEqual(t.manquantes(['labase', 'pvp']), ['labase', 'pvp']);
  await t.jouer([['labase', [givreChange, lame]]]);
  assert.deepStrictEqual(t.vue('labase').semaines.map((s) => [s.semaine, s.graine]), [['2026-12-16', 20261216], ['2026-12-09', GRAINE]]);
  assert.strictEqual(t.detail('labase', '2026-12-16').combattants['eu/givre'].stats.pv, givre.stats.pv * 3);
  assert.deepStrictEqual(t.vue('pvp').semaines.map((s) => s.semaine), ['2026-12-09']);

  // Relu depuis le fichier
  const relu = creerTournois({ fichier: 'tournois.json', readJson: m.readJson, writeJson() {}, maintenant: () => ici });
  assert.deepStrictEqual(relu.vue('labase'), t.vue('labase'));
  assert.deepStrictEqual(relu.detail('pvp', '2026-12-09'), t.detail('pvp', '2026-12-09'));
});

test('semaines : 8 gardées, fichier illisible ignoré, un seul passage à la fois', async () => {
  // Neuf semaines déjà jouées, du 7 octobre au 2 décembre
  const avant = Array.from({ length: 9 }, (_, i) => new Date(Date.parse('2026-12-02T00:00:00Z') - i * 7 * 24 * 3600 * 1000).toISOString().slice(0, 10));
  const semaine = (s) => ({ semaine: s, graine: Number(s.replace(/-/g, '')), n: N_DUELS, combattants: {},
    instances: { labase: { joue: `${s}T08:00:00.000Z`, tranches: [] } } });
  const m = memoire({ semaines: avant.map(semaine) });
  const t = creerTournois({ fichier: 'tournois.json', ...m, maintenant: () => MERCREDI });
  assert.strictEqual(t.vue('labase').semaines.length, 9);
  await t.jouer([['labase', [ombre]]]);
  assert.strictEqual(SEMAINES, 8);
  assert.deepStrictEqual(m.contenu().semaines.map((s) => s.semaine), ['2026-12-09', ...avant.slice(0, 7)]);
  assert.deepStrictEqual(t.vue('labase').semaines.map((s) => s.semaine), m.contenu().semaines.map((s) => s.semaine));

  for (const lu of [{ semaines: 'x' }, { semaines: [null, { semaine: 3 }] }, []]) {
    assert.deepStrictEqual(creerTournois({ fichier: 'tournois.json', ...memoire(lu), maintenant: () => MERCREDI }).vue('labase').semaines, []);
  }

  // Un passage déjà en cours : le second ne fait rien
  const m2 = memoire();
  const t2 = creerTournois({ fichier: 'tournois.json', ...m2, maintenant: () => MERCREDI });
  let liberer;
  const bloque = new Promise((r) => { liberer = r; });
  const enCours = t2.jouer([['labase', [givre, lame]]], { pause: () => bloque });
  assert.deepStrictEqual(await t2.jouer([['labase', [givre, lame]]]), { semaine: '2026-12-09', joue: false, vainqueurs: [] });
  liberer();
  assert.strictEqual((await enCours).vainqueurs.length, 1);
  assert.strictEqual(m2.ecritures(), 1);
});
