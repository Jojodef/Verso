/* Ce que montrent l'accueil et ses pages « Voir tout » : albums à la une et sons à noter, selon le raccourci choisi. */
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

/** Les rangées d’albums ne montrent pas les singles (leurs titres restent dans « Sons à noter »). */
export const sansSingles = ids => ids.filter(i => AL[i].kd !== 'Single');

const secs = d => d.split(':').reduce((t, x) => t * 60 + +x, 0);
/** Le titre à proposer pour un album : une vraie chanson (2 à 6 min) plutôt qu'une intro ou un interlude. */
const pickSong = al => {
  const l = [...AL[al].tr].sort();
  const real = t =>
    secs(S[t].d) >= 120 && secs(S[t].d) <= 360 && !/\b(intro|outro|interlude|skit|instrumental)\b/i.test(S[t].t);
  return l.find(real) || l[0];
};
/** Sons à noter : d'abord ceux qui ont des punchlines (`known`), puis un titre par album (`ids`, déjà alternés). */
export const soundsOf = (ids, known) => {
  const inside = new Set(ids);
  return [...new Set([...known.filter(s => inside.has(S[s].al)), ...ids.map(pickSong).filter(Boolean)])];
};
