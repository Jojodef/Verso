/* Carte d'une punchline du catalogue et son bouton « Bien vu ». */
import { AL, S, P, O } from '../../data/index.js';
import { fk } from '../../lib/format.js';
import { useApp } from '../../store/AppContext.jsx';
import { explList, getA, vts } from '../../store/selectors.js';
import Icon from '../ui/Icon.jsx';
import QuoteCard from './QuoteCard.jsx';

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

/** Punchline du catalogue en carte. n = rang à afficher, facultatif. */
export function Pcw({ k, n }) {
  const { st } = useApp();
  const s = S[O[k]];
  return (
    <QuoteCard
      k={k}
      n={n}
      line={P[k]}
      al={s.al}
      title={s.t}
      artist={AL[s.al].ar}
      vote={<Upvote k={k} />}
      explique={!!explList(st, k)[0]}
      video={!!getA(st, k).vid}
    />
  );
}
