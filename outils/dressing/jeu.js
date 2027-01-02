// Données de WoW Forever pour les images du dressing : tables (CSV) et fichiers du client, lus sur wago.tools (son
// robots.txt ouvre /db2/<table>/csv et /api/) et gardés dans un dossier de cache, hors du dépôt : 140 Mo environ.
'use strict';
const fs = require('fs');
const path = require('path');
const { lireBlp } = require('./formats.js');

const VERSION = '1.60.1.71619'; // les numéros de fichiers cités dans perso.js et images.js vont avec
const SITE = 'https://wago.tools', UA = 'dressing-2d/1.0', ENSEMBLE = 2; // deux téléchargements à la fois
let dossier = null;
const attendre = (ms) => new Promise((ok) => setTimeout(ok, ms));

function ouvrir(cache) {
  dossier = path.resolve(cache);
  for (const d of ['db2', 'casc']) fs.mkdirSync(path.join(dossier, d), { recursive: true });
}

// ─── Téléchargement : une file d'attente, et les pauses que demande le site ───
let actifs = 0;
const file = [];
async function telecharger(url, cible) {
  if (actifs >= ENSEMBLE) await new Promise((ok) => file.push(ok));
  actifs++;
  try {
    for (let essai = 1; essai <= 5; essai++) {
      const r = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(120000) }).catch(() => null);
      if (r?.ok) {
        fs.writeFileSync(`${cible}.tmp`, Buffer.from(await r.arrayBuffer()));
        fs.renameSync(`${cible}.tmp`, cible);
        return true;
      }
      if (r && r.status !== 429 && r.status < 500) return false; // ce fichier n'existe pas dans cette version
      await attendre(1000 * (r?.status === 429 ? Number(r.headers.get('retry-after')) || 20 : 2 * essai));
    }
    throw new Error(`${url} ne répond pas`);
  } finally {
    actifs--;
    file.shift()?.();
  }
}

// ─── Tables : « ItemSparse », ou « ItemSparse.frFR » pour ses textes en français ───
const cheminTable = (nom) => path.join(dossier, 'db2', `${nom}.csv`), lues = new Map();
async function chargerTables(noms) {
  await Promise.all(noms.map(async (nom) => {
    if (fs.existsSync(cheminTable(nom))) return;
    const [table, langue] = nom.split('.');
    if (!(await telecharger(`${SITE}/db2/${table}/csv?version=${VERSION}${langue ? `&locale=${langue}` : ''}`, cheminTable(nom)))) throw new Error(`Table ${nom} absente de la version ${VERSION}`);
  }));
}
function lireCsv(s) {
  const lignes = [];
  let cellule = '', ligne = [], guillemets = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (guillemets) {
      if (c !== '"') cellule += c;
      else if (s[i + 1] === '"') { cellule += '"'; i++; } else guillemets = false;
    } else if (c === '"') guillemets = true;
    else if (c === ',') { ligne.push(cellule); cellule = ''; } else if (c === '\n') { ligne.push(cellule); lignes.push(ligne); cellule = ''; ligne = []; } else if (c !== '\r') cellule += c;
  }
  if (cellule || ligne.length) lignes.push([...ligne, cellule]);
  const cles = lignes.shift();
  return lignes.filter((l) => l.length === cles.length).map((l) => Object.fromEntries(cles.map((k, i) => [k, l[i] !== '' && !Number.isNaN(Number(l[i])) ? Number(l[i]) : l[i]])));
}
// Une table déjà chargée, en tableau d'objets
function table(nom) {
  if (!lues.has(nom)) lues.set(nom, lireCsv(fs.readFileSync(cheminTable(nom), 'utf8')));
  return lues.get(nom);
}

// ─── Fichiers et textures, par numéro ───
async function fichier(id) {
  const f = path.join(dossier, 'casc', String(id));
  if (fs.existsSync(f)) return fs.readFileSync(f);
  if (fs.existsSync(`${f}.absent`)) return null;
  if (await telecharger(`${SITE}/api/casc/${id}?version=${VERSION}`, f)) return fs.readFileSync(f);
  fs.writeFileSync(`${f}.absent`, '');
  return null;
}
const textures = new Map();
function texture(id) {
  if (!id) return null;
  if (!textures.has(id)) textures.set(id, fichier(id).then((b) => b && lireBlp(b)));
  return textures.get(id);
}

module.exports = { VERSION, ouvrir, chargerTables, table, fichier, texture };
