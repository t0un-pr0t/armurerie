/*
 * La scène du dressing : Ohm Let devant une peinture du jeu. Les images de images/ (outils/dressing) ont toutes la pose et le
 * cadrage de l'image officielle de l'armurerie, qui peut donc prendre leur place. Une image « zones » dit à quelle pièce est
 * chaque point : on éclaire une pièce, on s'en approche, on la choisit en la touchant.
 */
(function () {
  'use strict';
  const L = 620, H = 732, OFFICIELLE = { l: 1600 / L, x: -490 / L, y: -262 / H }; // cadre commun, et place de l'image officielle (1600×1200) autour
  const RANGS = ['', 'head', 'shoulder', 'back', 'chest', 'wrist', 'hand', 'waist', 'leg', 'foot', 'weapon', 'offHand', 'chest', 'chest']; // PIECES de outils/dressing/perso.js ; tabard et chemise valent le torse
  // L'image officielle n'a pas de zones : endroit de chaque pièce sur cette pose, [x, y, rayon] en fractions du cadre
  const REPERES = {
    head: [[0.49, 0.16, 0.11]], shoulder: [[0.387, 0.266, 0.075], [0.635, 0.279, 0.075]], back: [[0.625, 0.7, 0.07]], chest: [[0.495, 0.33, 0.11]], wrist: [[0.392, 0.425, 0.055], [0.636, 0.435, 0.055]],
    hand: [[0.385, 0.5, 0.055], [0.645, 0.52, 0.06]], waist: [[0.495, 0.447, 0.085]], leg: [[0.495, 0.69, 0.18]], foot: [[0.385, 0.945, 0.06], [0.557, 0.96, 0.06]], weapon: [[0.33, 0.55, 0.075]],
  };
  const charger = (src) => new Promise((ok, non) => { const i = new Image(); i.onload = () => i.decode().then(() => ok(i), () => ok(i)); i.onerror = () => non(new Error(`Image absente : ${src}`)); i.src = src; });
  const pinceau = (w, h, options) => Object.assign(document.createElement('canvas'), { width: w, height: h }).getContext('2d', options);
  // Image des zones → rang de la pièce de chaque point (0 : le vide ou la peau), face à gauche et dos à droite
  const zonesLues = new Map();
  const lireZones = (src) => {
    if (!zonesLues.has(src)) zonesLues.set(src, charger(src).then((i) => { const g = pinceau(2 * L, H, { willReadFrequently: true }); g.drawImage(i, 0, 0); const d = g.getImageData(0, 0, 2 * L, H).data; return Uint8Array.from({ length: 2 * L * H }, (_, k) => Math.round(d[k * 4] / 16)); }));
    return zonesLues.get(src);
  };

  class Scene {
    /** racine : #scene. surPiece(emplacement ou null) : pièce touchée ; surSurvol(emplacement ou null) ; surGlisse() */
    constructor(racine, { surPiece, surSurvol, surGlisse }) {
      const $ = (id) => racine.querySelector(id), calme = matchMedia('(prefers-reduced-motion: reduce)');
      Object.assign(this, { racine, calme, fond: $('#fond'), perso: $('#perso'), figures: $('#figures'), eclat: $('#eclat').getContext('2d'), vue: null, src: null, eclairee: null, survolee: null, jeton: 0 });
      Object.assign(this.eclat.canvas, { width: 2 * L, height: 2 * H });
      const survoler = (emp) => { if (emp === this.survolee) return; this.survolee = emp; racine.classList.toggle('visable', Boolean(emp)); surSurvol(emp); };
      let depart = null;
      racine.addEventListener('pointermove', (e) => {
        if (e.pointerType === 'touch') return;
        survoler(this.pieceSous(e));
        const b = racine.getBoundingClientRect(); // la peinture glisse un peu derrière le personnage
        if (!calme.matches) { racine.style.setProperty('--px', ((e.clientX - b.left) / b.width - 0.5).toFixed(3)); racine.style.setProperty('--py', ((e.clientY - b.top) / b.height - 0.5).toFixed(3)); }
      });
      racine.addEventListener('pointerleave', () => { survoler(null); racine.style.removeProperty('--px'); racine.style.removeProperty('--py'); });
      racine.addEventListener('pointerdown', (e) => { depart = e.target.closest('button') ? null : [e.clientX, e.clientY]; });
      racine.addEventListener('pointercancel', () => { depart = null; });
      racine.addEventListener('pointerup', (e) => {
        if (!depart) return;
        const dx = e.clientX - depart[0], dy = e.clientY - depart[1]; depart = null;
        if (Math.abs(dx) > 44 && Math.abs(dx) > 1.6 * Math.abs(dy)) surGlisse(); else if (Math.hypot(dx, dy) < 10) surPiece(this.pieceSous(e));
      });
    }

    /** vue : { src, cote ('face' ou 'dos'), zones } ou { src, officielle: true }, avec { fond, ancre, absentes : emplacements que l'image montre autrement } */
    async montrer(vue) {
      const jeton = ++this.jeton; this.peindre(vue.fond, vue.ancre);
      const [image, zones] = await Promise.all([charger(vue.src), vue.zones && lireZones(vue.zones)]);
      if (jeton !== this.jeton) return false;
      if (vue.src !== this.src) {
        const f = document.createElement('div'); f.className = 'figure';
        if (vue.officielle) image.style.cssText = `width:${OFFICIELLE.l * 100}%;left:${OFFICIELLE.x * 100}%;top:${OFFICIELLE.y * 100}%`;
        image.alt = ''; image.draggable = false; f.append(image); this.remplacer(this.figures, f, 420);
      }
      Object.assign(this, { vue, image, zones, src: vue.src, decalage: vue.cote === 'dos' ? L : 0, eclairee: null });
      return true;
    }
    peindre(src, ancre) {
      if (this.fond.dataset.src === src) return;
      this.fond.dataset.src = src;
      charger(src).then(() => { if (this.fond.dataset.src !== src) return; const p = document.createElement('div'); p.className = 'peinture'; p.style.cssText = `--ancre:${ancre};background-image:url("${src}")`; this.remplacer(this.fond, p, 900); }, () => {});
    }
    remplacer(boite, nouveau, duree) { for (const a of boite.children) { a.classList.add('part'); setTimeout(() => a.remove(), this.calme.matches ? 0 : duree); } boite.append(nouveau); }

    pieceSous(e) {
      const b = this.figures.getBoundingClientRect(), x = (e.clientX - b.left) / b.width, y = (e.clientY - b.top) / b.height;
      if (!this.vue || e.target.closest('button') || x < 0 || y < 0 || x >= 1 || y >= 1) return null;
      if (this.vue.officielle) {
        let mieux = null, d = 1;
        for (const [emp, l] of Object.entries(REPERES)) for (const [a, c, r] of l) { const q = Math.hypot(x - a, ((y - c) * H) / L) / r; if (q < d) { d = q; mieux = emp; } }
        return mieux;
      }
      // Au doigt, la pièce la plus proche à quelques points
      for (let r = 0; r <= (e.pointerType === 'touch' ? 12 : 3); r += 3) for (let a = 0; a < (r ? 8 : 1); a++) {
        const i = Math.floor(x * L + r * Math.cos(a * 0.785)), j = Math.floor(y * H + r * Math.sin(a * 0.785)), emp = i >= 0 && j >= 0 && i < L && j < H && RANGS[this.zones[j * 2 * L + i + this.decalage] - 1];
        if (emp) return emp;
      }
      return null;
    }
    // Place d'une pièce dans le cadre : [x, y, largeur, hauteur] en fractions, ou null si l'image ne la montre pas
    cadre(emp) {
      if (!this.vue || !emp || this.vue.absentes?.includes(emp)) return null;
      let [x0, y0, x1, y1, n] = [1, 1, 0, 0, 0];
      const point = (x, y, rx = 0, ry = 0) => { n++; x0 = Math.min(x0, x - rx); y0 = Math.min(y0, y - ry); x1 = Math.max(x1, x + rx); y1 = Math.max(y1, y + ry); };
      if (this.vue.officielle) for (const [x, y, r] of REPERES[emp] || []) { point(x, y, r, (r * L) / H); n = 99; }
      else for (let y = 0; y < H; y += 2) for (let x = 0; x < L; x += 2) if (RANGS[this.zones[y * 2 * L + x + this.decalage] - 1] === emp) point(x / L, y / H);
      return n > 12 ? [x0, y0, x1 - x0, y1 - y0] : null;
    }

    /** Une pièce en pleine lumière, le reste dans l'ombre. Rend faux si l'image ne la montre pas */
    eclairer(emp) {
      const visible = Boolean(this.cadre(emp)); this.perso.classList.toggle('eclaire', visible);
      if (!visible) return false;
      if (emp === this.eclairee) return true;
      this.eclairee = emp; const g = this.eclat, w = 2 * L, h = 2 * H; g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, w, h);
      if (this.vue.officielle) for (const [x, y, r] of REPERES[emp]) { const d = g.createRadialGradient(x * w, y * h, 0, x * w, y * h, r * w); d.addColorStop(0.55, '#000'); d.addColorStop(1, 'transparent'); g.fillStyle = d; g.fillRect(0, 0, w, h); }
      else g.drawImage(this.masque(emp), 0, 0, w, h);
      g.globalCompositeOperation = 'source-in';
      if (this.vue.officielle) g.drawImage(this.image, OFFICIELLE.x * w, OFFICIELLE.y * h, OFFICIELLE.l * w, OFFICIELLE.l * w * 0.75); else g.drawImage(this.image, 0, 0, w, h);
      return true;
    }
    masque(emp) { // un point du vide au bord de la pièce compte avec elle : son contour reste net
      const g = pinceau(L, H), d = g.createImageData(L, H), z = this.zones, pas = 2 * L, dedans = (o) => RANGS[z[o] - 1] === emp;
      for (let y = 0; y < H; y++) for (let x = 0; x < L; x++) { const o = y * pas + x + this.decalage; if (z[o] ? dedans(o) : (x && dedans(o - 1)) || (x < L - 1 && dedans(o + 1)) || dedans(o - pas) || dedans(o + pas)) d.data[(y * L + x) * 4 + 3] = 255; }
      g.putImageData(d, 0, 0); return g.canvas;
    }

    /** S'approche d'une pièce, au milieu de la place libre [gauche, droite] (pixels de la scène) ; null : vue d'ensemble */
    viser(emp, [gauche, droite] = [0, this.racine.clientWidth]) {
      const p = this.perso, w = p.offsetWidth, h = p.offsetHeight, haut = this.racine.clientHeight, milieu = (gauche + droite) / 2, c = this.cadre(emp);
      let z = 1, x = 0, y = 0;
      if (c) {
        z = Math.max(1, Math.min(2.3, (0.72 * (droite - gauche)) / (c[2] * w), (0.5 * haut) / (c[3] * h)));
        x = milieu - p.offsetLeft - z * (c[0] + c[2] / 2) * w; y = Math.min(0, 0.46 * haut - p.offsetTop - z * (c[1] + c[3] / 2) * h) * Math.min(1, (z - 1) * 4); // jamais plus bas que sa place
      } else if (emp) x = milieu - p.offsetLeft - 0.479 * w; // rien à montrer de près : le personnage laisse la place à la fiche
      p.style.transform = z === 1 && !x ? '' : `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${z.toFixed(3)})`; this.racine.classList.toggle('proche', z > 1);
    }
  }
  window.Scene = Object.assign(Scene, { L, H, RANGS });
})();
