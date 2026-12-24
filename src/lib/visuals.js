/* Images qui peuvent remplacer l'icône d'un visuel : pochette de l'album, photo de l'artiste (fournie : data/photos-maison.js,
   sinon libre : data/photos.js). */
import { useEffect, useState } from 'react';
import { AL, O, S } from '../data/index.js';
import { PHOTOS_MAISON } from '../data/photos-maison.js';
import { PHOTOS } from '../data/photos.js';
import { loadPic } from './edit-pics.js';
import { slug } from './slug.js';

/** Sources d'une punchline : { cover, artist, real }. p = punchline proposée, sinon k vient du catalogue. */
export function sourcesOf(k, p, artist) {
  const al = AL[S[p ? p.s : O[k]]?.al],
    id = slug(artist),
    own = Object.hasOwn(PHOTOS_MAISON, id) ? PHOTOS_MAISON[id] : null,
    ph = !own && Object.hasOwn(PHOTOS, id) ? PHOTOS[id] : null;
  return {
    real: !!al?.reel,
    cover: al ? { key: al.img, url: al.img } : null,
    artist: own
      ? { key: own.img, url: own.img, at: own.at, page: own.page || undefined, credit: own.credit || undefined }
      : ph
        ? {
            key: ph.img,
            url: ph.img,
            at: ph.at,
            page: ph.page,
            credit: `Photo : ${ph.by}, ${ph.lic}, recadrée et retouchée`,
          }
        : null,
  };
}

/**
 * Charge le visuel choisi : { pic: { key, img, at, credit, page } | null, loading, note }. Repli : photo → pochette → icône,
 * avec une phrase qui l'explique (`note`).
 */
export function useVisual(src, mode) {
  const [res, setRes] = useState({ mode: null, pic: null, note: '' });
  const wanted = mode === 'cover' || mode === 'artist';
  useEffect(() => {
    if (!wanted) return;
    let off = false;
    (async () => {
      const get = async x => {
        const img = x && (await loadPic(x.url));
        return img ? { ...x, img } : null;
      };
      let pic = mode === 'artist' ? await get(src.artist) : null,
        note = '';
      if (!pic) {
        pic = await get(src.cover);
        const why = !src[mode]
          ? mode === 'artist'
            ? 'Pas de photo libre de droits pour cet artiste'
            : 'Pas de pochette pour ce son'
          : mode === 'artist'
            ? 'La photo ne charge pas'
            : 'La pochette ne charge pas';
        if (mode === 'artist' || !pic) note = `${why} : ${pic ? 'la pochette' : 'l’icône'} la remplace.`;
      }
      if (!off) setRes({ mode, pic, note });
    })();
    return () => {
      off = true;
    };
  }, [src, mode, wanted]);
  if (!wanted) return { pic: null, loading: false, note: '' };
  return res.mode === mode ? { ...res, loading: false } : { pic: null, loading: true, note: '' };
}
