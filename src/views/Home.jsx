/* Accueil : recherche, albums à noter, sons à noter, top punchlines, edits, punchlines à décrypter. */
import { useMemo } from 'react';
import { AL, S } from '../data/index.js';
import { useApp } from '../store/AppContext.jsx';
import { useNav } from '../store/useNav.js';
import { isClassic, releaseOf } from '../store/artists.js';
import { isPropKey } from '../store/proposals.js';
import { EDA, edLk, explList, propOf, rankPl, songsWithPl } from '../store/selectors.js';
import EdCard from '../components/cards/EdCard.jsx';
import { AlbumTile, SoundTile } from '../components/cards/Tiles.jsx';
import { PlCard } from '../components/Proposals.jsx';
import Search from '../components/Search.jsx';
import Icon from '../components/ui/Icon.jsx';
import { Cover, Empty } from '../components/ui/Media.jsx';
import { Arrows, Row } from '../components/ui/Row.jsx';

const FL = { all: 'Rap FR', cl: 'Classiques', new: 'Sorties récentes' };
/** Sorties des 12 derniers mois ; une date incomplète (année seule) compte à partir de son premier jour. */
const isNew = al => Date.now() - Date.parse(releaseOf(al)) < 365 * 864e5;
const IN = { all: () => true, cl: isClassic, new: isNew };

/**
 * Alterne les artistes : un album de chacun, puis un deuxième de chacun… L'ordre vient des identifiants d'albums, donc du
 * hasard, mais il ne change jamais.
 */
const alternate = ids => {
  const by = {};
  [...ids].sort().forEach(i => (by[AL[i].ar] ||= []).push(i));
  const out = [],
    groups = Object.values(by);
  for (let n = 0; groups.some(g => n < g.length); n++) out.push(...groups.filter(g => n < g.length).map(g => g[n]));
  return out;
};

const SOUNDS = 24; // tuiles de « Sons à noter »
const secs = d => d.split(':').reduce((t, x) => t * 60 + +x, 0);
/** Le titre à proposer pour un album : une vraie chanson (2 à 6 min) plutôt qu'une intro ou un interlude. */
const pickSong = al => {
  const l = [...AL[al].tr].sort();
  const real = t =>
    secs(S[t].d) >= 120 && secs(S[t].d) <= 360 && !/\b(intro|outro|interlude|skit|instrumental)\b/i.test(S[t].t);
  return l.find(real) || l[0];
};
/** Sons à noter : d'abord ceux qui ont des punchlines (`known`), puis un titre par album (`ids`, déjà alternés) pour compléter. */
const songsOf = (ids, known) => {
  const inside = new Set(ids);
  return [...new Set([...known.filter(s => inside.has(S[s].al)), ...ids.map(pickSong).filter(Boolean)])].slice(
    0,
    SOUNDS
  );
};

/** Punchline proposée que personne n'a encore expliquée. */
function Decode({ k }) {
  const { st, dispatch } = useApp();
  const p = propOf(st, k);
  return (
    <li>
      <button className="dec" onClick={() => dispatch({ type: 'openDr', k })}>
        <Cover a={S[p.s].al} alt={false} />
        <span className="min-w-0 flex-1">
          <span className="lyr block" style={{ fontSize: '1.15rem', lineHeight: 1.8 }}>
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
  const ids = useMemo(() => alternate(Object.keys(AL).filter(IN[f])), [f]);
  const songs = songsWithPl(st),
    sons = songsOf(
      ids,
      songs.map(x => x.s)
    ),
    ranked = rankPl(st, songs),
    tops = ranked.slice(0, 8),
    dq = ranked.filter(k => isPropKey(k) && !explList(st, k).length).slice(0, 5),
    eds = [...EDA(st)].sort((a, b) => edLk(st, b) - edLk(st, a)).slice(0, 8),
    edIds = eds.map(e => e.id);

  const pickShortcut = k => {
    dispatch({ type: 'set', patch: { hf: k } });
    document.getElementById('une-t')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <>
      <section className="hero2">
        <h1 className="dp">
          Note un album ou un son. Partage la <span className="hero-hl">punchline.</span>
        </h1>
        <Search variant="hero" />
        <div className="mt-4 flex flex-wrap justify-center gap-2" role="group" aria-label="Raccourcis">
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
        </div>
      </section>

      <section className="py-4">
        <div className="mb-1 flex items-end gap-3">
          <h2 id="une-t" className="sec-t scroll-mt-28">
            Albums à la une
          </h2>
          <span className="mut pb-1 text-sm">{f === 'all' ? '' : FL[f]}</span>
          <div className="ml-auto">
            <Arrows target="une" />
          </div>
        </div>
        <p className="mut text-sm">Note un album d’un clic, directement sur sa pochette.</p>
        <Row key={f} id="une" list>
          {ids.map(i => (
            <AlbumTile key={i} id={i} />
          ))}
        </Row>
      </section>

      <section className="py-4">
        <div className="mb-1 flex items-end gap-3">
          <h2 id="sons-t" className="sec-t scroll-mt-28">
            Sons à noter
          </h2>
          <span className="mut pb-1 text-sm">{f === 'all' ? '' : FL[f]}</span>
          <div className="ml-auto">
            <Arrows target="sons" />
          </div>
        </div>
        <p className="mut text-sm">
          Note un son d’un clic, ou ouvre sa fiche pour écouter l’extrait de 30 secondes et lire ou proposer des
          punchlines.
        </p>
        <Row key={f} id="sons" list>
          {sons.length ? (
            sons.map(i => <SoundTile key={i} id={i} />)
          ) : (
            <Empty title="Aucun son ici">Change de raccourci pour en voir d’autres.</Empty>
          )}
        </Row>
      </section>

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
        <p className="mut text-sm">Touche une carte pour monter ton edit 2.5D et choisir sa direction artistique.</p>
        <Row id="top">
          {tops.length ? (
            tops.map((k, i) => <PlCard key={k} k={k} n={i + 1} />)
          ) : (
            <Empty title="Pas encore de punchline">Propose la première, depuis ici ou depuis la fiche d’un son.</Empty>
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
  );
}
