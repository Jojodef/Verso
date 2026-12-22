/* Page Punchlines : les 3 meilleures de chaque morceau, puis le top par votes de la communauté. */
import { AL, S, O, ks, hasPl } from '../data/index.js';
import { useApp } from '../store/AppContext.jsx';
import ArtistLink from '../components/ArtistLink.jsx';
import { useNav } from '../store/useNav.js';
import { PK, arOf, avg, getA, tf, top3, vts } from '../store/selectors.js';
import { Pcw, Upvote } from '../components/cards/StoryCard.jsx';
import Icon from '../components/ui/Icon.jsx';
import { Cover, Empty, Hb } from '../components/ui/Media.jsx';
import { TypeChips } from '../components/ui/Row.jsx';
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
        <h3 className="dp text-2xl" style={{ lineHeight: 1.15 }}>
          <button className="text-left hover:underline" onClick={() => nav({ v: 'tr', s: id })}>
            {s.t}
          </button>
        </h3>
        <p className="mut meta text-sm">
          <ArtistLink name={al.ar} /> · {al.t} · {s.d}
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
  const s = S[O[k]],
    A = getA(st, k);
  return (
    <li className="rkr">
      <span className="n">{n}</span>
      <div className="min-w-0">
        <p className="q">
          <Hb k={k} />
        </p>
        <p className="mut meta text-xs">
          {s.t} · <ArtistLink name={AL[s.al].ar} />
          {A.vid ? ' · vidéo ' + A.vid.src : ''}
        </p>
      </div>
      <div className="flex items-center gap-2">
        <Upvote k={k} />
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
  const set = patch => dispatch({ type: 'set', patch });
  // seulement les artistes qui ont au moins une punchline (les artistes recensés n'en ont pas encore)
  const arts = [
    ...new Set(
      Object.values(AL)
        .filter(a => a.tr.some(hasPl))
        .map(a => a.ar)
    ),
  ];
  const ok = k => (st.pa === 'all' || arOf(k) === st.pa) && tf(st, k, st.pt);
  const tv = id => ks(id).reduce((t, k) => t + vts(st, k), 0);
  const songs = Object.keys(S)
      .filter(i => hasPl(i) && (st.pa === 'all' || AL[S[i].al].ar === st.pa) && ks(i).some(k => tf(st, k, st.pt)))
      .sort((a, b) => tv(b) - tv(a)),
    top = PK(st)
      .filter(ok)
      .sort((a, b) => vts(st, b) - vts(st, a))
      .slice(0, 10);
  return (
    <>
      <h1 className="dp mb-2 text-5xl">Punchlines</h1>
      <p className="mut mb-3">
        Trois punchlines par morceau, classées par la communauté. Touche une carte pour monter ton edit 2.5D.
      </p>
      <button className="btn s mb-5" onClick={() => dispatch({ type: 'pfo' })}>
        <Icon n="pl" size={14} />
        Proposer une punchline
      </button>
      <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-3">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Artiste">
          {['all', ...arts].map(a => (
            <button
              key={a}
              className={'chip' + (st.pa === a ? ' on' : '')}
              onClick={() => set({ pa: a })}
              aria-pressed={st.pa === a}
            >
              {a === 'all' ? 'Tous les artistes' : a}
            </button>
          ))}
        </div>
        <TypeChips cur={st.pt} onChange={pt => set({ pt })} />
      </div>
      <div className="mb-1 flex gap-4 text-sm font-semibold">
        <button className="lnk" onClick={() => jump('p-song')}>
          Par morceau
        </button>
        <button className="lnk" onClick={() => jump('p-top')}>
          Top par upvotes
        </button>
      </div>

      <section id="p-song" className="scroll-mt-28 pt-6">
        <h2 className="sec-t">Les 3 meilleures de chaque morceau</h2>
        {songs.length ? (
          songs.map(id => (
            <div className="sgrp" key={id}>
              <SongHead id={id} />
              <div className="row">
                {top3(st, id)
                  .filter(k => tf(st, k, st.pt))
                  .map((k, j) => (
                    <Pcw key={k} k={k} n={j + 1} />
                  ))}
              </div>
            </div>
          ))
        ) : (
          <Empty title="Rien ici">Aucun morceau dans ce filtre.</Empty>
        )}
      </section>

      <section id="p-top" className="scroll-mt-28 pt-10">
        <h2 className="sec-t mb-1">Le top des punchlines</h2>
        <p className="mut mb-5 text-sm">Selon les upvotes de la communauté{st.pa === 'all' ? '' : ' · ' + st.pa}.</p>
        {top.length ? (
          <div className="two">
            <div className="pod">
              {top.slice(0, 3).map((k, i) => (
                <Pcw key={k} k={k} n={i + 1} />
              ))}
            </div>
            <ol className="m-0 min-w-0 list-none p-0">
              {top.slice(3).map((k, i) => (
                <RankRow key={k} k={k} n={i + 4} />
              ))}
            </ol>
          </div>
        ) : (
          <Empty title="Rien ici">Aucune punchline dans ce filtre.</Empty>
        )}
      </section>
    </>
  );
}
