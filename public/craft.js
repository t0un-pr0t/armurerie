// « J'ai besoin d'un craft » (armurerie à part) : le panneau qu'ouvre le bouton de l'en-tête. On y met un objet (nom ou lien Wowhead),
// ou un métier et un niveau ; le serveur (artisans.js) dit qui peut le faire, et un clic mène à sa fiche, dans la liste.
// Se sert des fonctions de la page des personnages (app.js), chargée avant.
'use strict';

(() => {
  const panneau = $('#craft'), bouton = $('#ouvrir-craft'), form = $('#craft-demande'), reponse = $('#craft-reponse');
  const champ = (n) => form.elements.namedItem(n);
  const ICONES = 'https://render.worldofwarcraft.com/forever-eu/icons/56';
  const ATTENTE = 250; // le temps de finir un mot
  const VISIBLES = 8; // artisans montrés d'emblée, par groupe

  const options = (liste, vide) => `<option value="">${vide}</option>${liste.map(([v, n]) => `<option value="${esc(v)}">${esc(n)}</option>`).join('')}`;
  champ('metier').innerHTML = options(Object.entries(Metiers.METIERS).map(([cle, m]) => [cle, m.nom]).sort((a, b) => a[1].localeCompare(b[1], 'fr')), 'Choisir');
  // Le menu des spécialisations n'apparaît que pour un métier qui en a
  function remplirSpecialites(metier, choisie = '') {
    const choix = Object.entries(Metiers.SPECIALITES[metier]?.choix || {}), menu = champ('specialite');
    menu.innerHTML = options(choix, 'Peu importe');
    menu.value = choisie;
    menu.closest('label').hidden = !choix.length;
  }
  // Ce que demande la recette trouvée ; sans recette, les champs se vident
  function remplir(r) {
    champ('metier').value = r?.metier || '';
    champ('niveau').value = r?.niveau || '';
    remplirSpecialites(r?.metier, r?.spe || '');
  }

  // ---------- la réponse ----------

  const nomMetier = (r) => `${Metiers.nom(r.metier)} ${r.niveau}`;
  const specialite = (r) => (r.spe ? `, spécialisation ${Metiers.specialite(r.metier, r.spe)}` : '');
  const lienRecette = (r) => (r.objet ? Wowhead.lien({ id: r.objet }) : `href="https://www.wowhead.com/forever/fr/spell=${r.sort}" target="_blank" rel="noopener"`);
  const icone = (r) => `<img src="${ICONES}/${r.icone}.jpg" alt="" loading="lazy" onerror="this.style.visibility='hidden'">`;
  const phrase = (texte, classe = '') => `<p class="${classe || 'note'}">${insecables(texte)}</p>`;

  const suggestion = (r) => `<li><button type="button" data-sort="${r.sort}">${icone(r)}<span class="nom ${esc(r.qualite)}">${esc(r.nom)}</span>
    <small>${esc(nomMetier(r))}${r.auPlus ? ' au plus' : ''}${r.lie ? ' · lié quand ramassé' : ''}</small></button></li>`;
  const recette = (r) => `<p class="recette"><a class="${esc(r.qualite)}" ${lienRecette(r)}>${icone(r)}<span>${esc(r.nom)}</span></a>
    <span>${esc(nomMetier(r))}${r.auPlus ? ' au plus' : ''}${esc(specialite(r))}</span></p>
    ${r.auPlus && !r.lie ? phrase("Aucun plan connu : elle s'apprend sans doute chez un maître. Les données du jeu ne donnent pas son niveau exact, seulement ce maximum.") : ''}`;

  const avis = (a) => (a.manque && !a.aVerifier.includes('niveau') ? `il lui manque ${a.manque} point${a.manque > 1 ? 's' : ''}`
    : a.aVerifier.length ? `${a.aVerifier.map((x) => (x === 'niveau' ? 'niveau' : 'spécialisation')).join(' et ')} à lui demander` : a.specialite ? `spécialisation ${a.specialite}` : '');
  const artisan = (metier) => (a) => `<li class="card pliee cls-${esc(a.classe || '')}"><button type="button" data-cle="${esc(a.cle)}" data-metier="${esc(metier)}">
      <span class="avatar" style="background-image:url('${esc(a.avatar || `/simulateur/icones/classicon_${a.classe}.jpg`)}')"></span>
      <span class="who"><b>${esc(a.nom)}</b>
        ${a.vu ? `<span class="sub">vu ${vuIlYA(a.vu)}</span>` : ''}
        ${avis(a) ? `<span class="sub avis">${esc(avis(a))}</span>` : ''}</span>
      <span class="lvl"><span class="lecteur">${esc(Metiers.nom(metier))} </span>${a.competence}<small>sur ${a.max ?? 300}</small></span>
    </button></li>`;
  const artisansDe = (liste, metier, classe = '') => `<ul class="artisans ${classe}">${liste.map(artisan(metier)).join('')}</ul>`;
  const groupe = (titre, liste, metier, classe) => (!liste.length ? '' : `<div class="label">${titre}</div>${artisansDe(liste.slice(0, VISIBLES), metier, classe)}${
    liste.length > VISIBLES ? `<details><summary>${liste.length - VISIBLES > 1 ? `Voir les ${liste.length - VISIBLES} autres` : "Voir l'autre"}</summary>${artisansDe(liste.slice(VISIBLES), metier)}</details>` : ''}`);

  function resultat({ prets, aVoir, tropBas }, { metier, niveau }) {
    const nom = Metiers.nom(metier);
    if (!prets.length && !aVoir.length) {
      return tropBas.length ? `${phrase(`Personne n'a encore ${niveau} en ${nom}.`, 'vide')}${groupe('Les plus proches', tropBas, metier)}`
        : phrase("Personne dans la liste n'a le métier ou la spécialisation qu'il faut.", 'vide');
    }
    const [premier, ...suite] = prets.length ? prets : aVoir, autres = prets.length ? aVoir : [];
    return `${groupe('À contacter en premier', [premier], metier, 'premier')}${groupe(prets.length ? 'Peuvent aussi le faire' : 'Sinon', suite, metier)}${groupe('À vérifier avec eux', autres, metier)}
      ${phrase(`L'armurerie ne dit pas quelles recettes chacun connaît : demandez avant de réunir les composants.${
        aVoir.some((a) => a.aVerifier.includes('specialite')) ? ' Une spécialisation connue se note sur la fiche, dans « Spécialisation ? » : la recherche suivante en tiendra compte.' : ''}`)}`;
  }

  // ---------- la demande ----------

  let numero = 0, attente = null; // une réponse arrivée après une autre saisie est ignorée
  async function demander(parametres, montrer) {
    clearTimeout(attente);
    const moi = ++numero;
    try {
      const r = await api('GET', `/api/craft?${new URLSearchParams(parametres)}`);
      if (moi === numero) reponse.innerHTML = montrer(r);
    } catch (e) {
      if (moi !== numero) return;
      if (parametres.quoi) remplir(null);
      reponse.innerHTML = phrase(e.message, 'vide');
    }
  }
  const effacer = () => { clearTimeout(attente); numero++; reponse.innerHTML = ''; };

  // Un objet : sa recette remplit le métier, le niveau et la spécialisation ; plusieurs recettes se choisissent
  const chercher = (quoi) => demander({ quoi }, ({ recettes, total, artisans }) => {
    remplir(total > 1 ? null : recettes[0]);
    if (total > 1) {
      return `<ul class="recettes">${recettes.map(suggestion).join('')}</ul>${total > recettes.length ? phrase(`Et ${total - recettes.length} autres : précisez le nom.`) : ''}`;
    }
    const [r] = recettes;
    return recette(r) + (artisans ? resultat(artisans, r) : phrase(`Lié quand ramassé : personne ne peut le fabriquer pour vous. Il faut avoir soi-même ${nomMetier(r)}${r.auPlus ? ' au plus' : ''}${specialite(r)}.`, 'vide'));
  });
  function parMetier() {
    const metier = champ('metier').value, niveau = champ('niveau').value;
    champ('quoi').value = '';
    if (!metier) { effacer(); if (niveau) reponse.innerHTML = phrase('Choisissez aussi le métier.'); return; }
    demander({ metier, niveau, specialite: champ('specialite').value }, ({ artisans }) => resultat(artisans, { metier, niveau }));
  }
  const saisie = () => {
    const quoi = champ('quoi').value.trim();
    if (quoi.length < 2) { effacer(); remplir(null); } else chercher(quoi);
  };

  form.addEventListener('input', (e) => {
    if (e.target.name === 'metier') remplirSpecialites(e.target.value);
    clearTimeout(attente);
    numero++;
    attente = setTimeout(e.target.name === 'quoi' ? saisie : parMetier, e.target.matches('select') ? 0 : ATTENTE);
  });
  form.addEventListener('submit', (e) => { e.preventDefault(); if (champ('quoi').value.trim()) saisie(); else parMetier(); });

  function ouvrir(oui) {
    panneau.hidden = !oui;
    bouton.setAttribute('aria-expanded', String(oui));
    (oui ? champ('quoi') : bouton).focus();
  }
  bouton.addEventListener('click', () => ouvrir(panneau.hidden));
  $('#fermer-craft').addEventListener('click', () => ouvrir(false));

  // ---------- vers la fiche ----------

  // Ouvre la fiche du personnage dans la liste, du côté de ses métiers, et y fait défiler la page
  async function allerA(cle, metier) {
    const carte = () => list.querySelector(`article.card[data-key="${CSS.escape(cle)}"]`);
    retourner(cle, '');
    if (!carte()) regler({ ...Filtres.DEFAUT, tri: reglages.tri }); // caché par les filtres
    await deplier(cle, true);
    const el = carte();
    if (!el) throw new Error("Ce personnage n'est plus dans la liste.");
    const m = `[data-metier="${CSS.escape(metier)}"]`;
    for (const x of list.querySelectorAll('.visee')) x.classList.remove('visee');
    for (const x of [el, ...el.querySelectorAll(`.metier${m}, .spe-metier:has(${m})`)]) x.classList.add('visee');
    el.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
  reponse.addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (b?.dataset.sort) { champ('quoi').value = b.querySelector('.nom').textContent; chercher(`spell=${b.dataset.sort}`); champ('quoi').focus(); }
    if (!b?.dataset.cle) return;
    try { await allerA(b.dataset.cle, b.dataset.metier); showError(''); } catch (err) { showError(err.message); }
  });
})();
