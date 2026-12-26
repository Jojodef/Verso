/* La photo et le film de la pièce : la même scène que celle du Disquaire, dessinée une seconde fois hors de la page, à la
   taille de l'image à partager. Chargé à la demande (RoomShare.jsx), avec three.js. */
import { makeWorld } from './engine.js';
import { readPalette } from './palette.js';
import { PLACES } from './places/index.js';
import { DUREE, pose } from './shots.js';

const DEPART = { yaw: Math.PI / 4, pitch: 0.46, zoom: 1, x: 0, y: 0, z: 0 };
const ATTENTE = 8000; // ms : au-delà, les pochettes manquantes restent typographiques

/**
 * el : un élément qui porte data-room ; state : ce que montre la pièce (comme World3D) ; width × height : l'image.
 * → { canvas, duree, photo(), film(t), rembobine(), dispose() }. Lève une erreur sans WebGL.
 */
export async function makeFilm({ el, state, width, height, lift, margin }) {
  // sans WebGL, on s'arrête avant que three.js ne remplisse la console d'erreurs
  const essai = document.createElement('canvas').getContext('webgl2');
  if (!essai) throw new Error('WebGL absent');
  essai.getExtension('WEBGL_lose_context')?.loseContext();
  const canvas = document.createElement('canvas');
  const world = makeWorld({
    canvas,
    places: PLACES,
    palette: readPalette(el),
    fixed: { width, height, lift, margin },
  });
  world.set(state, true);
  await Promise.race([world.ready(), new Promise(ok => setTimeout(ok, ATTENTE))]);
  // le bras se pose et la lumière monte avant la première image
  for (let i = 0; i < 60; i++) world.advance(0.05);
  let last = 0;
  return {
    canvas,
    duree: DUREE,
    photo() {
      world.shoot(DEPART, 0);
    },
    rembobine() {
      last = 0;
    },
    /** L'image du film à l'instant t (secondes), après celle d'avant. */
    film(t) {
      world.shoot(pose(t), Math.max(0, Math.min(0.1, t - last)));
      last = t;
    },
    dispose: () => world.dispose(),
  };
}
