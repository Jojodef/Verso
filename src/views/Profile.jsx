/* Profil : l'identité, le disque de palier en 3D et les chiffres clés, puis cinq rubriques. `st.tab` dit laquelle, et
   laquelle de ses pages (GROUPS) : toute l'app peut y mener par `nav({ v: 'prof', tab: 'f' })`. */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { S, O, RK, XP } from '../data/index.js';
import { rename } from '../lib/social.js';
import { fmt } from '../lib/format.js';
import { useApp } from '../store/AppContext.jsx';
import { useNav } from '../store/useNav.js';
import { useSocial } from '../store/useSocial.js';
import { EDA, badges, keysOf, nm, rk } from '../store/selectors.js';
import { vinylOf } from '../store/prestige.js';
import { recapOf } from '../store/recap.js';
import { PSEUDO, cleanPseudo, friendsOf, receivedOf } from '../store/social.js';
import { NOTRI, trier } from '../store/notes.js';
import { SLOTS, bestOf } from '../store/studio.js';
import ArtistLink from '../components/ArtistLink.jsx';
import { EdGrid } from '../components/cards/EdCard.jsx';
import KeyTile from '../components/cards/KeyTile.jsx';
import { NoteRow } from '../components/cards/SongRow.jsx';
import { Rules } from '../components/Prestige.jsx';
import { NotesApercu } from '../components/NotesList.jsx';
import { ProposalsTab } from '../components/Proposals.jsx';
import ScrollTabs from '../components/ScrollTabs.jsx';
import Trophy from '../components/Trophy.jsx';
import Feed from '../components/social/Feed.jsx';
import Lists from '../components/social/Lists.jsx';
import { Avatar, Bdg, Empty, Hb } from '../components/ui/Media.jsx';
import Icon from '../components/ui/Icon.jsx';
import MaDate from '../components/ui/NoteDate.jsx';
import { RateRow, Vin } from '../components/ui/Vinyl.jsx';

const nbAlbums = a => a.filter(k => k[0] === 'a').length;

/** Les cinq rubriques et leurs pages : [clé, nom, [[clé de st.tab, nom], …]]. */
const GROUPS = [
  ['a', 'Aperçu', [['a', 'Aperçu']]],
  [
    'n',
    'Notes & avis',
    [
      ['r', 'Notes'],
      ['v', 'Avis'],
    ],
  ],
  [
    'c',
    'Collections',
    [
      ['f', 'Favoris'],
      ['q', 'Ma liste'],
      ['n', 'À noter'],
      ['l', 'Écoutés'],
      ['m', 'Mes listes'],
      ['e', 'Edits'],
    ],
  ],
  [
    'u',
    'Punchlines',
    [
      ['p', 'Notées'],
      ['z', 'Proposées'],
    ],
  ],
  [
    'w',
    'Récap',
    [
      ['w', 'Récap'],
      ['x', 'XP & badges'],
      ['j', 'Journal'],
    ],
  ],
];

/** Favoris, écoutés ou liste d'envies en liste compacte, filtrable Tout / Albums / Sons. */
function KeyList({ keys, none, extra }) {
  const { st, dispatch } = useApp();
  if (!keys.length) return none;
  const L = st.pk === 'all' ? keys : keys.filter(k => k[0] === st.pk);
  return (
    <>
      <div className="pf-fs" role="group" aria-label="Albums ou sons">
        {[
          ['all', 'Tout', keys.length],
          ['a', 'Albums', nbAlbums(keys)],
          ['s', 'Sons', keys.length - nbAlbums(keys)],
        ].map(([f, t, n]) => (
          <button
            key={f}
            className={'pf-f' + (st.pk === f ? ' on' : '')}
            onClick={() => dispatch({ type: 'set', patch: { pk: f } })}
            aria-pressed={st.pk === f}
          >
            {t} <span className="meta opacity-70">{n}</span>
          </button>
        ))}
      </div>
      {L.length ? (
        <ul className="slist">
          {L.map(k => (
            <NoteRow key={k} k={k}>
              {extra ? extra(k) : null}
            </NoteRow>
          ))}
        </ul>
      ) : (
        <Empty title="Rien dans ce filtre">Passe sur « Tout » pour tout revoir.</Empty>
      )}
    </>
  );
}

/** Ce que je viens de noter reste un instant (ms) : on voit la note, et un second appui ne tombe pas sur la ligne suivante. */
const SURSIS = 700;

/** « À noter » : une note posée ici (ou ailleurs) retire la ligne. */
function ANoter() {
  const { st, dispatch } = useApp();
  const keys = keysOf(st, 'n').reverse();
  const [vus, setVus] = useState(keys);
  // les lignes affichées : les marques d'aujourd'hui, et à leur place celles qu'on vient de noter
  const partis = vus.filter(k => !st.n[k] && st.r[k]);
  const montres = [...new Set([...vus.filter(k => st.n[k] || st.r[k]), ...keys])];
  const cle = keys.join(' ');
  useEffect(() => {
    const t = setTimeout(() => setVus(cle ? cle.split(' ') : []), partis.length ? SURSIS : 0);
    return () => clearTimeout(t);
  }, [cle, partis.length]);
  return (
    <KeyList
      keys={montres}
      none={
        <Empty title="Rien à noter pour l’instant">
          Sur la page d’un album ou d’un son, appuie sur « À noter » : il t’attend ici.
        </Empty>
      }
      extra={k => (
        <div className="mt-1">
          <RateRow k={k} z="1.6rem" />
          <button
            className="lnk text-xs"
            onClick={() => dispatch({ type: 'tg', m: 'n', key: k })}
            aria-label={`Retirer « ${nm(k)} » de « À noter »`}
            disabled={!st.n[k]}
          >
            Retirer
          </button>
        </div>
      )}
    />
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
          {s.ed > 1 ? 's' : ''} · {Object.values(st.sr).filter(x => x.text).length} avis · {s.req} demande
          {s.req > 1 ? 's' : ''} d’explication
        </p>
      </section>
      <section className="min-w-0 md:col-span-2">
        <h3 className="font-bold">Ton disque de collection</h3>
        <Rules />
      </section>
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
        <h3 className="mb-1 text-lg font-bold">Tes mieux notés</h3>
        <ul className="slist">
          {bestOf(st)
            .slice(0, SLOTS)
            .map(k => (
              <NoteRow key={k} k={k} />
            ))}
        </ul>
      </section>
    </div>
  );
}

/** Un bloc de l'aperçu : titre, contenu, et le lien vers la suite. */
function Block({ title, to, onTo, children }) {
  return (
    <section className="min-w-0">
      <div className="mb-3 flex items-end gap-3">
        <h2 className="sec-h">{title}</h2>
        <button type="button" className="lnk ml-auto text-sm" onClick={onTo}>
          {to}
        </button>
      </div>
      {children}
    </section>
  );
}

function Overview({ rt, fv }) {
  const { st, dispatch } = useApp();
  const nav = useNav();
  const tab = t => dispatch({ type: 'set', patch: { tab: t } });
  return (
    <div className="grid gap-x-12 gap-y-10 lg:grid-cols-2">
      <Block title="Dernières notes" to="Toutes mes notes" onTo={() => nav({ v: 'notes', vn: 'r' })}>
        {rt.length ? (
          <ul className="slist un">
            {trier(st, rt, NOTRI)
              .slice(0, 5)
              .map(k => (
                <NoteRow key={k} k={k} />
              ))}
          </ul>
        ) : (
          <Empty
            title="Aucune note pour l’instant"
            action={
              <button className="btn s" onClick={() => nav({ v: 'home' })}>
                Trouver un disque
              </button>
            }
          >
            Note un album ou un son : il apparaît ici.
          </Empty>
        )}
      </Block>
      <Block title="Favoris" to="Tous mes favoris" onTo={() => tab('f')}>
        {fv.length ? (
          <div className="grid grid-cols-3 gap-x-4 gap-y-6">
            {fv.slice(0, fv.length < 6 ? 3 : 6).map(k => (
              <KeyTile key={k} k={k} />
            ))}
          </div>
        ) : (
          <Empty title="Aucun favori">Appuie sur le cœur d’un album ou d’un son.</Empty>
        )}
      </Block>
      {st.user && st.so.rel ? (
        <div className="min-w-0 lg:col-span-2">
          <Block title="Chez tes amis" to="Tout le fil" onTo={() => nav({ v: 'am', am: 'fil' })}>
            <div className="max-w-2xl">
              <Feed
                max={3}
                none={
                  <p className="mut text-sm">
                    Pas encore d’ami ici.{' '}
                    <button className="lnk" onClick={() => nav({ v: 'am', am: 'amis' })}>
                      Chercher un membre
                    </button>
                  </p>
                }
              />
            </div>
          </Block>
        </div>
      ) : null}
    </div>
  );
}

/** Pseudo : lu, puis modifiable avec le crayon. Avec un compte, il change pour tout le monde. */
function Pseudo() {
  const { st, dispatch } = useApp();
  const { act, busy } = useSocial();
  const [v, setV] = useState(null), // null : on ne modifie pas
    [err, setErr] = useState('');
  const save = async e => {
    e.preventDefault();
    const name = cleanPseudo(v);
    if (name === st.me || !name) return setV(null);
    if (!PSEUDO.test(name)) return setErr('Entre 3 et 20 caractères : lettres sans accent, chiffres ou _.');
    if (st.user && !(await act(uid => rename(uid, name), { done: 'Pseudo changé' }))) return;
    dispatch({ type: 'setMe', name });
    setV(null);
  };
  if (v === null)
    return (
      <h1 className="pf-me">
        <span>@{st.me}</span>
        <button
          type="button"
          className="so-act"
          aria-label="Modifier mon pseudo"
          onClick={() => {
            setErr('');
            setV(st.me);
          }}
        >
          <Icon n="cr" size={16} />
        </button>
      </h1>
    );
  return (
    <form onSubmit={save} className="pf-ed">
      <label htmlFor="ps" className="sr-only">
        Mon pseudo
      </label>
      <input
        id="ps"
        className="fi"
        value={v}
        maxLength={20}
        autoFocus
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        onChange={e => {
          setV(e.target.value);
          setErr('');
        }}
        onKeyDown={e => {
          if (e.key !== 'Escape') return;
          e.stopPropagation();
          setV(null);
        }}
      />
      <button className="btn s" disabled={busy}>
        OK
      </button>
      {err ? (
        <p className="w-full text-xs text-err" role="alert">
          {err}
        </p>
      ) : null}
    </form>
  );
}

/** La barre des rubriques reste sous l'en-tête pendant qu'on fait défiler. Changer de rubrique alors qu'elle est collée
    ramène au début de la rubrique choisie, et pas au milieu. */
function Rubriques({ tab, current, onPick }) {
  const repere = useRef(null),
    remonter = useRef(false);
  // hauteur de l'en-tête (elle change avec la largeur) : la barre se colle dessous
  useEffect(() => {
    const hd = document.querySelector('.hd');
    if (!hd) return;
    const ro = new ResizeObserver(() => document.documentElement.style.setProperty('--hd', hd.offsetHeight + 'px'));
    ro.observe(hd);
    return () => ro.disconnect();
  }, []);
  useLayoutEffect(() => {
    if (!remonter.current) return;
    remonter.current = false;
    repere.current.scrollIntoView();
  }, [tab]);
  const choisir = k => {
    if (k === current) return;
    const haut = document.querySelector('.hd')?.getBoundingClientRect().bottom || 0;
    remonter.current = repere.current.getBoundingClientRect().top < haut;
    onPick(k);
  };
  return (
    <>
      <div ref={repere} className="pf-repere" aria-hidden="true" />
      <div className="pf-nav">
        <ScrollTabs
          label="Rubriques du profil"
          tabs={GROUPS.map(([k, t]) => [
            k,
            k === 'n' ? (
              <>
                Notes<span className="max-[359px]:sr-only"> &amp; avis</span>
              </>
            ) : (
              t
            ),
          ])}
          current={current}
          onPick={choisir}
        />
      </div>
    </>
  );
}

/** En-tête : qui je suis, où j'en suis, et les deux endroits où aller. */
function Head({ rt, fv }) {
  const { st, dispatch } = useApp();
  const nav = useNav();
  const r = vinylOf(st),
    asks = receivedOf(st).length,
    avis = Object.values(st.sr).filter(x => x.text).length,
    tab = t => dispatch({ type: 'set', patch: { tab: t } });
  const s = n => (n > 1 ? 's' : '');
  const stats = [
    ['r', rt.length, 'note' + s(rt.length)],
    ['v', avis, 'avis'],
    ['f', fv.length, 'favori' + s(fv.length)],
    ['am', st.so.rel ? friendsOf(st).length : '–', 'ami' + s(friendsOf(st).length)],
  ];
  return (
    <section className="pn pf-h" aria-label="Mon profil">
      <div className="pf-id">
        <Avatar u={st.me} z="3.25rem" />
        <div className="min-w-0 flex-1">
          <Pseudo />
          {st.user ? null : <p className="mut text-sm">Sans compte : rien n’est gardé</p>}
        </div>
      </div>

      <div className="pf-tr">
        <Trophy key={r.tier[1]} tier={r.tier} name={'@' + st.me} />
        <div className="min-w-0 flex-1">
          <h2 className="pf-ti">{r.tier[2]}</h2>
          <div
            className="bar mt-2"
            role="progressbar"
            aria-valuenow={r.xp}
            aria-valuemin={r.tier[0]}
            aria-valuemax={r.next ? r.next[0] : r.xp}
            aria-label={r.next ? 'Progression vers ' + r.next[2] : 'Dernier palier atteint'}
          >
            <i style={{ width: r.pct + '%' }} />
          </div>
          <p className="mt-2 text-sm">
            <b className="num">{r.xp}</b> XP
            <span className="mut">
              {r.next ? ` · encore ${r.next[0] - r.xp} pour le ${r.next[2]}` : ' · dernier palier atteint'}
            </span>
          </p>
          <p className="so-acts">
            <button type="button" className="so-act" onClick={() => dispatch({ type: 'cco' })}>
              <Icon n="sh" size={15} />
              Partager
            </button>
            <button type="button" className="so-act" onClick={() => tab('x')}>
              Règles
            </button>
          </p>
        </div>
      </div>

      <ul className="pf-st">
        {stats.map(([k, n, label]) => (
          <li key={k}>
            <button type="button" onClick={() => (k === 'am' ? nav({ v: 'am', am: 'amis' }) : tab(k))}>
              <b className="num">{n}</b>
              <span>{label}</span>
            </button>
          </li>
        ))}
      </ul>

      <div className="pf-go">
        <button type="button" className="btn" onClick={() => nav({ v: 'am', am: asks ? 'demandes' : 'fil' })}>
          <Icon n="am" size={17} />
          Mes amis
          {asks ? (
            <span className="so-nb" aria-label={`${asks} demande${s(asks)} en attente`}>
              {asks}
            </span>
          ) : null}
        </button>
        <button type="button" className="btn o" onClick={() => nav({ v: 'dq' })}>
          <Icon n="tt" size={17} />
          Mon Disquaire
        </button>
      </div>
    </section>
  );
}

export default function Profile() {
  const { st, dispatch } = useApp();
  const nav = useNav();
  const fv = keysOf(st, 'f').reverse(),
    rt = keysOf(st, 'r').reverse(),
    pk = keysOf(st, 'pr'),
    le = EDA(st).filter(e => st.el[e.id] || e.u === '*'),
    aNoter = keysOf(st, 'n').length;
  const g = GROUPS.find(x => x[2].some(p => p[0] === st.tab)) || GROUPS[0],
    page = g[2].some(p => p[0] === st.tab) ? st.tab : 'a';
  const go = tab => dispatch({ type: 'set', patch: { tab } });

  const body = {
    a: () => <Overview rt={rt} fv={fv} />,
    r: () => <NotesApercu vue="r" />,
    v: () => <NotesApercu vue="v" />,
    f: () => (
      <KeyList
        keys={fv}
        none={
          <Empty title="Aucun favori pour l’instant">
            Appuie sur « Ajouter aux favoris » sur la page d’un album ou d’un son : il apparaît ici tout de suite.
          </Empty>
        }
      />
    ),
    l: () => (
      <KeyList
        keys={keysOf(st, 'l').reverse()}
        none={
          <Empty title="Rien d’écouté pour l’instant">
            Note un album ou un son, ou marque-le « écouté » pour le retrouver ici.
          </Empty>
        }
        extra={k => (
          <div className="mt-1">
            <RateRow k={k} z="1.15rem" />
            <MaDate k={k} className="srow-d" />
          </div>
        )}
      />
    ),
    q: () => (
      <KeyList
        keys={keysOf(st, 'q').reverse()}
        none={
          <Empty title="Ta liste est vide">
            Appuie sur « Liste » sur la page d’un album ou d’un son pour le garder de côté.
          </Empty>
        }
      />
    ),
    n: () => <ANoter />,
    m: () => <Lists uid={st.user?.id} mine />,
    e: () =>
      le.length ? (
        <EdGrid edits={le} />
      ) : (
        <Empty title="Aucun edit">Aime un edit ou poste le tien : il apparaît ici.</Empty>
      ),
    p: () =>
      pk.length ? (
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
      ),
    z: () => <ProposalsTab />,
    w: () => <Recap />,
    x: () => <Refs />,
    j: () => (
      <ul className="max-w-2xl">
        {st.g.map(([d, t], i) => (
          <li key={i} className="flex gap-4 border-b border-line py-2.5 text-sm">
            <time className="mut w-24 shrink-0">{d}</time>
            <span className="min-w-0">{t}</span>
          </li>
        ))}
        {st.g.length ? null : (
          <li className="mut py-3 text-sm">Ton journal est vide. Écoute, note ou commente pour le remplir.</li>
        )}
      </ul>
    ),
  };
  return (
    <>
      <Head rt={rt} fv={fv} />
      <Rubriques tab={st.tab} current={g[0]} onPick={k => go(GROUPS.find(x => x[0] === k)[2][0][0])} />
      {g[2].length > 1 ? (
        <div className="pf-sub" role="group" aria-label={g[1]}>
          {g[2].map(([k, t]) => (
            <button key={k} type="button" aria-pressed={page === k} onClick={() => go(k)}>
              {t}
              {k === 'n' && aNoter ? <span className="meta ml-1 opacity-70">{aNoter}</span> : null}
            </button>
          ))}
        </div>
      ) : null}
      {body[page]()}
    </>
  );
}
