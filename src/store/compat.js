/* Compatibilité entre mes notes et celles d'un ami : la part pure. Rien n'est enregistré, tout se calcule à partir des
   notes (publiques). Les favoris restent privés : les « artistes en commun » sont ceux que chacun note 4 ou plus. */
import { artistNamesOf } from '../data/index.js';

/** Au moins ce nombre de titres notés par les deux avant de donner un score. */
export const MIN_COMMUNS = 3;
/** À partir de cette note, on aime. */
const AIME = 4;

/** Accord sur un titre : 1 si les notes sont égales, 0 à trois points d'écart ou plus. */
const accord = d => Math.max(0, 1 - d / 3);

/** Les artistes d'un jeu de notes { clé: note } : ceux qu'on aime, les plus notés 4+ d'abord. */
export function artistesAimes(notes) {
  const par = new Map();
  for (const [k, v] of Object.entries(notes)) {
    if (v < AIME) continue;
    for (const nom of artistNamesOf(k.slice(2))) {
      const a = par.get(nom) || { nom, n: 0, somme: 0 };
      a.n++;
      a.somme += v;
      par.set(nom, a);
    }
  }
  return [...par.values()].sort(
    (a, b) => b.n - a.n || b.somme / b.n - a.somme / a.n || a.nom.localeCompare(b.nom, 'fr')
  );
}

/**
 * `miennes` : st.r ; `siennes` : [{ k, v }] (les notes d'un membre). Rend { n, albums, sons, ecart, score (null sous
 * MIN_COMMUNS), artistes: [noms], accords: [{ k, moi, lui }], desaccords: [...] }.
 */
export function compatibilite(miennes, siennes) {
  const lui = Object.fromEntries(siennes.filter(x => x.v).map(x => [x.k, x.v]));
  const communs = Object.keys(lui)
    .filter(k => miennes[k])
    .map(k => ({ k, moi: miennes[k], lui: lui[k], d: Math.abs(miennes[k] - lui[k]) }));
  const n = communs.length,
    moyenne = f => communs.reduce((t, x) => t + f(x), 0) / n;
  const mes = new Set(artistesAimes(miennes).map(a => a.nom));
  return {
    n,
    albums: communs.filter(x => x.k[0] === 'a').length,
    sons: communs.filter(x => x.k[0] === 's').length,
    ecart: n ? moyenne(x => x.d) : null,
    score: n >= MIN_COMMUNS ? Math.round(moyenne(x => accord(x.d)) * 100) : null,
    artistes: artistesAimes(lui)
      .filter(a => mes.has(a.nom))
      .slice(0, 6)
      .map(a => a.nom),
    // d'accord : les mieux notés par les deux d'abord ; pas d'accord : le plus grand écart d'abord
    accords: communs
      .filter(x => x.d <= 0.5)
      .sort((a, b) => b.moi + b.lui - (a.moi + a.lui))
      .slice(0, 3),
    desaccords: communs
      .filter(x => x.d >= 1.5)
      .sort((a, b) => b.d - a.d)
      .slice(0, 3),
  };
}
