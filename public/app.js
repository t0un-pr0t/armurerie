'use strict';

const $ = (s) => document.querySelector(s);
const list = $('#list');
// Blocs de la grille placés après les personnages, dans cet ordre : les traversées de l'Alliance (traversees.js, sur
// les deux dernières colonnes, en bas à droite des cartes) puis l'hôtel des ventes (hv.js, sur trois colonnes, dans
// la première place libre assez large : à côté des traversées quand la rangée en a cinq). Rangés dès maintenant,
// alors que le bloc de l'hôtel des ventes est encore vide.
const BLOCS = [window.Traversees?.element, $('#hv')].filter(Boolean);
list.append(...BLOCS);
const POLL_MS = 60 * 1000;
// Instance : chaque adresse (/labase, /mana&mascara) a sa propre liste de personnages
const INSTANCE = (() => { try { return decodeURIComponent(location.pathname.slice(1).replace(/\/$/, '')); } catch { return ''; } })() || 'labase';
const avecInstance = (url) => `${url}${url.includes('?') ? '&' : '?'}instance=${encodeURIComponent(INSTANCE)}`;

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ago = (iso) => {
  if (!iso) return '—';
  const s = Math.round((Date.now() - new Date(iso)) / 1000);
  if (s < 60) return "à l'instant";
  if (s < 3600) return `il y a ${Math.round(s / 60)} min`;
  if (s < 86400) return `il y a ${Math.round(s / 3600)} h`;
  return new Date(iso).toLocaleString('fr-FR');
};
// Statut de l'en-tête (dernier passage complet du serveur) : jamais de date complète, sa largeur reste courte
const relu = (iso) => {
  if (!iso) return 'Pas encore relu';
  const j = Math.floor((Date.now() - new Date(iso)) / 86400e3);
  return j >= 1 ? `Relu il y a ${j} j` : `Relu ${ago(iso)}`;
};
// Pied de carte : âge de la fiche telle que Blizzard l'a mise à jour (le plus souvent à la déconnexion du personnage),
// à distinguer de notre dernière lecture ; l'heure exacte en infobulle
const ficheBlizzard = (iso) => {
  const d = new Date(iso), s = (Date.now() - d) / 1000;
  if (Number.isNaN(s)) return '';
  // Insécable : sur une carte étroite, « fiche Blizzard » passe à la ligne, jamais « il y / a 3 h »
  const age = (s < 60 ? 'toute récente' : s < 86400 ? `d'${ago(iso)}` : `d'il y a ${Math.floor(s / 86400)} j`).replaceAll(' ', ' ');
  const quand = `${d.toLocaleDateString('fr-FR')} à ${d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`;
  return `&nbsp;· <span class="fiche" title="${esc(`Dernière mise à jour par Blizzard : ${quand} (le plus souvent quand le personnage se déconnecte)`)}">fiche Blizzard ${age}</span>`;
};
const nombre = (n) => Number(n || 0).toLocaleString('fr-FR');
// Spé choisie pour les améliorations de chaque personnage (pastilles au-dessus de l'équipement) : retenue dans ce
// navigateur, rien quand c'est celle que propose le serveur (ameliorations.defaut), qui peut alors changer
const SPE = 'armurerie:spe:';
const spesChoisies = new Map(); // relu en premier : la valeur vaut même si le stockage du navigateur est indisponible
const speChoisie = (cle) => {
  if (spesChoisies.has(cle)) return spesChoisies.get(cle);
  try { return localStorage.getItem(SPE + cle); } catch { return null; }
};
const choisirSpe = (cle, id) => {
  spesChoisies.set(cle, id);
  try { if (id) localStorage.setItem(SPE + cle, id); else localStorage.removeItem(SPE + cle); } catch { /* stockage indisponible */ }
};
// « Discipline ou Sacré », « Assassinat, Combat ou Finesse »
const ou = (noms) => (noms.length > 1 ? `${noms.slice(0, -1).join(', ')} ou ${noms.at(-1)}` : noms[0] || '');
// Factions JcJ de chaque champ de bataille (id de l'armurerie sans « the- » en tête) : Alliance, Horde
const FACTIONS_CHAMPS = {
  arathi: ['league-of-arathor', 'defilers'],
  goulet: ['silverwing-sentinels', 'warsong-outriders'],
  sombrelance: ['theramore-expeditionary-force', 'darkspear-raiders'],
};

function showError(msg) {
  const el = $('#error');
  el.textContent = msg || '';
  el.hidden = !msg;
}

async function api(method, url, body) {
  const res = await fetch(avecInstance(url), {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Erreur ${res.status}`);
  return data;
}

function card(c) {
  const p = c.profile;
  const title = `${esc(c.name)} ${esc(c.surname)}`;
  const foot = (extra = '') => `
    <div class="foot">
      ${extra}<span class="grow">${c.refreshing ? '<span class="spin">⟳</span> mise à jour…'
        : `Lu ${ago(c.fetchedAt || c.attemptedAt)}${p?.armoryUpdatedAt ? ficheBlizzard(p.armoryUpdatedAt) : ''}`}</span>
      <button data-act="refresh" data-key="${esc(c.key)}" title="Réactualiser">⟳</button>
      <button class="del" data-act="delete" data-key="${esc(c.key)}" title="Retirer">✕</button>
    </div>`;

  if (!p) {
    const msg = c.status === 'pending' ? 'Chargement…' : esc(c.error);
    return `<article class="card">
      <div class="top"><div class="avatar"></div><div class="who">
        <h2><a href="${esc(c.armoryUrl)}" target="_blank" rel="noopener">${title}</a></h2>
        <div class="sub">${esc(c.region.toUpperCase())}</div></div></div>
      <div class="msg ${c.status === 'pending' ? '' : 'err'}">${msg}</div>${foot()}</article>`;
  }

  const specs = p.specs.filter((s) => s.points > 0)
    .map((s) => `<span class="chip"><img src="${esc(s.icon)}" alt="">${esc(s.name)} ${s.points}</span>`).join('');
  const profs = p.professions
    .map((x) => {
      // Métier au maximum (300) : pastille dorée
      const fini = (x.skill ?? 0) >= 300;
      return `<span class="chip${fini ? ' fini' : ''}"${fini ? ' title="Métier terminé"' : ''}><img src="${esc(x.icon)}" alt="">${esc(x.name)} ${x.skill ?? 0}/${x.max ?? '?'}</span>`;
    }).join('');
  // Équipement. « ! » jaune : l'objet vaut au moins 20 % de moins que le meilleur objet accessible de son emplacement
  // au niveau du personnage, sans raid, réputations Révéré et Exalté seulement si déjà atteintes, donjons de sa tranche
  // de champ de bataille compris (calcul du serveur, Equipement.ameliorationsParSpec). La bulle propose cet objet, pas
  // le BiS, dit où en est sa réputation et, s'il en faut encore monter une, ce qui s'achète en attendant.
  // Le calcul est fait pour chaque spé de la classe, et les pastilles « Améliorations pour » passent de l'une à
  // l'autre. Les spés aux mêmes « ! » n'en font qu'une (les trois du voleur, Discipline et Sacré du prêtre…) ; sans
  // différence entre elles, pas de pastilles.
  const am = Array.isArray(c.ameliorations?.specs) ? c.ameliorations : null;
  const groupes = [];
  for (const s of am?.specs || []) {
    const cle = JSON.stringify(s.objets);
    const g = groupes.find((x) => x.cle === cle);
    if (g) g.specs.push(s); else groupes.push({ cle, specs: [s], objets: s.objets });
  }
  const dans = (id) => (g) => g.specs.some((s) => s.id === id);
  const groupe = groupes.find(dans(speChoisie(c.key))) || groupes.find(dans(am?.defaut)) || groupes[0];
  const nomsGroupe = (g) => ou(g.specs.map((s) => s.nom));
  const pourSpe = groupes.length > 1 ? `en ${esc(nomsGroupe(groupe))}` : 'pour sa spécialisation';
  const idSpes = `spes-${c.key}`.replace(/[^\w-]/g, '-');
  const choixSpes = groupes.length > 1 ? `<div class="choix-spe">
      <div class="label" id="${idSpes}"><i class="mini-ameliorer" aria-hidden="true">!</i> Améliorations pour</div>
      <div class="pilules" role="group" aria-labelledby="${idSpes}">${groupes.map((g) => {
        const n = Object.keys(g.objets).length;
        // Le bouton porte la spé par défaut si le groupe la contient : la choisir, c'est revenir au choix du serveur
        const id = (g.specs.find((s) => s.id === am.defaut) || g.specs[0]).id;
        return `<button type="button" class="spe" data-act="spe" data-key="${esc(c.key)}" data-spe="${esc(id)}"
          aria-pressed="${g === groupe}" title="${n ? `${n} objet${n > 1 ? 's' : ''} à améliorer` : 'Rien à améliorer'} ${esc(`en ${nomsGroupe(g)}`)}">${esc(g.specs.map((s) => s.nom).join(' · '))}</button>`;
      }).join('')}</div></div>` : '';
  const wowhead = (id) => `https://www.wowhead.com/forever/item=${encodeURIComponent(id)}`;
  const reputation = (r) => {
    if (!r) return '';
    if (r.atteinte) return `<small class="rep ok"><b aria-hidden="true">✓</b> ${esc(r.faction)} · ${esc(r.requisNom)} atteint : achetable</small>`;
    const ou = r.connue ? `${esc(r.actuelNom)} ${nombre(r.valeur)}/${nombre(r.max)}` : 'pas encore rencontrée';
    return `<small class="rep">${esc(r.faction)} · ${esc(r.requisNom)} requis · ${ou}, encore ${nombre(r.manque)} points</small>`;
  };
  const propose = (x) => {
    const quoi = [x.source.replace(/\s*Classic\s*$/, ''), x.niveauRequis ? `niveau ${x.niveauRequis}` : '',
      x.classic ? 'objet Classic, présence dans Forever non confirmée' : ''].filter(Boolean).join(' · ');
    return `<li><a class="${esc(x.qualite)}" href="${wowhead(x.id)}" target="_blank" rel="noopener">${x.icone
      ? `<img src="${esc(x.icone)}" alt="" loading="lazy" onerror="this.style.visibility='hidden'">` : ''}<span>${esc(x.nom)}</span></a>${quoi ? `<small>${esc(quoi)}</small>` : ''}${reputation(x.reputation)}</li>`;
  };
  const gear = p.gear.map((g) => {
    const icone = (attr) => `<a class="icone ${esc(g.quality)}" style="background-image:url('${esc(g.icon)}')"
      href="${wowhead(g.id)}" target="_blank" rel="noopener" ${attr}></a>`;
    const a = groupe?.objets[g.slot];
    if (!a) return icone(`title="${esc(g.slotName)} : ${esc(g.name)}"`);
    const taux = `${Math.round(a.ratio * 100)} %`;
    const id = `amelioration-${c.key}-${g.slot}`.replace(/[^\w-]/g, '-');
    return `<span class="piece">${icone(`aria-label="${esc(`${g.slotName} : ${g.name}`)}"`)}<button type="button" class="ameliorer"
        aria-label="Amélioration possible" aria-describedby="${id}">!</button>
      <div class="bulle-objet" role="tooltip" id="${id}">
        <div class="label">Amélioration possible · ${esc(g.slotName)}</div>
        <p><b>${esc(g.name)}</b> vaut ${taux} du meilleur objet accessible au niveau ${p.level} ${pourSpe} :</p>
        <ul>${a.propose.map(propose).join('')}</ul>
        ${a.enAttendant?.length ? `<p class="attente">En attendant, sans réputation à monter :</p>
        <ul>${a.enAttendant.map(propose).join('')}</ul>` : ''}
        <p class="note">Avec les donjons${a.tranche < 60 ? ` de la tranche ${a.tranche - 9}-${a.tranche}` : ''}, sans raid ;
          réputations Révéré et Exalté seulement si déjà atteintes.</p></div></span>`;
  }).join('');
  const instances = (p.instances || []).map((i) => {
    const d = i.difficulties[0] || {};
    const done = d.total > 0 && d.count >= d.total;
    const bosses = i.difficulties.flatMap((x) => x.bosses)
      .map((b) => `${b.kills > 0 ? '✔' : '✘'} ${b.name}${b.kills > 1 ? ` (×${b.kills})` : ''}`).join('\n');
    return `<li class="${done ? 'done' : ''}" title="${esc(bosses)}">
      ${i.icon ? `<img src="${esc(i.icon)}" alt="">` : ''}<span>${esc(i.name)}</span>
      <b>${d.count ?? 0}/${d.total ?? '?'}</b></li>`;
  }).join('');
  const horde = p.faction === 'HORDE';
  // Champs de bataille : victoires et défaites par carte (Arathi, Goulet, Sombrelances…), et la réputation de la
  // faction JcJ de la carte, avec sa progression dans le rang (rien tant que les réputations n'ont pas été lues)
  const bgs = p.battlegrounds || [];
  const pct = (v, n) => (n ? Math.round((100 * v) / n) : 0);
  const repChamp = (b) => {
    const id = FACTIONS_CHAMPS[b.cle]?.[horde ? 1 : 0];
    if (!id || !Array.isArray(p.reputations)) return '';
    const f = p.reputations.find((x) => String(x.id).replace(/^the-/, '') === id);
    if (!f) return '<small class="rep" style="--p:0%">Réputation pas encore rencontrée</small>';
    const exalte = f.rang === 'EXALTED';
    const part = exalte || !f.max ? 100 : Math.min(100, Math.round((100 * f.valeur) / f.max));
    return `<small class="rep" style="--p:${part}%" title="${esc(`${f.nom} : ${f.standing}${exalte ? '' : `, ${nombre(f.valeur)} points sur ${nombre(f.max)} dans ce rang`}`)}">${esc(f.nom)} · ${esc(f.standing)}${exalte ? '' : ` ${nombre(f.valeur)}/${nombre(f.max)}`}</small>`;
  };
  const champs = bgs.map((b) => `<li class="${b.games ? '' : 'vide'}" title="${b.games} partie${b.games > 1 ? 's' : ''}">
      <span>${esc(b.name)}</span>
      <b><em class="v">${b.wins} V</em> · <em class="d">${b.losses} D</em></b>
      <i class="taux" style="--p:${pct(b.wins, b.games)}%">${b.games ? `${pct(b.wins, b.games)} %` : '—'}</i>${repChamp(b)}</li>`).join('');
  const totV = bgs.reduce((s, b) => s + b.wins, 0);
  const totN = bgs.reduce((s, b) => s + b.games, 0);
  // Pastille VH : le détail des champs de bataille s'affiche au survol (ou au focus, pour le clavier et le tactile)
  const bulleChamps = champs ? `<div class="bulle-champs" role="tooltip">
      <div class="label">Champs de bataille${totN ? ` · ${totV} V / ${totN - totV} D (${pct(totV, totN)} %)` : ''}</div>
      <ul class="instances champs">${champs}</ul></div>` : '';
  const vh = p.honorableKills || totN
    ? `<span class="chip vh${champs ? ' avec-detail' : ''}"${champs ? ' tabindex="0"' : ''}>⚔ ${p.honorableKills ?? 0} VH${bulleChamps}</span>` : '';
  const stale = c.status !== 'ok' ? `<div class="msg err">Dernière lecture en échec : ${esc(c.error)}</div>` : '';
  const sim = p && p.level
    ? `<a class="lien-sim" href="/simulateur/?perso=${encodeURIComponent(c.key)}&instance=${encodeURIComponent(INSTANCE)}" title="Duels contre chaque spécialisation et contre les joueurs de votre niveau">Simuler</a>` : '';

  // Grade JcJ devant le nom, comme en jeu : « Sergent Goliathe Latasse ».
  // Insigne officiel du rang (icônes achievement_pvp_a_01 à _14 pour l'Alliance, _h_ pour la Horde).
  const insigne = (r) => `https://render.worldofwarcraft.com/eu/icons/56/achievement_pvp_${horde ? 'h' : 'a'}_${String(r).padStart(2, '0')}.jpg`;
  const grade = p.pvpRank
    ? `<span class="grade" title="Grade JcJ, rang ${p.pvpRank.rang}"><img class="insigne" src="${insigne(p.pvpRank.rang)}" alt="">${esc(p.pvpRank.nom || `Rang ${p.pvpRank.rang}`)}</span> ` : '';
  return `<article class="card cls-${esc(p.classSlug)}">
    <div class="top">
      <div class="avatar" style="background-image:url('${esc(p.avatar)}')"></div>
      <div class="who">
        <h2><a href="${esc(c.armoryUrl)}" target="_blank" rel="noopener">${grade}${esc(p.name)} ${esc(p.surname)}</a></h2>
        <div class="sub"><span class="cls-name">${esc(p.class)}</span> · ${esc(p.race)}
          <span class="faction ${horde ? 'horde' : 'alliance'}">${horde ? 'Horde' : 'Alliance'}</span></div>
        <div class="sub">${esc(p.ruleset)} · ${esc(p.region.toUpperCase())} · niv. objets ${p.itemLevel ?? '—'}</div>
      </div>
      <div class="lvl">${p.level}<small>niveau</small></div>
    </div>
    <div class="body">
      <div class="chips">
        <span class="chip pv">❤ ${p.health ?? '—'}</span>
        ${p.mana ? `<span class="chip mana">💧 ${p.mana}</span>` : ''}
        ${p.crit != null ? `<span class="chip crit" title="Chances de coup critique">✦ ${p.crit.toLocaleString('fr-FR', { maximumFractionDigits: 2 })} % crit.</span>` : ''}
        ${vh}
        ${specs}
      </div>
      ${profs ? `<div class="chips">${profs}</div>` : ''}
      ${gear ? `${choixSpes}<div class="gear">${gear}</div>` : ''}
      ${instances ? `<div><div class="label">Donjons et raids</div><ul class="instances">${instances}</ul></div>` : ''}
    </div>
    ${stale}${foot(sim)}</article>`;
}

let state = null;
// Sélecteur d'instance dans l'entête
function renderInstances() {
  const nav = $('#choix-instance');
  if (!state?.instances || nav.dataset.fait) return;
  nav.dataset.fait = '1';
  nav.innerHTML = state.instances.map((n) => n === INSTANCE
    ? `<span class="instance actuelle" aria-current="page">${esc(n)}</span>`
    : `<a class="instance" href="/${esc(n)}">${esc(n)}</a>`).join('');
  document.title = `Armurerie Forever · ${INSTANCE}`;
}
// Bouton qui a le focus clavier, retrouvé dans les cartes redessinées : pastille de spé ou « ! »
const focusDe = (el) => {
  if (!el?.matches?.('button[data-act="spe"], button.ameliorer')) return null;
  return el.dataset.act === 'spe'
    ? `button[data-act="spe"][data-key="${CSS.escape(el.dataset.key)}"][data-spe="${CSS.escape(el.dataset.spe)}"]`
    : `button.ameliorer[aria-describedby="${CSS.escape(el.getAttribute('aria-describedby') || '')}"]`;
};
function render() {
  if (!state) return;
  renderInstances();
  const focus = list.contains(document.activeElement) ? focusDe(document.activeElement) : null;
  // Seules les cartes sont redessinées, avant les blocs. Les blocs restent en place sans être détachés : le champ
  // d'ajout de l'hôtel des ventes garde le focus, l'animation des traversées continue (même quand la liste est vide).
  for (const n of [...list.childNodes]) if (!BLOCS.includes(n)) n.remove();
  list.insertAdjacentHTML('afterbegin', state.characters.length
    ? state.characters.map(card).join('')
    : '<p class="msg">Aucun personnage. Ajoutez-en un ci-dessus.</p>');
  if (focus) list.querySelector(focus)?.focus({ preventScroll: true });
  // Court, pour que l'en-tête tienne sur une ligne ; la fréquence et la date du dernier passage en infobulle
  const statut = $('#status');
  statut.textContent = relu(state.lastFullRefresh);
  statut.title = `Le serveur relit tous les personnages toutes les ${state.refreshMinutes} min${state.lastFullRefresh
    ? ` ; dernier passage le ${new Date(state.lastFullRefresh).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}` : ''}`;
}

async function load() {
  try { state = await api('GET', '/api/characters'); showError(''); render(); }
  catch (e) { showError(`Serveur injoignable : ${e.message}`); }
  // Tant qu'un personnage se met à jour, on réinterroge vite. À la fin des lectures, le journal est relu tout de suite.
  const enCours = !!state?.characters.some((c) => c.refreshing || c.status === 'pending');
  if (load.enCours && !enCours) window.Journal?.relire();
  load.enCours = enCours;
  clearTimeout(load.t);
  load.t = setTimeout(load, enCours ? 2000 : POLL_MS);
}

$('#add').addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = e.target.querySelector('button');
  btn.disabled = true;
  try {
    state = await api('POST', '/api/characters', { full: $('#full').value, region: $('#region').value });
    $('#full').value = '';
    showError('');
    render();
  } catch (err) { showError(err.message); }
  finally { btn.disabled = false; }
});

$('#refresh-all').addEventListener('click', async () => {
  try { state = await api('POST', '/api/refresh'); render(); load(); }
  catch (e) { showError(e.message); }
});

list.addEventListener('click', async (e) => {
  const b = e.target.closest('button[data-act]');
  if (!b) return;
  if (b.dataset.act === 'spe') {
    const defaut = state?.characters.find((x) => x.key === b.dataset.key)?.ameliorations?.defaut;
    choisirSpe(b.dataset.key, b.dataset.spe === defaut ? null : b.dataset.spe);
    b.focus({ preventScroll: true }); // Safari ne donne pas le focus au bouton cliqué ; render() le retrouve ainsi
    render();
    return;
  }
  const [region, slug] = b.dataset.key.split('/');
  const base = `/api/characters/${region}/${encodeURIComponent(slug)}`;
  try {
    if (b.dataset.act === 'delete') {
      if (!confirm('Retirer ce personnage de la liste ?')) return;
      state = await api('DELETE', base);
    } else {
      b.disabled = true;
      state = await api('POST', `${base}/refresh`);
    }
    showError('');
    render();
    window.Journal?.relire(); // fiche relue (nouveaux événements) ou personnage retiré (ses événements partent)
  } catch (err) { showError(err.message); b.disabled = false; }
});

setInterval(render, 30 * 1000); // garde les « il y a x min » à jour
load();
