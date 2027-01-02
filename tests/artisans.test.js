// « J'ai besoin d'un craft » (artisans.js) : ce qu'on saisit, la recette trouvée, puis qui peut la faire ; et les recettes tirées du
// jeu (a-part/recettes.json). La route et sa séparation d'avec le site : a-part.test.js.
const test = require('node:test');
const assert = require('node:assert');
const { creerArtisans, lireSaisie } = require('../artisans.js');
const Metiers = require('../public/metiers.js');
const donnees = require('../a-part/recettes.json');

const MAINTENANT = Date.parse('2027-01-02T12:00:00Z');
const { repondre, chercher, classer } = creerArtisans({ maintenant: () => MAINTENANT });
// Un membre et un métier, vu il y a `vu` jours
const membre = (nom, metier, skill, { vu = 1, spe = null } = {}) => ({ cle: `eu/${nom.toLowerCase()}-x`, c: { name: nom, surname: 'X' }, specialites: spe ? { [metier]: spe } : {},
  entree: { profile: { classSlug: 'mage', armoryUpdatedAt: new Date(MAINTENANT - vu * 86400e3).toISOString(), professions: [{ name: metier, skill, max: 300 }] } } });
// { prets, aVoir, tropBas } en prénoms, sans les listes vides
const noms = (artisans) => Object.fromEntries(Object.entries(artisans).filter(([, l]) => l.length).map(([k, l]) => [k, l.map((a) => a.nom.split(' ')[0])]));
const trouver = (nom) => chercher({ nom }).map((r) => r.nom);

test('saisie : lien Wowhead, numéro ou nom', () => {
  for (const x of ['https://www.wowhead.com/forever/fr/item=8345/casque-tete-de-loup', 'wowhead.com/classic/item=8345', 'https://www.wowhead.com/item=8345?rand=12', ' 8345 ', '#8345']) assert.deepEqual(lireSaisie(x), { objet: 8345 }, x);
  assert.deepEqual(lireSaisie('https://www.wowhead.com/forever/fr/spell=20034/ench-darme-croise'), { sort: 20034 });
  assert.deepEqual(lireSaisie(' Casque tête-de-loup '), { nom: 'Casque tête-de-loup' });
  for (const x of ['https://www.wowhead.com/forever/fr/quest=123', 'https://exemple.fr/', '', '  ', '?!', null, undefined]) assert.throws(() => lireSaisie(x), { code: 400 }, String(x));
});

test('recherche : par nom, sans accents ni petits mots, en français ou en anglais', () => {
  for (const x of ['Casque tête-de-loup', 'casque a tete de loup', 'CASQUE LOUP', 'wolfshead helm', 'casq loup']) assert.deepEqual(trouver(x), ['Casque tête-de-loup'], x);
  assert.equal(trouver('heaume cœur de lion')[0], 'Heaume Coeur-de-lion');
  assert.deepEqual(trouver('étoffe lunaire'), ['Etoffe lunaire']); // le nom exact, sans le sac ni la robe
  assert.ok(trouver('étoffe lunair').length > 1);
  assert.equal(trouver("transmutation d'arcanite")[0], "Barre d'arcanite"); // la recette porte un autre nom que l'objet
  assert.deepEqual(trouver('objet qui n’existe pas'), []);
  // Ce qu'un autre peut faire pour soi passe avant les objets liés quand ramassés
  const croise = chercher({ nom: 'croisé' });
  assert.equal(croise[0].nom, "Ench. d'arme (Croisé)");
  assert.ok(croise.some((r) => r.lie) && croise.findIndex((r) => r.lie) > croise.findLastIndex((r) => !r.lie));
});

test('recherche : par objet, par plan, par sort', () => {
  const loup = chercher({ objet: 8345 });
  assert.deepEqual(loup.map((r) => [r.sort, r.metier, r.spe]), [[10621, 'Leatherworking', 'tribal']]);
  assert.deepEqual(chercher({ sort: 10621 }), loup);
  assert.deepEqual(chercher({ objet: 12717 }).map((r) => r.nom), ['Heaume Coeur-de-lion']); // le lien de ses plans
  assert.deepEqual(chercher({ objet: 3577 }).map((r) => r.metier), ['Alchemy', 'Mining']); // Barre d'or : deux métiers, à choisir
  assert.equal(chercher({ objet: 7080 }).length, 1); // Essence d'eau : deux transmutations qui demandent la même chose
  assert.deepEqual(chercher({ objet: 19019 }), []);
});

test('artisans : le niveau, puis ceux vus cette semaine, puis le plus haut', () => {
  const membres = [membre('Ancien', 'Tailoring', 300, { vu: 20 }), membre('Haut', 'Tailoring', 280), membre('Juste', 'Tailoring', 250), membre('Bas', 'Tailoring', 249), membre('Forgeron', 'Blacksmithing', 300),
    { cle: 'eu/inconnu-x', c: { name: 'Inconnu', surname: 'X' }, entree: undefined }, { cle: 'eu/vide-x', c: { name: 'Vide', surname: 'X' }, entree: { profile: {} } }];
  const r = classer(membres, { metier: 'Tailoring', niveau: 250 });
  assert.deepEqual(noms(r), { prets: ['Haut', 'Juste', 'Ancien'], tropBas: ['Bas'] });
  assert.deepEqual([r.prets[0].cle, r.prets[0].competence, r.tropBas[0].manque], ['eu/haut-x', 280, 1]);
  // Seulement les plus proches du niveau
  assert.deepEqual(noms(classer([10, 200, 150, 240, 100].map((n) => membre(`N${n}`, 'Tailoring', n)), { metier: 'Tailoring', niveau: 250 })), { tropBas: ['N240', 'N200', 'N150'] });
});

test('artisans : niveau connu à un maximum près, à demander juste en dessous', () => {
  const membres = [membre('Sur', 'Tailoring', 200), membre('Peutetre', 'Tailoring', 170), membre('Non', 'Tailoring', 169)];
  const r = classer(membres, { metier: 'Tailoring', niveau: 200, auPlus: true });
  assert.deepEqual(noms(r), { prets: ['Sur'], aVoir: ['Peutetre'], tropBas: ['Non'] });
  assert.deepEqual(r.aVoir[0].aVerifier, ['niveau']);
  assert.deepEqual(noms(classer(membres, { metier: 'Tailoring', niveau: 200 })), { prets: ['Sur'], tropBas: ['Peutetre', 'Non'] });
});

test('artisans : la spécialisation notée décide, sinon elle est à demander', () => {
  const membres = [membre('Ignore', 'Leatherworking', 300), membre('Tribal', 'Leatherworking', 260, { spe: 'tribal' }), membre('Ecailles', 'Leatherworking', 300, { spe: 'ecailles' })];
  const r = classer(membres, { metier: 'Leatherworking', niveau: 250, spe: 'tribal' });
  assert.deepEqual(noms(r), { prets: ['Tribal'], aVoir: ['Ignore'] });
  assert.deepEqual([r.prets[0].specialite, r.aVoir[0].aVerifier], ['Tribal', ['specialite']]);
  assert.deepEqual(noms(classer(membres, { metier: 'Leatherworking', niveau: 250 })).prets, ['Ignore', 'Ecailles', 'Tribal']); // sans spécialisation demandée, tous
});

test('réponse : une recette, plusieurs à choisir, un objet lié, ou rien', () => {
  const membres = [membre('Tanneur', 'Leatherworking', 300, { spe: 'tribal' }), membre('Alchimiste', 'Alchemy', 300)];
  const loup = repondre({ quoi: 'https://www.wowhead.com/forever/fr/item=8345' }, membres);
  assert.deepEqual([loup.total, loup.recettes[0].nom, noms(loup.artisans)], [1, 'Casque tête-de-loup', { prets: ['Tanneur'] }]);
  for (const quoi of ['3577', "Barre d'or"]) assert.deepEqual([repondre({ quoi }, membres).total, repondre({ quoi }, membres).artisans], [2, null], quoi);
  const or = repondre({ quoi: '3577' }, membres);
  assert.deepEqual(noms(repondre({ quoi: `spell=${or.recettes[0].sort}` }, membres).artisans), { prets: ['Alchimiste'] }); // celle que l'on choisit
  const lie = repondre({ quoi: 'spell=12717' }, membres);
  assert.deepEqual([lie.recettes[0].lie, lie.artisans], [true, null]);
  const bottes = repondre({ quoi: 'bottes' }, membres);
  assert.ok(bottes.recettes.length === 8 && bottes.total > 8);
  for (const quoi of ['19019', 'zzz']) assert.throws(() => repondre({ quoi }, membres), { code: 404 }, quoi);
});

test('réponse : à la main, métier, niveau et spécialisation', () => {
  const membres = [membre('Couturier', 'Tailoring', 240), membre('Apprenti', 'Tailoring', 20)];
  assert.deepEqual(noms(repondre({ metier: 'Tailoring', niveau: '235' }, membres).artisans), { prets: ['Couturier'], tropBas: ['Apprenti'] });
  assert.deepEqual(noms(repondre({ metier: 'Tailoring', niveau: '', specialite: '' }, membres).artisans), { prets: ['Couturier', 'Apprenti'] }); // sans niveau : tous
  for (const x of [{}, { metier: 'constructor' }, { metier: 'Couture' }, { metier: 'Tailoring', niveau: '301' }, { metier: 'Tailoring', niveau: '-1' }, { metier: 'Tailoring', niveau: 'abc' },
    { metier: 'Tailoring', niveau: '200', specialite: 'tribal' }]) assert.throws(() => repondre(x, membres), { code: 400 }, JSON.stringify(x));
});

test('recettes du jeu : complètes et lisibles par le reste du code', () => {
  const toutes = Object.entries(donnees.recettes).flatMap(([metier, l]) => l.map((r) => ({ metier, ...r })));
  assert.ok(toutes.length > 2000);
  assert.deepEqual(Object.keys(donnees.recettes).sort(), Object.keys(Metiers.METIERS).sort());
  assert.equal(new Set(toutes.map((r) => r.sort)).size, toutes.length);
  for (const r of toutes) {
    assert.ok(r.nom && r.anglais && r.icone && Number.isInteger(r.niveau) && r.niveau >= 1 && r.niveau <= 300, r.nom);
    assert.ok(!r.spe || Metiers.specialite(r.metier, r.spe), `${r.nom} : ${r.spe}`);
  }
  // Chaque spécialisation ouvre des recettes
  for (const [metier, { choix }] of Object.entries(Metiers.SPECIALITES)) for (const spe of Object.keys(choix)) assert.ok(toutes.some((r) => r.metier === metier && r.spe === spe), spe);
  // Quelques-unes, connues : niveau exact avec un plan, maximum sans
  const de = (sort) => { const { nom, niveau, auPlus = false, spe = null, lie = false } = toutes.find((r) => r.sort === sort); return [nom, niveau, auPlus, spe, lie]; };
  assert.deepEqual([16729, 20034, 18560, 10621, 19050, 12717].map(de), [
    ['Heaume Coeur-de-lion', 300, false, 'armurier', false], ["Ench. d'arme (Croisé)", 300, false, null, false], ['Etoffe lunaire', 230, false, null, false],
    ['Casque tête-de-loup', 220, true, 'tribal', false], ['Cuirasse en écailles de dragon vert', 235, false, 'ecailles', false], ['Casque de mineur gobelin', 205, false, null, true]]);
});
