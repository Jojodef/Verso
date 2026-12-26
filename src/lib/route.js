/* Adresses du site ⇄ état de navigation (v, al, tk, ar, cat). Une adresse inconnue donne null (on reste sur l'accueil).
   /  /punchlines  /edits  /disquaire  /profil  /profil/notes  /profil/avis  /albums  /sons  /album/:id  /son/:id  /artiste/:id
   /amis  /membre/:pseudo  /liste/:id  /notifications  /genre/:genre */
import { AL, S } from '../data/index.js';
import { actuel } from '../data/fusions.js';
import { PSEUDO } from '../store/social.js';
import { artistId, artistInfo } from '../store/artists.js';
import { genreInfo, genreSlug } from '../store/genres.js';

const TOP = {
  '/punchlines': 'pl',
  '/edits': 'ed',
  '/disquaire': 'dq',
  '/profil': 'prof',
  '/amis': 'am',
  '/notifications': 'notif',
};
const PATH = Object.fromEntries([['home', '/'], ...Object.entries(TOP).map(([p, v]) => [v, p])]);
/** L'identifiant d'une liste (table `lists`). */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** Adresse d'un état de navigation. */
export function toPath(st) {
  if (st.v === 'al') return '/album/' + encodeURIComponent(st.al);
  if (st.v === 'tr') return '/son/' + encodeURIComponent(st.tk);
  if (st.v === 'cat') return st.cat === 'sons' ? '/sons' : '/albums';
  if (st.v === 'ar' && st.ar) return '/artiste/' + encodeURIComponent(st.ar);
  if (st.v === 'mb' && st.mb) return '/membre/' + encodeURIComponent(st.mb);
  if (st.v === 'gn' && st.gn) return '/genre/' + encodeURIComponent(st.gn);
  if (st.v === 'li' && st.li) return '/liste/' + encodeURIComponent(st.li);
  if (st.v === 'notes') return st.vn === 'v' ? '/profil/avis' : '/profil/notes';
  return PATH[st.v] || '/';
}

/** Morceau d'état (v, al, tk, ar, cat, vn) pour une adresse, ou null si elle ne correspond à aucune page. */
export function fromPath(pathname) {
  const p = pathname.replace(/\/+$/, '') || '/';
  if (p === '/') return { v: 'home' };
  if (TOP[p]) return { v: TOP[p] };
  if (p === '/albums' || p === '/sons') return { v: 'cat', cat: p.slice(1) };
  if (p === '/profil/notes' || p === '/profil/avis') return { v: 'notes', vn: p === '/profil/avis' ? 'v' : 'r' };
  let m, id;
  try {
    m = p.match(/^\/(album|son|artiste|membre|liste|genre)\/([^/]+)$/);
    id = m && actuel(decodeURIComponent(m[2])); // un ancien lien vers un disque fusionné reste bon
  } catch {
    return null; // % mal formé
  }
  if (!m) return null;
  if (m[1] === 'membre') return PSEUDO.test(m[2]) ? { v: 'mb', mb: m[2] } : null;
  if (m[1] === 'liste') return UUID.test(m[2]) ? { v: 'li', li: m[2] } : null;
  if (m[1] === 'album' && Object.hasOwn(AL, id)) return { v: 'al', al: id };
  if (m[1] === 'son' && Object.hasOwn(S, id)) return { v: 'tr', tk: id, al: S[id].al };
  // « pop rap », « Pop-Rap » : la même page ; un genre que rien ne porte n'en a pas
  if (m[1] === 'genre') return genreInfo(genreSlug(id)) ? { v: 'gn', gn: genreSlug(id) } : null;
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
        : st.v === 'gn'
          ? genreInfo(st.gn)?.nom
          : st.v === 'ar'
            ? artistInfo(st.ar)?.nom
            : st.v === 'cat'
              ? st.cat === 'sons'
                ? 'Sons à noter'
                : 'Albums'
              : st.v === 'notes'
                ? st.vn === 'v'
                  ? 'Mes avis'
                  : 'Mes notes'
                : st.v === 'mb'
                  ? '@' + st.mb
                  : {
                      pl: 'Punchlines',
                      ed: 'Edits',
                      dq: 'Disquaire',
                      prof: 'Profil',
                      am: 'Amis',
                      li: 'Liste',
                      notif: 'Notifications',
                    }[st.v];
  return n ? n + ' · Verso' : TITLE;
}
