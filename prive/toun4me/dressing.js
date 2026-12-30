/*
 * Dressing : Ohm Let dans les sept tenues de chaque spécialisation (tenues.js), dessinée avec les modèles du jeu (scene.js,
 * images/). Autour d'elle, les pièces : en passer une l'éclaire, en choisir une l'approche et ouvre sa fiche.
 * Adresse : #dressing/<spécialisation>/<tenue>
 */
(function () {
  'use strict';
  const { familles, prix } = window.ENSEMBLES, { SPECS, TENUES, EMP, VISIBLES, portees, tenues, vues } = window.Tenues, E = window.Equipement, R = window.RENDUS, $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])).replace(/ (?=[:;!?%»])/g, '\u00a0').replace(/« /g, '«\u00a0');
  const nb = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 }), QUALITE = { UNCOMMON: 'q-inhabituel', RARE: 'q-rare', EPIC: 'q-epique', LEGENDARY: 'q-legendaire' };
  const BLIZZARD = 'https://render.worldofwarcraft.com/forever-eu/icons/56/', WOWHEAD = 'https://wow.zamimg.com/images/wow/icons/large/';
  // Icône : un numéro (fiche de l'armurerie) chez Blizzard, un nom chez Wowhead (Blizzard n'a pas les nouveaux)
  const urlIcone = (o) => { const nom = String(o.icone || '').split('/').pop().replace('.jpg', ''); return `${/^\d+$/.test(nom) ? BLIZZARD : WOWHEAD}${nom}.jpg`; };
  // Adresses complètes : ouverte par un favori http://moi:motdepasse@…, la page n'aurait pas droit à fetch('/…')
  const image = (nom) => `${location.origin}/toun4me/images/${nom}.webp?v=${R.v}`;

  // Point de chaque peinture placé au milieu de la scène, en part de sa largeur : la créature reste à droite du personnage
  const ANCRES = { restauration: 0.72, 'hybride-jcj': 0.46, equilibre: 0.68, farouche: 0.69, 'farouche-tank': 0.7 };
  const GAUCHE = ['head', 'neck', 'shoulder', 'back', 'chest', 'wrist', 'hand', 'waist'];
  const STATS = {
    STAMINA: 'Endurance', INTELLECT: 'Intelligence', SPIRIT: 'Esprit', STRENGTH: 'Force', AGILITY: 'Agilité', ATTACK_POWER: 'Puissance d’attaque', SOINS: 'Soins', DEGATS: 'Dégâts des sorts',
    MANA_REGENERATION: 'Mana / 5 s', DEFENSE_SKILL_RATING: 'Défense', CRIT: 'Critique', TOUCHER: 'Toucher', ESQUIVE: 'Esquive', armure: 'Armure', FIRE_RESISTANCE: 'Résistance au feu',
    HUMANOID_ATTACK_POWER: 'Puissance d’attaque contre les humanoïdes', HEALTH_REGEN: 'Vie / 5 s', NATURE_SPELL_DAMAGE: 'Dégâts de nature', ARCANE_SPELL_DAMAGE: 'Dégâts des arcanes', SPELL_PENETRATION: 'Pénétration des sorts',
    BONUS_STAT_SPELL_DAMAGE_VS_HUMANOID: 'Dégâts des sorts contre les humanoïdes', DRAGONKIN_ATTACK_POWER: 'Puissance d’attaque contre les draconiens', DRAGONKIN_SPELL_DAMAGE: 'Dégâts des sorts contre les draconiens',
  };
  const POURCENT = ['CRIT', 'TOUCHER', 'ESQUIVE'];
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

  // Ce qui manque au build soigneur 7/11/33 : Genèse jusqu'à 5/5, puis Allonge de la nature 2/2
  function suite([e, f, r]) {
    if (f !== 11 || r !== 33 || e < 3 || e > 7) return ', lu sur l’armurerie.'; if (e === 7) return '. Le build est complet.';
    return `. ${['Un point', 'Deux points', 'Trois points', 'Quatre points'][6 - e]} à venir : ${e < 5 ? 'Genèse 5/5, puis ' : ''}Allonge de la nature 2/2. Tu arrives à 7/11/33 au niveau 60, sans payer de respécialisation.`;
  }

  // ─── Pièces et totaux ───
  let listes = null, perso = null;
  const memo = {}, parQuete = new Map(); // quêtes du parcours, pour relier une pièce à l'arrêt qui la donne
  for (const b of window.PARCOURS.boucles) for (const a of b.arrets) for (const q of a.quetes) if (!parQuete.has(q.id)) parQuete.set(q.id, { boucle: b, arret: a, quete: q });
  const tenuesDe = (s) => { const l = memo[s.id] || tenues(s, listes, perso); if (listes && perso) memo[s.id] = l; return l; }, miennes = () => portees(perso, listes);
  const EPIQUES = new Map(); for (const f of Object.values(familles)) for (const [emp, o] of Object.entries(f.epique.pieces)) EPIQUES.set(o.id, emp);
  function source(c) {
    if (c.bleue) { const p = prix[c.emp]; return `${nb.format(p.honneur)} points d’honneur et ${p.marques} marques ${CHAMPS[p.champ]}, chez l’intendant JcJ`; }
    if (EPIQUES.has(c.objet.id)) return `La pièce bleue et son sceau, grade JcJ ${prix[EPIQUES.get(c.objet.id)].grade}`;
    return E.sourceFr(E.sourceHtml(c.source, c.quete ?? c.lienQuete));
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


  // ─── La scène et ses pièces ───
  let spec = SPECS[0], tenue = null, liste = [], ouverte = null, dos = false, jeton = 0; // dos : côté demandé par le bouton
  const large = matchMedia('(min-width: 1260px)'), calme = matchMedia('(prefers-reduced-motion: reduce)'), lignes = () => document.querySelectorAll('.pieces > li'), ligneDe = (emp) => emp && document.querySelector(`.pieces > li[data-e="${emp}"]`);
  const scene = new window.Scene($('scene'), { surPiece: (emp) => ouvrir(emp, true), surSurvol: (emp) => eclairer(emp), surGlisse: () => tourner() });
  const JOUR = new Date(`${R.date}T12:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });

  // L'image d'une tenue. « Ma tenue » : la mienne tant qu'elle montre ce qu'Ohm Let porte, sinon celle de Blizzard, toujours à jour
  const cle = (t) => (t.id === 'moi' ? 'moi' : `${spec.id}/${t.id}`);
  function vue(t, cote, repli) {
    const nom = cle(t).replace('/', '-'), montre = R.tenues[cle(t)] || {}, porte = vues(t, perso), absentes = VISIBLES.filter((e) => montre[e] !== porte[e]), decor = { fond: image(`fond-${spec.id}`), ancre: ANCRES[spec.id] };
    if (t.id === 'moi' && absentes.length && perso?.portrait && !repli) return { ...decor, src: perso.portrait.replace(/-avatar\.jpg.*$/, '-main-raw.png'), officielle: true };
    return { ...decor, src: image(cote === 'dos' ? `${nom}-dos` : nom), cote, zones: image(`${nom}-zones`), absentes };
  }
  async function montrer(cote, repli) {
    const j = ++jeton, t = tenue, v = vue(t, cote, repli), lent = setTimeout(() => { if (j === jeton) dire('Un instant…'); }, 600);
    try {
      if (!(await scene.montrer(v))) return false;
      const changees = v.officielle || !perso ? [] : v.absentes.filter((e) => R.tenues[cle(t)]?.[e] && EMP[e]).map((e) => EMP[e].toLowerCase());
      dire(changees.length ? `Image du ${JOUR}. Changé depuis\u00a0: ${changees.join(', ')}.` : ''); if (v.officielle) dater(v.src, j);
      $('tourner').hidden = Boolean(v.officielle); $('tourner').lastElementChild.textContent = v.cote === 'dos' ? 'Voir de face' : 'Voir de dos';
      $('perso').setAttribute('aria-label', `Ohm Let, tenue ${t.nom}, ${v.cote === 'dos' ? 'de dos' : 'de face'}`);
      scene.viser(ouverte, place(ouverte)); eclairer(null);
      return true;
    } catch (e) {
      if (j !== jeton) return false;
      if (v.officielle) return montrer(cote, true);
      console.warn(e); dire('L’image de cette tenue n’a pas pu être chargée. La liste des pièces reste complète.'); return false;
    } finally { clearTimeout(lent); }
  }
  // Blizzard refait son image après la fiche : tant qu'elle est plus ancienne, elle peut montrer l'ancienne tenue
  async function dater(src, j) {
    const d = await fetch(src, { method: 'HEAD' }).then((x) => new Date(x.headers.get('last-modified') || NaN)).catch(() => null); if (j !== jeton || !(d > 0)) return;
    const quand = d.toLocaleString('fr-FR', { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' }).replace(/ à /, ', '); dire(`Image officielle du ${quand}.${d < new Date(perso.majArmurerie) ? ' Ta fiche est plus récente : elle peut encore montrer l’ancienne tenue.' : ''}`);
  }
  const dire = (texte) => { $('mot').textContent = texte; $('mot').hidden = !texte; }, cote = () => (dos ? 'dos' : 'face');
  function tourner() { if ($('tourner').hidden) return; dos = scene.vue?.cote !== 'dos'; $('aide').hidden = true; montrer(cote()); }
  // Une pièce passée en revue : elle seule reste en pleine lumière, sur le personnage et dans la liste
  function eclairer(emp) { const e = emp || ouverte; scene.eclairer(e); for (const li of lignes()) li.classList.toggle('vise', li.dataset.e === emp); }

  // Grand écran : la fiche s'ouvre contre la liste, le personnage se pousse dans la place qui reste
  const CARTE = 336, aGauche = (emp) => GAUCHE.includes(emp);
  function place(emp) { const w = $('scene').clientWidth, c = $('pieces-g').offsetWidth; return !large.matches ? [0, w] : !emp ? [c, w - c] : aGauche(emp) ? [c + CARTE, w - c] : [c, w - c - CARTE]; }
  function caler(li) { // au-dessus des vignettes et, à droite, du bouton
    const d = li.lastElementChild, sous = !aGauche(li.dataset.e) && !$('tourner').hidden ? $('tourner') : $('tenues'); d.style.top = '';
    if (large.matches) d.style.top = `${Math.max(14, Math.min(li.offsetTop - 4, sous.offsetTop - d.offsetHeight - 12))}px`;
  }
  function ouvrir(emp, depuisScene) {
    const autre = emp && emp !== ouverte && ligneDe(emp) ? emp : null; ouverte = autre; $('salle').classList.toggle('ouvert', Boolean(autre)); $('salle').dataset.cote = autre && aGauche(autre) ? 'gauche' : 'droite'; if (autre) $('aide').hidden = true;
    for (const li of lignes()) {
      const oui = li.dataset.e === autre, d = li.lastElementChild; li.classList.toggle('ouverte', oui); li.firstElementChild.setAttribute('aria-expanded', oui); d.hidden = !oui;
      if (!oui) continue;
      d.innerHTML = detail(tenue.pieces.find((c) => c.emp === autre)); caler(li);
      if (depuisScene && !large.matches) li.scrollIntoView({ block: 'nearest', behavior: calme.matches ? 'auto' : 'smooth' });
    }
    // La cape se regarde de dos, et ce que ce côté cache de l'autre ; en refermant, le personnage reprend le côté choisi
    let c = cote(); if (autre && VISIBLES.includes(autre) && !scene.vue?.officielle) { if (autre === 'back') c = 'dos'; else if (scene.vue?.cote === c && !scene.cadre(autre)) c = dos ? 'face' : 'dos'; }
    if (scene.vue?.cote && scene.vue.cote !== c) montrer(c); else { scene.viser(autre, place(autre)); eclairer(null); }
  }

  // ─── Listes, fiches, totaux ───
  const nu = (html) => html.replace(/<[^>]+>/g, '');
  function ligne(c) {
    const o = c.objet, deja = tenue.id !== 'moi' && !c.portee && miennes().some((x) => x.objet.id === o.id);
    return `<li data-e="${c.emp}"><button type="button" aria-expanded="false"><img class="${QUALITE[o.qualite] || ''}" src="${esc(urlIcone(o))}" alt="" width="44" height="44"><span><b class="${QUALITE[o.qualite] || ''}">${esc(o.nom)}</b><small>${EMP[c.emp]}${deja || (c.portee && tenue.id !== 'moi') ? ' · <i>déjà portée</i>' : c.portee ? '' : ` · ${nu(source(c))}`}</small></span></button><div class="detail" hidden></div></li>`;
  }
  function detail(c) {
    const o = c.objet, s = statsDe(o), avant = tenue.id === 'moi' ? null : miennes().find((x) => x.emp === c.emp), a = avant && avant.objet.id !== o.id ? statsDe(avant.objet) : null, noms = Object.keys(STATS);
    const l = Object.entries(s).filter(([k]) => STATS[k]).sort((x, y) => noms.indexOf(x[0]) - noms.indexOf(y[0])), dif = a ? noms.map((k) => [k, Math.round(((s[k] || 0) - (a[k] || 0)) * 10) / 10]).filter(([, d]) => d) : [];
    const q = parQuete.get(c.quete ?? c.lienQuete), ep = c.bleue && familles[spec.famille].epique.pieces[c.emp];
    return `<p class="genre">${[EMP[c.emp], o.sousType, o.niveauRequis && `niveau ${o.niveauRequis} requis`].filter(Boolean).map(esc).join(' · ')}</p>
      ${l.length ? `<ul class="stats">${l.map(([k, v]) => `<li><b>${valeur(k, v)}</b> ${STATS[k]}</li>`).join('')}</ul>` : '<p>Pas de statistiques : cette pièce vaut par son effet.</p>'}${o.arme ? `<p>${nb.format(o.arme.dps)} dégâts par seconde (sans effet en forme de félin ou d’ours)</p>` : ''}${o.effet ? `<p class="effet">${esc(o.effet)}</p>` : ''}
      ${dif.length ? `<p class="dif">À la place de ${esc(avant.objet.nom)}&nbsp;: ${dif.map(([k, d]) => `${ecart(k, d)} ${STATS[k]}`).join(', ')}</p>` : ''}
      ${c.portee ? '' : `<p class="ou">${source(c)}</p>`}${q ? `<p class="ou">C’est dans ton parcours&nbsp;: <a href="#parcours/${q.boucle.id}/${q.quete.id}">${esc(q.quete.nom)}</a>, ${esc(q.boucle.titre)}.</p>` : ''}
      ${ep ? `<p>Au niveau 60, sa version épique demande le grade ${prix[c.emp].grade}&nbsp;: ${esc(ep.nom)}.</p>` : ''}
      <p class="liens"><a href="https://www.wowhead.com/forever/fr/item=${o.id}" target="_blank" rel="noopener">Voir sur Wowhead</a></p>`;
  }
  function pieces() {
    for (const [id, l] of [['pieces-g', tenue.pieces.filter((c) => aGauche(c.emp))], ['pieces-d', tenue.pieces.filter((c) => !aGauche(c.emp))]]) $(id).innerHTML = l.map(ligne).join('');
    $('titre').innerHTML = `<h3>${esc(tenue.nom)}</h3>${tenue.niveau ? `<p>niveau ${tenue.niveau}</p>` : ''}`;
  }
  function fiche() {
    const moi = total(miennes()), t = total(tenue.pieces), cles = [...spec.vues, ...(tenue.id === 'onyxia' ? ['FIRE_RESISTANCE'] : [])], f = tenue.famille, bonus = f ? f[tenue.version].bonus : [], comparer = tenue.id !== 'moi' && perso;
    const bilan = cles.map((k) => { const d = Math.round(((t[k] || 0) - (moi[k] || 0)) * 10) / 10; return `<div><dt>${STATS[k]}</dt><dd>${valeur(k, Math.round((t[k] || 0) * 10) / 10)}${comparer && d ? ` ${ecart(k, d)}` : ''}</dd></div>`; }).join('');
    let achat = '';
    if (tenue.version === 'bleu') { const m = {}; let h = 0; for (const p of Object.values(prix)) { h += p.honneur; m[p.champ] = (m[p.champ] || 0) + p.marques; } achat = `<p><b>${nb.format(h)} points d’honneur</b> pour les huit, plus des marques&nbsp;: ${Object.entries(m).map(([c, n]) => `${n} ${CHAMPS[c]}`).join(', ')}.</p>`; }
    const tot = tenue.pieces.filter((c) => c.objet.niveauRequis && c.objet.niveauRequis < 55 && !c.portee).length;
    $('fiche').innerHTML = `<dl class="bilan" aria-label="Total de la tenue${comparer ? ', et écart avec la tienne' : ''}">${bilan}</dl>
      <div class="propos"><p>${tenue.texte}</p>${achat}${tot ? `<p>${tot > 1 ? `${tot} pièces se portent` : 'Une pièce se porte'} avant le niveau 55 et reste${tot > 1 ? 'nt' : ''} la meilleure au 60.</p>` : ''}${comparer ? '<p class="legende">En couleur, l’écart avec ta tenue actuelle.</p>' : ''}</div>
      ${bonus.length ? `<ul class="bonus">${bonus.map(([n, x]) => `<li><b>${n} pièces</b> ${esc(x)}</li>`).join('')}</ul>` : ''}
      ${tenue.onglet ? `<a class="btn" href="/simulateur/bis.html?classe=druide&amp;spec=${spec.id}&amp;niveau=60&amp;faction=alliance&amp;onglet=${tenue.onglet}">Comparer sur la page BiS</a>` : ''}`;
  }
  const points = (p) => { const n = ['Équilibre', 'Farouche', 'Restauration'], s = p[0] + p[1] + p[2]; return `<div class="points" role="img" aria-label="${p.map((v, i) => `${v} en ${n[i]}`).join(', ')}">${p.map((v, i) => (v ? `<i class="b${i}" style="flex-grow:${v / s}">${v}</i>` : '')).join('')}</div>`; };
  function talents() {
    const p = perso?.specs?.length === 3 && ['equilibre', 'farouche', 'restauration'].map((k) => perso.specs.find((s) => s.id === k)?.points || 0), arbre = p && ['equilibre', 'farouche', 'restauration'][p.indexOf(Math.max(...p))]; // « Le tien », chez les spécialisations de son arbre principal
    const mien = p && (spec.id === 'hybride-jcj' ? 'restauration' : spec.id.split('-')[0]) === arbre ? `<article class="mien"><h4>Le tien<span>niveau ${perso.niveauFiche}, sur l’armurerie</span></h4>${points(p)}<p>${p.join('/')}${suite(p)}</p></article>` : '';
    $('talents').innerHTML = `<h3>Talents ${spec.id === 'farouche-tank' ? 'de l’ours' : spec.id === 'farouche' ? 'du félin' : spec.nom === 'Hybride JcJ' ? 'hybrides' : `en ${spec.nom}`}</h3><div class="builds">${mien}${TALENTS[spec.id].map((b) => `<article><h4>${esc(b.nom)}<span>${b.ou}</span></h4>${points(b.points)}<p>${b.pour}</p>${b.plus ? `<p class="pour">${b.plus}</p>` : ''}${b.moins ? `<p class="contre">${b.moins}</p>` : ''}${b.code ? `<button type="button" class="btn code" data-code="${b.code}">Copier le code</button>` : `<a class="btn" href="${b.lien}" target="_blank" rel="noopener">Le guide, en anglais</a>`}</article>`).join('')}</div>
      <p class="legende">Les codes se collent dans le <a href="https://www.icy-veins.com/wow-forever/druid-talent-calculator" target="_blank" rel="noopener">calculateur de talents d’Icy Veins</a>. WoW Forever garde deux spécialisations à la fois : une de soin, une pour te battre.</p>`;
  }
  const centrer = (c, b) => { if (b) c.scrollLeft = b.offsetLeft - (c.clientWidth - b.offsetWidth) / 2; };
  // Les tenues, en vignettes : images/bustes-<spécialisation>, ou un morceau de l'image officielle
  function vignettes() {
    const c = $('tenues'), cles = `${spec.id} ${liste.map((t) => t.id).join(' ')}`;
    if (c.dataset.cles !== cles) {
      c.dataset.cles = cles;
      c.innerHTML = liste.map((t) => { const v = vue(t, 'face'); return `<button type="button" data-t="${t.id}"><i style="background:url(&quot;${esc(v.officielle ? v.src : image(`bustes-${spec.id}`))}&quot;) ${v.officielle ? '49.04% 29.39% / 640%' : `0 ${(TENUES.indexOf(t.id) / (TENUES.length - 1)) * 100}% / 100%`}"></i>${esc(t.nom)}</button>`; }).join('');
    }
    for (const b of c.children) b.setAttribute('aria-pressed', b.dataset.t === tenue.id);
    centrer(c, c.querySelector('[aria-pressed=true]'));
  }
  const onglets = () => { for (const b of $('specs').children) { const oui = b.dataset.s === spec.id; b.setAttribute('aria-selected', oui); b.tabIndex = oui ? 0 : -1; if (oui) centrer($('specs'), b); } };

  // ─── Choix d'une spécialisation ou d'une tenue ───
  async function choisir(idSpec, idTenue, muet) {
    const s = SPECS.find((x) => x.id === idSpec) || spec, change = s !== spec || !liste.length; spec = s; liste = tenuesDe(s); tenue = liste.find((t) => t.id === idTenue) || liste.find((t) => t.id === tenue?.id) || liste[0];
    if (!tenue) return;
    $('dressing').style.setProperty('--acc', spec.accent); if (change) { onglets(); talents(); }
    ouverte = null; $('salle').classList.remove('ouvert'); pieces(); fiche(); vignettes(); scene.eclairer(null); scene.viser(null);
    if (!muet) history.replaceState(null, '', `#dressing/${spec.id}/${tenue.id}`);
    if (await montrer(cote())) (window.requestIdleCallback || setTimeout)(() => { if (!navigator.connection?.saveData) for (const t of liste) { const v = vue(t, cote()); for (const src of [v.src, v.zones]) if (src) new Image().src = src; } }); // les autres tenues, d'avance
  }

  // ─── Démarrage ───
  $('specs').innerHTML = SPECS.map((s, i) => `<button type="button" role="tab" data-s="${s.id}" style="--c:${s.accent};--i:${i}" aria-controls="salle"><b>${s.nom}</b><small>${s.role}</small></button>`).join(''); $('specs').style.setProperty('--onglets', `url("${image('onglets')}")`);
  $('specs').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) choisir(b.dataset.s); });
  $('specs').addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault(); const i = (SPECS.indexOf(spec) + d + SPECS.length) % SPECS.length; choisir(SPECS[i].id); $('specs').children[i].focus(); });
  $('tenues').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) choisir(spec.id, b.dataset.t); });
  $('tourner').addEventListener('click', tourner);
  for (const id of ['pieces-g', 'pieces-d']) {
    const l = $(id), passer = (e) => { const li = e.target.closest('li'); if (li && !li.contains(e.relatedTarget)) eclairer(e.type === 'pointerout' || e.type === 'focusout' ? null : li.dataset.e); };
    for (const t of ['pointerover', 'pointerout', 'focusin', 'focusout']) l.addEventListener(t, passer);
    l.addEventListener('click', (e) => { const b = e.target.closest('li > button'); if (b) ouvrir(b.parentElement.dataset.e); });
    l.addEventListener('error', (e) => { if (e.target.tagName === 'IMG') e.target.style.visibility = 'hidden'; }, true);
  }
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && ouverte) { const b = ligneDe(ouverte).firstElementChild; ouvrir(null); b.focus({ preventScroll: true }); } });
  new ResizeObserver(() => { const li = ligneDe(ouverte); if (li) caler(li); scene.viser(ouverte, place(ouverte)); }).observe($('scene'));
  $('talents').addEventListener('click', async (e) => { const b = e.target.closest('.code'); if (!b) return; try { await navigator.clipboard.writeText(b.dataset.code); b.textContent = 'Code copié'; } catch { b.textContent = b.dataset.code; } setTimeout(() => { b.textContent = 'Copier le code'; }, 2600); });
  $('aide').hidden = !matchMedia('(hover: none)').matches;
  const lireAdresse = () => /^#dressing\/([\w-]+)(?:\/([\w-]+))?/.exec(location.hash);
  addEventListener('hashchange', () => { const m = lireAdresse(); if (m) choisir(m[1], m[2], true); });
  const lire = (u) => fetch(location.origin + u, { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`${u} : ${r.status}`))));
  (async () => {
    const [a, b] = await Promise.allSettled([lire('/simulateur/data/bis/druide.json'), lire('/api/combattants?instance=labase')]), erreurs = [];
    if (a.status === 'fulfilled') listes = a.value; else erreurs.push('Les listes BiS n’ont pas répondu : il manque leurs tenues.');
    perso = b.status === 'fulfilled' ? b.value.personnages?.find((p) => p.cle === 'eu/ohm-let') : null; if (!perso) erreurs.push(`${b.status === 'fulfilled' ? 'Ohm Let n’est plus dans la liste « labase » de l’armurerie' : 'L’armurerie n’a pas répondu'} : ta tenue actuelle et les écarts manquent.`);
    // La fiche de l'armurerie retarde sur le niveau annoncé dans quetes.js ; ses talents gardent le leur
    if (perso) { perso.niveauFiche = perso.niveau; perso.niveau = Math.max(perso.niveau, window.PARCOURS.depart); }
    if (perso) $('qui').textContent = `${perso.classeNom} ${String(perso.race || '').toLowerCase()}, niveau ${perso.niveau}`; if (erreurs.length) { $('erreurs').hidden = false; $('erreurs').textContent = `${erreurs.join(' ')} Recharge la page pour réessayer.`; }
    const m = lireAdresse(); choisir(m?.[1] || 'restauration', m?.[2] || 'moi', true);
    window.Carnet?.niveau(perso?.niveauFiche); window.Carnet?.recompenses(recompenses());
  })();
  // Quêtes du parcours qui donnent une pièce d'une tenue : numéro → [{ nom, qualite, ou }]
  function recompenses() {
    const m = new Map(); for (const s of SPECS) for (const t of tenuesDe(s)) for (const c of t.pieces) { const q = c.quete ?? c.lienQuete; if (c.portee || !parQuete.has(q)) continue; if (!m.has(q)) m.set(q, new Map()); const o = m.get(q); if (!o.has(c.objet.id)) o.set(c.objet.id, { nom: c.objet.nom, qualite: QUALITE[c.objet.qualite] || '', ou: new Set() }); o.get(c.objet.id).ou.add(s.nom); }
    return new Map([...m].map(([q, o]) => [q, [...o.values()].map((x) => ({ ...x, ou: [...x.ou].join(', ') }))]));
  }
})();
