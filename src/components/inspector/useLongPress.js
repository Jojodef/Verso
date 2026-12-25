/* Appui long (doigt ou souris), sans toucher au clic simple : `press(action)` donne les gestionnaires à poser sur
   l'élément, qui doit porter la classe `lp` (pas de menu ni de sélection iOS, voir theme.css). Un doigt qui bouge (on
   fait défiler) annule ; le clic qui suit un appui long est avalé. */
import { useEffect, useRef } from 'react';

const DELAY = 480; // ms
const SLOP = 9; // px

/* L'action se déclenche doigt encore posé : en se levant, il produit un clic là où il se trouve, donc sur la fenêtre qui
   vient de s'ouvrir (il la refermerait, ou toucherait un bouton) ou sur l'élément d'origine. On avale ce clic, et lui
   seul : un nouvel appui, ou un clic du clavier (`detail` à 0), passe toujours. */
function swallowReleaseClick() {
  const stop = () => {
    window.removeEventListener('click', eat, true);
    window.removeEventListener('pointerdown', stop, true);
  };
  const eat = e => {
    if (!e.detail) return;
    e.preventDefault();
    e.stopPropagation();
    stop();
  };
  window.addEventListener('click', eat, true);
  window.addEventListener('pointerdown', stop, true);
}

export function useLongPress() {
  const h = useRef({ timer: 0, x: 0, y: 0, touch: false });
  const cancel = () => clearTimeout(h.current.timer);
  useEffect(() => cancel, []);
  return action => ({
    onPointerDown: e => {
      if (e.button !== 0) return;
      const s = h.current;
      cancel();
      s.touch = e.pointerType !== 'mouse';
      s.x = e.clientX;
      s.y = e.clientY;
      s.timer = setTimeout(() => {
        swallowReleaseClick();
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
  });
}
