/* Carte punchline 9:16 (image fixe de l'edit 2.5D) et sa version cliquable avec vote et explication. */
import { AL, S, P, O } from '../../data/index.js';
import { defaultLook } from '../../lib/edit-looks.js';
import { fk } from '../../lib/format.js';
import { useApp } from '../../store/AppContext.jsx';
import { getA, vts } from '../../store/selectors.js';
import ArtistLink from '../ArtistLink.jsx';
import Icon from '../ui/Icon.jsx';
import { EditStill, useEdit } from './EditCanvas.jsx';

/** La carte : dernier plan de l'edit, dans la direction conseillée pour la tournure de la phrase. */
export function Pcd({ k }) {
  const { board, meta } = useEdit(k);
  return (
    <span className="pcd">
      <EditStill board={board} meta={meta} look={defaultLook(board.da)} />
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
        aria-label={`Créer un visuel de « ${P[k]} »`}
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
