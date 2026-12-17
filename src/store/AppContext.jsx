import { createContext, useContext, useMemo, useReducer } from 'react';
import { initialState, reducer } from './reducer.js';

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [st, dispatch] = useReducer(reducer, undefined, initialState);
  const value = useMemo(() => ({ st, dispatch }), [st]);
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

/** { st, dispatch } : l'état de l'app et l'envoi d'actions (voir reducer.js). */
export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp doit être utilisé dans <AppProvider>');
  return ctx;
}
