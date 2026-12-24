import { AL, S } from '../../data/index.js';
import { useApp } from '../../store/AppContext.jsx';
import { useNav } from '../../store/useNav.js';
import { note } from '../../lib/format.js';
import { avg } from '../../store/selectors.js';
import ArtistLink from '../ArtistLink.jsx';
import Icon from '../ui/Icon.jsx';
import { Cover } from '../ui/Media.jsx';
import { CertBadge, CertDisc } from '../Certification.jsx';
import { Mini, Vin } from '../ui/Vinyl.jsx';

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

/** Carte d'album : pochette nue (favori en haut à droite), et une seule note cliquable sous le titre. */
export function AlbumTile({ id, noArtist = false }) {
  const { st } = useApp();
  const nav = useNav();
  const a = AL[id],
    k = 'a:' + id,
    v = avg(st, a, k);
  return (
    <article className="tl has-disc" role="listitem">
      <div className="tlc">
        <CertDisc c={a.certification} />
        <button className="block w-full" onClick={() => nav({ v: 'al', al: id })} aria-label={`Ouvrir ${a.t}`}>
          <Cover a={id} className="lift" />
        </button>
        <CertBadge c={a.certification} />
        <Heart k={k} className="hrt-top" />
      </div>
      <h3 className="dp mt-3 truncate text-xl" style={{ lineHeight: 1.3 }}>
        {a.t}
      </h3>
      <p className="tl-meta">
        {noArtist ? null : (
          <>
            <span className="tl-ar">
              <ArtistLink name={a.ar} />
            </span>
            <span aria-hidden="true">·</span>
          </>
        )}
        <span className="shrink-0">
          {a.y} · {a.kd}
        </span>
      </p>
      <p className="tl-rate">
        <Vin v={v} z="1.25rem" k={k} act="rate" />
        <b className="num">{note(v)}</b>
      </p>
    </article>
  );
}

/** Pochette de son : note, favori, et ▶ pour écouter l'extrait sur sa fiche. */
export function SoundTile({ id }) {
  const { st } = useApp();
  const nav = useNav();
  const s = S[id],
    a = AL[s.al],
    k = 's:' + id;
  return (
    <article className="tl snd" role="listitem">
      <div className="tlc">
        <button
          className="block w-full"
          onClick={() => nav({ v: 'tr', s: id })}
          aria-label={`Ouvrir la fiche du son ${s.t}`}
        >
          <Cover a={s.al} className="lift" alt={false} />
        </button>
        {st.f[k] ? <span className="sticker">Favori</span> : null}
        <button
          className="tpl"
          onClick={() => nav({ v: 'tr', s: id, pl: true })}
          aria-label={`Écouter l’extrait de ${s.t}`}
        >
          <Icon n="p" fill size={18} />
        </button>
        <div className="ov">
          <Vin v={st.r[k] || 0} z="1.1rem" k={k} act="rate" />
          <Heart k={k} />
        </div>
      </div>
      <h3 className="dp mt-3 truncate text-xl" style={{ lineHeight: 1.3 }}>
        {s.t}
      </h3>
      <p className="tl-meta">
        <span className="tl-ar">
          <ArtistLink name={a.ar} />
        </span>
        <span aria-hidden="true">·</span>
        <span className="truncate">{a.t}</span>
      </p>
      <p className="mt-1 flex flex-wrap items-center gap-x-3">
        <Mini v={avg(st, s, k)} />
        <span className="mut meta hidden text-xs sm:inline">{s.d}</span>
      </p>
    </article>
  );
}
