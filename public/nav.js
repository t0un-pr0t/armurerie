// Barre de navigation de toutes les pages, écrite à l'endroit du <script src="/nav.js"> : en tête du <body>, elle est
// là dès le premier affichage. L'instance (page d'accueil, ou ?instance= d'une autre page) suit dans les liens ; sans
// elle, le serveur prend la dernière visitée (cookie). Une armurerie à part (a-part.js du serveur) a son nom et son menu à
// elle, posés sur <html> : ils remplacent ceux du site, et window.APart les donne aux autres scripts.
'use strict';

(() => {
  const aPart = window.APart = JSON.parse(document.documentElement.dataset.aPart || 'null');
  const PAGES = [
    ['Personnages', '/'],
    ['Simulateur', '/simulateur/'],
    ['BiS et pré-BiS', '/simulateur/bis.html'],
    ["Comparateur d'objets", '/simulateur/comparateur.html'],
    ['Tournoi', '/simulateur/tournoi.html'],
    ['Classements', '/simulateur/classements.html'],
    ['Twink 19', '/simulateur/twink.html'],
    ['Hôtel des ventes', '/#hv'],
  ];
  const ici = location.pathname.replace(/index\.html$/, '');
  const accueil = !ici.startsWith('/simulateur/');
  const instance = accueil ? ici.replace(/\//g, '') : encodeURIComponent(new URLSearchParams(location.search).get('instance') || '');
  const lien = (href) => {
    if (!instance) return href;
    return href.startsWith('/simulateur/') ? `${href}?instance=${instance}` : `/${instance}${href.slice(1)}`;
  };
  const actuelle = (href) => (accueil ? href === '/' : href === ici);
  const menu = aPart ? aPart.pages.map(([nom, href]) => [nom, href, href === aPart.ici]) : PAGES.map(([nom, href]) => [nom, lien(href), actuelle(href)]);
  document.currentScript.insertAdjacentHTML('beforebegin', `<div class="nav-site${(aPart ? aPart.marges : !accueil) ? ' pleine' : ''}">
    <a class="nav-nom" href="${menu[0][1]}">${aPart ? aPart.titre : 'Armurerie<span> Forever</span>'}</a>
    <nav aria-label="Pages">${menu.map(([nom, href, la]) => `<a href="${href}"${la ? ' aria-current="page"' : ''}>${nom}</a>`).join('')}</nav></div>`);
  // Écran étroit : l'onglet de la page en vue, sans faire défiler la page elle-même
  const nav = document.currentScript.previousElementSibling.querySelector('nav');
  const a = nav.querySelector('[aria-current]');
  if (a) nav.scrollLeft = a.offsetLeft - nav.offsetLeft - 40;
})();
