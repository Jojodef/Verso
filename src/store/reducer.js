/* État de l'app : un seul reducer, aucune mutation (l'ancienne maquette modifiait `st` et les données en place). */
import { AL, S, CAP, XP, P, O, ks } from '../data/index.js';
import { fmt } from '../lib/format.js';
import { mediaOf } from '../lib/media.js';
import { getA, nm, nu, rk, ce, badges } from './selectors.js';
import { MAX_PROPOSALS, cleanAnn, cleanPl, loadProposals, oneLine, MAX } from './proposals.js';

/** Profil de démonstration : quelques notes, favoris et un peu d'XP. */
const seed = () => ({
  r: { 'a:al2': 4.5, 's:s6': 5, 'a:al5': 5, 's:s3': 4.5 },
  l: { 'a:al2': true, 's:s6': true, 'a:al5': true, 's:s2': true, 's:s3': true },
  f: { 'a:al2': true, 's:s6': true, 's:s3': true },
  q: { 'a:al1': true, 's:s8': true },
  pr: { c2: 5 },
  vt: {},
  c: {},
  cl: {},
  el: { e2: true },
  xp: 460,
  sa: { ann: 3, ans: 1, req: 2, ed: 0, rv: 0, art: { 'Dame Okapi': 2, 'Sélim Vaux': 1 }, alb: { al2: 2 } },
  val: {},
  rq: {},
  g: [
    ['15 déc., 19:08', 'Tu as noté une punchline de « Mille Miroirs » 5,0 sur 5'],
    ['15 déc., 18:52', 'Tu as écouté « Cendres d’été »'],
    ['14 déc., 22:44', 'Tu as ajouté aux favoris « Mille Miroirs »'],
    ['14 déc., 22:41', 'Tu as noté « Mille Miroirs » 4,5 sur 5'],
    ['13 déc., 21:10', '+30 XP · Tu as expliqué une punchline de « Mille Miroirs »'],
    ['12 déc., 20:15', 'Tu as noté « Zone Grise » 5,0 sur 5'],
    ['12 déc., 20:02', 'Tu as noté « Brume » 5,0 sur 5'],
    ['11 déc., 23:30', 'Tu as noté « Néon Mélancolie » 4,5 sur 5'],
  ],
});

export const initialState = () => ({
  // navigation : v = vue (home, pl, ed, prof, al, tr, ar), tab = onglet du profil, tb = onglet de l'album, ar = artiste affiché
  v: 'home',
  al: 'al1',
  ar: null,
  tk: 's1',
  tab: 'a',
  tb: 't',
  ex: {}, // morceaux dépliés dans la tracklist
  nav: 0, // compteur : change à chaque navigation (scroll, fermeture de la recherche…)
  target: null, // id d'une ligne vers laquelle défiler après la navigation
  // filtres
  hf: 'all',
  ht: 'all',
  pa: 'all',
  pt: 'all',
  ef: 'all',
  pk: 'all',
  // données de l'utilisateur
  ...seed(),
  ned: [], // edits postés
  rv: [], // avis écrits
  ann: {}, // annotations modifiées ou ajoutées par l'utilisateur
  me: 'toi',
  demoP: true,
  seq: 0,
  // fenêtres ouvertes
  k: null, // tiroir d'annotation : clé de la punchline
  sy: null, // fenêtre Story : { k }
  ed: null, // lecteur d'edit : id
  edl: [], // liste d'edits parcourable dans le lecteur
  nf: null, // fenêtre « Poster mon edit » : { al, s }
  af: null, // formulaire d'annotation d'une ligne : { k, q } (q = passage sélectionné)
  pf: null, // formulaire « Proposer une punchline » : { title, artist } (préremplissage)
  lp: null, // panneau d'écoute (clip YouTube / exclu SoundCloud) : { s: id du son, src: 'yt' | 'sc' } ; reste ouvert quand on navigue
  prop: loadProposals(), // propositions de l'utilisateur, gardées dans le localStorage : { ann: [], pl: [] }
  // retours visuels
  toast: null,
  tseq: 0,
  fx: null, // vinyles à animer après une note : { key, n }
  fxn: 0,
  xpBump: 0,
});

const lg = (st, text) => ({
  ...st,
  g: [
    [new Date().toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }), text],
    ...st.g,
  ],
});
const toast = (st, m, l, tab) => ({ ...st, tseq: st.tseq + 1, toast: { id: st.tseq + 1, m, l, tab } });
/** remet la clé en dernier : l'ordre d'insertion donne « les plus récents » */
const bump = (o, key, val) => {
  const { [key]: _old, ...rest } = o;
  return { ...rest, [key]: val };
};
const fx = (st, key) => ({ ...st, fx: { key, n: st.fxn + 1 }, fxn: st.fxn + 1 });
const short = (t, n) => t.slice(0, n);

/** Ajoute de l'XP, journalise et annonce rang ou badge gagné. `before` : l'état avant les statistiques modifiées. */
const gain = (before, st, n, why) => {
  const ok0 = badges(before)
      .filter(b => b.ok)
      .map(b => b.t),
    r0 = rk(before.xp)[1];
  let s = { ...st, xp: st.xp + n, xpBump: st.xpBump + 1 };
  const r1 = rk(s.xp)[1],
    nb = badges(s).filter(b => b.ok && !ok0.includes(b.t));
  s = lg(s, '+' + n + ' XP · ' + why);
  let m = '+' + n + ' XP';
  if (r1 !== r0)
    m +=
      r1 === 'Certifié' ? ' · Tu es Certifié : tu peux valider les annotations des autres' : ' · Nouveau rang : ' + r1;
  else if (nb.length) m += ' · Badge : ' + nb[0].t;
  return toast(s, m, 'Voir mes références', 'x');
};

const TG_LOG = { f: 'Tu as ajouté aux favoris', l: 'Tu as écouté', q: 'Tu as ajouté à ta liste' };
const TG_TOAST = { f: 'Ajouté à tes favoris', l: 'Marqué comme écouté', q: 'Ajouté à ta liste' };
const TG_LINK = { f: 'Voir mes favoris', l: 'Voir mes écoutes', q: 'Voir ma liste' };

export function reducer(st, a) {
  switch (a.type) {
    case 'go': {
      const { v, al, tab, s, tb, k } = a;
      const same = v === 'al' && st.v === 'al' && al === st.al;
      const n = {
        ...st,
        v,
        k: k || null,
        sy: null,
        ed: null,
        nf: null,
        af: null,
        pf: null,
        nav: st.nav + 1,
        target: null,
        fx: null,
      };
      if (al) n.al = al;
      if (v === 'ar') n.ar = a.ar; // page d'un artiste : identifiant (voir lib/slug.js)
      if (tab) n.tab = tab;
      if (v === 'tr') {
        n.tk = s;
        n.al = S[s].al;
      }
      if (v === 'al') {
        n.tb = tb || 't';
        if (!same || s) n.ex = s ? { [s]: 1 } : {};
        if (s) n.target = 't-' + s;
      }
      return n;
    }
    case 'setTrack': // précédent / suivant sur la fiche d'un son
      return { ...st, tk: a.tk };
    case 'set': // filtres et onglets
      return { ...st, ...a.patch };
    case 'rate': {
      const { key, v } = a,
        nv = st.r[key] === v ? 0 : v;
      let n = { ...st, r: bump(st.r, key, nv) };
      if (nv) {
        n.l = bump(st.l, key, true);
        n = lg(n, 'Tu as noté « ' + nm(key) + ' » ' + fmt(nv) + ' sur 5');
        n = fx(n, key);
        n = toast(n, 'Noté ' + fmt(nv) + ' sur 5 · ' + CAP[nv], 'Voir mon profil', 'l');
      }
      return n;
    }
    case 'prate': {
      const { key, v } = a,
        nv = st.pr[key] === v ? 0 : v;
      let n = { ...st, pr: { ...st.pr, [key]: nv } };
      if (nv) {
        n = lg(n, 'Tu as noté une punchline de « ' + S[O[key]].t + ' » ' + fmt(nv) + ' sur 5');
        n = fx(n, key);
        n = toast(n, 'Punchline notée ' + fmt(nv) + ' sur 5 · ' + CAP[nv], 'Voir mes punchlines', 'p');
      }
      return n;
    }
    case 'tg': {
      const { m, key } = a,
        on = !st[m][key];
      let n = { ...st, [m]: bump(st[m], key, on) };
      if (on) {
        n = lg(n, TG_LOG[m] + ' « ' + nm(key) + ' »');
        n = toast(n, TG_TOAST[m], TG_LINK[m], m);
      }
      return n;
    }
    case 'openDr':
      return P[a.k] ? { ...st, k: a.k, sy: null } : st;
    case 'closeDr':
      return { ...st, k: null };
    case 'vote': {
      const k = a.k || st.k;
      return { ...st, vt: { ...st.vt, [k]: st.vt[k] === a.n ? 0 : a.n } };
    }
    case 'up': // « Bien vu » depuis une carte
      return { ...st, vt: { ...st.vt, [a.k]: (st.vt[a.k] || 0) > 0 ? 0 : 1 } };
    case 'cl': {
      const id = st.k + a.i;
      return { ...st, cl: { ...st.cl, [id]: !st.cl[id] } };
    }
    case 'send': {
      const k = st.k;
      return lg(
        { ...st, c: { ...st.c, [k]: [...(st.c[k] || []), ['*', a.text, 0, 1]] } },
        'Tu as commenté « ' + short(a.text, 40) + ' »'
      );
    }
    case 'me2': {
      const k = st.k,
        A = getA(st, k);
      if (st.rq[k] || A.e) return st;
      const n = { ...st, rq: { ...st.rq, [k]: 1 }, ann: { ...st.ann, [k]: { ...st.ann[k], q: A.q + 1 } } };
      return gain(st, n, XP.me2, 'Tu veux comprendre « ' + short(P[k], 30) + ' »');
    }
    case 'expl': {
      const k = st.k,
        A = getA(st, k),
        id = O[k],
        s = S[id],
        al = AL[s.al],
        b = A.q > 0 ? XP.bty : 0,
        Z = st.sa;
      const n = {
        ...st,
        ann: {
          ...st.ann,
          [k]: {
            ...st.ann[k],
            e: a.text,
            u: '*',
            r: st.r['s:' + id] || 0,
            cl: 'du morceau « ' + s.t + ' »',
            k: 0,
            ok: [],
          },
        },
        sa: {
          ...Z,
          ann: Z.ann + 1,
          ans: Z.ans + (b ? 1 : 0),
          art: { ...Z.art, [al.ar]: (Z.art[al.ar] || 0) + 1 },
          alb: { ...Z.alb, [s.al]: (Z.alb[s.al] || 0) + 1 },
        },
      };
      return gain(st, n, XP.txt + b, 'Tu as expliqué « ' + short(P[k], 30) + ' »');
    }
    case 'val': {
      const k = st.k;
      if (st.val[k] || !ce(st, '*') || getA(st, k).u === '*') return st;
      return gain(
        st,
        { ...st, val: { ...st.val, [k]: 1 } },
        XP.val,
        'Tu as validé l’annotation de @' + nu(st, getA(st, k).u)
      );
    }
    case 'sty':
      return P[a.k] ? { ...st, sy: { k: a.k } } : st;
    case 'stx':
      return { ...st, sy: null };
    case 'styLog':
      return toast(
        lg(st, 'Tu as créé une Story avec « ' + short(P[st.sy.k], 36) + ' »'),
        'Carte prête (simulée) : la vraie version exporte une vidéo 9:16 pour Instagram, TikTok et Reels'
      );
    case 'toast':
      return toast(st, a.m);
    case 'edo':
      return { ...st, ed: a.id, edl: a.list.includes(a.id) ? a.list : [a.id] };
    case 'edx':
      return { ...st, ed: null };
    case 'edv': {
      const n = st.edl.length,
        i = st.edl.indexOf(st.ed);
      return { ...st, ed: st.edl[(i + a.d + n) % n] };
    }
    case 'edl': {
      const on = !st.el[a.id];
      let n = { ...st, el: { ...st.el, [a.id]: on } };
      if (on) n = lg(n, 'Tu as aimé l’edit « ' + short(a.h, 36) + ' »');
      return n;
    }
    case 'npo':
      return { ...st, nf: { al: a.al || (st.v === 'al' ? st.al : 'al1'), s: a.s || null } };
    case 'npx':
      return { ...st, nf: null };
    // annotation d'une ligne et proposition de punchline (localStorage, voir proposals.js)
    case 'afo':
      return P[a.k] ? { ...st, af: { k: a.k, q: oneLine(a.q || '').slice(0, MAX.quote) } } : st;
    case 'afx':
      return { ...st, af: null };
    case 'pfo':
      return { ...st, pf: { title: a.title || '', artist: a.artist || '', s: a.s || null } };
    case 'pfx':
      return { ...st, pf: null };
    case 'lpo': {
      // ouvre (ou change) le panneau d'écoute ; ignoré si le son n'a aucun média valide
      const m = mediaOf(S[a.s]);
      const src = a.src === 'sc' && m.sc ? 'sc' : a.src === 'yt' && m.yt ? 'yt' : m.yt ? 'yt' : m.sc ? 'sc' : null;
      return src ? { ...st, lp: { s: a.s, src } } : st;
    }
    case 'lpx':
      return { ...st, lp: null };
    case 'propAdd': {
      const list = a.kind === 'ann' ? st.prop.ann : st.prop.pl;
      const item = a.kind === 'ann' ? cleanAnn(a.item) : cleanPl(a.item);
      if (!item) return toast(st, 'Proposition invalide : elle n’a pas été enregistrée');
      if (list.length >= MAX_PROPOSALS)
        return toast(
          st,
          'Tu as atteint la limite de ' + MAX_PROPOSALS + ' propositions : supprime-en une d’abord',
          'Voir mes propositions',
          'z'
        );
      const prop = a.kind === 'ann' ? { ...st.prop, ann: [item, ...list] } : { ...st.prop, pl: [item, ...list] };
      const s0 = a.kind === 'ann' ? { ...st, af: null } : { ...st, pf: null };
      return toast(
        lg(
          { ...s0, prop },
          a.kind === 'ann' ? 'Tu as proposé une annotation' : 'Tu as proposé la punchline « ' + item.line + ' »'
        ),
        a.kind === 'ann' ? 'Annotation enregistrée sur cet appareil' : 'Punchline enregistrée sur cet appareil',
        'Voir mes propositions',
        'z'
      );
    }
    case 'propDel': {
      const prop =
        a.kind === 'ann'
          ? { ...st.prop, ann: st.prop.ann.filter(x => x.id !== a.id) }
          : { ...st.prop, pl: st.prop.pl.filter(x => x.id !== a.id) };
      return toast({ ...st, prop }, 'Proposition supprimée');
    }
    case 'postEdit': {
      const { f, p, d, h } = a,
        k0 = ks(f.s)[0],
        id = 'n' + (st.seq + 1),
        al = AL[f.al];
      const e = {
        id,
        al: f.al,
        s: f.s,
        u: '*',
        l: 0,
        d,
        p,
        t: [al.tg === 'cl' ? 'cl' : 'fr'],
        h: h || 'Mon edit sur ' + S[f.s].t,
        fr: 0,
        am: k0 ? getA(st, k0).am : 'neon',
        op: '50% 50%',
        z: 1.25,
      };
      const n = {
        ...st,
        seq: st.seq + 1,
        ned: [e, ...st.ned],
        sa: { ...st.sa, ed: st.sa.ed + 1 },
        ef: 'all',
        nf: null,
        v: 'ed',
        nav: st.nav + 1,
        target: null,
      };
      return gain(st, n, XP.ed, 'Tu as posté un edit sur « ' + S[f.s].t + ' »');
    }
    case 'postReview': {
      const n = {
        ...st,
        rv: [{ al: st.al, n: st.r['a:' + st.al] || 0, t: a.text, d: 'À l’instant' }, ...st.rv],
        sa: { ...st.sa, rv: st.sa.rv + 1 },
        tb: 'a',
      };
      return gain(st, n, XP.rv, 'Tu as écrit un avis sur « ' + AL[st.al].t + ' »');
    }
    case 'reset':
      return toast(
        {
          ...st,
          r: {},
          f: {},
          l: {},
          q: {},
          pr: {},
          vt: {},
          c: {},
          cl: {},
          el: {},
          ned: [],
          rv: [],
          g: [],
          demoP: false,
          xp: 0,
          sa: { ann: 0, ans: 0, req: 0, ed: 0, rv: 0, art: {}, alb: {} },
          val: {},
          rq: {},
        },
        'Profil remis à zéro. À toi de jouer.'
      );
    case 'setMe':
      return { ...st, me: a.name };
    default:
      return st;
  }
}
