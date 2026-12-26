/* Inclinaison de la pièce du Disquaire : les calculs, sans navigateur. Angles en degrés, vitesses en degrés par
   seconde. */

/** Butée : au-delà, la pièce se lit mal et ses bords sortent du cadre. */
export const TILT_MAX = 15;
const clamp = (v, max) => Math.min(max, Math.max(-max, v));

/** L'angle après avoir glissé de `delta` pixels sur un cadre de `size` pixels : un peu moins d'une largeur fait toute la
    course. */
export const dragTilt = (from, delta, size) => clamp(from + (delta / Math.max(size, 1)) * TILT_MAX * 2.4, TILT_MAX);

/** L'élan gardé au lâcher. */
export const throwSpeed = v => clamp(v, 140);

/** Un pas de `dt` secondes du retour au repos : un ressort bien amorti (il dépasse à peine). */
export function springStep({ a, v }, dt) {
  const step = Math.min(dt, 1 / 30); // une image en retard ne doit pas faire sauter le ressort
  const speed = v + (-55 * a - 11 * v) * step,
    angle = a + speed * step;
  if (Math.abs(angle) < 0.05 && Math.abs(speed) < 0.5) return { a: 0, v: 0, rest: true };
  return { a: clamp(angle, TILT_MAX), v: speed, rest: false };
}
