import { useState } from 'react';
import { AL, S } from '../../data/index.js';
import { fk } from '../../lib/format.js';
import { useTikTok } from '../../lib/tiktok.js';
import { useApp } from '../../store/AppContext.jsx';
import { edLk, nu } from '../../store/selectors.js';
import Icon from '../ui/Icon.jsx';

/** Vignette d'un edit TikTok / Reels / Shorts. list = ids des edits parcourables dans le lecteur. */
export default function EdCard({ e, list }) {
  const { st, dispatch } = useApp();
  const al = AL[e.al],
    s = S[e.s],
    fr = al.cl[e.fr] || al.cl[0],
    open = () => dispatch({ type: 'edo', id: e.id, list });
  // TikTok : la miniature de la vidéo remplace la pochette ; si elle ne vient pas, la pochette reste
  const [box, tt] = useTikTok(e.p === 'TikTok' ? e.url : null);
  const [casse, setCasse] = useState(null);
  const thumb = tt?.thumb && tt.thumb !== casse ? tt.thumb : null;
  return (
    <div
      ref={box}
      className={thumb ? 'edc vrai' : 'edc'}
      role="button"
      tabIndex={0}
      aria-label={`Voir l’edit : ${e.h}`}
      style={{ '--op': e.op, '--z': e.z }}
      onClick={open}
      onKeyDown={ev => {
        if (ev.key === 'Enter' || ev.key === ' ') {
          ev.preventDefault();
          open();
        }
      }}
    >
      <img
        src={thumb || fr}
        alt=""
        loading="lazy"
        decoding="async"
        referrerPolicy={thumb ? 'no-referrer' : undefined}
        onError={() => thumb && setCasse(thumb)}
      />
      {thumb ? null : <i className={`gr ${e.am}`} />}
      <span className="pt">{e.p}</span>
      <span className="pl2">
        <Icon n="p" fill size={20} />
      </span>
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
