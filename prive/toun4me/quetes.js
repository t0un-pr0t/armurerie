/* Parcours jusqu'au 60, à partir du niveau de départ : boucles dans l'ordre conseillé, arrêts numérotés et quêtes, toutes de niveau 53
 * ou plus (une quête rend tout son XP jusqu'à cinq niveaux au-dessus du sien). Relevé en décembre 2026 sur ForeverDB (XP de base, sans le
 * bonus de 3 % du sac de couchage), complété par ConquestCapped ; noms français de Wowhead. Se corrige à la main : les totaux sont
 * calculés par carnet.js.
 * depart : niveau annoncé, d'où part la barre (l'armurerie prend la suite dès qu'elle le dépasse) ; paliers : XP de 55 à 56, 56 à 57…
 * boucle : finie, date où elle a été annoncée terminée, ses quêtes sont cochées d'avance ; dedans, les étapes d'un donjon sur ses
 * plans (plans.js) : pour, les quêtes que l'étape fait avancer. Positions en pourcentage de la carte du jeu ; via : détours de la route.
 * quête = { id, nom, xp (null : jamais relevée), t: 'élite' | 'donjon' | 'jcj', r: niveau requis au-delà de 55, neutre: demande
 * d'être Neutre chez les Grumegueules (grumegueules.js), suite: s'ouvre après la précédente, a: où la rendre, o: objectif } */
window.PARCOURS = {
  depart: 58,
  paliers: [180800, 187900, 195000, 202300, 209800],
  boucles: [
    {"id":"lbrs","titre":"Bas du Pic Rochenoire","niveau":"55-60","carte":"steppes","donjon":1,"texte":"Donjon à cinq. Passe d’abord aux deux camps : beaucoup de ces quêtes ne se partagent pas. Un premier passage rapporte déjà près de la moitié d’un niveau en quêtes. Compte un second passage pour la mission de Maxwell, et souvent un troisième pour les gemmes du Sceau.","arrets":[
      {"x":85.2,"y":69,"lieu":"Veille de Morgan, le vol","qui":"Helendis","note":"Maxwell n’a encore rien pour toi : sa mission s’ouvre quand tu lui apportes le message de Bijou.","n":1,"quetes":[
        {"id":4701,"nom":"Abattez-la","xp":12500,"t":"donjon","o":"Allez au pic Rochenoire et anéantir la menace worg à sa source. Tandis que vous quittiez Helendis, il a crié un nom : Halycon. C’est ce que disent les orcs en parlant des worgs."}]},
      {"x":65.2,"y":23,"via":[[80,65],[73,52],[65,46],[62.6,38],[63,30]],"lieu":"Corniche des flammes","qui":"Kibler, John le Loqueteux","note":"John veut te voir revenir avec le poison de la Matriarche : en sortant, commence par lui.","n":2,"quetes":[
        {"id":4866,"nom":"Le lait matriarcal","xp":18900,"t":"donjon","o":"Vous trouverez la Matriarche Couveuse au coeur du pic Rochenoire. Attaquez-la et poussez-la à vous empoisonner. Vous devrez sans doute la tuer."},
        {"id":4862,"nom":"Mauvais","xp":12500,"t":"donjon","o":"Aller au pic Rochenoire et ramasser 15 Oeuf d’araignée du pic pour Kibler. Ces oeufs peuvent être trouvés à proximité des araignées."},
        {"id":4729,"nom":"Les animaux exotiques de Kibler","xp":12500,"t":"donjon","o":"Aller au pic Rochenoire et trouver de Jeunes worgs Bloodaxe. Utiliser la cage pour transporter ces petites bêtes féroces. Rapporter un Jeune worg en cage à Kibler."}]},
      {"x":29.5,"y":33,"via":[[63.4,30],[62,40],[59,48.6],[45,49.8],[31,51],[29.6,43]],"lieu":"Bas du Pic","qui":"dedans, Warosh, Vaelan, Bijou","donjon":1,"n":3,"quetes":[
        {"id":4867,"nom":"Urok Hurleruine","xp":18900,"t":"donjon","a":"Warosh, dedans","o":"Lire le Parchemin de Warosh. Apporter le Mojo de Warosh à Warosh."},
        {"id":4742,"nom":"Le sceau de l'ascension","xp":16200,"t":"donjon","r":57,"a":"Vaelan, dedans","o":"Trouver les trois gemmes de commandement : la Gemme de Smolderthorn, la Gemme de Pierre-du-pic et la Gemme de Bloodaxe. Rapportez-les, ainsi que le Sceau d’ascension non décoré, à Vaelan."},
        {"id":5001,"nom":"Les effets de Bijou","xp":12875,"t":"donjon","a":"Bijou, dedans","o":"Retrouver les Affaires de Bijou et les lui rapporter. Bonne chance !"},
        {"id":5002,"nom":"Message à Maxwell","xp":6400,"t":"donjon","suite":1,"a":"Maxwell, arrêt 1","o":"Se rendre dans les Steppes ardentes et confier les Renseignements de Bijou au maréchal Maxwell."},
        {"id":5089,"nom":"Ordres du général Drakkisath","xp":12850,"t":"donjon","a":"Maxwell, arrêt 1","o":"Remettre les Ordres du général Drakkisath au maréchal Maxwell dans les Steppes ardentes."}]},
      {"x":85.2,"y":69,"n":1,"lieu":"Retour à la Veille de Morgan","qui":"Maxwell","note":"Omokk, Voone et Wyrmthalak ne comptent qu’une fois la quête prise : c’est pour le second passage. Pour tout faire en un seul, sors porter le message avant de tuer le premier des trois.","quetes":[
        {"id":5081,"nom":"Mission de Maxwell","xp":16200,"t":"donjon","o":"Se rendre au pic Rochenoire et tuer le maître de guerre Voone, le généralissime Omokk, et le seigneur Wyrmthalak. Retourner auprès du maréchal Maxwell quand la tâche a été accomplie."}]}],
      "dedans":{"sortie":"En sortant : le mojo à Warosh, puis à Vaelan les trois gemmes et le sceau, si tu as le tout. Dehors, John le Loqueteux d’abord, tant que le poison agit.","etages":[
        {"plan":"lbrs-ogres","titre":"L’entrée et les ogres","etapes":[
          {"n":1,"x":43.2,"y":44,"nom":"Warosh","pour":[4867],"o":"Il marche dans la première salle d’Hordemar. Prends sa quête : il attend le mojo que porte Urok."},
          {"n":2,"x":46.9,"y":40.8,"nom":"Vaelan","pour":[4742],"o":"Sur la corniche, au-dessus de la porte que tu viens de passer : monte la rampe de gravats, à gauche. Il a l’air d’un Infiltrateur du Bouclier balafré et se dévoile quand tu approches. Il ne te parle que si tu portes le Sceau d’ascension non décoré, qui tombe au hasard des monstres."},
          {"n":3,"x":66.8,"y":57.5,"nom":"Pique de fortune","pour":[4867],"o":"Après le pont, contre le mur, derrière les orcs. Prends-en une : sans elle, pas d’Urok."},
          {"n":4,"x":38.3,"y":58.8,"boss":1,"nom":"Généralissime Omokk","pour":[4867,4742,5081],"o":"Il projette en arrière : le tank se met dos au mur. Ramasse sa tête, elle fait venir Urok. Gemme de Pierre-du-pic : 27 %."}]},
        {"plan":"lbrs-trolls","titre":"Les trolls, par la galerie","etapes":[
          {"n":5,"x":55.5,"y":69.4,"boss":1,"nom":"Chasseresse des ombres Vosh’gajin","pour":[],"o":"Elle frappe fort au corps à corps et maudit le groupe : passe Délivrance de la malédiction sur chacun. Aucune quête ici."},
          {"n":6,"x":63.2,"y":53.7,"nom":"Bijou","pour":[5001],"o":"Sur un rebord au-dessus de Tazz’Alaor : une des rampes y monte. Prends sa quête avant de descendre."}]},
        {"plan":"lbrs-fond","titre":"Tout en bas, puis les araignées","etapes":[
          {"n":7,"x":52.4,"y":55.4,"boss":1,"nom":"Maître de guerre Voone","pour":[4742,5081],"o":"Vide la salle avant de l’attaquer. Après sa Frappe mortelle, le tank ne reçoit que la moitié de tes soins pendant 5 s : remonte-le aussitôt après. Gemme de Smolderthorn : 35 %."},
          {"signe":"coffre","nom":"Affaires de Bijou","pour":[5001,5002],"o":"Un coffre dans un recoin, à l’une des dix places du plan. Remonte tout de suite chez Bijou : elle te confie le message pour Maxwell."},
          {"n":8,"x":61.8,"y":74.2,"boss":1,"nom":"Matriarche Couveuse","pour":[4862,4866],"o":"Il te faut 15 œufs, les sacs en donnent 1 à 3. Laisse-lui le temps de t’empoisonner avant de la tuer, puis garde ce poison : ni Guérison du poison ni Abolir le poison sur toi, et préviens le groupe. Il t’immobilise par moments, et ceux qui sont près de toi aussi."}]},
        {"plan":"lbrs-orcs","titre":"La remontée","etapes":[
          {"n":9,"x":45.3,"y":55.4,"boss":1,"nom":"Urok Hurleruine","pour":[4867],"o":"La pique dans ton sac, clic droit sur la tête d’Omokk devant le tas de crânes. Plusieurs vagues d’ogres arrivent, puis Urok ; se resservir de la tête toutes les 30 s environ blesse ses ogres. Ramasse le mojo."},
          {"n":10,"x":54,"y":84.5,"boss":1,"nom":"Intendant Zigris","pour":[],"o":"Vide l’entrepôt avant de l’attaquer. Ses bombes étourdissent, et il boit une potion de soins : il faut l’interrompre. Aucune quête ici."},
          {"n":11,"x":38,"y":83.7,"boss":1,"nom":"Halycon, puis Gizrul","pour":[4701,4729],"o":"Gizrul accourt dès qu’elle meurt : garde de la mana pour ce second combat. Après, mets un jeune worg de l’antre dans la cage de Kibler."},
          {"n":12,"x":57.6,"y":60.7,"boss":1,"nom":"Seigneur Wyrmthalak","pour":[4742,5081,5089],"o":"Il projette ceux qui sont devant lui : le tank se met dos au mur, la mêlée derrière lui. À la moitié de sa vie, deux gardes montent la rampe. Gemme de Bloodaxe : 41 %. Ordres du général : 25 %, un clic droit dessus donne la quête."}]}]}},
    {"id":"ubrs","titre":"Haut du Pic Rochenoire","niveau":"57-60","carte":"steppes","donjon":1,"texte":"Même entrée, derrière la porte scellée, jusqu’à dix joueurs. Il suffit d’un joueur avec le Sceau de l’ascension, et d’un dépeceur pour Pépin.","arrets":[
      {"lieu":"Brandeguerre, tourbière du Ver, Âprefange 52,75","qui":"Vaelan, après les trois gemmes","hors":1,"note":"Seulement si tu veux ta propre clé.","quetes":[
        {"id":4743,"nom":"Le sceau de l'ascension","xp":9950,"t":"élite","r":57,"a":"Vaelan, bas du Pic","o":"Allez à la tourbière du Ver dans le marécage d’Âprefange. Trouvez l’ancien drake, Brandeguerre, et frappez-le sans merci jusqu’à ce que sa volonté soit brisée."}]},
      {"x":85.2,"y":69,"lieu":"Veille de Morgan, le vol","qui":"Maxwell, Mayara","note":"Maxwell donne la sienne une fois les Ordres du général rendus. Le coffre du fermoir est dans la colonie.","n":1,"quetes":[
        {"id":5102,"nom":"La reddition du général Drakkisath","xp":26600,"t":"donjon","o":"Rendez-vous au pic Rochenoire et tuez le général Drakkisath, puis retournez voir le maréchal Maxwell."},
        {"id":4764,"nom":"Le fermoir de Doomrigger","xp":4400,"t":"donjon","r":57,"o":"Apporter le Fermoir de Doomrigger à Mayara Brightwing, dans les Steppes ardentes."},
        {"id":4765,"nom":"La livraison à Ridgewell","xp":6600,"r":57,"suite":1,"a":"comte Ridgewell, Hurlevent 77,48","o":"Apporter la Caisse de Ridgewell à Remington Ridgewell, à Hurlevent."}]},
      {"x":65.2,"y":23,"via":[[80,65],[73,52],[65,46],[62.6,38],[63,30]],"lieu":"Corniche des flammes","qui":"Tinkee","note":"Il faut avoir fait ses premières quêtes : L’essence de rejeton ici, puis Felnok à Long-guet.","n":2,"quetes":[
        {"id":4734,"nom":"Un œuf congelé","xp":8300,"t":"donjon","r":57,"o":"Utiliser le Prototype d’Oeufilloscope sur un oeuf dans la Colonie."},
        {"id":4735,"nom":"La collecte d'œufs","xp":9950,"t":"donjon","r":57,"suite":1,"o":"Apporter 8 Oeufs de dragon collectés et le Module collectronique à Tinkee Steamboil à la Corniche des flammes dans les Steppes Ardentes."}]},
      {"x":29.5,"y":33,"via":[[63.4,30],[62,40],[59,48.6],[45,49.8],[31,51],[29.6,43]],"lieu":"Haut du Pic","qui":"dedans, Awbee et Pépin","donjon":1,"note":"Awbee est sur une petite corniche, dans la salle après Rend. Pépin apparaît quand on dépèce la Bête.","n":3,"quetes":[
        {"id":5160,"nom":"Le Protectorat de la matrone","xp":17650,"t":"donjon","r":57,"a":"Haleh, Berceau-de-l’Hiver 55,51","o":"Aller jusqu’au Berceau-de-l’Hiver et trouver Haleh. Lui donner l’Ecaille d’Awbee."},
        {"id":5047,"nom":"Pépin Preste-Jugeote, à votre service !","xp":17650,"t":"donjon","r":57,"a":"Malyfous, Long-guet","o":"Parler à Malyfous Darkhammer à Long-guet."}]}]},
    {"id":"scholomance","titre":"Scholomance et les Maleterres de l’Ouest","niveau":"55","carte":"maleouest","donjon":1,"texte":"Barov au camp, Eva Sarkhoff à la porte du donjon : Krastinov et le sac d’abord, ressors les rendre, puis Kirtonos. Tout tient en un passage.","arrets":[
      {"x":43.4,"y":83.8,"lieu":"Camp du Noroît, le vol","qui":"Weldon Barov","n":1,"quetes":[
        {"id":5343,"nom":"Fortune de la famille Barov","xp":15700,"t":"donjon","o":"S’aventurer jusqu’à la Scholomance et récupérer la fortune de la famille Barov."},
        {"id":5344,"nom":"Le dernier Barov","xp":8300,"t":"jcj","suite":1,"o":"Voyager jusqu’à la Barricade - territoire de la Horde - et assassiner Alexi Barov. Prendre sa tête et revenir auprès de Weldon Barov."}]},
      {"x":70.2,"y":73.8,"lieu":"Caer Darrow","qui":"Eva Sarkhoff, devant Scholomance","note":"Brûle aussi les deux dépouilles des Sarkhoff, dans la salle de Krastinov.","n":2,"quetes":[
        {"id":5382,"nom":"Docteur Theolen Krastinov, le boucher","xp":15700,"t":"donjon","o":"Trouver le docteur Theolen Krastinov à l’intérieur de la Scholomance. Le tuer, puis brûler le Cadavre d’Eva Sarkhoff et le Cadavre de Lucien Sarkhoff."},
        {"id":5515,"nom":"Sac des horreurs de Krastinov","xp":15700,"t":"donjon","suite":1,"o":"Trouver Jandice Barov dans Scholomance et la tuer. Sur son cadavre, récupérer le Sac des horreurs de Krastinov. Rapporter le sac à Eva Sarkhoff."},
        {"id":5384,"nom":"Kirtonos le héraut","xp":19700,"t":"donjon","suite":1,"o":"Revenir à Scholomance avec le Sang des innocents. Trouver le porche et placer le Sang des innocents dans le brasero. Kirtonos viendra dévorer votre âme."}]},
      {"x":51.9,"y":28.2,"via":[[66,58],[60,55.4],[50.4,56],[49.6,46],[53,37]],"lieu":"Kirsta Deepshadow","qui":"Kirsta","note":"En solo, sauf la dernière.","n":3,"quetes":[
        {"id":6004,"nom":"Un travail inachevé","xp":5800,"o":"Tuer deux Médecins écarlates, deux Chasseurs écarlates, deux Magi écarlates et deux Chevaliers écarlates avant de revenir vers Krista Deepshadow dans les Maleterres de l’ouest."},
        {"id":6023,"nom":"Un travail inachevé","xp":6000,"suite":1,"o":"Tuer le veneur Radley et le cavalier Durgen, avant de retourner voir Kirsta Deepshadow, dans les Maleterres de l’ouest."},
        {"id":6025,"nom":"Un travail inachevé","xp":6200,"t":"élite","suite":1,"o":"Aller dans Âtreval, et trouver un poste d’observation élevé d’où voir la ville et jauger les forces de la Croisade écarlate, puis retourner voir Kirsta Deepshadow, dans les Maleterres de l’ouest."}]},
      {"x":50.8,"y":77.8,"via":[[54,35],[50.4,41],[50.6,57],[52,69]],"lieu":"Myranda","qui":"Myranda","note":"Fin de la suite de Tirion, commencée dans les Maleterres de l’Est.","n":4,"quetes":[
        {"id":5862,"nom":"Le subterfuge écarlate","xp":6600,"t":"élite","a":"Taelan, Âtreval 42,15","o":"Retrouver Taelan Fordring à Âtreval, sous un déguisement écarlate."},
        {"id":5944,"nom":"En rêves","xp":9950,"t":"élite","suite":1,"a":"Tirion","o":"Escorter Taelan Fordring hors d’Âtreval."}]}]},
    {"id":"stratholme","titre":"Stratholme et les Maleterres de l’Est","niveau":"55","carte":"maleest","donjon":1,"texte":"La chapelle réunit cinq donneurs, dont un pour Scholomance. Egan, sur la route de Stratholme, donne l’objet qui libère les fantômes.","arrets":[
      {"x":71.6,"y":49.4,"lieu":"Chapelle de l’Espoir de Lumière, le vol","qui":"Betina, Leonid, Zverenhoff, Smokey","note":"Portée contaminée se fait à Scholomance, les autres à Stratholme.","n":1,"quetes":[
        {"id":5529,"nom":"Portée contaminée","xp":14750,"t":"donjon","o":"Tuer 20 Jeunes pestiférés, puis retourner auprès de Betina Bigglezink à la Chapelle de l’Espoir de Lumière."},
        {"id":5212,"nom":"La chair ne ment pas","xp":14500,"t":"donjon","o":"Récupérer 20 Echantillons de chair pestiférée à Stratholme puis les rapporter à Betina Bigglezink. Vous pensez que toutes les créatures de Stratholme possèdent de tels échantillons de chair."},
        {"id":5213,"nom":"L'agent actif","xp":6600,"t":"donjon","suite":1,"o":"Se rendre jusqu’à Stratholme et fouiller les ziggourats. Trouver et ramener de nouvelles informations sur le Fléau à Betina Bigglezink."},
        {"id":5243,"nom":"Les demeures du Sacré","xp":14500,"t":"donjon","o":"Se rendre à Stratholme, au nord. Fouiller les caisses de fournitures qui encombrent la cité et récupérer 5 Eaux sacrées de Stratholme."},
        {"id":5251,"nom":"L'archiviste","xp":17450,"t":"donjon","o":"Voyager jusqu’à Stratholme et trouver l’Archiviste Galford de la Croisade écarlate. L’abattre et brûler les Archives écarlates."},
        {"id":5262,"nom":"La vérité vient du ciel","xp":17450,"t":"donjon","suite":1,"o":"Apporter la Tête de Balnazzar au duc Nicholas Zverenhoff dans les Maleterres de l’est."},
        {"id":5263,"nom":"Au-dessus et au-delà","xp":null,"t":"donjon","suite":1,"o":"S’aventurer dans Stratholme et tuer le baron Rivendare. Prendre sa tête et retourner auprès du duc Nicholas Zverenhoff."},
        {"id":5214,"nom":"Le grand Ezra Grimm","xp":17450,"t":"donjon","o":"Trouver le magasin de tabac d’Ezra Grimm à Stratholme et récupérer une boîte de Tabac d’Ezra. Retourner auprès de Smokey LaRue quand ce sera fait."}]},
      {"x":69.9,"y":53.7,"lieu":"Conservateur Alen","qui":"Alen","n":2,"quetes":[
        {"id":5281,"nom":"Âmes tourmentées","xp":6600,"t":"donjon","a":"Egan, arrêt 3","o":"Trouver Egan. Vous savez seulement qu’on l’a vu pour la dernière fois aux alentours de Stratholme."}]},
      {"x":11.4,"y":26.6,"via":[[64,51],[56,50],[55,40],[50,27],[40,23],[27,20.4]],"lieu":"Egan","qui":"Egan","n":3,"quetes":[
        {"id":5282,"nom":"Âmes tourmentées","xp":17450,"t":"donjon","o":"Se servir du Libérateur d’Egan sur les citoyens fantomatiques et spectraux de Stratholme."}]},
      {"x":27,"y":12.5,"via":[[26,20.6]],"lieu":"Stratholme","qui":"dedans, Aurius","donjon":1,"note":"Côté mort-vivant. Il attend le Médaillon de foi, dans le coffre de Malor, puis se bat avec toi contre le baron.","n":4,"quetes":[
        {"id":5125,"nom":"L'estimation d'Aurius","xp":21900,"t":"donjon","o":"Rapporter à Aurius le Médaillon de foi, pris dans le coffre de Malor."}]},
      {"x":5.1,"y":35.6,"via":[[24,21],[10,28]],"lieu":"Tirion Fordring","qui":"Tirion","note":"En solo : bon endroit pour dépenser le repos en attendant un groupe.","n":5,"quetes":[
        {"id":5542,"nom":"Chiens-démons","xp":5800,"o":"Tuer 20 Chiens pestiférés chétifs, 5 Chiens pestiférés et 5 Chiens pestiférés frénétiques. Retourner voir Tirion Fordring, quand la mission sera terminée."},
        {"id":5543,"nom":"Ciel couleur de sang","xp":5800,"o":"Tuer 30 Chauves-souris pestiférées, puis retourner voir Tirion Fordring."},
        {"id":5544,"nom":"Larve putride","xp":5800,"o":"Chercher les Larves putrides et les Dévoreurs de la région. Les tuer et récupérer leur viande. Retourner voir Tirion Fordring quand 15 pièces de Chair de Ver putride auront été récupérées."},
        {"id":5742,"nom":"Rédemption","xp":575,"suite":1,"o":"Écouter ce que Tirion Fordring a à dire."},
        {"id":5781,"nom":"Aux mémoires perdues","xp":6000,"suite":1,"o":"Aller au caveau de Zaeldarr - situé dans la section la plus au sud des Maleterres de l’est - et récupérer le Marteau de Taelan. Retourner auprès de Tirion Fordring après avoir accompli la mission."},
        {"id":5845,"nom":"De l'honneur perdu","xp":6200,"suite":1,"o":"Se rendre à Valnord, dans la région nord-est des Maleterres de l’est, et récupérer le Symbole de l’honneur perdu. Revenir auprès de Tirion Fordring quand la tâche est accomplie."},
        {"id":5846,"nom":"L'amour et la famille","xp":6200,"suite":1,"a":"Renfray, arrêt 6","o":"Voyager jusqu’à l’île de Caer Darrow, dans la région centre-sud des Maleterres, et chercher un indice de l’emplacement du tableau."},
        {"id":5861,"nom":"Trouver Myranda","xp":4950,"a":"Myranda, Maleterres de l’Ouest","o":"Se rendre au tombeau d’Uther, au sud des Maleterres. Montrer à Myranda la Mégère le Don de Tirion."}]},
      {"x":65.7,"y":75.3,"via":[[7,53],[13,63.6],[32,68],[44,63.4],[52,57.4],[60,65]],"lieu":"Renfray","qui":"Artiste Renfray","n":6,"quetes":[
        {"id":5848,"nom":"De l'amour et de la famille","xp":13850,"t":"donjon","a":"Tirion","o":"À Stratholme, dans le Bastion écarlate : trouver le tableau caché derrière une autre peinture."}]}]},
    {"id":"hachetripes","titre":"Hache-Tripes, ouest et nord","niveau":"56","carte":"feralas","encart":"reflet","donjon":1,"texte":"Dehors, une seule quête pour ces ailes : Légendes elfiques, à Pennelune. Les autres se prennent dedans. Fais l’ouest avant le nord : le gantelet des Gordok s’y trouve.","arrets":[
      {"x":51.7,"y":45,"lieu":"Rabine Saturna","qui":"Havrenuit, Reflet-de-Lune","encart":1,"note":"Aile est : le fragment est sur Alzzin.","n":1,"quetes":[
        {"id":5527,"nom":"Un reliquaire de pureté","xp":6600,"r":56,"a":"le reliquaire est en Silithus 63,55","o":"Rendez-vous en Silithus et cherchez un Reliquaire de pureté dans les ruines du village de Sudevent. Si vous parvenez à le trouver, ramenez-le à Rabine Saturna à Havrenuit, Reflet-de-Lune."},
        {"id":5526,"nom":"Fragment de la Gangrevigne","xp":22200,"t":"donjon","r":56,"suite":1,"o":"Trouvez la Gangrevigne à Hache-tripes et prenez-en un fragment. Il est probable que vous ne pourrez vous en emparer qu’après la mort d’Alzzin le Modeleur."}]},
      {"x":31.2,"y":44.2,"lieu":"Pennelune (Feathermoon)","qui":"Erudite Runethorn","note":"Aile ouest : le squelette est dans l’Athenaeum.","n":2,"quetes":[
        {"id":7482,"nom":"Légendes elfiques","xp":19700,"t":"donjon","o":"Fouillez Hache-tripes à la recherche de Telmius Cherche-Rêve. Lorsque vous aurez des informations, donnez-les à l’Erudite Runethorn, à Feathermoon."}]},
      {"x":60,"y":42.5,"via":[[40,43.4],[48,45.4],[55,51.6],[59,48]],"lieu":"Aile ouest","qui":"dedans, une ancienne de Shen’dralar","donjon":1,"note":"Cinq pylônes, Immol’thar, puis le prince Tortheldrin.","n":3,"quetes":[
        {"id":7461,"nom":"Folie intérieure","xp":23650,"t":"donjon","r":56,"o":"Vous devez détruire les gardiens qui protègent les 5 Pylônes qui alimentent la Prison d’Immol’thar. Une fois que les Pylônes seront coupés, le champ de force qui entoure Immol’thar se dissipera."},
        {"id":7877,"nom":"Le trésor des Shen'dralar","xp":1550,"t":"donjon","r":56,"suite":1,"o":"Ouvrir le trésor caché de la bibliothèque, l’Athenaeum : trois récompenses au choix."}]},
      {"x":63.4,"y":39.6,"lieu":"Aile nord","qui":"dedans, Knot et le capitaine Kromcrush","donjon":1,"note":"La tenue d’abord : 4 rouleaux d’étoffe runique, 8 cuirs robustes, 2 fils runiques. Une fois libéré, Knot s’en va.","n":4,"quetes":[
        {"id":5518,"nom":"La tenue d'ogre gordok","xp":17650,"t":"donjon","r":56,"o":"Apportez 4 Rouleaux d’étoffe runique, 8 Cuirs robustes, 2 Fils runiques et du Tanin ogre à Knot Thimblejack. Il est actuellement enchaîné dans l’aile Gordok de Hache-tripes."},
        {"id":5525,"nom":"Libérez Knot !","xp":17650,"t":"donjon","r":56,"o":"C’est la Clé des menottes gordok – en tous cas, c’est comme ça que l’appellent ces patapoufs. Je ne sais pas qui l’a. Ils le peuvent tous, j’imagine."},
        {"id":7703,"nom":"Affaires inachevées chez les Gordok","xp":null,"t":"donjon","r":56,"o":"Trouvez le Gantelet de Puissance Gordok et rendez-le au capitaine Kromcrush à Hache-tripes."}]}]},
    {"id":"berceau","titre":"Berceau-de-l’Hiver","niveau":"55","carte":"berceau","finie":"2026-12-30","texte":"Tout part de Long-guet, qui est aussi la seule porte du mont Hyjal. Prends d’abord la quête d’Evie : sa potion cache des démons de la gorge, au sud.","arrets":[
      {"x":61.1,"y":38.2,"lieu":"Long-guet","qui":"Evie, Umi, Meggi, Harlo, Mau’ari, Umaron","note":"Géants de Mau’ari et d’Umaron : au sud-est, vers 66,69 et 68,59. À deux, c’est mieux.","n":1,"quetes":[
        {"id":92859,"nom":"Le voile des étendues sauvages hivernales","xp":3300,"o":"Rapportez 5 fourrures de chimère du Berceau-de-l’Hiver et 5 plumes de chouette du Berceau-de-l’Hiver à Evie Tourbouillon."},
        {"id":3783,"nom":"Yéti ? Y es-tu ?","xp":4350,"o":"Collecter 10 Fourrures épaisses de yéti pour Umi Rumplesnicker, à Long-guet."},
        {"id":977,"nom":"Yéti ? Y es-tu ?","xp":4650,"suite":1,"o":"Collecter 2 Cornes de yéti en parfait état pour Umi Rumplesnicker, à Long-guet"},
        {"id":5163,"nom":"Yéti ? Y es-tu ?","xp":7750,"suite":1,"o":"Effrayer trois gobelins avec le yéti mécanique : Legacki à Long-guet, Sprinkle à Gadgetzan, Quixxil au cratère d’Un’Goro."},
        {"id":6603,"nom":"Troubles au Berceau-de-l'Hiver","xp":575,"a":"Donova, arrêt 3","o":"Trouver Donova Snowden, à côté des sources chaudes du Berceau-de-l’Hiver."},
        {"id":6604,"nom":"Les Indomptables enragés","xp":650,"a":"Jaron, arrêt 2","o":"Parler à Jaron Stoneshaper, au village de Pluie-d’Etoiles."},
        {"id":969,"nom":"Que la chance soit avec vous","xp":6600,"t":"élite","o":"Collecter 10 Eclats cognegivre pour le sorcier-docteur Mau’ari à Long-guet."},
        {"id":97490,"nom":"Gare à la grêle","xp":6600,"t":"élite","r":56,"o":"Localisez un Géant appelé Vexegrêle dans les collines du sud du Berceau-de-l’Hiver et récupérez la mousse givrée qui pousse sur son corps."}]},
      {"x":52.1,"y":30.4,"lieu":"Village de Pluie-d’Étoiles","qui":"Wynd, Jaron","n":2,"quetes":[
        {"id":5244,"nom":"Les ruines de Kel'Theril","xp":575,"a":"Jaron, à côté","o":"Parler à Jaron Stoneshaper au village de Pluie-d’Etoiles"},
        {"id":5245,"nom":"Les Esprits troublés de Kel'Theril","xp":5800,"suite":1,"a":"Aurora, Maleterres de l’Est 46,16","o":"Utiliser la Pique de Jaron pour trouver les quatre Fragments de relique des Bien-nés. Les apporter à Aurora Skycaller dans les Maleterres de l’est."},
        {"id":4861,"nom":"Les Indomptables enragés","xp":3200,"a":"la caisse, arrêt 5","o":"Localiser le camp démoli et les fournitures de Jaron Stoneshaper, au sud du Berceau-de-l’Hiver."}]},
      {"x":31.3,"y":45.2,"via":[[52.6,35],[48,39.5],[38,41.8]],"lieu":"Sources chaudes","qui":"Donova Snowden","note":"L’eau de feu se ramasse sur les Tombe-hiver. La gelée se prend au chaudron, en Gangrebois : garde-la pour ton passage chez Gorn.","n":3,"quetes":[
        {"id":5082,"nom":"La menace des Tombe-hiver","xp":5800,"o":"Donova Snowden du Berceau-de-l’Hiver veut que vous tuiez 8 Guides, 8 Protecteurs et 8 Totémiques de la tribu Tombe-hiver."},
        {"id":4842,"nom":"Sources étranges","xp":5800,"o":"Suivre les instructions de Donova Snowden, puis faire un rapport."},
        {"id":5083,"nom":"L'eau de feu de Tombe-hiver","xp":2900,"suite":1,"o":"Apporter le Flacon d’eau de feu vide à Donova Snowden du Berceau-de-l’Hiver."},
        {"id":5084,"nom":"Corrompu","xp":4350,"a":"chaudron, Gangrebois 60,6","o":"Chercher un indice dans le camp des furbolgs Mort-bois, dans le nord de Gangrebois."},
        {"id":5085,"nom":"Gelée mystère","xp":4350,"suite":1,"o":"Aller faire un rapport de vos trouvailles à Donova Snowden."},
        {"id":5086,"nom":"Horreurs toxiques","xp":5800,"suite":1,"o":"Récolter 3 Gouttelettes d’Horreur toxique pour Donova Snowden au Berceau-de-l’Hiver."},
        {"id":5087,"nom":"Les messagers des Tombe-hiver","xp":6000,"suite":1,"o":"Trouver les Messagers Tombe-hiver et les empêcher de livrer leur cargaison au village Tombe-hiver."},
        {"id":5121,"nom":"Le grand chef Tombe-hiver","xp":6400,"t":"élite","suite":1,"o":"Donova Snowden du Berceau-de-l’Hiver veut que vous triomphiez du Grand chef Tombe-hiver."},
        {"id":5128,"nom":"Paroles du Grand Chef","xp":6400,"suite":1,"a":"Kelek, Gangrebois 51,82","o":"Rapporter le Journal mal écrit à Kelek Skykeeper dans le sud de Gangrebois."}]},
      {"x":27.7,"y":44.1,"lieu":"Wennzut Changeressort","qui":"sur la route des sources chaudes","n":4,"quetes":[
        {"id":92094,"nom":"Gnomes-fusées","xp":600,"a":"Fenwick, mont Hyjal 25,76","o":"Wennzut Changeressort a perdu de vue son frère Fenwick, qui flottait en parachute vers Hyjal. Cherchez l’endroit où il a pu atterrir."}]},
      {"x":59,"y":59.8,"via":[[34,42],[48,39.5],[53,34.8],[61,39.4],[64.2,47],[63.6,55]],"lieu":"Caisse endommagée","qui":"à ramasser au sol","n":5,"quetes":[
        {"id":4863,"nom":"Les Indomptables enragés","xp":3200,"a":"le chariot, arrêt 6","o":"Trouver le chariot saccagé de Jaron Stoneshaper."}]},
      {"x":62.2,"y":60.2,"lieu":"Chariot de Jaron, Ranshalla","qui":"au sol, puis Ranshalla","note":"Ranshalla se protège pendant son rituel.","n":6,"quetes":[
        {"id":4864,"nom":"Les Indomptables enragés","xp":6400,"a":"Jaron, arrêt 2","o":"Ramasser les Fournitures de Jaron dans la neige, puis trouver l’Indomptable qui a volé l’amulette dont Jaron a parlé."},
        {"id":4901,"nom":"Les gardiens de l'autel","xp":4800,"a":"Erelas, Rut’theran 55,92","o":"Protéger Ranshalla pendant qu’elle s’efforce de réactiver l’Autel d’Elune. Faire un rapport de vos découvertes à Erelas Ambersky, au village de Rut’theran."}]}]},
    {"id":"ursolan","titre":"Ursolan, en Azshara","niveau":"53-60","carte":"azshara","cadre":[32,7,74,42],"encart":"gangrebois","texte":"Le camp des Grumegueules, au nord d’Azshara, et ses deux suites. À faire avant le niveau 59 : les quêtes de niveau 53 rapportent ensuite un cinquième de moins. Garde le Repaire des Noiregueules pour la fin, un seul passage en termine trois.","arrets":[
      {"x":42,"y":38.9,"lieu":"Ruines d’Eldarath","qui":"Ekkal","note":"Les satyres sont à l’est, vers 59,22.","n":1,"quetes":[
        {"id":86746,"nom":"La menace legashi","xp":5250,"o":"Tuez 5 satyres, 5 voleurs et 5 prêtres noirs legashi pour Ekkal, dans les ruines d’Eldarath."},
        {"id":86752,"nom":"Rapport à Hurlerage","xp":525,"neutre":1,"suite":1,"a":"Hurlerage, arrêt 2","o":"Parlez au portier Hurlerage à Ursolan."}]},
      {"x":41.7,"y":20,"via":[[41.6,35],[43.6,28]],"lieu":"Ursolan","qui":"Hurlerage, Nok","n":2,"quetes":[
        {"id":86791,"nom":"Des éclaireurs noiregueules manquent à l’appel","xp":525,"neutre":1,"a":"Korsa, arrêt 5","o":"Trouvez l’unité de reconnaissance noiregueule près des camps legashi à l’est d’Ursolan."},
        {"id":92066,"nom":"Les ours jumeaux","xp":11300,"t":"donjon","neutre":1,"o":"Trouvez le totem d’Ursoc et le totem d’Ursol dans le repaire des Noiregueules, puis retournez voir le gardien du savoir Nok à Ursolan."}]},
      {"x":45.3,"y":22.3,"lieu":"Fourze","qui":"à l’est du camp","note":"Blizzard parle du rang Amical, d’autres sources de Neutre. S’il n’a rien pour toi, passe à Korsa, arrêt 5, et reviens à Amical.","n":3,"quetes":[
        {"id":86799,"nom":"Corruption envahissante","xp":525,"neutre":1,"a":"Claqueronces, à Ursolan","o":"Parlez à l’ancienne Claqueronces de la maladie de Fourze."}]},
      {"x":41.7,"y":20,"lieu":"Ursolan","qui":"Claqueronces","n":2,"quetes":[
        {"id":86804,"nom":"Une source improbable","xp":3950,"neutre":1,"a":"le chaudron, arrêt 4","o":"Trouvez un moyen d’obtenir de l’eau-de-feu des Legashi dans le campement Legashi."}]},
      {"x":57.7,"y":21,"lieu":"Chaudron legashi","qui":"au milieu du campement","n":4,"quetes":[
        {"id":86925,"nom":"Peine et trouble","xp":5250,"neutre":1,"o":"Obtenez une recette d’eau-de-feu des Legashi sur les satyres du campement Legashi."},
        {"id":86926,"nom":"Gangrefeu, brûle et chaudron, bouillonne","xp":5250,"neutre":1,"suite":1,"o":"Apportez 5 satyriennes et un gangregranule au chaudron legashi, dans le campement Legashi."},
        {"id":86927,"nom":"Course à l’eau-de-feu","xp":5250,"neutre":1,"suite":1,"a":"Claqueronces, à Ursolan","o":"Apportez l’eau-de-feu des Legashi à l’ancienne Claqueronces à Ursolan."}]},
      {"x":63,"y":21.5,"lieu":"Devant le bastion Legashi","qui":"Korsa","n":5,"quetes":[
        {"id":86777,"nom":"Le maître Trouilleffroi","xp":5250,"neutre":1,"o":"Tuez le maître Trouilleffroi, vers 60,25, et apportez son amulette à Korsa."},
        {"id":86792,"nom":"Décimer leurs troupes","xp":5450,"neutre":1,"o":"Tuez 6 agitateurs, 4 voleurs d’âmes et 2 canailles legashi pour Korsa, à l’extérieur du bastion Legashi."}]},
      {"x":66.6,"y":14.6,"lieu":"Dans le bastion","qui":"Graal","note":"C’est une escorte : dégage le chemin de la sortie avant de la lancer.","n":6,"quetes":[
        {"id":86796,"nom":"Je me tire, Satyre","xp":5450,"neutre":1,"a":"Korsa, arrêt 5","o":"Aidez Graal à s’échapper du bastion Legashi, puis informez Korsa à l’extérieur."}]},
      {"x":63,"y":21.5,"lieu":"Devant le bastion Legashi","qui":"Korsa","n":5,"quetes":[
        {"id":86797,"nom":"Retour auprès de Hurlerage","xp":525,"neutre":1,"a":"Hurlerage, à Ursolan","o":"Retournez voir le portier Hurlerage à Ursolan."}]},
      {"x":41.7,"y":20,"lieu":"Ursolan","qui":"Hurlerage, Claqueronces","n":2,"quetes":[
        {"id":86798,"nom":"Renforts grumegueules","xp":550,"neutre":1,"a":"Gorn, arrêt 7","o":"Parlez à Gorn le Borgne au repaire des Grumegueules et demandez-lui de fournir des renforts."},
        {"id":86812,"nom":"Transmuted Tincture","xp":3950,"neutre":1,"o":"Affaiblissez 3 coursiers Sabots-de-mousse ou tempêtueux Tête-tonnerre, puis utilisez la teinture de satyrienne sur eux."},
        {"id":86813,"nom":"Potential Panacea","xp":2650,"neutre":1,"suite":1,"a":"Claqueronces","o":"Administrez la panacée de Claqueronces à Fourze."}]},
      {"x":65.2,"y":2.7,"lieu":"Tunnel des Grumegueules","qui":"Gorn le Borgne, Kernda","encart":1,"note":"Saignegueule est au village de Gangrepatte, juste à côté, vers 63,8. Les totems tombent dès maintenant sur les Mort-bois et les Tombe-hiver : garde-les.","n":7,"quetes":[
        {"id":87346,"nom":"Le chef de clan Saignegueule","xp":5650,"neutre":1,"o":"Tuez le chef de clan Saignegueule et apportez sa masse à Gorn le Borgne au repaire des Grumegueules."},
        {"id":86814,"nom":"Contre-offensive noiregueule","xp":7050,"t":"élite","neutre":1,"suite":1,"a":"Hurlerage, arrêt 2","o":"Plantez la bannière de guerre des Grumegueules dans le bastion Legashi, en Azshara, vers 66,19. Tuez le prince Halanox et rapportez votre victoire au portier Hurlerage à Ursolan."},
        {"id":8470,"nom":"Le totem rituel des Mort-bois","xp":5650,"neutre":1,"o":"Apportez le totem rituel mort-bois à Kernda, dans le repaire des Grumegueules."},
        {"id":8471,"nom":"Le totem rituel des Tombe-hiver","xp":5800,"neutre":1,"o":"Apportez le totem rituel tombe-hiver à Kernda, dans le repaire des Grumegueules."}]},
      {"x":41.7,"y":20,"lieu":"Ursolan, puis le Repaire","qui":"Hurlerage, Unele","note":"Hurlerage n’a cette quête qu’après Contre-offensive noiregueule. Le collier d’Unele tombe dans le donjon, à partir de Neutre.","n":2,"quetes":[
        {"id":92065,"nom":"Récupération de l’héritage des Noiregueules","xp":13200,"t":"donjon","neutre":1,"o":"Apportez la tête de Varrox Mornesabot au portier Hurlerage à Ursolan."},
        {"id":92070,"nom":"Un souvenir perdu","xp":11300,"t":"donjon","neutre":1,"a":"Unele, 43,18","o":"Trouvez le propriétaire du collier de charmes ornés de plumes."}]}]},
    {"id":"sud","titre":"Hyjal, le sud","niveau":"55-56","carte":"hyjal","cadre":[33,52,89,97],"encart":"reflet","texte":"On sort de la gorge au sud-est. Suis la route vers l’ouest et prends d’abord le vol (55,83). Fais ensuite les trois camps. La suite d’ouverture part de Vélician et passe par Reflet-de-Lune : téléporte-toi, puis reviens en vol.","arrets":[
      {"x":75.3,"y":77.4,"lieu":"Rouage au sol","qui":"à ramasser au sol","n":1,"quetes":[
        {"id":94479,"nom":"Ça peut toujours servir","xp":575,"a":"Ketharas, arrêt 2","o":"Arpentez les contreforts Souillés à la recherche d’une personne intéressée par la pièce métallique que vous avez trouvée."}]},
      {"x":73.3,"y":81.8,"lieu":"Ermitage de Ketharas","qui":"Ketharas","n":2,"quetes":[
        {"id":95568,"nom":"Les graines d’une nouvelle saison","xp":4350,"o":"Récoltez 10 graines non corrompues pour Ketharas."},
        {"id":95569,"nom":"Une lueur d’espoir pour les oisillons","xp":5800,"o":"Sauvez 12 œufs de chouette d’Hyjal et apportez-les à Ketharas."},
        {"id":93759,"nom":"Les trésors de la nature","xp":4350,"suite":1,"o":"Récupérez 2 tranches de venaison d’Hyjal sur des cerfs d’Hyjal non corrompus et 6 tubercules-flèches écarlates pour le ragoût de l’ermite."},
        {"id":93747,"nom":"Que la violence s’efface dans la verdure","xp":1450,"suite":1,"o":"Plantez les graines enchantées près de la baliste abîmée, de la catapulte abîmée et de la machine volante abîmée."},
        {"id":95611,"nom":"Les rites du respect","xp":1450,"suite":1,"o":"Enterrez les restes au sanctuaire de Ketharas."},
        {"id":90487,"nom":"Alliés anciens","xp":575,"suite":1,"a":"Fraxinus, arrêt 3","o":"Dirigez-vous vers l’ouest en quittant la grotte de l’ermite. Vous trouverez un avant-poste des anciens et des dryades sur les premières pentes du mont Hyjal."},
        {"id":96796,"nom":"Atelier dans les bois","xp":575,"a":"Kaylaena, boucle du centre","o":"Apportez la pièce détachée à la bricoleuse du nom de Kaylaena dans la partie basse d’Hyjal."}]},
      {"x":54.2,"y":84.3,"lieu":"Avant-poste des anciens","qui":"Hyacinthe, Fraxinus, Thylaen","note":"Le maître de vol est juste au-dessus (55,83).","n":3,"quetes":[
        {"id":91754,"nom":"Pour une poignée de terre","xp":2900,"o":"Récupérez 6 échantillons de sol non corrompu autour des contreforts du mont Hyjal."},
        {"id":91755,"nom":"Massifs élagués","xp":5800,"o":"Récupérez 12 feuilles verdoyantes sur des massifs corrompus dans les contreforts du mont Hyjal."},
        {"id":91770,"nom":"Érosion d’écorce","xp":575,"suite":1,"o":"Appliquez le cataplasme sur Fraxinus."},
        {"id":92959,"nom":"Les anciens mourants","xp":7300,"t":"élite","suite":1,"o":"Traquez et abattez l’ancien corrompu Fracécorce, puis plantez une graine dans ses restes."},
        {"id":95766,"nom":"Une prodigieuse amie à plumes","xp":575,"suite":1,"a":"le Corbeau, arrêt 4","o":"Trouvez l’étrange oiseau des terres corrompues du versant sud-ouest."},
        {"id":91923,"nom":"Celastrus l’Amer","xp":7550,"t":"élite","o":"Trouvez Celastrus l’Amer et détruisez-le, puis retournez voir Thylaen avec sa fronde brisée."}]},
      {"x":48.3,"y":85.7,"lieu":"Corbeau curieux","qui":"Corbeau curieux","n":4,"quetes":[
        {"id":95317,"nom":"Prise de notes","xp":6000,"o":"Trouvez 12 notes d’expérience sur les cendres gangrenées."},
        {"id":96262,"nom":"Pommes de pin piquantes","xp":4500,"suite":1,"o":"Ramassez 10 pommes de pin piquantes aux pieds d’arbres sains."},
        {"id":95316,"nom":"La méthode expérimentale","xp":6000,"suite":1,"o":"Utilisez les pommes de pin pour détruire les postes de travail du Règne des cendres."},
        {"id":95380,"nom":"Une source prolifique","xp":6000,"o":"Récoltez 8 limons de gelée gangrenée."},
        {"id":95320,"nom":"Une curieuse question","xp":600,"a":"Gangrechique, arrêt 5","o":"Trouvez le démon emprisonné."},
        {"id":91881,"nom":"Le poste ouest","xp":600,"suite":1,"a":"Sefira, boucle de l’ouest","o":"Rencontrez Sefira Semperéclat à l’avant-poste."}]},
      {"x":49.3,"y":77.2,"lieu":"Gangrechique","qui":"camp du Règne des cendres","n":5,"quetes":[
        {"id":95318,"nom":"Un goût de cendre","xp":6000,"o":"Tuez 12 acolytes des cendres."},
        {"id":95319,"nom":"Collection cristalline","xp":6000,"suite":1,"o":"Récupérez 8 cristaux de gelée gangrenée et 1 cristal de gelée gangrenée immaculé."},
        {"id":95378,"nom":"Les têtes de l’hydre","xp":6200,"suite":1,"o":"Récupérez les ossements de Frezzlie Popsiffle, Tyaeha Noirserment et Dazka Noirsommeil."},
        {"id":95379,"nom":"Une si douce vengeance","xp":6200,"o":"Tuez Brashann Mornesombre et fouillez son corps pour trouver sa pierre d’âme."},
        {"id":96435,"nom":"Une fin de circonstance","xp":625,"suite":1,"a":"le tas d’os, arrêt 6","o":"Jetez les ossements des démonistes dans le tas d’os près des flaques de gelée."},
        {"id":96322,"nom":"Une si amère vengeance","xp":7750,"suite":1,"a":"le Corbeau, arrêt 4","o":"Parlez à Gangrechique."}]},
      {"x":40.7,"y":80.2,"lieu":"Tas d’os","qui":"à toucher au sol","n":6,"quetes":[
        {"id":96255,"nom":"Amalgame de moelle","xp":7750,"t":"élite","a":"Gangrechique","o":"Tuez la gelée gangrecendre éveillée."}]},
      {"x":36.7,"y":78.2,"lieu":"Vélician","qui":"début de la suite d’ouverture","n":7,"quetes":[
        {"id":96321,"nom":"Le dieu mourant","xp":625,"a":"le Corbeau","o":"Trouvez quelqu’un sur le mont Hyjal qui pourrait être intéressé par le bâton diffusant une faible lueur."},
        {"id":96131,"nom":"Vieux débris et vieil ami","xp":625,"suite":1,"a":"Ketharas","o":"Apportez la branche diffusant une faible lueur à Ketharas."},
        {"id":92612,"nom":"De l’aide de Reflet-de-Lune","xp":625,"suite":1,"a":"Dendrite, Reflet-de-Lune","o":"Rendez-vous à Havrenuit à Reflet-de-Lune et demandez l’aide de Dendrite Brasétoile de la part de Ketharas."}]},
      {"x":56.2,"y":30.5,"lieu":"Dendrite et Orokai","qui":"Reflet-de-Lune","encart":1,"n":8,"quetes":[
        {"id":96209,"nom":"Orokai l’ancien","xp":625,"a":"Orokai","o":"Allez voir Orokai à Reflet-de-Lune."},
        {"id":95006,"nom":"Puissance dérobée","xp":625,"suite":1,"a":"Dendrite","o":"Quand vous le souhaiterez, parlez à Orokai afin de découvrir ce qu’il a appris grâce à la branche diffusant une faible lueur."},
        {"id":93773,"nom":"Le Pacte","xp":3100,"suite":1,"a":"Ketharas","o":"Faites votre rapport à Ketharas, au mont Hyjal."}]},
      {"x":73.3,"y":81.8,"n":2,"lieu":"Retour chez Ketharas","qui":"après Le Pacte","quetes":[
        {"id":92171,"nom":"Prendre de la hauteur","xp":625,"a":"Omnuron, boucle du centre","o":"Rendez-vous au sanctuaire d’Aviana au mont Hyjal et cherchez le seigneur du ciel Omnuron pour lui demander de l’aide."},
        {"id":96930,"nom":"La corneille capricieuse","xp":625,"a":"le Corbeau","o":"Retournez voir le corbeau curieux."}]},
      {"x":48.3,"y":85.7,"n":4,"lieu":"Retour au Corbeau","qui":"après La corneille capricieuse","quetes":[
        {"id":96931,"nom":"En haut de la montagne","xp":625,"a":"Jereman, boucle du centre","o":"Touchez l’effigie de la corneille située sur le pont surplombant le Berceau de la tranquillité pour invoquer la déesse sauvage, Jereman."}]}]},
    {"id":"centre","titre":"Hyjal, le centre","niveau":"56","carte":"hyjal","cadre":[33,37,69,71],"texte":"Le sanctuaire d’Aviana, sur sa corniche, puis Jereman, qui envoie vers les dieux sauvages de l’ouest et du nord.","arrets":[
      {"x":60.2,"y":61.4,"lieu":"Atelier des contreforts","qui":"Kaylaena Murmeprintemps","note":"Un aller-retour à Long-guet : en vol, depuis les contreforts (55,83).","n":1,"quetes":[
        {"id":92594,"nom":"Bois d’allumage","xp":4350,"o":"Détruisez 15 massifs corrompus pour Kaylaena Murmeprintemps à l’atelier des contreforts Souillés."},
        {"id":92008,"nom":"Pièces de premier choix","xp":2900,"a":"Nami, Long-guet 61,37","o":"Récupérez la commande de pièces détachées de Kaylaena Murmeprintemps auprès de Numi, à Long-Guet."},
        {"id":92009,"nom":"Cargaison délicate","xp":5800,"suite":1,"o":"Transportez délicatement la caisse de pièces et de babioles jusqu’à Kaylaena Murmeprintemps au mont Hyjal."},
        {"id":92011,"nom":"Fouille de débris","xp":6200,"suite":1,"o":"Fouillez les restes de la base de la Horde et récupérez 5 câbles effilochés, 5 morceaux de ferraille et 5 excréments calcifiés pour Kaylaena."},
        {"id":92328,"nom":"Ingénierie de siège","xp":1450,"suite":1,"o":"Tournez les deux engrenages et connectez les deux terminaux de batterie de chaque côté du lanceur de glaives de Kaylaena."},
        {"id":92329,"nom":"Tambour de guerre","xp":8300,"t":"élite","suite":1,"o":"Allez à la crête au sud de l’atelier de Kaylaena et trouvez un moyen bruyant d’attirer Ghansurok la chimère pour l’attaquer."}]},
      {"x":54.4,"y":63.9,"lieu":"Sanctuaire d’Aviana","qui":"Omnuron, Phoebe","n":2,"quetes":[
        {"id":91883,"nom":"La lance du seigneur du ciel","xp":4800,"o":"Tuez Zarrat Aile-de-ver et rendez sa lance à Omnuron."},
        {"id":92500,"nom":"Un morceau de ciel","xp":625,"a":"Ketharas","o":"Trouvez le Joyau de l’horizon dans les nids de harpie aile-de-ver au mont Hyjal et apportez-le à Ketharas."},
        {"id":96252,"nom":"Trésors ternis","xp":3100,"o":"Récupérez 8 bracelets hauteplumes ternis dans les nids des Harpies ailes-de-ver."},
        {"id":92147,"nom":"Requête hauteplume","xp":6200,"o":"Tuez 18 harpies ailes-de-ver sur le mont Hyjal et rapportez leurs plumes à Phoebe Hauteplume."}]},
      {"x":48.6,"y":56.3,"lieu":"Pousse corrompue","qui":"à ramasser au sol","n":3,"quetes":[
        {"id":96296,"nom":"Corruption fétide","xp":4650,"a":"Phoebe, arrêt 2","o":"Trouvez et enlevez 6 nœuds corrompus des arbres avoisinants."}]},
      {"x":42.1,"y":52.1,"lieu":"Lisbael Hauteplume","qui":"Lisbael","n":4,"quetes":[
        {"id":96145,"nom":"Par-delà ailes et griffes","xp":625,"a":"Phoebe, arrêt 2","o":"Retrouvez Phoebe Hauteplume au sanctuaire d’Aviana."}]},
      {"x":41.6,"y":45.6,"lieu":"Berceau de la tranquillité","qui":"Jereman","note":"Touche l’effigie de la corneille, sur le pont.","n":5,"quetes":[
        {"id":96939,"nom":"L’équilibre entre la vie et la mort","xp":625,"a":"Marrosis, boucle de l’ouest","o":"Parlez au dieu sauvage Marrosis."},
        {"id":96978,"nom":"Venaison violente","xp":600,"a":"Kala’th, boucle de l’ouest","o":"Parlez au dieu sauvage Kala’th."},
        {"id":96964,"nom":"Une créature intelligente","xp":650,"a":"Renalard, boucle du nord","o":"Parlez au dieu sauvage Renalard."}]}]},
    {"id":"terrier","titre":"Hyjal, le terrier Peau-d’écorce","niveau":"56-57","carte":"hyjal","cadre":[11,64,37,88],"texte":"La tribu est hostile au début : n’attaque personne et commence par Brerufa, à l’entrée. Ensuite, tout se prend dans le même terrier.","arrets":[
      {"x":20.6,"y":71.6,"lieu":"Entrée de la vallée","qui":"Brerufa","n":1,"quetes":[
        {"id":93952,"nom":"L’équilibre par la force","xp":4500,"o":"Éliminez 9 garde-tanière mort-bois et retournez voir Brerufa"},
        {"id":92111,"nom":"Des amis et des fourrures","xp":600,"suite":1,"a":"Osi, dans le terrier","o":"Entrez dans le terrier des Peau-d’écorce et trouvez la Furbolg qu’ils nomment Osi."}]},
      {"x":21.4,"y":79.2,"lieu":"Terrier Peau-d’écorce","qui":"Osi, les anciens, Thobon, Suma, Dala, Fennar","note":"Les cinq dernières s’ouvrent au fil des autres.","n":2,"quetes":[
        {"id":93831,"nom":"Confiture patte-douce","xp":4500,"o":"Cueillez 30 baies des ours sur le mont Hyjal et retournez voir Osi Patte-de-brume."},
        {"id":91697,"nom":"Rencontre avec les anciens","xp":600,"suite":1,"a":"l’ancienne Patte-de-brume","o":"Trouvez et parlez à l’ancienne Patte-de-brume et l’ancien Parlepin dans le terrier des Peau-d’écorce"},
        {"id":93827,"nom":"Protections balayées par le vent","xp":6200,"suite":1,"o":"Récupérez 16 amulette enchantée de harpie et retournez voir Thobon Griffesève."},
        {"id":93825,"nom":"Bénédictions liées par l’écorce","xp":6000,"o":"Récoltez 12 touffes de mousse voile-de-lune et retournez voir Suma Crin-de-mousse."},
        {"id":93826,"nom":"Semer la mort au bois","xp":6000,"a":"l’ancien Parlepin","o":"Triomphez de 8 totémiques mort-bois et de 8 soigne-gangrène mort-bois avant de retourner voir l’ancien Parlepin."},
        {"id":93834,"nom":"Les hannetons fouisseurs","xp":3000,"o":"Rapportez 10 morceaux de hannetons fouisseurs à Dala Clairegueule."},
        {"id":93828,"nom":"Les herbes du creux","xp":3000,"o":"Récoltez 10 lots d’herbes séchées suspendues dans la tanière des Peau-d’écorce et rapportez-les à Fennar Crin-de-mousse."},
        {"id":93830,"nom":"L’eau d’Hyjal","xp":3000,"o":"Remplissez l’outre que vous a donné Fennar Crin-de-mousse à la mare devant la tanière des Furbolgs mort-bois."},
        {"id":95273,"nom":"L’eau d’Hyjal","xp":6400,"t":"élite","suite":1,"o":"Versez le tonique de purification peau-d’écorce que Fennar Crin-de-mousse vous a donné dans l’eau au fond de la tanière des Mort-bois."},
        {"id":94504,"nom":"Débuts chez les Peau-d’écorce","xp":3000,"o":"Améliorez votre réputation auprès du terrier des Peau-d’écorce jusqu’au niveau Neutre."},
        {"id":96666,"nom":"Amitié de terrier","xp":3000,"o":"Améliorez votre réputation auprès du terrier des Peau-d’écorce jusqu’au niveau Amical."},
        {"id":93833,"nom":"Sagesse corrompue","xp":4500,"o":"Rapportez 5 corps de chouette à l’ancien Parlepin dans le terrier des Peau-d’écorce sur Hyjal."},
        {"id":95107,"nom":"Cri-Puissant des profondeurs","xp":4650,"o":"Tuez le chef Cri-Puissant et rapportez son bâton à l’ancien Parlepin dans le terrier des Peau-d’écorce."},
        {"id":95108,"nom":"Mixture mystique","xp":4650,"o":"Tuez 2 mystiques du trépas mort-bois et détruisez 2 chaudrons mort-bois dans leur tanière."},
        {"id":93832,"nom":"Briser les gardiens de pierre","xp":4650,"o":"Détruisez 6 gargouilles factionnaires éternels dans la base de l’Alliance en ruines dans les niveaux supérieurs d’Hyjal, puis retournez voir l’ancienne Patte-de-brume."}]},
      {"x":25.3,"y":75.9,"lieu":"Fenwick, les gnomes-fusées","qui":"Fenwick Changeressort","note":"Après Gnomes-fusées, pris au Berceau-de-l’Hiver.","n":3,"quetes":[
        {"id":92702,"nom":"Embranchement","xp":575,"o":"Trouvez une branche assez solide pour pouvoir atteindre Fenwick Changeressort."},
        {"id":92064,"nom":"Tombé de l’arbre","xp":575,"suite":1,"o":"Cassez la branche pour libérer Fenwick Changeressort."},
        {"id":96559,"nom":"Livraison de ravitaillement","xp":3000,"suite":1,"o":"Localisez le kit de survie de pilote de Fenwick Changeressort."},
        {"id":93383,"nom":"Contenu sous pression","xp":1500,"suite":1,"o":"Patientez pour ouvrir le kit de survie personnel en toute sécurité."}]}]},
    {"id":"ouest","titre":"Hyjal, l’ouest","niveau":"57-58","carte":"hyjal","cadre":[4,34,48,71],"texte":"La plus grosse boucle. Sylvancienne d’abord, puis le tour du Repos du deuil avec le vétéran, et les dieux sauvages au nord-est.","arrets":[
      {"x":18.7,"y":61.9,"lieu":"Eluneth","qui":"Eluneth","n":1,"quetes":[
        {"id":90865,"nom":"Les ruines ont des yeux","xp":6200,"o":"Récupérez 8 yeux guetteurs pour Eluneth."}]},
      {"x":15.6,"y":54.7,"lieu":"Sefira Semperéclat","qui":"Sefira","n":2,"quetes":[
        {"id":92449,"nom":"Le Fléau, c’est fini","xp":6200,"o":"Éliminez 3 soldats oubliés et 12 voraces écorcheurs."},
        {"id":90750,"nom":"Du travail, encore du travail ?","xp":550,"suite":1,"a":"Daythor, arrêt 3","o":"Allez dire au paysan que le travail est fait."},
        {"id":92591,"nom":"Mort de chez mort","xp":6400,"r":57,"o":"Utilisez la torche de survivant sur le tas d’os, puis récupérez l’amulette de réanimation."},
        {"id":91688,"nom":"Au sommet d’Éternité","xp":650,"a":"Thisalee, au sommet","o":"Rendez-vous au sommet d’Éternité et parlez du village de survivants aux druides."}]},
      {"x":15.6,"y":51,"lieu":"Sylvancienne","qui":"Daythor, Hnaz, Trigg","n":3,"quetes":[
        {"id":95218,"nom":"Toujours pareil","xp":575,"a":"Sefira","o":"Parlez à Sefira Semperéclat."},
        {"id":96077,"nom":"L’anneau de Belle","xp":6200,"a":"Michelle Belle, Maleterres de l’Ouest 43,66","o":"Apportez l’anneau à Michelle Belle à l’auberge de la Fierté du lion, dans la forêt d’Elwynn."},
        {"id":92433,"nom":"Un menu digne de ce nom","xp":3000,"o":"Apportez 6 mini-burgers de cerf savoureux à Hnaz Bourdeflame, à Sylvancienne."},
        {"id":95027,"nom":"Vol de plumes","xp":6000,"o":"Rendez-vous au sud dans la vallée et collectez des plumes de chouettes dans leurs nids."},
        {"id":91564,"nom":"Réparations improvisées","xp":3000,"o":"Apportez 2 caisses en mithril et 1 trousse de réparation mécanique à Hnaz Bourdeflame."},
        {"id":92189,"nom":"Aie guise","xp":4500,"o":"Apportez 2 pierres à aiguiser denses et 2 silex à aiguiser denses à Trigg Main-de-fer, à Sylvancienne, sur le mont Hyjal."}]},
      {"x":8.8,"y":46.5,"lieu":"Fourreau brodé","qui":"au sol, puis le vétéran","note":"Vient de Ne restons pas ici, arrêt 5.","n":4,"quetes":[
        {"id":96550,"nom":"Rappel du combat","xp":1550,"o":"Utilisez le fourreau brodé pour parler au vétéran et découvrir son histoire au surplomb de Sylvancienne."},
        {"id":92101,"nom":"L’élévation par l’héritage","xp":6200,"suite":1,"a":"gravure, 32,24","o":"Trouvez les marques laissées par le vétéran de la Troisième guerre au pied de la Grande élévation."},
        {"id":93510,"nom":"Souvenirs éveillés","xp":6200,"suite":1,"a":"ancre, arrêt 8","o":"Trouvez l’ancre du lac Placide, évoquée dans les souvenirs d’enfance du vétéran."}]},
      {"x":22.8,"y":55.7,"lieu":"Vétéran de la Troisième guerre","qui":"le vétéran","n":5,"quetes":[
        {"id":92100,"nom":"Ne restons pas ici","xp":4650,"a":"le fourreau, arrêt 4","o":"Trouvez le fourreau du vétéran de la Troisième guerre près de Sylvancienne."}]},
      {"x":22.5,"y":48.6,"lieu":"Sépulture profanée","qui":"à ramasser au sol","n":6,"quetes":[
        {"id":90702,"nom":"Sépulture profanée","xp":6200,"a":"Sefira, arrêt 2","o":"Fouillez les environs à la recherche du contenu de la sépulture."}]},
      {"x":27.2,"y":50.5,"lieu":"Marrosis et le vétéran","qui":"Marrosis, le vétéran","n":7,"quetes":[
        {"id":96957,"nom":"Reposer ses vieux os","xp":4650,"o":"Récoltez 20 os blanchis par le soleil."},
        {"id":92317,"nom":"Vie volée","xp":4650,"a":"Ketharas","o":"Obtenez une goutte de vie volée sur des créatures du Fléau dans les ruines du mont Hyjal, puis retournez voir Ketharas."},
        {"id":93567,"nom":"La boucle est bouclée","xp":3100,"r":56,"o":"Écoutez l’histoire du vétéran de la Troisième guerre au canon brisé de Repos du deuil."},
        {"id":96558,"nom":"Un soldat apaisé","xp":8300,"t":"élite","r":56,"suite":1,"o":"Récupérez la cache de combat enfouie sur le mont Hyjal."},
        {"id":96561,"nom":"Dernières volontés","xp":3300,"r":56,"suite":1,"o":"Trouvez l’étang de pêche situé près de la scierie de l’Alliance en ruines au Berceau de la tranquillité."}]},
      {"x":30.7,"y":57.7,"lieu":"Ancre et matriarche","qui":"le vétéran, la matriarche","n":8,"quetes":[
        {"id":93551,"nom":"Éloge","xp":6200,"a":"le vétéran, arrêt 7","o":"Utilisez le fourreau brodé pour retrouver le vétéran de la Troisième guerre au mont Hyjal, près du canon brisé du Repos du deuil."},
        {"id":91698,"nom":"L’évasion des Peau-d’écorce","xp":4650,"o":"Récupérez une clé mort-bois sur un gardien mort-bois et retournez à la cage des Peau-d’écorce."},
        {"id":91696,"nom":"La saison est ouverte","xp":6200,"suite":1,"a":"Brerufa","o":"Escortez la matriarche peau-d’écorce hors de la tanière des Mort-bois et retournez au terrier des Peau-d’écorce."}]},
      {"x":32.9,"y":54.3,"lieu":"Galvinquam Feuilsyre","qui":"Galvinquam","n":9,"quetes":[
        {"id":96979,"nom":"Sacré rafraîchissement","xp":1500,"r":56,"o":"Remplissez la goudre de Galvinquam Feuilsyre à la cascade un peu plus loin."},
        {"id":96991,"nom":"Assistance d’expédition","xp":4800,"r":56,"suite":1,"a":"Marn, au sommet","o":"Apportez les affaires de Galvinquam à Marn Eucorne au sommet."}]},
      {"x":31.4,"y":50.3,"lieu":"Shalla’kal","qui":"Shalla’kal","n":10,"quetes":[
        {"id":93615,"nom":"Chatons filous et félins chafouins","xp":4500,"o":"Trouvez les chatons de Shalla’kal sur les terres du mont Hyjal."}]},
      {"x":28.6,"y":43.1,"lieu":"Kala’th","qui":"Kala’th","n":11,"quetes":[
        {"id":93617,"nom":"Proies et prédateurs","xp":3000,"o":"Dissuadez les cerfs d’agir en prédateurs."}]}]},
    {"id":"nord","titre":"Hyjal, le nord","niveau":"57-59","carte":"hyjal","cadre":[28,17,69,54],"texte":"Dae’gun et ses démons, niveau 59. La fin de la suite de Dillas passe par Hurlevent : garde-la pour ton prochain voyage dans l’Est.","arrets":[
      {"x":31.9,"y":24.5,"lieu":"Gravure","qui":"le vétéran","n":1,"quetes":[
        {"id":92102,"nom":"Éloge","xp":6200,"a":"le vétéran, boucle de l’ouest","o":"Utilisez le fourreau brodé pour retrouver le vétéran de la Troisième guerre au mont Hyjal, près du canon brisé du Repos du deuil."}]},
      {"x":43.7,"y":32.2,"lieu":"Elaena et Barbe-Flétrie","qui":"Elaena, Barbe-Flétrie","n":2,"quetes":[
        {"id":92960,"nom":"Essence éphémère siphonnée","xp":6400,"o":"Récupérez 6 essences éphémères pour Elaena Murmevent."},
        {"id":96003,"nom":"À bas la malveillance","xp":6600,"suite":1,"o":"Utilisez l’œil d’influence infinie sur Bethra’zel et Mazzotripe pour siphonner leur puissance avant de leur porter un coup fatal."},
        {"id":96025,"nom":"À vol d’oiseau","xp":650,"suite":1,"a":"Thisalee, au sommet","o":"Retrouvez l’amie d’Elaena au sommet d’Hyjal."},
        {"id":95793,"nom":"Juguler la vague de démons","xp":6400,"o":"Tuez 12 gangregardes sentinelles à Dae’gun."}]},
      {"x":43.9,"y":37.7,"lieu":"Johun « Uppercut » Dillas","qui":"Dillas","n":3,"quetes":[
        {"id":92015,"nom":"Barrage de mouffettes","xp":1450,"o":"Chassez les mouffettes autour de l’équipement de Johun sans les tuer."},
        {"id":92014,"nom":"Renardière","xp":6000,"suite":1,"o":"Rapportez 9 queues de renards feuillerousses à Johun « Uppercut » Dillas sur Hyjal."},
        {"id":96992,"nom":"Rapprovisionnement","xp":3000,"suite":1,"o":"Fouillez les bâtiments calcinés du Berceau de la tranquillité pour trouver 6 supports en métal et 30 clous, puis retournez voir Johun « Uppercut » Dillas sur Hyjal."},
        {"id":92593,"nom":"Avalanche de corruption","xp":3200,"suite":1,"o":"Entrez dans Dae’gun et localisez un poste d’observation en hauteur, puis retournez faire votre rapport à Johun."},
        {"id":96494,"nom":"Tempête en formation","xp":650,"suite":1,"o":"Repérez le point de renfort noirépine à l’entrée du sommet d’Hyjal."},
        {"id":96529,"nom":"L’offre de Shaw","xp":6400,"suite":1,"a":"Mathias Shaw, Hurlevent 79,71","o":"Apportez les renseignements noirépines à maître Mathias Shaw à Hurlevent."},
        {"id":96676,"nom":"Desceller le Pacte noirépine","xp":8050,"suite":1,"o":"Apportez l’équipement de l’Alliance à Johun « Uppercut » Dillas sur Hyjal."}]},
      {"x":49.3,"y":32.7,"lieu":"Yashiro","qui":"Yashiro","n":4,"quetes":[
        {"id":96959,"nom":"Les feux de joie des maîtres-lames","xp":3200,"r":56,"o":"Allumez les deux feux de joie à Dae’gun et retournez voir Yashiro."},
        {"id":96983,"nom":"La marche du vent de Yashiro","xp":8300,"t":"élite","r":56,"suite":1,"o":"Frayez-vous un chemin à travers Dae’gun avec Yashiro."}]},
      {"x":63.3,"y":25.9,"lieu":"Maerion Thaelemaches","qui":"Maerion","n":5,"quetes":[
        {"id":97009,"nom":"La détresse de Maerion","xp":6400,"r":56,"o":"Apportez 12 pointes de gangrechiens à Maerion Thaelemaches à Dae’gun."},
        {"id":97010,"nom":"Vengeance aveugle","xp":3200,"r":56,"suite":1,"o":"Grimpez au sommet de la tour des mages et lancez un éclat de rune explosive pour indiquer à Maerion Thaelemaches de lancer son attaque contre les démons."}]},
      {"x":60,"y":49.3,"lieu":"Renalard","qui":"Renalard","n":6,"quetes":[
        {"id":92335,"nom":"Les cendres de l’ascension de la Légion","xp":1600,"a":"Ketharas","o":"Allez chercher une pincée de cendres d’Azgalor dans les ruines de Dae’gun, au mont Hyjal."},
        {"id":96971,"nom":"Plus rusé qu’un démon","xp":4800,"o":"Récupérez 8 paquets de fournitures abandonnées."}]}]},
    {"id":"sommet","titre":"Hyjal, le sommet","niveau":"58-60","carte":"hyjal","cadre":[57,21,93,55],"texte":"Au pied de l’arbre-monde. Le second vol est chez Fayran. Six quêtes d’élite ici : trouve un ou deux partenaires et fais-les d’affilée.","arrets":[
      {"x":69,"y":50.3,"lieu":"Camp de Tiala","qui":"Tiala, Thisalee","note":"Les trois premières suivent Le bâton de la montagne, donné par Ketharas une fois Vie volée, Les cendres et Un morceau de ciel rendus.","n":1,"quetes":[
        {"id":92169,"nom":"L’heure est à la vengeance","xp":8050,"t":"élite","o":"Utilisez le bâton de la montagne sur 10 membres du Pacte noirépine au sommet d’Éternité afin de lever leurs protections, puis éliminez-les."},
        {"id":92833,"nom":"La chute de Ve’han","xp":8300,"t":"élite","suite":1,"o":"Utilisez le bâton de la montagne pour priver Ve’han Poigneserre du pouvoir qu’il a volé, puis éliminez-le."},
        {"id":93848,"nom":"Un excellent travail","xp":6600,"suite":1,"a":"Ketharas","o":"Retournez voir Ketharas et informez-le de ce qui s’est passé au sommet d’Éternité."},
        {"id":99670,"nom":"Retournez voir Jereman","xp":650,"a":"Jereman","o":"Retournez voir Jereman au Berceau de la tranquillité."},
        {"id":93407,"nom":"Une épine dans la patte","xp":6600,"r":57,"o":"Trouvez des graines d’épineux dans les forêts du sommet du mont Hyjal et rapportez-les à Tiala Blanchetête."},
        {"id":93547,"nom":"Une solution épineuse","xp":1700,"r":57,"suite":1,"o":"Semez des graines d’épineux près de l’auberge, de la tour de stockage et du groupe d’arbres du camp des druides loyalistes."},
        {"id":93127,"nom":"Sentinelles du sommet","xp":4950,"o":"Réactivez les pierres sentinelles au nord, à l’ouest et au sud de la zone occupée par les adeptes de la secte noirépine."},
        {"id":93584,"nom":"Dissolution du culte","xp":6600,"r":56,"o":"Tuez 10 adeptes noirépines et 10 sectateurs marqués par la nature."},
        {"id":96303,"nom":"Brume du souvenir","xp":3300,"suite":1,"o":"Utilisez la branche enchantée pour libérer 5 feux follets près de Nordrassil."}]},
      {"x":73.3,"y":81.8,"lieu":"Ketharas, au sud","qui":"Ketharas","hors":1,"quetes":[
        {"id":90647,"nom":"Le bâton de la montagne","xp":6000,"a":"Tiala, arrêt 1","o":"Apportez le bâton de la montagne à Tiala Blanchetête, au sommet d’Éternité."}]},
      {"x":70.8,"y":51.4,"lieu":"Rhylin et Sebelia","qui":"Rhylin, Sebelia","note":"La dernière donne un sac de 18 emplacements.","n":2,"quetes":[
        {"id":93422,"nom":"Obscurcissement noirépine","xp":8300,"t":"élite","o":"Tuez la messagère noirépine et emparez-vous du message qu’elle porte."},
        {"id":93197,"nom":"Rétablissement des communications","xp":3100,"r":56,"a":"Vizzie, Long-guet 61,39","o":"Remettez les paquets de lettres de Sebelia du camp du sommet du mont Hyjal à l’aubergiste Vizzie à Long-Guet."},
        {"id":93406,"nom":"Livraison décongelée","xp":4350,"r":56,"suite":1,"o":"Trouvez 4 lettres manquantes dans les collines au nord de Long-Guet et rapportez-les à l’aubergiste Vizzie."},
        {"id":93269,"nom":"Des lettres au sommet","xp":625,"r":56,"suite":1,"o":"Apportez le courrier de Long-Guet à l’aubergiste Sebelia au sommet du mont Hyjal."}]},
      {"x":68.7,"y":47,"lieu":"Toron et Marn","qui":"Toron, Marn","n":3,"quetes":[
        {"id":92533,"nom":"Outils corrompus","xp":6600,"r":56,"o":"Récupérez un kriss de ritualiste maléfique ainsi qu’un bâton en écorce noueuse recourbé des sectateurs noirépines."},
        {"id":92017,"nom":"Vents purificateurs","xp":4800,"r":56,"o":"Obtenez 5 grandes plumes d’hippogriffe et 3 poils de chimère huileux pour Marn."},
        {"id":96302,"nom":"Absolution totale","xp":3300,"r":56,"suite":1,"o":"Prenez l’encens de Marn et laissez la fumée purifier l’air à proximité de la dépouille d’Archimonde."},
        {"id":92016,"nom":"Examen radiculaire","xp":3300,"r":56,"suite":1,"o":"Entrez dans le Puits d’éternité et examinez les racines de Nordrassil."},
        {"id":96301,"nom":"Expurgation et conséquences","xp":1650,"suite":1,"o":"Entrez dans le Puits d’éternité et observez ses effets sur le cœur dégoulinant de venin."}]},
      {"x":68.6,"y":44.2,"lieu":"Fayran Elthas, le vol","qui":"Fayran","note":"Après Tambour de guerre, Outils corrompus et Une épine dans la patte.","n":4,"quetes":[
        {"id":93444,"nom":"L’appât et la bête","xp":8300,"t":"élite","r":56,"o":"Tuez un sabre-de-nuit gardien. Avec sa carcasse, appâtez Ghansurok vers l’extrémité nord du pic et abattez-la. Revenez avec le cœur de la chimère."}]},
      {"x":76.9,"y":35.4,"lieu":"Étagère","qui":"au sol, près de l’arbre","n":5,"quetes":[
        {"id":93521,"nom":"Le provocateur des dieux","xp":1700,"r":57,"a":"Tiala, arrêt 1","o":"Rapportez les notes de recherche de Ve’han à Tiala Blanchetête."}]}]},
    {"id":"noiregueule","titre":"Repaire des Noiregueules","niveau":"55-60","carte":"azshara","donjon":1,"finie":"2026-12-29","texte":"Les quêtes du donjon qui ne demandent aucun rang. Les trois autres sont dans la boucle d’Ursolan, dès Neutre.","arrets":[
      {"x":11.8,"y":78.3,"lieu":"Halte de Talrendis","qui":"Commandante Chantevrai","note":"Mathrengyl donne la seconde, à Darnassus. Téléportation, puis bateau : prends-la quand tu passes.","n":1,"quetes":[
        {"id":92345,"nom":"Sous Nordrassil","xp":550,"a":"Mathrengyl, Darnassus 35,8","o":"Parlez à Mathrengyl Pasdelours à l’enclave Cénarienne, à Darnassus."},
        {"id":92344,"nom":"Remonter jusqu’aux racines","xp":11300,"t":"donjon","suite":1,"o":"Récoltez 10 coiffes racinaires de Nordrassil dans le repaire des Noiregueules pour Mathrengyl Pasdelours à Darnassus."}]},
      {"x":42.4,"y":42.7,"lieu":"Ogtinc","qui":"Ogtinc","n":2,"quetes":[
        {"id":92069,"nom":"Les griffes qui pourfendent, les défenses qui étripent","xp":12400,"t":"donjon","o":"Apportez les griffes du Grand ours et les défenses de l’Indompté à Ogtinc en Azshara."}]},
      {"x":42,"y":38.9,"lieu":"Ruines d’Eldarath","qui":"Ekkal","n":3,"quetes":[
        {"id":97327,"nom":"Bourses noiregueules","xp":13200,"t":"donjon","o":"Entrez dans le repaire des Noiregueules et récupérez 5 bourses noiregueules pour Ekkal, qui se trouve dans les ruines d’Eldarath en Azshara."}]},
      {"lieu":"Dalaran, Alterac 15,74","qui":"Archimage Timear","hors":1,"note":"À prendre avant de quitter les royaumes de l’Est.","quetes":[
        {"id":97173,"nom":"Magie noiregueule","xp":12800,"t":"donjon","o":"Récupérez un totem rituel noiregueule au repaire des Noiregueules."}]}]}
  ],
};
