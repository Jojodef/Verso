/* Carte punchline 9:16 (ambiances en CSS pur) et sa version cliquable avec vote et explication. */
import { AL, S, P, O } from '../../data/index.js';
import { fk } from '../../lib/format.js';
import { useApp } from '../../store/AppContext.jsx';
import { getA, vts } from '../../store/selectors.js';
import ArtistLink from '../ArtistLink.jsx';
import Icon from '../ui/Icon.jsx';

export const AMBS = [
  ['rain', 'Nuit pluvieuse'],
  ['gold', 'Luxe / Or'],
  ['vhs', 'Rétro VHS'],
  ['dark', 'Sombre & Tension'],
  ['neon', 'Néon Tokyo'],
];

function Amb({ a }) {
  return (
    <span className={`amb ${a}`} aria-hidden="true">
      <i className="a" />
      <i className="b" />
      <i className="c" />
      {a === 'vhs' ? (
        <i className="d">
          <b>PLAY ▶</b>
          <span>SP 0:00:17</span>
        </i>
      ) : (
        <i className="d" />
      )}
    </span>
  );
}

/** taille du texte (en cqw) selon la longueur de la punchline */
const fsz = t => (t.length <= 55 ? 15 : t.length <= 75 ? 13 : t.length <= 95 ? 11.5 : t.length <= 115 ? 10.2 : 9);
/** les derniers mots sont mis en valeur (<mark>) */
function Keywords({ t }) {
  const w = t.split(' ');
  if (w.length < 5) return t;
  const n = Math.min(3, Math.floor(w.length / 3));
  return (
    <>
      {w.slice(0, -n).join(' ')} <mark>{w.slice(-n).join(' ')}</mark>
    </>
  );
}

/** La carte elle-même. am = ambiance forcée (sinon celle de l'annotation). */
export function Pcd({ k, am }) {
  const { st } = useApp();
  const s = S[O[k]],
    al = AL[s.al],
    a = am || getA(st, k).am || 'rain',
    t = P[k];
  return (
    <span className={`pcd ${a}`}>
      <Amb a={a} />
      <span className="pq">
        <span style={{ '--fs': fsz(t) + 'cqw' }}>
          <Keywords t={t} />
        </span>
      </span>
      <span className="pf">
        <span>
          <b>{al.ar}</b>
          <small>{s.t}</small>
        </span>
        <em>
          VERSO<i>/</i>
        </em>
      </span>
    </span>
  );
}

/** Bouton « Bien vu » avec le nombre de votes. */
export function Upvote({ k }) {
  const { st, dispatch } = useApp();
  const on = (st.vt[k] || 0) > 0;
  return (
    <button className="upv" onClick={() => dispatch({ type: 'up', k })} aria-pressed={on} aria-label="Bien vu">
      <Icon n="u" />
      <b>{fk(vts(st, k))}</b>
    </button>
  );
}

/** Carte + actions (vote, explication) + titre. n = rang à afficher, facultatif. */
export function Pcw({ k, n }) {
  const { st, dispatch } = useApp();
  const A = getA(st, k),
    s = S[O[k]],
    al = AL[s.al];
  return (
    <article className="pcw">
      {A.vid ? (
        <span className="tg">
          <Icon n="p" fill size={10} />
          Vidéo
        </span>
      ) : null}
      {n ? <span className="rkn">{n}</span> : null}
      <button
        className="pch"
        onClick={() => dispatch({ type: 'sty', k })}
        aria-label={`Créer la Story avec « ${P[k]} »`}
      >
        <Pcd k={k} />
      </button>
      <div className="pca">
        <Upvote k={k} />
        <button className="sb" onClick={() => dispatch({ type: 'openDr', k })}>
          <Icon n="e" size={15} />
          Explication
        </button>
      </div>
      <p className="pcm">
        {s.t} · <ArtistLink name={al.ar} />
      </p>
    </article>
  );
}
