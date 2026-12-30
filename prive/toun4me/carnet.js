/*
 * Carnet de route jusqu'au 60 : les boucles de quetes.js, chacune avec sa carte dessinée (cartes.js) et ses arrêts, et pour un
 * donjon ses étapes sur les plans. Les quêtes cochées restent dans ce navigateur (localStorage).
 * Adresse : #parcours/<boucle>[/<n° de quête> | /dedans]
 */
(function () {
  'use strict';
  const P = window.PARCOURS, $ = (id) => document.getElementById(id), CLE = 'toun4me.quetes', REGLAGES = 'toun4me.reglages', FINIES = 'toun4me.finies', REPERE = 'toun4me.repere';
  // Texte sûr, avec l'espace insécable que le français met avant les signes doubles
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])).replace(/ (?=[:;!?%»])/g, '\u00a0').replace(/« /g, '«\u00a0'), nb = new Intl.NumberFormat('fr-FR'), xp = (v) => `${nb.format(v)} XP`;
  const garder = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* navigation privée */ } }, relire = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
  const doux = () => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'), somme = (l) => l.reduce((s, v) => s + v, 0);
  const DEPART = P.depart, PALIERS = P.paliers.slice(DEPART - 55), TOTAL = somme(PALIERS);
  const faites = new Set(relire(CLE, [])), quetes = new Map(), arretDe = new Map();
  let cadeaux = new Map(), niveau = DEPART;
  const toutes = (b) => b.arrets.flatMap((a) => a.quetes), xpDe = (l) => somme(l.map((q) => q.xp || 0)), finie = (b) => toutes(b).every((q) => faites.has(q.id)), ferme = (b) => toutes(b).some((q) => q.neutre);
  for (const b of P.boucles) b.arrets.forEach((a, i) => { a.cle = `${b.id}-${i}`; for (const q of a.quetes) { quetes.set(q.id, q); arretDe.set(q.id, { b, a }); } });
  // Une boucle annoncée terminée est cochée une fois pour toutes dans ce navigateur : on peut ensuite y décocher une quête
  const vues = new Set(relire(FINIES, [])); for (const b of P.boucles) if (b.finie && !vues.has(b.id)) { vues.add(b.id); for (const q of toutes(b)) faites.add(q.id); }
  garder(FINIES, [...vues]); garder(CLE, [...faites]);

  // ─── La barre : XP des quêtes cochées depuis le dernier niveau connu, celui du départ puis celui de l'armurerie ───
  let repere = relire(REPERE, null); if (!(repere?.niveau >= DEPART) || !Array.isArray(repere.deja)) reperer(DEPART);
  function reperer(n) { repere = { niveau: n, deja: [...faites] }; garder(REPERE, repere); }
  const rendues = () => xpDe([...faites].filter((i) => !repere.deja.includes(i)).map((i) => quetes.get(i) || {})), acquis = () => Math.min(TOTAL, somme(PALIERS.slice(0, repere.niveau - DEPART)) + rendues());
  const niveauDe = (v) => { let n = DEPART; for (const p of PALIERS) { if (v < p) break; v -= p; n++; } return n; };

  // ─── Une boucle : sa carte, ses arrêts, et les étapes d'un donjon ───
  const TYPE = { élite: ['élite', 'Quête d’élite : à deux ou trois'], donjon: ['donjon', 'Se fait en donjon'], jcj: ['JcJ', 'Se fait en champ de bataille'] };
  const queteHtml = (q) => { const c = cadeaux.get(q.id), t = TYPE[q.t]; return `<li class="quete${faites.has(q.id) ? ' faite' : ''}${q.suite ? ' suite' : ''}${q.t ? ' agroupe' : ''}" data-q="${q.id}">
      <label><input type="checkbox"${faites.has(q.id) ? ' checked' : ''}><span>${esc(q.nom)}${t ? ` <b class="type ${q.t === 'élite' ? 'elite' : q.t}" title="${t[1]}">${t[0]}</b>` : ''}${q.r > niveau ? ` <b class="type">dès ${q.r}</b>` : ''}</span></label><span class="xp">${q.xp == null ? 'XP inconnue' : nb.format(q.xp)}</span>
      <div class="plus">${q.a ? `<span class="rendre">à rendre : ${esc(q.a)}</span>` : ''}${c ? c.map((x) => `<span class="cadeau">donne <b class="${x.qualite}">${esc(x.nom)}</b> (${esc(x.ou)})</span>`).join('') : ''}${q.o ? `<p class="objectif">${esc(q.o)}</p>` : ''}</div></li>`; };
  const arretHtml = (a, b) => `<li class="arret${a.donjon ? ' donjon' : ''}" id="arret-${a.cle}"${a.n && !a.encart ? ` data-n="${a.n}"` : a.n ? ` data-encart="${a.n}"` : ''}>
      <div class="arret-tete"><span class="sceau" aria-hidden="true">${a.n ?? '·'}</span><div><h4>${esc(a.lieu)}</h4><p>${esc(a.qui)}${a.x != null ? ` <span class="coord">${a.x.toFixed(1)}, ${a.y.toFixed(1)}</span>` : ''}</p></div><span class="xp">${nb.format(xpDe(a.quetes))}</span></div>
      ${a.note ? `<p class="note">${esc(a.note)}</p>` : ''}${a.donjon && b.dedans ? `<p class="note"><a href="#parcours/${b.id}/dedans">Le donjon étape par étape</a></p>` : ''}<ul>${a.quetes.map(queteHtml).join('')}</ul></li>`;
  const SIGNES = { coffre: '<svg viewBox="0 0 24 24"><path d="M4 11h16v8H4zM4 11c0-4 3-6 8-6s8 2 8 6M12 11v4"/></svg>' };
  const etapeHtml = (e) => `<li class="etape${e.boss ? ' boss' : ''}"${e.n ? ` data-n="${e.n}"` : ''}><span class="sceau" aria-hidden="true">${e.n ?? SIGNES[e.signe]}</span><div><b>${esc(e.nom)}</b><p>${esc(e.o)}</p>${e.pour.length ? `<p class="sert">${e.pour.map((id) => `<span data-pour="${id}">${esc(quetes.get(id).nom)}</span>`).join('')}</p>` : ''}</div></li>`;
  const dedansHtml = (d) => `<section class="dedans"><h4>Dedans, dans l’ordre</h4>${d.etages.map((e) => `<div class="etage"><h5>${esc(e.titre)}</h5><div class="dessin"></div><ol class="etapes">${e.etapes.map(etapeHtml).join('')}</ol></div>`).join('')}<p class="sortie">${esc(d.sortie)}</p></section>`;

  // Une boucle n'est construite qu'à sa première ouverture : treize cartes, plus de deux cents quêtes
  function remplir(art) {
    const b = P.boucles.find((x) => x.id === art.dataset.b), c = art.querySelector('.contenu'); if (c.firstChild) return;
    c.innerHTML = `<p class="texte">${esc(b.texte)}</p>${ferme(b) ? `<p class="texte rang">Il faut être Neutre chez les Grumegueules, sauf pour ${esc(toutes(b).filter((q) => !q.neutre).map((q) => q.nom).join(' et '))}, à faire dès maintenant. <a href="#grumegueules">Comment y arriver vite</a></p>` : ''}<div class="plan"><figure class="cartes"><div class="principale"></div>${b.encart ? '<div class="encart"></div>' : ''}<figcaption>${esc(window.Cartes.nom(b.carte))}${b.encart ? `, et ${esc(window.Cartes.nom(b.encart))} en médaillon` : ''}. Dessin du site, relief simplifié ; positions du jeu.</figcaption></figure></div><ol class="arrets">${b.arrets.map((a) => arretHtml(a, b)).join('')}</ol>${b.dedans ? dedansHtml(b.dedans) : ''}`;
    const vers = (ou, ligne) => (n) => { const l = ou.querySelector(ligne(n)); if (l) { l.scrollIntoView({ block: 'center', behavior: doux() }); eclairer(l); } };
    window.Cartes.dessiner(c.querySelector('.principale'), { carte: b.carte, cadre: b.cadre, arrets: b.arrets.filter((a) => !a.encart), surArret: vers(c, (n) => `.arret[data-n="${n}"]`) });
    if (b.encart) window.Cartes.dessiner(c.querySelector('.encart'), { carte: b.encart, arrets: b.arrets.filter((a) => a.encart), surArret: vers(c, (n) => `.arret[data-encart="${n}"]`) });
    c.querySelectorAll('.etage').forEach((x, i) => { const e = b.dedans.etages[i]; window.Cartes.dessiner(x.querySelector('.dessin'), { carte: e.plan, arrets: e.etapes.filter((s) => s.n).map((s) => ({ ...s, lieu: s.nom, donjon: s.boss })), surArret: vers(x, (n) => `.etape[data-n="${n}"]`) }); });
    for (const l of c.querySelectorAll('.arret, .etape')) { const pin = epingleDe(l); if (!pin) continue; l.addEventListener('pointerenter', () => pin.classList.add('active')); l.addEventListener('pointerleave', () => pin.classList.remove('active')); }
    marquer(b.id);
  }
  const epingleDe = (l) => { const n = l.dataset.n || l.dataset.encart, ou = l.classList.contains('etape') ? l.closest('.etage').querySelector('.dessin') : l.closest('.contenu').querySelector(l.dataset.encart ? '.encart' : '.principale'); return n ? ou.querySelector(`.epingle[data-n="${n}"]`) : null; };
  function eclairer(l) { const pin = epingleDe(l); for (const x of [l, pin]) { if (!x) continue; x.classList.add('active'); setTimeout(() => x.classList.remove('active'), 1800); } }
  function ouvrir(id, oui = true) { const art = $(`boucle-${id}`); if (!art) return null; if (oui) remplir(art); art.classList.toggle('ouverte', oui); art.querySelector('h3 button').setAttribute('aria-expanded', oui); art.querySelector('.contenu').hidden = !oui; return art; }

  // Avancement : par boucle, par arrêt et par étape (épingle verte quand tout y est fait), et sur la barre des niveaux
  function marquer(id) {
    for (const b of P.boucles) {
      if (id && b.id !== id) continue; const art = $(`boucle-${b.id}`), l = toutes(b), n = l.filter((q) => faites.has(q.id)).length;
      art.style.setProperty('--fait', n / l.length); art.classList.toggle('finie', n === l.length); art.querySelector('.compte').textContent = n ? `${n} sur ${l.length}` : `${l.length} quêtes`;
      for (const x of art.querySelectorAll('[data-pour]')) x.classList.toggle('faite', faites.has(+x.dataset.pour));
      const parPin = new Map(); for (const x of art.querySelectorAll('.arret, .etape')) { const s = x.matches('.arret') ? [...x.querySelectorAll('input')].map((i) => i.checked) : [...x.querySelectorAll('[data-pour]')].map((i) => i.classList.contains('faite')), tout = s.length > 0 && s.every(Boolean), pin = epingleDe(x); x.classList.toggle('fait', tout); if (pin) parPin.set(pin, (parPin.get(pin) ?? true) && tout); }
      for (const [pin, tout] of parPin) pin.classList.toggle('faite', tout);
    }
    const a = acquis(), s = rendues(); let v = a; [...$('jauge').children].forEach((d, i) => { d.style.setProperty('--p', Math.max(0, Math.min(1, v / PALIERS[i]))); v -= PALIERS[i]; });
    const but = a >= TOTAL ? 'De quoi être au niveau 60.' : `Il reste ${xp(TOTAL - a)} jusqu’au niveau 60${s ? ', moins ce que donnent les monstres' : ''}.`;
    $('avance').innerHTML = `${s ? `<b>${xp(s)}</b> de quêtes rendues depuis le niveau ${repere.niveau}. ` : ''}${but}${s ? '' : ' Coche une quête quand tu l’as rendue : la barre avance.'}`;
  }

  // ─── Construction ───
  const reste = P.boucles.filter((b) => !finie(b)), suite = reste.slice(1), aFaire = (oui) => xpDe(reste.flatMap((b) => toutes(b).filter((q) => !faites.has(q.id) && Boolean(b.donjon || q.t === 'donjon') === oui))), donjons = aFaire(true), dehors = aFaire(false), besoin = TOTAL - acquis();
  $('jauge').innerHTML = PALIERS.map((v, i) => `<div style="flex-grow:${v}" title="Du niveau ${DEPART + i} au ${DEPART + i + 1} : ${xp(v)}"><span>${DEPART + i}</span></div>`).join('');
  $('bilan-parcours').textContent = `${nb.format(reste.flatMap(toutes).filter((q) => !faites.has(q.id)).length)} quêtes à faire : ${xp(donjons)} en donjon, ${xp(dehors)} dehors. ${Math.min(donjons, dehors) >= besoin ? 'L’un ou l’autre suffit pour le 60.' : donjons + dehors >= besoin ? 'Ensemble, elles suffisent pour le 60.' : 'Le reste viendra des monstres.'}`;
  const solo = (b) => b.arrets.some((a) => !(b.donjon && a.donjon) && a.quetes.some((q) => !q.t));
  const boucleHtml = (b) => `<article class="boucle${b.donjon ? ' donjon' : ''}${solo(b) ? ' solo' : ''}" id="boucle-${b.id}" data-b="${b.id}"><h3><button type="button" aria-expanded="false" aria-controls="contenu-${b.id}"><span class="titre">${esc(b.titre)}${ferme(b) ? ' <b class="type rang">dès Neutre</b>' : ''}</span><span class="niv">niveau ${esc(b.niveau)}</span><span class="compte"></span><span class="xp">${xp(xpDe(toutes(b)))}</span></button></h3><div class="contenu" id="contenu-${b.id}" hidden></div></article>`;
  const terminees = P.boucles.filter(finie);
  $('boucles').innerHTML = [['Maintenant', reste.slice(0, 1)], ['Ensuite, en donjon', suite.filter((b) => b.donjon)], ['Dehors, entre deux groupes', suite.filter((b) => !b.donjon)], ['Terminé', terminees, terminees.some((b) => b.finie) && 'Cochées pour toi, d’après ce que tu as annoncé. Décoche celles que tu n’as pas encore rendues.']]
    .filter(([, l]) => l.length).map(([t, l, mot]) => `<section class="partie"><h3>${t}</h3>${mot ? `<p class="legende">${mot}</p>` : ''}${l.map(boucleHtml).join('')}</section>`).join('');
  $('boucles').addEventListener('click', (e) => { const b = e.target.closest('h3 button'); if (!b) return; const art = b.closest('.boucle'), oui = !art.classList.contains('ouverte'); ouvrir(art.dataset.b, oui); if (oui) history.replaceState(null, '', `#parcours/${art.dataset.b}`); });
  $('boucles').addEventListener('change', (e) => { const li = e.target.closest('.quete'); if (!li) return; const id = +li.dataset.q; li.classList.toggle('faite', e.target.checked);
    if (e.target.checked) faites.add(id); else { faites.delete(id); repere.deja = repere.deja.filter((i) => i !== id); garder(REPERE, repere); } // rendue plus tard, elle comptera
    garder(CLE, [...faites]); marquer(arretDe.get(id).b.id); });
  const reglages = relire(REGLAGES, { objectifs: true, faites: false, seul: false }), appliquer = () => { const p = $('parcours').classList; p.toggle('sans-objectifs', !reglages.objectifs); p.toggle('sans-faites', reglages.faites); p.toggle('seul', reglages.seul); for (const i of $('reglages').querySelectorAll('input')) i.checked = !!reglages[i.name]; };
  $('reglages').addEventListener('change', (e) => { reglages[e.target.name] = e.target.checked; garder(REGLAGES, reglages); appliquer(); }); appliquer();

  function suivre(auDepart) {
    const m = /^#parcours\/([\w-]+)(?:\/(\d+|dedans))?/.exec(location.hash); if (!m) return false; const art = ouvrir(m[1]); if (!art) return false; const q = m[2] > 0 && art.querySelector(`[data-q="${m[2]}"]`), but = q || (m[2] === 'dedans' && art.querySelector('.dedans')) || art;
    requestAnimationFrame(() => { but.scrollIntoView({ block: q ? 'center' : 'start', behavior: auDepart ? 'auto' : doux() }); if (q) { q.classList.add('visee'); setTimeout(() => q.classList.remove('visee'), 2600); } }); return true;
  }
  let touchee = false; for (const e of ['wheel', 'touchstart', 'keydown', 'pointerdown']) addEventListener(e, () => { touchee = true; }, { once: true, passive: true });
  addEventListener('hashchange', () => suivre());
  if (!suivre(true)) ouvrir((reste[0] || P.boucles[0]).id);
  marquer();
  window.Carnet = {
    faite: (id) => faites.has(id),
    // Niveau lu sur l'armurerie : s'il dépasse celui que donnent les quêtes cochées, la barre repart de lui
    niveau(n) { if (n > niveauDe(acquis())) reperer(n); niveau = Math.max(DEPART, n || 0); marquer(); },
    recompenses(m) { cadeaux = m; for (const id of m.keys()) { const l = document.querySelector(`[data-q="${id}"]`); if (l) l.outerHTML = queteHtml(quetes.get(id)); } if (!touchee) suivre(true); },
  };
})();
