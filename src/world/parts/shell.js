/* La coque d'un lieu : une dalle, un sol et quatre murs. Chaque mur est un repère où l'on accroche des choses (x le long du
   mur, y la hauteur, z vers l'intérieur) ; il se couche quand la caméra passe derrière lui (voir engine.js). */
import { WALLS } from '../orbit.js';

const T = 0.08; // épaisseur des murs
const S = 0.12; // celle de la dalle

const wallShade = (x, w, h) => {
  // les deux angles, puis le pied et le haut du mur
  for (const [x0, x1, a] of [[0, w * 0.3, 0.5], [w, w * 0.7, 0.5]]) {
    const g = x.createLinearGradient(x0, 0, x1, 0);
    g.addColorStop(0, `rgba(0,0,0,${a})`);
    g.addColorStop(0.35, `rgba(0,0,0,${a * 0.38})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, w, h);
  }
  const g = x.createLinearGradient(0, h, 0, 0);
  g.addColorStop(0, 'rgba(0,0,0,.5)');
  g.addColorStop(0.14, 'rgba(0,0,0,.14)');
  g.addColorStop(0.4, 'rgba(0,0,0,0)');
  g.addColorStop(0.75, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(0,0,0,.3)');
  x.fillStyle = g;
  x.fillRect(0, 0, w, h);
}; // prettier-ignore

const floorShade = (x, w, h) => {
  for (const [x0, y0, x1, y1] of [[0, 0, w * 0.2, 0], [0, 0, 0, h * 0.2], [w, 0, w * 0.9, 0], [0, h, 0, h * 0.9]]) {
    const g = x.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, 'rgba(0,0,0,.5)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, w, h);
  }
}; // prettier-ignore

/* lames de parquet : blanc teinté par la couleur du sol, joints sombres et veines */
const planks = (x, w, h) => {
  const n = 12,
    p = h / n;
  for (let i = 0; i < n; i++) {
    let left = -((i * 0.37) % 0.6) * w;
    for (let j = 0; left < w; j++) {
      const len = w * (0.42 + ((i * 7 + j * 5) % 5) * 0.06),
        v = 214 + ((i * 53 + j * 91) % 42);
      x.fillStyle = `rgb(${v},${v},${v})`;
      x.fillRect(left, i * p, len, p);
      x.strokeStyle = 'rgba(0,0,0,.10)';
      x.lineWidth = 1;
      for (let k = 1; k < 5; k++) {
        const y = i * p + (k * p) / 5;
        x.beginPath();
        x.moveTo(left, y);
        x.bezierCurveTo(left + len * 0.3, y - 3, left + len * 0.6, y + 4, left + len, y);
        x.stroke();
      }
      x.fillStyle = 'rgba(0,0,0,.5)';
      x.fillRect(left, i * p, 2.5, p);
      left += len;
    }
    x.fillStyle = 'rgba(0,0,0,.5)';
    x.fillRect(0, i * p, w, 2.5);
  }
};

/* béton : nuages pâles et grain */
const concrete = (x, w, h) => {
  x.fillStyle = '#ececec';
  x.fillRect(0, 0, w, h);
  for (let i = 0; i < 70; i++) {
    const cx = (i * 197) % w,
      cy = (i * 331) % h,
      r = 30 + ((i * 47) % 90),
      g = x.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, i % 2 ? 'rgba(255,255,255,.22)' : 'rgba(0,0,0,.07)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, w, h);
  }
  x.fillStyle = 'rgba(0,0,0,.16)';
  for (let i = 0; i < 900; i++) x.fillRect((i * 379) % w, (i * 673) % h, 1.4, 1.4);
};

/* les banches : joints et trous de coffrage */
const formwork = (x, w, h) => {
  x.strokeStyle = 'rgba(0,0,0,.34)';
  x.lineWidth = 2;
  for (let i = 1; i < 3; i++) {
    x.strokeRect(-4, (i * h) / 3, w + 8, h);
    x.strokeRect((i * w) / 3, -4, w, h + 8);
  }
  for (let c = 0; c < 3; c++)
    for (let r = 0; r < 3; r++)
      for (const [a, b] of [[0.18, 0.18], [0.82, 0.18], [0.18, 0.82], [0.82, 0.82]]) {
        x.beginPath();
        x.arc(((c + a) * w) / 3, ((r + b) * h) / 3, 4, 0, 7);
        x.fillStyle = 'rgba(0,0,0,.42)';
        x.fill();
        x.strokeStyle = 'rgba(255,255,255,.25)';
        x.stroke();
      }
}; // prettier-ignore

/** Pose dans `ctx.walls` les quatre murs { g, up } ; à mettre en premier dans la liste d'un lieu. */
export function shell(ctx) {
  const { kit, size, height: H } = ctx,
    [W, D] = size;
  const { box, plane, mat, group, shade, draw } = kit;

  ctx.add(box(W + 2 * T, S, D + 2 * T, mat('cap-r'), [W / 2, -S, D / 2], 0.01));
  const wood = draw('lames', 1024, 1024, planks),
    beton = draw('beton', 512, 512, concrete);
  const floor = plane(W, D, mat('floor', { map: wood, roughness: 0.7 }), [W / 2, 0.001, D / 2]);
  floor.rotation.x = -Math.PI / 2;
  kit.live(floor);
  const dark = shade(W, D, 'sol', floorShade, [W / 2, 0.002, D / 2]);
  dark.rotation.x = -Math.PI / 2;
  // l'ombre du lieu tout entier, sur rien : il flotte
  const under = shade(W * 2.1, D * 2.1, 'dessous', (x, w, h) => {
    const g = x.createRadialGradient(w / 2, h / 2, w * 0.1, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(0,0,0,.62)');
    g.addColorStop(0.45, 'rgba(0,0,0,.4)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, w, h);
  }, [W / 2, -S - 0.1, D / 2]); // prettier-ignore
  under.rotation.x = -Math.PI / 2;
  ctx.add(floor, dark, under);

  const banches = [];
  for (const [name, [nx, nz]] of Object.entries(WALLS)) {
    const len = nx ? D : W,
      tone = mat(nx ? 'wall-l' : 'wall-r', { map: beton }),
      g = group(
        box(len + 2 * T, H, T, tone, [len / 2, 0, -T / 2], 0),
        box(len + 2 * T, 0.018, T + 0.012, mat('wall-top'), [len / 2, H, -T / 2], 0),
        box(len, 0.075, 0.016, mat('wood-side'), [len / 2, 0, 0.008], 0.004),
        shade(len, H, 'mur', wallShade, [len / 2, H / 2, 0.002])
      );
    const f = kit.shade(len, H, 'banches', formwork, [len / 2, H / 2, 0.0015]);
    banches.push(kit.live(f));
    g.add(f);
    g.rotation.y = Math.atan2(nx, nz);
    g.position.set(nx < 0 || nz < 0 ? W : 0, 0, nx > 0 || nz < 0 ? D : 0);
    ctx.add(g);
    // le pied du mur reste quand le mur se couche : on garde le dessin de la pièce
    const foot = box(len + 2 * T, 0.045, T, mat('wall-top'), [len / 2, 0, -T / 2], 0);
    const base = group(foot);
    base.rotation.copy(g.rotation);
    base.position.copy(g.position);
    ctx.add(base);
    ctx.walls[name] = { g, up: 1 };
  }

  ctx.onTheme(room => {
    const m = room === 'beton' ? beton : wood;
    if (floor.material.map !== m) {
      floor.material.map = m;
      floor.material.needsUpdate = true;
    }
    for (const f of banches) f.visible = room === 'beton';
  });
}
