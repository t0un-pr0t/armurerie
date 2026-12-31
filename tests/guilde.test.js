// Liste donnée par la page d'une guilde (guilde.js) : lecture de la page, une fois par jour, pannes, départs, ajouts et retraits
// à la main ; puis le vrai serveur avec une fausse page. Membres inventés, à la mise en page d'Armory WoW Forever.
const test = require('node:test');
const assert = require('node:assert');
const { lireMembres, creerGuilde } = require('../guilde.js');
const { A_PART } = require('../a-part.js');
const { demarrer } = require('./serveur.js');
const brute = require('./fixtures/ohm-let.json');

const HEURE = 3600 * 1000;
const ligne = ([nom, niveau, race, classe, slug, rang]) => `<a class="member" role="row" href="/fr/c/forever/eu/normal/${nom.replace(' ', '-')}">
  <span class="c-name" role="cell" style="color:#FF7D0A">
    <img src="https://render.worldofwarcraft.com/eu/icons/56/classicon_${slug}.jpg" alt="" width="22" height="22" loading="lazy">${nom}</span>
  <span class="c-ach" role="cell"></span><span class="c-level" role="cell">${niveau}</span><span class="c-race" role="cell">${race}</span>
  <span class="c-class" role="cell">${classe}</span><span class="c-rank" role="cell">${rang}</span><span class="c-gs" role="cell">—</span></a>`;
const pageDe = (membres, annonces = membres.length) => `<dl class="hero-stats"><div><dt>Membres</dt><dd>${annonces}</dd></div><div><dt>Niveau 60</dt><dd>1</dd></div></dl>
  <div id="rows" role="rowgroup">${membres.map(ligne).join('')}</div>`;
const ALDRA = ['Aldra Testeuse', 60, 'Elfe de la nuit', 'Druide', 'druid', 'Maître de guilde'];
const TETA = ['Têta Dessai', 20, 'Nain', 'Chaman', 'shaman', 'Rang 1'];
const ORSON = ['Orson Vraiment', 8, 'Humain', 'Mage', 'mage', 'Rang 5'];
const VIEUX = ['Vieux Routier', 50, 'Nain', 'Guerrier', 'warrior', 'Rang 5'];
const JEUNE = ['Jeune Pousse', 40, 'Gnome', 'Mage', 'mage', 'Rang 6'];
const OHM_LET = ['Ohm Let', 35, 'Elfe de la nuit', 'Druide', 'druid', 'Rang 5']; // sur le site aussi, où sa fiche dit 36
const cleDe = (c) => `${c.region}/${c.name}-${c.surname}`.toLowerCase();
const noms = (l) => l.map((c) => `${c.name} ${c.surname}`);

test('page : les membres dans l’ordre, avec niveau, race, classe et rang', () => {
  const { membres, annonces } = lireMembres(pageDe([ALDRA, TETA, ORSON]));
  assert.equal(annonces, 3);
  assert.deepEqual(membres[0], { region: 'eu', name: 'Aldra', surname: 'Testeuse', guilde: { rang: 'Maître de guilde', niveau: 60, race: 'Elfe de la nuit', classe: 'Druide', classSlug: 'druid' } });
  assert.deepEqual(noms(membres), ['Aldra Testeuse', 'Têta Dessai', 'Orson Vraiment']);
});

test('page : noms encodés ou décomposés lus, lignes douteuses et doublons ignorés', () => {
  const l = (nom) => [nom, 10, 'Nain', 'Prêtre', 'priest', 'Rang 1'];
  const { membres, annonces } = lireMembres(pageDe([l('T&ecirc;ta Un'), l('H&#233;lo D&#x27;Arc'), l('He\u0301lo Deux'), l('Trop De Mots'), l('Seul'), l('<b>Gras</b> Trois'), l('Ab1 Cd2'), l('gras trois'), l('" onclick="x')], 1234));
  // Une entité inconnue laisse un signe interdit dans le nom : la ligne est ignorée plutôt que devinée
  assert.deepEqual(noms(membres), ["Hélo D'Arc", 'Hélo Deux', 'gras trois']);
  assert.equal(annonces, 1234);
  assert.deepEqual(lireMembres('<html>Attention Required!</html>'), { membres: [], annonces: null });
});

// Une guilde avec une fausse horloge et de fausses réponses ; `fichiers` survit à un redémarrage
function guilde(fichiers = {}) {
  const g = { t: Date.parse('2026-12-30T10:00:00Z'), reponse: null, demandes: [] };
  g.neuve = () => creerGuilde({ adresse: A_PART['in-memoria'].guilde, fichier: 'g.json', cleDe, maintenant: () => g.t,
    readJson: (f, x) => (fichiers[f] ? JSON.parse(fichiers[f]) : x), writeJson: (f, x) => { fichiers[f] = JSON.stringify(x); },
    recuperer: async (u, o) => { g.demandes.push([u, o.headers]); if (g.reponse instanceof Error) throw g.reponse; return g.reponse; } });
  return g;
}

test('rythme : une page par jour, même après un redémarrage ; trois heures après une panne', async (t) => {
  t.mock.method(console, 'error', () => {});
  const g = guilde(), s = g.neuve();
  assert.equal(s.aLire(), true);
  assert.equal(s.vue().etat, 'attente');
  g.reponse = new Response(pageDe([ALDRA, TETA]));
  assert.deepEqual(noms((await s.lire()).membres), ['Aldra Testeuse', 'Têta Dessai']);
  assert.deepEqual(s.vue(), { etat: 'ok', lu: '2026-12-30T10:00:00.000Z', erreur: null });
  g.t += 24 * HEURE - 1;
  assert.deepEqual([s.aLire(), g.neuve().aLire()], [false, false]);
  g.t += 1;
  assert.deepEqual([s.aLire(), g.neuve().aLire()], [true, true]);

  for (const [reponse, message] of [[new Response('Attention Required!', { status: 403 }), /HTTP 403/], [new Error('réseau coupé'), /réseau coupé/], [new Response('<html></html>'), /aucun membre trouvé/]]) {
    g.reponse = reponse;
    assert.equal(await s.lire(), null);
    assert.equal(s.vue().etat, 'panne');
    assert.match(s.vue().erreur, message);
    assert.equal(s.vue().lu, '2026-12-30T10:00:00.000Z'); // la dernière lecture réussie
  }
  g.t += 3 * HEURE - 1;
  assert.equal(s.aLire(), false);
  g.t += 1;
  assert.equal(s.aLire(), true);
  g.reponse = new Response(pageDe([ALDRA]));
  await s.lire();
  assert.equal(s.vue().etat, 'ok');
  // À la main : pas plus d'une fois toutes les dix minutes
  assert.equal(s.aLire({ aLaMain: true }), false);
  g.t += 10 * 60 * 1000;
  assert.deepEqual([s.aLire({ aLaMain: true }), s.aLire()], [true, false]);
});

test('politesse : la page, jamais /api/ que son robots.txt ferme, et un client qui dit ce qu’il est', async () => {
  const g = guilde();
  g.reponse = new Response(pageDe([ALDRA]));
  await g.neuve().lire();
  const [[adresse, entetes]] = g.demandes;
  assert.equal(g.demandes.length, 1);
  assert.match(adresse, /^https:\/\/armorywowforever\.com\/fr\/g\/forever\/eu\/normal\/in-mem%C3%B8ria$/);
  assert.match(entetes['User-Agent'], /^lecteur-de-guilde\/1\.0/);
  assert.doesNotMatch(JSON.stringify(entetes), /@|Mozilla|lefournil/i);
});

test('liste : arrivées, départs, ajouts et retraits à la main', () => {
  const s = guilde().neuve(), lue = (m, n) => { const r = lireMembres(pageDe(m, n)); return { membres: r.membres, complete: r.membres.length >= r.annonces }; };
  const libre = { region: 'eu', name: 'Ami', surname: 'Dehors' };
  let l = s.fusionner([libre], lue([ALDRA, TETA]));
  assert.deepEqual(noms(l), ['Aldra Testeuse', 'Têta Dessai', 'Ami Dehors']); // ajouté avant la guilde : gardé
  assert.equal(l[2].manuel, true);
  l = s.fusionner(l, lue([ALDRA, ORSON]));
  assert.deepEqual(noms(l), ['Aldra Testeuse', 'Orson Vraiment', 'Ami Dehors']); // Têta est parti de la guilde
  // Page incomplète : les nouveaux entrent, personne ne part
  l = s.fusionner(l, lue([TETA], 91));
  assert.deepEqual(noms(l), ['Têta Dessai', 'Aldra Testeuse', 'Orson Vraiment', 'Ami Dehors']);
  assert.equal(l[1].guilde.rang, 'Maître de guilde');
  // Retiré à la main : il ne revient pas. Rajouté à la main : il reste, même hors de la guilde
  s.exclure('eu/orson-vraiment');
  assert.deepEqual(noms(s.fusionner(l, lue([ALDRA, ORSON]))), ['Aldra Testeuse', 'Ami Dehors']);
  s.inclure('eu/orson-vraiment');
  l = s.fusionner([{ region: 'eu', name: 'Orson', surname: 'Vraiment', manuel: true }], lue([ALDRA, ORSON]));
  assert.deepEqual([noms(l), l[1].manuel, l[1].guilde.rang], [['Aldra Testeuse', 'Orson Vraiment'], true, 'Rang 5']);
  l = s.fusionner(l, lue([ALDRA]));
  assert.deepEqual(l[1], { region: 'eu', name: 'Orson', surname: 'Vraiment', manuel: true });
});

test('serveur : In Memoria se remplit depuis la page, sans rien changer au site', async (t) => {
  const OHM = { region: 'eu', name: 'Ohm', surname: 'Let' }, il = (h) => new Date(Date.now() - h * HEURE).toISOString();
  const RECENT = il(1), HIER = il(30); // dates des fiches : déconnexions
  const fiche60 = (name, surname, level) => ({ ...brute, name, surname, level, lastUpdatedTimestamp: { epoch: Date.parse(RECENT), iso8601: RECENT } });
  const connu = ([nom, level]) => { const [name, surname] = nom.split(' '); return { status: 'ok', fetchedAt: il(2), profile: { name, surname, level, armoryUpdatedAt: HIER } }; };
  const membre = ([nom, , , , , rang]) => { const [name, surname] = nom.split(' '); return { region: 'eu', name, surname, guilde: { rang } }; };
  const { demander, lire, existe } = await demarrer(t, {
    page: pageDe([ALDRA, OHM_LET, TETA, ORSON, VIEUX, JEUNE]),
    fiches: { 'ohm-let': brute, 'aldra-testeuse': fiche60('Aldra', 'Testeuse', 60), 'vieux-routier': fiche60('Vieux', 'Routier', 50), 'jeune-pousse': fiche60('Jeune', 'Pousse', 40) },
    donnees: {
      'characters.json': [OHM],
      // Hier : un membre parti depuis, un personnage ajouté à la main, un membre retiré à la main
      'characters-in-memoria.json': [membre(OHM_LET), membre(VIEUX), membre(JEUNE), { region: 'eu', name: 'Parti', surname: 'Ailleurs', guilde: { rang: 'Rang 3' } }, { region: 'eu', name: 'Ami', surname: 'Dehors', manuel: true }],
      'guilde-in-memoria.json': { lu: il(25), essai: il(25), exclus: ['eu/orson-vraiment'] },
      'cache.json': {
        'eu/parti-ailleurs': { status: 'ok', fetchedAt: il(25), profile: {} }, 'eu/têta-dessai': { status: 'notfound', error: 'introuvable', attemptedAt: il(2) },
        'eu/aldra-testeuse': { status: 'ok', fetchedAt: il(25), profile: { name: 'Aldra', surname: 'Testeuse', level: 59 } }, // aujourd'hui 60
        'eu/vieux-routier': connu(VIEUX), 'eu/jeune-pousse': connu(JEUNE), 'eu/ami-dehors': { status: 'error', error: 'Blizzard : HTTP 503', attemptedAt: il(2) },
      },
    },
  });
  const vue = async (chemin) => (await demander('GET', chemin)).json;
  let v;
  for (let i = 0; i < 100; i++) { // la page de la guilde, puis les fiches
    v = await vue('/in-memoria/api/characters');
    if (v.characters.at(-1)?.status === 'notfound' && v.characters.every((c) => c.status !== 'pending' && !c.refreshing)) break; // le dernier lu
    await new Promise((r) => setTimeout(r, 100));
  }
  assert.deepEqual(noms(v.characters), ['Aldra Testeuse', 'Ohm Let', 'Têta Dessai', 'Vieux Routier', 'Jeune Pousse', 'Ami Dehors']);
  assert.deepEqual([v.sources.guilde.etat, v.refreshMinutes, v.guilde.adresse], ['ok', 1440, A_PART['in-memoria'].guilde]);

  // Liste légère : la carte pliée, sans conseils d'équipement ; un membre que Blizzard ne connaît pas garde ce que dit la page
  const [aldra, ohm, teta] = v.characters;
  assert.deepEqual([aldra.legere, aldra.rang, aldra.profile.level, aldra.profile.classSlug], [true, 'Maître de guilde', 60, 'druid']);
  for (const k of ['ameliorations', 'jcj', 'guilde']) assert.equal(k in aldra, false, k);
  assert.equal('gear' in aldra.profile, false);
  assert.deepEqual(teta.profile, { level: 20, race: 'Nain', class: 'Chaman', classSlug: 'shaman' });
  const fiche = await vue('/in-memoria/api/characters/eu/ohm-let');
  assert.ok(fiche.profile.gear.length > 5 && fiche.ameliorations);
  assert.equal(ohm.fetchedAt, fiche.fetchedAt);

  // Le site : sa liste et ses fiches entières, comme avant ; ni guilde ni membres
  const site = await vue('/api/characters');
  assert.deepEqual([noms(site.characters), 'guilde' in site, 'guilde' in site.sources, site.refreshMinutes], [['Ohm Let'], false, false, 15]);
  assert.ok(site.characters[0].profile.gear.length > 5);
  assert.deepEqual(lire('characters.json'), [OHM]);

  // Une page lue, une seule ; pas de nouvelle demande pour qui a été lu depuis moins d'un jour, sauf au-dessus du niveau 40 et
  // après un échec, relus au bout d'une heure ; fiche du parti oubliée
  const adresses = lire('adresses.txt').split('\n'), demande = (slug) => adresses.some((x) => x.toLowerCase().includes(`/${encodeURIComponent(slug).toLowerCase()}`));
  assert.equal(adresses.filter((x) => x.includes('armorywowforever.com')).length, 1);
  assert.deepEqual(['aldra-testeuse', 'têta-dessai', 'vieux-routier', 'jeune-pousse', 'ami-dehors'].filter(demande), ['aldra-testeuse', 'vieux-routier', 'ami-dehors']);
  assert.deepEqual(Object.keys(lire('cache.json')).sort(), ['eu/aldra-testeuse', 'eu/ami-dehors', 'eu/jeune-pousse', 'eu/ohm-let', 'eu/têta-dessai', 'eu/vieux-routier']);

  // Présences : au-dessus du niveau 40 seulement (40 pile n'en est pas), dates déjà en cache comprises
  const p = await vue('/in-memoria/api/creneaux');
  assert.deepEqual(p.personnages.map((x) => [x.nom, x.classe]), [['Aldra Testeuse', 'druid'], ['Vieux Routier', 'druid']]);
  assert.deepEqual([p.releves, p.meilleur.persos], [3, ['eu/aldra-testeuse', 'eu/vieux-routier']]);
  assert.deepEqual(lire('creneaux-in-memoria.json').persos, { 'eu/vieux-routier': [HIER, RECENT], 'eu/aldra-testeuse': [RECENT] });

  // « Tout réactualiser », ouvert à tous : ce qui a été lu depuis moins de dix minutes ne l'est pas de nouveau
  assert.equal((await demander('POST', '/in-memoria/api/refresh')).code, 202);
  for (let i = 0; i < 50 && (await vue('/in-memoria/api/characters')).characters.some((c) => c.refreshing); i++) await new Promise((r) => setTimeout(r, 50));
  const ensuite = lire('adresses.txt').split('\n').slice(adresses.length - 1).map((x) => decodeURIComponent(x.split(' ')[0]));
  assert.ok(ensuite.some((x) => x.endsWith('/jeune-pousse')) && ensuite.some((x) => x.endsWith('/têta-dessai'))); // lues il y a 2 h
  assert.deepEqual(ensuite.filter((x) => /armorywowforever|aldra|vieux|ohm-let|ami-dehors/.test(x)), []);

  // Retirer un membre l'écarte des prochaines lectures, l'ajouter à la main l'y remet
  assert.equal((await demander('DELETE', '/in-memoria/api/characters/eu/têta-dessai')).code, 200);
  assert.deepEqual(lire('guilde-in-memoria.json').exclus, ['eu/orson-vraiment', 'eu/têta-dessai']);
  assert.equal((await demander('POST', '/in-memoria/api/characters', { corps: { full: 'Têta Dessai' } })).code, 201);
  assert.deepEqual(lire('guilde-in-memoria.json').exclus, ['eu/orson-vraiment']);
  assert.equal(lire('characters-in-memoria.json').at(-1).manuel, true);

  // Son journal est à part ; celui du site et ses créneaux de jeu ne parlent que des personnages du site
  assert.deepEqual((await vue('/in-memoria/api/journal')).evenements.map((e) => [e.perso, e.type, e.de, e.a]), [['Aldra Testeuse', 'niveau', 59, 60]]);
  assert.equal(existe('journal.json') && lire('journal.json').evenements.some((e) => e.cle === 'eu/aldra-testeuse'), false);
  assert.deepEqual(Object.keys(lire('creneaux.json').persos), ['eu/ohm-let']);
  assert.deepEqual((await vue('/api/creneaux')).personnages.map((x) => x.cle), ['eu/ohm-let']);
});
