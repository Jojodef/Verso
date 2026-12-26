/** Une rangée de boutons dont un seul est choisi. `options` = [[valeur, nom], …]. */
export default function Seg({ label, options, value, onPick, disabled }) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map(([v, nom]) => (
        <button key={v} type="button" aria-pressed={v === value} disabled={disabled} onClick={() => onPick(v)}>
          {nom}
        </button>
      ))}
    </div>
  );
}
