/*
 * Carnet de route 55 → 60 : les boucles de quetes.js, chacune avec sa carte dessinée (cartes.js) et ses arrêts.
 * Les quêtes cochées restent dans ce navigateur (localStorage). Adresse : #parcours/<boucle>[/<n° de quête>]
 */
(function () {
  'use strict';
  const P = window.PARCOURS, $ = (id) => document.getElementById(id), CLE = 'toun4me.quetes', REGLAGES = 'toun4me.reglages';
  // Texte sûr, avec l'espace insécable que le français met avant les signes doubles
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])).replace(/ (?=[:;!?%»])/g, '\u00a0').replace(/« /g, '«\u00a0'), nb = new Intl.NumberFormat('fr-FR'), xp = (v) => `${nb.format(v)} XP`;
  const garder = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* navigation privée */ } }, relire = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
  const doux = () => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth');
  const faites = new Set(relire(CLE, [])), quetes = new Map(), arretDe = new Map(), TOTAL = P.paliers.reduce((s, v) => s + v, 0);
  let cadeaux = new Map(), niveau = 55;
  const toutes = (b) => b.arrets.flatMap((a) => a.quetes);
  for (const b of P.boucles) {
    b.arrets.forEach((a, i) => { a.cle = `${b.id}-${i}`; for (const q of a.quetes) { quetes.set(q.id, q); arretDe.set(q.id, { b, a }); } });
    b.nombre = toutes(b).length; b.xp = toutes(b).reduce((s, q) => s + (q.xp || 0), 0);
  }
  const TYPE = { élite: ['élite', 'Quête d’élite : à deux ou trois'], donjon: ['donjon', 'Se fait en donjon'], jcj: ['JcJ', 'Se fait en champ de bataille'] };

  const queteHtml = (q) => { const c = cadeaux.get(q.id), t = TYPE[q.t]; return `<li class="quete${faites.has(q.id) ? ' faite' : ''}${q.suite ? ' suite' : ''}${q.t ? ' agroupe' : ''}" data-q="${q.id}">
      <label><input type="checkbox"${faites.has(q.id) ? ' checked' : ''}><span>${esc(q.nom)}${t ? ` <b class="type ${q.t === 'élite' ? 'elite' : q.t}" title="${t[1]}">${t[0]}</b>` : ''}${q.r ? ` <b class="type">dès ${q.r}</b>` : ''}</span></label><span class="xp">${q.xp == null ? 'XP inconnue' : nb.format(q.xp)}</span>
      <div class="plus">${q.a ? `<span class="rendre">à rendre : ${esc(q.a)}</span>` : ''}${c ? c.map((x) => `<span class="cadeau">donne <b class="${x.qualite}">${esc(x.nom)}</b> (${esc(x.ou)})</span>`).join('') : ''}${q.o ? `<p class="objectif">${esc(q.o)}</p>` : ''}</div></li>`; };
  const arretHtml = (a) => { const s = a.quetes.reduce((t, q) => t + (q.xp || 0), 0); return `<li class="arret${a.donjon ? ' donjon' : ''}" id="arret-${a.cle}"${a.n && !a.encart ? ` data-n="${a.n}"` : a.n ? ` data-encart="${a.n}"` : ''}>
      <div class="arret-tete"><span class="sceau" aria-hidden="true">${a.n ?? '·'}</span><div><h4>${esc(a.lieu)}</h4><p>${esc(a.qui)}${a.x != null ? ` <span class="coord">${a.x.toFixed(1)}, ${a.y.toFixed(1)}</span>` : ''}</p></div><span class="xp">${nb.format(s)}</span></div>
      ${a.note ? `<p class="note">${esc(a.note)}</p>` : ''}<ul>${a.quetes.map(queteHtml).join('')}</ul></li>`; };

  // Une boucle n'est construite qu'à sa première ouverture : douze cartes, plus de deux cents quêtes
  function remplir(art) {
    const b = P.boucles.find((x) => x.id === art.dataset.b), c = art.querySelector('.contenu'); if (c.firstChild) return;
    c.innerHTML = `<p class="texte">${esc(b.texte)}</p><div class="plan"><figure class="cartes"><div class="principale"></div>${b.encart ? '<div class="encart"></div>' : ''}<figcaption>${esc(window.Cartes.nom(b.carte))}${b.encart ? `, et ${esc(window.Cartes.nom(b.encart))} en médaillon` : ''}. Dessin du site, relief simplifié ; positions du jeu.</figcaption></figure></div><ol class="arrets">${b.arrets.map(arretHtml).join('')}</ol>`;
    const vers = (attr) => (n) => { const l = c.querySelector(`.arret[data-${attr}="${n}"]`); if (l) { l.scrollIntoView({ block: 'center', behavior: doux() }); eclairer(l); } };
    window.Cartes.dessiner(c.querySelector('.principale'), { carte: b.carte, cadre: b.cadre, arrets: b.arrets.filter((a) => !a.encart), surArret: vers('n') });
    if (b.encart) window.Cartes.dessiner(c.querySelector('.encart'), { carte: b.encart, arrets: b.arrets.filter((a) => a.encart), surArret: vers('encart') });
    for (const l of c.querySelectorAll('.arret')) { const pin = epingleDe(l); if (!pin) continue; l.addEventListener('pointerenter', () => pin.classList.add('active')); l.addEventListener('pointerleave', () => pin.classList.remove('active')); }
    marquer(b.id);
  }
  const epingleDe = (l) => { const c = l.closest('.contenu'); return l.dataset.n ? c.querySelector(`.principale .epingle[data-n="${l.dataset.n}"]`) : l.dataset.encart ? c.querySelector(`.encart .epingle[data-n="${l.dataset.encart}"]`) : null; };
  function eclairer(l) { const pin = epingleDe(l); for (const x of [l, pin]) { if (!x) continue; x.classList.add('active'); setTimeout(() => x.classList.remove('active'), 1800); } }
  function ouvrir(id, oui = true) { const art = $(`boucle-${id}`); if (!art) return null; if (oui) remplir(art); art.classList.toggle('ouverte', oui); art.querySelector('h3 button').setAttribute('aria-expanded', oui); art.querySelector('.contenu').hidden = !oui; return art; }

  // Avancement : par boucle, par arrêt (épingle verte quand tout y est fait), et sur la barre des niveaux
  function marquer(id) {
    for (const b of P.boucles) {
      if (id && b.id !== id) continue; const art = $(`boucle-${b.id}`), l = toutes(b), n = l.filter((q) => faites.has(q.id)).length;
      art.style.setProperty('--fait', n / l.length); art.classList.toggle('finie', n === l.length); art.querySelector('.compte').textContent = n ? `${n} sur ${l.length}` : `${l.length} quêtes`;
      for (const x of art.querySelectorAll('.arret')) { const tout = [...x.querySelectorAll('input')].every((i) => i.checked); x.classList.toggle('fait', tout); }
      const parPin = new Map(); for (const x of art.querySelectorAll('.arret')) { const pin = epingleDe(x); if (pin) parPin.set(pin, (parPin.get(pin) ?? true) && x.classList.contains('fait')); } for (const [pin, tout] of parPin) pin.classList.toggle('faite', tout);
    }
    const s = [...faites].reduce((t, i) => t + (quetes.get(i)?.xp || 0), 0), depart = P.paliers.slice(0, Math.max(0, niveau - 55)).reduce((t, v) => t + v, 0), acquis = Math.min(TOTAL, Math.max(depart, s)); let reste = acquis;
    [...$('jauge').children].forEach((d, i) => { const v = Math.max(0, Math.min(1, reste / P.paliers[i])); reste -= P.paliers[i]; d.style.setProperty('--p', v); });
    $('avance').innerHTML = s ? `<b>${xp(s)}</b> de quêtes cochées. ${acquis < TOTAL ? `Il reste ${xp(TOTAL - acquis)} jusqu’au niveau 60.` : 'De quoi être au niveau 60.'}` : `<b>${xp(TOTAL)}</b> du niveau 55 au niveau 60. Coche une quête quand tu l’as rendue : la barre avance.`;
  }

  // ─── Construction ───
  const somme = (f) => P.boucles.reduce((t, b) => t + f(b), 0), dehors = P.boucles.filter((b) => !b.donjon), hyjal = dehors.filter((b) => b.carte === 'hyjal');
  $('jauge').innerHTML = P.paliers.map((v, i) => `<div style="flex-grow:${v}" title="Du niveau ${55 + i} au ${56 + i} : ${xp(v)}"><span>${55 + i}</span></div>`).join('');
  $('bilan-parcours').textContent = `${nb.format(somme((b) => b.nombre))} quêtes de niveau 55 et plus, ${xp(somme((b) => b.xp))} en tout : plus qu’il n’en faut. Le mont Hyjal en donne ${xp(hyjal.reduce((t, b) => t + b.xp, 0))} à lui seul, sans donjon.`;
  const boucleHtml = (b) => `<article class="boucle${b.donjon ? ' donjon' : ''}" id="boucle-${b.id}" data-b="${b.id}"><h3><button type="button" aria-expanded="false" aria-controls="contenu-${b.id}"><span class="titre">${esc(b.titre)}</span><span class="niv">niveau ${esc(b.niveau)}</span><span class="compte"></span><span class="xp">${xp(b.xp)}</span></button></h3><div class="contenu" id="contenu-${b.id}" hidden></div></article>`;
  $('boucles').innerHTML = `<h3 class="partie">Dehors, dans cet ordre</h3>${dehors.map(boucleHtml).join('')}<h3 class="partie">En donjon, dès qu’un groupe se forme</h3>${P.boucles.filter((b) => b.donjon).map(boucleHtml).join('')}`;
  $('boucles').addEventListener('click', (e) => { const b = e.target.closest('h3 button'); if (!b) return; const art = b.closest('.boucle'), oui = !art.classList.contains('ouverte'); ouvrir(art.dataset.b, oui); if (oui) history.replaceState(null, '', `#parcours/${art.dataset.b}`); });
  $('boucles').addEventListener('change', (e) => { const li = e.target.closest('.quete'); if (!li) return; const id = +li.dataset.q; if (e.target.checked) faites.add(id); else faites.delete(id); li.classList.toggle('faite', e.target.checked); garder(CLE, [...faites]); marquer(arretDe.get(id).b.id); });
  const reglages = relire(REGLAGES, { objectifs: true, faites: false, seul: false }), appliquer = () => { const p = $('parcours').classList; p.toggle('sans-objectifs', !reglages.objectifs); p.toggle('sans-faites', reglages.faites); p.toggle('seul', reglages.seul); for (const i of $('reglages').querySelectorAll('input')) i.checked = !!reglages[i.name]; };
  $('reglages').addEventListener('change', (e) => { reglages[e.target.name] = e.target.checked; garder(REGLAGES, reglages); appliquer(); }); appliquer();

  function suivre(auDepart) {
    const m = /^#parcours\/([\w-]+)(?:\/(\d+))?/.exec(location.hash); if (!m) return false; const art = ouvrir(m[1]); if (!art) return false; const q = m[2] && art.querySelector(`[data-q="${m[2]}"]`), but = q || art;
    requestAnimationFrame(() => { but.scrollIntoView({ block: q ? 'center' : 'start', behavior: auDepart ? 'auto' : doux() }); if (q) { q.classList.add('visee'); setTimeout(() => q.classList.remove('visee'), 2600); } }); return true;
  }
  let touchee = false; for (const e of ['wheel', 'touchstart', 'keydown', 'pointerdown']) addEventListener(e, () => { touchee = true; }, { once: true, passive: true });
  addEventListener('hashchange', () => suivre());
  if (!suivre(true)) ouvrir((P.boucles.find((b) => toutes(b).some((q) => !faites.has(q.id))) || P.boucles[0]).id);
  marquer();
  window.Carnet = {
    niveau(n) { if (n) { niveau = n; marquer(); } },
    recompenses(m) { cadeaux = m; for (const id of m.keys()) { const l = document.querySelector(`[data-q="${id}"]`); if (l) l.outerHTML = queteHtml(quetes.get(id)); } if (!touchee) suivre(true); },
  };
})();
