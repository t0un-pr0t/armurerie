/*
 * Décor du dressing 3D : sol, socle tournant du personnage, fenêtre ronde sur la lune, et une alcôve (arche de bois, panneau éclairé, lanterne,
 * feuilles) que scene.js répète pour chaque tenue rangée. S'appuie sur atelier.js et formes.js.
 */
(function (racine) {
  'use strict';
  if (typeof module !== 'undefined' && module.exports && !racine.Atelier) require('./formes.js');
  const B = racine.AtelierBase, A = racine.Atelier;
  const { abs, sqrt, sin, cos, PI, max, min, mix, pas01, graine, bruit, tube, reunir, miroir, Forme, mailler, M, fois, mel, pose, T, norme, vect } = B;
  const { plume } = A.outils;
  const BOIS = [0.34, 0.235, 0.15], BOIS2 = [0.5, 0.36, 0.22], OR = [0.78, 0.6, 0.3];
  // Motifs propres au décor, connus du shader : 10 = runes, 11 = dalles, 12 = panneau éclairé, 13 = lanterne, 14 = ciel de nuit
  function tour(F, profil, n, couleur) { // solide de révolution : profil [[rayon, y], …]
    for (let k = 0; k < profil.length - 1; k++) { // une bande par segment, arêtes franches
      const [r0, y0] = profil[k], [r1, y1] = profil[k + 1], l = sqrt((r1 - r0) ** 2 + (y1 - y0) ** 2) || 1, nr = (y1 - y0) / l, ny = -(r1 - r0) / l, base = F.p.length / 3;
      for (let i = 0; i <= n; i++) for (const [r, y] of [[r0, y0], [r1, y1]]) { const t = i / n * PI * 2; T.lueur = 0; const ao = couleur(r, y, t, k) ?? 1; F.sommet(sin(t) * r, y, cos(t) * r, sin(t) * nr, ny, cos(t) * nr, T.r, T.v, T.b, ao, T.motif, T.lustre, T.lueur, 0); }
      for (let i = 0; i < n; i++) { const o = base + i * 2; F.i.push(o, o + 2, o + 1, o + 1, o + 2, o + 3); }
    }
  }
  function sol() {
    const F = new Forme(), bois = (y, t, k) => pose(fois(k % 2 ? BOIS : BOIS2, 0.8 + 0.4 * bruit(sin(t) * 9, y * 30, cos(t) * 9)), M.bois, 0.45);
    tour(F, [[7, 0], [3.2, 0], [1.6, 0], [0.98, 0]], 96, (r) => { pose([0.2, 0.215, 0.26], 11, 0.5); return 1; });
    tour(F, [[0.98, 0], [0.98, 0.035], [0.93, 0.06], [0.93, 0.085], [0.86, 0.085], [0.84, 0.115], [0.8, 0.13]], 96, (r, y, t, k) => { if (k === 1 || k === 5) pose(OR, M.metal, 0.8); else bois(y, t, k); return 0.75 + 0.25 * pas01(0, 0.1, y); });
    tour(F, [[0.8, 0.13], [0.62, 0.13]], 96, () => { pose(fois(BOIS, 0.62), 10, 0.4); return 1; });
    tour(F, [[0.62, 0.13], [0.3, 0.13], [0.001, 0.13]], 96, (r, y, t) => { pose(fois(BOIS2, 0.62), M.bois, 0.5); return 1; });
    // fenêtre ronde derrière le personnage : ciel peint par le shader, cadre de bois et rameaux
    const C = [0, FENETRE.y, FENETRE.z], R = FENETRE.r, base = F.p.length / 3, n = 72; pose([0.1, 0.14, 0.24], 14, 0.1); F.sommet(C[0], C[1], C[2] - 0.05, 0, 0, 1, T.r, T.v, T.b, 1, 14, 0.1, 0, 0);
    for (let i = 0; i <= n; i++) { const t = i / n * PI * 2; F.sommet(cos(t) * R, C[1] + sin(t) * R, C[2] - 0.05, 0, 0, 1, T.r, T.v, T.b, 1, 14, 0.1, 0, 0); if (i) F.i.push(base, base + i, base + i + 1); }
    const cadre = (r, e) => (x, y, z) => { const q = sqrt(x * x + (y - C[1]) ** 2) - r; return sqrt(q * q + (z - C[2]) ** 2) - e - 0.006 * bruit(x * 9, y * 9, z * 9); };
    const boisFenetre = (x, y, z) => pose(fois(mel(BOIS, BOIS2, 0.25 + 0.5 * bruit(x * 24, y * 24, z * 24)), 0.8 + 0.3 * bruit(x * 60, y * 60, z * 60)), M.bois, 0.42);
    mailler(F, cadre(R, 0.055), [-R - 0.09, C[1] - R - 0.09, C[2] - 0.09, R + 0.09, C[1] + R + 0.09, C[2] + 0.09], 0.024, boisFenetre, 0, { occ: false });
    mailler(F, reunir(tube([[-R, C[1] - 0.1, C[2]], [-R * 0.62, C[1] + 0.22, C[2]], [-R * 0.42, C[1] + 0.6, C[2]], [-R * 0.05, C[1] + R, C[2]]], 0.02, 0.012), tube([[R, C[1] - 0.25, C[2]], [R * 0.7, C[1] + 0.1, C[2]], [R * 0.72, C[1] + 0.45, C[2]], [R * 0.45, C[1] + 0.86, C[2]]], 0.02, 0.012)), [-R - 0.05, C[1] - 0.4, C[2] - 0.05, R + 0.05, C[1] + R + 0.05, C[2] + 0.05], 0.018, boisFenetre, 0, { occ: false });
    const h = graine(41); for (let i = 0; i < 46; i++) { const t = -0.35 + h() * (PI + 0.7), g = [0.13 + h() * 0.08, 0.29 + h() * 0.14, 0.18 + h() * 0.08]; plume(F, 'corps', [cos(t) * R, C[1] + sin(t) * R, C[2] + 0.05], [h() - 0.5, -0.3 - h(), 0.35 * h()], [0, 0.3, 1], 0.12 + h() * 0.07, 0.03, 0.15, fois(g, 0.55), g, { motif: M.tissu, pointe: 0.35, souple: 0.3 }); }
    return A.assembler(F);
  }
  const FENETRE = { y: 1.7, z: -2.75, r: 0.98 };
  function alcove() {
    const F = new Forme(), h = graine(17), P = M.bois;
    const bois = (x, y, z) => pose(fois(mel(BOIS, BOIS2, bruit(x * 30, y * 5, z * 30)), 0.85 + 0.3 * bruit(x * 60, y * 9, z * 60)), P, 0.42);
    tour(F, [[0.5, 0], [0.5, 0.05], [0.45, 0.06], [0.45, 0.1], [0.001, 0.1]], 40, (r, y, t, k) => { if (k === 1) pose(OR, M.metal, 0.7); else pose(fois(BOIS2, 0.75), P, 0.4); return k === 3 ? pas01(0.02, 0.34, r) * 0.6 + 0.4 : 0.9; });
    // montants tournés et arche en ogive, avec deux volutes
    const mt = (x, y, z) => { const r = sqrt((abs(x) - 0.56) ** 2 + (z + 0.12) ** 2); return max(r - 0.036 - 0.012 * pas01(0.03, 0, abs(y - 0.14)) - 0.012 * pas01(0.03, 0, abs(y - 1.86)) - 0.006 * pas01(0.05, 0, abs(((y * 2.4) % 1) - 0.5)), y - 1.95, -y); };
    const ar = miroir(reunir(tube([[0.56, 1.9, -0.12], [0.55, 2.12, -0.12], [0.45, 2.33, -0.12], [0.24, 2.5, -0.12], [0, 2.68, -0.12]], 0.043, 0.032, 0.03), tube([[0.5, 2.06, -0.1], [0.36, 2.12, -0.1], [0.3, 2.23, -0.1], [0.38, 2.28, -0.1], [0.42, 2.22, -0.1]], 0.02, 0.008, 0.02), tube([[0.0, 2.66, -0.12], [0.05, 2.78, -0.12], [0.0, 2.88, -0.12]], 0.022, 0.004, 0.02)));
    mailler(F, mt, [-0.62, 0, -0.2, 0.62, 1.98, -0.05], 0.017, bois, 0, { occ: false }); mailler(F, ar, [-0.64, 1.86, -0.2, 0.64, 2.92, -0.04], 0.0155, bois, 0, { occ: false });
    const pan = [], base = F.p.length / 3, nu = 14, nv = 22; // panneau du fond, bombé, éclairé d'en haut
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu * 2 - 1, v = j / nv, haut = 1.95 + 0.7 * pow1(1 - abs(u)), y = mix(0.02, haut, v), x = u * 0.55, z = -0.2 - 0.3 * sqrt(1 - u * u * 0.92); pose(fois([0.25, 0.185, 0.14], 0.5 + 0.9 * v), 12, 0.15); const n = norme([-u * 0.6, 0, 1]); F.sommet(x, y, z, n[0], n[1], n[2], T.r, T.v, T.b, 0.45 + 0.55 * v, T.motif, T.lustre, 0, 0); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const o = base + j * (nu + 1) + i; F.i.push(o, o + 1, o + nu + 1, o + 1, o + nu + 2, o + nu + 1); }
    mailler(F, B.oeuf(0, 2.36, -0.13, 0.042, 0.06, 0.042), [-0.07, 2.27, -0.2, 0.07, 2.45, -0.06], 0.012, () => pose([1, 0.78, 0.42], 13, 0.6, 0.9), 0, { occ: false });
    mailler(F, reunir(B.cone([0, 2.42, -0.13], [0, 2.62, -0.12], 0.007, 0.007), B.anneau(0, 2.31, -0.13, 0.038, 0.006), B.anneau(0, 2.4, -0.13, 0.036, 0.007)), [-0.07, 2.28, -0.2, 0.07, 2.66, -0.05], 0.0085, () => pose(OR, M.metal, 0.8), 0, { occ: false });
    for (let i = 0; i < 34; i++) { // feuillage sur l'arche
      const s = h() < 0.5 ? -1 : 1, t = h(), x = s * mix(0.56, 0.02, t ** 1.4), y = mix(1.95, 2.68, pas01(0, 1, t)) + h() * 0.03, g = [0.16 + h() * 0.1, 0.34 + h() * 0.16, 0.2 + h() * 0.08];
      plume(F, 'corps', [x, y, -0.09], [s * (h() - 0.3), -0.4 - h() * 0.9, 0.5 * h()], [0, 0.3, 1], 0.1 + h() * 0.06, 0.026, 0.15, fois(g, 0.55), g, { motif: M.tissu, pointe: 0.35, souple: 0.3 });
    }
    return A.assembler(F);
  }
  const pow1 = (t) => sqrt(min(1, max(0, t)));
  racine.Decor = { construire: () => ({ sol: sol(), alcove: alcove() }) };
  if (typeof module !== 'undefined' && module.exports) module.exports = racine.Decor;
})(typeof self !== 'undefined' ? self : globalThis);
