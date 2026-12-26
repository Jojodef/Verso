/* « Partager » une punchline ou un avis : ouvre la fenêtre de partage sur la carte (overlays/ShareCard.jsx). */
import { useApp } from '../../store/AppContext.jsx';
import { avisDe, punchlineDe } from '../../store/partage.js';
import Icon from './Icon.jsx';

/** `punchline` : sa clé ; `avis` : { k, u, v, text }. `label` : texte à côté de l'icône (sinon icône seule). */
export default function ShareButton({ punchline, avis, className = 'so-act', label, size = 16 }) {
  const { st, dispatch } = useApp();
  const open = () => {
    const data = punchline ? punchlineDe(st, punchline) : avisDe(avis);
    if (data) dispatch({ type: 'cco', carte: punchline ? 'punchline' : 'avis', data });
  };
  return (
    <button
      type="button"
      className={className}
      onClick={open}
      aria-haspopup="dialog"
      aria-label={label ? undefined : punchline ? 'Partager la punchline' : 'Partager l’avis'}
    >
      <Icon n="sh" size={size} />
      {label}
    </button>
  );
}
