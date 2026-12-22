/* Adresses du site ⇄ état de navigation (v, al, tk, ar). Une adresse inconnue donne null (on reste sur l'accueil).
   /  /punchlines  /edits  /profil  /album/:id  /son/:id  /artiste/:id */
import { AL, S } from '../data/index.js';
import { artistId, artistInfo } from '../store/artists.js';

const TOP = { '/punchlines': 'pl', '/edits': 'ed', '/profil': 'prof' };
const PATH = { home: '/', pl: '/punchlines', ed: '/edits', prof: '/profil' };

/** Adresse d'un état de navigation. */
export function toPath(st) {
  if (st.v === 'al') return '/album/' + encodeURIComponent(st.al);
  if (st.v === 'tr') return '/son/' + encodeURIComponent(st.tk);
  if (st.v === 'ar' && st.ar) return '/artiste/' + encodeURIComponent(st.ar);
  return PATH[st.v] || '/';
}

/** Morceau d'état (v, al, tk, ar) pour une adresse, ou null si elle ne correspond à aucune page. */
export function fromPath(pathname) {
  const p = pathname.replace(/\/+$/, '') || '/';
  if (p === '/') return { v: 'home' };
  if (TOP[p]) return { v: TOP[p] };
  let m, id;
  try {
    m = p.match(/^\/(album|son|artiste)\/([^/]+)$/);
    id = m && decodeURIComponent(m[2]);
  } catch {
    return null; // % mal formé
  }
  if (!m) return null;
  if (m[1] === 'album' && Object.hasOwn(AL, id)) return { v: 'al', al: id };
  if (m[1] === 'son' && Object.hasOwn(S, id)) return { v: 'tr', tk: id, al: S[id].al };
  if (m[1] === 'artiste' && artistId(id) === id) return { v: 'ar', ar: id };
  return null;
}

const TITLE = 'Verso, paroles annotées, notes et favoris';
/** Titre de l'onglet du navigateur (et de l'historique) pour un état de navigation. */
export function toTitle(st) {
  const n =
    st.v === 'al'
      ? AL[st.al]?.t
      : st.v === 'tr'
        ? S[st.tk]?.t
        : st.v === 'ar'
          ? artistInfo(st.ar)?.nom
          : { pl: 'Punchlines', ed: 'Edits', prof: 'Profil' }[st.v];
  return n ? n + ' · Verso' : TITLE;
}
