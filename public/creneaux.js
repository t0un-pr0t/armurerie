'use strict';
// Créneaux de jeu : les heures où jouent les personnages de l'instance, d'après les mises à jour de leurs fiches
// (creneaux.js du serveur, GET /api/creneaux : 8 semaines, heure de Paris). Carte de chaleur faite d'une vraie table :
// jours en lignes, heures en colonnes, nombre de personnages vus dans chaque case. Bulle au survol, au toucher et au
// focus ; flèches, Début et Fin d'une case à l'autre. Relue toutes les 10 minutes et à la fin de chaque
// réactualisation (app.js appelle Creneaux.relire). Le bloc est dans la grille des personnages (#list), comme
// l'hôtel des ventes. Utilise $, esc et api d'app.js. Armurerie à part (a-part.js) : « Présences », avec seulement les
// personnages au-dessus d'un niveau.
window.Creneaux = (() => {
  const bloc = $('#creneaux');
  if (!bloc) return null;

  const JOUR = 24 * 3600 * 1000;
  const RELIRE_MS = 10 * 60 * 1000;
  const PEU = 14; // jours de relevés jusqu'auxquels la grille est dite encore peu fournie
  const JOURS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
  const h = (n) => `${n} h`;
  const plage = (j, n) => `${JOURS[j]} ${h(n)} – ${h(n + 1)}`;
  // Rampe or : 1, 2, 3, 4 et + ; n0 : case vide. Au-delà de 12 personnages, toutes les soirées seraient à « 4 et + » : chaque
  // teinte couvre alors plusieurs nombres (pas), d'après la case la plus remplie.
  let pas = 1;
  const teinte = (n) => `n${Math.min(Math.ceil(n / pas), 4)}`;
  const tranche = (i) => { const de = (i - 1) * pas + 1; return i === 4 ? `${de} et +` : pas > 1 ? `${de} à ${i * pas}` : `${de}`; };
  const titre = window.APart ? 'Présences' : 'Créneaux de jeu';
  const quoi = (n) => (window.APart?.presences ? `${n ?? ''} personnages au-dessus du niveau ${window.APart.presences}`.trim() : 'mises à jour des fiches');
  // « 1er décembre » : Intl écrit « 1 décembre »
  const date = (iso) => new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }).replace(/^1(?=\s)/, '1er');

  bloc.innerHTML = `
    <div class="tete">
      <h2 id="creneaux-titre">${titre}</h2>
      <span class="sous" id="cr-sous">${quoi()}, 8 dernières semaines, heure de Paris</span>
    </div>
    <p class="cr-phrase" id="cr-phrase">Chargement…</p>
    <div class="cr-grille" id="cr-grille"></div>
    <div class="cr-legende" id="cr-legende" hidden></div>
    <p class="cr-note">Blizzard met une fiche à jour surtout quand le personnage se déconnecte : une case marque
      plutôt la fin d'une session de jeu. <span id="cr-peu"></span></p>
    <div class="cr-bulle" id="cr-bulle" aria-hidden="true" hidden></div>`;
  const sous = bloc.querySelector('#cr-sous');
  const phrase = bloc.querySelector('#cr-phrase');
  const grille = bloc.querySelector('#cr-grille');
  const legende = bloc.querySelector('#cr-legende');
  const peu = bloc.querySelector('#cr-peu');
  const bulle = bloc.querySelector('#cr-bulle');

  let vue = null;
  let persos = new Map(); // cle -> { nom, classe }
  let actif = null;       // [jour, heure] de la case qui prend le focus au clavier
  let enAttente = false;  // relecture arrivée pendant un survol ou une lecture au clavier : dessinée à la sortie

  const nom = (cle) => persos.get(cle)?.nom || cle;
  // « vus 3 mardis » : jours distincts où au moins un de ces personnages a été vu dans le créneau
  const vus = (j, c) => `${c.persos.length > 1 ? 'vus' : 'vu'} ${c.vus} ${JOURS[j]}${c.vus > 1 ? 's' : ''}`;
  const texte = (j, n, c) => `${plage(j, n)} : ${c.persos.length ? `${c.persos.map(nom).join(', ')} (${vus(j, c)})` : 'aucun relevé'}`;

  function dessiner(doux = false) {
    if (!vue) return;
    if (doux && (grille.matches(':hover') || grille.contains(document.activeElement))) { enAttente = true; return; }
    enAttente = false;
    bulle.hidden = true;
    persos = new Map(vue.personnages.map((p) => [p.cle, p]));
    const total = vue.personnages.length;
    const m = vue.meilleur;
    pas = total > 12 ? Math.max(1, Math.ceil((m?.persos.length || 0) / 4)) : 1;
    sous.textContent = `${quoi(total)}, ${vue.semaines} dernières semaines, heure de Paris · ${vue.releves} relevé${vue.releves > 1 ? 's' : ''}`;
    phrase.innerHTML = !m ? "Aucun relevé pour l'instant : la grille se remplit à chaque lecture des fiches."
      : m.persos.length > 1 ? `Meilleur créneau : <b>${plage(m.jour, m.heure)}</b> · <span class="cr-nb">${m.persos.length} persos sur ${total}</span>`
      : total < 2 ? `Créneau le plus fréquent : <b>${plage(m.jour, m.heure)}</b> (${vus(m.jour, m)})`
      : 'Pas encore de créneau commun : aucune heure où deux persos ont joué.';
    if (!actif) actif = m ? [m.jour, m.heure] : [0, 0];

    const tete = `<tr><th scope="col" class="coin"><span class="lecteur">Jour</span></th>${Array.from({ length: 24 }, (_, n) =>
      `<th scope="col"${n % 3 ? ' class="sec"' : ''}><span aria-hidden="true">${n}</span><span class="lecteur">${h(n)}</span></th>`).join('')}</tr>`;
    const lignes = vue.cases.map((ligne, j) => `<tr><th scope="row"><span aria-hidden="true">${JOURS[j].slice(0, 3)}.</span>`
      + `<span class="lecteur">${JOURS[j]}</span></th>${ligne.map((c, n) => `<td class="${teinte(c.persos.length)}" data-j="${j}" data-h="${n}"`
        + ` tabindex="${j === actif[0] && n === actif[1] ? 0 : -1}">${c.persos.length ? `<span aria-hidden="true">${c.persos.length}</span>` : ''}`
        + `<span class="lecteur">${esc(texte(j, n, c))}</span></td>`).join('')}</tr>`).join('');
    grille.innerHTML = `<table role="grid" aria-readonly="true">
      <caption class="lecteur">Personnages vus par jour et par heure de Paris, ${vue.semaines} dernières semaines.
        Flèches pour aller d'une case à l'autre.</caption>
      <thead>${tete}</thead><tbody>${lignes}</tbody></table>`;

    // Légende : seulement les teintes possibles avec le nombre de personnages de l'instance
    legende.innerHTML = total ? `<span>Persos par créneau :</span>${['aucun', ...[1, 2, 3, 4].map(tranche)].slice(0, Math.min(total, 4) + 1)
      .map((t, i) => `<span><i class="n${i}"></i>${t}</span>`).join('')}` : '';
    legende.hidden = !total;
    peu.textContent = Date.now() - Date.parse(vue.debut) <= PEU * JOUR
      ? `Encore peu de relevés (depuis le ${date(vue.debut)}) : la grille se précise au fil des semaines.` : '';
  }

  // Bulle au-dessus de la case : créneau, personnages à la couleur de leur classe, jours où ils ont été vus
  function montrer(td) {
    const j = Number(td.dataset.j), n = Number(td.dataset.h);
    const c = vue?.cases[j]?.[n];
    if (!c) return;
    const noms = c.persos.map((cle) => {
      const classe = persos.get(cle)?.classe;
      return `<span class="${classe ? `cls-name cls-${esc(classe)}` : 'nom'}">${esc(nom(cle))}</span>`;
    });
    bulle.innerHTML = `<b>${plage(j, n)}</b> : ${noms.length ? `${noms.join(', ')} <span class="vus">(${vus(j, c)})</span>`
      : '<span class="vus">aucun relevé</span>'}`;
    bulle.hidden = false;
    const r = td.getBoundingClientRect(), rb = bloc.getBoundingClientRect();
    const demi = bulle.offsetWidth / 2;
    const x = r.left - rb.left - bloc.clientLeft + r.width / 2;
    bulle.style.left = `${Math.max(demi + 4, Math.min(bloc.clientWidth - demi - 4, x))}px`;
    bulle.style.top = `${r.top - rb.top - bloc.clientTop - 4}px`;
  }
  const caseDe = (cible) => cible?.closest?.('td[data-j]');
  // Le pointeur quitte une case : la bulle revient à la case qui a le focus, s'il y en a une
  function retour() {
    const td = caseDe(grille.contains(document.activeElement) ? document.activeElement : null);
    if (td) montrer(td); else bulle.hidden = true;
    return td;
  }

  for (const type of ['pointerover', 'pointerdown']) {
    grille.addEventListener(type, (e) => { const td = caseDe(e.target); if (td) montrer(td); else retour(); });
  }
  grille.addEventListener('pointerleave', () => { if (!retour() && enAttente) dessiner(); });
  grille.addEventListener('focusin', (e) => {
    const td = caseDe(e.target);
    if (!td) return;
    for (const x of grille.querySelectorAll('td[tabindex="0"]')) if (x !== td) x.tabIndex = -1;
    td.tabIndex = 0;
    actif = [Number(td.dataset.j), Number(td.dataset.h)];
    montrer(td);
  });
  grille.addEventListener('focusout', (e) => {
    if (grille.contains(e.relatedTarget)) return;
    bulle.hidden = true;
    if (enAttente && !grille.matches(':hover')) dessiner();
  });
  grille.addEventListener('keydown', (e) => {
    const td = caseDe(e.target);
    if (!td) return;
    let j = Number(td.dataset.j), n = Number(td.dataset.h);
    switch (e.key) {
      case 'ArrowLeft': n--; break;
      case 'ArrowRight': n++; break;
      case 'ArrowUp': j--; break;
      case 'ArrowDown': j++; break;
      case 'Home': n = 0; if (e.ctrlKey) j = 0; break;
      case 'End': n = 23; if (e.ctrlKey) j = 6; break;
      default: return;
    }
    e.preventDefault();
    j = Math.max(0, Math.min(6, j));
    n = Math.max(0, Math.min(23, n));
    grille.querySelector(`td[data-j="${j}"][data-h="${n}"]`)?.focus();
  });

  async function relire() {
    clearTimeout(relire.t);
    try { vue = await api('GET', '/api/creneaux'); dessiner(true); }
    catch (e) { if (!vue) phrase.textContent = `Créneaux indisponibles : ${e.message}`; }
    relire.t = setTimeout(relire, RELIRE_MS);
  }
  relire();
  return { relire };
})();
