/* Amis : relire mes relations (`st.so`) et lancer une action (demande, réponse, « feu », commentaire…) en attendant la
   réponse de la base. Une action refusée affiche le message ; rien n'est montré comme fait avant de l'être. */
import { useCallback, useRef, useState } from 'react';
import { fetchRelations, isOld } from '../lib/social.js';
import { useApp } from './AppContext.jsx';

export function useSocial() {
  const { st, dispatch } = useApp();
  const uid = st.user?.id;
  const [busy, setBusy] = useState(false),
    running = useRef(false);

  const refresh = useCallback(async () => {
    if (!uid) return;
    try {
      dispatch({ type: 'so', uid, patch: { ...(await fetchRelations(uid)), err: null } });
    } catch (e) {
      dispatch({ type: 'so', uid, patch: { err: isOld(e) ? 'maj' : e.message } });
    }
  }, [uid, dispatch]);

  /** `job(uid)` : une écriture. `done` : message affiché. `again` : relire mes relations ensuite. Rend vrai si c'est fait. */
  const act = useCallback(
    async (job, { done, again } = {}) => {
      if (!uid) {
        dispatch({ type: 'auo' });
        return false;
      }
      if (running.current) return false; // un double appui n'envoie qu'une fois
      running.current = true;
      setBusy(true);
      let ok = false;
      try {
        await job(uid);
        ok = true;
        if (done) dispatch({ type: 'toast', m: done });
      } catch (e) {
        dispatch({ type: 'toast', m: e.message });
      }
      if (again) await refresh();
      running.current = false;
      setBusy(false);
      return ok;
    },
    [uid, dispatch, refresh]
  );
  return { uid, act, refresh, busy };
}
