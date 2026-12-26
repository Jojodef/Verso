/* La galerie : des étagères sur un mur, de haut en bas, et leurs pochettes de gauche à droite. */
import { record } from './records.js';

/** from : numéro du premier disque ; rows : hauteurs des étagères ; cols : milieux des colonnes le long du mur. */
export function gallery(ctx, { wall, from, rows, cols, size = 0.47 }) {
  const { box, mat, group, glow, draw } = ctx.kit,
    w = ctx.walls[wall],
    x0 = cols[0] - size / 2 - 0.07,
    x1 = cols.at(-1) + size / 2 + 0.07,
    mid = (x0 + x1) / 2,
    set = group();
  const glowing = glow(
    'neon-1',
    {
      map: draw('lueur', 64, 128, (c, W, H) => {
        const g = c.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, 'rgba(255,255,255,.1)');
        g.addColorStop(0.14, 'rgba(255,255,255,.62)');
        g.addColorStop(1, 'rgba(255,255,255,0)');
        c.fillStyle = g;
        c.fillRect(0, 0, W, H);
      }),
      transparent: true,
      depthWrite: false,
      opacity: 0.7,
    },
    'lueur'
  );
  const tubes = [];
  for (const h of rows) {
    set.add(
      box(x1 - x0, 0.045, 0.15, mat('wood-front'), [mid, h - 0.045, 0.075], 0.01),
      box(x1 - x0, 0.028, 0.012, mat('wood-top'), [mid, h - 0.006, 0.148], 0.004), // le rebord qui retient les disques
      // les équerres, entre les pochettes du dessous : rien ne passe devant une image
      ...cols
        .slice(1)
        .map((x, i) => box(0.02, 0.06, 0.1, mat('wood-side'), [(x + cols[i]) / 2, h - 0.105, 0.05], 0.004))
    );
    const t = box(x1 - x0 - 0.04, 0.009, 0.009, glow('neon-1'), [mid, h - 0.058, 0.13], 0, {
      cast: false,
      receive: false,
    });
    // sa lueur sur le mur, derrière les pochettes
    const halo = ctx.kit.plane(x1 - x0 + 0.1, 0.42, glowing, [mid, h - 0.22, 0.004], { cast: false, receive: false });
    tubes.push(ctx.kit.live(t), ctx.kit.live(halo));
    set.add(t, halo);
  }
  w.g.add(set);
  ctx.onTheme(room => tubes.forEach(t => (t.visible = room === 'neon')));
  rows.forEach((h, r) =>
    cols.forEach((x, c) =>
      ctx.spots.set(from + r * cols.length + c, record(ctx, from + r * cols.length + c, { wall, at: [x, h], size }))
    )
  );
}
