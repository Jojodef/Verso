/* Artistes : index et données dérivées du catalogue (statiques). Un artiste = le nom qui figure sur ses albums (AL[…].ar).
   Les fictifs ont une fiche dans data/fiches.js (ART) ; les vrais recensés ont leurs infos MusicBrainz / Wikipedia (ARTISTES). */
import { AL, ART, ARTISTES, ks } from '../data/index.js';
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

const cache = new Map();
/** Tout ce que la page d'un artiste a besoin de savoir qui ne dépend pas de l'utilisateur. null si l'artiste n'existe pas. */
export function artistInfo(id) {
  if (!index.has(id)) return null;
  if (cache.has(id)) return cache.get(id);
  const { nom, albums } = index.get(id);
  const fiche = ART[id] || null;
  const reel = ARTISTES[id] || null;
  const songs = albums.flatMap(a => AL[a].tr);
  const plKeys = songs.flatMap(s => ks(s));
  const info = {
    id,
    nom,
    albums,
    songs,
    plKeys,
    fiche,
    reel,
    // singles : seulement ceux de la fiche (hors catalogue Verso) ; les vrais artistes n'en ont pas dans nos données
    singles: (fiche?.jalons || []).filter(j => j.k === 'Single').sort((a, b) => b.y - a.y),
    debut: fiche?.depuis || Number(reel?.debut) || AL[albums[0]].y, // année de départ de la carrière
    genres: reel?.genres?.length
      ? reel.genres
      : [...new Set(albums.flatMap(a => AL[a].gn.split(',').map(g => g.trim())).filter(Boolean))].slice(0, 4),
    timeline: timeline(id, albums, fiche, reel),
  };
  cache.set(id, info);
  return info;
}

/** Frise : albums de Verso + projets et moments clés de la fiche (ou, pour un vrai artiste, ses débuts), du plus ancien au plus récent. */
function timeline(id, albums, fiche, reel) {
  const items = [];
  for (const al of albums) {
    const a = AL[al];
    items.push({
      key: 'a' + al,
      y: a.y,
      type: 'album',
      al,
      kind: a.kd,
      titre: a.t,
      texte: fiche?.albums?.[al] || '',
      genres: a.gn,
    });
  }
  (fiche?.jalons || []).forEach((j, i) =>
    items.push({
      key: 'j' + i,
      y: j.y,
      type: j.k === 'Débuts' ? 'debut' : 'projet',
      kind: j.k,
      titre: j.t,
      texte: j.d || '',
    })
  );
  const debut = Number(reel?.debut);
  if (reel && debut) {
    const lieu = [reel.zone, reel.pays].filter((v, i, t) => v && t.indexOf(v) === i).join(', ');
    items.push({
      key: 'debut',
      y: debut,
      type: 'debut',
      kind: 'Débuts',
      titre: 'Début d’activité',
      texte: lieu ? `Scène : ${lieu}.` : '',
    });
  }
  const ord = { debut: 0, projet: 1, album: 2 };
  return items.sort((a, b) => a.y - b.y || ord[a.type] - ord[b.type]);
}
