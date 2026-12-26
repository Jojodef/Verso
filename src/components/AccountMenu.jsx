/* Bulle d'avatar de l'en-tête : ouvre le menu du compte juste dessous, ou la fenêtre de connexion sans compte. */
import { useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase.js';
import { useApp } from '../store/AppContext.jsx';
import { useNav } from '../store/useNav.js';
import { receivedOf } from '../store/social.js';
import { badge } from '../store/lists.js';
import { Avatar } from './ui/Media.jsx';

const LINKS = [
  ['Mon profil', { v: 'prof', tab: 'a' }],
  ['Mes amis', { v: 'am' }],
  ['Mes favoris', { v: 'prof', tab: 'f' }],
  ['Ma liste', { v: 'prof', tab: 'q' }],
  ['Mes listes', { v: 'prof', tab: 'm' }],
  ['Notifications', { v: 'notif' }],
];

export default function AccountMenu() {
  const { st, dispatch } = useApp();
  const nav = useNav();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const box = useRef(null);
  const bubble = useRef(null);
  const asks = receivedOf(st).length;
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
        aria-label={
          st.user
            ? 'Mon compte, @' + st.me + (asks ? `, ${asks} demande${asks > 1 ? 's' : ''} d’ami` : '')
            : 'Se connecter ou créer un compte'
        }
        aria-current={st.v === 'prof' ? 'page' : undefined}
        title={st.user ? '@' + st.me : 'Se connecter'}
      >
        <Avatar u={st.me} z="1.9rem" />
        {asks ? <i className="so-dot" /> : null}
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
          {LINKS.map(([label, to]) => (
            <button
              key={label}
              onClick={() => {
                setOpen(false);
                nav(to.v === 'am' ? { v: 'am', am: asks ? 'demandes' : 'fil' } : to);
              }}
            >
              {label}
              {asks && to.v === 'am' ? <span className="so-nb">{asks}</span> : null}
              {st.so.nb && to.v === 'notif' ? <span className="so-nb">{badge(st.so.nb)}</span> : null}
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
