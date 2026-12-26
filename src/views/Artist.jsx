/* Page d'un artiste : présentation, albums et singles, frise horizontale de ses projets, chiffres et thèmes, meilleures punchlines.
   Infos : seulement MusicBrainz / Wikipedia et la frise sourcée ; punchlines : celles des membres. */
import { useEffect, useRef, useState } from 'react';
import { AL, genresOf } from '../data/index.js';
import { facePosition, photoOf } from '../lib/artist-photo.js';
import { fk, note } from '../lib/format.js';
import { useApp } from '../store/AppContext.jsx';
import { useNav } from '../store/useNav.js';
import { artistInfo } from '../store/artists.js';
import { SOUS_GENRES } from '../store/filters.js';
import { avg, plVotes, rankPl, songsWithPl } from '../store/selectors.js';
import ArtistTimeline from '../components/ArtistTimeline.jsx';
import { PlCard } from '../components/Proposals.jsx';
import { AlbumTile } from '../components/cards/Tiles.jsx';
import SongRow from '../components/cards/SongRow.jsx';
import { Cover, Empty } from '../components/ui/Media.jsx';
import { Vin } from '../components/ui/Vinyl.jsx';
import { Arrows, Row } from '../components/ui/Row.jsx';

const FELT = ['pe', 'sk', 'mi']; // feutres : pêche, bleu ciel, menthe
const GUESTS = 6; // « En invité » : les premiers titres, le reste sur demande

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

/** Cadre la photo sur le visage (la forme du cadre change avec l'écran). Sans visage connu : par le haut (`object-top`). */
function useFace(face) {
  const ref = useRef(null);
  const [x, y] = face || [];
  useEffect(() => {
    const img = ref.current;
    if (x === undefined) return;
    const frame = () => {
      if (img.naturalWidth)
        img.style.objectPosition = facePosition(
          [x, y],
          [img.naturalWidth, img.naturalHeight],
          [img.clientWidth, img.clientHeight]
        );
    };
    const obs = new ResizeObserver(frame); // appelé aussi dès l'observation
    obs.observe(img);
    img.addEventListener('load', frame);
    return () => {
      obs.disconnect();
      img.removeEventListener('load', frame);
    };
  }, [x, y]);
  return ref;
}

/** Photo de l'artiste en bannière, fondue dans le fond. */
function Banner({ photo, nom, onError, children }) {
  const ref = useFace(photo.own ? null : photo.face);
  return (
    <figure>
      <div className="ar-bn">
        <div className="ar-bn-pic">
          <img
            ref={ref}
            className="h-full w-full object-cover object-top"
            src={photo.img}
            alt={'Photo de ' + nom}
            onError={onError}
          />
        </div>
        <div className="ar-bn-body">{children}</div>
      </div>
      {photo.credit ? (
        <figcaption className="mut mt-1 text-right text-xs">
          {photo.page ? (
            <a href={photo.page} target="_blank" rel="noopener noreferrer">
              {photo.credit}
            </a>
          ) : (
            photo.credit
          )}
        </figcaption>
      ) : null}
    </figure>
  );
}

/** Sous-genres des disques de l'artiste, les plus fréquents d'abord ; sans aucun, ses genres. */
function tagsDe(albums, genres) {
  const n = new Map();
  for (const al of albums) for (const g of genresOf(al)) n.set(g, (n.get(g) || 0) + 1);
  const noms = new Map(SOUS_GENRES);
  const tags = [...n].sort((a, b) => b[1] - a[1]).map(([g]) => noms.get(g));
  return tags.length ? tags.slice(0, 4) : genres;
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

/** On n'invente pas de thèmes, on montre ses genres (MusicBrainz). */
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
        Les thèmes récurrents viendront des punchlines et des annotations de la communauté : on n’en invente pas.
      </p>
    </div>
  );
}

/** D'où viennent les infos : MusicBrainz, et Deezer quand la discographie y a été lue (ou seulement Deezer). */
function Sources({ reel }) {
  const lien = (href, texte) => (
    <a className="lnk" href={href} target="_blank" rel="noopener noreferrer">
      {texte}
    </a>
  );
  const mb = reel.mbid && lien('https://musicbrainz.org/artist/' + reel.mbid, 'MusicBrainz');
  const dz = reel.deezer && lien('https://www.deezer.com/artist/' + reel.deezer, 'Deezer');
  return (
    <span className="mut mt-2 block text-xs">
      Infos issues de {mb || dz}
      {mb && dz ? <> ; discographie lue sur {dz}</> : null}.
    </span>
  );
}

/** « Paris, France », « Belgique » : pays en français, sans répéter la zone quand c'est le pays lui-même. */
function lieuDe(zone, pays) {
  if (!/^[A-Z]{2}$/.test(pays || '')) return zone || '';
  const nom = langue => new Intl.DisplayNames([langue], { type: 'region' }).of(pays);
  const fr = nom('fr');
  return !zone || zone === fr || zone === nom('en') ? fr : `${zone}, ${fr}`;
}

export default function Artist() {
  const { st, dispatch } = useApp();
  const nav = useNav();
  const [allGuests, setAllGuests] = useState(false);
  const [deborde, setDeborde] = useState(false); // les disques ne tiennent pas tous à l'écran
  const [broken, setBroken] = useState(''); // adresse d'une photo qui n'a pas chargé
  const info = artistInfo(st.ar);
  if (!info)
    return (
      <Empty title="Artiste introuvable">
        <button className="lnk" onClick={() => nav({ v: 'home' })}>
          Retour à l’accueil
        </button>
      </Empty>
    );
  const { nom, albums, songs, guest, reel, genres, debut, fin, timeline } = info;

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
  const plKeys = rankPl(st, songsWithPl(st, new Set(songs)));
  const votes = plKeys.reduce((t, k) => t + plVotes(st, k), 0);
  const top = plKeys.slice(0, 6);
  // des albums, des singles (artistes recensés sur Deezer) ou les deux : les titres de section suivent
  const nS = albums.filter(al => AL[al].kd === 'Single').length,
    singles = nS === albums.length,
    disco = !nS ? 'Albums' : singles ? 'Singles' : 'Albums et singles',
    s = albums.length > 1 ? 's' : '',
    surVerso = singles
      ? `single${s} sur Verso`
      : nS
        ? 'sorties sur Verso'
        : s
          ? 'albums et EP sur Verso'
          : 'album sur Verso',
    bestKd = best && AL[best.al].kd;
  // sans date de début connue, on ne dit ni depuis quand, ni depuis combien d'années
  const ans = debut ? (fin || new Date().getFullYear()) - debut : 0;
  const lieu = lieuDe(reel?.zone, reel?.pays);
  const found = photoOf(st.ar);
  const photo = found && found.img !== broken ? found : null; // une photo qui ne charge pas : en-tête sans photo
  const entete = (
    <>
      <p className="mut meta text-sm">
        Artiste{lieu ? ` · ${lieu}` : ''}
        {debut ? (fin ? ` · actif de ${debut} à ${fin}` : ` · actif depuis ${debut}`) : ''}
        {ans > 0 ? ` (${ans} an${ans > 1 ? 's' : ''})` : ''}
      </p>
      <h1 className="dp ar-nom">{nom}</h1>
      <p className="mt-1 text-sm">
        {albums.length} {surVerso}
      </p>
      <p className="mt-2 flex flex-wrap items-center gap-2">
        {tagsDe(albums, genres).map(g => (
          <span key={g} className="chip">
            {g}
          </span>
        ))}
      </p>
    </>
  );

  return (
    <>
      <nav className="pcrumb ar-crumb mb-5" aria-label="Fil d’Ariane">
        <button onClick={() => nav({ v: 'home' })}>Découvrir</button> › <span>{nom}</span>
      </nav>

      {photo ? (
        <Banner key={photo.img} photo={photo} nom={nom} onError={() => setBroken(photo.img)}>
          {entete}
        </Banner>
      ) : (
        <section className="ar-hero">
          <Stack albums={albums} />
          <div className="min-w-0 flex-1" style={{ minWidth: 'min(100%,18rem)' }}>
            {entete}
          </div>
        </section>
      )}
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
          <Sources reel={reel} />
        </p>
      ) : null}

      <section className="mt-10" aria-labelledby="ar-disco">
        <div className="mb-1 flex flex-wrap items-end gap-x-4 gap-y-1">
          <h2 className="sec-t" id="ar-disco">
            {disco}
          </h2>
          <span className="mut pb-1 text-sm">{albums.length} sur Verso</span>
          {deborde ? (
            <span className="ml-auto">
              <Arrows target="ar-albums" />
            </span>
          ) : null}
        </div>
        <div className="ar-albums">
          <Row id="ar-albums" list onOverflow={setDeborde}>
            {[...albums].reverse().map(id => (
              <AlbumTile key={id} id={id} noArtist />
            ))}
          </Row>
        </div>
      </section>

      {guest.length ? (
        <section className="mt-8" aria-labelledby="ar-invite">
          <div className="mb-1 flex flex-wrap items-end gap-x-4 gap-y-1">
            <h2 className="sec-t" id="ar-invite">
              En invité
            </h2>
            <span className="mut pb-1 text-sm">
              {guest.length} {guest.length > 1 ? 'sons' : 'son'} sur les disques d’autres artistes
            </span>
          </div>
          <ul className="slist">
            {guest.slice(0, allGuests ? guest.length : GUESTS).map(id => (
              <SongRow key={id} id={id} />
            ))}
          </ul>
          {!allGuests && guest.length > GUESTS ? (
            <div className="mt-4">
              <button className="btn s" onClick={() => setAllGuests(true)}>
                Voir les {guest.length} sons
              </button>
            </div>
          ) : null}
        </section>
      ) : null}

      <section className="mt-6" aria-labelledby="ar-frise">
        <ArtistTimeline items={timeline} />
      </section>

      <section className="mt-12" aria-labelledby="ar-chiffres">
        <h2 className="sec-t" id="ar-chiffres">
          En chiffres
        </h2>
        <div className="ar-stats mt-4">
          <Stat n={albums.length} label={surVerso} />
          <Stat n={songs.length} label="sons" />
          <Stat n={plKeys.length} label={plKeys.length > 1 ? 'punchlines proposées' : 'punchline proposée'} />
          <Stat n={note(moy)} label="note moyenne sur 5">
            {moy ? <Vin v={moy} z="0.9rem" /> : null}
          </Stat>
          <Stat n={nTot ? fk(nTot) : '–'} label={nTot === 1 ? 'note reçue' : 'notes reçues'} />
          <Stat
            n={votes ? fk(votes) : '–'}
            label={votes === 1 ? 'vote sur ses punchlines' : 'votes sur ses punchlines'}
          />
        </div>
        {best ? (
          <p className="mut mt-3 text-sm">
            Son {bestKd === 'Single' ? 'single' : bestKd === 'EP' ? 'EP' : 'album'} le mieux noté :{' '}
            <button className="lnk" onClick={() => nav({ v: 'al', al: best.al })}>
              {AL[best.al].t}
            </button>{' '}
            ({note(best.v)} sur 5).
          </p>
        ) : null}
        <div className="mt-5">
          <RealGenres info={info} />
        </div>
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
              <PlCard key={k} k={k} n={j + 1} />
            ))}
          </div>
        ) : (
          <Empty title="Pas encore de punchline">
            Personne n’a encore proposé de punchline de {nom}. Tu en connais une ? Propose-la depuis la fiche d’un de
            ses sons.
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
