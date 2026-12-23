/* Volume de la barre de lecture : bouton muet, et curseur sur grand écran (absent si l'appareil verrouille le volume). */
import { setLevel, toggleMute, useVolume, volumeLocked } from '../lib/volume.js';
import Icon from './ui/Icon.jsx';

export default function Volume() {
  const { level, muted } = useVolume();
  const locked = volumeLocked(),
    pct = muted ? 0 : Math.round(level * 100);
  return (
    <div className="vol" role="group" aria-label="Volume">
      <button className="vb" onClick={toggleMute} aria-label={muted ? 'Rétablir le son' : 'Couper le son'}>
        <Icon n={muted ? 'mu' : level < 0.5 && !locked ? 'vl' : 'vo'} size={17} />
      </button>
      {locked ? null : (
        <input
          type="range"
          min="0"
          max="100"
          step="1"
          value={pct}
          style={{ '--v': pct + '%' }}
          aria-label="Volume"
          aria-valuetext={muted ? 'Son coupé' : pct + ' %'}
          onChange={e => setLevel(+e.target.value / 100)}
        />
      )}
    </div>
  );
}
