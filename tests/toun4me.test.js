// Page cachée /toun4me : accès par mot de passe, parcours 55 → 60 et ses cartes, tenues JcJ, formes du dressing.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { PAGES_CACHEES, pageCachee, motDePasseOk } = require('../pages-cachees.js');
const Equipement = require('../public/simulateur/js/equipement.js');
const druide = require('../public/simulateur/data/bis/druide.json');

const PRIVE = path.join(__dirname, '..', 'prive');
globalThis.window = globalThis;
for (const f of ['quetes', 'ensembles', 'cartes', 'atelier', 'formes', 'decor']) require(`../prive/toun4me/${f}.js`);
delete globalThis.window;
const { PARCOURS, ENSEMBLES, Cartes, Atelier, Decor } = globalThis;
const quetes = PARCOURS.boucles.flatMap((b) => b.arrets.flatMap((a) => a.quetes));

test('pages cachées : la page et ses fichiers js et css, rien d’autre', () => {
  assert.equal(pageCachee('toun4me').fichier, path.join(PRIVE, 'toun4me.html'));
  assert.equal(pageCachee('toun4me/scene.js').fichier, path.join(PRIVE, 'toun4me', 'scene.js'));
  assert.equal(pageCachee('toun4me/style.css').variable, PAGES_CACHEES.toun4me);
  for (const x of ['', null, 'labase', 'toString', 'toun4me/', 'toun4me/../goliathe.js', 'toun4me/a/b.js', 'toun4me/x.html', 'toun4me/x.js.bak', '../toun4me']) assert.equal(pageCachee(x), null, String(x));
});

test('mot de passe : identifiant au choix, mot de passe exact', () => {
  const req = (s) => ({ headers: s == null ? {} : { authorization: `Basic ${Buffer.from(s).toString('base64')}` } });
  assert.ok(motDePasseOk(req('nimporte:été:1'), 'été:1'));
  for (const s of [null, 'x:', 'x:été', 'été:1']) assert.equal(motDePasseOk(req(s), 'été:1'), false, String(s));
  assert.equal(motDePasseOk({ headers: { authorization: 'Bearer abc' } }, 'abc'), false);
});

test('la page ne charge que des fichiers qui existent', () => {
  const html = fs.readFileSync(path.join(PRIVE, 'toun4me.html'), 'utf8'), liens = [...html.matchAll(/(?:src|href)="(\/[^"#]+\.(?:js|css))"/g)].map((m) => m[1]);
  assert.ok(liens.length >= 10);
  for (const l of liens) assert.ok(fs.existsSync(l.startsWith('/toun4me/') ? path.join(PRIVE, l) : path.join(__dirname, '..', 'public', l)), l);
  for (const l of liens.filter((x) => x.startsWith('/toun4me/'))) assert.ok(pageCachee(l.slice(1)), `${l} : servi par la page cachée`);
});

test('parcours : quêtes uniques et complètes, rien sous le niveau 55', () => {
  assert.equal(new Set(quetes.map((q) => q.id)).size, quetes.length, 'une quête ne se prend qu’une fois');
  assert.deepEqual(quetes.filter((q) => !q.nom || !q.o || /[$<>]/.test(q.o + q.nom)).map((q) => q.id), []);
  assert.deepEqual(quetes.filter((q) => q.r && !(q.r > 55 && q.r <= 60)).map((q) => q.id), []);
  for (const id of [7441, 7488]) assert.ok(!quetes.some((q) => q.id === id), 'Hache-Tripes est, déjà fait');
  for (const b of PARCOURS.boucles) {
    assert.ok(parseInt(b.niveau, 10) >= 55 && b.arrets.every((a) => a.quetes.length), b.id);
    // Un arrêt porte le numéro suivant, ou celui d'un arrêt déjà vu quand on y retourne
    const vus = []; for (const a of b.arrets.filter((x) => x.n)) {
      const deja = vus[a.n - 1]; if (deja) assert.deepEqual([a.x, a.y], [deja.x, deja.y], `${b.id}, ${a.lieu} : retour à l’arrêt ${a.n}`);
      else { assert.equal(a.n, vus.length + 1, `${b.id}, ${a.lieu}`); vus.push(a); }
    }
  }
  assert.deepEqual(quetes.filter((q) => q.xp !== null && !(q.xp > 0 && q.xp <= 30000)).map((q) => q.id), [], 'XP relevée, ou null si elle ne l’a jamais été');
  assert.ok(quetes.reduce((s, q) => s + (q.xp || 0), 0) > PARCOURS.paliers.reduce((s, v) => s + v, 0), 'assez de quêtes pour aller au 60');
  assert.equal(PARCOURS.paliers.reduce((s, v) => s + v, 0), 975800);
});

test('cartes : chaque arrêt numéroté tombe dans le cadre de sa carte', () => {
  for (const b of PARCOURS.boucles) for (const a of b.arrets) {
    if (a.hors) { assert.equal(a.n, undefined, a.lieu); continue; }
    const id = a.encart ? b.encart : b.carte, c = (!a.encart && b.cadre) || Cartes.CARTES[id]?.cadre || [0, 0, 100, 100];
    assert.ok(Cartes.nom(id), `${b.id} : carte ${id}`);
    assert.ok(a.x > c[0] && a.x < c[2] && a.y > c[1] && a.y < c[3], `${b.id}, ${a.lieu} : ${a.x}, ${a.y} hors de ${c}`);
  }
});

test('tenues JcJ : huit pièces bleues au 55, huit épiques au 60, toutes chiffrées', () => {
  const specs = Object.values(ENSEMBLES.familles).flatMap((f) => f.specs);
  assert.deepEqual(specs.sort(), ['equilibre', 'farouche', 'farouche-tank', 'hybride-jcj', 'restauration']);
  for (const f of Object.values(ENSEMBLES.familles)) for (const [v, niveau, qualite] of [['bleu', 55, 'RARE'], ['epique', 60, 'EPIC']]) {
    assert.deepEqual(Object.keys(f[v].pieces), Object.keys(ENSEMBLES.prix), `${f.nom} ${v}`);
    assert.equal(f[v].bonus.length, 3);
    for (const o of Object.values(f[v].pieces)) {
      assert.deepEqual([o.niveauRequis, o.qualite], [niveau, qualite], o.nom);
      assert.ok(o.armure > 0 && Object.keys(o.stats).length >= 2 && o.icone, o.nom);
      // Les pièces que les listes du site connaissent aussi ont les mêmes statistiques
      const d = druide.objets[o.id]; if (d) assert.deepEqual([o.armure, o.stats], [d.armure, d.stats], o.nom);
    }
  }
  assert.equal(Object.values(ENSEMBLES.prix).reduce((s, p) => s + p.honneur, 0), 59200);
});

test('dressing : une forme connue pour chaque pièce, et un maillage valide', () => {
  const tenue = (spec, objectif, col) => Equipement.choixBis({ classe: 'druide', spec, niveau: 60, faction: 'alliance', objectif }, druide).lignes.filter((l) => l[col] && Atelier.EMPLACEMENTS.includes(l.emplacement))
    .map((l) => { const o = l[col].objet; return { emplacement: l.emplacement, forme: Atelier.formeDe({ emplacement: l.emplacement, nom: o.nom, icone: String(o.icone).split('/').pop().replace('.jpg', ''), sousType: o.sousType, deuxMains: /TWO/.test(o.type) }), nom: o.nom }; });
  for (const spec of ['restauration', 'hybride-jcj', 'equilibre', 'farouche', 'farouche-tank']) for (const [o, c] of [['raid', 'bis'], ['raid', 'pre'], ['jcj', 'bis'], ['onyxia', 'pre']]) {
    const t = tenue(spec, o, c); assert.ok(t.length >= 10, `${spec} ${o} ${c}`);
    for (const p of t) assert.ok(Atelier.TABLES[p.emplacement][p.forme], `${p.nom} : ${p.emplacement} ${p.forme}`);
  }
  // Maillage grossier d'une tenue, puis le décor : indices dans les sommets, positions finies
  const m = Atelier.construire({ pieces: tenue('farouche', 'raid', 'bis'), detail: 4 });
  for (const x of [m, ...Object.values(Decor.construire())]) {
    const n = x.sommets.byteLength / 24; assert.ok(n > 500 && x.indices.length % 3 === 0);
    assert.ok(x.indices.every((i) => i < n), 'indice hors des sommets');
    const f = new Float32Array(x.sommets.buffer ?? x.sommets, x.sommets.byteOffset ?? 0, n * 6); for (let i = 0; i < n; i++) assert.ok(Number.isFinite(f[i * 6]) && Math.abs(f[i * 6 + 1]) < 20);
  }
});
