/* Ce que montrent l'accueil (« Albums » et « Sons ») et ses pages « Voir tout », selon le raccourci choisi. */
import { AL, S } from '../data/index.js';
import { isClassic, releaseOf } from './artists.js';

/** Raccourcis de l'accueil (st.hf). */
export const FL = { all: 'Rap FR', cl: 'Classiques', new: 'Sorties récentes' };
/** Sorties des 12 derniers mois ; une date incomplète (année seule) compte à partir de son premier jour. */
const isNew = al => Date.now() - Date.parse(releaseOf(al)) < 365 * 864e5;
const IN = { all: () => true, cl: isClassic, new: isNew };

/**
 * Albums du raccourci `f`, en alternant les artistes : un album de chacun, puis un deuxième de chacun… L'ordre vient des
 * identifiants d'albums, donc du hasard, mais il ne change jamais.
 */
export const albumsOf = f => {
  const by = {};
  Object.keys(AL)
    .filter(IN[f])
    .sort()
    .forEach(i => (by[AL[i].ar] ||= []).push(i));
  const out = [],
    groups = Object.values(by);
  for (let n = 0; groups.some(g => n < g.length); n++) out.push(...groups.filter(g => n < g.length).map(g => g[n]));
  return out;
};

/** Les rangées d’albums ne montrent pas les singles (leurs titres restent dans les « Sons »). */
export const sansSingles = ids => ids.filter(i => AL[i].kd !== 'Single');

const secs = d => d.split(':').reduce((t, x) => t * 60 + +x, 0);
/** Le titre à proposer pour un album : une vraie chanson (2 à 6 min) plutôt qu'une intro ou un interlude. */
const pickSong = (al, skip = () => false) => {
  const l = [...AL[al].tr].sort().filter(t => !skip(t));
  const real = t =>
    secs(S[t].d) >= 120 && secs(S[t].d) <= 360 && !/\b(intro|outro|interlude|skit|instrumental)\b/i.test(S[t].t);
  return l.find(real) || l[0];
};

/** Les albums qu'on voit en arrivant sur le carrousel « Albums » : son début (la moitié s'il est court). */
export const frontOf = ids => {
  const row = sansSingles(ids);
  return new Set(row.slice(0, Math.min(12, Math.ceil(row.length / 2))));
};

/**
 * Sons à noter : ceux qui ont des punchlines (`known`) puis un titre par album (`ids`, déjà alternés), sans ceux que
 * `hidden` écarte (déjà notés). Les albums en tête du carrousel passent après les autres, pour ne pas
 * montrer deux fois la même pochette. Un album dont le titre proposé est écarté revient en bout de liste avec un autre.
 */
export const soundsOf = (ids, known, hidden = () => false) => {
  const inside = new Set(ids),
    front = frontOf(ids),
    picks = ids.map(al => pickSong(al)).filter(Boolean),
    pool = [...new Set([...known.filter(s => inside.has(S[s].al)), ...picks])],
    seen = s => front.has(S[s].al),
    spare = picks.filter(hidden).map(s => pickSong(S[s].al, hidden));
  return [...new Set([...pool.filter(s => !seen(s)), ...pool.filter(seen), ...spare])].filter(s => s && !hidden(s));
};

/** Les sons notés du raccourci, rangés comme les albums (un ordre qui ne bouge pas quand on change une note). */
export const ratedOf = (ids, r) => ids.flatMap(al => AL[al].tr.filter(s => r['s:' + s]));

/**
 * Vue « Tout » de Découvrir : un son par album, et aucun d'un album déjà dans le carrousel juste au-dessus (`shown`), pour
 * ne pas voir deux fois la même pochette.
 */
export const sansPochettesVues = (songs, shown) => {
  const vus = new Set(shown);
  return songs.filter(s => !vus.has(S[s].al) && !!vus.add(S[s].al));
};
