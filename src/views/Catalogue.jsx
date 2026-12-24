/* « Voir tout » de l'accueil : tous les albums, ou tous les sons à noter, du raccourci choisi (st.hf). */
import { useMemo } from 'react';
import { AlbumTile, SoundTile } from '../components/cards/Tiles.jsx';
import Icon from '../components/ui/Icon.jsx';
import { Empty } from '../components/ui/Media.jsx';
import { useApp } from '../store/AppContext.jsx';
import { songsWithPl } from '../store/selectors.js';
import { FL, albumsOf, sansSingles, soundsOf } from '../store/selection.js';
import { useNav } from '../store/useNav.js';

export default function Catalogue() {
  const { st } = useApp();
  const nav = useNav();
  const sons = st.cat === 'sons';
  const ids = useMemo(() => albumsOf(st.hf), [st.hf]);
  const list = sons
    ? soundsOf(
        ids,
        songsWithPl(st).map(x => x.s)
      )
    : sansSingles(ids);

  return (
    <section>
      <button className="voir" onClick={() => nav({ v: 'home' })}>
        <Icon n="l" size={14} />
        Découvrir
      </button>
      <h1 className="sec-t mt-1">{sons ? 'Sons à noter' : 'Albums'}</h1>
      <p className="mut meta mb-4">
        {list.length} {sons ? (list.length > 1 ? 'sons' : 'son') : list.length > 1 ? 'albums' : 'album'}
        {st.hf === 'all' ? '' : ' · ' + FL[st.hf]}
      </p>
      {list.length ? (
        <div className="tlg" role="list">
          {list.map(i => (sons ? <SoundTile key={i} id={i} /> : <AlbumTile key={i} id={i} />))}
        </div>
      ) : (
        <Empty title="Rien ici">Change de raccourci sur l’accueil pour en voir d’autres.</Empty>
      )}
    </section>
  );
}
