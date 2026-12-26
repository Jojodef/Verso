/* La date d'une note ou d'un avis, en petit : « Écouté le 3 déc. », « Noté le 3 déc. », « Avis du 3 déc. ». */
import { useApp } from '../../store/AppContext.jsx';
import { dateNote, jourCourt } from '../../store/notes.js';

/** `iso` : une date d'écoute ('AAAA-MM-JJ') ou un horodatage ; `mot` : ce qui précède. Rien sans date. */
export function Jour({ mot, iso, className = 'mut text-xs' }) {
  const j = jourCourt(iso);
  return j ? (
    <time className={className} dateTime={iso}>
      {mot} {mot === 'Avis' ? 'du' : 'le'} {j}
    </time>
  ) : null;
}

/** La date de ma note sur `k` ('a:…' ou 's:…'). */
export default function MaDate({ k, className }) {
  const { st } = useApp();
  const d = dateNote(st, k);
  return d ? <Jour mot={d.mot} iso={d.iso} className={className} /> : null;
}
