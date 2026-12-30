// Le personnage habillé, comme le jeu le monte : géométries choisies par les pièces, textures d'armure posées région par
// région sur la peau, casque, épaules et armes accrochés aux os. Les tables doivent être chargées avant (TABLES, jeu.js).
'use strict';
const { table, fichier, texture } = require('./jeu.js');
const { lireM2, lireSkin, lireOsVisage } = require('./formats.js');

const TABLES = ['ItemModifiedAppearance', 'ItemAppearance', 'ItemDisplayInfo', 'ItemDisplayInfoMaterialRes', 'ItemDisplayInfoModelMatRes', 'ModelFileData', 'TextureFileData',
  'ComponentModelFileData', 'ComponentTextureFileData', 'HelmetGeosetData', 'Item', 'CharComponentTextureSections', 'ChrModelTextureLayer', 'ChrModelMaterial', 'ChrCustomizationElement',
  'ChrCustomizationGeoset', 'ChrCustomizationMaterial', 'ChrCustomizationBoneSet', 'ChrCustomizationOption', 'ChrCustomizationChoice'];
// Elfe de la nuit (race 4), corps féminin, druide (classe 11) : modèle, ligne de ChrModel, disposition des textures
const RACE = 4, SEXE = 1, CLASSE = 11, CORPS = 921844, CHR_MODEL = 8, DISPOSITION = 110;
// Un pixel dessiné garde le rang de sa pièce dans cette liste (0 : la peau, les cheveux)
const PIECES = ['', 'head', 'shoulder', 'back', 'chest', 'wrist', 'hand', 'waist', 'leg', 'foot', 'weapon', 'offHand', 'tabard', 'shirt'], rang = (emp) => PIECES.indexOf(emp);

const par = (lignes, cle) => { const m = new Map(); for (const l of lignes) { if (!m.has(l[cle])) m.set(l[cle], []); m.get(l[cle]).push(l); } return m; };
const index = new Map();
const chercher = (nom, cle, v) => { const k = `${nom}.${cle}`; if (!index.has(k)) index.set(k, par(table(nom), cle)); return index.get(k).get(v) || []; };

// ─── Matrices affines 3×4 ───
const IDENTITE = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];
const mul = (a, b) => { const r = new Array(12); for (let i = 0; i < 12; i += 4) for (let j = 0; j < 4; j++) r[i + j] = a[i] * b[j] + a[i + 1] * b[4 + j] + a[i + 2] * b[8 + j] + (j === 3 ? a[i + 3] : 0); return r; };
const deplacer = ([x, y, z]) => [1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z], etirer = ([x, y, z]) => [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0];
const tourner = ([x, y, z, w]) => [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 0, 2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), 0, 2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y), 0];

// ─── Animation : valeur d'une piste à l'instant t (ms), puis matrice de chaque os ───
function valeur(piste, seq, t, defaut, boucles) {
  const commune = piste.boucle >= 0, k = piste.lire(commune ? 0 : seq) || (!commune && piste.n === 1 ? piste.lire(0) : null);
  if (!k) return defaut;
  if (commune && boucles[piste.boucle]) t %= boucles[piste.boucle];
  const n = k.t.length;
  if (n === 1 || t <= k.t[0]) return k.v[0];
  if (t >= k.t[n - 1]) return k.v[n - 1];
  let i = 0;
  while (i < n - 2 && k.t[i + 1] <= t) i++;
  const a = k.v[i], b = k.v[i + 1], u = (t - k.t[i]) / (k.t[i + 1] - k.t[i] || 1);
  if (!piste.lisse) return a;
  if (!Array.isArray(a)) return a + (b - a) * u;
  const s = a.length === 4 && a.reduce((q, x, j) => q + x * b[j], 0) < 0 ? -1 : 1, r = a.map((x, j) => x + (b[j] * s - x) * u), l = a.length === 4 ? Math.hypot(...r) : 1;
  return r.map((x) => x / l);
}
// autre(i) : séquence propre à un os (doigts fermés sur l'arme) ; visage : déformations des os du visage choisi
function poser(m, seq, t, { autre = () => null, visage = {} } = {}) {
  const M = [];
  m.os.forEach((o, i) => {
    const a = autre(i), s = a ?? seq, x = a == null ? t : 0;
    let l = mul(deplacer(o.pivot), deplacer(valeur(o.t, s, x, [0, 0, 0], m.boucles)));
    l = mul(mul(l, tourner(valeur(o.r, s, x, [0, 0, 0, 1], m.boucles))), etirer(valeur(o.s, s, x, [1, 1, 1], m.boucles)));
    if (visage[i]) l = mul(l, visage[i]);
    l = mul(l, deplacer(o.pivot.map((v) => -v)));
    M[i] = o.parent >= 0 ? mul(M[o.parent], l) : l;
  });
  return M;
}

// ─── Modèle → lots de triangles posés dans le monde ───
const modeles = new Map();
function modele(id) {
  if (!modeles.has(id)) modeles.set(id, (async () => { const b = await fichier(id), m = b && lireM2(b), s = m?.skins[0] && await fichier(m.skins[0]); return s ? { ...m, skin: lireSkin(s) } : null; })());
  return modeles.get(id);
}
function section(m, s, os) {
  const n = s.sommets, r = { n, pos: new Float32Array(n * 3), nor: new Float32Array(n * 3), uv: new Float32Array(n * 2), uv2: new Float32Array(n * 2), idx: new Uint32Array(s.indices) };
  for (let i = 0; i < n; i++) {
    const v = m.skin.sommets[s.sommet + i], [x, y, z] = m.pos.subarray(v * 3), [a, b, c] = m.nor.subarray(v * 3), g = new Array(12).fill(0);
    let total = 0;
    for (let k = v * 4; k < v * 4 + 4; k++) { const p = m.poids[k] / 255, o = p && os[m.idx[k]]; if (!o) continue; total += p; for (let j = 0; j < 12; j++) g[j] += o[j] * p; }
    if (!total) { g.splice(0, 12, ...(os.monde || IDENTITE)); total = 1; }
    const N = [g[0] * a + g[1] * b + g[2] * c, g[4] * a + g[5] * b + g[6] * c, g[8] * a + g[9] * b + g[10] * c], l = Math.hypot(...N) || 1;
    r.pos.set([0, 4, 8].map((j) => (g[j] * x + g[j + 1] * y + g[j + 2] * z + g[j + 3]) / total), i * 3);
    r.nor.set(N.map((q) => q / l), i * 3);
    r.uv.set(m.uv.subarray(v * 2, v * 2 + 2), i * 2); r.uv2.set(m.uv2.subarray(v * 2, v * 2 + 2), i * 2);
  }
  for (let i = 0; i < s.indices; i++) r.idx[i] = m.skin.indices[s.indice + i] - s.sommet;
  return r;
}
// garde(géométrie) : à dessiner ou non ; image(type) : texture que le modèle laisse au personnage ou à l'objet
async function lots(m, os, { t, image, garde = () => true, piece = 0 }) {
  const r = [], faites = new Map();
  for (const l of m.skin.lots) {
    const s = m.skin.sections[l.section];
    if (!s || !garde(s.id)) continue;
    if (!faites.has(l.section)) faites.set(l.section, section(m, s, os));
    const images = [], mat = m.materiaux[l.materiau] || { drapeaux: 0, melange: 0 }, c = m.couleurs[l.couleur], voile = m.transparences[m.transpCombos[l.transp]];
    for (let k = 0; k < Math.max(1, l.ntex); k++) { const x = m.textures[m.texCombos[l.tex + k]]; images.push(x ? { img: x.type ? await image(x.type) : await texture(x.id), drapeaux: x.drapeaux, type: x.type } : null); }
    r.push({ ...faites.get(l.section), ...mat, id: s.id, images, ntex: l.ntex, shader: l.shader, prio: l.prio, piece, teinte: c ? valeur(c.c, 0, t, [1, 1, 1], m.boucles) : [1, 1, 1],
      opacite: (voile ? valeur(voile, 0, t, 1, m.boucles) : 1) * (c ? valeur(c.a, 0, t, 1, m.boucles) : 1) });
  }
  return r;
}

// ─── Apparence d'un objet ───
// Le fichier qui convient le mieux : même race, même corps, même classe, sinon celui qui va à tous
function note(c) {
  if (!c) return 1;
  return (c.RaceID === RACE ? 8 : c.RaceID ? -100 : 0) + (c.GenderIndex === SEXE ? 4 : c.GenderIndex < 2 ? -50 : 0) + (c.ClassID === CLASSE ? 2 : c.ClassID ? -20 : 0);
}
const choisir = (ids, nom) => ids.map((id) => ({ id, c: chercher(nom, 'ID', id)[0] })).sort((a, b) => note(b.c) - note(a.c) || a.id - b.id);
const textureDe = (id) => choisir(chercher('TextureFileData', 'MaterialResourcesID', id).map((x) => x.FileDataID), 'ComponentTextureFileData')[0]?.id || 0;
const modelesDe = (id) => choisir(chercher('ModelFileData', 'ModelResourcesID', id).map((x) => x.FileDataID), 'ComponentModelFileData');
function apparenceObjet(id) {
  const a = [...chercher('ItemModifiedAppearance', 'ItemID', id)].sort((x, y) => x.ItemAppearanceModifierID - y.ItemAppearanceModifierID)[0];
  const d = a && chercher('ItemDisplayInfo', 'ID', chercher('ItemAppearance', 'ID', a.ItemAppearanceID)[0]?.ItemDisplayInfoID)[0];
  if (!d) return null;
  const deux = (k) => [d[`${k}_0`], d[`${k}_1`]], textures = [{}, {}];
  deux('ModelMaterialResourcesID').forEach((x, i) => { if (x) textures[i][2] = textureDe(x); });
  for (const x of chercher('ItemDisplayInfoModelMatRes', 'ItemDisplayInfoID', d.ID)) textures[x.ModelIndex][x.TextureType] = textureDe(x.MaterialResourcesID);
  return { type: chercher('Item', 'ID', id)[0]?.InventoryType, geo: [0, 1, 2, 3].map((i) => d[`GeosetGroup_${i}`]), modeles: deux('ModelResourcesID').map((x) => (x ? modelesDe(x) : [])), textures,
    regions: chercher('ItemDisplayInfoMaterialRes', 'ItemDisplayInfoID', d.ID).map((x) => ({ region: x.ComponentSection, tex: textureDe(x.MaterialResourcesID) })), masque: deux('HelmetGeosetVis')[SEXE] };
}
// Groupes de géométries (cheveux, oreilles…) que cache un casque
const caches = (a) => chercher('HelmetGeosetData', 'HelmetGeosetVisDataID', a.masque).filter((x) => x.RaceID === RACE || (x.RaceBitSelection >> (RACE - 1)) & 1).map((x) => x.HideGeosetGroup);

// ─── Peau, visage, coiffure… { 'Skin Color': 4, 'Hair Style': 'Long'… } : nom du choix, ou son rang dans le jeu ───
function apparencePerso(choix) {
  const ids = new Set();
  for (const o of table('ChrCustomizationOption').filter((x) => x.ChrModelID === CHR_MODEL)) {
    const l = [...chercher('ChrCustomizationChoice', 'ChrCustomizationOptionID', o.ID)].sort((a, b) => a.OrderIndex - b.OrderIndex), v = choix[o.Name_lang] ?? 0;
    const c = typeof v === 'string' ? l.find((x) => x.Name_lang === v) : l[v];
    if (c) ids.add(c.ID); else if (o.Name_lang in choix) throw new Error(`Apparence inconnue : ${o.Name_lang}, ${v}`);
  }
  const r = { geo: {}, cible: {}, visage: 0 };
  for (const e of table('ChrCustomizationElement')) {
    if (!ids.has(e.ChrCustomizationChoiceID) || (e.RelatedChrCustomizationChoiceID && !ids.has(e.RelatedChrCustomizationChoiceID))) continue;
    const g = chercher('ChrCustomizationGeoset', 'ID', e.ChrCustomizationGeosetID)[0], m = chercher('ChrCustomizationMaterial', 'ID', e.ChrCustomizationMaterialID)[0];
    if (g) r.geo[g.GeosetType] = g.GeosetID;
    if (m) r.cible[m.ChrModelTextureTargetID] = chercher('TextureFileData', 'MaterialResourcesID', m.MaterialResourcesID)[0]?.FileDataID;
    if (e.ChrCustomizationBoneSetID) r.visage = chercher('ChrCustomizationBoneSet', 'ID', e.ChrCustomizationBoneSetID)[0]?.BoneFileDataID || 0;
  }
  return r;
}

// ─── Textures composées ───
const cubique = (t) => { t = Math.abs(t); return t < 1 ? (1.5 * t - 2.5) * t * t + 1 : t < 2 ? ((-0.5 * t + 2.5) * t - 4) * t + 2 : 0; };
// Image ramenée à w×h : moyenne si elle rétrécit, bicubique si elle grandit
function ajuster(im, w, h) {
  if (im.w === w && im.h === h) return im.px;
  const passe = (src, n, autre, cible, lire) => { // n → cible le long d'un axe ; lire(i, j) : rang d'un pixel source
    const r = new Float32Array(cible * autre * 4), pas = n / cible;
    for (let x = 0; x < cible; x++) {
      const p = [];
      if (pas > 1) for (let i = Math.floor(x * pas); i < Math.max(Math.floor(x * pas) + 1, (x + 1) * pas); i++) p.push([Math.min(i, n - 1), 1]);
      else { const c = (x + 0.5) * pas - 0.5, i0 = Math.floor(c) - 1; for (let i = i0; i < i0 + 4; i++) p.push([Math.max(0, Math.min(n - 1, i)), cubique(c - i)]); }
      const total = p.reduce((s, q) => s + q[1], 0);
      for (let y = 0; y < autre; y++) for (const [i, k] of p) for (let c = 0; c < 4; c++) r[(y * cible + x) * 4 + c] += (src[lire(i, y) * 4 + c] * k) / total;
    }
    return r;
  };
  const a = passe(im.px, im.w, im.h, w, (i, j) => j * im.w + i), b = passe(a, im.h, w, h, (i, j) => i * w + j), r = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < 4; c++) r[(y * w + x) * 4 + c] = b[(x * h + y) * 4 + c]; // la seconde passe rend l'image couchée
  return r;
}
// Pose une image sur la peau. melange : 1 remplacer, 3 ajouter, 4 multiplier, 6 incruster, sinon transparence
function couvrir(peau, im, { X, Y, Width: w, Height: h }, melange, piece) {
  const s = ajuster(im, w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const p = (y * w + x) * 4, o = (Y + y) * peau.w + X + x, a = melange === 1 ? 1 : s[p + 3] / 255;
    if (!a) continue;
    for (let c = 0; c < 3; c++) {
      const d = peau.px[o * 4 + c] / 255, e = s[p + c] / 255, v = melange === 6 ? (d < 0.5 ? 2 * d * e : 1 - 2 * (1 - d) * (1 - e)) : melange === 4 ? d * e : melange === 3 ? Math.min(1, d + e) : e;
      peau.px[o * 4 + c] = 255 * (d + (v - d) * a);
    }
    if (melange === 1) peau.px[o * 4 + 3] = 255;
    if (piece && a > 0.4) peau.pieces[o] = piece;
  }
}

/** pieces : [{ emp, id }] ; look : apparence ; t : instant de la pose debout, en ms → lots à dessiner (rendu.js) */
async function personnage({ pieces, look, t }) {
  const m = await modele(CORPS), A = apparencePerso(look), P = {};
  for (const p of pieces) { const a = rang(p.emp) > 0 && apparenceObjet(p.id); if (a) P[p.emp] = a; }

  // Géométries : une par groupe (numéro = groupe × 100 + variante). Le corps nu, l'apparence, puis les pièces
  const G = {}, SANS_DEFAUT = [16, 17, 35, 36, 37, 39];
  for (const s of m.skin.sections) { const g = Math.floor(s.id / 100); if (g && s.id % 100 === 1 && !SANS_DEFAUT.includes(g)) G[g] = 1; }
  Object.assign(G, A.geo, { 17: 1, 32: 2 }); // lueur des yeux des elfes de la nuit, tête
  let coiffure = A.geo[0] ?? 1;
  delete G[0];
  const met = (emp, i, groupe) => { const v = P[emp]?.geo[i]; if (v > 0) G[groupe] = v + 1; };
  met('shirt', 0, 8); met('shirt', 1, 10); met('leg', 0, 11); met('leg', 1, 9); met('leg', 2, 13); met('foot', 0, 5);
  met('chest', 0, 8); met('chest', 1, 10); met('chest', 2, 13); met('chest', 3, 22); met('hand', 0, 4); met('hand', 1, 23); met('waist', 0, 18); met('back', 0, 15);
  if (P.foot) G[20] = P.foot.geo[1] > 0 ? P.foot.geo[1] : 2;
  if (P.hand?.geo[0] > 0) G[8] = 1; // de grands gants cachent les manches
  const robe = G[13] === 2;
  if (P.tabard && !robe) G[12] = 2;
  if (robe) { G[9] = G[11] = G[12] = 1; if (P.foot) G[5] = 1; }
  if (P.head) for (const g of caches(P.head)) { if (g === 0) coiffure = 1; else if (g in G) G[g] = g === 7 || g === 34 || SANS_DEFAUT.includes(g) ? null : 1; }
  const garde = (id) => { const g = Math.floor(id / 100); return g ? G[g] != null && id === g * 100 + G[g] : id === 0 || id === coiffure; };

  // Peau : les couches de l'apparence, puis chaque pièce dans ses régions du corps
  const regions = new Map(table('CharComponentTextureSections').filter((x) => x.CharComponentTextureLayoutID === DISPOSITION).map((x) => [x.SectionType, x])), images = new Map();
  const couches = table('ChrModelTextureLayer').filter((x) => x.CharComponentTextureLayoutsID === DISPOSITION).sort((a, b) => a.Layer - b.Layer);
  for (const { TextureType: type, Width: w, Height: h } of table('ChrModelMaterial').filter((x) => x.CharComponentTextureLayoutsID === DISPOSITION)) {
    const peau = { w, h, px: new Uint8Array(w * h * 4), pieces: new Uint8Array(w * h) };
    for (const c of couches.filter((x) => x.TextureType === type)) {
      const im = await texture(A.cible[c.ChrModelTextureTargetID_0]), ou = c.TextureSectionTypeBitMask;
      if (!im || (ou === 8 && (P.chest || P.shirt)) || (ou === 32 && (P.leg || robe))) continue; // sous-vêtements, sous une armure
      images.set(type, peau);
      if (ou === -1) couvrir(peau, im, { X: 0, Y: 0, Width: w, Height: h }, c.BlendMode); else for (const [n, r] of regions) if (ou & (1 << n)) couvrir(peau, im, r, c.BlendMode);
    }
    if (type !== 1) continue;
    const ordre = ['shirt', 'leg', 'foot', 'chest', 'tabard', 'waist', 'wrist', 'hand'];
    if (P.leg?.geo[2] > 0) ordre.unshift(...ordre.splice(2, 1)); // une jupe longue passe par-dessus les bottes
    for (const emp of ordre) for (const { region, tex } of P[emp]?.regions || []) { const r = regions.get(region), im = await texture(tex); if (r && im) couvrir(peau, im, r, 2, rang(emp)); }
  }
  if (!images.has(10)) images.set(10, images.get(6));
  if (P.back) images.set(2, await texture(P.back.textures[0][2]));

  // Pose debout du jeu, doigts refermés sur ce que la main tient
  const debout = m.sequences.findIndex((s) => s.id === 0 && s.variante === 0), fermer = m.sequences.findIndex((s) => s.id === 15), bouclier = P.offHand?.type === 14;
  const doigt = (i, de, a) => { for (; i >= 0; i = m.os[i].parent) if (m.os[i].cle >= de && m.os[i].cle <= a) return true; return false; };
  const tient = m.os.map((_, i) => (P.weapon && doigt(i, 8, 12)) || (P.offHand && !bouclier && doigt(i, 13, 17)));
  const os = poser(m, debout, t, { autre: (i) => (tient[i] ? fermer : null), visage: A.visage ? lireOsVisage(await fichier(A.visage)) : {} });
  const r = await lots(m, os, { t, garde, image: (type) => images.get(type) });
  for (const l of r) {
    const g = Math.floor(l.id / 100);
    if (g === 15) l.piece = rang('back');
    if (g === 17) l.opacite *= 0.45; // flammèches des yeux, dosées sur l'image de l'armurerie
    if (l.images[0]?.type === 1) l.pieces = images.get(1);
  }

  // Modèles accrochés au squelette
  const accrocher = async (emp, k, point, cote) => {
    const a = P[emp], f = a?.modeles[k].find((x) => cote == null || x.c?.PositionIndex === cote) || a?.modeles[k][0], x = f && await modele(f.id), ou = m.attaches[m.attParId[point]];
    if (!x || !ou) return;
    const monde = mul(os[ou.os], deplacer(ou.pos)), siens = poser(x, Math.max(0, x.sequences.findIndex((s) => s.id === 0)), t).map((o) => mul(monde, o));
    siens.monde = monde;
    r.push(...await lots(x, siens, { t, piece: rang(emp), image: (type) => texture(a.textures[k][type]) }));
  };
  await accrocher('head', 0, 11); await accrocher('shoulder', 0, 6, 0); await accrocher('shoulder', 1, 5, 1);
  await accrocher('weapon', 0, 1); await accrocher('offHand', 0, bouclier ? 0 : 2);
  return r;
}

module.exports = { TABLES, PIECES, personnage };
