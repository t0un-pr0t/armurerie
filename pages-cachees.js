/*
 * Pages cachées /<nom> : prive/<nom>.html, et ses fichiers, dans prive/<nom>/ : /<nom>/<fichier>.js ou .css, et
 * /<nom>/images/<fichier>.webp. Hors de public/ (pas de lien, pas d'accès direct), derrière un mot de passe HTTP propre à
 * chacune (identifiant au choix), le même pour la page et ses fichiers. Sans sa variable d'environnement, la page
 * n'existe pas (404).
 */
'use strict';
const crypto = require('crypto');
const path = require('path');

const PAGES_CACHEES = { toun4me: 'TOUN4ME_MOT_DE_PASSE', goliathe: 'GOLIATHE_MOT_DE_PASSE' };
// Dossiers fixes et aucun point hors de l'extension : rien ne peut remonter hors de prive/<nom>/
const CHEMIN = /^([a-z0-9]+)(?:\/([a-z0-9-]+\.(?:js|css)|images\/[a-z0-9-]+\.webp))?$/;

// Le chemin demandé, sans sa première barre (« toun4me », « toun4me/scene.js ») → { nom, variable, fichier } ou null
function pageCachee(chemin) {
  const [, nom, ressource] = CHEMIN.exec(chemin || '') || [];
  if (!nom || !Object.hasOwn(PAGES_CACHEES, nom)) return null;
  return { nom, variable: PAGES_CACHEES[nom], fichier: path.join(__dirname, 'prive', ressource ? path.join(nom, ressource) : `${nom}.html`) };
}

function motDePasseOk(req, attendu) {
  const m = /^Basic\s+(.+)$/i.exec(req.headers.authorization || '');
  if (!m) return false;
  const donne = Buffer.from(m[1], 'base64').toString('utf8').replace(/^[^:]*:/, '');
  const a = crypto.createHash('sha256').update(donne).digest(), b = crypto.createHash('sha256').update(attendu).digest();
  return crypto.timingSafeEqual(a, b);
}

module.exports = { PAGES_CACHEES, pageCachee, motDePasseOk };
