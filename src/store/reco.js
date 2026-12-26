/* « Recommandé pour toi » (Découvrir) : quelques albums et sons tirés de ce qu'on sait déjà, sans rien enregistrer.
   Mes notes de 4 et plus désignent des artistes (leurs disques et sons que je n'ai pas notés), mes amis les titres qu'ils
   ont notés 4 et plus ; les « Classiques » (data/classiques.js) complètent, et servent seuls tant qu'on n'a rien. */
import { AL, S, artistIdsOf } from '../data/index.js';
import { artistInfo } from './artists.js';
import { albumsOf, isRealSong, songsOf } from './selection.js';

export const MAX_RECO = 6;
/** Note à partir de laquelle un titre compte comme aimé. */
export const AIME = 4;

const idOf = k => k.slice(2);
const connu = k => !!(k[0] === 's' ? S : AL)[idOf(k)];
const disqueDe = k => (k[0] === 's' ? S[idOf(k)].al : idOf(k));
/** Disque d'or, de platine, de diamant : le plus certifié d'abord. */
const niveau = c => {
  const [n, f] = c?.includes('-') ? c.split('-') : ['1', c];
  return f ? ['or', 'platine', 'diamant'].indexOf(f) * 100 + (parseInt(n, 10) || 1) : -1;
};

/** Les artistes de mes notes de 4 et plus, le plus aimé d'abord (un 5 compte plus qu'un 4, deux titres plus qu'un) ; à
 *  égalité, celui que j'ai noté le plus récemment (`dates` : st.rd). */
export function artistesAimes(r, dates = {}) {
  const score = new Map();
  for (const [k, v] of Object.entries(r)) {
    if (v < AIME || !connu(k)) continue;
    for (const a of artistIdsOf(idOf(k))) {
      const x = score.get(a) || { n: 0, at: '' };
      score.set(a, { n: x.n + v - 3, at: x.at > (dates[k] || '') ? x.at : dates[k] || '' });
    }
  }
  return [...score]
    .sort((a, b) => b[1].n - a[1].n || b[1].at.localeCompare(a[1].at) || a[0].localeCompare(b[0]))
    .map(x => x[0]);
}

/** Ce qu'il reste à découvrir d'un artiste : un disque, puis un son, et ainsi de suite (les plus certifiés d'abord). */
function deArtiste(a, pris) {
  const info = artistInfo(a);
  if (!info) return [];
  const disques = info.albums
      .filter(al => AL[al].kd !== 'Single')
      .map(al => 'a:' + al)
      .filter(k => !pris(k))
      .sort(
        (x, y) => niveau(AL[idOf(y)].certification) - niveau(AL[idOf(x)].certification) || AL[idOf(y)].y - AL[idOf(x)].y
      ),
    sons = info.songs
      .filter(s => isRealSong(s) && !pris('s:' + s))
      .sort((x, y) => niveau(S[y].certification) - niveau(S[x].certification) || AL[S[y].al].y - AL[S[x].al].y)
      .map(s => 's:' + s);
  const out = [];
  for (let n = 0; n < Math.max(disques.length, sons.length); n++) {
    if (disques[n]) out.push({ k: disques[n], why: 'artiste', artiste: info.nom });
    if (sons[n]) out.push({ k: sons[n], why: 'artiste', artiste: info.nom });
  }
  return out;
}

/** Les titres que mes amis ont aimés : le plus d'amis d'abord, puis la meilleure note. `avis` : [{ k, v, u }]. */
export function aimesDesAmis(avis) {
  const par = new Map();
  for (const { k, v, u } of avis) {
    if (v < AIME || !connu(k)) continue;
    const x = par.get(k) || par.set(k, { k, qui: new Map() }).get(k);
    x.qui.set(u, v);
  }
  return [...par.values()]
    .map(({ k, qui }) => {
      const l = [...qui].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
      return {
        k,
        why: 'ami',
        ami: l[0][0],
        v: l[0][1],
        autres: l.length - 1,
        moy: l.reduce((t, x) => t + x[1], 0) / l.length,
      };
    })
    .sort((a, b) => b.autres - a.autres || b.moy - a.moy);
}

/** Les incontournables : un disque, puis un son de la liste « Classiques ». */
function classiques() {
  const sons = songsOf('cl');
  return albumsOf('cl').flatMap((al, i) =>
    [{ k: 'a:' + al, why: 'classique' }].concat(sons[i] ? [{ k: 's:' + sons[i], why: 'classique' }] : [])
  );
}

/**
 * Jusqu'à `max` recommandations. `r` : mes notes, `entendu` : mes écoutes (st.l), `amis` : les avis de mes amis. Jamais un
 * titre noté ou écouté, jamais deux fois la même pochette, deux titres au plus du même artiste.
 */
export function recommander({ r, dates, entendu = {}, amis = [], max = MAX_RECO }) {
  const pris = k => !!r[k] || !!entendu[k];
  const files = artistesAimes(r, dates).map(a => deArtiste(a, pris));
  // tour à tour un titre de chaque artiste aimé
  const artistes = [];
  for (let n = 0; files.some(f => n < f.length); n++) artistes.push(...files.flatMap(f => f.slice(n, n + 1)));
  const copains = aimesDesAmis(amis).filter(x => !pris(x.k));

  const out = [],
    pochettes = new Set(),
    parArtiste = new Map();
  const prendre = x => {
    if (!x || out.length >= max || pris(x.k)) return false;
    const al = disqueDe(x.k),
      qui = artistIdsOf(idOf(x.k))[0];
    if (pochettes.has(al) || (parArtiste.get(qui) || 0) >= 2) return false;
    pochettes.add(al);
    parArtiste.set(qui, (parArtiste.get(qui) || 0) + 1);
    out.push(x);
    return true;
  };
  // en alternant : un d'un artiste que j'aime, un de mes amis
  const listes = [artistes, copains];
  const rang = [0, 0];
  while (out.length < max && listes.some((l, i) => rang[i] < l.length)) {
    listes.forEach((l, i) => {
      while (rang[i] < l.length && !prendre(l[rang[i]++]));
    });
  }
  classiques().forEach(prendre);
  return out;
}
