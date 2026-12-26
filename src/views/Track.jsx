/* Fiche d'un son : note, extrait de 30 s, 3 meilleures punchlines, edits, autres titres de l'album. */
import { AL, S, XP, ks } from '../data/index.js';
import { useApp } from '../store/AppContext.jsx';
import { useNav } from '../store/useNav.js';
import { EDA, avg, propOf, songOthers, songTop } from '../store/selectors.js';
import { EdGrid } from '../components/cards/EdCard.jsx';
import { albumAccent } from '../lib/accent.js';
import { duDisque, leDisque } from '../lib/kind.js';
import { ArtistLinks } from '../components/ArtistLink.jsx';
import { ListenButton, MediaBadges } from '../components/Listen.jsx';
import { SongReviews } from '../components/social/MemberReviews.jsx';
import MiniPlayer from '../components/MiniPlayer.jsx';
import { PlCard, SongProposals } from '../components/Proposals.jsx';
import { CertTag, DetailHero, DetailStats, DetailTitle, FavTag, RateBar } from '../components/DetailParts.jsx';
import Icon from '../components/ui/Icon.jsx';
import { Empty } from '../components/ui/Media.jsx';
import { Vin } from '../components/ui/Vinyl.jsx';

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
    kk = songTop(st, id),
    es = EDA(st).filter(e => e.s === id),
    nProp =
      st.prop.pl.filter(p => p.s === id).length + songOthers(st, id).length + kk.filter(x => propOf(st, x)?.u).length, // punchlines proposées affichées
    addPl = () => dispatch({ type: 'pfo', s: id }),
    addEd = () => dispatch({ type: 'npo', al: s.al, s: id });
  return (
    <div className="alb" style={albumAccent(al)}>
      <nav className="pcrumb mb-5" aria-label="Fil d’Ariane">
        <button onClick={() => nav({ v: 'home' })}>Découvrir</button> ›{' '}
        <button onClick={() => nav({ v: 'al', al: s.al })}>{al.t}</button> › <span>{s.t}</span>
      </nav>
      <DetailHero
        cover={s.al}
        cert={s.certification}
        footer={
          <DetailStats
            v={v}
            n={n}
            first="Sois le premier"
            items={[
              ['Punchlines', ks(id).length + nProp, ['+ Proposer', addPl]],
              ['Edits', es.length, ['+ Poster', addEd]],
            ]}
          />
        }
      >
        <p className="mut meta text-sm">
          Son {duDisque(al.kd)}{' '}
          <button className="lnk" onClick={() => nav({ v: 'al', al: s.al, s: id })}>
            {al.t}
          </button>{' '}
          · {al.y}
          <CertTag c={s.certification} />
        </p>
        <DetailTitle t={s.t} />
        <p className="text-lg">
          <ArtistLinks id={id} />
        </p>
        <MediaBadges id={id} className="mt-1" />
        <p className="mut meta text-sm">
          Piste {i + 1} sur {al.tr.length} · {s.d} <FavTag on={!!st.f[k]} />
        </p>
        <div className="mt-3">
          <ListenButton id={id} />
        </div>
      </DetailHero>

      <RateBar k={k} m="flqn" />

      <MiniPlayer a={s.al} />

      <section className="mt-10">
        <div className={(kk.length ? 'mb-1' : 'mb-4') + ' flex flex-wrap items-end gap-x-4 gap-y-1'}>
          <h2 className="sec-t">Les 3 meilleures punchlines</h2>
          {kk.length ? <span className="mut pb-1 text-sm">Classées par la communauté</span> : null}
        </div>
        {kk.length ? (
          <p className="mut text-sm">
            Touche une carte pour monter ton edit 2.5D, ou « Explication » pour lire l’explication.
          </p>
        ) : null}
        {kk.length || nProp ? (
          <button className="btn s mt-3" onClick={addPl} aria-label={'Proposer une punchline de ' + s.t}>
            <Icon n="pl" size={14} />
            Proposer une punchline
          </button>
        ) : null}
        {kk.length ? (
          <div className="row">
            {kk.map((x, j) => (
              <PlCard key={x} k={x} n={j + 1} />
            ))}
          </div>
        ) : nProp ? null : (
          <Empty
            title="Sois le premier à proposer une punchline sur ce son"
            action={
              <button className="btn" onClick={addPl}>
                <Icon n="pl" size={16} />
                Punchline
              </button>
            }
          >
            Une phrase t’est restée en tête ? Partage-la, la communauté l’expliquera.
          </Empty>
        )}
        <SongProposals id={id} />
      </section>

      <section className="mt-8">
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <h2 className="sec-t">Edits sur ce son</h2>
          {es.length ? (
            <button className="btn s ml-auto" onClick={addEd}>
              <Icon n="pl" size={14} />
              Poster mon edit
            </button>
          ) : null}
        </div>
        {es.length ? (
          <EdGrid edits={es} />
        ) : (
          <Empty
            title="Sois le premier à poster un edit sur ce son"
            action={
              <button className="btn" onClick={addEd}>
                <Icon n="pl" size={16} />
                Edit{st.xe['ed:' + id] ? '' : ` · +${XP.ed} XP`}
              </button>
            }
          >
            TikTok, Reels ou Shorts : montre ta version du morceau.
          </Empty>
        )}
      </section>

      <SongReviews id={id} />

      <section className="mt-10">
        <div className="mb-3 flex flex-wrap items-end gap-x-4 gap-y-1">
          <h2 className="sec-t">Sur « {al.t} »</h2>
          <button className="lnk pb-1 text-sm" onClick={() => nav({ v: 'al', al: s.al })}>
            Voir {leDisque(al.kd)} →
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
    </div>
  );
}
