/* Pages de genre : ce qui porte un genre (artistes, albums, sons). Statique, calculé à la première demande.
   Un genre = une adresse (`genreSlug`). Les 9 sous-genres de Découvrir réunissent les noms que les sources leur donnent
   (lib/genre-names.js) ; tout autre nom (« gangsta rap », « hip hop ») a sa page à lui. */
import { AL, S, artistIdsOf, genresOf } from '../data/index.js';
import { NOMS_SOUS_GENRES, classer } from '../lib/genre-names.js';
import { slug } from '../lib/slug.js';
import { allArtists, artistInfo, releaseOf } from './artists.js';
import { SOUS_GENRES } from './filters.js';
import { sansSingles } from './selection.js';

const LIBELLES = new Map(SOUS_GENRES);
// clé ou libellé d'un sous-genre → adresse de sa page (celle du libellé)
const FAMILLES = new Map();
for (const [k, t] of SOUS_GENRES) for (const nom of [k, t]) FAMILLES.set(slug(nom), slug(t));
FAMILLES.set('pop-rap', 'pop-rap'); // « pop rap », plus étroit que « Pop rap & R&B », garde sa page

/** Adresse du genre que désigne un nom : casse, accents, tirets et espaces ne comptent pas. « Rap » seul = hip hop. */
export function genreSlug(nom) {
  const s = slug(String(nom).replace(/ music$/i, ''));
  if (s === 'rap') return 'hip-hop';
  return FAMILLES.get(s) || s;
}

/** Les adresses des genres que désignent des noms bruts et des clés de sous-genre ; les noms vus sont retenus. */
function adresses(noms, cles, vus) {
  const out = new Set();
  const ajoute = nom => {
    const a = genreSlug(nom);
    out.add(a);
    if (!vus.has(a)) vus.set(a, nom);
  };
  noms.forEach(ajoute);
  for (const k of new Set([...cles, ...classer(noms)])) ajoute(LIBELLES.get(k));
  return out;
}

let index = null;
function construire() {
  const vus = new Map(); // adresse → premier nom rencontré
  const artistes = new Map(
    allArtists().map(({ id, albums }) => [
      id,
      adresses(artistInfo(id).genres, [...new Set(albums.flatMap(genresOf))], vus),
    ])
  );
  const deSesArtistes = id => artistIdsOf(id).flatMap(a => [...(artistes.get(a) || [])]);
  // un disque sans genre à lui (« Rap » par défaut n'en dit rien) hérite de ses artistes
  const albums = new Map(
    Object.keys(AL).map(al => {
      const noms = AL[al].gn.split(', ').filter(g => g !== 'Rap');
      const propres = adresses(noms, genresOf(al), vus);
      const tous = propres.size ? propres : new Set(deSesArtistes(al));
      if (AL[al].gn === 'Rap') tous.add('hip-hop');
      return [al, tous];
    })
  );
  // un son : ce que porte son disque, et ce que porte chacun de ses artistes (invités compris)
  const sons = new Map(Object.keys(S).map(s => [s, new Set([...albums.get(S[s].al), ...deSesArtistes(s)])]));
  return { vus, artistes, albums, sons };
}

const nomDe = (a, vu) => {
  const famille = SOUS_GENRES.find(([, t]) => slug(t) === a);
  if (famille) return famille[1];
  if (a === 'hip-hop') return 'Hip hop';
  const n = vu.replace(/ music$/i, '');
  return n[0].toUpperCase() + n.slice(1);
};
const recent = (a, b) => releaseOf(b).localeCompare(releaseOf(a));

const cache = new Map();
/** { nom, artistes: [{ id, nom, albums }], albums: [ids], sons: [ids] }, ou null si rien ne porte ce genre. */
export function genreInfo(adresse) {
  if (cache.has(adresse)) return cache.get(adresse);
  index ||= construire();
  const porte =
    m =>
    ([, tags]) =>
      tags.has(m);
  const artistes = [...index.artistes].filter(porte(adresse)).map(([id]) => {
    const { nom, albums } = artistInfo(id);
    return { id, nom, albums };
  });
  artistes.sort((a, b) => b.albums.length - a.albums.length || a.nom.localeCompare(b.nom, 'fr'));
  const albums = sansSingles([...index.albums].filter(porte(adresse)).map(([id]) => id)).sort(recent);
  // du plus récent au plus ancien, chaque disque dans l'ordre de ses pistes
  const sons = [...index.sons]
    .filter(porte(adresse))
    .map(([id]) => id)
    .sort((a, b) => recent(S[a].al, S[b].al));
  const info =
    artistes.length || albums.length || sons.length
      ? { nom: nomDe(adresse, index.vus.get(adresse) || adresse), artistes, albums, sons }
      : null;
  cache.set(adresse, info);
  return info;
}
