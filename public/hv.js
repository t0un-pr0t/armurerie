// Hôtel des ventes : prix des objets suivis par l'instance (serveur : hv.js à la racine, données Umbral Market).
// Le bloc est dans la grille des personnages (#list) : app.js le laisse en place quand il redessine les cartes,
// le champ d'ajout garde le focus. Une armurerie à part (a-part.js) lui donne sa propre page. Utilise esc, ago et api de
// commun.js.
'use strict';

(() => {
  const bloc = document.getElementById('hv');
  if (!bloc) return;

  const HEURE = 3600;
  const POLL_MS = 5 * 60 * 1000; // le serveur relit les prix une fois par publication horaire
  const FACTIONS = { ALLIANCE: 'Alliance', HORDE: 'Horde' };
  const L = 140, H = 36, M = 6; // courbe : largeur, hauteur, marge (point final et son anneau)

  bloc.innerHTML = `
    <div class="tete">
      <h2 id="hv-titre">Hôtel des ventes</h2>
      <span class="sous" id="hv-sous"></span>
    </div>
    <form class="hv-ajout" id="hv-ajout">
      <input id="hv-objet" required autocomplete="off" maxlength="300" placeholder="N° d'objet, lien Wowhead ou nom anglais"
        aria-label="Objet à suivre : numéro, lien Wowhead ou Umbral Market, ou nom anglais"
        title="Numéro (7080), lien d'une page d'objet Wowhead ou Umbral Market, ou nom anglais exact (Essence of Water)">
      <button type="submit">Suivre</button>
      <span class="compte" id="hv-compte"></span>
    </form>
    <p class="hv-erreur" id="hv-erreur" role="alert" hidden></p>
    <div class="hv-tableau" id="hv-tableau"><p class="msg">Chargement…</p></div>
    <p class="hv-note">Actuel : valeur marchande, moyenne des 15 % d'unités les moins chères du dernier relevé ; « dès » :
      prix unitaire le plus bas. Colonnes 4 h à 96 h : moyenne de la valeur marchande, un relevé par heure ; ▲ ▼ : prix
      actuel au-dessus ou au-dessous de cette moyenne. Heures · 7 j : heures de Paris où l'objet est en moyenne le moins
      cher (▼) et le plus cher (▲), par rapport aux 24 h qui entourent chaque relevé ; affichées seulement quand elles
      reviennent d'un jour à l'autre plus nettement que le hasard (sinon « pas de cycle »). Prix relus à chaque
      publication de l'hôtel des ventes par Blizzard, environ une fois par heure.</p>
    <div class="hv-bulle" id="hv-bulle" aria-hidden="true" hidden></div>
    <span class="lecteur" id="hv-annonce" aria-live="polite"></span>`;
  const sous = bloc.querySelector('#hv-sous');
  const form = bloc.querySelector('#hv-ajout');
  const champ = bloc.querySelector('#hv-objet');
  const compte = bloc.querySelector('#hv-compte');
  const ligneErreur = bloc.querySelector('#hv-erreur');
  const tableau = bloc.querySelector('#hv-tableau');
  const bulle = bloc.querySelector('#hv-bulle');
  const annonce = bloc.querySelector('#hv-annonce');

  const erreur = (msg) => { ligneErreur.textContent = msg || ''; ligneErreur.hidden = !msg; };

  // Cuivre -> « 6 po 72 pa » (arrondi à la pièce d'argent dès 1 po), « 74 pa 40 pc », « 40 pc ». exact : sans arrondi.
  function argent(c, exact = false) {
    if (c == null) return '—';
    let r = Math.round(c);
    if (!exact && r >= 10000) r = Math.round(r / 100) * 100;
    const morceaux = [[Math.floor(r / 10000), 'po'], [Math.floor(r / 100) % 100, 'pa'], [r % 100, 'pc']]
      .filter(([n], i, t) => n || (i === 2 && !t[0][0] && !t[1][0]))
      .map(([n, u]) => `${n.toLocaleString('fr-FR')} <i class="${u}">${u}</i>`);
    return `<span class="prix">${morceaux.join(' ')}</span>`;
  }
  const texteArgent = (c) => argent(c, true).replace(/<[^>]+>/g, '');
  const pourcent = (x) => {
    const v = Math.abs(x * 100);
    return `${x < 0 ? '−' : '+'}${v.toLocaleString('fr-FR', { maximumFractionDigits: v < 10 ? 1 : 0 })} %`;
  };
  const heure = (ts) => new Date(ts * 1000).toLocaleString('fr-FR', { weekday: 'short', hour: '2-digit', minute: '2-digit' });

  // Écart du prix actuel à la moyenne de la fenêtre : la flèche porte la couleur, le chiffre reste en couleur de texte
  function ecart(f) {
    if (f.ecart == null) return '';
    const sens = Math.abs(f.ecart) < 0.005 ? 'egal' : f.ecart > 0 ? 'hausse' : 'baisse';
    const titre = sens === 'egal' ? `Prix actuel au niveau de la moyenne sur ${f.heures} h (${pourcent(f.ecart)})`
      : `Prix actuel ${pourcent(f.ecart).slice(1)} ${sens === 'hausse' ? 'au-dessus' : 'au-dessous'} de la moyenne sur ${f.heures} h`;
    return `<small class="ecart ${sens}" title="${esc(titre)}"><b aria-hidden="true">${{ hausse: '▲', baisse: '▼', egal: '=' }[sens]}</b>
      ${sens === 'egal' ? '0 %' : pourcent(f.ecart)}</small>`;
  }

  const fenetre = (f) => {
    if (f.moyenne == null) return `<td class="fen vide" data-label="Moy. ${f.heures} h">—</td>`;
    const detail = `Moyenne sur ${f.heures} h : ${texteArgent(f.moyenne)} · de ${texteArgent(f.min)} à ${texteArgent(f.max)}`
      + ` · ${f.releves} relevé${f.releves > 1 ? 's' : ''}`;
    return `<td class="fen" data-label="Moy. ${f.heures} h"><span title="${esc(detail)}">${argent(f.moyenne)}</span>${ecart(f)}</td>`;
  };

  // Meilleures heures sur 7 jours, à l'heure de Paris (meilleuresHeures, hv.js du serveur) : montrées seulement quand
  // elles reviennent d'un jour à l'autre plus nettement que le hasard. Flèche colorée, texte en couleur de texte.
  function heures(o) {
    const h = o.heures;
    const td = (cls, titre, contenu) => `<td class="heures${cls}" data-label="Heures · 7 j" title="${esc(titre)}">${contenu}</td>`;
    if (!h) return td(' vide', "Moins de 4 jours de relevés : pas encore d'heures à donner", '—');
    if (!h.marque) {
      return td(' vide', `Sur ${h.jours} jours, les écarts d'une heure à l'autre ne sont pas plus nets que le hasard :`
        + " aucune heure ne revient d'un jour à l'autre", 'pas de cycle');
    }
    const titre = `Sur ${h.jours} jours, à l'heure de Paris : en moyenne ${pourcent(h.creux.ecart)} vers ${h.creux.heure} h`
      + ` et ${pourcent(h.pic.ecart)} vers ${h.pic.heure} h, par rapport aux 24 h qui entourent chaque relevé`;
    return td('', titre, `<small class="ecart baisse"><b aria-hidden="true">▼</b><span class="lecteur">Moins cher vers</span>
        <span class="h">${h.creux.heure} h</span> · ${pourcent(h.creux.ecart)}</small>
      <small class="ecart hausse"><b aria-hidden="true">▲</b><span class="lecteur">Plus cher vers</span>
        <span class="h">${h.pic.heure} h</span> · ${pourcent(h.pic.ecart)}</small>`);
  }

  // Courbe de la valeur marchande sur 96 h : trait coupé quand un relevé manque (heure sans vente), point sur le dernier.
  // geo garde la position de chaque relevé pour le survol et le clavier.
  const geo = new Map(); // id -> [[x, y, ts, mkt], …]
  function courbe(o) {
    const c = o.courbe || {};
    const fin = Date.parse(c.fin) / 1000;
    const debut = fin - 96 * HEURE;
    const pts = (c.points || []).filter(([t, v]) => t > debut && t <= fin && v > 0);
    if (!pts.length) return '<span class="vide">—</span>';
    const valeurs = pts.map((p) => p[1]);
    const bas = Math.min(...valeurs), haut = Math.max(...valeurs);
    const [lo, hi] = bas === haut ? [bas - 1, haut + 1] : [bas, haut];
    const px = pts.map(([t, v]) => [M + ((t - debut) / (fin - debut)) * (L - 2 * M), H - M - ((v - lo) / (hi - lo)) * (H - 2 * M), t, v]);
    geo.set(String(o.id), px);
    // Plus d'1 h 30 entre deux relevés : le trait reprend plus loin ; un relevé seul est un point (h0 et bout rond)
    let d = '';
    px.forEach(([x, y, t], i) => {
      const debutTrait = i === 0 || t - px[i - 1][2] > 1.5 * HEURE;
      const isole = debutTrait && (i === px.length - 1 || px[i + 1][2] - t > 1.5 * HEURE);
      d += `${debutTrait ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}${isole ? 'h0' : ''}`;
    });
    const [xf, yf, , vf] = px.at(-1);
    const resume = `Valeur marchande sur 96 h, de ${texteArgent(bas)} à ${texteArgent(haut)} ; dernier relevé ${texteArgent(vf)}.`
      + ' Flèches gauche et droite pour lire chaque relevé.';
    return `<svg class="spark" data-id="${o.id}" width="${L}" height="${H}" viewBox="0 0 ${L} ${H}" role="img" tabindex="0"
      aria-label="${esc(resume)}"><line class="repere" y1="1" y2="${H - 1}" visibility="hidden"/>
      <path class="trait" d="${d}"/><circle class="fin" cx="${xf.toFixed(1)}" cy="${yf.toFixed(1)}" r="4"/>
      <circle class="survol" r="4" visibility="hidden"/></svg>`;
  }

  function ligne(o) {
    const a = o.actuel;
    // Absent du dernier relevé : plus aucune unité en vente depuis (ou relevé pas encore intégré par Umbral Market)
    const absent = o.releve && o.publie && Date.parse(o.releve) < Date.parse(o.publie);
    const etat = !o.releve ? (o.lu ? 'Aucune vente sur 96 h' : 'Lecture en cours…')
      : absent ? `Aucune en vente · dernier relevé ${ago(o.releve)}`
      : `${a.qty.toLocaleString('fr-FR')} en vente`;
    const nomEn = o.nomEn && o.nomEn !== o.nom ? `${o.nomEn} · ` : '';
    return `<tr>
      <td class="objet"><a class="${esc(o.qualite || 'COMMON')}" href="${esc(o.lien)}" target="_blank" rel="noopener"
          data-wowhead="item=${o.id}&amp;domain=fr.forever" data-note="${esc(`${nomEn}clic : page Umbral Market`)}" title="${esc(`${nomEn}page Umbral Market`)}">${o.icone
          ? `<img src="${esc(o.icone)}" alt="" loading="lazy" onerror="this.style.visibility='hidden'">` : '<span class="img"></span>'}<span>${esc(o.nom)}</span></a>
        <small>${esc(etat)}</small>${o.erreur ? `<small class="err">Dernière lecture en échec : ${esc(o.erreur)}</small>` : ''}</td>
      <td class="actuel${absent ? ' ancien' : ''}" data-label="Actuel">${a
        ? `<b title="${esc(`Valeur marchande : ${texteArgent(a.mkt)}${absent ? ` (relevé ${heure(Date.parse(o.releve) / 1000)})` : ''}`)}">${argent(a.mkt)}</b>
          <small title="${esc(`Prix unitaire le plus bas : ${texteArgent(a.minp)}`)}">dès ${argent(a.minp)}</small>` : '—'}</td>
      ${o.fenetres.map(fenetre).join('')}
      <td class="courbe" data-label="Évolution 96 h">${courbe(o)}</td>
      ${heures(o)}
      <td class="retirer"><button type="button" class="del" data-retirer="${o.id}" title="Ne plus suivre"
        aria-label="${esc(`Ne plus suivre ${o.nom}`)}">✕</button></td></tr>`;
  }

  let vue = null;
  // doux : rafraîchissement automatique, remis à plus tard pendant la lecture d'une courbe (survol ou focus)
  function afficher(doux = false) {
    if (!vue) return;
    if (doux && (tableau.matches(':hover') || tableau.contains(document.activeElement))) return;
    const f = vue.maison.faction;
    const releve = vue.objets.map((o) => o.publie || o.releve).filter(Boolean).sort().at(-1);
    sous.innerHTML = `<span class="faction ${f === 'HORDE' ? 'horde' : 'alliance'}">${FACTIONS[f] || esc(f)}</span>
      · royaumes Normal · UE${releve ? ` · dernier relevé ${esc(ago(releve))}` : ''}
      · <a href="https://umbralmarket.com/forever" target="_blank" rel="noopener">Data by Umbral Market</a>`;
    const n = vue.objets.length;
    compte.textContent = `${n} objet${n > 1 ? 's' : ''} suivi${n > 1 ? 's' : ''} sur ${vue.max}`;
    bulle.hidden = true;
    geo.clear();
    tableau.innerHTML = n ? `<table>
      <thead><tr><th scope="col">Objet</th><th scope="col">Actuel</th>
        ${vue.fenetres.map((h) => `<th scope="col" title="Moyenne de la valeur marchande sur ${h} h">Moy. ${h} h</th>`).join('')}
        <th scope="col">Évolution 96 h</th>
        <th scope="col" title="Heures de Paris où l'objet est en moyenne le moins cher (▼) et le plus cher (▲) sur 7 jours">Heures · 7 j</th>
        <th scope="col"><span class="lecteur">Retirer</span></th></tr></thead>
      <tbody>${vue.objets.map(ligne).join('')}</tbody></table>`
      : '<p class="msg">Aucun objet suivi. Ajoutez-en un ci-dessus.</p>';
  }

  async function charger() {
    clearTimeout(charger.t);
    try { vue = await api('GET', '/api/hv'); erreur(''); afficher(true); }
    catch (e) { erreur(`Prix indisponibles : ${e.message}`); }
    // Objet pas encore lu (serveur qui démarre) : on réinterroge vite
    charger.t = setTimeout(charger, vue?.objets.some((o) => !o.lu) ? 5000 : POLL_MS);
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const bouton = form.querySelector('button');
    bouton.disabled = true;
    bouton.textContent = 'Recherche…';
    try {
      vue = await api('POST', '/api/hv', { objet: champ.value });
      champ.value = '';
      erreur('');
      afficher();
    } catch (err) { erreur(err.message); }
    finally { bouton.disabled = false; bouton.textContent = 'Suivre'; }
  });

  tableau.addEventListener('click', async (e) => {
    const b = e.target.closest('button[data-retirer]');
    if (!b) return;
    const o = vue?.objets.find((x) => String(x.id) === b.dataset.retirer);
    if (!confirm(`Ne plus suivre ${o?.nom || 'cet objet'} ?`)) return;
    b.disabled = true;
    try { vue = await api('DELETE', `/api/hv/${b.dataset.retirer}`); erreur(''); afficher(); }
    catch (err) { erreur(err.message); b.disabled = false; }
  });

  // Lecture de la courbe : réticule et bulle (valeur, puis heure) au survol, au toucher, ou au clavier une fois la
  // courbe sélectionnée (flèches, Début, Fin ; la valeur est alors annoncée aux lecteurs d'écran).
  function montrer(svg, i, annoncer = false) {
    const px = geo.get(svg.dataset.id);
    if (!px) return;
    i = Math.max(0, Math.min(px.length - 1, i));
    svg.dataset.i = i;
    const [x, y, t, v] = px[i];
    const repere = svg.querySelector('.repere'), point = svg.querySelector('.survol');
    repere.setAttribute('x1', x); repere.setAttribute('x2', x); repere.setAttribute('visibility', 'visible');
    point.setAttribute('cx', x); point.setAttribute('cy', y); point.setAttribute('visibility', 'visible');
    bulle.innerHTML = `<b>${argent(v)}</b><span>${esc(heure(t))}</span>`;
    bulle.hidden = false;
    const r = svg.getBoundingClientRect(), rb = bloc.getBoundingClientRect();
    const k = r.width / L;
    const demi = bulle.offsetWidth / 2;
    bulle.style.left = `${Math.max(demi + 4, Math.min(rb.width - demi - 4, r.left - rb.left + x * k))}px`;
    bulle.style.top = `${r.top - rb.top - 4}px`; // au-dessus de la courbe, sans la cacher
    if (annoncer) annonce.textContent = `${texteArgent(v)}, ${heure(t)}`;
  }
  function cacher(svg) {
    svg.querySelector('.repere')?.setAttribute('visibility', 'hidden');
    svg.querySelector('.survol')?.setAttribute('visibility', 'hidden');
    delete svg.dataset.i;
    bulle.hidden = true;
  }
  const plusProche = (svg, clientX) => {
    const px = geo.get(svg.dataset.id) || [];
    const r = svg.getBoundingClientRect();
    const x = ((clientX - r.left) / r.width) * L;
    let i = 0;
    px.forEach((p, j) => { if (Math.abs(p[0] - x) < Math.abs(px[i][0] - x)) i = j; });
    return i;
  };
  const courbeDe = (e) => e.target.closest?.('svg.spark');
  for (const type of ['pointermove', 'pointerdown']) {
    tableau.addEventListener(type, (e) => { const svg = courbeDe(e); if (svg) montrer(svg, plusProche(svg, e.clientX)); });
  }
  tableau.addEventListener('pointerout', (e) => {
    const svg = courbeDe(e);
    if (svg && !svg.contains(e.relatedTarget) && document.activeElement !== svg) cacher(svg);
  });
  tableau.addEventListener('focusin', (e) => {
    const svg = courbeDe(e);
    if (svg && svg.dataset.i == null) montrer(svg, (geo.get(svg.dataset.id)?.length ?? 1) - 1, true);
  });
  tableau.addEventListener('focusout', (e) => { const svg = courbeDe(e); if (svg) cacher(svg); });
  tableau.addEventListener('keydown', (e) => {
    const svg = courbeDe(e);
    if (!svg) return;
    const n = geo.get(svg.dataset.id)?.length || 0;
    const pas = { ArrowLeft: -1, ArrowRight: 1, Home: -n, End: n }[e.key];
    if (pas == null) return;
    e.preventDefault();
    montrer(svg, Number(svg.dataset.i ?? n - 1) + pas, true);
  });

  setInterval(() => afficher(true), 60 * 1000); // garde les « il y a » à jour
  charger();
})();
