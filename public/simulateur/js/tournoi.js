/*
 * Tournoi hebdomadaire (tournoi.js du serveur) : chaque mercredi, tous les personnages suivis s'affrontent dans leur
 * tranche de niveau, chacun contre chacun, 40 duels simulés par match. Par tranche : le classement et la matrice des
 * matchs ; chaque case rejoue le match en cinématique (js/cinematique.js) avec les instantanés des combattants gardés
 * par le serveur et la graine de la semaine, donc les mêmes duels que le tournoi.
 * GET /api/tournois : les semaines de l'instance ; GET /api/tournois/<semaine> : une semaine avec les instantanés ;
 * POST /api/tournois/synchro : fiches relues et tournoi de la semaine rejoué (bouton « Synchroniser »).
 */
(function () {
  'use strict';
  const A = window.Arene;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const n1 = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const pc = (x) => `${Math.round(x * 100)}\u00a0%`; // espace insécable : « 99 % » jamais coupé en fin de ligne
  // « de Ohm Let » → « d'Ohm Let » (pas devant un h, muet ou aspiré selon le nom)
  const de = (nom) => (/^[aeiouàâäéèêëîïôöùûüœæ]/i.test(nom) ? `d'${nom}` : `de ${nom}`);
  const classeTaux = (x) => (x >= 0.55 ? 'bon' : x >= 0.45 ? 'moyen' : 'mauvais');
  const rangTexte = (r) => (r === 1 ? '1er' : `${r}e`);
  // « 1 match gagné », « 3 matchs gagnés » (0 et 1 au singulier)
  const accord = (n, un, plusieurs) => `${n} ${n > 1 ? plusieurs : un}`;
  const liste = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} et ${xs.at(-1)}` : xs[0] || '');
  const couleur = (classe) => (A.CLASSES[classe] ? A.CLASSES[classe].couleur : 'var(--muted)');
  const nomClasse = (p) => (A.CLASSES[p.classe] ? A.CLASSES[p.classe].nom : p.classeNom || p.classe || '');
  const pastille = (p) => `<span class="pastille" style="--cls:${couleur(p.classe)}"></span>`;

  // Instance : celle de l'adresse (?instance=, lien de l'armurerie), sinon celle que le serveur lit dans le cookie
  const params = new URLSearchParams(location.search);
  const INSTANCE = params.get('instance');
  const api = (chemin) => `../api/${chemin}${INSTANCE ? `?instance=${encodeURIComponent(INSTANCE)}` : ''}`;
  if (INSTANCE) $('retour').href = `/${encodeURIComponent(INSTANCE)}`;

  // Dates : « mercredi 9 décembre », l'année quand ce n'est pas celle d'aujourd'hui, « 1er » pour le premier du mois
  const anneeDe = (d, tz) => d.toLocaleDateString('fr-FR', { year: 'numeric', timeZone: tz });
  function dateLongue(d, tz) {
    const opts = { weekday: 'long', day: 'numeric', month: 'long', timeZone: tz };
    if (anneeDe(d, tz) !== anneeDe(new Date(), 'Europe/Paris')) opts.year = 'numeric';
    return d.toLocaleDateString('fr-FR', opts).replace(/(^|\s)1(?=\s)/, '$11er');
  }
  const estSemaine = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));
  const dateSemaine = (s) => dateLongue(new Date(`${s}T12:00:00Z`), 'UTC'); // le mercredi où elle commence
  const dateLecture = (iso) => dateLongue(new Date(iso), 'Europe/Paris');

  let vue = null;            // GET /api/tournois : { courante, semaines }
  let actuelle = null;       // semaine affichée
  const details = new Map(); // semaine -> promesse de GET /api/tournois/<semaine>
  let jeton = 0;             // change à chaque duel ouvert et à la fermeture : un calcul en retard est oublié

  // ------------------------------------------------------------ chargement
  function charger() {
    fetch(api('tournois'), { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((v) => {
        vue = v;
        // Synchronisation lancée ailleurs (autre onglet, autre joueur) : la page la suit
        if (v.synchro && !v.synchro.fin && !$('synchro').disabled) setTimeout(() => attendreSynchro(v.synchro.debut));
        const semaines = v.semaines || [];
        if (!semaines.length) {
          $('intro').hidden = true;
          const retour = INSTANCE ? `/${encodeURIComponent(INSTANCE)}` : '/';
          return message('Pas encore de tournoi pour cette instance. Il se joue chaque mercredi à partir de 9 h (heure de Paris), '
            + `à la lecture des fiches, entre les personnages suivis sur <a href="${esc(retour)}">l'armurerie</a>.`);
        }
        $('semaine').innerHTML = semaines.map((s) => `<option value="${esc(s.semaine)}">${esc(dateSemaine(s.semaine))}`
          + `${s.semaine === v.courante ? ' (cette semaine)' : ''}</option>`).join('');
        $('choix-semaine').hidden = semaines.length < 2;
        const voulue = params.get('semaine');
        const s = semaines.find((x) => x.semaine === voulue) || semaines[0];
        if (voulue && s.semaine !== voulue) {
          message(estSemaine(voulue) ? `Pas de tournoi la semaine du ${esc(dateSemaine(voulue))} pour cette instance : voici le plus récent.`
            : `Semaine « ${esc(voulue)} » inconnue : voici le tournoi le plus récent.`);
        } else if (!voulue && s.semaine !== v.courante) {
          message('Le tournoi de cette semaine n\'est pas encore joué : il le sera à la prochaine lecture des fiches. '
            + `Voici celui de la semaine du ${esc(dateSemaine(s.semaine))}.`);
        }
        afficher(s);
      })
      .catch(() => {
        $('intro').hidden = true;
        message('Impossible de lire les tournois (GET /api/tournois). Réessayez dans un instant.');
      });
  }
  function message(html) {
    $('message').innerHTML = html;
    $('message').hidden = false;
  }
  $('semaine').addEventListener('change', () => {
    const s = vue?.semaines.find((x) => x.semaine === $('semaine').value);
    if (!s) return;
    $('message').hidden = true;
    const p = new URLSearchParams(location.search);
    p.set('semaine', s.semaine);
    history.replaceState(null, '', `?${p}`);
    afficher(s);
  });

  // ------------------------------------------------------------ affichage
  function afficher(s) {
    actuelle = s;
    $('semaine').value = s.semaine;
    $('titre').textContent = `Tournoi de la semaine du ${dateSemaine(s.semaine)}`;
    $('intro').textContent = `${s.n} duels simulés par match, dans la spécialisation principale de chaque personnage, `
      + `avec l'équipement lu le ${dateLecture(s.joue)}.`;
    $('intro').hidden = false;
    $('tranches').innerHTML = s.tranches.map((t) => tranche(s, t)).join('');
  }

  function qui(p) {
    const src = p.portrait || (A.CLASSES[p.classe] ? `icones/${A.CLASSES[p.classe].icone}.jpg` : null);
    const img = src ? `<img src="${esc(src)}" alt="" width="24" height="24" loading="lazy" onerror="this.style.visibility='hidden'">` : '';
    const sous = [`${nomClasse(p)}${p.spec ? ` ${p.spec}` : ''}`.trim(), p.niveau ? `niv.\u00a0${p.niveau}` : ''].filter(Boolean).join(' · ');
    return `<div class="qui">${pastille(p)}${img}<div style="min-width:0"><span class="nom">${esc(p.nom)}</span>`
      + `${sous ? `<div class="sous">${esc(sous)}</div>` : ''}</div></div>`;
  }
  // En-têtes de la matrice : le prénom, ou le nom complet quand deux personnages de la tranche ont le même
  function courts(ps) {
    const prenoms = ps.map((p) => String(p.nom).split(' ')[0]);
    return prenoms.map((x, i) => (prenoms.indexOf(x) !== prenoms.lastIndexOf(x) ? ps[i].nom : x));
  }
  // Fiche lue un outil en main (canne à pêche) : arme du sac qui l'a remplacé pour se battre (sac.js, remplacerOutil)
  function noteOutil(p) {
    const quoi = (p.outil.sousType || 'outil').toLowerCase();
    const a = p.armesDuSac;
    if (!a) return `${p.nom} : fiche lue ${quoi} en main, aucune autre arme connue.`;
    const quand = a.vu ? `, ${a.gauche ? 'portés' : 'porté'} le ${new Date(a.vu).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', timeZone: 'Europe/Paris' })}` : '';
    const phrase = `${p.nom} : fiche lue ${quoi} en main, combat avec ${a.nom}${a.gauche ? ` et ${a.gauche}` : ''}${quand}`;
    return phrase.endsWith('.') ? phrase : `${phrase}.`; // « 5 déc. » finit déjà par un point
  }

  function tranche(s, t) {
    const id = `tranche-${t.tranche}`;
    const P = (cle) => s.persos[cle] || { nom: cle };
    const cl = t.classement;
    if (cl.length < 2) {
      const p = P(cl[0].cle);
      return `<section class="bloc tranche" aria-labelledby="${esc(id)}"><h2 id="${esc(id)}">Tranche ${esc(t.tranche)}</h2>
        <p class="palmares">${pastille(p)}<span><b>${esc(p.nom)}</b> est seul dans la tranche ${esc(t.tranche)} : pas de match cette semaine.</span></p></section>`;
    }
    const nuls = cl.some((l) => l.nuls);
    const duels = t.matchs.reduce((x, m) => x + m.victoires[0] + m.victoires[1] + m.nuls, 0);
    const taux = (l) => (l.duels ? l.victoires / l.duels : 0);

    // Vainqueur : seul premier (même règle que le serveur, qui l'inscrit au journal)
    const [premier, second] = cl;
    const tete = cl.filter((l) => l.rang === premier.rang);
    const palmares = second.rang !== premier.rang
      ? `${pastille(P(premier.cle))}<span>Vainqueur : <b>${esc(P(premier.cle).nom)}</b>, ${accord(premier.gagnes, 'match gagné', 'matchs gagnés')}`
        + ` sur ${cl.length - 1} et ${pc(taux(premier))} des duels.</span>`
      : `<span>Pas de vainqueur : ${liste(tete.map((l) => `<b>${esc(P(l.cle).nom)}</b>`))} finissent à égalité, avec autant de matchs`
        + ' et de duels gagnés.</span>';

    const lignes = cl.map((l) => {
      const x = taux(l);
      const bilan = nuls ? `${l.gagnes} – ${l.nuls} – ${l.perdus}` : `${l.gagnes} – ${l.perdus}`;
      const lu = [accord(l.gagnes, 'match gagné', 'matchs gagnés'), nuls ? accord(l.nuls, 'nul', 'nuls') : null, accord(l.perdus, 'perdu', 'perdus')]
        .filter(Boolean).join(', ');
      return `<tr${l.rang === 1 ? ' class="premier"' : ''}><td class="n rang">${rangTexte(l.rang)}</td><td>${qui(P(l.cle))}</td>`
        + `<td class="n"><span aria-hidden="true">${bilan}</span><span class="lecteur">${lu}</span></td>`
        + `<td title="${esc(`${accord(l.victoires, 'duel gagné', 'duels gagnés')} sur ${l.duels}`)}"><div class="duels ${classeTaux(x)}">`
        + `<div class="barre" aria-hidden="true"><i style="width:${Math.round(x * 100)}%"></i></div><span class="taux num">${pc(x)}</span></div></td></tr>`;
    }).join('');

    const cles = cl.map((l) => l.cle);
    const noms = courts(cles.map(P));
    const entete = `<tr><td></td>${cles.map((c, j) => `<th scope="col"><span aria-hidden="true">${esc(noms[j])}</span>`
      + `<span class="lecteur">${esc(P(c).nom)}</span></th>`).join('')}</tr>`;
    const corps = cles.map((x, i) => `<tr><th scope="row">${pastille(P(x))}<span aria-hidden="true">${esc(noms[i])}</span>`
      + `<span class="lecteur">${esc(P(x).nom)}</span></th>${cles.map((y) => {
        const m = x === y ? null : t.matchs.find((mm) => (mm.a === x && mm.b === y) || (mm.a === y && mm.b === x));
        if (!m) return '<td class="diag"><span aria-hidden="true">—</span></td>';
        const k = m.a === x ? 0 : 1;
        const [g, p] = [m.victoires[k], m.victoires[1 - k]];
        const n = g + p + m.nuls;
        const issue = g > p ? 'match gagné' : g < p ? 'match perdu' : 'match nul';
        const texte = `${P(x).nom} contre ${P(y).nom} : ${accord(g, 'duel gagné', 'duels gagnés')}, ${accord(p, 'perdu', 'perdus')}`
          + `${m.nuls ? `, ${accord(m.nuls, 'nul', 'nuls')}` : ''} sur ${n} (${issue})`;
        return `<td><button type="button" class="case ${classeTaux(n ? g / n : 0)}" data-moi="${esc(x)}" data-adv="${esc(y)}" `
          + `title="${esc(texte)}" aria-label="${esc(`Voir le duel ${texte}`)}">${pc(n ? g / n : 0)}</button></td>`;
      }).join('')}</tr>`).join('');

    const outils = cles.map(P).filter((p) => p.outil).map((p) => `<p class="note-outil">${esc(noteOutil(p))}</p>`).join('');
    return `<section class="bloc tranche" aria-labelledby="${esc(id)}">
      <div class="tranche-tete"><h2 id="${esc(id)}">Tranche ${esc(t.tranche)}</h2>
        <span class="discret">${cl.length} personnages · ${accord(t.matchs.length, 'match', 'matchs')} · ${duels} duels</span></div>
      <p class="palmares">${palmares}</p>
      <div class="volets">
        <div class="volet">
          <h3>Classement</h3>
          <div class="defile"><table class="classement">
            <caption class="lecteur">Classement de la tranche ${esc(t.tranche)}</caption>
            <thead><tr><th scope="col" class="n">Rang</th><th scope="col">Personnage</th>
              <th scope="col" class="n" title="${nuls ? 'Matchs gagnés – nuls – perdus' : 'Matchs gagnés – perdus'}">Matchs</th>
              <th scope="col">Duels gagnés</th></tr></thead>
            <tbody>${lignes}</tbody></table></div>
        </div>
        <div class="volet">
          <h3>Matchs</h3>
          <p class="aide">Part des duels gagnés par la ligne contre la colonne. Chaque case rejoue le match.</p>
          <div class="defile"><table class="matrice">
            <caption class="lecteur">Matchs de la tranche ${esc(t.tranche)} : part des duels gagnés par le personnage de la ligne contre celui de la colonne</caption>
            <thead>${entete}</thead><tbody>${corps}</tbody></table></div>
          <p class="cles" aria-hidden="true"><span><i class="bon"></i>55 % et plus</span><span><i class="moyen"></i>45 à 54 %</span><span><i class="mauvais"></i>moins de 45 %</span></p>
        </div>
      </div>${outils}
    </section>`;
  }

  // ------------------------------------------------------------ duel raconté
  // Les 40 duels du match se rejouent toujours dans l'ordre du tournoi (a, puis b : mêmes graines, mêmes issues). Vu du
  // côté de b, les issues s'inversent et le personnage de la ligne passe de l'autre côté (r.moi).
  const INVERSE = { victoire: 'defaite', defaite: 'victoire', nul: 'nul' };
  const retourner = (scenarios) => scenarios.map((x) => ({ ...x, issue: INVERSE[x.issue],
    representant: { ...x.representant, pvMoi: x.representant.pvAdv, pvAdv: x.representant.pvMoi } }))
    .sort((a, b) => b.n - a.n || (a.issue < b.issue ? -1 : 1));

  function detail(semaine) {
    if (!details.has(semaine)) {
      const p = fetch(api(`tournois/${semaine}`), { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))));
      p.catch(() => details.delete(semaine)); // réessayé au prochain duel
      details.set(semaine, p);
    }
    return details.get(semaine);
  }

  document.addEventListener('click', async (e) => {
    const b = e.target.closest('button.case');
    if (!b || !actuelle) return;
    const s = actuelle;
    const [x, y] = [b.dataset.moi, b.dataset.adv];
    const m = s.tranches.flatMap((t) => t.matchs).find((mm) => (mm.a === x && mm.b === y) || (mm.a === y && mm.b === x));
    if (!m) return;
    const [moi, adv] = [s.persos[x], s.persos[y]];
    const mon = ++jeton;
    $('duel-titre').textContent = `${moi.nom} contre ${adv.nom}`;
    $('duel-sous').textContent = '';
    $('duel-attente').textContent = 'Calcul des duels du match…';
    $('duel-attente').hidden = false;
    $('cine').hidden = true;
    if (!$('duel').open) $('duel').showModal();
    const d = await detail(s.semaine).catch(() => null);
    if (mon !== jeton) return;
    const [ca, cb] = [d?.combattants?.[m.a], d?.combattants?.[m.b]];
    if (!ca || !cb) {
      $('duel-attente').textContent = 'Impossible de lire les combattants de ce tournoi. Réessayez dans un instant.';
      return;
    }
    // On laisse le dialog s'afficher avant de rejouer le match
    setTimeout(() => {
      if (mon !== jeton) return;
      const retourne = m.a !== x; // le personnage de la ligne est b
      const scenarios = A.scenarios(ca, cb, s.n, s.graine);
      const gagnes = m.victoires[retourne ? 1 : 0];
      $('duel-attente').hidden = true;
      $('cine').hidden = false;
      window.Cinematique.montrer({
        moi: { nom: moi.nom, classe: moi.classe, sous: moi.spec || nomClasse(moi) },
        adv: { nom: adv.nom, classe: adv.classe, sous: adv.spec || nomClasse(adv) },
        scenarios: retourne ? retourner(scenarios) : scenarios,
        rejouer: (sc) => {
          const r = A.rejouer(ca, cb, sc, s.graine);
          if (retourne) r.moi = 1 - r.moi;
          return r;
        },
        surDuel: (r, sc) => montrerDuel(moi, r, sc, s.n, gagnes),
      });
    }, 30);
  });
  $('duel-fermer').addEventListener('click', () => $('duel').close());
  $('duel').addEventListener('click', (e) => { if (e.target === $('duel')) $('duel').close(); });
  $('duel').addEventListener('close', () => { jeton++; window.Cinematique.arreter(); });

  // Sous-titre du duel rejoué ; r.moi : côté du personnage de la ligne dans ce duel
  function montrerDuel(moi, r, sc, n, gagnes) {
    const m = r.moi;
    const issue = r.vainqueur == null ? 'Match nul' : `${r.vainqueur === m ? 'Victoire' : 'Défaite'} ${de(moi.nom)}`;
    $('duel-sous').textContent = `${issue} en ${n1.format(r.duree)} s${r.vainqueur != null ? `, il reste ${pc(r.pv[r.vainqueur])} des PV au vainqueur` : ''}. `
      + `Duel le plus typique de cette issue (${sc.n} duels sur ${n}) ; ${moi.nom} gagne ${pc(gagnes / n)} des duels du match.`
      + (r.ouvertures && r.ouvertures[m] ? ` Ouverture ${r.ouvertures[m] === 'camouflage' ? 'depuis le camouflage' : 'sans camouflage, déjà en félin'}.` : '');
  }

  // ------------------------------------------------------------ synchronisation manuelle
  // POST /api/tournois/synchro : le serveur relit toutes les fiches puis rejoue le tournoi de la semaine, en tâche de
  // fond ; la page suit `synchro` de GET /api/tournois toutes les 3 s, puis recharge les tournois.
  const bouton = $('synchro');
  function attendreSynchro(debut) {
    bouton.disabled = true;
    bouton.textContent = '⟳ Synchronisation…';
    message('Synchronisation : lecture de toutes les fiches, puis le tournoi de cette semaine est rejoué. Cela peut prendre une minute.');
    const suivre = () => fetch(api('tournois'), { cache: 'no-store' }).then((r) => r.json()).then((v) => {
      const s = v.synchro;
      if (!s || s.debut !== debut || !s.fin) return setTimeout(suivre, 3000);
      bouton.disabled = false;
      bouton.textContent = '⟳ Synchroniser';
      details.clear();
      params.delete('semaine');
      history.replaceState(null, '', params.size ? `?${params}` : location.pathname);
      $('message').hidden = true;
      charger();
      if (s.erreur) message(`Synchronisation interrompue : ${esc(s.erreur)}.`);
    }).catch(() => setTimeout(suivre, 3000));
    suivre();
  }
  bouton.addEventListener('click', () => {
    fetch(api('tournois/synchro'), { method: 'POST' })
      .then((r) => r.json().then((j) => ({ ok: r.ok, j })))
      .then(({ ok, j }) => (ok && j.synchro ? attendreSynchro(j.synchro.debut) : message(esc(j.error || 'Synchronisation refusée.'))))
      .catch(() => message('Impossible de lancer la synchronisation. Réessayez dans un instant.'));
  });

  charger();
})();
