import { Children, useEffect, useRef } from 'react';
import Icon from './Icon.jsx';

const scrollRow = (id, d) => {
  const el = document.getElementById(id);
  if (el) el.scrollBy({ left: d * el.clientWidth * 0.8, behavior: 'smooth' });
};

/** Rangée horizontale défilante ; les flèches ← → du clavier la font défiler quand le focus est dedans.
 *  Aucun bouton n'est posé sur les cartes : les flèches à la souris sont dans le titre de la rangée (`Arrows`).
 *  `onOverflow` dit si la rangée déborde, pour ne les montrer qu'à ce moment. */
export function Row({ id, list = false, onOverflow, children }) {
  const ref = useRef(null);
  const n = Children.count(children);
  useEffect(() => {
    if (!onOverflow) return;
    const el = ref.current;
    const ro = new ResizeObserver(() => onOverflow(el.scrollWidth > el.clientWidth + 1));
    ro.observe(el);
    return () => ro.disconnect();
  }, [n, onOverflow]);
  return (
    <div
      ref={ref}
      id={id}
      className="row"
      role={list ? 'list' : undefined}
      onKeyDown={e => {
        if ((e.key === 'ArrowRight' || e.key === 'ArrowLeft') && e.target.tagName !== 'INPUT') {
          e.preventDefault();
          scrollRow(id, e.key === 'ArrowRight' ? 1 : -1);
        }
      }}
    >
      {children}
    </div>
  );
}

/** Flèches précédent / suivant d'une rangée (cachées sur mobile, où on fait glisser). */
export function Arrows({ target }) {
  return (
    <span className="hidden gap-2 sm:flex">
      <button className="vb vb-car" onClick={() => scrollRow(target, -1)} aria-label="Précédent">
        <Icon n="l" />
      </button>
      <button className="vb vb-car" onClick={() => scrollRow(target, 1)} aria-label="Suivant">
        <Icon n="r" />
      </button>
    </span>
  );
}
