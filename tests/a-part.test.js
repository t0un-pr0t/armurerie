// Armureries à part (In Memoria) : adresses, pages à leur nom, mot de passe ; puis le vrai serveur, réseau coupé, pour vérifier
// que rien ne passe du site à l'armurerie à part, ni l'inverse.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const net = require('net');
const http = require('http');
const path = require('path');
const { spawn } = require('child_process');
const { A_PART, PAGES, situer, habiller, refus } = require('../a-part.js');

const RACINE = path.join(__dirname, '..');
const SITE = 'armurerie.exemple.fr', DOMAINE = 'in-memoria.exemple.fr';
const base64 = (s) => `Basic ${Buffer.from(s).toString('base64')}`;
const page = (f) => fs.readFileSync(path.join(RACINE, f), 'utf8');

test('adresses : /in-memoria et ses pages, le reste du site inchangé', () => {
  for (const x of ['/', '/labase', '/api/characters', '/simulateur/', '/toun4me', '/in-memoriam', '/IN-MEMORIA', '/x/in-memoria', '/style.css']) assert.equal(situer(SITE, x), null, x);
  for (const h of ['pas-in-memoria.exemple.fr', 'www.in-memoria.fr', 'toString', '', undefined]) assert.equal(situer(h, '/'), null, String(h));
  assert.deepEqual(['', '/', '/comparateur', '/classements/', '/hotel-des-ventes'].map((x) => situer(SITE, `/in-memoria${x}`).page.menu),
    ['Personnages', 'Personnages', "Comparateur d'objets", 'Classements', 'Hôtel des ventes']);
  const api = situer(SITE, '/in-memoria/api/hv/7080');
  assert.deepEqual([api.nom, api.racine, api.chemin, api.api], ['in-memoria', '/in-memoria', '/api/hv/7080', true]);
});

test('adresses : sur son domaine, seulement elle', () => {
  for (const h of [DOMAINE, 'In-Memoria.exemple.fr:3000', 'in-memoria.localhost']) {
    const l = situer(h, '/');
    assert.deepEqual([l.nom, l.racine, l.page.menu], ['in-memoria', '', 'Personnages'], h);
  }
  assert.ok(situer(DOMAINE, '/api/characters').api);
  for (const x of ['/style.css', '/simulateur/js/arene.js', '/polices/cinzel-700.woff2']) assert.ok(situer(DOMAINE, x).statique, x);
});

test('adresses : ni tournoi, ni créneaux, ni pages du site', () => {
  for (const x of ['/api/tournois', '/api/tournois/synchro', '/api/creneaux', '/api/charactersx', '/api/x.json', '/labase', '/toun4me', '/simulateur/', '/simulateur/bis.html', '/index.html', '/in-memoria']) {
    for (const l of [situer(DOMAINE, x), situer(SITE, `/in-memoria${x}`)]) assert.ok(l && !l.page && !l.api && !l.statique, x);
  }
});

test('pages : à son nom, menu de quatre pages, rien du site', () => {
  for (const [racine, attendues] of [['/in-memoria', ['/in-memoria', '/in-memoria/comparateur', '/in-memoria/classements', '/in-memoria/hotel-des-ventes']], ['', ['/', '/comparateur', '/classements', '/hotel-des-ventes']]]) {
    PAGES.forEach((p, i) => {
      const html = habiller(page(p.fichier), { nom: 'in-memoria', racine, page: p });
      const d = JSON.parse(/data-a-part="([^"]*)"/.exec(html)[1].replaceAll('&quot;', '"').replaceAll('&amp;', '&'));
      assert.deepEqual([d.nom, d.titre, d.racine, d.ici], ['in-memoria', 'In Memoria', racine, attendues[i]]);
      assert.deepEqual(d.pages, PAGES.map((x, j) => [x.menu, attendues[j]]));
      assert.match(html, new RegExp(`<title>${p.menu} · In Memoria</title>`));
      assert.doesNotMatch(html, /Armurerie Forever|<!-- (site|à part)|choix-instance|creneaux|traversees/, p.menu);
      // Scripts et styles : adresses absolues, valables quelle que soit l'adresse de la page, et fichiers présents
      const fichiers = [...html.matchAll(/<(?:script src|link rel="stylesheet" href)="([^"]+)"/g)].map((m) => m[1]);
      assert.ok(fichiers.length >= 3);
      for (const f of fichiers) assert.ok(f.startsWith('/') && fs.existsSync(path.join(RACINE, 'public', f)) && situer(DOMAINE, f).statique, `${p.menu} : ${f}`);
    });
  }
  // La page d'accueil du site garde ses blocs
  for (const x of ['id="choix-instance"', 'id="hv"', 'id="creneaux"', '/traversees.js', '/hv.js', '/creneaux.js']) assert.ok(page('public/index.html').includes(x), x);
});

test('modifier : mot de passe exact, page de la même adresse, et rien sans la variable', (t) => {
  const { variable } = A_PART['in-memoria'], avant = process.env[variable];
  t.after(() => { if (avant === undefined) delete process.env[variable]; else process.env[variable] = avant; });
  const lieu = { nom: 'in-memoria' }, essai = (method, headers = {}) => refus({ method, headers }, lieu);
  delete process.env[variable];
  assert.equal(essai('GET'), null);
  assert.equal(essai('POST', { authorization: base64('x:') }).code, 403);
  assert.match(essai('POST').error, /IN_MEMORIA_MOT_DE_PASSE/);
  process.env[variable] = 'été:1';
  assert.equal(essai('GET'), null);
  for (const m of ['POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS']) assert.equal(essai(m).code, 401, m);
  assert.match(essai('POST').entetes['WWW-Authenticate'], /^Basic realm="In Memoria"/);
  assert.equal(essai('POST', { authorization: base64('x:été') }).code, 401);
  assert.equal(essai('POST', { authorization: base64('x:été:1') }), null);
  assert.equal(essai('POST', { authorization: base64('x:été:1'), 'sec-fetch-site': 'same-origin' }), null);
  for (const o of ['cross-site', 'same-site']) assert.equal(essai('POST', { authorization: base64('x:été:1'), 'sec-fetch-site': o }).code, 403, o);
});

// ---------- le vrai serveur ----------

const portLibre = () => new Promise((r) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => r(port)); }); });
// Réseau coupé, et sans la simulation des classements, refaite au démarrage : elle occuperait le processeur plusieurs secondes
const DEMARRER = `globalThis.fetch = () => Promise.reject(new Error('réseau coupé'));
  const C = require('./classements.js'), creer = C.creerClassements;
  C.creerClassements = (o) => ({ ...creer(o), maj: async () => {} });
  require('./server.js');`;
const OHM = { region: 'eu', name: 'Ohm', surname: 'Let' }, CLE = 'eu/ohm-let';

test('serveur : deux armureries étanches', async (t) => {
  const donnees = fs.mkdtempSync(path.join(os.tmpdir(), 'a-part-'));
  const lire = (f) => JSON.parse(fs.readFileSync(path.join(donnees, f), 'utf8'));
  fs.writeFileSync(path.join(donnees, 'characters.json'), JSON.stringify([OHM]));
  const port = await portLibre();
  const serveur = spawn(process.execPath, ['-e', DEMARRER], {
    cwd: RACINE, stdio: 'ignore', env: { ...process.env, DATA_DIR: donnees, PORT: String(port), HOST: '127.0.0.1', SAUVEGARDE_DIR: '', IN_MEMORIA_MOT_DE_PASSE: 'essai' },
  });
  t.after(async () => { const fini = new Promise((r) => serveur.once('exit', r)); serveur.kill(); await fini; fs.rmSync(donnees, { recursive: true, force: true }); });
  const demander = (method, chemin, { corps, mdp, ...headers } = {}) => new Promise((ok, non) => {
    const h = { ...headers, ...(corps ? { 'Content-Type': 'application/json' } : {}), ...(mdp ? { Authorization: base64(`x:${mdp}`) } : {}) };
    http.request({ host: '127.0.0.1', port, path: chemin, method, headers: h }, (r) => {
      let s = '';
      r.on('data', (d) => { s += d; }).on('end', () => { let json = null; try { json = JSON.parse(s); } catch { /* page */ } ok({ code: r.statusCode, entetes: r.headers, texte: s, json }); });
    }).on('error', non).end(corps ? JSON.stringify(corps) : undefined);
  });
  for (let i = 0; ; i++) {
    try { await demander('GET', '/theme.css'); break; } catch (e) { if (i > 100) throw e; await new Promise((r) => setTimeout(r, 50)); }
  }
  const noms = async (chemin, o) => (await demander('GET', chemin, o)).json.characters.map((c) => c.key);

  await t.test('elle démarre vide, et le site ne la connaît pas', async () => {
    assert.deepEqual(await noms('/in-memoria/api/characters'), []);
    const site = (await demander('GET', '/api/characters')).json;
    assert.deepEqual([site.instance, site.instances], ['labase', ['labase', 'reroll', 'jcjh2', 'jcjally']]);
    assert.deepEqual((await demander('GET', '/in-memoria/api/characters')).json.instances, []);
    // Par l'API du site, elle n'existe pas : pas de chemin qui évite son mot de passe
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

  await t.test('ajouter demande le mot de passe et ne touche qu’à sa liste', async () => {
    for (const mdp of [undefined, 'faux']) assert.equal((await demander('POST', '/in-memoria/api/characters', { corps: OHM, mdp })).code, 401);
    assert.equal(fs.existsSync(path.join(donnees, 'characters-in-memoria.json')), false);
    assert.equal((await demander('POST', '/in-memoria/api/characters', { corps: { full: 'Autre Perso' }, mdp: 'essai' })).code, 201);
    assert.equal((await demander('POST', '/api/characters', { corps: OHM, mdp: 'essai', Host: DOMAINE })).code, 201);
    assert.deepEqual(lire('characters-in-memoria.json').map((c) => c.surname), ['Perso', 'Let']);
    assert.deepEqual(lire('characters.json'), [OHM]);
    assert.deepEqual(await noms('/api/characters'), [CLE]);
    assert.deepEqual(await noms('/api/characters', { Host: DOMAINE }), ['eu/autre-perso', CLE]);
  });

  await t.test('un personnage des deux listes : spécialisation et retrait à part', async () => {
    const specialite = async (chemin) => (await demander('GET', chemin)).json.characters.find((c) => c.key === CLE).specialites;
    const corps = { metier: 'Leatherworking', specialite: 'tribal' };
    assert.equal((await demander('PUT', `/in-memoria/api/characters/${CLE}/specialite`, { corps })).code, 401);
    assert.equal((await demander('PUT', `/in-memoria/api/characters/${CLE}/specialite`, { corps, mdp: 'essai' })).code, 200);
    assert.deepEqual([await specialite('/in-memoria/api/characters'), await specialite('/api/characters')], [{ Leatherworking: 'tribal' }, {}]);
    assert.equal((await demander('DELETE', `/in-memoria/api/characters/${CLE}`, { mdp: 'essai' })).code, 200);
    assert.deepEqual([await noms('/in-memoria/api/characters'), await noms('/api/characters')], [['eu/autre-perso'], [CLE]]);
  });

  await t.test('hôtel des ventes : ses objets à elle', async () => {
    const objets = async (chemin) => (await demander('GET', chemin)).json.objets.map((o) => o.id);
    assert.equal((await demander('DELETE', '/in-memoria/api/hv/7080')).code, 401);
    assert.equal((await demander('DELETE', '/in-memoria/api/hv/7080', { mdp: 'essai' })).code, 200);
    assert.deepEqual([await objets('/in-memoria/api/hv'), await objets('/api/hv')], [[], [7080]]);
  });

  await t.test('sur son domaine, le reste du site n’existe pas', async () => {
    for (const x of ['/labase', '/toun4me', '/simulateur/', '/simulateur/bis.html', '/api/tournois', '/api/creneaux']) assert.equal((await demander('GET', x, { Host: DOMAINE })).code, 404, x);
    for (const x of ['/', '/comparateur', '/classements', '/hotel-des-ventes', '/theme.css', '/simulateur/js/arene.js']) assert.equal((await demander('GET', x, { Host: DOMAINE })).code, 200, x);
  });
});
