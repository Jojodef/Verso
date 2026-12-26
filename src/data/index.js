/* Catalogue de Verso, uniquement de vrais artistes : point d'entrée unique des données statiques (jamais modifiées à l'exécution).
   AL : albums, S : sons. */
import { ALR, SR, ARTISTES } from './recense.js';
import { MEDIAS } from './medias.js';
import { SNEP } from './certifications.js';
import { SNEP_ALBUMS } from './certifications-albums.js';
import { CERTIFS } from '../lib/certif.js';
import { GENRES } from './genres.js';
import { joinNames } from '../lib/names.js';
import { slug } from '../lib/slug.js';
import { FRISE as FRISE_MAIN, SORTIES as SORTIES_MAIN } from './frise-evenements.js';
import { FUSIONS, actuel } from './fusions.js';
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

/* Disques en double (voir fusions.js) : la réédition disparaît, ses titres nouveaux passent à la fin du disque gardé. */
for (const { retire, garde, sons } of FUSIONS) {
  if (!AL[retire] || !AL[garde]) continue;
  const bonus = AL[retire].tr.filter(id => !Object.hasOwn(sons, id));
  bonus.forEach(id => (S[id] = { ...S[id], al: garde }));
  Object.keys(sons).forEach(id => delete S[id]);
  AL[garde] = { ...AL[garde], tr: [...AL[garde].tr, ...bonus] };
  delete AL[retire];
}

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
  const o = AL[actuel(id)] || S[actuel(id)];
  if (o && !(RANGS.indexOf(o.certification) > RANGS.indexOf(c.certification))) o.certification = c.certification;
});

export { ARTISTES };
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
  ...Object.fromEntries(Object.entries(ALBUMS_AUTO).flatMap(([id, a]) => (AL[id] ? [[id, a.sortie]] : []))),
};

/* Plusieurs artistes crédités. `ar` (et `reel.artiste`) reste l'artiste principal ; `artistIds`, facultatif, les donne tous,
   le principal en tête : sur un album (projet commun), sur un son qui en a un de plus que son album (invité), ou sur le
   solo d'un projet commun (une partie seulement des artistes du disque : le premier n'est alors pas forcément `ar`). */
/** Identifiants des artistes d'un album ou d'un son. */
export const artistIdsOf = id => {
  const s = S[id],
    a = AL[s ? s.al : id];
  return s?.artistIds || a.artistIds || [slug(a.ar)];
};
/** Type de projet tel qu'on l'écrit : le recensement distingue la mixtape (`reel.type`), que `kd` range avec les albums. */
export const typeOf = al => AL[al].reel?.type || AL[al].kd;

/** Les sous-genres d'un disque (voir genres.js, généré) ; vide quand aucune source n'en donne. */
export const genresOf = al => GENRES[al]?.split(' ') || [];
/** Leurs noms, dans le même ordre. */
export const artistNamesOf = id => {
  const main = AL[S[id] ? S[id].al : id].ar,
    mainId = slug(main);
  return artistIdsOf(id).map(x => (x === mainId ? main : ARTISTES[x].nom));
};
/** Piste d'un projet commun sans tous les artistes du disque. */
export const isSolo = id => {
  const s = S[id];
  return !!s?.artistIds && artistIdsOf(s.al).some(x => !s.artistIds.includes(x));
};
/** « A », « A & B », « A, B & C ». */
export const artistLine = id => joinNames(artistNamesOf(id));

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
