/* Appui long (doigt ou souris), sans toucher au clic simple : `press(action)` donne les gestionnaires à poser sur
   l'élément, qui doit porter la classe `lp` (pas de menu ni de sélection iOS, voir studio.css). Un doigt qui bouge (on
   fait défiler) annule ; le clic qui suit un appui long est avalé. */
import { useEffect, useRef } from 'react';

const DELAY = 480; // ms
const SLOP = 9; // px

export function useLongPress() {
  const h = useRef({ timer: 0, x: 0, y: 0, fired: false, touch: false });
  const cancel = () => clearTimeout(h.current.timer);
  useEffect(() => cancel, []);
  return action => ({
    onPointerDown: e => {
      if (e.button !== 0) return;
      const s = h.current;
      cancel();
      s.fired = false;
      s.touch = e.pointerType !== 'mouse';
      s.x = e.clientX;
      s.y = e.clientY;
      s.timer = setTimeout(() => {
        s.fired = true;
        action();
      }, DELAY);
    },
    onPointerMove: e => {
      if (Math.hypot(e.clientX - h.current.x, e.clientY - h.current.y) > SLOP) cancel();
    },
    onPointerUp: cancel,
    onPointerCancel: cancel,
    onPointerLeave: cancel,
    onContextMenu: e => {
      if (h.current.touch) e.preventDefault();
    },
    onClickCapture: e => {
      // `detail` vaut 0 pour un clic du clavier : celui-là passe toujours
      if (h.current.fired && e.detail) {
        e.preventDefault();
        e.stopPropagation();
      }
      h.current.fired = false;
    },
  });
}
