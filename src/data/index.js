/* Catalogue fictif de Verso : points d'entrée uniques pour les données statiques (jamais modifiées à l'exécution). */
import { AL } from './albums.js';
import { S } from './songs.js';
import { ALR, SR } from './recense.js';
import { MEDIAS } from './medias.js';

/* Prototype de recensement : les vrais artistes (src/data/recense.js, généré par tools/recensement) s'ajoutent
   au catalogue fictif, après lui. Pour les retirer : vider recense.js (ou supprimer ces deux lignes). */
Object.assign(AL, ALR);
Object.assign(S, SR);

/* Clips YouTube et exclus SoundCloud : champs youtubeUrl / soundcloudUrl ajoutés aux sons (voir medias.js). */
Object.entries(MEDIAS).forEach(([id, m]) => {
  if (!S[id]) return;
  if (m.youtubeUrl) S[id].youtubeUrl = m.youtubeUrl;
  if (m.soundcloudUrl) S[id].soundcloudUrl = m.soundcloudUrl;
});

export { AL, TR } from './albums.js';
export { S } from './songs.js';
export { ARTISTES } from './recense.js';
export { ART } from './fiches.js';
export { ED, EF } from './edits.js';
export { RV, U, C0, CAP, RK, XP } from './community.js';

/* P : texte d'une punchline par clé (« a1 »), O : identifiant du son qui la contient */
export const P = {};
export const O = {};
Object.entries(S).forEach(([id, s]) =>
  [...s.l.matchAll(/\[\[(\w+)\|(.+?)\]\]/g)].forEach(m => {
    P[m[1]] = m[2];
    O[m[1]] = id;
  })
);

/** Clés des punchlines d'un son (3 au maximum). */
export const ks = id => [...S[id].l.matchAll(/\[\[(\w+)\|/g)].map(m => m[1]);
export const hasPl = id => ks(id).length > 0;
/** Couleur de feutre d'une punchline : pe (pêche), sk (bleu ciel), mi (menthe). */
const KEYS = Object.keys(P);
export const hc = k => ['pe', 'sk', 'mi'][KEYS.indexOf(k) % 3];
