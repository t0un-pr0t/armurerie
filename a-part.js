/*
 * Armureries à part : le même moteur, mais rien de commun avec le site. Chacune a son nom, sa liste de personnages, ses objets
 * suivis à l'hôtel des ventes et son menu (PAGES). Deux adresses : /<nom>, et tout domaine qui commence par ce nom
 * (in-memoria.exemple.fr), où le reste du site n'existe pas. Elles ne sont ni dans le sélecteur, ni au tournoi, ni dans le
 * cookie d'instance, et aucun lien ne va de l'une à l'autre. Qui a l'adresse peut voir et modifier, sans mot de passe.
 * guilde : la page d'une guilde, dont les membres font la liste, relue une fois par jour (guilde.js) ; sans elle, la liste se
 * remplit à la main. presences : les créneaux de jeu ne suivent que les personnages au-dessus de ce niveau (sans lui, tous),
 * relus toutes les heures.
 */
'use strict';

const A_PART = {
  'in-memoria': {
    titre: 'In Memøria', fichier: 'characters-in-memoria.json',
    guilde: 'https://armorywowforever.com/fr/g/forever/eu/normal/in-mem%C3%B8ria', // la page qui donne sa liste (guilde.js)
    presences: 40,
  },
};
// Le menu, dans l'ordre. marges : le corps de la page a des marges, la barre du menu les compense (nav.js)
const PAGES = [
  { adresse: '', menu: 'Personnages', fichier: 'public/index.html' },
  { adresse: '/jce', menu: 'JcE', fichier: 'public/simulateur/bis.html', marges: true },
  { adresse: '/donjon', menu: 'Partir en donjon', fichier: 'a-part/partir.html' },
  { adresse: '/raid', menu: 'Partir en raid', fichier: 'a-part/partir.html' },
  { adresse: '/comparateur', menu: "Comparateur d'objets", fichier: 'public/simulateur/comparateur.html', marges: true },
  { adresse: '/classements', menu: 'Classements', fichier: 'public/simulateur/classements.html', marges: true },
  { adresse: '/hotel-des-ventes', menu: 'Hôtel des ventes', fichier: 'a-part/hotel-des-ventes.html' },
];
// Ce dont ces pages ont besoin, et rien d'autre : ni le tournoi, ni les pages .html du site
const API = /^\/api\/(characters|combattants|groupe|craft|journal|creneaux|classements|hv|refresh)(\/|$)/;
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

module.exports = { A_PART, PAGES, situer, habiller };
