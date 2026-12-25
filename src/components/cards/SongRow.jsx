/* Un son en ligne, façon tracklist : la petite pochette nue, le titre et les artistes, puis favori, note et écoute de
   l'extrait à droite (rien sur l'image). Styles : `.slist` et `.srow` dans home-badges-drawer.css. */
import { useEffect, useRef } from 'react';
import { AL, S } from '../../data/index.js';
import { fmt } from '../../lib/format.js';
import { canPreview } from '../../lib/preview.js';
import { useApp } from '../../store/AppContext.jsx';
import { usePlayer } from '../../store/PlayerContext.jsx';
import { useNav } from '../../store/useNav.js';
import { ArtistLinks } from '../ArtistLink.jsx';
import { CertTag } from '../DetailParts.jsx';
import Icon from '../ui/Icon.jsx';
import { Cover } from '../ui/Media.jsx';
import { Heart } from './Tiles.jsx';

/** Où en est l'extrait de cette ligne ; la page du titre (Deezer ou Apple Music) est citée pendant l'écoute. */
function Listening({ p }) {
  return (
    <p className="srow-st" role="status">
      {p.tap ? (
        'Extrait prêt : appuie encore une fois sur lecture'
      ) : p.st === 'load' ? (
        'Recherche de l’extrait…'
      ) : p.st === 'none' ? (
        'Extrait indisponible'
      ) : p.st === 'err' ? (
        'Extrait injoignable · réessaie'
      ) : (
        <>
          Extrait officiel 30 s
          {p.link ? (
            <>
              {' · '}
              <a className="lnk" href={p.link} target="_blank" rel="noopener noreferrer">
                {p.from}
              </a>
            </>
          ) : null}
        </>
      )}
    </p>
  );
}

export default function SongRow({ id, leaving = false }) {
  const { st, dispatch } = useApp();
  const nav = useNav();
  const { p, toggle, release } = usePlayer();
  const s = S[id],
    k = 's:' + id,
    r = st.r[k] || 0,
    cur = p.s === id,
    on = cur && p.on;
  const view = useRef(st.v);
  useEffect(() => () => release(id, view.current), [id, release]);
  const open = () => nav({ v: 'tr', s: id });
  return (
    <li className={'srow' + (cur ? ' cur' : '') + (leaving ? ' part' : '')}>
      {/* le titre mène au même endroit : la pochette n'a pas besoin d'un second arrêt au clavier */}
      <button className="srow-cv" onClick={open} tabIndex={-1} aria-hidden="true">
        <Cover a={s.al} alt={false} />
      </button>
      <div className="srow-tx">
        <button className="srow-t" onClick={open} title={`${s.t} · ${AL[s.al].t}`}>
          {s.t.replaceAll('&', '&\u200B')}
        </button>
        <p className="srow-s">
          <span className="kmark son">Son</span>
          <span className="srow-ar">
            <ArtistLinks id={id} />
          </span>
          <span>
            <CertTag c={s.certification} />
          </span>
        </p>
        {cur ? <Listening p={p} /> : null}
      </div>
      <div className="srow-acts">
        <Heart k={k} />
        <button
          className={r ? 'srow-n on' : 'srow-n'}
          onClick={() => dispatch({ type: 'rvo', s: id })}
          aria-haspopup="dialog"
          aria-label={r ? `${s.t} : ta note est ${fmt(r)} sur 5` : `Noter ${s.t}`}
        >
          <svg viewBox="0 0 100 100" aria-hidden="true">
            <use href="#vn" />
          </svg>
          <span>{r ? fmt(r) : 'Noter'}</span>
        </button>
        {canPreview(id) ? (
          <button
            className="srow-au"
            onClick={() => toggle(id)}
            aria-label={on ? `${s.t} : mettre en pause` : `${s.t} : écouter l’extrait officiel de 30 secondes`}
            aria-busy={cur && p.st === 'load'}
          >
            <Icon n={on ? 'q' : 'ca'} fill={on} size={17} />
          </button>
        ) : null}
      </div>
    </li>
  );
}

/** Place d'une ligne tant que les notes du compte ne sont pas lues : même gabarit, sans contenu. */
export function SongSkeleton() {
  return (
    <li className="srow sq" aria-hidden="true">
      <span className="srow-cv sq-b" />
      <div className="srow-tx">
        <span className="sq-b sq-t" />
        <span className="sq-b sq-m" />
      </div>
      <span className="srow-acts" />
    </li>
  );
}
