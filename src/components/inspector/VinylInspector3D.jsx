/* La pochette en 3D, en CSS seul (perspective, preserve-3d, rotateX / rotateY) : recto, dos, tranches et disque qu'on
   sort. La rotation ne passe pas par l'état de React : une boucle d'images écrit les transformations, et s'arrête dès que
   rien ne bouge. Chargée à la demande par Inspector.jsx. */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import '../../styles/vinyl3d.css';
import { AL, S, artistLine, typeOf } from '../../data/index.js';
import { LABELS } from '../../data/labels.js';
import { CERTIFS, CERT_HUE, certOf } from '../../lib/certif.js';
import { canPreview } from '../../lib/preview.js';
import {
  clamp,
  clampTilt,
  discHidden,
  discRest,
  fitSize,
  flipTarget,
  glareShift,
  glide,
  isBack,
} from '../../lib/vinyl3d.js';
import { useApp } from '../../store/AppContext.jsx';
import { usePlayer } from '../../store/PlayerContext.jsx';
import { platterTrack, slotsOf, trackFor } from '../../store/studio.js';
import { useNav } from '../../store/useNav.js';
import Sleeve from '../studio/Sleeve.jsx';
import Icon from '../ui/Icon.jsx';

const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const REST = [6, -22]; // l'angle de présentation : un peu de tranche visible
const SLIDE = 0.54; // de combien le disque sort, en côtés de pochette
const DISC = [0.13, 0.94]; // place et largeur du disque rentré (vinyl3d.css, .vx-disc), en côtés de pochette
const NEAR = 24; // px : un doigt qui manque de peu le bord du disque ne ferme pas la fenêtre
const FLOW = 22; // au-delà, les titres se suivent au lieu d'en prendre un par ligne

/** La pochette qu'on manipule. `onTap` : un appui sans glisser à côté de la pochette. */
function useRig(onTap) {
  const stage = useRef(null),
    rig = useRef(null),
    disc = useRef(null),
    glareF = useRef(null),
    glareB = useRef(null);
  const m = useRef(null);
  const [out, setOut] = useState(false); // ce que dit le bouton « Sortir / Ranger »
  const api = useRef(null);
  const tap = useRef(onTap);
  tap.current = onTap;

  if (!api.current) {
    const s = { rx: REST[0], ry: still() ? REST[1] : -75, vx: 0, vy: 0, out: 0, outTo: 0, w: 1, room: 1 };

    const paint = () => {
      if (!rig.current) return;
      // le disque sorti élargit l'ensemble : on le recentre et, si la place manque, on le réduit
      const scale = 1 - s.out * Math.max(0, 1 - (s.room - 16) / ((1.1 + SLIDE) * s.w));
      const shift = -s.out * (0.035 + SLIDE / 2) * s.w * scale * Math.cos((s.ry * Math.PI) / 180);
      rig.current.style.transform = `translate3d(${shift}px, 0, 0) scale(${scale}) rotateX(${s.rx}deg) rotateY(${s.ry}deg)`;
      disc.current.style.transform = `translate3d(${(s.out * SLIDE * 100) / DISC[1]}%, 0, 0)`;
      // La part rangée dans la pochette est découpée : un navigateur qui trierait mal les plans (Safari) ne peut plus la
      // peindre par-dessus. Les marges négatives laissent le halo des disques de diamant.
      if (s.cut !== s.out) {
        s.cut = s.out;
        const hidden = discHidden(s.out, DISC[0], DISC[1], SLIDE).toFixed(2);
        const [front, back] = disc.current.children; // l'envers est retourné : sa gauche est à droite
        front.style.clipPath = `inset(-20% -20% -20% ${hidden}%)`;
        back.style.clipPath = `inset(-20% ${hidden}% -20% -20%)`;
      }
      glareF.current.style.transform = `translate3d(${glareShift(s.ry, s.rx)}%, 0, 0)`;
      glareB.current.style.transform = `translate3d(${glareShift(s.ry - 180, s.rx)}%, 0, 0)`;
    };

    const frame = now => {
      s.raf = 0;
      const dt = clamp((now - s.last) / 16.67, 0, 3);
      s.last = now;
      const t = s.tween;
      if (t) {
        const k = t.dur ? clamp((now - t.t0) / t.dur, 0, 1) : 1,
          e = 1 - (1 - k) ** 3;
        s.rx = t.from[0] + (t.to[0] - t.from[0]) * e;
        s.ry = t.from[1] + (t.to[1] - t.from[1]) * e;
        if (k === 1) s.tween = null;
      } else if (!s.drag) {
        const y = glide(s.vy, dt, 0.91),
          x = glide(s.vx, dt, 0.85);
        s.ry += y.moved;
        s.rx = clampTilt(s.rx + x.moved);
        s.vy = y.v;
        s.vx = x.v;
      }
      if (s.out !== s.outTo) {
        s.out += (s.outTo - s.out) * (1 - 0.8 ** dt);
        if (Math.abs(s.outTo - s.out) < 0.004) s.out = s.outTo;
      }
      paint();
      if (s.tween || (!s.drag && (s.vx || s.vy)) || s.out !== s.outTo) wake();
    };
    const wake = () => {
      if (s.raf) return;
      s.last = performance.now();
      s.raf = requestAnimationFrame(frame);
    };

    const turn = (rx, ry, dur) => {
      s.vx = s.vy = 0;
      s.tween = { t0: performance.now(), dur: still() ? 0 : dur, from: [s.rx, s.ry], to: [clampTilt(rx), ry] };
      wake();
    };
    const setDisc = open => {
      s.outTo = open ? 1 : 0;
      if (still()) s.out = s.outTo;
      setOut(open);
      wake();
    };
    const release = e => {
      const d = s.drag;
      if (!d || d.id !== e.pointerId) return;
      s.drag = null;
      // arrêté avant de lâcher, ou animations réduites : pas d'élan
      if (e.timeStamp - d.t > 90 || still()) s.vx = s.vy = d.v = 0;
      const tapped = d.far < 7 && e.type === 'pointerup';
      s.tapped = tapped && d.outside;
      if (d.mode === 'disc') setDisc(tapped ? d.from < 0.5 : !!discRest(s.out, d.v));
      wake();
    };

    api.current = {
      s,
      paint,
      wake,
      turn,
      setDisc,
      flip: () => {
        const to = flipTarget(s.tween ? s.tween.to[1] : s.ry);
        // au recto, elle revient de biais : bien de face, on ne verrait plus son épaisseur
        if (to % 360 === 0) turn(REST[0], to + REST[1], 650);
        else turn(0, to, 650);
      },
      handlers: {
        onPointerDown: e => {
          if (e.button !== 0 || s.drag) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          const d = disc.current.getBoundingClientRect(),
            grazes =
              e.clientX > d.left - NEAR && e.clientX < d.right + NEAR && e.clientY > d.top && e.clientY < d.bottom;
          s.tween = null;
          s.tapped = false;
          s.vx = s.vy = 0;
          s.drag = {
            id: e.pointerId,
            mode: e.target.closest('.vx-disc') ? 'disc' : 'sleeve',
            outside: (e.target === e.currentTarget || e.target.classList.contains('vx-floor')) && !grazes,
            x: e.clientX,
            y: e.clientY,
            t: e.timeStamp,
            v: 0,
            far: 0,
            from: s.out,
          };
        },
        onPointerMove: e => {
          const d = s.drag;
          if (!d || d.id !== e.pointerId) return;
          const dx = e.clientX - d.x,
            dy = e.clientY - d.y,
            ms = Math.max(8, e.timeStamp - d.t);
          d.x = e.clientX;
          d.y = e.clientY;
          d.t = e.timeStamp;
          d.far += Math.abs(dx) + Math.abs(dy);
          if (d.mode === 'disc') {
            // pochette retournée : « sortir » se fait vers la gauche
            d.v = ((isBack(s.ry) ? -1 : 1) * dx) / (SLIDE * s.w);
            s.out = s.outTo = clamp(s.out + d.v, 0, 1);
          } else {
            const k = 150 / s.w; // glisser sur toute la pochette fait presque un demi-tour
            s.ry += dx * k;
            s.rx = clampTilt(s.rx - dy * k * 0.6);
            // l'élan reste léger : une part seulement de la vitesse du doigt
            s.vy = clamp(((dx * k) / ms) * 16.67 * 0.45 + s.vy * 0.3, -10, 10);
            s.vx = clamp(((-dy * k * 0.6) / ms) * 16.67 * 0.45 + s.vx * 0.3, -5, 5);
          }
          wake();
        },
        onPointerUp: release,
        onPointerCancel: release,
        // seulement la nôtre : au doigt, l'élément touché perd la sienne quand la scène la prend, et cela remonte ici
        onLostPointerCapture: e => {
          if (e.target === e.currentTarget) release(e);
        },
        // sur `click` et non au lâcher : sinon, au doigt, le clic tomberait ensuite sur la page découverte dessous
        onClick: () => {
          if (s.tapped) tap.current();
          s.tapped = false;
        },
        onKeyDown: e => {
          const d = { ArrowLeft: [0, -18], ArrowRight: [0, 18], ArrowUp: [12, 0], ArrowDown: [-12, 0] }[e.key];
          if (!d) return;
          e.preventDefault();
          turn(s.rx + d[0], s.ry + d[1], 200);
        },
      },
    };
  }

  useLayoutEffect(() => {
    const { s, paint, turn } = api.current;
    const measure = () => {
      s.w = rig.current.offsetWidth || 1;
      s.room = stage.current.clientWidth || 1;
      paint();
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(stage.current);
    turn(REST[0], REST[1], 750); // la pochette arrive de biais
    return () => {
      ro.disconnect();
      cancelAnimationFrame(s.raf);
      s.raf = 0;
    };
  }, []);

  return { stage, rig, disc, glareF, glareB, out, ...api.current };
}

/** Le texte du dos prend la plus grande taille qui fait tenir tous les titres, sans en couper un. */
function useFit(list) {
  useLayoutEffect(() => {
    const el = list.current;
    const titles = [...el.querySelectorAll('span')];
    let done = '';
    const fit = () => {
      // chercher la taille coûte une dizaine de mises en page : une seule fois par taille de cadre et état des polices
      const key = `${el.clientWidth}×${el.clientHeight} ${document.fonts?.status}`;
      if (key === done) return;
      done = key;
      const max = Math.max(8, el.clientWidth * 0.058);
      el.style.fontSize = `${fitSize(
        px => {
          el.style.fontSize = `${px}px`;
          return (
            el.scrollHeight <= el.clientHeight + 1 &&
            el.scrollWidth <= el.clientWidth + 1 &&
            titles.every(t => t.scrollWidth <= t.clientWidth + 1)
          );
        },
        4,
        max
      )}px`;
    };
    fit();
    document.fonts?.ready.then(() => el.isConnected && fit());
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [list]);
}

/** Le dos de la pochette : titres, année, label et certification, tels qu'ils sont dans les données. */
function Back({ al, s }) {
  const a = AL[al],
    cert = certOf(a.certification),
    list = useRef(null);
  useFit(list);
  return (
    <div className="vx-frame">
      <div className="vx-bh">
        <b>{a.t}</b>
        <span>{artistLine(al)}</span>
      </div>
      <ol ref={list} className="vx-tl" data-cols={a.tr.length > FLOW ? 'flow' : a.tr.length > 9 ? 2 : 1}>
        {a.tr.map((t, i) => (
          <li key={t} className={t === s ? 'cur' : undefined}>
            <i aria-hidden="true">{i + 1}</i>
            {'\u00a0'}
            <span>{S[t].t}</span>
          </li>
        ))}
      </ol>
      <div className="vx-bf">
        <span>{[a.y, typeOf(al), LABELS[al]].filter(Boolean).join(' · ')}</span>
        {cert ? (
          <b className="vx-cert" style={{ '--hue': CERT_HUE[cert] }}>
            SNEP · {CERTIFS[cert]}
          </b>
        ) : null}
      </div>
    </div>
  );
}

/** al : l'album ; s : le son, si le disque inspecté en est un ; keep : le titre que la page sait déjà arrêter ; deck : la
    clé du disque quand on vient du Disquaire (on peut le poser sur la platine). */
export default function VinylInspector3D({ al, s, keep, deck }) {
  const { st, dispatch } = useApp();
  const nav = useNav();
  const { p, toggle, release } = usePlayer();
  const close = () => dispatch({ type: 'vix' });
  const r = useRig(close);
  const closeBtn = useRef(null);
  const a = AL[al],
    tier = certOf(a.certification) || 'none';

  // l'extrait : au Disquaire, celui que jouera la platine ; ailleurs, celui de ce disque déjà en cours, sinon le son
  // inspecté, sinon le titre que jouerait la platine
  const here = !!p.s && S[p.s]?.al === al,
    track = deck ? platterTrack(st, deck, p.s) : here ? p.s : s || trackFor(st, 'a:' + al),
    mine = p.s === track,
    on = mine && p.on,
    heard = canPreview(track),
    // au Disquaire seulement : ce disque est-il sur la platine ?
    placed = !!deck && slotsOf(st).slots[0] === deck,
    place = !!deck && !placed; // le bouton le pose, en plus de lancer l'extrait
  const started = useRef(null);
  const listen = () => {
    if (place) {
      dispatch({ type: 'deck', key: deck });
      if (on || !heard) return; // il joue déjà, ou il n'y a rien à entendre : on ne fait que le poser
    } else if (!deck && !mine) started.current = track; // au Disquaire, c'est la pièce qui arrêtera ce qu'elle joue
    toggle(track);
  };
  // fermer arrête ce qui a été lancé d'ici, sauf si la page en dessous a sa propre commande pour l'arrêter
  const leave = useRef(null);
  leave.current = () => {
    const t = started.current;
    if (t && t !== keep && !(st.v === 'al' && st.al === al)) release(t, st.v);
  };
  useEffect(() => () => leave.current(), []);

  useEffect(() => {
    // après la fenêtre, qui note d'abord d'où l'on vient pour y rendre le focus
    queueMicrotask(() => closeBtn.current?.focus({ preventScroll: true }));
  }, []);

  const see = () => {
    if (st.v === 'al' && st.al === al) close();
    else nav({ v: 'al', al });
  };
  const status = !mine
    ? placed
      ? 'Ce disque est sur la platine.'
      : null
    : p.tap
      ? 'Extrait prêt : appuie encore une fois sur « Écouter »'
      : p.st === 'load'
        ? 'Recherche de l’extrait…'
        : p.st === 'none'
          ? 'Extrait indisponible'
          : p.st === 'err'
            ? 'Extrait injoignable · réessaie'
            : `« ${S[track].t} » · extrait officiel 30 s`;

  return (
    <div className="vx">
      <header className="vx-head">
        <h2>{a.t}</h2>
        <p>
          {artistLine(al)} · {a.y}
        </p>
      </header>

      <div
        ref={r.stage}
        className={on ? 'vx-stage playing' : 'vx-stage'}
        tabIndex={0}
        role="group"
        aria-label="Pochette en 3D : glisse pour la tourner, ou utilise les flèches du clavier"
        {...r.handlers}
      >
        <span className="vx-floor" aria-hidden="true" />
        <div ref={r.rig} className="vx-rig">
          <div ref={r.disc} className="vx-disc" aria-hidden="true">
            {['vx-side', 'vx-side vx-side-b'].map(cls => (
              <span key={cls} className={`${cls} c-${tier}`}>
                <i className="vx-label">
                  <b>{a.t}</b>
                </i>
              </span>
            ))}
          </div>
          <div className="vx-face vx-front" data-room={st.studio.theme} role="img" aria-label={`Pochette de ${a.t}`}>
            <Sleeve a={al} />
            <span ref={r.glareF} className="vx-glare" />
          </div>
          <div className="vx-face vx-back">
            <Back al={al} s={s} />
            <span ref={r.glareB} className="vx-glare" />
          </div>
          <span className="vx-edge vx-edge-r" />
          <span className="vx-edge vx-edge-l" />
          <span className="vx-edge vx-edge-t" />
          <span className="vx-edge vx-edge-b" />
        </div>
      </div>

      <div className="vx-row">
        <button type="button" className="chip" onClick={r.flip}>
          Retourner
        </button>
        <button type="button" className="chip" onClick={() => r.setDisc(!r.out)}>
          {r.out ? 'Ranger le disque' : 'Sortir le disque'}
        </button>
      </div>
      <p className="vx-status" role="status">
        {status}
        {mine && p.st === 'ok' && p.link ? (
          <>
            {' · '}
            <a className="lnk" href={p.link} target="_blank" rel="noopener noreferrer">
              {p.from}
            </a>
          </>
        ) : null}
      </p>
      <div className="vx-row">
        <button
          type="button"
          className={place ? 'btn s vx-place' : 'btn s'}
          onClick={listen}
          disabled={!place && (!heard || (mine && p.st === 'none'))}
          aria-busy={mine && p.st === 'load'}
        >
          <Icon n={on && !place ? 'q' : 'p'} fill size={14} />
          {place ? (heard ? 'Écouter / Poser sur la platine' : 'Poser sur la platine') : on ? 'Pause' : 'Écouter'}
        </button>
        <button type="button" className="chip" onClick={see}>
          Voir la fiche
        </button>
        <button ref={closeBtn} type="button" className="chip" data-close onClick={close}>
          Fermer
        </button>
      </div>
    </div>
  );
}
