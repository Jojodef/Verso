import { AL, S, artistIdsOf, typeOf } from '../../data/index.js';
import { useApp } from '../../store/AppContext.jsx';
import { useNav } from '../../store/useNav.js';
import { note } from '../../lib/format.js';
import { avg } from '../../store/selectors.js';
import { ArtistLinks } from '../ArtistLink.jsx';
import Icon from '../ui/Icon.jsx';
import { Cover } from '../ui/Media.jsx';
import { CertBadge, CertDisc } from '../Certification.jsx';
import { Vin } from '../ui/Vinyl.jsx';

function Heart({ k, className = '' }) {
  const { st, dispatch } = useApp();
  const f = !!st.f[k];
  return (
    <button
      className={'hrt ' + className + (f ? ' on' : '')}
      onClick={() => dispatch({ type: 'tg', m: 'f', key: k })}
      aria-pressed={f}
      aria-label={f ? 'Retirer des favoris' : 'Ajouter aux favoris'}
    >
      <Icon n="h" fill={f} />
    </button>
  );
}

/** La seule note d'une carte, cliquable : la moyenne (la tienne tant que personne d'autre n'a noté). */
function TileRate({ k, o, children }) {
  const { st } = useApp();
  const v = avg(st, o, k);
  return (
    <p className="tl-rate">
      <Vin v={v} z="1.25rem" k={k} act="rate" />
      <b className="num">{note(v)}</b>
      {children}
    </p>
  );
}

/** Carte d'album : pochette nue (favori en haut à droite), et une seule note sous le titre. */
export function AlbumTile({ id, noArtist = false, leaving = false }) {
  const nav = useNav();
  const a = AL[id],
    co = artistIdsOf(id).length > 1, // projet commun : les noms se lisent aussi sur la page d'un de ses artistes
    k = 'a:' + id;
  return (
    <article className={leaving ? 'tl has-disc part' : 'tl has-disc'} role="listitem">
      <div className="tlc">
        <CertDisc c={a.certification} />
        <button className="block w-full" onClick={() => nav({ v: 'al', al: id })} aria-label={`Ouvrir ${a.t}`}>
          <Cover a={id} className="lift" />
        </button>
        <CertBadge c={a.certification} />
        <Heart k={k} className="hrt-top" />
      </div>
      <h3 className="dp mt-3 truncate text-xl" style={{ lineHeight: 1.3 }}>
        {a.t.replaceAll('&', '&\u200B')}
      </h3>
      <p className={co ? 'tl-meta co' : 'tl-meta'}>
        {noArtist && !co ? null : (
          <>
            <span className="tl-ar">
              <ArtistLinks id={id} />
            </span>
            <span aria-hidden="true">·</span>
          </>
        )}
        <span className="shrink-0">
          {a.y} · {typeOf(id)}
        </span>
      </p>
      <TileRate k={k} o={a} />
    </article>
  );
}

/** Carte de son : comme un album, avec ▶ sur la pochette pour écouter l'extrait sur sa fiche. */
export function SoundTile({ id, leaving = false }) {
  const nav = useNav();
  const s = S[id],
    a = AL[s.al],
    k = 's:' + id;
  return (
    <article className={leaving ? 'tl part' : 'tl'} role="listitem">
      <div className="tlc">
        <button
          className="block w-full"
          onClick={() => nav({ v: 'tr', s: id })}
          aria-label={`Ouvrir la fiche du son ${s.t}`}
        >
          <Cover a={s.al} className="lift" alt={false} />
        </button>
        <button
          className="tpl"
          onClick={() => nav({ v: 'tr', s: id, pl: true })}
          aria-label={`Écouter l’extrait de ${s.t}`}
        >
          <Icon n="p" fill size={18} />
        </button>
        <Heart k={k} className="hrt-top" />
      </div>
      <h3 className="dp mt-3 truncate text-xl" style={{ lineHeight: 1.3 }}>
        {s.t}
      </h3>
      <p className={artistIdsOf(id).length > 1 ? 'tl-meta son co' : 'tl-meta son'}>
        <span className="tl-ar">
          <ArtistLinks id={id} />
        </span>
        <span aria-hidden="true">·</span>
        <span className="truncate">{a.t}</span>
      </p>
      <TileRate k={k} o={s}>
        <span className="mut meta hidden text-xs sm:inline">{s.d}</span>
      </TileRate>
    </article>
  );
}

/** Dernière carte d'une rangée écourtée : mène à la page « Voir tout ». */
export function MoreTile({ onClick, children }) {
  return (
    <div className="tl tl-fin" role="listitem">
      <button onClick={onClick}>
        {children}
        <Icon n="r" size={20} />
      </button>
    </div>
  );
}

/** Place d'une carte de son tant que les notes du compte ne sont pas lues : même gabarit que SoundTile, sans contenu. */
export function SoundSkeleton() {
  return (
    <article className="tl sq" aria-hidden="true">
      <div className="tlc">
        <span className="sq-b sq-cv" />
      </div>
      <div className="sq-l sq-t">
        <span className="sq-b" />
      </div>
      <div className="sq-l sq-m">
        <span className="sq-b" />
      </div>
      <div className="sq-l sq-r">
        <span className="sq-b" />
      </div>
    </article>
  );
}
