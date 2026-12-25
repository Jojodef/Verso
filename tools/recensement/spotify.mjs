/* Récupère les identifiants Spotify des artistes et albums recensés, pour le lecteur intégré des fiches d'album.
 *
 *   npm run recenser:spotify        # lit sortie/*.json, interroge MusicBrainz, écrit tools/recensement/spotify.json
 *   npm run recenser:catalogue      # (ou recenser:pochettes) fusionne ensuite ces identifiants dans src/data/recense.js
 *
 * Source : les liens « streaming » que les contributeurs de MusicBrainz ont ajoutés aux artistes, groupes de sorties et sorties.
 * Rien n'est deviné ni cherché sur l'API Spotify (pas de clé, pas de quota) : pas de lien trouvé = pas d'identifiant.
 * Beaucoup d'albums n'en ont pas : le lecteur retombe alors sur l'artiste. Le fichier est à relire.
 */
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const SORTIE = join(HERE, 'sortie');
const UA = `Punchboard-prototype/0.1 ( ${process.env.MB_CONTACT || 'prototype local'} )`;
const wait = s => new Promise(r => setTimeout(r, s * 1000));

let dernier = 0;
/** Une requête MusicBrainz (1 par seconde au plus ; on réessaie sur 503/429). null si introuvable. */
async function mb(chemin) {
  for (const pause of [0, 3, 8, 20, 45]) {
    if (pause) await wait(pause);
    const d = dernier + 1100 - Date.now();
    if (d > 0) await wait(d / 1000);
    dernier = Date.now();
    const r = await fetch(`https://musicbrainz.org/ws/2/${chemin}${chemin.includes('?') ? '&' : '?'}fmt=json`, {
      headers: { 'User-Agent': UA, Accept: 'application/json' },
    });
    if (r.ok) return r.json();
    if (r.status !== 503 && r.status !== 429) return null;
  }
  return null;
}

/** Identifiant Spotify (22 caractères alphanumériques) d'un type donné, depuis les liens d'une entité MusicBrainz. */
function spotifyId(entite, type) {
  for (const rel of entite?.relations || []) {
    const m = String(rel.url?.resource || '').match(
      /^https:\/\/open\.spotify\.com\/(?:intl-[a-z]+\/)?(\w+)\/([A-Za-z0-9]{22})(?:[/?]|$)/
    );
    if (m && m[1] === type) return m[2];
  }
  return null;
}

const fichiers = (await readdir(SORTIE)).filter(f => f.endsWith('.json') && f !== 'index.json').sort();
const sortie = {};
let albumsTrouves = 0;
let albumsTotal = 0;
for (const f of fichiers) {
  const a = JSON.parse(await readFile(join(SORTIE, f), 'utf8'));
  // un artiste ou un disque venu de Deezer n'a pas d'identifiant MusicBrainz : rien à y lire
  const artiste = a.mbid ? spotifyId(await mb(`artist/${a.mbid}?inc=url-rels`), 'artist') : null;
  sortie[a.id] = { nom: a.nom, artiste, albums: {} };
  console.log(`${a.nom} : artiste ${artiste || '—'}`);
  for (const al of a.albums.filter(x => x.mbid)) {
    albumsTotal++;
    let id = spotifyId(await mb(`release-group/${al.mbid}?inc=url-rels`), 'album');
    if (!id && al.edition_utilisee?.mbid)
      id = spotifyId(await mb(`release/${al.edition_utilisee.mbid}?inc=url-rels`), 'album');
    if (id) {
      sortie[a.id].albums[al.mbid] = id;
      albumsTrouves++;
    }
    console.log(`   ${al.titre} : ${id || '—'}`);
  }
}
await writeFile(
  join(HERE, 'spotify.json'),
  JSON.stringify(
    { source: 'MusicBrainz (liens streaming)', recupere_le: new Date().toISOString(), artistes: sortie },
    null,
    2
  ) + '\n'
);
console.log(
  `\n${fichiers.length} artistes, ${albumsTrouves}/${albumsTotal} albums avec un identifiant → tools/recensement/spotify.json`
);
