// Armureries à part (In Memoria) : adresses, pages à leur nom ; puis le vrai serveur, réseau coupé, pour vérifier
// que rien ne passe du site à l'armurerie à part, ni l'inverse. La liste donnée par la guilde : guilde.test.js.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { PAGES, situer, habiller } = require('../a-part.js');
const { demarrer } = require('./serveur.js');

const RACINE = path.join(__dirname, '..');
const SITE = 'armurerie.exemple.fr', DOMAINE = 'in-memoria.exemple.fr';
const page = (f) => fs.readFileSync(path.join(RACINE, f), 'utf8');

test('adresses : /in-memoria et ses pages, le reste du site inchangé', () => {
  for (const x of ['/', '/labase', '/api/characters', '/simulateur/', '/toun4me', '/in-memoriam', '/IN-MEMORIA', '/x/in-memoria', '/style.css']) assert.equal(situer(SITE, x), null, x);
  for (const h of ['pas-in-memoria.exemple.fr', 'www.in-memoria.fr', 'toString', '', undefined]) assert.equal(situer(h, '/'), null, String(h));
  assert.deepEqual(['', '/', '/jce', '/donjon', '/raid/', '/comparateur', '/classements/', '/hotel-des-ventes'].map((x) => situer(SITE, `/in-memoria${x}`).page.menu),
    ['Personnages', 'Personnages', 'JcE', 'Partir en donjon', 'Partir en raid', "Comparateur d'objets", 'Classements', 'Hôtel des ventes']);
  const api = situer(SITE, '/in-memoria/api/hv/7080');
  assert.deepEqual([api.nom, api.racine, api.chemin, api.api], ['in-memoria', '/in-memoria', '/api/hv/7080', true]);
});

test('adresses : sur son domaine, seulement elle', () => {
  for (const h of [DOMAINE, 'In-Memoria.exemple.fr:3000', 'in-memoria.localhost']) {
    const l = situer(h, '/');
    assert.deepEqual([l.nom, l.racine, l.page.menu], ['in-memoria', '', 'Personnages'], h);
  }
  assert.ok(situer(DOMAINE, '/api/characters').api);
  for (const x of ['/style.css', '/simulateur/js/arene.js', '/polices/cinzel-700.woff2', '/lieux/mortemines.webp']) assert.ok(situer(DOMAINE, x).statique, x);
});

test('adresses : ni tournoi, ni pages du site', () => {
  for (const x of ['/api/creneaux', '/api/groupe', '/api/groupe/mortemines', '/api/craft']) assert.ok(situer(DOMAINE, x).api, x);
  for (const x of ['/api/tournois', '/api/tournois/synchro', '/api/creneauxx', '/api/charactersx', '/api/groupes', '/api/x.json', '/partir.html', '/labase', '/toun4me', '/simulateur/', '/simulateur/bis.html', '/index.html', '/in-memoria']) {
    for (const l of [situer(DOMAINE, x), situer(SITE, `/in-memoria${x}`)]) assert.ok(l && !l.page && !l.api && !l.statique, x);
  }
});

test('pages : à son nom, menu de sept pages, rien du site', () => {
  const suite = ['/jce', '/donjon', '/raid', '/comparateur', '/classements', '/hotel-des-ventes'];
  for (const [racine, attendues] of [['/in-memoria', ['/in-memoria', ...suite.map((x) => `/in-memoria${x}`)]], ['', ['/', ...suite]]]) {
    PAGES.forEach((p, i) => {
      const html = habiller(page(p.fichier), { nom: 'in-memoria', racine, page: p });
      const d = JSON.parse(/data-a-part="([^"]*)"/.exec(html)[1].replaceAll('&quot;', '"').replaceAll('&amp;', '&'));
      assert.deepEqual([d.nom, d.titre, d.racine, d.ici, d.presences], ['in-memoria', 'In Memøria', racine, attendues[i], 40]);
      assert.deepEqual(d.pages, PAGES.map((x, j) => [x.menu, attendues[j]]));
      assert.match(html, new RegExp(`<title>${p.menu} · In Memøria</title>`));
      assert.doesNotMatch(html, /Armurerie Forever|<!-- (site|à part)|choix-instance/, p.menu);
      // « J'ai besoin d'un craft », présences et bateaux sur la page des personnages, hôtel des ventes sur la sienne
      const blocs = ['id="ouvrir-craft"', 'id="craft"', '/craft.js', 'id="creneaux"', '/creneaux.js', '/traversees.js', 'id="hv"'].filter((x) => html.includes(x));
      assert.deepEqual(blocs, { Personnages: ['id="ouvrir-craft"', 'id="craft"', '/craft.js', 'id="creneaux"', '/creneaux.js', '/traversees.js'], 'Hôtel des ventes': ['id="hv"'] }[p.menu] || [], p.menu);
      // Scripts et styles : adresses absolues, valables quelle que soit l'adresse de la page, et fichiers présents
      const fichiers = [...html.matchAll(/<(?:script src|link rel="stylesheet" href)="([^"]+)"/g)].map((m) => m[1]);
      assert.ok(fichiers.length >= 3);
      for (const f of fichiers) assert.ok(f.startsWith('/') && fs.existsSync(path.join(RACINE, 'public', f)) && situer(DOMAINE, f).statique, `${p.menu} : ${f}`);
    });
  }
  // Sans JcJ ni personnages du site dans l'onglet JcE, avec ceux de la guilde ; la page BiS du site, l'inverse
  const bis = page('public/simulateur/bis.html'), jce = habiller(bis, { nom: 'in-memoria', racine: '', page: PAGES.find((p) => p.adresse === '/jce') });
  const sans = (html) => html.replace(/<!--[\s\S]*?-->/g, ''), ongletsDe = (html) => [...sans(html).matchAll(/data-v="(\w+)" id="onglet-/g)].map((m) => m[1]);
  assert.deepEqual([ongletsDe(jce), ongletsDe(bis)], [['jce', 'raid', 'onyxia'], ['jcj', 'raid', 'jce', 'onyxia']]);
  assert.deepEqual([jce, sans(bis)].map((html) => ['id="guilde"', 'id="perso"', 'bis-guilde.js', 'id="persos"', 'Best '].filter((x) => html.includes(x))), [['id="guilde"', 'id="perso"', 'bis-guilde.js'], ['id="persos"', 'Best ']]);
  for (const html of [jce, sans(bis)]) for (const b of ['div', 'section', 'aside', 'p', 'button']) assert.equal(html.split(`<${b}`).length - (b === 'p' ? html.split('<pre').length - 1 : 0), html.split(`</${b}>`).length, b);
  // La page d'accueil du site garde ses blocs, sans ceux d'une armurerie à part
  const accueil = sans(page('public/index.html'));
  for (const x of ['id="choix-instance"', 'id="hv"', 'id="creneaux"', '/traversees.js', '/hv.js', '/creneaux.js']) assert.ok(accueil.includes(x), x);
  assert.doesNotMatch(accueil, /craft/);
});

// ---------- le vrai serveur ----------

const OHM = { region: 'eu', name: 'Ohm', surname: 'Let' }, CLE = 'eu/ohm-let';

test('serveur : deux armureries étanches', async (t) => {
  const { demander, lire, existe } = await demarrer(t, { donnees: { 'characters.json': [OHM] } });
  const noms = async (chemin, o) => (await demander('GET', chemin, o)).json.characters.map((c) => c.key);

  await t.test('elle démarre vide, et le site ne la connaît pas', async () => {
    assert.deepEqual(await noms('/in-memoria/api/characters'), []);
    const site = (await demander('GET', '/api/characters')).json;
    assert.deepEqual([site.instance, site.instances], ['labase', ['labase', 'reroll', 'jcjh2', 'jcjally']]);
    assert.deepEqual((await demander('GET', '/in-memoria/api/characters')).json.instances, []);
    // Par l'API du site, elle n'existe pas
    for (const [m, x] of [['GET', '/api/characters'], ['POST', '/api/characters'], ['DELETE', '/api/hv/7080'], ['POST', '/api/refresh']]) {
      assert.equal((await demander(m, `${x}?instance=in-memoria`, m === 'POST' ? { corps: OHM } : {})).code, 404, `${m} ${x}`);
    }
    assert.equal((await demander('GET', '/api/characters', { Cookie: 'instance=in-memoria' })).json.instance, 'labase');
  });

  await t.test('sa visite ne change pas l’instance retenue par le site', async () => {
    assert.equal((await demander('GET', '/in-memoria')).entetes['set-cookie'], undefined);
    assert.equal((await demander('GET', '/', { Cookie: 'instance=in-memoria' })).entetes.location, '/labase');
    // L'instance du site, dans le cookie ou l'adresse, n'y change rien non plus
    assert.deepEqual(await noms('/in-memoria/api/characters?instance=labase', { Cookie: 'instance=labase' }), []);
  });

  await t.test('ajouter, sans mot de passe, ne touche qu’à sa liste', async () => {
    assert.equal(existe('characters-in-memoria.json'), false);
    const ajout = await demander('POST', '/in-memoria/api/characters', { corps: { full: 'Autre Perso' } });
    assert.deepEqual([ajout.code, ajout.entetes['www-authenticate']], [201, undefined]);
    assert.equal((await demander('POST', '/api/characters', { corps: OHM, Host: DOMAINE })).code, 201);
    assert.deepEqual(lire('characters-in-memoria.json').map((c) => c.surname), ['Perso', 'Let']);
    assert.deepEqual(lire('characters.json'), [OHM]);
    assert.deepEqual(await noms('/api/characters'), [CLE]);
    assert.deepEqual(await noms('/api/characters', { Host: DOMAINE }), ['eu/autre-perso', CLE]);
  });

  await t.test('un personnage des deux listes : spécialisation, rang de réputation et retrait à part', async () => {
    // La liste d'une armurerie à part est légère : ces saisies sont dans la fiche entière
    const saisies = async (racine) => { const c = (await demander('GET', `${racine}/api/characters/${CLE}`)).json; return [c.specialites, c.rangsNotes]; };
    const noter = async (racine, quoi, corps) => (await demander('PUT', `${racine}/api/characters/${CLE}/${quoi}`, { corps })).code;
    assert.equal(await noter('/in-memoria', 'specialite', { metier: 'Leatherworking', specialite: 'tribal' }), 200);
    assert.equal(await noter('/in-memoria', 'reputation', { faction: 'argent', rang: 'HONORED' }), 200);
    assert.deepEqual([await saisies('/in-memoria'), await saisies('')], [[{ Leatherworking: 'tribal' }, { argent: 'HONORED' }], [{}, {}]]);
    assert.equal(await noter('', 'reputation', { faction: 'commerce', rang: 'FRIENDLY' }), 200);
    for (const corps of [{ faction: 'inconnue', rang: 'HONORED' }, { faction: 'argent', rang: 'HATED' }, { rang: 'HONORED' }]) assert.equal(await noter('', 'reputation', corps), 400);
    assert.equal(await noter('/in-memoria', 'reputation', { faction: 'argent', rang: null }), 200); // effacé
    assert.deepEqual(lire('reputations.json'), { [CLE]: { commerce: 'FRIENDLY' } });
    assert.equal((await demander('DELETE', `/in-memoria/api/characters/${CLE}`)).code, 200);
    assert.deepEqual([await noms('/in-memoria/api/characters'), await noms('/api/characters')], [['eu/autre-perso'], [CLE]]);
  });

  await t.test('hôtel des ventes : ses objets à elle', async () => {
    const objets = async (chemin) => (await demander('GET', chemin)).json.objets.map((o) => o.id);
    assert.equal((await demander('DELETE', '/in-memoria/api/hv/7080')).code, 200);
    assert.deepEqual([await objets('/in-memoria/api/hv'), await objets('/api/hv')], [[], [7080]]);
  });

  await t.test('sur son domaine, le reste du site n’existe pas', async () => {
    for (const x of ['/labase', '/toun4me', '/simulateur/', '/simulateur/bis.html', '/api/tournois']) assert.equal((await demander('GET', x, { Host: DOMAINE })).code, 404, x);
    for (const x of ['/', '/jce', '/donjon', '/raid', '/comparateur', '/classements', '/hotel-des-ventes', '/theme.css', '/simulateur/js/arene.js', '/lieux/onyxia-mini.webp']) assert.equal((await demander('GET', x, { Host: DOMAINE })).code, 200, x);
  });
});

test('serveur : « J’ai besoin d’un craft », chez elle seulement', async (t) => {
  const SEUL = { region: 'eu', name: 'Autre', surname: 'Perso' }, lu = new Date().toISOString();
  const fiche = (c, skill) => ({ status: 'ok', fetchedAt: lu, attemptedAt: lu, profile: { ...c, level: 60, classSlug: 'druid', armoryUpdatedAt: lu, professions: [{ name: 'Leatherworking', skill, max: 300 }] } });
  const { demander } = await demarrer(t, { donnees: { 'characters.json': [SEUL], 'characters-in-memoria.json': [OHM], 'cache.json': { [CLE]: fiche(OHM, 260), 'eu/autre-perso': fiche(SEUL, 300) } } });
  const loup = '/api/craft?quoi=https://www.wowhead.com/forever/fr/item=8345/casque-tete-de-loup';
  const qui = async (chemin, o) => { const { code, json } = await demander('GET', chemin, o); assert.equal(code, 200); return [json.artisans.prets.map((a) => a.cle), json.artisans.aVoir.map((a) => a.cle)]; };

  // Ses membres seulement ; la spécialisation, à demander tant qu'elle n'est pas notée sur la fiche
  assert.deepEqual(await qui(`/in-memoria${loup}`), [[], [CLE]]);
  const noter = async (specialite) => assert.equal((await demander('PUT', `/in-memoria/api/characters/${CLE}/specialite`, { corps: { metier: 'Leatherworking', specialite } })).code, 200);
  await noter('tribal');
  assert.deepEqual(await qui(`/in-memoria${loup}`), [[CLE], []]);
  assert.deepEqual(await qui('/api/craft?metier=Leatherworking&niveau=250&specialite=tribal', { Host: DOMAINE }), [[CLE], []]);
  await noter('ecailles');
  assert.deepEqual(await qui(`/in-memoria${loup}`), [[], []]);

  for (const [x, code] of [['quoi=zzz', 404], ['quoi=', 400], ['metier=Couture', 400], ['', 400]]) {
    const r = await demander('GET', `/in-memoria/api/craft?${x}`);
    assert.deepEqual([r.code, typeof r.json.error], [code, 'string'], x);
  }
  for (const x of [loup, `${loup}&instance=in-memoria`]) assert.equal((await demander('GET', x)).code, 404, x); // le site ne la connaît pas
});
