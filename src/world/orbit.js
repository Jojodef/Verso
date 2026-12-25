/* La caméra du monde 3D : elle tourne autour d'un point (`yaw`, `pitch`, en radians), s'approche (`zoom`, 1 = tout le lieu
   tient dans le cadre) et peut viser un peu à côté du milieu (`x`, `y`, `z`). Calcul pur, testé (orbit.test.mjs) : `g` est
   ce qu'on demande, l'orbite le rejoint en douceur. */
export const PITCH = [0.05, 1.42];
export const ZOOM = [0.3, 1];
const FOLLOW = 13; // vitesse à laquelle la caméra rejoint ce qu'on demande (par seconde)
const FRICTION = 3.6; // l'élan s'éteint
const REST = 0.0006;

const clamp = (v, [a, b]) => Math.min(b, Math.max(a, v));

/** home = { yaw, pitch } : la vue de départ. */
export const makeOrbit = home => ({
  home,
  ...home,
  zoom: 1,
  x: 0,
  y: 0,
  z: 0,
  v: { yaw: 0, pitch: 0 },
  g: { ...home, zoom: 1, x: 0, y: 0, z: 0 },
});

/** Un geste : dx, dy en fraction du cadre. Un demi-cadre fait faire un quart de tour. */
export function turn(o, dx, dy) {
  o.g.yaw -= dx * Math.PI;
  o.g.pitch = clamp(o.g.pitch + dy * Math.PI * 0.55, PITCH);
}

/** S'approcher (f < 1) ou reculer (f > 1), vers le point `p` du lieu s'il est donné ; tout reculé, on revise le milieu. */
export function zoomBy(o, f, p) {
  const g = o.g,
    before = g.zoom;
  g.zoom = clamp(before * f, ZOOM);
  if (g.zoom === before) return false;
  if (g.zoom < before && p) {
    const k = 1 - g.zoom / before;
    for (const a of ['x', 'y', 'z']) g[a] += (p[a] - g[a]) * k;
  } else if (g.zoom > before) {
    const k = clamp((1 - g.zoom) / Math.max(1 - before, 1e-6), [0, 1]);
    for (const a of ['x', 'y', 'z']) g[a] *= k;
  }
  return true;
}

/** Déplacer le point visé (deux doigts), sans sortir du lieu (`reach`, demi-côté). */
export function pan(o, d, reach) {
  for (const a of ['x', 'y', 'z']) o.g[a] = clamp(o.g[a] + d[a], [-reach, reach]);
}

/** Vue de départ, par le plus court chemin. */
export function goHome(o) {
  const tour = Math.PI * 2;
  o.v.yaw = o.v.pitch = 0;
  o.g = {
    yaw: o.home.yaw + Math.round((o.yaw - o.home.yaw) / tour) * tour,
    pitch: o.home.pitch,
    zoom: 1,
    x: 0,
    y: 0,
    z: 0,
  };
}

/** Avance de dt secondes ; vrai tant que ça bouge. `still` (réduire les animations) : ni élan ni rattrapage. */
export function step(o, dt, still) {
  const { v, g } = o;
  if (still) {
    v.yaw = v.pitch = 0;
    Object.assign(o, g);
    return false;
  }
  dt = Math.min(dt, 0.05);
  if (v.yaw || v.pitch) {
    g.yaw += v.yaw * dt;
    g.pitch = clamp(g.pitch + v.pitch * dt, PITCH);
    const k = Math.exp(-FRICTION * dt);
    v.yaw *= k;
    v.pitch *= k;
    if (Math.hypot(v.yaw, v.pitch) < 0.02) v.yaw = v.pitch = 0;
  }
  const k = 1 - Math.exp(-FOLLOW * dt);
  let moving = !!(v.yaw || v.pitch);
  for (const a of ['yaw', 'pitch', 'zoom', 'x', 'y', 'z']) {
    const d = g[a] - o[a];
    if (Math.abs(d) < REST) o[a] = g[a];
    else {
      o[a] += d * k;
      moving = true;
    }
  }
  return moving;
}

/* Les murs d'un lieu et la direction (x, z) vers laquelle ils regardent, à l'intérieur. */
export const WALLS = { left: [1, 0], right: [0, 1], front: [0, -1], side: [-1, 0] };
/** Un mur se couche quand la caméra passe derrière lui : on voit toujours l'intérieur. */
export const wallUp = (wall, yaw, turned = 0) => {
  const [nx, nz] = WALLS[wall];
  return nx * Math.sin(yaw - turned) + nz * Math.cos(yaw - turned) > -0.08;
};
