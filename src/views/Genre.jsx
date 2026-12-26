/* Page d'un genre (« Découvrir › Drill ») : tout ce qui le porte, en quatre onglets (st.gt). Règles : store/genres.js. */
import SongRow from '../components/cards/SongRow.jsx';
import { AlbumTile } from '../components/cards/Tiles.jsx';
import ScrollTabs from '../components/ScrollTabs.jsx';
import { Cover, Empty } from '../components/ui/Media.jsx';
import { S } from '../data/index.js';
import { useApp } from '../store/AppContext.jsx';
import { genreInfo } from '../store/genres.js';
import { useNav } from '../store/useNav.js';
import { useProgressive } from '../store/useProgressive.js';

const APERCU = 6;
const fr = n => n.toLocaleString('fr-FR');

function ArtistCard({ a }) {
  const nav = useNav();
  return (
    <li>
      <button className="gn-ar" onClick={() => nav({ v: 'ar', ar: a.id })}>
        <span className="gn-cv">
          <Cover a={a.albums.at(-1)} alt={false} />
        </span>
        <span className="min-w-0">
          <b>{a.nom}</b>
          <span className="mut meta">
            {a.albums.length} {a.albums.length > 1 ? 'disques' : 'disque'}
          </span>
        </span>
      </button>
    </li>
  );
}

const LISTES = {
  artistes: ['Artistes', ids => ids.map(a => <ArtistCard key={a.id} a={a} />), 'gn-ars', 'ul'],
  albums: ['Albums', ids => ids.map(al => <AlbumTile key={al} id={al} />), 'tlg', 'div'],
  sons: ['Sons', ids => ids.map(s => <SongRow key={s} id={s} />), 'slist', 'ul'],
};

function Liste({ k, ids }) {
  const [, rendre, classe, Boite] = LISTES[k];
  return <Boite className={classe}>{rendre(ids)}</Boite>;
}

/** Un onglet entier : par paquets, au fil du défilement. */
function Tout({ k, ids }) {
  const { n, repere, plus } = useProgressive(ids.length, k);
  return (
    <>
      <Liste k={k} ids={ids.slice(0, n)} />
      {n < ids.length ? (
        <div ref={repere} className="mt-6 text-center">
          <button className="btn s" onClick={plus}>
            Voir plus
          </button>
        </div>
      ) : null}
    </>
  );
}

/** Les premiers de l'onglet « Tout » ; pour les sons, un par disque. */
function apercu(k, ids) {
  if (k !== 'sons') return ids.slice(0, APERCU);
  const vus = new Set();
  const un = ids.filter(s => !vus.has(S[s].al) && vus.add(S[s].al));
  return (un.length >= APERCU ? un : ids).slice(0, APERCU);
}

export default function Genre() {
  const { st, dispatch } = useApp();
  const nav = useNav();
  const info = genreInfo(st.gn);
  if (!info)
    return (
      <Empty title="Genre introuvable">
        <button className="lnk" onClick={() => nav({ v: 'home' })}>
          Retour à l’accueil
        </button>
      </Empty>
    );
  const choisir = gt => dispatch({ type: 'set', patch: { gt } });
  const cles = Object.keys(LISTES).filter(k => info[k].length);
  const gt = cles.includes(st.gt) ? st.gt : 'all';
  const total = cles.reduce((t, k) => t + info[k].length, 0);

  return (
    <>
      <nav className="pcrumb mb-5" aria-label="Fil d’Ariane">
        <button onClick={() => nav({ v: 'home' })}>Découvrir</button> › <span>{info.nom}</span>
      </nav>
      <h1 className="dp gn-t">{info.nom}</h1>
      <div className="mt-4 mb-5">
        <ScrollTabs
          label={'Ce qui porte le genre ' + info.nom}
          current={gt}
          onPick={choisir}
          tabs={[['all', 'Tout'], ...Object.entries(LISTES).map(([k, [t]]) => [k, t])].map(([k, t]) => [
            k,
            <>
              {t} <span className="meta">{fr(k === 'all' ? total : info[k].length)}</span>
            </>,
          ])}
        />
      </div>
      {gt === 'all' ? (
        cles.map(k => (
          <section key={k} className="mt-8 first:mt-0">
            <div className="mb-3 flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
              <h2 className="sec-t">{LISTES[k][0]}</h2>
              {info[k].length > APERCU ? (
                <button
                  className="lnk pb-1 text-sm"
                  onClick={() => {
                    choisir(k);
                    window.scrollTo(0, 0);
                  }}
                >
                  Voir les {fr(info[k].length)} →
                </button>
              ) : null}
            </div>
            <Liste k={k} ids={apercu(k, info[k])} />
          </section>
        ))
      ) : (
        <Tout k={gt} ids={info[gt]} />
      )}
    </>
  );
}
