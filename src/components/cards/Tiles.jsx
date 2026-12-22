import { AL, S } from '../../data/index.js';
import { useApp } from '../../store/AppContext.jsx';
import { useNav } from '../../store/useNav.js';
import { avg } from '../../store/selectors.js';
import ArtistLink from '../ArtistLink.jsx';
import Icon from '../ui/Icon.jsx';
import { Cover } from '../ui/Media.jsx';
import { CertBadge, CertDisc } from '../Certification.jsx';
import { Mini, Vin } from '../ui/Vinyl.jsx';

function Heart({ k }) {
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

/** Pochette d'album à noter d'un clic (accueil). */
export function AlbumTile({ id, noArtist = false }) {
  const { st } = useApp();
  const nav = useNav();
  const a = AL[id],
    k = 'a:' + id;
  return (
    <article className="tl has-disc" role="listitem">
      <div className="tlc">
        <CertDisc c={a.certification} />
        <button className="block w-full" onClick={() => nav({ v: 'al', al: id })} aria-label={`Ouvrir ${a.t}`}>
          <Cover a={id} className="lift" />
        </button>
        <CertBadge c={a.certification} />
        {st.f[k] ? <span className="sticker">Favori</span> : null}
        {a.reel ? <span className="bdg bg-card absolute top-2 left-2">Réel</span> : null}
        <div className="ov">
          <Vin v={st.r[k] || 0} z="1.1rem" k={k} act="rate" />
          <Heart k={k} />
        </div>
      </div>
      <h3 className="dp mt-3 truncate text-xl" style={{ lineHeight: 1.3 }}>
        {a.t}
      </h3>
      <p className="mut meta truncate text-sm">
        {noArtist ? null : <ArtistLink name={a.ar} />}
        {noArtist ? '' : ' · '}
        {a.y} · {a.kd}
      </p>
      <p className="mt-1">
        <Mini v={avg(st, a, k)} />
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
      <p className="mut meta truncate text-sm">
        <ArtistLink name={a.ar} /> · {a.t}
      </p>
      <p className="mt-1 flex flex-wrap items-center gap-x-3">
        <Mini v={avg(st, s, k)} />
        <span className="mut meta hidden text-xs sm:inline">{s.d}</span>
      </p>
    </article>
  );
}
