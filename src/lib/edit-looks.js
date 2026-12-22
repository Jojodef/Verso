/* Réglages d'un edit : direction artistique, palette, rythme et entrée du texte. Données pures, sans navigateur : lues par la
   fenêtre « Créer un visuel », par le dessin (edit25d.js) et par le prompt (storyboard.js), qui disent donc la même chose. */

/**
 * Palettes : [nom, encre (foncé), papier (clair), accent, 2e accent, 3e accent]. L'encre doit rester lisible sur l'accent :
 * les mots forts y sont écrits.
 */
export const PALETTES = {
  verso: ['Verso', '#181918', '#E6E1D6', '#C47A44', '#8A5230', '#D8BD93'],
  nb: ['Brut N&B', '#121212', '#F1F1EC', '#B9B9B3', '#62625E', '#DCDCD6'],
  electrique: ['Électrique', '#0F1020', '#F5F5FF', '#FFDD00', '#2B45FF', '#FF6A1F'],
  sepia: ['Sépia', '#2A1C12', '#F0E3C8', '#D08C42', '#7C4B28', '#DBC292'],
  comics: ['Comics', '#131313', '#FFF9EA', '#FFD21F', '#E3263B', '#2478FF'],
  arcade: ['Arcade', '#150F2E', '#F6F1FF', '#FF74B0', '#4257E8', '#43DFC6'],
  console: ['Console', '#10220F', '#E6F2BC', '#9CC742', '#3E7738', '#C6DC82'],
  feutres: ['Feutres', '#1E1C18', '#F7F1E5', '#FFB08F', '#2F6DB3', '#F3C532'],
  flyer: ['Flyer', '#1D1020', '#FFF3E2', '#FF8148', '#CF2378', '#8BDB62'],
  riso: ['Riso', '#17253D', '#F8F2E4', '#FF8064', '#23877B', '#FFCB52'],
};

/**
 * Directions artistiques. `pals` : palettes proposées, la première est celle du style. `prompt` et `mood` : matière et
 * ambiance pour le prompt vidéo.
 */
export const DAS = [
  {
    id: 'papier',
    name: 'Diorama papier',
    desc: 'Papier découpé, couches en relief',
    pals: ['verso', 'nb', 'sepia', 'riso'],
    prompt:
      'Diorama en papier découpé 2.5D : couches de papier épais superposées, bords nets coupés au cutter, ombres portées douces entre les couches, objets suspendus à un fil.',
    mood: 'un théâtre miniature où des objets du quotidien flottent, trop grands pour la ville qui les entoure',
  },
  {
    id: 'iso',
    name: 'Isométrique brutaliste',
    desc: 'Blocs de béton, vue isométrique',
    pals: ['verso', 'nb', 'electrique', 'sepia'],
    prompt:
      'Isométrique brutaliste 2.5D : blocs de béton massifs en projection isométrique, arêtes franches, fentes de fenêtres, lumière rasante, objets extrudés posés sur un socle.',
    mood: 'une cité impossible, sans habitants, où un objet monumental est exposé comme une statue',
  },
  {
    id: 'noir',
    name: 'Roman graphique noir',
    desc: 'Encre, trame et contre-jour',
    pals: ['verso', 'nb', 'electrique', 'sepia'],
    prompt:
      'Roman graphique noir 2.5D : aplats d’encre, trame de points, contre-jour, pluie en diagonale, cadre de case de bande dessinée, texte en cartouches.',
    mood: 'une nuit de rêve éveillé, où l’objet remplace la lune au-dessus des toits',
  },
  {
    id: 'affiche',
    name: 'Affiche brutaliste',
    desc: 'Lettres géantes, aplats qui claquent, bloc noir et blanc',
    pals: ['electrique', 'verso', 'nb', 'sepia'],
    prompt:
      'Affiche brutaliste animée : typographie condensée géante alignée à gauche, aplats de couleur unis qui changent à chaque plan, un bloc photo noir et blanc très contrasté à lignes de trame, aucune ombre douce.',
    mood: 'une propagande absurde : l’objet est traité comme un monument officiel, hors d’échelle',
  },
  {
    id: 'pop',
    name: 'Pop art',
    desc: 'Trame de comics, gros contours noirs, couleurs vives',
    pals: ['comics', 'verso', 'nb', 'electrique'],
    prompt:
      'Pop art façon comics imprimé : fond à points de trame et rayons, éclat en étoile, contours noirs épais, couleurs saturées en aplat, léger décalage d’impression.',
    mood: 'un objet banal devenu super-héros, figé en pleine explosion',
  },
  {
    id: 'pixel',
    name: 'Pixel art',
    desc: 'Jeu rétro 8/16 bits, boîte de dialogue, grille',
    pals: ['arcade', 'verso', 'nb', 'console'],
    prompt:
      'Pixel art 16 bits : grands pixels carrés alignés sur une seule grille, tramage en damier dans le ciel, ville en défilement parallaxe, texte en police bitmap dans une boîte de dialogue de jeu, fine grille d’écran.',
    mood: 'un niveau de jeu qui n’existe pas, où l’objet géant est le boss qui flotte au-dessus de la ville',
  },
  {
    id: 'collage',
    name: 'Collage tactile',
    desc: 'Pellicule photo, papier déchiré, étoiles au feutre',
    pals: ['feutres', 'verso', 'nb', 'sepia'],
    prompt:
      'Collage fait main : papier texturé et plié, bandes de pellicule photo, découpes en noir et blanc, ruban adhésif, étoiles et gribouillis au feutre, grain très marqué, texte sur des bandes de papier déchiré.',
    mood: 'un carnet de souvenirs qui se recompose tout seul, les proportions ne sont plus fiables',
  },
  {
    id: 'maxi',
    name: 'Maximalisme',
    desc: 'Mot géant en fond, calques empilés, esprit flyer',
    pals: ['flyer', 'verso', 'nb', 'electrique'],
    prompt:
      'Maximalisme de flyer : le mot fort répété en géant derrière tout le reste, calques superposés, damier, macaron en étoile, rubans en travers, objets en plusieurs passes de couleur décalées. Dense mais le texte principal reste lisible.',
    mood: 'un rêve de fête trop plein, où tout veut être au premier plan en même temps',
  },
  {
    id: 'zine',
    name: 'Zine rap',
    desc: 'Découpé aux ciseaux, bords blancs, silhouettes',
    pals: ['riso', 'verso', 'nb', 'sepia'],
    prompt:
      'Zine photocopié 2.5D : silhouettes à capuche sans visage et immeubles découpés aux ciseaux avec un bord blanc irrégulier, forte parallaxe entre les découpes, traces de photocopieuse, mots découpés un par un dans des papiers différents.',
    mood: 'une foule de papier immobile devant un objet géant posé sur la ville',
  },
];
export const daOf = id => DAS.find(x => x.id === id) || DAS[0];

/** Rythme : [identifiant, nom, durée totale en secondes]. */
export const RYTHMES = [
  ['rapide', 'Rapide', 5],
  ['standard', 'Standard', 8],
  ['pose', 'Posé', 12],
];
/** Entrée du texte : [identifiant, nom, consigne du prompt]. */
export const ENTREES = [
  ['mot', 'Mot par mot', 'le texte apparaît mot par mot, au rythme de la phrase'],
  ['bloc', 'Bloc par bloc', 'le texte arrive ligne par ligne, chaque ligne d’un seul bloc'],
  ['net', 'Apparition nette', 'le texte est là dès la première image de chaque plan, sans animation'],
];

/** Visuel au centre : [identifiant, nom]. L'icône est l'objet dessiné tiré de la phrase. */
export const VISUELS = [
  ['cover', 'Pochette'],
  ['artist', 'Artiste'],
  ['icon', 'Icône'],
  ['none', 'Aucun'],
];
/** Formats de l'image fixe : [identifiant, nom, hauteur pour 1080 de large]. */
export const FORMATS = [
  ['story', 'Story 9:16', 1920],
  ['post', 'Post 4:5', 1350],
  ['carre', 'Carré 1:1', 1080],
];

/** Réglage de départ d'un style : { da, pal, entry }. Toujours le même objet, pour ne pas redessiner sans raison. */
const LOOKS = Object.fromEntries(DAS.map(d => [d.id, { da: d.id, pal: d.pals[0], entry: 'mot' }]));
export const defaultLook = da => LOOKS[da] || LOOKS.papier;
