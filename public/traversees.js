'use strict';
// Traversées de l'Alliance ou de la Horde : petite cinématique des bateaux, zeppelins et aéronefs de WoW Forever.
// La faction suit celle de la plupart des personnages de l'instance (app.js appelle Traversees.faction) ;
// les lignes de l'autre faction et leurs ports sont masqués.
// Survoler ou toucher un navire (ou sa ligne dans la légende) met sa route en avant et affiche où il en est ;
// le navire survolé ralentit fortement pour rester sous le pointeur.
// Carte aux vraies côtes (Kalimdor à gauche, Royaumes de l'Est à droite) ; chaque ligne a sa couleur et est une suite d'escales,
// le navire attend à quai puis suit la route marquée par des points de passage en mer.
// Le bloc est créé une seule fois ; app.js le replace en tête de la grille à chaque rendu.
(() => {
  const NS = 'http://www.w3.org/2000/svg';
  // Coordonnées de la carte du monde classique (warcraft.wiki.gg, WorldMap-World-old.jpg, 1002×668),
  // recadrée de 100 px à gauche et 45 px en haut
  const W = 820, H = 545;
  const { fond, vagues: semerVagues, navire, vignette } = window.DessinsTraversees; // traversees-dessins.js

  // Côtes relevées sur cette carte (contours simplifiés), lacs à part
  const TERRES = {
    kalimdor: 'M180 79L193 79L193 83L196 83L196 85L199 87L204 87L204 90L210 91L212 95L214 95L216 98L225 99L226 102L233 104L233 115L230 115L227 126L224 127L225 134L228 137L228 139L230 139L231 141L231 153L228 154L228 160L223 161L221 163L219 176L223 176L226 173L239 173L247 169L260 169L260 172L268 173L269 176L271 176L273 179L273 189L266 188L266 191L263 191L262 193L252 193L250 192L249 189L245 187L237 188L235 193L228 196L228 202L227 202L228 214L230 214L233 218L240 219L240 221L242 222L244 221L252 222L253 224L255 224L257 227L260 228L260 235L255 235L252 237L243 237L240 235L230 236L227 234L220 234L220 239L216 241L215 243L212 243L211 248L209 249L209 254L213 258L212 272L213 272L213 283L214 283L214 288L215 288L214 301L212 305L209 307L209 309L205 310L204 312L193 311L191 308L188 307L188 303L186 303L186 305L182 305L183 311L187 313L187 323L182 328L182 331L184 331L184 343L189 343L189 345L192 347L192 357L194 359L194 365L188 365L186 363L182 363L178 359L178 356L172 356L176 360L177 366L180 366L182 370L187 370L189 372L189 379L186 380L187 382L189 382L191 385L196 385L197 382L203 382L203 384L207 386L207 391L205 395L205 399L207 401L207 411L205 411L204 417L203 417L204 421L207 422L207 432L205 434L206 439L208 439L208 456L207 457L208 459L211 459L212 461L214 461L214 463L216 463L216 470L214 470L211 476L205 477L201 485L200 495L196 498L196 508L193 512L188 513L188 515L180 515L180 513L177 511L177 508L172 507L172 505L171 507L168 507L168 508L148 507L148 505L145 502L137 503L135 500L128 498L125 495L120 495L116 497L116 499L105 500L105 508L101 511L98 522L95 524L91 524L85 529L76 530L76 528L70 527L65 524L60 524L56 527L42 526L40 520L37 520L36 517L34 516L33 504L30 502L28 498L28 492L32 486L32 483L36 483L36 480L37 480L36 477L32 477L31 475L29 475L28 464L30 461L32 461L32 456L35 451L35 448L37 447L37 445L39 444L41 440L41 437L43 436L43 425L47 425L47 424L42 424L42 419L44 418L44 415L51 414L51 413L46 413L47 394L46 394L46 389L44 387L44 380L38 379L38 376L36 376L36 374L33 374L33 375L27 374L27 371L25 368L24 347L25 347L26 339L24 338L24 332L28 329L28 322L27 322L28 305L30 304L30 302L33 302L33 299L37 299L37 295L41 294L42 289L44 289L44 286L48 286L48 275L44 275L44 269L46 267L46 264L48 263L48 256L46 256L45 252L43 251L43 248L40 242L38 241L38 236L36 236L34 232L30 231L32 215L37 214L39 212L47 212L47 211L57 211L62 215L65 215L66 212L73 212L73 207L74 207L74 203L76 203L77 196L76 194L73 194L73 192L71 191L71 186L79 184L79 177L80 175L82 175L82 171L84 167L84 160L85 160L84 134L88 128L93 128L92 119L94 119L94 117L108 118L110 117L110 115L113 114L114 110L117 109L117 107L119 106L121 102L128 102L129 100L132 100L133 98L138 96L140 92L145 91L145 90L150 90L151 88L160 87L161 85L165 85L166 83L180 83Z',
    ek: 'M746 49L757 49L758 51L765 51L768 54L768 60L766 62L763 62L765 69L768 69L768 67L771 67L772 57L780 57L780 55L783 55L784 53L790 53L790 54L797 53L802 58L802 67L801 67L800 74L796 77L796 84L794 84L794 89L788 89L786 91L778 91L776 95L769 96L772 100L776 102L776 105L777 105L777 112L775 115L773 115L772 124L768 124L769 129L772 131L772 135L774 139L773 149L770 149L762 154L753 155L752 157L748 157L748 159L742 159L740 160L740 163L737 163L736 171L738 171L738 181L737 181L736 187L734 187L736 189L736 195L733 197L732 203L729 206L729 217L726 218L726 223L724 223L723 227L720 229L711 229L711 230L705 230L705 229L694 230L692 229L692 227L689 227L686 230L681 230L681 231L703 231L703 232L719 231L721 232L722 235L724 235L724 237L730 240L732 244L734 245L734 251L736 252L736 262L739 262L740 266L743 267L745 275L748 275L748 278L753 278L756 282L756 291L752 293L752 297L748 298L746 307L744 308L743 313L740 313L740 320L738 320L738 324L743 329L744 336L748 341L747 355L745 355L745 357L743 358L743 363L740 366L740 372L744 375L745 389L733 388L733 387L729 387L729 385L724 385L724 387L720 390L720 393L724 395L727 398L727 401L731 404L732 416L728 423L724 423L722 424L722 426L720 426L720 435L722 437L723 447L720 449L720 453L716 455L716 458L706 459L706 461L702 463L698 463L697 466L685 467L684 471L672 472L672 475L669 475L668 477L662 480L653 480L653 479L644 480L643 485L638 487L638 489L636 489L636 493L630 499L629 506L619 507L618 500L620 500L620 496L622 494L619 492L620 483L616 481L616 476L620 476L622 474L622 466L624 464L633 463L635 460L632 460L627 457L627 455L625 454L624 448L613 447L611 443L609 443L607 440L602 439L602 437L593 437L592 435L590 435L590 433L588 433L588 431L586 430L585 422L584 422L584 414L585 414L587 403L591 401L592 397L594 397L596 394L602 394L604 392L609 392L609 387L607 385L607 379L604 377L603 363L601 363L600 357L597 357L596 355L596 341L600 339L600 332L602 332L603 325L606 319L602 317L601 311L599 310L599 307L597 307L596 300L594 299L594 297L591 296L590 293L588 293L589 277L591 277L592 275L596 275L596 274L604 274L606 275L606 277L611 277L613 273L619 270L622 270L622 268L629 269L630 267L628 266L620 266L620 261L622 261L620 260L620 254L626 254L626 252L632 252L632 257L635 257L635 254L641 254L640 245L650 245L651 246L651 253L650 255L646 256L647 271L650 270L650 267L656 265L659 262L663 262L661 256L654 256L654 253L652 251L652 245L655 243L655 240L657 240L658 238L663 238L664 236L667 236L668 234L671 234L672 230L675 230L676 228L675 228L675 225L670 225L668 223L668 220L664 219L664 215L659 215L659 213L656 212L655 206L653 206L652 203L650 203L650 194L652 192L651 190L648 195L648 198L645 198L643 200L636 200L636 202L634 203L627 203L625 200L623 202L616 202L613 208L605 209L605 219L607 220L606 237L602 237L602 239L600 240L595 240L594 238L591 237L591 235L587 235L586 228L580 221L580 215L583 215L583 207L585 206L585 203L588 200L588 197L590 196L590 192L592 191L592 189L594 189L594 183L590 176L590 163L591 163L590 162L590 151L589 149L586 149L586 147L577 147L575 143L572 143L570 139L570 134L569 134L569 127L572 123L576 121L580 121L580 119L582 119L582 116L591 116L593 119L599 122L599 119L604 114L604 109L607 106L621 105L622 107L626 109L633 109L635 107L643 107L646 104L651 104L651 100L653 99L663 99L664 96L669 95L673 92L676 92L679 89L682 89L684 87L687 87L688 84L691 84L694 80L705 80L705 79L708 79L709 75L718 75L724 69L726 69L728 65L734 65L734 67L739 65L740 57L746 55Z',
    quelthalas: 'M763 8L770 8L770 10L775 11L775 13L777 12L777 10L793 11L793 13L795 13L798 16L800 23L804 24L805 26L807 41L801 42L796 47L785 47L785 48L778 48L777 43L772 44L771 47L765 47L761 43L756 43L755 35L753 33L754 20L756 19L757 12Z',
    teldrassil: 'M53 29L59 29L60 31L64 31L64 30L82 31L86 33L87 35L89 35L89 37L96 43L97 52L101 55L98 75L91 82L84 83L84 86L81 87L80 91L66 90L61 87L56 90L50 90L49 88L43 85L42 79L37 77L37 75L35 75L32 71L32 67L29 62L29 55L30 53L32 53L33 49L39 48L42 46L43 40L48 36L48 33L51 33L51 30Z',
    ile1: 'M282 376L289 376L292 379L294 379L298 393L302 397L304 397L304 405L302 407L302 411L300 411L296 415L284 414L280 411L279 408L272 408L270 404L268 403L268 401L265 399L265 392L266 392L267 386L272 385Z',
    ile2: 'M431 377L441 378L446 388L450 391L448 403L457 409L458 419L456 419L454 428L451 428L451 430L446 430L448 434L448 439L447 439L445 446L443 448L434 449L432 453L426 453L424 449L421 447L421 443L419 443L419 440L417 440L416 438L415 429L409 420L409 411L414 407L414 401L413 401L414 391L418 387L424 387L424 383L426 379L431 378Z',
    plumelune: 'M12 404L28 404L29 410L31 411L31 419L30 419L30 422L28 422L32 424L31 437L25 437L24 435L24 439L17 438L15 429L12 428L12 416L10 413L10 406Z',
    ilot: 'M17 381L27 382L28 392L25 393L24 398L19 398L18 396L12 397L11 389L13 387L13 383Z',
    nord: 'M488 23L497 23L498 25L501 25L501 26L510 27L510 30L512 32L511 42L507 46L498 46L498 47L492 47L491 44L484 44L484 41L482 41L482 39L479 38L479 30L481 26L486 25ZM463 43L473 43L473 44L478 45L481 48L483 52L483 61L478 63L476 71L480 67L489 67L494 73L494 83L491 83L491 85L475 84L473 81L473 73L475 71L461 71L461 66L459 64L452 63L451 61L452 51L456 50L457 47ZM515 51L523 51L524 53L529 55L528 63L524 65L517 65L516 63L513 63L513 54Z',
  };
  const LACS = 'M688 124L692 128L692 139L696 140L696 142L700 144L701 152L696 153L695 155L682 155L680 160L678 160L680 157L680 152L678 149L670 149L667 151L662 151L662 150ZM619 146L622 146L622 147L633 146L638 151L635 158L631 160L630 163L628 163L627 165L621 166L620 168L617 167L612 162L612 159L610 158L611 151L616 150L617 147ZM705 284L711 284L711 287L715 287L714 296L716 297L716 301L712 303L712 305L709 305L706 299L704 298ZM644 399L657 400L657 401L670 400L668 402L663 402L663 403L649 401ZM632 437L639 438L642 441L642 444L644 445L643 454L640 454L640 458L639 458L639 452L641 450L641 443Z';

  // Ports : position du quai (en mer), côté de la terre (le ponton y mène), position de l'étiquette
  const PORTS = {
    hurlevent: { nom: 'Hurlevent', x: 598, y: 362, ponton: 'est', lx: 616, ly: 367, a: 'start' },
    auberdine: { nom: 'Auberdine', x: 82, y: 167, ponton: 'est', lx: 94, ly: 184, a: 'start' },
    menethil: { nom: 'Menethil', x: 595.5, y: 273, ponton: 'est', lx: 613, ly: 278, a: 'start' },
    austrivage: { nom: 'Austrivage', x: 652, y: 226, ponton: 'nord', lx: 660, ly: 240, a: 'start' },
    theramore: { nom: 'Theramore', x: 207, y: 379, ponton: 'ouest', lx: 218, ly: 400, a: 'start' },
    ruttheran: { nom: "Rut'theran", x: 100, y: 76, ponton: 'ouest', lx: 108, ly: 74, a: 'start' },
    plumelune: { nom: 'Bastion de Plumelune', court: 'Plumelune', x: 31.5, y: 419, ponton: 'ouest', lx: 12, ly: 452, a: 'start' },
    oubliee: { nom: 'Côte oubliée', x: 40, y: 427, ponton: 'est', lx: 52, ly: 424, a: 'start' },
    dalaran: { nom: 'Dalaran', mage: true, x: 640, y: 158, ponton: 'ciel', lx: 650, ly: 162, a: 'start' },
    zephras: { nom: 'Île de Zéphras', mage: true, x: 492, y: 53, ponton: 'ciel', lx: 492, ly: 101, a: 'middle' },
    // Horde : tours des zeppelins (Durotar, Tirisfal, Strangleronce) et plateau de l'aéronef au nord des Pitons-du-Tonnerre
    orgrimmar: { nom: 'Orgrimmar', x: 218, y: 212, ponton: 'ciel', lx: 243, ly: 213, a: 'start' },
    fossoyeuse: { nom: 'Fossoyeuse', x: 605, y: 130, ponton: 'ciel', lx: 616, ly: 124, a: 'start' },
    gromgol: { nom: "Grom'gol", x: 598, y: 425, ponton: 'ciel', lx: 610, ly: 429, a: 'start' },
    guetteurs: { nom: 'Plateau des Guetteurs-du-ciel', court: 'Guetteurs-du-ciel', x: 100, y: 280, ponton: 'ciel', lx: 108, ly: 268, a: 'start' },
  };

  // Points de passage en mer entre deux ports (lissés), vérifiés contre les côtes. Le retour est la route inversée.
  const PASSAGES = {
    'hurlevent>auberdine': [[560, 375], [460, 335], [340, 205], [272, 95], [200, 63], [122, 67], [100, 95], [76, 133]],
    'auberdine>menethil': [[70, 137], [92, 103], [122, 71], [200, 53], [300, 83], [420, 191], [540, 273], [580, 277]],
    'menethil>austrivage': [[586, 255], [615, 239]],
    'austrivage>auberdine': [[628, 232], [612, 240], [588, 255], [520, 255], [400, 169], [290, 65], [190, 41], [132, 51], [112, 89], [86, 125]],
    'menethil>theramore': [[540, 300], [400, 340], [270, 367]],
    'ruttheran>auberdine': [[96, 93], [80, 123]],
    'plumelune>oubliee': [],
    'dalaran>zephras': [[590, 105], [540, 51]],
    // Lignes aériennes de la Horde : elles passent au-dessus des terres
    'orgrimmar>fossoyeuse': [[300, 175], [440, 120], [550, 105]],
    'orgrimmar>gromgol': [[290, 265], [420, 375], [540, 430]],
    'fossoyeuse>gromgol': [[570, 190], [566, 300], [578, 395]],
    'guetteurs>zephras': [[160, 215], [260, 110], [400, 55]],
  };
  const ROUTES = Object.fromEntries(Object.entries(PASSAGES).map(([k, pts]) => {
    const [a, b] = k.split('>');
    return [k, [[PORTS[a].x, PORTS[a].y], ...pts, [PORTS[b].x, PORTS[b].y]]];
  }));

  // Lignes : escales dans l'ordre (la dernière repart vers la première), vitesse en unités de carte par seconde,
  // couleur propre (route, voiles, sillage, légende),
  // modèle de navire selon le peuple qui l'exploite
  const LIGNES = [
    { nom: 'Hurlevent ⇄ Auberdine', modele: 'humain', escales: ['hurlevent', 'auberdine'], vitesse: 14, decalage: 0, couleur: '#f2c14e' },
    { nom: 'Auberdine → Menethil → Austrivage', modele: 'humain', escales: ['auberdine', 'menethil', 'austrivage'], vitesse: 15, decalage: 9, couleur: '#ff6f61' },
    { nom: 'Menethil ⇄ Theramore', modele: 'humain', escales: ['menethil', 'theramore'], vitesse: 11, decalage: 4, couleur: '#3fd8c8' },
    { nom: "Rut'theran ⇄ Auberdine", modele: 'elfe', escales: ['ruttheran', 'auberdine'], vitesse: 6, decalage: 2, couleur: '#f58bd8' },
    { nom: 'Plumelune ⇄ Côte oubliée', modele: 'elfe', escales: ['plumelune', 'oubliee'], vitesse: 3, decalage: 6, couleur: '#a3e36a' },
    { nom: 'Dalaran ⇄ Île de Zéphras', modele: 'mage', escales: ['dalaran', 'zephras'], vitesse: 11, decalage: 3, volant: true, couleur: '#b9a0ff' },
    { nom: 'Orgrimmar ⇄ Fossoyeuse', modele: 'gobelin', escales: ['orgrimmar', 'fossoyeuse'], vitesse: 15, decalage: 0, volant: true, horde: true, couleur: '#ff5a4e' },
    { nom: "Orgrimmar ⇄ Grom'gol", modele: 'gobelin', escales: ['orgrimmar', 'gromgol'], vitesse: 15, decalage: 5, volant: true, horde: true, couleur: '#ffb347' },
    { nom: "Fossoyeuse ⇄ Grom'gol", modele: 'gobelin', escales: ['fossoyeuse', 'gromgol'], vitesse: 13, decalage: 8, volant: true, horde: true, couleur: '#7fd36b' },
    { nom: 'Guetteurs-du-ciel ⇄ Île de Zéphras', modele: 'tauren', escales: ['guetteurs', 'zephras'], vitesse: 14, decalage: 2, volant: true, horde: true, couleur: '#6fc3ff' },
  ];
  let faction = 'alliance';
  const deFaction = (l) => (faction === 'horde') === !!l.horde;
  const QUAI = 6; // secondes à quai
  const RALENTI = 0.15; // vitesse du navire survolé (chaque ligne a sa propre horloge)
  const DUREE_MIN = 8; // une petite traversée dure au moins ça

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
      <span class="sous">Bateaux et zeppelin de WoW Forever · survolez ou touchez un navire pour le suivre</span>
    </div>
    <div class="carte"><div class="bulle" hidden></div></div>
    <ul class="lignes" aria-live="off"></ul>`;

  const carte = bloc.querySelector('.carte');
  // Rien ne pousse sous les ports ni sous leurs noms
  const evites = Object.values(PORTS).flatMap((p) => {
    const l = (p.court || p.nom).length * 6.4, x = p.a === 'end' ? p.lx - l : p.a === 'middle' ? p.lx - l / 2 : p.lx;
    return [{ x1: x - 5, x2: x + l + 5, y1: p.ly - 13, y2: p.ly + 9 }, { x1: p.x - 15, x2: p.x + 15, y1: p.y - 17, y2: p.y + 14 }];
  });
  evites.push({ x1: 72, x2: 198, y1: 276, y2: 298 }, { x1: 616, x2: 756, y1: 318, y2: 358 }); // noms des continents
  const decor = el('svg', { viewBox: `0 0 ${W} ${H}`, class: 'decor', 'aria-hidden': 'true' });
  decor.innerHTML = fond({ W, H, terres: TERRES, lacs: LACS, evites });
  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, class: 'anime', role: 'img', 'aria-label': "Carte animée des liaisons maritimes de l'Alliance entre Kalimdor et les Royaumes de l'Est" });
  carte.append(decor, svg);
  const defs = el('defs', {}, svg);
  defs.innerHTML = `
    <radialGradient id="tr-lueur"><stop offset="0" stop-color="#ffd98a" stop-opacity=".9"/><stop offset="1" stop-color="#ffd98a" stop-opacity="0"/></radialGradient>
    <radialGradient id="tr-nuage"><stop offset="0" stop-color="#fff" stop-opacity=".75"/><stop offset=".5" stop-color="#eaf2fa" stop-opacity=".4"/><stop offset="1" stop-color="#dfe9f5" stop-opacity="0"/></radialGradient>`;

  // Vagues qui dérivent doucement
  const vagues = el('g', { class: 'vagues' }, svg);
  semerVagues(TERRES, W, H).forEach(([x, y], i) => el('path', { d: `M${x} ${y}q2.5 -2.6 5 0t5 0t5 0t5 0M${x + 6} ${y + 4}q2.5 -2.2 5 0t5 0`, style: `animation-delay:${-(i % 9) * 0.9}s` }, vagues));

  // Le Maelström, au milieu de la Grande Mer : bras d'écume qui tournent, vus de biais
  const mael = el('g', { class: 'maelstrom', transform: 'translate(400 295) scale(1 .72)' }, svg);
  const spirale = el('g', {}, mael);
  for (let b = 0; b < 5; b++) {
    // Chaque bras est une lame : large au bord, fine vers le gouffre
    const bord = (ep) => Array.from({ length: 31 }, (_, k) => {
      const a = b * 1.2566 + k * 0.13, r = 7 + k * 1.45 + ep * k / 30;
      return `${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}`;
    });
    el('path', { d: `M${bord(-2.2).join('L')}L${bord(2.2).reverse().join('L')}Z` }, spirale);
  }

  // Nuages autour des îles volantes
  const nuages = el('g', { class: 'nuages' }, svg);
  for (const [x, y, r] of [[462, 74, 15], [478, 80, 13], [524, 66, 14], [510, 78, 16], [528, 30, 11], [462, 36, 12]]) el('ellipse', { cx: x, cy: y, rx: r * 1.5, ry: r * 0.7, fill: 'url(#tr-nuage)' }, nuages);

  // Noms des continents
  const continents = el('g', { class: 'continents' }, svg);
  el('text', { x: 135, y: 292, 'text-anchor': 'middle' }, continents).textContent = 'KALIMDOR';
  el('text', { x: 686, y: 334, 'text-anchor': 'middle' }, continents).textContent = 'ROYAUMES';
  el('text', { x: 686, y: 350, 'text-anchor': 'middle' }, continents).textContent = "DE L'EST";

  // Routes de chaque ligne, dans sa couleur (un aller-retour ne se trace qu'une fois)
  const traces = el('g', { class: 'routes' }, svg);
  for (const l of LIGNES) {
    l.traces = {};
    l.escales.forEach((de, i) => {
      const vers = l.escales[(i + 1) % l.escales.length];
      const cle = [de, vers].sort().join('|');
      if (!l.traces[cle]) l.traces[cle] = el('path', { d: lisser(route(de, vers)), class: l.volant ? 'ciel' : '', style: `--c:${l.couleur}` }, traces);
    });
  }

  // Ports : ponton, lanterne, étiquette
  const ports = el('g', { class: 'ports' }, svg);
  for (const [cle, p] of Object.entries(PORTS)) {
    const g = el('g', { class: `port ${p.ponton === 'ciel' ? 'aerien' : ''}`, 'data-port': cle }, ports);
    el('circle', { cx: p.x, cy: p.y, r: 13, class: 'halo', fill: 'url(#tr-lueur)' }, g);
    if (p.ponton === 'ciel') {
      // Tour d'amarrage : charpente et plateforme, toit pointu ; pierre violette chez les mages
      const t = el('g', { class: `tour ${p.mage ? 'mage' : ''}`, transform: `translate(${p.x} ${p.y})` }, g);
      t.innerHTML = '<ellipse class="reflet" cy="7" rx="6" ry="1.8"/><path class="fut" d="M-3.5 7L-2-4H2L3.5 7Z"/><path class="charpente" d="M-3 4L2.4-.5M3 4L-2.4-.5"/><path class="plateforme" d="M-5-4H5V-5.8H-5Z"/><path class="toit" d="M-4-5.8L0-13L4-5.8Z"/><circle class="lanterne" cy="-14" r="1.5"/>';
    } else {
      // Ponton sur pilotis, et le phare du port au bout, côté terre
      const dx = p.ponton === 'est' ? 9 : p.ponton === 'ouest' ? -9 : 0, dy = p.ponton === 'nord' ? -9 : 0;
      el('line', { x1: p.x, y1: p.y, x2: p.x + dx, y2: p.y + dy, class: 'ponton-bord' }, g);
      el('line', { x1: p.x, y1: p.y, x2: p.x + dx, y2: p.y + dy, class: 'ponton' }, g);
      const f = el('g', { class: 'phare', transform: `translate(${p.x + dx} ${p.y + dy})` }, g);
      f.innerHTML = '<ellipse class="reflet" cy="1.5" rx="4.5" ry="1.4"/><path class="fut" d="M-2.4 1.5L-1.6-7H1.6L2.4 1.5Z"/><path class="bande" d="M-2.1-1.5H2.1L1.9-4H-1.9Z"/><path class="toit" d="M-2.3-9.2L0-12L2.3-9.2Z"/><rect class="lanterne" x="-1.5" y="-9.2" width="3" height="2.4"/>';
    }
    p.etiquette = el('text', { x: p.lx, y: p.ly, 'text-anchor': p.a }, g);
    p.etiquette.textContent = p.nom;
  }

  // Navires
  const flotte = el('g', { class: 'flotte' }, svg);
  for (const l of LIGNES) {
    // Étapes : chemin SVG, longueur, durée
    l.etapes = l.escales.map((de, i) => {
      const vers = l.escales[(i + 1) % l.escales.length];
      const p = el('path', { d: lisser(route(de, vers)) });
      return { de, vers, p, long: 0 };
    });
    // Sillage en deux couches : une traîne large et pâle, un cœur court et clair
    l.sillage = el('g', { class: l.volant ? 'sillage ciel' : 'sillage', style: `--c:${l.couleur}` }, flotte);
    l.couches = [[34, 'traine'], [15, 'coeur']].map(([long, c]) => ({ long, p: el('path', { class: c }, l.sillage) }));
    if (l.volant) l.ombre = el('ellipse', { class: 'ombre', rx: 13, ry: 3.2 }, flotte);
    l.g = el('g', { class: 'navire', style: `--c:${l.couleur}`, tabindex: 0, role: 'button', 'aria-label': `${l.volant ? 'Zeppelin' : 'Bateau'} ${l.nom}` }, flotte);
    l.corps = el('g', {}, l.g);
    l.corps.innerHTML = navire(l);
    // Zone de prise plus large que le dessin, pour le doigt comme pour la souris
    el('circle', { class: 'prise', cx: 0, cy: -10, r: 19 }, l.g);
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
      if (r < e.debut) return { quai: e.de, e, s: 0, reste: e.debut - r };
      if (r < e.debut + e.duree) return { e, s: lisse((r - e.debut) / e.duree) * e.long, reste: e.debut + e.duree - r };
    }
    const e = l.etapes[0];
    return { quai: e.de, e, s: 0, reste: l.cycle - r + e.debut };
  }

  // Taille des navires : plus gros quand la carte est petite (mobile)
  let echelle = 1;
  const majEchelle = () => {
    const w = svg.clientWidth || W;
    echelle = Math.min(2.1, Math.max(1, 640 / w));
    bloc.style.setProperty('--echelle-texte', echelle.toFixed(2));
    // Sur petite carte, noms courts pour que les étiquettes tiennent
    for (const p of Object.values(PORTS)) if (p.court) p.etiquette.textContent = echelle > 1.3 ? p.court : p.nom;
  };

  const liste = bloc.querySelector('.lignes');
  liste.innerHTML = LIGNES.map((l) => `<li style="--c:${l.couleur}" tabindex="0" role="button" aria-label="Suivre ${l.volant ? 'le zeppelin' : 'le bateau'} ${l.nom}">${vignette(l)}<span><b>${l.nom}</b><span class="etat"></span></span></li>`).join('');
  const etats = [...liste.querySelectorAll('.etat')];
  const items = [...liste.children];

  // ---------------------------------------------------------------- navire suivi
  // Survol (souris, clavier) : suivi tant qu'il dure ; clic ou toucher : suivi épinglé jusqu'au prochain clic
  const bulle = bloc.querySelector('.bulle');
  let survol = null, epingle = null, choisi = null, tCourant = 0;
  const choisir = () => {
    const c = survol ?? epingle;
    items.forEach((li, i) => li.setAttribute('aria-pressed', String(LIGNES[i] === epingle)));
    if (c === choisi) return;
    choisi = c;
    bloc.classList.toggle('selection', !!c);
    LIGNES.forEach((l, i) => {
      const oui = l === c;
      for (const tr of Object.values(l.traces)) tr.classList.toggle('choisi', oui);
      l.g.classList.toggle('choisi', oui); l.sillage.classList.toggle('choisi', oui); items[i].classList.toggle('choisi', oui);
    });
    // Le navire suivi passe devant les autres
    if (c) for (const n of [c.sillage, c.ombre, c.g]) if (n) flotte.appendChild(n);
    bulle.hidden = !c;
    dessiner(tCourant);
  };
  const basculer = (l) => { epingle = epingle === l ? null : l; survol = null; choisir(); };
  LIGNES.forEach((l, i) => {
    for (const cible of [l.g, items[i]]) {
      cible.addEventListener('pointerenter', (ev) => { if (ev.pointerType === 'mouse') { survol = l; choisir(); } });
      cible.addEventListener('pointerleave', (ev) => { if (ev.pointerType === 'mouse' && survol === l) { survol = null; choisir(); } });
      cible.addEventListener('focus', () => { survol = l; choisir(); });
      cible.addEventListener('blur', () => { if (survol === l) { survol = null; choisir(); } });
      cible.addEventListener('click', (ev) => { ev.stopPropagation(); basculer(l); });
      cible.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); basculer(l); } });
    }
  });
  svg.addEventListener('click', () => { if (epingle) { epingle = null; choisir(); } });
  // Sur le document : la grille se redessine et peut retirer le focus du bloc
  document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && (epingle || survol)) { epingle = survol = null; choisir(); document.activeElement?.blur?.(); } });

  const duree = (s) => s < 60 ? `${Math.max(1, Math.round(s))} s` : `${Math.floor(s / 60)} min ${String(Math.round(s % 60)).padStart(2, '0')}`;
  // Bulle au-dessus du navire suivi (en dessous près du bord haut), sans déborder de la carte
  function majBulle(l, x, y) {
    const st = l.st, e = st.e;
    const html = `<b>${l.volant ? 'Zeppelin' : 'Bateau'} · ${l.nom}</b><br>` + (st.quai
      ? `À quai à ${PORTS[st.quai].nom} · départ pour ${PORTS[e.vers].nom} dans ${duree(st.reste)}`
      : `${l.volant ? 'En vol' : 'En mer'} de ${PORTS[e.de].nom} vers ${PORTS[e.vers].nom} · arrivée dans ${duree(st.reste)}`);
    if (bulle.dataset.html !== html) { bulle.innerHTML = html; bulle.dataset.html = html; }
    bulle.style.setProperty('--c', l.couleur);
    const k = svg.clientWidth / W, cw = svg.clientWidth, bw = bulle.offsetWidth;
    const px = x * k, py = y * k, dessous = py < bulle.offsetHeight + 40 * echelle * k + 8;
    bulle.classList.toggle('dessous', dessous);
    bulle.style.left = `${Math.min(cw - bw / 2 - 4, Math.max(bw / 2 + 4, px))}px`;
    bulle.style.top = `${dessous ? py + 10 * echelle * k : py - 28 * echelle * k}px`;
  }
  const portEl = Object.fromEntries([...ports.children].map((g) => [g.dataset.port, g]));

  let dernierTexte = 0;
  function dessiner(t) {
    preparer();
    tCourant = t;
    const aQuai = new Set();
    const taille = Math.min(1.5, echelle) * 0.8; // sur mobile, les navires ne grossissent pas autant que les noms
    LIGNES.forEach((l, i) => {
      const st = l.st = etat(l, l.horloge || 0);
      const e = st.e;
      const s = st.quai ? 0 : st.s;
      const pt = e.p.getPointAtLength(s);
      const av = e.p.getPointAtLength(Math.min(e.long, s + 1)), ar = e.p.getPointAtLength(Math.max(0, s - 1));
      const dx = av.x - ar.x, dy = av.y - ar.y;
      // Le navire regarde vers sa destination ; à quai, vers la prochaine
      const versDroite = st.quai ? e.p.getPointAtLength(Math.min(e.long, 12)).x >= pt.x : dx >= 0;
      const pente = st.quai ? 0 : Math.max(-18, Math.min(18, Math.atan2(dy, Math.abs(dx) || 0.001) * 180 / Math.PI * (versDroite ? 1 : -1)));
      // Houle : effet décoratif, coupé si l'utilisateur limite les animations
      const houle = reduit.matches ? 0 : Math.sin(t * 2.1 + i * 1.7);
      const haut = l.volant ? (st.quai ? 0 : -7 * Math.sin(Math.PI * s / e.long)) : 0;
      l.g.setAttribute('transform', `translate(${pt.x.toFixed(1)} ${(pt.y + houle * (l.volant ? 1.2 : 0.6) + haut).toFixed(1)}) scale(${(taille * (versDroite ? 1 : -1)).toFixed(2)} ${taille.toFixed(2)}) rotate(${(pente * 0.5 + houle * 2.5).toFixed(1)})`);
      if (l.ombre) {
        l.ombre.setAttribute('cx', pt.x.toFixed(1)); l.ombre.setAttribute('cy', (pt.y + 14).toFixed(1));
        l.ombre.setAttribute('opacity', st.quai ? 0 : 0.35);
      }
      // Sillage : la fin du trajet parcouru
      if (l.trajet !== e) { l.trajet = e; for (const c of l.couches) c.p.setAttribute('d', e.p.getAttribute('d')); }
      for (const c of l.couches) {
        const lg = Math.min(c.long, s);
        c.p.setAttribute('stroke-dasharray', `0 ${(s - lg).toFixed(1)} ${lg.toFixed(1)} ${(e.long + 40).toFixed(1)}`);
        c.p.style.visibility = lg ? '' : 'hidden';
      }
      if (st.quai) aQuai.add(st.quai);
      // La route en cours (ou la prochaine, à quai) ressort
      const enCours = l.traces[[e.de, e.vers].sort().join('|')];
      if (l.enCours !== enCours) { l.enCours?.classList.remove('actif'); enCours.classList.add('actif'); l.enCours = enCours; }
      if (l === choisi) majBulle(l, pt.x, pt.y + haut);
      l.texte = st.quai ? `à quai à ${PORTS[st.quai].nom}, départ pour ${PORTS[e.vers].nom}` : `${l.volant ? 'en vol' : 'en mer'} vers ${PORTS[e.vers].nom}`;
    });
    for (const [k, g] of Object.entries(portEl)) g.classList.toggle('actif', aQuai.has(k));
    if (t - dernierTexte > 0.4 || t < dernierTexte) {
      dernierTexte = t;
      LIGNES.forEach((l, i) => { if (etats[i].textContent !== l.texte) etats[i].textContent = l.texte; });
    }
  }

  // Boucle : seulement quand le bloc est visible. Si l'utilisateur limite les animations, les navires avancent
  // quand même (c'est l'information), mais sans houle, vagues ni Maelström qui tourne.
  const reduit = window.matchMedia('(prefers-reduced-motion: reduce)');
  let visible = false, rafId = 0;
  const t0 = performance.now();
  let avant = 0;
  const image = (now) => {
    const t = (now - t0) / 1000, dt = Math.min(0.1, Math.max(0, t - avant));
    avant = t;
    for (const l of LIGNES) l.horloge = (l.horloge || 0) + dt * (l === survol ? RALENTI : 1);
    dessiner(t);
    rafId = visible ? requestAnimationFrame(image) : 0;
  };
  const relancer = () => {
    if (!bloc.isConnected) return;
    majEchelle();
    bloc.classList.toggle('fige', reduit.matches);
    if (!rafId) dessiner(tCourant); // position tout de suite, même avant la première image
    if (visible && !rafId) { avant = (performance.now() - t0) / 1000; rafId = requestAnimationFrame(image); }
  };
  new IntersectionObserver(([v]) => { visible = v.isIntersecting; relancer(); }).observe(bloc);
  new ResizeObserver(relancer).observe(svg);
  reduit.addEventListener?.('change', relancer);

  // Faction affichée : titre, lignes, navires, ports et légende
  const titre = bloc.querySelector('#titre-traversees'), sous = bloc.querySelector('.tete .sous');
  function changerFaction(f) {
    f = f === 'horde' ? 'horde' : 'alliance';
    if (f === faction && bloc.dataset.faction) return;
    faction = bloc.dataset.faction = f;
    const horde = f === 'horde';
    bloc.classList.toggle('horde', horde);
    titre.textContent = horde ? 'Traversées de la Horde' : "Traversées de l'Alliance";
    sous.textContent = horde ? 'Zeppelins et aéronef de WoW Forever · survolez ou touchez un appareil pour le suivre'
      : 'Bateaux et zeppelin de WoW Forever · survolez ou touchez un navire pour le suivre';
    svg.setAttribute('aria-label', horde ? 'Carte animée des liaisons aériennes de la Horde entre Kalimdor et les Royaumes de l\'Est'
      : "Carte animée des liaisons maritimes de l'Alliance entre Kalimdor et les Royaumes de l'Est");
    const utilises = new Set();
    LIGNES.forEach((l, i) => {
      const oui = deFaction(l);
      if (oui) l.escales.forEach((p) => utilises.add(p));
      for (const n of [l.g, l.sillage, l.ombre, ...Object.values(l.traces)]) if (n) n.style.display = oui ? '' : 'none';
      items[i].style.display = oui ? '' : 'none';
    });
    for (const [k, g] of Object.entries(portEl)) g.style.display = utilises.has(k) ? '' : 'none';
    if (epingle && !deFaction(epingle)) epingle = null;
    if (survol && !deFaction(survol)) survol = null;
    choisir();
    if (bloc.isConnected) dessiner(tCourant); // les longueurs des routes ne se mesurent qu'une fois le bloc dans la page
  }
  changerFaction('alliance');

  window.Traversees = { element: bloc, faction: changerFaction };
})();
