/*
 * « Partir en donjon » et « Partir en raid » d'une armurerie à part (a-part.js) : on choisit un lieu, on compose son groupe parmi
 * les membres, et on le voit devant la peinture du lieu, ses forces à gauche, ses faiblesses à droite ; un personnage choisi
 * s'avance avec ses pièces autour de lui. Le groupe est dans l'adresse, à partager, et gardé dans ce navigateur.
 * Lieux : lieux.js. Forces, faiblesses et propositions : groupe.js. La scène : partir-scene.js. Équipement et butin : /api/groupe.
 */
'use strict';

(() => {
  const RAID = /\/raid$/.test(window.APart?.ici || ''), LIEUX = RAID ? Lieux.RAIDS : Lieux.DONJONS, MOT = RAID ? 'raid' : 'donjon';
  const MEMOIRE = `partir:${INSTANCE}:${MOT}`, TITRE = document.title;
  const PLACES = { tank: ['Tank', 'Tanks', 'Un tank'], soins: ['Soigneur', 'Soigneurs', 'Un soigneur'], degats: ['Dégâts', 'Dégâts', 'Quelqu’un pour les dégâts'] };
  const TRACES = { tank: '<path d="M12 3l7 2.6v5.5c0 4.6-3 8-7 9.9-4-1.9-7-5.3-7-9.9V5.6z"/>', soins: '<path d="M9.4 3.6h5.2v5.8h5.8v5.2h-5.8v5.8H9.4v-5.8H3.6V9.4h5.8z"/>',
    degats: '<path d="M20.4 3.6l-.9 5-8.2 8.2 1.8 1.8-1.5 1.5-2.5-2.5-3 3-1.7-1.7 3-3-2.5-2.5 1.5-1.5 1.8 1.8 8.2-8.2z"/>' };
  const role = (place) => `<svg class="role r-${place}" viewBox="0 0 24 24" aria-hidden="true">${TRACES[place]}</svg>`;
  const COTES = { gauche: ['head', 'neck', 'shoulder', 'back', 'chest', 'wrist', 'weapon', 'offHand'], droite: ['hand', 'waist', 'leg', 'foot', 'leftFinger', 'rightFinger', 'leftTrinket', 'rightTrinket', 'ranged'] };
  const QUALITES = { POOR: 'mediocre', COMMON: 'commun', UNCOMMON: 'inhabituel', RARE: 'rare', EPIC: 'epique', LEGENDARY: 'legendaire' };
  const icone = (nom) => (/^https?:/.test(nom || '') ? nom : `https://wow.zamimg.com/images/wow/icons/large/${nom || 'inv_misc_questionmark'}.jpg`);
  const pct = (x) => (x == null ? '—' : `${Math.round(x * 100)} %`), pl = (n, un, des) => `${n} ${n > 1 ? des : un}`;
  const court = (cle) => cle.replace(/^eu\//, ''), long = (c) => (c.includes('/') ? c : `eu/${c}`);
  const prenom = (m) => m.nom.split(' ')[0];
  const elan = () => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth');

  let membres = [], lieu = null, groupe = [], analyse = null; // groupe : [{ cle, spec, auto : proposé, pas choisi à la main }]
  let vise = null, choix = null, volet = 'membres'; // le personnage avancé ; { place } ou { outil } : qui prendre ; le volet ouvert
  let tout = { gauche: false, droite: false };
  const par = new Map(), details = new Map(), objets = {}; // clé -> membre ; « lieu|clé|spé » -> équipement et butin ; numéro -> objet
  const ecartes = new Set(), vus = new Map(); // retirés à la main ; clé -> fois déjà proposé
  const filtre = { nom: '', place: '', classe: '', niveau: true };

  const avec = ({ cle, spec }) => ({ ...par.get(cle), spec });
  const duGroupe = () => groupe.map(avec), dans = (cle) => groupe.find((g) => g.cle === cle);
  const cleDetail = (g) => `${lieu.id}|${g.cle}|${g.spec}`, detailDe = (g) => details.get(cleDetail(g)) || null;
  const nomSpe = (m) => Groupe.specDe(m)?.nom || Groupe.NOMS_CLASSES[m.classe] || '';
  const depuis = (m) => { if (!m.vu) return 'jamais vu'; const j = Math.floor((Date.now() - Date.parse(m.vu)) / 864e5); return j < 1 ? 'vu aujourd’hui' : j < 2 ? 'vu hier' : j < 60 ? `il y a ${j} j` : `il y a ${Math.round(j / 30)} mois`; };

  // ---------- adresse, mémoire ----------
  const adresse = () => `${location.pathname}?lieu=${lieu.id}${groupe.length ? `&groupe=${groupe.map((g) => `${encodeURIComponent(court(g.cle))}:${g.spec}`).join(',')}` : ''}`;
  function garder() {
    try { localStorage.setItem(MEMOIRE, JSON.stringify({ lieu: lieu.id, groupe })); } catch { /* navigation privée */ }
    history.replaceState(null, '', adresse());
  }
  // Le groupe de l'adresse, sinon le dernier de ce navigateur ; le lieu où le plus de membres ont le niveau, à défaut. Un groupe
  // reçu par un lien ne remplace pas celui qu'on préparait : il n'est retenu que s'il n'y en avait pas, ou dès qu'on y touche
  function reprendre() {
    const q = new URLSearchParams(location.search);
    let garde = null;
    try { garde = JSON.parse(localStorage.getItem(MEMOIRE)); } catch { /* illisible */ }
    const lu = q.has('groupe') ? q.get('groupe').split(',').map((x) => { const [c, spec] = x.split(':'); return { cle: long(c), spec }; }) : q.has('lieu') ? [] : garde?.groupe || [];
    const pris = new Set();
    groupe = lu.filter((g) => par.has(g.cle) && !pris.has(g.cle) && pris.add(g.cle)).map((g) => ({ cle: g.cle, spec: par.get(g.cle).specs.some((s) => s.id === g.spec) ? g.spec : Groupe.specDe(par.get(g.cle))?.id, auto: !!g.auto }));
    const combien = (l) => membres.filter((m) => Groupe.auNiveau(m, l)).length;
    lieu = LIEUX.find((l) => l.id === q.get('lieu')) || LIEUX.find((l) => l.id === garde?.lieu) || (RAID ? LIEUX[0] : LIEUX.reduce((a, b) => (combien(b) > combien(a) ? b : a)));
    if (groupe.length && !garde?.groupe?.length) garder();
  }

  // ---------- le groupe ----------
  function changer() { garder(); dessiner(); completer(); }
  function ajouter(cle, spec) {
    if (dans(cle)) return;
    groupe.push({ cle, spec: spec || Groupe.specDe(par.get(cle))?.id });
    ecartes.delete(cle);
    changer();
  }
  function retirer(cle) {
    groupe = groupe.filter((g) => g.cle !== cle);
    ecartes.add(cle);
    if (vise === cle) viser(null);
    changer();
  }
  function changerSpe(cle, spec) { const g = dans(cle); if (g) { g.spec = spec; g.auto = false; changer(); } }
  function proposer() {
    const plein = !analyse.places.libres.length, avant = groupe.map((g) => g.cle).sort().join();
    if (plein) { // un autre groupe : les proposés laissent la place, les choisis à la main restent
      for (const g of groupe) if (g.auto) vus.set(g.cle, (vus.get(g.cle) || 0) + 1);
      groupe = groupe.filter((g) => !g.auto);
    }
    const ajoutes = Groupe.proposer(membres, lieu, { choisis: duGroupe(), ecartes, vus });
    groupe.push(...ajoutes.map((x) => ({ ...x, auto: true })));
    viser(null); fermerChoix();
    changer();
    const libres = analyse.places.libres.length;
    if (plein && groupe.map((g) => g.cle).sort().join() === avant) dire('Personne d’autre n’a le niveau : le groupe reste le même.');
    else if (libres) dire(`${libres > 1 ? `${libres} places restent libres` : 'Une place reste libre'} : personne d’autre n’a le niveau.`);
  }
  // L'équipement et le butin utile des membres du groupe, demandés au serveur une fois par lieu et par spé
  let attente = 0;
  function completer() {
    clearTimeout(attente);
    attente = setTimeout(async () => {
      const ici = lieu, manquent = groupe.filter((g) => !details.has(cleDetail(g)) && par.get(g.cle).portrait);
      if (!manquent.length) return;
      try {
        const r = await api('GET', `/api/groupe/${ici.id}?membres=${manquent.map((g) => `${encodeURIComponent(g.cle)}:${g.spec}`).join(',')}`);
        erreur('');
        Object.assign(objets, r.objets);
        for (const g of manquent) details.set(`${ici.id}|${g.cle}|${g.spec}`, r.membres[g.cle] || { pieces: [], butin: [] });
        if (ici === lieu) { dessinerListes(); dessinerVolet(); }
      } catch (e) { erreur(e.message); }
    }, 120);
  }

  // ---------- messages ----------
  let parole = 0;
  function dire(texte) { const m = $('#mot'); m.textContent = texte; m.hidden = false; clearTimeout(parole); parole = setTimeout(() => { m.hidden = true; }, 4200); }
  function erreur(texte) { const e = $('#erreur'); e.textContent = texte || ''; e.hidden = !texte; }

  // ---------- la scène ----------
  const large = matchMedia('(min-width: 1180px)');
  const troupe = new Troupe($('#scene'), {
    surMembre: (cle) => viser(vise === cle ? null : cle),
    surPlace: (place) => ouvrirChoix({ place }),
    surSurvol: (cle) => { if (!vise) { $('#scene').classList.toggle('survol', !!cle); marquer(cle); } },
    // Ce que prennent, au-dessus et au-dessous d'un personnage seul, son nom et les boutons ; 32 px pour le cercle sous ses pieds
    marges: () => { const s = $('#scene').getBoundingClientRect(); return [$('#etat').getBoundingClientRect().bottom - s.top + 14, s.bottom - $('#actions').getBoundingClientRect().top + 32]; },
    libre: () => { const l = $('#scene').clientWidth; if (!large.matches) return [16, l - 16]; const c = $('#gauche').offsetWidth; return [c + 6, l - c - 6]; },
  });
  // Survoler un personnage éclaire ce qu'il apporte ; survoler une force éclaire ceux qui l'ont
  const marquer = (cle) => document.querySelectorAll('.liste [data-qui]').forEach((b) => b.classList.toggle('sien', !!cle && b.dataset.qui.split(' ').includes(cle)));
  function viser(cle) {
    vise = cle;
    $('#salle').classList.toggle('un-seul', !!cle);
    if (cle) fermerChoix();
    dessinerEntete(); dessinerListes();
    troupe.eclairer(null);
    troupe.viser(cle);
  }

  // ---------- dessins ----------
  const portrait = (m, taille = 40) => `<img class="portrait c-${m.classe}" src="${esc(m.portrait || `/simulateur/icones/${m.classe}.jpg`)}" alt="" width="${taille}" height="${taille}" loading="lazy">`;
  const jauge = (x, nom) => (x == null ? '' : `<span class="jauge ${x < Groupe.FAIBLE ? 'bas' : x < Groupe.BON ? 'moyen' : 'haut'}" style="--p:${Math.min(1, x).toFixed(3)}" title="${pct(x)} du ${nom}"></span>`);
  const lienObjet = (o, contenu, classe = '') => `<a class="q-${QUALITES[o.qualite] || 'commun'} ${classe}" ${Wowhead.lien(o)} data-nom="${esc(o.nom)}">${contenu}</a>`;

  function dessinerLieux() {
    $('#lieux').setAttribute('aria-label', RAID ? 'Raids' : 'Donjons');
    $('#lieux').classList.toggle('peu', LIEUX.length < 5);
    $('#lieux').innerHTML = LIEUX.map((l) => {
      const n = membres.filter((m) => Groupe.auNiveau(m, l)).length;
      return `<button type="button" data-lieu="${l.id}" style="--vue:url(/lieux/${l.image}-mini.webp)"${n ? '' : ' class="desert"'}><b>${esc(l.nom)}</b>${l.partie ? `<em>${esc(l.partie)}</em>` : ''}
        <small>${RAID ? `${l.taille} joueurs` : l.niveaux.join('–')} · ${n ? `${n} au niveau` : 'personne au niveau'}</small></button>`;
    }).join('');
  }
  const montrerLieu = () => {
    for (const b of $('#lieux').children) b.setAttribute('aria-pressed', b.dataset.lieu === lieu.id);
    const b = $('#lieux [aria-pressed=true]'), n = $('#lieux');
    n.scrollTo({ left: b.offsetLeft - n.offsetLeft - (n.clientWidth - b.offsetWidth) / 2, behavior: elan() });
    document.title = `${lieu.titre} · ${TITRE}`;
    troupe.peindre(lieu.image, lieu.ancre);
  };

  function dessinerEntete() {
    const p = analyse.places, m = vise && avec(dans(vise));
    if (m) {
      const s = Groupe.specDe(m);
      $('#nom').innerHTML = `<span class="c-${m.classe}">${esc(m.nom)}</span>`;
      $('#infos').textContent = [m.race, `${Groupe.NOMS_CLASSES[m.classe]} ${m.niveau}`, depuis(m)].filter(Boolean).join(' · ');
      $('#etat').className = ''; $('#etat').innerHTML = s?.pre == null ? 'Sa fiche n’est pas lisible.' : `<span>${jauge(s.pre, 'pré-BiS')} ${pct(s.pre)} du pré-BiS</span> <span>${jauge(s.bis, 'BiS')} ${pct(s.bis)} du BiS</span>`;
      $('#actions').innerHTML = `${choixSpe(m)}<button type="button" class="btn" data-action="retirer" data-cle="${esc(m.cle)}">Retirer du groupe</button><button type="button" class="btn principal" data-action="revenir">Revenir au groupe</button>`;
      return;
    }
    const grave = analyse.faiblesses.find((f) => f.gravite === 3), auto = groupe.some((g) => g.auto);
    $('#nom').textContent = lieu.titre;
    $('#infos').innerHTML = [RAID ? 'Niveau 60' : `Niveaux ${lieu.niveaux.join(' à ')}`, `${lieu.taille} joueurs`, esc(lieu.zone)].join(' · ') + (lieu.acces ? `<br>${esc(lieu.acces)}` : '');
    $('#etat').className = !groupe.length ? '' : grave ? 'manque' : p.libres.length ? '' : 'pret';
    $('#etat').textContent = !groupe.length ? 'Choisissez vos compagnons, ou laissez-vous proposer un groupe.'
      : `${p.total} sur ${p.taille} : ${p.manque || (p.libres.length ? `encore ${p.libres.length > 1 ? `${p.libres.length} places` : 'une place'}` : grave ? grave.titre.charAt(0).toLowerCase() + grave.titre.slice(1) : 'prêts à partir')}`;
    $('#actions').innerHTML = `${p.libres.length || auto ? `<button type="button" class="btn principal" data-action="proposer">${!groupe.length ? 'Proposer un groupe' : p.libres.length ? 'Compléter le groupe' : 'Un autre groupe'}</button>` : ''}
      ${groupe.length ? '<button type="button" class="btn" data-action="copier">Copier pour partager</button><button type="button" class="btn" data-action="vider">Vider</button>' : ''}`;
  }
  // Rôle et spé d'un membre du groupe
  const choixSpe = (m) => `<select data-spe="${esc(m.cle)}" aria-label="Rôle de ${esc(m.nom)}">${m.specs.map((s) => `<option value="${s.id}"${s.id === Groupe.specDe(m)?.id ? ' selected' : ''}>${PLACES[Groupe.placeDe({ ...m, spec: s.id })][0]} · ${esc(s.nom)} (${pl(s.points, 'pt', 'pts')})</option>`).join('')}</select>`;

  // Le remède d'une faiblesse : qui prendre, ou qui regarder
  function remede(f) {
    const outil = f.cle.replace(/^besoin-/, '');
    if (f.cle === 'tank' || f.cle === 'soins') return `data-place="${f.cle}"`;
    if (Groupe.OUTILS[outil] && !f.qui.length) return `data-outil="${outil}"`;
    return f.qui.length ? `data-viser="${esc(f.qui[0])}"` : '';
  }
  const ligne = (f, faible) => {
    const quoi = faible ? remede(f) : '';
    return `<li><button type="button" class="${faible ? `g${f.gravite}` : 'plus'}" data-qui="${esc(f.qui.join(' '))}" ${quoi}><img src="${icone(f.icone)}" alt="" width="42" height="42" loading="lazy">
      <span><b>${esc(f.titre)}</b><small>${esc(f.texte)}${/^data-(place|outil)/.test(quoi) ? ' <em>Qui prendre ?</em>' : ''}</small></span></button></li>`;
  };
  function dessinerListes() {
    if (vise) return dessinerPieces();
    const vide = !groupe.length, combien = large.matches ? Math.max(4, Math.floor(($('#scene').clientHeight - 92) / 82)) : 6;
    const colonne = (cote, titre, l, faible, sinon) => {
      const n = tout[cote] || l.length <= combien + 1 ? l.length : combien;
      $(`#${cote}`).innerHTML = `<h3>${titre}</h3>${l.length ? `<ul>${l.slice(0, n).map((f) => ligne(f, faible)).join('')}</ul>` : `<p class="rien">${sinon}</p>`}
        ${l.length > combien + 1 ? `<button type="button" class="suite" data-tout="${cote}">${tout[cote] ? 'En montrer moins' : `Et ${l.length - n} de plus`}</button>` : ''}`;
      $(`#${cote}`).classList.toggle('deroulee', tout[cote]);
    };
    colonne('gauche', 'Forces', analyse.forces, false, vide ? 'Elles apparaîtront ici : ce que le groupe sait faire, qui le fait, qui est bien équipé.' : 'Rien de marquant pour l’instant.');
    colonne('droite', vide ? 'À prévoir' : 'Faiblesses', analyse.faiblesses, true, vide ? `Ce ${MOT} ne demande rien de particulier : un tank, un soigneur, et du monde pour les dégâts.` : 'Aucune : le groupe est paré.');
  }

  // Les pièces d'un personnage, de part et d'autre de lui
  function dessinerPieces() {
    const g = dans(vise), d = detailDe(g), m = avec(g);
    const ici = d?.butin.length || 0, deja = new Set(); // un même anneau ne se propose pas à deux doigts
    const colonne = (cote, titre) => {
      const l = (d?.pieces || []).filter((x) => COTES[cote].includes(x.emplacement)).sort((a, b) => COTES[cote].indexOf(a.emplacement) - COTES[cote].indexOf(b.emplacement));
      $(`#${cote}`).classList.remove('deroulee');
      $(`#${cote}`).innerHTML = `<h3>${titre}</h3>${l.length ? `<ul class="pieces">${l.map((x) => piece(x, d, deja)).join('')}</ul>` : `<p class="rien">${d || !m.portrait ? 'Sa fiche n’est pas lisible.' : 'Lecture de son équipement…'}</p>`}`;
    };
    colonne('gauche', 'Équipement'); colonne('droite', d ? (ici ? `${pl(ici, 'objet utile', 'objets utiles')} ici` : 'Rien d’utile ici') : '');
  }
  const SLOTS = { leftFinger: 'finger', rightFinger: 'finger', leftTrinket: 'trinket', rightTrinket: 'trinket' };
  function piece(x, d, deja) {
    const o = x.porte, ici = d.butin.find((b) => !deja.has(b.id) && b.emplacement === (SLOTS[x.emplacement] || x.emplacement) && (!b.remplace.length || (o && b.remplace.includes(o.nom))));
    if (ici) deja.add(ici.id);
    const cible = !x.garde && (x.pre == null || x.pre < 0.8) ? x.objetPre || x.objetBis : null;
    const etat = !o ? 'Rien' : x.garde ? x.nom : !x.objetBis ? '<i class="bon">BiS</i>' : !x.objetPre ? '<i class="bon">pré-BiS</i>' : x.pre == null ? x.nom : `${pct(x.pre)} du pré-BiS`;
    const mieux = ici ? `<small class="ici">Ici : ${lienObjet(objets[ici.id], esc(objets[ici.id].nom))}, ${esc(ici.de.nom)}</small>` : cible ? `<small>Viser : ${lienObjet(objets[cible.id], esc(objets[cible.id].nom))}</small>` : '';
    return `<li class="${o ? `q-${QUALITES[o.qualite] || 'commun'}` : 'vide'}">${o ? lienObjet(o, `<img src="${esc(icone(o.icone))}" alt="" width="42" height="42" loading="lazy">`) : '<span class="trou"></span>'}
      <div><b>${o ? lienObjet(o, esc(o.nom)) : esc(x.nom)}</b><small>${o && !x.garde ? jauge(x.pre, 'pré-BiS') : ''}${etat}</small>${mieux}</div></li>`;
  }

  // ---------- qui prendre ----------
  function ouvrirChoix(c) { if (vise) viser(null); choix = c; dessinerChoix(); $('#choix').querySelector('button:not(.fermer)')?.focus({ preventScroll: true }); }
  function fermerChoix() { choix = null; $('#choix').hidden = true; $('#salle').classList.remove('choisit'); }
  function dessinerChoix() {
    const boite = $('#choix');
    if (!choix) return;
    const l = Groupe.classer(membres, lieu, { choisis: duGroupe(), ...choix }).map((x) => ({ ...x, m: { ...par.get(x.cle), spec: x.spec } }));
    const ok = l.filter((x) => Groupe.auNiveau(x.m, lieu)), hors = l.filter((x) => !Groupe.auNiveau(x.m, lieu)).sort((a, b) => Math.abs(a.m.niveau - lieu.niveaux[0]) - Math.abs(b.m.niveau - lieu.niveaux[0])).slice(0, 12);
    const deja = boite.hidden ? 0 : boite.querySelector('ul')?.scrollTop || 0;
    const rangee = ({ m, apporte }) => `<li><button type="button" class="c-${m.classe}" data-prendre="${esc(m.cle)}" data-spec="${m.spec}">${portrait(m)}<span><b>${esc(m.nom)}</b><small>${role(Groupe.placeDe(m))}${m.niveau} · ${esc(nomSpe(m))}${Groupe.specDe(m)?.pre == null ? '' : ` · ${pct(Groupe.specDe(m).pre)}`}</small>
      ${apporte.length ? `<small class="apporte">${apporte.slice(0, 3).map((o) => esc(Groupe.OUTILS[o].nom)).join(', ')}</small>` : ''}</span></button></li>`;
    boite.innerHTML = `<header><h3 id="choix-titre">${choix.place ? PLACES[choix.place][2] : esc(Groupe.OUTILS[choix.outil].nom)}</h3><button type="button" class="btn icone fermer" data-action="fermer" aria-label="Fermer">✕</button></header>
      ${l.length ? `<ul>${ok.map(rangee).join('')}${hors.length ? `<li class="separe">Hors du niveau (${lieu.niveaux[0] === lieu.niveaux[1] ? lieu.niveaux[0] : lieu.niveaux.join(' à ')})</li>${hors.map(rangee).join('')}` : ''}</ul>` : '<p class="rien">Personne d’autre dans la guilde.</p>'}`;
    boite.hidden = false;
    $('#salle').classList.add('choisit');
    if (deja) boite.querySelector('ul').scrollTop = deja;
  }
  function prendre(cle, spec) {
    const { place } = choix || {};
    ajouter(cle, spec);
    if (!choix) return;
    // La place suivante du même rôle, sinon c'est fini
    if (place ? analyse.places.libres.includes(place) : false) dessinerChoix(); else fermerChoix();
  }

  // ---------- volets ----------
  const VOLETS = [['membres', 'Personnages'], ['stuff', 'Équipement'], ['butin', 'Butin utile'], ...(RAID ? [['boss', 'Boss par boss']] : [])];
  function dessinerOnglets() {
    const n = { membres: membres.filter((m) => Groupe.auNiveau(m, lieu)).length, stuff: groupe.length };
    $('#onglets').innerHTML = VOLETS.map(([id, nom]) => `<button type="button" role="tab" id="onglet-${id}" aria-controls="volet" aria-selected="${id === volet}" tabindex="${id === volet ? 0 : -1}" data-volet="${id}">${nom}${n[id] ? ` <span>${n[id]}</span>` : ''}</button>`).join('');
    $('#volet').setAttribute('aria-labelledby', `onglet-${volet}`);
  }
  function dessinerVolet() { ({ membres: voletMembres, stuff: voletStuff, butin: voletButin, boss: voletBoss })[volet](); }
  const personne = (texte) => `<p class="rien">${texte}</p>`;

  function voletMembres() {
    const v = $('#volet');
    if (!v.querySelector('#filtres')) {
      const classes = [...new Set(membres.map((m) => m.classe))].filter(Boolean).sort();
      v.innerHTML = `<form id="filtres"><input type="search" name="nom" placeholder="Chercher un nom" aria-label="Chercher un nom">
        <select name="place" aria-label="Rôle"><option value="">Tous les rôles</option><option value="tank">Tanks</option><option value="soins">Soigneurs</option><option value="melee">Mêlée</option><option value="distance">Distance</option></select>
        <select name="classe" aria-label="Classe"><option value="">Toutes les classes</option>${classes.map((c) => `<option value="${c}">${Groupe.NOMS_CLASSES[c]}</option>`).join('')}</select>
        <label><input type="checkbox" name="niveau"> Au niveau du ${MOT}</label><span class="compte"></span></form><div class="cartes"></div>`;
      const f = v.querySelector('form');
      f.nom.value = filtre.nom; f.place.value = filtre.place; f.classe.value = filtre.classe; f.niveau.checked = filtre.niveau;
      f.addEventListener('input', () => { Object.assign(filtre, { nom: f.nom.value, place: f.place.value, classe: f.classe.value, niveau: f.niveau.checked }); voletMembres(); });
      f.addEventListener('submit', (e) => e.preventDefault());
    }
    const sans = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/ø/g, 'o');
    const vue = [];
    for (const m of membres) {
      const g = dans(m.cle);
      if (!g && ((filtre.niveau && !Groupe.auNiveau(m, lieu)) || (filtre.classe && m.classe !== filtre.classe) || (filtre.nom && !sans(m.nom).includes(sans(filtre.nom))))) continue;
      let spec = g?.spec || Groupe.specDe(m)?.id;
      if (!g && filtre.place) { // la spé de ce rôle qui a le plus de points, celle d'office d'abord
        const dedans = m.specs.filter((s) => { const x = { ...m, spec: s.id }, p = Groupe.placeDe(x); return p === filtre.place || (p === 'degats' && filtre.place === (Groupe.aDistance(x) ? 'distance' : 'melee')); });
        if (!dedans.length) continue;
        spec = (dedans.find((s) => s.id === spec) || dedans.reduce((a, b) => (b.points > a.points ? b : a))).id;
      }
      vue.push({ g, m: { ...m, spec } });
    }
    vue.sort((a, b) => !!b.g - !!a.g || b.m.niveau - a.m.niveau || a.m.nom.localeCompare(b.m.nom, 'fr'));
    v.querySelector('.compte').textContent = pl(vue.length, 'personnage', 'personnages');
    v.querySelector('.cartes').innerHTML = vue.map(({ g, m }) => `<button type="button" class="carte c-${m.classe}" aria-pressed="${!!g}" data-carte="${esc(m.cle)}" data-spec="${m.spec || ''}">${portrait(m, 48)}<span><b>${esc(m.nom)}</b>
      <small>${role(Groupe.placeDe(m))}${m.niveau} · ${esc(nomSpe(m))}</small><small>${Groupe.specDe(m)?.pre == null ? 'pas de fiche' : `${jauge(Groupe.specDe(m).pre, 'pré-BiS')}${pct(Groupe.specDe(m).pre)}`} · ${depuis(m)}</small></span></button>`).join('')
      || personne('Personne ne correspond à ces filtres.');
  }

  function voletStuff() {
    $('#volet').innerHTML = !groupe.length ? personne('Choisissez des personnages : leur équipement s’affichera ici, avec ce qu’il leur faut en priorité.') : `<ul class="stuff">${duGroupe().sort((a, b) => ordre(a) - ordre(b)).map((m) => {
      const d = detailDe(m), s = Groupe.specDe(m), faibles = (d?.pieces || []).filter((x) => !x.garde && x.pre != null && x.objetPre).sort((a, b) => a.pre - b.pre).slice(0, 4);
      return `<li class="c-${m.classe}">${portrait(m, 48)}<div class="qui"><b>${esc(m.nom)}</b><small>${m.niveau} · ${depuis(m)}</small></div>${choixSpe(m)}
        <div class="parts">${s?.pre == null ? 'Sa fiche n’est pas lisible.' : `<span>${jauge(s.pre, 'pré-BiS')}<b>${pct(s.pre)}</b> du pré-BiS</span><span>${jauge(s.bis, 'BiS')}<b>${pct(s.bis)}</b> du BiS</span>`}</div>
        <div class="faibles">${faibles.length ? `<small>À remplacer d’abord</small>${faibles.map((x) => (x.porte ? lienObjet(x.porte, `<img src="${esc(icone(x.porte.icone))}" alt="${esc(x.porte.nom)}" width="34" height="34" loading="lazy"><i>${pct(x.pre)}</i>`) : `<span title="${esc(x.nom)} : rien"><span class="trou"></span><i>${esc(x.nom)}</i></span>`)).join('')}` : ''}</div>
        <p${d?.butin?.length ? ' class="ici"' : ''}>${d?.butin?.length ? `${pl(d.butin.length, 'objet utile', 'objets utiles')} ici` : d ? 'Rien d’utile ici' : ''}</p>
        <div class="boutons"><button type="button" class="btn" data-viser="${esc(m.cle)}">Voir</button><button type="button" class="btn icone" data-action="retirer" data-cle="${esc(m.cle)}" aria-label="Retirer ${esc(m.nom)}">✕</button></div></li>`;
    }).join('')}</ul>`;
  }
  const ordre = (m) => ({ tank: 0, soins: 1, degats: 2 })[Groupe.placeDe(m)];

  // Le butin utile du lieu, par boss : chaque objet, et qui il améliore le plus
  function voletButin() {
    const boss = new Map();
    for (const m of duGroupe()) for (const b of detailDe(m)?.butin || []) {
      const cle = `${b.de.sorte}|${b.de.nom}`, x = boss.get(cle) || { de: b.de, objets: new Map(), poids: 0 }, o = x.objets.get(b.id) || { ...b, pour: [] };
      o.pour.push({ m, b }); x.objets.set(b.id, o); x.poids += Math.max(1, b.plus); boss.set(cle, x);
    }
    const rang = (x) => { const i = (lieu.boss || []).findIndex((b) => b.nom === x.de.nom); return { boss: 0, quete: 1000, zone: 2000 }[x.de.sorte] + (i < 0 ? 500 : i); };
    const l = [...boss.values()].sort((a, b) => rang(a) - rang(b) || b.poids - a.poids), attendu = groupe.some((g) => !detailDe(g) && par.get(g.cle).portrait);
    const gain = ({ b }) => (b.gain == null ? (b.plus ? 'rien à la place' : 'bijou') : b.gain > 2 ? 'bien mieux' : `+${Math.round(b.gain * 100)} %`);
    $('#volet').innerHTML = !groupe.length ? personne(`Choisissez des personnages : ce que ce ${MOT} peut leur apporter s’affichera ici, boss par boss.`) : !l.length ? personne(attendu ? 'Lecture des équipements…' : `Rien dans nos listes n’améliore leur équipement dans ce ${MOT}.`)
      : `<p class="legende">Ce qui vaut au moins 10 % de mieux que l’objet porté, d’après la spécialisation choisie${RAID ? '' : ', jusqu’à deux niveaux d’avance'}. Le premier nom est celui qui y gagne le plus.</p><div class="butin">${l.map((x) => `<section><h3>${x.de.sorte === 'quete' ? '<small>Quête</small> ' : ''}${x.de.quete ? `<a href="https://www.wowhead.com/forever/fr/quest=${x.de.quete}" target="_blank" rel="noopener">${esc(x.de.nom)}</a>` : esc(x.de.nom.charAt(0).toUpperCase() + x.de.nom.slice(1))}</h3>
        <ul>${[...x.objets.values()].sort((a, b) => Math.max(...b.pour.map((y) => y.b.plus)) - Math.max(...a.pour.map((y) => y.b.plus))).map((o) => { const ob = objets[o.id]; o.pour.sort((a, b) => b.b.plus - a.b.plus); return `<li>${lienObjet(ob, `<img src="${esc(icone(ob.icone))}" alt="" width="38" height="38" loading="lazy">`)}<div><b>${lienObjet(ob, esc(ob.nom))}</b><small>${esc(o.emplacementNom)}${!RAID && ob.niveauRequis ? `, niveau ${ob.niveauRequis}` : ''}${o.chance != null ? `, ${o.chance} %` : ''}</small>
          <span class="pour">${o.pour.map((y) => `<button type="button" class="c-${y.m.classe}" data-viser="${esc(y.m.cle)}" title="${esc(y.b.remplace.length ? `Remplace ${y.b.remplace.join(' et ')}` : y.b.emplacementNom)}">${esc(prenom(y.m))} <i>${gain(y)}${y.b.bis ? ' · BiS' : ''}</i></button>`).join('')}</span></div></li>`; }).join('')}</ul></section>`).join('')}</div>`;
  }

  function voletBoss() {
    const l = Groupe.bossParBoss(duGroupe(), lieu), de = ([a, b]) => (a === b ? a : `${a} à ${b}`);
    $('#volet').innerHTML = `<ol class="boss">${l.map((b) => `<li><h3>${esc(b.nom)}</h3><p>${esc(b.note)}</p><ul>
      <li class="${b.assezTanks ? 'oui' : 'non'}">${role('tank')}${de(b.tanks)} ${b.tanks[1] > 1 ? 'tanks' : 'tank'}</li><li class="${b.assezSoigneurs ? 'oui' : 'non'}">${role('soins')}${de(b.soigneurs)} ${b.soigneurs[1] > 1 ? 'soigneurs' : 'soigneur'}</li>
      ${b.besoins.map((x) => `<li class="${x.couvert ? 'oui' : 'non'}"${x.qui.length ? ` title="${esc(x.qui.map((y) => `${y.nom} : ${y.sort}`).join('\n'))}"` : ''}><img src="${icone(x.icone)}" alt="" width="20" height="20" loading="lazy">${x.couvert || x.outil === 'distance' ? esc(x.nom) : `<button type="button" data-outil="${x.outil}">${esc(x.nom)}</button>`}</li>`).join('')}</ul></li>`).join('')}</ol>`;
  }

  // Le groupe en bas de l'écran quand la scène n'y est plus
  let sceneVue = true;
  function dessinerBarre() {
    const b = $('#barre');
    b.hidden = sceneVue || !groupe.length;
    if (b.hidden) return;
    b.innerHTML = `<div>${duGroupe().sort((x, y) => ordre(x) - ordre(y)).map((m) => `<button type="button" class="r-${Groupe.placeDe(m)}" data-viser="${esc(m.cle)}" title="${esc(m.nom)}" aria-label="${esc(m.nom)}">${portrait(m, 34)}</button>`).join('')}</div><span>${esc($('#etat').textContent)}</span><button type="button" class="btn principal" data-action="remonter">Voir le groupe</button>`;
  }
  new IntersectionObserver(([e]) => { sceneVue = e.isIntersecting; if (analyse) dessinerBarre(); }, { threshold: 0.25 }).observe($('#scene'));

  function dessiner() {
    const l = duGroupe();
    analyse = Groupe.analyser(l, lieu);
    troupe.montrer({ taille: lieu.taille, libres: analyse.places.libres,
      membres: l.map((m) => ({ cle: m.cle, nom: m.nom, classe: m.classe, portrait: m.portrait, place: Groupe.placeDe(m), loin: Groupe.aDistance(m), titre: `${PLACES[Groupe.placeDe(m)][0]} · ${m.niveau}` })) });
    dessinerEntete(); dessinerListes(); dessinerOnglets(); dessinerVolet(); dessinerBarre();
  }
  function aller(id) {
    lieu = LIEUX.find((l) => l.id === id) || lieu;
    vise = null; tout = { gauche: false, droite: false }; ecartes.clear(); vus.clear();
    $('#salle').classList.remove('un-seul'); troupe.viser(null); fermerChoix();
    montrerLieu(); changer();
  }

  // À coller sur Discord : le lieu, chacun à son rôle, et l'adresse qui rouvre ce groupe
  async function copier() {
    const l = duGroupe(), de = (place) => l.filter((m) => Groupe.placeDe(m) === place).map((m) => `${m.nom} (${Groupe.NOMS_CLASSES[m.classe]} ${m.niveau})`).join(', ');
    const texte = [`${lieu.titre}, ${l.length} sur ${lieu.taille}`, ...['tank', 'soins', 'degats'].filter(de).map((p) => `${PLACES[p][1]} : ${de(p)}`), location.origin + adresse()].join('\n');
    try { await navigator.clipboard.writeText(texte); dire('Groupe copié, avec le lien pour le rouvrir.'); } catch { prompt('À copier :', texte.replace(/\n/g, ' · ')); }
  }

  // ---------- gestes ----------
  const ACTIONS = {
    proposer, copier, revenir: () => viser(null), fermer: fermerChoix, retirer: (b) => retirer(b.dataset.cle),
    vider: () => { groupe = []; ecartes.clear(); vus.clear(); viser(null); fermerChoix(); changer(); },
    remonter: () => $('#salle').scrollIntoView({ behavior: elan(), block: 'start' }),
  };
  const voir = (cle) => { if (!dans(cle)) return; viser(cle); if (!sceneVue) $('#salle').scrollIntoView({ block: 'start' }); };
  document.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if (d.action) ACTIONS[d.action](b);
    else if (d.lieu) aller(d.lieu);
    else if (d.prendre) prendre(d.prendre, d.spec);
    else if (d.carte) { if (dans(d.carte)) retirer(d.carte); else ajouter(d.carte, d.spec); }
    else if (d.volet) { volet = d.volet; $('#volet').innerHTML = ''; dessinerOnglets(); dessinerVolet(); }
    else if (d.tout) { tout[d.tout] = !tout[d.tout]; dessinerListes(); }
    else if (b.closest('#figures')) return;
    else if (d.place || d.outil) { if (!sceneVue) $('#salle').scrollIntoView({ block: 'start' }); ouvrirChoix(d.place ? { place: d.place } : { outil: d.outil }); }
    else if (d.viser) voir(d.viser);
    else if (d.qui) { // au doigt, toucher une force éclaire ceux qui l'ont, la retoucher les éteint
      const allume = !b.classList.contains('fixe');
      for (const x of $('#salle').querySelectorAll('.fixe')) x.classList.remove('fixe');
      b.classList.toggle('fixe', allume); troupe.eclairer(allume ? d.qui.split(' ') : null);
    }
  });
  document.addEventListener('change', (e) => { if (e.target.dataset.spe) changerSpe(e.target.dataset.spe, e.target.value); });
  for (const [quand, fin] of [['pointerover', false], ['focusin', false], ['pointerout', true], ['focusout', true]]) {
    $('#salle').addEventListener(quand, (e) => {
      const b = e.pointerType !== 'touch' && e.target.closest?.('.liste [data-qui]');
      if (b && !vise) troupe.eclairer(fin || !b.dataset.qui ? null : b.dataset.qui.split(' '));
    });
  }
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && (choix || vise)) { if (choix) fermerChoix(); else viser(null); return; }
    if (e.target.matches('input, select')) return;
    const sens = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!sens) return;
    const onglet = e.target.closest('[role=tab]');
    if (onglet) { const l = [...onglet.parentElement.children], i = (l.indexOf(onglet) + sens + l.length) % l.length; const id = l[i].dataset.volet; l[i].click(); $(`#onglet-${id}`).focus(); }
    else if (vise) { const i = groupe.findIndex((g) => g.cle === vise); viser(groupe[(i + sens + groupe.length) % groupe.length].cle); }
  });
  large.addEventListener('change', () => { if (analyse) dessinerListes(); });

  // ---------- départ ----------
  (async () => {
    $('#page').textContent = `${TITRE.split(' · ')[0]} avec ${window.APart?.titre || ''}`;
    try {
      ({ membres } = await api('GET', '/api/groupe'));
      membres = membres.filter((m) => m.classe && m.niveau);
      for (const m of membres) { if (RAID) for (const s of m.specs) if (s.raid) [s.pre, s.bis] = s.raid; par.set(m.cle, m); }
      reprendre();
      dessinerLieux(); montrerLieu(); dessiner(); completer();
    } catch (e) { erreur(`Les personnages n’ont pas pu être lus (${e.message}).`); }
  })();
})();
