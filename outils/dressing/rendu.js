// Dessin d'un personnage (lots de perso.js) sans carte graphique : triangles éclairés avec ombre portée, creux assombris,
// reflets et lumière de contour, sur fond transparent. Chaque pixel sait aussi à quelle pièce il appartient.
'use strict';

const LINEAIRE = Float32Array.from({ length: 256 }, (_, i) => { const c = i / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
const versSrgb = (v) => (v <= 0 ? 0 : v >= 1 ? 1 : v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
const norme = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); }, scalaire = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const DISQUE = (n) => Array.from({ length: n }, (_, i) => { const r = Math.sqrt((i + 0.5) / n), a = i * 2.39996; return [r * Math.cos(a), r * Math.sin(a)]; }); // n points répartis en tournesol

/** Caméra tournée vers l'axe du personnage : angles en degrés, champ vertical ; cadre : partie gardée de l'image, en fractions */
function camera({ azimut, elevation, distance, champ, hauteur, aspect, cadre = [0, 0, 1, 1] }) {
  const a = (azimut * Math.PI) / 180, e = (elevation * Math.PI) / 180, vers = [Math.cos(a) * Math.cos(e), Math.sin(a) * Math.cos(e), Math.sin(e)]; // du personnage à l'œil
  const droite = norme(croix(vers.map((v) => -v), [0, 0, 1])), haut = croix(vers, droite);
  return { oeil: [vers[0] * distance, vers[1] * distance, hauteur + vers[2] * distance], vers, droite, haut, zoom: 1 / Math.tan((champ * Math.PI) / 360), aspect, cadre,
    monde: (x, y, z) => norme([0, 1, 2].map((i) => droite[i] * x + haut[i] * y + vers[i] * z)) }; // direction donnée vue de l'œil : droite, haut, vers lui
}

// ─── Textures : valeurs linéaires et réductions successives, préparées une fois ───
function preparer(im) {
  if (im.niveaux) return;
  const d = new Float32Array(im.w * im.h * 4);
  for (let i = 0; i < d.length; i++) d[i] = i % 4 === 3 ? im.px[i] / 255 : LINEAIRE[im.px[i]];
  im.niveaux = [{ w: im.w, h: im.h, d }];
  for (let a = im.niveaux[0]; a.w > 4 && a.h > 4; a = im.niveaux.at(-1)) {
    const w = a.w >> 1, h = a.h >> 1, r = new Float32Array(w * h * 4), s = a.w * 4;
    for (let y = 0; y < h; y++) for (let x = 0; x < w * 4; x++) { const o = y * 2 * s + (x >> 2) * 8 + (x & 3); r[y * w * 4 + x] = (a.d[o] + a.d[o + 4] + a.d[o + s] + a.d[o + s + 4]) / 4; }
    im.niveaux.push({ w, h, d: r });
  }
}
const lu = new Float64Array(4), poids = new Float64Array(8); // résultat de lire(), et ses coefficients
function coefficients(f, o) { // entre B-spline (douce) et Catmull-Rom (nette) : ni flou, ni pixels visibles
  const f2 = f * f, f3 = f2 * f, D = 0.55 / 6, N = 0.45;
  poids[o] = (1 - 3 * f + 3 * f2 - f3) * D + (f2 - 0.5 * f3 - 0.5 * f) * N; poids[o + 1] = (3 * f3 - 6 * f2 + 4) * D + (1.5 * f3 - 2.5 * f2 + 1) * N;
  poids[o + 2] = (1 + 3 * f + 3 * f2 - 3 * f3) * D + (2 * f2 - 1.5 * f3 + 0.5 * f) * N; poids[o + 3] = f3 * D + (f3 - f2) * 0.5 * N;
}
// Couleur d'une texture en (u, v) ; echelle : pixels de texture par pixel d'image ; repete : bit 1 en largeur, bit 2 en hauteur
function lire(im, u, v, repete, echelle) {
  let k = 0;
  while (echelle > 1.4 && k < im.niveaux.length - 1) { echelle /= 2; k++; }
  const { w, h, d } = im.niveaux[k], rx = repete & 1, ry = repete & 2, x = (rx ? u - Math.floor(u) : u < 0 ? 0 : u > 1 ? 1 : u) * w - 0.5, y = (ry ? v - Math.floor(v) : v < 0 ? 0 : v > 1 ? 1 : v) * h - 0.5;
  const large = k === 0 && echelle < 0.9, n = large ? 4 : 2, x0 = Math.floor(x), y0 = Math.floor(y), dx = large ? x0 - 1 : x0, dy = large ? y0 - 1 : y0;
  if (large) { coefficients(x - x0, 0); coefficients(y - y0, 4); } else { poids[1] = x - x0; poids[0] = 1 - poids[1]; poids[5] = y - y0; poids[4] = 1 - poids[5]; }
  lu[0] = lu[1] = lu[2] = lu[3] = 0;
  for (let j = 0; j < n; j++) {
    const b = dy + j, ligne = (ry ? ((b % h) + h) % h : b < 0 ? 0 : b >= h ? h - 1 : b) * w;
    for (let i = 0; i < n; i++) { const a = dx + i, o = (ligne + (rx ? ((a % w) + w) % w : a < 0 ? 0 : a >= w ? w - 1 : a)) * 4, p = poids[4 + j] * poids[i]; lu[0] += d[o] * p; lu[1] += d[o + 1] * p; lu[2] += d[o + 2] * p; lu[3] += d[o + 3] * p; }
  }
  if (large) for (let i = 0; i < 4; i++) if (lu[i] < 0) lu[i] = 0;
}

// Parcourt les pixels d'un triangle (s : x, y, profondeur par sommet) : f(rang du pixel, x, y, poids des trois sommets)
function remplir(s, a, b, c, W, H, centre, f) {
  const ax = s[a * 3], ay = s[a * 3 + 1], bx = s[b * 3], by = s[b * 3 + 1], cx = s[c * 3], cy = s[c * 3 + 1], aire = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
  const X0 = Math.max(0, Math.floor(Math.min(ax, bx, cx))), X1 = Math.min(W - 1, Math.ceil(Math.max(ax, bx, cx))), Y0 = Math.max(0, Math.floor(Math.min(ay, by, cy))), Y1 = Math.min(H - 1, Math.ceil(Math.max(ay, by, cy)));
  for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) {
    const px = x + centre, py = y + centre, u = ((bx - px) * (cy - py) - (by - py) * (cx - px)) / aire, v = ((cx - px) * (ay - py) - (cy - py) * (ax - px)) / aire, q = 1 - u - v;
    if (u >= 0 && v >= 0 && q >= 0) f(y * W + x, u, v, q);
  }
}
const aire = (s, a, b, c) => (s[b * 3] - s[a * 3]) * (s[c * 3 + 1] - s[a * 3 + 1]) - (s[b * 3 + 1] - s[a * 3 + 1]) * (s[c * 3] - s[a * 3]);

// ─── Ombre portée : distances vues depuis la lumière principale → part éclairée d'un point, de 0 à 1 ───
function ombrePortee(pleins, L, flou) {
  const N = 1536, bord = 4, X = norme(croix([0, 0, 1], L)), Y = croix(L, X), carte = new Float32Array(N * N).fill(-1e9), min = [1e9, 1e9], max = [-1e9, -1e9];
  const chaque = (l, f) => { for (let i = 0; i < l.n; i++) { const p = l.pos.subarray(i * 3, i * 3 + 3); f(i * 3, scalaire(p, X), scalaire(p, Y), scalaire(p, L)); } };
  for (const l of pleins) chaque(l, (i, x, y) => { min[0] = Math.min(min[0], x); min[1] = Math.min(min[1], y); max[0] = Math.max(max[0], x); max[1] = Math.max(max[1], y); });
  const ex = (N - 2 * bord) / (max[0] - min[0]), ey = (N - 2 * bord) / (max[1] - min[1]);
  for (const l of pleins) {
    const s = new Float32Array(l.n * 3), im = l.melange === 1 && l.images[0]?.img, uv = l.uv;
    chaque(l, (i, x, y, z) => s.set([(x - min[0]) * ex + bord, (y - min[1]) * ey + bord, z], i));
    for (let t = 0; t < l.idx.length; t += 3) {
      const [a, b, c] = l.idx.subarray(t, t + 3);
      if (Math.abs(aire(s, a, b, c)) < 1e-6) continue;
      remplir(s, a, b, c, N, N, 0, (o, u, v, q) => {
        const z = u * s[a * 3 + 2] + v * s[b * 3 + 2] + q * s[c * 3 + 2];
        if (z <= carte[o]) return;
        if (im) { lire(im, u * uv[a * 2] + v * uv[b * 2] + q * uv[c * 2], u * uv[a * 2 + 1] + v * uv[b * 2 + 1] + q * uv[c * 2 + 1], l.images[0].drapeaux, 1); if (lu[3] < 0.5) return; }
        carte[o] = z;
      });
    }
  }
  const voisins = DISQUE(14).map(([x, y]) => [x * flou, y * flou]);
  return (x, y, z, face) => {
    const a = (x * X[0] + y * X[1] + z * X[2] - min[0]) * ex + bord, b = (x * Y[0] + y * Y[1] + z * Y[2] - min[1]) * ey + bord, d = x * L[0] + y * L[1] + z * L[2] + 0.012 + 0.02 * (1 - face);
    let n = 0;
    for (const [i, j] of voisins) { const p = (a + i) | 0, q = (b + j) | 0; if (p < 0 || q < 0 || p >= N || q >= N || carte[q * N + p] <= d) n++; }
    return n / voisins.length;
  };
}

/**
 * lots : perso.js ; w, h : taille de l'image ; fin : points calculés par pixel, dans chaque sens ; cam : camera()
 * lum : { sol, ciel, cle: { d, c }, appoint: { d, c }, contour: { d, c, p }, reflet: { p, f }, flou, creux: { r, f }, gain }
 * → { w, h, px (RGBA), pieces (rang de la pièce + 1, 0 : vide) }
 */
function dessiner(lots, { w, h, fin, cam, lum }) {
  const W = w * fin, H = h * fin, { oeil, vers, droite, haut, zoom, cadre: [cx, cy, cX, cY] } = cam;
  for (const l of lots) for (const i of l.images) if (i?.img) preparer(i.img);
  const Z = new Float32Array(W * H), C = new Float32Array(W * H * 4), N = new Float32Array(W * H * 2), P = new Uint8Array(W * H); // 1/distance, couleur, normale vue de l'œil, pièce
  const pleins = lots.filter((l) => l.melange < 2), voiles = lots.filter((l) => l.melange >= 2 && l.opacite > 0.01).sort((a, b) => a.prio - b.prio);
  const L = lum.cle.d, eclaire = ombrePortee(pleins, L, lum.flou);

  function lot(l, voile) {
    const [t0, t1] = l.images, i0 = t0?.img, i1 = l.ntex > 1 && t1?.img;
    if (!i0) return;
    const s = new Float32Array(l.n * 3), { pos, nor, uv, idx, melange } = l;
    for (let i = 0; i < l.n; i++) {
      const p = [pos[i * 3] - oeil[0], pos[i * 3 + 1] - oeil[1], pos[i * 3 + 2] - oeil[2]], z = -scalaire(p, vers);
      s.set([((0.5 + (0.5 * zoom * scalaire(p, droite)) / (z * cam.aspect) - cx) / (cX - cx)) * W, ((0.5 - (0.5 * zoom * scalaire(p, haut)) / z - cy) / (cY - cy)) * H, 1 / z], i * 3);
    }
    // Matériau : combinaison de deux textures (numéro spécial, ou deux opérations), réflexion d'environnement, deux faces
    const sh = l.shader, special = sh & 0x8000 ? sh & 0x7fff : -1, reflet0 = special < 0 && (sh & 0x80) > 0, reflet1 = special < 0 ? (sh & 8) > 0 : special !== 5 && special !== 6;
    const uvb = special < 0 && sh & 0x4000 ? l.uv2 : uv, uv0 = l.ntex < 2 ? uvb : uv, op = sh & 7, deuxAlphas = (sh & 0x70) > 0 && melange > 0, mat = l.drapeaux & 1, deuxFaces = l.drapeaux & 4;
    for (let t = 0; t < idx.length; t += 3) {
      const a = idx[t], b = idx[t + 1], c = idx[t + 2], za = s[a * 3 + 2], zb = s[b * 3 + 2], zc = s[c * 3 + 2], S = aire(s, a, b, c), dos = S > 0;
      if (za <= 0 || zb <= 0 || zc <= 0 || Math.abs(S) < 1e-9 || (dos && !deuxFaces)) continue;
      const etendue = Math.sqrt(Math.abs((uv[b * 2] - uv[a * 2]) * (uv[c * 2 + 1] - uv[a * 2 + 1]) - (uv[b * 2 + 1] - uv[a * 2 + 1]) * (uv[c * 2] - uv[a * 2])) / Math.abs(S));
      const e0 = etendue * Math.sqrt(i0.w * i0.h), e1 = i1 ? etendue * Math.sqrt(i1.w * i1.h) : 1;
      remplir(s, a, b, c, W, H, 0.5, (o, u, v, q) => {
        const iz = u * za + v * zb + q * zc;
        if (iz <= Z[o] * (voile ? 0.9995 : 1)) return;
        u *= za / iz; v *= zb / iz; q *= zc / iz;
        const m = (t, n, k) => u * t[a * n + k] + v * t[b * n + k] + q * t[c * n + k]; // valeur interpolée
        let nx = m(nor, 3, 0), ny = m(nor, 3, 1), nz = m(nor, 3, 2);
        const nl = Math.hypot(nx, ny, nz) * (dos ? -1 : 1) || 1; nx /= nl; ny /= nl; nz /= nl;
        const nu = nx * droite[0] + ny * droite[1] + nz * droite[2], nv = nx * haut[0] + ny * haut[1] + nz * haut[2];
        if (reflet0) lire(i0, 0.5 + 0.5 * nu, 0.5 - 0.5 * nv, 3, 0.5); else lire(i0, m(uv0, 2, 0), m(uv0, 2, 1), t0.drapeaux, e0);
        let r = lu[0], g = lu[1], bl = lu[2], al = melange ? lu[3] : 1, lr = 0, lg = 0, lb = 0; // couleur, opacité, lumière propre
        const a0 = lu[3];
        if (melange === 1 && a0 < 0.5) return;
        if (i1) {
          if (reflet1) lire(i1, 0.5 + 0.5 * nu, 0.5 - 0.5 * nv, 3, 0.5); else lire(i1, m(uvb, 2, 0), m(uvb, 2, 1), t1.drapeaux, e1);
          const r2 = lu[0], g2 = lu[1], b2 = lu[2], a2 = lu[3], ajoute = special === 1 || (special >= 4 && special <= 6) || (special < 0 && (op === 3 || op === 7)) ? a2 : special === 2 || special === 7 ? a2 * (1 - a0) : 0;
          if (ajoute || special === 2 || special === 7) { lr = r2 * ajoute; lg = g2 * ajoute; lb = b2 * ajoute; if (op === 3 && special < 0 && deuxAlphas) al = Math.min(1, al + a2); } else if (special >= 0) { // reflets là où la première texture est ajourée
            const f = (x, y) => x * y * 4.4 * (1 - a0) + x * a0;
            if (special === 0 || special === 9 || special === 3) { r = f(r, r2); g = f(g, g2); bl = f(bl, b2); }
          } else if (op !== 3 && op !== 7) { const k = op === 4 || op === 6 ? 4.4 : 1; r *= r2 * k; g *= g2 * k; bl *= b2 * k; if (deuxAlphas && op !== 0 && op !== 6) al = op === 4 ? Math.min(1, al * a2 * 2) : al * a2; }
        }
        r *= l.teinte[0]; g *= l.teinte[1]; bl *= l.teinte[2]; al *= l.opacite;
        if (mat) { r += lr; g += lg; bl += lb; } else {
          const x = m(pos, 3, 0), y = m(pos, 3, 1), z = m(pos, 3, 2), face = nx * L[0] + ny * L[1] + nz * L[2], jour = face > 0 ? face * eclaire(x, y, z, face) : 0, env = 0.5 + 0.5 * nz, { sol, ciel, cle, appoint, contour, reflet } = lum;
          let vx = oeil[0] - x, vy = oeil[1] - y, vz = oeil[2] - z; const vl = Math.hypot(vx, vy, vz); vx /= vl; vy /= vl; vz /= vl;
          const ap = Math.max(0, nx * appoint.d[0] + ny * appoint.d[1] + nz * appoint.d[2]);
          const bord = Math.max(0, nx * contour.d[0] + ny * contour.d[1] + nz * contour.d[2]) * (1 - Math.max(0, nx * vx + ny * vy + nz * vz)) ** contour.p;
          const hl = Math.hypot(L[0] + vx, L[1] + vy, L[2] + vz), eclat = jour > 0 ? reflet.f * Math.max(0, (nx * (L[0] + vx) + ny * (L[1] + vy) + nz * (L[2] + vz)) / hl) ** reflet.p : 0;
          const lumiere = (k, x, propre) => x * (sol[k] + (ciel[k] - sol[k]) * env + cle.c[k] * jour + appoint.c[k] * ap) + propre + contour.c[k] * bord * (0.07 + x) + eclat * (0.03 + x);
          r = lumiere(0, r, lr); g = lumiere(1, g, lg); bl = lumiere(2, bl, lb);
        }
        const p = o * 4;
        if (!voile) {
          Z[o] = iz; C[p] = r; C[p + 1] = g; C[p + 2] = bl; C[p + 3] = 1; N[o * 2] = nu; N[o * 2 + 1] = nv;
          const k = l.pieces; P[o] = k ? k.pieces[Math.min(k.h - 1, Math.max(0, (m(uv, 2, 1) * k.h) | 0)) * k.w + Math.min(k.w - 1, Math.max(0, (m(uv, 2, 0) * k.w) | 0))] : l.piece;
        } else if (melange === 2 || melange === 7) { // transparence
          const f = melange === 7 ? 1 : al; C[p] = C[p] * (1 - al) + r * f; C[p + 1] = C[p + 1] * (1 - al) + g * f; C[p + 2] = C[p + 2] * (1 - al) + bl * f; C[p + 3] += (1 - C[p + 3]) * al;
          if (al > 0.5 && l.piece) P[o] = l.piece;
        } else if (melange === 3 || melange === 4) { // lueur ajoutée
          const f = melange === 4 ? al : 1; r *= f; g *= f; bl *= f; C[p] += r; C[p + 1] += g; C[p + 2] += bl; C[p + 3] = Math.max(C[p + 3], Math.min(1, Math.max(r, g, bl)));
        } else { const f = melange === 6 ? 4.4 : 1; C[p] *= r * f; C[p + 1] *= g * f; C[p + 2] *= bl * f; }
      });
    }
  }
  for (const l of pleins) lot(l, false);
  for (const l of voiles) lot(l, true);

  // ─── Creux : un point entouré de choses plus proches de l'œil s'assombrit ───
  const milieu = (x, y) => (y * fin + (fin >> 1)) * W + x * fin + (fin >> 1), z1 = new Float32Array(w * h), brut = new Float32Array(w * h).fill(1), creux = new Float32Array(w * h).fill(1);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) z1[y * w + x] = Z[milieu(x, y)];
  const pas = DISQUE(20), rayon = lum.creux.r, metre = (zoom * h) / (2 * (cY - cy));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const z0 = z1[y * w + x];
    if (!z0) continue;
    const r = Math.max(3, rayon * metre * z0), nu = N[milieu(x, y) * 2], nv = N[milieu(x, y) * 2 + 1];
    let s = 0, n = 0;
    for (const [i, j] of pas) {
      const X = Math.round(x + i * r), Y = Math.round(y + j * r), z = X >= 0 && Y >= 0 && X < w && Y < h ? z1[Y * w + X] : -1;
      if (z >= 0) n++;
      if (z <= 0) continue;
      const d = 1 / z0 - 1 / z, relief = d - (i * nu - j * nv) * rayon * 0.9;
      if (relief > 0.006) s += Math.min(1, relief / (rayon * 0.6)) * (d < rayon * 1.6 ? 1 : Math.max(0, 1 - (d - rayon * 1.6) / rayon));
    }
    brut[y * w + x] = 1 - lum.creux.f * Math.min(1, (1.7 * s) / Math.max(1, n));
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { // moyenne sur les voisins à la même distance
    const z0 = z1[y * w + x];
    if (!z0) continue;
    let s = 0, n = 0;
    for (let Y = Math.max(0, y - 2); Y <= Math.min(h - 1, y + 2); Y++) for (let X = Math.max(0, x - 2); X <= Math.min(w - 1, x + 2); X++) { const z = z1[Y * w + X]; if (z && Math.abs(1 / z - 1 / z0) <= 0.05) { s += brut[Y * w + X]; n++; } }
    if (n) creux[y * w + x] = s / n;
  }

  // ─── Réduction à la taille finale ───
  const px = new Uint8Array(w * h * 4), pieces = new Uint8Array(w * h), compte = new Uint16Array(32), ton = (v) => { v *= lum.gain; return 255 * versSrgb((v * (1 + v * 0.18)) / (1 + v * 0.42)); };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let r = 0, g = 0, b = 0, a = 0, mieux = 0;
    compte.fill(0);
    for (let j = 0; j < fin; j++) for (let i = 0; i < fin; i++) {
      const o = (y * fin + j) * W + x * fin + i, p = o * 4;
      r += Math.min(1.6, C[p]); g += Math.min(1.6, C[p + 1]); b += Math.min(1.6, C[p + 2]); a += C[p + 3];
      if (C[p + 3] > 0.5 && ++compte[P[o] + 1] > compte[mieux]) mieux = P[o] + 1;
    }
    if (!a) continue;
    const k = creux[y * w + x] / a;
    px.set([ton(r * k), ton(g * k), ton(b * k), Math.round((255 * a) / (fin * fin))], (y * w + x) * 4);
    if (compte[mieux] * 2 >= fin * fin) pieces[y * w + x] = mieux;
  }
  return { w, h, px, pieces };
}

module.exports = { camera, dessiner, lineaire: (hex) => [1, 3, 5].map((i) => LINEAIRE[parseInt(hex.slice(i, i + 2), 16)]) };
