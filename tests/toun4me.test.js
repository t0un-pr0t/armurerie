// Page cachée /toun4me : accès par mot de passe, réputation des Grumegueules, parcours jusqu'au 60, ses cartes et ses plans, tenues JcJ, tenues du dressing et leurs images.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { PAGES_CACHEES, pageCachee, motDePasseOk } = require('../pages-cachees.js');
const Equipement = require('../public/simulateur/js/equipement.js');
const druide = require('../public/simulateur/data/bis/druide.json');

const PRIVE = path.join(__dirname, '..', 'prive');
globalThis.window = globalThis;
globalThis.Equipement = Equipement;
for (const f of ['quetes', 'ensembles', 'cartes', 'plans', 'grumegueules', 'tenues', 'rendus', 'scene']) require(`../prive/toun4me/${f}.js`);
delete globalThis.window;
const { PARCOURS, ENSEMBLES, Cartes, Grumegueules, Tenues, RENDUS, Scene } = globalThis;
const quetesDe = (l) => l.flatMap((b) => b.arrets.flatMap((a) => a.quetes)), quetes = quetesDe(PARCOURS.boucles), somme = (l) => l.reduce((s, v) => s + v, 0);

test('pages cachées : la page, ses fichiers js et css et ses images, rien d’autre', () => {
  assert.equal(pageCachee('toun4me').fichier, path.join(PRIVE, 'toun4me.html'));
  assert.equal(pageCachee('toun4me/scene.js').fichier, path.join(PRIVE, 'toun4me', 'scene.js'));
  assert.equal(pageCachee('toun4me/style.css').variable, PAGES_CACHEES.toun4me);
  assert.deepEqual(pageCachee('toun4me/images/moi-dos.webp'), { nom: 'toun4me', variable: PAGES_CACHEES.toun4me, fichier: path.join(PRIVE, 'toun4me', 'images', 'moi-dos.webp') });
  for (const x of ['', null, 'labase', 'toString', 'toun4me/', 'toun4me/../goliathe.js', 'toun4me/a/b.js', 'toun4me/x.html', 'toun4me/x.js.bak', 'toun4me/moi.webp', 'toun4me/images/x.js', 'toun4me/images/a/b.webp', 'toun4me/images/../x.webp', 'toun4me/autre/x.webp', '../toun4me']) assert.equal(pageCachee(x), null, String(x));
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

test('parcours : quêtes uniques et complètes, rien sous le niveau 53', () => {
  assert.equal(new Set(quetes.map((q) => q.id)).size, quetes.length, 'une quête ne se prend qu’une fois');
  assert.deepEqual(quetes.filter((q) => !q.nom || !q.o || /[$<>]/.test(q.o + q.nom)).map((q) => q.id), []);
  assert.deepEqual(quetes.filter((q) => q.r && !(q.r > 55 && q.r <= 60)).map((q) => q.id), []);
  for (const id of [7441, 7488]) assert.ok(!quetes.some((q) => q.id === id), 'Hache-Tripes est, déjà fait');
  for (const b of PARCOURS.boucles) {
    assert.ok(parseInt(b.niveau, 10) >= 53 && b.arrets.every((a) => a.quetes.length), b.id); // au niveau 58, une quête 53 rend encore tout son XP
    // Un arrêt porte le numéro suivant, ou celui d'un arrêt déjà vu quand on y retourne
    const vus = []; for (const a of b.arrets.filter((x) => x.n)) {
      const deja = vus[a.n - 1]; if (deja) assert.deepEqual([a.x, a.y], [deja.x, deja.y], `${b.id}, ${a.lieu} : retour à l’arrêt ${a.n}`);
      else { assert.equal(a.n, vus.length + 1, `${b.id}, ${a.lieu}`); vus.push(a); }
    }
  }
  assert.deepEqual(quetes.filter((q) => q.xp !== null && !(q.xp > 0 && q.xp <= 30000)).map((q) => q.id), [], 'XP relevée, ou null si elle ne l’a jamais été');
  assert.equal(somme(PARCOURS.paliers), 975800);
});

test('parcours : ce qui reste mène du niveau de départ au 60, et la page dit le même niveau', () => {
  const { depart, paliers, boucles } = PARCOURS, reste = boucles.filter((b) => !b.finie);
  assert.ok(depart >= 55 && depart < 60);
  assert.ok(somme(quetesDe(reste).map((q) => q.xp || 0)) > somme(paliers.slice(depart - 55)), 'assez de quêtes sans les boucles terminées');
  assert.ok(boucles.every((b) => b.finie === undefined || /^\d{4}-\d\d-\d\d$/.test(b.finie)));
  assert.ok(!boucles[0].finie, 'la première boucle est celle à faire maintenant');
  const html = fs.readFileSync(path.join(PRIVE, 'toun4me.html'), 'utf8');
  for (const x of [`parcours ${depart} → 60</title>`, `Quêtes ${depart} → 60</a>`, `Quêtes, de ${depart} à 60</h2>`]) assert.ok(html.includes(x), x);
});

test('Grumegueules : points à gagner, moyens, et quêtes ouvertes à Neutre', () => {
  const { RANGS, NEUTRE, VOIES, UNIQUES, GAINS, manque, argent, duree } = Grumegueules, de = (id) => quetes.find((q) => q.id === id);
  // On commence Hostile, à 2 500 : 500 points jusqu'à Inamical, puis 3 000
  assert.deepEqual([manque(0, 2500, NEUTRE), manque(1, 0, NEUTRE), manque(1, 785, NEUTRE), manque(2, 640, NEUTRE), manque(2, 640, 3), manque(5, 10, 3)], [3500, 3000, 2215, 0, 2360, 0]);
  assert.equal(RANGS[NEUTRE][0], 'Neutre');
  assert.deepEqual([3722, 65045, 19950, 558000, 150 * 3722].map(argent), ['37 pa', '6 po 50', '1 po 99', '56 po', '56 po']);
  assert.deepEqual([20, 90, 91, 118, 360, 430].map(duree), ['15 min', '45 min', '1 h', '1 h', '3 h', '3 h 30']);
  // Chaque moyen couvre les points demandés, avec ou sans prix, et tombe sur sa carte
  const n = (v, p) => Number(v.pour(p)[0].replace(/[^\d]/g, ''));
  assert.deepEqual(VOIES.map((v) => n(v, 3000)), [150, 5, 360, 430]); assert.deepEqual(VOIES.map((v) => n(v, 1)), [5, 1, 10, 10]);
  assert.deepEqual(VOIES[0].pour(3000, 3722), ['150 bourses', '≈ 56 po, un seul voyage']); assert.deepEqual(VOIES[0].pour(3000)[1], 'un seul voyage');
  for (const v of VOIES) { const c = Cartes.CARTES[v.encart ? 'gangrebois' : 'azshara'].cadre; assert.ok(v.x > c[0] && v.x < c[2] && v.y > c[1] && v.y < c[3] && v.texte, v.nom); }
  // Les quêtes marquées « neutre » dans le parcours sont celles que la section annonce, sans oubli ni doublon ; les autres se font avant
  const ouvertes = GAINS.flatMap((g) => g.quetes);
  assert.deepEqual([...ouvertes].sort(), quetes.filter((q) => q.neutre).map((q) => q.id).sort());
  // Quatorze sont sûres ; les sept de Claqueronces n'attendent peut-être qu'Amical (note de Blizzard sur Fourze, 1er décembre 2026)
  const [sures, douteuses] = [GAINS.filter((g) => !g.doute), GAINS.filter((g) => g.doute)].map((l) => { const q = l.flatMap((g) => g.quetes); return [q.length, somme(q.map((id) => de(id).xp)), somme(l.map((g) => g.points))]; });
  assert.deepEqual([sures, douteuses], [[14, 78225, 1450], [7, 26825, 560]]);
  assert.ok(UNIQUES.every((u) => u.nom && u.detail && (!u.id || (de(u.id) && !de(u.id).neutre))));
});

test('cartes : chaque arrêt numéroté tombe dans le cadre de sa carte', () => {
  for (const b of PARCOURS.boucles) for (const a of b.arrets) {
    if (a.hors) { assert.equal(a.n, undefined, a.lieu); continue; }
    const id = a.encart ? b.encart : b.carte, c = (!a.encart && b.cadre) || Cartes.CARTES[id]?.cadre || [0, 0, 100, 100];
    assert.ok(Cartes.nom(id), `${b.id} : carte ${id}`);
    assert.ok(a.x > c[0] && a.x < c[2] && a.y > c[1] && a.y < c[3], `${b.id}, ${a.lieu} : ${a.x}, ${a.y} hors de ${c}`);
  }
});

test('plans de donjon : étapes numérotées, dans les salles dessinées, et utiles aux quêtes de la boucle', () => {
  const dans = (p, x, y) => { let r = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) r = !r; return r; };
  const donjons = PARCOURS.boucles.filter((b) => b.dedans); assert.ok(donjons.length);
  for (const b of donjons) {
    const etapes = b.dedans.etages.flatMap((e) => e.etapes), ids = new Set(quetesDe([b]).map((q) => q.id));
    assert.deepEqual(etapes.filter((e) => e.n).map((e) => e.n), etapes.filter((e) => e.n).map((_, i) => i + 1), b.id);
    assert.ok(etapes.every((e) => e.nom && e.o && (e.n ? e.x && e.y : e.signe) && e.pour.every((id) => ids.has(id))), b.id);
    assert.deepEqual([...ids].filter((id) => !etapes.some((e) => e.pour.includes(id))), [], `${b.id} : une étape pour chaque quête`);
    for (const e of b.dedans.etages) {
      const C = Cartes.CARTES[e.plan], [x0, y0, x1, y1] = C.cadre, ici = (x, y) => C.plan.some((n) => n.salles.some((p) => dans(p, x, y)) && !(n.trous || []).some((p) => dans(p, x, y)));
      for (const p of C.plan.flatMap((n) => [...n.salles, ...(n.trous || [])]).flat()) assert.ok(p[0] > x0 && p[0] < x1 && p[1] > y0 && p[1] < y1, `${e.plan} : ${p} hors du cadre`);
      for (const s of e.etapes.filter((x) => x.n)) assert.ok(ici(s.x, s.y), `${e.plan}, ${s.nom} : hors des salles`);
      for (const p of C.trajets.flat()) assert.ok(ici(...p), `${e.plan}, trajet : ${p} dans un mur`);
    }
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

// Ce que l'armurerie dit d'Ohm Let, réduit à quatre objets
const perso = { niveau: 56, equipement: [['shirt', 221316], ['weapon', 11922], ['neck', 18340], ['head', 9534]].map(([emplacement, id]) => ({ emplacement, id, nom: `objet ${id}` })) };

test('dressing : sept tenues par spécialisation, sans pièce en double', () => {
  assert.deepEqual(Tenues.SPECS.map((s) => s.id).sort(), Object.values(ENSEMBLES.familles).flatMap((f) => f.specs).sort());
  for (const spec of Tenues.SPECS) {
    const l = Tenues.tenues(spec, druide, perso), de = (id) => l.find((t) => t.id === id);
    assert.deepEqual(l.map((t) => t.id), Tenues.TENUES, spec.id);
    for (const t of l) {
      const emps = t.pieces.map((c) => c.emp); assert.equal(new Set(emps).size, emps.length, `${spec.id}, ${t.nom}`);
      assert.ok(t.pieces.every((c) => Tenues.EMP[c.emp] && c.objet.id && c.objet.nom), `${spec.id}, ${t.nom}`);
      if (t.id !== 'moi') assert.ok(t.pieces.length >= 10, `${spec.id}, ${t.nom} : ${t.pieces.length} pièces`);
    }
    // La bleue garde ce qui est déjà porté, sauf aux huit emplacements de l'ensemble
    assert.deepEqual(de('bleu').pieces.filter((c) => c.portee).map((c) => c.emp), ['neck', 'weapon']);
    assert.equal(Tenues.vues(de('bleu'), perso).head, ENSEMBLES.familles[spec.famille].bleu.pieces.head.id);
    assert.deepEqual(Tenues.vues(de('moi'), perso), { head: 9534, weapon: 11922, shirt: 221316 }, 'la chemise se voit, pas le collier');
  }
  // Une source en panne n'emporte que ses tenues
  assert.deepEqual(Tenues.tenues(Tenues.SPECS[0], druide, null).map((t) => t.id), Tenues.TENUES.slice(1));
  assert.deepEqual(Tenues.tenues(Tenues.SPECS[0], null, perso).map((t) => t.id), ['moi', 'bleu', 'epique']);
});

test('dressing : chaque tenue a ses images, à la taille que la page attend', () => {
  // Taille d'un WebP, avec ou sans perte
  const taille = (nom) => {
    const b = fs.readFileSync(path.join(PRIVE, 'toun4me', 'images', `${nom}.webp`)), sorte = b.toString('latin1', 12, 16);
    assert.equal(b.toString('latin1', 0, 4) + b.toString('latin1', 8, 12), 'RIFFWEBP', nom);
    if (sorte === 'VP8X') return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1];
    if (sorte === 'VP8L') return [(b.readUInt32LE(21) & 0x3fff) + 1, ((b.readUInt32LE(21) >> 14) & 0x3fff) + 1];
    return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
  };
  const { L, H, RANGS } = Scene, attendues = ['onglets', 'moi', 'moi-dos', 'moi-zones'];
  for (const { id } of Tenues.SPECS) {
    attendues.push(`fond-${id}`, `bustes-${id}`, ...Tenues.TENUES.slice(1).flatMap((t) => ['', '-dos', '-zones'].map((x) => `${id}-${t}${x}`)));
    assert.deepEqual(taille(`bustes-${id}`), [200, 176 * Tenues.TENUES.length]);
  }
  assert.deepEqual(fs.readdirSync(path.join(PRIVE, 'toun4me', 'images')).sort(), attendues.map((n) => `${n}.webp`).sort());
  for (const cle of ['moi', ...Tenues.SPECS.flatMap((s) => Tenues.TENUES.slice(1).map((t) => `${s.id}/${t}`))]) {
    const nom = cle.replace('/', '-'); assert.deepEqual([taille(nom), taille(`${nom}-dos`), taille(`${nom}-zones`)], [[2 * L, 2 * H], [2 * L, 2 * H], [2 * L, H]], nom);
    const l = Object.entries(RENDUS.tenues[cle]); assert.ok(l.length >= 8 && l.every(([emp, id]) => Tenues.VISIBLES.includes(emp) && id > 0), cle);
  }
  assert.match(RENDUS.v, /^[0-9a-f]{10}$/);
  // Les zones se lisent dans l'ordre où le générateur les écrit ; tabard et chemise valent le torse
  assert.deepEqual(RANGS, require('../outils/dressing/perso.js').PIECES.map((p) => (p === 'tabard' || p === 'shirt' ? 'chest' : p)));
});
