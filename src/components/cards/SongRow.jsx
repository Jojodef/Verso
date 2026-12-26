/* Un titre en ligne, façon tracklist : la petite pochette nue, le titre et les artistes (rien sur l'image). `SongRow` met à
   droite favori, note et écoute de l'extrait ; `NoteRow` (profil), ma note. Styles : `.slist` et `.srow` dans
   home-badges-drawer.css. */
import { useEffect, useRef } from 'react';
import { AL, S, artistLine, typeOf } from '../../data/index.js';
import { fmt } from '../../lib/format.js';
import { canPreview } from '../../lib/preview.js';
import { nm } from '../../store/selectors.js';
import { useApp } from '../../store/AppContext.jsx';
import { usePlayer } from '../../store/PlayerContext.jsx';
import { useNav } from '../../store/useNav.js';
import { ArtistLinks } from '../ArtistLink.jsx';
import { CertTag } from '../DetailParts.jsx';
import Icon from '../ui/Icon.jsx';
import MaDate from '../ui/NoteDate.jsx';
import { Cover } from '../ui/Media.jsx';
import { Vin } from '../ui/Vinyl.jsx';
import { Heart } from './Tiles.jsx';

/** Où en est l'extrait de cette ligne ; la page du titre (Deezer ou Apple Music) est citée pendant l'écoute. */
function Listening({ p }) {
  return (
    <p className="srow-st" role="status">
      {p.tap ? (
        'Extrait prêt : appuie encore une fois sur lecture'
      ) : p.st === 'load' ? (
        'Recherche de l’extrait…'
      ) : p.st === 'none' ? (
        'Extrait indisponible'
      ) : p.st === 'err' ? (
        'Extrait injoignable · réessaie'
      ) : (
        <>
          Extrait officiel 30 s
          {p.link ? (
            <>
              {' · '}
              <a className="lnk" href={p.link} target="_blank" rel="noopener noreferrer">
                {p.from}
              </a>
            </>
          ) : null}
        </>
      )}
    </p>
  );
}

export default function SongRow({ id, leaving = false }) {
  const { st, dispatch } = useApp();
  const nav = useNav();
  const { p, toggle, release } = usePlayer();
  const s = S[id],
    k = 's:' + id,
    r = st.r[k] || 0,
    cur = p.s === id,
    on = cur && p.on;
  const view = useRef(st.v);
  useEffect(() => () => release(id, view.current), [id, release]);
  const open = () => nav({ v: 'tr', s: id });
  return (
    <li className={'srow' + (cur ? ' cur' : '') + (leaving ? ' part' : '')}>
      {/* le titre mène au même endroit : la pochette n'a pas besoin d'un second arrêt au clavier */}
      <button className="srow-cv" onClick={open} tabIndex={-1} aria-hidden="true">
        <Cover a={s.al} alt={false} />
      </button>
      <div className="srow-tx">
        <button className="srow-t" onClick={open} title={`${s.t} · ${AL[s.al].t}`}>
          {s.t.replaceAll('&', '&\u200B')}
        </button>
        <p className="srow-s">
          <span className="kmark son">Son</span>
          <span className="srow-ar">
            <ArtistLinks id={id} />
          </span>
          <span>
            <CertTag c={s.certification} />
          </span>
        </p>
        {cur ? <Listening p={p} /> : null}
      </div>
      <div className="srow-acts">
        <Heart k={k} />
        <button
          className={r ? 'srow-n on' : 'srow-n'}
          onClick={() => dispatch({ type: 'rvo', s: id })}
          aria-haspopup="dialog"
          aria-label={r ? `${s.t} : ta note est ${fmt(r)} sur 5` : `Noter ${s.t}`}
        >
          <svg viewBox="0 0 100 100" aria-hidden="true">
            <use href="#vn" />
          </svg>
          <span>{r ? fmt(r) : 'Noter'}</span>
        </button>
        {canPreview(id) ? (
          <button
            className="srow-au"
            onClick={() => toggle(id)}
            aria-label={on ? `${s.t} : mettre en pause` : `${s.t} : écouter l’extrait officiel de 30 secondes`}
            aria-busy={cur && p.st === 'load'}
          >
            <Icon n={on ? 'q' : 'ca'} fill={on} size={17} />
          </button>
        ) : null}
      </div>
    </li>
  );
}

/** Un album ou un son du profil (`k` = 'a:…' ou 's:…') : la même ligne, avec ma note à droite et sa date s'il en a une.
    `children` : sous les artistes, à la place des deux (vinyles cliquables des « Écoutés », note d'un membre). Dans une
    section repliable, `dans` est son album (sa pochette n'est pas répétée) et `de` les artistes déjà écrits en tête (ils
    ne sont redits que s'ils diffèrent). */
export function NoteRow({ k, rang, dans, de, children }) {
  const { st } = useApp();
  const nav = useNav();
  const son = k[0] === 's',
    id = k.slice(2),
    al = son ? S[id].al : id;
  const open = () => nav(son ? { v: 'tr', s: id } : { v: 'al', al: id });
  return (
    <li className={rang ? 'srow li-r' : dans ? 'srow nu' : 'srow'}>
      {rang ? (
        <span className="li-n num" aria-label={`Numéro ${rang}`}>
          {rang}
        </span>
      ) : null}
      {dans ? null : (
        <button className="srow-cv" onClick={open} tabIndex={-1} aria-hidden="true">
          <Cover a={al} alt={false} />
        </button>
      )}
      <div className="srow-tx">
        <button className="srow-t" onClick={open}>
          {nm(k).replaceAll('&', '&\u200B')}
        </button>
        <p className="srow-s">
          <span className={son ? 'kmark son' : 'kmark'}>{son ? 'Son' : typeOf(al)}</span>
          {de === artistLine(id) ? null : (
            <span className="srow-ar">
              <ArtistLinks id={id} />
            </span>
          )}
        </p>
        {children || <MaDate k={k} className="srow-d" />}
      </div>
      {!children && st.r[k] ? (
        <div className="srow-ma">
          <Vin v={st.r[k]} z=".8rem" />
          <span className="meta">{fmt(st.r[k])}</span>
        </div>
      ) : null}
    </li>
  );
}

/** Place d'une ligne tant que les notes du compte ne sont pas lues : même gabarit, sans contenu. */
export function SongSkeleton() {
  return (
    <li className="srow sq" aria-hidden="true">
      <span className="srow-cv sq-b" />
      <div className="srow-tx">
        <span className="sq-b sq-t" />
        <span className="sq-b sq-m" />
      </div>
      <span className="srow-acts" />
    </li>
  );
}
