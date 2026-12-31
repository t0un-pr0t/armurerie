// Lancer avec : npm test
// Équipement porté face aux paliers pré-BiS (« horsDonjon ») et BiS (« donjon ») (public/simulateur/js/equipement.js).
const test = require('node:test');
const assert = require('node:assert');
const { convertirCombattant } = require('../combattant.js');
const E = require('../public/simulateur/js/equipement.js');

const ohm = convertirCombattant({ key: 'eu/ohm-let', region: 'eu' }, require('./fixtures/ohm-let.json'));
const goliathe = convertirCombattant({ key: 'eu/goliathe-latasse', region: 'eu' }, require('./fixtures/goliathe-latasse.json'));

test('niveau d\'objet estimé par le budget de stats', () => {
  // Torse vert : Force 13, Endurance 13 → budget ≈ 20,6 → niveau d'objet ≈ 45
  const o = { type: 'CHEST', qualite: 'UNCOMMON', stats: { STRENGTH: 13, STAMINA: 13 } };
  assert.ok(Math.abs(E.budget(o.stats) - 20.6) < 0.1);
  assert.ok(Math.abs(E.niveauObjet(o, 44) - 45) <= 1);
  // Une arme sans stats est estimée par son DPS
  const arme = { type: 'TWOHWEAPON', qualite: 'RARE', stats: {}, arme: { dps: 33 } };
  assert.ok(E.niveauObjet(arme, 44) > 35);
});

test('« porté » renvoie le profil tel quel', () => {
  assert.strictEqual(E.profilPalier(goliathe, 'porte'), goliathe);
});

test('les paliers ne touchent pas au profil d\'origine et vont du porté au donjon', () => {
  for (const p of [goliathe, ohm]) {
    const avant = JSON.stringify(p);
    const h = E.profilPalier(p, 'horsDonjon'), d = E.profilPalier(p, 'donjon');
    assert.strictEqual(JSON.stringify(p), avant);
    assert.notStrictEqual(h.cle, p.cle);
    assert.ok(h.stats.pv > p.stats.pv && d.stats.pv > h.stats.pv, `${p.nom} PV`);
    assert.ok(d.stats.pa > h.stats.pa, `${p.nom} PA`);
    assert.ok(d.stats.armure > h.stats.armure, `${p.nom} armure`);
  }
});

test('analyse objet par objet', () => {
  const a = E.analyser(goliathe);
  assert.ok(a.lignes.length >= 13);
  assert.ok(a.horsDonjon > 0.3 && a.horsDonjon < 1.3);
  assert.ok(a.donjon < a.horsDonjon);
  // Bijoux et reliques ne sont pas comptés
  assert.ok(!a.lignes.some((l) => l.type === 'TRINKET' || l.type === 'RELIC'));
  // La canne à pêche d'Ohm Let est loin du palier
  const canne = E.analyser(ohm).lignes.find((l) => l.emplacement === 'weapon');
  assert.ok(canne.horsDonjon < 0.2 && canne.dpsHorsDonjon > canne.dps);
});

test('sans équipement lu, pas d\'analyse ni de palier', () => {
  const p = { ...goliathe, equipement: undefined };
  assert.strictEqual(E.analyser(p), null);
  assert.strictEqual(E.profilPalier(p, 'donjon'), null);
});

// ------------------------------------------------------------ listes BiS réelles (data/bis/<classe>.json, outils/bis.js)
const bis = (c) => require(`../public/simulateur/data/bis/${c}.json`);
// Emplacements où le BiS fait moins bien que le pré-BiS (anneaux, bijoux, et arme avec main gauche comparés par paire),
// sauf quand le BiS prend ailleurs une autre récompense de la quête de l'objet pré-BiS
const PAIRES = [['leftFinger', 'rightFinger'], ['leftTrinket', 'rightTrinket'], ['weapon', 'offHand']];
function moinsBien(c) {
  const groupes = [...PAIRES, ...c.lignes.map((l) => [l.emplacement]).filter(([e]) => !PAIRES.flat().includes(e))];
  const v = (palier, g) => g.reduce((s, e) => s + (c[palier][e] ? c[palier][e].valeur : 0), 0);
  return groupes.filter((g) => v('bis', g) < v('pre', g) - 1e-9 && !c.lignes.some((l) => g.includes(l.emplacement) && l.queteAilleurs)).map(String);
}
const { pourcentages, equipement } = require('../combattant.js');

test('listes BiS : toutes les classes, toutes les spés, toutes les tranches, chaque objet décrit', () => {
  for (const c of ['guerrier', 'paladin', 'chasseur', 'voleur', 'pretre', 'chaman', 'mage', 'demoniste', 'druide']) {
    const d = bis(c);
    assert.ok(Object.keys(d.specs).length >= 3, c);
    for (const [k, s] of Object.entries(d.specs)) {
      assert.deepStrictEqual(Object.keys(s.tranches).map(Number), E.TRANCHES, `${c}/${k}`);
      for (const lignes of Object.values(s.tranches)) for (const l of lignes) {
        assert.ok(l.a || l.h, `${c}/${k} : ligne vide`);
        if (l.a) assert.ok(d.objets[l.a.id], `${c}/${k} : objet ${l.a.id} sans fiche`);
        if (l.h) assert.ok(d.objets[l.h.id], `${c}/${k} : objet horde ${l.h.id} sans fiche`);
      }
    }
  }
});

test('choixBis : pré-BiS sans donjon ni haut rang, BiS au moins aussi bon, objets portables au niveau', () => {
  for (const [classe, spec, niveau, faction] of [['druide', 'farouche', 36, 'Alliance'], ['mage', 'givre', 29, 'Horde'], ['guerrier', 'protection', 60, 'Alliance']]) {
    const c = E.choixBis({ classe, spec, niveau, faction }, bis(classe));
    assert.strictEqual(c.tranche, E.TRANCHES.find((t) => t >= niveau));
    assert.strictEqual(c.horde, faction === 'Horde');
    for (const l of c.lignes) {
      if (l.pre) assert.ok(!l.pre.donjon && !l.pre.raid && !(l.pre.rang > 6), `${classe} ${l.emplacement} : pré-BiS de donjon`);
      for (const x of [l.pre, l.bis]) if (x) assert.ok((x.objet.niveauRequis ?? x.objet.ilvl - 4) <= niveau, `${x.objet.nom} trop haut`);
    }
    assert.deepStrictEqual(moinsBien(c), [], `${classe} : BiS moins bon que le pré-BiS`);
  }
  // Le tank garde son bouclier ; le mage ne porte pas de main gauche à côté d'un bâton
  const prot = E.choixBis({ classe: 'guerrier', spec: 'protection', niveau: 60 }, bis('guerrier'));
  assert.strictEqual(prot.lignes.find((l) => l.emplacement === 'offHand').bis.objet.sousType, 'Bouclier');
});

test('choixBis sans JcJ : ni rang d\'honneur, ni fournisseur ni réputation de champ de bataille, en pré-BiS comme en BiS', () => {
  // Reconnus comme JcJ
  const r = (faction) => ({ faction, rang: 'HONORED' });
  assert.ok(E.estJcj({ rang: 3 }));
  for (const f of ['Warsong Outriders', 'Silverwing Sentinels', 'League of Arathor', 'The Defilers', 'Stormpike Guard', 'Frostwolf Clan',
    'Theramore Expeditionary Force', 'Darkspear Raiders']) assert.ok(E.estJcj({ reputation: r(f) }), f);
  for (const src of ['PvP quartermaster, 9,350 Honor and 15 Arathi Basin marks', 'Quest: The Eye of Command, Alterac Valley Classic',
    'Vendor: Officer Areyn (Stormwind City)', "Vendor: Sergeant Ba'sha (Orgrimmar)"]) assert.ok(E.estJcj({ source: src }), src);
  // Pas JcJ : réputations de JcE, quêtes au nom trompeur, donjons
  assert.ok(!E.estJcj({ reputation: r('Timbermaw Hold') }));
  for (const src of ['Quest: Warsong Supplies (Ashenvale)', 'Quest: No Honor Among Thieves (Desolace)', 'Zul\'Farrak: Sergeant Bly'])
    assert.ok(!E.estJcj({ source: src }), src);

  // (au niveau 60, le butin de raid dépasse les pièces JcJ d'un soigneur : le druide y est pris en farouche)
  for (const [classe, spec, niveau] of [['guerrier', 'armes', 60], ['mage', 'givre', 39], ['druide', 'farouche', 60], ['druide', 'restauration', 49]]) {
    const avec = E.choixBis({ classe, spec, niveau, faction: 'Alliance' }, bis(classe));
    const sans = E.choixBis({ classe, spec, niveau, faction: 'Alliance', jcj: false }, bis(classe));
    const jcj = (c) => c.lignes.flatMap((l) => [l.pre, l.bis]).filter((x) => x && E.estJcj(x));
    assert.ok(jcj(avec).length > 0, `${classe} : des objets JcJ par défaut`);
    assert.deepStrictEqual(jcj(sans), [], `${classe} : objets JcJ sans JcJ`);
    assert.strictEqual(sans.lignes.filter((l) => l.bis).length, avec.lignes.filter((l) => l.bis).length, `${classe} : emplacements vides`);
    assert.deepStrictEqual(moinsBien(sans), []);
  }
});

test('butin des raids : les trois raids dans le catalogue, jetons T1 et chances de tomber', () => {
  for (const classe of Object.keys(E.NOMS_SPES)) {
    const d = bis(classe);
    const sources = d.catalogue.flatMap((c) => [c.s, c.a, c.h].filter(Boolean).map((s) => ({ id: c.id, ...s })));
    for (const lieu of ['Barrow Deeps', 'Hyjal Summit', "Onyxia's Lair"]) {
      const xs = sources.filter((s) => s.source.includes(lieu));
      assert.ok(xs.length >= 5, `${classe} : butin de ${lieu}`);
      for (const s of xs) assert.ok(s.raid && s.donjon && d.objets[s.id], `${classe} : ${s.source} (${s.id})`);
    }
    // Un casque T1 au moins s'échange contre un jeton d'Onyxia, avec les chances du jeton
    assert.ok(sources.some((s) => /^Onyxia's Lair: Onyxia, tier 1 token$/.test(s.source) && s.jeton && s.chance > 10 && d.objets[s.id].type === 'HEAD'), `${classe} : casque T1`);
    for (const s of Object.values(d.specs)) {
      assert.ok(s.raid[60].length > 100, `${classe} : liste raid`);
      for (const l of s.raid[60]) assert.ok(l.rang >= 1 && (l.a || l.h) && [l.a, l.h].every((e) => !e || d.objets[e.id]));
    }
  }
  // Un bonus qui ne vaut que sur une cible presque morte n'est pas un critique permanent ; bonus d'ensemble hors de l'objet
  assert.strictEqual(bis('pretre').objets[278501].pct, undefined);
  assert.strictEqual(bis('mage').objets[17064].stats.FIRE_RESISTANCE, undefined);
  assert.strictEqual(bis('druide').objets[15138].stats.FIRE_RESISTANCE, 16);
});

test('onglets de la page BiS : JcJ, raid, JcE global', () => {
  const jcj = (c) => c.lignes.flatMap((l) => [l.pre, l.bis]).filter((x) => x && E.estJcj(x));
  for (const [classe, spec] of [['druide', 'farouche'], ['guerrier', 'protection'], ['mage', 'feu'], ['pretre', 'sacre'], ['voleur', 'combat']]) {
    for (const faction of ['Alliance', 'Horde']) {
      const c = (objectif, niveau = 60) => E.choixBis({ classe, spec, niveau, faction, objectif }, bis(classe));
      const id = `${classe} ${spec} ${faction}`;
      assert.ok(jcj(c('jcj')).length > 0, `${id} : pièces JcJ dans l'onglet JcJ`);
      for (const o of ['raid', 'jce', 'onyxia']) assert.deepStrictEqual(jcj(c(o)), [], `${id} : pièces JcJ dans ${o}`);
      // Raid : rien des raids à gauche, donjons permis ; à droite, l'ordre de la liste raid de la spé
      const raid = c('raid');
      assert.ok(raid.lignes.every((l) => !l.pre || !l.pre.raid));
      assert.ok(raid.lignes.some((l) => l.pre && l.pre.donjon));
      assert.ok(raid.lignes.filter((l) => l.bis && l.bis.raid).length >= 8, `${id} : butin de raid`);
      for (const l of raid.lignes) if (l.pre && l.bis && l.pre.rangRaid) assert.ok(l.bis.rangRaid && l.bis.rangRaid <= l.pre.rangRaid || /Doigt|Bijou/.test(l.emplacementNom), `${id} ${l.emplacementNom}`);
      // JcE global : sans donjon à gauche, le même BiS que Raid au niveau 60
      const jce = c('jce');
      assert.ok(jce.lignes.every((l) => !l.pre || (!l.pre.donjon && !l.pre.raid)));
      assert.deepStrictEqual(jce.lignes.map((l) => l.bis && l.bis.objet.id), raid.lignes.map((l) => l.bis && l.bis.objet.id), id);
      // Avant 60, ni butin de raid ni rang de la liste raid
      assert.ok(c('jce', 45).lignes.every((l) => !l.bis || (!l.bis.raid && !l.bis.rangRaid)));
    }
  }
  // Sans objectif, rien ne change pour le reste de l'armurerie : pas de rang de liste raid
  assert.ok(E.choixBis({ classe: 'druide', spec: 'farouche', niveau: 60, faction: 'Alliance' }, bis('druide')).lignes.every((l) => !l.bis.rangRaid));
});

test('onglet Onyxia : butin utile à la spé, résistance au feu, bonus contre les draconiens', () => {
  const c = (classe, spec, plus = {}) => E.choixBis({ classe, spec, niveau: 60, faction: 'Alliance', objectif: 'onyxia', ...plus }, bis(classe));
  for (const [classe, spec] of [['druide', 'farouche'], ['guerrier', 'protection'], ['mage', 'feu'], ['pretre', 'sacre']]) {
    const x = c(classe, spec), max = c(classe, spec, { feu: 'max' });
    assert.ok(x.lignes.every((l) => !l.pre || !l.pre.raid), `${classe} : équipement d'avant les raids`);
    assert.ok(x.feu >= 40 && max.feu > x.feu, `${classe} : résistance ${x.feu}, puis ${max.feu}`);
    assert.strictEqual(new Set(x.butin.map((b) => b.objet.id)).size, x.butin.length);
    for (const b of x.butin) {
      assert.ok(b.raid && b.source.includes("Onyxia's Lair"));
      assert.ok((b.rangRaid && b.rangRaid <= 5) || b.jeton || b.gain > 0.02, `${classe} : ${b.objet.nom} n'apporte rien`);
    }
  }
  // Le mage Feu : les Black Court Bindings, premières de sa liste (« toucher » compté pour ses sorts)
  const mage = c('mage', 'feu').butin[0];
  assert.ok(mage.meilleur && mage.rangRaid === 1 && mage.gain > 0);
  // Contre les draconiens, contre les humanoïdes : chacun son adversaire
  const p = { classe: 'voleur', spec: 'combat', niveau: 60 };
  const v = (objectif, stats) => E.valeurObjet({ stats }, p, E.poidsObjectif({ ...p, objectif }));
  assert.ok(v('onyxia', { DRAGONKIN_ATTACK_POWER: 27 }) > 0 && v('raid', { DRAGONKIN_ATTACK_POWER: 27 }) === 0 && v('jcj', { DRAGONKIN_ATTACK_POWER: 27 }) === 0);
  assert.ok(v('jcj', { HUMANOID_ATTACK_POWER: 27 }) > 0 && v('raid', { HUMANOID_ATTACK_POWER: 27 }) === 0 && v('onyxia', { HUMANOID_ATTACK_POWER: 27 }) === 0);
  assert.strictEqual(E.valeurObjet({ stats: { HUMANOID_ATTACK_POWER: 27 } }, p), E.valeurObjet({ stats: { ATTACK_POWER: 27 } }, p));
  assert.ok(v('onyxia', { FIRE_RESISTANCE: 10 }) > 0 && v('raid', { FIRE_RESISTANCE: 10 }) === 0);
});

test('sourceHtml : le nom de la quête en lien Wowhead, sa page si son numéro est connu, une recherche sinon', () => {
  const lien = (url, nom) => `<a class="quete" href="${url}" target="_blank" rel="noopener" title="La quête sur Wowhead">${nom}</a>`;
  assert.strictEqual(E.sourceHtml('Quest: Sweet Amber (Westfall)', 53),
    `Quest: ${lien('https://www.wowhead.com/forever/fr/quest=53', 'Sweet Amber')} (Westfall)`);
  assert.strictEqual(E.sourceHtml("Quest: Arugal Must Die, Shadowfang Keep Classic", null),
    `Quest: ${lien('https://www.wowhead.com/forever/search?q=Arugal%20Must%20Die', 'Arugal Must Die')}, Shadowfang Keep`);
  assert.strictEqual(E.sourceHtml("Quest reward: The Wrath of Rath'mael, level 22", 7),
    `Quest reward: ${lien('https://www.wowhead.com/forever/fr/quest=7', 'The Wrath of Rath&#39;mael')}, level 22`);
  // Deux quêtes : le numéro (seule récompense d'une quête) ne dit pas laquelle, recherche pour chacune
  assert.match(E.sourceHtml('Quest: Bring the Light (Razorfen Downs) (Alliance) · Quest: Bring the End (Razorfen Downs) (Horde)', 9),
    /search\?q=Bring%20the%20Light.* · Quest: .*search\?q=Bring%20the%20End/);
  // Sans quête : le texte, échappé
  assert.strictEqual(E.sourceHtml('Tailoring, or the Auction House <b>'), 'Tailoring, or the Auction House &lt;b&gt;');
  // Les pré-BiS de quête du druide farouche 25 ont leur lien, et le numéro de quête suit dans les améliorations
  const c = E.choixBis({ classe: 'druide', spec: 'farouche', niveau: 25, faction: 'Alliance' }, bis('druide'));
  const quetes = c.lignes.map((l) => l.pre).filter((x) => x && /^Quest/.test(x.source));
  assert.ok(quetes.length > 0);
  for (const x of quetes) assert.match(E.sourceHtml(x.source, x.quete), /class="quete" href="https:\/\/www\.wowhead\.com\/forever\/(fr\/quest=\d+|search\?q=)/);
});

test('sourceFr : les mots des sites en français, sans toucher aux adresses des liens', () => {
  assert.strictEqual(E.sourceFr('Crafted: Leatherworking, or the Auction House'), 'Artisanat : Travail du cuir ou hôtel des ventes');
  assert.strictEqual(E.sourceFr('PvP rank 12 (Marshal)'), 'rang JcJ 12 (Marshal)');
  assert.strictEqual(E.sourceFr('Quest: <a href="https://x/?q=Quest: Engineering">Engineering</a>'), 'Quête : <a href="https://x/?q=Quest: Engineering">Ingénierie</a>');
});

test('profilObjets : le druide rééquipé change de stats, le profil d\'origine est intact', () => {
  const avant = JSON.stringify(ohm);
  const c = E.choixBis(ohm, bis('druide'));
  const a = E.analyserBis(ohm, c);
  assert.ok(a.reel && a.horsDonjon > 0 && a.horsDonjon < 1, 'le porté vaut moins que le pré-BiS');
  const pre = E.profilObjets(ohm, c, 'horsDonjon');
  const bi = E.profilObjets(ohm, c, 'donjon');
  assert.strictEqual(JSON.stringify(ohm), avant);
  assert.ok(pre.stats.pv > ohm.stats.pv && bi.stats.agilite > ohm.stats.agilite);
  assert.notStrictEqual(pre.cle, ohm.cle);
  // Un objet « +18 puissance d'attaque » compte pour un combattant physique
  assert.ok(E.valeurObjet({ stats: { ATTACK_POWER: 18 } }, ohm) > 5);
});

test('choixBis : l\'objet accessible exclut raids et réputations Révéré ou Exalté, garde les donjons de la tranche et de la faction', () => {
  // Un casque par source, du plus fort au plus faible
  const objets = {}, lignes = [];
  const casque = (id, force, source, donjon = false, raid = false) => {
    objets[id] = { id, nom: `Casque ${id}`, type: 'HEAD', niveauRequis: 10, stats: { STRENGTH: force } };
    lignes.push({ slot: 'head', a: { id, source, donjon, raid } });
  };
  casque(1, 50, 'Ragnaros, Molten Core', true, true);
  casque(2, 45, 'Timbermaw Hold Exalted, vendor in Felwood');
  casque(3, 40, 'League of Arathor Revered, vendor in Refuge Pointe, Arathi Highlands');
  casque(4, 35, 'Alterac Valley, Dungeon drop', true);
  casque(5, 30, "Zul'Farrak: Chief Ukorz Sandscalp", true);
  casque(6, 20, 'Drops in Deadmines Classic', true);
  casque(7, 17, 'Ravenholdt Honored, vendor in Alterac Mountains');
  casque(8, 15, 'Quest: The Kirin Tor, City of Dalaran', true);
  casque(9, 10, 'Quest: The Defias Brotherhood');
  const d = { specs: { armes: { tranches: Object.fromEntries(E.TRANCHES.map((t) => [t, t === 60 ? lignes : []])), montee: {} } }, objets };
  const choix = (niveau, faction) => E.choixBis({ classe: 'guerrier', spec: 'armes', niveau, faction }, d);
  const tete = (niveau, faction, palier = 'accessible') => choix(niveau, faction)[palier].head.objet.id;
  assert.strictEqual(tete(60, 'Alliance'), 5, 'niveau 60 : Zul\'Farrak, pas le raid, l\'Exalté, le Révéré ni la vallée d\'Alterac');
  assert.strictEqual(tete(35, 'Alliance'), 6, 'tranche 30-39 : Zul\'Farrak (butin dès 40) écarté, les Mortemines gardées');
  assert.strictEqual(tete(35, 'Horde'), 7, 'les Mortemines ne comptent que pour l\'Alliance ; Honoré reste permis');
  assert.strictEqual(choix(35, 'Horde').tranche, 39);
  // Le pré-BiS et le BiS ne changent pas : réputations Exalté comprises, le raid pour le BiS
  assert.strictEqual(tete(60, 'Alliance', 'pre'), 2);
  assert.strictEqual(tete(60, 'Alliance', 'bis'), 1);

  // Listes réelles : jamais de raid, de haut rang JcJ ni de réputation Révéré ou Exalté ; des donjons quand la tranche les permet
  for (const [classe, spec, niveau, faction] of [['druide', 'farouche', 36, 'Alliance'], ['mage', 'givre', 29, 'Horde'], ['guerrier', 'protection', 60, 'Alliance'], ['pretre', 'sacre', 48, 'Horde']]) {
    const c = E.choixBis({ classe, spec, niveau, faction }, bis(classe));
    const acc = Object.values(c.accessible).filter(Boolean);
    assert.ok(acc.length >= 12, `${classe} : ${acc.length} emplacements`);
    for (const x of acc) assert.ok(!x.raid && !(x.rang > 6) && !/\b(?:Revered|Exalted)\b/.test(x.source), `${classe} : ${x.objet.nom} (${x.source})`);
    if (niveau >= 29) assert.ok(acc.some((x) => x.donjon), `${classe} niveau ${niveau} : aucun objet de donjon`);
  }
});

test('choixBis : le catalogue complète les listes (faction, armes de la spé, mailles et plaques à 40)', () => {
  const objets = {
    1: { id: 1, nom: 'Casque des listes', type: 'HEAD', niveauRequis: 10, stats: { STRENGTH: 10 } },
    2: { id: 2, nom: 'Espadon des listes', type: 'TWOHWEAPON', niveauRequis: 10, stats: { STRENGTH: 10 } },
    10: { id: 10, nom: 'Casque de quête', type: 'HEAD', niveauRequis: 20, stats: { STRENGTH: 20 } },
    11: { id: 11, nom: 'Casque de l\'Alliance', type: 'HEAD', niveauRequis: 20, stats: { STRENGTH: 25 } },
    12: { id: 12, nom: 'Casque de Zul\'Farrak', type: 'HEAD', niveauRequis: 20, stats: { STRENGTH: 30 } },
    13: { id: 13, nom: 'Heaume de plaques', type: 'HEAD', sousType: 'Plaques', niveauRequis: 30, stats: { STRENGTH: 40 } },
    14: { id: 14, nom: 'Épée à une main', type: 'WEAPON', niveauRequis: 10, stats: { STRENGTH: 50 } },
  };
  const lignes = [{ slot: 'head', a: { id: 1, source: 'Quest: X' } }, { slot: 'weapon', a: { id: 2, source: 'Quest: Y' } }];
  const catalogue = [
    { id: 1, s: { source: 'Quest: X' } }, // déjà dans les listes : l'entrée des listes reste
    { id: 10, s: { source: 'Quest: The Kirin Tor (Alterac Mountains)' } },
    { id: 11, a: { source: 'Vendor: Quartermaster (Stormwind City)' } },
    { id: 12, s: { source: "Zul'Farrak: Chief Ukorz Sandscalp", donjon: true } },
    { id: 13, s: { source: 'Quest: Plates (Badlands)' } },
    { id: 14, s: { source: 'Quest: Sword (Duskwood)' } },
  ];
  const d = { specs: { armes: { tranches: Object.fromEntries(E.TRANCHES.map((t) => [t, lignes])), montee: {} } }, catalogue, objets };
  const choix = (niveau, faction = 'Alliance', classe = 'guerrier') => E.choixBis({ classe, spec: 'armes', niveau, faction }, d);
  const ids = (c, palier, emp) => (c[palier][emp] ? c[palier][emp].objet.id : null);
  // Niveau 15 : rien du catalogue n'est encore portable, la liste seule
  assert.deepStrictEqual(['pre', 'bis'].map((x) => ids(choix(15), x, 'head')), [1, 1]);
  // Niveau 39 : le casque de l'Alliance en pré-BiS, celui de Zul'Farrak en BiS ; pas encore de plaques
  const c39 = choix(39);
  assert.deepStrictEqual(['pre', 'accessible', 'bis'].map((x) => ids(c39, x, 'head')), [11, 11, 12]);
  assert.strictEqual(c39.pre.head.origine, 'catalogue');
  assert.strictEqual(c39.pre.head.source, 'Vendor: Quartermaster (Stormwind City)');
  assert.strictEqual(c39.lignes.find((l) => l.emplacement === 'head').pre.objet.nom, 'Casque de l\'Alliance');
  // Horde : pas de casque de l'Alliance
  assert.strictEqual(ids(choix(39, 'Horde'), 'pre', 'head'), 10);
  // Niveau 40 : les plaques, qui ne sont pas proposées avant même si le heaume est portable dès 30
  assert.deepStrictEqual(['pre', 'bis'].map((x) => ids(choix(40), x, 'head')), [13, 13]);
  // L'épée à une main du catalogue n'entre pas : la spé ne porte que des armes à deux mains dans ses listes
  assert.strictEqual(ids(choix(60), 'bis', 'weapon'), 2);
  assert.strictEqual(choix(60).bis.offHand, null);

  // Un bonus « dégâts et soins » (SPELL_POWER) compte pour les soins du soigneur, en plus des dégâts
  const resto = { classe: 'druide', spec: 'restauration', niveau: 46 };
  const v = (stats) => E.valeurObjet({ stats }, resto);
  assert.ok(v({ SPELL_POWER: 40 }) > v({ SPELL_HEALING_DONE: 40 }));
  assert.ok(v({ SPELL_POWER: 40 }) > 2 * v({ SPELL_DAMAGE_DONE: 40 }));
  const mage = { classe: 'mage', spec: 'givre', niveau: 46 };
  assert.ok(E.valeurObjet({ stats: { SPELL_POWER: 40 } }, mage) >= E.valeurObjet({ stats: { SPELL_DAMAGE_DONE: 40 } }, mage));

  // « Coup critique » sans précision : physique sur un bijou sans stat de lanceur (Blackhand's Breadth), des sorts sur
  // une pièce de lanceur (Robe de l'archimage) ; au niveau 60 le mage givre préfère Eye of the Beast
  const m60 = { ...mage, niveau: 60 }, guerrier = { classe: 'guerrier', spec: 'armes', niveau: 60 };
  const om = bis('mage').objets;
  assert.strictEqual(E.valeurObjet(om[13965], m60), 0);
  assert.ok(E.valeurObjet(om[13968], m60) > 0);
  assert.ok(E.valeurObjet(om[13965], guerrier) > 0);
  assert.ok(E.valeurObjet({ stats: { INTELLECT: 12 }, pct: { crit: 1 } }, m60) > E.valeurObjet({ stats: { INTELLECT: 12 } }, m60));
  assert.strictEqual(E.valeurObjet({ stats: { INTELLECT: 12 }, pct: { crit: 1 } }, guerrier), E.valeurObjet({ stats: { INTELLECT: 12 } }, guerrier));

  // Listes réelles : le druide restauration de niveau 46 n'a plus le gourdin de niveau 4 (5587) en pré-BiS, et la
  // baguette de Zul'Farrak (9527, quête « Tiara of the Deep ») est candidate
  const dr = E.choixBis({ classe: 'druide', spec: 'restauration', niveau: 46, faction: 'Alliance' }, bis('druide'));
  assert.ok(!Object.values(dr.pre).some((x) => x && x.objet.id === 5587));
  assert.ok(bis('druide').catalogue.some((c) => c.id === 9527 && /Tiara of the Deep/.test((c.s || c.a).source)));
  for (const x of Object.values(dr.pre).filter(Boolean)) assert.ok((x.objet.niveauRequis ?? 0) >= 20 || x.objet.type === 'TRINKET', `${x.objet.nom} (niveau ${x.objet.niveauRequis})`);
});

test('choixBis : une seule récompense par quête, aucune d\'une quête dont le personnage porte déjà une récompense', () => {
  const objets = {
    1: { id: 1, nom: 'Casque de quête', type: 'HEAD', niveauRequis: 10, stats: { STRENGTH: 20 } },
    2: { id: 2, nom: 'Gants de quête', type: 'HAND', niveauRequis: 10, stats: { STRENGTH: 30 } },
    3: { id: 3, nom: 'Casque simple', type: 'HEAD', niveauRequis: 10, stats: { STRENGTH: 1 } },
    4: { id: 4, nom: 'Gants simples', type: 'HAND', niveauRequis: 10, stats: { STRENGTH: 12 } },
    5: { id: 5, nom: 'Casque de donjon', type: 'HEAD', niveauRequis: 10, stats: { STRENGTH: 19 } },
    6: { id: 6, nom: 'Espadon', type: 'TWOHWEAPON', niveauRequis: 10, stats: { STRENGTH: 10 } },
    7: { id: 7, nom: 'Bottes de quête', type: 'FEET', niveauRequis: 10, stats: { STRENGTH: 10 } },
    8: { id: 8, nom: 'Ceinture de quête', type: 'WAIST', niveauRequis: 10, stats: { STRENGTH: 9 } },
  };
  const q = (quete, source = 'Quest: Q (Elwynn Forest)') => ({ source, quete });
  const catalogue = [
    { id: 1, s: q(100) }, { id: 2, s: q(100) },
    { id: 3, s: { source: 'Vendor: V (Stormwind City)' } }, { id: 4, s: { source: 'Vendor: V (Stormwind City)' } },
    { id: 5, s: { source: 'The Deadmines: Edwin VanCleef', donjon: true } },
    // Les bottes : une quête par faction ; la ceinture : la quête de l'Alliance seulement
    { id: 7, a: q(200, 'Quest: A (Westfall)'), h: q(300, 'Quest: H (The Barrens)') }, { id: 8, a: q(200, 'Quest: A (Westfall)') },
  ];
  const lignes = [{ slot: 'weapon', a: { id: 6, source: 'Quest: Y' } }];
  const d = { specs: { armes: { tranches: Object.fromEntries(E.TRANCHES.map((t) => [t, lignes])), montee: {} } }, catalogue, objets };
  const choix = (faction, equipement) => E.choixBis({ classe: 'guerrier', spec: 'armes', niveau: 30, faction, equipement }, d);
  const ids = (c, palier) => ['head', 'hand', 'foot', 'waist'].map((e) => (c[palier][e] ? c[palier][e].objet.id : null));
  // Sans donjon, casque de quête et gants simples (20 + 12) valent mieux que l'inverse (1 + 30) ; avec, le casque de
  // donjon laisse la quête aux gants (19 + 30). Les bottes l'emportent sur la ceinture de la même quête.
  const a = choix('Alliance');
  assert.deepStrictEqual(ids(a, 'pre'), [1, 4, 7, null]);
  assert.deepStrictEqual(ids(a, 'bis'), [5, 2, 7, null]);
  // Le casque du BiS fait moins bien que celui du pré-BiS : la ligne dit où est passée la quête
  const ligne = (c, emp) => c.lignes.find((l) => l.emplacement === emp);
  const { emplacement, emplacementNom, objet } = ligne(a, 'head').queteAilleurs;
  assert.deepStrictEqual([emplacement, emplacementNom, objet.id], ['hand', 'Mains', 2]);
  assert.strictEqual(ligne(a, 'hand').queteAilleurs, null);
  assert.deepStrictEqual(moinsBien(a), []);
  // Horde : les bottes viennent d'une autre quête, la ceinture n'existe pas
  assert.deepStrictEqual(ids(choix('Horde'), 'bis'), [5, 2, 7, null]);
  // Casque de quête déjà porté : la quête est faite, ses gants ne sont plus proposés
  const porte = choix('Alliance', [{ id: 1, emplacement: 'head', nom: 'Casque de quête' }]);
  assert.deepStrictEqual(ids(porte, 'pre'), [1, 4, 7, null]);
  assert.deepStrictEqual(ids(porte, 'bis'), [1, 4, 7, null]);

  // Listes réelles : jamais deux récompenses d'une même quête ; BiS au moins aussi bon que le pré-BiS
  for (const classe of ['guerrier', 'paladin', 'chasseur', 'voleur', 'pretre', 'chaman', 'mage', 'demoniste', 'druide']) {
    const dc = bis(classe);
    for (const spec of Object.keys(dc.specs)) for (const niveau of [18, 38, 56]) for (const faction of ['Alliance', 'Horde']) {
      const c = E.choixBis({ classe, spec, niveau, faction }, dc);
      const ou = `${classe}/${spec} ${faction} ${niveau}`;
      for (const palier of ['pre', 'accessible', 'bis']) {
        const quetes = Object.values(c[palier]).filter((x) => x && x.quete != null).map((x) => x.quete);
        assert.strictEqual(new Set(quetes).size, quetes.length, `${ou} ${palier} : deux récompenses d'une quête`);
      }
      assert.deepStrictEqual(moinsBien(c), [], `${ou} : BiS moins bon que le pré-BiS`);
    }
  }
});

test('réputations : Révéré et Exalté seulement si atteints, points restants, objet en attendant', () => {
  assert.deepStrictEqual(E.reputationDe('League of Arathor Revered, vendor in Refuge Pointe, Arathi Highlands'), { faction: 'League of Arathor', rang: 'REVERED' });
  assert.deepStrictEqual(E.reputationDe('Warsong Outriders Honored'), { faction: 'Warsong Outriders', rang: 'HONORED' });
  assert.strictEqual(E.reputationDe('Quest: The Defias Brotherhood'), null);
  assert.strictEqual(E.slugFaction('the-league-of-arathor'), E.slugFaction('League of Arathor'));
  assert.strictEqual(E.slugFaction('The Defilers'), 'defilers');

  // Où en est la réputation : reste du rang en cours, puis rangs intermédiaires entiers
  const ligue = (rang, valeur, max) => ({ id: 'the-league-of-arathor', nom: "La Ligue d'Arathor", groupe: "Forces de l'Alliance", standing: null, rang, valeur, max });
  const honoree = { faction: 'League of Arathor', rang: 'HONORED' };
  assert.strictEqual(E.etatReputation(null, honoree), null, 'réputations inconnues');
  assert.strictEqual(E.etatReputation([], null), null, 'pas de réputation requise');
  assert.deepStrictEqual(E.etatReputation([ligue('NEUTRAL', 2400, 3000)], honoree), { faction: "La Ligue d'Arathor", slug: 'league-of-arathor', requis: 'HONORED',
    requisNom: 'Honoré', actuel: 'NEUTRAL', actuelNom: 'Neutre', valeur: 2400, max: 3000, manque: 6600, atteinte: false, connue: true });
  assert.deepStrictEqual(E.etatReputation([], honoree), { faction: 'League of Arathor', slug: 'league-of-arathor', requis: 'HONORED', requisNom: 'Honoré',
    actuel: 'NEUTRAL', actuelNom: 'Neutre', valeur: 0, max: 3000, manque: 9000, atteinte: false, connue: false });
  assert.strictEqual(E.etatReputation([ligue('FRIENDLY', 5000, 6000)], { ...honoree, rang: 'REVERED' }).manque, 13000);
  for (const r of ['HONORED', 'REVERED', 'EXALTED']) {
    const e = E.etatReputation([ligue(r, 10, 12000)], honoree);
    assert.ok(e.atteinte && e.manque === 0, r);
  }
  // Points cumulés depuis Détesté 0, pour comparer deux lectures d'un rang à l'autre : Neutre 2 900 → Amical 100, +200
  assert.strictEqual(E.positionRep({ rang: 'NEUTRAL', valeur: 0 }), 42000);
  assert.strictEqual(E.positionRep({ rang: 'FRIENDLY', valeur: 100 }) - E.positionRep({ rang: 'NEUTRAL', valeur: 2900 }), 200);
  assert.strictEqual(E.positionRep({ rang: 'HATED', valeur: 0 }), 0);
  assert.strictEqual(E.positionRep({ rang: 'EXALTED', valeur: 999 }), 84999);
  assert.strictEqual(E.positionRep({ rang: 'ADORED', valeur: 5 }), null);
  assert.strictEqual(E.positionRep(null), null);

  // Choix : un casque par source
  const objets = {}, lignes = [];
  const casque = (id, force, source) => {
    objets[id] = { id, nom: `Casque ${id}`, type: 'HEAD', niveauRequis: 10, stats: { STRENGTH: force } };
    lignes.push({ slot: 'head', a: { id, source } });
  };
  casque(2, 45, 'Timbermaw Hold Exalted, vendor in Felwood');
  casque(3, 40, 'League of Arathor Revered, vendor in Refuge Pointe, Arathi Highlands');
  casque(7, 17, 'Ravenholdt Honored, vendor in Alterac Mountains');
  casque(9, 10, 'Quest: The Defias Brotherhood');
  const d = { specs: { armes: { tranches: Object.fromEntries(E.TRANCHES.map((t) => [t, t === 60 ? lignes : []])), montee: {} } }, objets };
  const perso = (reputations) => ({ classe: 'guerrier', spec: 'armes', niveau: 60, faction: 'Alliance', reputations,
    equipement: [{ emplacement: 'head', nom: 'Bandeau', type: 'HEAD', stats: {} }] });
  const tete = (palier, reputations) => E.choixBis(perso(reputations), d)[palier]?.head.objet.id;
  // Sans réputations (simulateur, fiche ancienne) : ni Révéré ni Exalté, Honoré gardé, pas de palier immédiat
  assert.strictEqual(tete('accessible'), 7);
  assert.strictEqual(E.choixBis(perso(), d).immediat, null);
  // La Ligue d'Arathor Révérée : son casque devient accessible, et achetable tout de suite ; Timbermaw, jamais
  // rencontrée, reste écartée
  const revere = [ligue('REVERED', 500, 21000)];
  assert.strictEqual(tete('accessible', revere), 3);
  assert.strictEqual(tete('immediat', revere), 3);
  // Honorée seulement : le casque de Ravenholdt (Honoré, faction pas rencontrée) reste proposé, la quête en attendant
  const honore = [ligue('HONORED', 100, 12000)];
  assert.strictEqual(tete('accessible', honore), 7);
  assert.strictEqual(tete('immediat', honore), 9);

  // aAmeliorer : réputation de l'objet proposé, et ce qui s'achète en attendant
  const ameliorer = (reputations) => { const p = perso(reputations); return E.aAmeliorer(p, E.choixBis(p, d)); };
  const [a] = ameliorer(honore);
  assert.strictEqual(a.emplacement, 'head');
  assert.deepStrictEqual([a.propose[0].id, a.propose[0].reputation.manque, a.propose[0].reputation.connue], [7, 9000, false]);
  assert.deepStrictEqual(a.enAttendant.map((x) => [x.id, x.reputation]), [[9, null]]);
  // Le plus simple à obtenir : la quête, sans réputation, et l'objectif, pré-BiS (le BiS de la tranche est Timbermaw)
  assert.deepStrictEqual([a.rapide.map((x) => x.id), a.objectif], [[9], 'pre-bis']);
  const ravenholdt = (rang, valeur, max) => ({ id: 'ravenholdt', nom: 'Ravenholdt', groupe: null, standing: null, rang, valeur, max });
  assert.strictEqual(ameliorer([...honore, ravenholdt('NEUTRAL', 2400, 3000)])[0].propose[0].reputation.manque, 6600);
  // Ravenholdt Honoré : achetable, rien en attendant
  const [b] = ameliorer([...honore, ravenholdt('HONORED', 0, 12000)]);
  assert.ok(b.propose[0].reputation.atteinte && !('enAttendant' in b));
  // Sans réputations : rien n'est dit
  const [c] = ameliorer();
  assert.ok(c.propose[0].reputation === null && !('enAttendant' in c));
});

test('aAmeliorer : objets à 80 % ou moins du meilleur objet accessible de leur emplacement, ni bijoux ni reliques', () => {
  const c = E.choixBis(ohm, bis('druide'));
  const am = E.aAmeliorer(ohm, c);
  const porte = new Map(ohm.equipement.map((o) => [o.emplacement, o]));
  assert.ok(am.length > 0, 'le druide a des objets à améliorer');
  for (const a of am) {
    assert.ok(a.ratio <= E.SEUIL_AMELIORATION, `${a.emplacement} : ${a.ratio}`);
    assert.strictEqual(a.objet, porte.get(a.emplacement).nom);
    assert.strictEqual(a.tranche, c.tranche);
    assert.ok(!E.GARDES.includes(porte.get(a.emplacement).type), `${a.emplacement} : bijou ou relique signalé`);
    assert.ok(a.propose.length && a.propose.every((x) => x.id && x.nom), `${a.emplacement} : rien de proposé`);
  }
  // Un emplacement simple propose son objet accessible
  for (const a of am.filter((x) => !/Finger|weapon|offHand/.test(x.emplacement))) assert.strictEqual(a.propose[0].id, c.accessible[a.emplacement].objet.id);
  // Seuil 0 : seulement ce qui ne vaut rien pour la spé (la canne à pêche) ; seuil 1 : au moins autant d'objets
  assert.deepStrictEqual(E.aAmeliorer(ohm, c, 0).map((a) => a.emplacement), ['weapon']);
  assert.ok(E.aAmeliorer(ohm, c, 1).length >= am.length);

  // Anneaux : celui qui est déjà proposé, à n'importe quel doigt, n'est pas signalé ; l'autre reçoit l'anneau restant
  const anneau = (x) => x.objet.id;
  const p = { ...ohm, equipement: [...ohm.equipement.filter((o) => !/Finger/.test(o.emplacement)),
    { ...c.accessible.leftFinger.objet, emplacement: 'rightFinger' }, { emplacement: 'leftFinger', nom: 'Anneau de cuivre', type: 'FINGER', stats: {} }] };
  assert.deepStrictEqual(E.aAmeliorer(p, c).filter((a) => /Finger/.test(a.emplacement)).map((a) => [a.emplacement, a.propose[0].id]),
    [['leftFinger', anneau(c.accessible.rightFinger)]]);

  // Un objet que l'armurerie décrit sans son effet « Équipé » vaut sa fiche des listes : il ne se propose pas lui-même
  const casque = c.accessible.head.objet;
  const q = { ...ohm, equipement: ohm.equipement.map((o) => (o.emplacement === 'head' ? { ...casque, emplacement: 'head', stats: {} } : o)) };
  assert.ok(E.aAmeliorer({ ...q, equipement: q.equipement.map((o) => (o.emplacement === 'head' ? { ...o, id: null } : o)) }, c)
    .some((a) => a.emplacement === 'head'), 'inconnu des listes, le casque sans stats est signalé');
  assert.ok(!E.aAmeliorer(q, E.choixBis(q, bis('druide'))).some((a) => a.emplacement === 'head'));

  // Armes : deux mains portée contre une main et bouclier du tank, comparées ensemble, signalées sur l'arme
  const tank = { classe: 'guerrier', spec: 'protection', niveau: 60, faction: 'Alliance',
    equipement: [{ emplacement: 'weapon', nom: 'Gourdin', type: 'TWOHWEAPON', stats: {}, arme: { min: 10, max: 20, vitesse: 3, dps: 5 } }] };
  const ct = E.choixBis(tank, bis('guerrier'));
  assert.deepStrictEqual(E.aAmeliorer(tank, ct).map((a) => [a.emplacement, a.propose.map((x) => x.id)]),
    [['weapon', [ct.accessible.weapon.objet.id, ct.accessible.offHand.objet.id]]]);
  // Une main et bouclier portés : la main gauche lue dans l'armurerie (« offhand ») est comparée à part
  const [bouclier] = equipement({ offhand: { name: 'Bouclier de bois', inventory_type: { type: 'SHIELD' }, item_subclass: { name: 'Bouclier' }, stats: [] } });
  assert.strictEqual(bouclier.emplacement, 'offHand');
  const tank2 = { ...tank, equipement: [{ emplacement: 'weapon', nom: 'Épée courte', type: 'WEAPON', stats: {}, arme: { min: 5, max: 10, vitesse: 2, dps: 3.8 } }, bouclier] };
  assert.deepStrictEqual(E.aAmeliorer(tank2, ct).map((a) => [a.emplacement, a.propose[0].id]),
    [['weapon', ct.accessible.weapon.objet.id], ['offHand', ct.accessible.offHand.objet.id]]);
  // Sans liste pour la classe ni objets lus : rien
  assert.deepStrictEqual(E.aAmeliorer(ohm, null), []);
  assert.deepStrictEqual(E.aAmeliorer({ classe: 'druide' }, c), []);
});

test('ameliorationsParSpec : une liste par spé avec ses propres poids, spé montrée d\'abord selon les talents et l\'équipement', () => {
  const d = bis('druide');
  const r = E.ameliorationsParSpec(ohm, d);
  // Une entrée par spé de la classe, dans l'ordre des arbres (pas de « farouche-tank » : même arbre que farouche), puis
  // l'Hybride JcJ, avec les points de ses trois arbres
  assert.deepStrictEqual(r.specs.map((s) => [s.id, s.nom, s.points, s.role]),
    [['equilibre', 'Équilibre', 4, 'sorts'], ['farouche', 'Feral', 19, 'physique'], ['restauration', 'Restauration', 3, 'soins'],
      ['hybride-jcj', 'Hybride JcJ', 26, 'soins']]);
  assert.strictEqual(r.defaut, 'farouche');
  for (const s of r.specs) {
    assert.ok(s.adequation > 0 && s.adequation <= 1.5, `${s.id} : ${s.adequation}`);
    const q = { ...ohm, spec: s.id };
    assert.deepStrictEqual(Object.keys(s.objets), E.aAmeliorer(q, E.choixBis(q, d)).map((a) => a.emplacement), s.id);
    assert.ok(Object.values(s.objets).every((a) => !('emplacement' in a) && a.ratio <= E.SEUIL_AMELIORATION && a.propose.length), s.id);
  }

  // Farouche : agilité et force ; restauration : intelligence et esprit. Les objets proposés suivent.
  const premieres = (spec) => { const w = E.poids({ classe: 'druide', spec });
    return ['force', 'agilite', 'endurance', 'intelligence', 'esprit'].sort((a, b) => (w[b] || 0) - (w[a] || 0)).slice(0, 2).sort(); };
  assert.deepStrictEqual(premieres('farouche'), ['agilite', 'force']);
  assert.deepStrictEqual(premieres('restauration'), ['esprit', 'intelligence']);
  const somme = (st, ks) => ks.reduce((t, k) => t + (st[k] || 0), 0);
  const PHYSIQUE = ['STRENGTH', 'AGILITY', 'ATTACK_POWER'], SOINS = ['INTELLECT', 'SPIRIT', 'SPELL_HEALING_DONE', 'SPELL_POWER', 'MANA_REGENERATION'];
  const proposes = (id) => Object.values(r.specs.find((s) => s.id === id).objets).flatMap((a) => a.propose)
    .map((x) => [x.nom, (d.objets[x.id] || {}).stats || {}]);
  for (const [nom, st] of proposes('farouche')) assert.ok(somme(st, PHYSIQUE) > 0 && somme(st, SOINS) === 0, `farouche : ${nom}`);
  for (const [nom, st] of proposes('restauration')) assert.ok(somme(st, SOINS) > 0 && somme(st, PHYSIQUE) === 0, `restauration : ${nom}`);

  // Double spécialisation : talents actifs en restauration, équipement farouche (Ohm Let au niveau 46) → farouche
  const points = (o) => ohm.specs.map((s) => ({ ...s, points: o[s.id] || 0 }));
  assert.strictEqual(E.ameliorationsParSpec({ ...ohm, specs: points({ farouche: 11, restauration: 26 }) }, d).defaut, 'farouche');
  // Équipement de restauration : restauration, même avec les talents farouche, et rien à y améliorer
  const cr = E.choixBis({ ...ohm, spec: 'restauration' }, d);
  const resto = { ...ohm, equipement: ohm.equipement.map((o) => (cr.accessible[o.emplacement]
    ? { ...cr.accessible[o.emplacement].objet, emplacement: o.emplacement } : o)) };
  const rr = E.ameliorationsParSpec(resto, d);
  assert.strictEqual(rr.defaut, 'restauration');
  assert.deepStrictEqual(rr.specs.find((s) => s.id === 'restauration').objets, {});
  // Sans talents lus : la spé à laquelle l'équipement convient le mieux
  assert.strictEqual(E.ameliorationsParSpec({ ...resto, specs: [] }, d).defaut, 'restauration');
  assert.strictEqual(E.ameliorationsParSpec({ ...ohm, specs: undefined }, d).defaut, 'farouche');

  // Une spé d'un autre rôle doit convenir à l'équipement de 0,15 de plus pour passer devant les talents :
  // Goliathe, équipé vindicte, reste en protection si ses talents y sont, mais pas en sacré
  const paladin = (id) => E.ameliorationsParSpec({ ...goliathe, specs: [{ id, points: 31 }] }, bis('paladin')).defaut;
  assert.deepStrictEqual(['vindicte', 'protection', 'sacre'].map(paladin), ['vindicte', 'protection', 'vindicte']);
  // Une spé du même rôle ne passe jamais devant : guerrier armes à une main, qui irait mieux en fureur. Les objets
  // sont mis en commun entre les spés de la classe ; armes et fureur ne se distinguent que par leurs types d'armes.
  const objets = { 1: { id: 1, nom: 'Espadon', type: 'TWOHWEAPON', niveauRequis: 10, stats: { STRENGTH: 40 } },
    2: { id: 2, nom: 'Épée', type: 'WEAPON', niveauRequis: 10, stats: { STRENGTH: 10 } } };
  const arme = (id) => ({ tranches: Object.fromEntries(E.TRANCHES.map((t) => [t, t === 60 ? [{ slot: 'weapon', a: { id, source: 'Quest: X' } }] : []])), montee: {} });
  const guerrier = (specs) => E.ameliorationsParSpec({ classe: 'guerrier', spec: 'armes', niveau: 60, faction: 'Alliance', specs,
    equipement: [{ emplacement: 'weapon', nom: 'Épée courte', type: 'WEAPON', stats: { STRENGTH: 10 } }] }, { specs: { armes: arme(1), fureur: arme(2) }, objets });
  const g = guerrier([{ id: 'armes', points: 31 }]);
  assert.deepStrictEqual(g.specs.map((s) => [s.id, s.role, Math.round(s.adequation * 100)]), [['armes', 'physique', 25], ['fureur', 'physique', 100]]);
  assert.strictEqual(g.defaut, 'armes');
  assert.strictEqual(guerrier([]).defaut, 'fureur', 'sans talents : la spé à laquelle l\'équipement convient le mieux');

  // Rôles, noms de toutes les spés des listes ; sans liste ni objets lus : rien
  assert.deepStrictEqual([['guerrier', 'protection'], ['paladin', 'sacre'], ['paladin', 'vindicte'], ['pretre', 'discipline'], ['pretre', 'ombre'],
    ['chaman', 'amelioration'], ['chaman', 'elementaire'], ['mage', 'givre'], ['druide', 'farouche-tank']].map(([classe, spec]) => E.role({ classe, spec })),
  ['tank', 'soins', 'physique', 'soins', 'sorts', 'physique', 'sorts', 'sorts', 'tank']);
  for (const [classe, noms] of Object.entries(E.NOMS_SPES)) {
    assert.deepStrictEqual(Object.keys(bis(classe).specs).filter((id) => id !== 'farouche-tank').sort(), Object.keys(noms).sort(), classe);
  }
  assert.strictEqual(E.ameliorationsParSpec(ohm, null), null);
  assert.strictEqual(E.ameliorationsParSpec({ ...ohm, equipement: undefined }, d), null);
  assert.strictEqual(E.adequation(ohm, null), null);
});

// Talents d'Ohm Let au niveau 47 (1/11/26) : farouche au complet pour l'Hybride JcJ, Focalisation de la nature hors du build
const talentsOhm = [['Genèse', 1], ['Fureur', 5], ['Célérité farouche', 2], ['Impact brutal', 2], ['Peau épaisse', 1],
  ['Charge farouche', 1], ['Focalisation de la nature', 5], ['Cœur de fauve', 4], ['Naturaliste', 5], ['Renvoi', 3],
  ['Changeforme naturel', 3], ['Floraison', 1], ['Récupération améliorée', 3], ['Prompte guérison', 1],
  ['Rapidité de la nature', 1]].map(([nom, rang]) => ({ nom, rang }));

test('spé Hybride JcJ du druide : montrée d\'abord à 10 points dans chaque arbre, listes de la restauration, poids propres', () => {
  const d = bis('druide');
  const points = (o) => ohm.specs.map((s) => ({ ...s, points: o[s.id] || 0 }));
  const defaut = (o) => E.ameliorationsParSpec({ ...ohm, specs: points(o) }, d).defaut;
  // Montrée d'abord quand chacun des trois arbres a au moins 10 points, même en équipement farouche ; jamais sinon
  assert.strictEqual(defaut({ equilibre: 18, farouche: 11, restauration: 22 }), 'hybride-jcj');
  assert.strictEqual(defaut({ equilibre: 10, farouche: 10, restauration: 10 }), 'hybride-jcj');
  assert.strictEqual(defaut({ equilibre: 9, farouche: 11, restauration: 22 }), 'farouche');
  assert.strictEqual(defaut({}), 'farouche');
  // Soigneur plus endurant que le restauration, un peu plus de dégâts des sorts, moins d'esprit : d'autres objets
  const hyb = E.poids({ classe: 'druide', spec: 'hybride-jcj' }), resto = E.poids({ classe: 'druide', spec: 'restauration' });
  assert.strictEqual(E.role({ classe: 'druide', spec: 'hybride-jcj' }), 'soins');
  assert.ok(hyb.soins > 0 && hyb.endurance > resto.endurance && hyb.ps > resto.ps && hyb.esprit < resto.esprit);
  const r = E.ameliorationsParSpec(ohm, d);
  const objets = (id) => r.specs.find((s) => s.id === id).objets;
  assert.notDeepStrictEqual(objets('hybride-jcj'), objets('restauration'));
  // Les listes de la restauration : sans elles, pas d'Hybride JcJ
  assert.deepStrictEqual(E.ameliorationsParSpec(ohm, { ...d, specs: { farouche: d.specs.farouche } }).specs.map((s) => s.id), ['farouche']);
  // Les autres classes n'en ont pas
  assert.deepStrictEqual(E.ameliorationsParSpec(goliathe, bis('paladin')).specs.map((s) => s.id), ['sacre', 'protection', 'vindicte']);
});

test('suiviBuild : les talents de la fiche face à ceux de l\'Hybride JcJ, arbre par arbre', () => {
  const s = E.suiviBuild({ classe: 'druide', talents: talentsOhm }, 'hybride-jcj');
  assert.deepStrictEqual([s.nom, s.faits, s.vise], ['Hybride JcJ', 33, 51]);
  assert.deepStrictEqual(s.arbres.map((a) => [a.id, a.nom, a.faits, a.vise]),
    [['equilibre', 'Équilibre', 1, 18], ['farouche', 'Feral', 11, 11], ['restauration', 'Restauration', 21, 22]]);
  // Les talents pas encore au rang visé, dans l'ordre de l'arbre ; Feu stellaire amélioré : deux points au choix
  assert.strictEqual(s.arbres[0].manque.length, 8);
  assert.deepStrictEqual(s.arbres[0].manque[0], { nom: 'Genèse', rang: 1, vise: 5 });
  assert.deepStrictEqual(s.arbres[0].manque.at(-1), { nom: 'Feu stellaire amélioré', rang: 0, vise: 2, libre: true });
  assert.deepStrictEqual(s.arbres[1].manque, []);
  assert.deepStrictEqual(s.arbres[2].manque, [{ nom: 'Cœur de fauve', rang: 4, vise: 5 }]);
  assert.deepStrictEqual(s.aRetirer, [{ nom: 'Focalisation de la nature', rang: 5, points: 5 }]);
  // Noms comparés sans casse, accents, « œ » ni apostrophe typographique ; un rang au-delà du build compte jusqu'au
  // rang visé, le reste est à retirer
  const t = E.suiviBuild({ classe: 'druide', talents: [{ nom: 'ESSAIM D’INSECTES', rang: 1 }, { nom: 'Coeur de fauve', rang: 5 },
    { nom: 'Peau épaisse', rang: 3 }] }, 'hybride-jcj');
  assert.deepStrictEqual([t.faits, t.aRetirer], [7, [{ nom: 'Peau épaisse', rang: 3, points: 2 }]]);
  // Sans talents lus, pour une spé d'un seul arbre ou une autre classe : rien
  assert.strictEqual(E.suiviBuild({ classe: 'druide' }, 'hybride-jcj'), null);
  assert.strictEqual(E.suiviBuild({ classe: 'druide', talents: talentsOhm }, 'restauration'), null);
  assert.strictEqual(E.suiviBuild({ classe: 'mage', talents: talentsOhm }, 'hybride-jcj'), null);
});

test('jcjParSpec : les conseils de chaque spé, le build pour l\'Hybride JcJ seulement', () => {
  const d = bis('druide');
  const p = { ...ohm, talents: talentsOhm, reputations: [] };
  const j = E.jcjParSpec(p, d);
  assert.deepStrictEqual(j.map((x) => [x.id, x.nom, !!x.build]), [['equilibre', 'Équilibre', false],
    ['farouche', 'Feral', false], ['restauration', 'Restauration', false], ['hybride-jcj', 'Hybride JcJ', true]]);
  for (const x of j) assert.deepStrictEqual(x.conseils, E.jcjParChamp({ ...p, spec: x.id }, d), x.id);
  assert.deepStrictEqual(j[3].build, E.suiviBuild(p, 'hybride-jcj'));
  assert.deepStrictEqual(E.jcjParSpec({ ...goliathe, reputations: [] }, bis('paladin')).map((x) => [x.id, !!x.build]),
    [['sacre', false], ['protection', false], ['vindicte', false]]);
  assert.strictEqual(E.jcjParSpec(p, null), null);
});

test('pourcentages : seules les phrases « augmente vos chances » générales comptent', () => {
  assert.deepStrictEqual(pourcentages(['Équipé : augmente vos chances d\'infliger un coup critique de 1 %.']), { crit: 1 });
  assert.strictEqual(pourcentages(['Équipé : réduit les chances de toucher des effets de silence de 4 %.']), undefined);
  assert.deepStrictEqual(pourcentages(['Équipé : Améliore de 1 % vos chances d’infliger un coup critique avec vos sorts.',
    'Équipé : Augmente de 2 % vos chances d’infliger un coup critique avec vos attaques en mêlée et à distance.']), { critSort: 1, crit: 2 });
  // Un seul sort : pas compté
  assert.strictEqual(pourcentages(['Équipé : Augmente les chances de coup critique de votre sort Éclair de 2 %.',
    'Équipé : Augmente les chances de coup critique d’Éclair lumineux de 2 %.',
    'Équipé : Augmente les chances de coup critique de vos prochains sorts Vague de soins et Vague de soins inférieurs de 2 %.']), undefined);
});

const pres = (a, b) => Math.abs(a - b) < 1e-9;

test('poidsJcj : l\'endurance d\'abord, l\'armure deux fois et demie plus, les poids de la spé inchangés', () => {
  const p = { classe: 'druide', spec: 'restauration', niveau: 60 };
  const w = E.poidsJcj(p), base = E.poids(p);
  assert.strictEqual(w.endurance, 1);
  assert.ok(pres(w.intelligence, 0.75 * base.intelligence));
  assert.ok(pres(w.esprit, 0.375 * base.esprit), 'esprit : les trois quarts, puis la moitié');
  assert.strictEqual(base.armure, undefined, 'poids() garde son armure à 0,01');
  // 10 d'endurance et 100 d'armure : 10 + 100 × 0,025 en champ de bataille, 10 × 0,4 + 100 × 0,01 ailleurs
  const o = { type: 'CHEST', stats: { STAMINA: 10 }, armure: 100 };
  assert.ok(pres(E.valeurObjet(o, p, w), 12.5));
  assert.ok(pres(E.valeurObjet(o, p), 5));
  assert.strictEqual(E.poidsJcj({ classe: 'guerrier', spec: 'protection' }).armure, 0.05, 'tank : l\'armure compte autant qu\'ailleurs');
});

test('jcjParChamp : le fournisseur de chaque champ de bataille, du côté du personnage, à son niveau', () => {
  const objets = {}, lignes = [];
  // Un objet vendu à un emplacement des listes ; `horde` : l'objet qui le remplace côté Horde
  const vendu = (slot, id, nom, type, niveauRequis, stats, source, horde) => {
    objets[id] = { id, nom, type, niveauRequis, stats };
    const l = { slot, a: { id, source } };
    if (horde) { objets[horde.id] = { ...objets[id], id: horde.id, nom: horde.nom }; l.h = { id: horde.id, source: horde.source }; }
    lignes.push(l);
  };
  const ligue = 'League of Arathor', ailes = 'Silverwing Sentinels', theramore = 'Theramore Expeditionary Force';
  vendu('head', 1, 'Heaume de la Ligue', 'HEAD', 45, { STAMINA: 20, STRENGTH: 10 }, `${ligue} Revered, vendor in Refuge Pointe, Arathi Highlands`,
    { id: 2, nom: 'Heaume des Profanateurs', source: 'Defilers Revered, vendor in Hammerfall, Arathi Highlands' });
  vendu('foot', 3, 'Bottes de la Ligue', 'FEET', 55, { STAMINA: 30 }, `${ligue} Honored, vendor in Refuge Pointe, Arathi Highlands`);
  vendu('trinket', 4, 'Insigne de la Ligue', 'TRINKET', 30, { STAMINA: 50 }, `${ligue} Exalted, vendor in Refuge Pointe, Arathi Highlands`);
  vendu('ranged', 5, 'Idole de la Ligue', 'RELIC', 30, { STAMINA: 40 }, `${ligue} Honored, vendor in Refuge Pointe, Arathi Highlands`);
  // Le même anneau pour deux tranches
  vendu('finger', 10, "Anneau d'éclaireur", 'FINGER', 30, { STAMINA: 6 }, `${ailes} Honored, vendor in Ashenvale`);
  vendu('finger', 11, "Anneau d'éclaireur", 'FINGER', 45, { STAMINA: 12 }, `${ailes} Honored, vendor in Ashenvale`);
  vendu('finger', 12, 'Bague de sentinelle', 'FINGER', 40, { STAMINA: 7 }, `${ailes} Honored, vendor in Ashenvale`);
  vendu('back', 13, 'Cape des Sentinelles', 'CLOAK', 40, { STAMINA: 25, STRENGTH: 5 }, `${ailes} Friendly, vendor in Ashenvale`);
  vendu('weapon', 14, 'Grande hache des Sentinelles', 'TWOHWEAPON', 45, { STRENGTH: 20, STAMINA: 10 }, `${ailes} Revered, vendor in Ashenvale`);
  vendu('offHand', 15, 'Lame des Sentinelles', 'WEAPON', 40, { STRENGTH: 6 }, `${ailes} Friendly, vendor in Ashenvale`);
  vendu('back', 20, 'Cape de Theramore', 'CLOAK', 40, { STAMINA: 20 }, `${theramore} Honored, vendor in Dustwallow Marsh`);
  vendu('wrist', 21, 'Brassards de Theramore', 'WRIST', 40, { STAMINA: 10 }, `${theramore} Honored, vendor in Dustwallow Marsh`);
  const d = { specs: { armes: { tranches: Object.fromEntries(E.TRANCHES.map((t) => [t, t === 60 ? lignes : []])), montee: {} } }, objets };
  const porte = [
    { emplacement: 'head', nom: 'Heaume usé', type: 'HEAD', stats: { STAMINA: 5 } },
    { emplacement: 'foot', nom: 'Bottes usées', type: 'FEET', stats: { STAMINA: 10 } },
    { emplacement: 'back', nom: 'Cape correcte', type: 'CLOAK', stats: { STAMINA: 19 } },
    { emplacement: 'leftFinger', id: 10, nom: "Anneau d'éclaireur", type: 'FINGER', stats: { STAMINA: 6 } },
    { emplacement: 'rightFinger', nom: 'Anneau usé', type: 'FINGER', stats: { STAMINA: 2 } },
    { emplacement: 'leftTrinket', nom: 'Patte de lapin', type: 'TRINKET', stats: { STAMINA: 1 } },
    { emplacement: 'weapon', nom: 'Épée courte', type: 'WEAPON', stats: { STRENGTH: 3 } },
    { emplacement: 'offHand', nom: 'Dague', type: 'WEAPON', stats: { STRENGTH: 2 } },
  ];
  const sans = (...emps) => porte.filter((o) => !emps.includes(o.emplacement));
  const perso = (x) => ({ classe: 'guerrier', spec: 'armes', niveau: 50, faction: 'Alliance', equipement: porte, ...x });
  // Par carte, « emplacement:id » du plus grand gain au plus petit
  const vus = (x) => Object.fromEntries(Object.entries(E.jcjParChamp(perso(x), d)).map(([k, l]) => [k, l.map((c) => `${c.emplacement}:${c.objet.id}`)]));

  // Niveau 50, Alliance. Arathi : le casque, ni les bottes du niveau 55 ni le bijou ni la relique. Goulet : quatre objets valent 10 %
  // de plus que ce qu'ils remplacent, trois sont gardés. La hache à deux mains remplace l'épée et la dague, et la lame
  // de main gauche ne va pas avec elle ; l'anneau de la tranche 40-49 remplace son homonyme de la tranche 30-39 et la
  // bague, l'anneau le plus faible (plus petit gain : quatrième, écartée). Sombrelances : la cape ne vaut que 5 % de
  // plus que celle portée ; les brassards vont aux poignets vides.
  assert.deepStrictEqual(vus(), { arathi: ['head:1'], goulet: ['weapon:14', 'back:13', 'leftFinger:11'], sombrelance: ['wrist:21'] });
  const r = E.jcjParChamp(perso(), d);
  const [casque] = r.arathi, [hache] = r.goulet, [brassards] = r.sombrelance;
  // 20 d'endurance et 10 de force × 0,75 (27,5) contre 5 d'endurance
  assert.deepStrictEqual([casque.emplacementNom, casque.objet.nom, casque.objet.niveauRequis, casque.remplace, casque.requis, casque.reputation],
    ['Tête', 'Heaume de la Ligue', 45, ['Heaume usé'], { rang: 'REVERED', nom: 'Révéré' }, null]);
  assert.ok(pres(casque.gain, 22.5) && pres(casque.ratio, 5 / 27.5));
  assert.deepStrictEqual(hache.remplace, ['Épée courte', 'Dague']);
  assert.ok(pres(hache.gain, 25 - 3.75) && pres(hache.ratio, 3.75 / 25));
  assert.deepStrictEqual([brassards.remplace, brassards.ratio, brassards.gain], [[], 0, 10]);

  // Niveau 60 : les bottes aussi. Niveau 44 : ni casque ni hache ; l'anneau d'éclaireur de son niveau est celui qu'il
  // porte, la bague prend l'anneau le plus faible et la lame va en main gauche, à côté de l'épée à une main.
  assert.deepStrictEqual(vus({ niveau: 60 }).arathi, ['head:1', 'foot:3']);
  assert.deepStrictEqual(vus({ niveau: 44 }), { arathi: [], goulet: ['back:13', 'rightFinger:12', 'offHand:15'], sombrelance: ['wrist:21'] });
  // Un doigt libre : la bague y va, sans rien remplacer
  const libre = E.jcjParChamp(perso({ equipement: sans('rightFinger') }), d).goulet.find((c) => c.emplacement === 'rightFinger');
  assert.deepStrictEqual([libre.objet.id, libre.remplace, libre.ratio], [12, [], 0]);
  // Une arme à deux mains portée qui vaut 96 % de la hache : pas la hache, et au niveau 44, pas la lame de main gauche
  // qui n'irait pas avec elle
  const epee = { emplacement: 'weapon', nom: 'Grande épée', type: 'TWOHWEAPON', stats: { STRENGTH: 32 } };
  assert.deepStrictEqual(vus({ equipement: [...sans('weapon', 'offHand'), epee] }).goulet, ['back:13', 'leftFinger:11', 'rightFinger:12']);
  assert.deepStrictEqual(vus({ niveau: 44, equipement: [...sans('weapon', 'offHand'), epee] }).goulet, ['back:13', 'rightFinger:12']);
  // Anneaux et cape du Goulet déjà portés : rien de ce qu'il porte, la hache seule, sans la lame de main gauche
  const deja = (emplacement, id) => ({ ...objets[id], emplacement });
  assert.deepStrictEqual(vus({ equipement: [...sans('leftFinger', 'rightFinger', 'back'), deja('leftFinger', 11), deja('rightFinger', 12), deja('back', 13)] }).goulet,
    ['weapon:14']);
  // Horde : le casque des Profanateurs, rien des Sentinelles d'Aile-argent ni de Theramore
  assert.deepStrictEqual(vus({ faction: 'Horde' }), { arathi: ['head:2'], goulet: [], sombrelance: [] });

  // Réputations lues : où en est le personnage pour chaque objet
  const rep = (id, nom, rang, valeur, max) => ({ id, nom, groupe: null, standing: null, rang, valeur, max });
  const a = E.jcjParChamp(perso({ reputations: [rep('the-league-of-arathor', "La Ligue d'Arathor", 'NEUTRAL', 2400, 3000)] }), d);
  assert.deepStrictEqual([a.arathi[0].reputation.faction, a.arathi[0].reputation.manque, a.arathi[0].reputation.connue], ["La Ligue d'Arathor", 18600, true]);
  assert.deepStrictEqual([a.goulet[1].reputation.manque, a.goulet[1].reputation.connue], [3000, false], 'Aile-argent pas encore rencontrée');
  const h = E.jcjParChamp(perso({ faction: 'Horde', reputations: [rep('the-defilers', 'Les Profanateurs', 'REVERED', 10, 21000)] }), d);
  assert.ok(h.arathi[0].reputation.atteinte && h.arathi[0].reputation.manque === 0);

  // Sans équipement lu ou sans listes : rien
  assert.strictEqual(E.jcjParChamp({ classe: 'guerrier', spec: 'armes', niveau: 50 }, d), null);
  assert.strictEqual(E.jcjParChamp(perso(), null), null);
});

test('jcjParChamp : la fiche d\'Ohm Let, cuir en farouche et tissu en équilibre', () => {
  const d = bis('druide');
  const conseils = (spec) => E.jcjParChamp({ ...ohm, spec, reputations: [] }, d);
  const farouche = conseils('farouche'), equilibre = conseils('equilibre');
  for (const [spec, r] of [['farouche', farouche], ['equilibre', equilibre]]) {
    assert.deepStrictEqual(Object.keys(r), ['arathi', 'goulet', 'sombrelance']);
    for (const [champ, l] of Object.entries(r)) {
      assert.ok(l.length >= 1 && l.length <= 3, `${spec} ${champ} : ${l.length} conseils`);
      assert.deepStrictEqual(l.map((c) => c.gain), l.map((c) => c.gain).sort((a, b) => b - a), `${spec} ${champ} : du plus grand gain au plus petit`);
      for (const c of l) {
        const ou = `${spec} ${champ} ${c.objet.nom}`;
        assert.ok(c.gain > 0 && c.ratio <= 0.9, ou);
        assert.ok((c.objet.niveauRequis ?? 0) <= ohm.niveau, `${ou} : niveau ${c.objet.niveauRequis}`);
        assert.ok(!E.GARDES.includes(d.objets[c.objet.id].type), `${ou} : bijou ou relique`);
        assert.ok(['FRIENDLY', 'HONORED', 'REVERED', 'EXALTED'].includes(c.requis.rang), ou);
        assert.ok(c.reputation && c.reputation.connue === false && !c.reputation.atteinte, `${ou} : faction pas encore rencontrée`);
      }
    }
  }
  // Bassin d'Arathi : la ceinture en cuir pour le farouche (armure, agilité, PA), en tissu pour l'équilibre
  const taille = (r) => r.arathi.find((c) => c.emplacement === 'waist')?.objet.nom;
  assert.strictEqual(taille(farouche), 'Ceinturon des Hautes-terres en cuir');
  assert.strictEqual(taille(equilibre), 'Ceinturon des Hautes-terres en tissu');
  // Goulet : le bâton de gardien du savoir (Révéré) à la place de la canne à pêche, le plus grand gain
  const [baton] = farouche.goulet;
  assert.deepStrictEqual([baton.emplacement, baton.objet.nom, baton.requis.rang, baton.remplace, baton.reputation.manque],
    ['weapon', 'Bâton de gardien du savoir', 'REVERED', ['Canne à pêche de la famille Blump'], 21000]);
});

test('bonus d\'ensemble : dans la valeur de chaque pièce qui le tient, une fois dans les totaux, pièces proposées, bonus perdus', () => {
  // L'Etreinte de la vipère d'Ohm Let (fiche figée), portée par un druide équilibre de niveau 40
  const vipere = ohm.equipement.find((o) => o.emplacement === 'foot').ensemble;
  const aPieces = (portes) => ({ ...vipere, portes, effets: vipere.effets.map((x) => ({ ...x, actif: x.n <= portes })) });
  const bottes = (portes) => ({ emplacement: 'foot', id: 10411, nom: 'Bottes du Croc', type: 'FEET', stats: { INTELLECT: 5 }, ensemble: aPieces(portes) });
  const choix = { tranche: 40, accessible: {
    hand: { objet: { id: 10413, nom: 'Gants du Croc', type: 'HAND', stats: { INTELLECT: 12 } }, valeur: 12, source: 'Cavernes des Lamentations' },
    foot: { objet: { id: 2, nom: 'Bottes neuves', type: 'FEET', stats: { INTELLECT: 12 } }, valeur: 12, source: 'Quête' },
  } };
  const p1 = { classe: 'druide', spec: 'equilibre', niveau: 40, faction: 'Alliance',
    equipement: [bottes(1), { emplacement: 'hand', id: 1, nom: 'Gants usés', type: 'HAND', stats: { INTELLECT: 2 } }] };
  const w = E.poids(p1);
  // À 1/5, rien ne s'éteint ; à 2/5, le bonus à 2 pièces (+10 en Intelligence) compte dans la valeur de chaque pièce
  assert.strictEqual(E.valeurEnsemble(bottes(1), p1, w), 0);
  assert.strictEqual(E.valeurEnsemble(bottes(2), p1, w), E.valeurObjet({ stats: { INTELLECT: 10 } }, p1, w));
  assert.strictEqual(E.valeurEnsemble(bottes(3), p1, w), E.valeurObjet({ stats: { ATTACK_POWER: 10 } }, p1, w), 'à 3/5 : le bonus à 3 pièces');

  // Les gants proposés sont une pièce de la vipère : 2/5, et le bonus qu'ils ajoutent (pas compté dans leur valeur)
  const am = E.aAmeliorer(p1, choix);
  assert.deepStrictEqual(am.map((a) => [a.emplacement, !!a.ensemble]), [['hand', false], ['foot', false]]);
  assert.deepStrictEqual(am[0].propose[0].pieceEnsemble, { nom: 'Etreinte de la vipère', de: 1, a: 2, total: 5, gagne: ['+10 en Intelligence'] });
  assert.ok(!('pieceEnsemble' in am[1].propose[0]));

  // Deux pièces portées : les bottes (5 + 10 d'intelligence) passent le seuil ; forcées (seuil 2), elles disent ce
  // qu'elles éteignent
  const int = (n) => E.valeurObjet({ stats: { INTELLECT: n } }, p1, w);
  const p2 = { ...p1, equipement: [bottes(2), { emplacement: 'hand', id: 10413, nom: 'Gants du Croc', type: 'HAND', stats: { INTELLECT: 12 }, ensemble: aPieces(2) }] };
  assert.deepStrictEqual(E.aAmeliorer(p2, choix), []);
  const force = E.aAmeliorer(p2, choix, 2).find((a) => a.emplacement === 'foot');
  assert.strictEqual(force.ratio, (int(5) + int(10)) / 12);
  assert.deepStrictEqual(force.ensemble, { nom: 'Etreinte de la vipère', de: 2, a: 1, total: 5, perdus: [{ texte: '+10 en Intelligence', compte: true }] });
  // Adéquation : objets seuls, plus le bonus une fois, et non sur chacune des deux pièces
  assert.strictEqual(E.adequation(p2, choix), (int(5) + int(12) + int(10)) / 24);
});

test('sac : l\'objet déjà porté qui vaut plus que l\'objet signalé, et seules les propositions qui font mieux que lui', () => {
  const p = { classe: 'druide', spec: 'equilibre', niveau: 40, faction: 'Alliance', equipement: [
    { emplacement: 'head', id: 1, nom: 'Casque usé', type: 'HEAD', stats: { INTELLECT: 2 } },
    { emplacement: 'foot', id: 2, nom: 'Bottes usées', type: 'FEET', stats: { INTELLECT: 2 } },
    { emplacement: 'leftFinger', id: 3, nom: 'Anneau terne', type: 'FINGER', stats: { INTELLECT: 1 } },
    { emplacement: 'rightFinger', id: 4, nom: 'Anneau fêlé', type: 'FINGER', stats: { INTELLECT: 2 } },
  ] };
  const w = E.poids(p);
  const int = (n) => E.valeurObjet({ stats: { INTELLECT: n } }, p, w);
  const offre = (id, nom, type, n) => ({ objet: { id, nom, type, stats: { INTELLECT: n } }, valeur: int(n), source: 'Quête' });
  const choix = { tranche: 40, accessible: { head: offre(10, 'Casque neuf', 'HEAD', 12), foot: offre(11, 'Bottes neuves', 'FEET', 12),
    leftFinger: offre(12, 'Anneau neuf', 'FINGER', 12), rightFinger: offre(13, 'Anneau poli', 'FINGER', 10) } };
  const vu = '2026-12-05T18:00:00.000Z';
  const sac = (...objets) => objets.map((objet) => ({ objet, premier: vu, dernier: vu }));
  const objet = (emplacement, id, nom, type, n, extra = {}) => ({ emplacement, id, nom, type, stats: { INTELLECT: n }, ...extra });
  const par = (q, c = choix) => Object.fromEntries(E.aAmeliorer(q, c).map((a) => [a.emplacement, a]));

  // Sans sac : les quatre objets signalés, sans « déjà mieux »
  const sans = par(p);
  assert.deepStrictEqual(Object.keys(sans).sort(), ['foot', 'head', 'leftFinger', 'rightFinger']);
  assert.ok(Object.values(sans).every((a) => !('dejaMieux' in a) && !('vDeja' in a)));

  const a = par({ ...p, sac: sac(objet('head', 20, 'Casque gardé', 'HEAD', 8, { qualite: 'UNCOMMON', icone: 'casque.jpg' }),
    objet('foot', 21, 'Bottes gardées', 'FEET', 15, { wowhead: 'bonus=12722' }), objet('rightFinger', 22, 'Anneau gardé', 'FINGER', 6)) });
  // Le casque gardé vaut plus que le porté, moins que le casque accessible, toujours proposé
  assert.deepStrictEqual(a.head.dejaMieux, { id: 20, nom: 'Casque gardé', icone: 'casque.jpg', qualite: 'UNCOMMON', vu, ratio: a.head.dejaMieux.ratio });
  assert.ok(pres(a.head.dejaMieux.ratio, int(8) / int(12)));
  assert.deepStrictEqual(a.head.propose.map((x) => x.id), [10]);
  assert.ok(!('vDeja' in a.head));
  // Les bottes gardées valent plus que les bottes accessibles : plus rien à proposer, elles sont à remettre
  assert.ok(pres(a.foot.dejaMieux.ratio, int(15) / int(12)));
  assert.strictEqual(a.foot.dejaMieux.wowhead, 'bonus=12722', 'son exemplaire, pour l’infobulle');
  assert.deepStrictEqual(a.foot.propose, []);
  // Un anneau du sac va à l'un ou l'autre doigt, une seule fois : à la place du plus faible des deux
  assert.strictEqual(a.leftFinger.dejaMieux.nom, 'Anneau gardé');
  assert.ok(!('dejaMieux' in a.rightFinger));

  // Ignorés : un objet porté (même lu à l'autre doigt), un autre emplacement, trop haut pour le niveau, pas mieux
  const b = par({ ...p, sac: sac(objet('leftFinger', 4, 'Anneau fêlé', 'FINGER', 30), objet('hand', 30, 'Gants', 'HAND', 30),
    objet('head', 31, 'Casque de niveau 45', 'HEAD', 30, { niveauRequis: 45 }), objet('foot', 32, 'Sabots', 'FEET', 2)) });
  assert.ok(Object.values(b).every((x) => !('dejaMieux' in x)));

  // Armes : même forme que l'arme portée, sauf à la place d'une canne à pêche ; jamais un outil
  const arme = (id, nom, type, n, extra = {}) => objet('weapon', id, nom, type, n, { arme: { min: 10, max: 20, vitesse: 3, dps: 5 }, ...extra });
  const ca = { tranche: 40, accessible: { weapon: offre(50, 'Bâton neuf', 'TWOHWEAPON', 24) } };
  const armes = sac(arme(41, 'Masse gardée', 'WEAPON', 20), arme(42, 'Canne gardée', 'TWOHWEAPON', 40, { sousType: 'Canne à pêche' }),
    arme(43, 'Bâton gardé', 'TWOHWEAPON', 10));
  assert.strictEqual(par({ ...p, equipement: [arme(40, 'Bâton usé', 'TWOHWEAPON', 4)], sac: armes }, ca).weapon.dejaMieux.nom, 'Bâton gardé');
  const canne = par({ ...p, equipement: [arme(44, 'Canne à pêche', 'TWOHWEAPON', 0, { sousType: 'Canne à pêche', outil: true })], sac: armes }, ca);
  assert.strictEqual(canne.weapon.dejaMieux.nom, 'Masse gardée');
  assert.deepStrictEqual(canne.weapon.propose.map((x) => x.id), [50]);
  assert.deepStrictEqual([E.estOutil({ outil: true }), E.estOutil({ sousType: 'Fishing Pole' }), E.estOutil({ sousType: 'Bâton' }), E.estOutil(null)],
    [true, true, false, false]);

  // Réputation à monter : ce qui s'achète en attendant n'est dit que s'il fait mieux que l'objet du sac
  const objets = { 7: { id: 7, nom: 'Casque 7', type: 'HEAD', niveauRequis: 10, stats: { STRENGTH: 17 } },
    9: { id: 9, nom: 'Casque 9', type: 'HEAD', niveauRequis: 10, stats: { STRENGTH: 10 } } };
  const lignes = [{ slot: 'head', a: { id: 7, source: 'Ravenholdt Honored, vendor in Alterac Mountains' } },
    { slot: 'head', a: { id: 9, source: 'Quest: The Defias Brotherhood' } }];
  const d = { specs: { armes: { tranches: Object.fromEntries(E.TRANCHES.map((t) => [t, t === 60 ? lignes : []])), montee: {} } }, objets };
  const guerrier = { classe: 'guerrier', spec: 'armes', niveau: 60, faction: 'Alliance', equipement: [{ emplacement: 'head', id: 1, nom: 'Bandeau', type: 'HEAD', stats: {} }],
    reputations: [{ id: 'the-league-of-arathor', nom: "La Ligue d'Arathor", groupe: null, standing: null, rang: 'HONORED', valeur: 100, max: 12000 }] };
  const tete = (force) => {
    const q = { ...guerrier, sac: force ? sac({ emplacement: 'head', id: 5, nom: 'Heaume gardé', type: 'HEAD', stats: { STRENGTH: force } }) : [] };
    return E.aAmeliorer(q, E.choixBis(q, d))[0];
  };
  assert.deepStrictEqual([tete(0).propose.map((x) => x.id), tete(0).enAttendant.map((x) => x.id)], [[7], [9]]);
  const t12 = tete(12);
  assert.deepStrictEqual([t12.dejaMieux.nom, t12.propose.map((x) => x.id), 'enAttendant' in t12], ['Heaume gardé', [7], false]);
  assert.ok(!('rapide' in t12)); // le heaume du sac fait mieux que la quête
  const t20 = tete(20);
  assert.deepStrictEqual([t20.propose, 'enAttendant' in t20], [[], false]);
});

test("listes BiS : pas de pièce d'ensemble de donjon 2 d'une autre classe (Brume-funeste du démoniste chez le mage)", () => {
  const d = bis('mage');
  const ids = new Set();
  for (const s of Object.values(d.specs)) for (const g of [s.tranches, s.montee]) for (const ls of Object.values(g)) for (const l of ls) for (const e of [l.a, l.h]) if (e) ids.add(e.id);
  for (const id of [22074, 22075, 22077, 22072, 22073]) assert.ok(!ids.has(id), `objet ${id} du démoniste`);
  assert.ok(ids.has(226933), 'jambières du mage');
  const c = E.choixBis({ classe: 'mage', spec: 'givre', niveau: 59, faction: 'Alliance' }, d);
  assert.strictEqual(c.bis.leg.objet.id, 226933);
  assert.strictEqual(c.bis.leg.lienQuete, 84181, 'la version Alliance de la quête');
});

test('source donnée pour les deux factions : seule la quête du côté du personnage reste', () => {
  const E = require('../public/simulateur/js/equipement.js');
  const s = "Quest: For The Horde! (Blackrock Spire) (Horde) · Quest: General Drakkisath's Demise (Blackrock Spire) (Alliance)";
  assert.strictEqual(E.sourceDeFaction(s, false), "Quest: General Drakkisath's Demise (Blackrock Spire)");
  assert.strictEqual(E.sourceDeFaction(s, true), 'Quest: For The Horde! (Blackrock Spire)');
  assert.strictEqual(E.sourceDeFaction('Quest: Khan Hratha (Desolace) · Quest: Khan Hratha (Desolace) (Alliance)', false), 'Quest: Khan Hratha (Desolace)');
  assert.strictEqual(E.sourceDeFaction('Vendor: X · Quest: Y (Zone)', true), 'Vendor: X · Quest: Y (Zone)');
  // Druide restauration Alliance : l'Œil de la bête vient de la quête de l'Alliance, avec son lien
  const d = require('../public/simulateur/data/bis/druide.json');
  const c = E.choixBis({ classe: 'druide', spec: 'restauration', niveau: 60, faction: 'Alliance', jcj: true }, d);
  for (const l of c.lignes) for (const x of [l.pre, l.bis]) if (x) assert.doesNotMatch(x.source || '', /\(Horde\)/);
});

test('duRole : ni pièce de lanceur chez un combattant, ni pièce de force chez un lanceur, l\'arme jugée sur ses dégâts', () => {
  const ok = (classe, spec, o, propre) => { const p = { classe, spec, niveau: 60 }; return E.duRole(o, p, E.poids(p), propre); };
  const caster = { type: 'SHOULDER', stats: { STAMINA: 20, INTELLECT: 10 } }, force = { type: 'WRIST', stats: { STRENGTH: 4, AGILITY: 4, STAMINA: 6 } };
  for (const [c, s] of [['voleur', 'combat'], ['guerrier', 'protection'], ['druide', 'farouche-tank'], ['chasseur', 'survie'], ['paladin', 'vindicte'], ['chaman', 'amelioration']]) {
    assert.ok(!ok(c, s, caster, true), `${c} ${s} : intelligence`);
    assert.ok(ok(c, s, force), `${c} ${s} : force et agilité`);
  }
  for (const [c, s] of [['mage', 'givre'], ['druide', 'equilibre'], ['chaman', 'elementaire'], ['paladin', 'sacre'], ['pretre', 'ombre']]) {
    assert.ok(ok(c, s, caster), `${c} ${s} : intelligence`);
    assert.ok(!ok(c, s, force, true), `${c} ${s} : force et agilité`);
  }
  // Pièce neutre (endurance, armure) : pour tous ; mélange : selon la part de chaque rôle, plus souple dans ses listes
  assert.ok(ok('mage', 'feu', { type: 'CLOAK', stats: { STAMINA: 9 } }) && ok('voleur', 'combat', { type: 'CLOAK', stats: { STAMINA: 9 } }));
  const melange = { type: 'SHOULDER', stats: { AGILITY: 3, SPIRIT: 9 } };
  assert.ok(!ok('voleur', 'combat', melange) && ok('voleur', 'combat', melange, true));
  // Dégâts des sorts : utiles à la menace du paladin Protection, pas au guerrier
  const sorts = { type: 'NECK', stats: { STAMINA: 10, SPELL_POWER: 12 } };
  assert.ok(ok('paladin', 'protection', sorts) && !ok('guerrier', 'protection', sorts));
  // Arme : le guerrier la garde pour ses dégâts, pas l'ours, qui n'en profite pas
  const baton = { type: 'TWOHWEAPON', stats: { STAMINA: 12, SPELL_HEALING_DONE: 67 }, arme: { dps: 30 } };
  assert.ok(ok('guerrier', 'armes', baton) && !ok('druide', 'farouche-tank', baton));
});

test('listes BiS : chaque objet proposé est pour la classe, pour le rôle de la spé et lui sert', () => {
  for (const classe of ['guerrier', 'paladin', 'chasseur', 'voleur', 'pretre', 'chaman', 'mage', 'demoniste', 'druide']) {
    const d = bis(classe);
    for (const o of Object.values(d.objets)) assert.ok(!o.classes || o.classes.includes(classe), `${classe} : ${o.nom} (${o.id}) réservé à ${o.classes}`);
    for (const spec of Object.keys(d.specs)) for (const niveau of [15, 29, 45, 60]) {
      const p = { classe, spec, niveau, faction: niveau % 2 ? 'Horde' : 'Alliance' }, w = E.poids(p);
      for (const l of E.choixBis(p, d).lignes) for (const x of [l.pre, l.bis]) if (x) {
        assert.ok(E.duRole(x.objet, p, w, x.propre), `${classe} ${spec} ${niveau} ${l.emplacement} : ${x.objet.nom}`);
        assert.ok(x.valeur >= 0.1 || (x.propre && x.objet.type === 'TRINKET'), `${classe} ${spec} ${niveau} : ${x.objet.nom} sans valeur`);
      }
    }
  }
});

test('choixBis : objet réservé à une autre classe refusé, et armure de la classe seulement sur demande', () => {
  const objets = {
    1: { id: 1, nom: 'Casque de plaques', type: 'HEAD', sousType: 'Plaques', niveauRequis: 50, stats: { STRENGTH: 10 } },
    2: { id: 2, nom: 'Casque de cuir', type: 'HEAD', sousType: 'Cuir', niveauRequis: 50, stats: { STRENGTH: 20 } },
    3: { id: 3, nom: 'Casque du paladin', type: 'HEAD', sousType: 'Plaques', niveauRequis: 50, stats: { STRENGTH: 30 }, classes: ['paladin'] },
  };
  const lignes = [1, 2, 3].map((id) => ({ slot: 'head', a: { id, source: 'Quest: X' } }));
  const d = { specs: { armes: { tranches: { 60: lignes }, montee: {} } }, objets };
  const tete = (plus) => E.choixBis({ classe: 'guerrier', spec: 'armes', niveau: 60, ...plus }, d).bis.head.objet.id;
  assert.strictEqual(tete(), 2);
  assert.strictEqual(tete({ armureClasse: true }), 1);
  assert.deepStrictEqual([E.armureDe('guerrier', 39), E.armureDe('guerrier', 40), E.armureDe('chaman', 39), E.armureDe('druide', 60), E.armureDe('mage', 60)],
    ['Mailles', 'Plaques', 'Cuir', 'Cuir', 'Tissu']);
});

test('listes BiS : un objet qui ne vient que des donjons n\'est pas du pré-BiS, même si la source ne nomme que le boss', () => {
  for (const classe of ['guerrier', 'paladin', 'chasseur', 'voleur', 'pretre', 'chaman', 'mage', 'demoniste', 'druide']) {
    const d = bis(classe), donjon = new Set(d.catalogue.filter((c) => (c.s ? c.s.donjon : [c.a, c.h].filter(Boolean).every((x) => x.donjon))).map((c) => c.id));
    for (const s of Object.values(d.specs)) for (const g of [s.tranches, s.montee]) for (const l of Object.values(g).flat()) for (const e of [l.a, l.h]) {
      if (e && donjon.has(e.id)) assert.ok(e.donjon || e.raid || e.rang, `${classe} : ${e.nom} (${e.id}), ${e.source}`);
      if (e && /dungeon bosses/.test(e.source)) assert.ok(e.donjon, `${classe} : ${e.nom} se paie en butin de donjon`);
    }
  }
});

// ------------------------------------------------------------ donjons et raids d'une armurerie à part (roster.js)
test('spé montrée d\'abord : celle des talents, sauf un équipement nettement d\'un autre rôle', () => {
  const p = { classe: 'druide', specs: [{ id: 'restauration', points: 20 }, { id: 'farouche', points: 5 }] };
  const specs = (soins, felin) => [{ id: 'restauration', role: 'soins', points: 20, adequation: soins }, { id: 'farouche', role: 'physique', points: 5, adequation: felin }];
  assert.strictEqual(E.speDefaut(p, specs(0.5, 0.6)), 'restauration');
  assert.strictEqual(E.speDefaut(p, specs(0.3, 0.6)), 'farouche');
  assert.strictEqual(E.speDefaut({ classe: 'druide', specs: [] }, specs(0.3, 0.6).map((s) => ({ ...s, points: 0 }))), 'farouche');
});

test('butin utile : ce qui bat l\'objet porté d\'au moins 10 %, une récompense par quête, rien au-dessus du niveau', () => {
  const p = { ...ohm, spec: 'farouche', objectif: 'jce' }, d = bis('druide'), choix = E.choixBis(p, d);
  const tout = (avance) => E.butinUtile(p, d, choix, (c) => c.source || 'x', avance), butin = tout(0);
  assert.ok(butin.length > 10);
  const porte = new Set(ohm.equipement.map((o) => o.id));
  for (const b of butin) {
    assert.ok(!porte.has(b.objet.id) && (b.objet.niveauRequis || 0) <= ohm.niveau, b.objet.nom);
    assert.ok(b.gain == null || b.gain >= 0.1, `${b.objet.nom} : ${b.gain}`);
    assert.ok(b.emplacementNom && b.provenance, b.objet.nom);
  }
  assert.ok(butin.every((b, i) => !i || butin[i - 1].plus >= b.plus)); // du plus utile au moins utile
  assert.ok(tout(2).some((b) => b.objet.niveauRequis > ohm.niveau) && tout(2).every((b) => (b.objet.niveauRequis || 0) <= ohm.niveau + 2));
  assert.deepStrictEqual(E.butinUtile(p, d, choix, () => null), []); // rien ne vient d'ici
  assert.deepStrictEqual(E.butinUtile({ ...p, equipement: undefined }, d, choix, () => 'x'), []);
  // Un tank garde l'armure de sa classe
  const types = (spec) => { const t = { ...goliathe, spec, objectif: 'jce' }, dt = bis('paladin'); return new Set(E.butinUtile(t, dt, E.choixBis(t, dt), (c) => c.objet.sousType || 'x').filter((b) => ['chest', 'leg', 'head', 'hand'].includes(b.emplacement)).map((b) => b.provenance)); };
  assert.deepStrictEqual([...types('protection')], ['Plaques']);
  assert.ok(types('vindicte').size > 1);
});

test('pièces portées sans conseil : une ligne chacune, sans chemise ni tabard', () => {
  const p = { ...ohm, equipement: [{ id: 1, emplacement: 'ranged', nom: 'Idole' }, { id: 2, emplacement: 'shirt', nom: 'Chemise' }, { id: 3, emplacement: 'tabard', nom: 'Tabard' }, { id: 4, emplacement: 'head', nom: 'Casque' }] };
  assert.deepStrictEqual(E.lignesSansConseil(p, [{ emplacement: 'head' }]).map((l) => [l.emplacementNom, l.objet.nom, l.pre, l.garde]), [['Distance', 'Idole', null, true]]);
});
