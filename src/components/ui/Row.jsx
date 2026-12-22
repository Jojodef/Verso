import Icon from './Icon.jsx';

const scrollRow = (id, d) => {
  const el = document.getElementById(id);
  if (el) el.scrollBy({ left: d * el.clientWidth * 0.8, behavior: 'smooth' });
};

/** Rangée horizontale défilante ; les flèches ← → du clavier la font défiler quand le focus est dedans. */
export function Row({ id, list = false, children }) {
  return (
    <div className="rowx">
      <div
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
      <button className="rowx-b l" onClick={() => scrollRow(id, -1)} aria-label="Défiler vers la gauche" tabIndex={-1}>
        <Icon n="l" />
      </button>
      <button className="rowx-b r" onClick={() => scrollRow(id, 1)} aria-label="Défiler vers la droite" tabIndex={-1}>
        <Icon n="r" />
      </button>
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

/** Filtre « Tout / Vidéo / Écrit ». */
export function TypeChips({ cur, onChange }) {
  return (
    <div className="flex gap-2" role="group" aria-label="Type de punchline">
      {[
        ['all', 'Tout'],
        ['v', 'Vidéo'],
        ['w', 'Écrit'],
      ].map(([f, t]) => (
        <button
          key={f}
          className={'chip' + (cur === f ? ' on' : '')}
          onClick={() => onChange(f)}
          aria-pressed={cur === f}
        >
          {f === 'v' ? <Icon n="p" fill size={10} /> : null}
          {t}
        </button>
      ))}
    </div>
  );
}
