/* Plusieurs artistes crédités : comment on les écrit (« A & B », « A, B & C »). Sert à l'app et aux outils. */
export const sep = (i, n) => (i === 0 ? '' : i === n - 1 ? ' & ' : ', ');
export const joinNames = names => names.map((x, i) => sep(i, names.length) + x).join('');
