import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef } from 'react';
import {
  fetchAccount,
  fetchCommunity,
  fetchEdits,
  insertEdit,
  syncAnnotations,
  syncEditLikes,
  syncEditRemovals,
  syncExplanations,
  syncPunchlineVotes,
  syncPunchlines,
  syncRatings,
  syncReports,
  syncSaves,
  syncVotes,
  syncXp,
} from '../lib/cloud.js';
import { dbError } from '../lib/db-error.js';
import { countUnread, fetchRelations, fetchStudio, isOld, saveStudioOnline } from '../lib/social.js';
import { sessionGardee, supabase } from '../lib/supabase.js';
import { saveLocalEdits } from './edits.js';
import { saveLocal } from './proposals.js';
import { saveStudio, studioWaits } from './studio.js';
import { initialState, reducer } from './reducer.js';

const AppContext = createContext(null);

// session gardée : le compte est « en lecture » dès le premier affichage, pour ne rien montrer que ses notes retireraient
const depart = () => ({ ...initialState(), cpt: sessionGardee() ? 'lecture' : null });

export function AppProvider({ children }) {
  const [st, dispatch] = useReducer(reducer, undefined, depart);
  // Compte connecté : `user` (ref, pour les effets) et `last`, la dernière version connue côté serveur de chaque donnée.
  const user = useRef(null);
  const last = useRef({
    r: {},
    sr: {},
    f: {},
    q: {},
    l: {},
    n: {},
    my: {},
    ev: {},
    pv: {},
    rep: {},
    an: [],
    xe: {},
    pl: [],
    gone: {},
    el: {},
  });

  const wanted = useRef(null); // le compte en cours de lecture ou affiché
  /** Lit le compte dans Supabase et remplace le profil affiché. */
  const load = useCallback(async u => {
    wanted.current = u.id;
    dispatch({ type: 'account', cpt: 'lecture' });
    try {
      const d = await fetchAccount(u.id);
      if (wanted.current !== u.id) return; // déconnexion ou autre compte entre-temps
      user.current = u;
      const { username, xp, ...data } = d;
      last.current = { ...data, gone: {} };
      dispatch({ type: 'session', user: { id: u.id, email: u.email || '' }, username, xp, ...data });
    } catch (e) {
      if (wanted.current !== u.id) return;
      wanted.current = user.current?.id ?? null;
      // table, colonne ou fonction absente : la base n'a pas reçu la dernière version de supabase-schema.sql
      const old = ['PGRST205', 'PGRST204', 'PGRST200', '42P01', '42703'].includes(e?.code);
      dispatch({ type: 'account', cpt: dbError(e) }); // gardé à l'écran, voir « Poster mon edit »
      dispatch({
        type: 'toast',
        m: old
          ? 'Base de données à mettre à jour : relance supabase-schema.sql dans Supabase.'
          : 'Impossible de lire ton compte pour le moment. Réessaie dans un instant.',
      });
    }
  }, []);

  // explications de la communauté : au démarrage, puis à chaque connexion ou déconnexion (lecture publique, facultative)
  const uid = st.user?.id;
  useEffect(() => {
    if (!supabase) return;
    let off = false;
    fetchCommunity(uid)
      .then(d => !off && dispatch({ type: 'community', ...d }))
      .catch(() => {}); // sans elles, l'app montre le catalogue seul
    return () => {
      off = true;
    };
  }, [uid]);

  // amis et studio du compte, à chaque connexion : facultatifs, le reste du compte n'en dépend pas
  useEffect(() => {
    if (!uid) return;
    fetchRelations(uid)
      .then(d => dispatch({ type: 'so', uid, patch: { ...d, err: null } }))
      .catch(e => dispatch({ type: 'so', uid, patch: { err: isOld(e) ? 'maj' : e.message } }));
    fetchStudio(uid)
      .then(studio => dispatch({ type: 'studioOnline', uid, studio, keep: studioWaits(uid) }))
      .catch(() => {}); // celui de l'appareil reste affiché, et rien ne part sur le compte
  }, [uid]);

  // pastille des notifications : à la connexion, au retour sur l'onglet, et au plus toutes les 30 s en changeant de page
  const nbLu = useRef({ uid: null, at: 0 });
  useEffect(() => {
    if (!uid) return;
    const lire = force => {
      if (!force && nbLu.current.uid === uid && Date.now() - nbLu.current.at < 30000) return;
      nbLu.current = { uid, at: Date.now() };
      countUnread(uid)
        .then(nb => dispatch({ type: 'so', uid, patch: { nb } }))
        .catch(() => {}); // base pas encore à jour, ou hors ligne : pas de pastille
    };
    lire();
    const retour = () => document.visibilityState === 'visible' && lire(true);
    document.addEventListener('visibilitychange', retour);
    return () => document.removeEventListener('visibilitychange', retour);
  }, [uid, st.nav]);

  // edits de tout le monde (lecture publique) : au démarrage, à chaque connexion ou déconnexion, puis à chaque retour sur
  // l'accueil ou la page Edits
  const seen = useRef({ key: null, run: 0 });
  useEffect(() => {
    if (!supabase) return;
    const key = uid || '',
      visit = st.v === 'home' || st.v === 'ed';
    if (seen.current.key === key && !visit) return;
    seen.current.key = key;
    const run = ++seen.current.run; // seule la dernière demande compte
    fetchEdits(uid)
      .then(list => run === seen.current.run && dispatch({ type: 'edits', list }))
      .catch(() => run === seen.current.run && dispatch({ type: 'edits', list: null })); // table absente ou hors ligne
  }, [uid, st.v]);

  // connexion / déconnexion : INITIAL_SESSION arrive aussi au chargement de la page si une session est déjà là
  useEffect(() => {
    if (!supabase) return;
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      const u = session?.user || null;
      // pas d'appel Supabase directement dans ce rappel (verrou interne) : on sort du rappel d'abord
      setTimeout(() => {
        if (u && wanted.current !== u.id) load(u);
        else if (!u && (user.current || wanted.current)) {
          user.current = null;
          wanted.current = null;
          dispatch({ type: 'session', user: null });
        } else if (!u) dispatch({ type: 'account', cpt: null });
      }, 0);
    });
    return () => data.subscription.unsubscribe();
  }, [load]);

  // Écritures l'une après l'autre : deux clics rapides arrivent dans l'ordre, et un avis est enregistré avant son XP.
  const queue = useRef({ tail: Promise.resolve(), n: 0, bad: false });
  /** Ajoute une écriture ; `job(uid)` renvoie un message d'erreur ou null. */
  const enqueue = useCallback(
    job => {
      const q = queue.current,
        uid = user.current.id;
      q.n++;
      q.tail = q.tail.then(async () => {
        const mine = () => user.current?.id === uid; // toujours le même compte ?
        const err = mine() ? await job(uid) : null;
        q.n--;
        if (err && mine()) {
          q.bad = true;
          dispatch({ type: 'toast', m: 'Enregistrement impossible sur ton compte : ' + err });
        }
        // après un échec, une fois la file vide, on relit le compte pour que l'écran dise la vérité
        if (q.bad && !q.n) {
          q.bad = false;
          if (mine()) await load(user.current);
        }
      });
    },
    [load]
  );

  // notes, avis et dates d'écoute : toute différence avec la dernière version connue est envoyée
  useEffect(() => {
    const p = last.current;
    if (!user.current || (st.r === p.r && st.sr === p.sr)) return;
    last.current = { ...p, r: st.r, sr: st.sr };
    enqueue(uid => syncRatings(uid, p.r, st.r, p.sr, st.sr));
  }, [st.r, st.sr, enqueue]);

  // favoris, liste, écoutes, « À noter »
  useEffect(() => {
    const p = last.current;
    if (!user.current || (st.f === p.f && st.q === p.q && st.l === p.l && st.n === p.n)) return;
    const next = { f: st.f, q: st.q, l: st.l, n: st.n };
    last.current = { ...p, ...next };
    enqueue(uid => syncSaves(uid, p, next));
  }, [st.f, st.q, st.l, st.n, enqueue]);

  // punchlines proposées : ajouts et suppressions ; avant les explications, qui peuvent porter sur l'une d'elles
  useEffect(() => {
    const p = last.current,
      pl = st.prop.pl;
    if (!user.current || pl === p.pl) return;
    last.current = { ...p, pl };
    enqueue(uid => syncPunchlines(uid, p.pl, pl));
  }, [st.prop.pl, enqueue]);

  // explications (punchlines du catalogue ou proposées), puis annotations de lignes
  useEffect(() => {
    const p = last.current,
      my = st.my;
    if (!user.current || my === p.my) return;
    last.current = { ...p, my };
    enqueue(uid => syncExplanations(uid, p.my, my));
  }, [st.my, enqueue]);
  // votes pour des explications
  useEffect(() => {
    const p = last.current,
      ev = st.ev;
    if (!user.current || ev === p.ev) return;
    last.current = { ...p, ev };
    enqueue(uid => syncVotes(uid, p.ev, ev));
  }, [st.ev, enqueue]);
  // votes pour des punchlines proposées
  useEffect(() => {
    const p = last.current,
      pv = st.pv;
    if (!user.current || pv === p.pv) return;
    last.current = { ...p, pv };
    enqueue(uid => syncPunchlineVotes(uid, p.pv, pv));
  }, [st.pv, enqueue]);
  // signalements de punchlines
  useEffect(() => {
    const p = last.current,
      rep = st.rep;
    if (!user.current || rep === p.rep) return;
    last.current = { ...p, rep };
    enqueue(uid => syncReports(uid, p.rep, rep));
  }, [st.rep, enqueue]);
  useEffect(() => {
    const p = last.current,
      an = st.prop.ann;
    if (!user.current || an === p.an) return;
    last.current = { ...p, an };
    enqueue(uid => syncAnnotations(uid, p.an, an));
  }, [st.prop.ann, enqueue]);

  // edits supprimés, puis « j'aime » ; la publication, elle, n'attend pas la file : voir publishEdit
  useEffect(() => {
    const p = last.current,
      gone = st.gone;
    if (!user.current || gone === p.gone) return;
    last.current = { ...p, gone };
    enqueue(uid => syncEditRemovals(uid, p.gone, gone));
  }, [st.gone, enqueue]);
  useEffect(() => {
    const p = last.current,
      el = st.el;
    if (!user.current || el === p.el) return;
    last.current = { ...p, el };
    enqueue(uid => syncEditLikes(uid, p.el, el));
  }, [st.el, enqueue]);

  // XP : après les avis, explications et edits (l'ordre de ces effets compte : le serveur vérifie qu'ils existent)
  useEffect(() => {
    const p = last.current,
      xe = st.xe;
    if (!user.current || xe === p.xe) return;
    last.current = { ...p, xe };
    enqueue(async () => {
      const { xp, err } = await syncXp(p.xe, xe);
      if (xp != null && last.current.xe === xe) dispatch({ type: 'xpSet', xp });
      return err;
    });
  }, [st.xe, enqueue]);

  // sans compte, les propositions sont écrites dans le localStorage dès qu'elles changent ;
  // avec un compte, elles vont dans Supabase et le localStorage reste celui du visiteur
  const loaded = useRef(st); // seulement pour comparer prop et my
  useEffect(() => {
    const { prop, my } = loaded.current;
    if (st.prop === prop && st.my === my) return;
    loaded.current = { prop: st.prop, my: st.my };
    if (st.user) return;
    if (!saveLocal(st.prop, st.my))
      dispatch({
        type: 'toast',
        m: 'Enregistrement impossible : le stockage du navigateur est plein ou bloqué. Tes propositions restent visibles jusqu’à la fermeture de la page.',
      });
  }, [st.prop, st.my, st.user]);

  // de même pour ses edits et les « j'aime » posés dessus
  const kept = useRef(st);
  useEffect(() => {
    const { ned, el } = kept.current;
    if (st.ned === ned && st.el === el) return;
    kept.current = { ned: st.ned, el: st.el };
    if (st.user) return;
    if (!saveLocalEdits(st.ned, st.el))
      dispatch({
        type: 'toast',
        m: 'Enregistrement impossible : le stockage du navigateur est plein ou bloqué. Ton edit reste visible jusqu’à la fermeture de la page.',
      });
  }, [st.ned, st.el, st.user]);

  // le studio d'écoute (disques exposés, thème) est toujours gardé sur l'appareil. Avec un compte, « Enregistrer » l'envoie
  // aussi sur le compte, où mes amis le lisent (sauf si je ne le partage pas) ; tant qu'il n'y est pas arrivé, il est marqué
  // en attente (`wait`), et la version du compte ne le remplacera pas. Base pas à jour : il reste sur l'appareil
  const studio = useRef(st.studio),
    saved = useRef(0);
  useEffect(() => {
    const sent = saved.current !== st.studioSaved,
      id = st.user?.id;
    if (studio.current === st.studio && !sent) return;
    studio.current = st.studio;
    saved.current = st.studioSaved;
    if (!saveStudio(st.studio, id, sent && !!id) && sent)
      dispatch({
        type: 'toast',
        m: 'Enregistrement impossible : le stockage du navigateur est plein ou bloqué. Ton studio reste tel quel jusqu’à la fermeture de la page.',
      });
    if (sent && user.current && st.so.rel && st.so.share !== null)
      enqueue(async uid => {
        const err = await saveStudioOnline(uid, st.studio, st.so.share);
        if (!err && studio.current === st.studio) saveStudio(st.studio, uid);
        return err;
      });
  }, [st.studioSaved, st.studio, st.so, st.user, enqueue]);

  /** Publie un edit sur le compte et attend la réponse : null, ou { aide, brut } à montrer dans le formulaire. */
  const publishEdit = useCallback(async edit => {
    const uid = user.current?.id;
    return uid ? insertEdit(uid, edit) : { aide: 'Ton compte n’est plus ouvert : recharge la page.', brut: '' };
  }, []);

  const value = useMemo(() => ({ st, dispatch, publishEdit }), [st, publishEdit]);
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

/** { st, dispatch } : l'état de l'app et l'envoi d'actions (voir reducer.js). */
export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp doit être utilisé dans <AppProvider>');
  return ctx;
}
