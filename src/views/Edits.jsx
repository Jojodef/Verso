import { EF } from '../data/index.js';
import { useApp } from '../store/AppContext.jsx';
import { edFilt } from '../store/selectors.js';
import { EdGrid } from '../components/cards/EdCard.jsx';
import Icon from '../components/ui/Icon.jsx';
import { Empty } from '../components/ui/Media.jsx';

export default function Edits() {
  const { st, dispatch } = useApp();
  const es = edFilt(st, st.ef);
  return (
    <>
      <div className="mb-2 flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="dp text-5xl">Edits</h1>
          <p className="mut mt-1">Les meilleurs edits TikTok, Reels et Shorts, rattachés à leurs albums.</p>
        </div>
        <button className="btn" onClick={() => dispatch({ type: 'npo' })}>
          <Icon n="pl" size={16} />
          Poster mon edit
        </button>
      </div>
      <div className="my-5 flex flex-wrap gap-2" role="group" aria-label="Filtrer les edits">
        {EF.map(([f, t]) => (
          <button
            key={f}
            className={'chip' + (st.ef === f ? ' on' : '')}
            onClick={() => dispatch({ type: 'set', patch: { ef: f } })}
            aria-pressed={st.ef === f}
          >
            {t}
          </button>
        ))}
      </div>
      {es.length ? <EdGrid edits={es} /> : <Empty title="Aucun edit ici">Change de filtre ou poste le tien.</Empty>}
    </>
  );
}
