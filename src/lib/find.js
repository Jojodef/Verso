/**
 * Jusqu'à `n` éléments qui répondent à la recherche `q` (normalisée) : d'abord ceux dont le texte `hay(x)` la contient
 * telle quelle, puis ceux qui en ont tous les mots, dans le désordre (« 7 vies bouzbor » malgré un invité entre les deux).
 */
export function pick(list, hay, q, n = 4) {
  const words = q.split(/\s+/).filter(Boolean),
    exact = [],
    loose = [];
  for (const x of list) {
    const h = hay(x);
    if (h.includes(q)) exact.push(x);
    else if (words.length > 1 && words.every(w => h.includes(w))) loose.push(x);
    if (exact.length === n) break;
  }
  return [...exact, ...loose].slice(0, n);
}
