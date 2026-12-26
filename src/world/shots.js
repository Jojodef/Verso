/* Le film de la pièce : le trajet de la caméra, pur et testé (shots.test.mjs). Des poses reliées sans à-coup (courbe
   d'Hermite, départ et arrivée à l'arrêt). La caméra reste du côté où les deux murs du fond sont debout. */

export const DUREE = 11; // secondes

/* [instant, yaw, pitch, zoom, x, y, z] : x, y, z = écart au milieu de la pièce (orbit.js) */
const POSES = [
  [0, 0.45, 0.58, 1, 0, 0, 0], // toute la pièce, d'un peu haut
  [2.4, 0.82, 0.44, 0.94, 0, 0, 0],
  [4.6, 1.12, 0.3, 0.66, -0.5, 0.05, 0.05], // les étagères
  [7.4, 0.4, 0.34, 0.6, 0.1, -0.15, -0.5], // la platine
  [9.4, 0.64, 0.42, 0.86, 0, -0.05, -0.15],
  [DUREE, Math.PI / 4, 0.46, 1, 0, 0, 0], // la vue de départ
];
const AXES = ['yaw', 'pitch', 'zoom', 'x', 'y', 'z'];

const pente = (i, a) =>
  i === 0 || i === POSES.length - 1 ? 0 : (POSES[i + 1][a] - POSES[i - 1][a]) / (POSES[i + 1][0] - POSES[i - 1][0]);

/** La pose de la caméra à l'instant `t` (secondes). */
export function pose(t) {
  const s = Math.min(DUREE, Math.max(0, t));
  let i = 0;
  while (i < POSES.length - 2 && s > POSES[i + 1][0]) i++;
  const p = POSES[i],
    q = POSES[i + 1],
    d = q[0] - p[0],
    u = (s - p[0]) / d,
    u2 = u * u,
    u3 = u2 * u;
  return Object.fromEntries(
    AXES.map((nom, n) => {
      const a = n + 1;
      return [
        nom,
        (2 * u3 - 3 * u2 + 1) * p[a] +
          (u3 - 2 * u2 + u) * d * pente(i, a) +
          (-2 * u3 + 3 * u2) * q[a] +
          (u3 - u2) * d * pente(i + 1, a),
      ];
    })
  );
}
