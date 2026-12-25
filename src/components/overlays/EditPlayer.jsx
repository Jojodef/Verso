/* Lecteur d'edit plein écran : la vraie vidéo pour un TikTok (lecteur officiel), un aperçu pour Reels et Shorts ; edit
   précédent/suivant, like, note du son. */
import { useEffect, useState } from 'react';
import { AL, S } from '../../data/index.js';
import { fk } from '../../lib/format.js';
import { duDisque } from '../../lib/kind.js';
import { tiktokAuthor } from '../../lib/edit-link.js';
import { tiktokPlayer, usePlayerState } from '../../lib/tiktok.js';
import { useApp } from '../../store/AppContext.jsx';
import { usePlayer } from '../../store/PlayerContext.jsx';
import { useNav } from '../../store/useNav.js';
import { ArtistLinks } from '../ArtistLink.jsx';
import { Facade } from '../cards/EdCard.jsx';
import { EDA, edLk, nu } from '../../store/selectors.js';
import Icon from '../ui/Icon.jsx';
import { Avatar, Bdg } from '../ui/Media.jsx';
import { RateRow } from '../ui/Vinyl.jsx';
import { useModalFocus } from './useModalFocus.js';

/** Aperçu d'un edit sans vidéo à lire ici (Reels, Shorts, TikTok refusé) : pochettes en fondu, lecture simulée. */
function Apercu({ e, al, who, son }) {
  const [ep, setEp] = useState(0); // progression 0 → 100, en boucle de 20 s
  const [on, setOn] = useState(true);

  useEffect(() => {
    if (!on) return;
    const t = setInterval(() => setEp(x => (x + 0.5) % 100), 100);
    return () => clearInterval(t);
  }, [on]);

  const img = Math.floor(ep / 50) % 2;
  return (
    <div
      id="edst"
      className={'edst' + (on ? '' : ' pz')}
      role="button"
      tabIndex={0}
      aria-label="Lecture ou pause de l’aperçu"
      style={{ '--z': e.z }}
      onClick={() => setOn(!on)}
      onKeyDown={ev => {
        if (ev.key === 'Enter' || ev.key === ' ') {
          ev.preventDefault();
          setOn(!on);
        }
      }}
    >
      <img
        className={'im' + (img === 0 ? ' on' : '')}
        src={al.cl[e.fr] || al.cl[0]}
        alt=""
        style={{ objectPosition: e.op }}
      />
      <img className={'im' + (img === 1 ? ' on' : '')} src={al.cl[1 - (e.fr || 0)] || al.cl[0]} alt="" />
      <i className={`gr ${e.am}`} />
      <span className="pt">{e.p}</span>
      <span className="hk">{e.h}</span>
      <span className="by">
        @{who} · {son}
      </span>
      <span className="pp">
        <Icon n={on ? 'q' : 'p'} fill size={26} />
      </span>
      <span className="edb">
        <i style={{ '--p': ep + '%' }} />
      </span>
    </div>
  );
}

// sur téléphone on arrive par « suivant », en bas de la fenêtre : la façade revient à l'écran (accolades : ne rien renvoyer)
const montrer = el => {
  el?.scrollIntoView({ block: 'nearest' });
};

function PlayerBody({ id }) {
  const { st, dispatch } = useApp();
  const nav = useNav();
  const audio = usePlayer();
  const e = EDA(st).find(x => x.id === id);
  const [sure, setSure] = useState(false); // suppression en deux temps
  const [frame, state] = usePlayerState();
  const tiktok = e.p === 'TikTok',
    // arrivé ici par « précédent / suivant » depuis un autre edit : la façade, pas la vidéo
    aCharger = tiktok && !!e.vid && !st.edtt,
    vid = tiktok && st.edtt && state !== 'refused' ? e.vid : null,
    by = tiktok ? tiktokAuthor(e.url) : '';

  // un seul son à la fois : la vidéo met en pause l'extrait de 30 s et ferme le panneau d'écoute
  useEffect(() => {
    if (!vid) return;
    if (audio.p.on) audio.toggle(audio.p.s);
    if (st.lp) dispatch({ type: 'lpx' });
  }, [vid]); // eslint-disable-line react-hooks/exhaustive-deps

  const al = AL[e.al],
    s = S[e.s],
    i = st.edl.indexOf(e.id),
    lk = !!st.el[e.id],
    who = nu(st, e.u);
  return (
    <div className="edx">
      {vid ? (
        <div id="edst" className="edst tt">
          <iframe
            ref={frame}
            src={tiktokPlayer(vid)}
            title={'Vidéo TikTok : ' + e.h}
            allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
            sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-presentation"
          />
        </div>
      ) : aCharger ? (
        <div id="edst" ref={montrer} className="edst tt facade">
          <img src={al.cl[0]} alt="" />
          <Facade onLoad={() => dispatch({ type: 'edtt' })} />
        </div>
      ) : (
        <Apercu e={e} al={al} who={who} son={s.t} />
      )}

      <div className="edsd pn">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <p className="mut meta text-xs font-semibold tracking-wider uppercase">{e.p}</p>
            <h2 className="dp mt-1 text-2xl">{e.h}</h2>
            <p className="mt-2 flex flex-wrap items-center gap-2 text-sm">
              <Avatar u={who} z="1.6rem" />
              <b>@{who}</b> <Bdg u={e.u} />
            </p>
          </div>
          <button className="vb x2" data-close onClick={() => dispatch({ type: 'edx' })} aria-label="Fermer le lecteur">
            <Icon n="x" />
          </button>
        </div>
        <p className="text-sm">
          {s.t} · <b>{al.t}</b>, <ArtistLinks id={e.s} />
        </p>
        {tiktok && !vid && !aCharger ? (
          <p className="mut text-sm" role="status">
            La vidéo ne peut pas être lue ici : ouvre-la sur TikTok.
          </p>
        ) : null}
        {e.url ? (
          <a className="lnk text-sm" href={e.url} target="_blank" rel="noopener noreferrer">
            <Icon n="ext" size={13} /> {by ? `Vidéo de @${by} sur ${e.p}` : `Ouvrir sur ${e.p}`}
          </a>
        ) : null}
        <button
          className="btn s"
          onClick={() => nav({ v: 'al', al: e.al, s: e.s })}
          style={{ justifyContent: 'center' }}
        >
          Voir la fiche {duDisque(al.kd)}
        </button>
        <button className="lnk text-center text-sm" onClick={() => nav({ v: 'tr', s: e.s })}>
          Ouvrir la fiche du son →
        </button>
        <div>
          <p className="mb-1 text-sm font-semibold">Note le son</p>
          <RateRow k={'s:' + e.s} z="1.5rem" />
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="ab lkb" onClick={() => dispatch({ type: 'edl', id: e.id, h: e.h })} aria-pressed={lk}>
            <Icon n="h" fill={lk} />
            <span>{fk(edLk(st, e))}</span>
          </button>
          <button
            className="ab"
            onClick={() => dispatch({ type: 'toast', m: 'Lien de l’edit copié (simulé pour l’instant)' })}
          >
            <Icon n="sh" />
            Partager
          </button>
        </div>
        {e.u === '*' ? (
          sure ? (
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
              <button
                className="lnk"
                style={{ color: 'var(--err)' }}
                onClick={() => dispatch({ type: 'edd', id: e.id })}
              >
                Oui, supprimer
              </button>
              <button className="lnk mut" onClick={() => setSure(false)}>
                Annuler
              </button>
            </p>
          ) : (
            <button className="lnk mut self-start text-sm" onClick={() => setSure(true)}>
              Supprimer mon edit
            </button>
          )
        ) : null}
        <div className="nv">
          <button className="ab" onClick={() => dispatch({ type: 'edv', d: -1 })}>
            <Icon n="l" size={16} />
            <span className="hidden sm:inline">Edit </span>précédent
          </button>
          <button className="ab" onClick={() => dispatch({ type: 'edv', d: 1 })}>
            <span className="hidden sm:inline">Edit </span>suivant
            <Icon n="r" size={16} />
          </button>
        </div>
        <p className="mut meta text-xs">
          {i + 1} sur {st.edl.length} · ← → pour changer, Échap pour fermer
        </p>
      </div>
    </div>
  );
}

export default function EditPlayer() {
  const { st, dispatch } = useApp();
  // un edit disparu de la liste (supprimé par son auteur, déconnexion) ferme le lecteur
  const found = !!st.ed && EDA(st).some(e => e.id === st.ed);
  useEffect(() => {
    if (st.ed && !found) dispatch({ type: 'edx' });
  }, [st.ed, found, dispatch]);
  const ref = useModalFocus(found);
  return (
    <div
      id="edp"
      ref={ref}
      className="mdl"
      role="dialog"
      aria-modal="true"
      aria-label="Lecteur d’edit"
      hidden={!found}
      onClick={e => e.target === e.currentTarget && dispatch({ type: 'edx' })}
    >
      {found ? <PlayerBody key={st.ed} id={st.ed} /> : null}
    </div>
  );
}
