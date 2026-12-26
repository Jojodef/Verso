/* La pièce en vraie 3D : ce composant pose le canvas, traduit les gestes (tourner, zoomer, toucher) et passe l'état au
   moteur (engine.js). Chargé à la demande par StudioStage.jsx, avec three.js. Mêmes props que StudioRoom.jsx, la pièce
   dessinée, qui le remplace si la 3D n'est pas possible (`onFail`). */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import Icon from '../components/ui/Icon.jsx';
import { usePop } from '../components/studio/usePop.js';
import { nm } from '../store/selectors.js';
import { albumOf, placeOf } from '../store/studio.js';
import { makeWorld } from './engine.js';
import { readPalette } from './palette.js';
import { PLACES } from './places/index.js';

const SLOP = { mouse: 5, other: 9 }; // px : en deçà, c'est un clic
const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Les gestes. La souris tourne, la molette zoome. Au doigt, la pièce est **verrouillée** tant que `free` est faux : les
    glissements vont à la page (touch-action), seul un toucher ouvre ce qu'il vise. `free` (« Explorer la 3D », plein
    écran, « Modifier ») : un doigt tourne, deux zooment. */
function useGestures(world, free, onTap) {
  const s = useRef({ p: new Map(), moved: false, turning: false, vx: 0, vy: 0, t: 0, span: 0, mid: null }).current;
  const at = e => {
    const r = e.currentTarget.getBoundingClientRect();
    return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height, r];
  };
  const pair = r => {
    const [a, b] = [...s.p.values()];
    return { span: Math.hypot(a.x - b.x, a.y - b.y), mid: [(a.x + b.x) / 2 / r.width, (a.y + b.y) / 2 / r.height] };
  };
  const up = e => {
    if (!s.p.delete(e.pointerId)) return;
    if (s.p.size > 1) return void Object.assign(s, pair(at(e)[2]));
    if (s.p.size) {
      s.turning = true; // il reste un doigt : il reprend la rotation d'où il est
      s.vx = s.vy = 0;
      return;
    }
    e.currentTarget.classList.remove('turning');
    if (s.turning && e.type === 'pointerup' && e.timeStamp - s.t < 70) world.current?.fling(s.vx, s.vy);
    s.turning = false;
  };
  return {
    onPointerDown: e => {
      if (e.button !== 0) return;
      // verrouillée : ce doigt n'est pas suivi, mais son toucher reste un clic
      if (!free && e.pointerType !== 'mouse') return void (s.moved = false);
      const [x, y, r] = at(e);
      if (!s.p.size) Object.assign(s, { moved: false, turning: false, vx: 0, vy: 0 });
      s.p.set(e.pointerId, { x: x * r.width, y: y * r.height, x0: x * r.width, y0: y * r.height });
      world.current?.hold();
      if (s.p.size === 2) {
        Object.assign(s, pair(r), { moved: true, turning: false });
        for (const id of s.p.keys()) e.currentTarget.setPointerCapture(id);
      }
    },
    onPointerMove: e => {
      const [fx, fy, r] = at(e),
        p = s.p.get(e.pointerId);
      if (!p) {
        if (e.pointerType === 'mouse' && !e.buttons)
          e.currentTarget.style.cursor = world.current?.pick(fx, fy) ? 'pointer' : '';
        return;
      }
      if (e.pointerType === 'mouse' && !e.buttons) return up(e); // bouton lâché hors du cadre
      const x = fx * r.width,
        y = fy * r.height,
        dx = x - p.x,
        dy = y - p.y;
      if (s.p.size === 1) {
        if (!s.turning) {
          const gx = x - p.x0,
            gy = y - p.y0;
          if (Math.hypot(gx, gy) < (e.pointerType === 'mouse' ? SLOP.mouse : SLOP.other)) return;
          s.turning = s.moved = true;
          s.t = e.timeStamp;
          p.x = x;
          p.y = y;
          e.currentTarget.setPointerCapture(e.pointerId);
          e.currentTarget.classList.add('turning');
          return;
        }
        const dt = Math.max(e.timeStamp - s.t, 4) / 1000,
          k = Math.min(1, dt / 0.05);
        s.vx += (dx / r.width / dt - s.vx) * k;
        s.vy += (dy / r.height / dt - s.vy) * k;
        s.t = e.timeStamp;
        p.x = x;
        p.y = y;
        world.current?.turn(dx / r.width, dy / r.height);
      } else if (s.p.size === 2) {
        p.x = x;
        p.y = y;
        const now = pair(r);
        if (s.span > 20) world.current?.zoom(s.span / Math.max(now.span, 20), now.mid);
        world.current?.pan(now.mid[0] - s.mid[0], now.mid[1] - s.mid[1]);
        Object.assign(s, now);
      } else {
        p.x = x;
        p.y = y;
      }
    },
    onPointerUp: up,
    onPointerCancel: up,
    onLostPointerCapture: up,
    // le clic, et non le doigt qui se lève : une fenêtre ouverte trop tôt recevrait le clic qui suit
    onClick: e => {
      if (s.moved) return void (s.moved = false);
      const [x, y] = at(e);
      onTap(world.current?.pick(x, y));
    },
  };
}

/** La molette zoome, sauf pendant qu'on fait défiler la page, et la lui rend quand on est au bout. */
function useWheel(canvas, world, big) {
  useEffect(() => {
    const el = canvas.current;
    let paged = 0,
      own = 0;
    const scrolled = () => (paged = performance.now());
    const wheel = e => {
      const now = performance.now();
      if (!big && !e.ctrlKey && now - paged < 350 && now - own > 350) return;
      const r = el.getBoundingClientRect(),
        px = e.deltaY * (e.deltaMode === 1 ? 16 : 1) * (e.ctrlKey ? 5 : 1),
        ok = world.current?.zoom(Math.exp(Math.max(-90, Math.min(90, px)) * 0.0022), [
          (e.clientX - r.left) / r.width,
          (e.clientY - r.top) / r.height,
        ]);
      if (ok || big || e.ctrlKey || now - own < 250) {
        e.preventDefault();
        own = ok ? now : own;
      }
    };
    el.addEventListener('wheel', wheel, { passive: false });
    window.addEventListener('scroll', scrolled, { passive: true });
    return () => {
      el.removeEventListener('wheel', wheel);
      window.removeEventListener('scroll', scrolled);
    };
  }, [canvas, world, big]);
}

/**
 * Comme StudioRoom, plus : `picked` = la place choisie dans « Modifier » ; `onPick(i)` : on y choisit une place en la
 * touchant (au lieu d'ouvrir la pochette) ; `paused` : une fenêtre est ouverte ; `note` : où en est
 * l'extrait (écrit dans la pièce en plein écran seulement) ; `onFail()` : pas de 3D ici.
 */
export default function World3D({
  theme,
  slots,
  on,
  tier,
  tierLabel,
  tv,
  osd,
  deckLabel,
  onCover,
  inspecting,
  onDeck,
  deckOff,
  onTv,
  onFill,
  picked = null,
  onPick,
  paused,
  note,
  onFail,
}) {
  const box = useRef(null),
    canvas = useRef(null),
    world = useRef(null);
  const [big, setBig] = useState(false);
  const [explore, setExplore] = useState(false); // au doigt : la pièce prend les gestes, la page ne défile plus dessus
  const [pop, open] = usePop(onCover, inspecting, slots.join() + !!onPick);
  const fail = useRef(onFail);
  fail.current = onFail;

  const state = {
    discs: slots.map(key => (key ? { key, al: albumOf(key) } : null)),
    on,
    tier,
    osd,
    tv: tv.kind,
    fill: !!(onFill || onPick),
    pop,
    pick: picked,
    paused,
  };
  const latest = useRef(state);
  latest.current = state;

  useLayoutEffect(() => {
    let w;
    try {
      w = makeWorld({
        canvas: canvas.current,
        places: PLACES,
        palette: readPalette(box.current),
        still: still(),
        onLost: () => fail.current(),
      });
    } catch (e) {
      console.warn('Verso : 3D indisponible, pièce dessinée à la place.', e.message);
      return void fail.current();
    }
    world.current = w;
    w.set(latest.current, true);
    const ro = new ResizeObserver(() => w.resize()),
      io = new IntersectionObserver(([e]) => w.show(e.isIntersecting));
    ro.observe(canvas.current);
    io.observe(canvas.current);
    return () => {
      ro.disconnect();
      io.disconnect();
      world.current = null;
      w.dispose();
    };
  }, []);

  // l'ambiance change : les variables CSS du cadre sont déjà les nouvelles
  const first = useRef(true);
  useLayoutEffect(() => {
    if (first.current) return void (first.current = false);
    world.current?.setPalette(readPalette(box.current));
  }, [theme]);
  useEffect(() => {
    world.current?.set(latest.current);
  }, [slots.join(), on, tier, osd, tv.kind, state.fill, pop, picked, paused]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (picked !== null) world.current?.face(picked);
  }, [picked]);

  const cover = i => {
    if (onPick) onPick(i);
    else if (slots[i]) open(i);
    else onFill?.(i);
  };
  const tap = hit => {
    if (!hit) return;
    if (hit.kind === 'disc') cover(hit.i);
    else if (hit.kind === 'deck') {
      if (onPick) onPick(0);
      else if (!deckOff) onDeck();
    } else if (tv.kind !== 'off' && !onPick) {
      setBig(false); // le lecteur s'ouvre dans la page
      onTv();
    }
  };
  const gestures = useGestures(world, big || explore || !!onPick, tap);
  useWheel(canvas, world, big);

  // plein écran : Échap et le défilement de la page
  useEffect(() => {
    if (!big) return;
    document.body.classList.add('w3-big');
    const key = e => {
      if (e.key !== 'Escape' || document.body.classList.contains('mo')) return;
      e.stopPropagation();
      setBig(false);
    };
    window.addEventListener('keydown', key, true);
    return () => {
      document.body.classList.remove('w3-big');
      window.removeEventListener('keydown', key, true);
    };
  }, [big]);
  useEffect(() => {
    if (!onPick) return;
    setBig(false);
    setExplore(false);
  }, [!!onPick]); // eslint-disable-line react-hooks/exhaustive-deps

  const keys = {
    ArrowLeft: () => world.current?.turn(0.12, 0),
    ArrowRight: () => world.current?.turn(-0.12, 0),
    ArrowUp: () => world.current?.turn(0, 0.08),
    ArrowDown: () => world.current?.turn(0, -0.08),
    '+': () => world.current?.zoom(0.8),
    '-': () => world.current?.zoom(1.25),
  };
  return (
    <div
      ref={box}
      className={
        'st-room w3' +
        (on ? ' on' : '') +
        (onPick ? ' free' : '') +
        (big ? ' big' : '') +
        (explore && !onPick ? ' explore' : '')
      }
      data-room={theme}
    >
      <canvas
        ref={canvas}
        className="w3-c"
        tabIndex={0}
        role="img"
        aria-label={`Le Disquaire en 3D, ${tierLabel}. Flèches pour tourner, plus et moins pour zoomer ; les disques sont dans les boutons qui suivent.`}
        onKeyDown={e => {
          if (!keys[e.key] || e.ctrlKey || e.metaKey) return;
          e.preventDefault();
          keys[e.key]();
        }}
        {...gestures}
      />
      {/* les mêmes choses au clavier et au lecteur d'écran : un bouton n'apparaît que quand il a le focus */}
      <div className="w3-keys">
        {slots.map((key, i) =>
          key || onFill || onPick ? (
            <button key={i} type="button" onClick={() => cover(i)} aria-pressed={onPick ? picked === i : undefined}>
              {placeOf(i)} : {key ? (onPick ? nm(key) : `voir « ${nm(key)} » en 3D`) : 'emplacement libre'}
            </button>
          ) : null
        )}
        {onPick ? null : (
          <>
            <button type="button" onClick={onDeck} disabled={deckOff} aria-pressed={on}>
              {deckLabel}
            </button>
            <button type="button" onClick={onTv} disabled={tv.kind === 'off'}>
              {tv.label}
            </button>
          </>
        )}
      </div>
      {big || onPick ? null : (
        <button type="button" className="w3-mode" onClick={() => setExplore(x => !x)}>
          <Icon n={explore ? 'x' : '3d'} size={16} />
          {explore ? 'Verrouiller la 3D' : 'Explorer la 3D'}
        </button>
      )}
      {big && note ? (
        <p className="w3-note" role="status">
          {note}
        </p>
      ) : null}
      <div className="w3-bar" role="group" aria-label="Vue">
        <button type="button" onClick={() => world.current?.zoom(0.75)} aria-label="Zoomer">
          <Icon n="pl" size={18} />
        </button>
        <button type="button" onClick={() => world.current?.zoom(1.34)} aria-label="Dézoomer">
          <Icon n="mo" size={18} />
        </button>
        <button type="button" onClick={() => world.current?.home()} aria-label="Revenir à la vue de départ">
          <Icon n="ho" size={18} />
        </button>
        {onPick ? null : (
          <button
            type="button"
            onClick={() => setBig(b => !b)}
            aria-label={big ? 'Quitter le plein écran' : 'Voir en plein écran'}
            aria-pressed={big}
          >
            <Icon n={big ? 'x' : 'fs'} size={18} />
          </button>
        )}
      </div>
    </div>
  );
}
