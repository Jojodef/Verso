/* Edit 2.5D d'une punchline : carte fixe (dernier plan, phrase entière) et aperçu animé. Dessin : lib/edit25d.js. */
import { useEffect, useMemo, useRef } from 'react';
import { AL, O, S, artistLine } from '../../data/index.js';
import { drawEdit, drawPoster, editFonts, posterTime } from '../../lib/edit25d.js';
import { storyboard } from '../../lib/storyboard.js';
import { useApp } from '../../store/AppContext.jsx';
import { explList, lineOf, propOf } from '../../store/selectors.js';

/** Storyboard, crédits et thème d'une punchline du catalogue ou proposée (l'explication principale aide à reconnaître la
 * tournure). `theme` : seulement pour une punchline proposée. */
export function useEdit(k) {
  const { st } = useApp();
  const p = propOf(st, k),
    line = lineOf(st, k),
    why = explList(st, k)[0]?.text || '',
    title = p ? p.title : S[O[k]].t,
    artist = p ? p.artist : artistLine(O[k]),
    year = AL[S[p ? p.s : O[k]]?.al]?.y,
    theme = p?.tag || '';
  return useMemo(
    () => ({ board: storyboard(line, why), meta: { artist, title, year }, theme }),
    [line, why, artist, title, year, theme]
  );
}

/** Image fixe, dessinée une seule fois, quand elle approche de l'écran. */
export function EditStill({ board, meta, look, width = 360 }) {
  const ref = useRef(null);
  useEffect(() => {
    let off = false;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        editFonts().then(
          () => !off && ref.current && drawEdit(ref.current.getContext('2d'), board, look, meta, posterTime(board))
        );
      },
      { rootMargin: '300px' }
    );
    io.observe(ref.current);
    return () => {
      off = true;
      io.disconnect();
    };
  }, [board, meta, look]);
  return <canvas ref={ref} width={width} height={(width * 16) / 9} aria-hidden="true" />;
}

/** Aperçu de l'image fixe (onglet Image), au format choisi ; ratio = hauteur / largeur. */
export function PosterStill({ board, meta, look, format, ratio }) {
  const ref = useRef(null);
  useEffect(() => {
    let off = false;
    editFonts().then(() => !off && drawPoster(ref.current.getContext('2d'), board, look, meta, format));
    return () => {
      off = true;
    };
  }, [board, meta, look, format, ratio]);
  return <canvas ref={ref} width={720} height={Math.round(720 * ratio)} aria-hidden="true" />;
}

/**
 * Aperçu animé en boucle. `clock` (ref, en secondes) garde la position quand on change un réglage (`look`, voir lib/edit-looks.js) ;
 * `onTick(t)` est appelé à chaque image, sans rendu React. `track` (facultatif, lib/local-audio.js) : son joué avec l'aperçu, qui donne
 * alors l'heure. `warp(t)` (calage au rythme) : instant de l'edit à montrer à la seconde t ; l'aperçu ne boucle plus.
 */
export function EditPreview({ board, meta, look, on, clock, onTick, track, warp }) {
  const ref = useRef(null);
  useEffect(() => {
    let id = 0,
      off = false,
      prev = 0;
    const paint = () => {
      const t = warp ? warp(clock.current) : clock.current;
      drawEdit(ref.current.getContext('2d'), board, look, meta, t);
      onTick(t);
    };
    const step = now => {
      if (off) return;
      // écart plafonné : au retour sur l'onglet, l'edit reprend où il en était
      const t = track?.sync(clock.current) ?? clock.current + (prev ? Math.min(0.1, (now - prev) / 1000) : 0);
      clock.current = warp ? t : t % board.dur;
      clock.seen = prev = now;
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
      track?.stop();
    };
  }, [board, meta, look, on, clock, onTick, track, warp]);
  return <canvas ref={ref} width={540} height={960} aria-hidden="true" />;
}
