/*
 * Armureries à part : le même moteur, mais rien de commun avec le site. Chacune a son nom, sa liste de personnages, ses objets
 * suivis à l'hôtel des ventes et un menu de quatre pages. Deux adresses : /<nom>, et tout domaine qui commence par ce nom
 * (in-memoria.exemple.fr), où le reste du site n'existe pas. Elles ne sont ni dans le sélecteur, ni au tournoi, ni dans le
 * cookie d'instance, et aucun lien ne va de l'une à l'autre. Qui a l'adresse peut voir ; modifier demande le mot de passe de
 * sa variable d'environnement. Sans cette variable, l'armurerie se lit mais ne se modifie pas. guilde : la page d'une guilde,
 * dont les membres font la liste, relue une fois par jour (guilde.js) ; sans elle, la liste se remplit à la main. presences :
 * les créneaux de jeu ne suivent que les personnages au-dessus de ce niveau (sans lui, tous), relus toutes les heures.
 */
'use strict';
const { motDePasseOk } = require('./pages-cachees.js');

const A_PART = {
  'in-memoria': {
    titre: 'In Memøria', fichier: 'characters-in-memoria.json', variable: 'IN_MEMORIA_MOT_DE_PASSE',
    guilde: 'https://armorywowforever.com/fr/g/forever/eu/normal/in-mem%C3%B8ria', // la page qui donne sa liste (guilde.js)
    presences: 40,
  },
};
// Le menu, dans l'ordre. marges : le corps de la page a des marges, la barre du menu les compense (nav.js)
const PAGES = [
  { adresse: '', menu: 'Personnages', fichier: 'public/index.html' },
  { adresse: '/comparateur', menu: "Comparateur d'objets", fichier: 'public/simulateur/comparateur.html', marges: true },
  { adresse: '/classements', menu: 'Classements', fichier: 'public/simulateur/classements.html', marges: true },
  { adresse: '/hotel-des-ventes', menu: 'Hôtel des ventes', fichier: 'a-part/hotel-des-ventes.html' },
];
// Ce dont ces pages ont besoin, et rien d'autre : ni le tournoi, ni les pages .html du site
const API = /^\/api\/(characters|combattants|journal|creneaux|classements|hv|refresh)(\/|$)/;
const STATIQUE = /\.(js|css|json|svg|jpg|png|webp|woff2)$/;

// Où tombe une requête, d'après l'en-tête Host et le chemin : null pour le site, sinon { nom, racine, chemin } et l'un de
// page (une de PAGES), api ou statique ; aucun des trois : introuvable. racine : ce qui précède les adresses de ses pages.
function situer(hote, chemin) {
  const domaine = /^[a-z0-9-]+/.exec(String(hote || '').toLowerCase())?.[0] || '';
  const [, dossier, reste] = /^\/([a-z0-9-]+)(\/.*)?$/.exec(chemin) || [];
  const parDomaine = Object.hasOwn(A_PART, domaine);
  if (!parDomaine && !(dossier && Object.hasOwn(A_PART, dossier))) return null;
  const lieu = parDomaine ? { nom: domaine, racine: '', chemin } : { nom: dossier, racine: `/${dossier}`, chemin: reste || '/' };
  const page = PAGES.find((x) => x.adresse === lieu.chemin.replace(/\/$/, ''));
  if (page) return { ...lieu, page };
  if (API.test(lieu.chemin)) return { ...lieu, api: true };
  // Sous /<nom>, les pages prennent leurs fichiers à la racine du site ; sur son domaine, ils sont servis ici
  return parDomaine && STATIQUE.test(lieu.chemin) && !lieu.chemin.startsWith('/api/') ? { ...lieu, statique: true } : lieu;
}

// La page à son nom : ce que nav.js et les scripts doivent savoir est posé sur <html> (data-a-part), le titre change, les
// blocs du site seul (<!-- site -->…<!-- /site -->) partent et ceux d'une armurerie à part (<!-- à part …-->) apparaissent
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function habiller(html, { nom, racine, page }) {
  const { titre, guilde, presences = 0 } = A_PART[nom];
  const donnees = { nom, titre, racine, guilde: !!guilde, presences, marges: !!page.marges, ici: racine + page.adresse || '/', pages: PAGES.map((x) => [x.menu, racine + x.adresse || '/']) };
  return html.replace(/<!-- site -->[\s\S]*?<!-- \/site -->\s*/g, '').replace(/<!-- à part\s([\s\S]*?)-->/g, '$1')
    .replace('<html lang="fr">', `<html lang="fr" data-a-part="${esc(JSON.stringify(donnees))}">`)
    .replace(/<title>[^<]*<\/title>/, `<title>${esc(`${page.menu} · ${titre}`)}</title>`);
}

// Une modification (tout sauf GET) : null si elle est permise, sinon { code, error, entetes }. Le navigateur demande le mot
// de passe de lui-même (identifiant au choix) et le garde. Une page d'un autre site ne peut pas s'en servir.
function refus(req, { nom }) {
  if (req.method === 'GET') return null;
  const { titre, variable } = A_PART[nom], attendu = process.env[variable], origine = req.headers['sec-fetch-site'];
  if (!attendu) return { code: 403, error: `Modifications fermées : la variable ${variable} manque sur le serveur.` };
  if (origine && origine !== 'same-origin' && origine !== 'none') return { code: 403, error: 'Demande venue d’un autre site : refusée.' };
  if (!motDePasseOk(req, attendu)) return { code: 401, error: `Modifier « ${titre} » demande son mot de passe.`, entetes: { 'WWW-Authenticate': `Basic realm="${nom}", charset="UTF-8"` } };
  return null;
}

module.exports = { A_PART, PAGES, situer, habiller, refus };
