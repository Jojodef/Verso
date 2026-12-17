const PAPERS = [
  { id: 'cream', label: 'Papier crème', color: '#f4f1ea' },
  { id: 'grey', label: 'Papier gris', color: '#e4e3df' },
];

/** Interrupteur clair/sombre : la pastille .mdk glisse vers la lune en sombre. */
export function ModeToggle({ mode, onToggle }) {
  const dark = mode === 'dark';
  return (
    <button
      className="mdt"
      onClick={onToggle}
      role="switch"
      aria-checked={dark}
      aria-label="Mode sombre"
      title={dark ? 'Passer en mode clair' : 'Passer en mode sombre'}
    >
      <span className="mdi" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2.5v2M12 19.5v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2.5 12h2M19.5 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
        </svg>
      </span>
      <span className="mdi" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
          <path d="M20.5 14.6A8.5 8.5 0 0 1 9.4 3.5a8.5 8.5 0 1 0 11.1 11.1z" />
        </svg>
      </span>
      <i className="mdk" aria-hidden="true" />
    </button>
  );
}

/** Choix du fond papier (thème clair seulement : #fond est masqué en sombre). */
export function PaperPicker({ paper, onChange }) {
  return (
    <div id="fond" className="flex items-center gap-2" role="group" aria-label="Fond du site (thème clair)">
      <span className="mut hidden text-xs xl:inline">Fond</span>
      {PAPERS.map(p => (
        <button
          key={p.id}
          className="sw"
          style={{ background: p.color }}
          onClick={() => onChange(p.id)}
          aria-label={p.label}
          aria-pressed={paper === p.id}
        />
      ))}
    </div>
  );
}
