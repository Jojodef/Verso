/* Sélecteurs : tout ce qui se calcule à partir de l'état (st) et du catalogue statique. */
import { AL, S, ED, RK, U, P, O, ks } from '../data/index.js';

/** Annotation d'une punchline : donnée de base + modifications faites par l'utilisateur (st.ann). */
export const getA = (st, k) => {
  const base = S[O[k]].a[k];
  const o = st.ann[k];
  return o ? { ...base, ...o } : base;
};
export const nm = k => (k[0] === 's' ? S[k.slice(2)].t : AL[k.slice(2)].t);
/** note moyenne d'un album ou d'un son, avec la note de l'utilisateur */
export const avg = (st, o, k) => {
  const r = st.r[k] || 0;
  return (o.avg * o.n + r) / (o.n + (r ? 1 : 0));
};
/** note moyenne d'une punchline */
export const sc = (st, k) => {
  const a = getA(st, k),
    r = st.pr[k] || 0,
    d = a.n + (r ? 1 : 0);
  return d ? (a.s * a.n + r) / d : 0;
};
export const vts = (st, k) => getA(st, k).k + (st.vt[k] || 0);
export const top3 = (st, id) => ks(id).sort((a, b) => vts(st, b) - vts(st, a));
export const PK = st => Object.keys(P).filter(k => getA(st, k).e);
export const PQ = st => Object.keys(P).filter(k => !getA(st, k).e);
/** filtre « Tout / Vidéo / Écrit » */
export const tf = (st, k, t) => t === 'all' || (t === 'v') === !!getA(st, k).vid;
export const arOf = k => AL[S[O[k]].al].ar;
export const keysOf = (st, m) => Object.keys(st[m]).filter(k => st[m][k]);

/* edits */
export const EDA = st => [...st.ned, ...ED];
export const edLk = (st, e) => e.l + (st.el[e.id] ? 1 : 0);
export const edFilt = (st, f) => EDA(st).filter(e => f === 'all' || (f === 'tr' ? e.l >= 7000 : e.t.includes(f)));

/* pseudos, XP, rangs */
export const nu = (st, u) => (u === '*' ? st.me : u);
export const xo = (st, u) => (u === '*' || u === st.me ? st.xp : U[u] ? U[u].x : 50);
export const rk = x => RK.filter(r => x >= r[0]).pop();
export const ce = (st, u) => xo(st, u) >= 500;

export const badges = st => {
  const s = st.sa,
    x = st.xp,
    o = [
      { t: 'Chasseur de refs', ok: x >= 100, h: 'Atteins 100 XP', p: Math.min(x, 100) + '/100' },
      { t: 'Archive vivante', ok: x >= 300, h: 'Atteins 300 XP', p: Math.min(x, 300) + '/300' },
      {
        t: 'Certifié',
        ok: x >= 500,
        h: 'Atteins 500 XP pour valider les annotations des autres',
        p: Math.min(x, 500) + '/500',
        c: 1,
      },
      { t: 'Vidéaste', ok: s.vid >= 1, h: 'Ajoute une vidéo à une annotation', p: s.vid + '/1' },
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
      h: 'Explique 2 punchlines de cet ' + (AL[a].kd === 'EP' ? 'EP' : 'album'),
      p: Math.min(n, 2) + '/2',
    })
  );
  return o;
};
