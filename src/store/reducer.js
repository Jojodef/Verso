/* État de l'app : un seul reducer, aucune mutation (l'ancienne maquette modifiait `st` et les données en place). */
import { AL, S, CAP, XP, P, O, ks, artistNamesOf } from '../data/index.js';
import { fmt } from '../lib/format.js';
import { fromPath } from '../lib/route.js';
import { mediaOf } from '../lib/media.js';
import {
  EDA,
  canValidate,
  explList,
  getA,
  isValid,
  lineOf,
  nm,
  nu,
  propOf,
  rk,
  ce,
  badges,
  statsOf,
} from './selectors.js';
import { isClassic } from './artists.js';
import { cleanEdit, loadLocalEdits } from './edits.js';
import { cleanKey, cleanStudio, loadStudio } from './studio.js';
import { NOFILTER } from './filters.js';
import { NOTRI, dater } from './notes.js';
import { draftOf, listChanged } from './lists.js';
import { MAX_PROPOSALS, cleanAnn, cleanPl, isPropKey, loadLocal, oneLine, propKey, MAX } from './proposals.js';

/** Profil vide : sans compte, ou compte tout neuf. */
const blank = () => ({
  r: {},
  sr: {}, // avis écrits et dates d'écoute, sons et albums : { 's:<son>': { text, date, at } } (at = date de publication)
  rd: {}, // date de chaque note, avis ou écoute : { 'a:al2': <ISO> } (created_at du compte ; voir dater, notes.js)
  l: {},
  f: {},
  q: {},
  n: {}, // « À noter » : mis de côté pour les noter plus tard ; une note les en retire (voir `noted`)
  pr: {},
  vt: {},
  c: {},
  cl: {},
  el: {}, // « j'aime » posés sur des edits : { <id>: true }
  ned: [], // mes edits : ceux du compte, ou sans compte ceux gardés dans ce navigateur
  gone: {}, // edits que je viens de supprimer : { <id>: true }
  my: {}, // explications de l'utilisateur, une par punchline : { 'p:<id>': { id, text } }
  ev: {}, // votes pour des explications : { <id de l'explication>: true } (voir explList)
  pv: {}, // votes pour des punchlines proposées par d'autres : { <id>: true } (voir propVotes)
  rep: {}, // punchlines d'autres personnes signalées par l'utilisateur, masquées pour lui : { <id>: true }
  xe: {}, // XP déjà gagnés, une fois par action et par cible : { 'rv:<album>': 1 } (voir gain)
  g: [],
  xp: 0,
  sa: { ann: 0, ans: 0, req: 0, ed: 0, rv: 0, art: {}, alb: {} },
  val: {},
  rq: {},
  // amis (lib/social.js) : rel = mes relations (null : pas encore lues), bl = les membres que j'ai bloqués, sig = ce que j'ai
  // signalé, err = 'maj' si la
  // base n'a pas encore les tables, share = mes amis voient mon studio (null : pas
  // encore lu, alors on n'envoie rien ; jamais vrai sans que je l'aie coché)
  so: { rel: null, bl: [], sig: [], err: null, share: null, nb: 0 }, // nb : notifications pas encore lues
});

/** L'edit tel qu'il sera publié ou gardé sur l'appareil ; null si le lien ou le son ne passent pas. */
export function draftEdit(st, { id, s, url, title }) {
  if (!S[s]) return null;
  const k0 = ks(s)[0];
  return cleanEdit({
    id,
    uid: st.user?.id,
    s,
    url,
    title,
    t: [isClassic(S[s].al) ? 'cl' : 'fr'],
    am: k0 ? getA(st, k0).am : 'neon',
    d: new Date().toISOString(),
  });
}

export const initialState = () => ({
  // navigation : v = vue (home, pl, ed, prof, al, tr, ar, cat), tab = onglet du profil, tb = onglet de l'album, ar = artiste affiché
  v: 'home',
  al: Object.keys(AL)[0],
  ar: null,
  cat: 'albums',
  tk: Object.keys(S)[0],
  tab: 'a',
  vn: 'r', // « Voir tout » des notes ('r') ou des avis ('v')
  am: 'fil', // page Amis : 'fil', 'amis' ou 'demandes'
  mb: null, // page d'un membre : son pseudo
  mbv: false, // sa page s'ouvre sur son Disquaire
  li: null, // page d'une liste : son identifiant
  le: null, // fenêtre « Nouvelle liste » / « Modifier » : le brouillon (draftOf, lists.js)
  ls: 0, // compteur : une liste vient d'être enregistrée, les pages la relisent
  tb: 't',
  ex: {}, // morceaux dépliés dans la tracklist
  nav: 0, // compteur : change à chaque navigation (scroll, fermeture de la recherche…)
  target: null, // id d'une ligne vers laquelle défiler après la navigation
  // filtres
  hf: 'all',
  sf: 'todo', // « Voir tout » des sons : 'todo' (à noter) ou 'done' (notés)
  ef: 'all',
  pk: 'all',
  nt: NOTRI, // « Voir tout » des notes et des avis : tri, filtres, vue et page (notes.js)
  fi: NOFILTER, // filtres de « Découvrir » et « Voir tout » (voir filters.js)
  hv: 'all', // format montré par « Sélection » sur Découvrir : 'all', 'albums' ou 'sons'
  // page demandée par l'adresse (chargement direct, F5) ; une adresse inconnue laisse l'accueil
  ...(typeof window !== 'undefined' ? fromPath(window.location.pathname) : null),
  // données de l'utilisateur
  ...blank(),
  ec: [], // edits publiés par tous (table `edits`), voir EDA
  ecReady: false, // leur première lecture est terminée
  ann: {}, // demandes d'explication ajoutées par l'utilisateur : { d2: { q } }
  co: {}, // explications de la communauté (publiques) : { d2: [{ id, uid, u: pseudo, text, v: votes des autres }] }, la plus ancienne d'abord
  cv: {}, // votes des autres pour l'explication du catalogue : { a1: 3 }
  pc: [], // punchlines proposées par tous (ordre de contribution) : [{ id, uid, u: pseudo, s, title, artist, line, tag, v, d }]
  ux: {}, // XP des auteurs de ces explications, par pseudo
  me: 'toi',
  user: null, // compte Supabase connecté : { id, email } (voir AppContext.jsx), null = sans compte
  cpt: null, // session ouverte mais compte en cours de lecture ('lecture') ou illisible ({ aide, brut }) ; sinon null
  au: false, // fenêtre de connexion / inscription ouverte
  cc: false, // fenêtre de partage ouverte : 'profil', 'top9', 'piece' (le Disquaire en 3D), 'duo', 'punchline' ou 'avis'
  ccd: null, // ce que montre une carte 'duo', 'punchline' ou 'avis' (donné à l'ouverture)
  rm: null, // fenêtre « Noter / Donner mon avis » d'un son : { s }
  // fenêtres ouvertes
  k: null, // tiroir d'annotation : clé de la punchline
  sy: null, // fenêtre Story : { k }
  ed: null, // lecteur d'edit : id
  edl: [], // liste d'edits parcourable dans le lecteur
  edtt: false, // le lecteur ouvert a-t-il le droit de charger TikTok (clic annoncé)
  nf: null, // fenêtre « Poster mon edit » : { al, s }
  af: null, // formulaire d'annotation d'une ligne : { k, q } (q = passage sélectionné)
  pf: null, // formulaire « Proposer une punchline » : { title, artist } (préremplissage)
  lp: null, // panneau d'écoute (clip YouTube / exclu SoundCloud) : { s: id du son, src: 'yt' | 'sc' } ; reste ouvert quand on navigue
  ...loadLocal(), // prop + my (explications des punchlines proposées), gardés dans ce navigateur
  ...loadLocalEdits(), // ned + el, de même
  studio: loadStudio(), // Studio d'écoute du profil : disques exposés et thème, gardés sur l'appareil (studio.js)
  studioEdit: null, // « Modifier » : le brouillon montré en direct dans la pièce, { theme, slots, at } (at : la place choisie)
  studioKept: null, // le brouillon laissé en changeant de page : « Modifier » le reprend
  studioSaved: 0, // compteur : « Enregistrer » vient d'être touché (voir AppContext)
  vi: null, // inspecteur 3D d'une pochette : { al, s, keep, deck }
  dq: 'a', // Disquaire : ce que la pièce montre (SHELVES_OF, studio.js)
  deck: null, // Disquaire : le disque posé à la main sur la platine (clé 'a:…' ou 's:…'), oublié au rechargement
  // prop : propositions de l'utilisateur, gardées dans le localStorage : { ann: [], pl: [] }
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
/** m : message ; l : lien facultatif, vers l'onglet `tab` du profil ou, si `act` est donné, qui lance cette action */
const toast = (st, m, l, tab, act) => ({ ...st, tseq: st.tseq + 1, toast: { id: st.tseq + 1, m, l, tab, act } });
/** remet la clé en dernier : l'ordre d'insertion donne « les plus récents » */
const bump = (o, key, val) => {
  const { [key]: _old, ...rest } = o;
  return { ...rest, [key]: val };
};
const fx = (st, key) => ({ ...st, fx: { key, n: st.fxn + 1 }, fxn: st.fxn + 1 });
const short = (t, n) => t.slice(0, n);

/**
 * Ajoute de l'XP, journalise et annonce rang ou badge gagné. `before` : l'état avant les statistiques modifiées.
 * `events` : [[action du barème XP, cible], …]. Une action ne rapporte qu'une fois par cible, comme sur le serveur
 * (fonction award_xp, supabase-schema.sql), qui applique son propre barème. `done` : début du toast (« Avis publié »).
 */
const gain = (before, st, events, why, done) => {
  const fresh = events.filter(([k, ref]) => !before.xe[k + ':' + ref]),
    n = fresh.reduce((t, [k]) => t + XP[k], 0);
  if (!n) return toast(lg(st, why), done + ' · XP déjà gagnés');
  const ok0 = badges(before)
      .filter(b => b.ok)
      .map(b => b.t),
    r0 = rk(before.xp)[1];
  let s = {
    ...st,
    xp: st.xp + n,
    xpBump: st.xpBump + 1,
    xe: { ...st.xe, ...Object.fromEntries(fresh.map(([k, ref]) => [k + ':' + ref, 1])) },
  };
  const r1 = rk(s.xp)[1],
    nb = badges(s).filter(b => b.ok && !ok0.includes(b.t));
  s = lg(s, '+' + n + ' XP · ' + why);
  let m = done + ' · +' + n + ' XP';
  if (r1 !== r0) m += r1 === 'Certifié' ? ' · Tu es Certifié, le plus haut rang' : ' · Nouveau rang : ' + r1;
  else if (nb.length) m += ' · Badge : ' + nb[0].t;
  else if (s.xp < 500) m += ' · encore ' + (500 - s.xp) + ' avant Certifié';
  return toast(s, m, 'Voir mes références', 'x');
};

const TG_LOG = { f: 'Tu as ajouté aux favoris', l: 'Tu as écouté', q: 'Tu as ajouté à ta liste', n: 'Tu veux noter' };
const TG_TOAST = {
  f: 'Ajouté à tes favoris',
  l: 'Marqué comme écouté',
  q: 'Ajouté à ta liste',
  n: 'Mis dans « À noter »',
};
const TG_LINK = { f: 'Voir mes favoris', l: 'Voir mes écoutes', q: 'Voir ma liste', n: 'Voir « À noter »' };

/** Un titre noté n'est plus « à noter ». */
const noted = (st, key) => (st.n[key] ? { ...st, n: bump(st.n, key, false) } : st);

/** Le brouillon du studio diffère-t-il de ce qui est enregistré ? */
const studioChanged = ({ studioEdit: d, studio }) =>
  !!d && (d.theme !== studio.theme || String(d.slots) !== String(studio.slots));
/** On change de page pendant « Modifier » : le brouillon commencé est gardé pour y revenir. */
const leaveStudio = st => ({ studioEdit: null, studioKept: studioChanged(st) ? st.studioEdit : st.studioKept });

export function reducer(st, a) {
  const n = reduire(st, a);
  // les dates ne suivent que les notes et les avis : rien à recalculer pour le reste
  return n.r === st.r && n.sr === st.sr && n.rd === st.rd ? n : dater(n);
}

function reduire(st, a) {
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
        rm: null,
        cc: false,
        le: null,
        ...leaveStudio(st),
        vi: null,
        nav: st.nav + 1,
        target: null,
        fx: null,
      };
      if (al) n.al = al;
      if (v === 'ar') n.ar = a.ar; // page d'un artiste : identifiant (voir lib/slug.js)
      if (v === 'cat') n.cat = a.cat; // « Voir tout » de l'accueil : 'albums' ou 'sons'
      if (tab) n.tab = tab;
      if (v === 'am') n.am = a.am || 'fil';
      if (v === 'mb') Object.assign(n, { mb: a.mb, mbv: !!a.visit });
      if (v === 'li') n.li = a.li;
      if (v === 'notes') n.vn = a.vn === 'v' ? 'v' : 'r';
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
    case 'route': // Retour / Suivant du navigateur : on restaure la page de l'adresse, fenêtres fermées
      return {
        ...st,
        ...a.patch,
        k: null,
        sy: null,
        ed: null,
        nf: null,
        af: null,
        pf: null,
        rm: null,
        cc: false,
        le: null,
        ...leaveStudio(st),
        vi: null,
        au: false,
        nav: st.nav + 1,
        target: null,
        fx: null,
        ...(a.patch.v === 'al' && a.patch.al !== st.al ? { tb: 't', ex: {} } : null),
      };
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
        n = noted(n, key);
        n = lg(n, 'Tu as noté « ' + nm(key) + ' » ' + fmt(nv) + ' sur 5');
        n = fx(n, key);
        // un son : la note est enregistrée tout de suite, l'avis reste à un clic
        n =
          key[0] === 's'
            ? toast(n, 'Note enregistrée', st.sr[key]?.text ? 'Modifier mon avis' : 'Ajouter un avis ?', null, {
                type: 'rvo',
                s: key.slice(2),
              })
            : toast(n, 'Noté ' + fmt(nv) + ' sur 5 · ' + CAP[nv], 'Voir mon profil', 'l');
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
      return P[a.k] || propOf(st, a.k) ? { ...st, k: a.k, sy: null } : st;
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
      const n = {
        ...st,
        rq: { ...st.rq, [k]: 1 },
        ann: { ...st.ann, [k]: { ...st.ann[k], q: A.q + 1 } },
        sa: { ...st.sa, req: st.sa.req + 1 },
      };
      return gain(st, n, [['me2', k]], 'Tu veux comprendre « ' + short(P[k], 30) + ' »', 'Demande envoyée');
    }
    case 'expl': {
      if (isPropKey(st.k)) {
        // punchline proposée : pas d'XP (elle n'est pas au catalogue)
        const text = String(a.text || '')
          .trim()
          .slice(0, MAX.why);
        if (!propOf(st, st.k) || st.my[st.k] || text.length < 12 || !a.id) return st;
        return toast(
          lg(
            { ...st, my: { ...st.my, [st.k]: { id: a.id, text } } },
            'Tu as expliqué « ' + short(lineOf(st, st.k), 30) + ' »'
          ),
          propOf(st, st.k).u
            ? st.user
              ? 'Ta version est publiée : la communauté peut voter'
              : 'Ta version est ajoutée. Sans compte, elle disparaît au rechargement'
            : 'Explication enregistrée sur ' + (st.user ? 'ton compte' : 'cet appareil')
        );
      }
      const k = st.k,
        A = getA(st, k),
        id = O[k],
        s = S[id],
        al = AL[s.al],
        open = !S[id].a[k].e, // à décrypter : rapporte de l'XP ; sinon c'est une autre version, sans XP
        b = A.q > 0 && !explList(st, k).length, // prime : première réponse seulement
        first = open && !st.xe['txt:' + k],
        Z = st.sa,
        text = String(a.text || '')
          .trim()
          .slice(0, 400);
      if (st.my[k] || text.length < 12 || !a.id) return st;
      const n = {
        ...st,
        my: { ...st.my, [k]: { id: a.id, text } },
        sa: first
          ? {
              ...Z,
              ann: Z.ann + 1,
              ans: Z.ans + (b ? 1 : 0),
              art: artistNamesOf(O[k]).reduce((o, n) => ({ ...o, [n]: (o[n] || 0) + 1 }), Z.art),
              alb: { ...Z.alb, [s.al]: (Z.alb[s.al] || 0) + 1 },
            }
          : Z,
      };
      if (!open)
        return toast(
          lg(n, 'Tu as proposé une autre explication de « ' + short(P[k], 30) + ' »'),
          st.user
            ? 'Ta version est publiée : la communauté peut voter'
            : 'Ta version est ajoutée. Sans compte, elle disparaît au rechargement'
        );
      return gain(
        st,
        n,
        b
          ? [
              ['txt', k],
              ['bty', k],
            ]
          : [['txt', k]],
        'Tu as expliqué « ' + short(P[k], 30) + ' »',
        'Explication publiée'
      );
    }
    case 'explUp': {
      // l'auteur corrige son explication (pas d'XP)
      const o = st.my[a.k],
        text = String(a.text || '')
          .trim()
          .slice(0, 400);
      if (!o || text.length < 12) return st;
      if (o.text === text) return st;
      return toast({ ...st, my: { ...st.my, [a.k]: { ...o, text } } }, 'Explication modifiée');
    }
    case 'explDel': {
      // l'auteur supprime son explication : l'XP gagnée avec elle est reprise (le serveur fait pareil)
      const k = a.k;
      if (!st.my[k]) return st;
      if (isPropKey(k)) {
        const { [k]: _old, ...rest } = st.my;
        return toast(lg({ ...st, my: rest }, 'Tu as supprimé une explication'), 'Explication supprimée');
      }
      const { [k]: _gone, ...my } = st.my,
        { ['txt:' + k]: txt, ['bty:' + k]: bty, ...xe } = st.xe,
        n = (txt ? XP.txt : 0) + (bty ? XP.bty : 0),
        al = S[O[k]].al,
        Z = st.sa,
        less = (o, key) => ({ ...o, [key]: Math.max(0, (o[key] || 0) - 1) });
      const sa = txt
        ? {
            ...Z,
            ann: Z.ann - 1,
            ans: Z.ans - (bty ? 1 : 0),
            art: artistNamesOf(O[k]).reduce(less, Z.art),
            alb: less(Z.alb, al),
          }
        : Z;
      return toast(
        lg({ ...st, my, xe, sa, xp: Math.max(0, st.xp - n) }, 'Tu as supprimé une explication'),
        'Explication supprimée' + (n ? ' · −' + n + ' XP' : '')
      );
    }
    case 'evote': {
      // vote pour une explication (▲), ou retrait du vote ; jamais pour la sienne
      const x = explList(st, a.k).find(e => e.id === a.id);
      if (!x || x.mine) return st;
      const { [a.id]: had, ...rest } = st.ev;
      return had
        ? { ...st, ev: rest }
        : toast(
            lg(
              { ...st, ev: { ...rest, [a.id]: true } },
              'Tu as voté pour une explication de « ' + short(lineOf(st, a.k), 30) + ' »'
            ),
            'Vote enregistré'
          );
    }
    case 'pvote': {
      // vote ▲ pour la punchline proposée par un autre, ou retrait du vote ; compte obligatoire
      const p = propOf(st, propKey(a.id));
      if (!p?.u) return st;
      if (!st.user) return toast(st, 'Il faut un compte pour voter', 'Se connecter', null, { type: 'auo' });
      const { [a.id]: had, ...rest } = st.pv;
      if (had) return { ...st, pv: rest };
      const next = { ...st, pv: { ...rest, [a.id]: true } };
      return toast(
        lg(next, 'Tu as voté pour la punchline « ' + short(p.line, 36) + ' »'),
        isValid(next, a.id) && !isValid(st, a.id) ? 'Vote enregistré : punchline validée' : 'Vote enregistré'
      );
    }
    case 'report': {
      // signaler la punchline d'un autre : elle disparaît tout de suite pour l'utilisateur, le serveur compte
      const p = propOf(st, propKey(a.id));
      if (!p?.u) return st;
      if (!st.user) return toast(st, 'Il faut un compte pour signaler', 'Se connecter', null, { type: 'auo' });
      return toast({ ...st, rep: { ...st.rep, [a.id]: true } }, 'Punchline signalée : tu ne la verras plus');
    }
    case 'community': // explications publiques et leurs votes, lus sur le serveur
      return { ...st, co: a.co, cv: a.cv, pc: a.pc, ux: a.ux };
    case 'val': {
      const k = st.k;
      if (st.val[k] || !ce(st, '*') || !canValidate(st, k)) return st;
      return gain(
        st,
        { ...st, val: { ...st.val, [k]: 1 } },
        [['val', k]],
        'Tu as validé l’annotation de @' + nu(st, getA(st, k).u),
        'Annotation validée'
      );
    }
    case 'sty':
      return P[a.k] || propOf(st, a.k) ? { ...st, sy: { k: a.k } } : st;
    case 'stx':
      return { ...st, sy: null };
    case 'styLog':
      return toast(
        lg(
          st,
          `Tu as ${a.shared ? 'partagé' : 'exporté'} ${a.image ? 'une image' : 'un edit 2.5D'} de « ${short(lineOf(st, a.k), 36)} »`
        ),
        a.shared
          ? 'Image partagée'
          : a.image
            ? 'Image exportée : elle est dans tes téléchargements'
            : 'Edit exporté : la vidéo est dans tes téléchargements'
      );
    case 'toast':
      return toast(st, a.m);
    case 'edo':
      // toucher la carte d'un TikTok, c'est demander sa vidéo (la carte le dit) ; ouvrir un autre edit ne l'est pas
      return {
        ...st,
        ed: a.id,
        edl: a.list.includes(a.id) ? a.list : [a.id],
        edtt: !a.facade && EDA(st).find(e => e.id === a.id)?.p === 'TikTok', // facade : la fenêtre annonce d’abord
      };
    case 'edtt':
      return { ...st, edtt: true };
    case 'edx':
      return { ...st, ed: null };
    case 'edv': {
      const n = st.edl.length,
        i = st.edl.indexOf(st.ed),
        ed = st.edl[(i + a.d + n) % n];
      // « Charger la vidéo » vaut pour l'edit affiché : le suivant redemande. Dans une liste d'un seul edit, on reste sur
      // la même vidéo, qu'on ne coupe pas.
      return { ...st, ed, edtt: ed === st.ed && st.edtt };
    }
    case 'edits': {
      // lecture de la table, à chaque retour sur l'accueil : list null = elle a échoué, on garde ce qu'on avait. La même
      // liste ne change rien, sinon toute la page serait reconstruite juste après s'être affichée.
      const ec = a.list && JSON.stringify(a.list) !== JSON.stringify(st.ec) ? a.list : st.ec;
      return st.ecReady && ec === st.ec ? st : { ...st, ecReady: true, ec };
    }
    case 'edd': {
      // supprimer un de ses edits
      if (EDA(st).find(e => e.id === a.id)?.u !== '*') return st;
      const without = list => list.filter(e => e.id !== a.id);
      return toast(
        { ...st, ned: without(st.ned), ec: without(st.ec), gone: { ...st.gone, [a.id]: true }, ed: null },
        'Edit supprimé'
      );
    }
    case 'edl': {
      // un edit publié compte pour tout le monde : il faut un compte, comme pour les votes
      if (!st.user && EDA(st).find(e => e.id === a.id)?.uid)
        return toast(st, 'Il faut un compte pour aimer un edit', 'Se connecter', null, { type: 'auo' });
      const on = !st.el[a.id];
      let n = { ...st, el: { ...st.el, [a.id]: on } };
      if (on) n = lg(n, 'Tu as aimé l’edit « ' + short(a.h, 36) + ' »');
      return n;
    }
    case 'npo':
      return { ...st, nf: { al: a.al || (st.v === 'al' ? st.al : Object.keys(AL)[0]), s: a.s || null } };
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
      // explication écrite dans le même formulaire : la première de cette punchline, signée par l'utilisateur
      const why =
          a.kind === 'pl'
            ? String(a.why?.text || '')
                .trim()
                .slice(0, MAX.why)
            : '',
        k = propKey(item.id);
      if (why.length >= 12 && a.why.id)
        return toast(
          lg(
            { ...s0, prop, my: { ...st.my, [k]: { id: a.why.id, text: why } } },
            'Tu as proposé et expliqué la punchline « ' + item.line + ' »'
          ),
          'Punchline et explication enregistrées sur ' + (st.user ? 'ton compte' : 'cet appareil'),
          'Voir l’explication',
          null,
          { type: 'openDr', k }
        );
      return toast(
        lg(
          { ...s0, prop },
          a.kind === 'ann' ? 'Tu as proposé une annotation' : 'Tu as proposé la punchline « ' + item.line + ' »'
        ),
        (a.kind === 'ann' ? 'Annotation enregistrée sur ' : 'Punchline enregistrée sur ') +
          (st.user ? 'ton compte' : 'cet appareil'),
        'Voir mes propositions',
        'z'
      );
    }
    case 'propDel': {
      const prop =
        a.kind === 'ann'
          ? { ...st.prop, ann: st.prop.ann.filter(x => x.id !== a.id) }
          : { ...st.prop, pl: st.prop.pl.filter(x => x.id !== a.id) };
      const { [propKey(a.id)]: _why, ...my } = st.my; // son explication part avec elle
      return toast({ ...st, prop, my: a.kind === 'pl' ? my : st.my }, 'Proposition supprimée');
    }
    case 'postEdit': {
      // avec un compte, le formulaire ne l'envoie qu'une fois l'edit enregistré dans la base (voir publishEdit)
      const s = a.f?.s;
      if (!S[s]) return st;
      const e = draftEdit(st, { id: a.id, s, url: a.url, title: a.h });
      if (!e) return toast(st, 'Lien non reconnu : l’edit n’a pas été publié');
      if (EDA(st).some(x => x.u === '*' && x.url === e.url && x.id !== e.id))
        return toast(st, 'Tu as déjà posté ce lien');
      const n = {
        ...st,
        ned: [e, ...st.ned],
        sa: st.xe['ed:' + s] ? st.sa : { ...st.sa, ed: st.sa.ed + 1 },
        ef: 'all',
        nf: null,
        v: 'ed',
        nav: st.nav + 1,
        target: null,
      };
      const fait = st.user ? 'Edit publié' : 'Edit gardé sur cet appareil';
      return gain(st, n, [['ed', s]], 'Tu as posté un edit sur « ' + S[s].t + ' »', fait);
    }
    case 'account':
      return st.cpt === a.cpt ? st : { ...st, cpt: a.cpt };
    case 'postReview': {
      // un seul avis par album (le nouveau remplace l'ancien), gardé avec la note de l'album
      const key = 'a:' + st.al,
        n = {
          ...st,
          sr: { ...st.sr, [key]: { date: '', ...st.sr[key], text: a.text, at: new Date().toISOString() } },
          sa: st.xe['rv:' + st.al] ? st.sa : { ...st.sa, rv: st.sa.rv + 1 },
          tb: 'a',
        };
      return gain(st, n, [['rv', st.al]], 'Tu as écrit un avis sur « ' + AL[st.al].t + ' »', 'Avis publié');
    }
    case 'vio': // inspecteur 3D : `s` si le disque est un son, `keep` = l'extrait que la page sait déjà arrêter,
      // `deck` = la clé du disque quand on vient du Disquaire : on peut alors le poser sur la platine
      return AL[a.al] ? { ...st, vi: { al: a.al, s: a.s || null, keep: a.keep || null, deck: cleanKey(a.deck) } } : st;
    case 'deck': {
      const key = cleanKey(a.key);
      return key ? { ...st, deck: key } : st;
    }
    case 'vix':
      return { ...st, vi: null };
    case 'roomo': // Studio d'écoute : fenêtre « Modifier »
      return {
        ...st,
        studioEdit: { ...(st.studioKept || st.studio), at: Number.isInteger(a.at) ? a.at : null },
        vi: null,
        lp: null, // la pièce et le panneau de réglage ont besoin de toute la largeur
      };
    case 'roomd': // un réglage du brouillon : la pièce le montre tout de suite, rien n'est gardé avant « Enregistrer »
      return st.studioEdit ? { ...st, studioEdit: { ...st.studioEdit, ...a.patch } } : st;
    case 'roomx':
      // Échap ne jette pas un réglage commencé
      return a.esc && studioChanged(st)
        ? toast(st, 'Tes changements ne sont pas enregistrés : « Enregistrer » ou « Annuler »')
        : { ...st, studioEdit: null, studioKept: null };
    case 'roomSave': // on revient sur la vitrine : sinon, depuis « Favoris » par exemple, on ne verrait pas ses choix
      return toast(
        {
          ...st,
          studio: cleanStudio(a.studio),
          studioEdit: null,
          studioKept: null,
          studioSaved: st.studioSaved + 1,
          so: { ...st.so, share: a.share ?? st.so.share },
          dq: 'a',
          deck: null,
        },
        a.share === undefined
          ? 'Studio enregistré sur cet appareil'
          : a.share
            ? 'Studio enregistré, tes amis peuvent le visiter'
            : 'Studio enregistré, pour toi seulement'
      );
    case 'rvo': // ouvre « Noter / Donner mon avis » sur un son
      return S[a.s] ? { ...st, rm: { s: a.s } } : st;
    case 'rvx':
      return { ...st, rm: null };
    case 'rsave': {
      // note (0 = aucune), date d'écoute, avis et coup de cœur d'un son, d'un seul coup ; tout est refait ici : le formulaire n'est pas fiable
      const { s } = a,
        key = 's:' + s;
      if (!S[s]) return st;
      const v = Math.max(0, Math.min(5, Math.round((Number(a.v) || 0) * 2) / 2));
      const text = String(a.text || '')
        .trim()
        .slice(0, 600);
      const iso = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
      const date = /^\d{4}-\d{2}-\d{2}$/.test(a.date || '') && a.date >= '2000-01-01' && a.date <= iso ? a.date : '';
      let n = { ...st, rm: null };
      if ((st.r[key] || 0) !== v) {
        n.r = bump(st.r, key, v);
        if (v) {
          n.l = bump(st.l, key, true);
          n = noted(n, key);
          n = lg(n, 'Tu as noté « ' + S[s].t + ' » ' + fmt(v) + ' sur 5');
          n = fx(n, key);
        }
      }
      const prev = st.sr[key];
      if ((prev?.text || '') !== text || (prev?.date || '') !== date) {
        const sr = { ...st.sr };
        // la publication ne change de date que si le texte change, comme dans la base
        const at = text === prev?.text ? prev.at : new Date().toISOString();
        if (text || date) sr[key] = text ? { text, date, at } : { text, date };
        else delete sr[key];
        n.sr = sr;
        if (text && text !== prev?.text) n = lg(n, 'Tu as donné ton avis sur « ' + S[s].t + ' »');
      }
      if (!!st.f[key] !== !!a.fav) {
        n.f = bump(st.f, key, !!a.fav);
        if (a.fav) n = lg(n, TG_LOG.f + ' « ' + S[s].t + ' »');
      }
      return toast(
        n,
        (text && text !== prev?.text ? 'Avis enregistré' : 'Enregistré') +
          (v ? ' · ' + fmt(v) + ' sur 5 · ' + CAP[v] : ''),
        'Voir mon profil',
        'l'
      );
    }
    case 'rdel': {
      // retire la note, l'avis et la date d'écoute d'un son (le coup de cœur reste : il se retire à part)
      const key = 's:' + a.s;
      const sr = { ...st.sr };
      delete sr[key];
      return toast({ ...st, rm: null, r: bump(st.r, key, 0), sr }, 'Note et avis supprimés');
    }
    case 'cco': {
      // à partager ; 'duo', 'punchline' et 'avis' viennent avec ce qu'elles montrent (`data`)
      const avec = ['duo', 'punchline', 'avis'].includes(a.carte) && a.data;
      return {
        ...st,
        cc: avec || a.carte === 'top9' || a.carte === 'piece' ? a.carte : 'profil',
        ccd: avec ? a.data : null,
      };
    }
    case 'ccx':
      return { ...st, cc: false };
    case 'leo': // « Nouvelle liste » ou, avec `list`, « Modifier la liste »
      return { ...st, le: draftOf(a.list) };
    case 'led':
      return st.le ? { ...st, le: { ...st.le, ...a.patch } } : st;
    case 'lex': // Échap ne jette pas une liste commencée
      return a.esc && listChanged(st.le)
        ? toast(st, 'Ta liste n’est pas enregistrée : « Enregistrer » ou « Annuler »')
        : { ...st, le: null };
    case 'lsaved':
      return { ...st, le: null, ls: st.ls + 1 };
    case 'so': // mes relations relues ; ignorées si on a changé de compte entre-temps
      return st.user?.id === a.uid ? { ...st, so: { ...st.so, ...a.patch } } : st;
    case 'studioOnline': // le studio du compte passe devant celui de l'appareil ; sans disques : je ne le partage pas
      if (st.user?.id !== a.uid) return st;
      return {
        ...st,
        // un « Enregistrer » jamais arrivé sur le compte : celui de l'appareil est le bon, et il repart si je le partage
        studioSaved: st.studioSaved + (a.keep && a.studio?.slots ? 1 : 0),
        so: { ...st.so, share: !!a.studio?.slots },
        // « Modifier » ouvert : le brouillon et ce qu'il remplace ne bougent pas
        studio: a.studio?.slots && !st.studioEdit && !a.keep ? cleanStudio(a.studio) : st.studio,
      };
    case 'auo':
      return { ...st, au: true };
    case 'aux':
      return { ...st, au: false };
    case 'session': {
      // connexion : le profil devient celui du compte (voir fetchAccount) ; ce qui n'est pas enregistré repart de zéro
      if (a.user)
        return {
          ...st,
          ...blank(),
          le: null,
          // le même compte relu garde ses amis et son studio ; un autre compte ne reprend rien du précédent
          ...(st.user?.id === a.user.id
            ? { so: st.so }
            : {
                studio: loadStudio(a.user.id),
                deck: null,
                ...(st.user ? { studioEdit: null, studioKept: null } : null),
              }),
          ann: {},
          user: a.user,
          cpt: null,
          me: a.username,
          xp: a.xp,
          r: a.r,
          sr: a.sr,
          rd: a.rd || {},
          f: a.f,
          q: a.q,
          // noté depuis un autre appareil resté ouvert : la marque n'a plus lieu d'être, et sa ligne sera retirée
          n: Object.keys(a.n || {}).some(k => a.r[k])
            ? Object.fromEntries(Object.entries(a.n).filter(([k]) => !a.r[k]))
            : a.n || {},
          l: a.l,
          my: a.my,
          ev: a.ev,
          pv: a.pv,
          rep: a.rep,
          el: a.el,
          ned: a.ned,
          xe: a.xe,
          sa: statsOf(a.xe),
          rq: Object.fromEntries(
            Object.keys(a.xe)
              .filter(x => x.startsWith('me2:'))
              .map(x => [x.slice(4), 1])
          ),
          val: Object.fromEntries(
            Object.keys(a.xe)
              .filter(x => x.startsWith('val:'))
              .map(x => [x.slice(4), 1])
          ),
          prop: { ann: a.an, pl: a.pl },
          fx: null,
        };
      // déconnexion : retour à un profil vide et aux propositions gardées dans ce navigateur
      return {
        ...st,
        ...blank(),
        ann: {},
        user: null,
        cpt: null,
        le: null,
        me: 'toi',
        studio: loadStudio(),
        studioEdit: null,
        studioKept: null,
        deck: null,
        ...loadLocal(),
        ...loadLocalEdits(),
        fx: null,
      };
    }
    case 'xpSet': // total renvoyé par le serveur : c'est lui qui fait foi
      return a.xp === st.xp ? st : { ...st, xp: a.xp };
    case 'setMe':
      return { ...st, me: a.name };
    default:
      return st;
  }
}
