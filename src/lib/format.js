import { AL, S, CAP } from '../data/index.js';

export const fmt = n => n.toFixed(1).replace('.', ',');
/** note moyenne à afficher : « – » tant que personne n'a noté (les albums recensés arrivent sans note) */
export const note = n => (n ? fmt(n) : '–');
/** 12400 → « 12,4 k » */
export const fk = n => (n >= 1000 ? (n / 1000).toFixed(1).replace('.', ',') + ' k' : String(n));
/** minuscules sans accents, pour la recherche */
export const nz = x =>
  x
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/’/g, "'"); // « d’Aulnay » se tape avec l'une ou l'autre apostrophe
export const cap = v => (v ? fmt(v) + ' · ' + CAP[v] : 'Pas encore noté');
export const cut = (t, n) => (t.length > n ? t.slice(0, n).replace(/\s+\S*$/, '') + '…' : t);
export const mmss = t => {
  t = Math.floor(t);
  return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0');
};
export const dsec = d => {
  const [m, s] = d.split(':');
  return +m * 60 + +s;
};
/** durée totale d'un album, en minutes */
export const durT = a => {
  const s = AL[a].tr.reduce((t, i) => t + dsec(S[i].d), 0);
  return Math.round(s / 60) + ' min';
};
