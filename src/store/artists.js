/* Artistes : index et données dérivées du catalogue (statiques). Un artiste = le nom qui figure sur ses albums (AL[…].ar),
   ou parmi les artistes crédités d'un projet commun (`artistIds`). Infos : MusicBrainz / Wikipedia (ARTISTES) ; frise : data/frise-evenements.js et la synchronisation. */
import { AL, ARTISTES, EVENEMENTS, FRISE, S, SORTIES, artistIdsOf, artistNamesOf, typeOf } from '../data/index.js';
import { joinNames } from '../lib/names.js';
import { slug } from '../lib/slug.js';

// id d'artiste → { id, nom, albums: [ids, du plus ancien au plus récent ; les projets communs y sont], guest: [sons des
// disques des autres où il est crédité] }
const index = new Map();
Object.keys(AL).forEach(al => {
  const names = artistNamesOf(al);
  artistIdsOf(al).forEach((id, i) => {
    if (!index.has(id)) index.set(id, { id, nom: names[i], albums: [], guest: [] });
    index.get(id).albums.push(al);
  });
});
index.forEach(x => x.albums.sort((a, b) => AL[a].y - AL[b].y));
Object.keys(S).forEach(s => {
  if (!S[s].artistIds) return;
  const own = artistIdsOf(S[s].al);
  artistIdsOf(s).forEach(id => !own.includes(id) && index.get(id)?.guest.push(s));
});

/** Identifiant d'artiste d'un nom affiché, ou null s'il n'a pas de page. */
export const artistId = name => {
  const id = slug(name);
  return index.has(id) ? id : null;
};
export const allArtists = () => [...index.values()];

/** Date de sortie connue d'un album (AAAA, AAAA-MM ou AAAA-MM-JJ). */
export const releaseOf = al => SORTIES[al] || String(AL[al].y);
/** Étiquette « Classiques » d’un edit : un son sorti il y a 15 ans ou plus (le raccourci de Découvrir a sa propre liste). */
export const isClassic = al => new Date().getFullYear() - AL[al].y >= 15;

const cache = new Map();
/** Tout ce que la page d'un artiste a besoin de savoir qui ne dépend pas de l'utilisateur. null si l'artiste n'existe pas. */
export function artistInfo(id) {
  if (!index.has(id)) return null;
  if (cache.has(id)) return cache.get(id);
  const { nom, albums, guest } = index.get(id);
  const reel = ARTISTES[id] || null;
  const moments = (reel && FRISE[id]) || [];
  // le solo de l'autre, sur un projet commun, n'est pas un son de cet artiste
  const songs = [...albums.flatMap(a => AL[a].tr).filter(s => artistIdsOf(s).includes(id)), ...guest];
  const info = {
    id,
    nom,
    albums,
    songs,
    guest,
    reel,
    // année de départ de la carrière : le début saisi dans la frise, sinon l'année de formation (`reel.debut` d'un groupe ;
    // pour une personne c'est sa date de naissance complète, que Number() écarte). Sinon null, on ne dit rien : le plus
    // ancien disque de Verso n'est pas un début de carrière.
    debut: Number(moments.find(m => m.k === 'debut')?.date.slice(0, 4)) || Number(reel?.debut) || null,
    // année où la carrière s'arrête (événement `fin: true` de la frise, ex. la mort de l'artiste), sinon null
    fin: Number(moments.find(m => m.fin)?.date.slice(0, 4)) || null,
    genres: reel?.genres?.length
      ? reel.genres
      : [...new Set(albums.flatMap(a => AL[a].gn.split(',').map(g => g.trim())).filter(Boolean))].slice(0, 4),
    timeline: timeline(id, albums, reel, moments),
  };
  cache.set(id, info);
  return info;
}

/** Frise, du plus ancien au plus récent : albums de Verso + événements sourcés de
    data/frise-evenements.js (sans eux, seulement ses débuts s'ils sont connus). `date` : AAAA, AAAA-MM ou AAAA-MM-JJ. */
function timeline(id, albums, reel, moments) {
  const items = [];
  for (const al of albums) {
    const a = AL[al],
      ids = artistIdsOf(al),
      others = artistNamesOf(al).filter((_, i) => ids[i] !== id);
    items.push({
      key: 'a' + al,
      y: a.y,
      date: releaseOf(al),
      type: 'album',
      al,
      kind: typeOf(al),
      titre: a.t,
      texte: others.length ? `Avec ${joinNames(others)}.` : '',
      genres: a.gn,
    });
  }
  moments.forEach((m, i) =>
    items.push({
      key: 'm' + i,
      y: Number(m.date.slice(0, 4)),
      date: m.date,
      type: m.k,
      kind: EVENEMENTS[m.k],
      titre: m.t,
      texte: m.d,
      lieu: m.lieu || '',
      certification: m.certification,
      src: m.src,
    })
  );
  const debut = Number(reel?.debut);
  if (reel && debut && !moments.some(m => m.k === 'debut')) {
    const lieu = [reel.zone, reel.pays].filter((v, i, t) => v && t.indexOf(v) === i).join(', ');
    items.push({
      key: 'debut',
      y: debut,
      date: String(debut),
      type: 'debut',
      kind: 'Débuts',
      titre: 'Début d’activité',
      texte: lieu ? `Scène : ${lieu}.` : '',
    });
  }
  // une date incomplète passe avant les dates précises de la même année (ou du même mois) ; à égalité, l'ordre des types
  const ord = { debut: 0, album: 2, sortie: 2, certif: 3, scene: 3, moment: 3 };
  const cle = x => x.date.padEnd(10, '-00');
  return items.sort((a, b) => cle(a).localeCompare(cle(b)) || ord[a.type] - ord[b.type]);
}
