/* Artistes : index et données dérivées du catalogue (statiques). Un artiste = le nom qui figure sur ses albums (AL[…].ar).
   Infos : MusicBrainz / Wikipedia (ARTISTES) ; frise : data/frise-evenements.js et la synchronisation. */
import { AL, ARTISTES, EVENEMENTS, FRISE, SORTIES } from '../data/index.js';
import { slug } from '../lib/slug.js';

const index = new Map(); // id d'artiste → { id, nom, albums: [ids d'albums, du plus ancien au plus récent] }
Object.entries(AL).forEach(([al, a]) => {
  const id = slug(a.ar);
  if (!index.has(id)) index.set(id, { id, nom: a.ar, albums: [] });
  index.get(id).albums.push(al);
});
index.forEach(x => x.albums.sort((a, b) => AL[a].y - AL[b].y));

/** Identifiant d'artiste d'un nom affiché, ou null s'il n'a pas de page. */
export const artistId = name => {
  const id = slug(name);
  return index.has(id) ? id : null;
};
export const allArtists = () => [...index.values()];

/** Date de sortie connue d'un album (AAAA, AAAA-MM ou AAAA-MM-JJ). */
export const releaseOf = al => SORTIES[al] || String(AL[al].y);
/** « Classique » : sorti il y a 15 ans ou plus. */
export const isClassic = al => new Date().getFullYear() - AL[al].y >= 15;

const cache = new Map();
/** Tout ce que la page d'un artiste a besoin de savoir qui ne dépend pas de l'utilisateur. null si l'artiste n'existe pas. */
export function artistInfo(id) {
  if (!index.has(id)) return null;
  if (cache.has(id)) return cache.get(id);
  const { nom, albums } = index.get(id);
  const reel = ARTISTES[id] || null;
  const moments = (reel && FRISE[id]) || [];
  const songs = albums.flatMap(a => AL[a].tr);
  const info = {
    id,
    nom,
    albums,
    songs,
    reel,
    // année de départ de la carrière
    debut: Number(moments.find(m => m.k === 'debut')?.date.slice(0, 4)) || Number(reel?.debut) || AL[albums[0]].y,
    // année où la carrière s'arrête (événement `fin: true` de la frise, ex. la mort de l'artiste), sinon null
    fin: Number(moments.find(m => m.fin)?.date.slice(0, 4)) || null,
    genres: reel?.genres?.length
      ? reel.genres
      : [...new Set(albums.flatMap(a => AL[a].gn.split(',').map(g => g.trim())).filter(Boolean))].slice(0, 4),
    timeline: timeline(albums, reel, moments),
  };
  cache.set(id, info);
  return info;
}

/** Frise, du plus ancien au plus récent : albums de Verso + événements sourcés de
    data/frise-evenements.js (sans eux, seulement ses débuts s'ils sont connus). `date` : AAAA, AAAA-MM ou AAAA-MM-JJ. */
function timeline(albums, reel, moments) {
  const items = [];
  for (const al of albums) {
    const a = AL[al];
    items.push({
      key: 'a' + al,
      y: a.y,
      date: releaseOf(al),
      type: 'album',
      al,
      kind: a.kd,
      titre: a.t,
      texte: '',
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
