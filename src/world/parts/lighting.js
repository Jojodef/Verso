/* La lumière d'un lieu : une suspension chaude (la seule à porter des ombres), un ciel doux et un contre-jour discret pour
   que les volumes se lisent de tous les côtés. L'ombre n'est recalculée que si quelque chose a changé de place. */
import { Color, DirectionalLight, HemisphereLight, PointLight, SpotLight } from 'three';
import { ease } from '../kit.js';
import { openCone, sphere } from '../lib.js';

/* ce que chaque ambiance demande : force du ciel, de la lampe, du contre-jour */
const LEVELS = {
  charbon: [1.7, 1.55, 0.7],
  neon: [2.9, 1.1, 1.2],
  warm: [1.9, 0.68, 0.5],
  beton: [2, 0.72, 0.55],
};

/** at = [x, z] de la suspension, y = sa hauteur. */
export function lighting(ctx, { at: [x, z], y = 1.72 }) {
  const { kit, height: H } = ctx,
    { tube, mesh, mat, glow, group } = kit;

  const sky = new HemisphereLight('#ffffff', '#5a4636', 1),
    back = new DirectionalLight('#ffe9d0', 0.5),
    lamp = new SpotLight('#ffffff', 1, 0, 1.18, 0.85, 1),
    halo = new PointLight('#ffffff', 1, 3.4, 1.1);
  back.position.set(3, 4, 5);
  lamp.position.set(x, y - 0.02, z);
  lamp.target.position.set(x, 0, z);
  halo.position.set(x, y - 0.12, z);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(1024, 1024);
  lamp.shadow.camera.near = 0.2;
  lamp.shadow.camera.far = 4;
  lamp.shadow.bias = -0.0012;
  lamp.shadow.normalBias = 0.012;
  lamp.shadow.radius = 5;
  ctx.add(sky, back, lamp, lamp.target, halo);

  // la suspension : le fil monte et se perd au-dessus du lieu
  const shade = mesh(
    openCone(0.055, 0.17, 0.17),
    mat('frame', { side: kit.DoubleSide, roughness: 0.5 }, 'abat'),
    [0, 0, 0],
    {
      cast: false,
    }
  );
  const bulb = mesh(sphere(0.062), glow('light'), [0, 0.035, 0], { cast: false, receive: false });
  const cap = tube(0.058, 0.03, 0.05, mat('metal'), [0, 0.165, 0], 24, { cast: false });
  const cord = tube(0.007, 0.007, H - y + 0.35, mat('bezel'), [0, 0.2, 0], 8, { cast: false });
  const set = group(shade, bulb, cap, cord);
  set.position.set(x, y, z);
  ctx.add(set);

  // les tubes de « Nocturne Néon » : un trait franc et une lueur
  const wash = new PointLight('#ffffff', 0, 2.6, 1.3);
  wash.position.set(1.15, 0.05, 0.62);
  ctx.add(wash);

  const white = new Color('#fff4e6');
  const s = { on: 0 };
  let level = LEVELS.charbon,
    neon = 0;
  const apply = () => {
    const p = kit.palette,
      k = 1 + s.on * 0.16;
    sky.intensity = level[0];
    back.intensity = level[2];
    lamp.color.set(p.light).lerp(white, 0.12);
    halo.color.set(p.light);
    lamp.intensity = 9 * level[1] * k;
    halo.intensity = 6.5 * p.glow * level[1] * k;
    shade.material.emissive.set(p.light); // l'abat-jour laisse passer la lumière
    shade.material.emissiveIntensity = 0.3;
    wash.intensity = neon;
    if (p['neon-2']) wash.color.set(p['neon-2']);
  };
  ctx.onTheme(room => {
    level = LEVELS[room] || LEVELS.charbon;
    neon = room === 'neon' ? 2.4 : 0;
    apply();
  });
  // la lumière monte un peu quand un disque joue
  ctx.onTick((dt, st, still) => {
    const to = st.on ? 1 : 0;
    if (s.on === to) return false;
    if (still) s.on = to;
    else ease(s, 'on', to, dt, 3.5);
    apply();
    return s.on !== to;
  });
}
