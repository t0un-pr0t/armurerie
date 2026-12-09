// Lancer avec : npm test
// Sauvegarde quotidienne des données (sauvegarde.js), dans des dossiers temporaires.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { creerSauvegarde, lire, restaurer } = require('../sauvegarde.js');

const dossierTemp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'armurerie-sauvegarde-'));
// DATA_DIR de test : deux fichiers de données, une écriture en cours (.tmp) et un fichier qui n'est pas du JSON
function donnees() {
  const d = dossierTemp();
  fs.writeFileSync(path.join(d, 'cache.json'), JSON.stringify({ 'eu/ohm-let': { status: 'ok', nom: 'Ohm Let — druide' } }, null, 2));
  fs.writeFileSync(path.join(d, 'characters.json'), '[{"region":"eu","name":"Ohm","surname":"Let"}]');
  fs.writeFileSync(path.join(d, 'journal.json.tmp'), '{"evenements": [');
  fs.writeFileSync(path.join(d, 'log'), 'rien');
  return d;
}
const copies = (d) => fs.readdirSync(d).sort();

test('sauvegarde : une copie par jour de Paris, sans les écritures en cours', () => {
  const source = donnees(), dossier = path.join(dossierTemp(), 'sauvegardes');
  let t = Date.parse('2026-12-09T10:00:00Z');
  const s = creerSauvegarde({ source, dossier, maintenant: () => t });
  const f = s.verifier();
  assert.strictEqual(path.basename(f), 'armurerie-2026-12-09.json.gz', 'dossier créé au besoin');
  assert.strictEqual(s.verifier(), null, 'même jour : rien');
  t = Date.parse('2026-12-09T22:30:00Z'); // 23 h 30 à Paris
  assert.strictEqual(s.verifier(), null, 'encore le 9 à Paris');
  t = Date.parse('2026-12-09T23:30:00Z'); // 0 h 30 le 10 à Paris
  assert.strictEqual(path.basename(s.verifier()), 'armurerie-2026-12-10.json.gz');
  assert.deepStrictEqual(copies(dossier), ['armurerie-2026-12-09.json.gz', 'armurerie-2026-12-10.json.gz']);

  const p = lire(f);
  assert.strictEqual(p.version, 1);
  assert.strictEqual(p.cree, '2026-12-09T10:00:00.000Z');
  assert.deepStrictEqual(Object.keys(p.fichiers), ['cache.json', 'characters.json'], 'ni .tmp ni fichier non JSON');
});

test('sauvegarde : restauration identique octet pour octet', () => {
  const source = donnees(), dossier = dossierTemp(), cible = path.join(dossierTemp(), 'data');
  const f = creerSauvegarde({ source, dossier }).verifier();
  assert.deepStrictEqual(restaurer(f, cible), ['cache.json', 'characters.json']);
  for (const nom of ['cache.json', 'characters.json'])
    assert.ok(fs.readFileSync(path.join(cible, nom)).equals(fs.readFileSync(path.join(source, nom))), nom);
  assert.deepStrictEqual(copies(cible), ['cache.json', 'characters.json'], 'pas de .tmp laissé');

  // Un fichier qui n'est pas une copie est refusé
  const faux = path.join(dossier, 'faux.json.gz');
  fs.writeFileSync(faux, require('zlib').gzipSync('{"bonjour": 1}'));
  assert.throws(() => lire(faux), /pas une sauvegarde/);
  // Un nom de fichier qui sortirait du dossier aussi
  const piege = path.join(dossier, 'piege.json.gz');
  fs.writeFileSync(piege, require('zlib').gzipSync(JSON.stringify({ version: 1, cree: '', fichiers: { '../x.json': '{}' } })));
  assert.throws(() => restaurer(piege, cible), /Nom refusé/);
});

test('sauvegarde : les 14 plus récentes gardées', () => {
  const source = donnees(), dossier = dossierTemp();
  fs.writeFileSync(path.join(dossier, 'a-garder.txt'), 'autre fichier');
  let t = Date.parse('2026-11-01T12:00:00Z');
  const s = creerSauvegarde({ source, dossier, maintenant: () => t });
  for (let i = 0; i < 20; i++, t += 24 * 3600 * 1000) s.verifier();
  const restes = copies(dossier).filter((n) => n.endsWith('.gz'));
  assert.strictEqual(restes.length, 14);
  assert.strictEqual(restes[0], 'armurerie-2026-11-07.json.gz');
  assert.strictEqual(restes.at(-1), 'armurerie-2026-11-20.json.gz');
  assert.ok(fs.existsSync(path.join(dossier, 'a-garder.txt')), 'les autres fichiers ne sont pas touchés');
});

test('sauvegarde : sans dossier, rien ; dossier impossible, un seul message', () => {
  const source = donnees();
  assert.strictEqual(creerSauvegarde({ source, dossier: null }).verifier(), null);
  assert.strictEqual(creerSauvegarde({ source, dossier: '' }).verifier(), null);

  // Un fichier à la place d'un dossier parent : l'écriture échoue (ENOTDIR), même pour root
  const fichier = path.join(dossierTemp(), 'pas-un-dossier');
  fs.writeFileSync(fichier, '');
  const messages = [];
  let t = Date.parse('2026-12-09T10:00:00Z');
  const s = creerSauvegarde({ source, dossier: path.join(fichier, 'sauvegardes'), maintenant: () => t, log: (m) => messages.push(m) });
  assert.doesNotThrow(() => { s.verifier(); s.verifier(); t += 3600 * 1000; s.verifier(); });
  assert.strictEqual(messages.length, 1);
  assert.match(messages[0], /^Sauvegarde impossible : /);
});
