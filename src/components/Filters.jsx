/* Filtres de « Découvrir » et « Voir tout » : un bouton, puis quatre listes natives (le sélecteur du téléphone). */
import { useState } from 'react';
import { useApp } from '../store/AppContext.jsx';
import { FILTERS, NOFILTER, activeCount } from '../store/filters.js';
import Icon from './ui/Icon.jsx';

/** Volet ouvert ou non ; il l'est d'office tant qu'un filtre agit, pour qu'on voie pourquoi il manque des titres. */
export function useFilterPanel() {
  const { st } = useApp();
  const [open, setOpen] = useState(() => activeCount(st.fi) > 0);
  return { open, toggle: () => setOpen(o => !o) };
}

export function FilterButton({ open, toggle, className = 'chip' }) {
  const { st } = useApp();
  const n = activeCount(st.fi);
  return (
    <button
      className={className + ' fbtn' + (n ? ' act' : '')}
      onClick={toggle}
      aria-expanded={open}
      aria-controls="filtres"
    >
      Filtres{n ? ' · ' + n : ''}
      <Icon n={open ? 'u' : 'd'} size={14} />
    </button>
  );
}

export function FilterPanel({ className = '' }) {
  const { st, dispatch } = useApp();
  const set = fi => dispatch({ type: 'set', patch: { fi } });
  return (
    <div id="filtres" className={'fpan ' + className} role="group" aria-label="Filtres">
      {Object.entries(FILTERS).map(([k, [name, ...choices]]) => (
        <span key={k} className={st.fi[k] ? 'fsel on' : 'fsel'}>
          <select value={st.fi[k]} aria-label={name} onChange={e => set({ ...st.fi, [k]: e.target.value })}>
            {choices.map(([v, t]) => (
              <option key={v} value={v}>
                {t}
              </option>
            ))}
          </select>
          <Icon n="d" size={14} />
        </span>
      ))}
      {activeCount(st.fi) ? (
        <button className="lnk fclear text-sm" onClick={() => set(NOFILTER)}>
          Effacer les filtres
        </button>
      ) : null}
    </div>
  );
}

/** Rien ne passe les filtres. */
export function NoMatch({ quoi }) {
  const { dispatch } = useApp();
  return (
    <div className="py-6">
      <p className="font-semibold">Aucun {quoi} avec ces filtres</p>
      <button className="btn s mt-3" onClick={() => dispatch({ type: 'set', patch: { fi: NOFILTER } })}>
        Effacer les filtres
      </button>
    </div>
  );
}
