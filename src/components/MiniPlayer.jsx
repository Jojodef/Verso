/* Barre de lecture de l'extrait officiel de 30 s (fiche album et fiche son), et accès au clip / à l'exclu du son. */
import { S } from '../data/index.js';
import { mmss } from '../lib/format.js';
import { mediaOf } from '../lib/media.js';
import { canPreview } from '../lib/preview.js';
import { useApp } from '../store/AppContext.jsx';
import { usePlayer, useTime } from '../store/PlayerContext.jsx';
import Volume from './Volume.jsx';
import Icon from './ui/Icon.jsx';
import { Wf } from './ui/Media.jsx';

export default function MiniPlayer({ a }) {
  const { st, dispatch } = useApp();
  const { p, toggle, step, seek, nudge, currentFor } = usePlayer();
  const now = useTime(); // seule cette barre se redessine quand la position change
  const cur = currentFor(a),
    mine = p.s === cur,
    d = mine && p.d ? p.d : 30,
    t = mine ? now : 0,
    pct = mine ? Math.min(100, (t / d) * 100) : 0,
    m = mediaOf(S[cur]);
  // statut affiché sous la barre
  const status = !mine
    ? canPreview(cur)
      ? 'Extrait officiel 30 s'
      : 'Extrait indisponible'
    : p.st === 'load'
      ? 'Recherche de l’extrait…'
      : p.st === 'none'
        ? 'Extrait indisponible'
        : p.st === 'err'
          ? 'Extrait injoignable · réessaie'
          : p.tap
            ? 'Extrait prêt : appuie encore une fois sur lecture'
            : p.on
              ? 'Extrait officiel 30 s · en lecture'
              : 'Extrait officiel 30 s';
  return (
    <section
      id="mp"
      className={
        'mp pn' +
        (mine && p.on ? ' run' : '') +
        (mine && (p.st === 'none' || p.st === 'err') ? ' na' : '') +
        (mine && p.tap ? ' tapme' : '')
      }
      style={{ '--p': pct + '%' }}
    >
      <button
        id="mpb"
        className="mpb"
        onClick={() => toggle(cur)}
        aria-label={mine && p.on ? 'Mettre en pause' : 'Écouter l’extrait officiel de 30 secondes'}
        aria-busy={mine && p.st === 'load'}
      >
        <Icon n={mine && p.on ? 'q' : 'p'} fill size={22} />
      </button>
      <div className="mpi">
        <div className="flex items-center gap-2">
          <b id="mpt">{S[cur].t}</b>
          <span className="eq" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
        </div>
        <span
          className="pgs"
          role="slider"
          tabIndex={0}
          aria-label="Position dans l’extrait"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(pct)}
          aria-valuetext={mmss(t) + ' sur ' + mmss(d)}
          onClick={e => {
            const b = e.currentTarget.getBoundingClientRect();
            seek((e.clientX - b.left) / b.width);
          }}
          onKeyDown={e => {
            if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
              e.preventDefault();
              nudge(e.key === 'ArrowRight' ? 3 : -3);
            }
          }}
        >
          <span className="pgb">
            <i />
          </span>
          <Wf id={cur} n={144} cls="wfp" />
        </span>
        <div className="mpt">
          <span id="mpa">
            {mmss(t)} / {mmss(d)}
          </span>
          <span className="mpl" role="status">
            {status}
            {mine && p.st === 'ok' && p.link ? (
              <>
                {' · '}
                <a className="lnk" href={p.link} target="_blank" rel="noopener noreferrer">
                  {p.from}
                </a>
              </>
            ) : null}
          </span>
        </div>
        {m.yt || m.sc ? (
          <div className="mps" role="group" aria-label="Autres lecteurs officiels">
            {m.yt ? (
              <button
                className={'chip' + (st.lp?.s === cur && st.lp.src === 'yt' ? ' on' : '')}
                aria-pressed={st.lp?.s === cur && st.lp.src === 'yt'}
                aria-controls="lpn"
                onClick={() => dispatch({ type: 'lpo', s: cur, src: 'yt' })}
              >
                Clip YouTube
              </button>
            ) : null}
            {m.sc ? (
              <button
                className={'chip' + (st.lp?.s === cur && st.lp.src === 'sc' ? ' on' : '')}
                aria-pressed={st.lp?.s === cur && st.lp.src === 'sc'}
                aria-controls="lpn"
                onClick={() => dispatch({ type: 'lpo', s: cur, src: 'sc' })}
              >
                Exclu SoundCloud
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
      <div className="mpn">
        <button className="vb" onClick={() => step(-1)} aria-label="Morceau précédent">
          <span style={{ display: 'inline-block', transform: 'scaleX(-1)' }}>
            <Icon n="sk" fill size={16} />
          </span>
        </button>
        <button className="vb" onClick={() => step(1)} aria-label="Morceau suivant">
          <Icon n="sk" fill size={16} />
        </button>
        <Volume />
      </div>
    </section>
  );
}
