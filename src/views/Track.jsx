/* Fiche d'un son : note, extrait de 30 s, 3 meilleures punchlines, edits, autres titres de l'album. */
import { AL, S } from '../data/index.js';
import { note } from '../lib/format.js';
import { useApp } from '../store/AppContext.jsx';
import { useNav } from '../store/useNav.js';
import { EDA, avg, top3 } from '../store/selectors.js';
import { EdGrid } from '../components/cards/EdCard.jsx';
import { Pcw } from '../components/cards/StoryCard.jsx';
import ArtistLink from '../components/ArtistLink.jsx';
import { ListenButton, MediaBadges } from '../components/Listen.jsx';
import MiniPlayer from '../components/MiniPlayer.jsx';
import { SongProposals } from '../components/Proposals.jsx';
import Acts from '../components/ui/Acts.jsx';
import Icon from '../components/ui/Icon.jsx';
import { Cover, Empty } from '../components/ui/Media.jsx';
import { Avd, RateRow, Vin } from '../components/ui/Vinyl.jsx';

export default function Track() {
  const { st, dispatch } = useApp();
  const nav = useNav();
  const id = st.tk,
    s = S[id],
    al = AL[s.al],
    k = 's:' + id,
    r = st.r[k] || 0,
    v = avg(st, s, k),
    n = s.n + (r ? 1 : 0),
    i = al.tr.indexOf(id),
    kk = top3(st, id),
    es = EDA(st).filter(e => e.s === id);
  return (
    <>
      <nav className="pcrumb mb-5" aria-label="Fil d’Ariane">
        <button onClick={() => nav({ v: 'home' })}>Découvrir</button> ›{' '}
        <button onClick={() => nav({ v: 'al', al: s.al })}>{al.t}</button> › <span>{s.t}</span>
      </nav>
      <section className="alh">
        <div className="halo" style={{ '--halo': al.dom }} />
        <div className="sleeve">
          <div className="disc">
            <Avd v={v} z="11.3rem" lab={al.lab} />
          </div>
          <div className="relative">
            <Cover a={s.al} />
            {st.f[k] ? <span className="sticker">Favori</span> : null}
          </div>
        </div>
        <div className="min-w-0 flex-1" style={{ minWidth: 'min(100%,16rem)' }}>
          <p className="mut meta text-sm">
            Son {al.kd === 'EP' ? 'de l’EP' : 'de l’album'}{' '}
            <button className="lnk" onClick={() => nav({ v: 'al', al: s.al, s: id })}>
              {al.t}
            </button>{' '}
            · {al.y}
          </p>
          <h1 className="dp">{s.t}</h1>
          <p className="text-lg">
            <ArtistLink name={al.ar} />
          </p>
          <MediaBadges id={id} className="mt-1" />
          <p className="mut meta text-sm">
            Piste {i + 1} sur {al.tr.length} · {s.d}
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Vin v={v} z="1.5rem" />
            <span className="num text-xl font-bold">{note(v)}</span>
            <span className="mut meta text-sm">sur 5 · {n.toLocaleString('fr-FR')} notes</span>
          </div>
          <div className="mt-3">
            <ListenButton id={id} />
          </div>
        </div>
      </section>

      <section className="pn rc mt-6">
        <div className="flex flex-wrap items-center gap-x-8 gap-y-4">
          <div>
            <p className="mb-1 font-semibold">Ta note</p>
            <RateRow k={k} z="2.6rem" />
            <p className="mut mt-1 text-xs">Touche la moitié gauche d’un vinyle pour un demi-point.</p>
          </div>
          <div className="md:ml-auto">
            <Acts k={k} m="flq" />
          </div>
        </div>
      </section>

      <MiniPlayer a={s.al} />

      <section className="mt-10">
        <div className="mb-1 flex flex-wrap items-end gap-x-4 gap-y-1">
          <h2 className="sec-t">Les 3 meilleures punchlines</h2>
          <span className="mut pb-1 text-sm">Classées par la communauté</span>
        </div>
        <p className="mut text-sm">Touche une carte pour créer ta Story, ou « Explication » pour lire l’explication.</p>
        <button
          className="btn s mt-3"
          onClick={() => dispatch({ type: 'pfo', s: id })}
          aria-label={'Proposer une punchline de ' + s.t}
        >
          <Icon n="pl" size={14} />
          Proposer une punchline
        </button>
        {kk.length ? (
          <div className="row">
            {kk.map((x, j) => (
              <Pcw key={x} k={x} n={j + 1} />
            ))}
          </div>
        ) : (
          <Empty title="Pas encore de punchline">
            Les 3 meilleures de ce son apparaîtront ici dès qu’elles seront annotées par la communauté. Tu connais une
            phrase de ce son ? Propose-la avec le bouton ci-dessus.
          </Empty>
        )}
        <SongProposals id={id} />
      </section>

      <section className="mt-8">
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <h2 className="sec-t">Edits sur ce son</h2>
          <button className="btn s ml-auto" onClick={() => dispatch({ type: 'npo', al: s.al, s: id })}>
            <Icon n="pl" size={14} />
            Poster mon edit
          </button>
        </div>
        {es.length ? (
          <EdGrid edits={es} />
        ) : (
          <Empty title="Aucun edit pour l’instant">Sois le premier à poster un edit sur ce son.</Empty>
        )}
      </section>

      <section className="mt-10">
        <div className="mb-3 flex flex-wrap items-end gap-x-4 gap-y-1">
          <h2 className="sec-t">Sur « {al.t} »</h2>
          <button className="lnk pb-1 text-sm" onClick={() => nav({ v: 'al', al: s.al })}>
            Voir l’album →
          </button>
        </div>
        <ol className="m-0 list-none p-0">
          {al.tr.map((t, j) => {
            const o = S[t],
              cur = t === id;
            return (
              <li key={t} className={'oth' + (cur ? ' cur' : '')}>
                <button onClick={() => nav({ v: 'tr', s: t })} aria-current={cur ? 'true' : undefined}>
                  <span className="n meta">{j + 1}</span>
                  <b>{o.t}</b>
                  <span className="rt">
                    <Vin v={avg(st, o, 's:' + t)} z=".9rem" />
                  </span>
                  <span className="du meta">{o.d}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </section>
    </>
  );
}
