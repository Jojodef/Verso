/* Le disque de collection du palier, en CSS 3D (sans WebGL) : on le fait tourner au doigt ou à la souris, un appui le
   retourne. Il revient se poser de biais et la boucle s'arrête. Au dos, le pseudo. Styles : trophy.css. */
import { useEffect, useRef } from 'react';
import { REST, landing, settled, spring, tilt } from '../lib/trophy.js';

const EDGE = [-5, -3, -1, 1, 3, 5]; // l'épaisseur : des ronds empilés, en % de la taille / 10
const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** `tier` : une ligne de TIERS ; `name` : ce qu'on lit au dos. */
export default function Trophy({ tier, name, className = '' }) {
  const box = useRef(null),
    disc = useRef(null);
  const m = useRef({ ry: REST.ry, rx: REST.rx, vy: 0, vx: 0, to: REST.ry, raf: 0, last: 0, drag: null }).current;

  const paint = () => {
    const el = disc.current;
    if (!el) return;
    el.style.transform = `rotateX(${m.rx}deg) rotateY(${m.ry}deg)`;
    el.style.setProperty('--sh', m.ry * 1.6 + m.rx + 'deg'); // le reflet tourne plus vite que le disque
  };
  const loop = now => {
    m.raf = 0;
    const dt = m.last ? (now - m.last) / 1000 : 1 / 60;
    m.last = now;
    if (!m.drag) {
      [m.ry, m.vy] = spring(m.ry, m.vy, m.to, dt, 38, 6.5);
      [m.rx, m.vx] = spring(m.rx, m.vx, REST.rx, dt);
      if (settled(m.ry, m.vy, m.to) && settled(m.rx, m.vx, REST.rx)) {
        m.ry = m.to % 360;
        m.to = m.ry;
        m.rx = REST.rx;
        m.vx = m.vy = m.last = 0;
        paint();
        return;
      }
    }
    paint();
    if (!m.drag) m.raf = requestAnimationFrame(loop);
  };
  const run = () => {
    if (still() && !m.drag) {
      m.ry = m.to;
      m.rx = REST.rx;
      m.vx = m.vy = 0;
      return paint();
    }
    if (!m.raf) {
      m.last = 0;
      m.raf = requestAnimationFrame(loop);
    }
  };
  // il arrive en tournant, une seule fois
  useEffect(() => {
    if (!still()) {
      m.ry = REST.ry - 220;
      run();
    }
    paint();
    return () => {
      cancelAnimationFrame(m.raf);
      m.raf = 0;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const move = e => {
    const d = m.drag;
    if (!d || d.id !== e.pointerId) return;
    if (e.pointerType === 'mouse' && !e.buttons) return up({ type: 'perdu', pointerId: d.id }); // relâchée hors du disque
    const dx = e.clientX - d.x,
      dy = e.clientY - d.y,
      dt = Math.max(e.timeStamp - d.t, 1) / 1000;
    if (!d.moved && Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 6) return;
    if (!d.moved) {
      d.moved = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    const k = 180 / box.current.offsetWidth;
    m.ry += dx * k;
    m.rx = tilt(m.rx - dy * k * 0.5);
    m.vy = 0.6 * m.vy + 0.4 * ((dx * k) / dt);
    Object.assign(d, { x: e.clientX, y: e.clientY, t: e.timeStamp });
    run();
  };
  const up = e => {
    const d = m.drag;
    if (!d || d.id !== e.pointerId) return;
    m.drag = null;
    if (!d.moved) return run(); // un simple appui (voir onClick), ou un défilement : il finit de se poser
    if (e.type !== 'pointerup' || e.timeStamp - d.t > 80) m.vy = 0;
    m.vy = Math.max(-1400, Math.min(1400, m.vy));
    m.to = landing(m.ry, m.vy);
    m.skip = e.type === 'pointerup';
    run();
  };

  return (
    <button
      ref={box}
      type="button"
      className={'tro ' + className}
      aria-label={`${tier[2]}, le retourner`}
      onPointerDown={e => {
        if (e.button) return;
        m.skip = false;
        m.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: e.timeStamp };
      }}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onLostPointerCapture={e => e.target === e.currentTarget && up(e)}
      onClick={() => {
        if (m.skip) return void (m.skip = false); // la fin d'un glissement
        m.to = landing(m.to, 0) + 180;
        run();
      }}
    >
      <span className="tro-sh" />
      <span ref={disc} className={'tro-d t-' + tier[1]}>
        {EDGE.map(z => (
          <i key={z} className="tro-e" style={{ '--n': z }} />
        ))}
        <span className="tro-f">
          <span className={'cdisc c-' + tier[1]} />
          <span className="tro-g" />
          <b>V/</b>
        </span>
        <span className="tro-f dos">
          <span className={'cdisc c-' + tier[1]} />
          <span className="tro-g" />
          <b className={name.length > 9 ? 'long' : undefined}>{name}</b>
        </span>
      </span>
    </button>
  );
}
