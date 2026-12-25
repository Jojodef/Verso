/* Les disques exposés. Une « place » est un repère accroché à un mur (ou posé ailleurs) : la pochette y arrive, en ressort
   quand on la touche et s'avance quand on la choisit dans « Modifier ». La pochette est nue : image exacte, sans lumière ni
   reflet par-dessus. */
import { ease } from '../kit.js';

const DIM = '#f2f2f2'; // les pochettes, un souffle sous le blanc pur : elles tiennent dans la pièce

/** spot = { wall, at: [x, y], size, lean } : le milieu du bas de la pochette, dans le repère du mur. `i` : son numéro. */
export function record(ctx, i, { wall, at: [x, y], size, lean = 0.1, d = 0.05 }) {
  const { kit } = ctx,
    { box, plane, mat, group, draw } = kit;
  const spot = group();
  kit.live(spot);
  spot.position.set(x, y, d);
  ctx.walls[wall].g.add(spot);

  // la pochette : une tranche sombre et l'image devant
  const face = plane(size, size, ctx.flat(DIM), [0, size / 2, 0.0072], { cast: false, receive: false }),
    body = box(size, size, 0.013, mat('bezel'), [0, 0, 0], 0.003),
    disc = group(body, face);
  disc.rotation.x = -lean;
  disc.visible = false;
  spot.add(disc);

  // place libre : un cadre en pointillé, seulement si on peut y mettre un disque
  const dash = kit.glow(
    'metal',
    {
      map: draw('libre', 256, 256, (c, w) => {
        c.strokeStyle = c.fillStyle = '#fff';
        c.lineWidth = 6;
        c.setLineDash([18, 14]);
        c.strokeRect(8, 8, w - 16, w - 16);
        c.fillRect(w / 2 - 22, w / 2 - 3, 44, 6);
        c.fillRect(w / 2 - 3, w / 2 - 22, 6, 44);
      }),
      transparent: true,
      opacity: 0.6,
      depthWrite: false,
    },
    'libre'
  );
  const hole = plane(size, size, dash, [0, size / 2, 0], { cast: false, receive: false });
  hole.rotation.x = -lean;
  hole.visible = false;
  spot.add(hole);

  // un peu plus large que la pochette : on vise au doigt
  const hit = kit.mesh(ctx.pad(size * 1.1, size * 1.1, 0.06), ctx.ghost, [0, size / 2, 0.01], {
    cast: false,
    receive: false,
  });
  spot.add(hit);
  hit.userData.hit = { kind: 'disc', i };
  ctx.hits.push(hit);

  const s = { z: 0, y: 0, k: 1 };
  let key = null,
    held = false;

  ctx.onState((st, now) => {
    const x = st.discs[i];
    hit.userData.hit.empty = !x;
    held = st.pop === i ? 'pop' : st.pick === i ? 'pick' : null;
    hole.visible = !x && st.fill;
    if (x?.key !== key) {
      key = x?.key || null;
      disc.visible = !!x;
      if (x) {
        face.material.map = ctx.covers.get(x.al);
        face.material.needsUpdate = true;
        if (!now) {
          s.y = size * 0.45; // il arrive d'en haut et se pose
          s.k = 0.72;
        }
      }
      ctx.shadows();
    }
  });
  ctx.onTick((dt, st, still) => {
    const z = held === 'pop' ? size * 0.8 : held === 'pick' ? size * 0.32 : 0,
      lift = held ? size * 0.05 : 0;
    if (s.z === z && s.y === lift && s.k === 1) return false;
    if (still) Object.assign(s, { z, y: lift, k: 1 });
    else {
      ease(s, 'z', z, dt, 13);
      ease(s, 'y', lift, dt, 11);
      ease(s, 'k', 1, dt, 11);
    }
    disc.position.set(0, s.y, s.z);
    hole.position.z = s.z;
    disc.scale.setScalar(s.k);
    disc.rotation.x = -lean * (1 - Math.min(1, s.z / size));
    ctx.shadows();
    return !(s.z === z && s.y === lift && s.k === 1);
  });
  return spot;
}
