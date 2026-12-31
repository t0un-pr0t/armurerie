// Wowhead : lien vers la page française d'un objet, et infobulles. Son script officiel, fait pour les autres sites, montre
// l'objet ou la quête au survol de tout lien vers sa page, et de tout lien qui porte data-wowhead. S'il manque (bloqué, en
// panne), les liens restent des liens, avec leur titre.
'use strict';

const Wowhead = (() => {
  const echapper = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // Attributs du lien d'un objet { id, wowhead } ; wowhead : l'exemplaire porté par un personnage (combattant.js, exemplaire)
  const lien = (o) => `href="https://www.wowhead.com/forever/fr/item=${encodeURIComponent(o.id)}" target="_blank" rel="noopener"${
    o.wowhead ? ` data-wowhead="${echapper(o.wowhead)}"` : ''}`;
  // L'infobulle à notre goût. nom : celui du lien, pour un objet que Wowhead n'a pas traduit (« [Apprentice's Treads] ») ;
  // note : une ligne de plus, à la fin.
  function completer(html, nom, note) {
    let t = String(html || '');
    if (nom) t = t.replace(/^(<table><tr><td>(?:<!--\w+-->)*<b[^>]*>)\[[^\]<]*\]/, (_, debut) => debut + echapper(nom));
    if (note) t = t.replace(/<\/td><\/tr><\/table>(?!.*<\/table>)/s, (fin) => `<div class="q">${echapper(note)}</div>${fin}`);
    return t;
  }

  if (typeof document !== 'undefined') {
    const LIENS = 'a[href^="https://www.wowhead.com/forever/fr/"], a[data-wowhead]';
    const vise = (e) => (window.WH?.Tooltips ? e.target.closest?.(LIENS) : null);
    const preparer = (a) => {
      a.title = ''; // pas de titre du navigateur par-dessus l'infobulle, ni celui d'un parent
      a._fixTooltip = (html) => html && completer(html, a.dataset.nom || a.textContent.trim(), a.dataset.note);
    };
    // Souris : juste avant lui, qui écoute le même survol
    document.addEventListener('mouseover', (e) => { const a = vise(e); if (a) preparer(a); }, true);
    // Doigt : il ne connaît que les liens présents à son arrivée, pas ceux des cartes redessinées depuis
    document.addEventListener('pointerdown', (e) => {
      const a = e.pointerType !== 'mouse' && vise(e);
      if (a) { preparer(a); if (!a.onclick) window.WH.Tooltips.refreshLinks(true); }
    }, true);
    // Clavier : le focus vaut un survol
    document.addEventListener('focusin', (e) => {
      const a = vise(e);
      if (!a?.matches(':focus-visible')) return;
      const r = a.getBoundingClientRect();
      a.dispatchEvent(new MouseEvent('mouseover', { bubbles: true, clientX: r.right, clientY: r.top }));
    });
    document.addEventListener('focusout', (e) => vise(e)?.dispatchEvent(new MouseEvent('mouseout', { bubbles: true })));

    // Les tableaux de nos pages n'habillent pas les siens ; son bouton, sur un téléphone, est « Tap Link »
    const style = `div.wowhead-tooltip :is(td, th) { width: auto; white-space: inherit; text-transform: inherit; letter-spacing: inherit; }
      .wowhead-tooltip-screen-caption a { font-size: 0; }
      .wowhead-tooltip-screen-caption a::after { content: "Ouvrir la page"; font-size: 20px; }`;
    document.head.append(Object.assign(document.createElement('style'), { textContent: style }),
      Object.assign(document.createElement('script'), { src: 'https://wow.zamimg.com/js/tooltips.js' }));
  }
  return { lien, completer };
})();
if (typeof module !== 'undefined') module.exports = Wowhead;
