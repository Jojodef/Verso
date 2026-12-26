/* Accueil : recherche, « Recommandé pour toi », « Sélection » (albums et sons), top punchlines, edits, punchlines à décrypter. */
import { useDeferredValue, useMemo } from 'react';
import { S } from '../data/index.js';
import { useApp } from '../store/AppContext.jsx';
import { useNav } from '../store/useNav.js';
import { useHideRated } from '../store/useHideRated.js';
import { FL, albumsOf, ratedOf, sansPochettesVues, songsOf } from '../store/selection.js';
import { activeCount, albumsFiltered, soundsRated, soundsToRate, wantsRated } from '../store/filters.js';
import { FilterButton, FilterPanel, NoMatch, useFilterPanel } from '../components/Filters.jsx';
import { isPropKey } from '../store/proposals.js';
import { supabase } from '../lib/supabase.js';
import { EDA, edLk, explList, propOf, rankPl, songsWithPl } from '../store/selectors.js';
import EdCard from '../components/cards/EdCard.jsx';
import { AlbumTile, MoreTile } from '../components/cards/Tiles.jsx';
import SongRow, { SongSkeleton } from '../components/cards/SongRow.jsx';
import { PlCard } from '../components/Proposals.jsx';
import Reco from '../components/Reco.jsx';
import Search from '../components/Search.jsx';
import Icon from '../components/ui/Icon.jsx';
import { Cover, Empty } from '../components/ui/Media.jsx';
import { Arrows, Row } from '../components/ui/Row.jsx';

// au plus, par rangée : monter tout le catalogue d'un coup gelait le téléphone ; « Voir tout » montre le reste
const ALBUMS = 24; // carrousel (vue « Tout ») et grille (vue « Albums »)
// carrousel des « Classiques » : leurs sons viennent de la même liste, il en faut hors du carrousel pour la liste du dessous
const UNE_CLASSIQUES = 8;
const SOUNDS = 24; // vue « Sons »
const SONS_TOUT = 8; // vue « Tout » : une courte liste, le reste dans « Voir tout »
const DABORD = 6; // cartes au premier affichage : de quoi remplir l'écran, le reste suit
const VUES = [
  ['all', 'Tout'],
  ['albums', 'Albums'],
  ['sons', 'Sons'],
];

/** Intitulé d'une catégorie, un lien « Voir tout » à droite et, pour une rangée, les flèches (grand écran). */
function ShelfHead({ id, row, title, hint, onAll }) {
  return (
    <div className="mb-1 flex items-center gap-3">
      <div className="flex min-w-0 flex-wrap items-baseline gap-x-2">
        <h3 id={id} className="dp text-xl">
          {title}
        </h3>
        {hint ? <span className="mut text-sm">{hint}</span> : null}
      </div>
      <button className="voir ml-auto" onClick={onAll} aria-label={`Voir tout : ${title}`}>
        Voir tout
        <Icon n="r" size={14} />
      </button>
      {row ? <Arrows target={row} /> : null}
    </div>
  );
}

/** Punchline proposée que personne n'a encore expliquée. */
function Decode({ k }) {
  const { st, dispatch } = useApp();
  const p = propOf(st, k);
  return (
    <li>
      <button className="dec" onClick={() => dispatch({ type: 'openDr', k })}>
        <Cover a={S[p.s].al} alt={false} />
        <span className="dec-tx min-w-0 flex-1">
          <span className="lyr block" style={{ fontSize: '1.15rem', lineHeight: 1.5 }}>
            {p.line}
          </span>
          <span className="mut mt-1 block truncate text-sm">
            {p.title} · {p.artist}
          </span>
        </span>
        <span className="btn s shrink-0">Expliquer</span>
      </button>
    </li>
  );
}

export default function Home() {
  const { st, dispatch } = useApp();
  const nav = useNav();
  const f = st.hf;
  // false au premier rendu seulement : l'onglet s'affiche tout de suite, le bas de page et la suite des rangées après
  const tout = useDeferredValue(true, false);
  const ids = useMemo(() => albumsOf(f), [f]);
  const picked = useMemo(() => songsOf(f), [f]); // « Classiques » : des sons choisis à la main
  const filter = f === 'all' ? '' : FL[f];
  const { hidden, leaving, attente } = useHideRated();
  const disque = useHideRated('a');
  const panel = useFilterPanel();
  const fi = st.fi,
    rated = wantsRated(fi), // « note ≥ … » : la rangée des sons montre ceux que j'ai notés
    filtre = activeCount(fi) > 0;
  const albums = useMemo(() => albumsFiltered(ids, fi, st.r, disque.hidden), [ids, fi, st.r, disque.hidden]);
  const songs = songsWithPl(st),
    connus = songs.map(x => x.s).join(); // en texte : ne change que si la liste change
  const aNoter = useMemo(
    () => (rated ? [] : soundsToRate(ids, connus ? connus.split(',') : [], fi, hidden, picked)),
    [rated, ids, connus, fi, hidden, picked]
  );
  const notes = useMemo(() => (rated ? soundsRated(ids, st.r, fi) : []), [rated, ids, st.r, fi]);
  const view = st.hv,
    pool = rated ? notes : aNoter,
    une = picked ? UNE_CLASSIQUES : ALBUMS, // albums du carrousel
    // en vue « Tout », ni les albums du carrousel ni deux fois la même pochette
    songList = view === 'all' ? sansPochettesVues(pool, albums.slice(0, une)) : pool,
    sons = songList.slice(0, view === 'all' ? SONS_TOUT : SOUNDS),
    rangee = f + Object.values(fi).join(); // change avec les filtres : la rangée repart du début
  const voirAlbums = () => nav({ v: 'cat', cat: 'albums' }),
    voirSons = () => {
      dispatch({ type: 'set', patch: { sf: rated ? 'done' : 'todo' } });
      nav({ v: 'cat', cat: 'sons' });
    },
    montrer = hv => dispatch({ type: 'set', patch: { hv } });
  const ranked = rankPl(st, songs),
    tops = ranked.slice(0, 8),
    dq = ranked.filter(k => isPropKey(k) && !explList(st, k).length).slice(0, 5),
    eds = [...EDA(st)].sort((a, b) => edLk(st, b) - edLk(st, a)).slice(0, 8),
    edIds = eds.map(e => e.id);

  const pickShortcut = k => {
    dispatch({ type: 'set', patch: { hf: k } });
    document.getElementById('sel-t')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <>
      <section className="hero2">
        <div className="hero-deco" aria-hidden="true" />
        <h1 className="dp">
          Note un album ou un son. Partage la <span className="hero-hl">punchline.</span>
        </h1>
        <Search variant="hero" />
        <div
          className="mt-4 flex flex-wrap justify-center gap-2 max-sm:mt-2.5 max-sm:gap-1.5"
          role="group"
          aria-label="Raccourcis"
        >
          {Object.entries(FL).map(([k, t]) => (
            <button
              key={k}
              className={'chip big' + (f === k ? ' on' : '')}
              onClick={() => pickShortcut(k)}
              aria-pressed={f === k}
            >
              {t}
            </button>
          ))}
          <FilterButton {...panel} className="chip big" />
        </div>
        {panel.open ? <FilterPanel className="mx-auto mt-3" /> : null}
      </section>

      <Reco />

      <section className="py-4 max-sm:pt-1" aria-labelledby="sel-t">
        <div className="flex flex-wrap items-baseline gap-x-2">
          <h2 id="sel-t" className="sec-t scroll-mt-28">
            Sélection
          </h2>
          {filter ? <span className="mut text-sm">{filter}</span> : null}
        </div>
        <div className="seg mt-2" role="group" aria-label="Format affiché">
          {VUES.map(([k, t]) => (
            <button key={k} onClick={() => montrer(k)} aria-pressed={view === k}>
              {t}
            </button>
          ))}
        </div>

        {view !== 'sons' ? (
          <div className="mt-4">
            <ShelfHead id="une-t" title="Albums" row={view === 'all' ? 'une' : null} onAll={voirAlbums} />
            {filtre && !albums.length ? (
              <NoMatch quoi="album" />
            ) : view === 'all' ? (
              <Row key={rangee} id="une" list>
                {albums.slice(0, tout ? une : DABORD).map(i => (
                  <AlbumTile key={i} id={i} leaving={fi.note === 'none' && disque.leaving(i)} />
                ))}
                {tout && albums.length > une ? (
                  <MoreTile key="tous" onClick={voirAlbums}>
                    Voir les {albums.length} albums
                  </MoreTile>
                ) : null}
              </Row>
            ) : (
              <>
                <div className="tlg mt-3" role="list">
                  {albums.slice(0, tout ? ALBUMS : DABORD).map(i => (
                    <AlbumTile key={i} id={i} leaving={fi.note === 'none' && disque.leaving(i)} />
                  ))}
                </div>
                {tout && albums.length > ALBUMS ? (
                  <div className="mt-6 text-center">
                    <button className="btn s" onClick={voirAlbums}>
                      Voir les {albums.length} albums
                    </button>
                  </div>
                ) : null}
              </>
            )}
          </div>
        ) : null}

        {view !== 'albums' ? (
          <div className="mt-4">
            <ShelfHead id="sons-t" title="Sons" hint={rated ? 'notés' : ''} onAll={voirSons} />
            {attente ? (
              <>
                <p className="sr-only" role="status">
                  Lecture de tes notes…
                </p>
                <ul className="slist">
                  {[1, 2, 3].map(n => (
                    <SongSkeleton key={'sq' + n} />
                  ))}
                </ul>
              </>
            ) : sons.length ? (
              <>
                <ul className="slist">
                  {sons.slice(0, tout ? sons.length : DABORD).map(i => (
                    <SongRow key={i} id={i} leaving={!rated && leaving(i)} />
                  ))}
                </ul>
                {tout && view === 'sons' && pool.length > SOUNDS ? (
                  <div className="mt-5 text-center">
                    <button className="btn s" onClick={voirSons}>
                      Voir les {pool.length} sons
                    </button>
                  </div>
                ) : null}
              </>
            ) : pool.length ? (
              <div className="py-4">
                <p className="mut text-sm">Les sons de ces albums sont déjà juste au-dessus.</p>
                <button className="btn s mt-3" onClick={() => montrer('sons')}>
                  Voir les sons
                </button>
              </div>
            ) : filtre ? (
              <NoMatch quoi="son" />
            ) : ratedOf(ids, st.r).length ? (
              <Empty title="Tout est noté ici">Tes notes sont dans « Voir tout », filtre « Notés ».</Empty>
            ) : (
              <Empty title="Aucun son ici">Change de raccourci pour en voir d’autres.</Empty>
            )}
          </div>
        ) : null}
      </section>

      {tout ? (
        <>
          <section className="py-8">
            <div className="mb-1 flex flex-wrap items-end gap-x-4 gap-y-2">
              <h2 className="sec-t">Top punchlines</h2>
              <span className="mut pb-1 text-sm">Classées par la communauté</span>
              <div className="ml-auto flex items-center gap-3">
                <button className="btn s" onClick={() => dispatch({ type: 'pfo' })}>
                  <Icon n="pl" size={14} />
                  Proposer
                </button>
                {tops.length ? <Arrows target="top" /> : null}
              </div>
            </div>
            <p className="mut text-sm">
              Touche une carte pour monter ton edit 2.5D et choisir sa direction artistique.
            </p>
            <Row id="top">
              {tops.length ? (
                tops.map((k, i) => <PlCard key={k} k={k} n={i + 1} />)
              ) : (
                <Empty title="Pas encore de punchline">
                  Propose la première, depuis ici ou depuis la fiche d’un son.
                </Empty>
              )}
            </Row>
            <button className="lnk" onClick={() => nav({ v: 'pl' })}>
              Voir toutes les punchlines →
            </button>
          </section>

          <section className="py-8">
            <div className="mb-1 flex flex-wrap items-end gap-x-4 gap-y-1">
              <h2 className="sec-t">Edits de la communauté</h2>
              <span className="mut pb-1 text-sm">TikTok, Reels, Shorts</span>
              <div className="ml-auto flex items-center gap-3">
                <button className="btn s" onClick={() => dispatch({ type: 'npo' })}>
                  <Icon n="pl" size={14} />
                  Poster mon edit
                </button>
                {eds.length ? <Arrows target="eds" /> : null}
              </div>
            </div>
            <Row id="eds">
              {eds.length ? (
                eds.map(e => <EdCard key={e.id} e={e} list={edIds} />)
              ) : supabase && !st.ecReady ? (
                <p className="mut" role="status">
                  Chargement des edits…
                </p>
              ) : (
                <Empty title="Pas encore d’edit">Poste le premier, il apparaîtra ici.</Empty>
              )}
            </Row>
            <button className="lnk" onClick={() => nav({ v: 'ed' })}>
              Voir tous les edits →
            </button>
          </section>

          <section className="py-8">
            <div className="mb-3 flex flex-wrap items-end gap-x-4 gap-y-1">
              <h2 className="sec-t">Punchlines à décrypter</h2>
              <span className="mut pb-1 text-sm">Tu comprends la ligne ? Explique-la.</span>
            </div>
            {dq.length ? (
              <ul>
                {dq.map(k => (
                  <Decode key={k} k={k} />
                ))}
              </ul>
            ) : (
              <Empty title="Rien à décrypter">Les punchlines proposées sans explication apparaîtront ici.</Empty>
            )}
          </section>
        </>
      ) : null}
    </>
  );
}
