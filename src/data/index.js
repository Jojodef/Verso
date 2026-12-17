/* Catalogue fictif de Verso : points d'entrée uniques pour les données statiques (jamais modifiées à l'exécution). */
import { S } from './songs.js';

export { AL, TR } from './albums.js';
export { S } from './songs.js';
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
