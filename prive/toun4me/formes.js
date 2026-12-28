/*
 * Formes du dressing 3D : une fonction par sorte de pièce (tunique, robe, capuche, bois, bottes…), et le choix de la
 * forme d'après l'icône et le nom de l'objet. S'appuie sur atelier.js. Voir l'en-tête de celui-ci.
 */
(function (racine) {
  'use strict';
  if (typeof module !== 'undefined' && module.exports && !racine.AtelierBase) require('./atelier.js');
  const A = racine.AtelierBase;
  const { min, max, abs, sqrt, sin, cos, PI, floor, atan2, pow, borne, pas01, mix, graine, bruit, unir, croiser, retirer, cone, oeuf, pave, anneau, norme, vect, lame, tube, miroir, reunir, axe, J, MANCHE, f, T, Forme, mailler, cadrer, M, mel, fois, pose, couvrir, lis, rangees } = A;
  const [mx, mz] = MANCHE;
  const EMPLACEMENTS = ['corps', 'head', 'shoulder', 'back', 'chest', 'wrist', 'hand', 'waist', 'leg', 'foot', 'weapon', 'offHand'];
  const no = Object.fromEntries(EMPLACEMENTS.map((e, i) => [e, i]));

  // ─── Outils communs ───
  const tBras = [axe(J.epG, J.coG), axe(J.epD, J.coD)], tAvant = [axe(J.coG, J.poG), axe(J.coD, J.poD)];
  const long = (a, b) => sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2);
  const LB = long(J.epG, J.coG), LA = long(J.coG, J.poG);
  const grain = (x, y, z, k) => bruit(x * k + 7, y * k + 3, z * k + 11);
  const pow01 = (t) => sqrt(borne(t, 0, 1));
  const evider = (a, b) => (x, y, z) => max(a(x, y, z), -b(x, y, z));
  const jambeX = (y) => (y > 0.53 ? mix(J.genou[0], J.hanche[0], borne((y - 0.53) / 0.435, 0, 1)) : mix(J.cheville[0], J.genou[0], borne((y - 0.1) / 0.43, 0, 1)));
  const EST = [-0.75, -0.02, -0.5, 0.75, 2.4, 0.5];
  // Volume + teinte → maillage de l'emplacement. teinte(x, y, z, nx, ny, nz) règle T par pose() puis couvrir()
  const poser = (F, e, d, pas, teinte, o = {}) => { const b = o.boite || cadrer(d, EST); if (b) mailler(F, d, b, pas, teinte, no[e], o); };
  // Nappe : grille (u, v) à deux faces, pour les capes, jupes et pans. souple = combien elle bouge au vent
  function nappe(F, e, fn, nu, nv, teinte, souple = () => 0) {
    const base = F.p.length / 3, h = 1e-3, q = A.detail() > 1.3 ? 0.6 : 1; nu = max(4, Math.round(nu * q)); nv = max(4, Math.round(nv * q));
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu * 2 - 1, v = j / nv, p = fn(u, v), a = fn(u + h, v), b = fn(u - h, v), c = fn(u, v + h), d = fn(u, v - h);
      const n = norme(vect([a[0] - b[0], a[1] - b[1], a[2] - b[2]], [c[0] - d[0], c[1] - d[1], c[2] - d[2]]));
      T.lueur = 0; T.metal = 0; const ao = teinte(u, v, p, n) ?? 1, s = souple(u, v);
      F.sommet(p[0], p[1], p[2], n[0], n[1], n[2], borne(T.r, 0, 1), borne(T.v, 0, 1), borne(T.b, 0, 1), ao, T.motif, T.lustre, s > 0 ? -s : T.lueur, no[e]);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const o = base + j * (nu + 1) + i; F.i.push(o, o + 1, o + nu + 1, o + 1, o + nu + 2, o + nu + 1); }
  }
  // Plume ou feuille : lame souple à nervure, posée d'un point vers une direction
  function plume(F, e, o, dir, n, L, W, courbe, c1, c2, { pointe = 0.55, souple = 0, motif = M.poil, lueur = 0, nerv = 0.35, lustre = 0.32 } = {}) {
    dir = norme(dir); const s = norme(vect(dir, n)), m = vect(s, dir), N = A.detail() > 1.3 ? 4 : 6, base = F.p.length / 3, metal = motif === M.metal ? 1 : 0;
    for (let i = 0; i <= N; i++) {
      const t = i / N, w = W * (t < 0.12 ? 0.45 + t * 4 : pow01(1 - max(0, (t - pointe) / (1 - pointe)))) * (i === N ? 0.04 : 1), k = courbe * t * t * L;
      const c = mel(c1, c2, t * t), p = [o[0] + dir[0] * L * t + m[0] * k, o[1] + dir[1] * L * t + m[1] * k, o[2] + dir[2] * L * t + m[2] * k];
      for (const q of [-1, 0, 1]) {
        const r = q === 0 ? W * nerv : 0, nn = norme([m[0] + s[0] * q * 0.7, m[1] + s[1] * q * 0.7, m[2] + s[2] * q * 0.7]), g = q === 0 ? 1.16 : 0.9;
        F.sommet(p[0] + s[0] * q * w + m[0] * r, p[1] + s[1] * q * w + m[1] * r, p[2] + s[2] * q * w + m[2] * r, nn[0], nn[1], nn[2], borne(c[0] * g, 0, 1), borne(c[1] * g, 0, 1), borne(c[2] * g, 0, 1), 0.5 + 0.5 * t, motif, lustre, souple ? -souple * t : lueur, no[e], metal);
      }
      if (i) { const b = base + (i - 1) * 3; F.i.push(b, b + 1, b + 3, b + 1, b + 4, b + 3, b + 1, b + 2, b + 4, b + 2, b + 5, b + 4); }
    }
  }
  // Ruban le long d'une courbe, bombé, effilé aux deux bouts : les mèches de cheveux. centre(p) = d'où pointe la normale
  function ruban(F, e, pts, W, c1, c2, centre, { seg = 14, souple = 0 } = {}) {
    if (A.detail() > 1.3) seg = 8; const n = pts.length - 1, base = F.p.length / 3, C = [-1, -0.45, 0.45, 1];
    const P = (t) => { const k = min(n - 1, floor(t * n)), q = t * n - k, a = pts[max(0, k - 1)], b = pts[k], c = pts[k + 1], d = pts[min(n, k + 2)]; return [0, 1, 2].map((i) => 0.5 * (2 * b[i] + (c[i] - a[i]) * q + (2 * a[i] - 5 * b[i] + 4 * c[i] - d[i]) * q * q + (3 * b[i] - a[i] - 3 * c[i] + d[i]) * q * q * q)); };
    for (let i = 0; i <= seg; i++) {
      const t = i / seg, p = P(t), q0 = P(max(0, t - 0.02)), q1 = P(min(1, t + 0.02)), d = norme([q1[0] - q0[0], q1[1] - q0[1], q1[2] - q0[2]]), o = centre(p), h = norme([p[0] - o[0], p[1] - o[1], p[2] - o[2]]), s = norme(vect(d, h)), m = vect(s, d), w = W * pow01(t * 6 + 0.25) * pow01((1 - t) * 2.1);
      for (const k of C) { const b = (1 - k * k) * w * 0.55, nn = norme([m[0] + s[0] * k * 0.95, m[1] + s[1] * k * 0.95, m[2] + s[2] * k * 0.95]), c = fois(mel(c1, c2, 0.15 + 0.85 * t), 0.8 + 0.34 * (1 - k * k)); F.sommet(p[0] + s[0] * k * w + m[0] * b, p[1] + s[1] * k * w + m[1] * b, p[2] + s[2] * k * w + m[2] * b, nn[0], nn[1], nn[2], borne(c[0], 0, 1), borne(c[1], 0, 1), borne(c[2], 0, 1), 0.62 + 0.38 * pas01(0, 0.4, t), M.cheveu, 0.6, souple ? -souple * t * t : 0, no[e], 0); }
      if (i) for (let k = 0; k < 3; k++) { const b = base + (i - 1) * 4 + k; F.i.push(b, b + 1, b + 4, b + 1, b + 5, b + 4); }
    }
  }
  // Touffes de fourrure semées sur un volume, couchées vers le bas
  function fourrure(F, e, d, boite, n, L, W, c1, c2, { zone = () => true, tombe = 0.7, seme = 5 } = {}) {
    const h = graine(seme), N = Math.round(n / (A.detail() > 1.3 ? 2.4 : 1)), g0 = A.detail() > 1.3 ? 1.5 : 1;
    for (let i = 0, g = 0; i < N && g < N * 30; g++) {
      let x = mix(boite[0], boite[3], h()), y = mix(boite[1], boite[4], h()), z = mix(boite[2], boite[5], h()), nx, ny, nz, q = d(x, y, z);
      if (abs(q) > 0.06) continue;
      for (let r = 0; r < 3; r++) {
        const ee = 0.004; nx = d(x + ee, y, z) - d(x - ee, y, z); ny = d(x, y + ee, z) - d(x, y - ee, z); nz = d(x, y, z + ee) - d(x, y, z - ee);
        const l = sqrt(nx * nx + ny * ny + nz * nz) || 1; nx /= l; ny /= l; nz /= l; q = d(x, y, z); x -= nx * q; y -= ny * q; z -= nz * q;
      }
      if (!zone(x, y, z)) continue; i++;
      const j = [(h() - 0.5) * 0.7, -tombe - h() * 0.4, (h() - 0.5) * 0.7], dir = norme([nx + j[0], ny * 0.6 + j[1], nz + j[2]]);
      plume(F, e, [x - nx * 0.004, y - ny * 0.004, z - nz * 0.004], dir, [nx, ny + 0.2, nz], L * (0.7 + h() * 0.6), W * g0 * (0.8 + h() * 0.5), -0.25, mel(c1, c2, h() * 0.35), mel(c1, c2, 0.55 + h() * 0.45), { pointe: 0.15, nerv: 0.5 });
    }
  }

  // ─── Corps, tête, cheveux ───
  const PEAU = [0.47, 0.415, 0.53], PEAU2 = [0.33, 0.265, 0.4], CHEVEUX = [0.055, 0.085, 0.16], CHEVEUX2 = [0.17, 0.28, 0.44], BOIS = [0.55, 0.42, 0.28], LIN = [0.17, 0.165, 0.2];
  function corpsNu(F, bois) { // le mannequin porte toujours un dessous : tunique courte et collant de lin
    poser(F, 'corps', f.corps, 0.0115, (x, y, z, nx, ny) => {
      if (bois) { pose(fois(BOIS, 0.8 + 0.36 * bruit(x * 26, y * 5, z * 26)), M.bois, 0.4); for (const j of [J.genou, J.coG, J.coD]) couvrir(lis(abs(long([abs(x) * (j[0] < 0 ? -1 : 1), y, z], j) - 0.052) - 0.003, 0.012) * 0.6, fois(BOIS, 0.45), M.bois, 0.3); return; }
      pose(mel(PEAU, PEAU2, 0.1 + pas01(0.45, 0.9, bruit(x * 30, y * 30, z * 30)) * 0.12 + pas01(0.1, -0.7, ny) * 0.3), M.peau, 0.4);
      const db = f.bras(x, y, z), dt = f.torse(x, y, z), t = tBras[x > 0 ? 0 : 1](x, y, z), surBras = pas01(-0.006, 0.006, dt - db) * (y > 1.1 ? 1 : 0) + (y > 0.9 && y <= 1.1 && abs(x) > 0.25 ? 1 : 0), col = sqrt((x / 1.25) ** 2 + (z - 0.01) ** 2 + ((y - 1.665) * 1.15) ** 2) - 0.088;
      const vetu = min(1, (1 - surBras) + surBras * lis((t - 0.42) * LB, 0.014)) * lis(-col, 0.012);
      couvrir(vetu, fois(LIN, 0.86 + 0.3 * grain(x, y, z, 40)), M.tissu, 0.15); couvrir(vetu * lis(-col - 0.012, 0.01), fois(LIN, 1.7), M.tissu, 0.2); couvrir(vetu * lis(y - 1.075, 0.012), fois(LIN, 0.74), M.tissu, 0.15);
    }, { boite: [-0.56, -0.01, -0.2, 0.46, 1.77, 0.3], occ: false, contraste: bois ? 1 : 0.35 });
  }
  function tete(F, bois) {
    if (bois) { poser(F, 'corps', reunir(oeuf(0, 1.865, 0, 0.083, 0.108, 0.09), cone([0, 1.7, -0.005], [0, 1.8, 0], 0.034, 0.03), anneau(0, 1.757, -0.002, 0.03, 0.013)), 0.008, (x, y, z) => { pose(fois(BOIS, 0.8 + 0.36 * bruit(x * 26, y * 5, z * 26)), M.bois, 0.45); couvrir(lis(abs(y - 1.86) - 0.002, 0.008) * (z > 0 ? 0.5 : 0) + lis(abs(x) - 0.002, 0.008) * (z > 0 ? 0.5 : 0), fois(BOIS, 0.5), M.bois, 0.3); }, { occ: false }); return; }
    poser(F, 'corps', f.tete, 0.0043, (x, y, z, nx, ny) => {
      const a = abs(x), dev = pas01(0.03, 0.055, z);
      pose(mel(PEAU, PEAU2, pas01(-0.1, -0.8, ny) * 0.5 + pas01(0.05, -0.05, z) * 0.2), M.peau, 0.5);
      couvrir(pas01(0.034, 0.0, sqrt((a - 0.05) ** 2 + (y - 1.822) ** 2)) * 0.3 * dev, [0.46, 0.27, 0.44], M.peau, 0.45); // joues
      // marques du visage : une lame prune au travers de chaque œil, et une pointe au front
      const q = (y - 1.853) / 0.074, xc = 0.0405 + 0.2 * (y - 1.853) * (y > 1.853 ? 1 : 0.45), w = 0.0175 * max(0, 1 - q * q) * (y > 1.853 ? 1 : 0.78);
      if (abs(q) < 1) couvrir(lis(abs(a - xc) - w, 0.0055) * dev * 0.82, [0.23, 0.09, 0.24], M.peau, 0.5);
      const e = sqrt(((a - 0.0355) / 0.0262) ** 2 + ((y - 1.851 - (a - 0.0355) * 0.24) / 0.0152) ** 2); couvrir(pas01(1.12, 0.86, e) * dev, [0.06, 0.035, 0.07], M.peau, 0.55); // tour des yeux
      const l = 0.0118 * (1 - (a / 0.0248) ** 2); if (a < 0.0248) couvrir(lis(abs(y - 1.794) - l, 0.0045) * pas01(0.078, 0.086, z), y > 1.794 ? [0.07, 0.135, 0.16] : [0.1, 0.19, 0.22], M.peau, 0.75); // lèvres
      couvrir(pas01(0.0062, 0.002, sqrt((a - 0.0085) ** 2 + (y - 1.8145) ** 2 + (z - 0.109) ** 2)) * 0.7, [0.14, 0.09, 0.16], M.peau, 0.3); // narines
    }, { boite: [-0.11, 1.72, -0.14, 0.11, 2.01, 0.14], occ: false, contraste: 0.25 });
    poser(F, 'corps', f.oeil, 0.0036, (x, y) => { const a = abs(x), r = sqrt(((a - 0.034) / 0.013) ** 2 + ((y - 1.851) / 0.0095) ** 2); pose(mel([0.93, 0.98, 1], [0.42, 0.58, 0.78], pas01(0.35, 1.3, r)), M.lueur, 0.9, 0.62 - 0.28 * pas01(0.4, 1.3, r)); }, { boite: [-0.07, 1.83, 0.05, 0.07, 1.875, 0.1], occ: false });
    poser(F, 'corps', f.oreille, 0.005, (x, y, z, nx, ny, nz) => { pose(mel(PEAU, PEAU2, 0.15), M.peau, 0.42); couvrir(pas01(0.2, 0.9, nz) * pas01(0.29, 0.12, abs(x)) * 0.6, [0.4, 0.25, 0.4], M.peau, 0.4); }, { boite: [-0.32, 1.78, -0.15, 0.32, 2.0, 0.04], occ: false, contraste: 0.3 });
    poser(F, 'corps', f.sourcil, 0.0038, () => pose(mel(CHEVEUX, CHEVEUX2, 0.62), M.cheveu, 0.5), { boite: [-0.14, 1.855, 0.0, 0.14, 1.955, 0.12], occ: false });
  }
  // Cheveux : 'tous', 'longs' (sous un chapeau ou un casque ouvert), 'meches' (devant, hors d'une capuche), 'dos' (casque fermé)
  function cheveux(F, mode) {
    const h = graine(23), axeTete = (p) => [0, borne(p[1], 1.86, 1.93), borne(p[1] - 1.86, -0.3, 0) * 0.12 - 0.02], alea = (k) => (h() - 0.5) * k, tein = () => { const g = 0.82 + h() * 0.4; return [fois(CHEVEUX, g), fois(CHEVEUX2, g)]; };
    if (mode === 'meches') { for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const [c1, c2] = tein(), x = 0.058 + i * 0.009; ruban(F, 'corps', [[s * x, 1.9, 0.078 - i * 0.008], [s * (x + 0.012), 1.82, 0.088 - i * 0.004], [s * (x + 0.02), 1.72, 0.1 - i * 0.004], [s * (x + 0.022 + alea(0.01)), 1.6, 0.128], [s * (x + 0.012 + alea(0.02)), 1.47 + alea(0.07), 0.142]], 0.0145, c1, c2, (p) => [p[0] * 0.4, p[1], -0.02], { souple: 0.12 }); } return; }
    const crane = oeuf(0, 1.896, -0.022, 0.0985, 0.108, 0.111), face = oeuf(0, 1.838, 0.09, 0.0745, 0.1, 0.075), pointe = lame([0, 1.98, 0.075], [0, 1.925, 0.11], [0, 0.4, 1], 0.016, 0.02, { p: 0.2, bout: 0.9 });
    if (mode === 'tous') poser(F, 'corps', (x, y, z) => { const a = abs(x); let d = retirer(crane(a, y, z), face(a, y, z), 0.012); d = max(d, 1.815 - y - max(0, z + 0.02) * 0.9); return d + 0.0022 * sin(atan2(x, z + 0.02) * 26); }, 0.0062, (x, y, z) => pose(fois(CHEVEUX, 0.8 + 0.5 * bruit(atan2(x, z) * 14, y * 6, 1)), M.cheveu, 0.55), { boite: [-0.13, 1.79, -0.16, 0.13, 2.03, 0.12], occ: false, contraste: 0.5 });
    const S = (t, p, k = 1) => [sin(t) * cos(p) * 0.103 * k, 1.896 + sin(p) * 0.114 * k, cos(t) * cos(p) * 0.115 * k - 0.022]; // point du cuir chevelu
    if (mode === 'tous') for (let i = 0; i < 25; i++) { // du front vers la nuque
      const t = (i / 24 * 2 - 1) * 1.5 + alea(0.05), [c1, c2] = tein(), cote = sin(t); ruban(F, 'corps', [S(t, 0.62 - abs(t) * 0.2, 1.0), S(t * 1.05, 1.0, 1.05), S(t * 1.25 + 0.0001, 1.28, 1.07), [cote * 0.07, 1.985, -0.082], [cote * 0.104, 1.89, -0.139], [cote * 0.1, 1.76, -0.15 + alea(0.008)], [cote * 0.084 + alea(0.02), 1.6, -0.152 + alea(0.012)], [cote * 0.06 + alea(0.03), 1.44 + alea(0.1), -0.166]], 0.0185, c1, c2, axeTete, { seg: 20, souple: 0.18 });
    }
    for (let i = 0; i < 17; i++) { // nuque et dos
      const t = PI + (i / 16 * 2 - 1) * 1.25, [c1, c2] = tein(), x = sin(t), y0 = mode === 'dos' ? 1.8 : 1.88; ruban(F, 'corps', [[x * 0.1, y0, cos(t) * 0.108 - 0.022], [x * 0.105, 1.77, cos(t) * 0.112 - 0.03], [x * 0.098, 1.67, -0.13], [x * 0.09 + alea(0.02), 1.55, -0.152 + alea(0.012)], [x * 0.07 + alea(0.035), 1.4 + alea(0.12), -0.165]], 0.0195, c1, c2, axeTete, { souple: 0.18 });
    }
    if (mode !== 'dos') for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { // autour du visage, devant puis derrière l'oreille
      const [c1, c2] = tein(), k = i / 5, haut = mode === 'tous'; const p = haut ? [[s * (0.006 + k * 0.014), 1.997 - k * 0.004, 0.052 - k * 0.055], [s * (0.052 + k * 0.012), 1.985, 0.07 - k * 0.055], [s * (0.09 + k * 0.012), 1.925, 0.07 - k * 0.058]] : [[s * (0.082 + k * 0.012), 1.9, 0.06 - k * 0.05]];
      const der = i > 3; ruban(F, 'corps', [...p, [s * (0.1 + k * 0.012), 1.85, 0.058 - k * 0.07], [s * (0.1 + k * 0.016), 1.77, 0.052 - k * 0.09], [s * (0.096 + k * 0.012 + alea(0.01)), 1.68, der ? -0.075 : 0.066 - k * 0.03], [s * (0.09 + alea(0.02)), 1.56 + alea(0.05) + k * 0.03, der ? -0.13 : 0.108]], 0.0165, c1, c2, (q) => [q[0] * 0.25, q[1], -0.02], { seg: 16, souple: 0.1 });
    }
  }

  // ─── Torse ───
  // bord() : négatif sur la pièce, nul aux ouvertures (col, emmanchures, bas)
  function torse(F, P, o) {
    const { col = 'rond', manche = 0.42, bas = 0.93, ep = 0.0135, basque = 0, sangles = false, lacets = false, plates = 0, ecailles = false, robe = false, motif = M.cuir, lustre = 0.36, colHaut = 0, panneau = true } = o, larg = 0.0175;
    const rond = oeuf(0, 1.7, 0.012, 0.108, 0.102, 0.12), vv = lame([0, 1.67, 0.1], [0, 1.475, 0.13], [0, 0, 1], 0.06, 0.09, { p: 0.12, bout: 1 }), cou = col === 'v' ? (x, y, z) => unir(rond(x, y, z), vv(x, y, z), 0.02) : rond;
    const bord = (x, y, z) => { let e = max(bas - y, -cou(x, y, z)); if (y > 1.05 && f.bras(x, y, z) < f.torse(x, y, z) + 0.012) e = max(e, (tBras[x > 0 ? 0 : 1](x, y, z) - manche) * LB); return e; };
    const sg = (x, y) => min(abs(x + (y - 1.4)), abs(-x + (y - 1.4))) * 0.707;
    // coutures : deux verticales devant, un empiècement aux épaules, les flancs
    const coutures = (x, y, z) => { const a = abs(x); return min(z > -0.02 ? abs(a - 0.066 - (y - 1.3) * 0.05) : 9, abs(y - 1.53 + a * 0.3), abs(a - 0.13) + (abs(z) > 0.05 ? 9 : 0)); };
    const epais = (x, y, z, e) => {
      let q = ep + pas01(-larg - 0.004, -larg + 0.006, e) * 0.0062;
      if (plates && y < 1.5) { const u = (y - bas) * plates, r = u - floor(u); q += (1 - r) * 0.0095 * pas01(1, 0.86, r); }
      if (ecailles) { const t = atan2(x, z) * 9, r = y * 40, i = floor(r), w = abs(((t + (i % 2) * 0.5) % 1 + 1) % 1 - 0.5) * 2; q += 0.007 * (1 - (r - i)) * (1 - w * 0.6); }
      if (sangles && y > 1.12) q += 0.0068 * pas01(0.0175, 0.0105, sg(x, y));
      if (panneau && !plates && !ecailles) q -= 0.0036 * pas01(0.0085, 0.001, coutures(x, y, z));
      return q + 0.0035 * (bruit(x * 16, y * 16, z * 16) - 0.5);
    };
    const base = (x, y, z) => { const a = abs(x); let d = unir(f.torse(x, y, z), f.bras(x, y, z), 0.045); if (y < 1.02) d = unir(d, f.jambe(a, y, z), 0.06); return d; };
    const d = (x, y, z) => { const b = base(x, y, z); if (b > 0.09) return b - 0.03; const e = bord(x, y, z); return croiser(b - epais(x, y, z, e), e, 0.005); };
    poser(F, 'chest', d, 0.0076, (x, y, z) => {
      const e = bord(x, y, z), n = grain(x, y, z, 22), a = abs(x), cou2 = coutures(x, y, z);
      let c = mel(P.a, P.b, pas01(0.5, 0.95, n) * 0.35); if (ecailles) c = mel(c, P.o, 0.2 + n * 0.2);
      pose(fois(c, (0.8 + n * 0.3) * mix(0.8, 1.08, pas01(1.05, 1.5, y))), ecailles ? M.ecaille : motif, ecailles ? 0.6 : lustre);
      if (panneau && !plates && !ecailles) { const dedans = lis(a - 0.066 - (y - 1.3) * 0.05, 0.01) * (z > 0 ? 1 : 0) * lis(y - 1.53 + a * 0.3, 0.01); couvrir(dedans * 0.55, robe ? mel(P.b, P.a, 0.25) : mel(P.a, P.s, 0.45), motif, lustre); couvrir(lis(cou2 - 0.0028, 0.008) * 0.85, P.s, motif, 0.2); }
      if (robe && z > 0) { const u = ((y * 15) % 1 + 1) % 1 - 0.5, lo = abs(x) * 15 + abs(u) * 1.0; couvrir(lis(abs(lo - 0.42) - 0.05, 0.16) * lis(a - 0.045, 0.012) * lis(y - 1.5, 0.02) * 0.9, P.m, M.metal, 0.5); }
      if (plates && y < 1.5) { const u = (y - bas) * plates, r = u - floor(u); couvrir(pas01(0.24, 0.06, r) * 0.85, P.m, M.metal, 0.6); couvrir(pas01(0.88, 1, r) * 0.8, P.s, motif, 0.2); }
      if (sangles && y > 1.12) { const q = sg(x, y); couvrir(lis(q - 0.0135, 0.008), fois(P.b, 0.85 + n * 0.25), M.cuir, 0.45); couvrir(lis(abs(q - 0.0095) - 0.0012, 0.004) * 0.6, P.s, M.cuir, 0.3); }
      couvrir(lis(-larg * 1.45 - e, 0.008) * 0.75, P.s, motif, 0.25); couvrir(lis(-larg - e, 0.008), fois(P.m, 0.86 + n * 0.26), M.metal, 0.62);
    }, { boite: [-0.36, bas - 0.03, -0.2, 0.36, 1.68, 0.2] });
    if (colHaut) { // col montant évasé, ouvert devant
      const ouv = oeuf(0, 1.68, 0.1, 0.045, 0.14, 0.07), hautC = (z) => 1.6 + colHaut * (0.6 + 0.4 * pas01(0.08, -0.08, z));
      poser(F, 'chest', (x, y, z) => { const r = 0.068 + (y - 1.585) * 0.36, q = abs(sqrt(x * x + (z + 0.012) ** 2 * 0.9) - r) - 0.0068; return croiser(max(q, 1.57 - y, y - hautC(z)), -ouv(x, y, z), 0.006); }, 0.0064, (x, y, z) => { pose(fois(P.b, 0.84 + grain(x, y, z, 20) * 0.3), motif, 0.35); couvrir(max(lis(hautC(z) - 0.015 - y, 0.007), lis(ouv(x, y, z) - 0.013, 0.007)), P.m, M.metal, 0.6); });
    }
    if (sangles) poser(F, 'chest', reunir(evider(pave(0, 1.4, 0.129, 0.024, 0.024, 0.009, 0.005), pave(0, 1.4, 0.14, 0.012, 0.012, 0.012, 0.003)), pave(0.058, 1.342, 0.118, 0.013, 0.013, 0.01, 0.004), pave(-0.058, 1.458, 0.118, 0.013, 0.013, 0.01, 0.004)), 0.005, () => pose(P.m, M.metal, 0.85));
    if (lacets) { const l = []; for (let i = 0; i < 5; i++) { const y = 1.455 - i * 0.05, z = 0.124 - abs(i - 0.6) * 0.0045; l.push(cone([-0.024, y, z], [0.024, y - 0.026, z], 0.0038, 0.0038), cone([0.024, y, z], [-0.024, y - 0.026, z], 0.0038, 0.0038)); } poser(F, 'chest', reunir(...l), 0.0046, () => pose(P.o, M.cuir, 0.4)); }
    if (basque) for (let i = 0; i < 6; i++) { // pans de cuir sous la ceinture
      const t0 = (i + 0.5) / 6 * PI * 2, w = 0.47;
      nappe(F, 'chest', (u, v) => { const t = t0 + u * w * (1 - v * 0.12), r = 1 + v * 0.32; return [sin(t) * 0.182 * r, 1.085 - v * basque + abs(u) ** 3 * 0.022 * v, cos(t) * 0.152 * r - 0.006]; }, 14, 12, (u, v, p) => { const n = grain(p[0], p[1], p[2], 24), b = max((abs(u) - 0.84) * 0.09, (v - 0.86) * basque); pose(fois(mel(P.a, P.b, i % 2 * 0.55), 0.8 + n * 0.32), motif, 0.35); couvrir(lis(-b - 0.007, 0.006) * 0.7, P.s, motif, 0.2); couvrir(lis(-b, 0.006), P.m, M.metal, 0.6); return 0.55 + 0.45 * v; }, (u, v) => v * 0.22);
    }
    if (robe) { jupe(F, 'chest', P, { haut: 1.1, bas: 0.055, ouvre: o.ouvre ?? 0.16, motif }); manchesLarges(F, P, motif); }
  }
  function jupe(F, e, P, { haut, bas, ouvre, motif, plis = 11 }) { // longue, à plis, fendue devant
    const H = haut - bas, fente = (v) => ouvre * (0.35 + 1.5 * v);
    nappe(F, e, (u, v) => {
      const t = PI + u * (PI - fente(v)), w = v ** 0.8, rx = 0.176 + 0.155 * w, rz = 0.147 + 0.17 * w, r = 1 / sqrt((sin(t) / rx) ** 2 + (cos(t) / rz) ** 2) + (0.004 + 0.022 * v) * sin(t * plis + 0.6 * sin(t * 2)) + 0.006 * v * sin(t * 23);
      return [sin(t) * r, haut - v * H + 0.012 * v * sin(t * plis), cos(t) * r - 0.01 - v * 0.02];
    }, 128, 44, (u, v, p) => {
      const t = PI + u * (PI - fente(v)), n = grain(p[0], p[1], p[2], 18), pli = 0.5 + 0.5 * sin(t * plis + 0.6 * sin(t * 2)), bv = (1 - v) * H, bu = (1 - abs(u)) * 0.62;
      pose(fois(mel(P.a, P.s, 0.34 * v + 0.2 * (1 - pli)), 0.84 + n * 0.28), motif, 0.22);
      const lo = abs(((t * 5.5) % 1 + 1) % 1 - 0.5) * 0.14 + abs(bv - 0.105); couvrir(lis(abs(lo - 0.03) - 0.0045, 0.008) * 0.85, P.m, M.metal, 0.45); // galon brodé
      couvrir(lis(min(bv, bu) - 0.05, 0.007) * 0.7, P.s, motif, 0.2); couvrir(lis(min(bv, bu) - 0.038, 0.007), fois(P.b, 0.9 + n * 0.2), motif, 0.3); couvrir(lis(min(bv, bu) - 0.012, 0.007), P.m, M.metal, 0.55); return 0.45 + 0.3 * pli + 0.25 * v;
    }, (u, v) => v * v * 0.4);
  }
  function manchesLarges(F, P, motif) { // manches évasées au coude
    for (const [a, b] of [[J.epG, J.coG], [J.epD, J.coD]]) { const d = norme([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), s = norme(vect(d, [0, 0, 1])), m = vect(s, d); nappe(F, 'chest', (u, v) => { const t = u * PI, r = 0.056 + 0.045 * v * v, q = 0.62 + v * 0.5, bas = v * v * 0.03 * (0.5 - 0.5 * cos(t)); return [0, 1, 2].map((k) => a[k] + (b[k] - a[k]) * q + (s[k] * cos(t) + m[k] * sin(t)) * r - (k === 1 ? bas : 0)); }, 28, 12, (u, v, p) => { pose(fois(mel(P.a, P.s, 0.2 * v), 0.84 + grain(p[0], p[1], p[2], 22) * 0.28), motif, 0.22); couvrir(lis(0.72 - v, 0.1), P.b, motif, 0.3); couvrir(lis(0.9 - v, 0.08), P.m, M.metal, 0.55); return 0.6 + 0.4 * v; }, (u, v) => v * v * 0.2); }
  }
  const COL_FOURRURE = (x, y, z) => { const r = sqrt((x / 1.42) ** 2 + (z + 0.022) ** 2) - 0.096; return sqrt(r * r + ((y - 1.592 + 0.32 * abs(x) * 0.55 + z * 0.12) * 0.9) ** 2) - 0.03; };
  const collierPlumes = (F, P, c2) => { for (let r = 0; r < 3; r++) { const n = 24 - r * 3; for (let i = 0; i < n; i++) { const t = (i + (r % 2) * 0.5) / n * PI * 2, c = cos(t), s = sin(t), R = 0.092 + r * 0.02; plume(F, 'chest', [s * R * 1.5, 1.612 - r * 0.017 - abs(s) * 0.02, c * R - 0.014], [s * 0.95, -0.95 + r * 0.12, c * 0.8], [s * 0.6, 0.8, c * 0.6], 0.115 - r * 0.012, 0.0175, -0.35, mel(P.s, P.b, 0.4), c2(r, i), { pointe: 0.6 }); } } };
  const TORSES = {
    tunique: (F, P) => torse(F, P, { sangles: true, basque: 0.14, manche: 0.5 }),
    cuirasse: (F, P) => torse(F, P, { col: 'v', lacets: true, basque: 0.17, manche: 0.3, colHaut: 0.08 }),
    etreinte: (F, P) => torse(F, P, { colHaut: 0.065, sangles: true, basque: 0.18, manche: 0.55 }),
    harnais: (F, P) => torse(F, P, { plates: 13, manche: 0.06, basque: 0.11, col: 'rond' }),
    ecailles: (F, P) => torse(F, P, { ecailles: true, manche: 0.34, basque: 0.13, col: 'v' }),
    feuilles: (F, P) => {
      torse(F, P, { col: 'v', manche: 0.1, basque: 0.13 });
      for (let i = 0; i < 7; i++) for (const s of [-1, 1]) { const y = 1.53 - i * 0.06, x = s * (0.05 + 0.03 * (i % 2)); plume(F, 'chest', [x, y, 0.113 - abs(i - 1.5) * 0.004], [s * 0.35, -1, 0.1], [0, 0, 1], 0.12, 0.034, 0.1, mel(P.a, P.s, 0.4), mel(P.a, P.o, 0.5), { motif: M.cuir, pointe: 0.4 }); }
    },
    fourrure: (F, P) => { torse(F, P, { lacets: true, manche: 0.24, basque: 0.15 }); fourrure(F, 'chest', COL_FOURRURE, [-0.19, 1.5, -0.15, 0.19, 1.66, 0.13], 420, 0.058, 0.0085, mel(P.o, [0.42, 0.38, 0.35], 0.5), mel(P.o, [0.86, 0.83, 0.78], 0.6)); },
    plumes: (F, P) => { torse(F, P, { lacets: true, manche: 0.2, basque: 0.16 }); collierPlumes(F, P, (r) => mel(P.o, P.a, r * 0.3)); },
    robe: (F, P) => torse(F, P, { robe: true, col: 'v', manche: 1.02, colHaut: 0.055, motif: M.tissu, lustre: 0.2, bas: 1.0 }),
    bosquet: (F) => { // palier de raid du druide : écorce, plumes sarcelle, gemmes violettes
      const Q = BOSQUET; torse(F, Q, { col: 'v', manche: 0.35, robe: true, ouvre: 0.34, bas: 0.98, lustre: 0.3 }); collierPlumes(F, Q, (r, i) => mel(Q.b, Q.g2, 0.3 + (i % 3) * 0.35));
      poser(F, 'chest', reunir(oeuf(0, 1.485, 0.128, 0.02, 0.028, 0.014), miroir(oeuf(0.062, 1.3, 0.112, 0.011, 0.018, 0.01))), 0.0048, () => pose(Q.g, M.lueur, 0.95, 0.6)); poser(F, 'chest', miroir(tube([[0.02, 1.455, 0.128], [0.055, 1.42, 0.13], [0.09, 1.37, 0.114], [0.085, 1.3, 0.102], [0.05, 1.255, 0.112]], 0.0115, 0.005)), 0.0056, (x, y, z) => pose(fois(Q.m, 0.8 + 0.4 * bruit(x * 50, y * 20, z * 50)), M.bois, 0.45));
    },
  };
  const BOSQUET = { a: [0.2, 0.155, 0.13], b: [0.075, 0.2, 0.215], o: [0.5, 0.49, 0.41], s: [0.055, 0.05, 0.055], g: [0.56, 0.24, 0.88], g2: [0.12, 0.38, 0.38], m: [0.5, 0.45, 0.33] };

  // ─── Jambes ───
  function jambes(F, P, { ep = 0.0118, lacets = false, genou = false, motif = M.cuir, bouffant = 0, poils = false } = {}) {
    const base = (x, y, z) => unir(f.torse(x, y, z), f.jambe(abs(x), y, z), 0.045), cote = (x, y, z) => (abs(x) > jambeX(y) ? abs(z - 0.004) : 9), dg = (x, y) => sqrt(((y - 0.54) * 0.85) ** 2 + (abs(x) - 0.113) ** 2);
    const d = (x, y, z) => {
      const b = base(x, y, z); if (b > 0.08) return b - 0.03; let q = ep + 0.0045 * (bruit(x * 13, y * 20, z * 13) - 0.5) + bouffant * pas01(0.42, 0.6, y) * pas01(0.98, 0.8, y);
      q += 0.0032 * sin(y * 95 + 9 * bruit(x * 9, y * 9, z * 9)) * (pas01(0.09, 0.0, abs(y - 0.44)) + pas01(0.06, 0, abs(y - 0.93))) * 0.8; q += 0.0045 * pas01(0.018, 0.009, cote(x, y, z)); if (genou && z > 0) q += 0.0105 * pas01(0.066, 0.05, dg(x, y));
      return croiser(b - q, max(y - 1.1, 0.13 - y), 0.004);
    };
    poser(F, 'leg', d, 0.0092, (x, y, z) => {
      const n = grain(x, y, z, 20), c = cote(x, y, z); pose(fois(mel(P.a, P.b, pas01(0.55, 0.95, n) * 0.35), (0.78 + n * 0.32) * mix(0.82, 1.06, pas01(0.3, 0.9, y))), motif, motif === M.tissu ? 0.2 : 0.36);
      couvrir(lis(abs(abs(x) - jambeX(y) - 0.0) - 0.0018, 0.006) * (z > 0 ? 0.5 : 0), P.s, motif, 0.2); // pli du devant
      if (genou && z > 0) { const g = dg(x, y); couvrir(lis(g - 0.058, 0.009), fois(mel(P.b, P.a, 0.35), 0.8 + n * 0.3), M.cuir, 0.45); couvrir(lis(abs(g - 0.057) - 0.0045, 0.007), P.m, M.metal, 0.6); }
      couvrir(lis(c - 0.02, 0.008) * 0.7, P.s, motif, 0.2); couvrir(lis(c - 0.0115, 0.008), fois(lacets ? P.b : P.m, 0.86 + n * 0.22), lacets ? M.cuir : M.metal, 0.45); couvrir(lis(1.066 - y, 0.01), P.b, M.cuir, 0.4);
    }, { boite: [-0.23, 0.1, -0.17, 0.23, 1.13, 0.17] });
    if (poils) fourrure(F, 'leg', (x, y, z) => base(x, y, z) - ep, [-0.22, 0.4, -0.16, 0.22, 1.02, 0.16], 700, 0.078, 0.0115, mel(P.b, P.s, 0.3), mel(P.a, P.o, 0.55), { tombe: 1.5 });
  }
  function sarong(F, P) { // pan devant, pan derrière, bordés et brodés
    for (const s of [1, -1]) {
      const w = s > 0 ? 0.108 : 0.155, L = s > 0 ? 0.68 : 0.64;
      nappe(F, 'leg', (u, v) => [u * w * (1 - v * 0.12 + (s < 0 ? 0.25 * v : 0)) * s, 1.075 - v * L + (s > 0 ? 0.055 * u * u * v : 0), s * (0.142 + 0.03 * v + 0.012 * sin(v * 5) * v) + 0.01 * v * sin(u * 7) - (s < 0 ? 0.012 : 0) - s * u * u * 0.03], 24, 34, (u, v, p) => {
        const n = grain(p[0], p[1], p[2], 24), b = min((1 - abs(u)) * w, (1 - v) * L * 1.0), q = ((v * 6 - abs(u) * 0.75) % 1 + 1) % 1, m = abs(q - 0.5); pose(fois(mel(P.a, P.s, 0.3 * v), 0.82 + n * 0.3), M.tissu, 0.25);
        couvrir(lis(m - 0.075, 0.07) * 0.9, P.g, M.tissu, 0.3); couvrir(lis(abs(m - 0.17) - 0.02, 0.05) * 0.8, P.m, M.metal, 0.5); couvrir(lis(b - 0.03, 0.007) * 0.7, P.s, M.tissu, 0.2); couvrir(lis(b - 0.0165, 0.007), P.m, M.metal, 0.6); return 0.6 + 0.4 * v;
      }, (u, v) => v * 0.55);
    }
  }
  const JAMBES = {
    pantalon: (F, P) => jambes(F, P, { genou: true }), etoffe: (F, P) => jambes(F, P, { motif: M.tissu, bouffant: 0.02 }), fourrure: (F, P) => jambes(F, P, { poils: true }),
    lacees: (F, P) => { jambes(F, P, { lacets: true }); const l = []; for (let i = 0; i < 9; i++) { const y = 0.93 - i * 0.055, x = jambeX(y) + mix(0.082, 0.056, i / 9) + 0.015; l.push(cone([x, y, -0.016], [x - 0.001, y - 0.02, 0.022], 0.004, 0.004), cone([x, y, 0.022], [x - 0.001, y - 0.02, -0.016], 0.004, 0.004)); } poser(F, 'leg', miroir(reunir(...l)), 0.005, () => pose(P.g, M.cuir, 0.4)); },
    sarong: (F, P) => { jambes(F, { ...P, a: mel(P.a, P.s, 0.55) }, { motif: M.tissu }); sarong(F, P); }, bosquet: (F) => jambes(F, BOSQUET, { genou: true, lacets: true }),
  };

  // ─── Pieds, mains, poignets, taille ───
  function bottes(F, P, { haut = 0.44, revers = 0.05, poils = false, pointu = false, sangles = 0, bosquet = false } = {}) {
    const elfe = pointu ? tube([[0.163, 0.03, 0.135], [0.172, 0.035, 0.18], [0.177, 0.062, 0.208], [0.176, 0.09, 0.2]], 0.023, 0.007) : null, zs = (i) => haut - revers - 0.05 - i * 0.078, bande = (y, z, i) => abs(y - zs(i) + z * 0.15);
    const base = (a, y, z) => { let d = unir(f.jambe(a, y, z), f.pied(a, y, z), 0.035); if (elfe) d = unir(d, elfe(a, y, z), 0.02); return d; };
    const d = (x, y, z) => {
      const b = base(abs(x), y, z); if (b > 0.09) return b - 0.04; let q = 0.0155 + pas01(haut - revers - 0.014, haut - revers + 0.004, y) * 0.0125 + pas01(haut - revers, haut, y) * 0.015 + 0.004 * (bruit(x * 15, y * 18, z * 15) - 0.5);
      q += 0.0042 * sin(y * 100 + 8 * bruit(x * 9, y * 9, z * 9)) * pas01(0.09, 0.0, abs(y - 0.16)) + 0.007 * pas01(0.028, 0.016, y); for (let i = 0; i < sangles; i++) q += 0.0062 * pas01(0.0165, 0.0095, bande(y, z, i)); return croiser(b - q, max(y - haut - (z > 0 ? 0.018 : 0) * pas01(-0.02, 0.05, z), -y), 0.003);
    };
    poser(F, 'foot', d, 0.0084, (x, y, z) => {
      const n = grain(x, y, z, 22), h = haut + 0.018 * pas01(-0.02, 0.05, z) - y; pose(fois(mel(P.a, P.s, pas01(0.16, 0.03, y) * 0.5), 0.78 + n * 0.36), M.cuir, 0.4);
      couvrir(lis(abs(abs(x) - jambeX(y)) - 0.002, 0.007) * (z < 0 ? 0.7 : 0), P.s, M.cuir, 0.2); for (let i = 0; i < sangles; i++) { const b = bande(y, z, i); couvrir(lis(b - 0.0125, 0.007), fois(P.b, 0.85 + n * 0.25), M.cuir, 0.5); couvrir(lis(max(b - 0.0125, abs(abs(x) - jambeX(y) - 0.012) - 0.013), 0.006) * (z > 0.02 ? 1 : 0), P.m, M.metal, 0.85); }
      couvrir(lis(haut - revers - 0.004 - y, 0.009), fois(poils ? mel(P.o, [0.6, 0.55, 0.5], 0.4) : P.b, 0.82 + n * 0.28), poils ? M.poil : M.cuir, 0.35); if (!poils) couvrir(lis(h - 0.014, 0.007), P.m, M.metal, 0.6); couvrir(lis(y - 0.021, 0.007), fois(P.s, 0.7), M.cuir, 0.2);
    }, { boite: [-0.23, -0.01, -0.14, 0.23, haut + 0.05, 0.25] });
    if (poils) fourrure(F, 'foot', (x, y, z) => base(abs(x), y, z) - 0.034, [-0.23, haut - revers, -0.13, 0.23, haut + 0.005, 0.13], 260, 0.052, 0.0088, mel(P.o, [0.42, 0.37, 0.32], 0.5), mel(P.o, [0.85, 0.81, 0.75], 0.6), { tombe: 1.1 });
    if (bosquet) { const x0 = jambeX(haut); for (const s of [-1, 1]) for (let i = 0; i < 8; i++) { const t = (i / 7 - 0.5) * 4.4; plume(F, 'foot', [s * x0 + sin(t) * 0.066, haut - 0.01, cos(t) * 0.066 - 0.012], [sin(t) * 0.55, 0.45 - (i % 2) * 1.3, cos(t) * 0.55], [sin(t), 0.2, cos(t)], 0.105, 0.019, -0.2, P.s, mel(P.b, P.g2, (i % 3) / 2), { pointe: 0.5 }); } poser(F, 'foot', miroir(oeuf(x0, haut - 0.03, 0.082, 0.014, 0.021, 0.012)), 0.0048, () => pose(P.g, M.lueur, 0.95, 0.55)); }
  }
  const PIEDS = {
    bottes: (F, P) => bottes(F, P, { sangles: 2 }), fourrees: (F, P) => bottes(F, P, { poils: true, sangles: 2, revers: 0.065, haut: 0.43 }), revers: (F, P) => bottes(F, P, { revers: 0.085, haut: 0.45 }),
    souliers: (F, P) => bottes(F, P, { haut: 0.21, revers: 0.03, sangles: 1 }), elfiques: (F, P) => bottes(F, P, { pointu: true, haut: 0.32, revers: 0.055 }), bosquet: (F) => bottes(F, BOSQUET, { haut: 0.43, sangles: 1, bosquet: true }),
  };
  function gants(F, P, { debut = 0.6, evase = 0.024, griffes = false, plaque = false, motif = M.cuir, plumes = false } = {}) {
    const t = (x, y, z) => tAvant[x > 0 ? 0 : 1](x, y, z);
    const d = (x, y, z) => { const m = f.main(x, y, z), b = min(m, f.bras(x, y, z)); if (b > 0.08) return b - 0.035; if (y > 1.36) return 0.1; const q = t(x, y, z), k = pas01(debut + 0.26, debut, q); return croiser(unir(m - 0.0072, f.bras(x, y, z) - 0.0105 - evase * k - pas01(0.038, 0.022, (q - debut) * LA) * 0.0048, 0.012), (debut - q) * LA, 0.004); };
    poser(F, 'hand', d, 0.0058, (x, y, z) => { const q = (t(x, y, z) - debut) * LA, n = grain(x, y, z, 30); pose(fois(P.a, 0.76 + n * 0.36), motif, motif === M.tissu ? 0.2 : 0.42); couvrir(lis(q - 0.088, 0.014), fois(P.b, 0.8 + n * 0.32), motif, 0.35); couvrir(lis(abs(q - 0.088) - 0.0035, 0.006), P.m, M.metal, 0.6); couvrir(lis(q - 0.026, 0.007), fois(P.m, 0.88 + n * 0.2), M.metal, 0.62); }, { boite: [-0.56, 0.92, -0.06, 0.43, 1.33, 0.28] });
    if (plaque) poser(F, 'hand', reunir(oeuf(0.398, 1.045, 0.076, 0.012, 0.037, 0.031), oeuf(-0.446, 1.2, 0.176, 0.021, 0.031, 0.031)), 0.0052, (x, y, z) => pose(fois(P.m, 0.86 + grain(x, y, z, 30) * 0.24), M.metal, 0.75));
    if (griffes) { const l = []; for (let i = 0; i < 4; i++) { const dz = (i - 1.5) * 0.017; l.push(cone([0.352, 0.944, 0.094 + dz], [0.328, 0.902, 0.11 + dz * 1.2], 0.0078, 0.0014)); const h = 1.209 - i * 0.0205; l.push(cone([-0.487, h, 0.234], [-0.452, h - 0.014, 0.266], 0.0078, 0.0014)); } poser(F, 'hand', reunir(...l), 0.0042, () => pose([0.62, 0.57, 0.47], M.os, 0.7)); }
    if (plumes) for (let i = 0; i < 9; i++) { const a = i / 9 * PI * 2; for (const s of [0, 1]) { const p0 = s ? J.coD : J.coG, p1 = s ? J.poD : J.poG, c = [0, 1, 2].map((k) => mix(p0[k], p1[k], debut + 0.02)), ax = norme([0, 1, 2].map((k) => p0[k] - p1[k])), r1 = norme(vect(ax, [0, 0, 1])), r2 = vect(ax, r1), o = [0, 1, 2].map((k) => r1[k] * cos(a) + r2[k] * sin(a)); plume(F, 'hand', [0, 1, 2].map((k) => c[k] + o[k] * 0.052), [0, 1, 2].map((k) => ax[k] + o[k] * 0.55), o, 0.09, 0.0165, 0.15, P.s, mel(P.b, P.g2, (i % 3) / 2), { pointe: 0.5 }); } }
  }
  const MAINS = { gants: (F, P) => gants(F, P, { plaque: true }), griffes: (F, P) => gants(F, P, { griffes: true, evase: 0.028 }), etoffe: (F, P) => gants(F, P, { motif: M.tissu, evase: 0.032, debut: 0.55 }), bosquet: (F) => gants(F, BOSQUET, { griffes: true, evase: 0.024, plumes: true }) };
  function brassards(F, P, { poils = false, motif = M.cuir, bandes = 1 } = {}) {
    const t = (x, y, z) => tAvant[x > 0 ? 0 : 1](x, y, z), a = 0.08, b = 0.56, bout = (q) => max((a - q) * LA, (q - b) * LA);
    const d = (x, y, z) => { const m = f.bras(x, y, z); if (m > 0.08) return m - 0.035; if (y > 1.42) return 0.1; const q = t(x, y, z), e = bout(q); return croiser(m - 0.0142 - 0.01 * pas01(b, a, q) - pas01(-0.022, -0.012, e) * 0.0062 - 0.0042 * bandes * pas01(0.06, 0.035, abs(q - 0.32)), e, 0.004); };
    poser(F, 'wrist', d, 0.006, (x, y, z) => { const q = t(x, y, z), e = bout(q), n = grain(x, y, z, 26); pose(fois(P.a, 0.76 + n * 0.38), motif, 0.45); if (bandes) { couvrir(lis(abs(q - 0.32) * LA - 0.014, 0.007), fois(P.b, 0.85 + n * 0.25), M.cuir, 0.45); couvrir(lis(abs(abs(q - 0.32) * LA - 0.013) - 0.0015, 0.005) * 0.7, P.s, M.cuir, 0.2); } couvrir(lis(-0.0225 - e, 0.006) * 0.6, P.s, motif, 0.2); couvrir(lis(-0.0155 - e, 0.006), P.m, M.metal, 0.65); }, { boite: [-0.5, 1.08, -0.13, 0.42, 1.42, 0.18] });
    if (poils) fourrure(F, 'wrist', (x, y, z) => f.bras(x, y, z) - 0.024, [-0.48, 1.1, -0.13, 0.42, 1.42, 0.17], 300, 0.042, 0.0078, P.b, mel(P.o, [0.8, 0.76, 0.7], 0.4), { zone: (x, y, z) => { const q = t(x, y, z); return q > 0.04 && (q < 0.18 || (q > 0.46 && q < 0.6)); }, tombe: 0.4 });
  }
  const POIGNETS = { brassards: (F, P) => brassards(F, P), fourrure: (F, P) => brassards(F, P, { poils: true }), etoffe: (F, P) => brassards(F, P, { motif: M.tissu }), bosquet: (F) => brassards(F, BOSQUET) };
  function ceinture(F, P, { boucle = 'ronde', plates = 0, pans = 0, haut = 0.05, bourse = true, gemme = false } = {}) {
    const y0 = 1.082, d0 = (x, y, z) => unir(f.torse(x, y, z), y < 1.05 ? f.jambe(abs(x), y, z) : 9, 0.045), demi = haut / 1.4, sec = (x, z) => { const t = atan2(x, z) * plates / (2 * PI) + 0.5; return abs(t - floor(t) - 0.5); }, zb = 0.156;
    poser(F, 'waist', (x, y, z) => { const b = d0(x, y, z); if (b > 0.09) return b - 0.05; const e = abs(y - y0 + 0.048 * z) - demi; let q = 0.036; if (plates) q += mix(0.01, -0.004, pas01(0.38, 0.46, sec(x, z))); else q += pas01(-0.015, -0.008, e) * 0.0048; return croiser(b - q, e, 0.004); }, 0.0072, (x, y, z) => {
      const n = grain(x, y, z, 24), e = abs(y - y0 + 0.048 * z) - demi; if (plates) { const q = sec(x, z); pose(fois(P.a, 0.85 + n * 0.25), M.metal, 0.75); couvrir(max(lis(0.31 - q, 0.05), lis(-0.0125 - e, 0.006)), P.m, M.metal, 0.8); couvrir(lis(0.425 - q, 0.03), P.s, M.cuir, 0.2); } else { pose(fois(P.a, 0.76 + n * 0.36), M.cuir, 0.42); couvrir(lis(-0.0125 - e, 0.007), fois(P.b, 0.85 + n * 0.25), M.cuir, 0.45); couvrir(lis(abs(e + 0.0145) - 0.0012, 0.005) * 0.7, P.s, M.cuir, 0.2); }
    }, { boite: [-0.25, 1.0, -0.2, 0.25, 1.17, 0.2] });
    if (boucle === 'ronde') poser(F, 'waist', reunir((x, y, z) => { const r = sqrt(x * x + (y - 1.075) ** 2) - 0.033; return sqrt(r * r + (z - zb) ** 2) - 0.0092; }, oeuf(0, 1.075, zb, 0.019, 0.019, 0.013)), 0.0048, (x, y) => { pose(P.m, M.metal, 0.88); couvrir(lis(sqrt(x * x + (y - 1.075) ** 2) - 0.021, 0.005), gemme ? P.g : P.s, gemme ? M.lueur : M.metal, 0.85, gemme ? 0.32 : 0); });
    if (boucle === 'carree') poser(F, 'waist', evider(pave(0, 1.075, zb, 0.037, 0.032, 0.0105, 0.006), pave(0, 1.075, zb, 0.022, 0.018, 0.03, 0.003)), 0.005, () => pose(P.m, M.metal, 0.88));
    if (boucle === 'ecu') { const c = (x, y) => max(abs(x) * 0.86 + max(0, 1.075 - y) * 0.62 - 0.048, y - 1.128 - abs(x) * 0.25); poser(F, 'waist', (x, y, z) => max(abs(z - zb + 0.002 + abs(x) * 0.25) - 0.012, c(x, y), 0.99 - y), 0.0052, (x, y) => { pose(P.g, M.metal, 0.8); couvrir(lis(-0.0125 - c(x, y), 0.006), P.m, M.metal, 0.88); }); }
    if (bourse) poser(F, 'waist', reunir(pave(0.16, 1.03, 0.072, 0.031, 0.033, 0.023, 0.012), pave(0.16, 1.05, 0.079, 0.034, 0.016, 0.025, 0.01)), 0.0066, (x, y, z) => { pose(fois(P.a, 0.72 + grain(x, y, z, 30) * 0.4), M.cuir, 0.4); couvrir(lis(1.036 - y, 0.008), P.b, M.cuir, 0.45); couvrir(lis(sqrt((x - 0.16) ** 2 + (y - 1.043) ** 2) - 0.006, 0.005) * (z > 0.09 ? 1 : 0), P.m, M.metal, 0.8); });
    for (let i = 0; i < pans; i++) { const x0 = pans === 1 ? 0 : (i - (pans - 1) / 2) * 0.09, w = 0.031; nappe(F, 'waist', (u, v) => [x0 + u * w * (1 + v * 0.35), 1.06 - v * 0.35, 0.165 + 0.03 * v + 0.006 * sin(u * 4 + v * 6) - abs(x0) * 0.25], 12, 24, (u, v, p) => { pose(fois(P.a, 0.84 + grain(p[0], p[1], p[2], 30) * 0.28), M.tissu, 0.3); couvrir(lis(min((1 - abs(u)) * w, (1 - v) * 0.35) - 0.0095, 0.006), P.m, M.metal, 0.55); return 0.7 + v * 0.3; }, (u, v) => v * 0.7); }
  }
  const TAILLES = {
    cuir: (F, P) => ceinture(F, P, { boucle: 'ronde' }), boucle: (F, P) => ceinture(F, P, { boucle: 'carree' }), corde: (F, P) => ceinture(F, P, { haut: 0.036, boucle: 'ronde', pans: 2, bourse: false }),
    plates: (F, P) => ceinture(F, P, { plates: 14, boucle: 'carree', bourse: false }), ecu: (F, P) => ceinture(F, P, { boucle: 'ecu', bourse: false, pans: 1 }), gemme: (F, P) => ceinture(F, P, { gemme: true }), bosquet: (F) => ceinture(F, BOSQUET, { gemme: true }),
  };

  // ─── Épaules ───
  // Coque d'ellipsoïde coupée par un plan qui descend vers l'extérieur ; .bord = distance à la coupe, vers le haut
  function plaque(c, r, coupe, e, pente = 0.42) { const o = oeuf(...c, ...r), b = (x, y) => (y - c[1]) + (x - c[0]) * pente - coupe, d = (x, y, z) => max(abs(o(x, y, z)) - e, -b(x, y)); d.bord = b; d.coque = o; return d; }
  const EPAULES = {
    spallieres(F, P) { // trois lames et un col relevé, bordés de métal
      const L = [plaque([0.205, 1.55, -0.012], [0.124, 0.104, 0.128], 0.0, 0.0072), plaque([0.225, 1.525, -0.012], [0.118, 0.095, 0.12], -0.004, 0.0066), plaque([0.242, 1.497, -0.012], [0.108, 0.086, 0.11], -0.008, 0.0062)], a0 = [0.105, 1.605, -0.012], b0 = [0.168, 1.82, -0.055], col = lame(a0, b0, [-0.96, 0.25, 0.05], 0.125, 0.0115, { p: 0.35, bout: 0.9, c: 0.014 });
      const bc = (x, y, z) => { const t = borne((y - 1.605) / 0.215, 0, 1); return 0.125 * max(sin(PI * pow(t, 0.66)), 0.9 * (1 - t)) - abs(z + 0.012 + t * 0.043); };
      poser(F, 'shoulder', miroir((x, y, z) => unir(min(L[0](x, y, z), L[1](x, y, z), L[2](x, y, z)), col(x, y, z), 0.012)), 0.0074, (x, y, z) => {
        const a = abs(x), n = grain(x, y, z, 24); pose(fois(mel(P.a, P.s, n * 0.25), 0.82 + n * 0.3), M.cuir, 0.52); let m = 0, k = 9; for (const l of L) { const q = abs(l.coque(a, y, z)); if (q < k) { k = q; m = l.bord(a, y); } }
        const c = col(a, y, z), surCol = lis(c - 0.004, 0.012) * (y > 1.63 ? 1 : 0), e = mix(m, bc(a, y, z), surCol); couvrir(lis(e - 0.026, 0.009) * 0.6, P.s, M.cuir, 0.3); couvrir(lis(e - 0.0165, 0.007), fois(P.m, 0.9 + n * 0.2), M.metal, 0.78);
      });
      poser(F, 'shoulder', miroir(oeuf(0.212, 1.615, 0.098, 0.015, 0.019, 0.012)), 0.0048, () => pose(vifOu(P.g, P.a), M.lueur, 0.95, 0.25));
    },
    domes(F, P) { // dôme matelassé sur une seconde lame, cerclé et riveté
      const h = plaque([0.207, 1.548, -0.012], [0.134, 0.12, 0.136], 0.004, 0.0095), b = plaque([0.234, 1.505, -0.012], [0.12, 0.096, 0.121], -0.012, 0.0068), los = (x, y, z) => { const t = atan2(z + 0.012, x - 0.207) * 6, v = (y - 1.55) * 32; return min(abs(sin(t + v)), abs(sin(t - v))); };
      poser(F, 'shoulder', miroir((x, y, z) => min(h(x, y, z) - 0.0045 * pas01(0.08, 0.55, los(x, y, z)) * pas01(0.02, 0.035, h.bord(x, y)), b(x, y, z))), 0.0074, (x, y, z) => {
        const a = abs(x), n = grain(x, y, z, 24), surH = lis(abs(h.coque(a, y, z)) - abs(b.coque(a, y, z)), 0.008), e = mix(b.bord(a, y), h.bord(a, y), surH); pose(fois(mel(P.b, P.a, surH), 0.76 + n * 0.36), M.cuir, 0.45);
        couvrir(pas01(0.2, 0.04, los(a, y, z)) * surH * 0.8, P.s, M.cuir, 0.3); couvrir(lis(e - 0.022, 0.007), fois(P.m, 0.88 + n * 0.22), M.metal, 0.72); });
      const l = []; for (let i = 0; i < 7; i++) { const t = -1.45 + i * 0.483, x = 0.207 + 0.138 * cos(t); l.push(oeuf(x, 1.563 - (x - 0.207) * 0.42, -0.012 + 0.141 * sin(t), 0.0095, 0.0095, 0.0095)); } poser(F, 'shoulder', miroir(reunir(...l)), 0.005, () => pose(fois(P.m, 1.12), M.metal, 0.9));
    },
    volutes(F, P) { // mantelet d'étoffe brodé, relevé aux pointes
      const m = plaque([0.13, 1.555, -0.014], [0.215, 0.115, 0.162], 0.0, 0.0088, 0.3), pt = lame([0.28, 1.57, -0.014], [0.43, 1.74, -0.035], [-0.6, 0.8, 0], 0.08, 0.0115, { p: 0.25, bout: 0.9, c: -0.022 }), cou = oeuf(0, 1.68, 0, 0.095, 0.13, 0.11);
      const vol = (x, y, z) => { const t = atan2(z, x - 0.18), r = sqrt((x - 0.18) ** 2 + z * z); return abs(sin(r * 34 - t * 1.0)); };
      poser(F, 'shoulder', miroir((x, y, z) => retirer(unir(m(x, y, z), pt(x, y, z), 0.03), cou(x, y, z), 0.01) - 0.0032 * pas01(0.3, 0.12, vol(x, y, z))), 0.0078, (x, y, z) => {
        const a = abs(x), n = grain(x, y, z, 20); pose(fois(mel(P.a, P.s, 0.3 * n), 0.82 + n * 0.3), M.tissu, 0.3); couvrir(lis(vol(a, y, z) - 0.17, 0.12), mel(P.m, P.o, 0.3), M.metal, 0.5); couvrir(lis(min(m.bord(a, y) + (a > 0.31 ? 1 : 0), cou(a, y, z)) - 0.026, 0.008) * 0.7, P.s, M.tissu, 0.2); couvrir(lis(min(m.bord(a, y) + (a > 0.31 ? 1 : 0), cou(a, y, z)) - 0.0165, 0.007), P.m, M.metal, 0.62); });
    },
    pierre(F, P) { // éclats de roche dressés
      const l = [[[0.17, 1.6, 0.035], [0.2, 1.83, 0.06], 0.056], [[0.24, 1.58, -0.02], [0.35, 1.78, -0.045], 0.062], [[0.19, 1.6, -0.065], [0.2, 1.77, -0.14], 0.052], [[0.285, 1.55, 0.035], [0.41, 1.65, 0.08], 0.046]].map(([a, b, r]) => { const u = norme([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), s = norme(vect(u, [0.3, 0.1, 1])), m = vect(s, u), L = long(a, b); return (x, y, z) => { const px = x - a[0], py = y - a[1], pz = z - a[2], t = (px * u[0] + py * u[1] + pz * u[2]) / L, p = px * s[0] + py * s[1] + pz * s[2], q = px * m[0] + py * m[1] + pz * m[2]; return max(max(abs(p), abs(p * 0.5 + q * 0.87), abs(p * 0.5 - q * 0.87)) - r * (1 - t * 0.92), -t * L - 0.03, (t - 1) * L) * 0.85; }; });
      const base = plaque([0.21, 1.55, -0.012], [0.128, 0.104, 0.13], 0.0, 0.0105), d = (x, y, z) => min(l[0](x, y, z), l[1](x, y, z), l[2](x, y, z), l[3](x, y, z));
      poser(F, 'shoulder', miroir((x, y, z) => min(base(x, y, z), d(x, y, z) - 0.004 * bruit(x * 40, y * 40, z * 40))), 0.0076, (x, y, z) => { const a = abs(x), n = grain(x, y, z, 26); pose(fois(P.b, 0.76 + n * 0.36), M.cuir, 0.45); couvrir(lis(base.bord(a, y) - 0.02, 0.007), P.m, M.metal, 0.7); const r = lis(d(a, y, z) - 0.008, 0.007); couvrir(r, fois(P.a, 0.6 + n * 0.6), M.os, 0.42); couvrir(r * pas01(0.62, 0.75, bruit(x * 24, y * 9, z * 24)) * 0.8, P.g, M.os, 0.6); });
    },
    trophee(F, P) { // peau de bête, disques et crocs
      const b = plaque([0.207, 1.545, -0.012], [0.132, 0.108, 0.138], -0.012, 0.0125); poser(F, 'shoulder', miroir(b), 0.0095, (x, y, z) => pose(fois(P.b, 0.7 + grain(x, y, z, 20) * 0.45), M.poil, 0.25));
      fourrure(F, 'shoulder', miroir((x, y, z) => b(x, y, z) - 0.004), [-0.36, 1.49, -0.16, 0.36, 1.68, 0.14], 520, 0.07, 0.0105, mel(P.s, P.b, 0.6), mel(P.a, P.o, 0.45), { tombe: 1 }); poser(F, 'shoulder', miroir(oeuf(0.268, 1.625, 0.045, 0.036, 0.026, 0.038)), 0.0056, (x, y, z) => { pose(P.m, M.metal, 0.82); couvrir(lis(sqrt((abs(x) - 0.275) ** 2 + (z - 0.05) ** 2) - 0.013, 0.006), P.g, M.metal, 0.9); });
      const c = []; for (let i = 0; i < 6; i++) { const t = -1.25 + i * 0.5, x = 0.207 + 0.134 * cos(t); c.push(cone([x, 1.53 - (x - 0.207) * 0.42, -0.012 + 0.14 * sin(t)], [x + 0.026 * cos(t), 1.452 - (x - 0.207) * 0.42, -0.012 + 0.156 * sin(t)], 0.0118, 0.002)); } poser(F, 'shoulder', miroir(reunir(...c)), 0.005, (x, y) => pose(mel([0.42, 0.36, 0.27], [0.76, 0.71, 0.6], pas01(1.53, 1.46, y)), M.os, 0.6));
    },
    bosquet(F) { // palier de raid du druide : écorce enroulée, plumes sarcelle, cristaux violets
      const Q = BOSQUET, b = plaque([0.21, 1.548, -0.012], [0.13, 0.114, 0.134], 0.0, 0.0115), cor = tube([[0.2, 1.63, 0.075], [0.295, 1.7, 0.066], [0.37, 1.675, 0.03], [0.372, 1.605, 0.01], [0.32, 1.595, 0.02]], 0.028, 0.008, 0.02), cor2 = tube([[0.2, 1.64, -0.05], [0.275, 1.74, -0.07], [0.36, 1.8, -0.1], [0.45, 1.8, -0.125]], 0.029, 0.006, 0.02);
      poser(F, 'shoulder', miroir((x, y, z) => unir(b(x, y, z), min(cor(x, y, z), cor2(x, y, z)), 0.02) - 0.003 * sin(x * 60 + y * 90 + 5 * bruit(x * 20, y * 20, z * 20))), 0.0078, (x, y, z) => { const n = grain(x, y, z, 26), a = abs(x); pose(fois(Q.a, 0.7 + n * 0.6), M.bois, 0.35); couvrir(lis(min(cor(a, y, z), cor2(a, y, z)) - 0.012, 0.012), fois(Q.m, 0.75 + n * 0.5), M.bois, 0.45); });
      for (const s of [-1, 1]) for (let r = 0; r < 3; r++) for (let i = 0; i < 8; i++) { const t = -1.5 + i * 0.42 + r * 0.12, c = cos(t), z = sin(t); plume(F, 'shoulder', [s * (0.195 + 0.115 * c), 1.622 - r * 0.028 - 0.014 * c, -0.012 + 0.12 * z], [s * c * 1.1 + s * 0.35, 0.36 - r * 0.5, z * 1.1], [s * c * 0.3, 1, z * 0.3], 0.19 - r * 0.024, 0.027, -0.25, mel(Q.s, Q.b, 0.5), mel(Q.b, Q.g2, 0.4 + (i % 3) * 0.3), { pointe: 0.55 }); }
      poser(F, 'shoulder', miroir(reunir(...[[[0.215, 1.64, 0.0], [0.235, 1.82, 0.0], 0.024], [[0.25, 1.63, -0.03], [0.32, 1.76, -0.045], 0.018], [[0.19, 1.64, 0.035], [0.176, 1.75, 0.05], 0.016]].map(([a, q, r]) => cone(a, q, r, 0.002)))), 0.005, (x, y) => pose(mel(fois(Q.g, 0.7), [0.8, 0.55, 1], pas01(1.64, 1.8, y)), M.lueur, 0.95, 0.6));
    },
  };
  const vifOu = (c, d) => (max(...c) - min(...c) > 0.22 ? c.map((v) => borne(v * 1.25 + 0.03, 0, 1)) : d);

  // ─── Tête : chaque forme renvoie ce qu'on voit encore des cheveux ───
  const ouvre = oeuf(0, 1.838, 0.13, 0.0755, 0.114, 0.1);
  const TETES = {
    capuche(F, P) {
      const o = oeuf(0, 1.885, -0.02, 0.126, 0.144, 0.142), pic = oeuf(0, 1.955, -0.095, 0.066, 0.075, 0.09), chute = (x, y, z) => abs(sqrt((x / 1.22) ** 2 + (z + 0.02) ** 2) - 0.1 - (1.76 - y) * 0.66) - 0.0085, bas = (x) => 1.605 + 0.012 * sin(x * 40), plis = (x, y, z) => 0.0042 * sin(atan2(x, z) * 11 + y * 22) * pas01(1.86, 1.7, y);
      poser(F, 'head', (x, y, z) => { const a = abs(x), h = abs(unir(o(a, y, z), pic(a, y, z), 0.05)) - 0.0085, s = max(h, 1.752 - y), c = max(chute(a, y, z), bas(x) - y, y - 1.775); return croiser(unir(s, c, 0.022) + plis(x, y, z), -ouvre(a, y, z), 0.006); }, 0.0068, (x, y, z) => { const n = grain(x, y, z, 22), e = min(ouvre(abs(x), y, z), y - bas(x)); pose(fois(mel(P.a, P.s, pas01(0.02, -0.1, z) * 0.3 + n * 0.15), (0.8 + n * 0.3) * (1 - pas01(0.4, 1, plis(x, y, z) * 240) * 0.2)), M.tissu, 0.25); couvrir(lis(e - 0.026, 0.008) * 0.6, P.s, M.tissu, 0.2); couvrir(lis(e - 0.017, 0.007), P.m, M.metal, 0.55); }, { boite: [-0.24, 1.58, -0.26, 0.24, 2.07, 0.22] }); return 'meches';
    },
    heaume(F, P) { // fermé : fente des yeux qui luit, crête, bavière, ailettes
      const o = oeuf(0, 1.878, 0.0, 0.115, 0.142, 0.13), m = oeuf(0, 1.8, 0.038, 0.089, 0.095, 0.112), fente = lame([0.01, 1.844, 0.13], [0.09, 1.87, 0.075], [0, -0.1, 1], 0.0125, 0.09, { p: 0.42, bout: 0.7 }), bas = (z) => 1.715 + 0.25 * max(0, -z), crete = (x, y, z) => { const r = sqrt((y - 1.87) ** 2 + (z + 0.01) ** 2), t = atan2(y - 1.87, z + 0.01); return max(r - 0.165 - 0.045 * pas01(0.6, 1.9, t), abs(x) - 0.0095, 0.35 - t, t - 2.7) * 0.85; }, ail = lame([0.1, 1.87, 0.015], [0.2, 2.09, -0.1], [0.8, 0.1, 0.6], 0.05, 0.0098, { p: 0.3, bout: 0.85 });
      const coque = (x, y, z) => { const a = abs(x); return retirer(max(unir(o(a, y, z), m(a, y, z), 0.04), bas(z) - y), fente(a, y, z), 0.005); };
      poser(F, 'head', (x, y, z) => min(unir(coque(x, y, z), crete(x, y, z), 0.012), ail(abs(x), y, z)), 0.0064, (x, y, z) => { const a = abs(x), n = grain(x, y, z, 22); pose(fois(mel(P.a, P.s, n * 0.25), 0.82 + n * 0.3), M.metal, 0.66); const e = min(fente(a, y, z) - 0.012, y - bas(z) - 0.018, z > 0 ? a - 0.012 + (y > 2.0 ? 1 : 0) : 9, abs(y - 1.92 - z * 0.1) - 0.01 + (z > 0.02 ? 0 : 1)); couvrir(max(lis(e, 0.007), lis(crete(x, y, z) - 0.005, 0.007), lis(ail(a, y, z) - 0.004, 0.008)), P.m, M.metal, 0.86); }, { boite: [-0.25, 1.68, -0.23, 0.25, 2.13, 0.2] });
      poser(F, 'head', miroir(lame([0.012, 1.845, 0.114], [0.084, 1.868, 0.068], [0, -0.1, 1], 0.0118, 0.01, { p: 0.42, bout: 0.7 })), 0.0044, () => pose(vifOu(P.g, [0.4, 0.75, 1]), M.lueur, 0.9, 0.75)); return 'dos';
    },
    casque(F, P) { // ouvert : bol, nasal, joues et pointe
      const o = oeuf(0, 1.895, -0.008, 0.116, 0.13, 0.127), vis = oeuf(0, 1.812, 0.125, 0.066, 0.086, 0.1), nas = lame([0, 1.94, 0.12], [0, 1.812, 0.139], [0, 0, 1], 0.0145, 0.0098, { p: 0.6, bout: 0.85 }), joue = lame([0.094, 1.9, 0.05], [0.055, 1.75, 0.1], [0.7, 0, 0.7], 0.036, 0.0092, { p: 0.4, bout: 0.9 }), pointe = cone([0, 1.985, -0.02], [0, 2.12, -0.055], 0.052, 0.004), bas = (z) => mix(1.745, 1.872, pas01(-0.02, 0.07, z));
      const bol = (x, y, z) => { const a = abs(x); return max(retirer(unir(o(a, y, z), pointe(a, y, z), 0.05), vis(a, y, z), 0.006), bas(z) - y); };
      poser(F, 'head', (x, y, z) => { const a = abs(x); return min(bol(x, y, z), nas(a, y, z), joue(a, y, z)); }, 0.0064, (x, y, z) => { const a = abs(x), n = grain(x, y, z, 22); pose(fois(mel(P.a, P.b, n * 0.35), 0.8 + n * 0.32), M.metal, 0.66); couvrir(max(lis(min(y - bas(z), vis(a, y, z)) - 0.017, 0.007), lis(nas(a, y, z) - 0.003, 0.007), lis(a - 0.009, 0.007), lis(abs(a - 0.062) - 0.003, 0.006) * (y > 1.93 ? 1 : 0)), P.m, M.metal, 0.86); }, { boite: [-0.14, 1.7, -0.16, 0.14, 2.14, 0.17] });
      poser(F, 'head', oeuf(0, 1.945, 0.125, 0.0125, 0.017, 0.01), 0.0044, () => pose(P.g, M.lueur, 0.95, 0.3)); return 'longs';
    },
    masque(F, P) { // protège-front : bandeau large, ailettes et pointe entre les yeux
      const o = oeuf(0, 1.885, -0.012, 0.1125, 0.13, 0.125), b = (a, z) => 1.88 - 0.05 * pas01(0.034, 0, a) * pas01(0, 0.05, z) - 0.07 * pas01(0.02, -0.06, z), h = (z) => 2.0 - 0.35 * max(0, -z), ail = lame([0.104, 1.905, 0.0], [0.182, 2.09, -0.085], [0.85, 0, 0.5], 0.04, 0.0095, { p: 0.35, bout: 0.85 });
      poser(F, 'head', (x, y, z) => { const a = abs(x); return min(max(abs(o(a, y, z)) - 0.0092, b(a, z) - y, y - h(z)), ail(a, y, z)); }, 0.0062, (x, y, z) => { const a = abs(x), n = grain(x, y, z, 24), e = min(y - b(a, z), h(z) - y); pose(fois(P.a, 0.76 + n * 0.38), M.cuir, 0.46); couvrir(lis(e - 0.024, 0.007) * 0.6, P.s, M.cuir, 0.2); couvrir(max(lis(e - 0.016, 0.007), lis(ail(a, y, z) - 0.004, 0.008)), P.m, M.metal, 0.75); }, { boite: [-0.22, 1.76, -0.17, 0.22, 2.12, 0.15] });
      poser(F, 'head', oeuf(0, 1.917, 0.114, 0.014, 0.02, 0.012), 0.0044, () => pose(vifOu(P.g, [0.35, 0.75, 0.6]), M.lueur, 0.9, 0.35)); return 'tous';
    },
    couronne(F, P) { // diadème fin, gemme au front, feuilles de métal
      const r = (x, y, z) => { const q = sqrt((x / 0.96) ** 2 + (z + 0.012) ** 2) - 0.1165; return sqrt(q * q + (y - 1.915 - z * 0.12) ** 2) - 0.0088; }, fl = [lame([0.012, 1.925, 0.112], [0.05, 2.005, 0.094], [0.2, -0.2, 1], 0.017, 0.0055), lame([0.05, 1.922, 0.096], [0.12, 2.0, 0.03], [0.7, 0, 0.7], 0.018, 0.0055), lame([0.095, 1.915, 0.04], [0.175, 2.01, -0.05], [1, 0, 0.3], 0.02, 0.0055)];
      poser(F, 'head', miroir(reunir(r, ...fl)), 0.005, (x, y, z) => pose(fois(P.m, 0.88 + grain(x, y, z, 30) * 0.24), M.metal, 0.9)); poser(F, 'head', oeuf(0, 1.93, 0.115, 0.0128, 0.0185, 0.01), 0.0042, () => pose(vifOu(P.g, [0.4, 0.8, 1]), M.lueur, 0.95, 0.5)); return 'tous';
    },
    turban(F, P) {
      const l = [[1.915, 0.112, 0.029], [1.948, 0.1, 0.031], [1.982, 0.078, 0.032], [2.008, 0.045, 0.03]].map(([y, R, r], i) => (a, b, c) => { const q = sqrt(a * a + (c + 0.012) ** 2) - R; return sqrt(q * q + (b - y - (i % 2 ? 1 : -1) * a * 0.12 - c * 0.1) ** 2) - r; }), n0 = oeuf(0, 1.96, -0.012, 0.08, 0.07, 0.08);
      poser(F, 'head', (x, y, z) => { let d = n0(x, y, z); for (const q of l) d = min(d, q(x, y, z)); return d + 0.003 * sin(atan2(x, z) * 9 + y * 60); }, 0.0066, (x, y, z) => { const n = grain(x, y, z, 20); pose(fois(mel(P.o, P.b, 0.25 + 0.4 * n), 0.8 + n * 0.3), M.tissu, 0.25); });
      poser(F, 'head', reunir(oeuf(0, 1.955, 0.128, 0.017, 0.021, 0.013), anneau(0, 1.955, 0.122, 0.001, 0.02)), 0.0046, (x, y, z) => { pose([0.7, 0.54, 0.25], M.metal, 0.88); couvrir(lis(0.131 - z, 0.005), vifOu(P.g, [0.5, 0.6, 1]), M.lueur, 0.9, 0.3); }); plume(F, 'head', [0, 1.985, 0.112], [0.12, 1, -0.1], [0, 0.1, 1], 0.22, 0.028, -0.5, P.s, P.g, { souple: 0.4 }); return 'longs';
    },
    calotte(F, P) {
      const o = oeuf(0, 1.93, -0.01, 0.117, 0.112, 0.125), h = oeuf(0, 2.02, -0.02, 0.07, 0.06, 0.075), b = (z) => 1.892 - 0.05 * max(0, -z);
      poser(F, 'head', (x, y, z) => max(unir(o(x, y, z), h(x, y, z), 0.05), b(z) - y) - 0.006 * pas01(1.934, 1.922, y), 0.0066, (x, y, z) => { const n = grain(x, y, z, 22); pose(fois(mel(P.a, P.b, n * 0.4), 0.8 + n * 0.3), M.tissu, 0.25); couvrir(lis(1 - abs(sin(atan2(x, z + 0.01) * 4)) - 0.012, 0.03) * 0.8, P.s, M.tissu, 0.2); couvrir(lis(y - 1.93, 0.008), fois(P.m, 0.85 + n * 0.25), M.metal, 0.58); }, { boite: [-0.14, 1.85, -0.16, 0.14, 2.11, 0.15] });
      poser(F, 'head', reunir(oeuf(0, 1.962, 0.11, 0.025, 0.025, 0.012), oeuf(0, 2.082, -0.022, 0.014, 0.014, 0.014)), 0.0048, (x, y) => { pose(P.m, M.metal, 0.85); couvrir(lis(sqrt(x * x + (y - 1.962) ** 2) - 0.014, 0.005), P.g, M.metal, 0.9); }); return 'longs';
    },
    bandana(F, P) {
      const o = oeuf(0, 1.892, -0.014, 0.1115, 0.124, 0.1235), b = (z) => 1.902 + 0.1 * max(0, z) - 0.32 * max(0, -z) * 0.5; poser(F, 'head', (x, y, z) => max(abs(o(x, y, z) + 0.004) - 0.009, b(z) - y, y - 1.955 - 0.1 * z) + 0.0022 * sin(y * 150 + x * 40), 0.0062, (x, y, z) => { const n = grain(x, y, z, 24); pose(fois(mel(P.a, P.b, n * 0.5), 0.78 + n * 0.36), M.tissu, 0.25); couvrir(lis(min(y - b(z), 1.955 + 0.1 * z - y) - 0.007, 0.006) * 0.6, P.s, M.tissu, 0.2); }, { boite: [-0.14, 1.82, -0.16, 0.14, 2.0, 0.14] });
      poser(F, 'head', oeuf(0.012, 1.905, -0.142, 0.019, 0.016, 0.015), 0.0058, () => pose(P.a, M.tissu, 0.3)); for (const s of [0.2, 0.75]) nappe(F, 'head', (u, v) => [0.05 * s + u * 0.02 + 0.05 * s * v, 1.9 - v * 0.24, -0.15 - 0.05 * sin(v * 2.4) - 0.004 * u], 6, 14, (u, v) => { pose(mel(P.a, P.b, v), M.tissu, 0.25); return 0.7 + 0.3 * v; }, (u, v) => v * 0.8); return 'tous';
    },
    bois(F, P) { // couronne du roi sauvage : ramure de cerf, bandeau d'or et braise
      const B1 = tube([[0.06, 1.975, 0.03], [0.12, 2.05, 0.0], [0.2, 2.11, -0.03], [0.255, 2.21, -0.03], [0.245, 2.32, -0.005]], 0.018, 0.004, 0.012), B2 = tube([[0.19, 2.105, -0.028], [0.275, 2.12, 0.0], [0.33, 2.18, 0.03]], 0.012, 0.003), B3 = tube([[0.115, 2.045, 0.002], [0.13, 2.115, 0.045], [0.12, 2.19, 0.07]], 0.0115, 0.003), B4 = tube([[0.252, 2.2, -0.03], [0.315, 2.26, -0.045], [0.34, 2.325, -0.04]], 0.01, 0.003);
      const r = (x, y, z) => { const q = sqrt(x * x + (z + 0.012) ** 2) - 0.1165; return max(abs(q) - 0.009, abs(y - 1.925 - z * 0.15) - 0.021 - 0.022 * pas01(0.05, 0, x) * pas01(0, 0.05, z)); };
      poser(F, 'head', miroir(reunir(B1, B2, B3, B4)), 0.0058, (x, y, z) => { const n = grain(x, y * 0.4, z, 40); pose(fois(mel([0.32, 0.22, 0.13], [0.74, 0.64, 0.46], pas01(2.0, 2.29, y)), 0.72 + n * 0.45), M.os, 0.45); }); poser(F, 'head', miroir(r), 0.0056, (x, y, z) => pose(fois([0.7, 0.48, 0.2], 0.82 + grain(x, y, z, 30) * 0.34), M.metal, 0.85));
      poser(F, 'head', oeuf(0, 1.945, 0.112, 0.0155, 0.025, 0.012), 0.0044, () => pose([1, 0.45, 0.14], M.lueur, 0.9, 0.65)); for (const s of [-1, 1]) for (let i = 0; i < 5; i++) plume(F, 'head', [s * 0.112, 1.935, -0.005 - i * 0.02], [s * (0.6 + i * 0.1), 0.75 - i * 0.32, -0.7], [s, 0.3, 0.2], 0.16 - i * 0.012, 0.022, -0.2, P.s, mel(P.a, P.o, i * 0.2), { pointe: 0.5 }); return 'tous';
    },
    chapeau(F, P) { // large bord et boucle, un peu penché
      const bordH = (x, z) => { const r = sqrt(x * x + (z + 0.01) ** 2); return 1.948 + 0.034 * sin(atan2(x, z) * 2 + 0.7) * (r / 0.27) - 0.18 * max(0, r - 0.12) ** 1.2 + x * 0.05; }, bord = (x, y, z) => max(abs(y - bordH(x, z)) - 0.0068, sqrt(x * x + (z + 0.01) ** 2) - 0.272) * 0.8, fond = (x, y, z) => { const v = borne((y - 1.945) / 0.18, 0, 1), r = mix(0.121, 0.078, v); return max(sqrt((x - v * 0.012) ** 2 + (z + 0.012 + v * 0.02) ** 2) - r + 0.004 * sin(y * 60), y - 2.12, 1.94 - y); };
      const surFond = (x, z) => lis(sqrt(x * x + (z + 0.01) ** 2) - 0.138, 0.01); poser(F, 'head', (x, y, z) => unir(bord(x, y, z), fond(x, y, z), 0.014), 0.0076, (x, y, z) => { const n = grain(x, y, z, 24), r = sqrt(x * x + (z + 0.01) ** 2); pose(fois(mel(P.a, P.s, 0.3), 0.76 + n * 0.4), M.cuir, 0.35); couvrir(lis(abs(y - 1.976) - 0.017, 0.007) * surFond(x, z), fois(P.b, 0.85 + n * 0.25), M.cuir, 0.5); couvrir(lis(0.259 - r, 0.007) * 0.85, P.m, M.cuir, 0.45); }, { boite: [-0.3, 1.86, -0.31, 0.3, 2.15, 0.29] });
      poser(F, 'head', evider(pave(0, 1.977, 0.114, 0.028, 0.026, 0.0085, 0.004), pave(0, 1.977, 0.114, 0.015, 0.013, 0.03, 0.002)), 0.0046, () => pose([0.72, 0.56, 0.26], M.metal, 0.9)); return 'longs';
    },
  };

  // ─── Cape ───
  function cape(F, P, { long: L = 1.32, large = 0.31, capuchon = false, orne = false, plumes = false, dechire = 0, ample = false } = {}) {
    const pt = (u, v) => {
      const w = mix(0.155, large, pow01(v)), a = u * mix(1.05, 0.62, v), pli = (0.004 + 0.03 * v) * sin(u * 8.5 + 1.1 + v * 0.8) + 0.008 * v * sin(u * 19), y = 1.612 - 0.045 * u * u * (1 - v) - v * L + (dechire ? dechire * v * v * v * v * (0.5 + 0.5 * sin(u * 31) * sin(u * 13 + 2)) : 0);
      return [-sin(a) / sin(1.05) * w * (1 + 0.4 * v) * 0.92, y, -0.052 - 0.09 * cos(a) * (1 - v * 0.25) - 0.034 * pas01(0, 0.18, v) - 0.085 * v * v - 0.05 * pas01(0.18, 0.4, v) * pas01(1.15, 0.55, v) - (ample ? 0.105 * pas01(0.32, 1, v) : 0) - pli];
    };
    if (plumes) for (let r = 0; r < 11; r++) { const v = 0.99 - r * 0.093, n = 11 + (r % 2); for (let i = 0; i < n; i++) { const u = (i + 0.5) / n * 2 - 1, p = pt(u * 0.98, max(0.01, v - 0.09)), q = pt(u, min(1.03, v + 0.06)); plume(F, 'back', [p[0], p[1], p[2] - 0.008], [q[0] - p[0], q[1] - p[1], q[2] - p[2] - 0.012], [0, 0.1, -1], 0.2, 0.045, -0.1, mel(P.s, P.a, 0.35), mel(P.a, P.g, 0.25 + 0.5 * ((i * 7 + r * 3) % 5) / 5), { pointe: 0.55, souple: v * 0.7 }); } }
    nappe(F, 'back', pt, 64, 52, (u, v, p) => {
      const n = grain(p[0], p[1], p[2], 18), pli = 0.5 + 0.5 * sin(u * 8.5 + 1.1 + v * 0.8), b = min((1 - abs(u)) * 0.3, (1 - v) * L); pose(fois(mel(P.a, P.s, 0.3 * v + 0.22 * (1 - pli)), 0.82 + n * 0.3), M.tissu, 0.2);
      if (orne) { const w = 0.2 + 0.03 * sin(v * 40), m = abs(((v * 6) % 1) - 0.5); couvrir(lis((abs(u) - w) * 0.3, 0.008) * (v > 0.06 ? 1 : 0), fois(P.b, 0.86 + n * 0.25), M.tissu, 0.3); couvrir(lis(abs((abs(u) - w) * 0.3) - 0.004, 0.006), P.m, M.metal, 0.55); couvrir(lis(m * 0.22 + abs(u) * 0.3 - 0.05, 0.008), P.g, M.tissu, 0.35); couvrir(lis(abs(m * 0.22 + abs(u) * 0.3 - 0.056) - 0.003, 0.006), P.m, M.metal, 0.6); }
      if (!dechire) { couvrir(lis(b - 0.036, 0.007) * 0.6, P.s, M.tissu, 0.2); couvrir(lis(b - 0.024, 0.007), P.m, M.metal, 0.5); } return 0.55 + 0.45 * pli;
    }, (u, v) => v * v * 0.95);
    poser(F, 'back', miroir(tube([[0.0, 1.622, -0.1], [0.075, 1.632, -0.077], [0.135, 1.618, -0.022], [0.12, 1.592, 0.055], [0.05, 1.556, 0.102]], 0.022, 0.0145, 0.02)), 0.0072, (x, y, z) => pose(fois(P.b, 0.76 + grain(x, y, z, 30) * 0.36), M.tissu, 0.25)); // col
    poser(F, 'back', miroir(oeuf(0.048, 1.556, 0.114, 0.018, 0.018, 0.0105)), 0.005, (x, y) => { pose(P.m, M.metal, 0.88); couvrir(lis(sqrt((abs(x) - 0.048) ** 2 + (y - 1.556) ** 2) - 0.0085, 0.005), P.g, M.metal, 0.9); }); // agrafes
    if (capuchon) poser(F, 'back', (x, y, z) => { const a = abs(x), q = sqrt((a / 1.15) ** 2 + (z + 0.05) ** 2) - 0.107, h = y - 1.655 + 0.22 * (z + 0.05) - 0.04; return max(sqrt(q * q + h * h * 0.55) - 0.032 - 0.004 * sin(a * 70 + y * 40), z - 0.015 + a * 0.1); }, 0.008, (x, y, z) => pose(fois(mel(P.a, P.s, 0.2), 0.76 + grain(x, y, z, 26) * 0.36), M.tissu, 0.22));
  }
  const DOS = {
    drapee: (F, P, o) => cape(F, P, o), capuchon: (F, P, o) => cape(F, P, { ...o, capuchon: true }), ornee: (F, P, o) => cape(F, P, { ...o, orne: true, large: 0.33 }), courte: (F, P, o) => cape(F, P, { ...o, long: 0.95, large: 0.27 }),
    peau: (F, P, o) => { cape(F, P, { ...o, dechire: 0.16, long: 1.2 }); fourrure(F, 'back', COL_FOURRURE, [-0.19, 1.5, -0.15, 0.19, 1.67, 0.04], 300, 0.062, 0.0095, mel(P.a, P.s, 0.3), P.o, { seme: 9 }); },
    bosquet: (F, P, o) => cape(F, { a: [0.05, 0.14, 0.155], b: [0.17, 0.14, 0.12], o: [0.3, 0.42, 0.4], s: [0.022, 0.045, 0.055], g: [0.11, 0.33, 0.33], m: [0.42, 0.42, 0.33] }, { ...o, plumes: true, long: 1.26 }),
  };

  // ─── Armes, tenues debout dans la main droite ───
  const h0 = 1.178, BRUN = [0.24, 0.155, 0.09]; // hauteur de la main, bois des manches
  function hampe(F, bas, haut, r, c, motif = M.bois, tors = 0) { poser(F, 'weapon', (x, y, z) => { const q = sqrt((x - mx - tors * sin(y * 5)) ** 2 + (z - mz - tors * cos(y * 6)) ** 2) - r - (tors ? 0.0022 * sin(y * 70 + 4 * bruit(1, y * 8, 2)) : 0) - 0.003 * pas01(0.115, 0.1, abs(y - h0)); return max(q, bas - y, y - haut) * 0.92; }, 0.0066, (x, y, z) => { pose(fois(c, 0.72 + 0.5 * bruit(x * 40, y * 7, z * 40)), motif, 0.42); const g = lis(abs(y - h0) - 0.104, 0.008); couvrir(g, [0.13, 0.085, 0.06], M.cuir, 0.35); couvrir(g * lis(abs(((y * 26 + atan2(x - mx, z - mz) / 6.28) % 1 + 1) % 1 - 0.5) - 0.07, 0.1) * 0.7, [0.05, 0.035, 0.03], M.cuir, 0.2); }, { boite: [mx - 0.05, bas - 0.02, mz - 0.05, mx + 0.05, haut + 0.02, mz + 0.05] }); }
  const viroles = (F, P, l) => poser(F, 'weapon', reunir(...l.map(([y, r]) => (a, b, c) => max(abs(b - y) - 0.013, sqrt((a - mx) ** 2 + (c - mz) ** 2) - r) - 0.003)), 0.0054, () => pose(P.m, M.metal, 0.85));
  const haut3 = (F, d, pas, c, o) => poser(F, 'weapon', (x, y, z) => d(x - mx, y, z - mz), pas, (x, y, z, ...n) => c(x - mx, y, z - mz, ...n), o);
  const ARMES = {
    baton(F, P) { // croissant et cristal
      hampe(F, 0.01, 1.92, 0.0148, mel(P.b, BRUN, 0.6)); viroles(F, P, [[0.05, 0.021], [1.02, 0.021], [1.34, 0.021], [1.78, 0.022]]); haut3(F, reunir(tube([[0, 1.86, 0], [0.075, 1.92, 0], [0.115, 2.01, 0], [0.09, 2.11, 0], [0.03, 2.165, 0]], 0.0215, 0.004, 0.015), tube([[0, 1.86, 0], [-0.06, 1.9, 0], [-0.1, 1.96, 0], [-0.105, 2.02, 0]], 0.0195, 0.004, 0.015)), 0.0062, (x, y, z) => pose(fois(P.m, 0.82 + grain(x, y, z, 26) * 0.34), M.metal, 0.8));
      haut3(F, (x, y, z) => max(abs(x) * 0.9 + abs(y - 2.01) * 0.42, abs(z) * 0.9 + abs(y - 2.01) * 0.42, (abs(x) + abs(z)) * 0.66 + abs(y - 2.01) * 0.42) - 0.033, 0.0056, () => pose(vifOu(P.g, [1, 0.5, 0.2]), M.lueur, 0.95, 0.62));
    },
    branche(F, P) { // bois noueux aux rameaux enroulés, gemme et feuilles
      const c = mel([0.3, 0.19, 0.1], P.b, 0.3); hampe(F, 0.01, 1.8, 0.0168, c, M.bois, 0.0055);
      const d = reunir(tube([[0, 1.76, 0], [0.05, 1.86, 0.01], [0.115, 1.95, 0.0], [0.105, 2.07, -0.015], [0.02, 2.125, -0.01], [-0.045, 2.075, 0.0], [-0.025, 2.01, 0.01]], 0.024, 0.008, 0.02), tube([[0, 1.78, 0], [-0.055, 1.87, -0.012], [-0.12, 1.94, 0.0], [-0.15, 2.04, 0.012], [-0.13, 2.13, 0.0]], 0.019, 0.004, 0.018), tube([[0.11, 1.98, 0], [0.165, 2.05, 0.01], [0.185, 2.14, 0]], 0.0115, 0.003));
      haut3(F, (x, y, z) => d(x, y, z) - 0.003 * sin(y * 80 + x * 60), 0.0062, (x, y, z) => pose(fois(c, 0.7 + bruit(x * 40, y * 12, z * 40) * 0.6), M.bois, 0.35)); haut3(F, oeuf(0.03, 2.035, 0.005, 0.025, 0.033, 0.024), 0.005, () => pose(vifOu(P.g, [0.6, 0.3, 0.92]), M.lueur, 0.95, 0.65));
      const v = [0.17, 0.36, 0.11], h = graine(3); for (const q of [[0.115, 1.96, 0], [0.09, 2.09, -0.01], [-0.12, 1.95, 0], [-0.14, 2.09, 0], [0.18, 2.1, 0], [0.05, 1.87, 0.01], [-0.05, 1.86, -0.01]]) for (let i = 0; i < 3; i++) plume(F, 'weapon', [mx + q[0], q[1], mz + q[2]], [q[0] * 5 + h() - 0.5, 0.3 + h() * 0.8, h() * 1.6 - 0.8], [h() - 0.5, 0.5, 1], 0.075 + h() * 0.03, 0.018, 0.2, fois(v, 0.5), v, { motif: M.tissu, souple: 0.25, pointe: 0.4 });
    },
    corbeau(F, P) { // ailes de bois autour d'une ramure
      const c = mel([0.3, 0.21, 0.13], P.a, 0.4); hampe(F, 0.01, 1.86, 0.016, c, M.bois, 0.004); haut3(F, reunir(oeuf(0, 1.93, 0.01, 0.033, 0.055, 0.03), oeuf(0, 2.015, 0.025, 0.021, 0.024, 0.026), cone([0, 2.012, 0.045], [0, 1.998, 0.085], 0.011, 0.002), tube([[0.012, 2.03, 0.01], [0.04, 2.09, 0], [0.032, 2.15, 0.01]], 0.0065, 0.002), tube([[-0.012, 2.03, 0.01], [-0.04, 2.09, 0], [-0.032, 2.15, 0.01]], 0.0065, 0.002)), 0.0054, (x, y, z) => pose(fois(c, 0.78 + grain(x, y, z, 30) * 0.42), M.bois, 0.4));
      for (const s of [-1, 1]) for (let r = 0; r < 2; r++) for (let i = 0; i < 7; i++) plume(F, 'weapon', [mx + s * 0.02, 1.95 - i * 0.012, mz - r * 0.012], [s * (0.5 + i * 0.2 + r * 0.08), 1.05 - i * 0.24, -0.05 - r * 0.1], [0, 0, 1], (0.26 - i * 0.017) * (1 - r * 0.25), 0.025, 0.06, mel(c, P.s, 0.5), mel(c, P.o, 0.4 - r * 0.2), { motif: M.bois, pointe: 0.5 });
    },
    crane(F, P) { hampe(F, 0.01, 1.88, 0.015, mel(P.a, BRUN, 0.6)); viroles(F, P, [[0.05, 0.022], [1.04, 0.022], [1.33, 0.022], [1.82, 0.024]]); const yeux = oeuf(0.0195, 1.975, 0.05, 0.0135, 0.0145, 0.016), nezC = oeuf(0, 1.952, 0.055, 0.006, 0.0095, 0.011), k1 = oeuf(0, 1.985, -0.005, 0.049, 0.053, 0.057), k2 = pave(0, 1.932, 0.022, 0.027, 0.026, 0.026, 0.01);
      haut3(F, (x, y, z) => { const a = abs(x); return retirer(retirer(unir(k1(a, y, z), k2(a, y, z), 0.022), yeux(a, y, z), 0.005), nezC(a, y, z), 0.003); }, 0.0048, (x, y, z) => { const a = abs(x); pose(fois(P.o, 0.8 + grain(x, y, z, 30) * 0.36), M.os, 0.7); couvrir(lis(min(yeux(a, y, z), nezC(a, y, z)) - 0.003, 0.006) * 0.8, P.s, M.os, 0.2); couvrir(lis(abs(((x * 90) % 1 + 1) % 1 - 0.5) - 0.12, 0.2) * lis(abs(y - 1.92) - 0.012, 0.005) * (z > 0.03 ? 0.8 : 0), P.s, M.os, 0.2); }); haut3(F, miroir(oeuf(0.0195, 1.975, 0.038, 0.0095, 0.0095, 0.008)), 0.004, () => pose(vifOu(P.g, [0.7, 0.4, 1]), M.lueur, 0.9, 0.75)); haut3(F, miroir(reunir(tube([[0.03, 1.9, 0], [0.09, 1.93, 0], [0.125, 2.0, 0], [0.11, 2.08, 0]], 0.014, 0.003), tube([[0.09, 1.93, 0], [0.145, 1.94, 0], [0.175, 1.985, 0]], 0.009, 0.002))), 0.0054, () => pose(P.m, M.metal, 0.82)); },
    hast(F, P) { hampe(F, 0.01, 1.88, 0.0148, mel(P.s, BRUN, 0.6)); viroles(F, P, [[0.05, 0.021], [1.02, 0.021], [1.34, 0.021], [1.72, 0.022], [1.86, 0.022]]); const la = lame([0, 1.84, 0], [0.015, 2.28, 0], [0, 0, 1], 0.05, 0.0118, { p: 0.3, bout: 0.5 }), R = (x, y) => sqrt((x - 0.02) ** 2 + (y - 1.81) ** 2), ha = (x, y, z) => { const r = R(x, y); return max(r - 0.16, 0.128 - sqrt((x + 0.045) ** 2 + (y - 1.81) ** 2), 0.012 - x, abs(z) - 0.0115 * borne((0.175 - r) * 14, 0.18, 1)) * 0.9; }, pi = cone([0, 1.81, 0], [-0.12, 1.838, 0], 0.018, 0.002); haut3(F, reunir(la, ha, pi), 0.0056, (x, y, z) => { const n = grain(x, y, z, 26); pose(fois(mel(P.a, P.m, 0.35 + 0.3 * n), 0.8 + n * 0.3), M.metal, 0.8); couvrir(max(lis(0.136 - R(x, y), 0.008) * (y < 1.99 ? 1 : 0), lis(0.018 - abs(x - (y - 1.84) * 0.034), 0.007) * (y > 1.93 ? 0.8 : 0)), [0.66, 0.67, 0.71], M.metal, 0.95); }); },
    lance(F, P) { hampe(F, 0.01, 1.84, 0.0142, mel(P.s, [0.16, 0.11, 0.13], 0.5)); viroles(F, P, [[0.05, 0.021], [1.02, 0.021], [1.34, 0.021], [1.8, 0.022]]); haut3(F, reunir(lame([0, 1.8, 0], [0, 2.31, 0], [0, 0, 1], 0.05, 0.0145, { p: 0.25, bout: 0.4 }), miroir(lame([0.012, 1.83, 0], [0.11, 2.01, 0], [0, 0, 1], 0.022, 0.0088, { p: 0.35, bout: 0.5 }))), 0.0056, (x, y, z) => { pose(fois(mel([0.22, 0.21, 0.26], P.o, 0.25), 0.8 + grain(x, y, z, 30) * 0.36), M.metal, 0.9); couvrir(lis(abs(x) - 0.0055, 0.006) * (y > 1.85 && y < 2.2 ? 1 : 0), vifOu(P.g, [0.7, 0.35, 0.8]), M.lueur, 0.9, 0.4); }); },
    marteau(F, P) { const S = (x, y, z) => { const a = abs(x), h = 0.068 + 0.028 * pas01(0.05, 0.14, a), q = max(a - 0.165, abs(y - 1.83) - h, abs(z) - h * 0.86); return max(q, (abs(y - 1.83) + abs(z)) * 0.72 - h * 0.98, (a + abs(y - 1.83)) * 0.72 - 0.172, (a + abs(z)) * 0.72 - 0.168) * 0.9; }; hampe(F, 0.01, 1.8, 0.017, mel(P.s, BRUN, 0.7)); viroles(F, P, [[0.04, 0.025], [1.03, 0.024], [1.33, 0.024]]); haut3(F, reunir((x, y, z) => S(x, y, z) - 0.004 * pas01(0.016, 0.009, abs(abs(x) - 0.112)) - 0.005 * pas01(0.03, 0.022, abs(x)), cone([0, 1.88, 0], [0, 1.98, 0], 0.022, 0.003)), 0.0074, (x, y, z) => { const n = grain(x, y, z, 18), a = abs(x); pose(fois(mel(P.a, [0.34, 0.34, 0.37], 0.35), 0.72 + n * 0.45), M.metal, 0.72); couvrir(max(lis(abs(a - 0.112) - 0.0115, 0.007), lis(a - 0.026, 0.007)), P.m, M.metal, 0.82); }); },
    cranes(F, P) { const k1 = oeuf(0, 1.835, 0, 0.058, 0.063, 0.056), k2 = pave(0.042, 1.79, 0, 0.027, 0.027, 0.027, 0.01), yx = oeuf(0.052, 1.825, 0.025, 0.0175, 0.015, 0.014); hampe(F, 0.01, 1.76, 0.017, mel(P.s, BRUN, 0.6)); viroles(F, P, [[0.04, 0.025], [1.03, 0.024], [1.33, 0.024], [1.68, 0.026]]); haut3(F, reunir((x, y, z) => { const a = abs(x) - 0.08; return retirer(unir(k1(a, y, z), k2(a, y, z), 0.024), yx(a, y, abs(z)), 0.005); }, miroir(tube([[0.05, 1.89, 0], [0.08, 1.96, 0], [0.15, 1.995, 0], [0.2, 1.97, 0]], 0.016, 0.003)), pave(0, 1.835, 0, 0.036, 0.08, 0.054, 0.012)), 0.006, (x, y, z) => { const n = grain(x, y, z, 28); pose(fois(mel([0.62, 0.57, 0.47], P.o, 0.4), 0.7 + n * 0.45), M.os, 0.55); couvrir(lis(yx(abs(x) - 0.08, y, abs(z)) - 0.004, 0.006) * 0.85, [0.05, 0.04, 0.04], M.os, 0.2); couvrir(lis(abs(x) - 0.037, 0.006), P.s, M.metal, 0.7); couvrir(lis(abs(abs(x) - 0.032) - 0.004, 0.005), P.m, M.metal, 0.85); }); },
    masse(F, P) { hampe(F, 0.93, 1.5, 0.0142, mel(P.b, BRUN, 0.6)); viroles(F, P, [[0.95, 0.022], [1.31, 0.021], [1.46, 0.023]]); haut3(F, (x, y, z) => { const t = atan2(z, x) * 6 / (2 * PI) + 0.5, r = sqrt(x * x + z * z), a = abs(t - floor(t) - 0.5); return max(r - 0.072 + abs(y - 1.565) * 0.42 + a * 0.05, abs(y - 1.565) - 0.078) * 0.85; }, 0.0056, (x, y, z) => { pose(fois(P.a, 0.78 + grain(x, y, z, 26) * 0.36), M.metal, 0.78); couvrir(lis(0.05 - sqrt(x * x + z * z), 0.008), P.m, M.metal, 0.88); }); haut3(F, cone([0, 1.63, 0], [0, 1.71, 0], 0.018, 0.002), 0.005, () => pose(P.m, M.metal, 0.9)); },
    sceptre(F, P) { hampe(F, 0.93, 1.5, 0.0138, mel(P.s, BRUN, 0.6)); viroles(F, P, [[0.95, 0.022], [1.31, 0.021], [1.47, 0.021]]); haut3(F, oeuf(0, 1.575, 0, 0.034, 0.04, 0.034), 0.005, () => pose(vifOu(P.g, [0.45, 0.85, 0.4]), M.lueur, 0.95, 0.6)); for (let i = 0; i < 6; i++) { const t = i / 6 * PI * 2; plume(F, 'weapon', [mx + cos(t) * 0.018, 1.49, mz + sin(t) * 0.018], [cos(t) * 0.55, 1, sin(t) * 0.55], [cos(t), 0, sin(t)], 0.17, 0.025, -0.28, fois(P.m, 0.7), P.m, { motif: M.metal, pointe: 0.4, lustre: 0.8 }); } },
    dague(F, P) { hampe(F, 1.09, 1.27, 0.0125, BRUN, M.cuir); haut3(F, reunir(cone([-0.058, 1.285, 0], [0.058, 1.285, 0], 0.012, 0.012), oeuf(0, 1.082, 0, 0.019, 0.019, 0.019)), 0.005, () => pose(P.m, M.metal, 0.88)); haut3(F, lame([0, 1.27, 0], [0.012, 1.68, 0], [0, 0, 1], 0.031, 0.009, { p: 0.2, bout: 0.9 }), 0.0048, (x, y, z) => { pose(fois(mel([0.6, 0.62, 0.67], P.a, 0.3), 0.84 + grain(x, y, z, 30) * 0.3), M.metal, 0.95); couvrir(lis(abs(x - (y - 1.27) * 0.03) - 0.0035, 0.005) * 0.8, P.s, M.metal, 0.8); }); },
    croc(F, P) { hampe(F, 1.09, 1.27, 0.0138, BRUN, M.cuir); haut3(F, tube([[0, 1.26, 0], [0.004, 1.38, 0.012], [0.024, 1.5, 0.018], [0.07, 1.62, 0.012]], 0.026, 0.003, 0.02), 0.005, (x, y, z) => pose(mel(fois(P.o, 0.8 + grain(x, y, z, 30) * 0.3), P.g, pas01(1.3, 1.6, y) * 0.75), M.os, 0.8, pas01(1.38, 1.6, y) * 0.4)); for (let i = 0; i < 6; i++) { const t = i / 6 * PI * 2; plume(F, 'weapon', [mx, 1.28, mz], [cos(t), 0.1, sin(t)], [0, 1, 0], 0.08, 0.019, 0.3, fois(P.g, 0.4), fois(P.g, 0.9), { motif: M.tissu, pointe: 0.4 }); } },
    cle(F) { hampe(F, 1.0, 1.52, 0.0148, [0.42, 0.43, 0.5], M.metal); haut3(F, (x, y, z) => { const r = sqrt(x * x + (y - 1.575) ** 2); return max(r - 0.068, -max(abs(x + 0.004) - 0.028, 1.555 - y), abs(z) - 0.0165); }, 0.0056, (x, y, z) => pose(fois([0.47, 0.49, 0.57], 0.78 + grain(x, y, z, 26) * 0.4), M.metal, 0.9)); },
  };
  const [gx, gy, gz] = J.maG;
  const GAUCHES = {
    fleur(F, P) { poser(F, 'offHand', tube([[gx + 0.01, gy - 0.03, gz + 0.02], [gx + 0.012, gy + 0.05, gz + 0.055], [gx + 0.0, gy + 0.13, gz + 0.075]], 0.006, 0.0045), 0.0046, () => pose([0.18, 0.36, 0.12], M.bois, 0.3)); const o = [gx, gy + 0.135, gz + 0.077]; for (let r = 0; r < 2; r++) for (let i = 0; i < 9; i++) { const t = (i + r * 0.5) / 9 * PI * 2; plume(F, 'offHand', o, [cos(t), 0.55 + r * 0.6, sin(t) + 0.4], [0, 1, 0.4], 0.088 - r * 0.02, 0.0175, 0.25, fois(P.g, 0.7), mel(P.g, P.o, 0.45), { motif: M.tissu }); } poser(F, 'offHand', oeuf(o[0], o[1] + 0.012, o[2] + 0.006, 0.013, 0.013, 0.013), 0.0044, () => pose([1, 0.8, 0.35], M.lueur, 0.8, 0.45)); },
    chope(F, P) { const c = [gx + 0.008, gy + 0.022, gz + 0.05]; poser(F, 'offHand', reunir((x, y, z) => { const r = sqrt((x - c[0]) ** 2 + (z - c[2]) ** 2); return max(r - 0.043, abs(y - c[1]) - 0.055, -max(r - 0.035, c[1] - 0.04 - y)); }, (x, y, z) => { const q = sqrt((y - c[1]) ** 2 + (z - c[2] - 0.046) ** 2) - 0.03; return max(sqrt(q * q + (x - c[0]) ** 2) - 0.0072, c[2] + 0.036 - z); }), 0.0052, (x, y, z) => { pose(fois(P.b, 0.8 + grain(x, y, z, 30) * 0.36), M.metal, 0.6); couvrir(lis(abs(abs(y - c[1]) - 0.045) - 0.008, 0.005), P.m, M.metal, 0.82); }); },
    orbe(F, P) { poser(F, 'offHand', oeuf(gx + 0.004, gy + 0.05, gz + 0.07, 0.042, 0.042, 0.042), 0.0058, () => pose(vifOu(P.g, [0.4, 0.85, 0.6]), M.lueur, 0.95, 0.5)); },
    livre(F, P) { poser(F, 'offHand', pave(gx + 0.02, gy + 0.03, gz + 0.045, 0.02, 0.075, 0.055, 0.006), 0.0056, (x, y, z) => { pose([0.66, 0.6, 0.46], M.tissu, 0.2); couvrir(lis(min(0.0115 - abs(x - gx - 0.02), z - gz + 0.006) * 1, 0.005), fois(P.a, 0.8 + grain(x, y, z, 30) * 0.36), M.cuir, 0.45); }); },
  };

  // ─── Quelle forme pour quel objet ───
  // Motifs lus sur « icône nom », dans l'ordre ; la dernière ligne vaut par défaut
  const REGLES = {
    head: [[/wildking|crown of the wild|\bbois\b|ramure/i, 'bois'], [/helmet_(27|32)\b|capuche|capuchon|cowl|hood|coiffe|coiffure/i, 'capuche'], [/chapeau|couvre-chef|133135|\bhat\b/i, 'chapeau'], [/turban|helmet_62/i, 'turban'], [/bandana|collerette|bandeau/i, 'bandana'], [/helmet_59|calotte|\bcap\b|bonnet|toque/i, 'calotte'], [/couronne|circlet|diad|crown|helmet_3[4-7]\b/i, 'couronne'], [/helmet_(06|21|23)\b|heaume|headdress/i, 'heaume'], [/helmet_(09|41)\b|voile|prot[eè]ge-front/i, 'masque'], [/./, 'casque']],
    shoulder: [[/raiddruid|bosquet|grovekeeper|plume|feather/i, 'bosquet'], [/shoulder_(23|24)\b|spalli/i, 'spallieres'], [/shoulder_0?(2|5|1)\b|mantelet d'|amice|voile/i, 'volutes'], [/shoulder_(19|18)\b|fourrure|\bfur\b/i, 'trophee'], [/shoulder_0?(3|4)\b|pierre|corne/i, 'pierre'], [/./, 'domes']],
    chest: [[/raiddruid|bosquet|grovekeeper/i, 'bosquet'], [/leather_06\b|plumacier|plume|feather/i, 'plumes'], [/chest_fur|cloth_14\b|fourrure|\bfur\b|\bours\b|forêt/i, 'fourrure'], [/chain|[ée]caille|scale/i, 'ecailles'], [/leather_02\b|feuille|leaf/i, 'feuilles'], [/leather_05\b|harnais|harness|carapace/i, 'harnais'], [/cloth_(18|25|42|1[0-9]|2[0-9])\b|\brobe|vestments|embrace of/i, 'robe'], [/plate06\b|[ée]treinte|gilet/i, 'etreinte'], [/cloth_07\b|cuirasse/i, 'cuirasse'], [/./, 'tunique']],
    leg: [[/raiddruid|bosquet|grovekeeper/i, 'bosquet'], [/sarong|kilt|jupe|pagne/i, 'sarong'], [/wolf|\bours\b|fourrure|\bfur\b/i, 'fourrure'], [/leather_26\b|plumacier|lac[ée]/i, 'lacees'], [/cloth|pants_0?[78]\b|tissu/i, 'etoffe'], [/./, 'pantalon']],
    foot: [[/raiddruid|bosquet|grovekeeper/i, 'bosquet'], [/cloth_12\b|strider/i, 'elfiques'], [/cloth_13\b|sandal|soulier/i, 'souliers'], [/boots_08\b|fourr|\bfur\b/i, 'fourrees'], [/boots_cloth|tissu/i, 'revers'], [/./, 'bottes']],
    hand: [[/raiddruid|bosquet|grovekeeper/i, 'bosquet'], [/gauntlets_(07|17|26)\b|griffe|claw|clutch|batailleur/i, 'griffes'], [/tissu|cloth|gauntlets_20\b/i, 'etoffe'], [/./, 'gants']],
    wrist: [[/raiddruid|bosquet|nightwarden/i, 'bosquet'], [/bracer_08\b|fourrure|\bfur\b/i, 'fourrure'], [/tissu|cloth/i, 'etoffe'], [/./, 'brassards']],
    waist: [[/raiddruid|bosquet/i, 'bosquet'], [/belt_3[0-2]\b/i, 'plates'], [/belt_29\b/i, 'ecu'], [/belt_cloth|raidrogue|gemme/i, 'gemme'], [/corde|cord\b|sash|cordeli/i, 'corde'], [/belt_0?[45]\b|boucle|ceinturon|sangle/i, 'boucle'], [/./, 'cuir']],
    back: [[/leather_raiddruid|bosquet/i, 'bosquet'], [/cape_(cloth|plate|leather)_raid/i, 'ornee'], [/pelt|\bpeau\b|fourrure|cape_07\b/i, 'peau'], [/cape_0?(1|2|5|6|9)\b/i, 'capuchon'], [/./, 'drapee']],
    weapon: [[/wrench|cl[ée] à|r[ée]paration/i, 'cle'], [/raidbarrow|gallows/i, 'corbeau'], [/staff_2h|bough|branch|7957679/i, 'branche'], [/talisman_12|headmaster|cr[aâ]ne/i, 'crane'], [/spear|lance|fureur noire/i, 'lance'], [/polearm|halberd|hallebarde|armes d'hast/i, 'hast'], [/shortblade_54|fang|croc/i, 'croc'], [/dague|shortblade|dagger|épée|blade/i, 'dague'], [/hammer_13\b|irr[ée]sistible/i, 'cranes'], [/b[aâ]ton|staff/i, 'baton'], [/hammer|marteau|maul|merlin/i, 'marteau'], [/sceptre|feuille/i, 'sceptre'], [/./, 'masse']],
    offHand: [[/flower|rose|fleur/i, 'fleur'], [/drink|chope|mug/i, 'chope'], [/book|livre|tome|grimoire/i, 'livre'], [/./, 'orbe']],
  };
  const TABLES = { head: TETES, shoulder: EPAULES, chest: TORSES, leg: JAMBES, foot: PIEDS, hand: MAINS, wrist: POIGNETS, waist: TAILLES, back: DOS, weapon: ARMES, offHand: GAUCHES };
  function formeDe({ emplacement, nom = '', icone = '', sousType = '', deuxMains = false }) {
    const regles = REGLES[emplacement]; if (!regles) return null;
    const texte = `${String(icone).split('/').pop().replace(/\.jpg$/, '')} ${nom} ${sousType || ''}`; let r = regles.find(([re]) => re.test(texte))[1];
    if (emplacement === 'weapon' && r === 'masse' && deuxMains) r = 'marteau';
    if (emplacement === 'weapon' && r === 'marteau' && !deuxMains && /masse/i.test(sousType || '')) r = 'masse';
    return r;
  }

  // ─── La tenue complète : chaque partie est gardée en mémoire, une tenue ne refait que ce qui change ───
  const memoire = new Map(), MEMOIRE_MAX = 90;
  function partie(cle, faire) {
    let r = memoire.get(cle); if (r) { memoire.delete(cle); memoire.set(cle, r); return r; }
    const F = new Forme(), info = faire(F); r = { ...assembler(F), info, boite: F.p.length ? F.boite() : null }; memoire.set(cle, r);
    if (memoire.size > MEMOIRE_MAX) memoire.delete(memoire.keys().next().value); return r;
  }
  function construire({ pieces = [], detail = 1, bois = false } = {}) {
    A.reglerDetail(detail);
    const l = [partie(`corps ${detail} ${bois}`, (F) => { corpsNu(F, bois); tete(F, bois); })], boites = {}, par = Object.fromEntries(pieces.map((p) => [p.emplacement, p])); let chev = 'tous';
    for (const e of EMPLACEMENTS.slice(1)) {
      const p = par[e]; if (!p) continue; const forme = TABLES[e][p.forme] ? p.forme : REGLES[e][REGLES[e].length - 1][1], o = e === 'back' ? { ample: /^(robe|bosquet)$/.test(par.chest?.forme) } : null;
      const r = partie(JSON.stringify([e, forme, p.couleurs || null, detail, o]), (F) => TABLES[e][forme](F, rangees(p.couleurs), o));
      if (e === 'head') chev = r.info || 'tous'; if (r.boite) boites[e] = r.boite; l.push(r);
    }
    if (!bois) l.push(partie(`cheveux ${chev} ${detail}`, (F) => { cheveux(F, chev); }));
    return { ...fusionner(l), boites };
  }
  function fusionner(l) {
    const n = l.reduce((s, r) => s + r.sommets.byteLength, 0), m = l.reduce((s, r) => s + r.nombre, 0), sommets = new Uint8Array(n), indices = new Uint32Array(m); let o = 0, q = 0;
    for (const r of l) { sommets.set(new Uint8Array(r.sommets), o); const b = o / 24; for (let i = 0; i < r.nombre; i++) indices[q + i] = r.indices[i] + b; o += r.sommets.byteLength; q += r.nombre; }
    return { sommets: sommets.buffer, indices, nombre: m };
  }
  function assembler(F) {
    const n = F.p.length / 3, tampon = new ArrayBuffer(n * 24), fl = new Float32Array(tampon), i8 = new Int8Array(tampon), u8 = new Uint8Array(tampon), o8 = (v) => borne(Math.round(v * 255), 0, 255);
    for (let i = 0; i < n; i++) {
      fl[i * 6] = F.p[i * 3]; fl[i * 6 + 1] = F.p[i * 3 + 1]; fl[i * 6 + 2] = F.p[i * 3 + 2];
      for (let k = 0; k < 4; k++) { i8[i * 24 + 12 + k] = Math.round(borne(F.n[i * 4 + k], -1, 1) * 127); u8[i * 24 + 16 + k] = o8(F.c[i * 4 + k]); }
      const l = F.m[i * 4 + 2]; u8[i * 24 + 20] = F.m[i * 4]; u8[i * 24 + 21] = o8(F.m[i * 4 + 1]); u8[i * 24 + 22] = l < 0 ? 128 + Math.round(borne(-l, 0, 1) * 127) : Math.round(borne(l, 0, 1) * 127); u8[i * 24 + 23] = F.m[i * 4 + 3];
    }
    return { sommets: tampon, indices: new Uint32Array(F.i), nombre: F.i.length };
  }

  racine.Atelier = { EMPLACEMENTS, REGLES, TABLES, formeDe, construire, assembler, rangees, outils: { poser, nappe, plume, ruban, fourrure, no } };
  if (typeof module !== 'undefined' && module.exports) module.exports = racine.Atelier;
})(typeof self !== 'undefined' ? self : globalThis);
