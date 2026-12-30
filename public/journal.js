'use strict';
// Journal d'activité : bandeau au-dessus des cartes, avec ce que les lectures de l'armurerie ont vu changer chez les
// personnages de l'instance (journal.js du serveur, GET /api/journal, 7 jours). Replié : les 6 derniers événements des
// 48 dernières heures ; déplié : les 7 jours, rangés par jour. Relu chaque minute, et à la fin de chaque réactualisation
// (app.js appelle Journal.relire). Utilise esc et api de commun.js, nombre d'app.js.
window.Journal = (() => {
  const section = $('#journal');
  if (!section) return null;
  const HEURE = 3600 * 1000;
  const REPLIE = 6;
  const RELIRE_MS = 60 * 1000;
  // Métiers : l'armurerie les nomme en anglais ; nom français et article pour « apprend … » (metiers.js)
  const METIERS = window.Metiers?.METIERS || {};
  const A_LA_CARTE = { arathi: 'au', goulet: 'au', sombrelance: 'aux' };

  section.innerHTML = `<div class="tete">
      <h2 id="journal-titre">Journal</h2><span class="sous"></span>
      <button type="button" aria-expanded="false" aria-controls="journal-liste" hidden></button>
    </div>
    <div id="journal-liste" class="journal-liste"></div>`;
  const sous = section.querySelector('.sous');
  const bouton = section.querySelector('button');
  const liste = section.querySelector('#journal-liste');
  let evenements = null;
  let deplie = false;
  let dessine = '';

  const wowhead = (id) => `https://www.wowhead.com/forever/item=${encodeURIComponent(id)}`;
  const jour = (d) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
  const veille = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return jour(d); };
  const hhmm = (d) => d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  // « 1er décembre » : Intl écrit « 1 décembre »
  const premier = (s) => s.replace(/(^|\s)1(?=\s\p{L})/u, '$11er');
  // « il y a 5 min », « il y a 3 h », « hier 14:05 », « avant-hier »
  const quand = (iso) => {
    const d = new Date(iso);
    const s = Math.round((Date.now() - d) / 1000);
    if (s < 60) return "à l'instant";
    if (s < 3600) return `il y a ${Math.round(s / 60)} min`;
    if (s < 86400) return `il y a ${Math.round(s / 3600)} h`;
    if (jour(d) === veille(1)) return `hier ${hhmm(d)}`;
    if (jour(d) === veille(2)) return 'avant-hier';
    return premier(d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }));
  };
  const titreJour = (d) => {
    if (jour(d) === veille(0)) return "Aujourd'hui";
    if (jour(d) === veille(1)) return 'Hier';
    const t = premier(d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }));
    return t.charAt(0).toUpperCase() + t.slice(1);
  };

  function texte(e) {
    switch (e.type) {
      case 'niveau':
        return e.a - e.de === 1 ? `atteint le niveau ${e.a}` : `passe du niveau ${e.de} au niveau ${e.a}`;
      case 'objet':
        return `équipe <a class="objet ${esc(e.qualite)}" href="${wowhead(e.id)}" target="_blank" rel="noopener"${
          e.emplacement ? ` title="${esc(`${e.emplacement} : ${e.nom}`)}"` : ''}>${e.icone
          ? `<img src="${esc(e.icone)}" alt="" loading="lazy" onerror="this.remove()">` : ''}${esc(e.nom)}</a>`;
      case 'grade':
        return e.nom ? `devient ${esc(e.nom)}` : `atteint le rang JcJ ${e.rang}`;
      case 'metier': {
        const { article, nom } = METIERS[e.nom] || { article: 'le métier ', nom: e.nom };
        return e.appris ? `apprend ${article}${esc(nom)}` : `atteint ${e.palier} en ${esc(nom)}`;
      }
      case 'vh':
        return `dépasse ${nombre(e.palier)} victoires honorables`;
      case 'victoires': {
        const ou = A_LA_CARTE[e.carte] ? `${A_LA_CARTE[e.carte]} ${esc(e.champ)}` : `en champ de bataille (${esc(e.champ)})`;
        return `remporte sa ${e.palier === 1 ? 'première' : `${nombre(e.palier)}ᵉ`} victoire ${ou}`;
      }
      case 'reputation':
        return `atteint ${esc(e.standing)} · ${esc(e.faction)}`;
      case 'tournoi': {
        const page = `/simulateur/tournoi.html?instance=${encodeURIComponent(e.instance || '')}&amp;semaine=${encodeURIComponent(e.semaine || '')}`;
        const n = Number(e.gagnes);
        return `remporte le <a class="tournoi" href="${page}">tournoi des ${esc(e.tranche)}</a> (${n} match${n > 1 ? 's' : ''} sur ${Number(e.matchs)})`;
      }
      case 'correctif': {
        const jour = new Date(`${e.date}T12:00:00Z`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
        const titre = (page) => `Correctif Blizzard du ${esc(jour)} : <a href="${page}#correctifs">${esc(e.titre)}</a>`;
        return window.APart ? titre(`${window.APart.racine}/classements`) : `${titre('/simulateur/classements.html')}, à transposer dans le simulateur`;
      }
      default:
        return null;
    }
  }
  const ligne = (e) => {
    const t = texte(e);
    if (t == null) return '';
    const date = premier(new Date(e.t).toLocaleString('fr-FR', { dateStyle: 'full', timeStyle: 'short' }));
    return `<li><time datetime="${esc(e.t)}" title="${esc(date)}"></time>
      <span class="quoi">${e.perso ? `<span class="cls-name cls-${esc(e.classe || '')}">${esc(e.perso)}</span> ` : ''}${t}</span></li>`;
  };

  // Le HTML est comparé sans les heures : on ne remplace la liste (et le focus clavier qu'elle contient) que si
  // les événements montrés changent ; sinon seuls les « il y a » sont mis à jour.
  function dessiner() {
    if (!evenements) return;
    const recents = evenements.filter((e) => Date.now() - new Date(e.t) < 48 * HEURE);
    const montres = deplie ? evenements : recents.slice(0, REPLIE);
    let html;
    if (!evenements.length) {
      html = `<p class="vide">Le journal se remplit à chaque lecture de l'armurerie : niveaux, objets rares et épiques,
        grades, métiers, réputations, VH et victoires en champ de bataille${window.APart ? '' : ' ; et chaque semaine, les vainqueurs du tournoi'}.</p>`;
    } else if (!montres.length) {
      html = '<p class="vide">Rien de nouveau depuis 48 h.</p>';
    } else if (deplie) {
      const jours = [];
      for (const e of montres) {
        const d = new Date(e.t);
        if (jours.at(-1)?.cle !== jour(d)) jours.push({ cle: jour(d), titre: titreJour(d), ev: [] });
        jours.at(-1).ev.push(e);
      }
      html = jours.map((j) => `<h3>${esc(j.titre)}</h3><ul>${j.ev.map(ligne).join('')}</ul>`).join('');
    } else {
      html = `<ul>${montres.map(ligne).join('')}</ul>`;
    }
    if (html !== dessine) { liste.innerHTML = html; dessine = html; }
    for (const el of liste.querySelectorAll('time[datetime]')) {
      el.textContent = deplie ? hhmm(new Date(el.getAttribute('datetime'))) : quand(el.getAttribute('datetime'));
    }

    section.classList.toggle('deplie', deplie);
    sous.textContent = deplie ? '7 derniers jours' : '48 dernières heures';
    const reste = evenements.length > montres.length;
    bouton.hidden = !deplie && !reste;
    bouton.setAttribute('aria-expanded', String(deplie));
    bouton.textContent = deplie ? 'Replier ▴'
      : recents.length > REPLIE ? `Voir tout (${evenements.length}) ▾` : 'Voir 7 jours ▾';
  }

  bouton.addEventListener('click', () => { deplie = !deplie; dessiner(); });

  async function relire() {
    clearTimeout(relire.t);
    try {
      evenements = (await api('GET', '/api/journal')).evenements || [];
      section.hidden = false;
      dessiner();
    } catch { /* serveur injoignable : app.js l'affiche déjà ; le bandeau garde son dernier état */ }
    relire.t = setTimeout(relire, RELIRE_MS);
  }
  relire();
  return { relire };
})();
