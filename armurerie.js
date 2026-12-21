// Lecture de l'armurerie de Blizzard : file de requêtes commune, nouvel essai après un échec passager, pause quand
// Blizzard limite (HTTP 429), et état de la source pour l'interface.
'use strict';

const MIN = 60 * 1000;
const PARALLELE = 3;            // requêtes en même temps, au plus : reste poli avec le site
const ESSAIS = 3;               // premier essai compris
const PAUSE_DEFAUT = 60;        // secondes, sur un 429 sans Retry-After
const PAUSE_MAX = 15 * MIN;
const RELECTURE_ONGLETS = 6 * 60 * MIN; // onglets secondaires relus au moins à ce rythme, même sans changement

const erreur = (message, plus = {}) => Object.assign(new Error(message), plus);
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));

// Retry-After : secondes, ou date HTTP → millisecondes, bornées
function delaiRetry(valeur, maintenant = Date.now()) {
  const s = Number(valeur);
  const ms = valeur != null && valeur !== '' && Number.isFinite(s) ? s * 1000 : Date.parse(valeur) - maintenant;
  return Math.min(PAUSE_MAX, Math.max(1000, Number.isFinite(ms) ? ms : PAUSE_DEFAUT * 1000));
}

// Les onglets (donjons, JcJ, réputations) sont-ils à relire ? Non quand Blizzard n'a pas mis la fiche à jour depuis
// leur dernière lecture complète (onglets : { fiche, lu }), sauf demande explicite ou lecture trop ancienne.
function ongletsARelire(onglets, majFiche, { force = false, maintenant = Date.now() } = {}) {
  if (force || !onglets?.lu || !onglets.fiche || !majFiche) return true;
  return onglets.fiche !== majFiche || maintenant - Date.parse(onglets.lu) > RELECTURE_ONGLETS;
}

// recuperer, attendre et maintenant sont remplacés par les tests.
function creerLecteur({ entetes = {}, recuperer = fetch, attendre = dormir, maintenant = Date.now, delai = 20000 } = {}) {
  const etat = { succes: null, echec: null, erreur: null };
  let pause = 0;      // pas de requête avant cette date (429)
  let actives = 0;
  const file = [];
  const prendre = () => new Promise((r) => { if (actives < PARALLELE) { actives++; r(); } else file.push(r); });
  const rendre = () => { const suivant = file.shift(); if (suivant) suivant(); else actives--; };
  const noterEchec = (e) => { etat.echec = maintenant(); etat.erreur = e.message; return e; };

  async function uneFois(url, lire) {
    await prendre();
    try {
      const reste = pause - maintenant();
      if (reste > 0) throw erreur(`Blizzard demande une pause (encore ${Math.ceil(reste / 1000)} s)`, { pause: true });
      let res;
      try { res = await recuperer(url, { headers: entetes, signal: AbortSignal.timeout(delai) }); }
      catch (e) { throw erreur(`Blizzard injoignable (${e.cause?.code || e.name})`, { passager: true }); }
      if (res.status === 429) {
        pause = maintenant() + delaiRetry(res.headers.get('retry-after'), maintenant());
        throw erreur('Blizzard limite les lectures : pause demandée', { statut: 429, pause: true });
      }
      if (!res.ok) throw erreur(`Blizzard : HTTP ${res.status}`, { statut: res.status, passager: res.status >= 500 });
      try { return await lire(res); }
      catch (e) { throw erreur(`Blizzard : réponse illisible (${e.name})`, { passager: true }); }
    } finally { rendre(); }
  }

  // Lit une adresse. Échec passager (réseau, 5xx) : nouvel essai après 1 s, puis 3 s. noter: false : l'appelant dit
  // lui-même si l'échec est une panne (la fiche d'un inconnu répond 500).
  async function demander(url, { lire = (r) => r.json(), essais = ESSAIS, noter = true } = {}) {
    for (let n = 1; ; n++) {
      try {
        const r = await uneFois(url, lire);
        etat.succes = maintenant();
        return r;
      } catch (e) {
        if (!e.passager || n >= essais) throw noter || e.statut !== 500 ? noterEchec(e) : e;
        await attendre(n === 1 ? 1000 : 3000);
      }
    }
  }

  // Page d'un personnage. L'armurerie répond 500 aussi bien pour un inconnu que lors d'une panne ; l'onglet JcJ, lui,
  // répond 200 même pour un inconnu : s'il répond, le site marche et c'est le personnage qui manque.
  async function page(url) {
    try { return await demander(url, { lire: (r) => r.text(), essais: 2, noter: false }); }
    catch (e) {
      const introuvable = () => erreur("Personnage introuvable dans l'armurerie (pas encore indexé ?)", { notFound: true });
      if (e.statut === 404) throw introuvable();
      if (e.statut !== 500) throw e;
      const siteOk = await demander(`${url}/pvp.json`, { essais: 1 }).then(() => true, () => false);
      throw siteOk ? introuvable() : noterEchec(erreur("L'armurerie de Blizzard est en panne (HTTP 500)", { statut: 500 }));
    }
  }

  const iso = (t) => (t ? new Date(t).toISOString() : null);
  // Pour l'interface : en panne si le dernier échec est plus récent que le dernier succès
  function vue() {
    const enPause = pause > maintenant();
    const enPanne = !!etat.echec && etat.echec >= (etat.succes || 0);
    return { etat: enPause ? 'pause' : enPanne ? 'panne' : etat.succes ? 'ok' : 'attente',
      lu: iso(etat.succes), erreur: enPause || enPanne ? etat.erreur : null, reprise: enPause ? iso(pause) : null };
  }

  return { demander, page, vue };
}

// Applique `faire` à chaque élément, `n` à la fois
async function parLots(elements, n, faire) {
  const reste = [...elements];
  await Promise.all(Array.from({ length: Math.min(n, reste.length) }, async () => {
    while (reste.length) await faire(reste.shift());
  }));
}

module.exports = { creerLecteur, ongletsARelire, delaiRetry, parLots, PARALLELE, RELECTURE_ONGLETS };
