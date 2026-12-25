/* Filtres de « Découvrir » et « Voir tout » (st.fi) : type de disque, année, certification, ma note. */
import { AL, S, typeOf } from '../data/index.js';
import { ratedOf, sansSingles, soundsOf } from './selection.js';

export const NOFILTER = { type: '', year: '', cert: '', note: '' };

const YEARS = [...new Set(Object.values(AL).map(a => String(a.y)))].sort().reverse();
/** Nom et choix de chaque filtre ; le premier choix (vide) ne filtre rien. */
export const FILTERS = {
  type: ['Type', ['', 'Type'], ['Album', 'Album'], ['Mixtape', 'Mixtape'], ['EP', 'EP']],
  year: ['Année', ['', 'Année'], ...YEARS.map(y => [y, y])],
  cert: ['Certification', ['', 'Certification'], ['or', 'Or'], ['platine', 'Platine'], ['diamant', 'Diamant']],
  note: ['Ma note', ['', 'Ma note'], ['none', 'Pas noté'], ['3', 'Note ≥ 3'], ['4', 'Note ≥ 4'], ['5', 'Note 5/5']],
};

export const activeCount = f => Object.values(f).filter(Boolean).length;
/** Une note minimale est demandée : on ne montre que des titres notés. */
export const wantsRated = f => !!f.note && f.note !== 'none';
/** « 2× platine » est du platine, « 3× diamant » du diamant. */
export const family = c => c?.split('-').pop() || '';

const disc = (al, f) => (!f.type || typeOf(al) === f.type) && (!f.year || String(AL[al].y) === f.year);
const certified = (o, f) => !f.cert || family(o.certification) === f.cert;
/** `gone` : noté, et son sursis d'affichage fini (voir useHideRated). */
const mine = (v, note, gone) => !note || (note === 'none' ? !gone : v >= +note);

/** Les albums à montrer (sans les singles). */
export const albumsFiltered = (ids, f, r, gone = al => !!r['a:' + al]) =>
  sansSingles(ids).filter(
    al => disc(al, f) && certified(AL[al], f) && mine(r['a:' + al] || 0, f.note, f.note === 'none' && gone(al))
  );

/**
 * Les sons à noter : un titre par disque comme d'habitude ; avec une certification, tous les titres qui l'ont (c'est celle
 * du son, pas celle de son album). `picked` (voir `songsOf`) : la liste choisie à la main, filtrée de la même façon.
 */
export const soundsToRate = (ids, known, f, hidden, picked = null) => {
  const discs = ids.filter(al => disc(al, f));
  if (picked) {
    const inside = new Set(discs);
    return picked.filter(s => inside.has(S[s].al) && certified(S[s], f) && !hidden(s));
  }
  return f.cert
    ? discs.flatMap(al => AL[al].tr.filter(s => certified(S[s], f) && !hidden(s)))
    : soundsOf(discs, known, hidden);
};

/** Les sons notés à montrer. */
export const soundsRated = (ids, r, f) =>
  ratedOf(
    ids.filter(al => disc(al, f)),
    r
  ).filter(s => certified(S[s], f) && mine(r['s:' + s], f.note, true));
