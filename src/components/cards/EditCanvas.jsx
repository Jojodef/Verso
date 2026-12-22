/* Edit 2.5D d'une punchline : carte fixe (dernier plan, phrase entière) et aperçu animé. Dessin : lib/edit25d.js. */
import { useEffect, useMemo, useRef } from 'react';
import { AL, O, P, S } from '../../data/index.js';
import { drawEdit, editFonts, posterTime } from '../../lib/edit25d.js';
import { storyboard } from '../../lib/storyboard.js';
import { useApp } from '../../store/AppContext.jsx';
import { getA } from '../../store/selectors.js';

/** Storyboard et crédits d'une punchline (l'explication principale aide à reconnaître la tournure). */
export function useEdit(k) {
  const { st } = useApp();
  const why = getA(st, k).e || '';
  return useMemo(() => {
    const s = S[O[k]];
    return { board: storyboard(P[k], why), meta: { artist: AL[s.al].ar, title: s.t } };
  }, [k, why]);
}

/** Image fixe, dessinée une seule fois, quand elle approche de l'écran. */
export function EditStill({ board, meta, da, width = 360 }) {
  const ref = useRef(null);
  useEffect(() => {
    let off = false;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        editFonts().then(
          () => !off && ref.current && drawEdit(ref.current.getContext('2d'), board, da, meta, posterTime(board))
        );
      },
      { rootMargin: '300px' }
    );
    io.observe(ref.current);
    return () => {
      off = true;
      io.disconnect();
    };
  }, [board, meta, da]);
  return <canvas ref={ref} width={width} height={(width * 16) / 9} aria-hidden="true" />;
}

/**
 * Aperçu animé en boucle. `clock` (ref, en secondes) garde la position quand on change de direction artistique ;
 * `onTick(t)` est appelé à chaque image, sans rendu React.
 */
export function EditPreview({ board, meta, da, on, clock, onTick }) {
  const ref = useRef(null);
  useEffect(() => {
    let id = 0,
      off = false,
      prev = 0;
    const paint = () => {
      drawEdit(ref.current.getContext('2d'), board, da, meta, clock.current);
      onTick(clock.current);
    };
    const step = now => {
      if (off) return;
      // écart plafonné : au retour sur l'onglet, l'edit reprend où il en était
      if (prev) clock.current = (clock.current + Math.min(0.1, (now - prev) / 1000)) % board.dur;
      prev = now;
      paint();
      id = requestAnimationFrame(step);
    };
    editFonts().then(() => {
      if (off) return;
      if (on) id = requestAnimationFrame(step);
      else paint();
    });
    return () => {
      off = true;
      cancelAnimationFrame(id);
    };
  }, [board, meta, da, on, clock, onTick]);
  return <canvas ref={ref} width={540} height={960} aria-hidden="true" />;
}
