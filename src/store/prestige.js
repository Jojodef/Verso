/* Prestige communautaire : réputation (vinyle de collection), spécialités par artiste, badges de défricheur.
   Tout vient de la validation des autres : votes reçus (explications, punchlines validées) et explications élues, jamais du volume publié. Rien n'est envoyé ni
   stocké : on recalcule à partir de tables publiques que l'utilisateur ne peut pas falsifier (votes_count tenu par
   déclencheur, vote pour soi refusé, created_at posé par le serveur ; voir supabase-schema.sql). */
import { AL, O, S } from '../data/index.js';
import { propKey } from './proposals.js';
import { explList, hasBest, isValid, propVotes } from './selectors.js';

/** Points de réputation : 1 par vote reçu, plus un bonus par explication élue « Meilleure explication ». */
export const BEST_BONUS = 5;
/** Paliers : [points, vinyle (classe .c-…), nom]. */
export const TIERS = [
  [0, 'none', 'Vinyle Noir'],
  [25, 'or', 'Disque d’Or'],
  [100, 'platine', 'Disque de Platine'],
  [300, 'diamant', 'Disque de Diamant'],
];
/** Votes reçus sur un même artiste avant d'afficher une spécialité. */
export const MIN_VOTES = 5;
const TOPS = [1, 5, 10, 25];
/** Nombre de premiers contributeurs d'un album qui comptent comme archivistes. */
const FIRST = 3;
/** Titres minimum pour « Oreille absolue » (un single noté ne suffit pas). */
const MIN_TRACKS = 4;

const blank = () => ({ art: {}, votes: 0, ok: 0, best: 0 });
const artistOf = s => AL[S[s].al].ar;

let memo = null;
/** Votes et élections par auteur ('*' = l'utilisateur), et ordre des contributeurs de chaque album. */
function community(st) {
  const deps = [st.co, st.cv, st.ev, st.pv, st.my, st.pc, st.prop.pl, st.user];
  if (memo && deps.every((d, i) => d === memo.deps[i])) return memo;
  const by = new Map(),
    contributions = []; // [album, auteur, date]
  const me = st.user?.id;
  const credit = (u, song, v) => {
    if (!by.has(u)) by.set(u, blank());
    const a = by.get(u),
      ar = artistOf(song);
    if (!v) return a;
    a.art[ar] = (a.art[ar] || 0) + v;
    a.votes += v;
    a.ok++;
    return a;
  };
  const dates = {};
  Object.values(st.co)
    .flat()
    .forEach(c => (dates[c.id] = c.d));
  const mine = new Set(st.prop.pl.map(p => p.id));
  // son de chaque punchline : catalogue, puis punchlines proposées pour un son du catalogue
  const song = { ...O };
  for (const p of st.pc) if (!me || p.uid !== me || mine.has(p.id)) song[propKey(p.id)] = p.s;
  for (const p of st.prop.pl) if (p.s) song[propKey(p.id)] = p.s;
  for (const k of Object.keys(song)) {
    const list = explList(st, k),
      best = hasBest(list);
    list.forEach((x, i) => {
      if (x.cat) return; // auteur fictif du catalogue : pas de réputation
      const a = credit(x.u, song[k], x.v);
      if (best && !i) a.best++;
      contributions.push([S[song[k]].al, x.u, dates[x.id] || '9']); // pas encore relue du serveur : la dernière
    });
  }
  const seen = new Set();
  for (const p of st.pc) {
    const own = me && p.uid === me;
    if (own && !mine.has(p.id)) continue; // supprimée depuis
    seen.add(p.id);
    // les votes d'une punchline ne comptent qu'une fois qu'elle est validée ; plus du tout si elle est masquée
    if (isValid(st, p.id) && !p.hid) credit(own ? '*' : p.u, p.s, propVotes(st, p.id));
    if (p.hid) continue;
    contributions.push([S[p.s].al, own ? '*' : p.u, p.d]);
  }
  for (const p of st.prop.pl) if (p.s && !seen.has(p.id)) contributions.push([S[p.s].al, '*', '9']);
  const first = {};
  contributions
    .sort((a, b) => (a[2] < b[2] ? -1 : a[2] > b[2] ? 1 : 0))
    .forEach(([al, u]) => {
      const l = (first[al] ||= []);
      if (l.length < FIRST && !l.includes(u)) l.push(u);
    });
  return (memo = { deps, by, first });
}

/** Totaux d'un auteur. Le profil de démonstration ajoute ses votes fictifs (st.dp), pour '*' seulement. */
function totals(st, u) {
  const a = community(st).by.get(u) || blank();
  if (u !== '*' || !st.dp) return a;
  const art = { ...a.art };
  Object.entries(st.dp.art).forEach(([ar, v]) => (art[ar] = (art[ar] || 0) + v));
  return {
    art,
    votes: a.votes + Object.values(st.dp.art).reduce((x, y) => x + y, 0),
    ok: a.ok + st.dp.ok,
    best: a.best + st.dp.best,
  };
}

/** Réputation d'un auteur : { pts, votes, ok (explications et punchlines votées), best, tier, next, pct vers le palier suivant }. */
export function reputation(st, u = '*') {
  const t = totals(st, u),
    pts = t.votes + t.best * BEST_BONUS,
    i = TIERS.findLastIndex(x => pts >= x[0]),
    tier = TIERS[i],
    next = TIERS[i + 1] || null;
  return { ...t, pts, tier, next, pct: next ? Math.round(((pts - tier[0]) / (next[0] - tier[0])) * 100) : 100 };
}

/**
 * Spécialité d'un auteur sur un artiste : { ar, votes, top } ou null sous MIN_VOTES. top = 1, 5, 10, 25 (« Top x % » parmi
 * tous les auteurs votés sur cet artiste, ex æquo comptés au plus bas) ou 0 (« Initié » : pas assez haut, ou trop peu de monde).
 */
export function specialty(st, u, ar) {
  const votes = totals(st, u).art[ar] || 0;
  if (votes < MIN_VOTES) return null;
  let above = 1,
    n = 1;
  for (const [x, a] of community(st).by) {
    if (x === u || !a.art[ar]) continue;
    n++;
    if (a.art[ar] >= votes) above++;
  }
  return { ar, votes, top: TOPS.find(t => (above / n) * 100 <= t) || 0 };
}
export const specLabel = x => (x.top ? `Top ${x.top}\u00a0%` : 'Initié') + ' · ' + x.ar;
/** Toutes les spécialités d'un auteur, la plus prestigieuse d'abord. */
export const specialties = (st, u = '*') =>
  Object.keys(totals(st, u).art)
    .map(ar => specialty(st, u, ar))
    .filter(Boolean)
    .sort((a, b) => (a.top || 100) - (b.top || 100) || b.votes - a.votes);

/** Badges de défricheur de l'utilisateur : [{ t, ok, h: comment l'obtenir ou ce qui l'a débloqué }]. */
export function pioneer(st) {
  const { best } = totals(st, '*');
  // album le plus avancé parmi ceux dont au moins un titre est noté
  let ear = null;
  for (const a of Object.values(AL)) {
    if (a.tr.length < MIN_TRACKS) continue;
    const n = a.tr.filter(t => st.r['s:' + t]).length;
    if (n && (!ear || n / a.tr.length > ear.n / ear.a.tr.length)) ear = { a, n };
  }
  const full = !!ear && ear.n === ear.a.tr.length;
  const al = Object.entries(community(st).first).find(([, l]) => l.includes('*'))?.[0];
  return [
    {
      t: 'Plume d’or',
      ok: best > 0,
      h: best
        ? `${best} explication${best > 1 ? 's' : ''} élue${best > 1 ? 's' : ''} par la communauté`
        : 'Fais élire une de tes explications « Meilleure explication »',
    },
    {
      t: 'Oreille absolue',
      ok: full,
      h: full
        ? `Tous les titres de « ${ear.a.t} » notés`
        : ear
          ? `« ${ear.a.t} » : ${ear.n} titre${ear.n > 1 ? 's' : ''} sur ${ear.a.tr.length} noté${ear.n > 1 ? 's' : ''}`
          : 'Note tous les titres d’un même album',
    },
    {
      t: 'Archiviste',
      ok: !!al,
      h: al
        ? `Parmi les ${FIRST} premiers contributeurs de « ${AL[al].t} »`
        : `Sois parmi les ${FIRST} premiers à contribuer sur un album`,
    },
  ];
}
