/*
 * Dressing : cinq spécialisations, sept tenues chacune, portées dans la scène 3D (scene.js) ou exposées dans ses alcôves.
 * Les pièces viennent des listes du site (data/bis/druide.json, Equipement.choixBis), de ensembles.js (JcJ bleu et
 * épique) et de /api/combattants (ce que porte Ohm Let). Sans WebGL2, il reste la liste des pièces.
 * Adresse : #dressing/<spécialisation>/<tenue>
 */
(function () {
  'use strict';
  const E = window.Equipement, { familles, prix } = window.ENSEMBLES, $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])).replace(/ (?=[:;!?%»])/g, '\u00a0').replace(/« /g, '«\u00a0');
  const nb = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 }), QUALITE = { UNCOMMON: 'q-inhabituel', RARE: 'q-rare', EPIC: 'q-epique', LEGENDARY: 'q-legendaire' };
  const BLIZZARD = 'https://render.worldofwarcraft.com/forever-eu/icons/56/', WOWHEAD = 'https://wow.zamimg.com/images/wow/icons/large/';
  // Icône : un numéro (fiche de l'armurerie) chez Blizzard, un nom chez Wowhead (Blizzard n'a pas les nouveaux)
  const nomIcone = (o) => String(o.icone || '').split('/').pop().replace('.jpg', ''), urlIcone = (nom) => (/^\d+$/.test(nom) ? BLIZZARD : WOWHEAD) + nom + '.jpg';

  const SPECS = [
    { id: 'restauration', nom: 'Restauration', role: 'Soigner', accent: '#4fd6a0', famille: 'reve', icone: 136041, vues: ['SOINS', 'INTELLECT', 'SPIRIT', 'MANA_REGENERATION', 'STAMINA', 'DEGATS', 'CRIT', 'armure'] },
    { id: 'hybride-jcj', nom: 'Hybride JcJ', role: 'Soigner et se battre', accent: '#f07a58', famille: 'reve', icone: 136116, vues: ['STAMINA', 'SOINS', 'DEGATS', 'INTELLECT', 'SPIRIT', 'CRIT', 'MANA_REGENERATION', 'armure'] },
    { id: 'equilibre', nom: 'Équilibre', role: 'Frapper de loin', accent: '#9a97ff', famille: 'lunaire', icone: 136096, vues: ['DEGATS', 'CRIT', 'TOUCHER', 'INTELLECT', 'STAMINA', 'SPIRIT', 'MANA_REGENERATION', 'armure'] },
    { id: 'farouche', nom: 'Félin', role: 'Frapper en mêlée', accent: '#f0a63c', famille: 'bete', icone: 132115, vues: ['STRENGTH', 'AGILITY', 'ATTACK_POWER', 'CRIT', 'TOUCHER', 'STAMINA', 'ESQUIVE', 'armure'] },
    { id: 'farouche-tank', nom: 'Ours', role: 'Encaisser', accent: '#d19a63', famille: 'bete', icone: 132276, vues: ['STAMINA', 'armure', 'AGILITY', 'ESQUIVE', 'DEFENSE_SKILL_RATING', 'STRENGTH', 'ATTACK_POWER', 'TOUCHER'] },
  ];
  const STATS = {
    STAMINA: 'Endurance', INTELLECT: 'Intelligence', SPIRIT: 'Esprit', STRENGTH: 'Force', AGILITY: 'Agilité', ATTACK_POWER: 'Puissance d’attaque', SOINS: 'Soins', DEGATS: 'Dégâts des sorts',
    MANA_REGENERATION: 'Mana / 5 s', DEFENSE_SKILL_RATING: 'Défense', CRIT: 'Critique', TOUCHER: 'Toucher', ESQUIVE: 'Esquive', armure: 'Armure', FIRE_RESISTANCE: 'Résistance au feu',
    HUMANOID_ATTACK_POWER: 'Puissance d’attaque contre les humanoïdes', HEALTH_REGEN: 'Vie / 5 s', NATURE_SPELL_DAMAGE: 'Dégâts de nature', ARCANE_SPELL_DAMAGE: 'Dégâts des arcanes', SPELL_PENETRATION: 'Pénétration des sorts',
    BONUS_STAT_SPELL_DAMAGE_VS_HUMANOID: 'Dégâts des sorts contre les humanoïdes', DRAGONKIN_ATTACK_POWER: 'Puissance d’attaque contre les draconiens', DRAGONKIN_SPELL_DAMAGE: 'Dégâts des sorts contre les draconiens',
  };
  const POURCENT = ['CRIT', 'TOUCHER', 'ESQUIVE'];
  const EMP = { head: 'Tête', neck: 'Cou', shoulder: 'Épaules', back: 'Dos', chest: 'Torse', wrist: 'Poignets', hand: 'Mains', waist: 'Taille', leg: 'Jambes', foot: 'Pieds', leftFinger: 'Anneau', rightFinger: 'Anneau', leftTrinket: 'Bijou', rightTrinket: 'Bijou', weapon: 'Arme', offHand: 'Main gauche', ranged: 'Idole' };
  const CHAMPS = { Alterac: 'd’Alterac', Arathi: 'd’Arathi', Goulet: 'du Goulet', Sombrelances: 'de Sombrelances' };
  const GUIDES = 'https://www.warcrafttavern.com/forever/guides/';
  const FAROUCHE = { nom: 'Farouche', points: [9, 37, 5], ou: 'Donjon et raid', pour: 'La même répartition frappe en félin et encaisse en ours : une seule spécialisation pour les deux tenues.', lien: `${GUIDES}feral-druid/` };
  const TALENTS = {
    restauration: [
      { nom: 'Restauration', points: [13, 0, 38], ou: 'Donjon et raid', pour: 'Le build de soin des donjons et des raids au niveau 60.', lien: `${GUIDES}restoration-druid/` },
      { nom: 'NG/RG', points: [21, 0, 30], ou: 'JcJ', pour: 'Champ de bataille en groupe, derrière des alliés qui protègent.', plus: 'Les soins les plus forts, deux soins instantanés de secours, Grâce de la nature.', moins: 'Rien en farouche : exposé aux interruptions et aux voleurs.', code: '4532220110001--055300310311305-12' },
      { nom: 'Healing Tri-Spec', points: [11, 11, 29], ou: 'JcJ', pour: 'Porter le drapeau, soigner seul en petit groupe.', plus: 'Difficile à tuer : Fureur, Charge farouche, Impact brutal.', moins: 'Dégâts très faibles, peu de critique des sorts.', code: '05102201-052021001-055300310311304-12' },
    ],
    'hybride-jcj': [
      { nom: 'Balanced Tri-Spec', points: [18, 11, 22], ou: 'JcJ', pour: 'Duel et petits combats où il faut tout faire.', plus: 'Le plus polyvalent : 86 % de duels gagnés au simulateur du site.', moins: 'Ni Grâce de la nature ni Éclipse, soins en dessous des deux builds de soigneur.', code: '05322201102-052021001-055330010311-12' },
      { nom: 'Catweaving Resto', points: [11, 23, 17], ou: 'JcJ', pour: 'Partir seul à la chasse aux soigneurs.', plus: 'Un vrai félin, qui sort de forme pour se soigner et y revient avec de l’énergie.', moins: 'Pas de Rapidité de la nature : aucun gros soin instantané.', code: '05012201-0520210212111212-05433001001-12' },
    ],
    equilibre: [
      { nom: 'Équilibre', points: [41, 0, 10], ou: 'Donjon et raid', pour: 'Le sélénien complet, pour les donjons et les raids au niveau 60.', lien: `${GUIDES}balance-druid/` },
      { nom: 'Restokin', points: [30, 0, 21], ou: 'JcJ', pour: 'Champ de bataille, derrière la ligne de front.', plus: 'Les meilleurs dégâts à distance des builds hybrides, avec des soins de secours.', moins: 'Sans Forme de sélénien : fragile au corps à corps.', code: '55322201132013--055300210311-12' },
      { nom: 'Eclipse Tri-Spec', points: [24, 11, 16], ou: 'JcJ', pour: 'Duel contre un lanceur, combats en petit nombre.', plus: 'Presque autant de dégâts, et de quoi répondre à la mêlée.', moins: 'Soins d’appoint seulement.', code: '52322201102013-052021001-05333001001-12' },
    ],
    farouche: [FAROUCHE,
      { nom: 'Feral Tri-Spec', points: [7, 23, 21], ou: 'JcJ', pour: 'Duel, ou attaquer par le flanc en champ de bataille.', plus: 'Le même félin que le Catweaving, avec un gros soin instantané.', moins: 'Sorts faibles, peu de pression à distance.', code: '050002-0520210212111212-055330010211-12' }],
    'farouche-tank': [FAROUCHE],
  };

  // ─── Tenues ───
  let listes = null, perso = null, erreurs = [];
  const memo = {}, parQuete = new Map(); // quêtes du parcours, pour relier une pièce à l'arrêt qui la donne
  for (const b of window.PARCOURS.boucles) for (const a of b.arrets) for (const q of a.quetes) if (!parQuete.has(q.id)) parQuete.set(q.id, { boucle: b, arret: a, quete: q });
  const choix = (spec, objectif, col) => {
    if (!listes) return []; const c = E.choixBis({ classe: 'druide', spec, niveau: 60, faction: 'alliance', objectif }, listes);
    return (c?.lignes || []).filter((l) => l[col]).map((l) => ({ emp: l.emplacement, ...l[col] }));
  };
  const EPIQUES = new Map(); for (const f of Object.values(familles)) for (const [emp, o] of Object.entries(f.epique.pieces)) EPIQUES.set(o.id, emp);
  const cout = (p) => `${nb.format(p.honneur)} points d’honneur et ${p.marques} marques ${CHAMPS[p.champ]}`;
  function source(c) {
    if (c.bleue) return `${cout(prix[c.emp])}, chez l’intendant JcJ`;
    if (EPIQUES.has(c.objet.id)) return `La pièce bleue et son sceau, grade JcJ ${prix[EPIQUES.get(c.objet.id)].grade}`;
    return E.sourceFr(E.sourceHtml(c.source, c.quete ?? c.lienQuete));
  }
  const portees = () => (perso?.equipement || []).filter((o) => EMP[o.emplacement]).map((o) => ({ emp: o.emplacement, objet: { ...o, pct: o.pct || listes?.objets[o.id]?.pct }, portee: true }));
  function tenues(spec) {
    if (memo[spec.id]) return memo[spec.id];
    const f = familles[spec.famille], moi = portees(), bleu = Object.entries(f.bleu.pieces).map(([emp, objet]) => ({ emp, objet, bleue: true })), jcj = choix(spec.id, 'jcj', 'bis');
    const epique = Object.entries(f.epique.pieces).map(([emp, objet]) => ({ emp, objet })), completer = (l, autres) => [...l, ...autres.filter((c) => !l.some((x) => x.emp === c.emp))];
    const l = [
      { id: 'moi', nom: 'Ma tenue', niveau: perso?.niveau, texte: 'Ce que tu portes en ce moment, lu sur l’armurerie.', pieces: moi },
      { id: 'bleu', nom: 'JcJ bleue', niveau: 55, texte: `Les huit pièces ${f.nom}, à prendre tout de suite. Le reste est ce que tu portes déjà.`, pieces: completer(bleu, moi), famille: f, version: 'bleu' },
      { id: 'epique', nom: 'JcJ épique', niveau: 60, texte: `Le même ensemble ${f.nom} en épique : chaque pièce bleue, plus un sceau réservé à un grade. Le reste vient du BiS JcJ.`, pieces: completer(epique, jcj), famille: f, version: 'epique' },
      { id: 'jcj', nom: 'BiS JcJ', niveau: 60, texte: 'Le meilleur pour les champs de bataille, butin des raids compris.', pieces: jcj, onglet: 'jcj' },
      { id: 'avant', nom: 'Avant les raids', niveau: 60, texte: 'Le meilleur sans mettre un pied en raid : donjons, métiers, quêtes et réputations.', pieces: choix(spec.id, 'raid', 'pre'), onglet: 'raid' },
      { id: 'raid', nom: 'BiS raid', niveau: 60, texte: 'Le meilleur de Hyjal Summit et de Barrow Deeps.', pieces: choix(spec.id, 'raid', 'bis'), onglet: 'raid' },
      { id: 'onyxia', nom: 'Onyxia', niveau: 60, texte: 'De quoi entrer chez Onyxia sans butin de raid, avec de la résistance au feu.', pieces: choix(spec.id, 'onyxia', 'pre'), onglet: 'onyxia' },
    ].filter((t) => t.pieces.length);
    const ordre = Object.keys(EMP); for (const t of l) t.pieces.sort((a, b) => ordre.indexOf(a.emp) - ordre.indexOf(b.emp));
    return listes && perso ? (memo[spec.id] = l) : l;
  }
  // Statistiques d'un objet, puis d'une tenue avec ses bonus d'ensemble
  function ajouter(t, stats, pct, armure) {
    const plus = (k, v) => { if (v) t[k] = (t[k] || 0) + v; }; plus('armure', armure);
    for (const [k, v] of Object.entries(stats || {})) { if (k === 'SPELL_POWER') { plus('SOINS', v); plus('DEGATS', v); } else plus({ SPELL_HEALING_DONE: 'SOINS', SPELL_DAMAGE_DONE: 'DEGATS', EXTRA_ARMOR: 'armure' }[k] || k, v); }
    for (const [k, v] of Object.entries(pct || {})) plus({ crit: 'CRIT', critSort: 'CRIT', toucher: 'TOUCHER', touchSort: 'TOUCHER', esquive: 'ESQUIVE' }[k] || k, v);
    return t;
  }
  const statsDe = (o) => ajouter({}, o.stats, o.pct, o.armure);
  function bonusActifs(pieces) {
    const l = [], ids = new Set(pieces.map((c) => c.objet.id));
    for (const f of Object.values(familles)) for (const v of ['bleu', 'epique']) { const n = Object.entries(f[v].pieces).filter(([e, o]) => e !== 'wrist' && e !== 'waist' && ids.has(o.id)).length; for (const [k, texte, stats] of f[v].bonus) if (n >= k) l.push({ n: k, texte, stats }); }
    const vus = new Set(); for (const { objet: o } of pieces) if (o.ensemble && !vus.has(o.ensemble.id)) { vus.add(o.ensemble.id); for (const e of o.ensemble.effets || []) if (e.actif) l.push({ n: e.n, texte: e.texte, stats: e.stats }); }
    return l;
  }
  const total = (pieces) => { const t = {}; for (const { objet: o } of pieces) ajouter(t, o.stats, o.pct, o.armure); for (const b of bonusActifs(pieces)) ajouter(t, b.stats); return t; };
  const valeur = (k, v) => nb.format(v) + (POURCENT.includes(k) ? ' %' : ''), ecart = (k, v) => `<span class="${v > 0 ? 'gain' : 'perte'}">${v > 0 ? '+' : '−'}${valeur(k, Math.abs(v))}</span>`;

  // ─── Affichage ───
  let aidee = false, spec = SPECS[0], tenue = null, liste = [], ouverte = null, scene = null, jeton = 0;
  function fiche() {
    const moi = total(portees()), t = total(tenue.pieces), cles = [...spec.vues, ...(tenue.id === 'onyxia' ? ['FIRE_RESISTANCE'] : [])];
    const bilan = cles.map((k) => { const d = Math.round(((t[k] || 0) - (moi[k] || 0)) * 10) / 10; return `<div><dt>${STATS[k]}</dt><dd>${valeur(k, Math.round((t[k] || 0) * 10) / 10)}${tenue.id !== 'moi' && perso && d ? ecart(k, d) : ''}</dd></div>`; }).join('');
    const f = tenue.famille, bonus = f ? f[tenue.version].bonus : []; let achat = '';
    if (tenue.version === 'bleu') { const m = {}; let h = 0; for (const p of Object.values(prix)) { h += p.honneur; m[p.champ] = (m[p.champ] || 0) + p.marques; } achat = `<p class="achat"><b>${nb.format(h)} points d’honneur</b> pour les huit, plus des marques : ${Object.entries(m).map(([c, n]) => `${n} ${CHAMPS[c]}`).join(', ')}.</p>`; }
    const tot = tenue.pieces.filter((c) => c.objet.niveauRequis && c.objet.niveauRequis < 55 && !c.portee).length;
    $('fiche').innerHTML = `<header><h3>${esc(tenue.nom)}${tenue.niveau ? ` <span>niveau ${tenue.niveau}</span>` : ''}</h3><p>${tenue.texte}</p>${achat}</header>
      <dl class="bilan" aria-label="Total de la tenue${tenue.id === 'moi' ? '' : ', et écart avec la tienne'}">${bilan}</dl>
      ${tenue.id !== 'moi' && perso ? '<p class="legende">En couleur, l’écart avec ta tenue actuelle.</p>' : ''}
      ${bonus.length ? `<ul class="bonus">${bonus.map(([n, x]) => `<li><b>${n} pièces</b> ${esc(x)}</li>`).join('')}</ul>` : ''}
      <ol class="pieces">${tenue.pieces.map((c) => { const o = c.objet, moiAussi = tenue.id !== 'moi' && portees().some((x) => x.objet.id === o.id);
        return `<li data-e="${c.emp}"><button type="button" aria-expanded="false"><img src="${esc(urlIcone(nomIcone(o)))}" alt="" width="34" height="34" loading="lazy"><span class="noms"><b class="${QUALITE[o.qualite] || ''}">${esc(o.nom)}</b><small>${EMP[c.emp]}${c.portee ? '' : ` · ${source(c).replace(/<[^>]+>/g, '')}`}</small></span>${moiAussi ? '<span class="porte">déjà portée</span>' : ''}</button><div class="detail" hidden></div></li>`; }).join('')}</ol>
      <footer>${tot ? `<p class="legende">${tot > 1 ? `${tot} pièces se portent` : 'Une pièce se porte'} avant le niveau 55 et reste${tot > 1 ? 'nt' : ''} la meilleure au 60.</p>` : ''}${tenue.onglet ? `<a class="btn" href="/simulateur/bis.html?classe=druide&amp;spec=${spec.id}&amp;niveau=60&amp;faction=alliance&amp;onglet=${tenue.onglet}">Comparer sur la page BiS</a>` : ''}</footer>`;
    ouverte = null;
  }
  function detail(c) {
    const o = c.objet, s = statsDe(o), avant = tenue.id === 'moi' ? null : portees().find((x) => x.emp === c.emp), a = avant && avant.objet.id !== o.id ? statsDe(avant.objet) : null, noms = Object.keys(STATS);
    const lignes = Object.entries(s).filter(([k]) => STATS[k]).sort((x, y) => noms.indexOf(x[0]) - noms.indexOf(y[0])), dif = a ? noms.map((k) => [k, Math.round(((s[k] || 0) - (a[k] || 0)) * 10) / 10]).filter(([, d]) => d) : [];
    const q = parQuete.get(c.quete ?? c.lienQuete), ep = c.bleue && familles[spec.famille].epique.pieces[c.emp];
    return `<p class="stats">${lignes.map(([k, v]) => `<span>${valeur(k, v)} ${STATS[k]}</span>`).join('') || 'Pas de statistiques : cette pièce vaut par son effet.'}</p>${o.arme ? `<p>${nb.format(o.arme.dps)} dégâts par seconde (sans effet en forme de félin ou d’ours)</p>` : ''}${o.effet ? `<p>${esc(o.effet)}</p>` : ''}
      ${dif.length ? `<p class="dif">À la place de ${esc(avant.objet.nom)} : ${dif.map(([k, d]) => `${ecart(k, d)} ${STATS[k]}`).join(', ')}</p>` : ''}
      ${c.portee ? '' : `<p class="ou">${source(c)}</p>`}${q ? `<p class="ou">C’est dans ton parcours : <a href="#parcours/${q.boucle.id}/${q.quete.id}">${esc(q.quete.nom)}</a>, ${esc(q.boucle.titre)}.</p>` : ''}
      ${ep ? `<p>Au niveau 60, sa version épique demande le grade ${prix[c.emp].grade} : ${esc(ep.nom)}.</p>` : ''}
      <p class="liens">${o.niveauRequis ? `Niveau ${o.niveauRequis} requis · ` : ''}<a href="https://www.wowhead.com/forever/fr/item=${o.id}" target="_blank" rel="noopener">Voir sur Wowhead</a></p>`;
  }
  // Une pièce choisie : sa ligne s'ouvre, la caméra s'approche. emp = null : vue d'ensemble
  function ouvrir(emp, depuisScene) {
    const autre = emp && emp !== ouverte ? emp : null;
    for (const li of $('fiche').querySelectorAll('.pieces > li')) { const oui = li.dataset.e === autre, d = li.lastElementChild; li.classList.toggle('ouverte', oui); li.firstElementChild.setAttribute('aria-expanded', oui); d.hidden = !oui; if (oui) { d.innerHTML = detail(tenue.pieces.find((c) => c.emp === emp)); if (depuisScene) li.scrollIntoView({ block: 'nearest', behavior: scene?.reduit ? 'auto' : 'smooth' }); } }
    ouverte = autre; if (autre) aidee = $('aide').hidden = true; if (scene) { scene.viser(autre); if (!autre) scene.ensemble(); }
  }
  const points = (p) => { const n = ['Équilibre', 'Farouche', 'Restauration'], s = p[0] + p[1] + p[2]; return `<div class="points" role="img" aria-label="${p.map((v, i) => `${v} en ${n[i]}`).join(', ')}">${p.map((v, i) => (v ? `<i class="b${i}" style="flex-grow:${v / s}">${v}</i>` : '')).join('')}</div>`; };
  function talents() {
    const p = perso?.specs?.length === 3 && ['equilibre', 'farouche', 'restauration'].map((k) => perso.specs.find((s) => s.id === k)?.points || 0), soin = spec.id === 'restauration' || spec.id === 'hybride-jcj';
    const mien = p && soin ? `<article class="mien"><h4>Le tien<span>niveau ${perso.niveau}</span></h4>${points(p)}<p>${p.join('/')}${p.join() === '3,11,32' ? '. Cinq points à venir : Genèse 5/5, Allonge de la nature 2/2, puis un en Restauration. Tu arrives à 7/11/33 au niveau 60, sans payer de respécialisation.' : ', lu sur l’armurerie.'}</p></article>` : '';
    $('talents').innerHTML = `<h3>Talents ${spec.id === 'farouche-tank' ? 'de l’ours' : spec.id === 'farouche' ? 'du félin' : spec.nom === 'Hybride JcJ' ? 'hybrides' : `en ${spec.nom}`}</h3><div class="builds">${mien}${TALENTS[spec.id].map((b) => `<article><h4>${esc(b.nom)}<span>${b.ou}</span></h4>${points(b.points)}<p>${b.pour}</p>${b.plus ? `<p class="pour">${b.plus}</p>` : ''}${b.moins ? `<p class="contre">${b.moins}</p>` : ''}${b.code ? `<button type="button" class="btn code" data-code="${b.code}">Copier le code</button>` : `<a class="btn" href="${b.lien}" target="_blank" rel="noopener">Le guide, en anglais</a>`}</article>`).join('')}</div>
      <p class="legende">Les codes se collent dans le <a href="https://www.icy-veins.com/wow-forever/druid-talent-calculator" target="_blank" rel="noopener">calculateur de talents d’Icy Veins</a>. WoW Forever garde deux spécialisations à la fois : une de soin, une pour te battre.</p>`;
  }
  const centrer = (c, b) => { if (b) c.scrollLeft = b.offsetLeft - (c.clientWidth - b.offsetWidth) / 2; };
  function cintres() {
    const c = $('cintres'), cles = `${spec.id} ${liste.map((t) => t.id).join(' ')}`;
    if (c.dataset.cles !== cles) { c.dataset.cles = cles; c.innerHTML = liste.map((t) => `<button type="button" data-t="${t.id}">${esc(t.nom)}${t.niveau ? `<small>niv. ${t.niveau}</small>` : ''}</button>`).join(''); }
    for (const b of c.children) b.setAttribute('aria-pressed', b.dataset.t === tenue.id); centrer(c, c.querySelector('[aria-pressed=true]'));
  }
  const montrerSpecs = () => { for (const b of $('specs').children) { const oui = b.dataset.s === spec.id; b.setAttribute('aria-selected', oui); b.tabIndex = oui ? 0 : -1; if (oui) centrer($('specs'), b); } };

  // ─── Couleurs d'une icône : k-moyennes pondérées par la saturation, bords et fond noir exclus ───
  const COULEURS = {}, DEFAUT = [[0.36, 0.27, 0.18], [0.56, 0.44, 0.27], [0.2, 0.15, 0.11], [0.74, 0.62, 0.38]];
  function palette(px, n) {
    const L = [], C0 = [0.18, 0.42, 0.66, 0.9]; for (let y = 5; y < n - 5; y++) for (let x = 5; x < n - 5; x++) { const i = (y * n + x) * 4, c = [px[i] / 255, px[i + 1] / 255, px[i + 2] / 255], M = Math.max(...c), m = Math.min(...c); if (M >= 0.13) L.push([...c, (0.35 + (M - m) * 1.6 + M * 0.4) * (1.15 - Math.hypot(x / n - 0.5, y / n - 0.5))]); }
    if (L.length < 40) return DEFAUT; const lum = (c) => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11; L.sort((a, b) => lum(a) - lum(b)); let C = C0.map((q) => L[Math.floor(q * (L.length - 1))].slice(0, 3)), poids = [];
    for (let k = 0; k < 14; k++) { const S = C.map(() => [0, 0, 0, 0]); for (const p of L) { let bi = 0, bd = 9; C.forEach((c, i) => { const e = (c[0] - p[0]) ** 2 * 0.6 + (c[1] - p[1]) ** 2 + (c[2] - p[2]) ** 2 * 0.5; if (e < bd) { bd = e; bi = i; } }); const s = S[bi]; for (let j = 0; j < 3; j++) s[j] += p[j] * p[3]; s[3] += p[3]; } C = C.map((c, i) => (S[i][3] ? S[i].slice(0, 3).map((v) => v / S[i][3]) : c)); poids = S.map((s) => s[3]); }
    return C.map((c, i) => ({ c, v: poids[i] * (0.4 + Math.max(...c) - Math.min(...c)) })).filter((x) => x.v > 0).sort((a, b) => b.v - a.v).map((x) => x.c);
  }
  const couleurs = (nom) => (COULEURS[nom] ||= new Promise((oui) => {
    const i = new Image(); i.crossOrigin = 'anonymous'; i.onerror = () => oui(DEFAUT); i.src = urlIcone(nom);
    i.onload = () => { try { const c = document.createElement('canvas'); c.width = c.height = 56; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(i, 0, 0, 56, 56); oui(palette(g.getImageData(0, 0, 56, 56).data, 56)); } catch { oui(DEFAUT); } };
  }));
  const en3d = async (t) => ({ cle: `${spec.id}/${t.id}`, pieces: await Promise.all(t.pieces.filter((c) => window.Atelier.EMPLACEMENTS.includes(c.emp)).map(async (c) => { const o = c.objet, icone = nomIcone(o); return { emplacement: c.emp, forme: window.Atelier.formeDe({ emplacement: c.emp, nom: o.nom, icone, sousType: o.sousType, deuxMains: /TWO/.test(o.type || '') }), couleurs: await couleurs(icone) }; })) });

  // ─── Choix d'une spécialisation ou d'une tenue ───
  const adresse = () => history.replaceState(null, '', `#dressing/${spec.id}/${tenue.id}`);
  async function habiller() {
    if (!scene) return; const j = ++jeton, rang = liste.indexOf(tenue), a = spec.accent; scene.accent([1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16) / 255)); scene.choisir(rang);
    const lent = setTimeout(() => { if (j === jeton) $('attente').hidden = false; }, 350), t = await en3d(tenue);
    try { if (j === jeton) await scene.habiller(t); } catch (e) { console.error(e); } clearTimeout(lent); if (j !== jeton) return; $('attente').hidden = true; $('aide').hidden = aidee;
    const toutes = await Promise.all(liste.map(en3d)); if (j === jeton) scene.penderie(toutes, liste.indexOf(tenue));
  }
  function choisir(idSpec, idTenue, muet) {
    const s = SPECS.find((x) => x.id === idSpec) || spec, change = s !== spec || !liste.length; spec = s; liste = tenues(s); tenue = liste.find((t) => t.id === idTenue) || liste.find((t) => t.id === tenue?.id) || liste[0]; if (!tenue) return;
    $('dressing').style.setProperty('--acc', spec.accent); montrerSpecs(); if (change) talents(); fiche(); cintres(); if (scene) scene.ensemble(), scene.viser(null); habiller(); if (!muet) adresse();
  }
  function etiquettes(s) {
    const e = $('etiquettes'), l = s.etiquettes().filter((x) => liste[x.rang] && x.x > 0.09 && x.x < 0.91); while (e.children.length < l.length) { const b = document.createElement('button'); b.type = 'button'; b.tabIndex = -1; e.append(b); }
    [...e.children].forEach((b, i) => { const x = l[i]; b.hidden = !x; if (!x) return; const t = liste[x.rang]; if (b.dataset.t !== t.id) { b.dataset.t = t.id; b.textContent = t.nom; } b.style.transform = `translate(-50%,0) translate(${(x.x * e.clientWidth).toFixed(1)}px,${(x.y * e.clientHeight).toFixed(1)}px)`; });
  }

  // ─── Démarrage ───
  $('specs').innerHTML = SPECS.map((s) => `<button type="button" role="tab" data-s="${s.id}" style="--c:${s.accent}" aria-controls="salle"><img src="${BLIZZARD}${s.icone}.jpg" alt="" width="40" height="40"><span><b>${s.nom}</b><small>${s.role}</small></span></button>`).join('');
  $('specs').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) choisir(b.dataset.s); });
  $('specs').addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault(); const i = (SPECS.indexOf(spec) + d + SPECS.length) % SPECS.length; choisir(SPECS[i].id); $('specs').children[i].focus(); });
  for (const id of ['cintres', 'etiquettes']) $(id).addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) choisir(spec.id, b.dataset.t); });
  $('fiche').addEventListener('click', (e) => { const b = e.target.closest('.pieces button'); if (b) ouvrir(b.parentElement.dataset.e); });
  $('fiche').addEventListener('error', (e) => { const i = e.target; if (i.tagName === 'IMG') i.style.visibility = 'hidden'; }, true);
  $('talents').addEventListener('click', async (e) => { const b = e.target.closest('.code'); if (!b) return; try { await navigator.clipboard.writeText(b.dataset.code); b.textContent = 'Code copié'; } catch { b.textContent = b.dataset.code; } setTimeout(() => { b.textContent = 'Copier le code'; }, 2600); });
  $('outils').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b || !scene) return; ({ gauche: () => scene.pivoter(-0.6), droite: () => scene.pivoter(0.6), pres: () => scene.grossir(0.82), loin: () => scene.grossir(1.22), tout: () => ouvrir(null) })[b.dataset.a](); });
  $('toile').addEventListener('pointerdown', () => { aidee = $('aide').hidden = true; });
  const ATTENTE = $('attente').textContent;
  function sans3d(e) { console.warn(e); scene = null; $('salle').classList.add('sans3d'); $('attente').hidden = false; $('attente').textContent = 'La vue 3D ne marche pas dans ce navigateur (WebGL2 absent). La liste des pièces reste complète.'; }
  const lireAdresse = () => /^#dressing\/([\w-]+)(?:\/([\w-]+))?/.exec(location.hash);
  addEventListener('hashchange', () => { const m = lireAdresse(); if (m) choisir(m[1], m[2], true); });
  // Adresse complète : ouverte par un favori http://moi:motdepasse@…, la page n'aurait pas droit à fetch('/…')
  const lire = (u) => fetch(location.origin + u, { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`${u} : ${r.status}`))));
  (async () => {
    const [a, b] = await Promise.allSettled([lire('/simulateur/data/bis/druide.json'), lire('/api/combattants?instance=labase')]);
    if (a.status === 'fulfilled') listes = a.value; else erreurs.push('Les listes BiS n’ont pas répondu : il manque leurs tenues.');
    perso = b.status === 'fulfilled' ? b.value.personnages?.find((p) => p.cle === 'eu/ohm-let') : null; if (!perso) erreurs.push(`${b.status === 'fulfilled' ? 'Ohm Let n’est plus dans la liste « labase » de l’armurerie' : 'L’armurerie n’a pas répondu'} : ta tenue actuelle et les écarts manquent.`);
    if (perso) $('qui').textContent = `${perso.classeNom} ${String(perso.race || '').toLowerCase()}, niveau ${perso.niveau}`; if (erreurs.length) { $('erreurs').hidden = false; $('erreurs').textContent = `${erreurs.join(' ')} Recharge la page pour réessayer.`; }
    try { const bulle = $('bulle'); scene = new window.Scene3D($('toile'), { surPiece: (e) => ouvrir(e === 'corps' ? null : e, true), surTenue: (r) => liste[r] && choisir(spec.id, liste[r].id), surImage: etiquettes, surPerte: (p) => { $('attente').hidden = !p; $('attente').textContent = p ? 'La vue 3D redémarre. Si rien ne vient, recharge la page.' : ATTENTE; },
      surSurvol: (q, x, y) => { const c = q?.piece && tenue?.pieces.find((p) => p.emp === q.piece), t = q?.rang >= 0 && liste[q.rang], n = c ? c.objet.nom : t ? t.nom : ''; bulle.hidden = !n; if (n) { bulle.textContent = n; bulle.className = c ? QUALITE[c.objet.qualite] || '' : ''; bulle.style.left = `${x * 100}%`; bulle.style.top = `${y * 100}%`; } } }); } catch (e) { sans3d(e); }
    const m = lireAdresse(); choisir(m?.[1] || 'restauration', m?.[2] || 'bleu', true);
    window.Carnet?.niveau(perso?.niveau); window.Carnet?.recompenses(recompenses());
  })();
  // Quêtes du parcours qui donnent une pièce d'une tenue : numéro → [{ nom, qualite, ou }]
  function recompenses() {
    const m = new Map(); for (const s of SPECS) for (const t of tenues(s)) for (const c of t.pieces) { const q = c.quete ?? c.lienQuete; if (c.portee || !parQuete.has(q)) continue; if (!m.has(q)) m.set(q, new Map()); const o = m.get(q); if (!o.has(c.objet.id)) o.set(c.objet.id, { nom: c.objet.nom, qualite: QUALITE[c.objet.qualite] || '', ou: new Set() }); o.get(c.objet.id).ou.add(s.nom); }
    return new Map([...m].map(([q, o]) => [q, [...o.values()].map((x) => ({ ...x, ou: [...x.ou].join(', ') }))]));
  }
})();
