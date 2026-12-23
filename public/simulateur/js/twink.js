/*
 * Page Twink 19 : les cinq meilleures combinaisons race / classe / spécialisation pour le champ de bataille 10-19, et
 * pour chacune le meilleur équipement du niveau 19 (Equipement.choixBis, comme la page BiS, données data/bis/<classe>.json),
 * ses compléments hors listes (pêche, ingénierie), ses enchantements et ses talents à 10 points.
 * L'adresse garde la sélection : twink.html?choix=mage&faction=horde
 */
(function () {
  'use strict';
  const A = window.Arene;
  const E = window.Equipement;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const n1 = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const NIVEAU = 19;
  const wh = (type, id, nom, cls = '') => `<a class="${cls}" href="https://www.wowhead.com/forever/fr/${type}=${id}" target="_blank" rel="noopener">${esc(nom)}</a>`;

  // Enchantements communs (guide de Mocha, patch 1.60.1)
  const PV = ['Tête', '+100 points de vie (arcanum de constitution inférieur)'];
  const PV_J = ['Jambes', '+100 points de vie (arcanum de constitution inférieur)'];
  const VITESSE = ['Pieds', 'Vitesse mineure (+8 % de vitesse de déplacement)'];

  // Les cinq, dans l'ordre. Raisons : notes DamageMeters (sur 100) et avis des guides twink (voir le pied de page).
  const TOP = [  // les 5, puis le voleur et le druide (horsTop)
    {
      cle: 'demoniste', classe: 'demoniste', spec: 'affliction', nomSpec: 'Affliction', role: 'Dégâts, contrôle',
      note: 82.4,
      race: 'Gnome', raceH: 'Mort-vivant',
      pourquoi: 'Le mieux noté à 19 : Corruption instantanée, peur et chasseur corrompu ou marcheur du Vide. Il use un soigneur seul et tient bien la défense de drapeau.',
      raceTxt: 'Gnome : Maître de l\'évasion pour sortir des racines et ralentissements, Eurêka ! (coûts réduits, dégâts accrus). Horde : Mort-vivant, Volonté des Réprouvés contre la peur, le charme et le sommeil.',
      talents: [['Corruption améliorée', '5/5'], ['Étreinte démoniaque', '5/5']],
      talents15: 'Avec 15 points : rien de plus d\'imposé, Affliction ou Démonologie selon le goût.',
      enchants: [PV, ['Cou', '+6 puissance des sorts'], ['Dos', '+5 à toutes les résistances'], ['Torse', '+4 à toutes les caractéristiques'],
        ['Poignets', '+16 puissance des sorts'], ['Mains', '+20 dégâts d\'ombre'], PV_J, VITESSE, ['Arme', '+65 puissance des sorts (bâton)']],
    },
    {
      cle: 'mage', classe: 'mage', spec: 'givre', nomSpec: 'Givre', role: 'Dégâts, contrôle',
      note: 80.9,
      race: 'Gnome', raceH: 'Mort-vivant',
      pourquoi: 'Nova de givre, Éclair de givre ralentissant, Métamorphose et Transfert : le meilleur contrôle de la tranche, et le meilleur pour ralentir un porteur de drapeau.',
      raceTxt: 'Gnome : Maître de l\'évasion contre les racines et ralentissements (les chasseurs, les autres mages), Eurêka ! pour le mana. Horde : Mort-vivant, Volonté des Réprouvés.',
      talents: [['Éclair de givre amélioré', '5/5'], ['Précision élémentaire', '2/3'], ['Morsure du givre', '3/3']],
      talents15: 'Avec 15 points : poursuivre dans Givre.',
      enchants: [PV, ['Cou', '+6 puissance des sorts'], ['Dos', '+5 à toutes les résistances'], ['Torse', '+10 Endurance'],
        ['Poignets', '+9 Endurance'], ['Mains', '+20 dégâts de givre'], PV_J, VITESSE, ['Arme', '+22 Intelligence (bâton)']],
    },
    {
      cle: 'chasseur', classe: 'chasseur', spec: 'precision', nomSpec: 'Précision', role: 'Dégâts à distance',
      note: 79.2,
      race: 'Nain', raceH: 'Orc',
      pourquoi: 'Les plus gros dégâts de la tranche, d\'après les guides twink : Visée, Trait de choc, et le familier en plus. Fort en attaque comme en défense de drapeau.',
      raceTxt: 'Nain : Forme de pierre (contre les saignements, poisons, maladies, et −10 % de dégâts physiques), Précision d\'artisan (+1 % de toucher). Horde : Orc, Fureur sanguinaire (+10 % de puissance d\'attaque) et Robustesse (étourdissements plus courts).',
      talents: [['Œil de faucon', '3/3'], ['Trait de choc amélioré', '5/5'], ['Efficacité', '2/5']],
      talents15: 'DamageMeters préfère Survie (10 points en Survie) ; le guide de Mocha, Précision.',
      enchants: [PV, ['Cou', '+5 Agilité'], ['Dos', '+5 Agilité'], ['Torse', '+4 à toutes les caractéristiques'],
        ['Mains', '+15 Agilité'], PV_J, VITESSE, ['Arme', '+22 Intelligence'], ['Main gauche', '+9 Intelligence']],
    },
    {
      cle: 'pretre', classe: 'pretre', spec: 'discipline', nomSpec: 'Discipline', role: 'Soins',
      note: null,
      race: 'Humain', raceH: 'Mort-vivant',
      pourquoi: 'Le meilleur soigneur de la tranche selon les guides twink : Mot de pouvoir : Bouclier, Rénovation, Cri psychique. Un bon prêtre fait gagner plus de parties qu\'un sixième attaquant.',
      raceTxt: 'Humain : Volonté de survivre pour sortir d\'un étourdissement (les voleurs), Perception contre le camouflage. Le Nain (Forme de pierre) se défend aussi. Horde : Mort-vivant, Volonté des Réprouvés.',
      talents: [['Disciplines jumelles', '3/5'], ['Spécialisation Baguette', '2/2'], ['Force mentale', '5/5']],
      talents15: 'Avec 15 points : Focalisation intérieure 1/1, Méditation 3/3, Résolution silencieuse 1/3.',
      enchants: [PV, ['Cou', '+11 soins, +4 dégâts des sorts'], ['Dos', '+5 à toutes les résistances'], ['Torse', '+4 à toutes les caractéristiques'],
        ['Poignets', '+24 soins, +8 dégâts des sorts'], ['Mains', '+35 soins, +12 dégâts des sorts'], PV_J, VITESSE, ['Arme', '+100 soins, +34 dégâts des sorts (bâton)']],
      noteDM: 'DamageMeters note l\'Ombre 80,2 ; les guides twink lui préfèrent le soin.',
    },
    {
      cle: 'paladin', classe: 'paladin', spec: 'vindicte', nomSpec: 'Vindicte', role: 'Mêlée, soutien',
      note: 79.6,
      race: 'Humain', raceH: null,
      pourquoi: 'Solide et difficile à tuer : plaques et mailles, Bénédiction de protection, Marteau de la justice, soins d\'appoint. Il frappe fort avec une arme à deux mains et Sceau d\'autorité.',
      raceTxt: 'Humain : Volonté de survivre (sortir d\'un étourdissement) et Impitoyable (+1 % de critique). Le Nain (Forme de pierre) est l\'autre choix.',
      talents: [['Bénédiction', '5/5'], ['Jugement amélioré', '2/2'], ['Conviction', '3/3']],
      talents15: 'Avec 15 points : Sceau d\'autorité 1/1, Poursuite de la justice 2/2, Foi inébranlable 2/2.',
      enchants: [PV, ['Cou', '+5 Force'], ['Dos', '+5 à toutes les résistances'], ['Torse', '+4 à toutes les caractéristiques'],
        ['Poignets', '+9 Endurance'], ['Mains', '+15 Force'], PV_J, ['Pieds', '+7 Endurance avec Poursuite de la justice 2/2, sinon Vitesse mineure'],
        ['Arme', 'Croisé, ou Arme ardente']],
    },
    // Juste derrière les cinq
    {
      cle: 'voleur', classe: 'voleur', spec: 'combat', nomSpec: 'Combat', role: 'Mêlée, ouverture',
      note: 78.9, horsTop: true,
      race: 'Humain', raceH: 'Mort-vivant',
      pourquoi: 'Le meilleur pour tuer un soigneur ou un porteur de drapeau isolé : Coup bas, Suriner, Coup de pied et deux armes du donjon des Mortemines. Le guide de Mocha le joue aux épées, avec des points en Combat.',
      raceTxt: 'Humain : Perception contre les autres voleurs et druides camouflés, Volonté de survivre pour sortir d\'un étourdissement. L\'Elfe de la nuit (Vivacité : +2 % de vitesse, +1 % d\'esquive, camouflage amélioré) se défend aussi. Horde : Mort-vivant, Volonté des Réprouvés.',
      talents: [['Réflexes éclair', '5/5'], ['Précision', '5/5']],
      talents15: 'Avec 15 points : Suriner amélioré 3/3 et Attaque pernicieuse améliorée 2/2.',
      noteDM: 'La note DamageMeters (78,9) est celle de Finesse : même équipement, Lame de l\'Assassin en main droite.',
      enchants: [PV, ['Cou', '+5 Agilité'], ['Dos', '+5 Agilité'], ['Torse', '+4 à toutes les caractéristiques'],
        ['Poignets', '+9 Endurance, ou +9 Agilité'], ['Mains', '+15 Agilité'], PV_J, VITESSE,
        ['Arme', 'Vol de vie'], ['Main gauche', '+15 Agilité']],
    },
    {
      cle: 'druide', classe: 'druide', spec: 'restauration', nomSpec: 'Restauration', role: 'Porteur de drapeau, soins',
      note: 69.7, horsTop: true,
      race: 'Elfe de la nuit', raceH: null,
      pourquoi: 'Le meilleur porteur de drapeau : forme de voyage pour courir, ours pour encaisser, changement de forme pour sortir des ralentissements, et ses propres soins. Faible en dégâts, d\'où sa note.',
      raceTxt: 'Elfe de la nuit : Vivacité (+2 % de vitesse permanente, cumulée avec l\'enchantement de vitesse), Lumière d\'Élune (+10 % de critique pendant 15 s) et Camouflage dans l\'ombre.',
      talents: [['Furie', '5/5'], ['Naturaliste', '5/5']],
      talents15: 'Avec 15 points : Focalisation de la nature 5/5. Pour porter le drapeau, prendre de l\'Endurance partout (Jambières du sombre rituel, bottes de Nat Pagle).',
      noteDM: 'Furie : chaque changement de forme rend de la rage ou de l\'énergie ; le changement de forme lui-même sort des ralentissements et des racines.',
      enchants: [PV, ['Cou', '+11 soins, +4 dégâts des sorts'], ['Dos', '+5 à toutes les résistances'], ['Torse', '+10 Endurance'],
        ['Poignets', '+9 Endurance'], ['Mains', '+35 soins, +12 dégâts des sorts'], PV_J, VITESSE,
        ['Arme', '+100 soins, +34 dégâts des sorts (bâton)']],
    },
  ];

  // Compléments que les listes ne donnent pas (guide de Mocha) : la pêche de Strangleronce et l'ingénierie
  const COMPLEMENTS = [
    { id: 19972, nom: 'Chapeau du pêcheur chanceux', emplacement: 'Tête', stats: '+15 Endurance', source: 'Concours de pêche de Strangleronce (Poisson-ange de Keefer), pêche 1 requise' },
    { id: 19969, nom: 'Bottes de pêche extrême de Nat Pagle', emplacement: 'Pieds', stats: '+12 Endurance', source: 'Concours de pêche de Strangleronce (Rayé bleu de Brownell). À la place des bottes de la liste pour un porteur de drapeau ou contre les voleurs.' },
    { id: 4381, nom: 'Recombobulateur mineur', emplacement: 'Bijou', stats: 'Dissipe une métamorphose, rend 254 à 423 points de vie', source: 'Ingénierie 140 requise : à la place de la Longue-vue de Mirette' },
  ];

  // ------------------------------------------------------------ le top 5
  $('top').innerHTML = TOP.map((t, i) => {
    const c = A.CLASSES[t.classe];
    return `<article class="choix" style="--c:${c.couleur}">
      <div class="tete">
        <span class="rang">${t.horsTop ? '+' : i + 1}</span>
        <img src="icones/${c.icone}.jpg" alt="" width="40" height="40">
        <div><h3>${esc(t.race)} ${esc(c.nom.toLowerCase())} ${esc(t.nomSpec)}</h3>
        <small>${esc(t.role)}${t.note ? ` · note DamageMeters ${n1.format(t.note)}` : ''}${t.raceH ? ` · Horde : ${esc(t.raceH.toLowerCase())}` : ' · Alliance'}</small></div>
      </div>
      <p>${esc(t.pourquoi)}</p>
      <p class="discret">${esc(t.raceTxt)}</p>
      ${t.noteDM ? `<p class="discret">${esc(t.noteDM)}</p>` : ''}
      <p class="talents"><b>Talents à 10 points</b> : ${t.talents.map(([n, r]) => `${esc(n)} ${r}`).join(', ')}.</p>
      <button type="button" data-cle="${t.cle}">Voir l'équipement</button>
    </article>`;
  }).join('');

  // ------------------------------------------------------------ l'équipement
  const q = new URLSearchParams(location.search);
  let courant = TOP.some((t) => t.cle === q.get('choix')) ? q.get('choix') : TOP[0].cle;
  let faction = /horde/i.test(q.get('faction') || '') ? 'horde' : 'alliance';

  $('onglets').innerHTML = TOP.map((t, i) => `<button type="button" data-cle="${t.cle}">${t.horsTop ? '+' : i + 1} · ${esc(A.CLASSES[t.classe].nom)} ${esc(t.nomSpec)}</button>`).join('');
  const marquer = () => {
    for (const b of $('onglets').children) b.setAttribute('aria-pressed', String(b.dataset.cle === courant));
    for (const b of $('faction').children) b.setAttribute('aria-pressed', String(b.dataset.v === faction));
  };

  const STATS = [
    ['STAMINA', 'Endurance'], ['STRENGTH', 'Force'], ['AGILITY', 'Agilité'], ['INTELLECT', 'Intelligence'], ['SPIRIT', 'Esprit'],
    ['ATTACK_POWER', 'PA'], ['HUMANOID_ATTACK_POWER', 'PA contre les humanoïdes'], ['SPELL_DAMAGE_DONE', 'dégâts des sorts'], ['SPELL_HEALING_DONE', 'soins'],
    ['FIRE_SPELL_DAMAGE', 'dégâts de feu'], ['FROST_SPELL_DAMAGE', 'dégâts de givre'], ['SHADOW_SPELL_DAMAGE', "dégâts d'ombre"],
    ['MANA_REGENERATION', 'mana/5 s'], ['HEALTH_REGEN', 'vie/5 s'], ['DEFENSE_SKILL_RATING', 'défense'],
  ];
  const PCT = { crit: 'critique', toucher: 'toucher', esquive: 'esquive', critSorts: 'critique des sorts', toucherSorts: 'toucher des sorts' };
  const QUALITE_CLS = { POOR: 'q-mediocre', COMMON: 'q-commun', UNCOMMON: 'q-inhabituel', RARE: 'q-rare', EPIC: 'q-epique', LEGENDARY: 'q-legendaire' };
  function statsTexte(o) {
    const t = [];
    if (o.arme) t.push(`${n1.format(o.arme.dps)} DPS`);
    if (o.armure) t.push(`${o.armure} armure`);
    for (const [k, nom] of STATS) if (o.stats && o.stats[k]) t.push(`${o.stats[k] < 0 ? '−' : '+'}${Math.abs(o.stats[k])} ${nom}`);
    for (const [k, v] of Object.entries(o.pct || {})) t.push(`+${v} % ${PCT[k] || k}`);
    return t.join(' · ');
  }
  function objetHtml(c) {
    const o = c.objet;
    const info = [o.sousType, o.niveauRequis ? `niveau ${o.niveauRequis}` : ''].filter(Boolean).join(' · ');
    const marque = c.raid ? '<span class="marque donjon">raid</span>' : c.donjon ? '<span class="marque donjon">donjon</span>' : '';
    return `<div class="objet">
      ${o.icone ? `<img src="${esc(o.icone)}" alt="" width="36" height="36" loading="lazy" onerror="this.style.visibility='hidden'">` : '<span></span>'}
      <div><a class="${QUALITE_CLS[o.qualite] || ''}" href="https://www.wowhead.com/forever/fr/item=${o.id}" target="_blank" rel="noopener">${esc(o.nom)}</a> <span class="discret petit">${esc(info)}</span></div>
      <div class="stats">${esc(statsTexte(o))}</div>
      <div class="source">${marque}${E.sourceHtml(c.source, c.quete ?? c.lienQuete)}</div>
    </div>`;
  }

  const cache = {};
  const charger = (classe) => (cache[classe] = cache[classe] || fetch(`data/bis/${encodeURIComponent(classe)}.json`)
    .then((r) => { if (!r.ok) throw new Error(`listes introuvables (${r.status})`); return r.json(); }));

  let jeton = 0;
  async function afficher() {
    const j = ++jeton;
    const t = TOP.find((x) => x.cle === courant);
    history.replaceState(null, '', `?choix=${t.cle}${faction === 'horde' ? '&faction=horde' : ''}`);
    marquer();
    let d;
    try { d = await charger(t.classe); } catch (e) {
      if (j === jeton) $('liste').innerHTML = `<p class="vide">Impossible de charger les listes : ${esc(e.message)}.</p>`;
      return;
    }
    if (j !== jeton) return;
    const c = E.choixBis({ classe: t.classe, spec: t.spec, niveau: NIVEAU, faction, jcj: true }, d);
    if (!c) { $('liste').innerHTML = '<p class="vide">Pas de liste pour cette spécialisation.</p>'; return; }
    const nom = `${A.CLASSES[t.classe].nom} ${t.nomSpec}`;
    $('titre-equipement').textContent = `${nom}, niveau ${NIVEAU}`;
    const lignes = c.lignes.filter((l) => l.bis || l.pre);
    $('liste').innerHTML = '<div class="ligne entetes"><div>Emplacement</div><div>Meilleur objet</div><div>Sans donjon</div></div>'
      + lignes.map((l) => {
        // Main gauche vide au BiS : l'arme est à deux mains ; l'objet sans donjon va avec une arme à une main
        if (!l.bis) {
          return `<div class="ligne"><div class="slot">${esc(l.emplacementNom)}</div><div class="case"><span class="vide">rien : l'arme est à deux mains</span></div>`
            + `<div class="case alt">${objetHtml(l.pre)}</div></div>`;
        }
        const meilleur = l.bis;
        const meme = l.pre && l.pre.objet.id === meilleur.objet.id;
        return `<div class="ligne"><div class="slot">${esc(l.emplacementNom)}</div><div class="case">${objetHtml(meilleur)}</div>`
          + `<div class="case alt">${meme ? '<span class="identique">le même</span>' : l.pre ? objetHtml(l.pre) : '<span class="vide">rien hors donjon</span>'}</div></div>`;
      }).join('');
    $('complements').innerHTML = COMPLEMENTS.map((o) => `<li><b>${esc(o.emplacement)}</b> : ${wh('item', o.id, o.nom, 'q-epique')} (${esc(o.stats)}). <span class="discret">${esc(o.source)}</span></li>`).join('');
    $('enchants').innerHTML = t.enchants.map(([e, v]) => `<tr><td>${esc(e)}</td><td>${esc(v)}</td></tr>`).join('');
    $('talents').innerHTML = `${t.talents.map(([n, r]) => `<b>${esc(n)}</b> ${r}`).join(', ')}. ${esc(t.talents15)}`;
    const s = c.sources || {};
    $('sources-liste').innerHTML = s.bis ? `Liste de départ : <a href="${esc(s.bis)}" target="_blank" rel="noopener">ForeverBattlegrounds</a> (BiS JcJ de la tranche 19), comparée au catalogue de Forever avec les statistiques Wowhead, comme sur la page <a href="bis.html?classe=${t.classe}&spec=${t.spec}&niveau=${NIVEAU}&faction=${faction}">BiS et pré-BiS</a>.` : '';
  }

  $('top').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-cle]'); if (!b) return;
    courant = b.dataset.cle; afficher();
    $('equipement').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  $('onglets').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { courant = b.dataset.cle; afficher(); } });
  $('faction').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { faction = b.dataset.v; afficher(); } });
  afficher();
}());
