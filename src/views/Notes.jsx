/* « Voir tout » des notes et des avis (/profil/notes, /profil/avis), ouvert depuis le profil : toute la page est à la
   liste, avec un retour et, loin dans la liste, un bouton « Retour en haut ». */
import { useEffect, useState } from 'react';
import NotesList from '../components/NotesList.jsx';
import Icon from '../components/ui/Icon.jsx';
import { useApp } from '../store/AppContext.jsx';
import { useNav } from '../store/useNav.js';

/** Paraît dès qu'on a fait défiler à peu près un écran. */
function Haut() {
  const [vu, setVu] = useState(false);
  useEffect(() => {
    const voir = () => setVu(window.scrollY > 600);
    voir();
    window.addEventListener('scroll', voir, { passive: true });
    return () => window.removeEventListener('scroll', voir);
  }, []);
  const remonter = () =>
    window.scrollTo({
      top: 0,
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
    });
  return vu ? (
    <button type="button" className="nt-haut" onClick={remonter} aria-label="Retour en haut">
      <Icon n="u" size={20} />
    </button>
  ) : null;
}

export default function Notes() {
  const { st } = useApp();
  const nav = useNav();
  const vue = st.vn,
    titre = vue === 'v' ? 'Mes avis' : 'Mes notes';
  return (
    <section className="nt-page" aria-label={titre}>
      <button type="button" className="voir" onClick={() => nav({ v: 'prof', tab: vue })}>
        <Icon n="l" size={14} />
        Mon profil
      </button>
      <div className="nt-top">
        <h1 className="sec-t">{titre}</h1>
        <div className="pf-sub" role="group" aria-label="Notes ou avis">
          {[
            ['r', 'Notes'],
            ['v', 'Avis'],
          ].map(([k, t]) => (
            <button
              key={k}
              type="button"
              aria-pressed={vue === k}
              onClick={() => vue !== k && nav({ v: 'notes', vn: k })}
            >
              {t}
            </button>
          ))}
        </div>
      </div>
      <NotesList vue={vue} />
      <Haut />
    </section>
  );
}
