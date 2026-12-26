/* Le coin hi-fi, le long d'un mur : console, enceintes, télé cathodique, platine, le rebord de la pochette en cours et le
   disque de palier encadré. */
import { CanvasTexture, SRGBColorSpace } from 'three';
import { ease } from '../kit.js';
import { sphere } from '../lib.js';
import { record } from './records.js';

const TOP = 0.5; // dessus de la console

const grooves = (x, w, h, p) => {
  const c = w / 2;
  x.fillStyle = p.vinyl;
  x.fillRect(0, 0, w, h);
  for (let r = c * 0.4; r < c * 0.98; r += 3.2) {
    x.strokeStyle = Math.round(r) % 5 ? 'rgba(255,255,255,.05)' : 'rgba(255,255,255,.12)';
    x.lineWidth = 1.2;
    x.beginPath();
    x.arc(c, c, r, 0, 7);
    x.stroke();
  }
  // deux reflets en éventail, qui font voir le disque tourner
  for (const a of [0.5, 0.5 + Math.PI]) {
    const g = x.createConicGradient(a, c, c);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.05, 'rgba(255,255,255,.2)');
    g.addColorStop(0.1, 'rgba(255,255,255,0)');
    x.fillStyle = g;
    x.beginPath();
    x.arc(c, c, c, 0, 7);
    x.fill();
  }
  x.fillStyle = p.light;
  x.beginPath();
  x.arc(c, c, c * 0.35, 0, 7);
  x.fill();
  x.fillStyle = p.vinyl;
  x.fillRect(c - 2, c - c * 0.27, 4, c * 0.12);
  x.beginPath();
  x.arc(c, c, c * 0.035, 0, 7);
  x.fill();
};

/* le métal du disque de palier : les mêmes teintes que certification.css */
const TIERS = {
  none: [['#1b1b1a', '#3a3a37', '#111110', '#2c2c2a'], '#3a332c'],
  or: [['#a97a22', '#f0d27a', '#9a6e1e', '#e8c765'], '#7a5516'],
  platine: [['#8d9399', '#e6e9ec', '#7e848a', '#d5d9dd'], '#6a7076'],
  diamant: [['#dff4ff', '#a9d8f0', '#f4fbff', '#b9c8ff'], '#7fa6bd'],
};
const medal = tier => (x, w) => {
  const [tones, label] = TIERS[tier] || TIERS.none,
    c = w / 2,
    g = x.createConicGradient(0.4, c, c);
  for (let i = 0; i <= 8; i++) g.addColorStop(i / 8, tones[i % tones.length]);
  x.fillStyle = g;
  x.fillRect(0, 0, w, w);
  x.strokeStyle = 'rgba(0,0,0,.16)';
  for (let r = c * 0.4; r < c; r += 5) {
    x.beginPath();
    x.arc(c, c, r, 0, 7);
    x.stroke();
  }
  x.fillStyle = label;
  x.beginPath();
  x.arc(c, c, c * 0.34, 0, 7);
  x.fill();
  x.fillStyle = '#0d0d0c';
  x.beginPath();
  x.arc(c, c, c * 0.05, 0, 7);
  x.fill();
};

function speaker(ctx, x, z, turn) {
  const { box, mat, group, mesh, tube } = ctx.kit,
    g = group(box(0.2, 0.4, 0.19, mat('deck-front'), [0, 0, 0], 0.016));
  for (const [y, r] of [[0.14, 0.072], [0.3, 0.036]]) {
    const ring = tube(r, r, 0.012, mat('metal'), [0, y, 0.092], 40, { cast: false }),
      cone = tube(r * 0.86, r * 0.86, 0.014, mat('bezel'), [0, y, 0.092], 40, { cast: false }),
      dome = mesh(sphere(r * 0.34), mat('metal'), [0, y, 0.1], { cast: false });
    for (const o of [ring, cone]) {
      o.rotation.x = Math.PI / 2;
      o.position.y = y;
      o.position.z = 0.1;
    }
    g.add(ring, cone, dome);
  } // prettier-ignore
  g.position.set(x, TOP, z);
  g.rotation.y = turn;
  return g;
}

function television(ctx, x, z) {
  const { box, mat, group, mesh, tube, plane, glow, draw } = ctx.kit;
  const g = group(
    box(0.52, 0.46, 0.2, mat('tv-front'), [0, 0.04, 0.05], 0.04),
    box(0.4, 0.36, 0.16, mat('tv-front'), [0, 0.09, -0.1], 0.05), // le tube, à l'arrière
    box(0.41, 0.36, 0.02, mat('bezel'), [-0.035, 0.09, 0.147], 0.009),
    ...[-0.16, 0.16].map(a => box(0.08, 0.04, 0.16, mat('leg'), [a, 0, 0.02], 0.006))
  );
  for (const y of [0.38, 0.29]) {
    const k = tube(0.026, 0.03, 0.024, mat('metal'), [0.212, y, 0.15], 24, { cast: false });
    k.rotation.x = Math.PI / 2;
    k.position.y = y;
    k.position.z = 0.158;
    g.add(k);
  }
  for (let i = 0; i < 4; i++) g.add(box(0.05, 0.007, 0.004, mat('bezel'), [0.212, 0.17 + i * 0.022, 0.15], 0));

  // l'écran : ce que dit la platine, et quatre barres pendant l'extrait
  let osd = 'CH 00';
  const screen = draw('ecran', 320, 272, (c, w, h, p) => {
    const r = c.createRadialGradient(w * 0.45, h * 0.4, 10, w / 2, h / 2, w * 0.62);
    r.addColorStop(0, p.osd + '3a');
    r.addColorStop(1, p.screen);
    c.fillStyle = p.screen;
    c.fillRect(0, 0, w, h);
    c.fillStyle = r;
    c.fillRect(0, 0, w, h);
    c.fillStyle = p.osd;
    c.font = '500 46px "JetBrains Mono", monospace';
    c.textAlign = 'center';
    c.fillText(osd, w / 2, h * 0.47);
    c.fillStyle = 'rgba(0,0,0,.26)';
    for (let y = 0; y < h; y += 5) c.fillRect(0, y, w, 2);
    const v = c.createRadialGradient(w / 2, h / 2, h * 0.35, w / 2, h / 2, w * 0.66);
    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(1, 'rgba(0,0,0,.75)');
    c.fillStyle = v;
    c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(255,255,255,.07)';
    c.beginPath();
    c.moveTo(w * 0.1, 0);
    c.lineTo(w * 0.34, 0);
    c.lineTo(w * 0.12, h);
    c.lineTo(-w * 0.1, h);
    c.fill();
  }, { live: true }); // prettier-ignore
  g.add(plane(0.36, 0.305, ctx.flat('#ffffff', screen), [-0.035, 0.27, 0.1585], { cast: false, receive: false }));
  const bars = [0.55, 1, 0.4, 0.8].map((k, i) => {
    const b = plane(0.016, 0.05, glow('led'), [-0.035 - 0.036 + i * 0.024, 0.175, 0.1605], {
      cast: false,
      receive: false,
    });
    b.geometry.translate(0, 0.025, 0);
    b.userData.k = k;
    ctx.kit.live(b);
    g.add(b);
    return b;
  });
  const led = [glow('led'), glow('led-on')],
    lamp = mesh(sphere(0.012), led[0], [0.212, 0.12, 0.152], { cast: false, receive: false });
  g.add(ctx.kit.live(lamp));
  g.position.set(x, TOP, z);

  const hit = mesh(ctx.pad(0.54, 0.5, 0.34), ctx.ghost, [0, 0.25, 0], { cast: false, receive: false });
  hit.userData.hit = { kind: 'tv' };
  ctx.hits.push(hit);
  g.add(hit);

  let t = 0;
  ctx.onState(st => {
    if (st.osd !== osd) {
      osd = st.osd;
      screen.redraw();
    }
    lamp.material = led[st.on ? 1 : 0];
    lamp.visible = st.tv !== 'off';
    for (const b of bars) b.visible = st.on;
  });
  ctx.onTick((dt, st, still) => {
    if (!st.on || st.paused) return false;
    t += dt;
    for (const b of bars)
      b.scale.y = still ? b.userData.k : b.userData.k * (0.45 + 0.55 * Math.abs(Math.sin(t * 5.2 + b.userData.k * 9)));
    return still ? false : 'slow';
  });
  return g;
}

function turntable(ctx, x, z) {
  const { box, mat, group, tube, mesh, draw } = ctx.kit;
  const g = group(
    box(0.5, 0.075, 0.37, mat('deck-front'), [0, 0.012, 0], 0.016),
    ...[[-0.2, -0.14], [0.2, -0.14], [-0.2, 0.14], [0.2, 0.14]].map(([a, b]) => tube(0.022, 0.022, 0.014, mat('bezel'), [a, 0, b], 16)),
    tube(0.158, 0.158, 0.014, mat('metal'), [-0.055, 0.087, 0], 64),
    tube(0.021, 0.021, 0.02, mat('metal'), [0.2, 0.087, 0.13], 24)
  ); // prettier-ignore
  const y = 0.101;
  const top = ctx.kit.mat(
    '#ffffff',
    { map: draw('sillons', 512, 512, grooves, { live: true }), roughness: 0.3 },
    'sillons'
  );
  const disc = group(
    tube(0.15, 0.15, 0.007, mat('vinyl'), [0, 0, 0], 64),
    (() => {
      const o = ctx.kit.disk(0.15, top, [0, 0.0075, 0], { cast: false });
      o.rotation.x = -Math.PI / 2;
      return o;
    })(),
    tube(0.004, 0.004, 0.02, mat('metal'), [0, 0, 0], 8, { cast: false })
  );
  ctx.kit.live(disc);
  disc.position.set(-0.055, y, 0);
  g.add(disc);

  // le bras : son pivot au fond à droite, la tête se pose sur les sillons
  const arm = group(
    tube(0.026, 0.026, 0.045, mat('metal'), [0, 0, 0], 24),
    box(0.011, 0.011, 0.23, mat('metal'), [0, 0.036, 0.1], 0.004),
    box(0.026, 0.018, 0.045, mat('osd'), [0, 0.026, 0.222], 0.004),
    box(0.03, 0.022, 0.05, mat('metal'), [0, 0.031, -0.032], 0.006)
  );
  ctx.kit.live(arm);
  arm.position.set(0.19, 0.087, -0.125);
  g.add(arm);
  g.position.set(x, TOP, z);

  const hit = mesh(ctx.pad(0.56, 0.2, 0.44), ctx.ghost, [0, 0.12, 0.02], { cast: false, receive: false });
  hit.userData.hit = { kind: 'deck' };
  ctx.hits.push(hit);
  g.add(hit);

  const s = { a: 0.06, y: 0 };
  let key = null;
  ctx.onState((st, now) => {
    const k = st.discs[0]?.key || null;
    if (k !== key) {
      key = k;
      disc.visible = !!k;
      if (k && !now) s.y = 0.16;
      ctx.shadows();
    }
  });
  ctx.onTick((dt, st, still) => {
    let more = false;
    const a = st.on ? -0.42 : 0.06;
    if (still) {
      s.a = a;
      s.y = 0;
    } else {
      more = ease(s, 'a', a, dt, 5) || more;
      more = ease(s, 'y', 0, dt, 9) || more;
    }
    arm.rotation.y = s.a;
    disc.position.y = y + s.y;
    if (st.on && !still && !st.paused) {
      disc.rotation.y -= dt * 3.49; // 33 tours par minute
      more = more || 'slow'; // le disque seul : 30 images par seconde suffisent
    }
    return more;
  });
  return g;
}

function furniture(ctx, x0, x1) {
  const { box, mat, group, tube, mesh, glow } = ctx.kit,
    W = x1 - x0,
    c = (x0 + x1) / 2,
    zf = 0.5; // la façade
  const g = group(
    ...[x0 + 0.1, x1 - 0.1].flatMap(x => [0.12, 0.42].map(z => tube(0.016, 0.026, 0.1, mat('leg'), [x, 0, z], 16))),
    box(W, 0.03, 0.46, mat('wood-top'), [c, TOP - 0.03, 0.27], 0.01),
    box(W, 0.03, 0.45, mat('wood-front'), [c, 0.1, 0.265], 0.008),
    box(W, 0.37, 0.02, mat('wood-side'), [c, 0.1, 0.05], 0),
    ...[x0 + 0.015, x0 + 0.6, x1 - 0.6, x1 - 0.015].map(x =>
      box(0.03, 0.36, 0.44, mat('wood-front'), [x, 0.12, 0.265], 0)
    )
  );
  for (const [x, side] of [[x0 + 0.31, 1], [x1 - 0.31, -1]]) {
    g.add(box(0.54, 0.33, 0.02, mat('wood-front', { roughness: 0.55 }, 'porte'), [x, 0.135, zf - 0.02], 0.008));
    const k = mesh(sphere(0.014), mat('metal'), [x + side * 0.22, 0.31, zf], { cast: false });
    g.add(k);
  } // prettier-ignore
  // les disques rangés dans le casier : des tranches, sans pochette du catalogue
  const a = x0 + 0.64,
    b = x1 - 0.64;
  for (let i = 0, x = a; x < b; i++) {
    const h = 0.26 + ((i * 7) % 5) * 0.012,
      s = box(0.021, h, 0.27, mat('s' + (1 + ((i * 3) % 4))), [x, 0.13, 0.3 + ((i * 5) % 3) * 0.008], 0, {
        cast: false,
      });
    if (i % 9 === 8) s.rotation.z = -0.09;
    g.add(s);
    x += i % 9 === 8 ? 0.046 : 0.026;
  }
  const strip = box(W - 0.06, 0.01, 0.01, glow('neon-2'), [c, 0.082, zf - 0.03], 0, { cast: false, receive: false });
  ctx.onTheme(room => (strip.visible = room === 'neon'));
  g.add(ctx.kit.live(strip));
  return g;
}

function trophy(ctx, w, x, y) {
  const { box, mat, group, keep, disk } = ctx.kit;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const map = keep(new CanvasTexture(c));
  map.colorSpace = SRGBColorSpace;
  const m = mat('#ffffff', { map, roughness: 0.34, metalness: 0.35 }, 'palier');
  const g = group(
    box(0.56, 0.68, 0.03, mat('frame'), [0, 0, 0.015], 0.008),
    box(0.5, 0.62, 0.008, mat('bezel'), [0, 0.03, 0.03], 0),
    disk(0.215, m, [0, 0.4, 0.0355]),
    box(0.22, 0.05, 0.006, mat('metal'), [0, 0.075, 0.034], 0.002)
  );
  g.position.set(x, y, 0);
  w.g.add(g);
  let tier = null;
  ctx.onState(st => {
    if (st.tier === tier) return;
    tier = st.tier;
    medal(tier)(c.getContext('2d'), 256);
    m.metalness = tier === 'none' ? 0 : 0.35; // le vinyle noir ne doit pas passer pour du bronze
    m.roughness = tier === 'none' ? 0.55 : 0.34;
    map.needsUpdate = true;
  });
}

/** wall : le mur ; span = [début, fin] de la console le long de lui. La platine, la télé et le cadre se placent d'après. */
export function hifi(ctx, { wall, span: [x0, x1] }) {
  const w = ctx.walls[wall],
    { box, mat, group } = ctx.kit;
  // les meubles sont posés au sol : ils restent quand le mur se couche
  const g = group(
    furniture(ctx, x0, x1),
    speaker(ctx, x0 + 0.14, 0.2, 0.06),
    television(ctx, x0 + 0.62, 0.26),
    turntable(ctx, x0 + 1.24, 0.27),
    speaker(ctx, x1 - 0.14, 0.25, -0.06)
  );
  g.rotation.copy(w.g.rotation);
  g.position.copy(w.g.position);
  ctx.add(g);

  const x = x0 + 1.24;
  w.g.add(
    box(0.56, 0.04, 0.11, mat('wood-front'), [x, 0.8, 0.055], 0.008),
    box(0.56, 0.024, 0.01, mat('wood-top'), [x, 0.834, 0.108], 0.003)
  );
  ctx.spots.set(0, record(ctx, 0, { wall, at: [x, 0.84], size: 0.47 }));
  trophy(ctx, w, x, 1.55);
}
