/* Catalogue de Verso, uniquement de vrais artistes : point d'entrée unique des données statiques (jamais modifiées à l'exécution).
   AL : albums, S : sons. */
import { ALR, SR } from './recense.js';
import { MEDIAS } from './medias.js';
import { INVITES } from './invites.js';
import { SNEP } from './certifications.js';
import { SNEP_ALBUMS } from './certifications-albums.js';
import { CERTIFS } from '../lib/certif.js';
import { FRISE as FRISE_MAIN, SORTIES as SORTIES_MAIN } from './frise-evenements.js';
import { ALBUMS_AUTO, CERTIFS_AUTO, EVENEMENTS_AUTO, SONS_AUTO } from './sync-auto.js';

/* Artistes recensés (src/data/recense.js, généré par tools/recensement). */
export const AL = { ...ALR };
export const S = { ...SR };

/* Disques recensés depuis Deezer : leur jour de sortie est connu. */
const SORTIES_RECENSEES = Object.fromEntries(
  Object.entries(ALR).flatMap(([id, a]) => (a.sortie ? [[id, a.sortie]] : []))
);

/* Nouveautés trouvées par scripts/sync-frise.mjs (Deezer, SNEP) : fichier généré, jamais mélangé aux données saisies à la main. */
Object.entries(ALBUMS_AUTO).forEach(([id, { sortie, ...a }]) => (AL[id] = a));
Object.assign(S, SONS_AUTO);

/* Invités ajoutés au titre (voir invites.js). */
Object.entries(INVITES).forEach(([id, nom]) => {
  if (S[id]) S[id] = { ...S[id], t: `${S[id].t} (feat. ${nom})` };
});

/* Clips YouTube et exclus SoundCloud : champs youtubeUrl / soundcloudUrl ajoutés aux sons (voir medias.js). */
Object.entries(MEDIAS).forEach(([id, m]) => {
  if (!S[id]) return;
  if (m.youtubeUrl) S[id].youtubeUrl = m.youtubeUrl;
  if (m.soundcloudUrl) S[id].soundcloudUrl = m.soundcloudUrl;
  if (m.audioQuery) S[id].audioQuery = m.audioQuery; // orthographe Deezer ou iTunes d'un titre (voir medias.js et lib/preview.js)
});

/* Certifications SNEP des vrais albums et sons : ajoutées ici pour survivre à une régénération de recense.js. Trois sources
   (saisie à la main, albums, synchronisation hebdomadaire), le plus haut niveau gagne. Une valeur inconnue est ignorée à
   l'affichage (lib/certif.js). */
const RANGS = Object.keys(CERTIFS);
[SNEP, SNEP_ALBUMS, CERTIFS_AUTO].flatMap(Object.entries).forEach(([id, c]) => {
  const o = AL[id] || S[id];
  if (o && !(RANGS.indexOf(o.certification) > RANGS.indexOf(c.certification))) o.certification = c.certification;
});

export { ARTISTES } from './recense.js';
export { EVENEMENTS } from './frise-evenements.js';
export { EF } from './edits.js';
export { CAP, RK, XP } from './community.js';

/** La carte « Single » d'un titre entré depuis au catalogue ferait doublon avec lui sur la frise. */
const auCatalogue = e => e.k === 'sortie' && !!AL['d' + /^deezer:(\d+)$/.exec(e.cle)?.[1]];

/** Frise et dates de sortie : saisies à la main + synchronisation. L'ordre est refait par store/artists.js. */
export const FRISE = Object.fromEntries(
  [...new Set([...Object.keys(FRISE_MAIN), ...Object.keys(EVENEMENTS_AUTO)])].map(id => [
    id,
    [...(FRISE_MAIN[id] || []), ...(EVENEMENTS_AUTO[id] || []).filter(e => !auCatalogue(e))],
  ])
);
export const SORTIES = {
  ...SORTIES_RECENSEES,
  ...SORTIES_MAIN,
  ...Object.fromEntries(Object.entries(ALBUMS_AUTO).map(([id, a]) => [id, a.sortie])),
};

/* Punchlines du catalogue, écrites dans le champ `l` d'un son ([[clé|texte]]) : aucune pour l'instant, celles qu'on lit sur Verso sont
   proposées par les membres (st.prop.pl, st.pc). P : texte par clé, O : identifiant du son. */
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
