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

// sous Node (tests), la liste n'est pas posée
const DROPPED = droppedPhotos(typeof __PHOTOS_DEPOSEES__ === 'undefined' ? [] : __PHOTOS_DEPOSEES__);

/** { img, at, credit, page, own } ou null. own : photo fournie par le propriétaire (servie par Verso). */
export function photoOf(id) {
  const own = Object.hasOwn(PHOTOS_MAISON, id) ? PHOTOS_MAISON[id] : Object.hasOwn(DROPPED, id) ? DROPPED[id] : null;
  if (own) return { ...own, own: true };
  if (!Object.hasOwn(PHOTOS, id)) return null;
  const p = PHOTOS[id];
  return { img: p.img, at: p.at, page: p.page, credit: `Photo : ${p.by}, ${p.lic}, recadrée et retouchée`, own: false };
}
