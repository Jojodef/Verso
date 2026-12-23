/* Page d'un artiste : présentation, albums et singles, frise horizontale de ses projets, chiffres et thèmes, meilleures punchlines.
   Fictif : données de data/fiches.js. Vrai (recensé) : seulement MusicBrainz / Wikipedia, sans thèmes ni punchlines inventés. */
import { AL } from '../data/index.js';
import { fk, note } from '../lib/format.js';
import { useApp } from '../store/AppContext.jsx';
import { useNav } from '../store/useNav.js';
import { artistInfo } from '../store/artists.js';
import { avg, vts } from '../store/selectors.js';
import { CertBadge, CertDisc } from '../components/Certification.jsx';
import { certOf } from '../lib/certif.js';
import ArtistTimeline from '../components/ArtistTimeline.jsx';
import { Pcw } from '../components/cards/StoryCard.jsx';
import { AlbumTile } from '../components/cards/Tiles.jsx';
import { Cover, Empty } from '../components/ui/Media.jsx';
import { Vin } from '../components/ui/Vinyl.jsx';

const FELT = ['pe', 'sk', 'mi']; // feutres : pêche, bleu ciel, menthe

/** Pile de pochettes du début de page (3 au plus, la plus récente devant). */
function Stack({ albums }) {
  const last = albums.slice(-3);
  return (
    <div className="ar-stk" aria-hidden="true">
      {last.map((al, i) => (
        <div key={al} className={'ar-stk-i i' + (last.length - 1 - i)}>
          <Cover a={al} alt={false} />
        </div>
      ))}
    </div>
  );
}

/** Single hors catalogue Verso : pochette typographique (pas de fiche à ouvrir, ni de note). */
function SingleTile({ s, nom, i }) {
  return (
    <article className="tl has-disc" role="listitem">
      <div className="tlc">
        <CertDisc c={s.certification} />
        <div className={'ar-sg ' + FELT[i % 3] + (certOf(s.certification) ? ' has-cert' : '')}>
          <CertBadge c={s.certification} />
          <span className="bdg">Single</span>
          <b className="dp">{s.t}</b>
          <small>{nom}</small>
        </div>
      </div>
      <h3 className="dp mt-3 truncate text-xl" style={{ lineHeight: 1.3 }}>
        {s.t}
      </h3>
      <p className="mut meta truncate text-sm">{s.y} · Single</p>
      <p className="mut mt-1 text-xs">Hors catalogue Verso.</p>
    </article>
  );
}

function Stat({ n, label, children }) {
  return (
    <div className="ar-stat pn">
      <b className="num">{n}</b>
      <span>{label}</span>
      {children}
    </div>
  );
}

/** Thèmes récurrents d'un artiste fictif : barres au feutre + mots-clés. */
function Themes({ fiche }) {
  const max = Math.max(...fiche.themes.map(t => t[1]));
  return (
    <div className="pn rc">
      <h3 className="mb-3 font-semibold">Les thèmes qui reviennent</h3>
      <ul className="ar-th">
        {fiche.themes.map(([label, pct], i) => (
          <li key={label}>
            <div className="ar-th-l">
              <span>{label}</span>
              <b className="num">{pct} %</b>
            </div>
            <div className="ar-th-b" aria-hidden="true">
              <i className={FELT[i % 3]} style={{ width: (pct / max) * 100 + '%' }} />
            </div>
          </li>
        ))}
      </ul>
      {fiche.mots?.length ? (
        <>
          <h3 className="mt-5 mb-2 font-semibold">Ses mots</h3>
          <p className="lyr ar-mots">
            {fiche.mots.map((m, i) => (
              <span key={m} className={'mk ' + FELT[i % 3]}>
                {m}
              </span>
            ))}
          </p>
        </>
      ) : null}
    </div>
  );
}

/** Pour un vrai artiste : on n'invente pas de thèmes, on montre ses genres (MusicBrainz). */
function RealGenres({ info }) {
  return (
    <div className="pn rc">
      <h3 className="mb-3 font-semibold">Genres</h3>
      {info.genres.length ? (
        <p className="flex flex-wrap gap-2">
          {info.genres.map((g, i) => (
            <span key={g} className={'mk ar-g ' + FELT[i % 3]}>
              {g}
            </span>
          ))}
        </p>
      ) : null}
      <p className="mut mt-4 text-sm">
        Les thèmes récurrents viendront des punchlines et des annotations de la communauté : on n’en invente pas pour un
        artiste réel.
      </p>
    </div>
  );
}

export default function Artist() {
  const { st, dispatch } = useApp();
  const nav = useNav();
  const info = artistInfo(st.ar);
  if (!info)
    return (
      <Empty title="Artiste introuvable">
        <button className="lnk" onClick={() => nav({ v: 'home' })}>
          Retour à l’accueil
        </button>
      </Empty>
    );
  const { nom, albums, songs, plKeys, fiche, reel, genres, debut, fin, timeline, singles } = info;

  // chiffres : ils suivent tes propres notes, comme sur les fiches d'album
  const rated = albums.map(al => {
    const k = 'a:' + al,
      a = AL[al],
      n = a.n + (st.r[k] ? 1 : 0);
    return { al, n, v: avg(st, a, k) };
  });
  const nTot = rated.reduce((t, x) => t + x.n, 0);
  const moy = nTot ? rated.reduce((t, x) => t + x.v * x.n, 0) / nTot : 0;
  const best = rated.filter(x => x.n > 0).sort((a, b) => b.v - a.v)[0];
  const votes = plKeys.reduce((t, k) => t + vts(st, k), 0);
  const top = [...plKeys].sort((a, b) => vts(st, b) - vts(st, a)).slice(0, 6);
  const ans = (fin || new Date().getFullYear()) - debut;
  const lieu = fiche?.ville || [reel?.zone, reel?.pays].filter((v, i, t) => v && t.indexOf(v) === i).join(', ');

  return (
    <>
      <nav className="pcrumb mb-5" aria-label="Fil d’Ariane">
        <button onClick={() => nav({ v: 'home' })}>Découvrir</button> › <span>{nom}</span>
      </nav>

      <section className="ar-hero">
        <Stack albums={albums} />
        <div className="min-w-0 flex-1" style={{ minWidth: 'min(100%,18rem)' }}>
          <p className="mut meta text-sm">
            Artiste{lieu ? ` · ${lieu}` : ''} · {fin ? `actif de ${debut} à ${fin}` : `actif depuis ${debut}`}
            {ans > 0 ? ` (${ans} an${ans > 1 ? 's' : ''})` : ''}
          </p>
          <h1 className="dp ar-nom">{nom}</h1>
          <p className="mt-2 flex flex-wrap items-center gap-2">
            {reel ? <span className="bdg">Réel · prototype</span> : null}
            {genres.map(g => (
              <span key={g} className="chip">
                {g}
              </span>
            ))}
          </p>
          {fiche?.bio ? <p className="mt-4 max-w-2xl leading-relaxed">{fiche.bio}</p> : null}
          {reel ? (
            <p className="mt-4 max-w-2xl text-sm leading-relaxed">
              {reel.bio ? (
                <>
                  {reel.bio.texte}{' '}
                  <span className="mut text-xs">
                    Source :{' '}
                    <a className="lnk" href={reel.bio.source} target="_blank" rel="noopener noreferrer">
                      Wikipedia
                    </a>
                    , {reel.bio.licence}.
                  </span>
                </>
              ) : (
                <span className="mut">Pas de présentation trouvée pour cet artiste.</span>
              )}
              <span className="mut mt-2 block text-xs">
                Infos issues de{' '}
                <a
                  className="lnk"
                  href={'https://musicbrainz.org/artist/' + reel.mbid}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  MusicBrainz
                </a>
                .
              </span>
            </p>
          ) : null}
        </div>
      </section>

      <section className="mt-10" aria-labelledby="ar-disco">
        <div className="mb-1 flex flex-wrap items-end gap-x-4 gap-y-1">
          <h2 className="sec-t" id="ar-disco">
            Albums et singles
          </h2>
          <span className="mut pb-1 text-sm">
            {albums.length} sur Verso
            {singles.length ? ` · ${singles.length} single${singles.length > 1 ? 's' : ''}` : ''}
          </span>
        </div>
        <div className="row" role="list">
          {[...albums].reverse().map(id => (
            <AlbumTile key={id} id={id} noArtist />
          ))}
          {singles.map((s, i) => (
            <SingleTile key={s.t} s={s} nom={nom} i={i} />
          ))}
        </div>
      </section>

      <section className="mt-6" aria-labelledby="ar-frise">
        <ArtistTimeline items={timeline} />
      </section>

      <section className="mt-12" aria-labelledby="ar-chiffres">
        <h2 className="sec-t" id="ar-chiffres">
          En chiffres
        </h2>
        <div className="ar-stats mt-4">
          <Stat n={albums.length} label={albums.length > 1 ? 'albums et EP sur Verso' : 'album sur Verso'} />
          <Stat n={songs.length} label="sons" />
          <Stat n={plKeys.length} label={plKeys.length > 1 ? 'punchlines recensées' : 'punchline recensée'} />
          <Stat n={note(moy)} label="note moyenne sur 5">
            {moy ? <Vin v={moy} z="0.9rem" /> : null}
          </Stat>
          <Stat n={nTot ? fk(nTot) : '–'} label="notes reçues" />
          <Stat n={votes ? fk(votes) : '–'} label="votes sur ses punchlines" />
        </div>
        {best ? (
          <p className="mut mt-3 text-sm">
            Son album le mieux noté :{' '}
            <button className="lnk" onClick={() => nav({ v: 'al', al: best.al })}>
              {AL[best.al].t}
            </button>{' '}
            ({note(best.v)} sur 5).
          </p>
        ) : null}
        <div className="mt-5">{fiche ? <Themes fiche={fiche} /> : <RealGenres info={info} />}</div>
      </section>

      <section className="mt-12" aria-labelledby="ar-pl">
        <div className="mb-1 flex flex-wrap items-end gap-x-4 gap-y-1">
          <h2 className="sec-t" id="ar-pl">
            Ses meilleures punchlines
          </h2>
          <span className="mut pb-1 text-sm">Classées par la communauté</span>
        </div>
        {top.length ? (
          <div className="row">
            {top.map((k, j) => (
              <Pcw key={k} k={k} n={j + 1} />
            ))}
          </div>
        ) : (
          <Empty title="Pas encore de punchline">
            Aucune punchline n’est recensée pour {nom}. Tu en connais une ? Propose-la depuis la fiche d’un de ses sons.
            <span className="mt-4 block">
              <button className="btn s" onClick={() => dispatch({ type: 'pfo', artist: nom })}>
                Proposer une punchline
              </button>
            </span>
          </Empty>
        )}
      </section>
    </>
  );
}
