import { createContext, useContext, useEffect, useMemo, useReducer, useRef } from 'react';
import { saveProposals } from './proposals.js';
import { initialState, reducer } from './reducer.js';

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [st, dispatch] = useReducer(reducer, undefined, initialState);
  const value = useMemo(() => ({ st, dispatch }), [st]);

  // les propositions de l'utilisateur sont écrites dans le localStorage dès qu'elles changent
  const loaded = useRef(st.prop);
  useEffect(() => {
    if (st.prop === loaded.current) return;
    loaded.current = st.prop;
    if (!saveProposals(st.prop))
      dispatch({
        type: 'toast',
        m: 'Enregistrement impossible : le stockage du navigateur est plein ou bloqué. Tes propositions restent visibles jusqu’à la fermeture de la page.',
      });
  }, [st.prop]);

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

/** { st, dispatch } : l'état de l'app et l'envoi d'actions (voir reducer.js). */
export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp doit être utilisé dans <AppProvider>');
  return ctx;
}
