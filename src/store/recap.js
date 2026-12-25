/* Récap du profil (façon « Wrapped ») : calculé à partir de mes seules notes, rien n'est enregistré. */
import { AL, S, artistIdsOf, artistNamesOf } from '../data/index.js';

export const TOP = 3;

/**
 * `r` = mes notes ({ 'a:al1': 4.5, 's:s6': 3 }). Une note sur un titre qui n'est plus au catalogue est ignorée. Une note
 * compte pour chacun des artistes crédités. À égalité : la meilleure moyenne puis le nom (artistes), la note la plus
 * récente d'abord (albums).
 */
export const recapOf = r => {
  const notes = Object.entries(r).filter(([k, v]) => v > 0 && (k[0] === 'a' ? AL : S)[k.slice(2)]);
  const artistes = new Map();
  let somme = 0;
  for (const [k, v] of notes) {
    somme += v;
    const id = k.slice(2),
      noms = artistNamesOf(id);
    artistIdsOf(id).forEach((a, i) => {
      const x = artistes.get(a) || { id: a, nom: noms[i], n: 0, somme: 0 };
      x.n++;
      x.somme += v;
      artistes.set(a, x);
    });
  }
  const albums = notes.filter(([k]) => k[0] === 'a');
  return {
    total: notes.length,
    albums: albums.length,
    sons: notes.length - albums.length,
    moyenne: notes.length ? somme / notes.length : 0,
    artistes: [...artistes.values()]
      .map(x => ({ id: x.id, nom: x.nom, n: x.n, moyenne: x.somme / x.n }))
      .sort((a, b) => b.n - a.n || b.moyenne - a.moyenne || a.nom.localeCompare(b.nom, 'fr'))
      .slice(0, TOP),
    meilleurs: albums
      .reverse()
      .sort((a, b) => b[1] - a[1])
      .slice(0, TOP)
      .map(([k]) => k),
  };
};
