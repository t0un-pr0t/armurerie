/*
 * Mini-cartes dessinées du parcours : terrain peint sur un canvas (parchemin, lavis, encre), puis route, étiquettes et
 * épingles par-dessus. Dessins maison : les coordonnées sont celles du jeu (0 à 100 en largeur et en hauteur, format 3:2),
 * le relief est simplifié. Un cadre [x0, y0, x1, y1] montre une partie de la zone, au même trait de plume.
 *
 * Les plans de donjon (plans.js) suivent le même repère : des salles à l'encre dans la roche hachurée, étage par étage.
 *
 * Cartes.dessiner(conteneur, { carte, cadre, arrets, surArret(numéro), route }) ; route: false laisse les arrêts sans les relier
 */
(function () {
  'use strict';
  const { PI, sin, cos, sqrt, min, max, abs, floor, hypot } = Math;
  const ENCRE = '#3d2a1a', PAPIER = [234, 217, 177];

  // ─── Les zones. Polygones et lignes en coordonnées du jeu ───
  // sols : { c: lavis, p: contour, s: semis } ; monts : 'partout' (hors des sols et des routes) ou contours
  const CARTES = {
    hyjal: {
      nom: 'Mont Hyjal', monts: 'partout', roche: '#a98d63', rose: [94, 90],
      sols: [
        { c: '#8ea653', s: 'sapin', p: [[28, 47], [31, 41], [36, 37], [39, 31], [47, 28.5], [55, 29], [59, 33], [62, 37], [66, 42], [67, 48], [60, 51], [52, 47.5], [45, 45.5], [42, 49], [38, 54], [31, 54]] },
        { c: '#8f8a86', s: 'mort', p: [[57, 23.5], [64, 24], [66.5, 33], [67, 41], [62, 39.5], [59, 33]] },
        { c: '#86a850', s: 'sapin', p: [[68, 21.5], [73, 23], [80, 26], [90, 31], [91, 35.5], [86, 37.5], [83, 42], [81.5, 52], [77, 52.5], [72, 53], [67.5, 51], [67, 45], [69.5, 40], [70.5, 33]] },
        { c: '#97a552', s: 'sapin', p: [[10, 45], [15, 43], [19, 46], [18, 57], [21, 64], [27, 66], [37, 69], [40, 75], [41, 83.5], [34, 84], [24, 82], [18, 76], [14.5, 64], [10, 55]] },
        { c: '#8b8784', s: 'mort', p: [[7, 43.5], [12, 44], [19, 43.5], [26, 43.5], [30.5, 48], [32.5, 55], [32, 60.5], [27, 62.5], [20.5, 60.5], [17.5, 52], [9, 49]] },
        { c: '#a9b35d', s: 'sapin', p: [[39, 50.5], [47, 51.5], [53, 55], [58, 58.5], [66, 60], [73, 61], [72, 65], [64, 65.5], [54, 66.5], [46, 63.5], [41, 58]] },
        { c: '#8d8783', s: 'mort', p: [[41, 67], [51, 67], [53, 74], [54, 81], [50, 86], [44, 88.5], [38.5, 83], [38.5, 73]] },
        { c: '#93a24e', s: 'sapin', p: [[56, 70], [62, 66.5], [70, 66], [80, 67.5], [88, 71.5], [88, 77], [80, 82], [74, 86.5], [62, 90], [50, 91.5], [42, 90], [47, 85.5], [55, 80]] },
      ],
      routes: [[[88, 74], [79, 73], [75, 76], [70, 78.5], [65, 81], [60, 84.5], [55, 86.5], [48, 87.5], [44, 86], [43, 79], [37, 78], [30, 77], [24, 73], [20, 67], [19, 62], [21, 55]], [[21, 55], [25, 48.5], [30, 47], [33, 51.5], [38, 52.5], [42, 48], [42, 43], [40, 38], [43, 33.5], [50, 33], [54, 37], [57, 42], [60, 45], [64, 41], [68, 38.5], [69.5, 43], [69, 48], [74, 46], [78.5, 45], [80, 38], [83, 34], [90, 32]]],
      gangrene: [[43.4, 82.6, 2.1, 3.2], [47.6, 76.6, 0.7, 2], [62, 74.6, 1.1, 1.1], [70, 76, 1.2, 1.1], [65.9, 83.4, 0.6, 0.5]], eaux: [[36.4, 45.4, 2, 1.5], [77.2, 38.6, 0.9, 2]],
      signes: [['arbremonde', 73.4, 37.5, 8.5], ['grotte', 88.6, 73.6], ['ruine', 24.3, 47.2], ['ruine', 47, 39], ['ruine', 60.5, 29], ['sanctuaire', 54.3, 62.6], ['terrier', 21.4, 78.2], ['terrier', 33.6, 59.6], ['canon', 29.5, 56.2], ['maisons', 60.4, 60.4], ['maisons', 14, 53.2], ['tente', 70.6, 50.6], ['pont', 41.6, 46.2]],
      vols: [[55, 82.6], [68.6, 43.8], [15.6, 49.6]],
      noms: [['Berceau de la tranquillité', 35.6, 41.6], ['Dae’gun', 54, 45.2], ['Sommet d’Éternité', 78, 28.6, 1], ['Sylvancienne', 13.4, 57.2], ['Repos du deuil', 24.6, 52.4], ['Sanctuaire d’Aviana', 54.6, 58.2], ['Contreforts Souillés', 68, 70.4, 1], ['Terrier des Peau-d’écorce', 22.4, 75.6], ['Tanière des Mort-bois', 35.6, 62.8], ['Vers le Berceau-de-l’Hiver', 82.4, 70.6], ['Nordrassil', 77.8, 42.6]],
    },
    berceau: {
      nom: 'Berceau-de-l’Hiver', monts: 'partout', roche: '#8f9aa2', neige: 1, rose: [92, 88], cadre: [12, 13, 92, 94],
      sols: [{ c: '#dfe8ec', s: 'sapin', p: [[45, 10], [52, 5], [66, 7], [71, 13], [70, 28], [73, 36], [73, 50], [71, 60], [69, 72], [62, 76], [57, 72], [55, 62], [52, 53], [47, 47.5], [36, 49.5], [26, 48], [24, 39], [27, 33], [33, 35], [42, 35], [47, 31], [45, 20]] }, { c: '#b7674b', s: 'mort', p: [[56, 74], [64, 75], [67, 80], [65, 88], [59, 92], [53, 90.5], [49.5, 84], [53, 79]] }],
      mers: [[[73.5, 0], [75, 6], [77, 14], [77.5, 30], [80, 44], [79, 58], [75.5, 68], [72, 78.5], [80, 77], [90, 75], [101, 73], [101, 0]]],
      routes: [[[27.8, 35], [30, 41.5], [40, 41.5], [48, 39.5], [53, 34.5]], [[53, 34.5], [54, 27], [53, 19], [50.5, 11]], [[53, 34.5], [57, 37], [61, 39], [64.3, 47], [64.5, 54], [62, 61], [60.5, 69], [60, 75], [61, 79.4], [59.1, 83.4], [57.1, 87.3], [54.8, 84.4], [51.2, 84]]],
      eaux: [[53, 42.4, 2.2, 2.1], [37, 37.2, 1, 0.9]], gangrene: [[57, 88.6, 1.1, 1]],
      signes: [['maisons', 61.2, 36.8], ['maisons', 52.2, 29], ['grotte', 27.4, 33.4], ['grotte', 50.6, 82.6], ['source', 31.6, 47.4], ['tente', 61.2, 58.6], ['ruine', 63.6, 58]], vols: [[62.4, 36]],
      noms: [['Long-guet', 64.6, 41.6], ['Village de Pluie-d’Étoiles', 52, 25.8], ['Sources chaudes', 32.4, 51.6], ['Lac Kel’Theril', 53, 46.8], ['Tunnel des Grumegueules', 29.5, 29.6], ['Vers le mont Hyjal', 47.6, 78.8], ['Gorge aux démons', 61.8, 91.8], ['La Grande mer', 82, 24, 1]],
    },
    gangrebois: {
      nom: 'Gangrebois, pointe nord', monts: 'partout', roche: '#9a8a5c', cadre: [48, -4, 75, 18],
      sols: [{ c: '#8d9c46', s: 'mort', p: [[38, 16], [46, 10], [53, 6], [59, 2.5], [66, 1], [69, 6], [68, 14], [63, 20], [58, 26], [52, 30], [42, 38], [37, 30]] }], routes: [[[64.8, 6.2], [62.5, 9.6], [57, 13.6], [51, 14], [47, 18], [43, 25], [40, 37]]], eaux: [[61.8, 12.4, 0.6, 1.1]],
      signes: [['grotte', 65.6, 3.6], ['chaudron', 60.2, 5.9], ['terrier', 56.6, 10.6]], noms: [['Tunnel des Grumegueules', 67, 9.2], ['Chaudron', 58.6, 5.2], ['Village de Gangrepatte', 58.4, 16]],
    },
    reflet: {
      nom: 'Reflet-de-Lune', monts: 'partout', roche: '#83876b', cadre: [28, 21, 76, 66],
      sols: [{ c: '#6f9c74', s: 'sapin', p: [[29, 42], [34, 31], [42, 25], [52, 23], [62, 26], [71, 34], [74, 46], [70, 60], [62, 70], [52, 74], [42, 70], [34, 62], [29, 52]] }], mers: [], lacs: [[[46, 51], [52, 48.4], [58, 48.8], [63, 53], [63, 60], [58, 65], [51, 65], [46, 60], [44.6, 55]]],
      routes: [[[36, 41], [41.5, 42.5], [48, 41], [52, 40], [57, 36], [56.6, 31]]], signes: [['maisons', 49.6, 38.4], ['maisons', 53.4, 41.2], ['sanctuaire', 36, 40], ['maisons', 57.8, 29.4]], noms: [['Havrenuit', 48.6, 34.4], ['Sanctuaire de Remulos', 37.6, 36.4], ['Lac Elune’ara', 54.4, 51.8, 2]],
    },
    azshara: {
      nom: 'Azshara', roche: '#a77d4e', rose: [80, 60], cadre: [0, 7, 82, 91],
      terre: '#cf9352', monts: [[[8, 3], [44, 3], [43, 14], [36, 18], [35, 28], [31, 38], [24, 47], [8, 46]], [[17, 72], [26, 64], [36, 64.5], [41, 74], [43, 93], [28, 97], [14, 96]], [[71.5, 11], [79, 13], [84, 20], [82, 28], [74, 25]]],
      sols: [{ c: '#cf9352', s: 'automne', p: [[8, 78], [18, 68], [27, 57], [33, 46], [40, 36], [40, 22], [46, 14], [56, 27], [48, 36], [43, 46], [40, 58], [30, 62], [20, 72], [12, 84]] }, { c: '#b9684a', s: 'mort', p: [[53, 15], [62, 12.5], [70, 11], [71, 21], [66, 25.5], [57, 27], [52, 23]] }],
      mers: [[[42, 0], [40.5, 15.5], [47, 12.5], [58, 9.5], [70, 6.5], [79, 8], [86, 16], [89, 26], [90, 36], [86, 36.5], [82, 33], [78, 38], [71, 34], [64, 27.5], [57, 32], [51.5, 38], [46, 46], [42, 57], [43.5, 68], [48, 76], [55, 72], [60, 78], [70, 74.5], [76, 84], [74, 92], [62, 92.5], [49, 90], [46, 101], [101, 101], [101, 0]]], iles: [[58, 53, 1.2], [76, 43, 3], [54, 62, 0.8], [62, 46, 0.7], [66, 62, 0.9], [57, 40, 0.7]],
      rivieres: [[[13.5, 45], [16, 55], [15.6, 63], [12, 71], [8, 78], [7, 96]]], routes: [[[7, 77], [14, 76], [22, 67], [28, 58], [34, 53], [39, 47]], [[39, 47], [41.6, 42], [41.6, 36], [38.6, 33]], [[41.6, 36], [43.6, 28], [42.4, 21]]],
      signes: [['ruine', 36.6, 50.6], ['ruine', 40, 54.6], ['donjon', 37.6, 31.4], ['terrier', 39.4, 18.2], ['maisons', 12.6, 80.6], ['chaudron', 59.4, 23.8], ['tente', 55.2, 18.2], ['ruine', 68.2, 18.4], ['bateau', 66, 48, 0]], vols: [[11.9, 75.4]],
      noms: [['Ruines d’Eldarath', 34, 58.6], ['Ursolan', 47.6, 22.6], ['Halte de Talrendis', 15.4, 85], ['Repaire des Noiregueules', 30.6, 35.4], ['Campement legashi', 56.4, 29], ['Bastion legashi', 69, 24], ['Baie des Tempêtes', 55, 57.6, 2]],
    },
    feralas: {
      nom: 'Féralas', roche: '#8c8652', rose: [90, 82], cadre: [16, 13, 94, 84],
      sols: [{ c: '#6d8f45', s: 'jungle', p: [[37, 10], [47, 4], [57, 11], [57, 24], [51, 33], [50, 43], [56, 41], [64, 39], [70, 31], [79, 33], [88, 40], [84, 46], [78, 61], [73, 65], [66, 58], [64, 74], [56, 79], [52, 70], [50, 56], [45, 44], [43, 36], [38, 28], [36, 18]] }, { c: '#7c9a4c', s: 'jungle', p: [[25, 43], [33, 41.5], [34, 50], [32, 56], [26, 57], [24, 50]] }, { c: '#6f8e47', s: 'jungle', p: [[23, 65], [30, 62], [36, 66], [36, 80], [33, 92], [27, 95], [24, 88]] }],
      monts: [[[52, 12], [72, 17], [90, 26], [96, 34], [90, 38], [80, 32], [68, 30], [58, 36], [54, 30], [60, 20]], [[66, 60], [74, 66], [82, 60], [90, 48], [97, 56], [86, 74], [70, 78], [66, 74]], [[52, 44], [58, 36], [66, 34], [68, 41], [62, 47], [54, 49]]],
      mers: [[[-1, -1], [31, -1], [32, 11], [31, 18], [33.5, 30], [38, 34], [43, 36.5], [45, 42], [44, 48], [47, 52], [46, 58], [43.5, 72], [44.5, 90], [45.5, 101], [-1, 101]]], terres: [[[24.5, 42.5], [29, 41], [33.6, 41.4], [34.6, 49], [33, 56], [27, 58], [23.6, 52]], [[22.5, 64], [30, 61.5], [36.6, 65.5], [37, 80], [34, 92], [27, 96], [23.6, 88]]],
      routes: [[[46, 4], [46, 20], [48.5, 32], [48, 45], [55, 52], [63, 52.5], [67, 48.5], [75, 43.5], [81, 41], [89, 39.5]], [[58, 52], [59, 47], [60, 44]]], signes: [['maisons', 30.4, 43], ['donjon', 58, 41.4], ['donjon', 65.2, 38], ['ruine', 61.6, 43.6], ['tente', 75.4, 43], ['bateau', 39, 46, 1]], vols: [[29, 47.4]],
      noms: [['Pennelune', 28.6, 53.4], ['Hache-Tripes', 61.6, 34.2], ['Camp Mojache', 77, 47.8], ['La Mer voilée', 21.6, 24, 1]],
    },
    steppes: {
      nom: 'Steppes ardentes', monts: 'partout', roche: '#7a6a60', rose: [92, 92], cadre: [6, 11, 98, 88],
      sols: [{ c: '#8c786a', s: 'mort', p: [[10, 30], [17, 24], [26, 26], [40, 27], [50, 25], [58, 22], [70, 19], [76, 27], [88, 30], [93, 45], [92, 62], [88, 74], [79, 77], [70, 73], [60, 72], [45, 69], [25, 72], [14, 62], [9, 45]] }],
      lave: [[[20.6, 36], [21.6, 41.6], [24, 44], [28, 41.5]], [[35.6, 32], [36.4, 37], [33, 40.6], [32, 45], [35.6, 46]], [[65.4, 26], [66, 31], [64.6, 36], [60.5, 40]], [[66, 31], [72.5, 32]], [[43.5, 44], [48, 42.8], [53.4, 41]], [[35, 56], [36, 62], [35.4, 67]], [[75, 69], [77, 73], [78.4, 76.5]], [[77.6, 36], [76, 42], [79, 48.5]], [[47, 50.5], [50, 53]]],
      routes: [[[18, 45], [22, 48], [28, 52], [37, 51], [45, 49.5], [55, 49], [61, 48.5], [64, 46], [67, 46], [72, 51], [78, 57], [79.5, 64], [81, 68.5], [85, 69.4]], [[64, 46], [62.5, 38], [63, 30], [65, 24]], [[28, 52], [29.4, 44], [29.6, 37]]],
      signes: [['rochenoire', 30, 34, 13], ['ruine', 66.8, 37.6], ['maisons', 86.6, 67.4], ['tente', 66.6, 21.6], ['ruine', 47.6, 56], ['grandroc', 80, 41, 6]], vols: [[84.4, 66.6]],
      noms: [['Mont Rochenoire', 30, 40.4, 1], ['Corniche des flammes', 72.6, 21.4], ['Veille de Morgan', 85, 75.4], ['Ruines de Thaurissan', 69.6, 43.4]],
    },
    maleouest: {
      nom: 'Maleterres de l’Ouest', monts: 'partout', roche: '#a3854a', rose: [90, 14], cadre: [8, 8, 96, 95],
      sols: [{ c: '#9d9a4d', s: 'malade', p: [[18, 53], [30, 51], [42, 50], [44, 34], [48, 27], [44, 23], [36, 20], [35, 12], [46, 8], [54, 15], [56, 28], [57, 38], [61, 47], [66, 47], [68, 40], [66, 30], [63, 20], [68, 20], [74, 31], [73, 48], [71, 60], [62, 65], [57, 69], [55, 84], [47, 92], [42, 86], [36, 77], [31, 68], [29, 62], [19, 60]] }],
      lacs: [[[56, 69], [62, 64.5], [70, 60.5], [78, 60], [77, 66], [80.5, 72], [79.5, 80], [72, 84.5], [66, 85.5], [60, 83], [55, 77]], [[30, 67], [35, 69], [39, 73.5], [48, 75.6], [47, 78], [39, 77.4], [33, 72]]], terres: [[[65.4, 72], [68, 68.6], [71.6, 69], [73.4, 73.6], [71.6, 80], [68.4, 82.4], [65.6, 78]]],
      rivieres: [[[64, 20], [65, 30], [69, 39], [70.6, 50], [70, 61]]], routes: [[[20, 58], [33, 60], [41, 59], [50, 57], [61, 55], [71, 50], [78, 48]], [[41, 59], [43.5, 66], [37.5, 72], [36, 78], [43, 82]], [[50, 57], [49.5, 46], [51, 39.5], [55, 34], [54.5, 25], [47, 20], [45, 16]]],
      signes: [['tour', 45, 13.6], ['maisons', 42, 70.8], ['maisons', 47, 70], ['ruine', 44.6, 64], ['scholomance', 69.4, 77.4, 4.4], ['tente', 41.4, 84.4], ['maisons', 37, 55.6], ['maisons', 53.6, 65.4], ['maisons', 62.8, 57.2], ['sanctuaire', 52, 82.6]], vols: [[42.8, 87]],
      noms: [['Âtreval', 45, 20.4], ['Andorhal', 45.6, 75], ['Caer Darrow', 76.2, 79.4, 2], ['Camp du Noroît', 36.4, 88.4]],
    },
    maleest: {
      nom: 'Maleterres de l’Est', roche: '#94653f', rose: [90, 90], cadre: [0, 0, 88, 87],
      terre: '#a6765a', monts: [[[12, 32], [30, 35], [40, 34], [40, 46], [30, 58], [22, 62], [12, 50]], [[14, 76], [30, 80], [44, 74], [60, 74], [64, 86], [40, 92], [20, 92]], [[60, 28], [72, 14], [78, 20], [78, 40], [84, 44], [74, 46], [66, 40], [64, 34]], [[14, 3], [22, 3], [18, 8]], [[34, 3], [50, 3], [48, 10], [40, 16], [34, 10]]],
      sols: [{ c: '#8b7f78', s: 'champignon', p: [[12, 24], [20, 13], [34, 14], [44, 20], [48, 26], [42, 33], [30, 34], [18, 32]] }, { c: '#a57a52', s: 'malade', p: [[8, 60], [22, 63], [32, 62], [44, 50], [44, 40], [52, 30], [60, 32], [64, 44], [74, 48], [74, 56], [64, 64], [50, 72], [30, 72], [16, 70]] }],
      lacs: [[[50, 66], [53.6, 64.4], [57.4, 66.6], [57.4, 71], [53, 72], [50.6, 70]], [[8, 72], [15, 73], [18.6, 80], [18, 89], [12, 90], [9, 82]], [[43, 39.4], [45.4, 39], [45.6, 42.6], [43.4, 43.6]], [[22, 13], [26, 12.6], [26, 16.4], [22.4, 16.6]], [[27.4, 12.8], [31, 13], [30.6, 16.4], [27.6, 16.4]]],
      rivieres: [[[4.6, 45], [7.4, 53], [7.2, 62], [8.8, 72]]], mers: [[[96, -1], [92, 28], [91, 45], [90, 60], [92, 72], [90, 84], [80, 91], [69, 101], [101, 101], [101, -1]]],
      routes: [[[7, 61], [14, 64], [22, 67], [32, 68], [43, 64], [52, 57], [58, 63], [68, 69]], [[52, 57], [55, 45], [55, 38], [50, 27], [51, 12]], [[49.4, 28], [40, 23], [32, 20.6], [27, 20], [12, 26]], [[27, 20], [27, 15]], [[56, 52], [64, 51], [71, 50]]],
      signes: [['stratholme', 26.4, 9.4, 6.5], ['sanctuaire', 72.4, 48], ['maisons', 53.4, 57.6], ['tour', 68.6, 69.4], ['maisons', 33.6, 74.6], ['maisons', 4.4, 34.4], ['champignons', 24, 25], ['champignons', 34, 27]], vols: [[74.4, 51]],
      noms: [['Stratholme', 34.8, 8.4, 1], ['Pestebois', 29, 30.6], ['La Croisée de Corin', 48, 53.4], ['Main de Tyr', 71.4, 73.4], ['Espoir de Lumière', 72.2, 43.6]],
    },
  };

  // ─── Outils ───
  const graine = (s) => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const rvb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), css = (c, a = 1) => `rgba(${c.map((v) => Math.round(max(0, min(255, v)))).join(',')},${a})`, mel = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const dans = (p, x, y) => { let r = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) r = !r; return r; };
  const loin = (l, x, y) => { let d = 1e9; for (let i = 1; i < l.length; i++) { const [ax, ay] = l[i - 1], [bx, by] = l[i], ux = bx - ax, uy = by - ay, t = max(0, min(1, ((x - ax) * ux + (y - ay) * uy) / (ux * ux + uy * uy || 1))); d = min(d, hypot(x - ax - ux * t, y - ay - uy * t)); } return d; };
  // Courbe lisse par les points (Catmull-Rom), n pas par segment
  const lisse = (p, ferme, n = 7) => { const o = [], N = p.length, q = (i) => (ferme ? p[(i + N) % N] : p[max(0, min(N - 1, i))]); for (let i = 0; i < (ferme ? N : N - 1); i++) { const [a, b, c, d] = [q(i - 1), q(i), q(i + 1), q(i + 2)]; for (let k = 0; k < n; k++) { const t = k / n; o.push([0, 1].map((e) => 0.5 * (2 * b[e] + (c[e] - a[e]) * t + (2 * a[e] - 5 * b[e] + 4 * c[e] - d[e]) * t * t + (3 * b[e] - a[e] - 3 * c[e] + d[e]) * t * t * t))); } } if (!ferme) o.push(p[N - 1]); return o; };
  let grainPapier = null;
  function papier() { if (grainPapier) return grainPapier; const c = document.createElement('canvas'), n = 220, h = graine(5); c.width = c.height = n; const x = c.getContext('2d'), d = x.createImageData(n, n); for (let i = 0; i < n * n; i++) { const v = 118 + h() * 70 + 26 * sin(i * 0.051 + (i % n) * 0.4) * h(); d.data.set([v * 0.8, v * 0.62, v * 0.4, h() < 0.35 ? 34 : 14], i * 4); } x.putImageData(d, 0, 0); x.strokeStyle = 'rgba(95,68,34,.16)'; x.lineWidth = 0.6; for (let i = 0; i < 26; i++) { x.beginPath(); const a = h() * n, b = h() * n; x.moveTo(a, b); x.quadraticCurveTo(a + h() * 16 - 8, b + h() * 16 - 8, a + h() * 30 - 15, b + h() * 30 - 15); x.stroke(); } return (grainPapier = c); }

  // Grain du papier, bords brunis et déchirés
  function vieillir(g, W, H, h) {
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'multiply'; const e = max(1, W / 900); g.save(); g.scale(e, e); g.fillStyle = g.createPattern(papier(), 'repeat'); g.fillRect(0, 0, W / e, H / e); g.restore();
    for (const [a, b, c, d] of [[0, 0, W * 0.07, 0], [W, 0, W * 0.93, 0], [0, 0, 0, H * 0.1], [0, H, 0, H * 0.9]]) { const q = g.createLinearGradient(a, b, c, d); q.addColorStop(0, 'rgba(120,74,28,.62)'); q.addColorStop(0.35, 'rgba(150,100,48,.24)'); q.addColorStop(1, 'rgba(150,100,48,0)'); g.fillStyle = q; g.fillRect(0, 0, W, H); }
    g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; const dents = (n, f) => { g.beginPath(); f(0, -4, 1); for (let i = 0; i <= n; i++) f(i / n, (1.5 + h() * 3 + (h() < 0.05 ? 7 * h() : 0)) * e); f(1, -4); g.closePath(); g.fill(); }; // bords déchirés
    dents(110, (t, d, m) => g[m ? 'moveTo' : 'lineTo'](t * W, d)); dents(110, (t, d, m) => g[m ? 'moveTo' : 'lineTo'](t * W, H - d)); dents(76, (t, d, m) => g[m ? 'moveTo' : 'lineTo'](d, t * H)); dents(76, (t, d, m) => g[m ? 'moveTo' : 'lineTo'](W - d, t * H)); g.globalCompositeOperation = 'source-over';
  }

  // ─── Peinture du terrain ───
  function peindre(canvas, id, cadre) {
    const C = CARTES[id], [x0, y0, x1, y1] = cadre, W = canvas.width, H = canvas.height, g = canvas.getContext('2d'), k = W / ((x1 - x0) * 1.5), z = (x1 - x0) / 100, u = z ** 0.8; // z : un centième de la largeur du dessin ; u : taille des signes
    const X = (x) => x * 1.5, h = graine(id.length * 977 + Math.round(x0 * 7 + y0 * 13)), chemin = (l, ferme) => { g.beginPath(); l.forEach(([x, y], i) => (i ? g.lineTo(X(x), y) : g.moveTo(X(x), y))); if (ferme) g.closePath(); };
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.lineCap = g.lineJoin = 'round';
    g.fillStyle = css(PAPIER); g.fillRect(0, 0, W, H); const vue = () => g.setTransform(k, 0, 0, k, -X(x0) * k, -y0 * k); vue();
    // taches et lavis : plusieurs passes au contour tremblé, comme une aquarelle
    const lavis = (p, c, a, passes = 7, t = 1.3) => { const l = lisse(p, true, 5); g.fillStyle = css(rvb(c), a); for (let i = 0; i < passes; i++) { const q = h() * 9, r = t * z * (0.4 + i * 0.28); chemin(l.map(([x, y], j) => [x + sin(j * 0.9 + q) * r + (h() - 0.5) * r * 0.7, y + cos(j * 1.1 + q * 2) * r * 1.4 + (h() - 0.5) * r]), true); g.fill(); } };
    g.globalCompositeOperation = 'multiply'; const bord = [[-9, -9], [109, -9], [109, 109], [-9, 109]];
    if (C.terre) lavis(bord, C.terre, 0.1, 5); else if (C.monts === 'partout') lavis(bord, C.roche, 0.085, 5);
    for (let i = 0; i < 9; i++) { const x = X(x0 + h() * (x1 - x0)), y = y0 + h() * (y1 - y0), r = (6 + h() * 22) * z, q = g.createRadialGradient(x, y, r * 0.2, x, y, r); q.addColorStop(0, 'rgba(150,104,48,.1)'); q.addColorStop(0.9, 'rgba(150,104,48,.07)'); q.addColorStop(1, 'rgba(150,104,48,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
    for (const s of C.sols || []) { if (C.neige && s.c === '#dfe8ec') { g.globalCompositeOperation = 'source-over'; lavis(s.p, '#eef2ef', 0.2, 6, 1.1); g.globalCompositeOperation = 'multiply'; lavis(s.p, '#c9dbe4', 0.05, 4, 2); } else lavis(s.p, s.c, 0.125); }

    // l'encre : trait tremblé d'épaisseur changeante. w et t en centièmes du dessin
    const encre = (l, w, { c = ENCRE, a = 0.9, t = 0.12, ferme = false } = {}) => { const q = h() * 9; let pr = null; g.strokeStyle = c; g.globalAlpha = a; const L = ferme ? [...l, l[0]] : l; for (let i = 0; i < L.length; i++) { const x = X(L[i][0]) + sin(i * 1.7 + q) * t * z, y = L[i][1] + cos(i * 1.3 + q) * t * z; if (pr) { g.lineWidth = max(0.05, w * z * 1.5 * (0.72 + 0.42 * sin(i * 0.8 + q * 3))); g.beginPath(); g.moveTo(pr[0], pr[1]); g.lineTo(x, y); g.stroke(); } pr = [x, y]; } g.globalAlpha = 1; };
    const eau = (p, mer) => { // contour, rides le long du rivage, hachures au large
      const l = lisse(p, true, 7); g.save(); g.globalCompositeOperation = 'source-over'; chemin(l, true); g.fillStyle = css(mel(PAPIER, [120, 160, 170], 0.52)); g.fill(); g.globalCompositeOperation = 'multiply'; lavis(p, '#7fa6ac', 0.09, 5, 0.6); g.globalCompositeOperation = 'source-over'; chemin(l, true); g.clip();
      [[4.6, 0.1], [3.1, 0.14], [1.7, 0.2]].forEach(([w, a]) => { chemin(l, true); g.strokeStyle = css([52, 98, 112], a); g.lineWidth = w * z * 1.5 * (mer ? 1 : 0.5); g.stroke(); });
      g.strokeStyle = 'rgba(44,84,98,.42)'; for (let i = 0; i < (mer ? 90 : 26); i++) { const x = X(x0 + h() * (x1 - x0)), y = y0 + h() * (y1 - y0), w = (1 + h() * 1.5) * u; g.lineWidth = 0.17 * z; g.beginPath(); g.moveTo(x - w, y); g.quadraticCurveTo(x - w / 2, y - 0.6 * u, x, y); g.quadraticCurveTo(x + w / 2, y + 0.6 * u, x + w, y); g.stroke(); }
      g.restore(); encre(l, 0.3, { ferme: true, c: '#33505a' });
    };
    for (const p of C.mers || []) eau(p, true); for (const p of C.lacs || []) eau(p);
    for (const [x, y, a, b] of C.eaux || []) eau(Array.from({ length: 9 }, (_, i) => [x + cos(i / 9 * PI * 2) * a * (0.85 + h() * 0.3), y + sin(i / 9 * PI * 2) * b * (0.85 + h() * 0.3)]));
    const terres = [...(C.terres || []), ...(C.iles || []).map(([x, y, r]) => Array.from({ length: 8 }, (_, i) => [x + cos(i / 8 * PI * 2) * r * 0.75 * (0.75 + h() * 0.5), y + sin(i / 8 * PI * 2) * r * (0.75 + h() * 0.5)]))];
    for (const p of terres) { const l = lisse(p, true, 6); g.globalCompositeOperation = 'source-over'; chemin(l, true); g.fillStyle = css(PAPIER); g.fill(); g.globalCompositeOperation = 'multiply'; lavis(p, C.sols?.[0]?.c || C.terre || C.roche, 0.12, 5, 0.6); g.globalCompositeOperation = 'source-over'; encre(l, 0.28, { ferme: true, c: '#33505a' }); }
    g.globalCompositeOperation = 'source-over';
    for (const r of C.rivieres || []) { const l = lisse(r, false, 8); chemin(l); g.strokeStyle = css(mel(PAPIER, [100, 145, 158], 0.72)); g.lineWidth = 1.5 * u; g.stroke(); encre(l.map(([x, y]) => [x - 0.5 * u, y]), 0.2, { c: '#33505a', a: 0.75 }); encre(l.map(([x, y]) => [x + 0.5 * u, y]), 0.2, { c: '#33505a', a: 0.75 }); }
    for (const [x, y, a, b] of C.gangrene || []) { const p = Array.from({ length: 9 }, (_, i) => [x + cos(i / 9 * PI * 2) * a * (0.8 + h() * 0.4), y + sin(i / 9 * PI * 2) * b * (0.8 + h() * 0.4)]), l = lisse(p, true, 5); chemin(l, true); g.fillStyle = '#7fb83a'; g.fill(); g.globalAlpha = 0.5; g.fillStyle = '#d3ee7c'; chemin(l.map(([q, w]) => [x + (q - x) * 0.5, y + (w - y) * 0.5]), true); g.fill(); g.globalAlpha = 1; encre(l, 0.26, { ferme: true, c: '#33511b' }); }
    for (const c of C.lave || []) { const l = lisse(c, false, 8); for (const [w, q] of [[2.3, '#5f2415'], [1.6, '#d1481a'], [0.7, '#ffc24a']]) { chemin(l.map(([x, y], i) => [x + sin(i * 1.9) * 0.22 * u, y])); g.strokeStyle = q; g.lineWidth = w * u; g.stroke(); } }
    // routes : pointillé de plume, deux bords
    for (const r of C.routes || []) { const l = lisse(r, false, 9); chemin(l); g.strokeStyle = css([250, 238, 205], 0.75); g.lineWidth = 1.25 * u; g.stroke(); for (const s of [-1, 1]) { g.setLineDash([1.5 * u, 0.7 * u]); chemin(l.map(([x, y], i) => { const a = l[max(0, i - 1)], b = l[min(l.length - 1, i + 1)], dx = X(b[0] - a[0]), dy = b[1] - a[1], n = hypot(dx, dy) || 1; return [x - s * dy / n * 0.62 * u / 1.5, y + s * dx / n * 0.62 * u]; })); g.strokeStyle = 'rgba(95,62,30,.75)'; g.lineWidth = 0.2 * z * 1.3; g.stroke(); } g.setLineDash([]); }

    // ─── Reliefs, arbres et bâtiments, du fond vers l'avant ───
    const l2 = [], libre = (x, y, m) => !(C.routes || []).some((r) => loin(r, x, y) < m) && !(C.signes || []).some((s) => hypot((x - s[1]) * 1.2, y - s[2]) < (s[3] || 2.4 * u) * 0.95) && !(C.vols || []).some((s) => hypot(x - s[0], y - s[1]) < 1.8 * u) && ![...(C.mers || []), ...(C.lacs || [])].some((p) => dans(p, x, y) || dans(p, x + 1.4 * u, y) || dans(p, x - 1.4 * u, y)) && !(C.eaux || []).concat(C.gangrene || []).some((e) => hypot((x - e[0]) / (e[2] + 1.4 * u), (y - e[1]) / (e[3] + 1.6 * u)) < 1) && !(C.lave || []).some((r) => loin(r, x, y) < 1.5 * u) && !(C.rivieres || []).some((r) => loin(r, x, y) < 1.4 * u);
    const semer = (pas, py, f) => { for (let y = y0 - 4; y < y1 + 7; y += py) for (let x = x0 - 3; x < x1 + 3; x += pas) f(x + (h() - 0.5) * pas * 0.9 + (Math.round(y / py) % 2) * pas * 0.5, y + (h() - 0.5) * py * 0.8); };
    const auSol = (x, y) => (C.sols || []).find((s) => dans(s.p, x, y)), surTerre = (x, y) => terres.some((p) => dans(p, x, y));
    semer(3.9 * u, 4.3 * u, (x, y) => { const m = 1.7 * u; if (C.monts === 'partout' ? !auSol(x, y) && !auSol(x, y - 2.4 * u) && !auSol(x + m, y) && !auSol(x - m, y) : (C.monts || []).some((p) => dans(p, x, y))) if (libre(x, y, 2 * u) && !surTerre(x, y)) l2.push([y, () => mont(x, y, (4 + h() * 2.6) * u)]); });
    semer(2.7 * u, 2.9 * u, (x, y) => { const s = auSol(x, y); if (s && s.s && h() < 0.5 && libre(x, y, 1.5 * u) && (!(C.monts instanceof Array) || !C.monts.some((p) => dans(p, x, y)))) l2.push([y, () => arbre(x, y, (1.55 + h() * 0.8) * u, s.s)]); });
    for (const [t, x, y, s] of C.signes || []) l2.push([y + 0.6 * u, () => { g.save(); g.translate(X(x), y); const e = (s || 2.3 * u); g.scale(e, e); SIGNES[t]?.(t === 'bateau' ? 0 : s); g.restore(); }]);

    function mont(x, y, s) { // silhouette, flanc à l'ombre, arêtes
      const H0 = s * (0.8 + h() * 0.35), w = s * (0.62 + h() * 0.16), d = (h() - 0.5) * s * 0.2, cx = X(x), pic = [cx + d, y - H0], gp = [[cx - w, y], [cx - w * 0.66, y - H0 * 0.34], [cx - w * 0.3 + d * 0.5, y - H0 * 0.68], pic], dp = [pic, [cx + w * 0.26 + d * 0.5, y - H0 * 0.66], [cx + w * 0.6, y - H0 * 0.36], [cx + w, y]], ar = [pic, [cx + d * 0.6 + w * 0.1, y - H0 * 0.66], [cx - w * 0.06, y - H0 * 0.42], [cx + w * 0.14, y - H0 * 0.18], [cx + w * 0.02, y]];
      const poly = (p, c) => { g.beginPath(); p.forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b))); g.closePath(); g.fillStyle = c; g.fill(); }, tr = (p, wi, a = 0.88) => { g.strokeStyle = ENCRE; g.globalAlpha = a; for (let i = 1; i < p.length; i++) { g.lineWidth = wi * z * 1.5 * (0.75 + h() * 0.5); g.beginPath(); g.moveTo(p[i - 1][0], p[i - 1][1]); g.quadraticCurveTo((p[i - 1][0] + p[i][0]) / 2 + (h() - 0.5) * s * 0.09, (p[i - 1][1] + p[i][1]) / 2, p[i][0], p[i][1]); g.stroke(); } g.globalAlpha = 1; };
      const base = rvb(C.roche); poly([...gp, ...dp.slice(1)], css(mel(PAPIER, base, 0.34))); poly([...ar, [cx + w, y], ...[...dp].reverse().slice(1, -1)], css(mel(PAPIER, base, 0.85), 0.85));
      if (C.neige || (C.monts === 'partout' && s > 5.6 * u && id !== 'steppes')) poly([pic, [cx + d + w * 0.24, y - H0 * 0.68], [cx + d + w * 0.06, y - H0 * 0.6], [cx + d - w * 0.08, y - H0 * 0.7], [cx + d - w * 0.27, y - H0 * 0.62]], 'rgba(252,250,240,.92)');
      tr(gp, 0.17); tr(dp, 0.3); tr(ar, 0.13, 0.7); for (let i = 1; i < 4; i++) { const t = i / 4.2, a = [cx + d + (w - d) * t * 0.9, y - H0 * (1 - t) * 0.98]; tr([a, [a[0] - w * 0.17, a[1] + H0 * 0.23]], 0.1, 0.55); }
    }
    function arbre(x, y, s, t) {
      const cx = X(x), tr = (p, w = 0.15, c = ENCRE, a = 0.85) => { g.strokeStyle = c; g.globalAlpha = a; g.lineWidth = w * z * 1.5; g.beginPath(); p.forEach(([q, r], i) => (i ? g.lineTo(q, r) : g.moveTo(q, r))); g.stroke(); g.globalAlpha = 1; }, boule = (a, b, r, c) => { g.beginPath(); g.ellipse(a, b, r, r * 0.86, 0, 0, 7); g.fillStyle = c; g.fill(); g.strokeStyle = ENCRE; g.globalAlpha = 0.75; g.lineWidth = 0.13 * z * 1.5; g.stroke(); g.globalAlpha = 1; };
      if (t === 'sapin') { tr([[cx, y], [cx, y - s * 0.3]], 0.2); const c = C.neige ? '#7f9a93' : h() < 0.5 ? '#5e7a3c' : '#6b8744'; for (let i = 0; i < 3; i++) { const b = y - s * (0.2 + i * 0.36), w = s * (0.46 - i * 0.12); g.beginPath(); g.moveTo(cx - w, b); g.quadraticCurveTo(cx, b + s * 0.1, cx + w, b); g.lineTo(cx, b - s * 0.55); g.closePath(); g.fillStyle = c; g.fill(); tr([[cx - w, b], [cx, b - s * 0.55], [cx + w, b]], 0.12); } if (C.neige) tr([[cx - s * 0.12, y - s * 1.18], [cx, y - s * 1.46]], 0.3, '#fdfdf8', 0.95); }
      else if (t === 'mort' || t === 'malade') { tr([[cx, y], [cx + s * 0.05, y - s * 0.55], [cx - s * 0.02, y - s * 1.1]], 0.24); for (const [a, b, d] of [[0.45, 0.36, 1], [0.6, 0.3, -1], [0.82, 0.22, 1]]) tr([[cx, y - s * a], [cx + d * s * b, y - s * (a + 0.32)]], 0.15); if (t === 'malade') { boule(cx - s * 0.18, y - s * 1.0, s * 0.27, '#a9a050'); boule(cx + s * 0.2, y - s * 1.12, s * 0.3, '#b5a657'); } }
      else if (t === 'champignon') { tr([[cx, y], [cx, y - s * 0.7]], 0.3); g.beginPath(); g.moveTo(cx - s * 0.5, y - s * 0.62); g.quadraticCurveTo(cx, y - s * 1.45, cx + s * 0.5, y - s * 0.62); g.closePath(); g.fillStyle = '#b98a4e'; g.fill(); tr([[cx - s * 0.5, y - s * 0.62], [cx, y - s * 1.02], [cx + s * 0.5, y - s * 0.62], [cx - s * 0.5, y - s * 0.62]], 0.13); }
      else { const c = t === 'automne' ? ['#c9742f', '#d89a3c', '#b85a2c'][floor(h() * 3)] : ['#5b7d3a', '#6c8d44', '#4f7136'][floor(h() * 3)]; tr([[cx, y], [cx, y - s * 0.5]], 0.26); boule(cx - s * 0.24, y - s * 0.72, s * 0.32, c); boule(cx + s * 0.26, y - s * 0.75, s * 0.31, c); boule(cx, y - s * 1.0, s * 0.38, c); }
    }
    // Bâtiments et repères : dessinés dans un carré d'une unité, posés sur y = 0
    const tr = (p, w = 0.055, c = ENCRE) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); p.forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b))); g.stroke(); }, pl = (p, c, w = 0.055) => { g.beginPath(); p.forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b))); g.closePath(); g.fillStyle = c; g.fill(); if (w) { g.strokeStyle = ENCRE; g.lineWidth = w; g.stroke(); } };
    const maison = (x, y, s, toit = '#a8543a') => { pl([[x - 0.3 * s, y], [x - 0.3 * s, y - 0.34 * s], [x + 0.3 * s, y - 0.34 * s], [x + 0.3 * s, y]], '#f1e3bd'); pl([[x - 0.4 * s, y - 0.32 * s], [x, y - 0.74 * s], [x + 0.4 * s, y - 0.32 * s]], toit); pl([[x - 0.07 * s, y], [x - 0.07 * s, y - 0.2 * s], [x + 0.07 * s, y - 0.2 * s], [x + 0.07 * s, y]], ENCRE, 0); };
    const tour = (x, y, w, H1, toit = '#6d5a86') => { pl([[x - w, y], [x - w * 0.85, y - H1], [x + w * 0.85, y - H1], [x + w, y]], '#d9cba4'); pl([[x - w * 1.2, y - H1], [x, y - H1 - w * 2.6], [x + w * 1.2, y - H1]], toit); pl([[x - w * 0.25, y - H1 * 0.55], [x - w * 0.25, y - H1 * 0.75], [x + w * 0.25, y - H1 * 0.75], [x + w * 0.25, y - H1 * 0.55]], ENCRE, 0); };
    const SIGNES = {
      maisons() { maison(-0.48, -0.08, 0.85, '#8f4a34'); maison(0.5, -0.12, 0.8, '#7d5a3a'); maison(0, 0.14, 1); },
      tour() { tour(0.42, 0, 0.2, 0.8, '#8f3a30'); tour(-0.42, 0, 0.2, 0.8, '#8f3a30'); pl([[-0.4, 0.06], [-0.4, -0.4], [0.4, -0.4], [0.4, 0.06]], '#d9cba4'); tour(0, 0, 0.24, 1.15, '#8f3a30'); },
      tente() { for (const [x, s, c] of [[-0.42, 0.8, '#b98f52'], [0.4, 0.75, '#a5764a'], [0, 1, '#c9a262']]) { pl([[x - 0.42 * s, 0], [x, -0.74 * s], [x + 0.42 * s, 0]], c); pl([[x - 0.1 * s, 0], [x, -0.42 * s], [x + 0.1 * s, 0]], ENCRE, 0); } },
      ruine() { for (const [x, H1] of [[-0.55, 0.75], [-0.18, 0.42], [0.2, 0.88], [0.55, 0.5]]) { pl([[x - 0.1, 0], [x - 0.09, -H1], [x + 0.02, -H1 - 0.1], [x + 0.1, -H1 + 0.04], [x + 0.1, 0]], '#d8cba8'); tr([[x - 0.15, 0], [x + 0.15, 0]], 0.09); } tr([[0.1, -0.9], [0.62, -0.62]], 0.08); },
      grotte() { pl([[-0.95, 0], [-0.7, -0.62], [-0.2, -1.05], [0.35, -0.95], [0.8, -0.5], [0.98, 0]], '#b59a70'); pl([[-0.38, 0], [-0.36, -0.36], [-0.14, -0.6], [0.14, -0.6], [0.36, -0.36], [0.38, 0]], '#241812'); },
      terrier() { pl([[-1, 0], [-0.75, -0.55], [-0.2, -0.86], [0.4, -0.78], [0.85, -0.42], [1, 0]], '#96794a'); pl([[-0.27, 0], [-0.25, -0.3], [0, -0.5], [0.25, -0.3], [0.27, 0]], '#241812'); tr([[-0.4, -0.02], [-0.36, -0.4], [0, -0.66], [0.36, -0.4], [0.4, -0.02]], 0.12, '#5d3d20'); tr([[0.5, -0.6], [0.72, -1.05], [0.62, -0.95]], 0.06); },
      sanctuaire() { pl([[-0.75, 0], [-0.62, -0.12], [0.62, -0.12], [0.75, 0]], '#d9cba4'); for (const x of [-0.45, 0.45]) pl([[x - 0.08, -0.12], [x - 0.08, -0.72], [x + 0.08, -0.72], [x + 0.08, -0.12]], '#e6dab6'); pl([[-0.72, -0.72], [0, -1.18], [0.72, -0.72]], '#7a8fa8'); g.beginPath(); g.arc(0, -0.42, 0.15, 0, 7); g.fillStyle = '#e8c25c'; g.fill(); g.lineWidth = 0.05; g.stroke(); },
      canon() { pl([[-0.5, -0.2], [0.55, -0.58], [0.64, -0.36], [-0.4, 0.04]], '#6b6259'); g.beginPath(); g.arc(-0.1, 0, 0.26, 0, 7); g.fillStyle = '#8a6a44'; g.fill(); g.lineWidth = 0.06; g.stroke(); tr([[-0.36, 0], [0.16, 0]]); tr([[-0.1, -0.26], [-0.1, 0.26]]); },
      pont() { g.beginPath(); g.moveTo(-0.7, 0); g.quadraticCurveTo(0, -0.62, 0.7, 0); g.lineTo(0.5, 0.06); g.quadraticCurveTo(0, -0.34, -0.5, 0.06); g.closePath(); g.fillStyle = '#c4a36c'; g.fill(); g.lineWidth = 0.055; g.strokeStyle = ENCRE; g.stroke(); },
      source() { for (const x of [-0.35, 0.05, 0.42]) { g.beginPath(); g.moveTo(x, -0.2); g.bezierCurveTo(x - 0.24, -0.5, x + 0.24, -0.7, x, -1.05); g.strokeStyle = 'rgba(60,90,104,.8)'; g.lineWidth = 0.07; g.stroke(); } g.beginPath(); g.ellipse(0, 0, 0.75, 0.24, 0, 0, 7); g.fillStyle = '#8fc0c4'; g.fill(); g.strokeStyle = ENCRE; g.lineWidth = 0.055; g.stroke(); },
      chaudron() { g.beginPath(); g.ellipse(0, -0.3, 0.46, 0.4, 0, 0, 7); g.fillStyle = '#4a423c'; g.fill(); g.strokeStyle = ENCRE; g.lineWidth = 0.06; g.stroke(); g.beginPath(); g.ellipse(0, -0.56, 0.4, 0.13, 0, 0, 7); g.fillStyle = '#8fc53f'; g.fill(); g.stroke(); for (const x of [-0.16, 0.1]) { g.beginPath(); g.arc(x, -0.82, 0.075, 0, 7); g.fillStyle = '#b7dc62'; g.fill(); g.stroke(); } },
      donjon() { pl([[-0.75, 0.05], [-0.75, -0.8], [-0.4, -1.2], [0.4, -1.2], [0.75, -0.8], [0.75, 0.05]], '#a2937a', 0.07); const q = g.createRadialGradient(0, -0.45, 0.05, 0, -0.45, 0.6); q.addColorStop(0, '#f0c9ff'); q.addColorStop(0.5, '#9b55c9'); q.addColorStop(1, '#3f1d5c'); pl([[-0.42, 0.05], [-0.42, -0.6], [-0.2, -0.9], [0.2, -0.9], [0.42, -0.6], [0.42, 0.05]], q, 0.07); },
      champignons() { for (const [x, s] of [[-0.5, 0.8], [0.45, 0.9], [0, 1.25]]) { pl([[x - 0.08 * s, 0], [x - 0.05 * s, -0.6 * s], [x + 0.05 * s, -0.6 * s], [x + 0.08 * s, 0]], '#dccfae'); g.beginPath(); g.moveTo(x - 0.42 * s, -0.5 * s); g.quadraticCurveTo(x, -1.25 * s, x + 0.42 * s, -0.5 * s); g.closePath(); g.fillStyle = '#b77f3f'; g.fill(); g.strokeStyle = ENCRE; g.lineWidth = 0.055; g.stroke(); } },
      bateau() { pl([[-0.7, -0.1], [0.8, -0.1], [0.5, 0.22], [-0.5, 0.22]], '#8a5f38'); tr([[0, -0.1], [0, -1.1]], 0.07); pl([[0.06, -1.05], [0.62, -0.3], [0.06, -0.24]], '#f3ead0'); pl([[-0.06, -0.92], [-0.46, -0.3], [-0.06, -0.24]], '#e8dcb8'); },
      grandroc() { pl([[-0.95, 0.35], [-0.85, -0.3], [-0.4, -0.55], [-0.3, -1], [0.2, -1.1], [0.45, -0.6], [0.9, -0.35], [1, 0.35]], '#a2958a', 0.045); tr([[-0.3, -1], [-0.12, -0.4], [-0.3, 0.3]], 0.035); tr([[0.2, -1.1], [0.32, -0.4], [0.2, 0.3]], 0.035); tr([[0.45, -0.6], [0.62, 0.1]], 0.03); },
      rochenoire() { // la montagne et sa porte, lave au pied
        pl([[-1.15, 0.3], [-0.82, -0.22], [-0.55, -0.42], [-0.32, -0.86], [-0.08, -1.12], [0.14, -1.08], [0.36, -0.74], [0.62, -0.4], [0.9, -0.16], [1.18, 0.3]], '#6b5b52', 0.03); pl([[0.03, -1.1], [0.14, -1.08], [0.36, -0.74], [0.62, -0.4], [0.9, -0.16], [1.18, 0.3], [0.35, 0.3], [0.2, -0.3], [0.1, -0.7]], 'rgba(40,28,24,.5)', 0); for (const p of [[[-0.08, -1.12], [-0.16, -0.6], [-0.36, -0.2]], [[0.14, -1.08], [0.2, -0.55], [0.44, -0.1]], [[-0.55, -0.42], [-0.62, 0], [-0.8, 0.26]], [[0.62, -0.4], [0.66, 0], [0.84, 0.26]]]) tr(p, 0.022);
        pl([[-0.17, 0.3], [-0.17, -0.02], [0, -0.17], [0.17, -0.02], [0.17, 0.3]], '#1c100c', 0.03); g.fillStyle = '#ff9a3c'; g.globalAlpha = 0.85; g.beginPath(); g.ellipse(0, 0.24, 0.12, 0.05, 0, 0, 7); g.fill(); g.globalAlpha = 1; },
      scholomance() { for (const [x, w, H1] of [[-0.62, 0.14, 0.72], [0.62, 0.14, 0.72], [-0.26, 0.17, 1.02], [0.3, 0.17, 0.92]]) tour(x, 0, w, H1, '#4d4668'); pl([[-0.5, 0], [-0.5, -0.5], [0.5, -0.5], [0.5, 0]], '#c9bb95', 0.04); pl([[-0.6, -0.48], [0, -0.92], [0.6, -0.48]], '#4d4668', 0.04); pl([[-0.11, 0], [-0.11, -0.22], [0, -0.33], [0.11, -0.22], [0.11, 0]], '#7d3fb0', 0.035); },
      stratholme() { for (const [x, H1] of [[-0.8, 0.6], [-0.4, 0.86], [0.42, 0.8], [0.82, 0.58]]) tour(x, 0, 0.12, H1, '#7a3a2c'); pl([[-0.95, 0.04], [-0.95, -0.36], [0.95, -0.36], [0.95, 0.04]], '#c3b28b', 0.04); for (let i = -4; i < 5; i++) pl([[i * 0.21 - 0.06, -0.34], [i * 0.21 - 0.06, -0.45], [i * 0.21 + 0.06, -0.45], [i * 0.21 + 0.06, -0.34]], '#c3b28b', 0.03); for (const [x, s] of [[-0.58, 0.3], [0.1, 0.42], [0.62, 0.32]]) { g.beginPath(); g.moveTo(x - 0.1, -0.42); g.quadraticCurveTo(x - 0.16, -0.42 - s * 0.6, x, -0.42 - s); g.quadraticCurveTo(x + 0.17, -0.42 - s * 0.5, x + 0.1, -0.42); g.fillStyle = '#e2752a'; g.fill(); } pl([[-0.15, 0.04], [-0.15, -0.18], [0, -0.3], [0.15, -0.18], [0.15, 0.04]], '#7d3fb0', 0.035); },
      arbremonde() { // Nordrassil : racines, tronc, houppier en grappes
        pl([[-0.5, 0.42], [-0.2, 0.18], [-0.13, -0.25], [-0.3, -0.5], [0.3, -0.5], [0.13, -0.25], [0.2, 0.18], [0.5, 0.42], [0.18, 0.32], [0.05, 0.44], [-0.08, 0.32]], '#8d6b45', 0.03); tr([[-0.05, 0.25], [-0.03, -0.35]], 0.018); tr([[0.06, 0.25], [0.05, -0.35]], 0.018);
        for (const [x, y, r, c] of [[-0.52, -0.5, 0.3, '#587c3c'], [0.52, -0.5, 0.3, '#54783a'], [-0.28, -0.82, 0.33, '#668c44'], [0.3, -0.82, 0.33, '#628840'], [0, -0.58, 0.36, '#6f9549'], [0, -1.06, 0.3, '#7ba353']]) { g.beginPath(); for (let i = 0; i <= 40; i++) { const t = i / 40 * PI * 2, q = r * (1 + 0.09 * abs(sin(t * 5))); g[i ? 'lineTo' : 'moveTo'](x + cos(t) * q, y + sin(t) * q * 0.82); } g.closePath(); g.fillStyle = c; g.fill(); g.strokeStyle = ENCRE; g.lineWidth = 0.026; g.stroke(); }
        g.fillStyle = 'rgba(214,240,190,.75)'; for (let i = 0; i < 22; i++) { g.beginPath(); g.arc((h() - 0.5) * 1.3, -0.3 - h() * 0.95, 0.018, 0, 7); g.fill(); } },
    };
    l2.sort((a, b) => a[0] - b[0]); for (const [, f] of l2) f();
    if (C.rose && C.rose[0] > x0 + 4 && C.rose[0] < x1 - 4 && C.rose[1] > y0 + 6 && C.rose[1] < y1 - 6) { g.save(); g.translate(X(C.rose[0]), C.rose[1]); const r = 6.2 * z; g.scale(r, r); g.globalAlpha = 0.8; for (let i = 0; i < 8; i++) { g.save(); g.rotate(i * PI / 4); const L = i % 2 ? 0.55 : 1; pl([[0, 0], [0.13, -0.2], [0, -L]], ENCRE, 0.02); pl([[0, 0], [-0.13, -0.2], [0, -L]], '#f1e3bd', 0.02); g.restore(); } g.beginPath(); g.arc(0, 0, 0.62, 0, 7); g.strokeStyle = ENCRE; g.lineWidth = 0.03; g.stroke(); g.restore(); }

    vieillir(g, W, H, h);
  }

  // ─── Plan d'un donjon : des salles à l'encre dans la roche hachurée, du plus bas étage au plus haut ───
  function peindrePlan(canvas, id, cadre) {
    const C = CARTES[id], [x0, y0, x1, y1] = cadre, W = canvas.width, H = canvas.height, g = canvas.getContext('2d'), L = (x1 - x0) * 1.5, k = W / L, z = L / 100, h = graine(id.length * 733 + Math.round(x0 * 7 + y0 * 13)); // z : un centième de la largeur du dessin
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.lineCap = g.lineJoin = 'round'; g.fillStyle = css(PAPIER); g.fillRect(0, 0, W, H); g.setTransform(k, 0, 0, k, -x0 * 1.5 * k, -y0 * k);
    // Contour tracé à la main : arêtes coupées en petits pas, à peine décalés
    const main = (p) => p.flatMap(([ax, ay], i) => { const [bx, by] = p[(i + 1) % p.length], a = ax * 1.5, dx = bx * 1.5 - a, dy = by - ay, n = max(1, Math.round(hypot(dx, dy) / (1.6 * z))); return Array.from({ length: n }, (_, j) => [a + dx * j / n + (h() - 0.5) * 0.2 * z, ay + dy * j / n + (h() - 0.5) * 0.2 * z]); });
    const etages = C.plan.map((e) => ({ ...e, salles: e.salles.map(main), trous: (e.trous || []).map(main) })), formes = etages.flatMap((e) => e.salles), chemin = (l) => { g.beginPath(); for (const p of l) { p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); } };
    const trait = (p, w = 0.2, c = ENCRE) => { g.strokeStyle = c; g.lineWidth = w * z; g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); }, forme = (p, c, w = 0.2) => { g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fillStyle = c; g.fill(); if (w) { g.strokeStyle = ENCRE; g.lineWidth = w * z; g.stroke(); } };

    // La roche : lavis bruni, puis de petits faisceaux de hachures le long des murs
    g.globalCompositeOperation = 'multiply'; for (let i = 0; i < 26; i++) { const x = x0 * 1.5 + h() * L, y = y0 + h() * (y1 - y0), r = (9 + h() * 20) * z, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(150,104,62,.17)'); q.addColorStop(1, 'rgba(150,104,62,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
    chemin(formes); g.strokeStyle = 'rgba(120,78,44,.2)'; for (const w of [9, 5.4]) { g.lineWidth = w * z; g.stroke(); } g.globalCompositeOperation = 'source-over';
    const pas = 1.75 * z; for (let y = y0 - pas; y < y1 + pas; y += pas) for (let x = x0 * 1.5 - pas; x < x1 * 1.5 + pas; x += pas) {
      const a = x + (h() - 0.5) * pas * 0.7, b = y + (h() - 0.5) * pas * 0.7; if (formes.some((p) => dans(p, a, b))) continue; const d = min(...formes.map((p) => loin([...p, p[0]], a, b))); if (d > (2.7 + h() * 1.5) * z) continue;
      const t = h() * PI, c = cos(t), s = sin(t), l = (0.75 + h() * 0.35) * z; for (const q of [-0.58, 0, 0.58]) { const u = a - s * q * z, v = b + c * q * z; trait([[u - c * l, v - s * l], [u + c * l, v + s * l]], 0.15, 'rgba(61,42,26,.62)'); }
    }

    for (const [n, e] of etages.entries()) {
      const bas = Boolean(e.profond), tout = [...e.salles, ...e.trous], sol = bas ? [203, 180, 137] : [247, 236, 206];
      if (n && !etages[n - 1].profond) { g.save(); g.shadowColor = 'rgba(40,20,8,.75)'; g.shadowBlur = 2.6 * z * k; g.shadowOffsetY = 0.7 * z * k; chemin(e.salles); g.fillStyle = css(sol); g.fill(); g.restore(); }
      chemin(tout); g.strokeStyle = bas ? '#5d432b' : ENCRE; g.lineWidth = (bas ? 0.7 : 1.15) * z; g.stroke(); g.fillStyle = css(sol); g.fill('evenodd');
      g.save(); chemin(tout); g.clip('evenodd');
      g.strokeStyle = 'rgba(110,74,38,.13)'; g.lineWidth = 0.12 * z; const m = 3.1 * z; for (let x = Math.ceil(x0 * 1.5 / m) * m; x < x1 * 1.5; x += m) { g.beginPath(); g.moveTo(x, y0); g.lineTo(x, y1); g.stroke(); } for (let y = Math.ceil(y0 / m) * m; y < y1; y += m) { g.beginPath(); g.moveTo(x0 * 1.5, y); g.lineTo(x1 * 1.5, y); g.stroke(); }
      chemin(tout); for (const [w, a] of [[4.4, 0.08], [2.6, 0.12], [1.3, 0.2]]) { g.strokeStyle = `rgba(104,66,30,${a})`; g.lineWidth = w * z; g.stroke(); }
      if (bas) { g.strokeStyle = 'rgba(61,42,26,.16)'; g.lineWidth = 0.14 * z; for (let x = x0 * 1.5 - (y1 - y0); x < x1 * 1.5; x += 1.5 * z) { g.beginPath(); g.moveTo(x, y1); g.lineTo(x + y1 - y0, y0); g.stroke(); } }
      g.restore();
      for (const p of e.trous) { g.save(); chemin([p]); g.clip(); g.fillStyle = 'rgba(56,34,18,.5)'; g.fill(); chemin([p]); g.strokeStyle = 'rgba(30,14,6,.4)'; for (const w of [3.4, 1.8]) { g.lineWidth = w * z; g.stroke(); } g.restore(); chemin([p]); g.strokeStyle = ENCRE; g.lineWidth = 0.42 * z; g.stroke(); }
      // Marches et ponts : des traits serrés, en travers de la marche
      for (const [l, pont] of [[e.marches || [], false], [e.ponts || [], true]]) for (const [ax, ay, bx, by, sens] of l) {
        const a = ax * 1.5, b = bx * 1.5, v = sens === 'v', long = v ? b - a : by - ay, q = Math.round(long / ((pont ? 0.95 : 0.8) * z)); if (pont) { g.fillStyle = 'rgba(176,124,66,.55)'; g.fillRect(a, ay, b - a, by - ay); }
        for (let i = 0; i <= q; i++) { const t = i / q, d = (h() - 0.5) * 0.14 * z; trait(v ? [[a + long * t + d, ay + 0.1 * z], [a + long * t - d, by - 0.1 * z]] : [[a + 0.1 * z, ay + long * t + d], [b - 0.1 * z, ay + long * t - d]], pont ? 0.2 : 0.24, 'rgba(61,42,26,.78)'); }
        if (pont) for (const s of [0, 1]) trait(v ? [[a, s ? by : ay], [b, s ? by : ay]] : [[s ? b : a, ay], [s ? b : a, by]], 0.42);
      }
      for (const [ax, ay, bx, by] of e.passages || []) { g.fillStyle = css(sol); g.fillRect(ax * 1.5 + 0.55 * z, ay, (bx - ax) * 1.5 - 1.1 * z, by - ay); }
      for (const [x, y, r] of e.eboulis || []) for (let i = 0; i < 6; i++) { const t = i * 2.4 + h(), d = r * (0.25 + h() * 0.75), s = r * (0.3 + h() * 0.22), cx = x * 1.5 + cos(t) * d, cy = y + sin(t) * d; forme(Array.from({ length: 6 }, (_, j) => [cx + cos(j * 1.05) * s * (0.75 + h() * 0.4), cy + sin(j * 1.05) * s * (0.7 + h() * 0.4)]), i % 2 ? '#cdb487' : '#bda277', 0.18); }
    }

    // Repères : dessinés autour de (0, 0), dans un carré d'une unité
    const pl = (p, c, w = 0.07) => { g.beginPath(); p.forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b))); g.closePath(); g.fillStyle = c; g.fill(); if (w) { g.strokeStyle = ENCRE; g.lineWidth = w; g.stroke(); } }, li = (p, w = 0.08, c = ENCRE) => { g.beginPath(); p.forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b))); g.strokeStyle = c; g.lineWidth = w; g.stroke(); }, rond = (x, y, a, b, c, w = 0.07) => { g.beginPath(); g.ellipse(x, y, a, b, 0, 0, 7); g.fillStyle = c; g.fill(); if (w) { g.strokeStyle = ENCRE; g.lineWidth = w; g.stroke(); } };
    const crane = (x, y, s) => { g.save(); g.translate(x, y); g.scale(s, s); pl([[-0.2, 0.2], [-0.2, 0.42], [0.2, 0.42], [0.2, 0.2]], '#efe5c8', 0.09); rond(0, 0, 0.36, 0.32, '#efe5c8', 0.09); for (const d of [-0.14, 0.14]) rond(d, 0.03, 0.09, 0.1, ENCRE, 0); g.restore(); };
    const OBJETS = {
      portail() { const q = g.createRadialGradient(0, 0, 0.05, 0, 0, 1); q.addColorStop(0, '#f3d3ff'); q.addColorStop(0.45, '#9b55c9'); q.addColorStop(1, '#3f1d5c'); rond(0, 0, 0.62, 0.9, q, 0.09); for (const s of [0.36, 0.62]) { g.beginPath(); g.ellipse(0, 0, 0.62 * s, 0.9 * s, 0.5, 0.4, 5.4); g.strokeStyle = 'rgba(250,226,255,.8)'; g.lineWidth = 0.07; g.stroke(); } },
      rateau() { for (const x of [-0.4, 0, 0.4]) { li([[x, 0.75], [x + 0.12, -0.55]], 0.11, '#6b4a2a'); pl([[x + 0.02, -0.5], [x + 0.14, -1], [x + 0.26, -0.48]], '#c9c2b4', 0.07); } li([[-0.62, 0.2], [0.72, 0.1]], 0.12); },
      coffre() { pl([[-0.62, 0.45], [-0.62, -0.1], [0.62, -0.1], [0.62, 0.45]], '#c98f3c', 0.1); g.beginPath(); g.moveTo(-0.66, -0.1); g.quadraticCurveTo(0, -0.85, 0.66, -0.1); g.closePath(); g.fillStyle = '#e2b25a'; g.fill(); g.strokeStyle = ENCRE; g.lineWidth = 0.1; g.stroke(); rond(0, 0.04, 0.13, 0.15, '#f6e6b4', 0.08); },
      oeufs() { for (const [x, y, c] of [[-0.42, 0.1, '#e9dfe6'], [0.42, 0.08, '#dccfda'], [0, 0.32, '#f4edf0']]) rond(x, y, 0.33, 0.44, c, 0.09); },
      toile() { const c = 'rgba(61,42,26,.5)'; for (let i = 0; i < 7; i++) { const t = i * PI * 2 / 7; li([[0, 0], [cos(t), sin(t)]], 0.05, c); } for (const r of [0.35, 0.65, 0.92]) li(Array.from({ length: 8 }, (_, i) => [cos(i * PI * 2 / 7) * r, sin(i * PI * 2 / 7) * r]), 0.05, c); },
      cranes() { for (const [x, y, s] of [[-0.5, 0.25, 0.85], [0.5, 0.28, 0.85], [0, 0.42, 0.9], [-0.24, -0.2, 0.8], [0.27, -0.2, 0.8], [0, -0.62, 0.8]]) crane(x, y, s); },
      os() { for (const t of [0.5, -0.6]) { const c = cos(t) * 0.55, s = sin(t) * 0.55; li([[-c, -s], [c, s]], 0.27); li([[-c, -s], [c, s]], 0.15, '#efe5c8'); for (const d of [-1, 1]) for (const n of [-1, 1]) rond(c * d - s * 0.18 * n, s * d + c * 0.18 * n, 0.13, 0.13, '#efe5c8', 0.05); } },
      caisses() { for (const [x, y, s] of [[-0.42, 0.2, 0.8], [0.45, 0.25, 0.7], [0, -0.4, 0.7]]) { const a = 0.45 * s; pl([[x - a, y + a], [x - a, y - a], [x + a, y - a], [x + a, y + a]], '#c49a5c', 0.08); li([[x - a, y + a], [x + a, y - a]], 0.06); li([[x - a, y - a], [x + a, y + a]], 0.06); } },
    };
    for (const [t, x, y, s] of C.objets || []) { const e = s * z * 1.25; g.save(); g.translate(x * 1.5, y); g.scale(e, e); OBJETS[t]?.(); g.restore(); }
    vieillir(g, W, H, h);
  }

  // ─── Par-dessus : étiquettes, route et épingles ───
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const AILE = 'M-1.5 .5C-1.4-.5-.5-1.1 1.4-1.2 1-.8 .7-.7 .2-.6 .8-.6 1-.5 1.2-.4 .8 0 .4 .1 -.1 .1 .3 .2 .5 .3 .6 .4 -.1 .9-1 .9-1.5 .5Z';
  // Étiquettes : dans le cadre, à l'écart des épingles, du trajet et les unes des autres, au plus près de leur lieu
  function placer(noms, ronds, ligne, hv, e) {
    const pris = []; return noms.map((o) => {
      const l = o.t.length * (o.g === 1 ? 2.55 : 1.52) * e / 2, h1 = 2.6 * e; let mieux = null;
      for (const dy of [0, -2.5, 2.5, -4.5, 4.5, -6.5, 6.5, -9, 9]) for (const dx of [0, -5, 5, -10, 10, -16, 16]) {
        const x = max(l + 2.5, min(147.5 - l, o.x + dx)), y = max(h1 + 2.5, min(hv - 3, o.y + dy)), a = [x - l, y - h1, x + l, y + 0.8]; let c = hypot(x - o.x, (y - o.y) * 1.3) * 0.5;
        for (const [q, w, r] of ronds) if (q > a[0] - r && q < a[2] + r && w > a[1] - r && w < a[3] + r) c += 30; for (const b of pris) if (a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]) c += 40;
        for (const [q, w] of ligne) if (q > a[0] && q < a[2] && w > a[1] && w < a[3]) c += 0.9; if (!mieux || c < mieux.c) mieux = { ...o, x, y, c, a };
      }
      pris.push(mieux.a); return mieux;
    });
  }
  function dessiner(conteneur, { carte, cadre, arrets = [], surArret, route = true }) {
    const C = CARTES[carte], c = cadre || C.cadre || [0, 0, 100, 100], L = (c[2] - c[0]) * 1.5, H = c[3] - c[1], z = L / 150, px = (x) => (x - c[0]) * 1.5 / z, py = (y) => (y - c[1]) / z, vu = (x, y) => x > c[0] && x < c[2] && y > c[1] && y < c[3];
    const pts = arrets.filter((a) => a.x != null && a.n != null && vu(a.x, a.y)), uniques = pts.filter((a, i) => pts.findIndex((b) => b.x === a.x && b.y === a.y) === i), hv = H / z;
    // Une carte relie ses arrêts dans l'ordre ; un plan de donjon a ses propres trajets
    const etapes = C.trajets || (route && uniques.length > 1 ? [uniques.flatMap((a) => [...(a.via || []), [a.x, a.y]])] : []), lignes = etapes.map((l) => lisse(l.map(([x, y]) => [px(x), py(y)]), false, C.trajets ? 6 : 10));
    const trajet = lignes.map((l) => l.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('')).join('');
    const noms = placer((C.noms || []).filter(([, x, y]) => vu(x, y)).map(([t, x, y, g]) => ({ t, x: px(x), y: py(y), g })), [...uniques.map((a) => [px(a.x), py(a.y), 3.1]), ...(C.vols || []).map(([x, y]) => [px(x), py(y), 2.8])], lignes.flat(), hv, conteneur.clientWidth < 520 ? 1.45 : 1);
    const n = conteneur.dataset.id = `m${Math.random().toString(36).slice(2, 8)}`;
    conteneur.classList.add('mini-carte'); conteneur.style.aspectRatio = `${L} / ${H}`; if (C.plan) conteneur.style.maxWidth = `${Math.round((C.haut || 600) * L / H)}px`;
    conteneur.innerHTML = `<canvas aria-hidden="true"></canvas><svg viewBox="0 0 150 ${hv.toFixed(1)}" aria-hidden="true"><defs><mask id="${n}"><path d="${trajet}" pathLength="1" class="voile"/></mask></defs>
      ${trajet ? `<g mask="url(#${n})"><path d="${trajet}" class="route-fond"/><path d="${trajet}" class="route"/></g>` : ''}
      ${noms.map((e) => `<text x="${e.x.toFixed(1)}" y="${e.y.toFixed(1)}" class="lieu${e.g === 1 ? ' grand' : e.g === 2 ? ' eau' : ''}">${esc(e.t)}</text>`).join('')}
      ${(C.vols || []).filter(([x, y]) => vu(x, y)).map(([x, y]) => `<g class="vol" transform="translate(${px(x).toFixed(1)} ${py(y).toFixed(1)})"><circle r="2.5"/><path d="${AILE}"/></g>`).join('')}</svg>
      ${uniques.map((a) => `<button type="button" class="epingle${a.donjon ? ' donjon' : ''}" data-n="${a.n}" style="left:${(px(a.x) / 1.5).toFixed(2)}%;top:${(py(a.y) / hv * 100).toFixed(2)}%" aria-label="${C.plan ? 'Étape' : 'Arrêt'} ${a.n} : ${esc(a.lieu)}"><span>${a.n}</span></button>`).join('')}`;
    for (const b of conteneur.querySelectorAll('.epingle')) b.addEventListener('click', () => surArret?.(+b.dataset.n));
    const toile = conteneur.firstElementChild; let fait = 0;
    const peint = () => { const w = Math.round(conteneur.clientWidth * min(2, devicePixelRatio || 1)); if (!w || abs(w - fait) < 24) return; fait = w; toile.width = w; toile.height = Math.round(w * H / L); (C.plan ? peindrePlan : peindre)(toile, carte, c); };
    let att; conteneur._veille?.disconnect(); conteneur._veille = new ResizeObserver(() => { clearTimeout(att); att = setTimeout(peint, fait ? 180 : 0); }); conteneur._veille.observe(conteneur); peint();
  }
  window.Cartes = { dessiner, nom: (id) => CARTES[id]?.nom, CARTES };
})();
