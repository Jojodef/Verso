/* Sélecteurs : tout ce qui se calcule à partir de l'état (st) et du catalogue statique. */
import { AL, S, RK, P, O, ks, artistNamesOf } from '../data/index.js';
import { PER_SONG, VALID_AT, isPropKey, propKey, same } from './proposals.js';
import { ceDisque } from '../lib/kind.js';

/** Punchlines proposées par les autres et pas signalées par l'utilisateur. */
const others = st => st.pc.filter(p => p.uid !== st.user?.id && !st.rep[p.id]);
/** Punchline proposée (la sienne, ou celle d'un autre : champ `u`), à partir de sa clé « p:… » ; undefined sinon. */
export const propOf = (st, k) =>
  isPropKey(k) ? [...st.prop.pl, ...others(st)].find(p => propKey(p.id) === k) : undefined;
/** Version lue sur le serveur d'une punchline proposée (la sienne aussi) : v = votes des autres, hid = masquée. */
const published = (st, id) => st.pc.find(p => p.id === id);
/** Votes ▲ d'une punchline proposée, celui de l'utilisateur compris. */
export const propVotes = (st, id) => (published(st, id)?.v || 0) + (st.pv[id] ? 1 : 0);
/** « Validée » par la communauté. */
export const isValid = (st, id) => propVotes(st, id) >= VALID_AT;
/** Masquée après 3 signalements : seul son auteur la voit encore. */
export const isHidden = (st, id) => !!published(st, id)?.hid;

/**
 * « Les 3 meilleures punchlines » d'un son : clés du catalogue et des punchlines proposées validées, les plus votées d'abord.
 * À égalité, le catalogue passe devant. Une phrase déjà au catalogue ou proposée deux fois n'y est qu'une fois.
 */
export const songTop = (st, s) => {
  const seen = new Set(ks(s).map(k => same(P[k])));
  const valid = [...st.prop.pl, ...others(st)]
    .filter(p => p.s === s && isValid(st, p.id) && !isHidden(st, p.id))
    .map(p => [propVotes(st, p.id), propKey(p.id), same(p.line)])
    .sort((a, b) => b[0] - a[0])
    .filter(x => !seen.has(x[2]) && seen.add(x[2]));
  return [...ks(s).map(k => [vts(st, k), k]), ...valid]
    .sort((a, b) => b[0] - a[0])
    .slice(0, 3)
    .map(x => x[1]);
};
/**
 * Autres punchlines proposées par la communauté pour un son : PER_SONG au plus (droits d'auteur), sans doublon ni celles déjà
 * dans songTop. D'abord les plus votées, puis celles dont l'explication l'est, puis les plus anciennes.
 */
export const songOthers = (st, s) => {
  const top = songTop(st, s),
    seen = new Set([...top.map(k => lineOf(st, k)), ...st.prop.pl.filter(p => p.s === s).map(p => p.line)].map(same)),
    expl = p => explList(st, propKey(p.id))[0]?.v || 0;
  return others(st)
    .filter(p => p.s === s)
    .map(p => [propVotes(st, p.id), p, expl(p)])
    .sort((a, b) => b[0] - a[0] || b[2] - a[2])
    .filter(([, p]) => !seen.has(same(p.line)) && seen.add(same(p.line)))
    .slice(0, PER_SONG)
    .map(x => x[1]);
};
/**
 * Punchlines à montrer pour un son hors de sa fiche : 3 au plus, les plus votées d'abord. songTop, puis celles pas encore validées
 * (les siennes comprises). Clés du catalogue ou « p:… ».
 */
const songBest = (st, s) => {
  const seen = new Set();
  return [
    ...songTop(st, s),
    ...[...songOthers(st, s), ...st.prop.pl.filter(p => p.s === s && !isHidden(st, p.id))].map(p => propKey(p.id)),
  ]
    .filter(k => !seen.has(same(lineOf(st, k))) && seen.add(same(lineOf(st, k))))
    .sort((a, b) => plVotes(st, b) - plVotes(st, a))
    .slice(0, PER_SONG);
};
/** Votes d'une punchline, du catalogue ou proposée. */
export const plVotes = (st, k) => (isPropKey(k) ? propVotes(st, k.slice(2)) : vts(st, k));
/** Sons qui ont des punchlines : [{ s, keys, v (total des votes) }], les plus votés d'abord. `only` : ids de sons à garder. */
export const songsWithPl = (st, only) => {
  const ids = new Set([...Object.values(O), ...st.pc.map(p => p.s), ...st.prop.pl.map(p => p.s)]);
  return [...ids]
    .filter(s => s && S[s] && (!only || only.has(s)))
    .map(s => {
      const keys = songBest(st, s);
      return { s, keys, v: keys.reduce((t, k) => t + plVotes(st, k), 0) };
    })
    .filter(x => x.keys.length)
    .sort((a, b) => b.v - a.v);
};
/** Toutes ces punchlines à plat, les plus votées d'abord. */
export const rankPl = (st, songs) => songs.flatMap(x => x.keys).sort((a, b) => plVotes(st, b) - plVotes(st, a));

/** Texte d'une punchline du catalogue ou proposée. */
export const lineOf = (st, k) => P[k] || propOf(st, k)?.line || '';

/** Identifiant de vote de l'explication du catalogue (celles des utilisateurs ont leur propre id). */
export const catId = k => 'cat:' + k;

/**
 * Toutes les explications d'une punchline, la plus votée d'abord : [{ id, u, uid, text, v, mine, cat }]. À égalité :
 * catalogue, puis la plus ancienne. st.co : communauté (v = votes des autres), st.my : la tienne, st.ev : tes votes.
 */
export const explList = (st, k) => {
  const base = isPropKey(k) ? {} : S[O[k]].a[k], // une punchline proposée n'a pas d'explication de catalogue
    my = st.my[k],
    me = st.user?.id,
    out = [];
  if (base.e) out.push({ id: catId(k), u: base.u, text: base.e, v: st.cv[k] || 0, cat: true });
  for (const c of st.co[k] || []) {
    if (!me || c.uid !== me) out.push({ id: c.id, u: c.u, uid: c.uid, text: c.text, v: c.v });
    else if (my?.id === c.id) out.push({ id: c.id, u: '*', text: my.text, v: c.v, mine: true });
  }
  if (my && !out.some(x => x.mine)) out.push({ id: my.id, u: '*', text: my.text, v: 0, mine: true });
  return out.map(x => (st.ev[x.id] && !x.mine ? { ...x, v: x.v + 1 } : x)).sort((a, b) => b.v - a.v);
};
/** La première explication est-elle « la meilleure » ? Il faut au moins un vote, et plus que la suivante. */
export const hasBest = list => !!list[0]?.v && list[0].v > (list[1]?.v || 0);

/**
 * Annotation d'une punchline : donnée de base + demandes de l'utilisateur (st.ann), avec l'explication principale
 * (la plus votée, voir explList).
 */
export const getA = (st, k) => {
  const base = S[O[k]].a[k];
  const A = st.ann[k] ? { ...base, ...st.ann[k] } : base;
  const x = explList(st, k)[0];
  if (!x || x.cat) return A;
  // r : note du son par l'auteur (null = inconnue)
  const r = x.mine ? st.r['s:' + O[k]] || 0 : null;
  return {
    ...A,
    e: x.text,
    u: x.u,
    r,
    cl: base.cl || 'du morceau « ' + S[O[k]].t + ' »',
    k: base.e ? base.k : 0,
    ok: [],
  };
};
/** Valider l'annotation : seulement celle du catalogue s'il y en a une, sinon la réponse principale d'un autre. */
export const canValidate = (st, k) => {
  const x = explList(st, k)[0];
  return !!x && !x.mine && (x.cat || !S[O[k]].a[k].e);
};
/** Une fenêtre est ouverte par-dessus la page. */
export const modalOpen = st =>
  !!(st.sy || st.ed || st.nf || st.af || st.pf || st.au || st.rm || st.cc || st.vi || st.le);
export const nm = k => (k[0] === 's' ? S[k.slice(2)].t : AL[k.slice(2)].t);
/** note moyenne d'un album ou d'un son, avec la note de l'utilisateur */
export const avg = (st, o, k) => {
  const r = st.r[k] || 0,
    d = o.n + (r ? 1 : 0);
  return d ? (o.avg * o.n + r) / d : 0; // 0 : pas encore noté (les albums recensés arrivent sans note)
};
/** note moyenne d'une punchline */
export const sc = (st, k) => {
  const a = getA(st, k),
    r = st.pr[k] || 0,
    d = a.n + (r ? 1 : 0);
  return d ? (a.s * a.n + r) / d : 0;
};
export const vts = (st, k) => getA(st, k).k + (st.vt[k] || 0);
export const keysOf = (st, m) => Object.keys(st[m]).filter(k => st[m][k]);

/* edits postés par les membres */
/** Tous les edits à montrer, les plus récents d'abord : les miens (st.ned) et ceux publiés (st.ec), sans doublon. */
export const EDA = st => {
  const mine = new Set(st.ned.map(e => e.id)),
    published = new Map(st.ec.map(e => [e.id, e]));
  return [
    ...st.ned.map(e => (published.has(e.id) ? { ...e, l: published.get(e.id).l } : e)), // compteur le plus frais
    ...st.ec.filter(e => !mine.has(e.id)),
  ]
    .filter(e => !st.gone[e.id])
    .map(e => (e.uid && e.uid === st.user?.id ? { ...e, u: '*' } : e)) // les miens, d'où qu'ils viennent
    .sort((a, b) => b.d.localeCompare(a.d));
};
export const edLk = (st, e) => e.l + (st.el[e.id] ? 1 : 0);
/** Filtre de la page Edits ; « Tendances » : ceux qui ont des « j'aime », les plus aimés d'abord. */
export const edFilt = (st, f) =>
  f === 'tr'
    ? EDA(st)
        .filter(e => edLk(st, e) > 0)
        .sort((a, b) => edLk(st, b) - edLk(st, a))
    : EDA(st).filter(e => f === 'all' || e.t.includes(f));

/* pseudos, XP, rangs */
export const nu = (st, u) => (u === '*' ? st.me : u);
export const xo = (st, u) => (u === '*' || u === st.me ? st.xp : (st.ux[u] ?? 0));
export const rk = x => RK.filter(r => x >= r[0]).pop();
export const ce = (st, u) => xo(st, u) >= 500;

/** Statistiques des badges, recalculées à partir des XP gagnés ({ 'txt:a1': 1, 'rv:al2': 1 … }). */
export const statsOf = xe => {
  const sa = { ann: 0, ans: 0, req: 0, ed: 0, rv: 0, art: {}, alb: {} };
  const field = { bty: 'ans', me2: 'req', ed: 'ed', rv: 'rv' };
  for (const x of Object.keys(xe)) {
    const i = x.indexOf(':'),
      kind = x.slice(0, i),
      ref = x.slice(i + 1);
    if (field[kind]) sa[field[kind]]++;
    if (kind !== 'txt') continue;
    sa.ann++;
    if (!O[ref]) continue; // punchline retirée du catalogue
    const al = S[O[ref]].al;
    for (const ar of artistNamesOf(O[ref])) sa.art[ar] = (sa.art[ar] || 0) + 1;
    sa.alb[al] = (sa.alb[al] || 0) + 1;
  }
  return sa;
};
/** Avis de l'utilisateur sur un album : { n: sa note, t: texte, d: date affichée }, ou null. */
export const myReview = (st, al) => {
  const x = st.sr['a:' + al];
  if (!x?.text) return null;
  const at = Date.parse(x.at);
  const d = Number.isNaN(at)
    ? ''
    : Date.now() - at < 60000
      ? 'À l’instant'
      : new Date(at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
  return { n: st.r['a:' + al] || 0, t: x.text, d };
};

export const badges = st => {
  const s = st.sa,
    x = st.xp,
    o = [
      { t: 'Chasseur de refs', ok: x >= 100, h: 'Atteins 100 XP', p: Math.min(x, 100) + '/100' },
      { t: 'Archive vivante', ok: x >= 300, h: 'Atteins 300 XP', p: Math.min(x, 300) + '/300' },
      {
        t: 'Certifié',
        ok: x >= 500,
        h: 'Atteins 500 XP',
        p: Math.min(x, 500) + '/500',
        c: 1,
      },
      { t: 'Éclaireur', ok: s.ans >= 1, h: 'Réponds à une demande d’explication', p: s.ans + '/1' },
      { t: 'Monteur', ok: s.ed >= 1, h: 'Poste un edit TikTok, Reels ou Shorts', p: s.ed + '/1' },
      { t: 'Critique', ok: s.rv >= 1, h: 'Écris un avis sur un album', p: s.rv + '/1' },
    ];
  Object.entries(s.art).forEach(([a, n]) =>
    o.push({ t: 'Expert ' + a, ok: n >= 3, h: 'Explique 3 punchlines de ' + a, p: Math.min(n, 3) + '/3' })
  );
  Object.entries(s.alb).forEach(([a, n]) =>
    o.push({
      t: 'Top annotateur · ' + AL[a].t,
      ok: n >= 2,
      h: 'Explique 2 punchlines de ' + ceDisque(AL[a].kd),
      p: Math.min(n, 2) + '/2',
    })
  );
  return o;
};
