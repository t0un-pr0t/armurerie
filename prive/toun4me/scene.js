/*
 * Scène 3D du dressing (WebGL2, sans dépendance) : le personnage sur un socle tournant, les autres tenues sur des
 * mannequins de bois dans des alcôves. Les maillages viennent d'atelier.js, formes.js et decor.js, par travail.js.
 *
 * const s = new Scene3D(canvas, { surPiece(emplacement), surTenue(rang), surSurvol({ piece } | { rang } | null, x, y), surErreur() })
 * s.accent([r, v, b]) ; s.habiller(tenue) ; s.penderie([tenue, …], actif) ; s.viser(emplacement | null)
 *   tenue = { cle, pieces: [{ emplacement, forme, couleurs }] }
 * L'image s'arrête hors de l'écran, au bout d'une minute sans geste, et ne bouge pas si l'appareil demande moins
 * d'animations.
 */
(function () {
  'use strict';
  // ─── Matrices (colonnes) ───
  const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
  const perspective = (fy, a, n, f) => { const t = 1 / Math.tan(fy / 2); return new Float32Array([t / a, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, (2 * f * n) / (n - f), 0]); };
  const ortho = (l, r, b, t, n, f) => new Float32Array([2 / (r - l), 0, 0, 0, 0, 2 / (t - b), 0, 0, 0, 0, -2 / (f - n), 0, -(r + l) / (r - l), -(t + b) / (t - b), -(f + n) / (f - n), 1]);
  const uni = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); };
  const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const regard = (e, c) => { const z = uni([e[0] - c[0], e[1] - c[1], e[2] - c[2]]), x = uni(croix([0, 1, 0], z)), y = croix(z, x), d = (u) => -(u[0] * e[0] + u[1] * e[1] + u[2] * e[2]); return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, d(x), d(y), d(z), 1]); };
  const placer = (x, y, z, a, k = 1) => { const c = Math.cos(a) * k, s = Math.sin(a) * k; return new Float32Array([c, 0, -s, 0, 0, k, 0, 0, s, 0, c, 0, x, y, z, 1]); };

  // ─── Programmes ───
  const ENTREE = `#version 300 es
  precision highp float;
  layout(location=0) in vec3 a_p; layout(location=1) in vec4 a_n; layout(location=2) in vec4 a_c; layout(location=3) in uvec4 a_m;
  uniform mat4 u_vp, u_mo; uniform float u_t;
  vec3 bouge(vec3 p, out float lueur) {
    float q = float(a_m.z); lueur = q < 127.5 ? q / 127. : 0.; float s = q > 127.5 ? (q - 128.) / 127. : 0.;
    p.z += sin(u_t * 1.25 + p.y * 3.2 + p.x * 4.) * .016 * s; p.x += sin(u_t * .9 + p.y * 4.1) * .009 * s;
    float r = smoothstep(1.12, 1.46, p.y) * smoothstep(.62, .2, abs(p.x)); p.z += sin(u_t * 1.45) * .0032 * r * step(0., p.z + .06); p.y += sin(u_t * 1.45) * .0024 * r;
    return p;
  }`;
  const VS = ENTREE + `
  uniform mat4 u_ovp;
  out vec3 v_m, v_n, v_o; out vec4 v_c, v_s; out float v_lustre, v_lueur, v_metal; flat out int v_motif, v_piece;
  void main() { float l; vec3 p = bouge(a_p, l); vec4 m = u_mo * vec4(p, 1.); v_m = m.xyz; v_o = a_p; v_n = mat3(u_mo) * a_n.xyz; v_c = a_c; v_s = u_ovp * m; v_lueur = l; v_motif = int(a_m.x); v_lustre = float(a_m.y) / 255.; v_metal = a_n.w; v_piece = int(a_m.w); gl_Position = u_vp * m; }`;
  const BRUIT = `
  float h31(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
  float br(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
    return mix(mix(mix(h31(i), h31(i + vec3(1, 0, 0)), f.x), mix(h31(i + vec3(0, 1, 0)), h31(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(h31(i + vec3(0, 0, 1)), h31(i + vec3(1, 0, 1)), f.x), mix(h31(i + vec3(0, 1, 1)), h31(i + vec3(1, 1, 1)), f.x), f.y), f.z); }`;
  const FS = `#version 300 es
  precision highp float; precision highp int; precision highp sampler2DShadow;
  in vec3 v_m, v_n, v_o; in vec4 v_c, v_s; in float v_lustre, v_lueur, v_metal; flat in int v_motif, v_piece;
  uniform vec3 u_oeil, u_accent; uniform float u_t, u_fondu, u_sens, u_jour, u_halo; uniform int u_choisi; uniform sampler2DShadow u_ombre;
  out vec4 sortie;
  ${BRUIT}
  float ombre(float nl) { vec3 s = v_s.xyz / v_s.w * .5 + .5; if (s.x < .005 || s.x > .995 || s.y < .005 || s.y > .995 || s.z > 1.) return 1.; s.z -= .0012 + .003 * (1. - clamp(nl, 0., 1.)); float o = 0., e = 1.15 / 1536.;
    for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) o += texture(u_ombre, vec3(s.xy + vec2(i, j) * e, s.z)); return o / 9.; }
  vec3 ciel(vec3 r) { return mix(vec3(.035, .03, .04), vec3(.42, .47, .62), smoothstep(-.25, .95, r.y)) + vec3(1., .82, .55) * pow(max(dot(r, normalize(vec3(-.5, .55, .67))), 0.), 14.) * 1.6 + u_accent * pow(max(dot(r, normalize(vec3(.85, .25, -.4))), 0.), 6.) * .7; }
  void main() {
    float aura = 0.;
    if (u_sens != 0.) { float h = v_o.y * .46 + br(v_o * 15.) * .1, e = (u_fondu - h) * u_sens; if (e < 0.) discard; aura = smoothstep(.055, 0., e); }
    vec3 N = normalize(v_n); if (!gl_FrontFacing) N = -N;
    vec3 V = normalize(u_oeil - v_m), al = pow(v_c.rgb, vec3(2.2)); float metal = v_metal, lus = v_lustre, g = .5, f = 0., lu = v_lueur, ao = v_c.a; vec3 em = vec3(0.);
    if (v_motif == 1) { g = br(v_o * 130.) * .45 + br(v_o * vec3(34., 20., 34.)) * .55; al *= .8 + .4 * g; f = .0011; }
    else if (v_motif == 2) { g = br(v_o * 105.) * .55 + br(v_o * 31.) * .45; al *= .72 + .56 * g; f = .0016; }
    else if (v_motif == 3) { g = br(v_o * vec3(52., 120., 52.)); al *= .8 + .36 * g; f = .0007; lus *= .8 + .35 * g; }
    else if (v_motif == 4) { g = br(v_o * vec3(150., 26., 150.)); al *= .74 + .5 * g; f = .001; }
    else if (v_motif == 5) { g = br(v_o * vec3(64., 7., 64.)) * .7 + br(v_o * vec3(170., 24., 170.)) * .3; al *= .68 + .62 * g; f = .0018; }
    else if (v_motif == 6) { g = br(v_o * 60.) * .6 + br(v_o * 150.) * .4; al *= .78 + .42 * g; f = .0011; }
    else if (v_motif == 7) { g = br(vec3(atan(v_o.x, v_o.z) * 30., v_o.y * 7., 1.)); al *= .66 + .66 * g; f = .0014; }
    else if (v_motif == 9) { g = br(v_o * 80.); al *= .8 + .4 * g; f = .001; }
    else if (v_motif == 10) { // runes du socle : un signe par secteur
      float a = atan(v_o.x, v_o.z) / 6.2832 * 26., r = (length(v_o.xz) - .62) / .18; vec2 q = vec2(fract(a) - .5, r - .5); float k = floor(a) + 40., s1 = h31(vec3(k, 1., 2.)), s2 = h31(vec3(k, 5., 9.)), d = 1.;
      d = min(d, abs(q.x + (s1 - .5) * q.y * 1.1) + step(.32, abs(q.y))); d = min(d, abs(q.y - (s2 - .5) * .5 - q.x * (s1 - .3)) * .8 + step(.27, abs(q.x))); d = min(d, abs(length(q - vec2(0., (s1 - .5) * .3)) - .13 - .06 * s2) + step(s2, .4));
      float m = smoothstep(.055, .02, d) + smoothstep(.03, .012, abs(r - .045)) + smoothstep(.03, .012, abs(r - .955)); g = br(v_o * vec3(40., 9., 40.)); al *= .7 + .6 * g; lu = m * (.4 + .16 * sin(u_t * 1.1 + a * .7)); al = mix(al, u_accent, clamp(m, 0., 1.) * .8); }
    else if (v_motif == 11) { // dalles du sol
      float r = length(v_o.xz), n = floor(r / .62), a = atan(v_o.x, v_o.z) / 6.2832 * (10. + n * 7.) + n * .37; vec2 j = vec2(abs(fract(r / .62) - .5) * .62, abs(fract(a) - .5) * r * 6.2832 / (10. + n * 7.)); float jo = min(.31 - j.x, .5 * r * 6.2832 / (10. + n * 7.) - j.y); g = br(v_o * vec3(16., 1., 16.)) * .6 + br(v_o * 70.) * .4;
      al *= (.62 + .5 * h31(vec3(n, floor(a), 4.))) * (.7 + .6 * g) * mix(.35, 1., smoothstep(.004, .02, jo)); f = .002; em += u_accent * .1 * exp(-(r - .98) * 2.6); ao *= .35 + .65 * smoothstep(.96, 1.5, r); }
    else if (v_motif == 12) { float l = smoothstep(.3, 2.5, v_o.y); g = br(v_o * vec3(55., 5., 55.)); al *= .7 + .6 * g; al *= mix(.55, 1., smoothstep(0., .02, abs(fract(v_o.x * 9.) - .5) * .11)); em += (vec3(1., .66, .34) * .34 + u_accent * .1) * pow(l, 2.4) * (.55 + u_jour * .7) * exp(-abs(v_o.x) * 1.6); }
    else if (v_motif == 14) { // ciel de nuit : lune, étoiles, brume et cimes
      vec2 q = v_o.xy; float h = smoothstep(.75, 2.7, q.y), n = br(vec3(q * 2.2, 1.)) * .6 + br(vec3(q * 5., 4.)) * .4; vec3 c = mix(vec3(.05, .13, .2), vec3(.012, .022, .06), h) + u_accent * .1 * (1. - h) * n;
      vec2 e = floor(q * 26.), k = fract(q * 26.) - .5; float s = h31(vec3(e, 7.)); c += vec3(.75, .85, 1.) * step(.93, s) * smoothstep(.22, .0, length(k - (vec2(h31(vec3(e, 2.)), h31(vec3(e, 3.))) - .5) * .5)) * (.35 + .5 * sin(u_t * .8 + s * 90.) * .5 + .25);
      float r = length(q - vec2(-.42, 2.22)), m = smoothstep(.165, .158, r); c += vec3(.4, .55, .8) * exp(-max(r - .15, 0.) * 5.) * .3; c = mix(c, vec3(.82, .88, .98) * (.62 + .38 * br(vec3(q * 17., 2.))), m);
      float a = 1.02 + .2 * br(vec3(q.x * 3.2, 0., 3.)) + .11 * br(vec3(q.x * 13., 0., 8.)); c = mix(c, vec3(.012, .03, .035), smoothstep(a + .015, a - .015, q.y)); c += vec3(.1, .2, .22) * exp(-abs(q.y - a) * 9.) * .35 * n; em = c; al = vec3(0.); lus = 0.; ao = 0.; lu = m * .12; }
    else if (v_motif == 0) { al *= .93 + .14 * br(v_o * 42.); }
    if (f > 0.) { f *= smoothstep(7., 2.2, length(u_oeil - v_m)); vec3 dx = dFdx(v_m), dy = dFdy(v_m), r1 = cross(dy, N), r2 = cross(N, dx); float dt = dot(dx, r1); N = normalize(abs(dt) * N - sign(dt) * (dFdx(g) * r1 + dFdy(g) * r2) * f + N * 1e-9); }
    vec3 L = normalize(vec3(-.42, .82, .74)), F2 = normalize(vec3(.85, .22, .55)), H = normalize(L + V); float nl = dot(N, L), nv = max(dot(N, V), 0.), om = ombre(nl), d = smoothstep(-.16, 1., nl) * mix(.16, 1., om);
    vec3 cle = vec3(1., .92, .8) * 2.75 * u_jour, co = al * (1. - metal * .72) * (cle * d + vec3(.42, .52, .85) * .5 * u_jour * max(dot(N, F2) * .6 + .4, 0.) * ao + mix(vec3(.07, .055, .06), vec3(.27, .31, .44), N.y * .5 + .5) * (.55 + .45 * u_jour) * ao * ao * 1.35);
    if (v_motif == 0) co += al * vec3(.5, .16, .2) * smoothstep(-.35, .1, nl) * (1. - smoothstep(.1, .6, nl)) * .55 * u_jour;
    float p = mix(7., 210., lus * lus), sp = pow(max(dot(N, H), 0.), p) * (p + 8.) / 26. * lus * max(nl, 0.) * om; vec3 F0 = mix(vec3(.045), al * 1.25, metal); co += F0 * sp * cle * 1.15;
    float fr = pow(1. - nv, 4.); vec3 R = reflect(-V, N); co += mix(vec3(.03) + fr * .22 * lus, al * (1.15 + fr), metal) * ciel(R) * ao * mix(lus, 1., metal * .75) * (.35 + .65 * u_jour);
    float c1 = pow(1. - nv, 2.6), b1 = max(dot(N, normalize(vec3(.8, .3, -.62))), 0.), b2 = max(dot(N, normalize(vec3(-.85, .28, -.5))), 0.); co += (u_accent * 1.5 * b1 + vec3(.55, .66, 1.) * 1.1 * b2) * c1 * (.3 + al * 1.4) * ao * (.25 + .75 * u_jour);
    float ec = 0.; if (lu > 0.) { float w = lu * (1. + .14 * sin(u_t * 2.1 + v_o.y * 5.)); em += al * w * 2.1; ec = clamp(lu, 0., 1.); }
    if (u_choisi > 0 && v_piece == u_choisi) { float w = c1 * 1.5 + .05; em += vec3(1., .72, .3) * w * u_halo * .42; ec = max(ec, w * u_halo * .35); }
    if (aura > 0.) { em += mix(u_accent, vec3(1.), .25) * aura * 2.6; ec = max(ec, aura); }
    co += em; float z = length(u_oeil - v_m), br2 = smoothstep(5.2, 11.5, z); co = mix(co, vec3(.012, .016, .024) + u_accent * .012, br2);
    co *= .92; co = clamp((co * (2.51 * co + .03)) / (co * (2.43 * co + .59) + .14), 0., 1.); sortie = vec4(pow(co, vec3(1. / 2.2)), ec * (1. - br2));
  }`;
  const VS_O = ENTREE + ' void main() { float l; gl_Position = u_vp * u_mo * vec4(bouge(a_p, l), 1.); }';
  const FS_O = `#version 300 es
  precision mediump float; void main() {}`;
  const VS_I = ENTREE + ' flat out int v_i; void main() { float l; v_i = int(a_m.w); gl_Position = u_vp * u_mo * vec4(bouge(a_p, l), 1.); }';
  const FS_I = `#version 300 es
  precision mediump float; flat in int v_i; uniform int u_objet; out vec4 s; void main() { s = vec4(float(v_i) / 255., float(u_objet) / 255., 0., 1.); }`;
  const VS_P = `#version 300 es
  out vec2 v; void main() { v = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(v * 2. - 1., 0., 1.); }`;
  const FS_FLOU = `#version 300 es
  precision mediump float; in vec2 v; uniform sampler2D u_x; uniform vec2 u_d; uniform float u_extrait; out vec4 s;
  void main() { vec3 c = vec3(0.); float t = 0.; for (int i = -5; i <= 5; i++) { float w = exp(-float(i * i) / 11.); vec4 q = texture(u_x, v + u_d * float(i)); c += mix(q.rgb, q.rgb * q.a, u_extrait) * w; t += w; } s = vec4(c / t, 1.); }`;
  const FS_FIN = `#version 300 es
  precision highp float; in vec2 v; uniform sampler2D u_x, u_h1, u_h2; out vec4 s;
  void main() { vec3 c = texture(u_x, v).rgb, h = texture(u_h1, v).rgb * .75 + texture(u_h2, v).rgb * .95; c = 1. - (1. - c) * (1. - h); vec2 q = v - .5; c *= 1. - dot(q, q) * .62; float b = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453); s = vec4(c + (b - .5) / 180., 1.); }`;
  const VS_L = `#version 300 es
  precision highp float; uniform mat4 u_vp; uniform float u_t, u_px; out float v_a;
  float h(float n) { return fract(sin(n * 91.17) * 47453.5); }
  void main() { float i = float(gl_VertexID), a = h(i) * 6.283 + u_t * (.05 + .07 * h(i + 3.)), r = .75 + 2.1 * h(i + 7.), y = fract(h(i + 11.) + u_t * (.012 + .02 * h(i + 5.))) * 2.7; vec3 p = vec3(sin(a) * r, y + .1 * sin(u_t * .7 + i), cos(a) * r - .5); gl_Position = u_vp * vec4(p, 1.); v_a = (.35 + .65 * sin(u_t * (1. + h(i + 2.)) + i * 3.)) * smoothstep(0., .3, y) * smoothstep(2.7, 2., y); gl_PointSize = u_px * (7. + 9. * h(i + 13.)) / gl_Position.w; }`;
  const FS_L = `#version 300 es
  precision mediump float; in float v_a; uniform vec3 u_accent; out vec4 s; void main() { float d = length(gl_PointCoord - .5) * 2., a = pow(max(0., 1. - d), 2.2) * max(v_a, 0.); s = vec4(mix(u_accent, vec3(1.), .35) * a, a); }`;

  // Où regarder pour chaque emplacement : hauteur, distance, tour conseillé (null = garder l'angle du moment)
  const VISEES = { head: [1.83, 1.55, 0.25], neck: [1.62, 1.5, 0], shoulder: [1.58, 1.9, 0.35], back: [1.1, 3.6, Math.PI + 0.45], chest: [1.36, 2.1, 0.12], wrist: [1.24, 1.8, 0.5], hand: [1.12, 1.8, 0.4], waist: [1.06, 1.75, 0.1], leg: [0.72, 2.4, 0.2], foot: [0.3, 1.9, 0.35], weapon: [1.45, 3.1, 0.35], offHand: [1.1, 1.8, -0.45] };
  const ALCOVES = 6, LUM = uni([-0.42, 0.82, 0.74]);

  const versImage = (m, p) => { const q = [0, 1, 2, 3].map((r) => m[r] * p[0] + m[4 + r] * p[1] + m[8 + r] * p[2] + m[12 + r]); return q[3] > 0 ? [(q[0] / q[3] + 1) / 2, (1 - q[1] / q[3]) / 2] : null; };
  class Scene3D {
    constructor(canvas, o = {}) {
      const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
      if (!gl) throw new Error('WebGL2 absent');
      Object.assign(this, { canvas, gl, o, t: 0, tour: 0.32, tourVise: 0.32, elan: 0, haut: 0.1, hautVise: 0.1, zoom: 1, vise: null, cible: [1.06, 1], heros: null, ancien: null, fondu: 2, rangs: [], decor: null, couleur: [0.35, 0.85, 0.62], choisi: 0, halo: 0, visible: true, sale: true, dernierGeste: performance.now(), demandes: new Map(), n: 0, echelle: 1, lent: 0 });
      this.reduit = !!(o.reduit ?? matchMedia('(prefers-reduced-motion: reduce)').matches);
      this.atelier(); this.preparer(); this.gestes();
      new ResizeObserver(() => { this.taille(); }).observe(canvas);
      new IntersectionObserver((e) => { this.visible = e[e.length - 1].isIntersecting; this.reveil(); }).observe(canvas);
      document.addEventListener('visibilitychange', () => this.reveil());
      // Le système reprend parfois la carte graphique (onglet laissé en arrière-plan) : tout est refait quand elle revient
      canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.mort = true; o.surPerte?.(true); });
      canvas.addEventListener('webglcontextrestored', () => {
        Object.assign(this, { mort: false, heros: null, ancien: null, decor: null, rangs: [], cleHeros: null, derniereVue: null, tm: null, w0: 0 });
        this.preparer(); this.habiller(this.tenue); if (this.tenues) this.penderie(this.tenues, this.actif); o.surPerte?.(false);
      });
      this.reveil();
    }
    // Ce qui vit dans la carte graphique, hors mannequins
    preparer() {
      this.p = { corps: this.programme(VS, FS), ombre: this.programme(VS_O, FS_O), id: this.programme(VS_I, FS_I), flou: this.programme(VS_P, FS_FLOU), fin: this.programme(VS_P, FS_FIN), luciole: this.programme(VS_L, FS_L) };
      this.vide = this.gl.createVertexArray(); this.cadreOmbre(); this.cadreId(); this.taille();
      this.demander({ quoi: 'decor' }).then((r) => { if (this.mort) return; this.decor = { sol: this.maille(r.sol), alcove: this.maille(r.alcove) }; this.sale = true; this.reveil(); });
    }
    programme(vs, fs) {
      const gl = this.gl, p = gl.createProgram();
      for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(t); gl.shaderSource(h, s.trim()); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); }
      gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p));
      const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0; for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); }
      return { p, u };
    }
    maille(m) {
      const gl = this.gl, vao = gl.createVertexArray(), vb = gl.createBuffer(), ib = gl.createBuffer();
      gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, m.sommets, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.indices, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.BYTE, true, 24, 12);
      gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 24, 16); gl.enableVertexAttribArray(3); gl.vertexAttribIPointer(3, 4, gl.UNSIGNED_BYTE, 24, 20); gl.bindVertexArray(null);
      return { vao, n: m.nombre, boites: m.boites || {}, liberer: () => { gl.deleteVertexArray(vao); gl.deleteBuffer(vb); gl.deleteBuffer(ib); } };
    }

    // ─── Fabrication, hors du fil de la page si possible ───
    atelier() {
      try {
        this.w = new Worker('/toun4me/travail.js');
        this.w.onmessage = (e) => { const d = this.demandes.get(e.data.n); this.demandes.delete(e.data.n); if (d) e.data.erreur ? d.non(new Error(e.data.erreur)) : d.oui(e.data.r); };
        this.w.onerror = (e) => { e.preventDefault?.(); this.w = null; for (const [, d] of this.demandes) d.oui(this.surPlace(d.q)); this.demandes.clear(); };
      } catch { this.w = null; }
    }
    surPlace(q) { return new Promise((r) => setTimeout(() => r(q.quoi === 'decor' ? window.Decor.construire() : window.Atelier.construire(q)), 0)); }
    demander(q) { return this.w ? new Promise((oui, non) => { const n = ++this.n; this.demandes.set(n, { oui, non, q }); this.w.postMessage({ n, ...q }); }) : this.surPlace(q); }
    async habiller(tenue) {
      if (!tenue) return; const cle = JSON.stringify([tenue.cle, tenue.pieces]); if (cle === this.cleHeros) return; this.cleHeros = cle; this.tenue = tenue;
      const r = await this.demander({ quoi: 'tenue', pieces: tenue.pieces, detail: this.canvas.clientWidth < 560 ? 1.25 : 1 }); if (cle !== this.cleHeros || this.mort) return;
      const m = this.maille(r); this.ancien?.liberer(); this.ancien = this.heros; this.heros = m; this.fondu = this.reduit || !this.ancien ? 2 : -0.12; if (!this.ancien && !this.reduit) this.fondu = -0.12; this.geste(); this.o.surPret?.();
    }
    async penderie(tenues, actif) {
      this.actif = actif; this.tenues = tenues; const lot = (this.lot = (this.lot || 0) + 1); this.rangs.length = tenues.length;
      for (let i = 0; i < tenues.length; i++) {
        const t = tenues[i], cle = t && JSON.stringify([t.cle, t.pieces]); if (this.rangs[i]?.cle === cle) continue;
        const r = t && await this.demander({ quoi: 'tenue', pieces: t.pieces, detail: 1.75, bois: true }); if (lot !== this.lot || this.mort) return;
        this.rangs[i]?.liberer(); this.rangs[i] = t ? { ...this.maille(r), cle } : null; this.sale = true; this.reveil();
      }
    }
    accent(c) { this.couleurVise = c; this.geste(); }
    choisir(rang) { this.actif = rang; this.geste(); }
    viser(e, zoom = true) {
      this.choisi = e ? window.Atelier.EMPLACEMENTS.indexOf(e) : 0; if (this.choisi < 0) this.choisi = 0; this.halo = this.reduit ? 0.4 : 1;
      const v = zoom && e && VISEES[e]; this.vise = v || null; if (v) { const d = v[2] - this.tour; this.tourVise = this.tour + Math.atan2(Math.sin(d), Math.cos(d)); this.elan = 0; } this.geste();
    }
    ensemble() { this.vise = null; this.zoom = 1; this.hautVise = 0.1; const d = 0.32 - this.tour; this.tourVise = this.tour + Math.atan2(Math.sin(d), Math.cos(d)); this.geste(); }
    grossir(k) { this.zoom = Math.max(0.55, Math.min(1.35, this.zoom * k)); this.geste(); }
    pivoter(a) { this.tourVise += a; this.geste(); }

    // ─── Gestes : glisser de côté tourne le socle, un clic choisit la pièce ou la tenue ───
    gestes() {
      const c = this.canvas, d = new Map(); let bouge = 0, ecart = 0;
      c.addEventListener('pointerdown', (e) => { d.set(e.pointerId, [e.clientX, e.clientY]); c.setPointerCapture?.(e.pointerId); bouge = 0; this.elan = 0; if (d.size === 2) { const [a, b] = [...d.values()]; ecart = Math.hypot(a[0] - b[0], a[1] - b[1]); } });
      c.addEventListener('pointermove', (e) => {
        const p = d.get(e.pointerId); if (!p) { if (e.pointerType === 'mouse') this.survoler(e); return; } const dx = e.clientX - p[0], dy = e.clientY - p[1]; d.set(e.pointerId, [e.clientX, e.clientY]); bouge += Math.abs(dx) + Math.abs(dy);
        if (d.size === 2) { const [a, b] = [...d.values()], n = Math.hypot(a[0] - b[0], a[1] - b[1]); if (ecart > 0) this.grossir(ecart / n); ecart = n; return; }
        this.tour += dx * 0.0095; this.tourVise = this.tour; this.elan = dx * 0.0095; if (e.pointerType === 'mouse') this.hautVise = Math.max(-0.12, Math.min(0.55, this.hautVise + dy * 0.004)); this.geste();
      });
      const fin = (e) => { if (!d.delete(e.pointerId)) return; if (e.type === 'pointerup' && bouge < 7) { this.elan = 0; const r = c.getBoundingClientRect(); this.toucher((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); } this.geste(); };
      c.addEventListener('pointerup', fin); c.addEventListener('pointercancel', fin); c.addEventListener('pointerleave', () => { c.style.cursor = ''; this.o.surSurvol?.(null); });
      c.addEventListener('keydown', (e) => { const k = { ArrowLeft: () => this.pivoter(-0.35), ArrowRight: () => this.pivoter(0.35), '+': () => this.grossir(0.88), '-': () => this.grossir(1.14), Escape: () => this.ensemble() }[e.key]; if (k) { e.preventDefault(); k(); } });
    }
    survoler(e) {
      const t = performance.now(); if (t - (this.dernierSurvol || 0) < 70) return; this.dernierSurvol = t; const r = this.canvas.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height, q = this.dessous(x, y);
      this.canvas.style.cursor = q && q.piece !== 'corps' ? 'pointer' : ''; this.o.surSurvol?.(q, x, y);
    }
    geste() { this.dernierGeste = performance.now(); this.sale = true; this.reveil(); }

    // ─── Tampons ───
    cadreOmbre() {
      const gl = this.gl, t = gl.createTexture(), N = 1536; gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, N, N);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); gl.drawBuffers([gl.NONE]); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      this.om = { t, f, N, vp: mul(ortho(-1.35, 1.35, -1.35, 1.6, 0.5, 9), regard(LUM.map((v, i) => v * 5 + [0, 0.95, 0][i]), [0, 0.95, 0])) };
    }
    cadreId() { const gl = this.gl, f = gl.createFramebuffer(), c = gl.createRenderbuffer(), z = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, c); gl.renderbufferStorage(gl.RENDERBUFFER, gl.RGBA8, 1, 1); gl.bindRenderbuffer(gl.RENDERBUFFER, z); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, 1, 1); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, z); gl.bindFramebuffer(gl.FRAMEBUFFER, null); this.fi = f; }
    texture(w, h) { const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f, w, h }; }
    taille() {
      const gl = this.gl, c = this.canvas, d = Math.min(devicePixelRatio || 1, 2) * this.echelle, w = Math.max(2, Math.round(c.clientWidth * d)), h = Math.max(2, Math.round(c.clientHeight * d)); if (this.w0 === w && this.h0 === h) return;
      this.w0 = c.width = w; this.h0 = c.height = h; if (this.tm) { gl.deleteFramebuffer(this.tm.f); gl.deleteRenderbuffer(this.tm.c); gl.deleteRenderbuffer(this.tm.z); for (const x of [this.tc, ...this.tf]) { gl.deleteTexture(x.t); gl.deleteFramebuffer(x.f); } }
      const f = gl.createFramebuffer(), cr = gl.createRenderbuffer(), z = gl.createRenderbuffer(), ms = Math.min(4, gl.getParameter(gl.MAX_SAMPLES)); gl.bindRenderbuffer(gl.RENDERBUFFER, cr); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, ms, gl.RGBA8, w, h); gl.bindRenderbuffer(gl.RENDERBUFFER, z); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, ms, gl.DEPTH_COMPONENT24, w, h);
      gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, cr); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, z); this.tm = { f, c: cr, z };
      this.tc = this.texture(w, h); const q = (k) => [Math.max(2, w >> k), Math.max(2, h >> k)]; this.tf = [this.texture(...q(2)), this.texture(...q(2)), this.texture(...q(4)), this.texture(...q(4))]; gl.bindFramebuffer(gl.FRAMEBUFFER, null); this.sale = true; this.reveil();
    }

    // ─── Boucle ───
    reveil() { if (!this.boucle && this.visible && !document.hidden && !this.mort) { this.boucle = requestAnimationFrame((t) => this.tic(t)); this.avant = 0; } }
    tic(t) {
      this.boucle = 0; if (!this.visible || document.hidden || this.mort) return;
      const oisif = t - this.dernierGeste, fige = this.reduit || oisif > 60000, bougeEncore = this.fondu < 1.25 || Math.abs(this.tourVise - this.tour) > 0.002 || Math.abs(this.elan) > 0.0005 || this.trajet > 0.002;
      if (fige && !this.sale && !bougeEncore) return; // plus rien à dessiner : reveil() relancera
      const dt = this.avant ? Math.min(0.05, (t - this.avant) / 1000) : 0.016;
      if (!fige && !bougeEncore && oisif > 2500 && this.avant && t - this.avant < 30) { this.boucle = requestAnimationFrame((q) => this.tic(q)); return; } // au repos : 30 images par seconde
      if (this.avant && bougeEncore && !this.o.fixe) { this.lent = this.lent * 0.9 + (t - this.avant) * 0.1; if (this.lent > 42 && this.echelle > 0.55) { this.echelle *= 0.8; this.lent = 20; this.taille(); } }
      this.avant = t; this.sale = false; this.avancer(dt, fige); this.dessiner(); this.boucle = requestAnimationFrame((q) => this.tic(q));
    }
    avancer(dt, fige) {
      const s = (a, b, k) => a + (b - a) * (fige && this.reduit ? 1 : 1 - Math.exp(-dt * k)); if (!fige) this.t += dt;
      if (this.fondu < 1.25) { this.fondu = this.reduit ? 2 : this.fondu + dt * 1.35; if (this.fondu >= 1.25) { this.ancien?.liberer(); this.ancien = null; } }
      if (Math.abs(this.elan) > 0.0005) { this.elan *= Math.exp(-dt * 4.5); this.tour += this.elan * dt * 40; this.tourVise = this.tour; } else this.tour = s(this.tour, this.tourVise, 7);
      const v = this.vise, y = v ? v[0] : 1.06, z = v ? v[1] / 4.35 : 1, y0 = this.cible[0], z0 = this.cible[1]; this.cible = [s(y0, y, 5), s(z0, z * this.zoom, 5)]; this.trajet = Math.abs(this.cible[0] - y) + Math.abs(this.cible[1] - z * this.zoom);
      this.haut = s(this.haut, this.hautVise, 6); if (this.couleurVise) this.couleur = this.couleur.map((c, i) => s(c, this.couleurVise[i], 4)); this.halo = Math.max(0.4, this.halo - dt * 0.9);
    }
    vue() {
      const a = this.w0 / this.h0, fy = 0.6, large = Math.max(1, 0.74 / a), D = 4.35 * this.cible[1] * (this.vise ? 1 : large), y = this.cible[0] + 0.13, oeil = [0, y + Math.sin(this.haut) * D, Math.cos(this.haut) * D];
      return { oeil, vp: mul(perspective(fy, a, 0.1, 30), regard(oeil, [0, y - (this.vise ? 0 : 0.02), 0])) };
    }
    placeAlcove(i) { const c = [[-1, 0], [1, 0], [-1, 1], [1, 1], [-1, 2], [1, 2]][i], a = this.w0 / this.h0, e = 1.18 + Math.max(0, Math.min(0.12, (a - 1) * 0.25)), x = c[0] * (e + c[1] * 1.24), z = -1.75 + c[1] * 0.34; return { x, z, a: -Math.atan2(x, 4.6 - z) * 0.95 }; }
    dessiner() {
      const gl = this.gl, { oeil, vp } = this.vue(), mo = placer(0, 0.13, 0, this.tour), corps = [...(this.ancien ? [[this.ancien, -1]] : []), ...(this.heros ? [[this.heros, this.fondu < 1.25 ? 1 : 0]] : [])];
      const pr = (p) => { gl.useProgram(p.p); return p.u; }, trace = (m) => { gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0); };
      gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.depthMask(true);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.om.f); gl.viewport(0, 0, this.om.N, this.om.N); gl.clear(gl.DEPTH_BUFFER_BIT); let u = pr(this.p.ombre); gl.uniformMatrix4fv(u.u_vp, false, this.om.vp); gl.uniform1f(u.u_t, this.t); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3);
      gl.uniformMatrix4fv(u.u_mo, false, mo); if (corps.length) trace(corps[corps.length - 1][0]); gl.disable(gl.POLYGON_OFFSET_FILL);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.tm.f); gl.viewport(0, 0, this.w0, this.h0); gl.clearColor(0.05, 0.062, 0.08, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); u = pr(this.p.corps);
      gl.uniformMatrix4fv(u.u_vp, false, vp); gl.uniformMatrix4fv(u.u_ovp, false, this.om.vp); gl.uniform3fv(u.u_oeil, oeil); gl.uniform3fv(u.u_accent, this.couleur.map((c) => c ** 2.2)); gl.uniform1f(u.u_t, this.t); gl.uniform1f(u.u_fondu, this.fondu); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.om.t); gl.uniform1i(u.u_ombre, 0);
      const objet = (m, mat, sens, choisi, jour) => { gl.uniformMatrix4fv(u.u_mo, false, mat); gl.uniform1f(u.u_sens, sens); gl.uniform1i(u.u_choisi, choisi); gl.uniform1f(u.u_jour, jour); gl.uniform1f(u.u_halo, this.halo); trace(m); };
      for (const [m, s] of corps) objet(m, mo, s, this.choisi, 1);
      if (this.decor) { objet(this.decor.sol, placer(0, 0, 0, 0), 0, 0, 0.8); for (let i = 0; i < ALCOVES; i++) { const p = this.placeAlcove(i), vu = versImage(vp, [p.x, 1, p.z]); if (!vu || vu[0] < -0.4 || vu[0] > 1.4) continue; const mm = placer(p.x, 0, p.z, p.a); objet(this.decor.alcove, mm, 0, 0, 0.6); const r = this.rangs[this.rangDe(i)]; if (r) objet(r, placer(p.x, 0.1, p.z + 0.02, p.a), 0, 0, 0.72); } }
      if (!this.reduit) { u = pr(this.p.luciole); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false); gl.uniformMatrix4fv(u.u_vp, false, vp); gl.uniform1f(u.u_t, this.t); gl.uniform1f(u.u_px, this.h0 / 150); gl.uniform3fv(u.u_accent, this.couleur); gl.bindVertexArray(this.vide); gl.drawArrays(gl.POINTS, 0, 46); gl.disable(gl.BLEND); gl.depthMask(true); }
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.tm.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.tc.f); gl.blitFramebuffer(0, 0, this.w0, this.h0, 0, 0, this.w0, this.h0, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(this.vide); u = pr(this.p.flou); const [a, b, c, d] = this.tf, passe = (src, dst, dx, dy, ex) => { gl.bindFramebuffer(gl.FRAMEBUFFER, dst.f); gl.viewport(0, 0, dst.w, dst.h); gl.bindTexture(gl.TEXTURE_2D, src.t); gl.uniform1i(u.u_x, 0); gl.uniform2f(u.u_d, dx, dy); gl.uniform1f(u.u_extrait, ex); gl.drawArrays(gl.TRIANGLES, 0, 3); };
      passe(this.tc, a, 1 / a.w, 0, 1); passe(a, b, 0, 1 / a.h, 0); passe(b, c, 1 / c.w, 0, 0); passe(c, d, 0, 1 / c.h, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.w0, this.h0); u = pr(this.p.fin); [this.tc, b, d].forEach((x, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, x.t); }); gl.uniform1i(u.u_x, 0); gl.uniform1i(u.u_h1, 1); gl.uniform1i(u.u_h2, 2); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.activeTexture(gl.TEXTURE0);
      this.derniereVue = { oeil, vp, mo }; this.o.surImage?.(this);
    }
    // Les alcôves montrent les tenues qui ne sont pas portées
    rangDe(i) { const l = Array.from({ length: this.rangs.length }, (_, k) => k).filter((k) => k !== this.actif); return l[i] ?? -1; }
    // Point du monde → fraction de l'image, pour poser les étiquettes
    projeter(p) { return this.derniereVue ? versImage(this.derniereVue.vp, p) : null; }
    etiquettes() { const l = []; for (let i = 0; i < ALCOVES; i++) { const r = this.rangDe(i); if (r < 0) continue; const p = this.placeAlcove(i), q = this.projeter([p.x, 0.02, p.z + 0.5]); if (q) l.push({ rang: r, x: q[0], y: q[1] }); } return l; }
    toucher(x, y) { const q = this.dessous(x, y); if (q?.piece) this.o.surPiece?.(q.piece); else if (q) this.o.surTenue?.(q.rang); }
    // Ce qui est sous un point de l'image : les objets peints sur un seul pixel, chacun avec son numéro
    dessous(x, y) {
      const gl = this.gl, v = this.derniereVue; if (!v) return null; const e = new Float32Array([this.w0, 0, 0, 0, 0, this.h0, 0, 0, 0, 0, 1, 0, (1 - 2 * x) * this.w0, -(1 - 2 * y) * this.h0, 0, 1]), vp = mul(e, v.vp), px = new Uint8Array(4), u = this.p.id.u;
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fi); gl.viewport(0, 0, 1, 1); gl.enable(gl.DEPTH_TEST); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.useProgram(this.p.id.p); gl.uniformMatrix4fv(u.u_vp, false, vp); gl.uniform1f(u.u_t, this.t);
      const t = (m, mat, n) => { gl.uniformMatrix4fv(u.u_mo, false, mat); gl.uniform1i(u.u_objet, n); gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0); };
      if (this.heros) t(this.heros, v.mo, 1); for (let i = 0; i < ALCOVES; i++) { const k = this.rangDe(i), r = this.rangs[k], p = this.placeAlcove(i); if (r) { t(r, placer(p.x, 0.1, p.z + 0.02, p.a), 10 + k); if (this.decor) t(this.decor.alcove, placer(p.x, 0, p.z, p.a), 10 + k); } }
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      return px[1] === 1 ? { piece: window.Atelier.EMPLACEMENTS[px[0]] || 'corps' } : px[1] >= 10 ? { rang: px[1] - 10 } : null;
    }
  }
  window.Scene3D = Scene3D;
})();
