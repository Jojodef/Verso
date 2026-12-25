import { AL, artistIdsOf, typeOf } from '../../data/index.js';
import { useApp } from '../../store/AppContext.jsx';
import { useNav } from '../../store/useNav.js';
import { note } from '../../lib/format.js';
import { avg } from '../../store/selectors.js';
import { ArtistLinks } from '../ArtistLink.jsx';
import { CertTag } from '../DetailParts.jsx';
import Icon from '../ui/Icon.jsx';
import { Cover } from '../ui/Media.jsx';
import { CertDisc } from '../Certification.jsx';
import { Vin } from '../ui/Vinyl.jsx';

export function Heart({ k }) {
  const { st, dispatch } = useApp();
  const f = !!st.f[k];
  return (
    <button
      className={'hrt' + (f ? ' on' : '')}
      onClick={() => dispatch({ type: 'tg', m: 'f', key: k })}
      aria-pressed={f}
      aria-label={f ? 'Retirer des favoris' : 'Ajouter aux favoris'}
    >
      <Icon n="h" fill={f} />
    </button>
  );
}

/**
 * Carte d'album : rien sur la pochette. Dessous, le titre en entier, le type du disque, les artistes et l'année, puis la
 * seule note (la moyenne, la tienne tant que personne d'autre n'a noté) et le favori.
 */
export function AlbumTile({ id, noArtist = false, leaving = false }) {
  const { st } = useApp();
  const nav = useNav();
  const a = AL[id],
    co = artistIdsOf(id).length > 1, // projet commun : les noms se lisent aussi sur la page d'un de ses artistes
    k = 'a:' + id,
    v = avg(st, a, k);
  return (
    <article className={leaving ? 'tl has-disc part' : 'tl has-disc'} role="listitem">
      <div className="tlc">
        <CertDisc c={a.certification} />
        <button className="block w-full" onClick={() => nav({ v: 'al', al: id })} aria-label={`Ouvrir ${a.t}`}>
          <Cover a={id} className="lift" />
        </button>
      </div>
      <h3 className="dp tl-t mt-3 text-xl" style={{ lineHeight: 1.3 }}>
        {a.t.replaceAll('&', '&\u200B')}
      </h3>
      <p className="tl-meta">
        <span className="kmark">{typeOf(id)}</span>
        {noArtist && !co ? null : (
          <span className="tl-ar">
            <ArtistLinks id={id} />
          </span>
        )}
        <span>
          {a.y}
          <CertTag c={a.certification} />
        </span>
      </p>
      <p className="tl-rate">
        <Vin v={v} z="1.25rem" k={k} act="rate" />
        <b className="num">{note(v)}</b>
        <Heart k={k} />
      </p>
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
