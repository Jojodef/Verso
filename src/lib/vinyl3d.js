/* Calculs de l'inspecteur 3D (components/inspector/VinylInspector3D.jsx) : rotation, élan, retournement, reflet, disque.
   Pur, sans navigateur. Angles en degrés ; `dt` compté en images de 60 Hz. */

/** Au-delà, on perdrait la pochette de vue : l'inclinaison haut / bas est bornée, le tour de côté est libre. */
export const TILT = 48;
export const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
export const clampTilt = rx => clamp(rx, -TILT, TILT);

/** Vrai quand c'est le dos qui est tourné vers nous. */
export const isBack = ry => Math.cos((ry * Math.PI) / 180) < 0;

/** « Retourner » : la face opposée, bien à plat, en continuant dans le même sens. */
export const flipTarget = ry => (Math.round(ry / 180) + 1) * 180;

/** L'élan après le relâchement : { v, moved } au bout de dt images ; `moved` = le chemin parcouru pendant ce temps. */
export function glide(v, dt, friction) {
  const next = v * friction ** dt;
  return { v: Math.abs(next) < 0.03 ? 0 : next, moved: v * dt };
}

/** Position du reflet (en % de la pochette) selon l'angle : il traverse quand on tourne. */
export const glareShift = (ry, rx) => clamp(Math.sin((ry * Math.PI) / 180) * 70 + rx * 0.5, -75, 75);

/**
 * La part du disque (en % de sa largeur, depuis son bord gauche) encore rangée dans la pochette : elle est découpée.
 * `left` et `width` : place du disque rentré, `slide` : de combien il sort, tous en côtés de pochette.
 */
export const discHidden = (out, left, width, slide) => clamp(((1 - left - out * slide) / width) * 100, 0, 100);

/** Au relâchement du disque : rentré (0) ou sorti (1). Un geste net décide, sinon la moitié parcourue. */
export const discRest = (out, v) => (v > 0.004 ? 1 : v < -0.004 ? 0 : out > 0.5 ? 1 : 0);

/** La plus grande taille entre min et max pour laquelle `fits(taille)` est vrai (au dixième près) ; min si rien ne tient. */
export function fitSize(fits, min, max) {
  if (fits(max)) return max;
  let lo = min,
    hi = max;
  while (hi - lo > 0.1) {
    const mid = (lo + hi) / 2;
    if (fits(mid)) lo = mid;
    else hi = mid;
  }
  return Math.floor(lo * 10) / 10;
}
