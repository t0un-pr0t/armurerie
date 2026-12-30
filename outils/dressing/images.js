#!/usr/bin/env node
// Dessine les images du dressing de /toun4me : Ohm Let, telle que l'armurerie la montre, dans chaque tenue de
// prive/toun4me/tenues.js, de face et de dos.
//   ARMURERIE=http://localhost:3000 node outils/dressing/images.js [dossier de cache] [spécialisation…]
// ARMURERIE : le site en marche, pour savoir ce que porte Ohm Let.
// Il faut Node 18, ffmpeg (avec libwebp) et 3 Go de mémoire libre. Modèles et textures du jeu : wago.tools (jeu.js).
// Écrit dans prive/toun4me/ :
//   images/<tenue>.webp, <tenue>-dos.webp    le personnage (deux pixels par pixel de l'image officielle)
//   images/<tenue>-zones.webp                quelle pièce est où, à demi-taille : face puis dos (gris = rang de la pièce × 16)
//   images/bustes-<spécialisation>.webp      les vignettes, l'une sous l'autre dans l'ordre des tenues
//   images/fond-<spécialisation>.webp, onglets.webp   peintures du jeu
//   rendus.js                                les pièces montrées par chaque image
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { fork, spawnSync } = require('child_process');
const jeu = require('./jeu.js');

const RACINE = path.join(__dirname, '..', '..'), SORTIE = path.join(RACINE, 'prive', 'toun4me'), IMAGES = path.join(SORTIE, 'images');

// L'apparence d'Ohm Let, retrouvée en comparant des essais à l'image de l'armurerie. La coiffure, cachée par son chapeau, est
// un choix : Long, ou une autre de la table ChrCustomizationChoice.
const LOOK = { 'Skin Color': 4, Face: 7, Markings: 'Owl', 'Markings Color': 4, 'Hair Color': 4, Eyebrows: 'Short', 'Hair Style': 'Long' };
// La caméra et l'instant de l'image officielle (1600×1200) : silhouette recalée à 1,4 % près. CADRE : la partie gardée, en
// pixels de cette image, la même dans scene.js. Le dos se voit de trois quarts.
const CAMERA = { azimut: 12.094, elevation: 6.137, distance: 12.015, champ: 20.797, hauteur: 1.341, aspect: 4 / 3 }, INSTANT = 800, DOS = 205, OFFICIELLE = [1600, 1200];
const CADRE = [490, 262, 1110, 994], ECHELLE = 2, W = (CADRE[2] - CADRE[0]) * ECHELLE, H = (CADRE[3] - CADRE[1]) * ECHELLE;
const BUSTE = [662, 288, 912, 508], VIGNETTE = [200, 176], FOND = [1592, 754], ONGLET = [520, 136]; // vignette : tête et épaules
// Peintures : fichier du jeu, partie gardée [x, y, largeur, hauteur], et lumière de contour accordée. onglet : partie montrée sur
// l'onglet ; ton : gain du rouge, du vert et du bleu, puis exposant, pour une peinture trop claire à côté des autres
const PEINTURES = {
  restauration: { fichier: 4631304, cadre: [10, 786, 1592, 754], contour: '#b4ecc0', onglet: [1010, 830, 590, 156] },
  'hybride-jcj': { fichier: 8423398, cadre: [300, 276, 2394, 1134], contour: '#ffd7a0', onglet: [640, 500, 1100, 290], ton: [0.5, 0.41, 0.32, 1.6] },
  equilibre: { fichier: 4631299, cadre: [10, 10, 1592, 754], contour: '#b0bcff', onglet: [1010, 40, 590, 156] },
  farouche: { fichier: 4631299, cadre: [10, 786, 1592, 754], contour: '#e6a6d8', onglet: [1010, 880, 590, 156] },
  'farouche-tank': { fichier: 4631304, cadre: [10, 10, 1592, 754], contour: '#ffb08c', onglet: [1010, 90, 590, 156] },
};

const ffmpeg = (entree, ...suite) => { const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...suite], { input: entree, maxBuffer: 1 << 28 }); if (r.status !== 0) throw new Error(`ffmpeg : ${r.error?.message || r.stderr}`); return r.stdout; };
const brut = (w, h) => ['-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${w}x${h}`, '-i', 'pipe:0'];
const webp = (nom, px, w, h, qualite) => ffmpeg(px, ...brut(w, h), '-c:v', 'libwebp', ...(qualite ? ['-quality', String(qualite), '-preset', 'drawing'] : ['-lossless', '1']), '-compression_level', '6', path.join(IMAGES, `${nom}.webp`));

// Partie [x, y, largeur, hauteur] d'une image, ramenée à une taille
const pixels = (px, w, h, [x, y, l, H], [tw, th], ton) => ffmpeg(px, ...brut(w, h), '-vf', [`crop=${l}:${H}:${x}:${y}`, `scale=${tw}:${th}:flags=lanczos`, ...(ton ? [`lutrgb=${['r', 'g', 'b'].map((c, i) => `${c}=255*${ton[i]}*pow(val/255\\,${ton[3]})`).join(':')}`] : [])].join(','), '-f', 'rawvideo', '-pix_fmt', 'rgba', 'pipe:1');
const peinture = async (id, partie, taille) => { const { fichier, ton } = PEINTURES[id], p = await jeu.texture(fichier); return pixels(p.px, p.w, p.h, PEINTURES[id][partie], taille, ton); };

const listes = () => require(path.join(RACINE, 'public/simulateur/data/bis/druide.json'));
function chargerTenues() {
  globalThis.window = globalThis;
  globalThis.Equipement = require(path.join(RACINE, 'public/simulateur/js/equipement.js'));
  for (const f of ['ensembles', 'tenues']) require(path.join(SORTIE, `${f}.js`));
  delete globalThis.window;
  return globalThis.Tenues;
}

// Une tenue : deux images, leurs zones, et la vignette (pixels). « Ma tenue » est la même partout, seule sa vignette se répète
async function dessinerTenue({ id, tenue: idTenue, perso }) {
  const { personnage } = require('./perso.js'), { camera, dessiner, lineaire } = require('./rendu.js'), { SPECS, tenues, vues } = globalThis.Tenues || chargerTenues();
  const tenue = tenues(SPECS.find((s) => s.id === id), listes(), perso).find((t) => t.id === idTenue), pieces = vues(tenue, perso), moi = idTenue === 'moi', nom = moi ? 'moi' : `${id}-${idTenue}`;
  const lots = await personnage({ pieces: Object.entries(pieces).map(([emp, objet]) => ({ emp, id: objet })), look: LOOK, t: INSTANT }), zones = Buffer.alloc(W * H * 2, 255), lueur = lineaire(moi ? '#dfe6ff' : PEINTURES[id].contour);
  let vignette = null;
  for (const dos of [0, 1]) {
    const cam = camera({ ...CAMERA, azimut: CAMERA.azimut + dos * DOS, cadre: CADRE.map((v, i) => v / OFFICIELLE[i % 2]) });
    const image = dessiner(lots, { w: W, h: H, fin: 3, cam, lum: {
      sol: [0.2, 0.185, 0.2], ciel: [0.44, 0.46, 0.54], cle: { d: cam.monde(-0.62, 0.72, 0.8), c: [1.05, 0.98, 0.88] }, appoint: { d: cam.monde(0.8, 0.1, 0.5), c: lueur.map((v) => (0.6 + v) * 0.13) },
      contour: { d: cam.monde(0.8, 0.35, -0.45), c: lueur.map((v) => v * 2.35), p: 1.6 }, reflet: { p: 26, f: 0.35 }, flou: 7, creux: { r: 0.075, f: 0.75 }, gain: 1.12 } });
    webp(nom + (dos ? '-dos' : ''), image.px, W, H, 80);
    for (let y = 0; y < H / 2; y++) for (let x = 0; x < W / 2; x++) { const o = (y * W + x + (dos * W) / 2) * 4; zones.fill(image.pieces[(y * W + x) * 2] * 16, o, o + 3); }
    if (!dos) { const [x, y, X, Y] = BUSTE.map((v, i) => (v - CADRE[i % 2]) * ECHELLE); vignette = pixels(image.px, W, H, [x, y, X - x, Y - y], VIGNETTE); }
  }
  webp(`${nom}-zones`, zones, W, H / 2, 0);
  return { nom, cle: moi ? 'moi' : `${id}/${idTenue}`, pieces, vignette };
}

async function tout(cache, specs) {
  const comb = await fetch(`${process.env.ARMURERIE || 'http://localhost:3000'}/api/combattants?instance=labase`).then((r) => r.json()), perso = comb.personnages.find((p) => p.cle === 'eu/ohm-let');
  if (!perso) throw new Error('Ohm Let n’est pas dans la liste « labase »');
  jeu.ouvrir(cache);
  await jeu.chargerTables(require('./perso.js').TABLES);
  fs.mkdirSync(IMAGES, { recursive: true });
  const { SPECS, tenues } = chargerTenues(), par = new Map(SPECS.map((s) => [s.id, tenues(s, listes(), perso).map((t) => t.id)])), faites = new Map();
  const aFaire = [...(specs.length ? [{ id: SPECS[0].id, tenue: 'moi' }] : []), ...specs.flatMap((id) => par.get(id).filter((t) => t !== 'moi').map((tenue) => ({ id, tenue })))];
  // Plusieurs processus : chacun dessine une tenue après l'autre et garde en mémoire les textures déjà lues
  const ouvrier = () => new Promise((ok, non) => {
    const f = fork(__filename, ['--ouvrier', cache], { serialization: 'advanced' }), suite = () => { const t = aFaire.shift(); if (t) f.send({ ...t, perso }); else f.disconnect(); };
    f.on('message', (m) => { if (m.nom) { faites.set(m.cle, m); console.log(m.nom); } suite(); });
    f.on('exit', (code) => (code ? non(new Error(`arrêt ${code}`)) : ok()));
  });
  await Promise.all(Array.from({ length: Math.max(1, Math.min(5, os.cpus().length - 1)) }, ouvrier));
  // Vignettes, fonds et onglets
  for (const id of specs) {
    const l = par.get(id).map((t) => faites.get(t === 'moi' ? t : `${id}/${t}`).vignette);
    webp(`bustes-${id}`, Buffer.concat(l), VIGNETTE[0], VIGNETTE[1] * l.length, 82);
    webp(`fond-${id}`, await peinture(id, 'cadre', FOND), ...FOND, 82);
  }
  const onglets = [];
  for (const { id } of SPECS) onglets.push(await peinture(id, 'onglet', ONGLET));
  webp('onglets', Buffer.concat(onglets), ONGLET[0], ONGLET[1] * onglets.length, 82);
  // Empreinte de toutes les images : elle change leur adresse, pour que le navigateur ne garde pas les anciennes
  const empreinte = crypto.createHash('sha256');
  for (const f of fs.readdirSync(IMAGES).sort()) empreinte.update(fs.readFileSync(path.join(IMAGES, f)));
  const manifeste = path.join(SORTIE, 'rendus.js'), avant = fs.existsSync(manifeste) ? JSON.parse(/\{.*\}/s.exec(fs.readFileSync(manifeste, 'utf8').split('\n').slice(1).join('\n'))[0]).tenues : {};
  for (const [cle, { pieces }] of faites) avant[cle] = pieces;
  const lignes = [...par].flatMap(([id, l]) => l.map((t) => (t === 'moi' ? t : `${id}/${t}`))).filter((cle, i, l) => avant[cle] && l.indexOf(cle) === i).map((cle) => `  ${JSON.stringify(cle)}: ${JSON.stringify(avant[cle])}`);
  fs.writeFileSync(manifeste, `/* Écrit par outils/dressing/images.js : les objets que montre chaque image de images/. Ne pas modifier à la main. */
window.RENDUS = { "date": "${new Date().toISOString().slice(0, 10)}", "v": "${empreinte.digest('hex').slice(0, 10)}", "tenues": {\n${lignes.join(',\n')}\n} };\n`);
}

if (process.argv[2] === '--ouvrier') {
  jeu.ouvrir(process.argv[3]);
  process.on('message', (m) => dessinerTenue(m).then((r) => process.send(r), (e) => { console.error(m.id, m.tenue, e); process.exit(1); }));
  process.send({ pret: true });
} else {
  const [cache = path.join(os.tmpdir(), 'armurerie-dressing'), ...specs] = process.argv.slice(2);
  tout(cache, specs.length ? specs : Object.keys(PEINTURES)).catch((e) => { console.error(e.message); process.exit(1); });
}
