/* Lecteur d'extraits de 30 s simulé (aucun son) : partagé par la tracklist et la barre de lecture. */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AL, S } from '../data/index.js';
import { useApp } from './AppContext.jsx';

const PlayerContext = createContext(null);
const IDLE = { s: null, t: 0, on: false };
const clamp = t => Math.max(0, Math.min(29.5, t));

export function PlayerProvider({ children }) {
  const { st, dispatch } = useApp();
  const [p, setP] = useState(IDLE);

  // la vue courante décide si on enchaîne le morceau suivant (pas sur la fiche d'un son)
  const vRef = useRef(st.v);
  useEffect(() => {
    vRef.current = st.v;
  }, [st.v]);

  // 1 tick = 0,25 s ; à 30 s : morceau suivant de l'album, ou arrêt
  useEffect(() => {
    if (!p.on) return;
    const id = setInterval(() => {
      setP(q => {
        if (!q.on || !q.s) return q;
        const t = q.t + 0.25;
        if (t < 30) return { ...q, t };
        const tr = AL[S[q.s].al].tr,
          i = tr.indexOf(q.s);
        if (vRef.current !== 'tr' && i < tr.length - 1) return { s: tr[i + 1], t: 0, on: true };
        return { ...q, on: false, t: 0 };
      });
    }, 250);
    return () => clearInterval(id);
  }, [p.on]);

  // on arrête la lecture quand on quitte l'album ou le son en cours
  useEffect(() => {
    if (!p.s) return;
    const stop = st.v === 'al' ? S[p.s].al !== st.al : st.v === 'tr' ? p.s !== st.tk : true;
    if (stop) setP(IDLE);
  }, [p.s, st.v, st.al, st.tk]);

  const toggle = useCallback(s => setP(q => (q.s === s ? { ...q, on: !q.on } : { s, t: 0, on: true })), []);
  const play = useCallback(s => setP(q => (q.s === s ? { ...q, on: true } : { s, t: 0, on: true })), []);
  const seek = useCallback((frac, fallback) => setP(q => ({ ...q, s: q.s || fallback, t: clamp(frac * 30) })), []);
  const nudge = useCallback((dt, fallback) => setP(q => ({ ...q, s: q.s || fallback, t: clamp(q.t + dt) })), []);
  /** précédent (-1) / suivant (+1) : sur la fiche d'un son on change de fiche, sinon de morceau dans l'album */
  const step = useCallback(
    d => {
      const tr = AL[st.al].tr;
      if (st.v === 'tr') {
        const n = tr[(tr.indexOf(st.tk) + d + tr.length) % tr.length];
        dispatch({ type: 'setTrack', tk: n });
        setP({ s: n, t: 0, on: true });
        return;
      }
      const i = Math.max(0, tr.indexOf(p.s || tr[0]));
      setP({ s: tr[(i + d + tr.length) % tr.length], t: 0, on: true });
    },
    [st.al, st.v, st.tk, p.s, dispatch]
  );
  /** morceau affiché dans la barre de lecture de l'album a */
  const currentFor = useCallback(
    a => (st.v === 'tr' ? st.tk : p.s && S[p.s].al === a ? p.s : AL[a].tr[0]),
    [st.v, st.tk, p.s]
  );

  const value = useMemo(
    () => ({ p, toggle, play, seek, nudge, step, currentFor }),
    [p, toggle, play, seek, nudge, step, currentFor]
  );
  return <PlayerContext.Provider value={value}>{children}</PlayerContext.Provider>;
}

export function usePlayer() {
  const ctx = useContext(PlayerContext);
  if (!ctx) throw new Error('usePlayer doit être utilisé dans <PlayerProvider>');
  return ctx;
}
