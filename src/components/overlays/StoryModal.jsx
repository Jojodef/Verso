/* Fenêtre « Créer la Story » : choix de l'ambiance, aperçu 9:16, téléchargement simulé. */
import { useEffect, useRef, useState } from 'react';
import { P, O, S, AL } from '../../data/index.js';
import { useApp } from '../../store/AppContext.jsx';
import { getA } from '../../store/selectors.js';
import { AMBS, Pcd } from '../cards/StoryCard.jsx';
import Icon from '../ui/Icon.jsx';
import { useModalFocus } from './useModalFocus.js';

function StoryBody({ k }) {
  const { st, dispatch } = useApp();
  const [am, setAm] = useState(getA(st, k).am || 'rain');
  const [phase, setPhase] = useState('idle'); // idle → render → done → idle
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);

  const download = () => {
    if (phase !== 'idle') return;
    setPhase('render');
    timer.current = setTimeout(() => {
      setPhase('done');
      dispatch({ type: 'styLog' });
      timer.current = setTimeout(() => setPhase('idle'), 1800);
    }, 1300);
  };
  const copy = async () => {
    const s = S[O[k]],
      t = `« ${P[k]} »\n${AL[s.al].ar}, « ${s.t} »\nVerso/`;
    let ok = false;
    try {
      await navigator.clipboard.writeText(t);
      ok = true;
    } catch {
      /* le navigateur refuse l'accès au presse-papiers */
    }
    dispatch({ type: 'toast', m: ok ? 'Texte copié' : 'Le navigateur bloque la copie ici' });
  };

  return (
    <div className="sbx pn">
      <button className="vb x" data-close onClick={() => dispatch({ type: 'stx' })} aria-label="Fermer">
        <Icon n="x" />
      </button>
      <h2 className="dp pr-10 text-2xl">Créer la Story</h2>
      <p className="mut text-sm">Choisis une ambiance : le fond bouge en boucle et la carte est prête à poster.</p>
      <div className="sprev" id="sprev">
        <Pcd k={k} am={am} />
      </div>
      <div className="amc" role="group" aria-label="Ambiance du fond">
        {AMBS.map(([a, t]) => (
          <button key={a} onClick={() => setAm(a)} aria-pressed={a === am}>
            <span className={'sp ' + a} />
            {t}
          </button>
        ))}
      </div>
      <button className={'btn sdl' + (phase === 'idle' ? '' : ' go')} onClick={download}>
        <span className="fl" />
        <span className="lb">
          {phase === 'render' ? (
            'Rendu de la carte…'
          ) : phase === 'done' ? (
            <>
              <Icon n="ck" />
              Carte prête
            </>
          ) : (
            <>
              <Icon n="dl" />
              Télécharger / Partager
            </>
          )}
        </span>
      </button>
      <div className="mt-3 flex flex-wrap justify-center gap-2">
        <button className="sb" onClick={copy}>
          <Icon n="lk" size={15} />
          Copier le texte
        </button>
        <button className="sb" onClick={() => dispatch({ type: 'openDr', k })}>
          <Icon n="e" size={15} />
          Lire l’explication
        </button>
      </div>
      <p className="mut mt-3 text-center text-xs">
        Aperçu de la maquette : le téléchargement est simulé. Aucun visage d’artiste, uniquement des fonds d’ambiance.
      </p>
    </div>
  );
}

export default function StoryModal() {
  const { st, dispatch } = useApp();
  const ref = useModalFocus(!!st.sy);
  return (
    <div
      id="sty"
      ref={ref}
      className="mdl"
      role="dialog"
      aria-modal="true"
      aria-label="Créer la Story"
      hidden={!st.sy}
      onClick={e => e.target === e.currentTarget && dispatch({ type: 'stx' })}
    >
      {st.sy ? <StoryBody key={st.sy.k} k={st.sy.k} /> : null}
    </div>
  );
}
