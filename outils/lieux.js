#!/usr/bin/env node
// Peintures des donjons et des raids (public/lieux/), pour les pages « Partir en donjon » et « Partir en raid » : l'écran de
// chargement de chacun, dans les fichiers du jeu (wago.tools, voir dressing/jeu.js), sans son cadre ni son titre.
//   node outils/lieux.js [dossier de cache]
// Il faut Node 18 et ffmpeg avec libwebp. Écrit <image>.webp, et <image>-mini.webp pour la liste.
'use strict';
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const jeu = require('./dressing/jeu.js');

const SORTIE = path.join(__dirname, '..', 'public', 'lieux');
// Fichier de l'écran (table LoadingScreens), et milieu de la vignette en part de la largeur
const ECRANS = {
  ragefeu: [131862, 0.5], thanes: [7963781, 0.5], lamentations: [131882, 0.42], mortemines: [131833, 0.45], lordaeron: [7963782, 0.6], ombrecroc: [131869, 0.34],
  brassenoire: [131823, 0.3], gnomeregan: [131841, 0.5], kraal: [131865, 0.5], prison: [131870, 0.45], paluns: [7963777, 0.62], monastere: [131852, 0.6],
  souilles: [131864, 0.45], submergee: [7963741, 0.42], uldaman: [131876, 0.5], maraudon: [131850, 0.36], kroldok: [7963780, 0.62], temple: [131872, 0.5],
  zulfarrak: [131885, 0.55], noiregueules: [7963784, 0.62], alcaz: [7963734, 0.6], rochenoire: [131824, 0.35], pic: [131825, 0.36], haches: [131835, 0.32],
  scholomance: [131868, 0.45], stratholme: [131871, 0.4], faconneur: [7963783, 0.62], dalaran: [7963775, 0.72], saisons: [7963774, 0.7], hyjal: [7963778, 0.62], onyxia: [131863, 0.62],
};
// Les anciens écrans, carrés, s'affichent en 4:3 dans un cadre de parchemin ; les nouveaux ont deux bandes unies
const partie = ({ w, h }) => (w === h ? { y: 0.24, h: 0.554, forme: 4 / 3 } : { y: 0.17, h: 0.66, forme: w / h });
const HAUTEUR = 720, MINI = [296, 128];

(async () => {
  jeu.ouvrir(process.argv[2] || path.join(os.tmpdir(), 'jeu-wow-forever'));
  for (const [nom, [fichier, milieu]] of Object.entries(ECRANS)) {
    const t = await jeu.texture(fichier), p = partie(t), L = Math.round((HAUTEUR * p.forme) / p.h / 2) * 2;
    const coupe = `crop=${t.w}:${Math.round(t.h * p.h)}:0:${Math.round(t.h * p.y)},scale=${L}:${HAUTEUR}:flags=lanczos`, l = Math.round((HAUTEUR * MINI[0]) / MINI[1]);
    const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${t.w}x${t.h}`, '-i', 'pipe:0',
      '-filter_complex', `[0]${coupe},split[a][b];[b]crop=${l}:${HAUTEUR}:${Math.round(Math.max(0, Math.min(L - l, L * milieu - l / 2)))}:0,scale=${MINI.join(':')}:flags=lanczos[c]`,
      ...['a', 'c'].flatMap((s, i) => ['-map', `[${s}]`, '-frames:v', '1', '-c:v', 'libwebp', '-quality', i ? '76' : '72', '-compression_level', '6', path.join(SORTIE, `${nom}${i ? '-mini' : ''}.webp`)])],
    { input: t.px, maxBuffer: 1 << 28 });
    if (r.status !== 0) throw new Error(`ffmpeg : ${r.error?.message || r.stderr}`);
    console.log(nom, `${L}x${HAUTEUR}`);
  }
})();
