// Formats des fichiers du jeu : images BLP2, modèles M2 et leur découpe .skin (voir wowdev.wiki)
'use strict';

// ─── BLP2 : palette, BGRA ou blocs compressés → { w, h, px } (RGBA) ───
// Blocs de 4×4 pixels. sorte : 1 (DXT1), 3 (DXT3), 5 (DXT5) ou 11 (deux voies, BC5)
function decompresser(b, debut, w, h, sorte) {
  const px = new Uint8Array(w * h * 4), large = Math.max(1, (w + 3) >> 2), haut = Math.max(1, (h + 3) >> 2), taille = sorte === 1 ? 8 : 16;
  const c = new Uint8Array(16), alpha = new Uint8Array(16), vert = new Uint8Array(16), paliers = new Uint8Array(8);
  const voie = (o, sortie) => { // 16 valeurs codées sur 3 bits entre deux bornes
    const x = b[o], y = b[o + 1];
    paliers[0] = x; paliers[1] = y;
    for (let i = 1; i < 7; i++) paliers[i + 1] = x > y ? ((7 - i) * x + i * y) / 7 : i < 5 ? ((5 - i) * x + i * y) / 5 : i === 5 ? 0 : 255;
    let bits = 0n;
    for (let i = 0; i < 6; i++) bits |= BigInt(b[o + 2 + i]) << BigInt(8 * i);
    for (let i = 0; i < 16; i++) sortie[i] = paliers[Number((bits >> BigInt(3 * i)) & 7n)];
  };
  const couleur = (v, i) => { const r = (v >> 11) & 31, g = (v >> 5) & 63, u = v & 31; c[i] = (r << 3) | (r >> 2); c[i + 1] = (g << 2) | (g >> 4); c[i + 2] = (u << 3) | (u >> 2); c[i + 3] = 255; };
  for (let by = 0; by < haut; by++) for (let bx = 0; bx < large; bx++) {
    const o = debut + (by * large + bx) * taille;
    if (o + taille > b.length) continue;
    const poser = (f) => { for (let i = 0; i < 16; i++) { const x = bx * 4 + (i & 3), y = by * 4 + (i >> 2); if (x < w && y < h) f(i, (y * w + x) * 4); } };
    alpha.fill(255);
    if (sorte === 11) { voie(o, alpha); voie(o + 8, vert); poser((i, q) => { px[q] = alpha[i]; px[q + 1] = vert[i]; px[q + 2] = px[q + 3] = 255; }); continue; }
    if (sorte === 3) for (let i = 0; i < 8; i++) { alpha[i * 2] = (b[o + i] & 15) * 17; alpha[i * 2 + 1] = (b[o + i] >> 4) * 17; }
    if (sorte === 5) voie(o, alpha);
    const k = o + taille - 8, c0 = b.readUInt16LE(k), c1 = b.readUInt16LE(k + 2), bits = b.readUInt32LE(k + 4), quatre = c0 > c1 || sorte !== 1;
    couleur(c0, 0); couleur(c1, 4);
    for (let j = 0; j < 3; j++) { c[8 + j] = quatre ? (2 * c[j] + c[4 + j]) / 3 : (c[j] + c[4 + j]) / 2; c[12 + j] = quatre ? (c[j] + 2 * c[4 + j]) / 3 : 0; }
    c[11] = 255; c[15] = quatre ? 255 : 0;
    poser((i, q) => { const s = ((bits >>> (2 * i)) & 3) * 4; px[q] = c[s]; px[q + 1] = c[s + 1]; px[q + 2] = c[s + 2]; px[q + 3] = sorte === 1 ? c[s + 3] : alpha[i]; });
  }
  return px;
}
function lireBlp(b) {
  if (b.toString('latin1', 0, 4) !== 'BLP2') throw new Error('Image BLP2 attendue');
  const codage = b[8], profondeur = b[9], type = b[10], w = b.readUInt32LE(12), h = b.readUInt32LE(16), p = b.readUInt32LE(20);
  if (codage === 2) return { w, h, px: decompresser(b, p, w, h, { 1: 3, 7: 5, 11: 11 }[type] || 1) };
  const px = new Uint8Array(w * h * 4), A = p + w * h;
  for (let i = 0; i < w * h; i++) {
    const direct = codage === 3 || codage === 4, c = direct ? p + i * 4 : 148 + b[p + i] * 4; // pixels BGRA, ou palette puis alpha
    px[i * 4] = b[c + 2]; px[i * 4 + 1] = b[c + 1]; px[i * 4 + 2] = b[c];
    px[i * 4 + 3] = !profondeur ? 255 : direct ? b[c + 3] : profondeur === 8 ? b[A + i] : profondeur === 4 ? ((b[A + (i >> 1)] >> ((i & 1) * 4)) & 15) * 17 : ((b[A + (i >> 3)] >> (i & 7)) & 1) * 255;
  }
  return { w, h, px };
}

// ─── M2 : sommets, os animés, matériaux, points d'attache ───
function blocs(b) {
  const r = {};
  for (let p = 0; p + 8 <= b.length;) { const n = b.readUInt32LE(p + 4); r[b.toString('latin1', p, p + 4)] ||= b.subarray(p + 8, p + 8 + n); p += 8 + n; }
  return r;
}
const entiers = (b) => (b ? Array.from({ length: b.length >> 2 }, (_, i) => b.readUInt32LE(i * 4)) : []);
function lireM2(fichier) {
  const B = blocs(fichier), d = B.MD21, u16 = (o) => d.readUInt16LE(o), i16 = (o) => d.readInt16LE(o), u32 = (o) => d.readUInt32LE(o), f32 = (o) => d.readFloatLE(o);
  const v3 = (o) => [f32(o), f32(o + 4), f32(o + 8)], sur1 = (o) => i16(o) / 32767, quat = (o) => [0, 2, 4, 6].map((k) => { const x = i16(o + k); return (x < 0 ? x + 32768 : x - 32767) / 32767; });
  const tableau = (o, pas, f) => { const n = u32(o), p = u32(o + 4); return Array.from({ length: n }, (_, i) => f(p + i * pas)); };
  // Piste d'animation : une liste d'instants et de valeurs par séquence, ou une boucle commune à toutes
  const piste = (o, pas, f) => {
    const temps = o + 4, valeurs = o + 12, n = u32(temps);
    return { lisse: u16(o) > 0, boucle: i16(o + 2), n, lire(s) {
      if (s >= n || s >= u32(valeurs)) return null;
      const a = u32(temps + 4) + s * 8, c = u32(valeurs + 4) + s * 8, na = u32(a), pa = u32(a + 4), nc = u32(c), pc = u32(c + 4);
      if (!na || !nc || pa + na * 4 > d.length || pc + nc * pas > d.length) return null; // séquence rangée dans un autre fichier
      return { t: Array.from({ length: na }, (_, i) => u32(pa + i * 4)), v: Array.from({ length: nc }, (_, i) => f(pc + i * pas)) };
    } };
  };
  const numeros = entiers(B.TXID), n = u32(0x3c), p = u32(0x40);
  const m = {
    skins: entiers(B.SFID), boucles: tableau(0x14, 4, u32), sequences: tableau(0x1c, 64, (o) => ({ id: u16(o), variante: u16(o + 2) })),
    os: tableau(0x2c, 88, (o) => ({ cle: d.readInt32LE(o), drapeaux: u32(o + 4), parent: i16(o + 8), t: piste(o + 16, 12, v3), r: piste(o + 36, 8, quat), s: piste(o + 56, 12, v3), pivot: v3(o + 76) })),
    pos: new Float32Array(n * 3), nor: new Float32Array(n * 3), uv: new Float32Array(n * 2), uv2: new Float32Array(n * 2), poids: new Uint8Array(n * 4), idx: new Uint8Array(n * 4),
    couleurs: tableau(0x48, 40, (o) => ({ c: piste(o, 12, v3), a: piste(o + 20, 2, sur1) })), transparences: tableau(0x58, 20, (o) => piste(o, 2, sur1)),
    textures: tableau(0x50, 16, (o) => ({ type: u32(o), drapeaux: u32(o + 4) })).map((t, i) => ({ ...t, id: numeros[i] || 0 })),
    materiaux: tableau(0x70, 4, (o) => ({ drapeaux: u16(o), melange: u16(o + 2) })), texCombos: tableau(0x80, 2, u16), transpCombos: tableau(0x90, 2, u16),
    attaches: tableau(0xf0, 40, (o) => ({ os: u16(o + 4), pos: v3(o + 8) })), attParId: tableau(0xf8, 2, i16),
  };
  for (let i = 0; i < n; i++) {
    const o = p + i * 48;
    m.pos.set(v3(o), i * 3); m.nor.set(v3(o + 20), i * 3);
    m.uv.set([f32(o + 32), f32(o + 36)], i * 2); m.uv2.set([f32(o + 40), f32(o + 44)], i * 2);
    for (let k = 0; k < 4; k++) { m.poids[i * 4 + k] = d[o + 12 + k]; m.idx[i * 4 + k] = d[o + 16 + k]; }
  }
  return m;
}
function lireSkin(b) {
  if (b.toString('latin1', 0, 4) !== 'SKIN') throw new Error('Fichier .skin attendu');
  const u16 = (o) => b.readUInt16LE(o), tableau = (o, pas, f) => Array.from({ length: b.readUInt32LE(o) }, (_, i) => f(b.readUInt32LE(o + 4) + i * pas));
  return {
    sommets: tableau(4, 2, u16), indices: tableau(12, 2, u16),
    sections: tableau(28, 48, (o) => ({ id: u16(o), sommet: u16(o + 4), sommets: u16(o + 6), indice: u16(o + 8) + (u16(o + 2) << 16), indices: u16(o + 10) })),
    lots: tableau(36, 24, (o) => ({ prio: b.readInt8(o + 1), shader: u16(o + 2), section: u16(o + 4), couleur: b.readInt16LE(o + 8), materiau: u16(o + 10), ntex: u16(o + 14), tex: u16(o + 16), transp: u16(o + 20) })),
  };
}
// Matrices (3×4) des os du visage choisi : fichier .bone
function lireOsVisage(b) {
  const r = {}, B = blocs(b.subarray(4)), n = B.BIDA ? B.BIDA.length / 2 : 0;
  for (let i = 0; i < n; i++) { const f = (k) => B.BOMT.readFloatLE(i * 64 + k * 4); r[B.BIDA.readUInt16LE(i * 2)] = [f(0), f(4), f(8), f(12), f(1), f(5), f(9), f(13), f(2), f(6), f(10), f(14)]; }
  return r;
}

module.exports = { lireBlp, lireM2, lireSkin, lireOsVisage };
