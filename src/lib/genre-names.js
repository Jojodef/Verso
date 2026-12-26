/* Noms des genres, communs à l'app et à tools/recensement/genres.mjs (module pur, sans dépendance). */

/** Sous-genre de Verso → les noms que les sources lui donnent (après `normaliser`). L'ordre est celui des filtres. */
export const NOMS_SOUS_GENRES = {
  trap: ['trap', 'trap rap'],
  drill: ['drill', 'uk drill', 'french drill', 'brooklyn drill', 'chicago drill', 'jersey drill'],
  boombap: ['boom bap', 'east coast hip hop', 'jazz rap', 'golden age hip hop', 'old school hip hop'],
  cloud: ['cloud rap', 'plugg', 'pluggnb'],
  hard: ['hardcore hip hop', 'hardcore rap', 'gangsta rap', 'gangsta', 'horrorcore', 'mafioso rap'],
  conscient: ['conscious hip hop', 'conscious', 'conscious rap', 'political hip hop', 'rap engage'],
  pop: [
    'pop',
    'pop rap',
    'pop urbaine',
    'r&b',
    'contemporary r&b',
    'alternative r&b',
    'rhythm and blues',
    'hip hop soul',
    'trap soul',
  ],
  afro: ['afrobeats', 'afrobeat', 'afro trap', 'dancehall', 'reggae', 'ragga', 'ragga hip hop', 'zouk', 'reggaeton'],
  alt: [
    'alternative hip hop',
    'alternative rap',
    'experimental hip hop',
    'electro hop',
    'hip house',
    'electronic',
    'trip hop',
    'phonk',
    'rage',
  ],
};

/** « Hip-Hop conscient » et « conscious hip-hop music » se comparent sans majuscule, accent, tiret ni « music ». */
export const normaliser = nom =>
  nom
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[-_]/g, ' ')
    .replace(/ music$/, '')
    .trim();

/** Les sous-genres que désignent des noms de genres, dans l'ordre des filtres. */
export function classer(noms) {
  const vus = new Set(noms.map(normaliser));
  return Object.keys(NOMS_SOUS_GENRES).filter(k => NOMS_SOUS_GENRES[k].some(n => vus.has(n)));
}
