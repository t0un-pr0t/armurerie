/*
 * Devenir neutre chez les Grumegueules : ce qu'il manque de points à Ohm Let, comment les gagner, et ce que ce rang ouvre.
 * Rang et points se saisissent et restent dans ce navigateur ; l'armurerie prend la suite, elle ne montre une faction qu'à partir
 * de Neutre. Relevé le 30 décembre 2026 dans les guides cités en pied de page ; quêtes et objets : données du jeu.
 */
(function () {
  'use strict';
  // Les rangs et leurs points. Tout le monde commence Hostile, à 2 500 sur 3 000
  const RANGS = [['Hostile', 3000], ['Inamical', 3000], ['Neutre', 3000], ['Amical', 6000], ['Honoré', 12000], ['Révéré', 21000], ['Exalté', 1000]], NEUTRE = 2, AMICAL = 3;
  const manque = (rang, points, but) => Math.max(0, RANGS.slice(rang, Math.max(rang, but)).reduce((s, [, n]) => s + n, 0) - points);

  const nb = new Intl.NumberFormat('fr-FR'), pluriel = (n, mot) => `${nb.format(n)} ${mot}${n > 1 ? 's' : ''}`;
  const argent = (c) => (c >= 1e5 ? `${nb.format(Math.round(c / 1e4))} po` : c >= 1e4 ? `${Math.floor(c / 1e4)} po ${String(Math.floor((c % 1e4) / 100)).padStart(2, '0')}` : `${Math.round(c / 100)} pa`);
  // À deux monstres par minute, au quart d'heure puis à la demi-heure près
  const duree = (monstres) => { const m = monstres / 2, h = Math.round(m / 30) / 2; return m > 45 ? `${Math.floor(h)} h${h % 1 ? ' 30' : ''}` : `${Math.max(15, Math.ceil(m / 15) * 15)} min`; };
  const chasse = (points, parMonstre, mot) => { const n = Math.ceil(points / parMonstre / 10) * 10; return [`≈ ${pluriel(n, mot)}`, `≈ ${duree(n)} en solo`]; };

  // Les moyens. pour(points, prix d'une bourse) : ce qu'il faut pour les gagner, puis ce que ça coûte
  const VOIES = [
    { n: 1, nom: 'Acheter des bourses', x: 42, y: 38.9, lieu: 'Ekkal, ruines d’Eldarath',
      pour: (p, prix) => { const n = Math.ceil(p / 100) * 5; return [pluriel(n, 'bourse'), prix ? `≈ ${argent(n * prix)}, un seul voyage` : 'un seul voyage']; },
      texte: 'Cinq bourses noiregueules valent 100 points chez Ekkal, autant de fois que tu veux et quel que soit ton rang. Ce sont les seuls objets de cette réputation qui se vendent.' },
    { n: 2, nom: 'Refaire le Repaire', x: 38.4, y: 32.6, lieu: 'Repaire des Noiregueules', donjon: 1,
      pour: (p) => { const n = Math.ceil(p / 700); return [`${pluriel(n, 'passage')}${n > 1 ? ' au plus' : ''}`, `≈ 1 h${n > 1 ? ' chacun' : ''}, à cinq`]; },
      texte: '100 points par boss et 5 par furbolg, pour tout le groupe, jusqu’à Amical : au moins 700 par passage avec les sept boss. Ce chiffre vient des guides, pas de Blizzard : compare tes points avant et après.' },
    { n: 3, nom: 'Chasser les Mort-bois', x: 62, y: 8.8, encart: 1, lieu: 'Village de Gangrepatte, Gangrebois',
      pour: (p) => chasse(p, 5 + 0.35 * 10, 'furbolg'),
      texte: '5 points par furbolg. Un sur trois porte une coiffure de plumes : Nafien, à côté (65,8), en prend cinq pour 50 points. Garde le totem rituel s’il tombe, il vaut une quête dès Neutre.' },
    { n: 4, nom: 'Chasser les satyres', x: 59, y: 21.8, lieu: 'Campement legashi',
      pour: (p) => chasse(p, 0.35 * 20, 'satyre'),
      texte: 'Un satyre sur trois porte une corne. Ekkal en prend cinq pour 100 points, une fois La menace legashi rendue. Tous les camps se valent : va au moins fréquenté.' },
  ];
  // Ce qui ne se rend qu'une fois, sans condition de rang : { quête du parcours ou nom, points, où }
  const UNIQUES = [
    { id: 86746, nom: 'La menace legashi', detail: '100 points, chez Ekkal' }, { id: 97327, nom: 'les cinq premières bourses', detail: '150 points, chez Ekkal' },
    { id: 92069, nom: 'Les griffes qui pourfendent', detail: '150 points, chez Ogtinc, en donjon' }, { nom: 'Allié des Grumegueules', detail: '150 points et 90 pour ses 18 Mort-bois, chez Grifleur, Gangrebois 51,85' },
  ];
  // Ce que Neutre ouvre : quêtes du parcours, points de réputation qu'elles rendent, et ce qu'on y gagne en plus de l'XP. Les objets
  // cités sont, parmi ceux au choix, les meilleurs pour un druide farouche. doute : quêtes peut-être fermées avant Amical
  const GAINS = [
    { nom: 'La suite de Hurlerage', quetes: [86752, 86791, 86777, 86792, 86796, 86797, 86798, 87346, 86814], points: 750,
      texte: 'Elle passe par Gorn et ouvre la quête du dernier boss du Repaire. Au bout, un bracelet +12 Endurance, +6 Esprit, +8 aux sorts, utile en ours.' },
    { nom: 'Les deux totems rituels', quetes: [8470, 8471], points: 300,
      texte: 'Cinq potions de soins majeures, cinq de mana majeures et 2 po 55. Les totems tombent déjà, sur 3 % des Mort-bois et des Tombe-hiver : garde-les.' },
    { nom: 'Les trois quêtes du Repaire', quetes: [92066, 92065, 92070], points: 400,
      texte: 'Un anneau rare : +14 Force, +10 Esprit et 0,5 % de critique en félin, ou +13 Endurance, +7 Force et 100 d’armure en ours. Un collier +9 Endurance, +12 en puissance d’attaque et 19 de plus contre les humanoïdes. Une cape.' },
    { nom: 'La suite de Claqueronces', quetes: [86799, 86804, 86925, 86926, 86927, 86812, 86813], points: 560, doute: 1,
      texte: 'Fourze la lance. Blizzard écrit que sa quête attend le rang Amical ; le wiki et les fiches disent Neutre : va le voir. Au bout, un collier +10 Agilité, +5 Esprit, et deux recettes : l’eau-de-feu distillée, +35 en puissance d’attaque (alchimie 250), et un cataplasme contre les maladies (secourisme 280).' },
  ];
  // Objets suivis à l'hôtel des ventes, avec le prix du jour de l'enquête : { numéro: [prix en pièces de cuivre, en vente] }
  const BOURSE = 273050, JAMBIERES = 15065, CEINTURE = 19044, RELEVE = { lu: 0, ts: 1798664400, de: { [BOURSE]: [3722, 922], [JAMBIERES]: [65045, 30], [CEINTURE]: [558000, 2] } };
  window.Grumegueules = { RANGS, NEUTRE, VOIES, UNIQUES, GAINS, manque, argent, duree };
  if (typeof document === 'undefined') return;

  // ─── La page ───
  const $ = (id) => document.getElementById(id), P = window.PARCOURS, CLE = 'toun4me.grumegueules', PRIX = 'toun4me.prix', UMBRAL = 'https://umbralmarket.com', MAISON = 111; // hôtel des ventes : Alliance, royaumes Normal d'Europe
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])).replace(/ (?=[:;!?%»])/g, '\u00a0').replace(/« /g, '«\u00a0');
  const garder = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* navigation privée */ } }, relire = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
  const toutes = P.boucles.flatMap((b) => b.arrets.flatMap((a) => a.quetes.map((q) => ({ b, q })))), xpDe = (ids) => toutes.filter(({ q }) => ids.includes(q.id)).reduce((s, { q }) => s + q.xp, 0), sures = GAINS.filter((g) => !g.doute), douteuses = GAINS.filter((g) => g.doute).flatMap((g) => g.quetes), ouvertes = sures.flatMap((g) => g.quetes);
  const lien = (id, nom) => { const l = toutes.find(({ q }) => q.id === id); return l ? `<a href="#parcours/${l.b.id}/${id}">${esc(nom)}</a>` : esc(nom); };
  // points : null tant qu'Ohm Let ne les a pas donnés. Les quêtes de Nafien et de Salfa et leurs 42 furbolgs mènent juste à Inamical
  let etat = relire(CLE, null), prix = relire(PRIX, null); if (!(etat?.rang >= 0 && etat.rang < RANGS.length)) etat = { rang: 1, points: null }; if (!(prix?.ts >= RELEVE.ts)) prix = RELEVE;
  const vendu = (id) => prix.de[id]?.[0] > 0 ? prix.de[id] : null, umbral = (id, texte) => `<a href="${UMBRAL}/forever/item/${id}" target="_blank" rel="noopener noreferrer">${esc(texte)}</a>`;

  $('bilan-rep').innerHTML = `Les Grumegueules te parlent à partir de Neutre : <b>${ouvertes.length} quêtes s’ouvrent, ${nb.format(xpDe(ouvertes))} XP</b>, plus d’un tiers de niveau. ${douteuses.length}\u00a0autres suivent à ce rang ou à Amical, ${nb.format(xpDe(douteuses))} XP. Le tunnel, lui, est sûr dès Inamical.`.replace(/ :/g, '\u00a0:');
  $('rep').innerHTML = RANGS.slice(0, AMICAL).map(([nom]) => `<div><span>${nom}</span></div>`).join('');
  $('liste-voies').innerHTML = VOIES.map((v) => `<li class="arret${v.donjon ? ' donjon' : ''}" data-n="${v.n}"><div class="arret-tete"><span class="sceau" aria-hidden="true">${v.n}</span><div><h4>${esc(v.nom)}</h4><p>${esc(v.lieu)} <span class="coord">${v.x.toFixed(1)}, ${v.y.toFixed(1)}</span></p></div><p class="cout"></p></div><p class="note">${esc(v.texte)}</p>${v.n === 1 ? '<p class="note" id="prix-bourse"></p>' : ''}</li>`).join('');
  $('ouvre').innerHTML = GAINS.map((g) => `<li><div><h4>${lien(g.quetes[0], g.nom)}${g.doute ? ' <b class="type">à Neutre ou à Amical</b>' : ''}</h4><p>${esc(g.texte)}</p></div><p class="cout"><b>${nb.format(xpDe(g.quetes))} XP</b><span>${pluriel(g.quetes.length, 'quête')}</span></p></li>`).join('');

  const ligneDe = (n) => $('liste-voies').querySelector(`[data-n="${n}"]`), surArret = (n) => { const l = ligneDe(n); l.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); l.classList.add('active'); setTimeout(() => l.classList.remove('active'), 1800); };
  for (const [ou, carte, encart] of [['principale', 'azshara', 0], ['encart', 'gangrebois', 1]]) {
    const c = $('voies').querySelector(`.${ou}`), l = VOIES.filter((v) => (v.encart || 0) === encart); window.Cartes.dessiner(c, { carte, arrets: l, surArret, route: false });
    for (const v of l) { const pin = c.querySelector(`[data-n="${v.n}"]`); ligneDe(v.n).addEventListener('pointerenter', () => pin.classList.add('active')); ligneDe(v.n).addEventListener('pointerleave', () => pin.classList.remove('active')); }
  }

  const lirePoints = (champ) => (champ.value === '' ? null : Math.min(2999, Math.max(0, Math.floor(+champ.value) || 0)));
  function montrer() {
    const { rang, points } = etat, neutre = rang >= NEUTRE, m = manque(rang, points || 0, neutre ? AMICAL : NEUTRE), reste = UNIQUES.filter((u) => !u.id || !window.Carnet.faite(u.id)), b = vendu(BOURSE), j = vendu(JAMBIERES), c = vendu(CEINTURE);
    $('parcours').classList.toggle('neutre', neutre); // les quêtes n'y portent plus « dès Neutre »
    $('titre-grumegueules').textContent = neutre ? `${RANGS[rang][0]} chez les Grumegueules` : 'Devenir neutre chez les Grumegueules';
    [...$('rep').children].forEach((d, i) => d.style.setProperty('--p', i < rang ? 1 : i > rang ? 0 : (points || 0) / RANGS[i][1]));
    $('rang').hidden = rang > NEUTRE; $('voies').hidden = rang > NEUTRE;
    const [r, p] = $('rang').querySelectorAll('select, input'); r.value = rang; if (lirePoints(p) !== points) p.value = points ?? '';
    $('reste-rep').innerHTML = !neutre ? `<b>${nb.format(m)} points${points == null ? ' au plus' : ''}</b> te séparent de Neutre.${points == null && rang === 1 ? ' Les quêtes de Nafien et de Salfa mènent au tout début d’Inamical : note ton chiffre, le calcul se refait.' : ''}`
      : `<b>C’est fait.</b> Commence par ${lien(86752, 'Ekkal, qui t’envoie à Ursolan')}.${rang === NEUTRE ? ` Il te reste ${nb.format(m)} points jusqu’à Amical : les ${ouvertes.length} quêtes ouvertes en rendent ${nb.format(sures.reduce((s, g) => s + g.points, 0))}.` : ''}`;
    $('conseil').hidden = neutre;
    $('uniques').innerHTML = `À rendre une seule fois, en plus : ${reste.map((u) => `${u.id ? lien(u.id, u.nom) : esc(u.nom)} (${esc(u.detail)})`).join(', ')}.`.replace(/ :/g, '\u00a0:');
    for (const v of VOIES) { const [quoi, cout] = v.pour(m, b?.[0]); ligneDe(v.n).querySelector('.cout').innerHTML = `<b>${esc(quoi)}</b><span>${esc(cout)}</span>`; }
    const quand = new Date(prix.ts * 1000).toLocaleString('fr-FR', { day: 'numeric', month: 'long', hour: 'numeric' }).replace(/ à /, ', ');
    $('prix-bourse').innerHTML = `${b ? `${umbral(BOURSE, 'Bourse noiregueule')}\u00a0: ${argent(b[0])} pièce, ${nb.format(b[1])} en vente` : 'Aucune bourse en vente'} (${quand}). <a href="${UMBRAL}/forever" target="_blank" rel="noopener noreferrer">Data by Umbral Market</a>`;
    $('apres').innerHTML = [
      ['Amical', `Meilosh vend enfin ses patrons. Pour toi, le Harnais (cuir 250) et les ${umbral(JAMBIERES, 'Jambières de l’ours de guerre')} (cuir 260), avec la spécialisation tribale. Les jambières, +28 Force, +18 Agilité, +12 Endurance, sont ton premier choix farouche avant les raids.${j ? ` Toutes faites, elles valent ${argent(j[0])} : n’attends pas ce rang pour les porter.` : ''}`],
      ['Honoré', `Le patron du ${umbral(CEINTURE, 'Pouvoir des Grumegueules')} (cuir 265), une ceinture +21 Force, +14 Agilité, +9 Endurance${c ? `, à ${argent(c[0])} toute faite` : ''}. Chez Gorn, un sac qui rend 1${'\u202f'}000 points de vie.`],
      ['Révéré', 'Le patron des Batailleurs grumegueules (cuir 295), des gants +21 Force, +14 Agilité, +9 Endurance.'],
      ['Exalté', 'Le Défenseur des Grumegueules, un bijou : un ancêtre se bat pour toi et te soigne pendant 20 s, toutes les 5 min.'],
    ].filter((_, i) => i + AMICAL > rang).map(([nom, texte], i) => `<li><h4>${nom}<span>+${nb.format(RANGS[RANGS.findIndex(([n]) => n === nom) - 1][1])} points</span></h4><p>${texte.replace(/ (?=[:;!?%])/g, '\u00a0')}</p></li>`).join('');
  }

  $('rang').addEventListener('input', (e) => {
    const [r, p] = $('rang').querySelectorAll('select, input'), v = lirePoints(p); if (v != null && String(v) !== p.value) p.value = v;
    etat = { rang: +r.value, points: e.target === r && +r.value !== etat.rang ? null : v }; garder(CLE, etat); montrer();
  });
  $('boucles').addEventListener('change', montrer); // une remise unique cochée dans le parcours

  // L'armurerie dit le rang dès Neutre ; elle l'emporte quand elle en sait plus
  const cumul = (e) => manque(0, 0, e.rang) + (e.points || 0);
  async function lireRang() {
    const r = await fetch(`${location.origin}/api/characters?instance=labase`, { cache: 'no-cache' }); if (!r.ok) return;
    const f = (await r.json()).characters?.find((x) => x.key === 'eu/ohm-let')?.profile?.reputations?.find((x) => /timbermaw|grumegueule/i.test(`${x.id} ${x.nom}`)), rang = ['HOSTILE', 'UNFRIENDLY', 'NEUTRAL', 'FRIENDLY', 'HONORED', 'REVERED', 'EXALTED'].indexOf(f?.rang);
    const lu = { rang, points: f?.valeur || 0 }; if (rang < 0 || cumul(lu) <= cumul(etat)) return; etat = lu; garder(CLE, etat); montrer();
  }
  // Prix : une lecture par heure au plus, un objet après l'autre (conditions d'Umbral Market, voir hv.js) ; en panne, les derniers connus
  async function lirePrix() {
    if (Date.now() - prix.lu < 36e5) return; const de = {}; let ts = prix.ts;
    for (const id of [BOURSE, JAMBIERES, CEINTURE]) {
      const r = await fetch(`${UMBRAL}/api/forever/v1/item/${id}?region=eu`, { credentials: 'omit', referrerPolicy: 'no-referrer' }); if (!r.ok) return;
      const p = (await r.json()).prices?.find((x) => x.house === MAISON); de[id] = [p?.mkt || 0, p?.qty || 0]; ts = Math.max(ts, p?.ts || 0);
    }
    prix = { lu: Date.now(), ts, de }; garder(PRIX, prix); montrer();
  }
  montrer();
  lireRang().catch(() => {}); // sans réponse, la saisie suffit
  new IntersectionObserver((l, o) => { if (l.some((e) => e.isIntersecting)) { o.disconnect(); lirePrix().catch(() => {}); } }, { rootMargin: '300px' }).observe($('grumegueules'));
})();
