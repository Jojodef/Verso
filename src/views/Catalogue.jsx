/* « Voir tout » de l'accueil : tous les albums, ou tous les sons à noter, du raccourci choisi (st.hf). */
import { useMemo } from 'react';
import { AlbumTile } from '../components/cards/Tiles.jsx';
import SongRow, { SongSkeleton } from '../components/cards/SongRow.jsx';
import Icon from '../components/ui/Icon.jsx';
import { Empty } from '../components/ui/Media.jsx';
import { useApp } from '../store/AppContext.jsx';
import { songsWithPl } from '../store/selectors.js';
import { FL, albumsOf, songsOf } from '../store/selection.js';
import { activeCount, albumsFiltered, soundsRated, soundsToRate, wantsRated } from '../store/filters.js';
import { FilterButton, FilterPanel, GenreChips, NoMatch, useFilterPanel } from '../components/Filters.jsx';
import { useNav } from '../store/useNav.js';
import { useHideRated } from '../store/useHideRated.js';
import { useProgressive } from '../store/useProgressive.js';

export default function Catalogue() {
  const { st, dispatch } = useApp();
  const nav = useNav();
  const { hidden, leaving, attente } = useHideRated();
  const disque = useHideRated('a');
  const panel = useFilterPanel();
  const fi = st.fi;
  const sons = st.cat === 'sons',
    // sons : à noter, ou déjà notés ; une note demandée par les filtres décide de la liste
    done = sons && (wantsRated(fi) || (st.sf === 'done' && fi.note !== 'none'));
  const ids = useMemo(() => albumsOf(st.hf), [st.hf]);
  const picked = useMemo(() => songsOf(st.hf), [st.hf]);
  const wait = sons && attente; // notes du compte pas encore lues : ni liste ni compte
  const noted = useMemo(
    () => (sons ? soundsRated(ids, st.r, fi.note === 'none' ? { ...fi, note: '' } : fi) : []),
    [sons, ids, st.r, fi]
  );
  const connus = songsWithPl(st)
    .map(x => x.s)
    .join(); // en texte : ne change que si la liste change
  const aNoter = useMemo(
    () => (sons && !done ? soundsToRate(ids, connus ? connus.split(',') : [], fi, hidden, picked) : []),
    [sons, done, ids, connus, fi, hidden, picked]
  );
  const albums = useMemo(
    () => (sons ? [] : albumsFiltered(ids, fi, st.r, disque.hidden)),
    [sons, ids, fi, st.r, disque.hidden]
  );
  const list = !sons ? albums : done ? noted : aNoter;
  // des centaines de cartes : par paquets, au fil du défilement
  const { n, repere, plus } = useProgressive(list.length, [st.cat, done, st.hf, ...Object.values(fi)].join());
  const chip = (k, t) => {
    const on = done === (k === 'done');
    return (
      <button
        className={'chip' + (on ? ' on' : '')}
        // le filtre « Ma note » qui contredirait l'onglet choisi est levé
        onClick={() => {
          const clash = k === 'done' ? fi.note === 'none' : wantsRated(fi);
          dispatch({ type: 'set', patch: clash ? { sf: k, fi: { ...fi, note: '' } } : { sf: k } });
        }}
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
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {sons ? (
          <div className="contents" role="group" aria-label="Sons à noter ou déjà notés">
            {chip('todo', 'À noter')}
            {chip('done', wait ? 'Notés' : `Notés (${noted.length})`)}
          </div>
        ) : null}
        <FilterButton {...panel} />
      </div>
      <GenreChips className="gauche mb-4" />
      {panel.open ? <FilterPanel className="mb-5" /> : null}
      {wait ? (
        <ul className="slist">
          {[1, 2, 3, 4].map(n => (
            <SongSkeleton key={'sq' + n} />
          ))}
        </ul>
      ) : list.length && sons ? (
        <ul className="slist">
          {list.slice(0, n).map(i => (
            <SongRow key={i} id={i} leaving={!done && leaving(i)} />
          ))}
        </ul>
      ) : list.length ? (
        <div className="tlg" role="list">
          {list.slice(0, n).map(i => (
            <AlbumTile key={i} id={i} leaving={fi.note === 'none' && disque.leaving(i)} />
          ))}
        </div>
      ) : activeCount(fi) ? (
        <NoMatch quoi={sons ? 'son' : 'album'} />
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
