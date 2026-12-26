/* Amis, avis des membres et fil d'activité : la part pure (sans réseau ni React). Tout vient de la base, donc d'autres
   personnes : chaque ligne est revérifiée ici avant d'être montrée. Réseau : lib/social.js. */
import { actuel } from '../data/fusions.js';
import { cleanKey } from './studio.js';
import { TIERS } from './prestige.js';

/** Le pseudo d'un compte, comme la base l'exige (table profiles). */
export const PSEUDO = /^[a-z0-9_]{3,20}$/;
export const cleanPseudo = v =>
  String(v || '')
    .trim()
    .replace(/^@/, '')
    .toLowerCase();
export const MAX_COMMENT = 400;

/** Ce qu'on tape → motif de recherche (`_` est un joker pour la base : on l'échappe). Null sous 2 caractères utiles. */
export function likePattern(q) {
  const t = cleanPseudo(q).replace(/[^a-z0-9_]/g, '');
  return t.length < 2 ? null : '%' + t.replaceAll('_', '\\_') + '%';
}

const num = v => Math.max(0, Number(v) || 0);
/** Ligne `profiles` → { id, u, xp }, ou null. */
export const toMember = x =>
  x?.id && PSEUDO.test(x.username || '') ? { id: x.id, u: x.username, xp: num(x.xp) } : null;

/** Ligne `friendships` (avec les deux profils) → { id, who, st: 'ami' | 'envoyee' | 'recue', at }, vue par `uid`. */
export function toRelation(x, uid) {
  const mine = x.asker === uid,
    who = toMember(mine ? x.t : x.a);
  return who && { id: x.id, who, st: x.status === 'accepted' ? 'ami' : mine ? 'envoyee' : 'recue', at: x.created_at };
}
const some = (st, s) => (st.so.rel || []).filter(r => r.st === s);
export const friendsOf = st => some(st, 'ami').sort((a, b) => a.who.u.localeCompare(b.who.u));
export const receivedOf = st => some(st, 'recue');
export const sentOf = st => some(st, 'envoyee');
/** La relation avec une personne, ou undefined. */
export const relationWith = (st, id) => (st.so.rel || []).find(r => r.who.id === id);
export const isBlocked = (st, id) => st.so.bl.some(b => b.id === id);
/** À ne plus me montrer : d'un membre bloqué, ou déjà signalé par moi. */
export const isHidden = (st, who, id) => isBlocked(st, who) || st.so.sig.includes(id);

const TYPE = { album: 'a:', single: 's:' };
/** Ligne `ratings` d'un membre → { id, uid, u, xp, k: 'a:…' | 's:…', v: note ou 0, text, at, ecoute: date d'écoute ou '',
 *  noted: date de la note, n: commentaires, fire }. */
export function toReview(x, own = {}) {
  const k = cleanKey((TYPE[x?.item_type] || '') + x?.item_id),
    who = toMember(x?.profiles && { id: x.user_id, ...x.profiles });
  const v = Math.min(5, Math.round(num(x?.score) * 2) / 2),
    text = String(x?.review || '').trim();
  if (!k || !who || (!v && !text)) return null;
  return {
    id: x.id,
    uid: who.id,
    u: who.u,
    xp: who.xp,
    k,
    v,
    text,
    at: (text && x.reviewed_at) || x.created_at,
    ecoute: x.listened_on || '',
    noted: x.created_at,
    n: num(x.comments_count),
    fire: Math.max(0, num(x.likes_count) - (own[x.id] ? 1 : 0)), // ceux des autres ; le mien est dans `on`
    on: !!own[x.id],
  };
}

const day = d => new Date(d).toDateString();
/**
 * Le fil, du plus récent au plus ancien : [{ id, kind: 'note', who, at, review } | { kind: 'disque', keys } | { kind:
 * 'palier', tier }]. Les disques posés le même jour par la même personne ne font qu'une ligne.
 */
export function toFeed(rows, own = {}) {
  const out = [];
  for (const x of rows) {
    const who = toMember(x.profiles && { id: x.user_id, ...x.profiles });
    if (!who) continue;
    const base = { id: x.id, kind: x.kind, who, at: x.created_at };
    if (x.kind === 'note') {
      const review = x.ratings && toReview({ ...x.ratings, user_id: x.user_id, profiles: x.profiles }, own);
      if (review) out.push({ ...base, review: { ...review, at: x.created_at } });
    } else if (x.kind === 'disque') {
      const k = cleanKey(x.item);
      if (!k) continue;
      const same = out.find(i => i.kind === 'disque' && i.who.id === who.id && day(i.at) === day(x.created_at));
      if (!same) out.push({ ...base, keys: [k] });
      else if (!same.keys.includes(k)) same.keys.push(k);
    } else {
      const tier = TIERS.find(t => t[0] && t[0] === x.tier);
      if (tier) out.push({ ...base, tier });
    }
  }
  return out;
}

/** « à l'instant », « il y a 5 min », « hier », puis la date. */
export function ago(iso, now = Date.now()) {
  const t = Date.parse(iso),
    m = Math.floor((now - t) / 60000);
  if (Number.isNaN(t)) return '';
  if (m < 1) return 'à l’instant';
  if (m < 60) return `il y a ${m} min`;
  if (m < 1440) return `il y a ${Math.floor(m / 60)} h`;
  if (m < 2880) return 'hier';
  if (m < 10080) return `il y a ${Math.floor(m / 1440)} j`;
  const an = new Date(t).getFullYear() === new Date(now).getFullYear() ? undefined : 'numeric';
  return new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: an });
}

/** Ce que deux personnes ont noté toutes les deux : { n, ecart moyen }, ou null si rien. */
export function commun(mine, reviews) {
  const l = reviews.filter(x => x.v && mine[x.k]);
  return l.length ? { n: l.length, ecart: l.reduce((t, x) => t + Math.abs(x.v - mine[x.k]), 0) / l.length } : null;
}

/** Une seule ligne par personne et par titre : sur un disque fusionné (data/fusions.js), un membre peut en avoir une sous
 *  l'ancien identifiant et une sous le nouveau, qui l'emporte. L'ordre reçu est gardé. */
export function sansDoublon(rows) {
  const by = new Map(),
    key = x => [x.user_id, x.item_type, actuel(x.item_id)].join();
  for (const x of rows) if (!by.has(key(x)) || x.item_id === actuel(x.item_id)) by.set(key(x), x);
  return rows.filter(x => by.get(key(x)) === x);
}
