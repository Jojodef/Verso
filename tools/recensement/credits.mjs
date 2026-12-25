/* Crédits à plusieurs artistes, des fichiers de sortie/ au catalogue. Pur, testé par credits.test.mjs. */
import { slug } from '../../src/lib/slug.js';

/**
 * Artistes du catalogue désignés par un crédit ([{ nom, mbid?, deezer? }], tel que la source le donne), dans son ordre.
 * `artistes` : { id: { nom, mbid?, deezer? } }. Reconnus par identifiant, sinon par le nom ; le même nom avec un autre
 * identifiant est un homonyme, écarté. `inconnus` : crédités mais pas au catalogue.
 */
export function reconnaitre(credit, artistes) {
  const ids = [],
    inconnus = [],
    tous = Object.entries(artistes);
  for (const c of credit || []) {
    const id = (tous.find(([, a]) => (c.mbid && a.mbid === c.mbid) || (c.deezer && a.deezer === c.deezer)) ||
      tous.find(([, a]) => slug(a.nom) === slug(c.nom) && !(c.mbid && a.mbid) && !(c.deezer && a.deezer)))?.[0];
    if (!id) inconnus.push(c.nom);
    else if (!ids.includes(id)) ids.push(id);
  }
  return { ids, inconnus };
}

const piste = (al, t) => String(al.deezer ? t.deezer : t.mbid);

/**
 * Piste d'un projet commun faite par une partie seulement de ses artistes (déclarée dans solos.json, à la main : la source
 * du disque ne le dit pas). `album` : les artistes du disque ; `titre` : ceux du titre s'il a des invités ; `seuls` : ceux
 * du disque qui sont sur la piste. Rend ses artistIds : ceux-là, puis les invités.
 */
export function solo(album, titre, seuls) {
  if (!seuls.length || seuls.length >= album.length || !seuls.every(x => album.includes(x)))
    throw new Error(`solo impossible : ${seuls.join(', ') || 'personne'} sur un disque de ${album.join(' & ')}`);
  return [...seuls, ...(titre || []).filter(x => !album.includes(x))];
}

/**
 * Les disques recensés, un par identifiant : un projet commun peut figurer dans la discographie de deux artistes.
 * `fiches` : les fichiers de sortie/ ; `idDe(album)` : son identifiant au catalogue. Rend { disques, inconnus } :
 * disques = [{ id, artistes: [ids, le principal en tête], album: celui de la fiche du principal, titres }], un titre
 * qui crédite quelqu'un de plus que son album porte `artistIds`.
 */
export function regrouper(fiches, artistes, idDe) {
  const groupes = new Map(),
    inconnus = [];
  for (const a of fiches)
    for (const al of a.albums) {
      const id = idDe(al);
      if (!groupes.has(id)) groupes.set(id, []);
      groupes.get(id).push({ ici: a.id, al });
    }
  const disques = [...groupes].map(([id, vus]) => {
    // le crédit de la source donne l'ordre ; l'artiste dont on lit la discographie y est toujours
    const ref = vus.find(v => v.al.artistes) || vus[0];
    const lu = reconnaitre(ref.al.artistes, artistes);
    const ids = [...new Set([...lu.ids, ref.ici, ...vus.map(v => v.ici)])];
    const { al } = vus.find(v => v.ici === ids[0]) || ref;
    const liste = x => x.titres.map(t => piste(x, t)).join();
    if (vus.some(v => liste(v.al) !== liste(al)))
      throw new Error(
        `« ${al.titre} » n'a pas les mêmes titres chez ${vus.map(v => v.ici).join(' et ')} : choisis la même édition (artistes.json)`
      );
    inconnus.push(...lu.inconnus.map(nom => ({ nom, disque: al.titre })));
    const titres = al.titres.map(t => {
      const credit = vus.map(v => v.al.titres.find(x => piste(v.al, x) === piste(al, t))?.artistes).find(Boolean);
      const plus = reconnaitre(credit, artistes).ids.filter(x => !ids.includes(x));
      return plus.length ? { ...t, artistIds: [...ids, ...plus] } : t;
    });
    return { id, artistes: ids, album: al, titres };
  });
  return { disques, inconnus };
}
