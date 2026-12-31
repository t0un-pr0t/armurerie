/*
 * Réputations à monter au niveau 60 : lesquelles, dans quel ordre, jusqu'à quel rang et pourquoi, d'après les métiers et leur
 * spécialisation, la classe et le rôle d'un personnage. Ce que vend chaque faction : reputations-donnees.js.
 * Blizzard ne publie pas où en est un personnage avec ces factions : le rang atteint se note à la main sur la carte ; à défaut,
 * les points se comptent depuis le départ.
 * Fonctionne dans Node (tests, serveur) et dans le navigateur (window.Reputations).
 */
(function (racine) {
  'use strict';
  const node = typeof module !== 'undefined' && !!module.exports;
  const { FACTIONS, FERMEES } = node ? require('./reputations-donnees.js') : racine.ReputationsDonnees;
  const Metiers = node ? require('./metiers.js') : racine.Metiers;

  // Rangs qu'on peut noter ou viser : nom, et points depuis Neutre 0 à leur début
  const RANGS = { NEUTRAL: ['Neutre', 0], FRIENDLY: ['Amical', 3000], HONORED: ['Honoré', 9000], REVERED: ['Révéré', 21000], EXALTED: ['Exalté', 42000] };
  const ORDRE = Object.keys(RANGS);
  const place = (rang) => ORDRE.indexOf(rang); // -1 : rien de noté
  const plusHaut = (rangs) => rangs.reduce((m, r) => (place(r) > place(m) ? r : m), null);
  // Ce qu'on peut noter à la main (server.js) : une faction de la liste, à un de ces rangs
  const connue = (id) => FACTIONS.some((f) => f.id === id);
  const notable = (rang) => Object.hasOwn(RANGS, rang);
  // L'armure que porte chaque classe au niveau 60 (slugs de l'armurerie)
  const ARMURES = { mage: 'Tissu', priest: 'Tissu', warlock: 'Tissu', druid: 'Cuir', rogue: 'Cuir', hunter: 'Mailles', shaman: 'Mailles',
    paladin: 'Plaques', warrior: 'Plaques' };
  // Métiers que tout le monde peut avoir en plus : un petit plus, jamais la raison de monter une réputation
  const SECONDAIRES = ['Cooking', 'First Aid', 'Fishing'];
  // Spécialisations qui changent l'ordre : la faction qu'elles peuvent mettre en tête, et la phrase qui le dit tant qu'aucune
  // spécialisation n'est notée (montrée seulement quand c'est vrai pour ce personnage)
  const SPE_A_NOTER = {
    Leatherworking: { spe: 'tribal', tete: 'grumegueules',
      texte: 'Spécialisation du Travail du cuir pas encore notée : en tribal, les Grumegueules passeraient en tête.' },
    Blacksmithing: { spe: 'armurier', tete: 'argent',
      texte: "Spécialisation de la Forge pas encore notée : pour un armurier, l'Aube d'argent passerait en tête." },
  };
  // Points de métier manquants au-delà desquels une recette est encore loin
  const LOIN = 30;
  const de = (nom) => (/^[aeiouéèê]/i.test(nom) ? `d'${nom}` : `de ${nom}`);
  const compter = (n, un, plusieurs) => `${n} ${n > 1 ? plusieurs : un}`;
  const enumerer = (l) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} et ${l.at(-1)}` : l[0] || '');

  // Une faction vue par un personnage, ou null si elle n'a rien pour lui
  function faction(f, { horde, classe, role, skill, specialites, rangs }) {
    const cote = (x) => (Array.isArray(x) ? x[horde ? 1 : 0] : x);
    const note = notable(rangs[f.id]) ? rangs[f.id] : null;
    // Ce qu'elle vend d'utile : ses recettes pour les métiers du personnage, sauf celles d'une autre spécialisation, et les objets à
    // acheter tels quels. Un objet lié, à acheter ou à fabriquer, n'est gardé que s'il sert à sa classe et à son rôle.
    const gains = f.gains.flatMap((g) => {
      const spe = specialites[g.metier] || null;
      if (g.metier && (!skill.has(g.metier) || (g.spe && spe && g.spe !== spe))) return [];
      const sien = (!g.classe || !classe || g.classe.split(' ').includes(classe)) && (!g.armure || !classe || g.armure === ARMURES[classe]);
      const sert = !g.pour && !g.classe ? null : sien && (!g.pour || !role || g.pour.split(' ').includes(role)); // null : à tout le monde
      const manque = g.metier ? Math.max(0, g.niveau - skill.get(g.metier)) : 0;
      if ((g.lie && sert === false) || (manque && SECONDAIRES.includes(g.metier))) return [];
      return [{ ...g, sert, manque, reservee: !!g.spe && g.spe === spe, prix: g.cout ? `${g.cout} ${f.monnaie}` : null }];
    });
    // Ses conseils : un par métier concerné, du plus utile au moins utile, puis celui de tout le monde. Un métier secondaire ne compte
    // que si sa recette s'apprend déjà ; un métier trop bas pour tout ce qu'elle vend ne pèse que la moitié.
    const conseils = Object.entries(f.conseils).filter(([m]) => m === '*' || skill.has(m)).map(([metier, { spe, ...c }]) => {
      const x = { metier: metier === '*' ? null : metier, interet: 1, ...c, ...(spe?.[specialites[metier]] || {}) };
      const recettes = gains.filter((g) => g.metier === metier && place(g.rang) <= place(x.rang));
      const manque = recettes.length ? Math.min(...recettes.map((g) => g.manque)) : 0;
      return { ...x, manque, secondaire: SECONDAIRES.includes(metier), vide: metier !== '*' && !f.raid && !recettes.length,
        interet: manque > LOIN ? x.interet / 2 : x.interet };
    }).filter((x) => !x.vide).sort((a, b) => !a.metier - !b.metier || b.interet - a.interet);
    if (!conseils.length) return null;

    // Rang visé : celui que demandent ses métiers, ou le conseil de tout le monde quand il compte plus (métier encore trop bas)
    const premiers = conseils.filter((x) => x.metier && !x.secondaire), commun = conseils.find((x) => !x.metier);
    const vises = premiers.filter((x) => x.interet >= (commun?.interet || 0));
    const vise = plusHaut((vises.length ? vises : commun ? [commun] : conseils).map((x) => x.rang));
    // Les recettes à compter : celles des métiers de fabrication, jusqu'au rang visé, sans celles d'une spécialisation pas notée
    const visees = gains.filter((g) => g.metier && !SECONDAIRES.includes(g.metier) && place(g.rang) <= place(vise) && (!g.spe || g.reservee));
    const depart = note ? RANGS[note][1] : f.depart;
    const interets = conseils.map((x) => x.interet);
    const paliers = ORDRE.filter((r) => gains.some((g) => g.rang === r)).map((rang) => ({
      rang, nom: RANGS[rang][0], points: Math.max(0, RANGS[rang][1] - depart), atteint: place(rang) <= place(note), facultatif: place(rang) > place(vise),
      // Ce qui lui sert d'abord, puis ce qui sert à tous, puis le reste, à vendre
      gains: gains.filter((g) => g.rang === rang).sort((a, b) => (b.sert ?? 0.5) - (a.sert ?? 0.5)),
    }));
    return {
      id: f.id, nom: cote(f.nom), article: cote(f.article), raid: !!f.raid, comment: f.comment, vendeur: cote(f.vendeur),
      // De quoi la départager de la suivante (avantages) ; contre : le conseil le plus utile l'emporte
      atout: f.atout || null, contre: Object.assign({}, ...conseils.map((x) => x.contre).reverse()),
      note, vise: { rang: vise, nom: RANGS[vise][0] }, fait: place(note) >= place(vise),
      points: Math.max(0, RANGS[vise][1] - depart), // depuis un rang noté : au plus, on ne sait pas où il en est dans ce rang
      raisons: conseils.map(({ metier, texte }) => ({ metier, texte })),
      recettes: visees.length, portee: visees.filter((g) => g.manque <= LOIN).length, reservees: visees.filter((g) => g.reservee).length, paliers,
      // Métier trop bas pour toute recette d'ici : à monter d'abord
      aMonter: premiers.filter((x) => x.manque).map((x) => ({ metier: x.metier, manque: x.manque })),
      // L'intérêt de son meilleur conseil, un peu des autres, et un demi-point quand quelque chose lui sert à lui
      score: Math.max(...interets) + 0.2 * (interets.reduce((s, x) => s + x, 0) - Math.max(...interets))
        + (gains.some((g) => g.sert && place(g.rang) <= place(vise)) ? 0.5 : 0),
    };
  }

  // Pourquoi a avant b, sa suivante : ce que a fait mieux, en chiffres d'abord ; à défaut, l'argument écrit dans les données
  function avantages(a, b) {
    const l = [];
    if (a.reservees && !b.reservees) l.push(`${compter(a.reservees, 'recette réservée', 'recettes réservées')} à votre spécialisation, aucune en face`);
    const [x, y, quand] = a.portee || b.portee ? [a.portee, b.portee, 'à votre portée'] : [a.recettes, b.recettes, 'une fois votre métier monté'];
    if (x > y) l.push(`${compter(x, 'recette', 'recettes')} ${quand}, au lieu ${y > 1 ? `de ${y}` : y ? "d'une" : "d'aucune"}`);
    if (a.points < b.points) l.push(`${a.points.toLocaleString('fr-FR')} points à gagner au lieu de ${b.points.toLocaleString('fr-FR')}`);
    if (a.atout) l.push(a.atout);
    return l.length ? l : [a.contre[b.id] || `des recettes plus utiles à votre ${Metiers.nom(a.raisons[0].metier)}`];
  }

  // Toutes les factions vues par un personnage, celles dont le rang utile n'est pas atteint, et l'ordre où les monter (hors raid)
  function classer(perso) {
    const vues = FACTIONS.map((f) => ({ f, vue: faction(f, perso) }));
    const suivies = vues.map((x) => x.vue).filter((x) => x && !x.fait);
    return { vues, suivies, ordre: suivies.filter((x) => !x.raid).sort((a, b) => b.score - a.score || a.points - b.points) };
  }

  // Les réputations d'un personnage de niveau 60 : { horde, classe (slug de l'armurerie), role ('tank', 'soins', 'physique', 'sorts' ou
  // null), metiers: [{ name, skill }], specialites: { <métier>: <clé> }, rangs: { <faction>: <rang noté> } }
  //   → { metiers: [ceux qui ont des recettes], aNoter: [textes], ordre: [factions à monter, la première d'abord, avec
  //       plutotQue: { nom, avantages }], raid: [celles qui se gagnent en raid], faites: [rang visé atteint],
  //       ecartees: [{ nom, raison }] }
  function pour({ horde = false, classe = null, role = null, metiers = [], specialites, rangs } = {}) {
    const perso = { horde: !!horde, classe, role, specialites: specialites || {}, rangs: rangs || {},
      skill: new Map((metiers || []).map((m) => [m.name, Number(m.skill) || 0])) };
    const { vues, suivies, ordre } = classer(perso);
    ordre.forEach((x, i) => {
      const suivante = ordre[i + 1];
      x.plutotQue = suivante ? { nom: suivante.article, avantages: avantages(x, suivante) } : null;
    });
    // Ses métiers de fabrication : ceux à qui une faction vend des recettes
    const fabrique = (m) => !SECONDAIRES.includes(m) && FACTIONS.some((f) => f.conseils[m]);
    const siens = (metiers || []).filter((m) => fabrique(m.name));
    // Pourquoi une faction n'a rien pour lui : pas de recette, ou seulement des objets liés qui ne servent pas dans ce rôle
    const rien = (f) => {
      const liees = siens.filter((m) => f.gains.some((g) => g.metier === m.name)).map((m) => de(Metiers.nom(m.name)));
      if (liees.length) return `Ses recettes ${enumerer(liees)} donnent des objets liés, qui ne servent pas dans ce rôle`;
      return siens.length ? `Aucune recette ${siens.map((m) => de(Metiers.nom(m.name))).join(' ni ')}` : 'Rien à y acheter sans métier de fabrication';
    };
    const plusTard = (f) => enumerer(siens.map((m) => {
      const x = f.plusTard[m.name];
      return typeof x === 'object' && x ? x[perso.specialites[m.name]] || x['*'] : x;
    }).filter(Boolean));
    const changerait = (m) => {
      const x = SPE_A_NOTER[m.name];
      if (!x || perso.specialites[m.name] || perso.skill.get(m.name) < Metiers.SPECIALITES[m.name].competence || ordre[0]?.id === x.tete) return false;
      return classer({ ...perso, specialites: { ...perso.specialites, [m.name]: x.spe } }).ordre[0]?.id === x.tete;
    };
    return {
      metiers: siens,
      aNoter: siens.filter(changerait).map((m) => SPE_A_NOTER[m.name].texte),
      ordre, raid: suivies.filter((x) => x.raid), faites: vues.map((x) => x.vue).filter((x) => x?.fait),
      ecartees: [
        ...vues.filter((x) => !x.vue).map((x) => ({ nom: Array.isArray(x.f.nom) ? x.f.nom[horde ? 1 : 0] : x.f.nom, raison: rien(x.f) })),
        ...FERMEES.map((f) => ({ f, plus: plusTard(f) })).filter((x) => x.plus).map(({ f, plus }) => ({ nom: f.nom, raison: `${f.raison} ; elle vendra ${plus}` })),
      ],
    };
  }

  const Reputations = { RANGS, pour, connue, notable };
  if (node) module.exports = Reputations;
  else racine.Reputations = Reputations;
})(typeof window !== 'undefined' ? window : globalThis);
