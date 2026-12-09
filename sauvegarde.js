// Sauvegarde des données : chaque jour (heure de Paris), une copie compressée de tous les fichiers JSON de DATA_DIR
// dans un dossier hors du volume Docker ; les 14 dernières sont gardées. Sans dépendance (zlib de Node).
// Une copie : armurerie-AAAA-MM-JJ.json.gz = gzip de { version: 1, cree, fichiers: { 'cache.json': '<texte>', … } }.
// En ligne de commande, serveur arrêté :
//   node sauvegarde.js liste <fichier>       fichiers contenus et leurs tailles
//   node sauvegarde.js restaurer <fichier>   les réécrit dans DATA_DIR
'use strict';

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { jourParis } = require('./journal.js');

const NOM_COPIE = /^armurerie-\d{4}-\d{2}-\d{2}\.json\.gz$/;
const nomCopie = (t) => `armurerie-${jourParis(t)}.json.gz`;

// Écrit puis renomme : jamais de fichier à moitié écrit
function ecrire(fichier, contenu) {
  const tmp = `${fichier}.tmp`;
  fs.writeFileSync(tmp, contenu);
  fs.renameSync(tmp, fichier);
}

// Les fichiers *.json de `source` (pas les .tmp d'une écriture en cours, ni les sous-dossiers)
function paquet(source, cree) {
  const fichiers = {};
  for (const nom of fs.readdirSync(source).sort()) {
    const f = path.join(source, nom);
    if (nom.endsWith('.json') && fs.statSync(f).isFile()) fichiers[nom] = fs.readFileSync(f, 'utf8');
  }
  return { version: 1, cree, fichiers };
}

// source : DATA_DIR ; dossier : celui des copies (rien n'est fait sans lui) ; maintenant, log : remplacés par les tests.
function creerSauvegarde({ source, dossier, garder = 14, maintenant = () => Date.now(), log = console.error }) {
  const dits = new Set(); // une erreur n'est signalée qu'une fois (vérification toutes les heures)

  // Écrit la copie du jour si elle manque, puis oublie les plus anciennes. Ne lève jamais d'erreur.
  // → chemin de la copie écrite, ou null
  function verifier() {
    if (!dossier) return null;
    try {
      const t = maintenant();
      const fichier = path.join(dossier, nomCopie(t));
      if (fs.existsSync(fichier)) return null;
      fs.mkdirSync(dossier, { recursive: true });
      ecrire(fichier, zlib.gzipSync(JSON.stringify(paquet(source, new Date(t).toISOString()))));
      // Le nom porte la date : l'ordre alphabétique est l'ordre chronologique
      const copies = fs.readdirSync(dossier).filter((n) => NOM_COPIE.test(n)).sort();
      for (const n of copies.slice(0, Math.max(0, copies.length - garder))) fs.unlinkSync(path.join(dossier, n));
      return fichier;
    } catch (e) {
      if (!dits.has(e.message)) { dits.add(e.message); log(`Sauvegarde impossible : ${e.message}`); }
      return null;
    }
  }

  return { verifier };
}

// Contenu d'une copie : { version, cree, fichiers }
function lire(fichier) {
  const p = JSON.parse(zlib.gunzipSync(fs.readFileSync(fichier)).toString('utf8'));
  if (p?.version !== 1 || !p.fichiers || typeof p.fichiers !== 'object') throw new Error(`${fichier} n'est pas une sauvegarde de l'armurerie`);
  return p;
}

// Réécrit chaque fichier de la copie dans `dossier` ; les fichiers absents de la copie ne sont pas touchés.
// → noms restaurés
function restaurer(fichier, dossier) {
  const { fichiers } = lire(fichier);
  const noms = Object.keys(fichiers);
  // Un nom de fichier simple, jamais un chemin
  for (const nom of noms) if (path.basename(nom) !== nom || !nom.endsWith('.json')) throw new Error(`Nom refusé : ${nom}`);
  fs.mkdirSync(dossier, { recursive: true });
  for (const nom of noms) ecrire(path.join(dossier, nom), fichiers[nom]);
  return noms;
}

module.exports = { creerSauvegarde, lire, restaurer, nomCopie };

if (require.main === module) {
  const [ordre, fichier] = process.argv.slice(2);
  if (!['liste', 'restaurer'].includes(ordre) || !fichier) {
    console.error('Usage : node sauvegarde.js liste <fichier> | node sauvegarde.js restaurer <fichier>');
    process.exit(1);
  }
  try {
    const { cree, fichiers } = lire(fichier);
    const ko = (texte) => `${(Buffer.byteLength(texte) / 1024).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} Ko`;
    console.log(`Copie du ${new Date(cree).toLocaleString('fr-FR', { timeZone: 'Europe/Paris' })} : ${Object.keys(fichiers).length} fichiers`);
    for (const [nom, texte] of Object.entries(fichiers)) console.log(`  ${nom}  ${ko(texte)}`);
    if (ordre === 'restaurer') {
      const donnees = process.env.DATA_DIR || path.join(__dirname, 'data');
      restaurer(fichier, donnees);
      console.log(`Restaurés dans ${donnees}. Relancer le serveur.`);
    }
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
}
