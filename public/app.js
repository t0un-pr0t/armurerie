'use strict';
// Page des personnages. Fonctions communes ($, esc, ago, api, INSTANCE) : commun.js

const list = $('#list');
// Blocs de la grille placés après les personnages, dans cet ordre : les traversées de la faction (traversees.js, deux
// dernières colonnes, en bas à droite des cartes), l'hôtel des ventes (hv.js, trois colonnes, première place libre
// assez large : à côté des traversées quand la rangée en a cinq) et les créneaux de jeu (creneaux.js, deux colonnes :
// à droite de l'hôtel des ventes quand la rangée en a cinq). Rangés dès maintenant, alors que ces blocs sont vides.
// Armurerie à part : les présences, puis les traversées, en haut de la dernière colonne (style.css).
const BLOCS = (window.APart ? [$('#creneaux'), window.Traversees?.element] : [window.Traversees?.element, $('#hv'), $('#creneaux')]).filter(Boolean);
list.append(...BLOCS);
if (window.APart) {
  window.Traversees?.element.setAttribute('id', 'traversees'); // lien de renderGuilde
  // Les petites cartes font des rangées basses : chaque bloc en couvre autant que sa hauteur en demande (à un quart près, que
  // ses rangées se partagent), et les cartes continuent dessous. Refait quand le contenu d'un bloc change de taille ; sur
  // une seule colonne, rien à caler.
  const caler = () => {
    const s = getComputedStyle(list), ecart = parseFloat(s.rowGap), rangee = parseFloat(s.getPropertyValue('--rangee'));
    for (const b of BLOCS) {
      b.style.gridRow = '';
      if (!rangee) continue;
      b.style.alignSelf = 'start'; // sa hauteur naturelle, le temps de la mesurer
      const hauteur = b.offsetHeight;
      b.style.alignSelf = '';
      b.style.gridRow = `span ${Math.ceil((hauteur + ecart) / (rangee + ecart) - 0.25)}`;
    }
  };
  // Une fois les blocs remplis par leurs scripts, chargés après celui-ci
  document.addEventListener('DOMContentLoaded', () => {
    const suivi = new ResizeObserver(caler);
    for (const b of BLOCS) for (const x of b.querySelectorAll(':scope > :not(.cr-bulle)')) suivi.observe(x);
  });
}
const POLL_MS = 60 * 1000;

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
// Noms des champs de bataille quand la fiche n'en a pas encore (même ordre que simplifyBattlegrounds du serveur)
const NOMS_CHAMPS = { arathi: "Bassin d'Arathi", goulet: 'Goulet des Chanteguerres', sombrelance: 'Îles des Sombrelances' };
const AU_CHAMP = { arathi: "au Bassin d'Arathi", goulet: 'au Goulet des Chanteguerres', sombrelance: 'aux Îles des Sombrelances' };
// Champ de bataille d'une faction (slug d'Equipement.etatReputation), d'un côté ou de l'autre
const champDeFaction = (slug) => Object.keys(FACTIONS_CHAMPS).find((cle) => FACTIONS_CHAMPS[cle].includes(slug)) || null;
// Bilan d'un champ de bataille (Journal.bilanChamps du serveur, dans c.jcj.champs) : taux, fourchette, réputation par partie
const bilanChamp = (c, cle) => (cle && c.jcj?.champs?.cartes?.find((x) => x.cle === cle)) || null;
// « ~2 parties » : ce qu'il faut pour `points` de réputation au rythme `rep` du bilan ; rien sans rythme
const partiesPour = (points, rep) => {
  const n = rep?.parPartie > 0 && points > 0 ? Math.ceil(points / rep.parPartie) : 0;
  return n ? `~${nombre(n)}\u00a0partie${n > 1 ? 's' : ''}` : '';
};
// Taux de victoire et sa fourchette (Journal.fourchette, à 95 %) : « entre 27 % et 63 % »
const entre = ([bas, haut]) => `entre ${Math.round(100 * bas)}\u202f% et ${Math.round(100 * haut)}\u202f%`;
const nbParties = (n) => `${nombre(n)} partie${n > 1 ? 's' : ''}`;
// Rangs de réputation de l'armurerie, du plus bas au plus haut, et leurs noms
const RANGS_REP = ['HATED', 'HOSTILE', 'UNFRIENDLY', 'NEUTRAL', 'FRIENDLY', 'HONORED', 'REVERED', 'EXALTED'];
const NOMS_REP = ['Détesté', 'Hostile', 'Inamical', 'Neutre', 'Amical', 'Honoré', 'Révéré', 'Exalté'];
// Source d'un objet en HTML, le nom de chaque quête en lien Wowhead (copie d'Equipement.sourceHtml, que la page
// d'accueil ne charge pas) : sa page quand on en connaît le numéro, une recherche sinon (en anglais, comme le nom)
const QUETE_SOURCE = /^(Quest(?: reward)?: )(.+?)(?=\s\(|,\s|$)/;
function sourceHtml(source, quete) {
  const parts = String(source || '').replace(/\s*Classic\s*$/, '').split(' · ');
  const une = parts.filter((x) => QUETE_SOURCE.test(x)).length === 1;
  return parts.map((x) => {
    const m = QUETE_SOURCE.exec(x);
    if (!m) return esc(x);
    const url = une && quete != null ? `https://www.wowhead.com/forever/fr/quest=${encodeURIComponent(quete)}`
      : `https://www.wowhead.com/forever/search?q=${encodeURIComponent(m[2])}`;
    return `${esc(m[1])}<a class="quete" href="${url}" target="_blank" rel="noopener" title="La quête sur Wowhead">${esc(m[2])}</a>${esc(x.slice(m[0].length))}`;
  }).join(' · ');
}
// Insigne officiel d'un rang JcJ (icônes achievement_pvp_a_01 à _14 pour l'Alliance, _h_ pour la Horde)
const insigne = (horde, r) => `https://render.worldofwarcraft.com/eu/icons/56/achievement_pvp_${horde ? 'h' : 'a'}_${String(r).padStart(2, '0')}.jpg`;
// Rang dans la guilde, donné par sa page (« Rang 5 », « Maître de guilde ») : dit de la guilde, les grades JcJ ont aussi un numéro
const rangDeGuilde = (rang) => (/guilde/i.test(rang) ? rang : `Guilde\u00a0: ${rang[0].toLowerCase()}${rang.slice(1).replace(/ (?=\d)/, '\u00a0')}`);
const pct = (v, n) => (n ? Math.round((100 * v) / n) : 0);
// Face montrée de chaque carte : '' (équipement), 'jcj' ou 'quetes' (les réputations au niveau 60), retenue dans ce
// navigateur (relue d'abord ici, au cas où le stockage manque). '1', valeur d'avant le verso Quêtes, vaut 'jcj'.
const JCJ = 'armurerie:jcj:';
const retournees = new Map();
const faceDe = (cle) => {
  if (retournees.has(cle)) return retournees.get(cle);
  try { const v = localStorage.getItem(JCJ + cle); return v === '1' || v === 'jcj' ? 'jcj' : v === 'quetes' ? 'quetes' : ''; } catch { return ''; }
};
const retourner = (cle, face) => {
  retournees.set(cle, face);
  try { if (face) localStorage.setItem(JCJ + cle, face); else localStorage.removeItem(JCJ + cle); } catch { /* stockage indisponible */ }
};
// Blocs dépliés des versos Quêtes et Réputations (donjon, suite de quêtes, faction) : clé de la carte + bloc → ouvert ou non, gardé au redessin
const deplies = new Map();
// Bulle du « ! » ouverte, une à la fois : { cle, slot }, gardée quand les cartes sont redessinées
let ouverte = null;

// Spés aux mêmes résultats réunies en un groupe (les trois du voleur, Discipline et Sacré du prêtre…), sauf celle qui
// a un build à suivre (l'Hybride JcJ du druide au verso JcJ), toujours seule. Groupe montré : celui de la spé choisie
// dans ce navigateur, sinon celui de la spé par défaut du serveur (ameliorations.defaut), sinon le premier. Le choix
// vaut pour les deux faces de la carte.
function groupesDeSpes(c, specs, resultat) {
  const groupes = [];
  for (const s of specs || []) {
    const cle = s.build ? `build:${s.id}` : JSON.stringify(resultat(s));
    const g = groupes.find((x) => x.cle === cle);
    if (g) g.specs.push(s); else groupes.push({ cle, specs: [s], resultat: resultat(s) });
  }
  const defaut = c.ameliorations?.defaut;
  const dans = (id) => (g) => g.specs.some((s) => s.id === id);
  return { groupes, defaut, groupe: groupes.find(dans(speChoisie(c.key))) || groupes.find(dans(defaut)) || groupes[0] };
}
const nomsGroupe = (g) => ou(g.specs.map((s) => s.nom));
// Pastilles du choix de la spé, à partir de deux groupes. Le bouton porte la spé par défaut quand son groupe la
// contient : la choisir, c'est revenir au choix du serveur.
function pilulesSpes(c, { groupes, groupe, defaut }, { id, label, titre }) {
  if (groupes.length < 2) return '';
  return `<div class="choix-spe">
      <div class="label" id="${id}">${label}</div>
      <div class="pilules" role="group" aria-labelledby="${id}">${groupes.map((g) => {
        const spe = (g.specs.find((s) => s.id === defaut) || g.specs[0]).id;
        return `<button type="button" class="spe" data-act="spe" data-key="${esc(c.key)}" data-spe="${esc(spe)}"
          aria-pressed="${g === groupe}" title="${esc(`${titre(g)} en ${nomsGroupe(g)}`)}">${esc(g.specs.map((s) => s.nom).join(' · '))}</button>`;
      }).join('')}</div></div>`;
}

function showError(msg) {
  const el = $('#error');
  el.textContent = msg || '';
  el.hidden = !msg;
}

// Spécialisation d'un métier (Tribal, Armurier, Gnome…), saisie à la main : l'armurerie ne la donne pas. Menu proposé
// dès la compétence qui permet de la choisir, ou quand une spécialisation est déjà notée.
function choixSpecialite(c, x) {
  const def = Metiers.SPECIALITES[x.name];
  const actuelle = c.specialites?.[x.name] || '';
  if (!def || (!actuelle && (x.skill ?? 0) < def.competence)) return '';
  const options = Object.entries(def.choix)
    .map(([cle, nom]) => `<option value="${esc(cle)}"${cle === actuelle ? ' selected' : ''}>${esc(nom)}</option>`).join('');
  // Le menu, invisible, couvre la pastille : elle garde la largeur de son texte (un <select> prend celle de son plus
  // long choix)
  const titre = `Spécialisation en ${esc(Metiers.nom(x.name))} (saisie à la main)`;
  return `<span class="chip spe-metier${actuelle ? '' : ' vide'}" title="${titre}">${actuelle ? esc(def.choix[actuelle]) : 'Spécialisation ?'} ▾
      <select data-key="${esc(c.key)}" data-metier="${esc(x.name)}" aria-label="${titre}">
      <option value="">${actuelle ? 'Aucune' : 'Spécialisation ?'}</option>${options}</select></span>`;
}

// Armurerie à part : la liste du serveur est légère. Chaque personnage a une carte pliée ; sa fiche entière est demandée quand
// on l'ouvre, et gardée ici tant qu'elle l'est.
const fiches = new Map(); // clé du personnage → fiche entière
const cheminDe = (cle) => { const [region, slug] = cle.split('/'); return `/api/characters/${region}/${encodeURIComponent(slug)}`; };
const lireFiche = async (cle) => { fiches.set(cle, await api('GET', cheminDe(cle))); };
// Après une relecture de la liste : fiches ouvertes relues si elles ont changé, fermées si le personnage est parti
async function suivreFiches() {
  for (const [cle, f] of [...fiches]) {
    const c = state.characters.find((x) => x.key === cle);
    if (!c) fiches.delete(cle); else if (c.fetchedAt !== f.fetchedAt || c.attemptedAt !== f.attemptedAt) await lireFiche(cle);
  }
}
const vuIlYA = (iso) => { const s = (Date.now() - new Date(iso)) / 1000; return s < 86400 ? ago(iso) : `il y a ${Math.floor(s / 86400)} j`; };
function cartePliee(c) {
  const p = c.profile || {};
  const etat = c.refreshing ? 'mise à jour…' : c.status === 'pending' ? 'lecture à venir' : c.status === 'notfound' && !p.avatar ? '<span title="Pas encore dans l’armurerie de Blizzard">pas de fiche</span>'
    : p.armoryUpdatedAt ? `<span title="Dernière mise à jour de la fiche par Blizzard, le plus souvent quand le personnage se déconnecte">vu ${vuIlYA(p.armoryUpdatedAt)}</span>` : '';
  const image = p.avatar || (p.classSlug ? `/simulateur/icones/classicon_${p.classSlug}.jpg` : '');
  return `<article class="card pliee cls-${esc(p.classSlug || '')}" data-key="${esc(c.key)}">
    <button type="button" data-act="ouvrir" data-key="${esc(c.key)}" aria-expanded="false">
      <span class="avatar"${image ? ` style="background-image:url('${esc(image)}')"` : ''}></span>
      <span class="who"><b>${esc(c.name)} ${esc(c.surname)}</b>
        <span class="sub">${[p.class, p.race].filter(Boolean).map(esc).join(' · ')}</span>
        <span class="sub">${[c.rang && `<span class="rang">${esc(rangDeGuilde(c.rang))}</span>`, etat].filter(Boolean).join(' · ')}</span></span>
      <span class="lvl">${p.level ? `<span class="lecteur">niveau </span>${esc(p.level)}` : ''}</span>
    </button></article>`;
}

function card(c) {
  if (c.legere && !fiches.has(c.key)) return cartePliee(c);
  const ouvrable = c.legere;
  if (ouvrable) c = { ...fiches.get(c.key), refreshing: c.refreshing };
  const p = c.profile;
  const title = `${esc(c.name)} ${esc(c.surname)}`;
  const foot = (extra = '') => `
    <div class="foot">
      ${ouvrable ? `<button class="btn" data-act="fermer" data-key="${esc(c.key)}" aria-expanded="true">Replier</button>` : ''}${extra}<span class="grow">${c.refreshing ? '<span class="spin">⟳</span> mise à jour…'
        : `Lu ${ago(c.fetchedAt || c.attemptedAt)}${p?.armoryUpdatedAt ? ficheBlizzard(p.armoryUpdatedAt) : ''}`}</span>
      <button class="btn icone" data-act="refresh" data-key="${esc(c.key)}" title="Réactualiser" aria-label="Réactualiser ${title}">⟳</button>
      <button class="btn icone del" data-act="delete" data-key="${esc(c.key)}" title="Retirer" aria-label="Retirer ${title}">✕</button>
    </div>`;

  if (!p) {
    const msg = c.status === 'pending' ? 'Chargement…' : esc(c.error);
    return `<article class="card${ouvrable ? ' ouverte vide' : ''}" data-key="${esc(c.key)}">
      <div class="top"><div class="avatar"></div><div class="who">
        <h2><a href="${esc(c.armoryUrl)}" target="_blank" rel="noopener">${title}</a></h2>
        <div class="sub">${esc(c.region.toUpperCase())}</div></div></div>
      <div class="msg ${c.status === 'pending' ? '' : 'err'}">${msg}</div>${foot()}</article>`;
  }

  const horde = p.faction === 'HORDE';
  const stale = c.status !== 'ok' ? `<div class="msg err">Dernière lecture en échec : ${esc(c.error)}</div>` : '';
  // Une armurerie à part (nav.js) n'a pas le simulateur
  const sim = p && p.level && !window.APart
    ? `<a class="btn simuler" href="/simulateur/?perso=${encodeURIComponent(c.key)}&instance=${encodeURIComponent(INSTANCE)}" title="Duels contre chaque spécialisation et contre les joueurs de votre niveau">Simuler</a>` : '';
  // Onglets de la carte, sur chaque face, sous l'en-tête
  const face = faceDe(c.key);
  const onglets = `<div class="onglets-carte" role="group" aria-label="Partie de la fiche">${[['', 'Équipement'], ['jcj', 'JcJ'], ['quetes', p.level >= 60 ? 'Réputations' : 'Quêtes']]
    .map(([f, nom]) => `<button type="button" data-act="face" data-key="${esc(c.key)}" data-face="${f}" aria-pressed="${face === f}">${nom}</button>`).join('')}</div>`;

  // Talents : une seule pastille, les trois arbres dans l'ordre du jeu (« 2/11/26 »), chacun avec son icône ; l'arbre
  // le plus fourni en clair, ceux à 0 estompés. Les noms des arbres dans l'infobulle.
  const specs = (() => {
    if (!p.specs.some((s) => s.points > 0)) return '';
    const max = Math.max(...p.specs.map((s) => s.points));
    const detail = p.specs.map((s) => `${s.name} ${s.points}`).join(' · ');
    return `<span class="chip talents" title="Talents : ${esc(detail)}" aria-label="${esc(`Talents : ${detail}`)}">${p.specs
      .map((s) => `<span class="arbre${s.points === max ? ' principal' : ''}${s.points ? '' : ' vide'}"><img src="${esc(s.icon)}" alt="" onerror="this.remove()">${s.points}</span>`)
      .join('<i aria-hidden="true">/</i>')}</span>`;
  })();
  // Métiers, en français ; pastille dorée à 300. « ⤴ » : le palier suivant s'apprend déjà, ou le métier est bloqué à
  // son plafond (liseré jaune). Un clic ouvre la bulle qui dit où l'apprendre (Metiers.prochainPalier), comme le « ! ».
  const chipMetier = (x) => {
    const skill = x.skill ?? 0;
    // Barre : la compétence sur 300, le maximum du jeu
    const barre = `style="--p:${Math.min(100, Math.round(skill / 3))}%"`;
    const texte = `<img src="${esc(x.icon)}" alt=""><span class="nom">${esc(Metiers.nom(x.name))}</span><span class="points">${skill}/${x.max ?? '?'}</span>`;
    if (skill >= 300) return `<span class="chip metier fini" data-metier="${esc(x.name)}" ${barre} title="Métier terminé">${texte}</span>`;
    const pal = Metiers.prochainPalier(x, { niveau: p.level, horde });
    if (!pal) return `<span class="chip metier" data-metier="${esc(x.name)}" ${barre}>${texte}</span>`;
    const slot = `metier-${x.name}`;
    const id = `palier-${c.key}-${x.name}`.replace(/[^\w-]/g, '-');
    const ouvert = ouverte?.cle === c.key && ouverte.slot === slot;
    const nom = esc(pal.nom);
    const jusqua = `<b>${esc(pal.palier)}</b> (jusqu'à ${pal.max})`;
    const encore = (pal.niveau || 0) - p.level;
    // Bloqué au plafond : seul le niveau peut encore manquer (la compétence demandée ne dépasse jamais le plafond)
    const phrase = !pal.possible
      ? `Plafond atteint en ${nom} (${skill}/${x.max}) : ${jusqua} s'apprendra ${esc(pal.ou)}, dès le niveau ${pal.niveau} (encore ${encore} niveau${encore > 1 ? 'x' : ''}).`
      : pal.bloque
        ? `Plafond atteint en ${nom} (${skill}/${x.max}) : apprendre ${jusqua} ${esc(pal.ou)}.`
        : `${nom} à ${skill}/${x.max} : apprendre ${jusqua} dès maintenant, ${esc(pal.ou)}, sans attendre le plafond de ${x.max}.`;
    const requis = pal.niveau ? `Niveau ${pal.niveau} et ${pal.competence} en ${nom} requis.` : `${pal.competence} en ${nom} requis, à tout niveau.`;
    return `<span class="piece${ouvert ? ' ouverte' : ''}"><button type="button" class="chip metier palier${pal.bloque ? ' bloque' : ''}" data-metier="${esc(x.name)}" ${barre}
        data-act="ameliorer" data-key="${esc(c.key)}" data-slot="${esc(slot)}" aria-expanded="${ouvert}" aria-controls="${id}"
        aria-label="${esc(`${pal.nom} ${skill}/${x.max}, ${pal.bloque ? 'plafond atteint' : 'palier suivant possible'} : où apprendre ${pal.palier}`)}">${texte}<i aria-hidden="true">⤴</i></button>
      <div class="bulle-objet" id="${id}">
        <div class="label">Palier suivant · ${nom}</div>
        <p>${phrase}</p>
        <p class="note">${requis}</p></div></span>`;
  };
  const profs = [...p.professions.map(chipMetier), ...p.professions.map((x) => choixSpecialite(c, x))].join('');
  // Équipement. « ! » jaune : l'objet vaut au moins 20 % de moins que le meilleur objet accessible de son emplacement
  // au niveau du personnage, sans raid, réputations Révéré et Exalté seulement si déjà atteintes, donjons de sa tranche
  // de champ de bataille compris (calcul du serveur, Equipement.ameliorationsParSpec). Un clic sur le « ! » ouvre la
  // bulle : elle propose cet objet, pas le BiS, dit où en est sa réputation et, s'il en faut encore monter une, ce qui
  // s'achète en attendant. Deux préconisations : « Vite fait », le plus simple à obtenir (quête hors donjon, marchand,
  // métier, hôtel des ventes) quand il diffère, puis l'objectif, « Pré-BiS » ou « BiS » de l'emplacement.
  // Le calcul est fait pour chaque spé de la classe, et les pastilles « Améliorations pour » passent de l'une à
  // l'autre. Les spés aux mêmes « ! » n'en font qu'une ; sans différence entre elles, pas de pastilles.
  const am = Array.isArray(c.ameliorations?.specs) ? c.ameliorations : null;
  const spes = groupesDeSpes(c, am?.specs, (s) => s.objets);
  const { groupes, groupe } = spes;
  // « ? » de ce qu'il faut privilégier pour la spé choisie dans « Améliorations pour » (poids du calculateur,
  // Equipement.priorites) : en donjon et en JcJ, caractéristiques puis bonus des objets, chacun en trois paliers. Un clic ouvre la bulle, comme le « ! ».
  const speVue = groupe && (groupe.specs.find((s) => s.id === speChoisie(c.key)) || groupe.specs.find((s) => s.id === spes.defaut) || groupe.specs[0]);
  const aideStats = (() => {
    if (!speVue?.priorites) return '';
    const paliers = (l) => [['D\'abord', (x) => x.poids >= 0.75], ['Ensuite', (x) => x.poids >= 0.4 && x.poids < 0.75], ['En plus', (x) => x.poids < 0.4]]
      .map(([t, f]) => [t, l.filter(f)]).filter(([, xs]) => xs.length)
      .map(([t, xs]) => `<li><b>${t} :</b> ${xs.map((x) => esc(x.nom)).join(', ')}</li>`).join('');
    const id = `stats-${c.key}`.replace(/[^\w-]/g, '-');
    const ouvert = ouverte?.cle === c.key && ouverte.slot === 'priorites';
    return `<span class="piece${ouvert ? ' ouverte' : ''}"><button type="button" class="chip aide-stats" data-act="ameliorer" data-key="${esc(c.key)}"
        data-slot="priorites" aria-expanded="${ouvert}" aria-controls="${id}" title="Caractéristiques à privilégier en ${esc(speVue.nom)}"
        aria-label="${esc(`Caractéristiques à privilégier en ${speVue.nom}`)}">?</button>
      <div class="bulle-objet" id="${id}">
        <div class="label">À privilégier · ${esc(speVue.nom)}</div>
        <div class="priorites">${[['En donjon', speVue.priorites.jce], ['En JcJ', speVue.priorites.jcj]].map(([t, x]) => `<div><p>${t}</p>
          <small>Caractéristiques</small><ul>${paliers(x.stats)}</ul>
          ${x.bonus.length ? `<small>Bonus des objets</small><ul>${paliers(x.bonus)}</ul>` : ''}</div>`).join('')}</div>
        <p class="note">Selon la spécialisation choisie dans « Améliorations pour ». Les bonus ne sont pas des caractéristiques :
          « +20 aux dégâts et aux soins des sorts » compte pour les deux, « +40 aux soins » pour les soins seuls.
          En JcJ, l'endurance passe devant : on encaisse sans tank.</p></div></span>`;
  })();
  const pourSpe = groupes.length > 1 ? `en ${esc(nomsGroupe(groupe))}` : 'pour sa spécialisation';
  const choixSpes = pilulesSpes(c, spes, {
    id: `spes-${c.key}`.replace(/[^\w-]/g, '-'),
    label: '<i class="mini-ameliorer" aria-hidden="true">!</i> Améliorations pour',
    titre: (g) => { const n = Object.keys(g.resultat).length; return n ? `${n} objet${n > 1 ? 's' : ''} à améliorer` : 'Rien à améliorer'; },
  });
  const reputation = (r) => {
    if (!r) return '';
    if (r.atteinte) return `<small class="rep ok"><b aria-hidden="true">✓</b> ${esc(r.faction)} · ${esc(r.requisNom)} atteint : achetable</small>`;
    const ou = r.connue ? `${esc(r.actuelNom)} ${nombre(r.valeur)}/${nombre(r.max)}` : 'pas encore rencontrée';
    // Faction d'un champ de bataille : les parties qu'il faut, au rythme de ce personnage sur cette carte
    const champ = champDeFaction(r.slug), combien = partiesPour(r.manque, bilanChamp(c, champ)?.rep);
    return `<small class="rep">${esc(r.faction)} · ${esc(r.requisNom)} requis · ${ou}, encore ${nombre(r.manque)} points${
      combien ? ` · ${combien} ${AU_CHAMP[champ]}` : ''}</small>`;
  };
  // Objet proposé qui est une pièce d'un ensemble porté : le bonus qu'il ajouterait (pas compté dans les taux)
  const pieceEnsemble = (e) => (e ? `<small class="ensemble">Pièce de l'ensemble ${esc(e.nom)} : ${e.a}/${e.total}${
    e.gagne.length ? ` → ${esc(e.gagne.join(' ; '))}` : ''}</small>` : '');
  const propose = (x) => {
    const quoi = [sourceHtml(x.source, x.quete), x.niveauRequis ? `niveau ${x.niveauRequis}` : '',
      x.classic ? 'objet Classic, présence dans Forever non confirmée' : ''].filter(Boolean).join(' · ');
    return `<li><a class="${esc(x.qualite)}" ${Wowhead.lien(x)}>${x.icone
      ? `<img src="${esc(x.icone)}" alt="" loading="lazy" onerror="this.style.visibility='hidden'">` : ''}<span>${esc(x.nom)}</span></a>${quoi ? `<small>${quoi}</small>` : ''}${reputation(x.reputation)}${pieceEnsemble(x.pieceEnsemble)}</li>`;
  };
  // Objet déjà porté (sac.js) qui vaut plus que l'objet signalé : sa valeur sur la même échelle, et la date de la
  // dernière fiche où il était porté. seul : rien d'accessible ne fait mieux que lui, il est à remettre.
  const jourMois = (iso) => new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', timeZone: 'Europe/Paris' });
  const dejaMieux = (d, seul) => (d ? `<p class="attente">Vous avez déjà mieux${seul ? ', à remettre' : ''} (s'il est encore dans vos sacs) :</p>
        <ul>${propose({ ...d, source: [`vaut ${Math.round(d.ratio * 100)}\u202f%`, d.vu ? `porté le ${jourMois(d.vu)}` : ''].filter(Boolean).join(' · ') })}</ul>` : '');
  // Objet signalé qui tient un bonus d'ensemble : ce que le remplacer éteint ; les effets chiffrés sont dans le taux
  const ensemblePerdu = (e, taux) => (e ? `<p class="ensemble-perdu"><span aria-hidden="true">⚠</span> Le remplacer ramène
          <b>${esc(e.nom)}</b> à ${e.a}/${e.total} et désactive : ${e.perdus.map((x) => `${esc(x.texte)}${x.compte ? ` (compté dans les ${taux})` : ''}`).join(' ; ')}.</p>` : '');
  const gear = p.gear.map((g) => {
    const nom = esc(`${g.slotName} : ${g.name}`);
    const icone = (attr) => `<a class="icone ${esc(g.quality)}" style="background-image:url('${esc(g.icon)}')"
      ${Wowhead.lien(g)} data-nom="${esc(g.name)}" aria-label="${nom}"${attr}></a>`;
    const a = groupe?.resultat[g.slot];
    if (!a) return icone(` title="${nom}"`);
    const taux = `${Math.round(a.ratio * 100)}\u202f%`;
    const id = `amelioration-${c.key}-${g.slot}`.replace(/[^\w-]/g, '-');
    const ouvert = ouverte?.cle === c.key && ouverte.slot === g.slot;
    return `<span class="piece${ouvert ? ' ouverte' : ''}">${icone('')}<button type="button" class="ameliorer"
        data-act="ameliorer" data-key="${esc(c.key)}" data-slot="${esc(g.slot)}" aria-expanded="${ouvert}" aria-controls="${id}"
        aria-label="${esc(`Amélioration possible : ${g.slotName}`)}">!</button>
      <div class="bulle-objet" id="${id}">
        <div class="label">Amélioration possible · ${esc(g.slotName)}</div>
        <p><b>${esc(g.name)}</b> vaut ${taux} du meilleur objet accessible au niveau ${p.level} ${pourSpe}${a.propose.length || a.rapide ? ' :' : '.'}</p>
        ${a.rapide ? `<p class="preco"><span class="tag rapide">Vite fait</span> le plus simple à obtenir, sans donjon ni réputation
          à monter (+${Math.round((1 / a.ratioRapide - 1) * 100)} %)</p>
        <ul>${a.rapide.map(propose).join('')}</ul>` : ''}
        ${a.propose.length ? `${a.rapide || a.objectif ? `<p class="preco"><span class="tag ${a.objectif === 'pre-bis' ? 'prebis' : 'bis'}">${
          { bis: 'BiS', 'pre-bis': 'Pré-BiS' }[a.objectif] || 'BiS accessible'}</span> ${a.objectif === 'bis-accessible'
          ? 'le meilleur à ta portée (le BiS demande un raid, un rang JcJ ou une réputation)' : 'le meilleur accessible'}${a.aussiRapide ? ', et aussi le plus simple à obtenir' : ''}</p>` : ''}
        <ul>${a.propose.map(propose).join('')}</ul>` : ''}
        ${ensemblePerdu(a.ensemble, taux)}
        ${a.enAttendant?.length && a.enAttendant.map((x) => x.id).join() !== (a.rapide || []).map((x) => x.id).join() ? `<p class="attente">En attendant, sans réputation à monter :</p>
        <ul>${a.enAttendant.map(propose).join('')}</ul>` : ''}
        ${dejaMieux(a.dejaMieux, !a.propose.length)}
        <p class="note">Avec les donjons${a.tranche < 60 ? ` de la tranche ${a.tranche - 9}-${a.tranche}` : ''}, sans raid ;
          réputations Révéré et Exalté seulement si déjà atteintes.</p></div></span>`;
  }).join('');
  // Ensembles portés, sous l'équipement : une pastille par ensemble (pièces portées) ; un clic ouvre, comme le « ! »,
  // la bulle de ses bonus tels que l'armurerie les écrit (server.js, simplify), cochés quand ils sont actifs. Le bonus
  // du palier atteint, s'il est chiffré, compte dans la valeur de chaque pièce : en retirer une l'éteindrait.
  const ensembles = (p.ensembles || []).map((e) => {
    const slot = `ensemble-${e.id ?? e.nom}`;
    const id = `ensemble-${c.key}-${e.id ?? e.nom}`.replace(/[^\w-]/g, '-');
    const ouvert = ouverte?.cle === c.key && ouverte.slot === slot;
    const actifs = e.effets.filter((x) => x.actif).length;
    const tenu = e.effets.find((x) => x.actif && x.n === e.portes && x.compte);
    const bonus = e.effets.map((x) => `<li${x.actif ? ' class="actif"' : ''}><b>${x.actif
      ? '<span aria-hidden="true">✓ </span>' : ''}${x.n} pièces</b>${x.actif ? '<span class="lecteur"> (actif)</span>' : ''} : ${esc(x.texte)}</li>`).join('');
    return `<span class="piece${ouvert ? ' ouverte' : ''}"><button type="button" class="chip ensemble${actifs ? ' actif' : ''}"
        data-act="ameliorer" data-key="${esc(c.key)}" data-slot="${esc(slot)}" aria-expanded="${ouvert}" aria-controls="${id}"
        aria-label="${esc(`Ensemble ${e.nom}, ${e.portes} pièce${e.portes > 1 ? 's' : ''} sur ${e.total}, ${actifs || 'aucun'} bonus actif${actifs > 1 ? 's' : ''} : voir ses bonus`)}">${
        e.icone ? `<img src="${esc(e.icone)}" alt="">` : ''}${esc(e.nom)} ${e.portes}/${e.total}</button>
      <div class="bulle-objet" id="${id}">
        <div class="label">Ensemble · ${esc(e.nom)} · ${e.portes}/${e.total}</div>
        <ul class="bonus">${bonus}</ul>
        ${tenu ? `<p class="note">Le bonus à ${tenu.n} pièces compte dans la valeur de chacune (« ! ») : en remplacer une l'éteindrait.</p>` : ''}</div></span>`;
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
  // Pastille VH : retourne aussi la carte (le détail des champs de bataille est au verso)
  const parties = (p.battlegrounds || []).reduce((s, b) => s + b.games, 0);
  const vh = p.honorableKills || parties
    ? `<button type="button" class="chip vh" data-act="jcj" data-key="${esc(c.key)}" title="Champs de bataille, VH du jour et de la semaine : voir le verso JcJ">⚔ ${nombre(p.honorableKills)} VH</button>` : '';

  // Grade JcJ devant le nom, comme en jeu : « Sergent Goliathe Latasse »
  const grade = p.pvpRank
    ? `<span class="grade" title="Grade JcJ, rang ${p.pvpRank.rang}"><img class="insigne" src="${insigne(horde, p.pvpRank.rang)}" alt="">${esc(p.pvpRank.nom || `Rang JcJ ${p.pvpRank.rang}`)}</span> ` : '';
  const recto = `
    <div class="top">
      <div class="avatar" style="background-image:url('${esc(p.avatar)}')"></div>
      <div class="who">
        <h2><a href="${esc(c.armoryUrl)}" target="_blank" rel="noopener">${grade}${esc(p.name)} ${esc(p.surname)}</a></h2>
        <div class="sub"><span class="cls-name">${esc(p.class)}</span> · ${esc(p.race)}
          <span class="faction ${horde ? 'horde' : 'alliance'}">${horde ? 'Horde' : 'Alliance'}</span></div>
        <div class="sub">${esc(p.ruleset)} · ${esc(p.region.toUpperCase())}${c.guilde?.rang ? ` · ${esc(rangDeGuilde(c.guilde.rang))}` : ''}</div>
      </div>
      <div class="coin"><div class="lvl">${p.level}<small>niveau</small></div></div>
    </div>
    ${onglets}
    <div class="body">
      <div class="chips principales">
        <span class="chip pv">❤ ${p.health ?? '—'}</span>
        ${p.mana ? `<span class="chip mana">💧 ${p.mana}</span>` : ''}
        ${p.crit != null ? `<span class="chip crit" title="Chances de coup critique">✦ ${p.crit.toLocaleString('fr-FR', { maximumFractionDigits: 2 })} % crit.</span>` : ''}
        ${vh}
        ${specs}
        ${aideStats}
      </div>
      ${profs ? `<div class="chips metiers">${profs}</div>` : ''}
      ${gear ? `${choixSpes}<div class="gear">${gear}</div>` : ''}
      ${ensembles ? `<div class="chips ensembles" role="group" aria-label="Ensembles portés">${ensembles}</div>` : ''}
      ${instances ? `<div><div class="label">Donjons et raids</div><ul class="instances">${instances}</ul></div>` : ''}
    </div>
    ${stale}${foot(sim)}`;
  const article = (classe, contenu) => `<article class="card${ouvrable ? ' ouverte' : ''}${classe} cls-${esc(p.classSlug)}" data-key="${esc(c.key)}">${contenu}</article>`;
  if (!face) return article('', recto);
  // Carte retournée : le verso se pose sur le recto, gardé dessous, invisible et inerte, qui donne sa taille à la
  // carte. Changer d'onglet ne change donc rien à la grille ; le détail du verso défile dans la carte.
  const dos = (face !== 'quetes' ? verso : p.level >= 60 ? versoReputations : versoQuetes)(c, { horde, onglets, pied: `${stale}${foot(sim)}` });
  return article(face === 'quetes' ? ' verso verso-quetes' : ' verso', `${dos}
    <div class="face cachee" inert>${recto}</div>`);
}

// Verso JcJ de la carte : grade en grand et progression sur les 14 rangs, VH du jour et de la semaine, puis chaque
// champ de bataille avec ses victoires et défaites, la réputation de sa faction et, pour la spé choisie, les objets
// de son fournisseur qui améliorent le plus l'équipement porté (calcul du serveur, Equipement.jcjParChamp). Ni
// métiers ni donjons. L'armurerie ne publie ni les points d'honneur ni les points de rang, seulement le total des
// VH : ceux du jour et de la semaine viennent des relevés du serveur (Journal.bilanVh). C'est une face, posée par
// card() sur le recto : en-tête et pied fixes, le reste défile dans la carte.
function verso(c, { horde, onglets, pied }) {
  const p = c.profile, j = c.jcj || {};
  const g = j.grade || { rang: p.pvpRank?.rang || 0, nom: p.pvpRank?.nom || null, prochain: null, sur: 14 };
  const rang = g.rang || 0, sur = g.sur || 14;
  const paliers = Array.from({ length: sur }, (_, i) => `<i class="${i < rang ? 'fait' : i === rang ? 'vise' : ''}"></i>`).join('');
  const ouEnEst = [rang ? `Rang JcJ ${rang} sur ${sur}` : '', g.prochain ? `prochain\u00a0: ${g.prochain}` : rang ? 'grade le plus haut' : '']
    .filter(Boolean);

  // VH : le total de l'armurerie ; le jour, la semaine (remise à zéro le mercredi) et la précédente, d'après les
  // relevés. Case en pointillés et chiffre marqué + : relevés commencés pendant la période, le chiffre ne compte que
  // depuis (au moins autant de VH).
  const vh = j.vh;
  const total = vh?.total ?? p.honorableKills;
  const debut = vh?.depuis ? new Date(vh.depuis) : null;
  const quand = debut && !Number.isNaN(+debut) ? debut.toLocaleString('fr-FR', { day: 'numeric', month: 'long', hour: 'numeric' }) : null;
  let partiel = false;
  const tuile = (label, x, periode) => {
    if (x?.partiel) partiel = true;
    const titre = !x ? `Pas encore de relevé pour ${periode}`
      : `${nombre(x.n)} VH ${periode}${x.partiel && quand ? ` (au moins : nos relevés commencent le ${quand})` : ''}`;
    return `<div class="tuile${x?.partiel ? ' partiel' : ''}" title="${esc(titre)}"><b>${x ? `${nombre(x.n)}${x.partiel ? '<sup>+</sup>' : ''}` : '—'}</b><small>${label}</small></div>`;
  };
  const tuiles = `<div class="tuiles">
      <div class="tuile total"><b>${Number.isFinite(total) ? nombre(total) : '—'}</b><small>VH au total</small></div>
      ${tuile("Aujourd'hui", vh?.jour, "aujourd'hui, depuis minuit")}
      ${tuile('Depuis mercredi', vh?.semaine, 'depuis mercredi, jour de la remise à zéro hebdomadaire')}
      ${tuile('Semaine dernière', vh?.semaineDerniere, 'la semaine dernière, de mercredi à mardi')}
    </div>`;
  const releves = !vh ? '' : !quand ? ' : ceux du jour et de la semaine seront comptés à partir de la prochaine lecture de la fiche'
    : ` : ceux du jour et de la semaine (remise à zéro le mercredi) viennent de nos relevés de la fiche${partiel ? `, commencés le ${quand} : les chiffres marqués + ne comptent que depuis` : ''}`;

  // Champs de bataille, avec la réputation de la faction de chacun et la progression dans le rang (barre dorée) puis,
  // dessous, les points gagnés par partie (Journal.bilanChamps) : la moyenne de toutes les parties de la carte depuis
  // Neutre 0, puis, dès 5 parties suivies d'une lecture de la fiche à l'autre, la mesure sur ces parties.
  const repChamp = (b, rythme) => {
    const id = FACTIONS_CHAMPS[b.cle]?.[horde ? 1 : 0];
    if (!id || !Array.isArray(p.reputations)) return '';
    const f = p.reputations.find((x) => String(x.id).replace(/^the-/, '') === id);
    if (!f) return '<small class="rep" style="--p:0%">Réputation pas encore rencontrée</small>';
    const exalte = f.rang === 'EXALTED';
    const part = exalte || !f.max ? 100 : Math.min(100, Math.round((100 * f.valeur) / f.max));
    const i = RANGS_REP.indexOf(f.rang);
    const combien = partiesPour(f.max - f.valeur, rythme);
    const reste = !exalte && f.max && i >= 0 ? ` · encore ${nombre(f.max - f.valeur)} pour ${NOMS_REP[i + 1]}${combien ? `, ${combien}` : ''}` : '';
    const n = rythme ? Math.round(rythme.parPartie) : 0;
    const titre = rythme?.mode === 'releves'
      ? `Points gagnés d'une lecture de la fiche à l'autre, divisés par les ${nbParties(rythme.sur)} jouées entre les deux (60 derniers jours)`
      : `Points gagnés depuis Neutre 0, divisés par vos ${nbParties(rythme?.sur)} ; dès 5 parties suivies d'une lecture de la fiche à l'autre, leur mesure remplace cette moyenne`;
    const parPartie = !rythme ? '' : `<small class="rythme" title="${esc(titre)}">≈\u00a0${nombre(n)} point${n > 1 ? 's' : ''} par partie · ${
      rythme.mode === 'releves' ? `mesuré sur vos ${nombre(rythme.sur)} dernières parties` : `moyenne de vos ${nbParties(rythme.sur)}`}</small>`;
    return `<small class="rep" style="--p:${part}%">${esc(f.nom)} · ${esc(f.standing)}${exalte ? '' : ` ${nombre(f.valeur)}/${nombre(f.max)}`}${reste}</small>${parPartie}`;
  };
  // Équipement conseillé : par spé, réunies quand leurs conseils sont les mêmes (pastilles partagées avec le recto)
  const spes = groupesDeSpes(c, j.specs, (s) => s.conseils);
  const conseils = spes.groupe?.resultat || null;
  const pilules = pilulesSpes(c, spes, {
    id: `spes-jcj-${c.key}`.replace(/[^\w-]/g, '-'),
    label: 'Équipement conseillé pour',
    titre: (x) => {
      const n = Object.values(x.resultat).reduce((s, l) => s + l.length, 0);
      return n ? `${n} objet${n > 1 ? 's' : ''} conseillé${n > 1 ? 's' : ''}` : 'Rien à conseiller';
    },
  });
  // Gain sur ce que l'objet remplace, en valeur JcJ : « +24 % », puis « ×2,4 » à partir du double (un objet porté qui
  // ne vaut presque rien en JcJ, un bâton d'intelligence et d'esprit pour un farouche, donnerait « +1 246 % »).
  // Rien face à un emplacement vide ou un objet sans valeur JcJ.
  const dec = (v) => v.toLocaleString('fr-FR', { maximumFractionDigits: 1 });
  const gain = (x) => {
    if (!(x.ratio > 0 && x.ratio < 1 && x.gain > 0)) return '';
    const f = 1 / x.ratio, vaut = x.gain / (1 - x.ratio);
    const texte = f < 2 ? `+${Math.round((f - 1) * 100)}\u202f%` : `×${f.toLocaleString('fr-FR', { maximumFractionDigits: f < 10 ? 1 : 0 })}`;
    const titre = `Valeur JcJ : ${dec(vaut)}, contre ${dec(vaut - x.gain)} pour ${x.remplace.join(' et ') || "l'objet porté"}`;
    return `\u00a0·\u00a0<span class="gain" title="${esc(titre)}">${texte}</span>`;
  };
  // rythme : la réputation par partie sur la carte du fournisseur, pour les parties qu'il manque
  const conseil = (x, rythme) => {
    const o = x.objet, r = x.reputation;
    const quoi = [x.emplacementNom, o.sousType, x.remplace.length ? `remplace ${x.remplace.join(' et ')}` : 'emplacement vide']
      .filter(Boolean).join(' · ');
    const combien = r ? partiesPour(r.manque, rythme) : '';
    const rep = r?.atteinte ? `<small class="rep ok"><b aria-hidden="true">✓</b> ${esc(r.requisNom)} atteint : achetable</small>`
      : `<small class="rep">${esc(x.requis.nom)} requis${r ? ` · encore ${nombre(r.manque)} points${combien ? ` · ${combien}` : ''}` : ''}</small>`;
    return `<li><a class="${esc(o.qualite)}" ${Wowhead.lien(o)}>${o.icone
      ? `<img src="${esc(o.icone)}" alt="" loading="lazy" onerror="this.style.visibility='hidden'">` : ''}<span>${esc(o.nom)}</span></a><small>${esc(quoi)}${gain(x)}</small>${rep}</li>`;
  };
  // Spé à plusieurs arbres choisie (l'Hybride JcJ du druide) : ses talents face à ceux de la fiche (Equipement.suiviBuild),
  // arbre par arbre (points en place, barre dorée, talents pas encore au rang visé), puis les points placés ailleurs.
  // Le niveau 60 donne 51 points, un par niveau à partir du 10.
  const suivi = spes.groupe?.specs.find((s) => s.build)?.build;
  let build = '';
  if (suivi) {
    const pts = (n) => `${n}\u00a0point${n > 1 ? 's' : ''}`;
    const arbres = suivi.arbres.map((a) => {
      const complet = a.faits >= a.vise;
      const manque = a.manque.map((t) => `<span>${esc(t.nom)} ${t.rang}/${t.vise}${t.libre ? ' (au choix)' : ''}</span>`).join(' · ');
      return `<li class="arbre${complet ? ' complet' : ''}">
          <div class="ligne"><h3>${esc(a.nom)}</h3><b>${a.faits}/${a.vise}${complet ? ' <span class="ok" aria-hidden="true">✓</span><span class="lecteur">, complet</span>' : ''}</b></div>
          <i class="barre" style="--p:${pct(a.faits, a.vise)}%"></i>
          ${manque ? `<small class="manque">${manque}</small>` : ''}
        </li>`;
    }).join('');
    const avenir = Math.max(0, suivi.vise - Math.max(0, Math.min(60, Number(p.level) || 0) - 9));
    const retirer = suivi.aRetirer.map((t) => `<span>${esc(t.nom)} (${pts(t.points)})</span>`).join(', ');
    const id = `build-${c.key}`.replace(/[^\w-]/g, '-');
    build = `<section class="build" aria-labelledby="${id}">
        <div class="label" id="${id}">Talents de la spé ${esc(suivi.nom)} · ${suivi.arbres.map((a) => a.vise).join(' / ')}</div>
        <p class="note">${suivi.faits} des ${suivi.vise} points du build sont en place${avenir ? ` ; ${pts(avenir)} viendront d'ici le niveau 60` : ''}.</p>
        <ul class="arbres">${arbres}</ul>
        ${retirer ? `<p class="retirer"><b>À retirer</b>\u00a0: ${retirer}</p>` : ''}
      </section>`;
  }
  const bgs = p.battlegrounds || Object.entries(NOMS_CHAMPS).map(([cle, name]) => ({ cle, name, wins: 0, losses: 0, games: 0 }));
  const totV = bgs.reduce((s, b) => s + b.wins, 0);
  const totD = bgs.reduce((s, b) => s + b.losses, 0);
  const totN = bgs.reduce((s, b) => s + b.games, 0);
  // Taux de victoire : barre sous le chiffre, avec la fourchette où se trouve probablement le vrai taux (bande, de
  // Journal.fourchette) et le taux mesuré (trait). Sous 10 parties, chiffre grisé et fourchette écrite en clair.
  const champs = bgs.map((b) => {
    const liste = conseils && b.cle ? conseils[b.cle] : null;
    const bilan = (j.champs?.cartes || []).find((x) => x.name === b.name && x.cle === (b.cle ?? null)) || null;
    const taux = pct(b.wins, b.games);
    const f = b.games && bilan?.parties === b.games ? bilan.fourchette : null;
    const fiable = b.games >= 10;
    const bande = f ? `;--bas:${(100 * f[0]).toFixed(1)}%;--haut:${(100 * f[1]).toFixed(1)}%` : '';
    const surN = f ? `Sur ${nbParties(b.games)}, le vrai taux de victoire est probablement ${entre(f)}` : '';
    const tauxHtml = !b.games ? '<i class="taux">—</i>'
      : `<i class="taux${fiable ? '' : ' peu-fiable'}" style="--p:${taux}%${bande}"${surN ? ` title="${esc(surN)}"` : ''}>${taux}\u202f%${
        f && fiable ? `<span class="lecteur">, probablement ${entre(f)}</span>` : ''}</i>`;
    return `<section class="champ${b.games ? '' : ' vide'}">
        <div class="ligne"><h3>${esc(b.name)}</h3><b title="${nbParties(b.games)}"><em class="v">${nombre(b.wins)} V</em> · <em class="d">${nombre(b.losses)} D</em></b>${tauxHtml}</div>
        ${f && !fiable ? `<small class="fourchette">Sur ${nbParties(b.games)}\u00a0: ${entre(f)}, trop peu pour conclure.</small>` : ''}
        ${repChamp(b, bilan?.rep)}
        ${!liste ? '' : liste.length ? `<ul class="conseils">${liste.map((x) => conseil(x, bilan?.rep)).join('')}</ul>`
          : "<p class=\"rien\">Rien chez ce fournisseur ne vaut au moins 10\u202f% de plus que l'équipement porté.</p>"}
      </section>`;
  }).join('');
  // Le total, de même : fourchette au survol, et « trop peu pour conclure » sous 10 parties
  const fTot = totN && j.champs?.total?.parties === totN ? j.champs.total.fourchette : null;
  const tauxTot = !totN ? '' : `<span${fTot ? ` title="${esc(`Sur ${nbParties(totN)}, le vrai taux de victoire est probablement ${entre(fTot)}`)}"` : ''}>${
    pct(totV, totN)}\u202f%</span>${totN < 10 ? ', trop peu pour conclure' : ''}`;

  return `<div class="face dos">
    <div class="top">
      <div class="avatar" style="background-image:url('${esc(p.avatar)}')"></div>
      <div class="who">
        <h2><a href="${esc(c.armoryUrl)}" target="_blank" rel="noopener">${esc(p.name)} ${esc(p.surname)}</a></h2>
        <div class="grade-jcj">${esc(rang ? g.nom || `Rang JcJ ${rang}` : 'Sans grade')}</div>
        ${ouEnEst.length ? `<div class="sub">${ouEnEst.map((x) => `<span>${esc(x)}</span>`).join(' · ')}</div>` : ''}
        <div class="paliers" aria-hidden="true">${paliers}</div>
      </div>
      <div class="coin"><img class="insigne-grand${rang ? '' : ' vise'}" src="${insigne(horde, rang || 1)}" alt=""
        title="${esc(rang ? `Insigne de ${g.nom || `rang JcJ ${rang}`}` : g.prochain ? `Prochain grade : ${g.prochain}` : 'Sans grade')}"></div>
    </div>
    ${onglets}
    <div class="body">
      ${tuiles}
      <p class="note">L'armurerie de Blizzard ne publie ni les points d'honneur ni les points de rang, seulement le total des VH${releves}.</p>
      ${pilules}
      ${build}
      <div>
        <div class="label">Champs de bataille${totN ? ` · ${nbParties(totN)} · ${nombre(totV)} V / ${nombre(totD)} D (${tauxTot})` : ''}</div>
        <div class="champs-jcj">${champs}</div>
      </div>
      ${conseils ? `<p class="note">Équipement conseillé : les objets du fournisseur de réputation de chaque champ de bataille qui
        valent au moins 10\u202f% de plus que l'objet porté, en valeur JcJ (l'endurance et l'armure comptent davantage, l'esprit
        moins), au niveau ${esc(p.level)} ; Révéré et Exalté compris, avec les points qui manquent.</p>` : ''}
    </div>
    ${pied}</div>`;
}

// Verso Quêtes : les zones où gagner de l'expérience au niveau du personnage (de sa faction ou contestées, nouvelles
// zones de Forever marquées), puis les donjons de son niveau et leurs quêtes importantes : où chacune commence et, à
// déplier, la suite de quêtes qui y mène, dans l'ordre (Quetes.pour, filtré par faction et classe). Même face que le
// verso JcJ : en-tête et pied fixes, le reste défile.
const wowheadQuete = (id) => `https://www.wowhead.com/forever/fr/quest=${encodeURIComponent(id)}`;
const ouCommence = (x) => {
  const un = (d) => [esc(d.qui || ''), d.ou ? ` — ${esc(d.ou)}${d.xy ? ` (${d.xy[0]}, ${d.xy[1]})` : ''}` : ''].join('');
  const qui = x.choix ? x.choix.map(un).join(' <i>ou</i> ') : x.qui ? un(x) : '';
  const lieu = x.lieu && x.lieu !== x.ou ? esc(x.lieu) : '';
  return [qui, lieu].filter(Boolean).join(qui && lieu ? ', ' : '');
};
const niveauQuete = (x) => (x.niv ? `<small class="niv">${x.niv}</small>` : '');
const plie = (cle, defaut) => (deplies.has(cle) ? deplies.get(cle) : defaut);
const enTeteQuetes = ({ profile: p, armoryUrl }, titre, horde) => `<div class="top">
      <div class="avatar" style="background-image:url('${esc(p.avatar)}')"></div>
      <div class="who">
        <h2><a href="${esc(armoryUrl)}" target="_blank" rel="noopener">${esc(p.name)} ${esc(p.surname)}</a></h2>
        <div class="grade-jcj titre-quetes">${titre}</div>
        <div class="sub"><span>${p.level >= 60 ? 'Niveau maximal' : `Niveau ${esc(p.level || 1)}`}</span> · <span class="faction ${horde ? 'horde' : 'alliance'}">${horde ? 'Horde' : 'Alliance'}</span></div>
      </div>
      <div class="coin"><div class="lvl">${esc(p.level || 1)}<small>niveau</small></div></div>
    </div>`;
function versoQuetes(c, { horde, onglets, pied }) {
  const p = c.profile, n = p.level || 1;
  const { zones, donjons } = Quetes.pour(n, { horde, classe: p.classSlug });
  const nouveau = '<span class="nouveau" title="Absent de Classic, ajouté par Forever">Nouveau</span>';

  const listeZones = zones.map((z) => `<li${z.nouveau ? ' class="neuve"' : ''}>
      <b>${esc(z.nom)}</b> <small class="niv">${z.de}–${z.a}</small>${z.nouveau ? nouveau : ''}${z.f === 'C' ? '' : ' <small class="sienne">de votre faction</small>'}
      ${z.camp ? `<div class="camp">Camp : ${esc(z.camp)}</div>` : ''}${z.note ? `<div class="camp">${esc(z.note)}</div>` : ''}</li>`).join('');

  const quete = (q, dj) => {
    const cle = `${c.key}|q|${q.id}`;
    const suite = q.av?.length ? `<details data-pli="${esc(cle)}"${plie(cle, false) ? ' open' : ''}>
        <summary>Suite de ${q.av.length} quête${q.av.length > 1 ? 's' : ''} avant celle-ci</summary>
        <ol class="suite">${q.av.map((x) => `<li><a href="${wowheadQuete(x.id)}" target="_blank" rel="noopener">${esc(x.n)}</a> ${niveauQuete(x)}${
          x.cl ? ' <small class="sienne">de classe</small>' : ''}<div class="camp">${ouCommence(x) || '—'}</div></li>`).join('')}</ol></details>` : '';
    return `<li><a href="${wowheadQuete(q.id)}" target="_blank" rel="noopener">${esc(q.n)}</a> ${niveauQuete(q)}${q.cl ? ' <small class="sienne">de classe</small>' : ''}
        <div class="camp">${q.av?.length ? 'Dernière étape : ' : 'Commence : '}${ouCommence(q) || esc(dj)}</div>
        ${q.note ? `<div class="camp">${esc(q.note)}</div>` : ''}${suite}</li>`;
  };
  const listeDonjons = donjons.map((d) => {
    const cle = `${c.key}|d|${d.nom}`;
    const vide = !d.quetes.length;
    return `<details class="donjon" data-pli="${esc(cle)}"${plie(cle, n >= d.de && n <= d.a && !vide) ? ' open' : ''}>
      <summary><b>${esc(d.nom)}</b> <small class="niv">${d.de}–${d.a}</small>${d.nouveau ? nouveau : ''}
        <small class="combien">${vide ? 'pas de quête connue' : `${d.quetes.length} quête${d.quetes.length > 1 ? 's' : ''}`}</small></summary>
      ${d.entree ? `<div class="camp entree">Entrée : ${esc(d.entree)}</div>` : ''}
      ${vide ? '' : `<ul class="quetes-dj">${d.quetes.map((q) => quete(q, d.nom)).join('')}</ul>`}
    </details>`;
  }).join('');

  return `<div class="face dos">
    ${enTeteQuetes(c, 'Quêtes', horde)}
    ${onglets}
    <div class="body">
      <div>
        <div class="label">Où gagner de l'expérience</div>
        <ul class="zones-xp">${listeZones || '<li>Aucune zone connue à ce niveau.</li>'}</ul>
      </div>
      ${listeDonjons ? `<div>
        <div class="label">Donjons de votre niveau et leurs quêtes</div>
        ${listeDonjons}
      </div>` : ''}
      <p class="note">Niveaux des zones et quêtes d'après Wowhead (Classic et Forever) ; donneurs, coordonnées et suites de quêtes des
        donjons d'origine d'après la base de pfQuest. Coordonnées arrondies, sur la carte de la zone.</p>
    </div>
    ${pied}</div>`;
}

// Texte des données : milliers et ponctuation double ne passent pas seuls à la ligne
const insecables = (s) => esc(s).replace(/(\d) (?=\d{3}(?!\d))/g, '$1\u202f').replace(/ (?=[:;?!%»])/g, '\u00a0').replace(/« /g, '«\u00a0');
// Verso Réputations, à la place des Quêtes au niveau 60 : les factions à monter, dans l'ordre le plus utile aux métiers du
// personnage (Reputations.pour), avec, pour chacune, ce qui la fait passer avant la suivante, ce qu'elle vend rang par rang et
// comment la gagner. Blizzard ne publie pas ces réputations : le rang atteint se note à la main. Même face que le verso Quêtes.
function versoReputations(c, { horde, onglets, pied }) {
  const p = c.profile, spes = groupesDeSpes(c, c.ameliorations?.specs, (s) => s.role);
  const r = Reputations.pour({ horde, classe: p.classSlug, role: spes.groupe?.resultat, metiers: p.professions, specialites: c.specialites, rangs: c.rangsNotes });
  const points = (n, f) => `${nombre(n)} points${f.note ? ' au plus' : ''}`;

  // Ce que vend un rang : ce qui sert à ce personnage, puis ce qui se vend, replié à partir de quatre
  const objet = (g) => {
    const metier = g.metier && Metiers.nom(g.metier);
    const etat = [g.spe && `<b>spécialisation ${esc(Metiers.specialite(g.metier, g.spe))}</b>`, g.sert === false && 'à vendre', g.prix && esc(g.prix), g.manque && `encore ${g.manque} points de ${esc(metier)}`].filter(Boolean).join(' · ');
    return `<li><a class="${esc(g.qualite)}" ${Wowhead.lien(g)}><img src="https://render.worldofwarcraft.com/eu/icons/56/${esc(g.icone)}.jpg" alt="" loading="lazy"
      onerror="this.style.visibility='hidden'"><span>${esc(g.nom)}</span></a><small>${insecables(g.effet)}</small>${etat ? `<small class="etat">${etat}</small>` : ''}</li>`;
  };
  const palier = (f, x) => {
    const autres = x.gains.filter((g) => g.sert === false && !g.reservee), siens = autres.length > 3 ? x.gains.filter((g) => !autres.includes(g)) : x.gains;
    const cle = `${c.key}|r|${f.id}|${x.rang}`;
    return `<div class="palier"><div class="label">${x.nom} · ${x.atteint ? '<b class="ok">atteint</b>' : points(x.points, f)}</div>
      ${siens.length ? `<ul class="conseils">${siens.map(objet).join('')}</ul>` : ''}
      ${siens.length < x.gains.length ? `<details data-pli="${esc(cle)}"${plie(cle, false) ? ' open' : ''}><summary>${autres.length} ${siens.length ? 'autres ' : ''}recettes, à vendre</summary>
        <ul class="conseils">${autres.map(objet).join('')}</ul></details>` : ''}</div>`;
  };
  const rang = (f) => `<span class="chip spe-metier${f.note ? '' : ' vide'}" title="Saisi à la main">Rang atteint : ${f.note ? Reputations.RANGS[f.note][0] : 'non noté'} ▾
      <select data-key="${esc(c.key)}" data-faction="${esc(f.id)}" aria-label="${esc(`Rang atteint : ${f.nom} (saisi à la main)`)}">
      <option value="">Non noté</option>${Object.entries(Reputations.RANGS).map(([id, [nom]]) => `<option value="${id}"${id === f.note ? ' selected' : ''}>${nom}</option>`).join('')}</select></span>`;
  const bloc = (f, numero) => {
    const cle = `${c.key}|r|${f.id}`, loin = f.paliers.filter((x) => x.facultatif);
    const combien = [f.recettes ? `${f.recettes} recette${f.recettes > 1 ? 's' : ''}` : '', f.fait ? '' : points(f.points, f)].filter(Boolean).join(' · ');
    return `<details class="donjon reputation" data-pli="${esc(cle)}"${plie(cle, false) ? ' open' : ''}>
      <summary><b>${numero ? `${numero}. ` : ''}${esc(f.nom)}</b> <small class="combien">${f.fait ? `<b class="ok">✓</b> ${f.vise.nom} atteint` : `jusqu'à ${f.vise.nom}`}${combien ? ` · ${combien}` : ''}</small>
        ${f.plutotQue ? `<span class="plutot"><b>Avant ${esc(f.plutotQue.nom)}</b>${insecables(` : ${f.plutotQue.avantages.join(' ; ')}`)}.</span>` : ''}</summary>
      ${f.raisons.map((x) => `<p>${x.metier && f.raisons.length > 1 ? `<b>${esc(Metiers.nom(x.metier))} :</b> ` : ''}${insecables(x.texte)}</p>`).join('')}
      ${f.aMonter.map((x) => `<p>Encore ${x.manque} points de ${esc(Metiers.nom(x.metier))} avant la première recette.</p>`).join('')}
      <div class="chips">${rang(f)}</div>
      ${f.paliers.filter((x) => !x.facultatif).map((x) => palier(f, x)).join('')}
      ${loin.length ? `<details data-pli="${esc(`${cle}|loin`)}"${plie(`${cle}|loin`, false) ? ' open' : ''}><summary>Plus tard, au-delà de ${f.vise.nom}</summary>${loin.map((x) => palier(f, x)).join('')}</details>` : ''}
      <p class="camp"><b>Comment :</b> ${insecables(f.comment)}</p>
      <p class="camp"><b>Où acheter :</b> ${insecables(f.vendeur)}</p>
    </details>`;
  };
  const partie = (titre, contenu) => (contenu ? `<div><div class="label">${titre}</div>${contenu}</div>` : '');

  return `<div class="face dos">
    ${enTeteQuetes(c, 'Réputations', horde)}
    ${onglets}
    <div class="body">
      ${pilulesSpes(c, spes, { id: `spes-rep-${c.key}`.replace(/[^\w-]/g, '-'), label: 'Réputations pour', titre: () => 'Réputations' })}
      ${r.metiers.length ? `<div class="chips">${r.metiers.map((x) => `<span class="chip">${x.icon ? `<img src="${esc(x.icon)}" alt="">` : ''}${esc(Metiers.nom(x.name))} ${x.skill ?? 0}</span>${
        x.name === 'Engineering' ? '' : choixSpecialite(c, x)}`).join('')}</div>` : '<p class="note">Aucun métier de fabrication : pas de recette à chercher, seulement de quoi s\'équiper.</p>'}
      ${r.aNoter.map((x) => `<p class="note">${insecables(x)}</p>`).join('')}
      ${partie('À monter, dans cet ordre', r.ordre.map((f, i) => bloc(f, i + 1)).join(''))}
      ${partie('En raid', r.raid.map((f) => bloc(f)).join(''))}
      ${partie('Rang utile atteint', r.faites.map((f) => bloc(f)).join(''))}
      ${partie('À laisser de côté', r.ecartees.length ? `<ul class="zones-xp">${r.ecartees.map((x) => `<li><b>${esc(x.nom)}</b><div class="camp">${insecables(x.raison)}.</div></li>`).join('')}</ul>` : '')}
      <p class="note">L'armurerie de Blizzard ne publie pas ces réputations : notez le rang atteint dans chaque bloc, l'ordre et les points s'y adaptent. Recettes
        d'après les tables du jeu et Wowhead, points d'après les guides de ConquestCapped et RankedBoost, au 31 décembre 2026.</p>
    </div>
    ${pied}</div>`;
}

let state = null;
// Sélecteur d'instance dans l'entête
function renderInstances() {
  const nav = $('#choix-instance');
  if (!nav || !state?.instances || nav.dataset.fait) return; // une armurerie à part n'a pas de sélecteur
  nav.dataset.fait = '1';
  nav.innerHTML = state.instances.map((n) => n === INSTANCE
    ? `<span class="instance actuelle" aria-current="page">${esc(n)}</span>`
    : `<a class="instance" href="/${esc(n)}">${esc(n)}</a>`).join('');
  document.title = `Armurerie Forever · ${INSTANCE}`;
}
// Ce qui a le focus clavier, retrouvé dans les cartes redessinées : pastille de spé, « ! », onglet de la carte, pastille VH,
// titre d'un bloc dépliable ou menu d'une pastille. Jamais dans le recto caché sous un verso (inerte), qui a les mêmes.
const VISIBLE = ':not([inert] *)';
const focusDe = (el) => {
  const pli = el?.matches?.('summary') && el.parentElement.dataset.pli;
  if (pli) return `details[data-pli="${CSS.escape(pli)}"] > summary${VISIBLE}`;
  if (el?.matches?.('.spe-metier select')) {
    const quoi = el.dataset.faction ? 'faction' : 'metier';
    return `.spe-metier select[data-key="${CSS.escape(el.dataset.key)}"][data-${quoi}="${CSS.escape(el.dataset[quoi])}"]${VISIBLE}`;
  }
  if (!el?.matches?.('button:is([data-act="spe"], [data-act="ameliorer"], [data-act="face"], [data-act="jcj"], [data-act="ouvrir"], [data-act="fermer"])')) return null;
  const base = `button[data-act="${el.dataset.act}"][data-key="${CSS.escape(el.dataset.key)}"]`;
  const propre = { spe: 'spe', ameliorer: 'slot', face: 'face' }[el.dataset.act];
  return `${base}${propre ? `[data-${propre}="${CSS.escape(el.dataset[propre])}"]` : ''}${VISIBLE}`;
};
function render() {
  if (!state) return;
  renderInstances();
  const focus = list.contains(document.activeElement) ? focusDe(document.activeElement) : null;
  // Défilement du détail de chaque verso, repris après le redessin (toutes les 30 s, et à chaque relecture)
  const defile = new Map([...list.querySelectorAll('.dos > .body')].map((b) => [b.closest('.card').dataset.key, b.scrollTop]));
  // Seules les cartes sont redessinées, avant les blocs. Les blocs restent en place sans être détachés : le champ
  // d'ajout de l'hôtel des ventes garde le focus, l'animation des traversées continue (même quand la liste est vide).
  for (const n of [...list.childNodes]) if (!BLOCS.includes(n)) n.remove();
  const vus = Filtres.appliquer(state.characters, reglages);
  renderFiltres(vus.length);
  list.insertAdjacentHTML('afterbegin', vus.length ? vus.map(card).join('')
    : `<p class="msg">${state.characters.length ? 'Aucun personnage ne correspond à ces filtres.' : state.guilde ? listeAttendue() : 'Aucun personnage. Le bouton « + Ajouter » en suit un.'}</p>`);
  for (const [cle, y] of defile) {
    const corps = y && list.querySelector(`article.card[data-key="${CSS.escape(cle)}"] .dos > .body`);
    if (corps) corps.scrollTop = y;
  }
  if (focus) list.querySelector(focus)?.focus({ preventScroll: true });
  // Traversées de la faction de la plupart des personnages de l'instance (Alliance à égalité), comme l'hôtel des ventes
  const factions = state.characters.map((c) => c.profile?.faction);
  window.Traversees?.faction(factions.filter((f) => f === 'HORDE').length > factions.filter((f) => f === 'ALLIANCE').length ? 'horde' : 'alliance');
  renderSources();
  renderGuilde();
}

// Armurerie à part dont la page d'une guilde donne la liste (guilde.js du serveur) : combien ils sont, et la source
const listeAttendue = () => {
  const { etat, erreur } = state.sources.guilde;
  return etat === 'panne' ? `${esc(erreur)}. Nouvel essai dans moins de trois heures.` : 'Lecture des membres de la guilde…';
};
function renderGuilde() {
  const el = $('#guilde'), membres = state.characters.filter((c) => c.rang);
  if (!el || !state.guilde) return;
  const n60 = membres.filter((c) => c.profile?.level >= 60).length;
  el.innerHTML = `${membres.length ? `<b>${membres.length} membres</b>, dont ${n60} au niveau 60. ` : ''}Liste relue chaque jour sur
    <a href="${esc(state.guilde.adresse)}" target="_blank" rel="noopener">Armory WoW Forever</a>${state.guilde.lu ? ` (dernière fois ${ago(state.guilde.lu)})` : ''}.
    <span class="aller">Après la liste : <a href="#creneaux">présences</a>, <a href="#traversees">bateaux</a>.</span>`;
  el.hidden = false;
}

// État des sources : un voyant et l'âge du dernier passage ; un clic ouvre le détail de chacune
const SOURCES = { guilde: 'Membres de la guilde (Armory WoW Forever)', armurerie: 'Armurerie de Blizzard', hv: 'Hôtel des ventes (Umbral Market)', classements: 'Classements des spés' };
const ETATS = { ok: 'à jour', panne: 'en erreur', pause: 'en pause', attente: 'pas encore lue' };
function renderSources() {
  const sources = Object.entries(state.sources || {}).filter(([cle]) => SOURCES[cle]);
  const pire = ['panne', 'pause'].find((e) => sources.some(([, x]) => x.etat === e)) || 'ok';
  const bouton = $('#status');
  bouton.querySelector('.voyant').className = `voyant ${pire}`;
  bouton.querySelector('span').textContent = pire === 'ok' ? relu(state.lastFullRefresh) : pire === 'pause' ? 'Source en pause' : 'Source en erreur';
  bouton.title = 'État des sources de données';
  const heure = (iso) => new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  $('#sources').innerHTML = `<ul>${sources.map(([cle, x]) => `<li><i class="voyant ${esc(x.etat)}" aria-hidden="true"></i><div>
      <b>${SOURCES[cle]}</b> <span>${ETATS[x.etat] || ''}${x.reprise ? `, reprise à ${heure(x.reprise)}` : ''}</span>
      <small>${x.lu ? `Dernière lecture réussie ${ago(x.lu)}` : 'Aucune lecture depuis le démarrage du serveur'}</small>
      ${x.erreur ? `<small class="err">${esc(x.erreur)}</small>` : ''}</div></li>`).join('')}</ul>
    <p>Le serveur relit tous les personnages toutes les ${state.refreshMinutes >= 120 ? `${state.refreshMinutes / 60} h` : `${state.refreshMinutes} min`}${window.APart?.presences ? `, et toutes les heures au-dessus du niveau ${window.APart.presences}` : ''}${state.lastFullRefresh ? ` ; dernier passage ${ago(state.lastFullRefresh)}` : ''}.</p>`;
}
function ouvrirSources(oui) {
  $('#sources').hidden = !oui;
  $('#status').setAttribute('aria-expanded', String(oui));
}
$('#status').addEventListener('click', () => ouvrirSources($('#sources').hidden));
document.addEventListener('click', (e) => { if (!e.target.closest?.('.sources')) ouvrirSources(false); });
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || $('#sources').hidden) return;
  ouvrirSources(false);
  $('#status').focus();
});

// Tri et filtres (filtres.js), retenus par instance dans ce navigateur, sauf le nom cherché
const FILTRES = `armurerie:filtres:${INSTANCE}`;
const formFiltres = $('#filtres');
const champFiltre = (n) => formFiltres.elements.namedItem(n);
let reglages = (() => { try { return Filtres.lire(JSON.parse(localStorage.getItem(FILTRES))); } catch { return { ...Filtres.DEFAUT }; } })();
champFiltre('niveau').innerHTML = `<option value="">Tous les niveaux</option>${Object.keys(Filtres.NIVEAUX).sort((a, b) => parseInt(b, 10) - parseInt(a, 10))
  .map((n) => `<option value="${n}">Niveau ${n.replace('-', ' à ')}</option>`).join('')}`;
champFiltre('tri').innerHTML = Object.entries(window.APart?.guilde ? { ...Filtres.TRIS, liste: 'Rang dans la guilde' } : Filtres.TRIS).map(([v, n]) => `<option value="${v}">${n}</option>`).join('');
function renderFiltres(vus) {
  const total = state.characters.length;
  const classes = new Map(state.characters.filter((c) => c.profile?.classSlug).map((c) => [c.profile.classSlug, Filtres.NOMS_CLASSES[c.profile.classSlug] || c.profile.class]));
  // Classe retenue mais plus portée par personne : le filtre viderait la liste sans qu'on voie pourquoi
  if (reglages.classe && !classes.has(reglages.classe) && state.characters.every((c) => c.profile)) { reglages.classe = ''; render(); return; }
  const options = `<option value="">Toutes les classes</option>${[...classes].sort((a, b) => a[1].localeCompare(b[1], 'fr'))
    .map(([v, n]) => `<option value="${esc(v)}">${esc(n)}</option>`).join('')}`;
  const menu = champFiltre('classe');
  if (menu.dataset.options !== options) { menu.innerHTML = options; menu.dataset.options = options; }
  for (const n of ['texte', 'classe', 'niveau', 'tri']) if (champFiltre(n).value !== reglages[n]) champFiltre(n).value = reglages[n];
  const filtre = !!(reglages.texte || reglages.classe || reglages.niveau);
  $('#filtres-compte').textContent = filtre ? `${vus} sur ${total}` : '';
  formFiltres.querySelector('[type="reset"]').hidden = !filtre && reglages.tri === 'liste';
  formFiltres.hidden = total < 2;
}
function regler(x) {
  reglages = x;
  try { localStorage.setItem(FILTRES, JSON.stringify({ ...x, texte: undefined })); } catch { /* stockage indisponible */ }
  render();
}
formFiltres.addEventListener('input', () => regler(Object.fromEntries(['texte', 'classe', 'niveau', 'tri'].map((n) => [n, champFiltre(n).value]))));
formFiltres.addEventListener('submit', (e) => e.preventDefault());
formFiltres.addEventListener('reset', (e) => { e.preventDefault(); regler({ ...Filtres.DEFAUT }); champFiltre('texte').focus(); });

async function load() {
  try { state = await api('GET', '/api/characters'); await suivreFiches(); showError(''); render(); }
  catch (e) { showError(`Serveur injoignable : ${e.message}`); }
  // Tant qu'un personnage se met à jour, on réinterroge vite. À la fin des lectures, le journal et les créneaux sont
  // relus tout de suite.
  const enCours = state?.sources.guilde?.etat === 'attente' || !!state?.characters.some((c) => c.refreshing || c.status === 'pending');
  if (load.enCours && !enCours) { window.Journal?.relire(); window.Creneaux?.relire(); }
  load.enCours = enCours;
  clearTimeout(load.t);
  load.t = setTimeout(load, enCours ? 2000 : POLL_MS);
}

// Ouvre la bulle d'un « ! » ({ cle, slot }) en fermant les autres, ou les ferme toutes (null), sans redessiner
function ouvrirBulle(x) {
  ouverte = x;
  for (const b of list.querySelectorAll('button[data-act="ameliorer"]')) {
    const oui = !!x && b.dataset.key === x.cle && b.dataset.slot === x.slot;
    b.setAttribute('aria-expanded', String(oui));
    b.closest('.piece')?.classList.toggle('ouverte', oui);
  }
}
// Une seule carte redessinée, à sa place
function redessiner(el, c) {
  el.insertAdjacentHTML('afterend', card(c));
  const neuf = el.nextElementSibling;
  el.remove();
  return neuf;
}
// Armurerie à part : ouvre ou replie la fiche d'un personnage
async function deplier(cle, ouvrir) {
  if (ouvrir) await lireFiche(cle); else fiches.delete(cle);
  const el = list.querySelector(`article.card[data-key="${CSS.escape(cle)}"]`), c = state.characters.find((x) => x.key === cle);
  if (el && c) redessiner(el, c).querySelector(`button[data-act="${ouvrir ? 'fermer' : 'ouvrir'}"]${VISIBLE}`)?.focus({ preventScroll: ouvrir });
}
// Montre une face de la carte ('' équipement, 'jcj' ou 'quetes'). Seule cette carte est redessinée, à la même taille
// (le recto reste sous le verso, voir card()) ; le contenu apparaît en fondu, sauf si le système demande moins de
// mouvement, et le focus passe à l'onglet de la face.
function montrerFace(cle, face) {
  if (faceDe(cle) === face) return;
  retourner(cle, face);
  if (ouverte?.cle === cle) ouverte = null;
  const el = list.querySelector(`article.card[data-key="${CSS.escape(cle)}"]`), c = state?.characters.find((x) => x.key === cle);
  if (!el || !c) { render(); return; }
  const neuf = redessiner(el, c);
  neuf.querySelector(`button[data-act="face"][data-face="${face}"]${VISIBLE}`)?.focus({ preventScroll: true });
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    neuf.querySelector(`.body${VISIBLE}`)?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, easing: 'ease-out' });
  }
}

// Ajout d'un personnage, dans une fenêtre ; ses erreurs s'y affichent
const ajout = $('#ajout');
const erreurAjout = (msg) => { $('#ajout-erreur').textContent = msg || ''; $('#ajout-erreur').hidden = !msg; };
$('#ouvrir-ajout').addEventListener('click', () => { erreurAjout(''); ajout.showModal(); $('#full').focus(); });
$('#fermer-ajout').addEventListener('click', () => ajout.close());
ajout.addEventListener('click', (e) => { if (e.target === ajout) ajout.close(); }); // clic sur le fond
$('#add').addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = e.target.querySelector('[type="submit"]');
  btn.disabled = true;
  erreurAjout('');
  try {
    state = await api('POST', '/api/characters', { full: $('#full').value, region: $('#region').value });
    $('#full').value = '';
    ajout.close();
    render();
  } catch (err) { erreurAjout(err.message); }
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
    const defaut = (fiches.get(b.dataset.key) || state?.characters.find((x) => x.key === b.dataset.key))?.ameliorations?.defaut;
    choisirSpe(b.dataset.key, b.dataset.spe === defaut ? null : b.dataset.spe);
    ouverte = null;
    b.focus({ preventScroll: true }); // Safari ne donne pas le focus au bouton cliqué ; render() le retrouve ainsi
    render();
    return;
  }
  // « ! » : un clic ouvre sa bulle, un second la ferme
  if (b.dataset.act === 'ameliorer') {
    const deja = ouverte?.cle === b.dataset.key && ouverte.slot === b.dataset.slot;
    ouvrirBulle(deja ? null : { cle: b.dataset.key, slot: b.dataset.slot });
    b.focus({ preventScroll: true });
    return;
  }
  // Onglet de la carte, ou pastille VH, qui mène à l'onglet JcJ
  if (b.dataset.act === 'face' || b.dataset.act === 'jcj') { montrerFace(b.dataset.key, b.dataset.face ?? 'jcj'); return; }
  const base = cheminDe(b.dataset.key);
  try {
    if (b.dataset.act === 'ouvrir' || b.dataset.act === 'fermer') { await deplier(b.dataset.key, b.dataset.act === 'ouvrir'); return; }
    if (b.dataset.act === 'delete') {
      const membre = state.characters.find((x) => x.key === b.dataset.key)?.rang;
      if (!confirm(`Retirer ce personnage de la liste ?${membre ? ' La lecture quotidienne de la guilde ne l’y remettra pas.' : ''}`)) return;
      state = await api('DELETE', base);
    } else {
      b.disabled = true;
      state = await api('POST', `${base}/refresh`);
    }
    await suivreFiches();
    showError('');
    render();
    window.Journal?.relire(); // fiche relue (nouveaux événements) ou personnage retiré (ses événements partent)
    window.Creneaux?.relire();
  } catch (err) { showError(err.message); b.disabled = false; }
});

// Menus de spécialisation d'un métier et de rang atteint avec une faction : enregistrés aussitôt (choix vide : effacé)
list.addEventListener('change', async (e) => {
  const sel = e.target.closest?.('.spe-metier select');
  if (!sel) return;
  const { key, metier, faction } = sel.dataset, valeur = sel.value || null, menu = focusDe(sel);
  sel.disabled = true;
  try {
    state = await (faction ? api('PUT', `${cheminDe(key)}/reputation`, { faction, rang: valeur }) : api('PUT', `${cheminDe(key)}/specialite`, { metier, specialite: valeur }));
    if (fiches.has(key)) await lireFiche(key);
    showError('');
  } catch (err) { showError(err.message); }
  render();
  list.querySelector(menu)?.focus({ preventScroll: true });
});

// La bulle ouverte se ferme d'un clic ailleurs (un clic dedans, sur un lien, la garde ; sur l'infobulle Wowhead qu'un
// téléphone montre en plein écran aussi), quand le focus clavier la quitte, ou avec Échap (le focus revient alors à son « ! »)
document.addEventListener('click', (e) => {
  if (ouverte && !e.target.closest?.('.piece.ouverte, .wowhead-tooltip-screen')) ouvrirBulle(null);
});
// Blocs des versos Quêtes et Réputations ouverts ou fermés à la main : retenus pour le prochain redessin (« toggle » ne remonte pas)
list.addEventListener('toggle', (e) => {
  const d = e.target;
  if (d.matches?.('details[data-pli]')) deplies.set(d.dataset.pli, d.open);
}, true);
list.addEventListener('focusout', (e) => {
  const piece = e.target.closest?.('.piece.ouverte');
  if (piece && e.relatedTarget && !piece.contains(e.relatedTarget)) ouvrirBulle(null);
});
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || !ouverte) return;
  const piece = list.querySelector('.piece.ouverte');
  ouvrirBulle(null);
  if (piece?.contains(document.activeElement)) piece.querySelector('button[data-act="ameliorer"]')?.focus();
});

setInterval(() => { if (!document.activeElement?.matches?.('.spe-metier select')) render(); }, 30 * 1000); // garde les « il y a x min » à jour
load();
