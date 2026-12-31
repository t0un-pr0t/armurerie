/*
 * Comparateur d'objets : deux objets saisis à la main, chacun mis à la place de l'objet porté dans un
 * emplacement, pour un personnage de l'armurerie (GET /api/combattants). On compare la fiche obtenue
 * (conversion d'Equipement.profilObjets, la même que pour le pré-BiS et le BiS du simulateur), puis les
 * victoires contre chaque spécialisation, avec les mêmes tirages pour les deux objets (Arene.serie).
 */
(function () {
  'use strict';
  const A = window.Arene;
  const E = window.Equipement;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const nf = new Intl.NumberFormat('fr-FR');
  const n1 = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const pc = (x) => `${Math.round(x * 100)} %`;
  const pts = (x) => `${x >= 0 ? '+' : '−'}${n1.format(Math.abs(x * 100))} pts`;
  // Félin : la fiche est en forme humanoïde ; le félin ajoute Agilité + 2 × niveau (comme Arene.creerCombattant)
  const paFelin = (s) => s.pa + (s.agilite || 0) + 2 * moi.niveau;
  const druide = () => moi.classe === 'druide';
  const pause = () => new Promise((r) => setTimeout(r, 0));
  const moyenne = (xs) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : 0);

  // Armurerie à part (nav.js) : son API est sous sa racine, et le titre porte son nom
  const RACINE = window.APart?.racine || '';
  const N = 50;       // duels par spécialisation et par objet
  const GRAINE = 23;

  // Statistiques saisissables : clé Blizzard (ou armure / crit), libellé
  const CHAMPS = [
    ['STRENGTH', 'Force'], ['AGILITY', 'Agilité'], ['STAMINA', 'Endurance'], ['INTELLECT', 'Intelligence'], ['SPIRIT', 'Esprit'],
    ['ATTACK_POWER', 'Puiss. d\'attaque'], ['SPELL_DAMAGE_DONE', 'Puiss. des sorts'], ['armure', 'Armure'], ['crit', '% critique'],
  ];
  const ARMES = ['weapon', 'offHand', 'offhand', 'ranged'];
  // Exemple de départ : la question qui a fait naître la page
  const DEPART = {
    a: { nom: 'Arme à +32 puissance d\'attaque', ATTACK_POWER: 32 },
    b: { nom: 'Arme à +9 Force et +9 Agilité', STRENGTH: 9, AGILITY: 9 },
  };

  let persos = [];
  let moi = null;
  let jeton = 0;

  // ------------------------------------------------------------ chargement
  function message(html) {
    $('message').innerHTML = html;
    $('message').hidden = false;
  }
  fetch(`${RACINE}/api/combattants`, { cache: 'no-store' })
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
    .then((d) => {
      persos = (d.personnages || []).filter((p) => p && A.CLASSES[p.classe] && p.niveau && p.stats && p.stats.pv > 0 && Array.isArray(p.equipement))
        .sort((a, b) => b.niveau - a.niveau || a.nom.localeCompare(b.nom, 'fr'));
      if (!persos.length) return message(`Aucun personnage lisible dans l'armurerie pour l'instant. Ajoutez-en un sur <a href="${RACINE || '/'}">la page de l'armurerie</a>.`);
      $('choix').innerHTML = persos.map((p) => `<option value="${esc(p.cle)}">${esc(p.nom)} · ${esc(A.CLASSES[p.classe].nom)} · niv. ${p.niveau}</option>`).join('');
      const voulu = new URLSearchParams(location.search).get('perso');
      $('contenu').hidden = false;
      construireObjets();
      choisir(persos.find((x) => x.cle === voulu) || persos[0]);
    })
    .catch(() => message('Impossible de lire les personnages de l\'armurerie (GET /api/combattants). Réessayez dans un instant.'));

  $('choix').addEventListener('change', () => {
    const p = persos.find((x) => x.cle === $('choix').value);
    if (!p) return;
    history.replaceState(null, '', `?perso=${encodeURIComponent(p.cle)}`);
    choisir(p);
  });
  $('emplacement').addEventListener('change', () => { afficherPorte(); remplirArmes(); effacer(); });
  $('comparer').addEventListener('click', () => comparer().catch((e) => { if (e.message !== 'annulé') { console.error(e); $('etat').textContent = `Erreur : ${e.message}`; } }));

  // ------------------------------------------------------------ saisie
  function construireObjets() {
    $('objets').innerHTML = ['a', 'b'].map((k) => `
      <section class="objet ${k}" aria-label="Objet ${k.toUpperCase()}">
        <input class="nom" id="${k}-nom" value="${esc(DEPART[k].nom)}" aria-label="Nom de l'objet ${k.toUpperCase()}">
        <fieldset><legend>Statistiques</legend><div class="champs">
          ${CHAMPS.map(([c, nom]) => `<label class="champ">${esc(nom)}<input id="${k}-${c}" type="number" step="${c === 'crit' ? '0.1' : '1'}" inputmode="decimal" value="${DEPART[k][c] ?? ''}" placeholder="0"></label>`).join('')}
        </div></fieldset>
        <fieldset class="arme"><legend>Arme (vide : dégâts de l'arme portée)</legend><div class="champs">
          <label class="champ">Dégâts min<input id="${k}-min" type="number" min="0" step="1" inputmode="numeric"></label>
          <label class="champ">Dégâts max<input id="${k}-max" type="number" min="0" step="1" inputmode="numeric"></label>
          <label class="champ">Vitesse (s)<input id="${k}-vitesse" type="number" min="0.5" step="0.1" inputmode="decimal"></label>
        </div></fieldset>
      </section>`).join('');
    $('objets').addEventListener('input', effacer);
  }

  function choisir(p) {
    jeton++;
    moi = p;
    $('choix').value = p.cle;
    document.title = `${p.nom} · Comparateur d'objets · ${window.APart?.titre || 'Armurerie Forever'}`;
    // Emplacements portés (sans bijoux ni reliques, que le simulateur ne compte pas), l'arme en premier
    const portes = p.equipement.filter((o) => o.emplacement && !E.GARDES.includes(o.type));
    const emps = portes.map((o) => [o.emplacement, o.emplacementNom || o.emplacement]);
    if (!emps.some(([e]) => e === 'weapon')) emps.unshift(['weapon', 'Arme']);
    emps.sort((x, y) => (y[0] === 'weapon') - (x[0] === 'weapon'));
    const avant = $('emplacement').value;
    $('emplacement').innerHTML = emps.map(([e, nom]) => `<option value="${esc(e)}">${esc(nom)}</option>`).join('');
    $('emplacement').value = emps.some(([e]) => e === avant) ? avant : 'weapon';
    afficherPorte();
    remplirArmes();
    effacer();
  }

  const emplacement = () => $('emplacement').value;
  const porte = () => moi.equipement.find((o) => o.emplacement === emplacement()) || null;

  function texteObjet(o) {
    const t = [];
    if (o.arme) t.push(`${o.arme.min}-${o.arme.max} (${n1.format(o.arme.vitesse)} s, ${n1.format(o.arme.dps)} DPS)`);
    if (o.armure) t.push(`${o.armure} armure`);
    for (const [c, nom] of CHAMPS) if (o.stats && o.stats[c]) t.push(`${o.stats[c] < 0 ? '−' : '+'}${Math.abs(o.stats[c])} ${nom.toLowerCase()}`);
    for (const [k, v] of Object.entries(o.pct || {})) t.push(`+${n1.format(v)} % ${k}`);
    return t.join(' · ');
  }
  function afficherPorte() {
    const o = porte();
    $('porte').innerHTML = o
      ? `${o.icone ? `<img src="${esc(o.icone)}" alt="" loading="lazy">` : ''}<div><span class="discret">Porté :</span> <b><a ${Wowhead.lien(o)}>${esc(o.nom)}</a></b><div class="discret">${esc(texteObjet(o)) || 'sans statistique'}</div></div>`
      : '<span class="discret">Rien n\'est porté à cet emplacement.</span>';
  }
  // Dégâts d'arme pré-remplis avec ceux de l'arme portée : on ne change que ce qui diffère
  function remplirArmes() {
    const o = porte();
    const arme = ARMES.includes(emplacement()) || (o && o.arme);
    for (const k of ['a', 'b']) {
      document.querySelector(`.objet.${k} .arme`).hidden = !arme;
      $(`${k}-min`).value = o && o.arme ? o.arme.min : '';
      $(`${k}-max`).value = o && o.arme ? o.arme.max : '';
      $(`${k}-vitesse`).value = o && o.arme ? o.arme.vitesse : '';
    }
  }

  function lireObjet(k) {
    const o = porte();
    const nombre = (id) => { const v = Number(String($(id).value).replace(',', '.')); return Number.isFinite(v) ? v : 0; };
    const stats = {};
    for (const [c] of CHAMPS) if (c !== 'armure' && c !== 'crit' && nombre(`${k}-${c}`)) stats[c] = nombre(`${k}-${c}`);
    const objet = {
      emplacement: emplacement(), id: null, nom: $(`${k}-nom`).value.trim() || `Objet ${k.toUpperCase()}`,
      type: o ? o.type : ARMES.includes(emplacement()) ? (emplacement() === 'ranged' ? 'RANGED' : 'WEAPON') : null,
      qualite: 'RARE', stats, armure: nombre(`${k}-armure`),
      pct: nombre(`${k}-crit`) ? { crit: nombre(`${k}-crit`) } : undefined, arme: null,
    };
    const min = nombre(`${k}-min`), max = nombre(`${k}-max`), vitesse = nombre(`${k}-vitesse`);
    if (!$(`${k}-min`).closest('.arme').hidden && max > 0 && vitesse > 0) {
      objet.arme = { min: Math.min(min, max), max: Math.max(min, max), vitesse, dps: Math.round((min + max) / 2 / vitesse * 10) / 10 };
    }
    return objet;
  }
  // Le personnage avec cet objet à la place de l'objet porté
  function profilAvec(objet, k) {
    const q = E.profilObjets(moi, { pre: { [objet.emplacement]: { objet } } }, 'horsDonjon');
    q.cle = `${moi.cle}#${k}`;
    q.nom = `${moi.nom} (${objet.nom})`;
    return q;
  }

  // ------------------------------------------------------------ comparaison
  function effacer() {
    jeton++;
    for (const id of ['resultat', 'bloc-fiche', 'bloc-duels', 'barre']) $(id).hidden = true;
    $('etat').textContent = '';
    $('comparer').disabled = false;
  }

  async function comparer() {
    const j = ++jeton;
    const objets = { a: lireObjet('a'), b: lireObjet('b') };
    const profils = { a: profilAvec(objets.a, 'a'), b: profilAvec(objets.b, 'b') };
    afficherFiche(objets, profils);
    const types = A.adversairesTypes(moi.niveau);
    const taux = { a: [], b: [] };
    $('comparer').disabled = true;
    $('barre').hidden = false;
    $('bloc-duels').hidden = false;
    $('resultat').hidden = true;
    $('intro-duels').textContent = `${N} duels par spécialisation et par objet, au niveau ${moi.niveau}, avec les mêmes tirages pour les deux objets.`;
    const total = types.length * 2 * N;
    let fait = 0;
    for (const t of types) {
      for (const k of ['a', 'b']) {
        await pause();
        if (j !== jeton) throw new Error('annulé');
        taux[k].push(A.serie(profils[k], t, N, GRAINE).taux);
        fait += N;
        $('barre').value = fait / total;
        $('etat').textContent = `Simulation : ${nf.format(fait)} / ${nf.format(total)} duels…`;
      }
      afficherDuels(objets, types, taux);
    }
    $('etat').textContent = `${nf.format(total)} duels simulés.`;
    $('comparer').disabled = false;
    afficherVerdict(objets, profils, types, taux);
  }

  // ------------------------------------------------------------ affichage
  const nomA = (o) => `<span class="a">${esc(o.nom)}</span>`;
  const nomB = (o) => `<span class="b">${esc(o.nom)}</span>`;

  function afficherFiche(objets, profils) {
    const s0 = moi.stats, sa = profils.a.stats, sb = profils.b.stats;
    const dps = (s) => (s.arme && s.arme.vitesse ? (s.arme.min + s.arme.max) / 2 / s.arme.vitesse : null);
    const lignes = [
      ['Points de vie', (s) => s.pv, nf],
      ['Mana', (s) => s.mana, nf],
      ['Force', (s) => s.force, nf],
      ['Agilité', (s) => s.agilite, nf],
      ['Puissance d\'attaque', (s) => s.pa, nf],
      ...(druide() ? [['Puissance d\'attaque en félin', paFelin, nf]] : []),
      ['Critique', (s) => s.critique, n1, ' %'],
      ['Esquive', (s) => s.esquive, n1, ' %'],
      ['Armure', (s) => s.armure, nf],
      ['Puissance des sorts', (s) => s.puissanceSorts, nf],
      ...(druide() ? [] : [['Dégâts par seconde de l\'arme (avec la PA)', dps, n1]]),
    ].filter(([, f]) => [s0, sa, sb].some((s) => f(s))); // on cache ce qui vaut 0 partout
    const cellule = (v, ref, fmt, suf = '') => {
      if (v == null) return '<td class="n">—</td>';
      const d = v - (ref || 0);
      const ecart = Math.abs(d) >= 0.05 ? ` <span class="${d > 0 ? 'plus' : 'moins'}">(${d > 0 ? '+' : '−'}${fmt.format(Math.abs(d))})</span>` : '';
      return `<td class="n">${fmt.format(v)}${suf}${ecart}</td>`;
    };
    $('t-fiche').innerHTML = `<thead><tr><th></th><th class="n">Porté</th><th class="n a">${esc(objets.a.nom)}</th><th class="n b">${esc(objets.b.nom)}</th></tr></thead><tbody>${
      lignes.map(([nom, f, fmt, suf]) => `<tr><td>${esc(nom)}</td><td class="n">${f(s0) == null ? '—' : fmt.format(f(s0)) + (suf || '')}</td>${cellule(f(sa), f(s0), fmt, suf)}${cellule(f(sb), f(s0), fmt, suf)}</tr>`).join('')
    }</tbody>`;
    $('bloc-fiche').hidden = false;
  }

  function afficherDuels(objets, types, taux) {
    const ligne = (t, i) => {
      const a = taux.a[i], b = taux.b[i];
      const icone = A.CLASSES[t.classe] ? `<img src="/simulateur/icones/${esc(A.CLASSES[t.classe].icone)}.jpg" alt="" loading="lazy" onerror="this.style.visibility='hidden'">` : '';
      if (a == null || b == null) return `<tr><td><div class="qui">${icone}${esc(t.nom)}</div></td><td class="n">…</td><td class="n">…</td><td class="n">…</td></tr>`;
      const d = a - b;
      return `<tr><td><div class="qui">${icone}${esc(t.nom)}</div></td>
        <td class="n${a > b ? ' mieux' : ''}">${pc(a)}</td><td class="n${b > a ? ' mieux' : ''}">${pc(b)}</td>
        <td class="n ${Math.abs(d) < 0.005 ? '' : d > 0 ? 'plus' : 'moins'}">${pts(d)}</td></tr>`;
    };
    $('t-duels').innerHTML = `<thead><tr><th>Adversaire</th><th class="n a">${esc(objets.a.nom)}</th><th class="n b">${esc(objets.b.nom)}</th><th class="n">Écart A − B</th></tr></thead><tbody>${types.map(ligne).join('')}</tbody>`;
  }

  function afficherVerdict(objets, profils, types, taux) {
    const ma = moyenne(taux.a), mb = moyenne(taux.b);
    const diffs = taux.a.map((x, i) => x - taux.b[i]);
    const d = moyenne(diffs);
    // Incertitude de l'écart moyen : écarts appariés (mêmes tirages) d'une spécialisation à l'autre
    const sd = Math.sqrt(diffs.reduce((s, x) => s + (x - d) ** 2, 0) / Math.max(1, diffs.length - 1));
    const se = Math.max(sd / Math.sqrt(diffs.length), 0.5 / Math.sqrt(N * diffs.length));
    const gagnant = d > 0 ? objets.a : objets.b;
    const nom = d > 0 ? nomA : nomB;
    const mieux = diffs.filter((x) => (d > 0 ? x > 0.005 : x < -0.005)).length;
    $('verdict').innerHTML = Math.abs(d) < 2 * se
      ? `Les deux se valent : l'écart (${pts(Math.abs(d)).replace('+', '')}) est dans le bruit des duels : prenez celui qui vous plaît.`
      : `Prenez ${nom(gagnant)} : ${pts(Math.abs(d))} de victoires en moyenne, meilleur contre ${mieux} spécialisation${mieux > 1 ? 's' : ''} sur ${types.length}.`;
    $('chiffres').innerHTML = `
      <div class="chiffre a"><b>${pc(ma)}</b><span>victoires avec ${esc(objets.a.nom)}</span></div>
      <div class="chiffre b"><b>${pc(mb)}</b><span>victoires avec ${esc(objets.b.nom)}</span></div>
      <div class="chiffre"><b>± ${n1.format(se * 100)}</b><span>incertitude de l'écart (pts)</span></div>`;
    // Ce que chaque objet apporte à lui seul : comparé au même emplacement vide (mêmes dégâts d'arme)
    const vide = profilAvec({ ...objets.a, nom: 'vide', stats: {}, armure: 0, pct: undefined, arme: null }, 'vide').stats;
    const apport = (o, s) => {
      const x = druide()
        ? [`${signe(paFelin(s) - paFelin(vide))} de puissance d'attaque en félin (${signe(s.pa - vide.pa)} en ours)`, `${signe(s.critique - vide.critique, true)} de critique`]
        : [`${signe(s.pa - vide.pa)} de puissance d'attaque`, `${signe(s.critique - vide.critique, true)} de critique`];
      if (Math.abs(s.esquive - vide.esquive) >= 0.05) x.push(`${signe(s.esquive - vide.esquive, true)} d'esquive`);
      if (Math.round(s.armure - vide.armure)) x.push(`${signe(s.armure - vide.armure)} d'armure`);
      if (Math.round(s.pv - vide.pv)) x.push(`${signe(s.pv - vide.pv)} points de vie`);
      if (Math.round(s.puissanceSorts - vide.puissanceSorts)) x.push(`${signe(s.puissanceSorts - vide.puissanceSorts)} de puissance des sorts`);
      return `${o} apporte ${x.join(', ')}`;
    };
    const t = [`Pour votre ${esc(A.CLASSES[moi.classe].nom.toLowerCase())} de niveau ${moi.niveau}, ${apport(nomA(objets.a), profils.a.stats)} ; ${apport(nomB(objets.b), profils.b.stats)}.`];
    if (druide()) t.push('En félin, chaque point de Force donne 2 de puissance d\'attaque et chaque point d\'Agilité 1, plus du critique ; en ours, seule la Force en donne. Les dégâts de l\'arme ne comptent dans aucune des deux formes : seules ses statistiques jouent.');
    const va = E.valeurObjet(objets.a, moi), vb = E.valeurObjet(objets.b, moi);
    if (Math.abs(va - vb) >= 0.5) t.push(`Avec la pondération des listes BiS de votre spécialisation, ${va > vb ? nomA(objets.a) : nomB(objets.b)} vaut ${n1.format(Math.abs(va - vb))} point${Math.abs(va - vb) >= 2 ? 's' : ''} de caractéristique de plus.`);
    $('explication').innerHTML = t.join(' ');
    $('resultat').hidden = false;
  }
  const signe = (x, pct) => `${x >= 0 ? '+' : '−'}${pct ? n1.format(Math.abs(x)) + ' %' : nf.format(Math.round(Math.abs(x)))}`;
})();
