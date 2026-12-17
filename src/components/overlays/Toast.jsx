import { useEffect, useState } from 'react';
import { useApp } from '../../store/AppContext.jsx';
import { useNav } from '../../store/useNav.js';

/** Message en bas de l'écran pendant 3,8 s, avec un lien facultatif vers le profil. */
export default function Toast() {
  const { st } = useApp();
  const nav = useNav();
  const t = st.toast;
  const id = t ? t.id : 0;
  const [shown, setShown] = useState(0); // id du toast actuellement affiché
  useEffect(() => {
    if (!id) return;
    setShown(id);
    const timer = setTimeout(() => setShown(0), 3800);
    return () => clearTimeout(timer);
  }, [id]);

  return (
    <div id="toast" className={shown && shown === id ? 'show' : ''} role="status" aria-live="polite">
      <span id="tm">{t ? t.m : ''}</span>
      <button id="tl" hidden={!t || !t.l} onClick={() => t && nav({ v: 'prof', tab: t.tab })}>
        {t ? t.l : ''}
      </button>
    </div>
  );
}
