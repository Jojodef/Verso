/* Ce qui est posé au sol : tapis, pouf, bac de réserve, plante, pile de disques et casque. Chaque meuble est un module à
   part, placé par `at` = [x, z] depuis le coin du fond. */
import { TorusGeometry } from 'three';
import { lathe, leaf } from '../lib.js';

const put = (ctx, g, [x, z], turn = 0) => {
  g.position.set(x, g.position.y, z);
  g.rotation.y = turn;
  ctx.add(g);
};

export function rug(ctx, { at, size: [w, d] }) {
  const { box, mat, group, plane, draw } = ctx.kit;
  const motif = draw('tapis', 1024, 1024, (x, W) => {
    x.strokeStyle = '#fff';
    const line = (m, l, dash = []) => {
      x.lineWidth = l;
      x.setLineDash(dash);
      x.strokeRect(m, m, W - 2 * m, W - 2 * m);
    };
    line(34, 7);
    line(66, 4, [26, 18]);
    line(104, 4);
    x.setLineDash([]);
    for (const [r, l] of [[250, 7], [205, 4], [120, 6]]) {
      x.lineWidth = l;
      x.beginPath();
      x.moveTo(W / 2, W / 2 - r);
      x.lineTo(W / 2 + r, W / 2);
      x.lineTo(W / 2, W / 2 + r);
      x.lineTo(W / 2 - r, W / 2);
      x.closePath();
      x.stroke();
    }
    x.lineWidth = 5;
    for (const [a, b] of [[230, 230], [W - 230, 230], [230, W - 230], [W - 230, W - 230]])
      for (const r of [54, 26]) x.strokeRect(a - r, b - r, 2 * r, 2 * r);
    // la trame
    x.globalAlpha = 0.13;
    x.lineWidth = 1.5;
    for (let i = 0; i < W; i += 8) {
      x.beginPath();
      x.moveTo(0, i);
      x.lineTo(W, i);
      x.stroke();
    }
  }); // prettier-ignore
  const top = plane(
    w - 0.02,
    d - 0.02,
    mat('rug-line', { map: motif, transparent: true, opacity: 0.62, depthWrite: false, roughness: 1 }, 'tapis'),
    [0, 0.0165, 0]
  );
  top.rotation.x = -Math.PI / 2;
  const g = group(box(w, 0.015, d, mat('rug', { roughness: 1 }), [0, 0, 0], 0.006), top);
  // les franges des deux bouts
  for (const s of [-1, 1])
    for (let i = 0; i < 24; i++)
      g.add(
        box(
          0.008,
          0.005,
          0.05,
          mat('rug-line', { roughness: 1 }),
          [-w / 2 + ((i + 0.5) * w) / 24, 0, s * (d / 2 + 0.022)],
          0,
          { cast: false }
        )
      );
  put(ctx, g, at);
}

export function pouf(ctx, { at }) {
  const { mat, group, mesh } = ctx.kit;
  const side = mesh(
      lathe([[0, 0], [0.26, 0], [0.3, 0.03], [0.315, 0.11], [0.3, 0.2], [0.27, 0.225]]),
      mat('pouf-side')
    ),
    top = mesh(lathe([[0.275, 0.222], [0.24, 0.247], [0.12, 0.256], [0.03, 0.246], [0, 0.236]]), mat('pouf'));
  const seam = r => {
    const o = mesh(new TorusGeometry(r, 0.0045, 6, 60), mat('rug-line', { roughness: 0.9 }), [0, 0.226, 0], { cast: false });
    o.rotation.x = Math.PI / 2;
    return o;
  };
  const button = mesh(lathe([[0.024, 0.236], [0.02, 0.25], [0, 0.253]], 20), mat('pouf-side'), [0, 0, 0], { cast: false });
  const g = group(side, top, seam(0.274), button);
  g.position.y = 0.016;
  put(ctx, g, at);
} // prettier-ignore

/** Des disques debout, sans pochette du catalogue. */
export function crate(ctx, { at, turn }) {
  const { box, mat, group } = ctx.kit,
    w = 0.34,
    d = 0.36,
    g = group(
      box(w, 0.02, d, mat('wood-side'), [0, 0.01, 0], 0),
      ...[-1, 1].flatMap(s => [
        box(0.018, 0.085, d, mat('wood-front'), [(s * w) / 2, 0.02, 0], 0.004),
        box(0.018, 0.085, d, mat('wood-front'), [(s * w) / 2, 0.125, 0], 0.004),
        box(w, 0.085, 0.018, mat('wood-front'), [0, 0.02, (s * d) / 2], 0.004),
        box(w, 0.085, 0.018, mat('wood-front'), [0, 0.125, (s * d) / 2], 0.004),
      ])
    );
  for (let i = 0; i < 11; i++) {
    const s = box(
      0.3,
      0.3 + (i % 3) * 0.012,
      0.014,
      mat('s' + (1 + ((i * 3 + 1) % 4))),
      [0, 0.035, -0.145 + i * 0.027],
      0
    );
    s.rotation.x = -0.1 - (i % 4) * 0.02;
    g.add(s);
  }
  put(ctx, g, at, turn);
}

export function plant(ctx, { at }) {
  const { mat, group, mesh } = ctx.kit;
  const pot = mesh(lathe([[0, 0], [0.085, 0], [0.115, 0.19], [0.125, 0.19], [0.125, 0.215], [0.108, 0.215], [0.104, 0.18], [0, 0.178]]), mat('pot'));
  const g = group(pot),
    leaves = group();
  for (let i = 0; i < 13; i++) {
    const a = i * 2.4,
      inner = i < 5,
      l = mesh(leaf(inner ? 0.44 : 0.36, inner ? 0.13 : 0.15, inner ? 0.55 : 1.25), mat(i % 2 ? 'leaf-1' : 'leaf-2', { side: ctx.kit.DoubleSide }, 'feuille'));
    l.rotation.set(inner ? 0.16 : 0.42, a, 0, 'YXZ');
    leaves.add(l);
  }
  leaves.position.y = 0.17;
  g.add(leaves);
  put(ctx, g, at);
} // prettier-ignore

export function pile(ctx, { at }) {
  const { box, mat, group, tube, disk } = ctx.kit,
    g = group();
  [[0.1, 's1'], [-0.16, 's2'], [0.22, 's4'], [-0.05, 's3']].forEach(([r, tone], i) => {
    const s = box(0.31, 0.014, 0.31, mat(tone), [0, 0.017 * i, 0], 0.003);
    s.rotation.y = r;
    g.add(s);
  });
  const l = disk(0.045, mat('s2'), [0.02, 0.0765, 0.01]);
  l.rotation.x = -Math.PI / 2;
  g.add(tube(0.14, 0.14, 0.006, mat('vinyl'), [0.02, 0.07, 0.01], 56), l);
  put(ctx, g, at);
} // prettier-ignore

/** Un casque, debout sur ses coques. */
export function headphones(ctx, { at, turn }) {
  const { mat, group, mesh, tube } = ctx.kit;
  const arc = mesh(new TorusGeometry(0.115, 0.011, 10, 40, Math.PI), mat('deck-front'), [0, 0.105, 0]),
    pad = mesh(new TorusGeometry(0.107, 0.012, 8, 30, Math.PI * 0.6), mat('pouf'), [0, 0.105, 0]);
  pad.rotation.z = Math.PI * 0.2;
  const g = group(arc, pad);
  for (const s of [-1, 1]) {
    const cup = tube(0.058, 0.05, 0.03, mat('deck-front'), [0, 0, 0], 32),
      cush = tube(0.054, 0.054, 0.026, mat('pouf'), [0, 0, 0], 32),
      cap = tube(0.026, 0.022, 0.008, mat('metal'), [0, 0, 0], 24);
    for (const [o, x] of [[cup, 0.128], [cush, 0.098], [cap, 0.145]]) {
      o.rotation.z = (-s * Math.PI) / 2;
      o.position.set(s * x, 0.07, 0);
      g.add(o);
    }
  }
  g.position.y = 0.016;
  put(ctx, g, at, turn);
} // prettier-ignore
