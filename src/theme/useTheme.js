import { useCallback, useRef, useState } from 'react';

// Clés localStorage partagées avec le script inline de index.html (appliqué avant React).
const MODE_KEY = 'verso-mode';

const root = () => document.documentElement;
const save = (k, v) => {
  try {
    localStorage.setItem(k, v);
  } catch {
    /* stockage indisponible : le choix vaut pour la session */
  }
};

/** Thème clair/sombre, posé en data-attribut sur <html> (le fond papier est toujours le crème). */
export function useTheme() {
  const [mode, setModeState] = useState(() => (root().dataset.mode === 'dark' ? 'dark' : 'light'));
  const fadeTimer = useRef(0);

  const setMode = useCallback(m => {
    const r = root();
    // .tmx : transition douce des couleurs pendant 0,7 s (voir theme-dark.css)
    r.classList.add('tmx');
    clearTimeout(fadeTimer.current);
    fadeTimer.current = setTimeout(() => r.classList.remove('tmx'), 700);
    if (m === 'dark') r.dataset.mode = 'dark';
    else delete r.dataset.mode;
    save(MODE_KEY, m);
    setModeState(m);
  }, []);

  const toggleMode = useCallback(() => setMode(mode === 'dark' ? 'light' : 'dark'), [mode, setMode]);

  return { mode, setMode, toggleMode };
}
