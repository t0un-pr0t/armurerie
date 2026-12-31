/*
 * Onglet JcE d'une armurerie à part (a-part.js) : à côté de la page BiS (bis.js), ses personnages, chacun avec la part du pré-BiS
 * et du BiS qu'il porte (GET /api/groupe, roster.js). En choisir un met son équipement à côté des deux (Bis.suivre), et en tête ce
 * qui lui apporterait le plus. L'adresse garde le personnage (&perso=<clé>) ; sans lui ni classe : le dernier choisi sur cet
 * appareil, sinon le premier de la liste.
 */
(function () {
  'use strict';
  const { racine, nom: instance } = window.APart, A = window.Arene, E = window.Equipement;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const lire = async (adresse) => { const r = await fetch(racine + adresse, { cache: 'no-store' }); if (!r.ok) throw new Error(r.status); return r.json(); };
  const plat = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); // recherche sans accents
  const icone = (classe) => `/simulateur/icones/${A.CLASSES[classe].icone}.jpg`;
  const portrait = (p) => `<img src="${esc(p.portrait || icone(p.classe))}" alt="" loading="lazy" onerror="this.onerror=null;this.src='${icone(p.classe)}'">`;
  const jauge = (x, pre) => `<span class="part ${pre ? 'pre' : 'bis'}"><i style="--p:${Math.min(1, x || 0).toFixed(3)}"></i><b>${x == null ? '–' : `${Math.round(100 * x)} %`}</b></span>`;
  const MEMOIRE = `jce:${instance}`, PREMIER = 10; // les listes de BiS commencent au niveau 10

  let membres = [], sans = 0, vu = {}; // vu : ce que montre la page (l'événement « bis » de bis.js)
  const enRaid = () => vu.onglet === 'raid' || vu.onglet === 'onyxia';
  const choisi = (m) => vu.suivi?.cle === m.cle;
  // La spé montrée : celle qu'on regarde pour le personnage choisi, sinon celle de ses talents
  const specDe = (m) => m.specs.find((s) => s.id === (choisi(m) ? vu.spec : m.defaut)) || m.specs[0];
  const partsDe = (m) => { const s = specDe(m); return (enRaid() ? s.raid : [s.pre, s.bis]) || [null, null]; };
  const TRIS = {
    niveau: (a, b) => b.niveau - a.niveau || partsDe(b)[0] - partsDe(a)[0],
    pre: (a, b) => partsDe(b)[0] - partsDe(a)[0], bis: (a, b) => partsDe(b)[1] - partsDe(a)[1], nom: () => 0,
  };

  function lister() {
    const texte = plat($('cherche').value.trim());
    // Raids et Onyxia se font au niveau 60 : ceux qui y sont, et le personnage choisi
    const tous = membres.filter((m) => !enRaid() || m.niveau >= 60 || choisi(m)), xs = tous.filter((m) => m.recherche.includes(texte)).sort((a, b) => TRIS[$('trier').value](a, b) || a.nom.localeCompare(b.nom, 'fr'));
    $('membres').innerHTML = xs.map((m) => {
      const s = specDe(m), [pre, bis] = partsDe(m);
      return `<li><button type="button" class="membre" data-cle="${esc(m.cle)}" aria-pressed="${choisi(m)}" style="--c:${A.CLASSES[m.classe].couleur}">${portrait(m)}
        <span class="qui"><b>${esc(m.nom)}</b><small>${m.niveau} · ${esc(s.nom)}</small></span><span class="parts">${jauge(pre, true)}${jauge(bis, false)}</span></button></li>`;
    }).join('');
    $('compte').textContent = !xs.length ? (tous.length ? 'Personne à ce nom.' : 'Personne au niveau 60.')
      : `${xs.length} personnage${xs.length > 1 ? 's' : ''}${enRaid() ? ' au niveau 60' : ''}${sans && !texte && !enRaid() ? `, et ${sans} sans fiche lue ou sous le niveau ${PREMIER}` : ''}`;
  }

  // Ce qui apporterait le plus au personnage choisi : les plus grands écarts, avec l'objet à prendre et où
  function tete() {
    const p = vu.suivi, a = vu.analyse, raid = vu.onglet === 'raid';
    $('perso').hidden = !p || !a;
    if (!p || !a) return;
    const vise = (l) => (raid ? l.bis : l.pre), perd = (l) => (raid ? l.manqueDonjon : l.manque);
    const pris = new Set(), dabord = a.lignes.filter((l) => vise(l) && !l.garde && perd(l) > 0).sort((x, y) => perd(y) - perd(x))
      .filter((l) => !pris.has(vise(l).objet.id) && pris.add(vise(l).objet.id)).slice(0, 3);
    const mots = { jce: ['du pré-BiS', 'du BiS'], raid: ['du meilleur avant les raids', 'du BiS raid'], onyxia: ['du set d’avant les raids'] }[vu.onglet];
    $('perso').innerHTML = `<div class="haut" style="--c:${A.CLASSES[p.classe].couleur}">${portrait(p)}
        <div><h2>${esc(p.nom)}</h2><p class="discret">${esc(p.race || '')} · ${esc(A.CLASSES[p.classe].nom.toLowerCase())} ${p.niveau}${vu.niveau !== p.niveau ? ` · comparé au niveau ${vu.niveau}` : ''}</p></div>
        <div class="grandes">${mots.map((mot, i) => `<p>${jauge(i ? a.donjon : a.horsDonjon, !i)}<small>${mot}</small></p>`).join('')}</div></div>
      ${dabord.length ? `<div class="dabord"><h3>À prendre d’abord</h3><ol>${dabord.map((l) => { const c = vise(l), o = c.objet; return `<li>
        ${o.icone ? `<img src="${esc(o.icone)}" alt="" loading="lazy">` : '<span></span>'}<div><small>${esc(l.emplacementNom)}</small><a class="${{ POOR: 'q-mediocre', COMMON: 'q-commun', UNCOMMON: 'q-inhabituel', RARE: 'q-rare', EPIC: 'q-epique', LEGENDARY: 'q-legendaire' }[o.qualite] || ''}" ${Wowhead.lien(o)}>${esc(o.nom)}</a>
        <small class="source">${E.sourceFr(E.sourceHtml(c.source, c.quete ?? c.lienQuete))}</small></div></li>`; }).join('')}</ol></div>` : ''}`;
  }

  document.addEventListener('bis', (e) => { vu = e.detail; if (vu.suivi) memoriser(vu.suivi.cle); lister(); tete(); });
  const memoriser = (cle) => { try { localStorage.setItem(MEMOIRE, cle); } catch { /* stockage refusé : la liste commence au premier */ } };
  const dernier = () => { try { return localStorage.getItem(MEMOIRE); } catch { return null; } };

  let demande = 0;
  async function choisir(cle, spec) {
    const m = membres.find((x) => x.cle === cle), n = ++demande;
    if (!m) return false;
    for (const b of $('membres').querySelectorAll('.membre')) b.setAttribute('aria-pressed', String(b.dataset.cle === cle));
    let p;
    try { p = (await lire(`/api/combattants?perso=${encodeURIComponent(cle)}`)).personnages[0]; } catch { p = null; }
    if (n !== demande) return true;
    if (!p) { $('compte').textContent = `La fiche de ${m.nom} n’a pas pu être lue. Réessayez dans un instant.`; return false; }
    await window.Bis.suivre(p, spec || m.defaut);
    return true;
  }
  $('membres').addEventListener('click', async (e) => {
    const b = e.target.closest('.membre'); if (!b) return;
    await choisir(b.dataset.cle);
    $('membres').querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true });
    // Liste au-dessus de la fiche (écran étroit) : la fiche vient à l'écran
    if ($('perso').getBoundingClientRect().top > innerHeight * 0.6) $('perso').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  });
  $('cherche').addEventListener('input', lister);
  $('trier').addEventListener('change', lister);

  (async () => {
    const q = new URLSearchParams(location.search);
    try {
      const tous = (await lire('/api/groupe')).membres;
      membres = tous.filter((m) => m.vu && m.niveau >= PREMIER && A.CLASSES[m.classe] && m.specs.some((s) => s.pre != null))
        .map((m) => ({ ...m, recherche: plat(m.nom) }));
      sans = tous.length - membres.length;
    } catch { $('compte').textContent = 'La liste des personnages n’a pas pu être lue. Rechargez la page.'; return window.Bis.afficher(); }
    membres.sort(TRIS.niveau);
    if (await choisir(q.get('perso'), q.get('spec'))) return undefined;
    if (!q.get('classe') && (await choisir(dernier()) || await choisir(membres[0]?.cle))) return undefined;
    return window.Bis.afficher();
  })();
}());
