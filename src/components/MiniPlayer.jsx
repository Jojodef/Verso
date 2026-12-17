/* Barre de lecture de l'extrait de 30 s (fiche album et fiche son). Simulée : aucun son. */
import { S } from '../data/index.js';
import { mmss } from '../lib/format.js';
import { usePlayer } from '../store/PlayerContext.jsx';
import Icon from './ui/Icon.jsx';
import { Wf } from './ui/Media.jsx';

export default function MiniPlayer({ a }) {
  const { p, toggle, step, seek, nudge, currentFor } = usePlayer();
  const cur = currentFor(a),
    pct = p.s ? (p.t / 30) * 100 : 0;
  return (
    <section id="mp" className={'mp pn' + (p.on ? ' run' : '')} style={{ '--p': pct + '%' }}>
      <button
        id="mpb"
        className="mpb"
        onClick={() => toggle(cur)}
        aria-label={p.on ? 'Mettre en pause' : 'Écouter l’extrait de 30 secondes'}
      >
        <Icon n={p.on ? 'q' : 'p'} fill size={22} />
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
          onClick={e => {
            const b = e.currentTarget.getBoundingClientRect();
            seek((e.clientX - b.left) / b.width, cur);
          }}
          onKeyDown={e => {
            if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
              e.preventDefault();
              nudge(e.key === 'ArrowRight' ? 3 : -3, cur);
            }
          }}
        >
          <span className="pgb">
            <i />
          </span>
          <Wf id={cur} n={144} cls="wfp" />
        </span>
        <div className="mpt">
          <span id="mpa">{mmss(p.s ? p.t : 0)}</span>
          <span className="mpl">Extrait de 30 s · simulé, sans son</span>
          <span className="mpe">0:30</span>
        </div>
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
      </div>
    </section>
  );
}
