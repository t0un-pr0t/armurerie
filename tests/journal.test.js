// Lancer avec : npm test
// Journal d'activité (journal.js) : ce qui change d'une lecture de l'armurerie à la suivante.
const test = require('node:test');
const assert = require('node:assert');
const { evenements, creerJournal, suivreVh, bilanVh, suivreRep, bilanChamps, fourchette } = require('../journal.js');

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
  assert.strictEqual(evenements(fiche(), gear({ id: 3, name: 'Cape de l’ours', quality: 'RARE', wowhead: 'bonus=12722' }))[0].wowhead, 'bonus=12722');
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
  assert.deepStrictEqual(evenements(fiche({ professions: [] }), metier(150, { name: 'Pêche', icon: 'ip', skill: 1, max: 75 })), [],
    'métiers vides avant : rien');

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

test('journal : faux apprentissages de métier retirés au chargement', () => {
  const ev = (cle, t, nom, x = { appris: true }) => ({ t, cle, perso: 'P', classe: 'priest', type: 'metier', nom, icone: null, ...x });
  const faux = ['Couture', 'Enchantement', 'Cuisine', 'Pêche', 'Secourisme'].map((n) => ev('eu/hayanne-myrrhe', '2026-12-09T14:53:29.160Z', n));
  const vrais = [ev('eu/ohm-let', '2026-12-09T10:00:00.000Z', 'Pêche'), ev('eu/ohm-let', '2026-12-09T10:00:00.000Z', 'Cuisine'),
    ev('eu/hayanne-myrrhe', '2026-12-09T14:53:29.160Z', 'Couture', { palier: 225 })];
  const fichiers = { '/d/journal.json': { evenements: [...faux, ...vrais] } };
  let ecrit = 0;
  const j = creerJournal({ fichier: '/d/journal.json', readJson: (f, d) => fichiers[f] ?? d,
    writeJson: (f, v) => { ecrit++; fichiers[f] = structuredClone(v); }, maintenant: () => Date.parse('2026-12-10T00:00:00Z') });
  assert.deepStrictEqual(fichiers['/d/journal.json'].evenements, vrais, 'deux métiers appris à la fois et un palier : gardés');
  assert.strictEqual(j.liste(['eu/ohm-let', 'eu/hayanne-myrrhe']).length, 3);
  creerJournal({ fichier: '/d/journal.json', readJson: (f, d) => fichiers[f] ?? d, writeJson: () => { ecrit++; } });
  assert.strictEqual(ecrit, 1, 'rien à retirer : fichier pas réécrit');
});

test('journal : événement ajouté par le serveur (tournoi), une seule fois, visible dans son instance seulement', () => {
  const fichiers = {};
  const ici = Date.parse('2026-12-09T13:00:00Z');
  const j = creerJournal({ fichier: '/d/journal.json', readJson: (f, d) => fichiers[f] ?? d,
    writeJson: (f, v) => { fichiers[f] = structuredClone(v); }, maintenant: () => ici });
  const ev = { type: 'tournoi', instance: 'labase', semaine: '2026-12-09', tranche: '40-49', gagnes: 2, matchs: 2 };
  const qui = { perso: 'Ohm Let', classe: 'druid' };
  // Personnage en tête, daté de maintenant ; un champ de l'événement du même nom n'écrase pas le personnage
  assert.deepStrictEqual(j.ajouter('eu/ohm-let', { ...ev, perso: 'X' }, qui),
    { t: '2026-12-09T13:00:00.000Z', cle: 'eu/ohm-let', perso: 'Ohm Let', classe: 'druid', ...ev });
  // Mêmes champs, dans un autre ordre : déjà noté
  assert.strictEqual(j.ajouter('eu/ohm-let', { matchs: 2, gagnes: 2, tranche: '40-49', semaine: '2026-12-09', instance: 'labase', type: 'tournoi' }, qui), null);
  assert.strictEqual(j.ajouter('', ev, qui), null);
  assert.ok(j.ajouter('eu/ohm-let', { ...ev, instance: 'reroll' }, qui));
  assert.ok(j.ajouter('eu/goliathe-latasse', ev, { perso: 'Goliathe Latasse', classe: 'paladin' }));
  j.noter('eu/ohm-let', fiche(), fiche({ level: 41, armoryUpdatedAt: '2026-12-09T10:00:00Z' }));
  assert.strictEqual(fichiers['/d/journal.json'].evenements.length, 4);
  // Sans instance : tout ; avec : les événements d'une autre instance écartés, ceux des fiches gardés
  const vus = (opts) => j.liste(['eu/ohm-let'], opts).map((e) => `${e.type} ${e.instance || ''}`.trim());
  assert.deepStrictEqual(vus(), ['tournoi labase', 'tournoi reroll', 'niveau']);
  assert.deepStrictEqual(vus({ instance: 'labase' }), ['tournoi labase', 'niveau']);
  assert.deepStrictEqual(vus({ instance: 'pvp' }), ['niveau']);
  // Tournoi rejoué (synchronisation manuelle) : ses vainqueurs oubliés, le reste gardé
  assert.strictEqual(j.oublier((e) => e.type === 'tournoi' && e.semaine === '2026-12-09'), 3);
  assert.deepStrictEqual(vus(), ['niveau']);
  assert.strictEqual(fichiers['/d/journal.json'].evenements.length, 1);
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

// Réputations de champ de bataille, max du rang compris (Neutre 3 000, Amical 6 000, Honoré 12 000)
const MAX_RANG = { NEUTRAL: 3000, FRIENDLY: 6000, HONORED: 12000, REVERED: 21000, EXALTED: 1000 };
const repChamp = (id, nom, rang, valeur) => ({ id, nom, groupe: "Forces de l'Alliance", standing: rang, rang, valeur, max: MAX_RANG[rang] });
const arathor = (rang, valeur) => repChamp('the-league-of-arathor', "La Ligue d'Arathor", rang, valeur);
const ailes = (rang, valeur) => repChamp('silverwing-sentinels', "Sentinelles d'Aile-argent", rang, valeur);
const carte = (cle, name, games, wins) => ({ cle, name, wins, losses: games - wins, games });
const alterac = carte(null, "Vallée d'Alterac", 3, 1);

test('réputation par partie : une mesure par lecture valable, d\'un rang à l\'autre ; base gardée, avancée ou repartie', () => {
  const t = (j, h = 12) => Date.parse(`2026-12-${String(j).padStart(2, '0')}T${String(h).padStart(2, '0')}:00:00Z`);
  const lu = (arathi, victoires, reps, goulet = 0) => ({ faction: 'ALLIANCE', reputations: reps,
    battlegrounds: [carte('arathi', "Bassin d'Arathi", arathi, victoires), carte('goulet', 'Goulet des Chanteguerres', goulet, 0), alterac] });

  // Première lecture : la base de chaque carte, sans mesure ; faction pas encore rencontrée : Neutre 0. Alterac ignoré.
  let s = suivreRep(null, lu(20, 9, [arathor('NEUTRAL', 2900)]), { maintenant: t(1) });
  assert.deepStrictEqual(s, {
    arathi: { base: { t: t(1), parties: 20, victoires: 9, rep: 44900, connue: true }, mesures: [] },
    goulet: { base: { t: t(1), parties: 0, victoires: 0, rep: 42000, connue: false }, mesures: [] },
    sombrelance: { base: { t: t(1), parties: 0, victoires: 0, rep: 42000, connue: false }, mesures: [] },
  });
  // 2 parties plus tard, Neutre 2 900 → Amical 100 : +200
  s = suivreRep(s, lu(22, 10, [arathor('FRIENDLY', 100)]), { maintenant: t(2) });
  assert.deepStrictEqual(s.arathi.mesures, [{ t: t(2), parties: 2, victoires: 1, rep: 200 }]);
  assert.deepStrictEqual(s.goulet.mesures, [], 'rien joué au Goulet');
  // Réputations pas lues cette fois (repli sur les anciennes) : rien ne change, sinon « 0 point pour 3 parties »
  assert.strictEqual(suivreRep(s, lu(25, 10, [arathor('FRIENDLY', 100)]), { frais: false, maintenant: t(3) }), s);
  assert.strictEqual(suivreRep(s, { ...lu(25, 10, []), reputations: null }, { maintenant: t(3) }), s);
  // Lecture suivante valable : les 3 parties comptent ensemble ; la faction du Goulet rencontrée en jouant
  s = suivreRep(s, lu(25, 11, [arathor('FRIENDLY', 400), ailes('NEUTRAL', 300)], 2), { maintenant: t(4) });
  assert.deepStrictEqual(s.arathi.mesures.at(-1), { t: t(4), parties: 3, victoires: 1, rep: 300 });
  assert.deepStrictEqual(s.goulet.mesures, [{ t: t(4), parties: 2, victoires: 0, rep: 300 }]);
  // Réputation montée sans partie (quête) : pas de mesure, la base avance
  s = suivreRep(s, lu(25, 11, [arathor('FRIENDLY', 650), ailes('NEUTRAL', 300)], 2), { maintenant: t(5) });
  assert.deepStrictEqual([s.arathi.mesures.length, s.arathi.base.rep], [2, 45650]);
  // Réputation en baisse : pas de mesure, la base repart de cette lecture
  s = suivreRep(s, lu(27, 12, [arathor('FRIENDLY', 500), ailes('NEUTRAL', 300)], 2), { maintenant: t(6) });
  assert.deepStrictEqual([s.arathi.mesures.length, s.arathi.base], [2, { t: t(6), parties: 27, victoires: 12, rep: 45500, connue: true }]);
  // Faction déjà connue absente de la fiche (lecture douteuse) : base et mesures gardées
  const sans = suivreRep(s, lu(30, 12, [ailes('NEUTRAL', 300)], 2), { maintenant: t(7) });
  assert.strictEqual(sans.arathi, s.arathi);
  // Côté Horde : la faction horde de la carte (Profanateurs), pas la Ligue d'Arathor
  const horde = suivreRep(null, { faction: 'HORDE', reputations: [arathor('HONORED', 10), { ...arathor('NEUTRAL', 1500), id: 'the-defilers' }],
    battlegrounds: [carte('arathi', "Bassin d'Arathi", 4, 2)] }, { maintenant: t(1) });
  assert.strictEqual(horde.arathi.base.rep, 43500);

  // 60 jours et 200 mesures par carte au plus
  let long = null;
  for (let i = 0; i <= 250; i++) long = suivreRep(long, lu(i, 0, [arathor('NEUTRAL', i)]), { maintenant: t(1) + i * 3600 * 1000 });
  assert.deepStrictEqual([long.arathi.mesures.length, long.arathi.mesures[0].t], [200, t(1) + 51 * 3600 * 1000]);
  const fin = t(1) + 250 * 3600 * 1000 + 61 * 86400 * 1000;
  long = suivreRep(long, lu(252, 0, [arathor('NEUTRAL', 252)]), { maintenant: fin });
  assert.deepStrictEqual(long.arathi.mesures, [{ t: fin, parties: 2, victoires: 0, rep: 2 }], 'plus de 60 jours après la dernière');
});

test('bilan des champs : fourchette du taux, réputation par partie en moyenne puis mesurée, parties qu\'il reste', () => {
  // Intervalle de Wilson à 95 %
  assert.deepStrictEqual(fourchette(11, 25).map((x) => +x.toFixed(2)), [0.27, 0.63]);
  assert.deepStrictEqual(fourchette(1, 5).map((x) => +x.toFixed(2)), [0.04, 0.62]);
  assert.deepStrictEqual(fourchette(0, 1).map((x) => +x.toFixed(2)), [0, 0.79]);
  assert.strictEqual(fourchette(5, 5)[1], 1);
  for (const [v, n] of [[0, 0], [3, 2], [-1, 4]]) assert.strictEqual(fourchette(v, n), null, `${v}/${n}`);

  // Ohm Let le 9 décembre, sans relevé encore : moyenne depuis Neutre 0, dès 3 parties
  const ohm = { faction: 'ALLIANCE', battlegrounds: [carte('arathi', "Bassin d'Arathi", 25, 11), carte('goulet', 'Goulet des Chanteguerres', 5, 1),
    carte('sombrelance', 'Îles des Sombrelances', 1, 0), { ...alterac, wins: 0, losses: 0, games: 0 }],
  reputations: [arathor('NEUTRAL', 2790), ailes('NEUTRAL', 255),
    repChamp('theramore-expeditionary-force', 'Troupe d’intervention de Theramore', 'NEUTRAL', 20)] };
  const b = bilanChamps(null, ohm);
  const [arathi, goulet, sombrelance, vallee] = b.cartes;
  assert.deepStrictEqual({ ...arathi, fourchette: arathi.fourchette.map((x) => +x.toFixed(2)) }, { cle: 'arathi', name: "Bassin d'Arathi",
    parties: 25, victoires: 11, fourchette: [0.27, 0.63], fiable: true,
    rep: { parPartie: 111.6, sur: 25, mode: 'moyenne', prochain: { nom: 'Amical', points: 210, parties: 2 } } });
  assert.deepStrictEqual([goulet.fiable, goulet.rep], [false, { parPartie: 51, sur: 5, mode: 'moyenne', prochain: { nom: 'Amical', points: 2745, parties: 54 } }]);
  assert.deepStrictEqual([sombrelance.fiable, sombrelance.rep], [false, null], 'une seule partie : pas d\'estimation');
  assert.deepStrictEqual([vallee.cle, vallee.fourchette, vallee.rep], [null, null, null]);
  assert.deepStrictEqual({ ...b.total, fourchette: null }, { parties: 31, victoires: 12, fourchette: null, fiable: true });

  // Relevés : dès 5 parties mesurées, leur moyenne remplace celle depuis Neutre 0
  const mesures = (...l) => ({ arathi: { base: {}, mesures: l.map(([parties, rep]) => ({ t: 0, parties, victoires: 0, rep })) } });
  assert.strictEqual(bilanChamps(mesures([2, 300], [2, 260]), ohm).cartes[0].rep.mode, 'moyenne', '4 parties mesurées');
  assert.deepStrictEqual(bilanChamps(mesures([2, 300], [3, 330]), ohm).cartes[0].rep,
    { parPartie: 126, sur: 5, mode: 'releves', prochain: { nom: 'Amical', points: 210, parties: 2 } });

  // Exalté, ou pas de gain depuis Neutre 0 : pas d'estimation ; pas de champs lus : pas de bilan
  const autre = (rep) => bilanChamps(null, { ...ohm, reputations: [rep] }).cartes[0].rep;
  assert.strictEqual(autre(arathor('EXALTED', 999)), null);
  assert.strictEqual(autre(arathor('NEUTRAL', 0)), null);
  // Honoré 6 000 : 15 000 points depuis Neutre 0 en 25 parties, 600 par partie
  assert.deepStrictEqual(autre(arathor('HONORED', 6000)).prochain, { nom: 'Révéré', points: 6000, parties: 10 });
  assert.strictEqual(bilanChamps(null, { ...ohm, battlegrounds: null }), null);
});
