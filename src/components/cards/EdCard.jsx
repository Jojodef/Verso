import { useEffect, useState } from 'react';
import { AL, S } from '../../data/index.js';
import { fk } from '../../lib/format.js';
import { tiktokThumb, usePlayerState, useReachable } from '../../lib/tiktok.js';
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
  // TikTok : le lecteur officiel en pause sert de miniature ; la pochette reste dessous tant qu'il ne montre rien
  const vid = e.p === 'TikTok' ? e.vid : null;
  const [box, ok] = useReachable(vid ? e.url : null);
  const [frame, state] = usePlayerState();
  const [loaded, setLoaded] = useState(false);
  const [late, setLate] = useState(false);
  useEffect(() => {
    if (!loaded) return;
    // il ne dit pas toujours qu'il est prêt : sans refus au bout d'un moment, on le montre
    const t = setTimeout(() => setLate(true), 2500);
    return () => clearTimeout(t);
  }, [loaded]);
  const player = ok && state !== 'refused',
    video = player && (late || state === 'ready');
  return (
    <div
      ref={box}
      className={video ? 'edc vrai' : 'edc'}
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
      <img src={fr} alt="" loading="lazy" decoding="async" />
      {player ? (
        <iframe
          ref={frame}
          src={tiktokThumb(vid)}
          title=""
          inert
          aria-hidden="true"
          sandbox="allow-scripts allow-same-origin"
          allow="encrypted-media"
          referrerPolicy="strict-origin-when-cross-origin"
          onLoad={() => setLoaded(true)}
        />
      ) : null}
      <i className={`gr ${e.am}`} />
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
