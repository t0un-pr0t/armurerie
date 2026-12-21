/*
 * Page BiS et pré-BiS : pour une classe, une spécialisation, un niveau et une faction, le meilleur
 * objet de chaque emplacement sans donjon (pré-BiS) et donjons compris (BiS). Les listes et le catalogue viennent de
 * data/bis/<classe>.json (outils/bis.js) ; le choix est celui du simulateur (Equipement.choixBis).
 * L'adresse garde la sélection : bis.html?classe=druide&spec=farouche&niveau=60&faction=horde (&jcj=0, &armure=1, &diff=1)
 * Raccourcis : les personnages de l'armurerie (GET /api/combattants) remplissent la sélection d'un clic.
 */
(function () {
  'use strict';
  const A = window.Arene;
  const E = window.Equipement;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const n1 = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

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
    ['BLOCK_VALUE', 'blocage'], ['SPELL_PENETRATION', 'pénétration des sorts'],
  ];
  const PCT = { crit: 'critique', toucher: 'toucher', esquive: 'esquive', critSorts: 'critique des sorts', toucherSorts: 'toucher des sorts' };
  const QUALITE_CLS = { POOR: 'q-mediocre', COMMON: 'q-commun', UNCOMMON: 'q-inhabituel', RARE: 'q-rare', EPIC: 'q-epique', LEGENDARY: 'q-legendaire' };

  const cache = {};
  const charger = (classe) => (cache[classe] = cache[classe] || fetch(`data/bis/${encodeURIComponent(classe)}.json`)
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

  // Boutons à deux choix (faction, pièces JcJ) : la valeur est celle du bouton enfoncé
  const bascule = (id, v) => { for (const b of $(id).children) b.setAttribute('aria-pressed', String(b.dataset.v === v)); };
  const valeur = (id) => [...$(id).children].find((b) => b.getAttribute('aria-pressed') === 'true')?.dataset.v;
  bascule('faction', /horde/i.test(q.get('faction') || '') ? 'horde' : 'alliance');
  bascule('jcj', q.get('jcj') === '0' ? '0' : '1');
  bascule('armure', q.get('armure') === '1' ? '1' : '0');
  $('differences').checked = q.get('diff') === '1';

  const niveau = () => Math.max(10, Math.min(60, Math.round(Number($('niveau').value) || 60)));

  // Raccourcis : les personnages suivis par l'armurerie (GET /api/combattants) ; un clic remplit la sélection
  let persos = [];
  function marquerPerso() {
    const n = niveau(), cl = $('classe').value, sp = $('spec').value, f = valeur('faction');
    for (const b of $('persos').children) {
      const p = persos[b.dataset.i];
      b.setAttribute('aria-pressed', String(p.classe === cl && p.specBis === sp && p.niveau === n && p.faction === f));
    }
  }
  fetch('../api/combattants', { cache: 'no-store' })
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
          + `<img src="${esc(p.portrait || `icones/${c.icone}.jpg`)}" alt="" loading="lazy" onerror="this.onerror=null;this.src='icones/${c.icone}.jpg'">`
          + `<span><b>${esc(p.nom.split(' ')[0])}</b><small>${esc(c.nom)} ${esc(spe.replace(/ \(.*\)/, ''))} · ${p.niveau}</small></span></button>`;
      }).join('');
      $('raccourcis').hidden = false;
      marquerPerso();
    })
    .catch(() => { /* sans armurerie, la page marche avec les menus */ });
  $('persos').addEventListener('click', (e) => {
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

  // Les mots courants des sources, écrites en anglais par les sites (les noms propres restent)
  const MOTS = [[/\bQuest reward: /g, 'Récompense de quête : '], [/\bQuest: /g, 'Quête : '], [/\bCrafted: /g, 'Artisanat : '], [/\bDrop: /g, 'Butin : '],
    [/\bVendor: /g, 'Marchand : '], [/, or the Auction House/g, ' ou hôtel des ventes'], [/\bPvP rank (\d+)/g, 'rang JcJ $1'], [/\bDrops in /g, 'Butin de '],
    [/\bBlacksmithing\b/g, 'Forge'], [/\bLeatherworking\b/g, 'Travail du cuir'], [/\bTailoring\b/g, 'Couture'], [/\bEngineering\b/g, 'Ingénierie'],
    [/\bAlchemy\b/g, 'Alchimie'], [/\bEnchanting\b/g, 'Enchantement'], [/\bJewelcrafting\b/g, 'Joaillerie']];
  // (hors des balises : les liens de quête gardent leur adresse)
  const sourceFr = (html) => html.split(/(<[^>]*>)/).map((x, i) => (i % 2 ? x : MOTS.reduce((t, [de, vers]) => t.replace(de, vers), x))).join('');

  function objetHtml(c, note = '') {
    const o = c.objet, classe = $('classe').value;
    const marques = [
      c.conseille && valeur('jcj') === '1' ? '<span class="marque liste" title="Objet de la liste BiS JcJ de ce niveau">liste JcJ</span>' : '',
      c.raid ? '<span class="marque donjon">raid</span>' : c.donjon ? '<span class="marque donjon">donjon</span>' : '',
      c.rang > 6 ? `<span class="marque donjon">rang JcJ ${c.rang}</span>` : '',
      E.armureLegere(o, classe, niveau()) ? `<span class="marque leger" title="Plus léger que l'armure de la classe (${E.armureDe(classe, niveau()).toLowerCase()}), mais meilleur pour cette spécialisation">${esc(o.sousType)}</span>` : '',
      c.classic ? '<span class="marque classic" title="Objet repris de Classic : sa présence dans Forever n\'est pas confirmée">classique</span>' : '',
    ].join('');
    const info = [o.sousType, o.niveauRequis ? `niveau ${o.niveauRequis}` : ''].filter(Boolean).join(' · ');
    return `<div class="objet">
      ${o.icone ? `<img src="${esc(o.icone)}" alt="" width="36" height="36" loading="lazy" onerror="this.style.visibility='hidden'">` : '<span></span>'}
      <div><a class="${QUALITE_CLS[o.qualite] || ''}" href="https://www.wowhead.com/forever/item=${o.id}" target="_blank" rel="noopener">${esc(o.nom)}</a> <span class="discret" style="font-size:12px">${esc(info)}</span></div>
      <div class="stats">${esc(statsTexte(o)) || '<span class="discret">Pas de statistiques : il vaut par son effet (voir l\'infobulle Wowhead)</span>'}</div>
      <div class="source">${marques}${sourceFr(E.sourceHtml(c.source, c.quete ?? c.lienQuete))}${c.origine === 'catalogue' ? ' · <span title="Objet du catalogue de Timesaver, absent des listes BiS de la classe">hors listes</span>' : c.origine && / \(autre spé\)/.test(c.origine) ? ' · liste d\'une autre spé' : ''}</div>${note}
    </div>`;
  }
  const col = (quoi) => `<div class="etiq-col ${quoi === 'Pré-BiS' ? 'pre' : 'bis'}">${quoi}</div>`;
  function caseHtml(c, quoi, note = '') {
    if (!c) return `<div class="case">${col(quoi)}<div class="vide">${quoi === 'Pré-BiS' ? 'rien hors donjon à ce niveau' : '—'}</div></div>`;
    return `<div class="case">${col(quoi)}${objetHtml(c, note)}</div>`;
  }

  let jeton = 0;
  async function afficher() {
    const j = ++jeton;
    const classe = $('classe').value, spec = $('spec').value, n = niveau(), faction = valeur('faction'), jcj = valeur('jcj') === '1', armureClasse = valeur('armure') === '1';
    const diff = $('differences').checked;
    history.replaceState(null, '', `?classe=${classe}&spec=${encodeURIComponent(spec)}&niveau=${n}&faction=${faction}${jcj ? '' : '&jcj=0'}${armureClasse ? '&armure=1' : ''}${diff ? '&diff=1' : ''}`);
    marquerPerso();
    let d;
    try { d = await charger(classe); } catch (e) {
      if (j === jeton) { $('intro').textContent = `Impossible de charger les listes : ${e.message}.`; $('liste').innerHTML = ''; }
      return;
    }
    if (j !== jeton) return;
    const c = E.choixBis({ classe, spec, niveau: n, faction, jcj, armureClasse }, d);
    $('armure-classe').textContent = `${E.armureDe(classe, n)} seulement`;
    if (!c) { $('intro').textContent = 'Pas de liste pour cette spécialisation.'; $('liste').innerHTML = ''; return; }
    const nomSpec = SPECS[classe][spec];
    document.title = `BiS ${A.CLASSES[classe].nom} ${nomSpec} ${n} · Armurerie Forever`;
    const meme = (l) => l.pre && l.bis && l.pre.objet.id === l.bis.objet.id;
    const nMeme = c.lignes.filter(meme).length;
    $('intro').innerHTML = `<b>${esc(A.CLASSES[classe].nom)} ${esc(nomSpec)}</b>, niveau ${n} : `
      + `<b>${nMeme}</b> emplacement${nMeme > 1 ? 's' : ''} sur ${c.lignes.length} ${nMeme > 1 ? 'ont' : 'a'} déjà leur meilleur objet hors donjon.`;
    const pr = E.priorites({ classe, spec, niveau: n });
    $('priorites').innerHTML = `Statistiques recherchées, de la plus utile à la moins utile : ${[...pr.stats, ...pr.bonus].sort((a, b) => b.poids - a.poids).map((x) => `<b>${esc(x.nom)}</b>`).join(', ')}.`;
    const rows = c.lignes.filter((l) => !diff || !meme(l)).map((l) => `<div class="ligne"><div class="slot">${esc(l.emplacementNom)}</div>`
      + (meme(l) ? `<div class="case large"><span class="identique">Pré-BiS et BiS</span>${objetHtml(l.pre)}</div>`
        : caseHtml(l.pre, 'Pré-BiS') + caseHtml(l.bis, 'BiS', noteQuete(l))) + '</div>').join('');
    $('liste').innerHTML = '<div class="ligne entetes"><div>Emplacement</div><div class="pre">Pré-BiS · sans donjon</div><div class="bis">BiS · donjons et raids compris</div></div>'
      + (rows || '<p class="vide">Tous les emplacements ont déjà leur meilleur objet hors donjon.</p>');
    const s = c.sources || {};
    $('sources').innerHTML = `Sources : ${[s.bis && `<a href="${esc(s.bis)}" target="_blank" rel="noopener">ForeverBattlegrounds</a> (BiS JcJ par niveau)`,
      s.montee && `<a href="${esc(s.montee)}" target="_blank" rel="noopener">Timesaver</a> (équipement de montée et pré-raid)`,
      '<a href="https://timesaver.gg/tools/wow-forever/upgrade-finder" target="_blank" rel="noopener">catalogue Timesaver</a> (objets hors listes et leurs sources)',
      '<a href="https://www.wowhead.com/forever" target="_blank" rel="noopener">Wowhead</a> (statistiques Forever des objets)'].filter(Boolean).join(', ')}. Listes mises à jour le ${esc(new Date(c.maj || d.maj).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }))}.`;
  }

  $('classe').addEventListener('change', () => { remplirSpecs(''); afficher(); });
  $('spec').addEventListener('change', afficher);
  $('niveau').addEventListener('change', afficher);
  $('differences').addEventListener('change', afficher);
  for (const id of ['faction', 'jcj', 'armure']) {
    $(id).addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { bascule(id, b.dataset.v); afficher(); } });
  }
  afficher();
}());
