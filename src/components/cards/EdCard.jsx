import { AL, S } from '../../data/index.js';
import { fk } from '../../lib/format.js';
import { useApp } from '../../store/AppContext.jsx';
import { edLk, nu } from '../../store/selectors.js';
import Icon from '../ui/Icon.jsx';

/**
 * Façade d'un edit TikTok : rien n'est chargé depuis TikTok avant le clic, et on le dit. `onLoad` : un vrai bouton (dans la
 * fenêtre) ; sans lui, un simple dessin de bouton, parce que c'est la carte entière qu'on touche.
 */
export function Facade({ onLoad }) {
  const bouton = (
    <>
      <Icon n="p" fill size={12} />
      Charger la vidéo
    </>
  );
  return (
    <span className="fac">
      {onLoad ? (
        <button className="btn" onClick={onLoad}>
          {bouton}
        </button>
      ) : (
        <span className="btn">{bouton}</span>
      )}
      <small>Au clic, la vidéo est chargée depuis TikTok.</small>
    </span>
  );
}

/** Vignette d'un edit TikTok / Reels / Shorts. list = ids des edits parcourables dans le lecteur. */
export default function EdCard({ e, list }) {
  const { st, dispatch } = useApp();
  const al = AL[e.al],
    s = S[e.s],
    fr = al.cl[e.fr] || al.cl[0],
    tiktok = e.p === 'TikTok' && !!e.vid,
    open = () => dispatch({ type: 'edo', id: e.id, list });
  return (
    <div
      className={tiktok ? 'edc facade' : 'edc'}
      role="button"
      tabIndex={0}
      aria-label={tiktok ? `Charger la vidéo depuis TikTok : ${e.h}` : `Voir l’edit : ${e.h}`}
      style={{ '--op': e.op, '--z': e.z }}
      onClick={open}
      onKeyDown={ev => {
        if (ev.key === 'Enter' || ev.key === ' ') {
          ev.preventDefault();
          open();
        }
      }}
    >
      <img src={fr} alt="" loading="lazy" decoding="async" />
      <i className={`gr ${e.am}`} />
      <span className="pt">{e.p}</span>
      {tiktok ? (
        <Facade />
      ) : (
        <span className="pl2">
          <Icon n="p" fill size={20} />
        </span>
      )}
      <span className="hk">{e.h}</span>
      <span className="mt">
        <b>@{nu(st, e.u)}</b>
        <em>
          <Icon n="h" fill size={11} /> {fk(edLk(st, e))}
        </em>
      </span>
      <span className="ab2">
        {al.t} · {s.t}
      </span>
    </div>
  );
}

/** Grille d'edits (fiche album, fiche son, page Edits, profil). */
export function EdGrid({ edits }) {
  const list = edits.map(e => e.id);
  return (
    <div className="edg">
      {edits.map(e => (
        <EdCard key={e.id} e={e} list={list} />
      ))}
    </div>
  );
}
