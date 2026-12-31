// Lancer avec : npm test
// Infobulles Wowhead : l'exemplaire porté par un personnage, les liens, et les pages qui chargent public/wowhead.js.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const Wowhead = require('../public/wowhead.js');
const { convertirCombattant, exemplaire } = require('../combattant.js');

const RACINE = path.join(__dirname, '..');
const lire = (f) => fs.readFileSync(path.join(RACINE, f), 'utf8');
const porte = (cle) => Object.fromEntries(convertirCombattant({ key: `eu/${cle}`, region: 'eu' }, require(`./fixtures/${cle}.json`))
  .equipement.filter((o) => o.wowhead).map((o) => [o.emplacement, o.wowhead]));

test('exemplaire : suffixe, enchantement et ensemble lus sur la fiche Blizzard', () => {
  assert.deepStrictEqual(porte('goliathe-latasse'), { chest: 'bonus=12722', leg: 'pcs=10330', shoulder: 'pcs=287014', wrist: 'bonus=12752' });
  assert.deepStrictEqual(porte('ohm-let'), { chest: 'ench=8484', foot: 'ench=15&pcs=10411', wrist: 'bonus=12751' });
  // Un objet ordinaire n'a rien de particulier : son lien suffit
  assert.ok(!exemplaire({ id: 1 }));
  assert.ok(!exemplaire({ id: 1, bonus_list: [], enchantments: [] }));
  assert.strictEqual(exemplaire({ id: 1, bonus_list: [5, 6], enchantments: [{ enchantment_id: 7 }, { enchantment_id: 8 }] }), 'bonus=5:6&ench=7:8');
});

test('lien : page française de l’objet, exemplaire échappé', () => {
  assert.strictEqual(Wowhead.lien({ id: 7080 }), 'href="https://www.wowhead.com/forever/fr/item=7080" target="_blank" rel="noopener"');
  assert.strictEqual(Wowhead.lien({ id: 10411, wowhead: 'ench=15&pcs=10411' }),
    'href="https://www.wowhead.com/forever/fr/item=10411" target="_blank" rel="noopener" data-wowhead="ench=15&amp;pcs=10411"');
  assert.ok(!Wowhead.lien({ id: '"><script>', wowhead: '"><script>' }).includes('<'));
});

test('infobulle : nom français d’un objet non traduit, ligne ajoutée à la fin', () => {
  const bulle = (nom) => `<table><tr><td><!--nstart--><b class="q2">${nom}</b><!--nend--></td></tr></table><table><tr><td>Prix de Vente: 4</td></tr></table>`;
  assert.strictEqual(Wowhead.completer(bulle("[Apprentice's Treads]"), 'Bottines d’apprenti <b>'), bulle('Bottines d’apprenti &lt;b&gt;'));
  assert.strictEqual(Wowhead.completer(bulle('Essence d’eau'), 'Objet n° 7080'), bulle('Essence d’eau'), 'déjà traduit : le nom de Wowhead');
  assert.strictEqual(Wowhead.completer(bulle('Eau'), '', 'Water $& <i>'),
    bulle('Eau').replace('4</td></tr></table>', () => '4<div class="q">Water $&amp; &lt;i&gt;</div></td></tr></table>'));
  assert.strictEqual(Wowhead.completer(undefined, 'Nom', 'note'), '');
});

test('pages : celles qui lient des objets chargent wowhead.js, avant les scripts qui s’en servent', () => {
  const pages = ['public', 'public/simulateur', 'prive', 'a-part'].flatMap((d) => fs.readdirSync(path.join(RACINE, d)).filter((f) => f.endsWith('.html')).map((f) => `${d}/${f}`));
  const fichier = (page, src) => [src.startsWith('/') ? `public${src}` : path.join(path.dirname(page), src), src.replace(/^\/(?=toun4me\/)/, 'prive/')]
    .find((f) => fs.existsSync(path.join(RACINE, f)));
  let vues = 0;
  for (const page of pages) {
    const scripts = [...lire(page).matchAll(/<script\b[^>]*\bsrc="([^"?]+)/g)].map((m) => m[1]);
    const ici = scripts.indexOf('/wowhead.js');
    const servent = scripts.filter((s) => { const f = fichier(page, s); return f && s !== '/wowhead.js' && /\bWowhead\.lien\(/.test(lire(f)); });
    for (const s of servent) assert.ok(ici >= 0 && ici < scripts.indexOf(s), `${page} : wowhead.js avant ${s}`);
    if (/wowhead\.com\/forever\/fr\/item=/.test(lire(page))) assert.ok(ici >= 0, `${page} : wowhead.js absent`);
    if (ici >= 0) vues++;
  }
  assert.strictEqual(vues, 8);
});

test('adresses : objets et quêtes en français partout', () => {
  const fichiers = (d) => fs.readdirSync(path.join(RACINE, d), { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? fichiers(`${d}/${f.name}`) : /\.(html|js)$/.test(f.name) ? [`${d}/${f.name}`] : []));
  for (const f of ['public', 'prive', 'a-part'].flatMap(fichiers)) assert.doesNotMatch(lire(f), /wowhead\.com\/forever\/(?:item|quest)=/, f);
});
