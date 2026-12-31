/*
 * Membres d'une guilde, lus une fois par jour sur sa page d'Armory WoW Forever (armorywowforever.com), pour une armurerie à part
 * (a-part.js). Le robots.txt de ce site ouvre ses pages aux robots, pas son /api/ : on lit la page, avec un client qui dit ce
 * qu'il est, et un lien mène à la source au-dessus de la liste (public/app.js). Un échec garde la liste connue.
 */
'use strict';

const MIN = 60 * 1000, HEURE = 60 * MIN, JOUR = 24 * HEURE;
const APRES_ECHEC = 3 * HEURE;
const A_LA_MAIN = 10 * MIN;    // « Tout réactualiser », ouvert à tous : pas plus d'une lecture toutes les 10 min
const MAX_MEMBRES = 1000;      // une guilde n'en a pas plus ; chacun coûte quatre requêtes à Blizzard
const ENTETES = { 'User-Agent': 'lecteur-de-guilde/1.0 (une lecture par jour)', Accept: 'text/html', 'Accept-Language': 'fr' };
const NOM = /^\p{L}[\p{L}\p{M}'’]*$/u;

const ENTITES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const texte = (html) => html.replace(/<[^>]*>/g, '')
  .replace(/&(?:#x([0-9a-f]+)|#(\d+)|(\w+));/gi, (tout, hexa, deci, nom) => (nom ? ENTITES[nom] ?? tout : String.fromCodePoint(hexa ? parseInt(hexa, 16) : Number(deci))))
  .trim().normalize('NFC');

// La page → { membres: [{ region, name, surname, guilde: { rang, niveau, race, classe, classSlug } }], annonces }, dans l'ordre
// de la page (par rang). annonces : le nombre de membres qu'elle affiche, null si elle ne le dit plus.
function lireMembres(html) {
  const membres = new Map();
  for (const [, region, ligne] of html.matchAll(/<a class="member"[^>]* href="[^"]*\/c\/forever\/([a-z]{2})\/[^"]*"[^>]*>([\s\S]*?)<\/a>/g)) {
    const colonne = (c) => texte(new RegExp(`<span class="c-${c}"[^>]*>([\\s\\S]*?)</span>`).exec(ligne)?.[1] || '') || null;
    const [name, surname = '', ...reste] = (colonne('name') || '').split(/\s+/);
    if (!NOM.test(name) || !NOM.test(surname) || reste.length || membres.size >= MAX_MEMBRES) continue;
    membres.set(`${region}/${name} ${surname}`.toLowerCase(), { region, name, surname, guilde: { rang: colonne('rank'), niveau: Number(colonne('level')) || null,
      race: colonne('race'), classe: colonne('class'), classSlug: /\/classicon_([a-z]+)\./.exec(ligne)?.[1] || null } });
  }
  const annonces = /<dt>Membres<\/dt>\s*<dd>([^<]+)<\/dd>/.exec(html)?.[1].replace(/\D/g, '');
  return { membres: [...membres.values()], annonces: annonces ? Number(annonces) : null };
}

// fichier : date de la dernière lecture, erreur en cours et membres retirés à la main. cleDe(personnage) → sa clé.
// recuperer et maintenant sont remplacés par les tests.
function creerGuilde({ adresse, fichier, cleDe, readJson, writeJson, recuperer = (...a) => fetch(...a), maintenant = () => Date.now() }) {
  const etat = { lu: null, essai: null, erreur: null, manque: null, exclus: [], ...readJson(fichier, {}) };
  const noter = (x) => { Object.assign(etat, x); writeJson(fichier, etat); };

  // Un jour après une lecture réussie, trois heures après un échec
  const aLire = ({ aLaMain = false } = {}) => maintenant() - (Date.parse(etat.essai) || 0) >= (aLaMain ? A_LA_MAIN : etat.erreur ? APRES_ECHEC : JOUR);

  // → { membres, complete }, ou null après un échec. complete : aucun membre annoncé ne manque.
  async function lire() {
    const essai = new Date(maintenant()).toISOString();
    try {
      const r = await recuperer(adresse, { headers: ENTETES, signal: AbortSignal.timeout(20000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const { membres, annonces } = lireMembres(await r.text());
      if (!membres.length) throw new Error('aucun membre trouvé, la page a peut-être changé');
      const complete = annonces != null && membres.length >= annonces;
      noter({ essai, lu: essai, erreur: null, manque: complete ? null : `${membres.length} membres lus sur ${annonces ?? '?'} : personne n'est retiré` });
      return { membres, complete };
    } catch (e) {
      noter({ essai, erreur: `Page de la guilde illisible (${e.cause?.code || e.message})` });
      console.error(`Guilde : ${etat.erreur}`);
      return null;
    }
  }

  // La nouvelle liste : les membres dans l'ordre de la page, puis les personnages ajoutés à la main (manuel), qui restent même
  // hors de la guilde. Qui l'a quittée part, sauf si la page est incomplète ; un membre retiré à la main ne revient pas.
  function fusionner(liste, { membres, complete }) {
    const lus = new Set(membres.map(cleDe));
    const manuels = new Set(liste.filter((c) => c.manuel || !c.guilde).map(cleDe));
    return [
      ...membres.filter((m) => !etat.exclus.includes(cleDe(m))).map((m) => (manuels.has(cleDe(m)) ? { ...m, manuel: true } : m)),
      ...liste.filter((c) => !lus.has(cleDe(c)) && (manuels.has(cleDe(c)) || !complete))
        .map(({ guilde, ...c }) => (manuels.has(cleDe(c)) ? { ...c, manuel: true } : { ...c, guilde })),
    ];
  }

  const exclure = (cle) => noter({ exclus: [...new Set([...etat.exclus, cle])] });
  const inclure = (cle) => { if (etat.exclus.includes(cle)) noter({ exclus: etat.exclus.filter((x) => x !== cle) }); };
  // État de la source, comme les autres (armurerie.js)
  const vue = () => ({ etat: etat.erreur ? 'panne' : etat.lu ? 'ok' : 'attente', lu: etat.lu, erreur: etat.erreur || etat.manque });

  return { aLire, lire, fusionner, exclure, inclure, vue };
}

module.exports = { lireMembres, creerGuilde, A_LA_MAIN };
