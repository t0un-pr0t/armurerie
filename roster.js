// Les membres d'une armurerie à part vus par « Partir en donjon » et « Partir en raid » (public/partir.js) et par l'onglet JcE :
//   liste(membres)                 tous, en bref : niveau, classe, spés, points de talents, et la part du pré-BiS et du BiS portée ;
//   detail(entrée, spé, lieu)      un membre dans un lieu : ses pièces, ce qui les remplacerait, et ce que le lieu lui laisse d'utile.
// membres : [{ cle, c, entree }], c : le personnage de la liste, entree : sa fiche en cache (absente : ce que dit la page de sa
// guilde). donneesBis(classe) : les listes de public/simulateur/data/bis ; tenue(combattant) : le même avec sa vraie arme, quand il
// a été vu la canne à pêche en main (Sac.remplacerOutil). Un calcul par fiche lue et par spé, gardé tant qu'elle reste ; entre deux
// personnages, les autres requêtes passent.
'use strict';
const Equipement = require('./public/simulateur/js/equipement.js');
const Groupe = require('./public/groupe.js');
const { butinDuLieu } = require('./provenances.js');
const { CLASSES } = require('./combattant.js');

const NIVEAU_MAX = 60, PREMIER_TALENT = 10;
// Un butin un peu au-dessus de son niveau se garde ; dans un raid, les deux meilleurs objets par emplacement suffisent
const AVANCE = 2, PAR_EMPLACEMENT = 2;
// Les spés d'une classe dans un groupe : ses trois arbres, et l'ours du druide, dont les points sont ceux du farouche
const spesDe = (classe) => Object.entries(Equipement.NOMS_SPES[classe] || {}).flatMap(([id, nom]) => (id === 'farouche' ? [[id, `${nom} (félin)`], ['farouche-tank', `${nom} (ours)`]] : [[id, nom]]));
const pause = () => new Promise((ok) => setImmediate(ok));
const arrondi = (x) => (x == null ? null : Math.round(x * 1000) / 1000);

function creerRoster({ donneesBis, tenue = (p) => p }) {
  const avecSpe = (p, entree, spec, objectif) => ({ ...p, spec, objectif, reputations: entree.profile?.reputations });
  // La part du pré-BiS et du BiS portée, pour cette spé : [pré-BiS, BiS] (Equipement.analyserBis)
  function parts(q, d) {
    const choix = Equipement.choixBis(q, d), a = choix && Equipement.analyserBis(q, choix);
    return { choix, parts: a ? [arrondi(a.horsDonjon), arrondi(a.donjon)] : [null, null] };
  }

  const memo = new WeakMap(); // fiche en cache -> membre
  function enBref({ cle, c, entree }) {
    const p = entree?.combattant && tenue(entree.combattant), prof = entree?.profile, g = c.guilde;
    const base = { cle, nom: [c.name, c.surname].filter(Boolean).join(' '), rang: g?.rang || null };
    if (!p) {
      const classe = CLASSES[prof?.classSlug || g?.classSlug] || null;
      return { ...base, niveau: prof?.level || g?.niveau || 0, classe, race: prof?.race || g?.race || null, faction: prof?.faction || null, portrait: null, vu: null, talents: [], pointsLibres: 0,
        defaut: null, specs: spesDe(classe).map(([id, nom]) => ({ id, nom, points: 0, role: Equipement.role({ classe, spec: id }), pre: null, bis: null })) };
    }
    if (!memo.has(entree)) {
      const d = donneesBis(p.classe), points = new Map((p.specs || []).map((s) => [s.id, s.points || 0])), depenses = [...points.values()].reduce((a, b) => a + b, 0);
      const specs = spesDe(p.classe).map(([id, nom]) => {
        const q = avecSpe(p, entree, id, 'jce'), s = { id, nom, points: points.get(id === 'farouche-tank' ? 'farouche' : id) || 0, role: Equipement.role(q), pre: null, bis: null };
        if (!d?.specs) return s;
        const { choix, parts: [pre, bis] } = parts(q, d);
        return { ...s, pre, bis, adequation: arrondi(Equipement.adequation(q, choix)), ...(p.niveau >= NIVEAU_MAX ? { raid: parts(avecSpe(p, entree, id, 'raid'), d).parts } : {}) };
      });
      const arbres = specs.filter((s) => s.id !== 'farouche-tank');
      memo.set(entree, { niveau: p.niveau, classe: p.classe, race: p.race, faction: p.faction, portrait: p.portrait || null, vu: p.majArmurerie || prof?.armoryUpdatedAt || null,
        talents: (p.talents || []).map((t) => t.nom).filter(Groupe.talentUtile), pointsLibres: depenses ? Math.max(0, p.niveau - PREMIER_TALENT + 1 - depenses) : 0,
        defaut: arbres.length ? Equipement.speDefaut(p, arbres) : null, specs: specs.map(({ adequation, ...s }) => s) });
    }
    return { ...base, ...memo.get(entree) };
  }

  // Un calcul à la fois : une seconde demande attend la première, et trouve tout prêt
  let file = Promise.resolve();
  const liste = (membres) => (file = file.catch(() => {}).then(async () => {
    const res = [];
    for (const m of membres) {
      const neuf = m.entree?.combattant && !memo.has(m.entree);
      try { res.push(enBref(m)); } catch (e) { console.error(`Roster : ${m.cle} (${e.message})`); }
      if (neuf) await pause();
    }
    return res;
  }));

  const memoDetail = new WeakMap(); // fiche en cache -> { « lieu|spé » : detail }
  function detail(entree, spec, lieu) {
    const p = entree?.combattant && tenue(entree.combattant), d = p && donneesBis(p.classe);
    if (!d?.specs || !spesDe(p.classe).some(([id]) => id === spec)) return null;
    if (!memoDetail.has(entree)) memoDetail.set(entree, new Map());
    const vus = memoDetail.get(entree), cle = `${lieu.id}|${spec}`;
    if (!vus.has(cle)) vus.set(cle, calculer(p, entree, spec, lieu, d));
    return vus.get(cle);
  }
  function calculer(p, entree, spec, lieu, d) {
    const q = avecSpe(p, entree, spec, lieu.raid ? 'raid' : 'jce'), { choix, parts: [pre, bis] } = parts(q, d);
    const objets = {};
    // Un objet des listes, une fois pour toute la réponse ; celui que porte le personnage garde son enchantement et son suffixe
    const noter = (o) => { objets[o.id] = { id: o.id, nom: o.nom, icone: o.icone, qualite: o.qualite, niveauRequis: o.niveauRequis ?? null }; return o.id; };
    const conseil = (c) => c && { id: noter(c.objet), source: c.source || '', quete: c.quete ?? c.lienQuete ?? null, ...((de) => (de ? { ici: de } : {}))(butinDuLieu(c, lieu)) };
    const { lignes } = Equipement.analyserBis(q, choix), pieces = [...lignes, ...Equipement.lignesSansConseil(q, lignes)].map((l) => ({
      emplacement: l.emplacement, nom: l.emplacementNom, garde: l.garde, pre: arrondi(l.horsDonjon), bis: arrondi(l.donjon),
      porte: l.objet && { id: l.objet.id, nom: l.objet.nom, icone: l.objet.icone, qualite: l.objet.qualite, ...(l.objet.wowhead ? { wowhead: l.objet.wowhead } : {}) },
      objetPre: l.identiquePre ? null : conseil(l.pre), objetBis: l.identiqueBis ? null : conseil(l.bis),
    }));
    const parEmplacement = {};
    const butin = Equipement.butinUtile(q, d, choix, (c) => butinDuLieu(c, lieu), lieu.raid ? 0 : AVANCE)
      .filter((b) => { const n = parEmplacement[b.emplacement] = (parEmplacement[b.emplacement] || 0) + 1; return !lieu.raid || n <= PAR_EMPLACEMENT || b.bis || b.rangRaid <= PAR_EMPLACEMENT; })
      .map(({ objet, provenance, gain, plus, ...b }) => ({ id: noter(objet), de: provenance, gain: arrondi(gain), plus: Math.round(plus * 10) / 10, ...b }));
    return { membre: { spec, pre, bis, pieces, butin }, objets };
  }

  return { liste, detail };
}

module.exports = { creerRoster, spesDe };
