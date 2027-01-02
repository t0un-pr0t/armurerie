/*
 * Métiers : leur nom français (l'armurerie les nomme en anglais) et le palier suivant à apprendre.
 * Un métier ne monte pas au-delà du plafond de son palier (75, 150, 225, 300) ; le palier suivant demande un niveau et
 * une compétence, et s'apprend chez un maître de capitale, sauf exceptions : maîtres isolés d'Artisan, livres d'Expert
 * et quêtes d'Artisan des métiers secondaires (Wowhead Classic, « Enseigné par » ; livres vérifiés dans la base de
 * Forever).
 * Fonctionne dans Node (tests) et dans le navigateur (window.Metiers).
 */
(function (racine) {
  'use strict';

  // Nom de l'armurerie → nom français, article (« apprend la Cuisine », journal), métier secondaire ou non
  const principal = (article, nom) => ({ article, nom, secondaire: false });
  const secondaire = (article, nom) => ({ article, nom, secondaire: true });
  const METIERS = {
    Alchemy: principal("l'", 'Alchimie'), Blacksmithing: principal('la ', 'Forge'),
    Enchanting: principal("l'", 'Enchantement'), Engineering: principal("l'", 'Ingénierie'),
    Herbalism: principal("l'", 'Herboristerie'), Leatherworking: principal('le ', 'Travail du cuir'),
    Mining: principal('le ', 'Minage'), Skinning: principal('le ', 'Dépeçage'), Tailoring: principal('la ', 'Couture'),
    Cooking: secondaire('la ', 'Cuisine'), Fishing: secondaire('la ', 'Pêche'), 'First Aid': secondaire('le ', 'Secourisme'),
  };
  const nom = (anglais) => METIERS[anglais]?.nom || anglais;

  // Paliers de Classic : plafond une fois appris, niveau et compétence demandés
  const PALIERS = [
    { palier: 'Compagnon', max: 150, niveau: 10, competence: 50 },
    { palier: 'Expert', max: 225, niveau: 20, competence: 125 },
    { palier: 'Artisan', max: 300, niveau: 35, competence: 200 },
  ];

  // Exceptions au maître de capitale : où (un texte, ou [Alliance, Horde]) et, s'ils changent, niveau et compétence
  const LIVRE_CUISINE = 'avec le « Livre de cuisine pour expert », vendu par';
  const LIVRE_SOINS = 'avec le livre « Expert en premiers soins - Sous les pansements », vendu par';
  const AILLEURS = {
    Expert: {
      // Livres ; pas de niveau requis pour ceux de Cuisine et de Secourisme
      Cooking: { niveau: null, ou: [`${LIVRE_CUISINE} Shandrina (Orneval)`, `${LIVRE_CUISINE} Wulan (Désolace)`] },
      Fishing: { ou: 'avec le livre « Expert pêcheur - Vous et la perche », vendu par le Vieil Heming, à Baie-du-Butin (Strangleronce)' },
      'First Aid': { niveau: null, ou: [`${LIVRE_SOINS} Deneb Walker, à Stromgarde (Hautes-terres d'Arathi)`,
        `${LIVRE_SOINS} Balai Lok'Wein (Marécage d'Âprefange)`] },
    },
    Artisan: {
      Alchemy: { ou: ['chez Kylanna Windwhisper, au Bastion de Plumelune (Féralas)', 'chez Rogvar, à Pierrêche (Marais des Chagrins)'] },
      Blacksmithing: { ou: 'chez Brikk Keencraft, à Baie-du-Butin (Strangleronce)' },
      Enchanting: { ou: 'chez Annora, dans Uldaman' },
      Engineering: { ou: 'chez Buzzek Bracketswing, à Gadgetzan (Tanaris)' },
      Leatherworking: { ou: ["chez Drakk Stonehand, au Nid-de-l'Aigle (Hinterlands)", 'chez Hahrana Ironhide, au Camp Mojache (Féralas)'] },
      Tailoring: { ou: ["chez Timothy Worthington, à Theramore (Marécage d'Âprefange)",
        'chez Daryl Stack, au Moulin-de-Tarren (Contreforts de Hautebrande)'] },
      // Quêtes de niveau 35, à 225 dans le métier
      Cooking: { competence: 225, ou: 'avec la quête « Surprise de palourdes » de Dirge Quikcleave, à Gadgetzan (Tanaris)' },
      Fishing: { competence: 225, ou: "avec la quête « Nat Pagle, pêcheur de l'extrême » de Nat Pagle (Marécage d'Âprefange)" },
      'First Aid': { competence: 225, ou: ["avec la quête « Triage » du Dr Gustaf VanHowzen, à Theramore (Marécage d'Âprefange)",
        "avec la quête « Triage » du Dr Gregory Victor, à Trépas-d'Orgrim (Hautes-terres d'Arathi)"] },
    },
  };

  // Le palier suivant d'un métier de la fiche ({ name, skill, max }) pour un personnage ({ niveau, horde }) :
  // { nom, palier, max, niveau, competence, ou, bloque, possible }, où
  //   bloque   : le métier est à son plafond et ne monte plus tant que le palier n'est pas appris ;
  //   possible : niveau et compétence suffisent déjà (niveau null : aucun niveau requis).
  // null quand il n'y a rien à dire : métier inconnu, plafond de 300, ni bloqué ni encore apprenable.
  function prochainPalier(metier, { niveau = 0, horde = false } = {}) {
    const m = metier && METIERS[metier.name];
    const skill = Number(metier?.skill) || 0;
    const max = Number(metier?.max) || 0;
    const suivant = PALIERS.find((x) => x.max > max);
    if (!m || !max || !suivant) return null;
    const ex = AILLEURS[suivant.palier]?.[metier.name] || {};
    const ou = Array.isArray(ex.ou) ? ex.ou[horde ? 1 : 0] : ex.ou || `chez un maître de ${m.nom}, dans une capitale`;
    const p = {
      nom: m.nom, palier: suivant.palier, max: suivant.max,
      niveau: 'niveau' in ex ? ex.niveau : suivant.niveau,
      competence: ex.competence ?? suivant.competence,
      ou,
    };
    p.bloque = skill >= max;
    p.possible = skill >= p.competence && (Number(niveau) || 0) >= (p.niveau || 0);
    return p.bloque || p.possible ? p : null;
  }

  // Spécialisations : l'armurerie ne les donne pas, elles se saisissent à la main sur la carte. competence : à partir
  // de quand le choix est proposé (on peut toujours en saisir une déjà notée). La forge a deux étages : fabricant
  // d'armes, puis maître d'une arme (à 250).
  const SPECIALITES = {
    Leatherworking: { competence: 225, choix: { tribal: 'Tribal', elementaire: 'Élémentaire', ecailles: 'Écailles de dragon' } },
    Blacksmithing: { competence: 200, choix: { armurier: 'Armurier', armes: "Fabricant d'armes",
      haches: 'Maître fabricant de haches', marteaux: 'Maître fabricant de marteaux', epees: "Maître fabricant d'épées" } },
    Engineering: { competence: 200, choix: { gnome: 'Ingénieur gnome', gobelin: 'Ingénieur gobelin' } },
  };
  // Libellé d'une spécialisation, ou null si le métier n'en a pas ou si la clé est inconnue
  const specialite = (metier, cle) => SPECIALITES[metier]?.choix[cle] || null;
  // La spécialisation notée ouvre-t-elle une recette qui en demande une ? Un maître d'une arme est aussi fabricant d'armes.
  // null : à lui demander (rien de noté, ou « fabricant d'armes » sans dire s'il est maître)
  const MAITRES = ['haches', 'marteaux', 'epees'];
  function convient(demandee, notee) {
    if (!demandee || notee === demandee || (demandee === 'armes' && MAITRES.includes(notee))) return true;
    return !notee || (notee === 'armes' && MAITRES.includes(demandee)) ? null : false;
  }

  const Metiers = { METIERS, PALIERS, SPECIALITES, nom, prochainPalier, specialite, convient };
  racine.Metiers = Metiers;
  if (typeof module !== 'undefined' && module.exports) module.exports = Metiers;
})(typeof window !== 'undefined' ? window : globalThis);
