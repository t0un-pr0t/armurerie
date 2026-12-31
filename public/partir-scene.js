/*
 * La troupe de « Partir en donjon » et « Partir en raid » : les personnages choisis, debout devant la peinture du lieu, et les
 * places encore libres. Leurs images sont celles de l'armurerie officielle (…-main-raw.png, 1600×1200, fond transparent), toutes
 * prises à la même distance : coupées au même endroit et posées sur la même ligne, elles gardent les vraies tailles, le gnome
 * sous le coude de l'elfe.
 */
(function () {
  'use strict';
  // Le cadre commun dans l'image : le corps est au milieu (x = 800), les pieds à y = 975
  const CADRE = { x: 430, y: 262, l: 740, h: 853 }, PIED = (975 - CADRE.y) / CADRE.h, FORME = CADRE.l / CADRE.h;
  const EN_MEME_TEMPS = 4; // images en téléchargement : elles pèsent 300 Ko
  // Rangées de l'avant vers l'arrière selon la taille du groupe, et hauteur du cadre d'un personnage du premier rang, en part de la scène
  const FORMATIONS = { 5: { rangs: [1, 2, 2], h: 0.8 }, 10: { rangs: [4, 6], h: 0.66 }, 20: { rangs: [6, 7, 7], h: 0.52 }, 40: { rangs: [7, 8, 8, 8, 9], h: 0.4 } };
  const PIEDS = { tank: 0, melee: 1, distance: 2, soins: 3 }; // de l'avant vers l'arrière
  const NOMS = { tank: 'Tank', soins: 'Soigneur', degats: 'Dégâts' };
  const calme = matchMedia('(prefers-reduced-motion: reduce)');

  // ---------- images ----------
  const attente = [];
  let actives = 0;
  const fichiers = new Map(); // adresse -> promesse du fichier (Blob), gardé pour redessiner à une autre taille
  function telecharger(url) {
    if (!fichiers.has(url)) {
      fichiers.set(url, new Promise((ok, non) => { attente.push({ url, ok, non }); suivante(); }));
      fichiers.get(url).catch(() => fichiers.delete(url));
    }
    return fichiers.get(url);
  }
  function suivante() {
    if (actives >= EN_MEME_TEMPS || !attente.length) return;
    const { url, ok, non } = attente.shift();
    actives++;
    fetch(url).then((r) => (r.ok ? r.blob() : Promise.reject(new Error(`Image absente (${r.status})`)))).then(ok, non).finally(() => { actives--; suivante(); });
  }
  const entiere = (fichier) => new Promise((ok, non) => { const i = new Image(), u = URL.createObjectURL(fichier); i.onload = () => { ok(i); URL.revokeObjectURL(u); }; i.onerror = non; i.src = u; });
  // Le personnage dans son cadre, à la hauteur voulue (pixels de l'écran), sans l'agrandir au-delà de l'image
  async function dessiner(toile, url, hauteur) {
    const h = Math.round(Math.min(hauteur, CADRE.h)), l = Math.round(h * FORME), fichier = await telecharger(url);
    let image;
    try { image = await createImageBitmap(fichier, CADRE.x, CADRE.y, CADRE.l, CADRE.h, { resizeWidth: l, resizeHeight: h, resizeQuality: 'high' }); } catch { image = null; }
    Object.assign(toile, { width: l, height: h });
    const g = toile.getContext('2d');
    if (image) { g.drawImage(image, 0, 0, l, h); image.close(); return; }
    g.imageSmoothingQuality = 'high';
    g.drawImage(await entiere(fichier), CADRE.x, CADRE.y, CADRE.l, CADRE.h, 0, 0, l, h);
  }
  // Où commence le personnage dans son cadre, en part de la hauteur : de quoi le montrer en grand sans lui couper la tête
  function sommet(toile) {
    const l = 74, h = 85, g = Object.assign(document.createElement('canvas'), { width: l, height: h }).getContext('2d', { willReadFrequently: true });
    g.drawImage(toile, 0, 0, l, h);
    const d = g.getImageData(0, 0, l, h).data;
    for (let i = 3; i < d.length; i += 4) if (d[i] > 60) return Math.floor((i >> 2) / l) / h;
    return 0;
  }
  const imageDe = (m) => (m.portrait ? m.portrait.replace(/-avatar\.jpg.*$/, '-main-raw.png') : null);

  // ---------- places ----------
  // Où se tient chacun : [{ x, y, h, rang }] (pixels de la scène, y : la ligne des pieds), dans l'ordre des places de l'avant vers
  // l'arrière, chaque rangée du milieu vers les bords. libre : [gauche, droite], la part de la scène que les listes ne couvrent pas.
  function disposer(combien, taille, largeur, hauteur, [gauche, droite]) {
    const f = FORMATIONS[taille] || FORMATIONS[40], milieu = (gauche + droite) / 2, u = Math.min(droite - gauche, 1.02 * hauteur);
    const h = Math.min(f.h * hauteur, { 5: 0.98, 10: 0.72, 20: 0.56 }[taille] * u || 0.42 * u), sol = hauteur - (taille > 10 ? 34 : taille > 5 ? 44 : 62);
    const rangs = [...f.rangs];
    while (rangs.reduce((a, b) => a + b, 0) < combien) rangs[rangs.length - 1]++;
    const large = Math.max(...rangs), places = [];
    rangs.forEach((n, r) => {
      const k = 1 - r * (taille > 5 ? 0.045 : 0.06), y = sol - r * h * { 5: 0.075, 10: 0.2, 20: 0.19 }[taille] || sol - r * h * 0.17;
      const pas = taille > 5 ? (u * 0.9) / large : 0, rangee = [];
      for (let i = 0; i < n; i++) rangee.push({ x: taille > 5 ? milieu + (i - (n - 1) / 2) * pas : milieu + (n === 1 ? 0 : i ? 1 : -1) * u * [0, 0.215, 0.4][r], y, h: h * k, rang: r });
      places.push(...rangee.sort((a, b) => Math.abs(a.x - milieu) - Math.abs(b.x - milieu)));
    });
    return places;
  }
  // Les tanks devant, puis la mêlée, la distance et les soigneurs. À cinq, une place libre est à l'endroit de son rôle ; dans un raid,
  // elles sont derrière la troupe
  const rangDe = (x) => PIEDS[x.place === 'degats' ? (x.loin ? 'distance' : 'melee') : x.place];

  class Troupe {
    /** racine : #scene ; surMembre(clé), surPlace(rôle), surSurvol(clé ou null) ; libre() : [gauche, droite] entre les listes ;
     *  marges() : [haut, bas] pris par le nom et les boutons quand un personnage est seul */
    constructor(racine, { surMembre, surPlace, surSurvol, libre, marges }) {
      Object.assign(this, { racine, fond: racine.querySelector('#fond'), figures: racine.querySelector('#figures'), libre, marges, surMembre, surPlace, par: new Map(), donnees: null, vise: null });
      racine.addEventListener('pointermove', (e) => { // la peinture glisse un peu derrière la troupe
        if (e.pointerType === 'touch' || calme.matches) return;
        const b = racine.getBoundingClientRect();
        racine.style.setProperty('--px', ((e.clientX - b.left) / b.width - 0.5).toFixed(3));
        racine.style.setProperty('--py', ((e.clientY - b.top) / b.height - 0.5).toFixed(3));
      });
      racine.addEventListener('pointerleave', () => { racine.style.removeProperty('--px'); racine.style.removeProperty('--py'); });
      const cle = (e) => e.target.closest?.('.figure')?.dataset.cle || null;
      this.figures.addEventListener('pointerover', (e) => { if (e.pointerType !== 'touch') surSurvol(cle(e)); });
      this.figures.addEventListener('pointerleave', () => surSurvol(null));
      this.figures.addEventListener('click', (e) => { const c = cle(e), p = e.target.closest('.place'); if (c) surMembre(c); else if (p) surPlace(p.dataset.place); });
      let attend = 0;
      new ResizeObserver(() => { cancelAnimationFrame(attend); attend = requestAnimationFrame(() => this.placer()); }).observe(racine);
    }

    peindre(image, ancre) {
      const src = `/lieux/${image}.webp`;
      if (this.fond.dataset.src === src) return;
      this.fond.dataset.src = src;
      const i = new Image();
      i.onload = () => {
        if (this.fond.dataset.src !== src) return;
        const p = document.createElement('div');
        p.className = 'peinture';
        p.style.cssText = `--ancre:${ancre};aspect-ratio:${i.naturalWidth}/${i.naturalHeight};background-image:url("${src}")`;
        for (const a of this.fond.children) { a.classList.add('part'); setTimeout(() => a.remove(), calme.matches ? 0 : 900); }
        this.fond.append(p);
      };
      i.src = src;
    }

    /** membres : [{ cle, nom, niveau, classe, portrait, place, loin, titre }] ; libres : rôles des places encore libres */
    montrer({ membres, libres, taille }) {
      this.donnees = { membres, libres, taille };
      this.placer();
    }
    placer() {
      if (!this.donnees) return;
      // Plus de monde que de places : la troupe se range comme un groupe plus grand
      const { membres, libres } = this.donnees, combien = Math.max(membres.length + libres.length, this.donnees.taille), taille = [5, 10, 20].find((t) => combien <= t) || 40;
      const L = this.racine.clientWidth, H = this.racine.clientHeight;
      const tous = [...membres.map((m) => ({ ...m, membre: m })), ...libres.map((place, i) => ({ place, loin: i % 2 === 1, cle: `libre ${place} ${libres.slice(0, i).filter((x) => x === place).length}` }))]
        .map((x, i) => ({ x, i })).sort((a, b) => (taille > 5 ? !a.x.membre - !b.x.membre : 0) || rangDe(a.x) - rangDe(b.x) || a.i - b.i).map(({ x }) => x);
      const places = disposer(combien, taille, L, H, this.libre()), restent = new Set(this.par.keys());
      this.racine.dataset.taille = taille;
      tous.forEach((x, i) => {
        const p = places[i];
        restent.delete(x.cle);
        let el = this.par.get(x.cle);
        if (!el) { el = x.membre ? this.figure(x.cle) : this.place(x); this.par.set(x.cle, el); this.figures.append(el); }
        // Seul, il tient entre son nom, en haut, et les boutons, en bas
        const vise = this.vise === x.cle, [haut, bas] = vise ? this.marges() : [];
        const q = vise ? { x: L / 2, y: H - bas, h: Math.min((H - bas - haut) / (PIED - (Number(el.dataset.sommet) || 0.04)), 1.3 * L), rang: -1 } : p;
        el.style.cssText = `--x:${q.x.toFixed(1)}px;--y:${q.y.toFixed(1)}px;--h:${q.h.toFixed(1)}px;--s:${(PIED - (Number(el.dataset.sommet) || 0.18)).toFixed(3)};z-index:${20 - q.rang * 3}`;
        el.classList.toggle('derriere', q.rang > 0);
        el.dataset.place = x.place;
        el.classList.toggle('vise', vise);
        if (x.membre) this.habiller(el, x.membre, q.h);
      });
      for (const cle of restent) { const el = this.par.get(cle); this.par.delete(cle); el.classList.add('part'); setTimeout(() => el.remove(), calme.matches ? 0 : 300); }
    }
    figure(cle) {
      const el = document.createElement('button');
      el.type = 'button'; el.className = 'figure'; el.dataset.cle = cle;
      el.innerHTML = '<i class="sol"></i><img class="vignette" alt=""><canvas></canvas><span class="nom"><b></b><small></small></span>';
      return el;
    }
    place({ place }) {
      const el = document.createElement('button');
      el.type = 'button'; el.className = 'place';
      el.innerHTML = `<i class="sol"></i><b aria-hidden="true">+</b><span class="nom"><small>${NOMS[place]}</small></span>`;
      el.setAttribute('aria-label', `Choisir : ${NOMS[place].toLowerCase()}`);
      return el;
    }
    habiller(el, m, h) {
      const [nom, sous] = el.querySelector('.nom').children, vignette = el.querySelector('.vignette'), toile = el.querySelector('canvas'), url = imageDe(m);
      if (!el.classList.contains(`c-${m.classe}`)) el.classList.add(`c-${m.classe}`);
      nom.textContent = m.nom.split(' ')[0]; sous.textContent = m.titre;
      el.setAttribute('aria-label', `${m.nom}, ${m.titre} : voir son équipement`);
      if (vignette.dataset.src !== (m.portrait || m.classe)) { vignette.dataset.src = m.portrait || m.classe; vignette.src = m.portrait || `/simulateur/icones/${m.classe}.jpg`; }
      if (!url) return;
      const voulu = Math.min(CADRE.h, h * Math.min(2, devicePixelRatio || 1)), fait = Number(toile.dataset.h) || 0;
      if (toile.dataset.src === url && fait && Math.abs(fait - voulu) < 0.08 * voulu) return;
      toile.dataset.src = url; toile.dataset.h = voulu;
      // Dessiné à part, puis posé d'un coup : une image déjà là ne clignote pas
      const neuve = document.createElement('canvas');
      dessiner(neuve, url, voulu).then(() => {
        if (toile.dataset.src !== url || Number(toile.dataset.h) !== voulu) return;
        Object.assign(toile, { width: neuve.width, height: neuve.height });
        toile.getContext('2d').drawImage(neuve, 0, 0);
        el.classList.add('prete');
        if (!el.dataset.sommet) { el.dataset.sommet = sommet(neuve).toFixed(3); this.placer(); }
      }).catch(() => { if (Number(toile.dataset.h) === voulu) { toile.dataset.h = 0; el.classList.remove('prete'); } });
    }

    /** Un personnage s'avance, les autres s'effacent ; null : la troupe entière */
    viser(cle) { this.vise = cle; this.racine.classList.toggle('un-seul', !!cle); this.placer(); }
    /** Ceux-là en pleine lumière, les autres dans l'ombre ; null : tout le monde */
    eclairer(cles) {
      const vus = cles?.length ? new Set(cles) : null;
      this.racine.classList.toggle('ombres', !!vus);
      for (const [cle, el] of this.par) el.classList.toggle('eclairee', !!vus?.has(cle));
    }
  }

  window.Troupe = Troupe;
})();
