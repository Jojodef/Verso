/* Bulle d'avatar de l'en-tête : ouvre le menu du compte juste dessous, ou la fenêtre de connexion sans compte. */
import { useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase.js';
import { useApp } from '../store/AppContext.jsx';
import { useNav } from '../store/useNav.js';
import { Avatar } from './ui/Media.jsx';

/* onglets de la page profil */
const LINKS = [
  ['Mon profil', 'a'],
  ['Mes favoris', 'f'],
  ['Ma liste', 'q'],
];

export default function AccountMenu() {
  const { st, dispatch } = useApp();
  const nav = useNav();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const box = useRef(null);
  const bubble = useRef(null);
  const show = open && !!st.user;

  // clic à l'extérieur, focus clavier sorti du menu, ou Échap (sans fermer aussi ce qu'il y a derrière)
  useEffect(() => {
    if (!show) return;
    const out = e => {
      if (!box.current?.contains(e.target)) setOpen(false);
    };
    const onKey = e => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      setOpen(false);
      bubble.current?.focus();
    };
    document.addEventListener('pointerdown', out);
    document.addEventListener('focusin', out);
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('pointerdown', out);
      document.removeEventListener('focusin', out);
      document.removeEventListener('keydown', onKey, true);
    };
  }, [show]);

  const signOut = async () => {
    setBusy(true);
    try {
      const { error } = await supabase.auth.signOut();
      dispatch({ type: 'toast', m: error ? 'Déconnexion impossible pour le moment. Réessaie.' : 'Tu es déconnecté·e' });
    } finally {
      setBusy(false);
      setOpen(false);
    }
  };

  return (
    <div ref={box} className="relative order-2 flex sm:order-3 lg:order-4">
      <button
        ref={bubble}
        className={'pfb' + (st.v === 'prof' ? ' on' : '')}
        onClick={() => (st.user ? setOpen(o => !o) : dispatch({ type: 'auo' }))}
        aria-haspopup={st.user ? undefined : 'dialog'}
        aria-expanded={st.user ? show : undefined}
        aria-controls={show ? 'acm' : undefined}
        aria-label={st.user ? 'Mon compte, @' + st.me : 'Se connecter ou créer un compte'}
        aria-current={st.v === 'prof' ? 'page' : undefined}
        title={st.user ? '@' + st.me : 'Se connecter'}
      >
        <Avatar u={st.me} z="1.9rem" />
      </button>
      {show ? (
        <div id="acm" className="acm pn">
          <div className="acm-id">
            <Avatar u={st.me} z="2.2rem" />
            <div className="min-w-0">
              <p>@{st.me}</p>
              <p className="mut">{st.user.email}</p>
            </div>
          </div>
          <hr />
          {LINKS.map(([label, tab]) => (
            <button
              key={tab}
              onClick={() => {
                setOpen(false);
                nav({ v: 'prof', tab });
              }}
            >
              {label}
            </button>
          ))}
          {/* pas encore de réglages : la place est prête */}
          <button disabled>
            Paramètres <span className="text-xs">Bientôt</span>
          </button>
          <hr />
          <button onClick={signOut} disabled={busy}>
            Se déconnecter
          </button>
        </div>
      ) : null}
    </div>
  );
}
