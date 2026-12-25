/* Page Punchlines : les 3 meilleures de chaque morceau, puis le top par votes de la communauté. */
import { AL, S, O } from '../data/index.js';
import { useApp } from '../store/AppContext.jsx';
import { ArtistLinks } from '../components/ArtistLink.jsx';
import { useNav } from '../store/useNav.js';
import { avg, propOf, rankPl, songsWithPl } from '../store/selectors.js';
import { PlCard, PropVote } from '../components/Proposals.jsx';
import { Upvote } from '../components/cards/StoryCard.jsx';
import Icon from '../components/ui/Icon.jsx';
import { Cover, Empty, Hb } from '../components/ui/Media.jsx';
import { Mini } from '../components/ui/Vinyl.jsx';

const jump = id => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

/** En-tête d'un morceau dans la liste « par morceau ». */
function SongHead({ id }) {
  const { st } = useApp();
  const nav = useNav();
  const s = S[id],
    al = AL[s.al];
  return (
    <div className="sgh">
      <Cover a={s.al} alt={false} />
      <div className="min-w-0 flex-1">
        <h3 className="dp">
          <button className="text-left hover:underline" onClick={() => nav({ v: 'tr', s: id })}>
            {s.t}
          </button>
        </h3>
        <p className="mut meta text-sm">
          <ArtistLinks id={id} /> · {al.t} · {s.d}
        </p>
      </div>
      <div className="hidden shrink-0 sm:block">
        <Mini v={avg(st, s, 's:' + id)} n={s.n} />
      </div>
    </div>
  );
}

/** Ligne du classement (à partir de la 4e place). */
function RankRow({ k, n }) {
  const { st, dispatch } = useApp();
  const p = propOf(st, k),
    s = S[p ? p.s : O[k]];
  return (
    <li className="rkr">
      <span className="n">{n}</span>
      <div className="min-w-0">
        <p className="q">{p ? p.line : <Hb k={k} />}</p>
        <p className="mut meta text-xs">
          {s.t} · <ArtistLinks id={p ? p.s : O[k]} />
        </p>
      </div>
      <div className="flex items-center gap-2">
        {p ? <PropVote p={p} /> : <Upvote k={k} />}
        <button className="sb hot" onClick={() => dispatch({ type: 'sty', k })} aria-label="Créer un visuel">
          <Icon n="im" size={15} />
          <span className="hidden sm:inline">Créer un visuel</span>
        </button>
      </div>
    </li>
  );
}

export default function Punchlines() {
  const { st, dispatch } = useApp();
  const songs = songsWithPl(st),
    top = rankPl(st, songs).slice(0, 10);
  return (
    <>
      <div className="plh">
        <h1 className="dp">Punchlines</h1>
        <button
          className="btn s"
          onClick={() => dispatch({ type: 'pfo' })}
          aria-label="Proposer une punchline"
          title="Proposer une punchline"
        >
          <Icon n="pl" size={14} />
          Proposer<span className="max-sm:hidden"> une punchline</span>
        </button>
        <p className="mut">
          Trois punchlines par morceau, classées par la communauté. Touche une carte pour monter ton edit 2.5D.
        </p>
      </div>
      {top.length ? (
        <div className="plf">
          <nav className="plj" aria-label="Aller à">
            <button className="lnk" onClick={() => jump('p-song')}>
              Par morceau
            </button>
            <button className="lnk" onClick={() => jump('p-top')}>
              Top par upvotes
            </button>
          </nav>
        </div>
      ) : null}

      <section id="p-song" className="scroll-mt-28">
        {/* discret : le titre du morceau, juste dessous, est plus fort */}
        <h2 className="plk">Les 3 meilleures de chaque morceau</h2>
        {songs.length ? (
          songs.map(({ s: id, keys }) => (
            <div className="sgrp" key={id}>
              <SongHead id={id} />
              <div className="row">
                {keys.map((k, j) => (
                  <PlCard key={k} k={k} n={j + 1} />
                ))}
              </div>
            </div>
          ))
        ) : (
          <Empty title="Pas encore de punchline">
            Propose la première : ouvre la fiche d’un son, ou appuie sur « Proposer ».
          </Empty>
        )}
      </section>

      {top.length ? (
        <section id="p-top" className="scroll-mt-28 pt-10">
          <h2 className="sec-t mb-1">Le top des punchlines</h2>
          <p className="mut mb-5 text-sm">Selon les upvotes de la communauté.</p>
          <div className="two">
            <div className="pod">
              {top.slice(0, 3).map((k, i) => (
                <PlCard key={k} k={k} n={i + 1} />
              ))}
            </div>
            <ol className="m-0 min-w-0 list-none p-0">
              {top.slice(3).map((k, i) => (
                <RankRow key={k} k={k} n={i + 4} />
              ))}
            </ol>
          </div>
        </section>
      ) : null}
    </>
  );
}
