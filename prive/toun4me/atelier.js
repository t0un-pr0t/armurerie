/*
 * Atelier du dressing 3D de /toun4me : modèle le mannequin et ses pièces d'armure, sans fichier 3D ni dépendance.
 * Chaque volume est une « distance signée » (négative dedans, positive dehors) ; mailler() en tire un maillage. Les
 * capes, plumes, feuilles et touffes de fourrure sont des nappes posées directement.
 * Ce ne sont pas les modèles du jeu : la forme vient du nom et de l'icône de l'objet, les couleurs de son icône.
 *
 * Atelier.construire({ pieces: [{ emplacement, forme, couleurs }], detail, bois }) → { sommets, indices, boites }
 *   sommets : 24 octets chacun = position (3 float32), normale (4 int8), couleur + occlusion (4 uint8),
 *             motif, lustre, lueur + souplesse, numéro d'emplacement (4 uint8).
 * Unités : le personnage mesure 2, pieds à y = 0, regard vers +z ; sa main droite est du côté x < 0.
 * Tourne dans un travailleur (scene.js), dans la page à défaut, et sous Node pour les tests.
 */
(function (racine) {
  'use strict';
  const { min, max, abs, sqrt, sin, cos, PI, floor, sign, atan2, pow } = Math;
  const borne = (v, a, b) => (v < a ? a : v > b ? b : v);
  const pas01 = (a, b, x) => { const t = borne((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const mix = (a, b, t) => a + (b - a) * t;

  // ─── Hasard et bruit, toujours les mêmes d'une visite à l'autre ───
  const graine = (n) => { let s = (n * 2654435761) >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; };
  const hache = (x, y, z) => { let h = (x * 374761393 + y * 668265263 + z * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  function bruit(x, y, z) {
    const i = floor(x), j = floor(y), k = floor(z); let u = x - i, v = y - j, w = z - k;
    u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
    const a = mix(mix(hache(i, j, k), hache(i + 1, j, k), u), mix(hache(i, j + 1, k), hache(i + 1, j + 1, k), u), v);
    const b = mix(mix(hache(i, j, k + 1), hache(i + 1, j, k + 1), u), mix(hache(i, j + 1, k + 1), hache(i + 1, j + 1, k + 1), u), v);
    return mix(a, b, w);
  }

  // ─── Volumes de base ───
  const unir = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25; };
  const croiser = (a, b, k) => -unir(-a, -b, k);
  const retirer = (a, b, k) => -unir(-a, b, k);
  function cone(a, b, r1, r2) { // tube aux bouts ronds, un rayon à chaque bout
    const [ax, ay, az] = a, bx = b[0] - ax, by = b[1] - ay, bz = b[2] - az, l2 = bx * bx + by * by + bz * bz, rr = r1 - r2, a2 = l2 - rr * rr, il2 = 1 / l2;
    const srr = sign(rr) * rr * rr;
    return (x, y, z) => {
      const px = x - ax, py = y - ay, pz = z - az, h = px * bx + py * by + pz * bz, q = h - l2;
      const ex = px * l2 - bx * h, ey = py * l2 - by * h, ez = pz * l2 - bz * h, x2 = ex * ex + ey * ey + ez * ez;
      const y2 = h * h * l2, z2 = q * q * l2, k = srr * x2;
      if (sign(q) * a2 * z2 > k) return sqrt(x2 + z2) * il2 - r2;
      if (sign(h) * a2 * y2 < k) return sqrt(x2 + y2) * il2 - r1;
      return (sqrt(x2 * a2 * il2) + h * rr) * il2 - r1;
    };
  }
  const oeuf = (cx, cy, cz, rx, ry, rz) => { // ellipsoïde
    const ix = 1 / rx, iy = 1 / ry, iz = 1 / rz;
    return (x, y, z) => {
      const a = (x - cx) * ix, b = (y - cy) * iy, c = (z - cz) * iz, k0 = sqrt(a * a + b * b + c * c);
      const p = a * ix, q = b * iy, r = c * iz, k1 = sqrt(p * p + q * q + r * r);
      return k1 < 1e-6 ? -min(rx, ry, rz) : (k0 * (k0 - 1)) / k1;
    };
  };
  const pave = (cx, cy, cz, hx, hy, hz, r) => (x, y, z) => {
    const a = abs(x - cx) - hx + r, b = abs(y - cy) - hy + r, c = abs(z - cz) - hz + r;
    return sqrt(max(a, 0) ** 2 + max(b, 0) ** 2 + max(c, 0) ** 2) + min(max(a, b, c), 0) - r;
  };
  const anneau = (cx, cy, cz, R, r) => (x, y, z) => { const q = sqrt((x - cx) ** 2 + (z - cz) ** 2) - R; return sqrt(q * q + (y - cy) ** 2) - r; };
  const norme = (v) => { const l = sqrt(v[0] ** 2 + v[1] ** 2 + v[2] ** 2) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  const vect = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const scal = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  // Lame : feuille, oreille, tranchant. l = demi-largeur, e = demi-épaisseur, p = où elle est la plus large, c = cambrure
  function lame(a, b, n, l, e, { p = 0.45, c = 0, bout = 0 } = {}) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = sqrt(scal(d, d)), u = norme(d), s = norme(vect(u, n)), m = vect(s, u);
    const ex = Math.log(0.5) / Math.log(p);
    return (x, y, z) => {
      const px = x - a[0], py = y - a[1], pz = z - a[2], t = (px * u[0] + py * u[1] + pz * u[2]) / L, tb = borne(t, 0, 1);
      const w = l * max(sin(PI * pow(tb, ex)), bout * (1 - tb)), v = px * m[0] + py * m[1] + pz * m[2] - c * 4 * tb * (1 - tb);
      const g = abs(px * s[0] + py * s[1] + pz * s[2]), ep = e * (1 - 0.65 * borne(g / (w + 1e-4), 0, 1) ** 2);
      const A = g - w, B = abs(v) - ep, C = (abs(t - 0.5) - 0.5) * L;
      return (sqrt(max(A, 0) ** 2 + max(B, 0) ** 2 + max(C, 0) ** 2) + min(max(A, B, C), 0)) * 0.8;
    };
  }
  // Tube le long d'une suite de points, rayon décroissant : bois de cerf, branches, volutes
  function tube(pts, r1, r2, k = 0.01) {
    const n = pts.length - 1, f = [];
    for (let i = 0; i < n; i++) f.push(cone(pts[i], pts[i + 1], mix(r1, r2, i / n), mix(r1, r2, (i + 1) / n)));
    return (x, y, z) => { let d = f[0](x, y, z); for (let i = 1; i < n; i++) d = unir(d, f[i](x, y, z), k); return d; };
  }
  const miroir = (f) => (x, y, z) => f(abs(x), y, z);
  const reunir = (...f) => (x, y, z) => { let d = f[0](x, y, z); for (let i = 1; i < f.length; i++) d = min(d, f[i](x, y, z)); return d; };
  // Position le long d'un os (0 au départ, 1 à l'arrivée), pour couper manches, gants et brassards
  const axe = (a, b) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l2 = scal(d, d); return (x, y, z) => ((x - a[0]) * d[0] + (y - a[1]) * d[1] + (z - a[2]) * d[2]) / l2; };

  // ─── Le corps ───
  const J = { // articulations ; G = gauche du personnage (x > 0), D = droite, qui tient l'arme
    epG: [0.182, 1.572, -0.012], coG: [0.288, 1.318, -0.05], poG: [0.352, 1.105, 0.045], maG: [0.37, 1.03, 0.078],
    epD: [-0.182, 1.572, -0.012], coD: [-0.318, 1.342, -0.055], poD: [-0.442, 1.205, 0.13], maD: [-0.478, 1.178, 0.182],
    hanche: [0.09, 0.965, -0.004], genou: [0.113, 0.53, 0.02], cheville: [0.137, 0.1, -0.022],
  };
  const MANCHE = [-0.497, 0.2]; // x et z de l'arme, tenue debout dans la main droite
  const f = {}; // les volumes du corps
  {
    const cage = oeuf(0, 1.42, -0.004, 0.148, 0.19, 0.103), taille = cone([0, 1.36, -0.004], [0, 1.1, -0.004], 0.104, 0.108), bassin = oeuf(0, 1.0, -0.012, 0.162, 0.115, 0.112);
    const buste = oeuf(0, 1.445, 0.045, 0.118, 0.072, 0.07), epaules = cone([0, 1.585, -0.018], [0.165, 1.572, -0.014], 0.058, 0.052), cou = cone([0, 1.58, -0.025], [0, 1.75, -0.002], 0.056, 0.049);
    f.torse = (x, y, z) => {
      const a = abs(x); let d = unir(cage(a, y, z), taille(a, y, z * 1.12), 0.09);
      d = unir(d, bassin(a, y, z), 0.1); d = unir(d, buste(a, y, z), 0.07); d = unir(d, epaules(a, y, z), 0.06);
      return unir(d, cou(a, y, z), 0.05);
    };
    const cuisse = cone(J.hanche, J.genou, 0.089, 0.056), mollet = cone(J.genou, J.cheville, 0.053, 0.035), galbe = oeuf(0.121, 0.385, -0.026, 0.05, 0.12, 0.052);
    f.jambe = (a, y, z) => { let d = unir(cuisse(a, y, z), mollet(a, y, z), 0.04); return unir(d, galbe(a, y, z), 0.04); };
    const talon = cone([0.132, 0.05, -0.047], [0.155, 0.036, 0.082], 0.04, 0.038), orteils = cone([0.155, 0.034, 0.082], [0.166, 0.026, 0.138], 0.037, 0.025), coup = cone([0.137, 0.1, -0.022], [0.153, 0.05, 0.067], 0.034, 0.03);
    f.pied = (a, y, z) => unir(unir(talon(a, y, z), orteils(a, y, z), 0.02), coup(a, y, z), 0.03);
    const bG = [cone(J.epG, J.coG, 0.05, 0.038), cone(J.coG, J.poG, 0.039, 0.026)], bD = [cone(J.epD, J.coD, 0.05, 0.038), cone(J.coD, J.poD, 0.039, 0.026)];
    f.bras = (x, y, z) => (x > 0 ? unir(bG[0](x, y, z), bG[1](x, y, z), 0.02) : unir(bD[0](x, y, z), bD[1](x, y, z), 0.02));
    // Main gauche au repos : paume et doigts à demi fermés ; main droite serrée sur le manche
    const paG = [cone(J.poG, [0.366, 1.05, 0.066], 0.026, 0.03), oeuf(0.371, 1.034, 0.075, 0.021, 0.043, 0.036)], doG = [];
    for (let i = 0; i < 4; i++) {
      const dz = (i - 1.5) * 0.0195, a = [0.378, 1.006 + abs(i - 1.4) * 0.004, 0.076 + dz], b = [0.374, 0.966 + abs(i - 1.3) * 0.007, 0.092 + dz * 0.9], c = [0.352, 0.945 + abs(i - 1.3) * 0.007, 0.096 + dz * 0.8];
      doG.push(cone(a, b, 0.0125, 0.0108), cone(b, c, 0.0108, 0.0085));
    }
    doG.push(cone([0.362, 1.04, 0.105], [0.346, 1.0, 0.13], 0.0135, 0.011), cone([0.346, 1.0, 0.13], [0.337, 0.972, 0.13], 0.011, 0.009));
    const [mx, mz] = MANCHE, paD = [cone(J.poD, [-0.468, 1.183, 0.165], 0.026, 0.03), oeuf(-0.466, 1.178, 0.172, 0.027, 0.043, 0.036)];
    const doD = (x, y, z) => { // quatre doigts en arc autour du manche
      let d = 9; const q = sqrt((x - mx) ** 2 + (z - mz) ** 2) - 0.0265;
      for (let i = 0; i < 4; i++) { const h = y - (1.209 - i * 0.0205); d = min(d, sqrt(q * q + h * h) - 0.0122); }
      return max(d, (x - mx) * 0.75 + (z - mz) * -0.66 - 0.016);
    };
    const poD = cone([-0.462, 1.206, 0.195], [-0.492, 1.216, 0.232], 0.013, 0.011);
    f.main = (x, y, z) => {
      if (x > 0) { let d = unir(paG[0](x, y, z), paG[1](x, y, z), 0.02); let g = 9; for (const h of doG) g = min(g, h(x, y, z)); return unir(d, g, 0.012); }
      return unir(unir(paD[0](x, y, z), paD[1](x, y, z), 0.02), min(doD(x, y, z), poD(x, y, z)), 0.012);
    };
    f.corps = (x, y, z) => {
      const a = abs(x); let d = f.torse(x, y, z);
      if (y < 1.12) { d = unir(d, f.jambe(a, y, z), 0.045); if (y < 0.24) d = min(d, f.pied(a, y, z)); }
      if (y > 0.85) { d = unir(d, f.bras(x, y, z), 0.04); if (y < 1.3) d = unir(d, f.main(x, y, z), 0.012); }
      return d;
    };
    // Tête : crâne, visage, mâchoire, pommettes, arcades, nez, lèvres
    const crane = oeuf(0, 1.888, -0.014, 0.089, 0.104, 0.106), face = oeuf(0, 1.838, 0.026, 0.067, 0.094, 0.073), machoire = cone([0, 1.8, 0.022], [0, 1.767, 0.066], 0.05, 0.02);
    const pommette = oeuf(0.041, 1.829, 0.066, 0.025, 0.02, 0.022), arcade = cone([0.014, 1.868, 0.095], [0.06, 1.879, 0.066], 0.0085, 0.008), orbite = oeuf(0.036, 1.851, 0.108, 0.024, 0.0135, 0.021);
    const nez = cone([0, 1.866, 0.09], [0, 1.822, 0.113], 0.0068, 0.0098), aile = oeuf(0.0095, 1.8185, 0.103, 0.0075, 0.0065, 0.009), levH = oeuf(0, 1.7985, 0.0965, 0.022, 0.0052, 0.011), levB = oeuf(0, 1.7895, 0.0945, 0.0185, 0.0066, 0.011);
    const amande = oeuf(0.0355, 1.851, 0.081, 0.0215, 0.0098, 0.0138);
    f.oeil = (x, y, z) => amande(abs(x), y - (abs(x) - 0.0355) * 0.24, z);
    f.sourcil = miroir(lame([0.013, 1.872, 0.0985], [0.118, 1.925, 0.03], [0.45, 0.1, 0.9], 0.0056, 0.0042, { p: 0.3, c: 0.013, bout: 0.6 }));
    f.tete = (x, y, z) => {
      const a = abs(x); let d = unir(crane(a, y, z), face(a, y, z), 0.05); d = unir(d, machoire(a, y, z), 0.035); d = unir(d, pommette(a, y, z), 0.03);
      d = unir(d, arcade(a, y, z), 0.014); d = retirer(d, orbite(a, y, z), 0.012); d = unir(d, nez(a, y, z), 0.014); d = unir(d, aile(a, y, z), 0.007);
      d = unir(d, levH(a, y, z), 0.005); return unir(d, levB(a, y, z), 0.004);
    };
    f.oreille = miroir(lame([0.075, 1.846, -0.008], [0.292, 1.962, -0.12], [-0.35, 0.35, 0.87], 0.033, 0.0098, { p: 0.3, c: -0.006, bout: 0.7 }));
  }
  const versCorps = f.corps;

  // ─── Du volume au maillage (surface nets, blocs loin de la surface sautés) ───
  const T = { r: 0, v: 0, b: 0, motif: 0, lustre: 0, lueur: 0, metal: 0 };
  class Forme {
    constructor() { this.p = []; this.n = []; this.c = []; this.m = []; this.i = []; }
    sommet(x, y, z, nx, ny, nz, r, v, b, ao, motif, lustre, lueur, piece, metal = T.metal) {
      this.p.push(x, y, z); this.n.push(nx, ny, nz, metal); this.c.push(r, v, b, ao); this.m.push(motif, lustre, lueur, piece);
      return this.p.length / 3 - 1;
    }
    boite(de = 0) {
      const b = [9, 9, 9, -9, -9, -9];
      for (let i = de * 3; i < this.p.length; i += 3) for (let k = 0; k < 3; k++) { b[k] = min(b[k], this.p[i + k]); b[3 + k] = max(b[3 + k], this.p[i + k]); }
      return b;
    }
  }
  let detail = 1; // 1 = mannequin principal ; plus grand = maille plus lâche
  function mailler(F, d, bo, pas, teinte, piece, { occ = true, contraste = 1 } = {}) {
    pas *= detail;
    const [x0, y0, z0] = bo, nx = Math.ceil((bo[3] - x0) / pas) + 2, ny = Math.ceil((bo[4] - y0) / pas) + 2, nz = Math.ceil((bo[5] - z0) / pas) + 2;
    const V = new Float32Array(nx * ny * nz), B = 6, R = (B / 2 + 1) * pas * 1.7321, at = (i, j, k) => (k * ny + j) * nx + i;
    for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
      const c = d(x0 + (i + B / 2) * pas, y0 + (j + B / 2) * pas, z0 + (k + B / 2) * pas), loin = abs(c) > R * 1.5;
      for (let kk = k; kk < min(k + B, nz); kk++) for (let jj = j; jj < min(j + B, ny); jj++) for (let ii = i, o = at(i, jj, kk); ii < min(i + B, nx); ii++, o++) V[o] = loin ? c : d(x0 + ii * pas, y0 + jj * pas, z0 + kk * pas);
    }
    const I = new Int32Array(nx * ny * nz).fill(-1), e = pas * 0.4, h1 = 0.02, h2 = 0.055;
    for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0, o = at(0, j, k); i < nx - 1; i++, o++) {
      const v = [V[o], V[o + 1], V[o + nx], V[o + nx + 1], V[o + nx * ny], V[o + nx * ny + 1], V[o + nx * ny + nx], V[o + nx * ny + nx + 1]];
      let q = 0; for (let t = 0; t < 8; t++) if (v[t] < 0) q |= 1 << t;
      if (q === 0 || q === 255) continue;
      let sx = 0, sy = 0, sz = 0, n = 0;
      for (let a = 0; a < 8; a++) for (let ax = 0; ax < 3; ax++) {
        const b = a | (1 << ax); if (b === a) continue; if ((v[a] < 0) === (v[b] < 0)) continue;
        const t = v[a] / (v[a] - v[b]); sx += (a & 1) + (ax === 0 ? t : 0); sy += ((a >> 1) & 1) + (ax === 1 ? t : 0); sz += (a >> 2) + (ax === 2 ? t : 0); n++;
      }
      let x = x0 + (i + sx / n) * pas, y = y0 + (j + sy / n) * pas, z = z0 + (k + sz / n) * pas, gx, gy, gz;
      for (let r = 0; r < 2; r++) { // recale sur la surface, puis garde la normale
        gx = d(x + e, y, z) - d(x - e, y, z); gy = d(x, y + e, z) - d(x, y - e, z); gz = d(x, y, z + e) - d(x, y, z - e);
        const l = sqrt(gx * gx + gy * gy + gz * gz) || 1; gx /= l; gy /= l; gz /= l;
        if (r === 0) { const w = borne(d(x, y, z), -pas * 0.6, pas * 0.6); x -= gx * w; y -= gy * w; z -= gz * w; }
      }
      // Creux sombres et arêtes claires, comme sur les textures peintes à la main
      let ao = borne(d(x + gx * h1, y + gy * h1, z + gz * h1) / h1, 0, 1) * 0.45 + 0.55;
      if (occ) ao *= borne(versCorps(x + gx * h2, y + gy * h2, z + gz * h2) / h2, 0, 1) * 0.55 + 0.45;
      const bord = borne(1 + d(x - gx * h1 * 0.5, y - gy * h1 * 0.5, z - gz * h1 * 0.5) / (h1 * 0.5), 0, 1);
      T.lueur = 0; T.lustre = 0.3; T.motif = 0; T.metal = 0; teinte(x, y, z, gx, gy, gz);
      const g = (0.86 + 0.14 * ao) * (1 + bord * 0.34 * contraste), cl = bord * 0.05 * contraste;
      I[o] = F.sommet(x, y, z, gx, gy, gz, borne(T.r * g + cl, 0, 1), borne(T.v * g + cl, 0, 1), borne(T.b * g + cl, 0, 1), ao, T.motif, T.lustre, T.lueur, piece);
    }
    const quad = (a, b, c, e2, s) => { if (a < 0 || b < 0 || c < 0 || e2 < 0) return; if (s) F.i.push(a, b, c, a, c, e2); else F.i.push(a, c, b, a, e2, c); };
    for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1, o = at(1, j, k); i < nx - 1; i++, o++) {
      const s = V[o] < 0;
      if (s !== V[o + 1] < 0) quad(I[o - nx - nx * ny], I[o - nx * ny], I[o], I[o - nx], s);
      if (s !== V[o + nx] < 0) quad(I[o - 1 - nx * ny], I[o - 1], I[o], I[o - nx * ny], s);
      if (s !== V[o + nx * ny] < 0) quad(I[o - 1 - nx], I[o - nx], I[o], I[o - 1], s);
    }
  }
  // Boîte englobante d'un volume mesurée à grosse maille : évite de la noter à la main pour chaque forme
  function cadrer(d, large) {
    const p = 0.045, b = [9, 9, 9, -9, -9, -9];
    for (let z = large[2]; z <= large[5]; z += p) for (let y = large[1]; y <= large[4]; y += p) for (let x = large[0]; x <= large[3]; x += p) if (d(x, y, z) < p * 0.9) {
      b[0] = min(b[0], x); b[1] = min(b[1], y); b[2] = min(b[2], z); b[3] = max(b[3], x); b[4] = max(b[4], y); b[5] = max(b[5], z);
    }
    return b[0] > b[3] ? null : [b[0] - p, b[1] - p, b[2] - p, b[3] + p, b[4] + p, b[5] + p];
  }

  // ─── Couleurs ───
  const M = { peau: 0, tissu: 1, cuir: 2, metal: 3, poil: 4, bois: 5, os: 6, cheveu: 7, lueur: 8, ecaille: 9 };
  const mel = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
  const fois = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const lum = (c) => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11;
  const metalDe = (m) => (m === M.metal ? 1 : m === M.ecaille ? 0.5 : 0);
  const pose = (c, motif, lustre, lueur = 0) => { T.r = c[0]; T.v = c[1]; T.b = c[2]; T.motif = motif; T.lustre = lustre; T.lueur = lueur; T.metal = metalDe(motif); };
  // Couche par-dessus, d'opacité t ; lis(d, l) : 1 dedans (d < 0), 0 dehors, fondu sur l pour des bords nets sans dents
  const couvrir = (t, c, motif, lustre, lueur = 0) => {
    if (t <= 0) return; if (t > 1) t = 1;
    T.r = mix(T.r, c[0], t); T.v = mix(T.v, c[1], t); T.b = mix(T.b, c[2], t); T.lustre = mix(T.lustre, lustre, t); T.lueur = mix(T.lueur, lueur, t); T.metal = mix(T.metal, metalDe(motif), t); if (t > 0.5) T.motif = motif;
  };
  const lis = (d, l = 0.011) => borne(0.5 - d / l, 0, 1);
  // Range les couleurs lues sur l'icône : a = principale, b = seconde, o = claire, s = sombre, g = la plus vive, m = métal des ornements
  function rangees(c) {
    const l = (c && c.length ? c : [[0.42, 0.31, 0.2], [0.27, 0.2, 0.14], [0.72, 0.6, 0.38], [0.16, 0.12, 0.09]]).map((x) => x.slice()), vif = (x) => max(...x) - min(...x), borner = (x) => x.map((v) => borne(v, 0, 1));
    const t = [...l].sort((x, y) => lum(x) - lum(y)), a = l.find((x) => lum(x) > 0.12 && lum(x) < 0.68) || l[0], clair = t[t.length - 1], reste = l.filter((x) => x !== a);
    const b = [...reste].sort((x, y) => abs(lum(y) - lum(a)) + vif(y) * 0.5 - abs(lum(x) - lum(a)) - vif(x) * 0.5).find((x) => x !== clair) || fois(a, 0.6);
    const g = [...l].sort((x, y) => vif(y) - vif(x))[0], k = lum(clair) || 1, doux = fois(clair, min(1, 0.6 / k)), chaud = clair[0] - clair[2];
    const gris = (x, q) => { const m = lum(x); return borner(mel(x, [m, m, m], q)); };
    return { a: gris(a, 0.08), b: gris(b, 0.05), o: doux, s: fois(t[0], 0.75), g, m: chaud > 0.1 ? mel(fois(doux, 1.02), [0.71, 0.53, 0.26], 0.55) : chaud < -0.12 ? mel(doux, [0.55, 0.6, 0.7], 0.4) : mel(doux, [0.6, 0.6, 0.64], 0.6) };
  }

  Object.assign(Forme, { borne, pas01, mix });
  racine.AtelierBase = { min, max, abs, sqrt, sin, cos, PI, floor, atan2, pow, borne, pas01, mix, graine, bruit, unir, croiser, retirer, cone, oeuf, pave, anneau, norme, vect, scal, lame, tube, miroir, reunir, axe, J, MANCHE, f, T, Forme, mailler, cadrer, M, mel, fois, lum, pose, couvrir, lis, rangees, reglerDetail: (v) => { detail = v; }, detail: () => detail };
  if (typeof module !== 'undefined' && module.exports) module.exports = racine.AtelierBase;
})(typeof self !== 'undefined' ? self : globalThis);
