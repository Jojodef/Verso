/* Lecteur d'edit plein écran (simulé) : lecture/pause, edit précédent/suivant, like, note du son. */
import { useEffect, useState } from 'react';
import { AL, S } from '../../data/index.js';
import { dsec, fk } from '../../lib/format.js';
import { duDisque } from '../../lib/kind.js';
import { useApp } from '../../store/AppContext.jsx';
import { useNav } from '../../store/useNav.js';
import ArtistLink from '../ArtistLink.jsx';
import { EDA, edLk, nu } from '../../store/selectors.js';
import Icon from '../ui/Icon.jsx';
import { Avatar, Bdg } from '../ui/Media.jsx';
import { RateRow } from '../ui/Vinyl.jsx';
import { useModalFocus } from './useModalFocus.js';

function PlayerBody({ id }) {
  const { st, dispatch } = useApp();
  const nav = useNav();
  const e = EDA(st).find(x => x.id === id);
  const [ep, setEp] = useState(0); // progression 0 → 100
  const [on, setOn] = useState(true);

  // 10 images par seconde ; la boucle repart à zéro
  useEffect(() => {
    if (!on) return;
    const step = 100 / (dsec(e.d) * 10);
    const t = setInterval(() => setEp(x => (x + step >= 100 ? 0 : x + step)), 100);
    return () => clearInterval(t);
  }, [on, e.d]);

  const al = AL[e.al],
    s = S[e.s],
    i = st.edl.indexOf(e.id),
    lk = !!st.el[e.id],
    who = nu(st, e.u),
    img = Math.floor(ep / 50) % 2;
  return (
    <div className="edx">
      <div
        id="edst"
        className={'edst' + (on ? '' : ' pz')}
        role="button"
        tabIndex={0}
        aria-label="Lecture ou pause de l’edit"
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
          @{who} · {s.t}
        </span>
        <span className="pp">
          <Icon n={on ? 'q' : 'p'} fill size={26} />
        </span>
        <span className="edb">
          <i style={{ '--p': ep + '%' }} />
        </span>
      </div>

      <div className="edsd pn">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <p className="mut meta text-xs font-semibold tracking-wider uppercase">
              {e.p} · {e.d}
            </p>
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
          {s.t} · <b>{al.t}</b>, <ArtistLink name={al.ar} />
        </p>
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
  const ref = useModalFocus(!!st.ed);
  return (
    <div
      id="edp"
      ref={ref}
      className="mdl"
      role="dialog"
      aria-modal="true"
      aria-label="Lecteur d’edit"
      hidden={!st.ed}
      onClick={e => e.target === e.currentTarget && dispatch({ type: 'edx' })}
    >
      {st.ed ? <PlayerBody key={st.ed} id={st.ed} /> : null}
    </div>
  );
}
