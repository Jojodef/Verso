/* La photo d'un artiste, pour la bannière de sa page et le visuel « Artiste » du studio. Dans l'ordre : la photo saisie dans
   data/photos-maison.js, sinon un fichier déposé dans public/artistes/ sous le nom <slug>.webp|jpg|png (la liste des fichiers
   est posée par vite.config.js), sinon la photo libre de data/photos.js. */
import { PHOTOS_MAISON } from '../data/photos-maison.js';
import { PHOTOS } from '../data/photos.js';

const EXTENSIONS = ['webp', 'jpg', 'png']; // à plusieurs fichiers pour un artiste, la première gagne

/** Noms de fichiers → { slug: photo }. */
export function droppedPhotos(files) {
  const found = {};
  for (const ext of [...EXTENSIONS].reverse())
    for (const f of files) {
      const m = /^([a-z0-9-]+)\.([a-z]+)$/.exec(f);
      if (m && m[2] === ext) found[m[1]] = { img: '/artistes/' + f, at: [0.5, 0.3, 1], credit: '', page: '' };
    }
  return found;
}

/* Le visage sur les photos libres, pour la bannière : [x, y] de 0 à 1, relevé à l'œil. Sans entrée ici, `at` sert (cadrage
   de photos.js) ; sans les deux, la photo est calée en haut. */
const VISAGES = {
  '8ruki': [0.47, 0.33],
  'alpha-wann': [0.45, 0.18],
  arsenik: [0.5, 0.3],
  'aya-nakamura': [0.57, 0.35],
  danyl: [0.43, 0.24],
  dinos: [0.42, 0.2],
  hamza: [0.32, 0.14],
  isha: [0.6, 0.2],
  jeanjass: [0.42, 0.33],
  josman: [0.55, 0.38],
  'la-feve': [0.47, 0.24],
  'la-mano-1-9': [0.55, 0.24],
  laylow: [0.5, 0.1],
  makala: [0.52, 0.33],
  stavo: [0.5, 0.23],
  theodora: [0.5, 0.22],
  tiakola: [0.6, 0.2],
  zamdane: [0.5, 0.24],
  ziak: [0.66, 0.24],
  zinee: [0.55, 0.38],
  zola: [0.55, 0.18],
  booba: [0.45, 0.25],
  damso: [0.5, 0.25],
  gazo: [0.48, 0.2],
  iam: [0.55, 0.2],
  'kery-james': [0.45, 0.18],
  'la-fouine': [0.57, 0.17],
  lacrim: [0.55, 0.22],
  'mc-solaar': [0.45, 0.2],
  niro: [0.47, 0.22],
  niska: [0.53, 0.22],
  rohff: [0.52, 0.25],
  sch: [0.4, 0.25],
  werenoi: [0.45, 0.17],
};

/**
 * `object-position` qui amène le visage vers le milieu haut du cadre (le bas est fondu, et sur grand écran la gauche aussi),
 * pour une image de taille `image` = [l, h] en `object-fit: cover` dans un cadre `box` = [l, h].
 */
export function facePosition(face, image, box) {
  const scale = Math.max(box[0] / image[0], box[1] / image[1]);
  return [0.55, 0.4]
    .map((target, i) => {
      const size = image[i] * scale,
        overflow = size - box[i];
      const p = overflow > 0.5 ? Math.min(1, Math.max(0, (face[i] * size - box[i] * target) / overflow)) : 0.5;
      return `${Math.round(p * 1000) / 10}%`;
    })
    .join(' ');
}

// sous Node (tests), la liste n'est pas posée
const DROPPED = droppedPhotos(typeof __PHOTOS_DEPOSEES__ === 'undefined' ? [] : __PHOTOS_DEPOSEES__);

/** { img, at, face, credit, page, own } ou null. own : photo fournie par le propriétaire (servie par Verso). */
export function photoOf(id) {
  const own = Object.hasOwn(PHOTOS_MAISON, id) ? PHOTOS_MAISON[id] : Object.hasOwn(DROPPED, id) ? DROPPED[id] : null;
  if (own) return { ...own, own: true };
  if (!Object.hasOwn(PHOTOS, id)) return null;
  const p = PHOTOS[id];
  return {
    img: p.img,
    at: p.at,
    face: Object.hasOwn(VISAGES, id) ? VISAGES[id] : p.at?.slice(0, 2),
    page: p.page,
    credit: `Photo : ${p.by}, ${p.lic}, recadrée et retouchée`,
    own: false,
  };
}
