/* Mes notes et mes avis : leur date, puis le tri, les filtres, les vues et les pages de « Voir tout » (Notes & avis du
   profil). Pur (testé par notes.test.mjs). Comme sur un journal d'écoute, la date qui compte pour une note est celle de l'écoute quand je l'ai
   donnée, sinon celle de la note ; pour un avis, celle de sa publication. */
import { AL, S, artistNamesOf } from '../data/index.js';
import { nz } from '../lib/format.js';

export const PAR_PAGE = 20;
/** Combien de notes ou d'avis l'onglet du profil montre avant « Voir tout ». */
export const APERCU = 6;

/** Les vues de « Voir tout » : [clé, nom, icône, lignes par page]. En groupes, on compte les groupes. */
export const VUES = [
  ['liste', 'Liste', 'li', PAR_PAGE],
  ['grille', 'Grille', 'gr', 60],
  ['groupes', 'Par artiste ou album', 'gp', PAR_PAGE],
];

export const TRIS = [
  ['recent', 'Plus récents'],
  ['ancien', 'Plus anciens'],
  ['haut', 'Meilleure note'],
  ['bas', 'Moins bonne note'],
];

/** Paliers de note : [clé, nom, de, à] (bornes comprises, les notes vont de demi en demi). */
export const PALIERS = [
  ['', 'Toutes notes'],
  ['5', '5 sur 5', 5, 5],
  ['4', '4 à 4,5', 4, 4.5],
  ['3', '3 à 3,5', 3, 3.5],
  ['0', 'Moins de 3', 0.5, 2.5],
];

/** Réglages de « Voir tout » (st.nt, gardés le temps de la visite). `vue` : la liste dont `page` est la page ('r' ou 'v').
    `mode` : liste, grille ou groupes ; `par` : les groupes se font par 'album' ou par 'artiste' ; `ouverts` : ceux qu'on a
    dépliés (voir `cleGroupe`). */
export const NOTRI = { tri: 'recent', note: '', art: '', page: 1, vue: 'r', mode: 'liste', par: 'album', ouverts: [] };

/** 'AAAA-MM-JJ' à l'heure d'ici ; une date d'écoute est déjà un jour, elle ne change pas de fuseau. */
const jourDe = x => {
  if (/^\d{4}-\d{2}-\d{2}$/.test(x || '')) return x;
  const d = new Date(x || NaN);
  if (Number.isNaN(d.getTime())) return '';
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};

/** « 3 déc. », avec l'année quand ce n'est pas celle en cours ; vide si la date manque. */
export function jourCourt(x, now = new Date()) {
  const [y, m, d] = jourDe(x).split('-').map(Number);
  if (!y) return '';
  return new Date(y, m - 1, d).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'short',
    year: y === now.getFullYear() ? undefined : 'numeric',
  });
}

/** La date de ma note sur `k` : { iso: 'AAAA-MM-JJ', mot: 'Écouté' | 'Noté', tri }, ou null si on ne la connaît pas. */
export function dateNote(st, k) {
  const ecoute = st.sr[k]?.date || '',
    notee = st.rd?.[k] || '',
    iso = ecoute || jourDe(notee);
  // à jour égal, le dernier noté d'abord
  return iso ? { iso, mot: ecoute ? 'Écouté' : 'Noté', tri: iso + ' ' + notee } : null;
}

/** La date de mon avis sur `k` (publication), sinon celle de la note. */
export function dateAvis(st, k) {
  const at = st.sr[k]?.at || '',
    iso = jourDe(at);
  return iso ? { iso, mot: 'Avis', tri: iso + ' ' + at } : dateNote(st, k);
}

/** Le palier `note` retient-il la note `v` ? (0 = pas de note : seulement « Toutes ») */
export function dansPalier(v, note) {
  const p = PALIERS.find(x => x[0] === note);
  return !p || !p[0] || (v >= p[2] && v <= p[3]);
}

/** Un des artistes du titre contient-il `q` ? Sans accents ni casse : « diams » trouve « Diam’s ». */
export function parArtiste(k, q) {
  const lisse = x => nz(x).replace(/[^a-z0-9]+/g, '');
  const n = lisse(q);
  return !n || artistNamesOf(k.slice(2)).some(a => lisse(a).includes(n));
}

/**
 * Les titres à montrer : `keys` filtrées par palier de note et par artiste, puis triées. `date` : dateNote ou dateAvis.
 * Un titre sans note passe après les autres dans les deux tris par note ; sans date, il passe pour le plus récent (il
 * vient d'être écrit).
 */
export function trier(st, keys, { tri, note, art }, date = dateNote) {
  const lignes = keys
    .filter(k => dansPalier(st.r[k] || 0, note) && parArtiste(k, art))
    .map(k => ({ k, v: st.r[k] || 0, d: date(st, k)?.tri || '9' }));
  const recent = (a, b) => b.d.localeCompare(a.d);
  const ordre = {
    recent,
    ancien: (a, b) => -recent(a, b),
    haut: (a, b) => b.v - a.v || recent(a, b),
    bas: (a, b) => !a.v - !b.v || a.v - b.v || recent(a, b),
  };
  return lignes.sort(ordre[tri] || recent).map(x => x.k);
}

/** La page demandée d'une liste, ramenée dans les bornes : { page, pages, lignes, debut, fin }. */
export function paginer(liste, page, par = PAR_PAGE) {
  const pages = Math.max(1, Math.ceil(liste.length / par)),
    p = Math.min(pages, Math.max(1, Math.floor(page) || 1)),
    debut = (p - 1) * par;
  return { page: p, pages, lignes: liste.slice(debut, debut + par), debut, fin: Math.min(liste.length, debut + par) };
}

/**
 * Une liste de titres ('a:…', 's:…') rangée par album (un son va avec le sien) ou par artiste (le principal) :
 * [{ cle, al, keys }], `al` étant un album du groupe (pour la pochette). Les groupes suivent le tri : chacun prend la
 * place de son premier titre, et garde l'ordre de la liste.
 */
export function grouper(liste, par) {
  const groupes = new Map();
  for (const k of liste) {
    const id = k.slice(2),
      al = k[0] === 's' ? S[id].al : id,
      cle = par === 'artiste' ? artistNamesOf(id)[0] : al;
    if (!groupes.has(cle)) groupes.set(cle, { cle, al: AL[al] ? al : null, keys: [] });
    groupes.get(cle).keys.push(k);
  }
  return [...groupes.values()];
}

/** La note moyenne des titres notés d'une liste, ou 0. */
export function moyenne(st, keys) {
  const v = keys.map(k => st.r[k] || 0).filter(Boolean);
  return v.length ? Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10 : 0;
}

/**
 * `rd` (date de chaque note) tenu à jour avec `r` et `sr` : un titre qui gagne une note, un avis ou une date d'écoute prend
 * la date du moment, comme `created_at` dans la base ; il la garde tant qu'il lui reste quelque chose.
 */
export function dater(st, now = new Date().toISOString()) {
  const tient = k => st.r[k] > 0 || !!st.sr[k]?.text || !!st.sr[k]?.date;
  const keys = new Set([...Object.keys(st.r), ...Object.keys(st.sr), ...Object.keys(st.rd)]);
  let rd = st.rd;
  for (const k of keys) {
    if (tient(k) === k in rd) continue;
    if (rd === st.rd) rd = { ...rd };
    if (tient(k)) rd[k] = now;
    else delete rd[k];
  }
  return rd === st.rd ? st : { ...st, rd };
}
