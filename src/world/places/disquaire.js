/* La première pièce : le Disquaire. Distances en mètres du modèle, depuis le coin du fond ; le long d'un mur, x va de gauche
   à droite quand on le regarde de l'intérieur. */
import { door, poster, shopWindow } from '../parts/facade.js';
import { gallery } from '../parts/gallery.js';
import { hifi } from '../parts/hifi.js';
import { lighting } from '../parts/lighting.js';
import { crate, headphones, pile, plant, pouf, rug } from '../parts/lounge.js';
import { shell } from '../parts/shell.js';

export default {
  id: 'disquaire',
  name: 'Disquaire',
  at: [0, 0], // sa place dans le monde
  size: [2.3, 2.3], // largeur, profondeur
  height: 2.5,
  view: { yaw: Math.PI / 4, pitch: 0.46 }, // la vue de départ
  // dans l'ordre : la coque pose les murs, le reste s'y accroche
  parts: [
    [shell],
    [lighting, { at: [1.02, 1.02], y: 1.86 }],
    // emplacements 1 à 9 ; l'emplacement 0 est la pochette au-dessus de la platine (hifi)
    [gallery, { wall: 'left', from: 1, rows: [1.86, 1.23, 0.6], cols: [0.52, 1.06, 1.6] }],
    [hifi, { wall: 'right', span: [0.12, 2.18] }],
    [rug, { at: [1.32, 1.34], size: [1.26, 1.26] }],
    [pouf, { at: [1.62, 1.12] }],
    [crate, { at: [0.3, 1.42], turn: Math.PI / 2 }],
    [plant, { at: [0.24, 2.04] }],
    [pile, { at: [1.02, 1.7] }],
    [headphones, { at: [1.5, 1.78], turn: 0.5 }],
    [shopWindow, { wall: 'front', at: [1.15, 0.85], size: [1.5, 1.15] }],
    [door, { wall: 'side', at: 0.62 }],
    [poster, { wall: 'side', at: [1.62, 0.95], size: [0.56, 0.8], lines: ['Paroles', 'Notes', 'Vinyles'], tone: 2 }],
  ],
};
