/* Lecteur d'extraits officiels de 30 s (Deezer, sinon iTunes : voir lib/preview.js), partagé par la tracklist et la barre de lecture.
   Une seule balise <audio>, cachée et pilotée par notre interface : un seul son à la fois. Aucun fichier hébergé par Verso. */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { AL, S } from '../data/index.js';
import { forgetPreview, lookupPreview } from '../lib/preview.js';
import { bindVolume } from '../lib/volume.js';
import { useApp } from './AppContext.jsx';

const PlayerContext = createContext(null);
/**
 * s : son affiché ; d : durée (s) ; on : en lecture ;
 * st : 'idle' | 'load' (recherche de l'extrait) | 'ok' | 'none' (pas d'extrait officiel) | 'err' (réseau) ;
 * link : page du titre (à afficher avec l'extrait) chez `from` (« Deezer » ou « Apple Music ») ;
 * tap : le navigateur a refusé de lancer le son tout seul, il faut un nouvel appui.
 */
const IDLE = { s: null, d: 30, on: false, st: 'idle', link: null, from: '', tap: false };

/* Un son muet d'un dixième de seconde, lancé pendant le clic : Safari retient que la balise a été autorisée par un geste, et
   accepte ensuite l'extrait, qui n'arrive qu'après la recherche. S'il refuse quand même : `tap`. */
const silence = () => {
  const n = 800,
    v = new DataView(new ArrayBuffer(44 + n)),
    txt = (at, t) => [...t].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)));
  txt(0, 'RIFF');
  v.setUint32(4, 36 + n, true);
  txt(8, 'WAVEfmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true); // PCM, mono, 8 bits, 8 kHz
  v.setUint16(22, 1, true);
  v.setUint32(24, 8000, true);
  v.setUint32(28, 8000, true);
  v.setUint16(32, 1, true);
  v.setUint16(34, 8, true);
  txt(36, 'data');
  v.setUint32(40, n, true);
  new Uint8Array(v.buffer, 44).fill(128);
  return URL.createObjectURL(new Blob([v], { type: 'audio/wav' }));
};

/* La position de lecture change 4 fois par seconde : elle n'est PAS dans `p`, sinon toute la tracklist se redessinerait
   à chaque mise à jour. Elle vit dans ce petit magasin, que seuls les composants qui l'affichent écoutent (useTime). */
const noop = () => {};
const noSub = () => noop;

export function PlayerProvider({ children }) {
  const { st, dispatch } = useApp();
  const [p, setP] = useState(IDLE);
  const time = useRef(null);
  if (!time.current) {
    const t = { v: 0, subs: new Set() };
    t.sub = cb => {
      t.subs.add(cb);
      return () => t.subs.delete(cb);
    };
    t.set = v => {
      if (t.v === v) return;
      t.v = v;
      t.subs.forEach(f => f());
    };
    time.current = t;
  }
  const audio = useRef(null);
  if (!audio.current && typeof Audio !== 'undefined') {
    audio.current = new Audio();
    audio.current.preload = 'none';
  }
  const token = useRef(0); // invalide les recherches dépassées (on a cliqué sur un autre son entre-temps)
  const unlock = useRef(null); // adresse du son muet tant qu'il occupe la balise : ses événements ne comptent pas
  const pRef = useRef(p);
  pRef.current = p;
  // la vue courante décide si on enchaîne le morceau suivant (pas sur la fiche d'un son)
  const vRef = useRef(st.v);
  vRef.current = st.v;
  const lpRef = useRef(st.lp);
  lpRef.current = st.lp;

  /** Cherche l'extrait du son s puis le joue. */
  const start = useCallback(async s => {
    const a = audio.current;
    if (!a) return;
    a.pause();
    const my = ++token.current;
    if (unlock.current === null) {
      unlock.current = silence();
      a.src = unlock.current;
      a.play().catch(() => {}); // pendant le geste de l'utilisateur, avant toute attente
    }
    time.current.set(0);
    setP({ ...IDLE, s, st: 'load' });
    let res;
    try {
      res = await lookupPreview(s);
    } catch {
      if (my === token.current) setP(q => ({ ...q, st: 'err' }));
      return;
    }
    if (my !== token.current) return;
    if (!res) return setP(q => ({ ...q, st: 'none' }));
    a.src = res.url;
    if (unlock.current) {
      URL.revokeObjectURL(unlock.current);
      unlock.current = '';
    }
    setP(q => ({ ...q, st: 'ok', link: res.link, from: res.from }));
    try {
      await a.play();
    } catch (e) {
      // lecture refusée par le navigateur (Safari après une attente réseau) : on invite à rappuyer
      if (my === token.current && e.name === 'NotAllowedError') setP(q => ({ ...q, tap: true }));
    }
  }, []);

  const stop = useCallback(() => {
    token.current++;
    audio.current?.pause();
    time.current.set(0);
    setP(IDLE);
  }, []);

  /** Une vidéo va jouer : l'extrait se met en pause, et une recherche encore en cours est abandonnée (sinon il
      démarrerait par-dessus). */
  const hush = useCallback(() => {
    if (pRef.current.st === 'load') stop();
    else audio.current?.pause();
  }, [stop]);

  useEffect(() => (audio.current ? bindVolume(audio.current) : undefined), []);

  // événements de la balise audio → état affiché
  useEffect(() => {
    const a = audio.current;
    if (!a) return;
    const on = {
      timeupdate: () => time.current.set(a.currentTime),
      durationchange: () => setP(q => ({ ...q, d: Number.isFinite(a.duration) && a.duration > 0 ? a.duration : 30 })),
      play: () => {
        setP(q => ({ ...q, on: true, tap: false }));
        // un seul son à la fois : l'extrait ferme le lecteur YouTube / SoundCloud
        if (lpRef.current) dispatch({ type: 'lpx' });
      },
      pause: () => setP(q => ({ ...q, on: false })),
      error: () => {
        if (!a.getAttribute('src')) return;
        if (pRef.current.s) forgetPreview(pRef.current.s); // adresse expirée, peut-être : on la redemandera
        setP(q => ({ ...q, on: false, st: 'err' }));
      },
      ended: () => {
        const q = pRef.current;
        const tr = q.s ? AL[S[q.s].al].tr : [],
          i = tr.indexOf(q.s);
        // l'album s'enchaîne sur sa fiche seulement : ailleurs, la ligne du titre suivant n'est pas à l'écran
        if (vRef.current === 'al' && i >= 0 && i < tr.length - 1) start(tr[i + 1]);
        else {
          time.current.set(0);
          setP(x => ({ ...x, on: false }));
        }
      },
    };
    const list = Object.entries(on).map(([e, f]) => [e, () => unlock.current || f()]);
    list.forEach(([e, f]) => a.addEventListener(e, f));
    return () => {
      list.forEach(([e, f]) => a.removeEventListener(e, f));
      a.pause();
    };
  }, [dispatch, start]);

  // on arrête la lecture quand on quitte l'album ou le son en cours ; lancée depuis une liste de sons, quand on change de page
  const seen = useRef(st.v); // la page au passage précédent
  useEffect(() => {
    const before = seen.current;
    seen.current = st.v;
    if (!p.s) return;
    const leave = st.v === 'al' ? S[p.s].al !== st.al : st.v === 'tr' ? p.s !== st.tk : st.v !== before;
    if (leave) stop();
  }, [p.s, st.v, st.al, st.tk, stop]);

  /** Une ligne qui commandait l'extrait quitte l'écran sans qu'on change de page (filtre, vue, note) : on l'arrête. */
  const release = useCallback(
    (s, view) => {
      if (pRef.current.s === s && vRef.current === view) stop();
    },
    [stop]
  );

  /** relance l'extrait déjà trouvé ; une adresse périmée passe par l'événement `error` */
  const toggle = useCallback(
    s => {
      const q = pRef.current,
        a = audio.current;
      if (q.s !== s || q.st === 'err') return start(s);
      if (q.st !== 'ok' || !a) return; // recherche en cours, ou pas d'extrait
      if (a.paused) a.play().catch(() => {});
      else a.pause();
    },
    [start]
  );
  const play = useCallback(
    s => {
      const q = pRef.current;
      if (q.s === s && q.st === 'ok') audio.current?.play().catch(() => {});
      else if (q.s !== s || q.st === 'err') start(s);
    },
    [start]
  );
  const seek = useCallback(frac => {
    const a = audio.current;
    if (a && pRef.current.st === 'ok') a.currentTime = Math.max(0, Math.min(0.99, frac)) * (a.duration || 30);
  }, []);
  const nudge = useCallback(dt => {
    const a = audio.current;
    if (a && pRef.current.st === 'ok')
      a.currentTime = Math.max(0, Math.min((a.duration || 30) - 0.5, a.currentTime + dt));
  }, []);
  /** précédent (-1) / suivant (+1) : sur la fiche d'un son on change de fiche, sinon de morceau dans l'album */
  const step = useCallback(
    d => {
      const tr = AL[st.al].tr;
      if (st.v === 'tr') {
        const n = tr[(tr.indexOf(st.tk) + d + tr.length) % tr.length];
        dispatch({ type: 'setTrack', tk: n });
        start(n);
        return;
      }
      const i = Math.max(0, tr.indexOf(pRef.current.s || tr[0]));
      start(tr[(i + d + tr.length) % tr.length]);
    },
    [st.al, st.v, st.tk, dispatch, start]
  );
  /** morceau affiché dans la barre de lecture de l'album a */
  const currentFor = useCallback(
    a => (st.v === 'tr' ? st.tk : p.s && S[p.s].al === a ? p.s : AL[a].tr[0]),
    [st.v, st.tk, p.s]
  );

  const value = useMemo(
    () => ({ p, time: time.current, toggle, play, release, hush, seek, nudge, step, currentFor }),
    [p, toggle, play, release, hush, seek, nudge, step, currentFor]
  );
  return <PlayerContext.Provider value={value}>{children}</PlayerContext.Provider>;
}

export function usePlayer() {
  const ctx = useContext(PlayerContext);
  if (!ctx) throw new Error('usePlayer doit être utilisé dans <PlayerProvider>');
  return ctx;
}

/** Position de lecture (secondes) ; `active` = faux : ne s'abonne pas (lignes de tracklist qui ne sont pas en cours). */
export function useTime(active = true) {
  const { time } = usePlayer();
  return useSyncExternalStore(active ? time.sub : noSub, () => (active ? time.v : 0));
}
