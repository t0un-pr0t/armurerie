// Suivi des prix de l'hôtel des ventes : chaque instance choisit ses objets, les prix viennent d'Umbral Market
// (https://umbralmarket.com/forever : API gratuite et sans clé, historique horaire sur 7 jours).
// Conditions d'Umbral, à respecter :
// - lien visible « Data by Umbral Market » partout où les prix s'affichent, noms d'objets liés à leur page Umbral
//   (public/hv.js) ;
// - rester discret : une lecture d'historique par objet et par publication horaire de l'hôtel des ventes,
//   requêtes une à une, pause demandée par HTTP 429 (Retry-After) respectée, User-Agent qui nomme l'outil ;
// - ne pas revendre les données ni les republier comme flux de prix.
'use strict';

const path = require('path');

const API = 'https://umbralmarket.com/api/forever/v1';
const SITE = 'https://umbralmarket.com/forever';
const WOWHEAD = 'https://nether.wowhead.com/forever/tooltip/item'; // nom français, qualité et icône
const ICONES = 'https://render.worldofwarcraft.com/forever-eu/icons/56';
const REGION = 'eu';
const UA = 'armurerie/1.0 (suivi des prix HV ; https://armurerie.lefournilcreatif.fr)';
const FENETRES = [4, 24, 48, 96]; // heures
// Hôtels des ventes de l'UE pour les royaumes Normal (« PvE » chez Umbral), ceux de tous les personnages suivis
const MAISONS = { ALLIANCE: 111, HORDE: 114 };
const MAX_OBJETS = 25; // par instance
const DEPART = [7080]; // Essence d'eau : suivie d'office dans une liste neuve
const QUALITES = ['POOR', 'COMMON', 'UNCOMMON', 'RARE', 'EPIC', 'LEGENDARY', 'ARTIFACT', 'HEIRLOOM'];
const MIN = 60 * 1000;
const HEURE = 3600; // les horodatages d'Umbral sont en secondes

const erreur = (message, code) => Object.assign(new Error(message), { code });
const maisonDe = (faction) => (faction === 'HORDE' ? MAISONS.HORDE : MAISONS.ALLIANCE);

// Objet saisi : numéro (« 7080 »), lien Wowhead (…/item=7080/…) ou Umbral (…/item/7080), sinon nom anglais.
function lireSaisie(texte) {
  const s = String(texte ?? '').trim();
  if (!s) throw erreur("Indiquez un objet : numéro, lien Wowhead ou nom anglais.", 400);
  const m = s.match(/^#?(\d{1,7})$/) || s.match(/\bitem[=/](\d{1,7})(?!\d)/i);
  if (m) return { id: Number(m[1]) };
  if (/^https?:\/\//i.test(s)) throw erreur("Ce lien ne donne pas de numéro d'objet : collez le lien d'une page d'objet Wowhead ou Umbral.", 400);
  if (s.length > 100) throw erreur('Nom trop long.', 400);
  return { nom: s };
}

// Valeur marchande (mkt) sur chaque fenêtre, comptée depuis `fin` : moyenne, minimum, maximum, nombre de relevés et
// écart du dernier prix à la moyenne (+0,05 = 5 % au-dessus). Un relevé par heure : la fenêtre de 4 h prend les 4 derniers.
// points : [[ts, minp, mkt, med, qty], …] du plus ancien au plus récent ; `fin` vaut par défaut l'heure du dernier.
function fenetres(points, fin = points.at(-1)?.[0], heures = FENETRES) {
  const actuel = points.at(-1)?.[2];
  return heures.map((h) => {
    const v = points.filter((p) => p[0] > fin - h * HEURE && p[0] <= fin && p[2] > 0).map((p) => p[2]);
    if (!v.length) return { heures: h, moyenne: null, min: null, max: null, releves: 0, ecart: null };
    const moyenne = Math.round(v.reduce((s, x) => s + x, 0) / v.length);
    return { heures: h, moyenne, min: Math.min(...v), max: Math.max(...v), releves: v.length, ecart: actuel > 0 ? actuel / moyenne - 1 : null };
  });
}

// Meilleures heures : heure de Paris où l'objet est en moyenne le moins cher (creux) et le plus cher (pic), sur les
// 7 jours d'Umbral. Chaque relevé est comparé à la moyenne des 24 h qui l'entourent, pour que la tendance de la semaine
// ne compte pas ; les écarts sont moyennés par heure, puis lissés sur 3 h (en boucle, 23 h touche 0 h).
// Le cycle n'est retenu (marque) que si l'écart entre creux et pic dépasse celui de 95 % de 200 semaines tirées au
// hasard, où chaque journée est décalée d'un nombre d'heures quelconque (mêmes journées, même bruit, mais plus d'heure
// qui revient d'un jour à l'autre), et atteint 1 %. Graine fixe : même résultat à chaque calcul.
// points : [[ts, minp, mkt, med, qty], …] ; null sous 4 jours ou 72 écarts.
const heureParis = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', hour: 'numeric', hourCycle: 'h23' });
const jourParis = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' });
const TIRAGES = 200;
const moyenne = (l) => l.reduce((s, x) => s + x, 0) / l.length;
function profilHoraire(ecarts) {
  const brut = Array.from({ length: 24 }, (_, h) => {
    const e = ecarts.filter((x) => x.h === h).map((x) => x.e);
    return e.length ? moyenne(e) : null;
  });
  return brut.map((_, h) => {
    const v = [-1, 0, 1].map((d) => brut[(h + d + 24) % 24]).filter((x) => x != null);
    return v.length ? moyenne(v) : null;
  });
}
function extremes(profil) {
  const ok = profil.map((e, h) => ({ h, e })).filter((x) => x.e != null);
  return { creux: ok.reduce((a, b) => (b.e < a.e ? b : a)), pic: ok.reduce((a, b) => (b.e > a.e ? b : a)) };
}
function meilleuresHeures(points) {
  const pts = (points || []).filter((p) => p[0] > 0 && p[2] > 0).sort((a, b) => a[0] - b[0]);
  if (pts.length < 2) return null;
  const debut = pts[0][0], fin = pts.at(-1)[0];
  const ecarts = [];
  for (const [t, , v] of pts) {
    if (t - 12 * HEURE < debut || t + 12 * HEURE > fin) continue;
    const voisins = pts.filter((p) => Math.abs(p[0] - t) <= 12 * HEURE).map((p) => p[2]);
    if (voisins.length < 12) continue;
    const d = new Date(t * 1000);
    ecarts.push({ h: Number(heureParis.format(d)), j: jourParis.format(d), e: v / moyenne(voisins) - 1 });
  }
  const jours = [...new Set(ecarts.map((x) => x.j))];
  if (jours.length < 4 || ecarts.length < 72) return null;
  const { creux, pic } = extremes(profilHoraire(ecarts));
  const amplitude = pic.e - creux.e;
  let graine = 11;
  const alea = () => (graine = (graine * 16807) % 2147483647) / 2147483647;
  let dessous = 0;
  for (let i = 0; i < TIRAGES; i++) {
    const decale = new Map(jours.map((j) => [j, Math.floor(alea() * 24)]));
    const x = extremes(profilHoraire(ecarts.map((x) => ({ h: (x.h + decale.get(x.j)) % 24, e: x.e }))));
    if (x.pic.e - x.creux.e < amplitude) dessous++;
  }
  const score = dessous / TIRAGES;
  const arrondi = (x) => Math.round(x * 1e4) / 1e4;
  return { jours: jours.length, marque: score >= 0.95 && amplitude >= 0.01, score,
    creux: { heure: creux.h, ecart: arrondi(creux.e) }, pic: { heure: pic.h, ecart: arrondi(pic.e) } };
}

// Faut-il relire l'historique d'un objet ? h : { lu (ms), publie, dernier (s), relu, erreur } de la dernière lecture ;
// publie : heure de la dernière publication de l'hôtel des ventes par Blizzard selon Umbral (s), null si inconnue.
function aRelire(h, publie, maintenant) {
  if (!h?.lu) return true;
  const age = maintenant - h.lu;
  if (age < 15 * MIN) return false;               // jamais plus de quatre lectures par heure
  if (h.erreur) return true;                       // dernière lecture en échec
  if (publie == null) return age >= 60 * MIN;      // publications inconnues : une lecture par heure
  if (publie > (h.publie ?? 0)) return true;       // nouvelle publication depuis notre lecture
  return (h.dernier ?? 0) < publie && !h.relu;     // lue avant qu'Umbral ait intégré ce relevé : une seconde lecture
}

// dossier : où ranger hv.json (listes d'objets par instance) et hv-cache.json (noms et historiques, recréable).
// recuperer, journal et espacement (ms entre deux requêtes) sont remplacés par les tests.
function creerSuivi({ dossier, readJson, writeJson, recuperer = fetch, journal = console, espacement = 300 }) {
  const FICHIER = path.join(dossier, 'hv.json');
  const FICHIER_CACHE = path.join(dossier, 'hv-cache.json');
  const listes = readJson(FICHIER, {}); // instance -> [id]
  const cache = { objets: {}, historiques: {}, ...readJson(FICHIER_CACHE, {}) }; // objets : id -> {…} ; historiques : 'maison:id' -> {…}
  const publications = new Map(); // maison -> heure de la dernière publication (s)
  const enregistrerListes = () => writeJson(FICHIER, listes);
  const enregistrerCache = () => writeJson(FICHIER_CACHE, cache);
  const liste = (instance) => (listes[instance] ??= [...DEPART]);

  // Requêtes une à une, espacées de 300 ms. Umbral : pause tant que le Retry-After d'un HTTP 429 court.
  let file = Promise.resolve();
  let pause = 0;
  const sante = { succes: 0, echec: 0, erreur: null }; // Umbral seulement, pour etat()
  function demander(url, { umbral = true } = {}) {
    const tache = file.then(async () => {
      if (umbral && Date.now() < pause) throw erreur(`Umbral Market demande une pause (encore ${Math.ceil((pause - Date.now()) / 1000)} s).`, 503);
      let res;
      try {
        res = await recuperer(url, { headers: { 'User-Agent': UA, Accept: 'application/json' }, signal: AbortSignal.timeout(20000) });
      } catch (e) {
        throw erreur(`${umbral ? 'Umbral Market' : 'Wowhead'} injoignable (${e.cause?.code || e.name}).`, 502);
      }
      if (umbral && res.status === 429) {
        pause = Date.now() + (Number(res.headers.get('retry-after')) || 60) * 1000;
        throw erreur('Umbral Market : trop de requêtes, pause demandée.', 503);
      }
      if (res.status === 404) throw erreur('introuvable', 404);
      if (!res.ok) throw erreur(`${umbral ? 'Umbral Market' : 'Wowhead'} : HTTP ${res.status}.`, 502);
      return res.json().catch(() => { throw erreur(`${umbral ? 'Umbral Market' : 'Wowhead'} : réponse illisible.`, 502); });
    });
    if (umbral) {
      tache.then(() => { sante.succes = Date.now(); }, (e) => {
        // Un objet inconnu (404) n'est pas une panne
        if (e.code === 404) sante.succes = Date.now();
        else Object.assign(sante, { echec: Date.now(), erreur: e.message });
      });
    }
    file = tache.catch(() => {}).then(() => new Promise((r) => setTimeout(r, espacement)));
    return tache;
  }

  // Nom (français si Wowhead le donne, sinon anglais), qualité et icône. Lève une erreur 404 si Umbral ne connaît pas l'objet.
  async function lireObjet(id) {
    const { item = {} } = await demander(`${API}/item/${id}?region=${REGION}`);
    const objet = { nomEn: item.name || null, nom: item.name || `Objet ${id}`, qualite: QUALITES[item.q] ?? null, icone: item.icon || null };
    try {
      const w = await demander(`${WOWHEAD}/${id}?locale=2`, { umbral: false });
      if (w?.name) Object.assign(objet, { nom: w.name, qualite: QUALITES[w.quality] ?? objet.qualite, icone: w.icon || objet.icone });
    } catch { /* on garde le nom anglais */ }
    cache.objets[id] = objet;
    enregistrerCache();
    return objet;
  }

  // Historique horaire (7 jours chez Umbral, 96 h gardées ; les meilleures heures se calculent sur les 7 jours).
  // Un échec garde les derniers prix connus.
  async function lireHistorique(maison, id) {
    const cle = `${maison}:${id}`;
    const avant = cache.historiques[cle] || {};
    const publie = publications.get(maison) ?? null;
    try {
      const j = await demander(`${API}/history/${id}?region=${REGION}&house=${maison}&period=7d`);
      const col = ['ts', 'minp', 'mkt', 'med', 'qty'].map((f) => (j.fields || []).indexOf(f));
      if (col.some((i) => i < 0)) throw erreur("Umbral Market : format d'historique inattendu.", 502);
      const tous = (j.points || []).map((p) => col.map((i) => p[i] ?? null)).filter((p) => p[0] > 0).sort((a, b) => a[0] - b[0]);
      const dernier = tous.at(-1)?.[0] ?? null;
      const points = dernier ? tous.filter((p) => p[0] > dernier - 96 * HEURE) : [];
      cache.historiques[cle] = { points, dernier, publie, relu: publie != null && avant.publie === publie,
        heures: meilleuresHeures(tous), lu: Date.now(), erreur: null };
    } catch (e) {
      cache.historiques[cle] = { ...avant, lu: Date.now(), erreur: e.code === 404 ? 'Aucun historique chez Umbral Market.' : e.message };
    }
    enregistrerCache();
  }

  // Nom anglais -> numéro, par la recherche d'Umbral (objets en vente en ce moment, noms anglais seulement).
  async function chercher(nom) {
    const { items = [] } = await demander(`${API}/search?q=${encodeURIComponent(nom)}&limit=8`);
    const exact = items.find((x) => x.name?.toLowerCase() === nom.toLowerCase());
    if (exact || items.length === 1) return (exact || items[0]).id;
    if (!items.length) {
      throw erreur(`Aucun objet « ${nom} » en vente. La recherche se fait sur le nom anglais (ex. Essence of Water) ;`
        + " sinon, collez le lien Wowhead de l'objet ou son numéro.", 404);
    }
    throw erreur(`Plusieurs objets correspondent (${items.slice(0, 5).map((x) => x.name).join(', ')}${items.length > 5 ? '…' : ''}) :`
      + ' précisez le nom.', 400);
  }

  async function ajouter(instance, saisie, faction) {
    const ids = liste(instance);
    if (ids.length >= MAX_OBJETS) throw erreur(`${MAX_OBJETS} objets suivis au plus : retirez-en un d'abord.`, 400);
    const lu = lireSaisie(saisie);
    const id = lu.id ?? await chercher(lu.nom);
    if (ids.includes(id)) throw erreur(`Déjà suivi : ${cache.objets[id]?.nom || `objet n° ${id}`}.`, 409);
    if (!cache.objets[id]) {
      await lireObjet(id).catch((e) => {
        throw e.code === 404 ? erreur(`Objet n° ${id} inconnu d'Umbral Market : jamais mis en vente dans Forever,`
          + " ou numéro d'une autre version du jeu.", 404) : e;
      });
    }
    ids.push(id);
    enregistrerListes();
    const maison = maisonDe(faction);
    if (!cache.historiques[`${maison}:${id}`]?.points) await lireHistorique(maison, id);
    return id;
  }

  // Retire l'objet de la liste ; ses données partent du cache quand plus aucune instance ne le suit.
  function retirer(instance, id) {
    const ids = liste(instance);
    if (!ids.includes(id)) return false;
    ids.splice(ids.indexOf(id), 1);
    enregistrerListes();
    if (!Object.values(listes).some((l) => l.includes(id))) {
      delete cache.objets[id];
      for (const cle of Object.keys(cache.historiques)) if (cle.endsWith(`:${id}`)) delete cache.historiques[cle];
      enregistrerCache();
    }
    return true;
  }

  // Ce que l'interface affiche pour une instance. Les fenêtres partent de la dernière publication connue lors de
  // la lecture : un objet absent des derniers relevés a des fenêtres courtes vides.
  function vue(instance, faction) {
    const maison = maisonDe(faction);
    const iso = (s) => (s ? new Date(s * 1000).toISOString() : null);
    return {
      maison: { id: maison, faction: maison === MAISONS.HORDE ? 'HORDE' : 'ALLIANCE' },
      fenetres: FENETRES,
      max: MAX_OBJETS,
      objets: liste(instance).map((id) => {
        const o = cache.objets[id] || {};
        const h = cache.historiques[`${maison}:${id}`] || {};
        const pts = h.points || [];
        const der = pts.at(-1);
        const fin = Math.max(der?.[0] || 0, h.publie || 0);
        return {
          id,
          nom: o.nom || `Objet n° ${id}`,
          nomEn: o.nomEn || null,
          qualite: o.qualite || null,
          icone: o.icone ? `${ICONES}/${o.icone}.jpg` : null,
          lien: `${SITE}/item/${id}`,
          releve: iso(der?.[0]),
          publie: iso(h.publie),
          actuel: der ? { minp: der[1], mkt: der[2], med: der[3], qty: der[4] } : null,
          fenetres: fenetres(pts, fin || undefined),
          courbe: { debut: fin ? iso(fin - 96 * HEURE) : null, fin: iso(fin), points: pts.map((p) => [p[0], p[2]]) },
          heures: h.heures ?? null,
          lu: h.lu ? new Date(h.lu).toISOString() : null,
          erreur: h.erreur || null,
        };
      }),
    };
  }

  // Passe de mise à jour (toutes les 10 min) : publications des hôtels des ventes (une requête), puis l'historique
  // des objets dont l'hôtel a été publié depuis notre lecture. instances : [[nom, faction], …].
  let enCours = null;
  function cycle(instances) {
    enCours ??= (async () => {
      try {
        try {
          const { sets = [] } = await demander(`${API}/houses?region=${REGION}`);
          for (const s of sets) for (const m of Object.values(s.houses || {})) if (s.updated) publications.set(m, s.updated);
        } catch (e) {
          publications.clear();
          journal.error(`HV : publications illisibles (${e.message})`);
        }
        const paires = new Map(instances.flatMap(([nom, faction]) =>
          liste(nom).map((id) => [`${maisonDe(faction)}:${id}`, [maisonDe(faction), id]])));
        for (const [cle, [maison, id]] of paires) {
          if (!cache.objets[id]) await lireObjet(id).catch((e) => journal.error(`HV : objet ${id} (${e.message})`));
          if (aRelire(cache.historiques[cle], publications.get(maison) ?? null, Date.now())) await lireHistorique(maison, id);
        }
      } finally { enCours = null; }
    })();
    return enCours;
  }

  // État de la source pour l'interface, comme Armurerie.vue()
  function etat() {
    const iso = (t) => (t ? new Date(t).toISOString() : null);
    const enPause = pause > Date.now(), enPanne = sante.echec > 0 && sante.echec >= sante.succes;
    return { etat: enPause ? 'pause' : enPanne ? 'panne' : sante.succes ? 'ok' : 'attente', lu: iso(sante.succes),
      erreur: enPause || enPanne ? sante.erreur : null, reprise: enPause ? iso(pause) : null };
  }

  return { liste, ajouter, retirer, vue, cycle, etat };
}

module.exports = { creerSuivi, lireSaisie, fenetres, aRelire, meilleuresHeures, MAISONS, FENETRES, MAX_OBJETS, SITE };
