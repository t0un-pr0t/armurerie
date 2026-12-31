// Le vrai serveur, pour les tests : données dans un dossier temporaire, réseau remplacé. Avec `fiches`, Blizzard répond, et ne
// connaît personne d'autre ; la page de la guilde est `page` ; tout le reste est injoignable. Sans la simulation des
// classements, refaite au démarrage : elle occuperait le processeur plusieurs secondes.
'use strict';
const fs = require('fs');
const os = require('os');
const net = require('net');
const http = require('http');
const path = require('path');
const { spawn } = require('child_process');

const DEMARRER = `const fs = require('fs'), path = require('path');
  const { page, fiches } = JSON.parse(fs.readFileSync(path.join(process.env.DATA_DIR, 'faux-reseau.txt'), 'utf8'));
  globalThis.fetch = async (u, o = {}) => {
    fs.appendFileSync(path.join(process.env.DATA_DIR, 'adresses.txt'), u + ' ' + (o.headers?.['User-Agent'] || '') + '\\n');
    const { hostname, pathname } = new URL(u);
    if (hostname === 'armorywowforever.com' && page) return new Response(page);
    if (hostname === 'worldofwarcraft.blizzard.com' && fiches) {
      const fiche = fiches[decodeURIComponent(pathname).split('/character/')[1]];
      return fiche ? new Response('<script>var characterProfileInitialState = ' + JSON.stringify({ character: fiche }) + ';</script>') : new Response('', { status: 404 });
    }
    throw new Error('réseau coupé');
  };
  const C = require('./classements.js'), creer = C.creerClassements;
  C.creerClassements = (o) => ({ ...creer(o), maj: async () => {} });
  require('./server.js');`;
const portLibre = () => new Promise((r) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => r(port)); }); });

// donnees : { <fichier.json>: contenu } de DATA_DIR au départ. Le mot de passe d'In Memoria est « essai ».
//   → { demander(methode, chemin, { corps, mdp, ...entetes }) → { code, entetes, json }, lire(fichier), existe(fichier) }
async function demarrer(t, { donnees = {}, page = null, fiches = null } = {}) {
  const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'armurerie-test-'));
  for (const [f, x] of Object.entries({ ...donnees, 'faux-reseau.txt': { page, fiches } })) fs.writeFileSync(path.join(dossier, f), JSON.stringify(x));
  const port = await portLibre();
  const serveur = spawn(process.execPath, ['-e', DEMARRER], { cwd: path.join(__dirname, '..'), stdio: 'ignore',
    env: { ...process.env, DATA_DIR: dossier, PORT: String(port), HOST: '127.0.0.1', SAUVEGARDE_DIR: '', IN_MEMORIA_MOT_DE_PASSE: 'essai' } });
  t.after(async () => { const fini = new Promise((r) => serveur.once('exit', r)); serveur.kill(); await fini; fs.rmSync(dossier, { recursive: true, force: true }); });

  const demander = (method, chemin, { corps, mdp, ...headers } = {}) => new Promise((ok, non) => {
    const h = { ...headers, ...(corps ? { 'Content-Type': 'application/json' } : {}), ...(mdp ? { Authorization: `Basic ${Buffer.from(`x:${mdp}`).toString('base64')}` } : {}) };
    http.request({ host: '127.0.0.1', port, path: encodeURI(chemin), method, headers: h }, (r) => {
      let s = '';
      r.on('data', (d) => { s += d; }).on('end', () => { let json = null; try { json = JSON.parse(s); } catch { /* page */ } ok({ code: r.statusCode, entetes: r.headers, json }); });
    }).on('error', non).end(corps ? JSON.stringify(corps) : undefined);
  });
  for (let i = 0; ; i++) {
    try { await demander('GET', '/theme.css'); break; } catch (e) { if (i > 100) throw e; await new Promise((r) => setTimeout(r, 50)); }
  }
  const lire = (f) => fs.readFileSync(path.join(dossier, f), 'utf8');
  return { demander, lire: (f) => (f.endsWith('.json') ? JSON.parse(lire(f)) : lire(f)), existe: (f) => fs.existsSync(path.join(dossier, f)) };
}

module.exports = { demarrer };
