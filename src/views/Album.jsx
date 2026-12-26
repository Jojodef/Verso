/* Fiche album : note, lecteur 30 s, tracklist avec punchlines, edits de la communauté, avis. */
import { useState } from 'react';
import { AL, ARTISTES, S, P, XP, artistIdsOf, artistLine, artistNamesOf, isSolo, typeOf } from '../data/index.js';
import { cap, cut, durT, fmt } from '../lib/format.js';
import { ceDisque, leDisque, titres } from '../lib/kind.js';
import { ArtistLinks } from '../components/ArtistLink.jsx';
import { MediaBadges } from '../components/Listen.jsx';
import { mediaOf } from '../lib/media.js';
import { albumAccent } from '../lib/accent.js';
import { useApp } from '../store/AppContext.jsx';
import { usePlayer, useTime } from '../store/PlayerContext.jsx';
import { useNav } from '../store/useNav.js';
import { isPropKey } from '../store/proposals.js';
import { EDA, explList, getA, myReview, propOf, songsWithPl } from '../store/selectors.js';
import { EdGrid } from '../components/cards/EdCard.jsx';
import { Upvote } from '../components/cards/StoryCard.jsx';
import { PropVote, Report, Valid } from '../components/Proposals.jsx';
import { SpecBadge } from '../components/Prestige.jsx';
import MiniPlayer from '../components/MiniPlayer.jsx';
import { useReviews } from '../components/social/MemberReviews.jsx';
import ReviewCard from '../components/social/ReviewCard.jsx';
import ShareButton from '../components/ui/ShareButton.jsx';
import { useLongPress } from '../components/inspector/useLongPress.js';
import { CertTag, DetailHero, DetailStats, DetailTitle, FavTag, RateBar } from '../components/DetailParts.jsx';
import Icon from '../components/ui/Icon.jsx';
import { Avatar, Bdg, Empty, Hb, Wf } from '../components/ui/Media.jsx';
import { Vin } from '../components/ui/Vinyl.jsx';

/** Aperçu d'une punchline proposée dans la tracklist. */
function TpiProp({ k, j }) {
  const { st, dispatch } = useApp();
  const p = propOf(st, k),
    top = explList(st, k)[0];
  return (
    <div className="tpi">
      <span className="n">{j + 1}</span>
      <div className="min-w-0">
        <p className="q">{p.line}</p>
        <p className="e">{top ? cut(top.text, 130) : 'Pas encore d’explication : dis ce que la ligne veut dire.'}</p>
        <p className="e flex flex-wrap items-center gap-x-2">
          <Valid id={p.id} />
          <span>
            par <b>@{p.u || st.me}</b>
          </span>
          {p.u ? <Report id={p.id} /> : null}
        </p>
        <div className="ac">
          {/* pas de vote tant qu'elle n'est pas publiée : sans compte, la sienne reste sur l'appareil */}
          {p.u || st.user ? <PropVote p={p} /> : null}
          <button className="sb" onClick={() => dispatch({ type: 'openDr', k })}>
            <Icon n={top ? 'e' : 'pl'} size={15} />
            {top ? 'Lire l’explication' : 'Expliquer'}
          </button>
          <button className="sb hot" onClick={() => dispatch({ type: 'sty', k })}>
            <Icon n="im" size={15} />
            Créer un visuel
          </button>
        </div>
      </div>
    </div>
  );
}

/** Aperçu d'une punchline du catalogue dans la tracklist. */
function Tpi({ k, j }) {
  const { st, dispatch } = useApp();
  const A = getA(st, k);
  if (!A.e)
    return (
      <div className="tpi">
        <span className="n">{j + 1}</span>
        <div className="min-w-0">
          <p className="q">
            <span className="ask" style={{ pointerEvents: 'none' }} data-q={A.q}>
              {P[k]}
            </span>
          </p>
          <p className="e">
            À décrypter · {A.q} demande{A.q > 1 ? 's' : ''}. Tu peux l’expliquer ?
          </p>
          <div className="ac">
            <button className="sb hot" onClick={() => dispatch({ type: 'openDr', k })}>
              Expliquer · +{XP.txt + XP.bty} XP
            </button>
            <button className="sb" onClick={() => dispatch({ type: 'sty', k })}>
              <Icon n="im" size={15} />
              Créer un visuel
            </button>
          </div>
        </div>
      </div>
    );
  return (
    <div className="tpi">
      <span className="n">{j + 1}</span>
      <div className="min-w-0">
        <p className="q">
          <Hb k={k} />
        </p>
        <p className="e">{cut(A.e, 130)}</p>
        <div className="ac">
          <Upvote k={k} />
          {A.vid ? <span className="src">{A.vid.src}</span> : null}
          <button className="sb" onClick={() => dispatch({ type: 'openDr', k })}>
            <Icon n="e" size={15} />
            Lire l’explication
          </button>
          <button className="sb hot" onClick={() => dispatch({ type: 'sty', k })}>
            <Icon n="im" size={15} />
            Créer un visuel
          </button>
        </div>
      </div>
    </div>
  );
}

/** Forme d'onde de la ligne (colorée au fil de la lecture quand elle est en cours). */
function RowWave({ id, cur, d }) {
  const t = useTime(cur);
  return (
    <span className="wfc" aria-hidden="true" style={cur ? { '--p': Math.min(100, (t / d) * 100) + '%' } : undefined}>
      <Wf id={id} n={24} cls="wfr" />
    </span>
  );
}

/** « Titre (feat. X) » → ['Titre', '(feat. X)'] : la mention entre parenthèses passe sous le titre, en gris plus doux. */
const splitTitle = t => {
  const m = /^(.*?)\s*([([][^()[\]]*[)\]])$/.exec(t);
  return m && m[1] ? [m[1], m[2]] : [t, ''];
};

/** keys : les punchlines du son (catalogue et proposées, 3 au plus). */
function TrackRow({ t, i, keys }) {
  const { st, dispatch } = useApp();
  const nav = useNav();
  const { p, toggle } = usePlayer();
  const s = S[t],
    k = 's:' + t,
    cur = p.s === t,
    n = keys.length,
    media = mediaOf(s),
    r = st.r[k] || 0,
    review = !!st.sr[k]?.text,
    [main, mention] = splitTitle(s.t),
    sub = [mention, isSolo(t) && `Solo · ${artistLine(t)}`].filter(Boolean).join(' · '),
    open = !!st.ex[t] && n > 0;
  return (
    <li className="tli" id={`t-${t}`}>
      <div
        className={'trk' + (cur ? ' cur' : '') + (cur && p.on ? ' run' : '') + (cur && p.st === 'load' ? ' ld' : '')}
        // clic sur la ligne (hors boutons) : ouvre la fiche du son
        onClick={e => {
          if (!e.target.closest('button, a, [role="button"], [data-no-nav]')) nav({ v: 'tr', s: t });
        }}
      >
        <span className="tn" aria-hidden="true">
          {String(i + 1).padStart(2, '0')}
        </span>
        <button
          className="pb2"
          onClick={() => toggle(t)}
          aria-label={cur && p.on ? `${s.t} : mettre en pause` : `${s.t} : écouter l’extrait officiel de 30 secondes`}
          aria-busy={cur && p.st === 'load'}
        >
          <span className="ip">
            <Icon n="p" fill size={16} />
          </span>
          <span className="iq">
            <Icon n="q" fill size={16} />
          </span>
        </button>
        <div className="tt">
          <b>
            <button
              className="tlk"
              onClick={() => nav({ v: 'tr', s: t })}
              title="Ouvrir la fiche du son"
              aria-label={s.t}
            >
              {main}
            </button>
            <MediaBadges id={t} className="ml-2" />
            <span className="eq" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
          </b>
          {sub ? <span className="tsub">{sub}</span> : null}
          {cur && p.tap ? (
            <span className="tna" role="status">
              Extrait prêt : appuie encore une fois sur lecture
            </span>
          ) : null}
          {cur && (p.st === 'none' || p.st === 'err') ? (
            <span className="tna" role="status">
              {p.st === 'none' ? 'Extrait indisponible' : 'Extrait injoignable · réessaie'}
              {p.st === 'none' && (media.yt || media.sc) ? (
                <>
                  {' · '}
                  <button
                    className="lnk"
                    onClick={() => dispatch({ type: 'lpo', s: t, src: media.yt ? 'yt' : 'sc' })}
                    aria-controls="lpn"
                  >
                    {media.yt ? 'Voir le clip' : 'Écouter l’exclu'}
                  </button>
                </>
              ) : null}
            </span>
          ) : null}
        </div>
        <div className="acts">
          {/* pastille de notation : un clic ouvre « Noter · Donner mon avis » (note, date, avis, coup de cœur) */}
          <button
            className={'rpill' + (r ? ' on' : '')}
            onClick={e => {
              e.stopPropagation();
              dispatch({ type: 'rvo', s: t });
            }}
            aria-haspopup="dialog"
            aria-label={
              (r ? `${s.t} : ta note est ${fmt(r)} sur 5` : `Noter ${s.t}`) +
              (review ? ', avec ton avis' : '') +
              ' · ouvrir la fenêtre de notation'
            }
          >
            <Vin v={r} z="1rem" />
            {r ? <b className="rl num">{fmt(r)}</b> : <span className="rl">Noter</span>}
            {review ? (
              <span className="rv" title="Tu as écrit un avis" aria-hidden="true">
                <Icon n="c" size={14} fill />
              </span>
            ) : null}
          </button>
          {n ? (
            <button
              className="plb"
              onClick={e => {
                e.stopPropagation();
                dispatch({ type: 'set', patch: { ex: { ...st.ex, [t]: !st.ex[t] } } });
              }}
              aria-expanded={open}
              aria-controls={`x-${t}`}
            >
              {n} punchline{n > 1 ? 's' : ''}
              <Icon n="ch" size={13} />
            </button>
          ) : (
            <button
              className="plb add"
              onClick={e => {
                e.stopPropagation();
                dispatch({ type: 'pfo', s: t });
              }}
              aria-label={`Proposer une punchline pour ${s.t}`}
            >
              <Icon n="pl" size={13} />
              Punchline
            </button>
          )}
        </div>
        <RowWave id={t} cur={cur} d={p.d || 30} />
        <span className="du">{S[t].d}</span>
        <span className="chev" aria-hidden="true">
          <Icon n="r" size={16} />
        </span>
      </div>
      {open ? (
        <div className="tx" id={`x-${t}`}>
          {keys.map((k2, j) => (isPropKey(k2) ? <TpiProp key={k2} k={k2} j={j} /> : <Tpi key={k2} k={k2} j={j} />))}
          <button className="sb" onClick={() => dispatch({ type: 'pfo', s: t })}>
            <Icon n="pl" size={15} />
            Proposer une punchline
          </button>
        </div>
      ) : null}
    </li>
  );
}

function AlbumEdits({ id }) {
  const { st, dispatch } = useApp();
  const es = EDA(st).filter(e => e.al === id);
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <p className="mut min-w-0 flex-1 text-sm">
          Les edits TikTok, Reels et Shorts de la communauté sur {ceDisque(AL[id].kd)}.
        </p>
        <button className="btn s" onClick={() => dispatch({ type: 'npo', al: id })}>
          <Icon n="pl" size={14} />
          Poster mon edit
        </button>
      </div>
      {es.length ? (
        <EdGrid edits={es} />
      ) : (
        <Empty title="Aucun edit pour l’instant">Sois le premier à poster un edit sur {ceDisque(AL[id].kd)}.</Empty>
      )}
    </>
  );
}

/** Mon avis tant que la base ne l'a pas rendu (sans compte, ou juste écrit) : sans « feu » ni commentaires. */
function MyReview({ me, id }) {
  const { st } = useApp();
  return (
    <li className="rvw">
      <Avatar u={st.me} z="2.4rem" />
      <div className="min-w-0">
        <p className="so-line">
          <b>@{st.me}</b> <Bdg u="*" />
          <SpecBadge u="*" ar={artistNamesOf(id)} />
          {me.n ? <Vin v={me.n} z=".85rem" /> : null}
          <span className="mut text-xs">{me.d}</span>
        </p>
        <p className="so-txt mt-1.5">{me.t}</p>
        <div className="so-acts">
          <ShareButton
            avis={{ k: 'a:' + id, u: st.me, v: me.n || st.r['a:' + id] || 0, text: me.t }}
            label="Partager"
          />
        </div>
      </div>
    </li>
  );
}

/** Toutes les notes d'un album : celles des membres, et la mienne telle qu'elle est à l'écran. */
const allNotes = (st, k, got) => [
  ...(got?.notes || []).filter(x => !st.user || x.uid !== st.user.id).map(x => x.v),
  ...(st.r[k] ? [st.r[k]] : []),
];
const othersOf = (st, got) => (got?.reviews || []).filter(r => !st.user || r.uid !== st.user.id);

function AlbumReviews({ id, got }) {
  const { st, dispatch } = useApp();
  const [text, setText] = useState('');
  const [err, setErr] = useState('');
  const k = 'a:' + id;
  const me = myReview(st, id),
    uid = st.user?.id,
    // le mien, tel qu'il est à l'écran : la base peut avoir une seconde de retard
    others = othersOf(st, got),
    mine = me && uid && got?.reviews.find(r => r.uid === uid),
    all = allNotes(st, k, got),
    cnt = n => all.filter(x => Math.ceil(x) === n).length,
    mx = Math.max(1, ...[1, 2, 3, 4, 5].map(cnt));
  const publish = () => {
    const t = text.trim().slice(0, 500);
    if (t.length < 12) return setErr('Écris au moins 12 caractères.');
    setErr('');
    setText('');
    dispatch({ type: 'postReview', text: t });
  };
  return (
    <div className="grid gap-8 md:grid-cols-[minmax(0,1fr)_15rem]">
      <div className="min-w-0">
        <div className="pn rc">
          <p className="font-semibold">Écris ton avis</p>
          <p className="mut mb-2 text-xs">
            {st.r[k] ? 'Ta note : ' + cap(st.r[k]) : `Note ${leDisque(AL[id].kd)} plus haut pour l’ajouter à ton avis.`}
          </p>
          <label className="sr-only" htmlFor="rvt">
            Ton avis
          </label>
          <textarea
            id="rvt"
            className="fi"
            rows={3}
            maxLength={500}
            placeholder="Ce que tu as aimé, le titre qui reste en tête…"
            value={text}
            onChange={e => setText(e.target.value)}
          />
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <button className="btn s" onClick={publish}>
              {me ? 'Remplacer mon avis' : 'Publier l’avis'}
              {st.xe['rv:' + id] ? '' : ' · +' + XP.rv + ' XP'}
            </button>
            {err ? (
              <p className="text-sm" style={{ color: 'var(--err)' }} role="alert">
                {err}
              </p>
            ) : null}
          </div>
        </div>
        <ul className="mt-4 list-none p-0">
          {mine ? (
            <ReviewCard key={mine.id + uid} review={{ ...mine, text: me.t, v: st.r[k] || 0 }} />
          ) : me ? (
            <MyReview me={me} id={id} />
          ) : null}
          {others.map(r => (
            <ReviewCard key={r.id + uid} review={r} />
          ))}
        </ul>
      </div>
      <aside className="dist" aria-label="Répartition des notes">
        <p className="text-sm font-semibold" style={{ color: 'var(--tx)' }}>
          Répartition des notes
        </p>
        {[5, 4, 3, 2, 1].map(n => (
          <div key={n}>
            <span>{n}</span>
            <span className="bar">
              <i style={{ width: (cnt(n) / mx) * 100 + '%' }} />
            </span>
            <span>{cnt(n)}</span>
          </div>
        ))}
      </aside>
    </div>
  );
}

/** Album recensé (vrai artiste) : d'où viennent les infos, résumé de chacun de ses artistes avec sa source et sa licence. */
function ReelNote({ id }) {
  const a = AL[id];
  const bios = artistIdsOf(id).filter(x => ARTISTES[x]?.bio);
  return (
    <section className="pn rc mt-6" aria-label="Source des informations">
      <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
        Infos issues de{' '}
        <a
          className="lnk"
          href={
            a.reel.deezer
              ? 'https://www.deezer.com/album/' + a.reel.deezer
              : 'https://musicbrainz.org/release-group/' + a.reel.mbid
          }
          target="_blank"
          rel="noopener noreferrer"
        >
          {a.reel.deezer ? 'Deezer' : 'MusicBrainz'}
        </a>
      </p>
      {bios.map(x => (
        <p key={x} className="mt-2 text-sm leading-relaxed">
          {ARTISTES[x].bio.texte}{' '}
          <span className="mut text-xs">
            Source :{' '}
            <a className="lnk" href={ARTISTES[x].bio.source} target="_blank" rel="noopener noreferrer">
              Wikipedia
            </a>
            , {ARTISTES[x].bio.licence}.
          </span>
        </p>
      ))}
      <p className="mut mt-2 text-xs">
        {a.reel.vraiePochette
          ? `Pochette : ${a.reel.pochette || (a.reel.deezer ? 'Deezer' : 'Cover Art Archive')}.`
          : 'Pochette générée par Verso : la vraie pochette n’est pas affichée (elle peut montrer le visage de l’artiste).'}{' '}
        Une punchline te vient ? Propose-la depuis la fiche d’un son.
      </p>
    </section>
  );
}

export default function Album() {
  const { st, dispatch } = useApp();
  const nav = useNav();
  const press = useLongPress();
  const id = st.al,
    a = AL[id],
    k = 'a:' + id,
    r = st.r[k] || 0,
    got = useReviews(k, true),
    notes = allNotes(st, k, got),
    n = notes.length,
    v = n ? notes.reduce((t, x) => t + x, 0) / n : 0,
    nE = EDA(st).filter(e => e.al === id).length,
    nR = othersOf(st, got).length + (myReview(st, id) ? 1 : 0),
    plParSon = Object.fromEntries(songsWithPl(st, new Set(a.tr)).map(x => [x.s, x.keys])),
    nP = Object.values(plParSon).reduce((t, keys) => t + keys.length, 0),
    tabs = [
      [
        't',
        <>
          Tracklist<span className="max-sm:hidden"> &amp; Punchlines</span>
        </>,
      ],
      [
        'e',
        <>
          Edits<span className="max-sm:hidden"> (communauté)</span>
        </>,
        nE,
      ],
      ['a', 'Avis', nR],
    ];
  const inspect = () => dispatch({ type: 'vio', al: id });
  return (
    <div className="alb" style={albumAccent(a)}>
      <nav className="pcrumb mb-5" aria-label="Fil d’Ariane">
        <button onClick={() => nav({ v: 'home' })}>Découvrir</button> › <span>{a.t}</span>
      </nav>
      <DetailHero
        press={press(inspect)}
        cover={id}
        cert={a.certification}
        footer={
          <DetailStats
            v={v}
            n={n}
            items={[
              ['Avis', nR],
              ['Punchlines', nP],
            ]}
          />
        }
      >
        <p className="mut meta text-sm">
          {typeOf(id)} · {a.y} · {a.gn}
          <CertTag c={a.certification} />
        </p>
        <DetailTitle t={a.t} />
        <p className="text-lg">
          <ArtistLinks id={id} />
        </p>
        <p className="mut meta text-sm">
          {titres(a.tr.length)} · {durT(id)} <FavTag on={!!st.f[k]} />
        </p>
        <button
          type="button"
          className="chip vx-open"
          onClick={inspect}
          aria-haspopup="dialog"
          title="Voir la pochette en 3D"
        >
          <Icon n="3d" size={15} />
          Inspecter
        </button>
      </DetailHero>

      <RateBar k={k} m="fqn" />

      <MiniPlayer a={id} />

      <div
        className="mt-8 mb-5 flex flex-wrap items-center"
        style={{ borderBottom: '1px solid var(--line)' }}
        role="tablist"
      >
        {tabs.map(([t, l, c]) => (
          <button
            key={t}
            className={'tab' + (st.tb === t ? ' on' : '')}
            role="tab"
            aria-selected={st.tb === t}
            onClick={() => dispatch({ type: 'set', patch: { tb: t } })}
          >
            {l}
            {c != null ? (
              <>
                {' '}
                <span className="mut text-xs">{c}</span>
              </>
            ) : null}
          </button>
        ))}
      </div>
      {st.tb === 't' ? (
        <>
          <p className="mut mb-3 text-sm">
            Touche le titre d’un son pour ouvrir sa fiche : sa note, ses 3 punchlines et ses edits.
          </p>
          <ol className="m-0 list-none p-0">
            {a.tr.map((t, i) => (
              <TrackRow key={t} t={t} i={i} keys={plParSon[t] || []} />
            ))}
          </ol>
        </>
      ) : st.tb === 'e' ? (
        <AlbumEdits id={id} />
      ) : (
        <AlbumReviews id={id} got={got} />
      )}

      {/* sources et bio après le contenu : la tracklist remonte juste sous le lecteur */}
      {a.reel ? <ReelNote id={id} /> : null}
    </div>
  );
}
