/* Incliner la pièce au doigt ou à la souris. L'angle ne passe pas par l'état React : on écrit `transform` directement, et
   la boucle d'images ne tourne que pendant le retour au repos. Au doigt, un glissement vertical reste le défilement de la
   page (touch-action: pan-y, studio.css) : on incline en partant de côté ou en biais.
   `room` va sur le cadre (avec les gestionnaires), `dio` sur ce qui pivote. Avec « réduire les animations », la pièce suit
   le doigt et reste où on la laisse, sans élan ni retour. */
import { useEffect, useRef } from 'react';
import { dragTilt, springStep, throwSpeed } from '../../lib/tilt.js';

const SLOP = { mouse: 6, other: 10 }; // px : en deçà, c'est un clic (un doigt tremble plus qu'une souris)

export function useTilt() {
  const dio = useRef(null);
  const state = useRef({ x: { a: 0, v: 0 }, y: { a: 0, v: 0 }, drag: null, raf: 0, dragged: false });
  const stop = () => {
    cancelAnimationFrame(state.current.raf);
    state.current.raf = 0;
  };
  useEffect(() => stop, []);

  const paint = () => {
    const { x, y } = state.current;
    if (dio.current) dio.current.style.transform = `rotateX(${x.a.toFixed(2)}deg) rotateY(${y.a.toFixed(2)}deg)`;
  };
  const settle = () => {
    const s = state.current;
    stop();
    let before = 0;
    const frame = now => {
      const dt = before ? (now - before) / 1000 : 1 / 60;
      before = now;
      s.x = springStep(s.x, dt);
      s.y = springStep(s.y, dt);
      paint();
      s.raf = s.x.rest && s.y.rest ? 0 : requestAnimationFrame(frame);
    };
    s.raf = requestAnimationFrame(frame);
  };
  const release = e => {
    const s = state.current,
      d = s.drag;
    if (!d || e.pointerId !== d.id) return;
    s.drag = null;
    e.currentTarget.classList.remove('turning');
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    // un doigt arrêté avant de se lever ne lance rien
    if (e.timeStamp - d.t > 80) s.x.v = s.y.v = 0;
    if (s.x.a || s.y.a) settle();
  };

  return {
    dio,
    handlers: {
      onPointerDown: e => {
        const s = state.current;
        if (e.button !== 0 || s.drag) return;
        s.dragged = false;
        s.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, turning: false };
        stop();
        s.x.v = s.y.v = 0;
      },
      onPointerMove: e => {
        const s = state.current,
          d = s.drag;
        if (!d || e.pointerId !== d.id) return;
        if (e.pointerType === 'mouse' && !e.buttons) return release(e); // bouton lâché hors du cadre
        const room = e.currentTarget;
        if (!d.turning) {
          // au doigt, un geste parti vers le haut ou le bas est un défilement : la pièce ne bouge pas
          if (e.pointerType !== 'mouse' && Math.abs(e.clientY - d.y) > Math.abs(e.clientX - d.x)) return;
          if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < (e.pointerType === 'mouse' ? SLOP.mouse : SLOP.other))
            return;
          // à partir d'ici c'est un glissement : on repart de ce point (pas de saut) et le clic qui suivra est avalé
          Object.assign(d, { turning: true, x: e.clientX, y: e.clientY, rx: s.x.a, ry: s.y.a, t: e.timeStamp });
          s.dragged = true;
          room.setPointerCapture(e.pointerId);
          room.classList.add('turning');
          return;
        }
        const dt = Math.max(e.timeStamp - d.t, 8) / 1000,
          rx = dragTilt(d.rx, d.y - e.clientY, room.clientHeight),
          ry = dragTilt(d.ry, e.clientX - d.x, room.clientWidth);
        s.x = { a: rx, v: throwSpeed((rx - s.x.a) / dt) };
        s.y = { a: ry, v: throwSpeed((ry - s.y.a) / dt) };
        d.t = e.timeStamp;
        paint();
      },
      onPointerUp: e => {
        const s = state.current,
          d = s.drag;
        // un simple clic a interrompu un retour : on le reprend
        if (d && !d.turning && (s.x.a || s.y.a)) {
          s.drag = null;
          if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) settle();
          return;
        }
        release(e);
      },
      onPointerCancel: release,
      // seulement la nôtre : au doigt, l'élément touché perd la sienne quand le cadre la prend
      onLostPointerCapture: e => {
        if (e.target === e.currentTarget) release(e);
      },
      // le clic qui suit un glissement ne doit ouvrir ni la pochette ni la télé ; au clavier (`detail` à 0), il passe
      onClickCapture: e => {
        const s = state.current;
        if (s.dragged && e.detail) {
          e.preventDefault();
          e.stopPropagation();
        }
        s.dragged = false;
      },
    },
  };
}
