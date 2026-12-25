/* « Voir tout » de l'accueil : tous les albums, ou tous les sons à noter, du raccourci choisi (st.hf). */
import { useMemo } from 'react';
import { AlbumTile, SoundSkeleton, SoundTile } from '../components/cards/Tiles.jsx';
import Icon from '../components/ui/Icon.jsx';
import { Empty } from '../components/ui/Media.jsx';
import { useApp } from '../store/AppContext.jsx';
import { songsWithPl } from '../store/selectors.js';
import { FL, albumsOf, ratedOf, sansSingles, soundsOf } from '../store/selection.js';
import { useNav } from '../store/useNav.js';
import { useHideRated } from '../store/useHideRated.js';
import { useProgressive } from '../store/useProgressive.js';

export default function Catalogue() {
  const { st, dispatch } = useApp();
  const nav = useNav();
  const { hidden, leaving, attente } = useHideRated();
  const sons = st.cat === 'sons',
    done = sons && st.sf === 'done'; // sons : à noter, ou déjà notés
  const ids = useMemo(() => albumsOf(st.hf), [st.hf]);
  const wait = sons && attente; // notes du compte pas encore lues : ni liste ni compte
  const noted = useMemo(() => (sons ? ratedOf(ids, st.r) : []), [sons, ids, st.r]);
  const connus = songsWithPl(st)
    .map(x => x.s)
    .join(); // en texte : ne change que si la liste change
  const aNoter = useMemo(
    () => (sons && !done ? soundsOf(ids, connus ? connus.split(',') : [], hidden) : []),
    [sons, done, ids, connus, hidden]
  );
  const albums = useMemo(() => sansSingles(ids), [ids]);
  const list = !sons ? albums : done ? noted : aNoter;
  // des centaines de cartes : par paquets, au fil du défilement
  const { n, repere, plus } = useProgressive(list.length, [st.cat, done, st.hf].join());
  const chip = (k, t) => {
    const on = done === (k === 'done');
    return (
      <button
        className={'chip' + (on ? ' on' : '')}
        onClick={() => dispatch({ type: 'set', patch: { sf: k } })}
        aria-pressed={on}
      >
        {t}
      </button>
    );
  };

  return (
    <section>
      <button className="voir" onClick={() => nav({ v: 'home' })}>
        <Icon n="l" size={14} />
        Découvrir
      </button>
      <h1 className="sec-t mt-1">{!sons ? 'Albums' : done ? 'Sons notés' : 'Sons à noter'}</h1>
      <p className="mut meta mb-4" role={wait ? 'status' : undefined}>
        {wait
          ? 'Lecture de tes notes…'
          : `${list.length} ${sons ? (list.length > 1 ? 'sons' : 'son') : list.length > 1 ? 'albums' : 'album'}`}
        {st.hf === 'all' ? '' : ' · ' + FL[st.hf]}
      </p>
      {sons ? (
        <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Sons à noter ou déjà notés">
          {chip('todo', 'À noter')}
          {chip('done', wait ? 'Notés' : `Notés (${noted.length})`)}
        </div>
      ) : null}
      {wait ? (
        <div className="tlg">
          {[1, 2, 3, 4].map(n => (
            <SoundSkeleton key={'sq' + n} />
          ))}
        </div>
      ) : list.length ? (
        <div className="tlg" role="list">
          {list
            .slice(0, n)
            .map(i =>
              sons ? <SoundTile key={i} id={i} leaving={!done && leaving(i)} /> : <AlbumTile key={i} id={i} />
            )}
        </div>
      ) : done ? (
        <Empty title="Pas encore de son noté">Note un son : il apparaîtra ici.</Empty>
      ) : noted.length ? (
        <Empty title="Tout est noté ici">Tes notes sont dans le filtre « Notés ».</Empty>
      ) : (
        <Empty title="Rien ici">Change de raccourci sur l’accueil pour en voir d’autres.</Empty>
      )}
      {!wait && n < list.length ? (
        <div ref={repere} className="mt-6 text-center">
          <button className="btn s" onClick={plus}>
            Voir plus
          </button>
        </div>
      ) : null}
    </section>
  );
}
