/* Fiche album : note, lecteur 30 s, tracklist avec punchlines, edits de la communauté, avis. */
import { useState } from 'react';
import { AL, ARTISTES, S, P, RV, XP, ks } from '../data/index.js';
import { cap, cut, durT, fmt, note } from '../lib/format.js';
import ArtistLink from '../components/ArtistLink.jsx';
import { MediaBadges } from '../components/Listen.jsx';
import SpotifyPlayer from '../components/SpotifyPlayer.jsx';
import { useApp } from '../store/AppContext.jsx';
import { usePlayer } from '../store/PlayerContext.jsx';
import { useNav } from '../store/useNav.js';
import { EDA, avg, getA, top3 } from '../store/selectors.js';
import { EdGrid } from '../components/cards/EdCard.jsx';
import { Upvote } from '../components/cards/StoryCard.jsx';
import MiniPlayer from '../components/MiniPlayer.jsx';
import Acts from '../components/ui/Acts.jsx';
import Icon from '../components/ui/Icon.jsx';
import { Avatar, Bdg, Cover, Empty, Hb, Wf } from '../components/ui/Media.jsx';
import { Avd, RateRow, Vin } from '../components/ui/Vinyl.jsx';

/** Aperçu d'une punchline dans la tracklist. */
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
              <Icon n="ph" size={15} />
              Créer la Story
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
            <Icon n="ph" size={15} />
            Créer la Story
          </button>
        </div>
      </div>
    </div>
  );
}

function TrackRow({ t, i }) {
  const { st, dispatch } = useApp();
  const nav = useNav();
  const { p, toggle } = usePlayer();
  const s = S[t],
    k = 's:' + t,
    cur = p.s === t,
    n = ks(t).length,
    open = !!st.ex[t] && n > 0;
  return (
    <li className="tli" id={`t-${t}`}>
      <div
        className={'trk' + (cur ? ' cur' : '') + (cur && p.on ? ' run' : '')}
        style={cur ? { '--p': (p.t / 30) * 100 + '%' } : undefined}
      >
        <button className="pb2" onClick={() => toggle(t)} aria-label={`${s.t} : écouter l’extrait de 30 secondes`}>
          <span className="n">{i + 1}</span>
          <span className="ip">
            <Icon n="p" fill size={16} />
          </span>
          <span className="iq">
            <Icon n="q" fill size={16} />
          </span>
        </button>
        <div className="tt">
          <b>
            <button className="tlk" onClick={() => nav({ v: 'tr', s: t })} title="Ouvrir la fiche du son">
              {s.t}
            </button>
            <MediaBadges id={t} className="ml-2" />
            <span className="eq" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
          </b>
          <span className="pgm">
            <span className="pgb">
              <i />
            </span>
          </span>
          <Wf id={t} n={36} cls="wfm" />
        </div>
        {n ? (
          <button
            className="bg2"
            onClick={() => dispatch({ type: 'set', patch: { ex: { ...st.ex, [t]: !st.ex[t] } } })}
            aria-expanded={open}
            aria-controls={`x-${t}`}
          >
            {n} punchline{n > 1 ? 's' : ''}
            <Icon n="ch" size={13} />
          </button>
        ) : (
          <span className="nopl">
            Pas encore de punchline ·{' '}
            <button className="lnk" onClick={() => dispatch({ type: 'pfo', s: t })}>
              Proposer
            </button>
          </span>
        )}
        <span className="rt">
          <Vin v={st.r[k] || 0} z="1rem" k={k} act="rate" />
        </span>
        <span className="du">{S[t].d}</span>
      </div>
      {open ? (
        <div className="tx" id={`x-${t}`}>
          {top3(st, t).map((k2, j) => (
            <Tpi key={k2} k={k2} j={j} />
          ))}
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
        <p className="mut min-w-0 flex-1 text-sm">Les edits TikTok, Reels et Shorts de la communauté sur cet album.</p>
        <button className="btn s" onClick={() => dispatch({ type: 'npo', al: id })}>
          <Icon n="pl" size={14} />
          Poster mon edit
        </button>
      </div>
      {es.length ? (
        <EdGrid edits={es} />
      ) : (
        <Empty title="Aucun edit pour l’instant">Sois le premier à poster un edit sur cet album.</Empty>
      )}
    </>
  );
}

function ReviewList({ id }) {
  const { st } = useApp();
  const all = [...st.rv.filter(r => r.al === id).map(r => ['*', r.n, r.t, 0, r.d]), ...(RV[id] || [])];
  return (
    <ul className="mt-4 list-none p-0">
      {all.map(([u, n, t, l, d], i) => {
        const who = u === '*' ? st.me : u;
        return (
          <li key={i} className="rvw">
            <Avatar u={who} z="2.4rem" />
            <div className="min-w-0">
              <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                <b>@{who}</b> <Bdg u={u} />
                {n ? <Vin v={n} z=".85rem" /> : null}
                <span className="mut meta text-xs">{d}</span>
              </p>
              <p className="mt-1">{t}</p>
              <p className="mut mt-1 text-xs">
                <Icon n="h" size={12} /> {l}
              </p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function AlbumReviews({ id }) {
  const { st, dispatch } = useApp();
  const [text, setText] = useState('');
  const [err, setErr] = useState('');
  const k = 'a:' + id;
  const all = [...st.rv.filter(r => r.al === id).map(r => r.n), ...(RV[id] || []).map(r => r[1])],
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
            {st.r[k] ? 'Ta note : ' + cap(st.r[k]) : 'Note l’album plus haut pour l’ajouter à ton avis.'}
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
              Publier l’avis · +{XP.rv} XP
            </button>
            {err ? (
              <p className="text-sm" style={{ color: 'var(--err)' }} role="alert">
                {err}
              </p>
            ) : null}
          </div>
        </div>
        <ReviewList id={id} />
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

/** Album recensé (vrai artiste) : d'où viennent les infos, résumé de l'artiste avec sa source et sa licence. */
function ReelNote({ a }) {
  const ar = ARTISTES[a.reel.artiste];
  return (
    <section className="pn rc mt-6" aria-label="Source des informations">
      <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
        <span className="bdg">Réel · prototype</span>
        Infos issues de{' '}
        <a
          className="lnk"
          href={'https://musicbrainz.org/release-group/' + a.reel.mbid}
          target="_blank"
          rel="noopener noreferrer"
        >
          MusicBrainz
        </a>
      </p>
      {ar?.bio ? (
        <p className="mt-2 text-sm leading-relaxed">
          {ar.bio.texte}{' '}
          <span className="mut text-xs">
            Source :{' '}
            <a className="lnk" href={ar.bio.source} target="_blank" rel="noopener noreferrer">
              Wikipedia
            </a>
            , {ar.bio.licence}.
          </span>
        </p>
      ) : null}
      <p className="mut mt-2 text-xs">
        {a.reel.vraiePochette
          ? 'Pochette : Cover Art Archive.'
          : 'Pochette générée par Verso : la vraie pochette n’est pas affichée (elle peut montrer le visage de l’artiste).'}{' '}
        Pas encore de note, de punchline ni de clip : propose-en une depuis la fiche d’un son.
      </p>
    </section>
  );
}

export default function Album() {
  const { st, dispatch } = useApp();
  const nav = useNav();
  const id = st.al,
    a = AL[id],
    k = 'a:' + id,
    r = st.r[k] || 0,
    v = avg(st, a, k),
    n = a.n + (r ? 1 : 0),
    nE = EDA(st).filter(e => e.al === id).length,
    nR = (RV[id] || []).length + st.rv.filter(x => x.al === id).length,
    tabs = [
      ['t', 'Tracklist & Punchlines'],
      ['e', 'Edits (communauté)', nE],
      ['a', 'Avis', nR],
    ];
  return (
    <>
      <nav className="pcrumb mb-5" aria-label="Fil d’Ariane">
        <button onClick={() => nav({ v: 'home' })}>Découvrir</button> › <span>{a.t}</span>
      </nav>
      <section className="alh">
        <div className="halo" style={{ '--halo': a.dom }} />
        <div className="sleeve">
          <div className="disc">
            <Avd v={v} z="11.3rem" lab={a.lab} />
          </div>
          <div className="relative">
            <Cover a={id} />
            {st.f[k] ? <span className="sticker">Favori</span> : null}
          </div>
        </div>
        <div className="min-w-0 flex-1" style={{ minWidth: 'min(100%,16rem)' }}>
          <p className="mut meta text-sm">
            {a.kd} · {a.y} · {a.gn}
          </p>
          <h1 className="dp">{a.t}</h1>
          <p className="text-lg">
            <ArtistLink name={a.ar} />
          </p>
          <p className="mut meta text-sm">
            {a.tr.length} titres · {durT(id)}
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Vin v={v} z="1.5rem" />
            <span className="num text-xl font-bold">{note(v)}</span>
            <span className="mut meta text-sm">sur 5 · {n.toLocaleString('fr-FR')} notes</span>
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
            <Acts k={k} m="fq" />
          </div>
        </div>
      </section>

      {a.reel ? <ReelNote a={a} /> : null}
      {a.reel?.spotify ? <SpotifyPlayer sp={a.reel.spotify} title={a.t} artist={a.ar} /> : null}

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
              <TrackRow key={t} t={t} i={i} />
            ))}
          </ol>
        </>
      ) : st.tb === 'e' ? (
        <AlbumEdits id={id} />
      ) : (
        <AlbumReviews id={id} />
      )}
    </>
  );
}
