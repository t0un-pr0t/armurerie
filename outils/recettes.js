#!/usr/bin/env node
// Recettes des métiers (a-part/recettes.json), pour « J'ai besoin d'un craft » d'une armurerie à part (artisans.js) : ce que chacune
// donne, le métier, le niveau et la spécialisation qu'elle demande. Tout vient des tables du jeu (wago.tools, voir dressing/jeu.js).
//   node outils/recettes.js [dossier de cache]
// À relancer quand le jeu change de version (VERSION dans dressing/jeu.js). Il faut Node 18.
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const jeu = require('./dressing/jeu.js');

const SORTIE = path.join(__dirname, '..', 'a-part', 'recettes.json');
// Métier dans le jeu → son nom dans l'armurerie (public/metiers.js)
const METIERS = { 171: 'Alchemy', 164: 'Blacksmithing', 185: 'Cooking', 333: 'Enchanting', 202: 'Engineering', 129: 'First Aid', 356: 'Fishing', 182: 'Herbalism',
  165: 'Leatherworking', 186: 'Mining', 393: 'Skinning', 197: 'Tailoring' };
// Spécialisation demandée par un plan (sort qui la donne) → clé de Metiers.SPECIALITES
const SPECIALITES = { 9788: 'armurier', 9787: 'armes', 17041: 'haches', 17040: 'marteaux', 17039: 'epees', 10656: 'ecailles', 10658: 'elementaire', 10660: 'tribal',
  20219: 'gnome', 20222: 'gobelin' };
// Recettes sans plan qu'enseignent les seuls maîtres d'une spécialisation. Les tables du jeu ne le disent pas : vérifié en
// janvier 2027 sur ce qu'enseigne chaque maître de Classic (base de CMaNGOS).
const CHEZ_SON_MAITRE = {
  armurier: [9954, 9974], armes: [10003, 10007, 10011, 10015],
  ecailles: [10619, 10650, 24654, 24655], elementaire: [10630, 10632], tribal: [10621],
  gnome: [12759, 12897, 12899, 12902, 12903, 12905, 12906, 12907], gobelin: [12715, 12716, 12718, 12754, 12755, 12758, 12760, 12908],
};
// Apprise après le seuil que donnent les tables : la Fonte d'étain (jaune à 50, apprise à 65)
const APPRISE_A = { 3304: 65 };
const QUALITES = ['POOR', 'COMMON', 'UNCOMMON', 'RARE', 'EPIC', 'LEGENDARY'];
const CREER = 24, ENCHANTER = [53, 54, 92], APPRENDRE = 6, LIE_QUAND_RAMASSE = 1, NIVEAU_MAX = 300;
const ICONE_ENCHANTEMENT = 136244;
// Restes de la Saison de la découverte, dans les fichiers du jeu mais pas dans le jeu
const SAISON = (sort) => sort >= 400000 && sort < 1200000;
const simple = (s) => String(s ?? '').replace(/œ/gi, 'oe').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

(async () => {
  jeu.ouvrir(process.argv[2] || path.join(os.tmpdir(), 'jeu-wow-forever'));
  await jeu.chargerTables(['SkillLineAbility', 'SpellEffect', 'SpellName', 'SpellName.frFR', 'ItemSparse', 'ItemSparse.frFR', 'Item', 'ItemEffect', 'ItemXItemEffect', 'ItemModifiedAppearance', 'ItemAppearance']);
  const par = (nom, cle = 'ID') => new Map(jeu.table(nom).map((x) => [x[cle], x]));
  const objets = par('ItemSparse'), objetsFr = par('ItemSparse.frFR'), sorts = par('SpellName'), sortsFr = par('SpellName.frFR'), base = par('Item'), effetsObjet = par('ItemEffect');
  // L'icône d'un objet ; les plus récents ne l'ont que dans leur apparence
  const apparences = par('ItemAppearance'), apparence = new Map();
  for (const x of jeu.table('ItemModifiedAppearance')) if (!(apparence.get(x.ItemID)?.ItemAppearanceModifierID <= x.ItemAppearanceModifierID)) apparence.set(x.ItemID, x);
  const icone = (id) => base.get(id)?.IconFileDataID || apparences.get(apparence.get(id)?.ItemAppearanceID)?.DefaultIconFileDataID || null;
  const ranger = (map, cle, x) => { if (!map.has(cle)) map.set(cle, []); map.get(cle).push(x); };
  const effets = new Map(), plans = new Map();
  for (const e of jeu.table('SpellEffect')) ranger(effets, e.SpellID, e);
  for (const x of jeu.table('ItemXItemEffect')) {
    const e = effetsObjet.get(x.ItemEffectID), plan = objets.get(x.ItemID);
    if (e?.TriggerType === APPRENDRE && plan?.RequiredSkillRank && !/^\[/.test(objetsFr.get(x.ItemID)?.Display_lang || '')) ranger(plans, e.SpellID, plan); // « [VIEUX] Patron : … »
  }
  const chezSonMaitre = new Map(Object.entries(CHEZ_SON_MAITRE).flatMap(([spe, l]) => l.map((sort) => [sort, spe])));

  const recettes = {};
  for (const a of jeu.table('SkillLineAbility')) {
    const metier = METIERS[a.SkillLine], liste = effets.get(a.Spell) || [];
    const cree = liste.find((e) => e.Effect === CREER && e.EffectItemType)?.EffectItemType || null;
    if (!metier || SAISON(a.Spell) || !(cree ? objets.has(cree) : liste.some((e) => ENCHANTER.includes(e.Effect)))) continue;
    // Deux plans pour la même recette : le premier numéro est celui du jeu, l'autre un reste de saison
    const siens = (plans.get(a.Spell) || []).sort((x, y) => x.ID - y.ID), plan = siens[0], objet = objets.get(cree);
    const noms = [cree ? objetsFr.get(cree)?.Display_lang : sortsFr.get(a.Spell)?.Name_lang, cree ? objet.Display_lang : sorts.get(a.Spell)?.Name_lang];
    if (!noms[0] || /^\[|\btest\b/i.test(noms[0]) || !(plan || a.TrivialSkillLineRankLow)) continue;
    // Le nom de la recette, quand il n'est pas celui de l'objet (« Transmutation d'arcanite ») : pour la recherche
    const autres = [sortsFr.get(a.Spell)?.Name_lang, sorts.get(a.Spell)?.Name_lang].filter((x) => x && !noms.some((n) => simple(n) === simple(x)));
    (recettes[metier] ||= []).push({
      sort: a.Spell, objet: cree, plans: siens.map((x) => x.ID), nom: noms[0], anglais: noms[1], autres,
      // Sans plan, les tables ne donnent que le niveau où la recette passe au jaune : elle s'apprend avant, de 30 points au plus d'ordinaire
      niveau: plan ? plan.RequiredSkillRank : APPRISE_A[a.Spell] || Math.min(a.TrivialSkillLineRankLow, NIVEAU_MAX), auPlus: !plan && !APPRISE_A[a.Spell],
      spe: (plan ? SPECIALITES[plan.RequiredAbility] : chezSonMaitre.get(a.Spell)) || null,
      lie: objet?.Bonding === LIE_QUAND_RAMASSE, qualite: QUALITES[objet?.OverallQualityID] || 'COMMON', icone: cree ? icone(cree) : ICONE_ENCHANTEMENT,
    });
  }
  // Homonymes d'un même métier : celui qui a un plan, s'il est seul à en avoir un
  for (const [metier, liste] of Object.entries(recettes)) {
    const planifiees = new Set(liste.filter((r) => !r.auPlus).map((r) => simple(r.nom)));
    recettes[metier] = liste.filter((r) => r.objet || !r.auPlus || !planifiees.has(simple(r.nom))).sort((x, y) => x.niveau - y.niveau || x.sort - y.sort);
  }

  const total = Object.values(recettes).flat(), manquent = [...chezSonMaitre.keys()].filter((sort) => !total.some((r) => r.sort === sort));
  if (total.length < 1900 || Object.keys(recettes).length < Object.keys(METIERS).length || manquent.length) throw new Error(`Tables incomplètes ou changées : ${total.length} recettes, sans ${manquent.join(', ') || 'manque'}. Rien n'est écrit.`);
  // Une recette par ligne, une clé absente valant « non » ou « aucun »
  const ligne = (r) => JSON.stringify(Object.fromEntries(Object.entries(r).filter(([, v]) => v != null && v !== false && !(Array.isArray(v) && !v.length))));
  fs.writeFileSync(SORTIE, `{\n"version": "${jeu.VERSION}",\n"recettes": {\n${Object.entries(recettes).sort().map(([m, l]) => `${JSON.stringify(m)}: [\n${l.map(ligne).join(',\n')}\n]`).join(',\n')}\n}\n}\n`);
  console.log(`${total.length} recettes, ${total.filter((r) => r.auPlus).length} sans plan, ${total.filter((r) => r.spe).length} à spécialisation, ${total.filter((r) => r.lie).length} à objet lié → ${path.relative(process.cwd(), SORTIE)}`);
})().catch((e) => { console.error(e.message); process.exitCode = 1; });
