// D'où vient un objet des listes (public/simulateur/data/bis, dont les sources sont en anglais) : de quel boss ou de quelle quête de
// ce donjon ou de ce raid (public/lieux.js), sous leur nom français.
'use strict';
const Lieux = require('./public/lieux.js');

// Boss, monstres et quêtes qui portent un autre nom en français : tables du jeu (DungeonEncounter), et infobulles de Wowhead
// (31 décembre 2026)
const NOMS = {
  'Agathelos the Raging': 'Agathelos le Déchaîné', 'Aggem Thorncurse': 'Aggem Malépine', 'Alzzin the Wildshaper': 'Alzzin le Modeleur',
  'Ambassador Flamelash': 'Ambassadeur Cinglefouet', Amethrax: 'Améthrax', 'Amnennar the Coldbringer': 'Amnennar le Porte-Froid', 'Anara Chillwind': 'Prêtresse de l’éclipse',
  'Ancient Stone Keeper': 'Ancien gardien en pierre', 'Ancient of Decay': 'Ancien de la putréfaction', 'Arcane Anomaly': 'Anomalie arcanique',
  'Arcanist Doan': 'Arcaniste Doan', 'Archivist Galford': 'Archiviste Galford', 'Archmage Arugal': 'Archimage Arugal',
  'Atrexis the Grave Knight': 'Atrexis le Chevalier de la tombe', 'Avatar of Hakkar': 'Avatar d’Hakkar', Bandalar: 'Bandalar, gardien du sommet',
  'Baron Rivendare': 'Baron Vaillefendre', 'Baron Silverlaine': 'Baron d’Argelaine', 'Baroness Anastari': 'Baronne Anastari',
  'Black Guard Swordsmith': 'Fabricant d’épées de la Garde noire', 'Blackmaw Behemoth': 'Béhémoth noiregueule', Blazeroar: 'Rugiflamme',
  'Bloodmage Thalnos': 'Mage de sang Thalnos', Bolt: 'Fulguro', 'Bonesnout the Unbroken': 'Muflos l’Indompté', 'Cannon Master Willey': 'Maître canonnier Willey',
  'Captain Dreadrise': 'Capitaine Lèveffroi', 'Captain Greenskin': 'Capitaine Vertepeau', 'Captain Kromcrush': 'Capitaine Kromcrabouille',
  'Celebras the Cursed': 'Celebras le Maudit', 'Charlga Razorflank': 'Charlga Trancheflanc', 'Chief Ukorz Sandscalp': 'Chef Ukorz Scalpessable', Chillhowl: 'Froidhurle',
  "Cho'Rush the Observer": 'Cho’Rush l’Observateur', Cinder: 'Braise', 'Commander Springvale': 'Commandant Printeval', Cookie: 'Macaron',
  'Council of Thorns': 'Conseil des Épines', 'Crimson Hammersmith': 'Forgeur de marteaux cramoisi', 'Crowd Pummeler 9-60': 'Disperseur de foule 9-60',
  'Darkmaster Gandling': 'Sombre Maître Gandling', 'Death Knight Darkreaver': 'Chevalier de la mort Ravassombre', 'Death Speaker Jargba': 'Nécrorateur Jargba',
  "Death's Head Priest": 'Prêtre de la Tête de Mort', 'Defias Blackguard': 'Canaille défias', 'Defias Evoker': 'Évocateur défias', 'Defias Overseer': 'Surveillant défias',
  'Defias Pirate': 'Pirate défias', 'Defias Prisoner': 'Prisonnier défias', 'Defias Watchman': 'Sentinelle défias', "Del'lynar Songwood": 'Del’lynar Chantebois',
  'Deviate Faerie Dragon': 'Dragon féérique déviant', 'Direhorn Matriarch': 'Matriarche navrecorne', 'Doctor Theolen Krastinov': 'Docteur Theolen Krastinov',
  Dreamscythe: 'Fauche-rêve', 'Druid of the Fang': 'Druide du Croc', 'Durgen Dirgehammer': 'Durgen Mornemartel', Dustwraith: 'Âme en peine poudreuse',
  'Elder Minderel': 'La restauration d’Ala’ro', 'Elder Shaman Bloodmane': 'Ancien chaman crin-de-sang', 'Elder Tangleclaw': 'Ancien Griffe-nouée',
  'Electrocutioner 6000': 'Électrocuteur 6000', 'Emperor Dagran Thaurissan': 'Empereur Dagran Thaurissan', 'Eric "The Swift"': 'Eric "l’Agile"', Eviscerator: 'Éviscérateur',
  'Faldrim Anvilmar': 'Faldrim Courbenclume', 'Fel Ancient': 'Ancien gangrené', 'Fenrus the Devourer': 'Fenrus le Dévoreur', 'Fineous Darkvire': 'Fineous Sombrevire',
  'Galgann Firehammer': 'Galgann Martel-de-Feu', 'General Angerforge': 'Général Forgehargne', 'General Drakkisath': 'Général Drakkisath', 'Ghamoo-ra': 'Ghamoo-Ra',
  'Gharalis the Abyssal': 'Gharalis l’Abyssal', 'Gizrul the Slavener': 'Gizrul l’esclavagiste', Glutton: 'Glouton', 'Goblin Craftsman': 'Artisan gobelin',
  'Goblin Engineer': 'Ingénieur gobelin', 'Goblin Shipbuilder': 'Constructeur naval gobelin', 'Goblin Woodcarver': 'Sculpteur gobelin',
  'Golem Lord Argelmach': 'Seigneur golem Argelmach', 'Gorosh the Dervish': 'Gorosh le Derviche', 'Grand Crusader Dathrohan': 'Grand croisé Dathrohan', Grimlok: 'Grimelok',
  Grizzle: 'Grison', "Guard Mol'dar": 'Garde Mol’dar', "Hate'rel": 'Haine’rel', 'Hearthsinger Forresten': 'Chanteloge Forrestin', 'Hedrum the Creeper': 'Hedrum le Rampant',
  Herod: 'Hérode', 'High Inquisitor Fairbanks': 'Grand inquisiteur Fairbanks', 'High Inquisitor Whitemane': 'Grande inquisitrice Blanchetête',
  'High Interrogator Gerstahn': 'Grande interrogatrice Gerstahn', 'Highlord Omokk': 'Généralissime Omokk', 'Houndmaster Grebmar': 'Maître-chien Grebmar',
  'Houndmaster Loksey': 'Maître-chien Loksey', 'Hurley Blackbreath': 'Hurley Soufflenoir', 'Hydromancer Velratha': 'Hydromancienne Velratha', Hydrospawn: 'Hydrogénos',
  'Illyanna Ravenoak': 'Illyanna Corvichêne', 'Impaan the Imprisoner': 'Diablaan l’Enfermeur', 'Instructor Malicia': 'Instructrice Malicia',
  'Interrogator Vishas': 'Interrogateur Vislar', 'Ironbark Protector': 'Protecteur Écorcefer', "Jammal'an the Prophet": 'Jammal’an le prophète',
  'Jergosh the Invoker': 'Jergosh l’Invocateur', 'Kam Deepfury': 'Kam Furie-du-fond', 'Katerina the Cleaner': 'Katerina la Nettoyeuse',
  'Kathris the Haunted': 'Kathris la Hantée', 'Khalith the Dreadspinner': 'Khalith la Tisseffroi', 'King Gordok': 'Roi Gordok', 'Kirtonos the Herald': 'Kirtonos le Héraut',
  'Lady Anacondra': 'Dame Anacondra', 'Lady Sarevess': 'Dame Sarevess', Landslide: 'Glissement de terrain', 'Lord Alexei Barov': 'Seigneur Alexei Barov',
  'Lord Cobrahn': 'Seigneur Cobrahn', "Lord Hel'nurath": 'Seigneur Hel’nurath', 'Lord Incendius': 'Seigneur Incendius', 'Lord Pythas': 'Seigneur Pythas',
  'Lord Roccor': 'Seigneur Roccor', 'Lord Serpentis': 'Seigneur Serpentis', 'Lord Valthalak': 'Seigneur Valthalak', 'Lord Vyletongue': 'Seigneur Vylelangue',
  'Lorekeeper Polkelt': 'Gardien du savoir Polkelt', 'Magister Kalendris': 'Magistère Kalendris', 'Magistrate Barthilas': 'Magistrat Barthilas',
  'Maleki the Pallid': 'Maleki le Blafard', 'Malor the Zealous': 'Malor le Zélé', 'Mana Devourer': 'Dévoreur de mana', 'Marduk Blackpool': 'Marduk Noirétang',
  'Mekgineer Thermaplugg': 'Mekgénieur Thermojoncteur', 'Meshlok the Harvester': 'Meshlok le Moissonneur', "Min'loth the Serpent": 'Min’loth le Serpent',
  'Mor Grayhoof': 'Mor Sabot-Gris', 'Mordresh Fire Eye': 'Mordresh Œil-de-Feu', 'Mother Smolderweb': 'Matriarche Couveuse', 'Mr. Smite': 'M. Châtiment',
  'Mutanus the Devourer': 'Mutanus le Dévoreur', 'Nekrum Gutchewer': 'Nekrum Mâchentrailles', Noxxion: 'Noxcion', 'Nythus the Dreambound': 'Nythus le Ligerêve',
  'Obsidian Sentinel': 'Sentinelle d’obsidienne', 'Odo the Blindwatcher': 'Odo l’Aveugle', Oggleflint: 'Lorgnesilex', 'Ogom the Wretched': 'Ogom le Misérable',
  "Ok'thor the Breaker": 'Ok’thor le Briseur', 'Old Gloomlurker': 'Vieux Sombrerôdeur', "Old Serra'kis": 'Vieux Serra’kis', 'Overlord Mugg': 'Suzerain Mugg',
  'Overlord Ramtusk': 'Seigneur Brusquebroche', 'Overlord Wyrmthalak': 'Seigneur Wyrmthalak', 'Overseer Wrex': 'Surveillant Wrex', Phalanx: 'Phalange',
  'Phase Lasher': 'Flagellant phasique', 'Plaguemaw the Rotting': 'Pestegueule le Pourrissant', 'Plugger Spazzring': 'Lanfiche Brouillecircuit', Plunder: 'Pillage',
  'Postmaster Malown': 'Postier Malown', 'Primeval Elemental': 'Élémentaire primitif', 'Princess Moira Bronzebeard': 'Princesse Moira Barbe-de-Bronze',
  'Princess Theradras': 'Princesse Theradras', 'Pyroguard Emberseer': 'Pyrogarde Prophète ardent', 'Pyromancer Loregrain': 'Pyromancien Blé-du-savoir',
  'Quartermaster Zigris': 'Intendant Zigris', Ragglesnout: 'Groinfendu', 'Ramstein the Gorger': 'Ramstein Grandgosier', 'Ras Frostwhisper': 'Ras Murmegivre',
  Rattlegore: 'Cliquettripes', Raven: 'Corbeau', 'Ravus and Darlissa': 'Tourment des Sayaads', 'Razorclaw the Butcher': 'Tranchegriffe le Boucher',
  'Razorfen Spearhide': 'Lanceur de Tranchebauge', Razorlash: 'Tranchefouet', 'Relic Guardian': 'Gardien des reliques', Rethilgore: 'Rethiltripe', Rotgrip: 'Grippe-charogne',
  Saltspine: 'Seléchine', 'Scarlet Centurion': 'Centurion écarlate', 'Scarlet Champion': 'Champion écarlate', 'Scarlet Commander Mograine': 'Commandant écarlate Mograine',
  'Sergeant Bly': 'Sergent Bly', 'Shade of Eranikus': 'Ombre d’Eranikus', 'Shade of Hakkar': 'Ombre d’Hakkar', 'Shade of the Archmage': 'Ombre de l’archimage',
  Shadetooth: 'Dent-Sombre', 'Shadow Charger': 'Destrier des ténèbres', "Shadow Hunter Vosh'gajin": 'Chasseresse des ombres Vosh’gajin',
  "Shadowpriest Sezz'ziz": 'Prêtre des ombres Sezz’ziz', Skul: 'Krân', 'Slavecrusher Grox': 'Brise-esclave Grox', "Sneed's Shredder": 'Déchiqueteur de Sneed',
  'Solakar Flamewreath': 'Solakar Voluteflamme', 'Sonya Darkhallow': 'Sonya Sanctombre', "Sothon and Jarien's Heirlooms": 'Jarien et Sothos',
  'Spawn of Hakkar': 'Rejeton d’Hakkar', 'Spirestone Battle Lord': 'Seigneur de guerre Pierre-du-pic', 'Spirestone Butcher': 'Boucher Pierre-du-pic',
  'Spirestone Lord Magus': 'Seigneur magus Pierre-du-pic', 'Stomper Kreeg': 'Kreeg le Marteleur', Stonespine: 'Échine-de-pierre',
  'Sylvestris Dusksong': 'Sylvestris et Voltombre', 'Taragaman the Hungerer': 'Taragaman l’Affameur', 'Targorr the Dread': 'Targorr le Terrifiant',
  'Tendris Warpwood': 'Tendris Crochebois', 'The Abandoned': 'L’Abandonné', 'The Beast': 'La Bête', 'The Questioner': 'L’Interrogateur', 'The Unforgiven': 'Le Condamné',
  'The Wild King': 'Le roi sauvage', 'Theka the Martyr': 'Theka le Martyr', Thunderhoof: 'Sabot-Tonnerre', "Tidemistress Ca'zass": 'Maîtresse des marées Ca’zass',
  'Time-Lost Battalion': 'Bataillon perdu dans le temps', 'Timmy the Cruel': 'Timmy le Cruel', 'Tinkerer Gizlock': 'Bricoleur Kadenaz', Titanosaur: 'Titanosaure',
  'Tracker Stillwind': 'Pisteur Mortebrise', 'Twilight Commander Zarmok': 'Commandant du Crépuscule Zarmok', 'Twilight Lord Kelris': 'Seigneur du Crépuscule Kelris',
  'Unbound Spirit': 'Esprit délié', 'Unstable Sentinel': 'Sentinelle instable', 'Urok Doomhowl': 'Urok Hurleruine', 'Varrox Bleakhoof': 'Varrox Mornesabot',
  Venomridge: 'Crête-venin', 'Verdan the Everliving': 'Verdan l’Immortel', 'Viktor the Vile': 'Viktor le Vil', 'Viscous Fallout': 'Retombée visqueuse',
  'War Handler Ashka': 'Dresseuse Ashka', 'War Master Voone': 'Maître de guerre Voone', 'Warchief Rend Blackhand': 'Chef de guerre Rend Main-noire',
  'Warder Stilgiss': 'Gardien Stilgiss', 'Well of Sorrow': 'Puits du chagrin', "Witch Doctor Zum'rah": 'Féticheur Zum’rah', Witherfang: 'Croc-Flétri',
  Withermaw: 'Flétrigueule', 'Wolf Master Nandos': 'Maître-loup Nandos', 'Zevrim Thornhoof': 'Zevrim Sabot-de-Ronce',
};
const QUETES = {
  'A Bit of Wet Work': 'Une tâche un peu salissante', 'A Fine Mess': 'Une jolie pagaille', 'A Frightened Request': 'Une requête apeurée',
  'A Green Sample': 'Un échantillon vert', 'A Little Payback': 'La vengeance du noyé récalcitrant', 'A Lost Memento': 'Un souvenir perdu',
  'A Taste of Flame': 'Un goût de flammes', 'A Taste of Home': 'Le goût de la maison', 'A Token of Vengeance': 'Un gage de vengeance',
  'A Vengeful Fate': 'Un destin funeste', 'Abandoned Hope': 'Espoir abandonné', 'Abominable Creatures': 'Abominables créatures', "Agmond's Fate": 'Le destin d’Agmond',
  'Allegiance to the Old Gods': 'Allégeance aux Dieux très anciens', 'An Ancient Grudge': 'Une rancune ancestrale', 'An Unholy Alliance': 'Une alliance impie',
  'Arugal Must Die': 'Arugal doit mourir', "Aurius' Reckoning": 'L’estimation d’Aurius', "Bijou's Reconnaissance Report": 'Rapport de reconnaissance de Bijou',
  'Blackfathom Villainy': 'L’infamie de Brassenoire', 'Blackmaw Reclamation': 'Récupération de l’héritage des Noiregueules', 'Blood Red Bandanas': 'Foulards rouge sang',
  'Blood of the Black Dragon Champion': 'Le sang du champion des dragons noirs', 'Bloodied Insignia': 'Insigne ensanglanté', 'Bring the End': 'L’anéantissement',
  'Bring the Light': 'Apportez la Lumière', 'Celebrating Good Times': 'Célébrer le triomphe', 'Changing Tastes': 'Goûts changeants',
  'Claws That Rend': 'Les griffes qui pourfendent, les défenses qui étripent', 'Codex of Defense': 'Le codex de défense',
  'Collecting Memories': 'À la recherche de Cartes du Syndicat des Mineurs', 'Compendium of the Fallen': 'Compendium des Déchus',
  'Corruption of Earth and Seed': 'Corruption de la terre et de la Graine', 'Crime and Punishment': 'Crime et Châtiments', 'Crystalline Elements': 'Éléments cristallins',
  'Curios of Curiosity': 'Curiosités intrigantes', 'Data Rescue': 'Sauvetage de données', "Dawn's Gambit": 'Le gambit de l’aube',
  'Deadwood of the North': 'Les Mort-bois du nord', 'Deathstalkers in Shadowfang': 'Des Traqueurs noirs à Ombrecroc', 'Delivery to Ridgewell': 'La livraison à Ridgewell',
  'Deviate Eradication': 'L’éradication des Déviants', 'Deviate Hides': 'Les peaux communes', 'Digestible Research': 'Recherche digeste',
  'Disharmony of Fire': 'Discordance des flammes', 'Divino-matic Rod': 'Le bâtonnet divino-matic', 'Drakefire Amulet': 'Amulette drakefeu', 'Earthen Echo': 'Écho terrestre',
  'Essence of Seeping Slimes': 'Essence de gelées suintantes', 'Extinguishing the Idol': 'L’extinction de l’idole', 'Eye of Mugg': 'L’œil de Mugg',
  'Fallen in the Fen': 'Chute dans les marais', "Falrin's Vendetta": 'La vendetta de Falrin', 'For All To See': 'Pour que tous voient', 'For The Horde!': 'Pour la Horde !',
  'Frost Shock and You': 'Le Horion de givre et vous', 'Garona: A Study on Stealth and Treachery': 'Garona : une étude en discrétion et en trahison',
  "General Drakkisath's Demise": 'La reddition du général Drakkisath', 'Gyrodrillmatic Excavationators': 'Excavateurs gyrodrilmatiques',
  'Harnessing Shadows': 'Contrôler les ombres', 'Heart of Disruption': 'Cœur de la perturbation', Heartwoven: 'Cœur tressé',
  "Holy Bologna: What the Light Won't Tell You": 'Sainte Bolognaise : Ce que la lumière ne vous dit pas', 'Horrors in the Highland': 'Horreurs dans les hautes-terres',
  'Houses of the Holy': 'Les demeures du Sacré', 'Important Heirlooms': 'Précieux héritages', 'In the Name of the Light': 'Au nom de la Lumière',
  'Incendius!': 'Incendius !', 'Into The Scarlet Monastery': 'Au monastère écarlate', "Into The Temple of Atal'Hakkar": 'Dans le temple d’Atal’Hakkar',
  'Jail Break!': 'Evasion !', "Jammal'an the Prophet": 'Jammal’an le Prophète', 'Kirtonos the Herald': 'Kirtonos le héraut',
  'Knowledge in the Deeps': 'La connaissance des profondeurs', 'Leaders of the Fang': 'Les druides du Croc', "Lethtendris's Web": 'Le filet de Lethtendris',
  "Light's Justice": 'Justice de la Lumière', 'Lost Thunderbrew Recipe': 'La recette perdue de Thunderbrew', 'Mapping the Way Forward': 'La voie à suivre',
  "Maxwell's Mission": 'Mission de Maxwell', 'Mortality Wanes': 'Le déclin et la mort', "Mother's Milk": 'Le lait matriarcal',
  'Mythology of the Titans': 'Mythologie des Titans', 'Necklace Recovery': 'Réparer le collier, troisième prise', 'Oh Brother...': 'Oh, mon frère…',
  'Old Ironforge Incursion': 'Incursion dans le Vieux Forgefer', 'Open the Maw': 'Gueule-de-bois', 'Operation: Death to Angerforge': 'Opération : Mort à Forgehargne',
  'Opportunistic Education': 'Éducation opportuniste', 'Panic at the Digsite': 'Panique sur le site de fouilles', 'Past Due': 'Retard de retour',
  'Power Overwhelming': 'Puissance accablante', 'Power Stones': 'Les pierres de puissance', 'Prehistoric Prism': 'Prisme préhistorique',
  "Pusillin and the Elder Azj'Tordin": 'Pusillin et l’Ancien Azj’Tordin', 'Put Her Down': 'Abattez-la', 'Red Silk Bandanas': 'Les masques rouges en soie',
  'Researching the Corruption': 'Recherches sur la corruption', 'Restoring the Necklace': 'Réparer le Collier', 'Returning the Lost Satchel': 'Rapporter la sacoche perdue',
  'Rig Wars': 'Guerre des plates-formes', 'Rot and Regret': 'Pourriture et regret', Runecloth: 'L’étoffe runique', 'Seal of Ascension': 'Le sceau de l’ascension',
  Serpentbloom: 'Fleur de serpent', 'Shadowshard Fragments': 'Fragments d’Ombréclat', 'Shady Saltseers': 'Sel-augures véreux',
  'Solution to Doom': 'La solution à la malédiction', 'Source of Power': 'Source de pouvoir', 'Starving Arcane': 'Arcanes affamées', 'The Active Agent': 'L’agent actif',
  "The Arcanist's Cookbook": 'Les recettes de l’arcaniste', 'The Book of Ur': 'Le Livre d’Ur', 'The Crone of the Kraul': 'La mégère du Kraal',
  'The Dark Crystal': 'Le cristal ténébreux', 'The Darkstone Tablet': 'La tablette de Darkstone', 'The Defias Brotherhood': 'La Confrérie défias',
  'The Emerald Dream...': 'Le Rêve d’Emeraude…', 'The Essence of Eranikus': 'L’Essence d’Eranikus', "The Forging of Quel'Serrar": 'Forger Quel’Serrar',
  'The Fury Runs Deep': 'Fureur dans les Profondeurs', 'The God Hakkar': 'Le dieu Hakkar', 'The Grand Betrayal': 'La grande trahison',
  'The Grave Knight': 'Le Chevalier de la tombe', 'The Great Ezra Grimm': 'Le grand Ezra Grimm', 'The Greatest Race of Hunters': 'La plus grande race de chasseurs',
  'The Hidden Chamber': 'La Chambre secrète', 'The Last Element': 'Le dernier élément', 'The Lich': 'La Liche, Ras Murmegivre',
  'The Light and How To Swing It': 'La lumière et comment l’altérer', 'The Lost Tablets of Will': 'La tablette de volonté', 'The Love Potion': 'Le philtre d’amour',
  'The New Plague': 'La peste nouvelle', 'The Only Good Brinescale...': 'Le seul bon Écaille-de-mer…', 'The Pack Mistress': 'La maîtresse de meute',
  "The Pariah's Instructions": 'Les instructions du paria', 'The Power to Destroy...': 'Le pouvoir de détruire...', 'The Princess Saved?': 'La Princesse sauvée ?',
  "The Princess's Surprise": 'La surprise de la Princesse', 'The Restless Dead': 'Les morts sans repos', 'The Restless Souls': 'Âmes tourmentées',
  'The Rise of the Machines': 'La révolte des machines', 'The Saltseer Captain': 'Le capitaine sel-augure', "The Temple of Atal'Hakkar": 'Le temple d’Atal’Hakkar',
  "The Treasure of the Shen'dralar": 'Le trésor des Shen’dralar', 'The Twin Bears': 'Les ours jumeaux', "The Wrath of Rath'mael": 'La colère de Rath’mael',
  'Thicker Than Water': 'La voix du sang', 'Thrall Needs to Know': 'Thrall doit savoir', 'Tiara of the Deep': 'La tiare des abysses',
  'Tome of Twilight': 'Tome du Crépuscule', 'Twilight Falls': 'Le crépuscule descend', 'Twisted Evils': 'Forces maléfiques retorses',
  'Underground Assault': 'Assaut souterrain', 'Unfinished Gordok Business': 'Affaires inachevées chez les Gordok', 'Urok Doomhowl': 'Urok Hurleruine',
  "Vorrel's Revenge": 'La vengeance de Vorrel', 'Vyletongue Corruption': 'La corruption de Vylelangue', "Warlord's Command": 'Ordre du chef de guerre',
  'What Comes Around...': 'Ce qui se passait ailleurs…', 'Willix the Importer': 'Willix l’Importateur', 'Winterfall Activity': 'Les Tombe-hiver s’agitent',
};

// Ce que dit la source d'un objet des listes (entrée de choixBis ou de butinUtile) de ce lieu, ou null s'il n'en vient pas :
//   { sorte: 'boss', nom }, { sorte: 'quete', nom, quete: numéro } ou { sorte: 'zone', nom } (n'importe quel monstre).
// Formes : « Lieu: Boss », « Boss, Lieu », « Quest: X (Lieu) », « Drops in Lieu », plusieurs séparées par « · ». Dans une aile, les
// boss des autres ailes ne comptent pas ; une quête compte pour toutes, sa source ne dit pas laquelle.
const francais = (noms, nom) => noms[nom] || nom.replace(/'/g, '’');
function butinDuLieu({ source, quete, lienQuete }, l) {
  const noms = [l.source, ...(l.alias || [])];
  let ailleurs = null;
  for (const brut of String(source || '').split(' · ')) {
    const s = brut.replace(/\s*Classic\s*$/, '');
    if (!noms.some((n) => s.includes(n))) continue;
    const q = /^Quest(?: reward)?: (.+?)(?:\s\(|, |$)/.exec(s);
    if (q) { if (ailleurs?.sorte !== 'zone') ailleurs = { sorte: 'quete', nom: francais(QUETES, q[1]), quete: quete ?? lienQuete ?? null }; continue; }
    const cite = (boss) => (boss || []).some((b) => s.includes(b));
    if (l.partie && !cite(l.aile) && Lieux.TOUS.some((x) => x.source === l.source && cite(x.aile))) continue;
    const boss = /^Drops in|^Dungeon drop|Trash drop/.test(s) ? null : (/^Vendor: (.+?)(?: \(.*)?$/.exec(s) || /: (?:[^:]*: )*(.+?)(?:, tier 1 token)?$/.exec(s) || /^(.+?)(?: \(.*?\))?, /.exec(s) || [])[1];
    if (boss) return { sorte: 'boss', nom: francais(NOMS, boss) };
    ailleurs = { sorte: 'zone', nom: l.raid ? 'monstres du raid' : 'monstres du donjon' };
  }
  return ailleurs;
}

module.exports = { NOMS, QUETES, butinDuLieu };
