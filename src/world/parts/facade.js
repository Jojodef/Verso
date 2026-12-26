/* Les deux murs qu'on découvre en tournant : la vitrine sur la rue et la porte. C'est par elles que d'autres lieux pourront
   communiquer un jour (voir places/index.js). */

/* la rue, la nuit : des immeubles sombres et quelques fenêtres allumées */
const street = (x, w, h, p) => {
  const sky = x.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#0c0d0e');
  sky.addColorStop(1, '#2b2119');
  x.fillStyle = sky;
  x.fillRect(0, 0, w, h);
  const row = (base, tone, n, lit) => {
    for (let i = 0; i < n; i++) {
      const bw = w / n + 6,
        bh = h * (base + (((i * 37) % 11) / 11) * 0.28),
        bx = (i * w) / n;
      x.fillStyle = tone;
      x.fillRect(bx, h - bh, bw, bh);
      for (let r = 0; r < 14; r++)
        for (let c = 0; c < 4; c++) {
          if ((i * 31 + r * 17 + c * 7) % 13 > lit) continue;
          x.fillStyle = (r + c) % 3 ? p.light : p.osd;
          x.globalAlpha = 0.35 + ((r * c + i) % 4) * 0.13;
          x.fillRect(bx + 9 + (c * (bw - 16)) / 4, h - bh + 12 + r * 22, (bw - 34) / 4, 11);
          x.globalAlpha = 1;
        }
    }
  };
  row(0.42, '#17181a', 9, 2);
  row(0.2, '#0f1011', 6, 3);
};

export function shopWindow(ctx, { wall, at: [x, y], size: [w, h] }) {
  const { box, mat, group, plane, draw } = ctx.kit;
  const view = draw('rue', 768, 512, street, { live: true });
  const g = group(
    plane(w, h, ctx.flat('#ffffff', view), [0, h / 2, 0.02], { cast: false, receive: false }),
    box(w + 0.09, 0.05, 0.06, mat('wood-front'), [0, h, 0.02], 0.006),
    box(w + 0.2, 0.035, 0.17, mat('wood-top'), [0, -0.035, 0.075], 0.008),
    ...[-w / 2 - 0.02, 0, w / 2 + 0.02].map(a => box(0.045, h, 0.05, mat('wood-front'), [a, 0, 0.02], 0.004)),
    box(w, 0.03, 0.04, mat('wood-front'), [0, h * 0.68, 0.018], 0.003)
  );
  g.position.set(x, y, 0);
  ctx.walls[wall].g.add(g);
}

export function door(ctx, { wall, at: x, size: [w, h] = [0.78, 1.95] }) {
  const { box, mat, group, plane, draw, tube } = ctx.kit;
  const glass = draw('rue', 768, 512, street, { live: true });
  const sign = draw('ouvert', 512, 160, (c, W, H, p) => {
    c.fillStyle = p.bezel;
    c.fillRect(0, 0, W, H);
    c.strokeStyle = c.fillStyle = p.osd;
    c.lineWidth = 5;
    c.strokeRect(14, 14, W - 28, H - 28);
    c.font = '400 92px Anton, Impact, sans-serif';
    c.textAlign = 'center';
    c.fillText('OUVERT', W / 2, H * 0.72);
  }, { live: true }); // prettier-ignore
  const g = group(
    box(w + 0.14, h + 0.07, 0.03, mat('wood-side'), [0, 0, 0.015], 0.004),
    box(w, h, 0.03, mat('wood-front'), [0, 0, 0.035], 0.006),
    box(w - 0.2, 0.98, 0.012, mat('bezel'), [0, h - 1.1, 0.048], 0),
    plane(w - 0.23, 0.95, ctx.flat('#c8c8c8', glass), [0, h - 1.1 + 0.49, 0.0555], { cast: false, receive: false }),
    box(w - 0.22, 0.5, 0.012, mat('wood-side'), [0, 0.18, 0.048], 0.006),
    plane(0.36, 0.115, ctx.flat('#e8e8e8', sign), [0, h - 0.62, 0.062], { cast: false, receive: false })
  );
  const knob = tube(0.026, 0.02, 0.05, mat('metal'), [0, 0, 0], 20);
  knob.rotation.x = Math.PI / 2;
  knob.position.set(w / 2 - 0.06, 0.92, 0.075);
  g.add(knob);
  g.position.set(x, 0, 0);
  ctx.walls[wall].g.add(g);
}

/** Un cadre typographique : des mots de Verso, jamais un visage ni une pochette. */
export function poster(ctx, { wall, at: [x, y], size: [w, h], lines, tone = 1 }) {
  const { box, mat, group, plane, draw } = ctx.kit;
  const art = draw('affiche-' + lines.join('-'), 512, Math.round((512 * h) / w), (c, W, H, p) => {
    c.fillStyle = p['s' + tone];
    c.fillRect(0, 0, W, H);
    c.fillStyle = p['i' + tone];
    let px = 230;
    do c.font = `400 ${(px -= 6)}px Anton, Impact, sans-serif`;
    while (lines.some(l => c.measureText(l).width > W - 84) && px > 40);
    lines.forEach((l, i) => c.fillText(l, 42, 60 + px * (0.95 + i * 1.12)));
    c.globalAlpha = 0.5;
    c.lineWidth = 5;
    c.strokeStyle = p['i' + tone];
    for (const r of [150, 116, 40]) {
      c.beginPath();
      c.arc(W - 120, H - 120, r, 0, 7);
      c.stroke();
    }
  }, { live: true }); // prettier-ignore
  const g = group(
    box(w + 0.05, h + 0.05, 0.022, mat('frame'), [0, 0, 0.011], 0.004),
    plane(w, h, mat('#ffffff', { map: art }, 'affiche-' + lines[0]), [0, h / 2 + 0.025, 0.0235])
  );
  g.position.set(x, y, 0);
  ctx.walls[wall].g.add(g);
}
