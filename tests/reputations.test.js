// Lancer avec : npm test
// Réputations conseillées au niveau 60 (public/reputations.js) : l'ordre selon les métiers, la spécialisation et le rôle, la raison
// donnée face à la suivante, le rang noté à la main ; puis la cohérence des données (public/reputations-donnees.js).
const test = require('node:test');
const assert = require('node:assert');
const { RANGS, pour, connue, notable } = require('../public/reputations.js');
const { FACTIONS, FERMEES } = require('../public/reputations-donnees.js');
const Metiers = require('../public/metiers.js');

const metiers = (o) => Object.entries(o).map(([name, skill]) => ({ name, skill }));
const ordre = (r) => r.ordre.map((x) => `${x.id} ${x.vise.nom}`);
const de = (r, id) => [...r.ordre, ...r.raid, ...r.faites].find((x) => x.id === id);
const vendus = (x) => x.paliers.flatMap((p) => p.gains.map((g) => g.nom));
const alchimiste = { classe: 'priest', role: 'soins', metiers: metiers({ Alchemy: 300, Herbalism: 300 }) };
const cuir = (spe, plus) => ({ classe: 'druid', role: 'physique', metiers: metiers({ Leatherworking: 300, Skinning: 300 }), specialites: spe ? { Leatherworking: spe } : {}, ...plus });

test('alchimiste : la faction commerciale d’abord, le Cercle cénarien écarté', () => {
  const r = pour(alchimiste);
  assert.deepStrictEqual(ordre(r), ['commerce Honoré', 'argent Honoré', 'grumegueules Amical', 'ecorce Exalté']);
  assert.deepStrictEqual(r.ordre[0].plutotQue, { nom: "l'Aube d'argent", avantages: ["19 recettes à votre portée, au lieu d'une", 'trois quêtes suffisent'] });
  assert.deepStrictEqual(r.ecartees.find((x) => x.nom === 'Cercle cénarien'), { nom: 'Cercle cénarien', raison: "Aucune recette d'Alchimie" });
  assert.match(r.ecartees.find((x) => x.nom === 'Confrérie du thorium').raison, /Cœur du Magma n'est pas ouvert ; elle vendra la Transmutation/);
  assert.ok(!r.ordre.some((x) => x.paliers.some((p) => p.gains.some((g) => g.metier && g.metier !== 'Alchemy'))), 'recettes de ses métiers seulement');
});

test('travail du cuir : les Grumegueules en tête pour un tribal, l’Aube d’argent pour les autres', () => {
  const tribal = pour(cuir('tribal'));
  assert.deepStrictEqual(ordre(tribal), ['grumegueules Révéré', 'argent Révéré', 'cenarien Honoré', 'commerce Honoré', 'ecorce Honoré']);
  assert.strictEqual(tribal.ordre[0].plutotQue.avantages[0], '2 recettes réservées à votre spécialisation, aucune en face');
  assert.ok(vendus(tribal.ordre[0]).includes("Harnais de l'ours de guerre"));
  assert.deepStrictEqual(tribal.aNoter, []);

  const elementaire = pour(cuir('elementaire'));
  assert.strictEqual(ordre(elementaire)[0], 'argent Révéré');
  assert.ok(!vendus(de(elementaire, 'grumegueules')).includes("Harnais de l'ours de guerre"), "patron d'une autre spécialisation");
  assert.match(elementaire.ecartees[0].raison, /Ceinture de la fournaise, réservés aux élémentaires/);

  // Pas notée : ce que le tribal changerait est dit, ses patrons restent montrés mais ne comptent pas
  const sans = pour(cuir(null));
  assert.strictEqual(ordre(sans)[0], 'argent Révéré');
  assert.match(sans.aNoter.join(), /en tribal, les Grumegueules passeraient en tête/);
  assert.deepStrictEqual([de(sans, 'grumegueules').recettes, de(tribal, 'grumegueules').recettes], [4, 6]);
  assert.ok(vendus(de(sans, 'grumegueules')).includes("Harnais de l'ours de guerre"));
  assert.deepStrictEqual(pour(cuir(null, { metiers: metiers({ Leatherworking: 150 }) })).aNoter, [], 'trop tôt pour se spécialiser');
  // Rien n'est dit quand la spécialisation ne changerait pas la première place
  const forge = (autre, spe) => pour({ classe: 'warrior', role: 'physique', metiers: metiers({ Blacksmithing: 300, [autre]: 300 }), specialites: { Blacksmithing: spe } });
  assert.deepStrictEqual([forge('Engineering').aNoter, forge('Engineering', 'armurier').ordre[0].id], [[], 'commerce']);
  assert.deepStrictEqual([forge('Alchemy').aNoter.length, forge('Alchemy').ordre[0].id, forge('Alchemy', 'armurier').ordre[0].id], [1, 'commerce', 'argent']);
});

test('forge : l’Aube d’argent pour un armurier ; pas de plan lié qui ne sert pas au rôle', () => {
  const forgeron = (role, spe) => pour({ classe: 'paladin', role, metiers: metiers({ Blacksmithing: 300 }), specialites: spe ? { Blacksmithing: spe } : {} });
  assert.strictEqual(ordre(forgeron('soins', 'armurier'))[0], 'argent Révéré');
  assert.strictEqual(ordre(forgeron('tank', 'marteaux'))[0], 'commerce Honoré');
  assert.ok(vendus(de(forgeron('tank'), 'commerce')).includes('Cuirasse en thorium enrichi'));
  const soigneur = forgeron('soins');
  assert.strictEqual(de(soigneur, 'commerce'), undefined);
  assert.match(soigneur.ecartees[0].raison, /recettes de Forge donnent des objets liés/);
});

test('deux métiers comptent tous les deux ; sans métier de fabrication, de quoi s’équiper', () => {
  const r = pour({ classe: 'mage', role: 'sorts', metiers: metiers({ Tailoring: 300, Enchanting: 300 }) });
  assert.deepStrictEqual(r.ordre[0].raisons.map((x) => x.metier), ['Enchanting', 'Tailoring'], 'le plus utile en premier');
  assert.deepStrictEqual(ordre(r), ['commerce Honoré', 'argent Révéré', 'grumegueules Révéré', 'cenarien Honoré', 'ecorce Honoré']);
  const recolte = pour({ classe: 'rogue', role: 'physique', metiers: metiers({ Mining: 300, Skinning: 300 }) });
  assert.deepStrictEqual([ordre(recolte), recolte.metiers], [['argent Révéré', 'ecorce Honoré', 'grumegueules Neutre'], []]);
  assert.deepStrictEqual(pour().ordre.map((x) => x.id), ['argent', 'ecorce', 'grumegueules'], 'fiche sans métier');
});

test('métier trop bas : ce qui manque est dit, et il pèse moins', () => {
  const r = pour(cuir(null, { metiers: metiers({ Leatherworking: 266 }) }));
  assert.deepStrictEqual(de(r, 'cenarien').aMonter, [{ metier: 'Leatherworking', manque: 19 }]);
  assert.strictEqual(de(r, 'grumegueules').paliers.at(-2).gains.find((g) => g.nom === 'Batailleurs grumegueules').manque, 29);
  const debut = pour({ classe: 'priest', role: 'soins', metiers: metiers({ Alchemy: 150 }) });
  assert.strictEqual(de(debut, 'ecorce').vise.nom, 'Honoré', 'la sacoche plutôt que la Pierre des alchimistes');
  // Cuisine et Secourisme : montrés seulement quand la recette s'apprend déjà
  const second = (Cooking) => de(pour({ ...alchimiste, metiers: metiers({ Alchemy: 300, Cooking }) }), 'commerce').raisons.length;
  assert.deepStrictEqual([second(249), second(250)], [1, 2]);
});

test('rang noté : points restants, rang utile atteint, valeur inconnue ignorée', () => {
  const avec = (rang) => pour(cuir('tribal', { rangs: { grumegueules: rang } }));
  assert.deepStrictEqual([avec(undefined), avec('NEUTRAL'), avec('HONORED')].map((r) => de(r, 'grumegueules').points), [24500, 21000, 12000]);
  assert.deepStrictEqual(de(avec('HONORED'), 'grumegueules').paliers.map((p) => p.atteint), [true, true, false, false]);
  const fini = avec('REVERED');
  assert.deepStrictEqual([fini.faites.map((x) => x.id), ordre(fini)[0]], [['grumegueules'], 'argent Révéré']);
  assert.strictEqual(de(avec('toString'), 'grumegueules').note, null);
  assert.deepStrictEqual([connue('argent'), connue('toString'), notable('EXALTED'), notable('toString'), notable(undefined)], [true, false, true, false, false]);
});

test('Horde : sa faction commerciale et ses vendeurs ; anneau des Guetteurs selon le rôle', () => {
  const h = pour({ ...alchimiste, horde: true });
  assert.deepStrictEqual([h.ordre[0].nom, h.ordre[1].plutotQue.nom], ['Transports logistiques Durotar', 'les Grumegueules']);
  assert.match(h.ordre[0].vendeur, /Croisée/);
  assert.match(de(h, 'argent').vendeur, /Tirisfal/);
  assert.deepStrictEqual(vendus(de(h, 'guetteurs')), ["Chevalière de détermination d'initiation", 'Chevalière de détermination de garde']);
});

test('chaque réputation dit pourquoi elle passe avant la suivante, quel que soit le personnage', () => {
  const fabrication = ['Alchemy', 'Leatherworking', 'Tailoring', 'Enchanting', 'Blacksmithing', 'Engineering'];
  const spes = (m) => [null, ...Object.keys(Metiers.SPECIALITES[m]?.choix || {})];
  let n = 0;
  for (const [classe, role] of [['druid', 'soins'], ['druid', 'tank'], ['paladin', 'soins'], ['warrior', 'physique'], ['mage', 'sorts'], [null, null]]) {
    for (const a of fabrication) for (const b of fabrication) for (const sa of spes(a)) for (const niveau of [150, 240, 300]) {
      const r = pour({ classe, role, metiers: metiers({ [a]: 300, [b]: niveau }), specialites: { [a]: sa } });
      r.ordre.forEach((x, i) => {
        const suivante = r.ordre[i + 1];
        assert.strictEqual(x.plutotQue?.nom, suivante?.article);
        if (suivante) assert.ok(x.plutotQue.avantages.length && x.plutotQue.avantages.every((t) => t && !/undefined|NaN|null/.test(t)), `${classe} ${a} ${sa} ${b} ${niveau} : ${x.id}`);
      });
      n++;
    }
  }
  assert.ok(n > 1000);
});

test('données : rangs, métiers, rôles et objets cohérents', () => {
  const roles = ['tank', 'soins', 'physique', 'sorts'], classes = ['druid', 'hunter', 'mage', 'paladin', 'priest', 'rogue', 'shaman', 'warlock', 'warrior'];
  const vus = new Set(), texte = (x) => [x].flat().every((t) => typeof t === 'string' && t.length > 3 && !/  |undefined/.test(t));
  for (const f of FACTIONS) {
    assert.ok(texte(f.nom) && (f.raid || texte(f.article)) && texte(f.comment) && texte(f.vendeur) && Number.isInteger(f.depart), f.id);
    for (const g of f.gains) {
      const ou = `${f.id} ${g.nom}`;
      assert.ok(!vus.has(g.id), `${ou} : en double`);
      vus.add(g.id);
      assert.ok(Number.isInteger(g.id) && Object.hasOwn(RANGS, g.rang) && texte(g.nom) && texte(g.effet) && /^[a-z0-9_]+$/.test(g.icone), ou);
      assert.ok(['COMMON', 'UNCOMMON', 'RARE', 'EPIC'].includes(g.qualite), ou);
      assert.ok(g.metier ? Metiers.METIERS[g.metier] && g.niveau > 0 && g.niveau <= 300 : g.niveau === 0, ou);
      assert.ok((g.pour || 'tank').split(' ').every((x) => roles.includes(x)) && (g.classe || 'mage').split(' ').every((x) => classes.includes(x)), ou);
      assert.ok(!g.spe || Metiers.specialite(g.metier, g.spe), ou);
      assert.ok(!g.cout || f.monnaie, ou);
    }
    for (const [metier, c] of Object.entries(f.conseils)) {
      assert.ok((metier === '*' || Metiers.METIERS[metier]) && Object.hasOwn(RANGS, c.rang) && texte(c.texte), `${f.id} ${metier}`);
      // Un métier conseillé a une recette à prendre au rang visé ; un gain de métier a son conseil
      if (metier !== '*' && !f.raid) assert.ok(f.gains.some((g) => g.metier === metier && RANGS[g.rang][1] <= RANGS[c.rang][1]), `${f.id} ${metier}`);
      for (const spe of Object.keys(c.spe || {})) assert.ok(Metiers.specialite(metier, spe), `${f.id} ${metier} ${spe}`);
      for (const x of [c, ...Object.values(c.spe || {})]) for (const id of Object.keys(x.contre || {})) assert.ok(connue(id), `${f.id} ${metier} : contre ${id}`);
    }
    for (const g of f.gains) assert.ok(!g.metier || f.conseils[g.metier], `${f.id} : ${g.metier} sans conseil`);
  }
  for (const f of FERMEES) for (const [metier, x] of Object.entries(f.plusTard)) {
    assert.ok(Metiers.METIERS[metier] && (typeof x === 'string' || (x['*'] && Object.keys(x).every((s) => s === '*' || Metiers.specialite(metier, s)))), `${f.nom} ${metier}`);
  }
});
