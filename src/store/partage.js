/* Ce que montrent les cartes « Punchline » et « Avis » (lib/cards.js). Part pure ; les textes sont lus au moment de
   partager, à partir de la seule clé (punchline) ou de l'avis. */
import { AL, O, P, S, artistLine } from '../data/index.js';
import { propOf } from './selectors.js';
import { disqueDe } from './top9.js';

/** `k` : clé d'une punchline, du catalogue ou proposée. { line, titre, artiste, al | null } ou null. */
export function punchlineDe(st, k) {
  const son = O[k];
  if (son) return { line: P[k], titre: S[son].t, artiste: artistLine(son), al: S[son].al };
  const p = propOf(st, k);
  if (!p) return null;
  const lie = p.s && S[p.s] ? p.s : null;
  return {
    line: p.line,
    titre: lie ? S[lie].t : p.title,
    artiste: lie ? artistLine(lie) : p.artist,
    al: lie ? S[lie].al : null,
  };
}

/** `k` = 'a:…' ou 's:…', avec la note et l'avis de `u`. { u, al, titre, artiste, v, text }. */
export function avisDe({ k, u, v = 0, text = '' }) {
  const id = k.slice(2),
    al = disqueDe(k);
  return { u, al, titre: k[0] === 's' ? S[id].t : AL[id].t, artiste: artistLine(id), v, text: text.trim() };
}
