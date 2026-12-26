/* Le disque de palier qu'on fait tourner (components/Trophy.jsx) : calculs purs. Angles en degrés, dt en secondes. */
import { clamp } from './vinyl3d.js';

/** Au repos, le disque est un peu de biais : on voit sa tranche. */
export const REST = { ry: -24, rx: 12 };

/** La face où le disque va se poser : la plus proche là où l'élan `v` (degrés par seconde) l'emmène. */
export const landing = (ry, v) => Math.round((ry - REST.ry + v * 0.35) / 180) * 180 + REST.ry;

/** Un pas de ressort amorti de `x` vers `to` : [x, v]. */
export function spring(x, v, to, dt, k = 60, c = 9) {
  const h = Math.min(dt, 1 / 30);
  const v2 = v + ((to - x) * k - v * c) * h;
  return [x + v2 * h, v2];
}
export const settled = (x, v, to) => Math.abs(x - to) < 0.05 && Math.abs(v) < 0.5;
export const tilt = rx => clamp(rx, -38, 38);
