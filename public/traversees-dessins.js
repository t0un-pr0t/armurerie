'use strict';
// Dessins des traversées (traversees.js) : le fond de carte (mer, relief, régions, cadre) et les navires.
// Tout est du SVG généré, sans image. Le fond ne bouge jamais : il a son propre calque, peint une seule fois, pour que
// ses filtres (relief, flous) ne soient pas recalculés à chaque image de l'animation.
(function (racine, fabrique) {
  if (typeof module === 'object' && module.exports) module.exports = fabrique();
  else racine.DessinsTraversees = fabrique();
})(typeof self !== 'undefined' ? self : this, () => {
  // Hasard reproductible : la carte est la même à chaque visite
  const hasard = (graine) => () => {
    graine = (graine + 0x6d2b79f5) | 0;
    let t = Math.imul(graine ^ (graine >>> 15), 1 | graine);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  // Contours « M x y L x y … Z » → polygones, puis test d'intérieur (pair-impair)
  const polygones = (d) => d.split('M').filter(Boolean).map((s) => (s.match(/-?[\d.]+/g) || []).map(Number)
    .reduce((pts, v, i) => { if (i % 2) pts[pts.length - 1].push(v); else pts.push([v]); return pts; }, []));
  const dedans = (polys, x, y) => polys.some((p) => {
    let oui = false;
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
      const [xi, yi] = p[i], [xj, yj] = p[j];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) oui = !oui;
    }
    return oui;
  });

  // Régions : centre, rayons, teinte du sol, puis ce qui y pousse [motif, nombre]
  const REGIONS = [
    // Kalimdor
    [66, 60, 42, 36, '#66629a', ['elfe', 16]],                    // Teldrassil
    [104, 150, 30, 48, '#3d5560', ['pin', 12]],                   // Sombrivage
    [192, 108, 44, 28, '#c3d2de', ['neige', 8], ['pin', 5]],      // Berceau-de-l'Hiver
    [140, 146, 26, 34, '#55682f', ['pin', 9]],                    // Gangrebois
    [178, 146, 24, 22, '#4c7044', ['mont', 7]],                   // Hyjal
    [240, 178, 38, 18, '#a8663a', ['feuillu', 9]],                // Azshara
    [140, 205, 64, 24, '#3f5b4c', ['elfe', 14]],                  // Orneval
    [68, 245, 34, 30, '#7d7157', ['mont', 9]],                    // Serres-Rocheuses
    [232, 232, 34, 22, '#a85a35', ['mesa', 5]],                   // Durotar
    [172, 292, 44, 62, '#b08c45', ['herbe', 14], ['mesa', 3]],    // Tarides
    [116, 322, 28, 36, '#6f8f46', ['herbe', 8], ['mont', 4]],     // Mulgore
    [56, 320, 30, 32, '#85786a', ['mesa', 5]],                    // Désolace
    [196, 366, 24, 24, '#3f5340', ['roseau', 8]],                 // Marécage d'Âprefange
    [76, 390, 40, 34, '#3e7440', ['feuillu', 14]],                // Féralas
    [158, 402, 44, 20, '#b57a4a', ['mesa', 9]],                   // Mille pointes
    [174, 474, 46, 42, '#d1ad66', ['dune', 13]],                  // Tanaris
    [116, 462, 24, 24, '#35663a', ['jungle', 9]],                 // Cratère d'Un'Goro
    [62, 484, 38, 34, '#b8925c', ['dune', 9]],                    // Silithus
    // Royaumes de l'Est
    [780, 28, 32, 24, '#8a7a45', ['feuillu', 9]],                 // Quel'Thalas
    [750, 112, 50, 36, '#85643f', ['mort', 11]],                  // Maleterres de l'Est
    [690, 118, 34, 22, '#7a6a3f', ['mort', 7]],                   // Maleterres de l'Ouest
    [622, 124, 40, 18, '#4d5646', ['pin', 9]],                    // Tirisfal
    [592, 176, 18, 44, '#41564c', ['pin', 9]],                    // Pins-Argentés
    [664, 152, 20, 16, '#c0cdd6', ['neige', 5]],                  // Alterac
    [650, 184, 34, 18, '#648548', ['feuillu', 7]],                // Hautebrande
    [738, 166, 30, 24, '#477a45', ['pin', 10]],                   // Hinterlands
    [704, 208, 36, 20, '#93904f', ['herbe', 8]],                  // Arathi
    [646, 258, 44, 22, '#4d6b4f', ['roseau', 11]],                // Paluns
    [722, 288, 30, 28, '#7a8450', ['mont', 7]],                   // Loch Modan
    [642, 306, 42, 22, '#cbd8e2', ['neige', 13]],                 // Dun Morogh
    [716, 338, 32, 20, '#a5713f', ['mesa', 7]],                   // Terres ingrates
    [672, 356, 28, 14, '#6b3b31', ['volcan', 5]],                 // Gorge et steppes ardentes
    [632, 378, 34, 16, '#5a8a43', ['feuillu', 9]],                // Elwynn
    [708, 382, 28, 16, '#99603f', ['mont', 6]],                   // Carmines
    [650, 408, 32, 12, '#3b4350', ['mort', 7]],                   // Bois de la Pénombre
    [716, 414, 24, 16, '#46604a', ['roseau', 7]],                 // Marais des Chagrins
    [704, 446, 28, 18, '#9c4a33', ['mesa', 6]],                   // Terres foudroyées
    [640, 452, 34, 44, '#357a3e', ['jungle', 17]],                // Strangleronce
    // Îles de la Grande Mer
    [286, 394, 20, 22, '#4e7d43', ['jungle', 6]],
    [434, 414, 26, 40, '#b08a55', ['palmier', 5], ['dune', 4]],
    [21, 420, 12, 18, '#4f5f7c', ['elfe', 4]],
    [20, 390, 9, 9, '#3e7440', ['feuillu', 2]],
  ];

  const MOTIFS = {
    mont: '<path d="M-6 3L-1-6L1-4.5L6 3Z" fill="#8a8069"/><path d="M-1-6L1-4.5L6 3H1L-.5-1Z" fill="#4c4637"/>',
    neige: '<path d="M-6 3L-1-6.5L6 3Z" fill="#dfe9f1"/><path d="M-1-6.5L6 3H1.500L0-1Z" fill="#7f94a8"/>',
    volcan: '<path d="M-6 3L-2-4.5H2L6 3Z" fill="#4a2b27"/><path d="M0-4.5H2L6 3H1Z" fill="#2c1917"/><path d="M-2-4.5H2L.6-2L.2 1L-.8-2Z" fill="#ff8a3a"/>',
    mesa: '<path d="M-5 3L-3.5-2.5H3L5 3Z" fill="#c98755"/><path d="M.5-2.5H3L5 3H1.500Z" fill="#74452c"/><path d="M-3.5-2.5H3" stroke="#e9b784" stroke-width=".7"/>',
    pin: '<path d="M0-6L3 0H1.500L3.4 3H-3.4L-1.5 0H-3Z" fill="#27483a"/><path d="M0-6L-3 0H-1.5L-3.4 3H-.8Z" fill="#44705a"/>',
    elfe: '<path d="M-.5 0H.500V3.500H-.5Z" fill="#3a2c3d"/><circle cy="-1.5" r="3.2" fill="#40407a"/><circle cx="-.9" cy="-2.3" r="1.9" fill="#7a72b8"/>',
    feuillu: '<path d="M-.5 0H.500V3.500H-.5Z" fill="#3e2c1c"/><circle cy="-1" r="2.9" fill="#315a2d"/><circle cx="-.8" cy="-1.8" r="1.7" fill="#5e9147"/>',
    jungle: '<circle cx="1.6" cy=".5" r="2.5" fill="#1c4d2a"/><circle cx="-1.3" cy="0" r="2.7" fill="#2b6a35"/><circle cx="-.5" cy="-1.6" r="1.7" fill="#52954a"/>',
    palmier: '<path d="M0 3.5Q-.8 0 .4-2.5" stroke="#6b4a2b" stroke-width=".9" fill="none"/><path d="M.4-2.5Q-2-5-4-2.5M.4-2.5Q3-5 4.5-2M.4-2.5Q0-5.5-1.5-5.5M.4-2.5Q2-5.5 3-5" stroke="#4e8f45" stroke-width="1.1" fill="none" stroke-linecap="round"/>',
    mort: '<path d="M0 3.5V-2M0 0L-2.5-3M0-1L2.2-4M-1.5-1.8L-3-1.8" stroke="#2f241c" stroke-width=".9" fill="none" stroke-linecap="round"/>',
    dune: '<path d="M-5 1.5Q-1.5-3 1 0T6 1.5" fill="none" stroke="#f0d596" stroke-width=".9" stroke-linecap="round"/><path d="M-3 2.5Q0 .5 3 2.5" fill="none" stroke="#8a6b38" stroke-width=".7" stroke-linecap="round"/>',
    herbe: '<path d="M-2 2Q-2 0-3-1M0 2V-2M2 2Q2 0 3-1" stroke="#d3bd6c" stroke-width=".7" fill="none" stroke-linecap="round"/>',
    roseau: '<path d="M-2 2V-2M0 2V-3.5M2 2V-1.5" stroke="#8aa36a" stroke-width=".7" stroke-linecap="round"/><path d="M-3.5 2.6H3.5" stroke="#7fb4c8" stroke-width=".7" stroke-linecap="round"/>',
  };
  const PLACE = { herbe: 7, dune: 9, mont: 8.5, neige: 8.5, mesa: 9, volcan: 10 }; // écart avec les voisins (6 sinon)

  // Sème les motifs : dans leur région, sur la terre ferme, loin des côtes, des lacs, des ports et des noms
  function semer(terres, lacs, evites = []) {
    const sol = Object.values(terres).flatMap(polygones), eau = polygones(lacs), poses = [], alea = hasard(1994);
    for (const [cx, cy, rx, ry, , ...plantes] of REGIONS) for (const [motif, nombre] of plantes) {
      const place = PLACE[motif] || 6;
      for (let essai = 0, n = 0; essai < nombre * 14 && n < nombre; essai++) {
        const a = alea() * 2 * Math.PI, r = Math.sqrt(alea()), x = cx + Math.cos(a) * r * rx, y = cy + Math.sin(a) * r * ry;
        if (![[0, 0], [6, 0], [-6, 0], [0, 5], [0, -7]].every(([dx, dy]) => dedans(sol, x + dx, y + dy) && !dedans(eau, x + dx, y + dy))) continue;
        if (evites.some((b) => x > b.x1 && x < b.x2 && y > b.y1 && y < b.y2)) continue;
        if (poses.some((p) => Math.hypot(p.x - x, (p.y - y) * 1.2) < Math.max(place, p.place))) continue;
        poses.push({ motif, x, y, place, k: 0.85 + alea() * 0.35 });
        n++;
      }
    }
    return poses.sort((p, q) => p.y - q.y);
  }

  // Crêtes de vagues : en pleine mer seulement
  function vagues(terres, W, H, nombre = 46) {
    const sol = Object.values(terres).flatMap(polygones), alea = hasard(7), out = [];
    for (let essai = 0; essai < nombre * 12 && out.length < nombre; essai++) {
      const x = 20 + alea() * (W - 50), y = 18 + alea() * (H - 36);
      if ([[-8, 0], [6, -8], [6, 8], [22, 0]].some(([dx, dy]) => dedans(sol, x + dx, y + dy))) continue;
      if (out.some((v) => Math.hypot(v[0] - x, v[1] - y) < 34)) continue;
      out.push([Math.round(x), Math.round(y)]);
    }
    return out;
  }

  function rose(x, y, r) {
    let d = '';
    for (let i = 0; i < 8; i++) {
      const long = i % 2 ? r * 0.55 : r, a = `rotate(${i * 45})`, l = i % 2 ? r * 0.11 : r * 0.15;
      d += `<g transform="${a}"><path d="M0 ${-long}L${l} ${-l}L0 0Z" fill="#7d6130"/><path d="M0 ${-long}L${-l} ${-l}L0 0Z" fill="#edcf8c"/></g>`;
    }
    return `<g transform="translate(${x} ${y})" opacity=".8"><circle r="${r * 0.72}" fill="none" stroke="#d9b265" stroke-width=".8"/>
      <circle r="${r * 0.64}" fill="none" stroke="#d9b265" stroke-width="2" stroke-dasharray=".6 ${(r * 0.64 * Math.PI / 16 - 0.6).toFixed(3)}" opacity=".7"/>${d}
      <circle r="1.8" fill="#fff0c8"/><text y="${-r - 4}" text-anchor="middle" class="nord">N</text></g>`;
  }

  // Serpent de mer, clin d'œil aux vieilles cartes
  const serpent = (x, y) => `<g transform="translate(${x} ${y})" opacity=".75" fill="none" stroke-linecap="round">
    <path d="M-20 5Q-14-9-8 5M-3 5Q3-7 9 5" stroke="#2b7a78" stroke-width="4"/><path d="M-20 4Q-14-9.5-8 4M-3 4Q3-7.5 9 4" stroke="#6fc0b0" stroke-width="1" stroke-dasharray="1 2"/>
    <path d="M14 5Q13-8 20-10" stroke="#2b7a78" stroke-width="3.6"/><path d="M18.5-12.5L27-9.5L19-7.5Z" fill="#2b7a78"/><path d="M18-12L15.5-15.5L20.5-12.5Z" fill="#6fc0b0"/><circle cx="21.3" cy="-10.5" r=".7" fill="#ffe08a"/>
    <path d="M-25 5.5H-4M-6 6.5H12M9 5.5H20" stroke="#a9d8e6" stroke-width=".8"/></g>`;

  // Fond de carte complet, à placer dans un <svg> à part
  function fond({ W, H, terres, lacs, evites }) {
    const { nord, ...sol } = terres; // « nord » : les îles volantes de Zéphras
    const toutes = Object.values(sol).join(' ');
    let grille = '';
    for (let x = 82; x < W; x += 82) grille += `M${x} 0V${H}`;
    for (let y = 78; y < H; y += 78) grille += `M0 ${y}H${W}`;
    return `<defs>
      <radialGradient id="tr-mer" cx="50%" cy="48%" r="72%"><stop offset="0" stop-color="#1c5273"/><stop offset=".55" stop-color="#123a58"/><stop offset="1" stop-color="#081b2e"/></radialGradient>
      <radialGradient id="tr-gouffre"><stop offset="0" stop-color="#020a14"/><stop offset=".45" stop-color="#06203a" stop-opacity=".8"/><stop offset="1" stop-color="#0d3553" stop-opacity="0"/></radialGradient>
      <radialGradient id="tr-vignette" cx="50%" cy="50%" r="72%"><stop offset=".6" stop-color="#04090f" stop-opacity="0"/><stop offset="1" stop-color="#04090f" stop-opacity=".6"/></radialGradient>
      <clipPath id="tr-cotes"><path d="${toutes}"/></clipPath>
      <filter id="tr-flou3" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="3"/></filter>
      <filter id="tr-flou9" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="8"/></filter>
      <filter id="tr-relief" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency=".045" numOctaves="5" seed="11" result="bruit"/>
        <feDiffuseLighting in="bruit" surfaceScale="4.8" diffuseConstant="1.25" lighting-color="#fff6e2" result="lumiere"><feDistantLight azimuth="225" elevation="52"/></feDiffuseLighting>
        <feComposite in="lumiere" in2="SourceAlpha" operator="in" result="pose"/><feBlend in="pose" in2="SourceGraphic" mode="multiply"/>
      </filter>
    </defs>
    <rect width="${W}" height="${H}" fill="url(#tr-mer)"/>
    <g fill="none" stroke-linejoin="round" filter="url(#tr-flou3)">
      <path d="${toutes}" stroke="#2a7d94" stroke-width="34" opacity=".28"/><path d="${toutes}" stroke="#3fa3ad" stroke-width="17" opacity=".34"/><path d="${toutes}" stroke="#8fdcd2" stroke-width="6" opacity=".45"/>
    </g>
    <path d="${grille}" stroke="#bfe0f0" stroke-width=".5" opacity=".1"/>
    <ellipse cx="400" cy="295" rx="68" ry="50" fill="url(#tr-gouffre)"/>
    ${rose(345, 478, 32)}${serpent(520, 490)}
    <path d="${toutes}" transform="translate(1.5 3)" fill="#04101a" opacity=".6" filter="url(#tr-flou3)"/>
    <g filter="url(#tr-relief)"><g clip-path="url(#tr-cotes)"><rect width="${W}" height="${H}" fill="#6a7d4a"/>
      <g filter="url(#tr-flou9)">${REGIONS.map(([x, y, rx, ry, c]) => `<ellipse cx="${x}" cy="${y}" rx="${rx * 1.12}" ry="${ry * 1.12}" fill="${c}"/>`).join('')}</g></g></g>
    <g clip-path="url(#tr-cotes)" fill="none" stroke-linejoin="round"><path d="${toutes}" stroke="#e9d5a0" stroke-width="5" opacity=".5"/></g>
    <path d="${toutes}" fill="none" stroke="#1b1a12" stroke-width="1" stroke-linejoin="round" opacity=".85"/>
    <path d="${lacs}" fill="#24607c" stroke="#a9d3d6" stroke-width=".7" stroke-linejoin="round"/>
    <g>${semer(sol, lacs, evites).map((p) => `<g transform="translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) scale(${p.k.toFixed(2)})">${MOTIFS[p.motif]}</g>`).join('')}</g>
    <path d="${nord}" transform="translate(4 24)" fill="#020a12" opacity=".45" filter="url(#tr-flou3)"/>
    ${[9, 7, 5, 3].map((dy, i) => `<path d="${nord}" transform="translate(0 ${dy})" fill="${['#2b2018', '#3d2d20', '#543d2a', '#6e5237'][i]}"/>`).join('')}
    <path d="${nord}" fill="#7d9a55" filter="url(#tr-relief)"/><path d="${nord}" fill="none" stroke="#dcd89a" stroke-width=".9" stroke-linejoin="round"/>
    <rect width="${W}" height="${H}" fill="url(#tr-vignette)"/>
    <g fill="none"><rect x="3" y="3" width="${W - 6}" height="${H - 6}" stroke="#0c0f14" stroke-width="6"/><rect x="3" y="3" width="${W - 6}" height="${H - 6}" stroke="#b08a48" stroke-width="2.4" stroke-dasharray="20.5 20.5"/>
      <rect x="6.5" y="6.5" width="${W - 13}" height="${H - 13}" stroke="#b08a48" stroke-width=".8"/></g>`;
  }

  // ---------------------------------------------------------------- navires
  // Dessinés tournés vers la droite, ligne de flottaison (ou dessous de la nacelle) vers y = 3. --c : couleur de la ligne.
  const NAVIRES = {
    // Caravelle humaine : château arrière, deux mâts à voiles carrées et foc
    humain: `<ellipse class="reflet" cx="0" cy="5" rx="16" ry="2"/>
      <path class="cordage" d="M-6-22L-14-3M5-25L-6-6M5-25L18-5"/>
      <path class="mat" d="M-6-2V-22M5-2V-25M12-3L20-7"/>
      <path class="voile" d="M6-22Q14-14 18.5-7L8-6Q9-14 6-22Z"/>
      <path class="voile" d="M-11-20H-2Q1.5-13-1-6H-12Q-8-13-11-20Z"/><path class="ombre-voile" d="M-11-20H-8.5Q-5.5-13-9-6H-12Q-8-13-11-20Z"/>
      <path class="voile" d="M0-23H9Q13-14.5 10-6.5H-1Q3-14.5 0-23Z"/><path class="ombre-voile" d="M0-23H2.500Q5.5-14.5 2-6.5H-1Q3-14.5 0-23Z"/>
      <path class="blason" d="M5.5-17.5H9V-14.5Q8.7-12.5 7.25-11.7Q5.8-12.5 5.5-14.5Z"/>
      <path class="coque" d="M-16-7L-9-6.5L-8-3.5H9L16-5.5Q14 2 9 4.5H-10Q-14.5 1-16-7Z"/>
      <path class="coque-ombre" d="M-14.3-1H13.700Q12 3 9 4.5H-10Q-13 2.3-14.3-1Z"/>
      <path class="dorure" d="M-16-7L-9-6.5L-8-3.5H9L16-5.5M-14.6-1.5H13.8"/>
      <path class="hublots" d="M-13.5-4H-12.3M-11-4H-9.8M-6 .8H-5M-1 .8H0M4 .8H5"/>
      <path class="pavillon" d="M5-25V-29L12-27.3L5-25.6ZM-6-22V-25L-11.5-23.7L-6-22.4Z"/>
      <path class="ecume" d="M-15 4.5Q-11 3-8 4.5T0 4.5T8 4.5T15 3.5"/>`,
    // Voilier elfe : coque en croissant, proue en col de cygne, voiles en feuilles
    elfe: `<ellipse class="reflet" cx="0" cy="5" rx="15" ry="1.8"/>
      <path class="mat" d="M-1-1Q0-14-2-26"/>
      <path class="voile" d="M-1.5-25Q14-17 13-5Q6-3.5 0-4Q3.5-14-1.5-25Z"/><path class="ombre-voile" d="M-1.5-25Q3.5-14 0-4L3-3.9Q7-14-1.5-25Z"/>
      <path class="voile" d="M-3-21Q-13-14-13-5Q-8-3.5-3-4Q-5-13-3-21Z"/><path class="ombre-voile" d="M-3-21Q-5-13-3-4L-5.5-3.9Q-8-13-3-21Z"/>
      <path class="coque elfe" d="M-18-9Q-15-3-9-2.5H9Q15-3 16.5-10Q17-13.5 20.5-12.5Q18.5-11.5 18.6-9Q18 2 9 4.5H-9Q-17 2-18-9Z"/>
      <path class="coque-ombre" d="M-15.2 0H15.700Q13 3.5 9 4.5H-9Q-13 3.5-15.2 0Z"/>
      <path class="dorure argent" d="M-18-9Q-15-3-9-2.5H9Q15-3 16.5-10Q17-13.5 20.5-12.5"/>
      <path class="argent" d="M-3 .8Q0-1.8 3 .8Q0 0-3 .8Z"/>
      <path class="pavillon" d="M-2-26Q3-29 7-26.5Q2-27-2-24.5Z"/>
      <path class="ecume" d="M-14 4.5Q-11 3-8 4.5T0 4.5T8 4.5T14 3.5"/>`,
  };
  // Zeppelins : même enveloppe, emblème et nacelle selon le peuple
  const zeppelin = (emblemes, nacelle) => `<path class="gouverne" d="M-15-17L-22-24L-20-17ZM-15-14L-22-7L-20-14Z"/>
    <path class="ballon" d="M-18-15.5C-17-22-7-26 3-26C12-26 19-21.5 20-15.5C19-9.5 12-5.5 3-5.5C-7-5.5-17-9-18-15.5Z"/>
    <path class="ballon-ombre" d="M-18-15.5C-10-10.5 12-10 20-15.5C19-9.5 12-5.5 3-5.5C-7-5.5-17-9-18-15.5Z"/>
    <path class="reflet-ballon" d="M-9-21.5Q2-25.5 12-21.5"/>
    <path class="couture" d="M-9-23Q-12-15.5-9-8M1-26Q-1-15.5 1-5.5M11-24Q14-15.5 11-7M-18-15.5H20"/>
    ${emblemes}<path class="gouverne" d="M-14-15.5L-23-15.5"/>
    <path class="cordage" d="M-8-8L-7-1M0-5.5L-1-1M8-6.5L8-1"/>${nacelle}`;
  const helice = '<ellipse class="helice" cx="-11.5" cy="1.2" rx=".9" ry="4"/>';
  NAVIRES.gobelin = zeppelin('<path class="piece" d="M3-23L9-22L8.5-17.5L3.5-18Z"/><path class="pointe" d="M20-17.5L25-15.5L20-13.5Z"/>',
    `<path class="coque" d="M-9-1H11L8.5 4H-7Z"/><path class="coque-ombre" d="M-8 1.8H9.600L8.5 4H-7Z"/><path class="dorure" d="M-9-1H11"/><path class="hublots" d="M-4 .8H-3M0 .8H1M4 .8H5"/><path class="mat" d="M-9 1H-11.5"/>${helice}`);
  NAVIRES.mage = zeppelin('<path class="embleme" d="M4-22L5.5-17.5L10-16L5.5-14.5L4-10L2.5-14.5L-2-16L2.5-17.5Z"/>',
    `<path class="coque mage" d="M-9-1H11Q9 4 4 4.5H-3Q-8 4-9-1Z"/><path class="dorure" d="M-9-1H11M-7.5 1.5H9.5"/><circle class="cristal" cx="1" cy="6" r="1.5"/>${helice}`);
  NAVIRES.tauren = zeppelin('<circle class="embleme-trait" cx="4" cy="-16" r="4.5"/><path class="embleme" d="M4-19.5L5.5-16L4-12.5L2.5-16Z"/>',
    `<path class="coque" d="M-10-2Q0 1 12-2Q10 4 5 4H-4Q-9 4-10-2Z"/><path class="dorure" d="M-10-2Q0 1 12-2"/><path class="plume" d="M-6 4L-7.5 9L-5 5M1 4L0 10L2.5 4.5M7 4L7 9L9 3.5"/>${helice}`);

  const navire = (l) => NAVIRES[l.modele];
  const vignette = (l) => `<svg class="icone" viewBox="-25 -31 51 42" aria-hidden="true">${navire(l)}</svg>`;

  return { fond, semer, vagues, navire, vignette, polygones, dedans, NAVIRES };
});
