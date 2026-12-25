/* Panneau d'écoute : un seul lecteur intégré (clip YouTube ou exclu SoundCloud), sur le côté (en bas sur mobile).
   Ce n'est pas une fenêtre modale : la page reste utilisable, et le panneau reste ouvert quand on navigue.
   Les adresses sont revérifiées par lib/media.js avant d'être mises dans une iframe. */
import { useEffect, useRef } from 'react';
import { AL, S, artistLine } from '../../data/index.js';
import { mediaOf, soundcloudEmbed, youtubeEmbed } from '../../lib/media.js';
import { useApp } from '../../store/AppContext.jsx';
import { usePlayer } from '../../store/PlayerContext.jsx';
import { useNav } from '../../store/useNav.js';
import { ArtistLinks } from '../ArtistLink.jsx';
import Icon from '../ui/Icon.jsx';
import { Cover } from '../ui/Media.jsx';

const SRC = {
  yt: { chip: 'Clip YouTube', site: 'YouTube' },
  sc: { chip: 'Exclu SoundCloud', site: 'SoundCloud' },
};

export default function ListenPanel() {
  const { st, dispatch } = useApp();
  const nav = useNav();
  const { hush } = usePlayer();
  const box = useRef(null);
  const lp = st.lp;
  const s = lp && S[lp.s];
  const m = mediaOf(s);

  // un seul son à la fois : à l'ouverture, on met en pause l'extrait officiel de 30 s (ou on abandonne sa recherche)
  useEffect(() => {
    if (lp) hush();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lp?.s, lp?.src]);
  // le focus passe au panneau à l'ouverture (clavier et lecteurs d'écran)
  useEffect(() => {
    if (lp) box.current?.focus({ preventScroll: true });
  }, [lp?.s]);

  if (!lp || !s || !(m.yt || m.sc)) return null;
  const al = AL[s.al];
  const url = lp.src === 'yt' ? m.ytUrl : m.sc;
  return (
    <aside
      id="lpn"
      ref={box}
      tabIndex={-1}
      className="lpn"
      role="complementary"
      aria-label={`Lecteur : ${s.t}, ${artistLine(lp.s)}`}
    >
      <div className="lpn-h">
        <div className="cv-s">
          <Cover a={s.al} alt={false} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="mut meta text-xs">Écoute</p>
          <p className="truncate font-semibold">{s.t}</p>
          <p className="mut truncate text-sm">
            <ArtistLinks id={lp.s} />
          </p>
        </div>
        <button className="lpn-x" onClick={() => dispatch({ type: 'lpx' })} aria-label="Fermer le lecteur">
          <Icon n="x" size={16} />
        </button>
      </div>

      {m.yt && m.sc ? (
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Source">
          {['yt', 'sc'].map(k => (
            <button
              key={k}
              className={'chip' + (lp.src === k ? ' on' : '')}
              aria-pressed={lp.src === k}
              onClick={() => dispatch({ type: 'lpo', s: lp.s, src: k })}
            >
              {SRC[k].chip}
            </button>
          ))}
        </div>
      ) : null}

      <div className="mt-3">
        {lp.src === 'yt' ? (
          <iframe
            key={'yt' + m.yt}
            className="lpn-yt"
            src={youtubeEmbed(m.yt)}
            title={`Clip de ${s.t}, ${artistLine(lp.s)} (YouTube)`}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
          />
        ) : (
          <iframe
            key={'sc' + m.sc}
            className="lpn-sc"
            src={soundcloudEmbed(m.sc)}
            title={`${s.t}, ${artistLine(lp.s)} (SoundCloud)`}
            allow="autoplay"
          />
        )}
      </div>

      <p className="mut mt-3 text-xs">
        Lecteur fourni par {SRC[lp.src].site}, qui peut déposer des cookies.{' '}
        <a className="lnk" href={url} target="_blank" rel="noopener noreferrer">
          Ouvrir sur {SRC[lp.src].site}
        </a>
      </p>
      {!(st.v === 'tr' && st.tk === lp.s) ? (
        <button className="lnk mt-2 self-start text-sm" onClick={() => nav({ v: 'tr', s: lp.s })}>
          Voir la fiche du son
        </button>
      ) : null}
    </aside>
  );
}
