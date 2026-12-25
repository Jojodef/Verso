/* Profil et favoris : albums et sons ensemble ; onglets Aperçu, Récap, Favoris, Écoutés, Ma liste, Punchlines, Edits, Propositions, Références, Journal. */
import { useState } from 'react';
import { AL, S, O, RK, XP, artistLine } from '../data/index.js';
import { useApp } from '../store/AppContext.jsx';
import { useNav } from '../store/useNav.js';
import { EDA, badges, keysOf, nm, rk } from '../store/selectors.js';
import { recapOf } from '../store/recap.js';
import { fmt } from '../lib/format.js';
import ArtistLink from '../components/ArtistLink.jsx';
import { EdGrid } from '../components/cards/EdCard.jsx';
import { PrestigePanel } from '../components/Prestige.jsx';
import { ProposalsTab } from '../components/Proposals.jsx';
import { Bdg, Cover, Empty, Hb } from '../components/ui/Media.jsx';
import Icon from '../components/ui/Icon.jsx';
import { RateRow, Vin } from '../components/ui/Vinyl.jsx';

const isSong = k => k[0] === 's';
const nbAlbums = a => a.filter(k => k[0] === 'a').length;

/** Pochette d'un album ou d'un son avec titre ; extra = contenu sous le titre. */
function KeyTile({ k, extra, noFav }) {
  const { st } = useApp();
  const nav = useNav();
  const sn = isSong(k),
    a = sn ? S[k.slice(2)].al : k.slice(2);
  return (
    <div className="min-w-0">
      <button
        className="block w-full text-left"
        onClick={() => nav(sn ? { v: 'tr', s: k.slice(2) } : { v: 'al', al: k.slice(2) })}
      >
        <div className="relative">
          <Cover a={a} className="lift" />
          {sn ? <span className="kd">Son</span> : null}
          {st.f[k] && !noFav ? <span className="sticker">Favori</span> : null}
        </div>
        <p className="mt-2 truncate text-sm font-semibold">{nm(k)}</p>
        <p className="mut truncate text-xs">
          {sn ? `Son · ${artistLine(k.slice(2))} · ${AL[a].t}` : `Album · ${artistLine(a)}`}
        </p>
      </button>
      {extra}
    </div>
  );
}

/** Liste de favoris, écoutés ou liste d'envies, filtrable Tout / Albums / Sons. */
function KeyList({ keys, none, extra }) {
  const { st, dispatch } = useApp();
  if (!keys.length) return none;
  const L = st.pk === 'all' ? keys : keys.filter(k => k[0] === st.pk);
  return (
    <>
      <div className="mb-5 flex flex-wrap gap-2" role="group" aria-label="Albums ou sons">
        {[
          ['all', 'Tout', keys.length],
          ['a', 'Albums', nbAlbums(keys)],
          ['s', 'Sons', keys.length - nbAlbums(keys)],
        ].map(([f, t, n]) => (
          <button
            key={f}
            className={'chip' + (st.pk === f ? ' on' : '')}
            onClick={() => dispatch({ type: 'set', patch: { pk: f } })}
            aria-pressed={st.pk === f}
          >
            {t} <span className="meta opacity-70">{n}</span>
          </button>
        ))}
      </div>
      {L.length ? (
        <div className="grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-4">
          {L.map(k => (
            <KeyTile key={k} k={k} extra={extra ? extra(k) : null} />
          ))}
        </div>
      ) : (
        <Empty title="Rien dans ce filtre">Passe sur « Tout » pour tout revoir.</Empty>
      )}
    </>
  );
}

/** Barre de progression XP et rang. */
function XpBar({ big }) {
  const { st } = useApp();
  const x = st.xp,
    r = rk(x),
    nx = RK.find(q => q[0] > x),
    pct = nx ? Math.round(((x - r[0]) / (nx[0] - r[0])) * 100) : 100;
  return (
    <div
      className={'bar ' + (big ? 'mt-4' : 'mt-2')}
      role="progressbar"
      aria-valuenow={x}
      aria-valuemin={0}
      aria-valuemax={nx ? nx[0] : x}
      aria-label="Progression vers le rang suivant"
    >
      <i style={{ width: pct + '%' }} />
    </div>
  );
}

/** Rang : « Certifié » ou le nom du rang dès 100 XP ; en dessous, le rang « Curieux ». */
function RankBadge() {
  const { st } = useApp();
  return st.xp >= 100 ? <Bdg u="*" /> : <span className="bdg">{rk(st.xp)[1]}</span>;
}

function Refs() {
  const { st } = useApp();
  const x = st.xp,
    r = rk(x),
    nx = RK.find(q => q[0] > x),
    B = badges(st),
    s = st.sa,
    how = [
      ['Expliquer une punchline', XP.txt],
      ['Poster un edit TikTok, Reels ou Shorts', XP.ed],
      ['Répondre à une demande d’explication', XP.bty],
      ['Écrire un avis sur un album', XP.rv],
      ['Demander une explication', XP.me2],
    ];
  return (
    <div className="grid gap-x-10 gap-y-8 md:grid-cols-2">
      <section className="min-w-0">
        <div className="flex items-end gap-2">
          <span className="dp num" style={{ fontSize: '4.4rem', lineHeight: 1.1, color: 'var(--ot)' }}>
            {x}
          </span>
          <span className="dp pb-3 text-2xl">XP</span>
        </div>
        <p className="flex flex-wrap items-center gap-2 font-semibold">
          Rang <RankBadge />
        </p>
        <XpBar big />
        <p className="mt-2 text-sm">
          {nx ? (
            <>
              Encore <b>{nx[0] - x} XP</b> pour devenir <b>{nx[1]}</b>.
            </>
          ) : (
            'Tu es Certifié, le plus haut rang.'
          )}
        </p>
        <div className="lad">
          {RK.map(q => (
            <div key={q[1]} className={(x >= q[0] ? 'd' : '') + (q[1] === r[1] ? ' c' : '')}>
              <b className="block">{q[1]}</b>
              {q[0]} XP
            </div>
          ))}
        </div>
        <h3 className="mt-6 mb-2 font-bold">Comment gagner des XP</h3>
        <ul className="space-y-1.5 text-sm">
          {how.map(([t, n]) => (
            <li key={t} className="flex gap-3">
              <b className="num w-14 shrink-0" style={{ color: 'var(--ot)' }}>
                +{n} XP
              </b>
              <span>{t}</span>
            </li>
          ))}
        </ul>
      </section>
      <section className="min-w-0">
        <h3 className="mb-3 font-bold">
          Tes badges{' '}
          <span className="mut text-sm font-normal">
            {B.filter(b => b.ok).length} sur {B.length}
          </span>
        </h3>
        <div className="grid grid-cols-2 gap-3">
          {B.map(b => (
            <div key={b.t} className={'bt' + (b.ok ? '' : ' lk') + (b.c && b.ok ? ' cr2 ok' : '')}>
              <p className="flex items-center gap-1.5 text-sm font-bold">
                {b.ok ? <Icon n="ck" /> : null}
                {b.t}
              </p>
              <p className={'mt-0.5 text-xs' + (b.ok && b.c ? '' : ' mut')}>{b.ok ? 'Obtenu' : b.h + ' · ' + b.p}</p>
            </div>
          ))}
        </div>
        <h3 className="mt-8 mb-2 font-bold">Tes contributions</h3>
        <p className="text-sm">
          {s.ann} annotation{s.ann > 1 ? 's' : ''} · {s.ed} edit
          {s.ed > 1 ? 's' : ''} · {s.rv} avis · {s.req} demande{s.req > 1 ? 's' : ''} d’explication
        </p>
      </section>
    </div>
  );
}

function Overview({ rt, fv }) {
  const { st, dispatch } = useApp();
  const x = st.xp,
    nx = RK.find(q => q[0] > x),
    B = badges(st).filter(b => b.ok),
    tab = t => dispatch({ type: 'set', patch: { tab: t } });
  const strip = (title, keys, to, none, noFav) => (
    <section className="min-w-0">
      <div className="mb-3 flex items-end gap-3">
        <h3 className="text-lg font-bold">{title}</h3>
        <button className="lnk ml-auto text-sm" onClick={() => tab(to)}>
          Tout voir →
        </button>
      </div>
      {keys.length ? (
        <div className="grid grid-cols-3 gap-x-4 gap-y-6 sm:grid-cols-6">
          {keys.slice(0, 6).map(k => (
            <KeyTile
              key={k}
              k={k}
              noFav={noFav}
              extra={
                st.r[k] ? (
                  <div className="mt-1">
                    <Vin v={st.r[k]} z=".85rem" />
                  </div>
                ) : null
              }
            />
          ))}
        </div>
      ) : (
        none
      )}
    </section>
  );
  return (
    <div className="grid gap-x-10 gap-y-10 lg:grid-cols-[minmax(0,1fr)_19rem]">
      <div className="min-w-0 space-y-10">
        {strip(
          'Mes dernières notes',
          rt,
          'l',
          <Empty title="Aucune note pour l’instant">Note un album ou un son : il apparaît ici.</Empty>
        )}
        {strip(
          'Mes favoris',
          fv,
          'f',
          <Empty title="Aucun favori pour l’instant">Appuie sur le cœur d’un album ou d’un son.</Empty>,
          true
        )}
      </div>
      <div className="min-w-0 space-y-8">
        <aside className="pn rc">
          <p className="font-semibold">Ma progression</p>
          <div className="mt-1 flex items-end gap-2">
            <span className="dp num" style={{ fontSize: '3rem', lineHeight: 1.1, color: 'var(--ot)' }}>
              {x}
            </span>
            <span className="dp pb-2 text-xl">XP</span>
            <span className="ml-1 pb-2">
              <RankBadge />
            </span>
          </div>
          <XpBar />
          <p className="mt-2 text-sm">
            {nx ? (
              <>
                Encore <b>{nx[0] - x} XP</b> pour devenir <b>{nx[1]}</b>.
              </>
            ) : (
              'Tu es Certifié.'
            )}
          </p>
          {B.length ? (
            <>
              <p className="mut mt-4 mb-1.5 text-xs">Badges obtenus : {B.length}</p>
              <div className="flex flex-wrap gap-1.5">
                {B.slice(0, 6).map(b => (
                  <span key={b.t} className="bdg">
                    {b.t}
                  </span>
                ))}
              </div>
            </>
          ) : null}
          <button className="lnk mt-3 text-sm" onClick={() => tab('x')}>
            Voir mes références →
          </button>
        </aside>
        <section>
          <h3 className="mb-1 text-lg font-bold">Activité récente</h3>
          <ul>
            {st.g.slice(0, 4).map(([d, t], i) => (
              <li key={i} className="py-2.5 text-sm" style={{ borderBottom: '1px solid var(--line)' }}>
                <time className="mut meta block text-xs">{d}</time>
                {t}
              </li>
            ))}
            {st.g.length ? null : (
              <li className="mut py-3 text-sm">
                Rien pour l’instant. Écoute, note ou commente pour remplir ton journal.
              </li>
            )}
          </ul>
          <button className="lnk mt-3 text-sm" onClick={() => tab('j')}>
            Tout le journal →
          </button>
        </section>
      </div>
    </div>
  );
}

/** Mon récap, façon « Wrapped » : calculé à partir de mes notes. */
function Recap() {
  const { st } = useApp();
  const R = recapOf(st.r);
  if (!R.total)
    return <Empty title="Pas encore de récap">Note un album ou un son : ton récap se remplit tout seul.</Empty>;
  const chiffres = [
    [R.albums, R.albums > 1 ? 'albums notés' : 'album noté'],
    [R.sons, R.sons > 1 ? 'sons notés' : 'son noté'],
    [fmt(R.moyenne), 'moyenne sur 5'],
  ];
  return (
    <div className="max-w-2xl space-y-8">
      <dl className="pn rc grid grid-cols-3 gap-2 text-center">
        {chiffres.map(([n, t]) => (
          <div key={t} className="flex flex-col-reverse justify-end">
            <dt className="mut text-xs sm:text-sm">{t}</dt>
            <dd className="dp num" style={{ fontSize: '2.4rem', lineHeight: 1.15, color: 'var(--ot)' }}>
              {n}
            </dd>
          </div>
        ))}
      </dl>
      <section>
        <h3 className="mb-1 text-lg font-bold">
          {R.artistes.length > 1 ? 'Tes artistes les plus notés' : 'Ton artiste le plus noté'}
        </h3>
        <ol>
          {R.artistes.map((x, i) => (
            <li key={x.id} className="rkr">
              <span className="n">{i + 1}</span>
              <span className="min-w-0 truncate font-semibold">
                <ArtistLink name={x.nom} />
              </span>
              <span className="mut text-right text-xs">
                <span className="meta">{x.n}</span> {x.n > 1 ? 'notes' : 'note'} ·{' '}
                <span className="meta">{fmt(x.moyenne)}</span>
              </span>
            </li>
          ))}
        </ol>
      </section>
      <section>
        <h3 className="mb-3 text-lg font-bold">
          {R.meilleurs.length > 1 ? 'Tes meilleurs albums' : 'Ton meilleur album'}
        </h3>
        {R.meilleurs.length ? (
          <div className="grid grid-cols-3 gap-x-3 gap-y-6 sm:gap-x-5">
            {R.meilleurs.map(k => (
              <KeyTile
                key={k}
                k={k}
                noFav
                extra={
                  <div className="mt-1">
                    <Vin v={st.r[k]} z=".85rem" />
                  </div>
                }
              />
            ))}
          </div>
        ) : (
          <p className="mut text-sm">Tu n’as noté que des sons : note un album pour le voir ici.</p>
        )}
      </section>
    </div>
  );
}

/** Pseudo modifiable : validé à la sortie du champ ou avec Entrée. */
function Pseudo() {
  const { st, dispatch } = useApp();
  const [v, setV] = useState(st.me);
  const commit = () => {
    const name = v.replace(/^@/, '').trim().slice(0, 14) || 'toi';
    setV(name);
    dispatch({ type: 'setMe', name });
  };
  return (
    <div className="flex w-60 max-w-full items-center">
      <span className="dp text-3xl sm:text-4xl">@</span>
      <input
        id="ps"
        value={v}
        maxLength={14}
        onChange={e => setV(e.target.value)}
        onBlur={commit}
        onKeyDown={e => e.key === 'Enter' && e.currentTarget.blur()}
        className="dp min-w-0 flex-1 bg-transparent text-3xl outline-none sm:text-4xl"
        style={{ color: 'inherit' }}
      />
    </div>
  );
}

export default function Profile() {
  const { st, dispatch } = useApp();
  const nav = useNav();
  const fv = keysOf(st, 'f').reverse(),
    qs = keysOf(st, 'q').reverse(),
    ls = keysOf(st, 'l').reverse(),
    rt = keysOf(st, 'r').reverse(),
    pk = keysOf(st, 'pr'),
    le = EDA(st).filter(e => st.el[e.id] || e.u === '*'),
    T = [
      ['a', 'Aperçu'],
      ['w', 'Récap'],
      ['f', 'Favoris', fv.length],
      ['l', 'Écoutés', ls.length],
      ['q', 'Ma liste', qs.length],
      ['p', 'Punchlines', pk.length],
      ['e', 'Edits', le.length],
      ['z', 'Propositions', st.prop.ann.length + st.prop.pl.length],
      ['x', 'Références', st.xp + ' XP'],
      ['j', 'Journal', st.g.length],
    ];
  let body = null;
  if (st.tab === 'a') body = <Overview rt={rt} fv={fv} />;
  if (st.tab === 'w') body = <Recap />;
  if (st.tab === 'f')
    body = (
      <KeyList
        keys={fv}
        none={
          <Empty title="Aucun favori pour l’instant">
            Appuie sur « Ajouter aux favoris » sur la page d’un album ou d’un son : il apparaît ici tout de suite.
          </Empty>
        }
      />
    );
  if (st.tab === 'l')
    body = (
      <KeyList
        keys={ls}
        none={
          <Empty title="Rien d’écouté pour l’instant">
            Note un album ou un son, ou marque-le « écouté » pour le retrouver ici.
          </Empty>
        }
        extra={k => (
          <div className="mt-1">
            <RateRow k={k} z="1.25rem" />
          </div>
        )}
      />
    );
  if (st.tab === 'q')
    body = (
      <KeyList
        keys={qs}
        none={
          <Empty title="Ta liste est vide">
            Appuie sur « Liste » sur la page d’un album ou d’un son pour le garder de côté.
          </Empty>
        }
      />
    );
  if (st.tab === 'p')
    body = pk.length ? (
      <ul className="max-w-2xl space-y-5">
        {pk.map(k => (
          <li key={k}>
            <button
              className="lyr block text-left"
              style={{ fontSize: '1.1rem', lineHeight: 1.6 }}
              onClick={() => nav({ v: 'tr', s: O[k], k })}
            >
              <Hb k={k} />
            </button>
            <span className="mut mt-1 block text-xs">{S[O[k]].t}</span>
            <Vin v={st.pr[k]} z="1.2rem" />
          </li>
        ))}
      </ul>
    ) : (
      <Empty title="Aucune punchline notée">Ouvre une punchline et mets-lui une note avec les vinyles.</Empty>
    );
  if (st.tab === 'e')
    body = le.length ? (
      <EdGrid edits={le} />
    ) : (
      <Empty title="Aucun edit">Aime un edit ou poste le tien : il apparaît ici.</Empty>
    );
  if (st.tab === 'z') body = <ProposalsTab />;
  if (st.tab === 'x') body = <Refs />;
  if (st.tab === 'j')
    body = (
      <ul className="max-w-2xl">
        {st.g.map(([d, t], i) => (
          <li key={i} className="flex gap-4 py-2.5 text-sm" style={{ borderBottom: '1px solid var(--line)' }}>
            <time className="mut w-24 shrink-0">{d}</time>
            <span className="min-w-0">{t}</span>
          </li>
        ))}
        {st.g.length ? null : (
          <li className="mut py-3 text-sm">Ton journal est vide. Écoute, note ou commente pour le remplir.</li>
        )}
      </ul>
    );

  const stats = [
    [nbAlbums(ls), 'album écouté', 'albums écoutés'],
    [ls.length - nbAlbums(ls), 'son écouté', 'sons écoutés'],
    [rt.length, 'note', 'notes'],
    [fv.length, 'favori', 'favoris'],
    [pk.length, 'punchline notée', 'punchlines notées'],
    [le.length, 'edit', 'edits'],
  ];
  return (
    <>
      <section className="flex items-center gap-4 sm:gap-5">
        <div className="av pfa">{st.me.slice(0, 2).toUpperCase()}</div>
        <div className="min-w-0">
          <label htmlFor="ps" className="mut text-sm max-sm:sr-only">
            Pseudo
          </label>
          <Pseudo key={st.me} />
          <p className="flex flex-wrap items-center gap-2 sm:mt-1">
            <RankBadge />
            <button className="lnk text-sm" onClick={() => dispatch({ type: 'set', patch: { tab: 'x' } })}>
              {st.xp} XP
            </button>
          </p>
        </div>
      </section>
      <PrestigePanel />
      <div
        className="my-3 grid grid-cols-3 gap-x-4 gap-y-2 py-2.5 sm:my-6 sm:grid-cols-6 sm:gap-4 sm:py-5"
        style={{ borderBlock: '1px solid var(--line)' }}
      >
        {stats.map(([n, s, p]) => (
          <div key={s}>
            <div className="dp num pfn" style={{ color: 'var(--ot)' }}>
              {n}
            </div>
            <div className="mut text-xs sm:text-sm">{n > 1 ? p : s}</div>
          </div>
        ))}
      </div>
      <div
        className="mb-4 flex overflow-x-auto sm:mb-6"
        style={{ borderBottom: '1px solid var(--line)' }}
        role="tablist"
      >
        {T.map(([k, t, n]) => (
          <button
            key={k}
            className={'tab' + (st.tab === k ? ' on' : '')}
            role="tab"
            aria-selected={st.tab === k}
            onClick={() => dispatch({ type: 'set', patch: { tab: k } })}
          >
            {t}
            {n != null ? (
              <>
                {' '}
                <span className="mut text-xs">{n}</span>
              </>
            ) : null}
          </button>
        ))}
      </div>
      {body}
    </>
  );
}
