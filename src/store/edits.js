/* Edits postés. Ce qu'on relit, de la base (écrit par d'autres) comme du navigateur, est revérifié ici : adresse d'un site
   connu, son du catalogue, valeurs attendues. Sans compte, ses edits restent dans ce navigateur (localStorage). */
import { S } from '../data/index.js';
import { actuel } from '../data/fusions.js';
import { editLink } from '../lib/edit-link.js';
import { oneLine } from './proposals.js';

export const EDIT_KEY = 'verso-edits';
const VERSION = 1;
const MAX_LOCAL = 100;
export const TITLE_MAX = 48;
/** Filtres de la page Edits qu'un edit peut porter, et ambiances du voile de sa carte (comme dans supabase-schema.sql). */
export const EDIT_TAGS = ['fr', 'cl', 'mel', 'ego'];
export const MOODS = ['rain', 'gold', 'vhs', 'dark', 'neon'];

const str = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');

/**
 * Un edit au format de l'app, ou null. u : pseudo de l'auteur ('*' = moi) ; uid : son compte (null : gardé ici seulement) ;
 * l : « j'aime » des autres (le mien est dans st.el) ; title : le titre saisi, h : celui qu'on affiche.
 */
export function cleanEdit(x) {
  if (!x || typeof x !== 'object' || typeof x.id !== 'string' || !x.id) return null;
  const link = editLink(x.url),
    s = actuel(x.s);
  if (!link?.url || !Object.hasOwn(S, s)) return null;
  const title = oneLine(str(x.title, 200)).slice(0, TITLE_MAX).trim();
  return {
    id: x.id.slice(0, 40),
    s,
    al: S[s].al,
    u: str(x.u, 40) || '*',
    uid: str(x.uid, 40) || null,
    p: link.p,
    url: link.url,
    vid: link.vid,
    title,
    h: title || 'Edit sur ' + S[s].t,
    t: Array.isArray(x.t) ? x.t.filter(v => EDIT_TAGS.includes(v)) : [],
    am: MOODS.includes(x.am) ? x.am : 'neon',
    l: Number.isInteger(x.l) && x.l > 0 ? x.l : 0,
    d: typeof x.d === 'string' && !Number.isNaN(Date.parse(x.d)) ? x.d : new Date(0).toISOString(),
    fr: 0,
    op: '50% 50%',
    z: 1.25,
  };
}

const empty = () => ({ ned: [], el: {} });

/** Ce que ce navigateur garde sans compte : ses edits (`ned`) et les « j'aime » posés dessus (`el`). */
export function loadLocalEdits() {
  try {
    const d = JSON.parse(localStorage.getItem(EDIT_KEY));
    if (!d || d.v !== VERSION || !Array.isArray(d.ned)) return empty();
    const ned = d.ned
      .map(x => cleanEdit({ ...x, u: '*', uid: null, l: 0 }))
      .filter(Boolean)
      .slice(0, MAX_LOCAL);
    return { ned, el: Object.fromEntries(ned.filter(e => d.el?.[e.id] === true).map(e => [e.id, true])) };
  } catch {
    return empty();
  }
}

/** true si l'écriture a réussi (faux : stockage plein ou bloqué par le navigateur). */
export function saveLocalEdits(ned, el) {
  try {
    const keep = ned.slice(0, MAX_LOCAL);
    localStorage.setItem(
      EDIT_KEY,
      JSON.stringify({
        v: VERSION,
        ned: keep,
        el: Object.fromEntries(keep.filter(e => el[e.id]).map(e => [e.id, true])),
      })
    );
    return true;
  } catch {
    return false;
  }
}
