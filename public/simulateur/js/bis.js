/*
 * Page BiS et pré-BiS : pour une classe, une spécialisation, un niveau et une faction, le meilleur objet de chaque
 * emplacement, selon ce qu'on en fait (un onglet chacun, p.objectif d'Equipement.choixBis) :
 *   jcj    : sans donjon, puis toutes sources, avec les poids du champ de bataille ;
 *   raid   : avant les raids (donjons compris), puis raids compris ; niveau 60 ;
 *   jce    : sans donjon, puis donjons et raids compris, sans pièces JcJ ;
 *   onyxia : son butin utile à la spé, et l'équipement d'avant les raids pour la combattre ; niveau 60.
 * Les listes et le catalogue viennent de data/bis/<classe>.json (outils/bis.js).
 * L'adresse garde la sélection : bis.html?classe=druide&spec=farouche&niveau=60&faction=horde&onglet=raid (&armure=1,
 * &diff=1, &feu=1). Sans onglet : JcJ, ou JcE global pour une ancienne adresse &jcj=0.
 * Raccourcis : les personnages de l'armurerie (GET /api/combattants) remplissent la sélection d'un clic.
 * Sur une armurerie à part (a-part.js), c'est l'onglet « JcE » : ni JcJ ni raccourcis, mais ses personnages à côté (bis-guilde.js),
 * et pour celui qu'on choisit (Bis.suivre) une colonne « Porté » avant le pré-BiS et le BiS.
 */
(function () {
  'use strict';
  const A = window.Arene;
  const E = window.Equipement;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const n1 = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const ICONES = '/simulateur/icones';

  const SPECS = {
    guerrier: { armes: 'Armes', fureur: 'Fureur', protection: 'Protection' },
    paladin: { sacre: 'Sacré', protection: 'Protection', vindicte: 'Vindicte' },
    chasseur: { maitrise: 'Maîtrise des bêtes', precision: 'Précision', survie: 'Survie' },
    voleur: { assassinat: 'Assassinat', combat: 'Combat', finesse: 'Finesse' },
    pretre: { discipline: 'Discipline', sacre: 'Sacré', ombre: 'Ombre' },
    chaman: { elementaire: 'Élémentaire', amelioration: 'Amélioration', restauration: 'Restauration' },
    mage: { arcanes: 'Arcanes', feu: 'Feu', givre: 'Givre' },
    demoniste: { affliction: 'Affliction', demonologie: 'Démonologie', destruction: 'Destruction' },
    druide: { equilibre: 'Équilibre', farouche: 'Feral (félin)', 'farouche-tank': 'Feral (ours, tank)', restauration: 'Restauration' },
  };
  const STATS = [
    ['STAMINA', 'Endurance'], ['STRENGTH', 'Force'], ['AGILITY', 'Agilité'], ['INTELLECT', 'Intelligence'], ['SPIRIT', 'Esprit'],
    ['ATTACK_POWER', 'PA'], ['SPELL_DAMAGE_DONE', 'dégâts des sorts'], ['SPELL_HEALING_DONE', 'soins'],
    ['FIRE_SPELL_DAMAGE', 'dégâts de feu'], ['FROST_SPELL_DAMAGE', 'dégâts de givre'], ['SHADOW_SPELL_DAMAGE', "dégâts d'ombre"],
    ['ARCANE_SPELL_DAMAGE', "dégâts d'arcanes"], ['NATURE_SPELL_DAMAGE', 'dégâts de nature'],
    ['MANA_REGENERATION', 'mana/5 s'], ['HEALTH_REGEN', 'vie/5 s'], ['DEFENSE_SKILL_RATING', 'défense'],
    ['BLOCK_VALUE', 'blocage'], ['SPELL_PENETRATION', 'pénétration des sorts'], ['EXTRA_ARMOR', 'armure en plus'],
    ['SPELL_POWER', 'dégâts et soins des sorts'], ['HOLY_SPELL_DAMAGE', 'dégâts du sacré'], ['RANGED_ATTACK_POWER', 'PA à distance'],
    ['HUMANOID_ATTACK_POWER', 'PA contre les humanoïdes'], ['DRAGONKIN_ATTACK_POWER', 'PA contre les draconiens'],
    ['DRAGONKIN_SPELL_DAMAGE', 'dégâts des sorts contre les draconiens'], ['FIRE_RESISTANCE', 'résistance au feu'],
  ];
  const PCT = { crit: 'critique', toucher: 'toucher', esquive: 'esquive', parade: 'parade', blocage: 'blocage', critSort: 'critique des sorts', touchSort: 'toucher des sorts' };
  // Ce que chaque onglet compare : la colonne de gauche, celle de droite, et le mot de l'intro
  const ONGLETS = {
    jcj: { nom: 'JcJ', pre: 'Pré-BiS', titrePre: 'Pré-BiS · sans donjon', titreBis: 'BiS JcJ · toutes sources', identique: 'Pré-BiS et BiS',
      deja: ['a déjà son meilleur objet hors donjon', 'ont déjà leur meilleur objet hors donjon'], rien: 'rien hors donjon à ce niveau' },
    raid: { nom: 'Raid', pre: 'Avant les raids', titrePre: 'Avant les raids · donjons compris', titreBis: 'BiS raid', identique: 'Aucun butin de raid ne fait mieux', soixante: true,
      deja: ["n'a rien à gagner en raid", "n'ont rien à gagner en raid"], rien: 'rien avant les raids' },
    jce: { nom: 'JcE global', pre: 'Pré-BiS', titrePre: 'Pré-BiS · sans donjon', titreBis: 'BiS · donjons et raids compris', identique: 'Pré-BiS et BiS',
      deja: ['a déjà son meilleur objet hors donjon', 'ont déjà leur meilleur objet hors donjon'], rien: 'rien hors donjon à ce niveau' },
    onyxia: { nom: 'Onyxia', soixante: true },
  };
  const RAIDS = [['Hyjal Summit', "Hyjal Summit"], ['Barrow Deeps', 'Barrow Deeps'], ["Onyxia's Lair", 'Onyxia']];
  const QUALITE_CLS = { POOR: 'q-mediocre', COMMON: 'q-commun', UNCOMMON: 'q-inhabituel', RARE: 'q-rare', EPIC: 'q-epique', LEGENDARY: 'q-legendaire' };

  const cache = {};
  const charger = (classe) => (cache[classe] = cache[classe] || fetch(`/simulateur/data/bis/${encodeURIComponent(classe)}.json`)
    .then((r) => { if (!r.ok) throw new Error(`listes introuvables (${r.status})`); return r.json(); }));

  // ------------------------------------------------------------ sélection
  const q = new URLSearchParams(location.search);
  const classes = Object.keys(SPECS).filter((c) => A.CLASSES[c]);
  $('classe').innerHTML = classes.map((c) => `<option value="${c}">${esc(A.CLASSES[c].nom)}</option>`).join('');
  $('classe').value = classes.includes(q.get('classe')) ? q.get('classe') : 'druide';
  function remplirSpecs(voulue) {
    const s = SPECS[$('classe').value];
    $('spec').innerHTML = Object.entries(s).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join('');
    $('spec').value = voulue in s ? voulue : Object.keys(s)[0];
  }
  remplirSpecs(q.get('spec'));
  const niv = Number(q.get('niveau'));
  if (niv >= 10 && niv <= 60) $('niveau').value = Math.round(niv);

  // Boutons à deux choix (faction, armure, résistance au feu) : la valeur est celle du bouton enfoncé
  const bascule = (id, v) => { for (const b of $(id).children) b.setAttribute('aria-pressed', String(b.dataset.v === v)); };
  const valeur = (id) => [...$(id).children].find((b) => b.getAttribute('aria-pressed') === 'true')?.dataset.v;
  bascule('faction', /horde/i.test(q.get('faction') || '') ? 'horde' : 'alliance');
  bascule('feu', q.get('feu') === '1' ? '1' : '0');
  bascule('armure', q.get('armure') === '1' ? '1' : '0');
  $('differences').checked = q.get('diff') === '1';

  // Onglets : flèches gauche et droite, Début et Fin au clavier
  const presents = [...$('onglets').children].map((b) => b.dataset.v);
  let onglet = presents.includes(q.get('onglet')) ? q.get('onglet') : presents.includes('jcj') && q.get('jcj') !== '0' ? 'jcj' : 'jce';
  function choisirOnglet(v) {
    onglet = v;
    for (const b of $('onglets').children) {
      const ici = b.dataset.v === v;
      b.setAttribute('aria-selected', String(ici)); b.tabIndex = ici ? 0 : -1;
    }
    $('panneau').setAttribute('aria-labelledby', `onglet-${v}`);
    // Raids et Onyxia se font au niveau 60 : le niveau choisi est gardé pour les autres onglets
    const soixante = !!ONGLETS[v].soixante;
    $('niveau').disabled = soixante;
    $('niveau').title = soixante ? 'Les raids se font au niveau 60' : '';
    $('groupe-feu').hidden = v !== 'onyxia';
    $('bloc-butin').hidden = v !== 'onyxia';
    $('titre-liste').hidden = v !== 'onyxia';
    $('label-differences').hidden = v === 'onyxia';
    $('texte-differences').textContent = v === 'raid' ? 'Seulement les emplacements à améliorer en raid' : 'Seulement les emplacements à améliorer en donjon';
  }
  $('onglets').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { choisirOnglet(b.dataset.v); afficher(); } });
  $('onglets').addEventListener('keydown', (e) => {
    const xs = [...$('onglets').children], i = xs.findIndex((b) => b.dataset.v === onglet);
    const j = { ArrowRight: (i + 1) % xs.length, ArrowLeft: (i + xs.length - 1) % xs.length, Home: 0, End: xs.length - 1 }[e.key];
    if (j == null) return;
    e.preventDefault(); choisirOnglet(xs[j].dataset.v); xs[j].focus(); afficher();
  });

  const niveau = () => Math.max(10, Math.min(60, Math.round(Number($('niveau').value) || 60)));
  const niveauJoue = () => (ONGLETS[onglet].soixante ? 60 : niveau());

  // Le personnage suivi (bis-guilde.js), avec son équipement ; choisir une autre classe le quitte
  let suivi = null;

  // Raccourcis : les personnages suivis par l'armurerie (GET /api/combattants) ; un clic remplit la sélection
  let persos = [];
  function marquerPerso() {
    if (!$('persos')) return;
    const n = niveau(), cl = $('classe').value, sp = $('spec').value, f = valeur('faction');
    for (const b of $('persos').children) {
      const p = persos[b.dataset.i];
      b.setAttribute('aria-pressed', String(p.classe === cl && p.specBis === sp && p.niveau === n && p.faction === f));
    }
  }
  if ($('persos')) fetch('/api/combattants', { cache: 'no-store' })
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.status))))
    .then((d) => {
      persos = (d.personnages || []).filter((p) => p && SPECS[p.classe] && p.niveau)
        .map((p) => ({ ...p, specBis: p.spec in SPECS[p.classe] ? p.spec : Object.keys(SPECS[p.classe])[0],
          faction: /horde/i.test(p.faction || '') ? 'horde' : 'alliance' }))
        .sort((a, b) => b.niveau - a.niveau || a.nom.localeCompare(b.nom, 'fr'));
      if (!persos.length) return;
      $('persos').innerHTML = persos.map((p, i) => {
        const c = A.CLASSES[p.classe];
        const spe = SPECS[p.classe][p.specBis];
        return `<button type="button" class="perso" data-i="${i}" style="--c:${c.couleur}" title="${esc(`${p.nom} : ${c.nom} ${spe}, niveau ${p.niveau}`)}">`
          + `<img src="${esc(p.portrait || `${ICONES}/${c.icone}.jpg`)}" alt="" loading="lazy" onerror="this.onerror=null;this.src='${ICONES}/${c.icone}.jpg'">`
          + `<span><b>${esc(p.nom.split(' ')[0])}</b><small>${esc(c.nom)} ${esc(spe.replace(/ \(.*\)/, ''))} · ${p.niveau}</small></span></button>`;
      }).join('');
      $('raccourcis').hidden = false;
      marquerPerso();
    })
    .catch(() => { /* sans armurerie, la page marche avec les menus */ });
  $('persos')?.addEventListener('click', (e) => {
    const b = e.target.closest('.perso'); if (!b) return;
    const p = persos[b.dataset.i];
    $('classe').value = p.classe; remplirSpecs(p.specBis);
    $('niveau').value = p.niveau; bascule('faction', p.faction);
    afficher();
  });

  // ------------------------------------------------------------ affichage
  function statsTexte(o) {
    const t = [];
    if (o.arme) t.push(`${n1.format(o.arme.dps)} DPS (${o.arme.min}-${o.arme.max}, ${n1.format(o.arme.vitesse)} s)`);
    if (o.armure) t.push(`${o.armure} armure`);
    for (const [k, nom] of STATS) if (o.stats && o.stats[k]) t.push(`${o.stats[k] < 0 ? '−' : '+'}${Math.abs(o.stats[k])} ${nom}`);
    for (const [k, v] of Object.entries(o.pct || {})) t.push(`+${v} % ${PCT[k] || k}`);
    return t.join(' · ');
  }

  // Le BiS prend ailleurs une autre récompense de la quête de l'objet pré-BiS (voir Equipement.choixBis)
  function noteQuete(l) {
    const a = l.queteAilleurs;
    return a ? `<div class="note">Une seule récompense par quête : le BiS prend ${esc(a.objet.nom)} (${esc(a.emplacementNom.toLowerCase())}) à la place.</div>` : '';
  }

  const { sourceFr } = E;

  // Icône absente du serveur d'images de Blizzard (une bonne part du butin des nouveaux raids) : celle de Wowhead, puis rien
  const secours = (e) => {
    const img = e.target;
    if (img.tagName !== 'IMG' || img.closest('.haut')) return;
    const nom = (/\/([^/]+)\.jpg$/.exec(img.src) || [])[1];
    if (!nom || img.dataset.secours) { img.style.visibility = 'hidden'; return; }
    img.dataset.secours = '1';
    img.src = `https://wow.zamimg.com/images/wow/icons/large/${nom}.jpg`;
  };
  for (const zone of [$('panneau'), $('perso')]) zone?.addEventListener('error', secours, true);

  // Un objet : son icône, son nom, ses statistiques, et ce qu'on en dit dessous
  function ficheObjet(o, dessous, note = '') {
    const info = [o.sousType, o.niveauRequis ? `niveau ${o.niveauRequis}` : ''].filter(Boolean).join(' · ');
    return `<div class="objet">
      ${o.icone ? `<img src="${esc(o.icone)}" alt="" width="36" height="36" loading="lazy">` : '<span></span>'}
      <div><a class="${QUALITE_CLS[o.qualite] || ''}" ${Wowhead.lien(o)}>${esc(o.nom)}</a> <span class="discret" style="font-size:12px">${esc(info)}</span></div>
      <div class="stats">${esc(statsTexte(o)) || '<span class="discret">Pas de statistiques : il vaut par son effet (voir l\'infobulle)</span>'}</div>
      ${dessous}${note}
    </div>`;
  }
  function objetHtml(c, note = '') {
    const o = c.objet, classe = $('classe').value;
    const marques = [
      onglet === 'jcj' && c.conseille ? '<span class="marque liste" title="Objet de la liste BiS JcJ de ce niveau">liste JcJ</span>' : '',
      c.raid ? '<span class="marque donjon">raid</span>' : c.donjon ? '<span class="marque donjon">donjon</span>' : '',
      c.rang > 6 ? `<span class="marque donjon">rang JcJ ${c.rang}</span>` : '',
      onglet !== 'jcj' && c.rangRaid ? `<span class="marque ${c.rangRaid === 1 ? 'top' : 'liste'}" title="Rang dans la liste raid de cette spécialisation (WoWTBC.gg)">liste raid n° ${c.rangRaid}</span>` : '',
      onglet === 'onyxia' && o.stats && o.stats.FIRE_RESISTANCE ? `<span class="marque feu">feu +${o.stats.FIRE_RESISTANCE}</span>` : '',
      E.armureLegere(o, classe, niveauJoue()) ? `<span class="marque leger" title="Plus léger que l'armure de la classe (${E.armureDe(classe, niveauJoue()).toLowerCase()}), mais meilleur pour cette spécialisation">${esc(o.sousType)}</span>` : '',
      c.classic ? '<span class="marque classic" title="Objet repris de Classic : sa présence dans Forever n\'est pas confirmée">classique</span>' : '',
    ].join('');
    return ficheObjet(o, `<div class="source">${marques}${sourceFr(E.sourceHtml(c.source, c.quete ?? c.lienQuete))}${c.origine === 'catalogue' ? ' · <span title="Objet du catalogue de Timesaver, absent des listes BiS de la classe">hors listes</span>' : c.origine && / \(autre spé\)/.test(c.origine) ? ' · liste d\'une autre spé' : ''}</div>`, note);
  }
  function caseHtml(c, pre, note = '') {
    const t = ONGLETS[onglet];
    return `<div class="case"><div class="etiq-col ${pre ? 'pre' : 'bis'}">${pre ? t.pre : 'BiS'}</div>${c ? objetHtml(c, note) : `<div class="vide">${pre ? t.rien : '—'}</div>`}</div>`;
  }
  // Avec un personnage suivi (Equipement.analyserBis) : ce qu'il porte et ce que ça vaut, puis ce que les deux autres apportent
  const part = (x, pre) => (x == null ? '' : `<span class="part ${pre ? 'pre' : 'bis'}"><i style="--p:${Math.min(1, x).toFixed(3)}"></i><b>${Math.round(100 * x)} %</b> du ${!pre ? 'BiS' : onglet === 'jce' ? 'pré-BiS' : 'pré-raid'}</span>`);
  const caseSuivi = (large, etiq, cls, dedans) => `<div class="case${large ? ' large' : ''}"><div class="etiq-col ${cls}">${etiq}</div>${dedans}</div>`;
  function apport(l, c, pre, note = '') {
    const vaut = pre ? l.horsDonjon : l.donjon;
    if (!c) return `<div class="vide">${ONGLETS[onglet].rien || '—'}</div>`;
    if (pre ? l.identiquePre : l.identiqueBis) return '<div class="deja">Déjà porté</div>';
    const gain = l.garde || !l.objet || vaut == null ? '' : vaut >= 0.995 ? '<span class="discret">Pas mieux que l\'objet porté</span>' : vaut < 0.25 ? '<b>Bien mieux</b>' : `<b>+${Math.max(1, Math.round((1 / vaut - 1) * 100))} %</b>`;
    return `<div class="${vaut >= 0.995 && !l.garde ? 'depasse' : ''}">${objetHtml(c, `${gain ? `<div class="note gain">${gain}</div>` : ''}${note}`)}</div>`;
  }
  function ligneSuivi(l) {
    const t = ONGLETS[onglet], ony = onglet === 'onyxia', un = !ony && l.pre && l.bis && l.pre.objet.id === l.bis.objet.id;
    const vaut = l.garde || !l.objet ? '' : `<div class="parts">${part(l.horsDonjon, true)}${ony || un ? '' : part(l.donjon, false)}</div>`;
    return `<div class="ligne"><div class="slot">${esc(l.emplacementNom)}</div>${caseSuivi(false, 'Porté', '', l.objet ? ficheObjet(l.objet, vaut) : '<div class="vide">Rien</div>')}`
      + (ony ? caseSuivi(false, 'Avant les raids', 'pre', apport(l, l.pre, true))
        : un ? caseSuivi(true, t.identique, 'un', `<span class="identique">${t.identique}</span>${apport(l, l.pre, true)}`)
          : caseSuivi(false, t.pre, 'pre', apport(l, l.pre, true)) + caseSuivi(false, 'BiS', 'bis', apport(l, l.bis, false, noteQuete(l)))) + '</div>';
  }
  const aGagner = (l) => (onglet === 'onyxia' ? !l.identiquePre && (l.garde || (l.horsDonjon ?? 1) < 0.995) : !l.identiqueBis && (l.garde ? !!l.bis : (l.donjon ?? 1) < 0.995));

  // Une carte du butin d'Onyxia : ce que l'objet apporte face au meilleur objet d'avant les raids, et ses chances de tomber
  function carteButin(c) {
    const pct = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 });
    const chance = c.chance != null ? `${pct.format(c.chance)} % de chances${c.jeton ? ' (le jeton)' : ''}` : c.quete != null ? "quête de la tête d'Onyxia" : '';
    const avant = c.avant && `<a class="${QUALITE_CLS[c.avant.qualite] || ''}" ${Wowhead.lien(c.avant)}>${esc(c.avant.nom)}</a>`;
    const gain = c.gain > 0.005 ? `<b>+${Math.round(c.gain * 100)} %</b> face à ${avant}, le meilleur avant les raids`
      : c.gain != null ? `Pas mieux, en statistiques seules, que ${avant}, le meilleur avant les raids` : '';
    return `<div class="carte${c.meilleur ? ' top' : ''}"><div class="tete"><b>${esc(c.emplacementNom)}</b><span>${chance}</span></div>
      ${objetHtml(c)}${gain ? `<div class="gain">${gain}</div>` : ''}</div>`;
  }
  // Où aller en raid : combien de pièces du BiS viennent de chaque raid, et de quels boss
  function ouAller(lignes) {
    const vus = lignes.map((l) => l.bis).filter((c) => c && c.raid);
    return RAIDS.map(([cle, nom]) => {
      const xs = vus.filter((c) => c.source.includes(cle));
      if (!xs.length) return '';
      const boss = new Map();
      for (const c of xs) { const b = (/: (.+?)(?:, tier 1 token)?$/.exec(c.source) || [])[1]; if (b && !/^Quest/.test(c.source)) boss.set(b, (boss.get(b) || 0) + 1); }
      const liste = [...boss].sort((a, b) => b[1] - a[1]).map(([b, k]) => `${esc(b === 'Trash drop' ? 'monstres de la zone' : b)}${k > 1 ? ` ×${k}` : ''}`).join(', ');
      return `<b>${esc(nom)}</b> : ${xs.length} pièce${xs.length > 1 ? 's' : ''}${liste && cle !== "Onyxia's Lair" ? ` (${liste})` : ''}`;
    }).filter(Boolean).join(' · ');
  }

  let jeton = 0;
  async function afficher() {
    const j = ++jeton;
    const classe = $('classe').value, spec = $('spec').value, n = niveauJoue(), faction = valeur('faction'), armureClasse = valeur('armure') === '1', feuMax = valeur('feu') === '1';
    const t = ONGLETS[onglet], ony = onglet === 'onyxia';
    const diff = $('differences').checked;
    if (suivi && suivi.classe !== classe) suivi = null;
    history.replaceState(null, '', `?${suivi ? `perso=${encodeURIComponent(suivi.cle)}&` : ''}classe=${classe}&spec=${encodeURIComponent(spec)}&niveau=${niveau()}&faction=${faction}&onglet=${onglet}${ony && feuMax ? '&feu=1' : ''}${armureClasse ? '&armure=1' : ''}${diff ? '&diff=1' : ''}`);
    marquerPerso();
    let d;
    try { d = await charger(classe); } catch (e) {
      if (j === jeton) { $('intro').textContent = `Impossible de charger les listes : ${e.message}.`; $('liste').innerHTML = $('butin').innerHTML = ''; $('ou-aller').hidden = true; }
      return;
    }
    if (j !== jeton) return;
    const sel = { ...suivi, classe, spec, niveau: n, faction, objectif: onglet, armureClasse, ...(ony && feuMax ? { feu: 'max' } : {}) };
    const c = E.choixBis(sel, d), a = suivi && c && E.analyserBis(sel, c);
    $('liste').classList.toggle('suivi', !!a);
    document.dispatchEvent(new CustomEvent('bis', { detail: { onglet, spec, niveau: n, suivi, analyse: a } }));
    $('armure-classe').textContent = `${E.armureDe(classe, n)} seulement`;
    if (!c) { $('intro').textContent = 'Pas de liste pour cette spécialisation.'; $('liste').innerHTML = ''; return; }
    const nomSpec = SPECS[classe][spec];
    document.title = `${suivi ? `${suivi.nom} · BiS ${t.nom}` : `BiS ${t.nom} ${A.CLASSES[classe].nom} ${nomSpec} ${n}`} · ${window.APart?.titre || 'Armurerie Forever'}`;
    const meme = (l) => l.pre && l.bis && l.pre.objet.id === l.bis.objet.id;
    const nMeme = c.lignes.filter(meme).length;
    $('intro').innerHTML = `<b>${esc(A.CLASSES[classe].nom)} ${esc(nomSpec)}</b>, niveau ${n} : ` + (ony
      ? `ce set d'avant les raids donne <b>${c.feu}</b> de résistance au feu, sans compter les totems, auras et potions.`
      : `<b>${nMeme}</b> emplacement${nMeme > 1 ? 's' : ''} sur ${c.lignes.length} ${t.deja[nMeme > 1 ? 1 : 0]}.`);
    const pr = E.priorites({ classe, spec, niveau: n, objectif: onglet, ...(ony && feuMax ? { feu: 'max' } : {}) }, onglet === 'jcj');
    $('priorites').innerHTML = `Statistiques recherchées, de la plus utile à la moins utile : ${[...pr.stats, ...pr.bonus].sort((a, b) => b.poids - a.poids).map((x) => `<b>${esc(x.nom)}</b>`).join(', ')}.`;
    const ou = onglet === 'raid' ? ouAller(c.lignes) : '';
    $('ou-aller').hidden = !ou;
    $('ou-aller').innerHTML = ou && `Où aller : ${ou}.`;
    if (ony) {
      $('intro-butin').textContent = c.butin.length ? "D'abord les objets de la liste raid de la spécialisation, puis ceux qui battent le meilleur objet d'avant les raids. Encadrés d'or : les meilleurs de leur emplacement, tous raids confondus."
        : "Rien dans son butin n'améliore cette spécialisation.";
      $('butin').innerHTML = c.butin.map(carteButin).join('');
      if (!a) $('liste').innerHTML = c.lignes.filter((l) => l.pre).map((l) => `<div class="ligne"><div class="slot">${esc(l.emplacementNom)}</div><div class="case large">${objetHtml(l.pre)}</div></div>`).join('');
    }
    const rows = ony ? '' : c.lignes.filter((l) => !diff || !meme(l)).map((l) => `<div class="ligne"><div class="slot">${esc(l.emplacementNom)}</div>`
      + (meme(l) ? `<div class="case large"><span class="identique">${t.identique}</span>${objetHtml(l.pre)}</div>`
        : caseHtml(l.pre, true) + caseHtml(l.bis, false, noteQuete(l))) + '</div>').join('');
    if (!ony) $('liste').innerHTML = `<div class="ligne entetes"><div>Emplacement</div><div class="pre">${t.titrePre}</div><div class="bis">${t.titreBis}</div></div>`
      + (rows || '<p class="vide">Aucun emplacement à améliorer.</p>');
    if (a) {
      $('label-differences').hidden = false; $('texte-differences').textContent = 'Seulement les emplacements à améliorer';
      const vus = a.lignes.filter((l) => l.pre || l.bis), xs = diff ? vus.filter(aGagner) : [...vus, ...E.lignesSansConseil(suivi, a.lignes)];
      $('intro').innerHTML = ony ? `Ce set d'avant les raids donne <b>${c.feu}</b> de résistance au feu, sans compter les totems, auras et potions.`
        : `Au niveau ${onglet === 'raid' ? 'du meilleur objet d\'avant les raids' : 'du pré-BiS'} ou mieux : <b>${vus.filter((l) => l.identiquePre || (!l.garde && l.horsDonjon >= 0.995)).length}</b> sur ${vus.length}. Au niveau du BiS : <b>${vus.filter((l) => !aGagner(l)).length}</b>.`;
      $('liste').innerHTML = `<div class="ligne entetes"><div>Emplacement</div><div>Porté</div><div class="pre">${ony ? 'Avant les raids' : t.titrePre}</div>${ony ? '' : `<div class="bis">${t.titreBis}</div>`}</div>`
        + (xs.map(ligneSuivi).join('') || '<p class="vide">Aucun emplacement à améliorer.</p>');
      $('liste').classList.toggle('a-deux', ony);
    }
    const s = c.sources || {};
    $('sources').innerHTML = `Sources : ${[s.bis && `<a href="${esc(s.bis)}" target="_blank" rel="noopener">ForeverBattlegrounds</a> (BiS JcJ par niveau)`,
      s.montee && `<a href="${esc(s.montee)}" target="_blank" rel="noopener">Timesaver</a> (équipement de montée et pré-raid)`,
      s.raid && `<a href="${esc(s.raid)}" target="_blank" rel="noopener">WoWTBC.gg</a> (liste raid de la spécialisation et butin des raids)`,
      '<a href="https://timesaver.gg/tools/wow-forever/upgrade-finder" target="_blank" rel="noopener">catalogue Timesaver</a> (objets hors listes et leurs sources)',
      '<a href="https://www.wowhead.com/forever" target="_blank" rel="noopener">Wowhead</a> (statistiques Forever des objets)'].filter(Boolean).join(', ')}. Listes mises à jour le ${esc(new Date(c.maj || d.maj).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }))}.`;
  }

  $('classe').addEventListener('change', () => { remplirSpecs(''); afficher(); });
  $('spec').addEventListener('change', afficher);
  $('niveau').addEventListener('change', afficher);
  $('differences').addEventListener('change', afficher);
  for (const id of ['faction', 'armure', 'feu']) {
    $(id).addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { bascule(id, b.dataset.v); afficher(); } });
  }
  choisirOnglet(onglet);
  window.Bis = {
    afficher,
    // Suivre un personnage (GET /api/combattants) : sa classe, sa spé, son niveau, et son équipement dans la colonne « Porté »
    suivre(p, spec) {
      suivi = p;
      $('classe').value = p.classe; remplirSpecs(spec || p.spec);
      $('niveau').value = Math.max(10, p.niveau); bascule('faction', /horde/i.test(p.faction || '') ? 'horde' : 'alliance');
      return afficher();
    },
  };
  if (!$('guilde')) afficher();
}());
