/* Comparer un titre du catalogue à un titre de Deezer ou d'iTunes. Pur (ni navigateur ni réseau) : sert à l'app
   (lib/preview.js) et à l'outil qui relève les identifiants Deezer (tools/recensement/extraits.mjs). */
import { nz } from './format.js';

/** MusicBrainz écrit « Khéops ∈ à l'horizon », iTunes « Kheops appartient à l'horizon » : on lit le symbole. */
export const spoken = t => String(t).replace(/∈/g, 'appartient');
/** lettres et chiffres seulement (« œ » se lit « oe » : « Mauvais Œil » / « Mauvais Oeil ») */
export const key = t =>
  nz(spoken(t))
    .replace(/œ/g, 'oe')
    .replace(/æ/g, 'ae')
    .replace(/[^a-z0-9]+/g, '');
/** Deux écritures d'un même titre : « & » / « et », « Part 3 » / « pt. 3 » (titres seulement, pas les noms d'artistes). */
const sameWords = t => t.replace(/&/g, ' et ').replace(/\b(?:part|pt)\b\.?(?=\s*\d)/gi, 'partie');
/** Titre comparable : on ne retire que les invités (« (feat. X) ») et les mentions d'édition sans effet sur le morceau
 *  (« - Remastered 2012 », « (Album Version) »…). Un remix ou une autre version garde sa mention : il ne doit pas
 *  être confondu avec l'original. */
const NEUTRAL =
  /\b(feat|ft|featuring|remaster(ed|isé|isée)?|album version|version album|radio edit|explicit|clean|mono|stereo|stéréo)(?![a-zà-ÿ])/i; // pas de \b final : « é » n'est pas une lettre pour \b, « (Remasterisé) » serait raté
export const bare = t =>
  key(
    sameWords(String(t))
      .replace(/\s*[([]([^)\]]*)[)\]]/g, (m, inner) => (NEUTRAL.test(inner) ? '' : m))
      .replace(/\s+-\s+(.*)$/, (m, tail) => (NEUTRAL.test(tail) ? '' : m))
  );
/** les artistes d'un crédit (« A & B », « A, B », « A feat. B ») */
const credits = t =>
  String(t)
    .split(/\s*(?:&|,|\bfeat\.?|\bft\.?|\bx\b|\bet\b)\s*/i)
    .map(key)
    .filter(Boolean);
/** L'artiste `name` est-il dans ce crédit ? Un duo (« Djadja & Dinaz », « Bigflo & Oli ») est coupé en deux par `credits` :
 *  on accepte alors le nom entier, ou ses deux moitiés dans le même crédit. */
export const credited = (credit, name) => {
  const c = credits(credit);
  return key(credit) === key(name) || c.includes(key(name)) || credits(name).every(x => c.includes(x));
};

/** « 4:27 » → 267 (secondes) ; 0 si inconnue (les titres sans durée dans MusicBrainz valent « 0:00 »). */
export const secs = d => {
  const m = /^(\d+):(\d{2})$/.exec(String(d));
  return m ? Number(m[1]) * 60 + Number(m[2]) : 0;
};
/** Écart de durée acceptable : 20 s ou 12 %. Une version live, un remix ou un enregistrement refait s'en écartent presque toujours. */
export const closeEnough = (mine, ms) => !mine || !ms || Math.abs(mine - ms / 1000) <= Math.max(20, mine * 0.12);
