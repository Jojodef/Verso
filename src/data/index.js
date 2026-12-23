/* Catalogue fictif de Verso : points d'entrée uniques pour les données statiques (jamais modifiées à l'exécution). */
import { AL } from './albums.js';
import { S } from './songs.js';
import { ALR, SR } from './recense.js';
import { MEDIAS } from './medias.js';
import { SNEP } from './certifications.js';
import { FRISE as FRISE_MAIN, SORTIES as SORTIES_MAIN } from './frise-evenements.js';
import { ALBUMS_AUTO, CERTIFS_AUTO, EVENEMENTS_AUTO, SONS_AUTO } from './sync-auto.js';

/* Prototype de recensement : les vrais artistes (src/data/recense.js, généré par tools/recensement) s'ajoutent
   au catalogue fictif, après lui. Pour les retirer : vider recense.js (ou supprimer ces deux lignes). */
Object.assign(AL, ALR);
Object.assign(S, SR);

/* Nouveautés trouvées par scripts/sync-frise.mjs (Deezer, SNEP) : fichier généré, jamais mélangé aux données saisies à la main. */
Object.entries(ALBUMS_AUTO).forEach(([id, { sortie, ...a }]) => (AL[id] = a));
Object.assign(S, SONS_AUTO);

/* Clips YouTube et exclus SoundCloud : champs youtubeUrl / soundcloudUrl ajoutés aux sons (voir medias.js). */
Object.entries(MEDIAS).forEach(([id, m]) => {
  if (!S[id]) return;
  if (m.youtubeUrl) S[id].youtubeUrl = m.youtubeUrl;
  if (m.soundcloudUrl) S[id].soundcloudUrl = m.soundcloudUrl;
  if (m.audioQuery) S[id].audioQuery = m.audioQuery; // orthographe Deezer ou iTunes d'un titre (voir medias.js et lib/preview.js)
});

/* Certifications SNEP des vrais albums et sons (voir certifications.js) : ajoutées ici pour survivre à une régénération
   de recense.js. Une valeur inconnue est ignorée à l'affichage (lib/certif.js). */
Object.entries({ ...SNEP, ...CERTIFS_AUTO }).forEach(([id, c]) => {
  const o = AL[id] || S[id];
  if (o) o.certification = c.certification;
});

export { AL, TR } from './albums.js';
export { S } from './songs.js';
export { ARTISTES } from './recense.js';
export { ART } from './fiches.js';
export { EVENEMENTS } from './frise-evenements.js';
export { ED, EF } from './edits.js';
export { RV, U, C0, CAP, RK, XP } from './community.js';

/** Frise et dates de sortie : saisies à la main + synchronisation. L'ordre est refait par store/artists.js. */
export const FRISE = Object.fromEntries(
  [...new Set([...Object.keys(FRISE_MAIN), ...Object.keys(EVENEMENTS_AUTO)])].map(id => [
    id,
    [...(FRISE_MAIN[id] || []), ...(EVENEMENTS_AUTO[id] || [])],
  ])
);
export const SORTIES = {
  ...SORTIES_MAIN,
  ...Object.fromEntries(Object.entries(ALBUMS_AUTO).map(([id, a]) => [id, a.sortie])),
};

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
