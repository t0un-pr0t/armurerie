'use strict';
// Traversées de l'Alliance : petite cinématique des bateaux (et du bateau volant) de WoW Forever.
// Carte stylisée (Kalimdor à gauche, Royaumes de l'Est à droite) ; chaque ligne est une suite d'escales,
// le navire attend à quai puis suit la route marquée par des points de passage en mer.
// Le bloc est créé une seule fois ; app.js le replace en tête de la grille à chaque rendu.
(() => {
  const NS = 'http://www.w3.org/2000/svg';
  const W = 700, H = 380;

  // Ports : position du quai (côté mer), côté du ponton, position de l'étiquette
  const PORTS = {
    hurlevent: { nom: 'Hurlevent', x: 446, y: 266, ponton: 'est', lx: 440, ly: 284, a: 'end' },
    auberdine: { nom: 'Auberdine', x: 170, y: 128, ponton: 'est', lx: 160, ly: 140, a: 'end' },
    menethil: { nom: 'Menethil', x: 449, y: 171, ponton: 'est', lx: 442, ly: 186, a: 'end' },
    austrivage: { nom: 'Austrivage', x: 479, y: 136, ponton: 'est', lx: 500, ly: 128, a: 'start' },
    theramore: { nom: 'Theramore', x: 299, y: 251, ponton: 'ouest', lx: 306, ly: 268, a: 'start' },
    ruttheran: { nom: "Rut'theran", x: 158, y: 70, ponton: 'nord', lx: 166, ly: 26, a: 'middle' },
    plumelune: { nom: 'Bastion de Plumelune', court: 'Plumelune', x: 66, y: 282, ponton: 'ouest', lx: 54, ly: 308, a: 'middle' },
    oubliee: { nom: 'Côte oubliée', x: 104, y: 287, ponton: 'est', lx: 118, ly: 272, a: 'start' },
    dalaran: { nom: 'Dalaran', x: 524, y: 92, ponton: 'ciel', lx: 538, ly: 104, a: 'start' },
    zephras: { nom: 'Île de Zéphras', x: 352, y: 36, ponton: 'ciel', lx: 352, ly: 66, a: 'middle' },
  };

  // Routes en mer, d'un port à l'autre (points de passage, lissés). Le trajet retour est la route inversée.
  const ROUTES = {
    'hurlevent>auberdine': [[446, 266], [420, 255], [362, 200], [316, 130], [252, 90], [186, 86], [160, 104], [170, 128]],
    'auberdine>menethil': [[170, 128], [158, 106], [184, 84], [262, 82], [342, 108], [420, 150], [449, 171]],
    'menethil>austrivage': [[449, 171], [462, 152], [479, 136]],
    'austrivage>auberdine': [[479, 136], [455, 132], [400, 118], [322, 92], [250, 76], [182, 76], [152, 100], [170, 128]],
    'menethil>theramore': [[449, 171], [402, 196], [342, 232], [299, 251]],
    'ruttheran>auberdine': [[158, 70], [164, 90], [160, 110], [170, 128]],
    'plumelune>oubliee': [[66, 282], [85, 290], [104, 287]],
    'dalaran>zephras': [[524, 92], [486, 40], [420, 18], [352, 36]],
  };

  // Lignes : escales dans l'ordre (la dernière repart vers la première), vitesse en unités de carte par seconde
  const LIGNES = [
    { nom: 'Hurlevent ⇄ Auberdine', escales: ['hurlevent', 'auberdine'], vitesse: 24, decalage: 0 },
    { nom: 'Auberdine → Menethil → Austrivage', escales: ['auberdine', 'menethil', 'austrivage'], vitesse: 26, decalage: 9 },
    { nom: 'Menethil ⇄ Theramore', escales: ['menethil', 'theramore'], vitesse: 20, decalage: 4 },
    { nom: "Rut'theran ⇄ Auberdine", escales: ['ruttheran', 'auberdine'], vitesse: 12, decalage: 2 },
    { nom: 'Plumelune ⇄ Côte oubliée', escales: ['plumelune', 'oubliee'], vitesse: 8, decalage: 6 },
    { nom: 'Dalaran ⇄ Île de Zéphras', escales: ['dalaran', 'zephras'], vitesse: 22, decalage: 3, volant: true },
  ];
  const QUAI = 4; // secondes à quai
  const DUREE_MIN = 5; // une petite traversée dure au moins ça

  const el = (nom, attrs = {}, parent) => {
    const n = document.createElementNS(NS, nom);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    if (parent) parent.appendChild(n);
    return n;
  };

  // Courbe de Catmull-Rom → Bézier cubiques, pour des routes sans angles
  function lisser(pts) {
    let d = `M${pts[0][0]} ${pts[0][1]}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
      const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
      const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
      d += ` C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0]} ${p2[1]}`;
    }
    return d;
  }
  const route = (de, vers) => ROUTES[`${de}>${vers}`] || ROUTES[`${vers}>${de}`].slice().reverse();

  // ---------------------------------------------------------------- bloc et carte
  const bloc = document.createElement('article');
  bloc.className = 'card traversees';
  bloc.setAttribute('aria-labelledby', 'titre-traversees');
  bloc.innerHTML = `
    <div class="tete">
      <h2 id="titre-traversees">Traversées de l'Alliance</h2>
      <span class="sous">Bateaux et bateau volant de WoW Forever</span>
    </div>
    <div class="carte"></div>
    <ul class="lignes" aria-live="off"></ul>`;

  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': "Carte animée des liaisons maritimes de l'Alliance entre Kalimdor et les Royaumes de l'Est" });
  bloc.querySelector('.carte').appendChild(svg);
  const defs = el('defs', {}, svg);
  defs.innerHTML = `
    <radialGradient id="tr-mer" cx="50%" cy="45%" r="75%">
      <stop offset="0" stop-color="#173a5c"/><stop offset="1" stop-color="#0a1726"/>
    </radialGradient>
    <linearGradient id="tr-terre" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#3f4a33"/><stop offset="1" stop-color="#2c3424"/>
    </linearGradient>
    <linearGradient id="tr-sable" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#6d6a4a"/><stop offset="1" stop-color="#4d4a33"/>
    </linearGradient>
    <radialGradient id="tr-lueur"><stop offset="0" stop-color="#ffd98a" stop-opacity=".9"/><stop offset="1" stop-color="#ffd98a" stop-opacity="0"/></radialGradient>`;

  el('rect', { width: W, height: H, fill: 'url(#tr-mer)' }, svg);

  // Vagues qui dérivent doucement
  const vagues = el('g', { class: 'vagues' }, svg);
  for (let i = 0; i < 46; i++) {
    const x = (i * 137) % W, y = 14 + ((i * 89) % (H - 28));
    el('path', { d: `M${x} ${y} q4 -3 8 0 t8 0`, style: `animation-delay:${-(i % 9) * 0.9}s` }, vagues);
  }

  // Terres
  const terres = el('g', { class: 'terres' }, svg);
  const terre = (d, cls = '') => el('path', { d, class: `terre ${cls}` }, terres);
  // Kalimdor
  terre('M190 100 C230 95 270 110 290 140 C310 180 300 222 290 245 C284 280 302 312 282 345 C252 374 182 380 140 360 C114 346 104 310 110 280 C112 240 130 210 150 185 C165 160 175 130 190 100 Z');
  // Teldrassil
  terre('M92 52 C96 34 128 28 152 34 C172 40 170 64 156 72 C136 80 98 72 92 52 Z');
  // Bastion de Plumelune (île)
  terre('M44 282 C44 272 58 268 64 274 C70 280 66 292 56 292 C48 292 44 288 44 282 Z');
  // Royaumes de l'Est (avec la baie d'Austrivage)
  terre('M470 22 C530 8 610 14 655 34 C692 62 688 125 668 165 C655 205 682 250 662 300 C642 342 598 368 540 372 C505 374 478 352 472 322 C468 300 456 284 452 266 C446 246 452 220 462 200 C466 188 460 178 456 168 C470 160 482 150 488 138 C478 134 462 128 452 118 C440 98 446 54 470 22 Z');
  // Île de Zéphras, entourée de nuages
  terre('M326 36 C328 26 346 22 362 26 C380 30 380 44 366 48 C350 52 328 48 326 36 Z', 'zephras');
  const nuages = el('g', { class: 'nuages' }, svg);
  for (const [x, y, r] of [[318, 44, 8], [330, 50, 7], [384, 40, 7], [376, 50, 8], [388, 30, 5]]) el('circle', { cx: x, cy: y, r }, nuages);

  // Noms des continents
  const fond = el('g', { class: 'continents' }, svg);
  el('text', { x: 212, y: 222, 'text-anchor': 'middle' }, fond).textContent = 'KALIMDOR';
  el('text', { x: 575, y: 230, 'text-anchor': 'middle' }, fond).textContent = 'ROYAUMES';
  el('text', { x: 575, y: 246, 'text-anchor': 'middle' }, fond).textContent = "DE L'EST";

  // Routes (pointillés) et chemins de chaque étape
  const traces = el('g', { class: 'routes' }, svg);
  for (const [k, pts] of Object.entries(ROUTES)) el('path', { d: lisser(pts), class: k.startsWith('dalaran') ? 'ciel' : '' }, traces);

  // Ports : ponton, lanterne, étiquette
  const ports = el('g', { class: 'ports' }, svg);
  for (const [cle, p] of Object.entries(PORTS)) {
    const g = el('g', { class: `port ${p.ponton === 'ciel' ? 'aerien' : ''}`, 'data-port': cle }, ports);
    el('circle', { cx: p.x, cy: p.y, r: 13, class: 'halo', fill: 'url(#tr-lueur)' }, g);
    if (p.ponton === 'ciel') {
      // Tour d'amarrage
      el('path', { d: `M${p.x - 3} ${p.y + 6} L${p.x - 1.5} ${p.y - 6} L${p.x + 1.5} ${p.y - 6} L${p.x + 3} ${p.y + 6} Z`, class: 'tour' }, g);
      el('circle', { cx: p.x, cy: p.y - 7, r: 1.8, class: 'lanterne' }, g);
    } else {
      const dx = p.ponton === 'est' ? 7 : p.ponton === 'ouest' ? -7 : 0, dy = p.ponton === 'nord' ? -7 : 0;
      el('line', { x1: p.x, y1: p.y, x2: p.x + dx, y2: p.y + dy, class: 'ponton' }, g);
      el('circle', { cx: p.x + dx, cy: p.y + dy, r: 1.6, class: 'lanterne' }, g);
    }
    p.etiquette = el('text', { x: p.lx, y: p.ly, 'text-anchor': p.a }, g);
    p.etiquette.textContent = p.nom;
  }

  // Navires
  const flotte = el('g', { class: 'flotte' }, svg);
  const coque = `<path class="sillage-ombre" d="M-14 3 q-6 0 -12 2" />
    <path class="coque" d="M-9 0 L9 0 L6 4 L-6 4 Z"/>
    <line class="mat" x1="0" y1="0" x2="0" y2="-14"/>
    <path class="voile" d="M1 -13 L1 -2 L9 -2 Z"/><path class="voile" d="M-1 -13 L-1 -1 L-8 -1 Z"/>
    <path class="pavillon" d="M0 -14 L6 -15.5 L0 -17 Z"/>`;
  const volant = `<path class="coque" d="M-9 0 L9 0 L6 4 L-6 4 Z"/>
    <ellipse class="ballon" cx="0" cy="-12" rx="11" ry="6"/>
    <line class="mat" x1="-6" y1="-7" x2="-5" y2="0"/><line class="mat" x1="6" y1="-7" x2="5" y2="0"/>
    <path class="pavillon" d="M-11 -12 L-15 -14 L-15 -10 Z"/>`;

  for (const l of LIGNES) {
    // Étapes : chemin SVG, longueur, durée
    l.etapes = l.escales.map((de, i) => {
      const vers = l.escales[(i + 1) % l.escales.length];
      const p = el('path', { d: lisser(route(de, vers)) });
      return { de, vers, p, long: 0 };
    });
    l.sillage = el('path', { class: l.volant ? 'sillage ciel' : 'sillage' }, flotte);
    if (l.volant) l.ombre = el('ellipse', { class: 'ombre', rx: 8, ry: 2.2 }, flotte);
    l.g = el('g', { class: 'navire' }, flotte);
    l.corps = el('g', {}, l.g);
    l.corps.innerHTML = l.volant ? volant : coque;
  }

  // Les longueurs se mesurent sur des chemins attachés au document
  const mesure = el('g', { class: 'mesure' }, svg);
  let pret = false;
  function preparer() {
    if (pret) return;
    for (const l of LIGNES) {
      l.cycle = 0;
      for (const e of l.etapes) {
        mesure.appendChild(e.p);
        e.long = e.p.getTotalLength();
        e.duree = Math.max(DUREE_MIN, e.long / l.vitesse);
        e.debut = l.cycle + QUAI;
        l.cycle += QUAI + e.duree;
      }
    }
    pret = true;
  }

  const lisse = (u) => u * u * (3 - 2 * u);

  // État d'une ligne à l'instant t (secondes) : à quai ou en mer, et où
  function etat(l, t) {
    let r = ((t + l.decalage * 3.1) % l.cycle + l.cycle) % l.cycle;
    for (const e of l.etapes) {
      if (r < e.debut) return { quai: e.de, e, s: 0 };
      if (r < e.debut + e.duree) return { e, s: lisse((r - e.debut) / e.duree) * e.long };
    }
    const e = l.etapes[0];
    return { quai: e.de, e, s: 0 };
  }

  // Taille des navires : plus gros quand la carte est petite (mobile)
  let echelle = 1;
  const majEchelle = () => {
    const w = svg.clientWidth || W;
    echelle = Math.min(1.9, Math.max(1, 560 / w));
    bloc.style.setProperty('--echelle-texte', echelle.toFixed(2));
    // Sur petite carte, noms courts pour que les étiquettes tiennent
    for (const p of Object.values(PORTS)) if (p.court) p.etiquette.textContent = echelle > 1.3 ? p.court : p.nom;
  };

  const liste = bloc.querySelector('.lignes');
  liste.innerHTML = LIGNES.map((l) => `<li><span class="icone" aria-hidden="true">${l.volant ? '🎈' : '⛵'}</span><b>${l.nom}</b><span class="etat"></span></li>`).join('');
  const etats = [...liste.querySelectorAll('.etat')];
  const portEl = Object.fromEntries([...ports.children].map((g) => [g.dataset.port, g]));

  let dernierTexte = 0;
  function dessiner(t) {
    preparer();
    const aQuai = new Set();
    LIGNES.forEach((l, i) => {
      const st = etat(l, t);
      const e = st.e;
      const s = st.quai ? 0 : st.s;
      const pt = e.p.getPointAtLength(s);
      const av = e.p.getPointAtLength(Math.min(e.long, s + 1)), ar = e.p.getPointAtLength(Math.max(0, s - 1));
      const dx = av.x - ar.x, dy = av.y - ar.y;
      // Le navire regarde vers sa destination ; à quai, vers la prochaine
      const versDroite = st.quai ? e.p.getPointAtLength(Math.min(e.long, 12)).x >= pt.x : dx >= 0;
      const pente = st.quai ? 0 : Math.max(-18, Math.min(18, Math.atan2(dy, Math.abs(dx) || 0.001) * 180 / Math.PI * (versDroite ? 1 : -1)));
      const houle = Math.sin(t * 2.1 + i * 1.7);
      const haut = l.volant ? (st.quai ? 0 : -7 * Math.sin(Math.PI * s / e.long)) : 0;
      l.g.setAttribute('transform', `translate(${pt.x.toFixed(1)} ${(pt.y + houle * (l.volant ? 1.2 : 0.6) + haut).toFixed(1)}) scale(${(echelle * 0.85 * (versDroite ? 1 : -1)).toFixed(2)} ${(echelle * 0.85).toFixed(2)}) rotate(${(pente * 0.5 + houle * 2.5).toFixed(1)})`);
      if (l.ombre) {
        l.ombre.setAttribute('cx', pt.x.toFixed(1)); l.ombre.setAttribute('cy', (pt.y + 6).toFixed(1));
        l.ombre.setAttribute('opacity', st.quai ? 0 : 0.35);
      }
      // Sillage : les 26 dernières unités parcourues
      const lg = Math.min(26, s);
      l.sillage.setAttribute('d', e.p.getAttribute('d'));
      l.sillage.setAttribute('stroke-dasharray', `0 ${Math.max(0, s - lg).toFixed(1)} ${lg.toFixed(1)} ${e.long + 30}`);
      if (st.quai) aQuai.add(st.quai);
      l.texte = st.quai ? `à quai à ${PORTS[st.quai].nom}, départ pour ${PORTS[e.vers].nom}` : `${l.volant ? 'en vol' : 'en mer'} vers ${PORTS[e.vers].nom}`;
    });
    for (const [k, g] of Object.entries(portEl)) g.classList.toggle('actif', aQuai.has(k));
    if (t - dernierTexte > 0.4 || t < dernierTexte) {
      dernierTexte = t;
      LIGNES.forEach((l, i) => { if (etats[i].textContent !== l.texte) etats[i].textContent = l.texte; });
    }
  }

  // Boucle : seulement quand le bloc est visible ; immobile si l'utilisateur limite les animations
  const reduit = window.matchMedia('(prefers-reduced-motion: reduce)');
  let visible = false, rafId = 0;
  const t0 = performance.now();
  const image = (now) => { dessiner((now - t0) / 1000); rafId = visible && !reduit.matches ? requestAnimationFrame(image) : 0; };
  const relancer = () => {
    if (!bloc.isConnected) return;
    majEchelle();
    if (reduit.matches) { cancelAnimationFrame(rafId); rafId = 0; dessiner(0); bloc.classList.add('fige'); return; }
    bloc.classList.remove('fige');
    if (visible && !rafId) rafId = requestAnimationFrame(image);
  };
  new IntersectionObserver(([v]) => { visible = v.isIntersecting; relancer(); }).observe(bloc);
  new ResizeObserver(relancer).observe(svg);
  reduit.addEventListener?.('change', relancer);

  window.Traversees = { element: bloc };
})();
