/* Badges « Clip » / « Exclu SoundCloud » d'un son, et bouton « Écouter / Clip » qui ouvre le panneau d'écoute. */
import { S } from '../data/index.js';
import { mediaOf } from '../lib/media.js';
import { useApp } from '../store/AppContext.jsx';
import Icon from './ui/Icon.jsx';

/** Badges discrets ; rien si le son n'a ni clip ni exclu valides. */
export function MediaBadges({ id, className = '' }) {
  const m = mediaOf(S[id]);
  if (!m.yt && !m.sc) return null;
  return (
    <span className={'mbd ' + className}>
      {m.yt ? <span className="bdg">Clip</span> : null}
      {m.sc ? <span className="bdg">Exclu SoundCloud</span> : null}
    </span>
  );
}

/** Bouton qui ouvre le lecteur latéral sur le son ; rien si le son n'a ni clip ni exclu valides. */
export function ListenButton({ id }) {
  const { st, dispatch } = useApp();
  const m = mediaOf(S[id]);
  if (!m.yt && !m.sc) return null;
  const open = st.lp?.s === id;
  return (
    <button
      className="btn s"
      onClick={() => dispatch({ type: open ? 'lpx' : 'lpo', s: id, src: m.yt ? 'yt' : 'sc' })}
      aria-expanded={open}
      aria-controls="lpn"
    >
      <Icon n="p" fill size={14} />
      {open ? 'Fermer le lecteur' : m.yt ? 'Écouter / Clip' : 'Écouter l’exclu'}
    </button>
  );
}
