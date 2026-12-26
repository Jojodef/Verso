/* Rendu des edits 2.5D sur <canvas> : `drawEdit` dessine une image du storyboard (storyboard.js) à un instant donné.
   Le même dessin sert à la carte fixe, à l'aperçu animé et à la vidéo exportée. Tout est tracé ici, avec les couleurs de la palette choisie (C, voir
   edit-kit.js) ; seule image possible : la pochette ou la photo choisie comme visuel (edit-pics.js). `drawPoster` compose l'image fixe. Les autres styles sont dans edit-styles.js. Les décors sont des couches préparées une fois, puis seulement déplacées. */
import {
  AMBER,
  C,
  CREAM,
  H,
  INK,
  LH,
  LW,
  MARGE,
  SHAPES,
  W,
  alpha,
  back,
  cached,
  canvas,
  clamp,
  easeInOut,
  easeOut,
  font,
  freeScale,
  linear,
  mix,
  poly,
  random,
  setPalette,
} from './edit-kit.js';
import { FORMATS } from './edit-looks.js';
import { drawPic } from './edit-pics.js';
import { STYLES, drawPixels } from './edit-styles.js';

export { AMBER, CREAM, H, INK, W, alpha, font, mix };

/* ───────── décors : chaque direction renvoie des couches { d: profondeur, draw(g, s) } du fond vers l'avant ───────── */

/** Isométrique : blocs de béton ; (x, y) = coin avant du dessus du bloc. */
function iso(seed) {
  const r = random(seed + 29);
  const block = (g, x, y, a, b, h, tone) => {
    const ax = a * 0.866,
      ay = a * 0.5,
      bx = b * 0.866,
      by = b * 0.5;
    poly(
      g,
      [
        [x, y],
        [x - ax, y - ay],
        [x - ax, y - ay + h],
        [x, y + h],
      ],
      mix(tone, C.ink, 0.38)
    );
    poly(
      g,
      [
        [x, y],
        [x + bx, y - by],
        [x + bx, y - by + h],
        [x, y + h],
      ],
      mix(tone, C.ink, 0.66)
    );
    poly(
      g,
      [
        [x, y],
        [x - ax, y - ay],
        [x - ax + bx, y - ay - by],
        [x + bx, y - by],
      ],
      tone
    );
    // fentes de fenêtres sur la face éclairée, une seule allumée de temps en temps
    for (let j = 50; j < h - 40; j += 74)
      for (let i = 0.2; i < 0.8; i += 0.3) {
        const u = x - ax * i,
          v = y - ay * i + j;
        poly(
          g,
          [
            [u, v],
            [u - ax * 0.17, v - ay * 0.17],
            [u - ax * 0.17, v - ay * 0.17 + 26],
            [u, v + 26],
          ],
          r() > 0.9 ? C.a : mix(tone, C.ink, 0.72)
        );
      }
  };
  return [
    {
      d: 0.25,
      draw(g) {
        g.fillStyle = linear(g, -MARGE, H + MARGE, [0, C.ink], [0.55, mix(C.ink, C.a, 0.3)], [1, C.ink]);
        g.fillRect(-MARGE, -MARGE, LW, LH);
        g.strokeStyle = alpha(C.paper, 0.06);
        g.lineWidth = 3;
        g.beginPath();
        for (let c = -LH; c < LH * 1.6; c += 120) {
          g.moveTo(-MARGE, c);
          g.lineTo(W + MARGE, c - LW * 0.577);
          g.moveTo(-MARGE, c - LW * 0.577);
          g.lineTo(W + MARGE, c);
        }
        g.stroke();
        for (let i = 0; i < 9; i++)
          block(g, -60 + i * 150 + r() * 40, 620 + (i % 3) * 90 + r() * 80, 90, 90, 900, mix(C.ink, C.paper, 0.2));
      },
    },
    {
      d: 0.6,
      draw(g) {
        const c = mix(C.ink, C.paper, 0.42);
        block(g, 90 + r() * 60, 760 + r() * 120, 190, 150, 1300, c);
        block(g, 960 + r() * 60, 700 + r() * 160, 170, 200, 1300, c);
        // socle de l'objet
        block(g, 540, 1240, 420, 420, 700, mix(C.ink, C.paper, 0.6));
      },
    },
    {
      d: 1.35,
      front: true,
      draw(g) {
        const c = mix(C.ink, C.paper, 0.16);
        block(g, 20, 1500 + r() * 80, 260, 240, 900, c);
        block(g, 1040, 1560 + r() * 80, 260, 260, 900, c);
        g.fillStyle = linear(g, 1050, H, [0, alpha(C.ink, 0)], [0.4, alpha(C.ink, 0.72)], [1, alpha(C.ink, 0.95)]);
        g.fillRect(-MARGE, 1050, LW, LH);
      },
    },
  ];
}

/** Roman graphique : ciel tramé, ville à l'encre, premier plan en contre-jour. */
function noir(seed) {
  const r = random(seed + 47);
  const skyline = (g, base, high, lit) => {
    let x = -MARGE;
    while (x < W + MARGE) {
      const w = 110 + r() * 150,
        y = base - r() * high;
      g.fillStyle = C.ink;
      g.fillRect(x, y, w + 2, H + MARGE - y);
      if (r() > 0.55) g.fillRect(x + w * 0.4, y - 90, 10, 92);
      if (lit)
        for (let j = y + 40; j < base + 260; j += 62)
          for (let i = x + 24; i < x + w - 34; i += 46)
            if (r() > 0.72) {
              g.fillStyle = r() > 0.35 ? C.a : C.paper;
              g.fillRect(i, j, 18, 28);
            }
      x += w;
    }
  };
  return [
    {
      d: 0.25,
      draw(g) {
        g.fillStyle = mix(C.paper, C.ink, 0.08);
        g.fillRect(-MARGE, -MARGE, LW, LH);
        g.fillStyle = C.ink;
        g.beginPath();
        for (let y = -MARGE, k = 0; y < 1300; y += 22, k++)
          for (let x = -MARGE + (k % 2) * 11; x < W + MARGE; x += 22) {
            // points plus gros en haut et sur les bords : la lumière reste derrière l'objet
            const q = Math.hypot((x - W / 2) / 700, (y - 720) / 820);
            const rad = clamp((q - 0.42) * 14, 0, 13);
            if (rad > 0.8) {
              g.moveTo(x + rad, y);
              g.arc(x, y, rad, 0, 6.3);
            }
          }
        g.fill();
      },
    },
    { d: 0.6, draw: g => skyline(g, 1180, 330, true) },
    {
      d: 1.35,
      front: true,
      draw(g) {
        const x = r() > 0.5 ? 60 : 1000,
          k = x < 500 ? 1 : -1;
        g.fillStyle = C.ink;
        // lampadaire et câbles au premier plan
        g.fillRect(x - 13, 260, 26, H);
        g.fillRect(k > 0 ? x : x - 210, 250, 210, 20);
        poly(
          g,
          [
            [x + k * 130, 270],
            [x + k * 230, 270],
            [x + k * 205, 312],
            [x + k * 155, 312],
          ],
          C.ink
        );
        g.fillStyle = C.a;
        g.fillRect(x + k * 180 - 24, 312, 48, 12);
        g.strokeStyle = C.ink;
        g.lineWidth = 7;
        [80, 150].forEach(y => {
          g.beginPath();
          g.moveTo(-MARGE, y);
          g.quadraticCurveTo(W / 2, y + 190, W + MARGE, y - 40);
          g.stroke();
        });
        skyline(g, 1720, 120, false);
      },
    },
  ];
}
const DECORS = { iso, noir };

const decorOf = (da, seed, word) => (DECORS[da] || STYLES[da].decor)(seed, word);
const layersOf = (da, pal, seed, word, s) =>
  cached(`${da}|${pal}|${seed}|${STYLES[da]?.words ? word : ''}@${s}`, () =>
    decorOf(da, seed, word).map(({ d, front, noflip, draw }) => {
      const c = canvas(LW * s, LH * s),
        g = c.getContext('2d');
      g.scale(s, s);
      g.translate(MARGE, MARGE);
      draw(g, s);
      return { c, d, front, noflip };
    })
  );

const OBJ = 900; // côté de l'image d'un objet (dessin de 700 + marge pour l'ombre et l'épaisseur)
/** Un objet, ou l'image `pic`, dans la matière de la direction choisie. alt = seconde couleur (reflet, camp opposé). */
const objectOf = (da, pal, name, alt, scale, pic, fine = 1) =>
  cached(`${da}:${pal}:${pic ? 'pic:' + pic.key : name}:${alt ? 1 : 0}:${fine}@${scale}`, () => {
    const s = scale * fine; // un visuel affiché plus grand que 700 est dessiné plus fin
    const p = pic ? null : new Path2D(SHAPES[name]),
      c = canvas(OBJ * s, OBJ * s),
      g = c.getContext('2d'),
      fill = (color, dx = 0, dy = 0) => {
        g.save();
        g.translate(dx, dy);
        g.fillStyle = color;
        g.fill(p, 'evenodd');
        g.restore();
      };
    g.scale(s, s);
    g.lineJoin = 'round';
    if (da === 'iso') {
      // panneau dressé, vu de biais, avec son épaisseur
      g.translate(130, 235);
      g.transform(6.3, -1.9, 0, 6.3, 0, 0);
      if (pic) {
        drawPic(g, s, da, pic, alt, 630 * s);
        return c;
      }
      for (let i = 14; i > 0; i--) fill(mix(alt ? C.paper : C.a, C.ink, i > 12 ? 0.75 : 0.58), i, i * 0.6);
      fill(alt ? C.paper : C.a);
      g.strokeStyle = alpha(C.paper, 0.45);
      g.lineWidth = 0.7;
      g.stroke(p);
      return c;
    }
    g.translate(100, 100);
    g.scale(7, 7);
    if (pic) {
      drawPic(g, s, da, pic, alt, 700 * s);
      return c;
    }
    if (STYLES[da]) {
      STYLES[da].object(g, s, p, alt, fill);
      return c;
    }
    // noir : disque clair, silhouette à l'encre, liseré de lumière sur un bord
    g.beginPath();
    g.arc(50, 50, 60, 0, 7);
    g.fillStyle = alt ? C.a : C.paper;
    g.fill();
    g.lineWidth = 2;
    g.strokeStyle = C.ink;
    g.stroke();
    g.save();
    g.translate(50, 50);
    g.scale(0.78, 0.78);
    g.translate(-50, -50);
    g.clip(p, 'evenodd');
    g.fillStyle = alt ? C.paper : C.a;
    g.fillRect(0, 0, 100, 100);
    fill(C.ink, 3.4, 2.6);
    g.restore();
    return c;
  });

export const grainOf = s =>
  cached(`grain@${s}`, () => {
    const c = canvas(256, 256),
      g = c.getContext('2d'),
      im = g.createImageData(256, 256),
      r = random(5);
    for (let i = 0; i < im.data.length; i += 4) {
      im.data[i] = im.data[i + 1] = im.data[i + 2] = r() > 0.5 ? 255 : 0;
      im.data[i + 3] = r() * 22;
    }
    g.putImageData(im, 0, 0);
    return c;
  });

/* ───────── texte ───────── */
/* mise en page du texte : corps maximal par rôle, hauteur et largeur de la zone, interligne, espace entre deux mots */
const TEXT = {
  font,
  gap: 0.32, // marges des étiquettes comprises
  pitch: 1.36,
  maxW: 880,
  size: { hook: 260, signature: 124 },
  body: 176,
  maxH: 500,
  step: 6,
  y: 1290,
};
const textOf = da => ({ ...TEXT, ...(da === 'iso' ? { gap: 0.24 } : STYLES[da]?.text) });

/** Met les mots en lignes au plus grand corps qui tient dans la zone. Mémorisé sur la scène, par direction et par zone. */
function layout(g, sc, da, zone) {
  const memo = (sc.lay ||= {}),
    key = da + (zone ? zone.maxH : '');
  if (memo[key]) return memo[key];
  const T = textOf(da),
    { maxW } = T,
    // une boîte de dialogue déborde du texte : on lui garde sa place
    maxH = zone ? zone.maxH - (T.box ? 144 : 0) : sc.role === 'signature' ? 880 : T.maxH;
  for (let fs = (!zone?.big && T.size[sc.role]) || T.body; ; fs -= T.step) {
    const lines = [];
    let line = { w: 0, words: [] },
      over = false;
    sc.words.forEach((o, n) => {
      const t = T.keep ? o.t : o.t.toUpperCase();
      let w;
      if (T.measure) w = T.measure(t, fs);
      else {
        g.font = T.font(fs, n);
        w = g.measureText(t).width;
      }
      if (w > maxW) over = true;
      if (line.words.length && line.w + fs * T.gap + w > maxW) {
        lines.push(line);
        line = { w: 0, words: [] };
      }
      const x = line.words.length ? line.w + fs * T.gap : 0;
      line.words.push({ ...o, t, n, x, w });
      line.w = x + w;
    });
    lines.push(line);
    if ((!over && lines.length * fs * T.pitch <= maxH) || fs <= (zone ? 36 : 50)) return (memo[key] = { fs, lines, T });
  }
}

/** entry : 'mot' (au rythme de la phrase), 'bloc' (ligne par ligne) ou 'net' (tout de suite, sans animation).
 * zone : { y: milieu, maxH, big: corps libre } quand le texte n'est pas à sa place habituelle. */
function drawText(g, sc, da, entry, t, bg, zone) {
  if (!sc.words.length) return;
  const { fs, lines, T } = layout(g, sc, da, zone),
    pitch = fs * T.pitch,
    cy = zone ? zone.y : sc.role === 'signature' ? 1000 : T.y,
    style = STYLES[da];
  g.textBaseline = 'middle';
  g.textAlign = 'left';
  if (T.box) T.box(g, lines, fs, cy, pitch);
  lines.forEach((l, i) => {
    const y0 = cy + (i - (lines.length - 1) / 2) * pitch,
      x0 = T.left ?? (W - l.w) / 2;
    l.words.forEach((o, j) => {
      const at = entry === 'net' ? -1 : entry === 'bloc' ? l.words[0].at : o.at,
        p = (t - at) / 0.24;
      if (p <= 0) return;
      if (T.measure) return T.draw(g, o, x0 + o.x, y0, fs); // police bitmap : posée sur la grille, sans animation
      const e = easeOut(p),
        tilt = style?.tilt ? style.tilt(o.n) : 0,
        swing = entry === 'bloc' ? 0.02 : j % 2 ? 0.05 : -0.05,
        padX = da === 'iso' ? 0 : fs * 0.13,
        hh = fs * 0.62;
      g.save();
      g.globalAlpha = clamp(p * 1.6);
      g.translate(x0 + o.x + o.w / 2, y0 + (1 - e) * fs * 0.55);
      g.rotate(tilt + (1 - e) * swing);
      const k = o.hit ? 0.82 + 0.18 * back(p) : 1;
      g.scale(k, k);
      g.font = T.font(fs, o.n);
      const x = -o.w / 2,
        ty = fs * 0.04;
      if (style) {
        style.word(g, o, { x, ty, fs, hh, padX, bg });
        g.restore();
        return;
      }
      if (da === 'iso') {
        g.fillStyle = o.hit ? mix(C.a, C.ink, 0.62) : mix(C.ink, C.paper, 0.2);
        for (let d = 7; d > 0; d--) g.fillText(o.t, x + d * fs * 0.009, ty + d * fs * 0.011);
        g.fillStyle = o.hit ? C.a : C.paper;
      } else {
        g.fillStyle = C.ink;
        g.fillRect(x - padX - 6, -hh - 6, o.w + padX * 2 + 12, hh * 2 + 12);
        g.fillStyle = o.hit ? C.a : C.paper;
        g.fillRect(x - padX, -hh, o.w + padX * 2, hh * 2);
        g.fillStyle = C.ink;
      }
      g.fillText(o.t, x, ty);
      g.restore();
    });
  });
}

/** Artiste, titre et marque (haut du bandeau à y) : sur le dernier plan et sur l'image fixe. Une photo libre est créditée dessous. */
function drawCredits(g, da, meta, t, y = 1492) {
  const p = easeOut((t - 0.35) / 0.4);
  if (p <= 0) return;
  g.save();
  g.globalAlpha = p;
  g.translate(0, y - 1492);
  const credit = meta.pic?.credit;
  g.fillStyle = C.ink;
  g.fillRect(80, 1492, W - 160, credit ? 184 : 148);
  g.fillStyle = C.a;
  g.fillRect(80, 1492, 10, credit ? 184 : 148);
  if (da === 'pixel') {
    drawPixels(g, meta.artist, 116, 1552, 6, C.paper, 620);
    drawPixels(g, meta.title, 116, 1612, 5, C.c, 620);
    drawPixels(g, 'VERSO', W - 306, 1582, 6, C.paper);
    drawPixels(g, '/', W - 126, 1582, 6, C.a);
    if (credit) drawPixels(g, credit, 116, 1654, 3, C.paper, 840);
    return g.restore();
  }
  g.textBaseline = 'middle';
  g.textAlign = 'left';
  const fit = (text, size, weight, y, max = 610) => {
    do g.font = `${weight} ${size}px "Instrument Sans", system-ui, sans-serif`;
    while (g.measureText(text).width > max && --size > 16);
    g.fillText(text, 124, y);
  };
  g.fillStyle = C.paper;
  fit(meta.artist, 42, 700, 1542);
  fit(meta.title, 36, 500, 1594);
  if (credit) {
    g.globalAlpha = p * 0.8;
    fit(credit, 22, 500, 1648, 820);
    g.globalAlpha = p;
  }
  g.font = font(58);
  g.textAlign = 'right';
  g.fillText('VERSO', W - 146, 1570);
  g.fillStyle = C.a;
  g.fillText('/', W - 116, 1570);
  g.restore();
}

/* ───────── caméra et image complète ───────── */
function cameraOf(sc, t) {
  const q = clamp(t / sc.dur),
    e = easeInOut(q),
    m = 95 * (2 * e - 1);
  const c = {
    avant: { x: 0, y: 0, z: 1.03 + 0.15 * q },
    recul: { x: 0, y: 0, z: 1.18 - 0.14 * q },
    gauche: { x: m, y: 0, z: 1.08 },
    droite: { x: -m, y: 0, z: 1.08 },
    haut: { x: 0, y: -m * 0.8, z: 1.08 },
  }[sc.cam];
  if (sc.fx === 'tension') c.z = 1.02 + [0, 0.14, 0.32][Math.min(2, Math.floor(q * 3))] + 0.03 * q; // à-coups
  c.z += 0.09 * (1 - easeOut(t / 0.28)); // petit choc à chaque coupe
  return c;
}

/** Applique caméra et profondeur : plus une couche est proche (d grand), plus elle bouge. C'est la parallaxe. */
const move = (g, cam, d) => {
  const z = 1 + (cam.z - 1) * d;
  g.translate(W / 2 - cam.x * d, H / 2 - cam.y * d);
  g.scale(z, z);
  g.translate(-W / 2, -H / 2);
};

function drawObject(g, look, s, name, alt, x, y, size, t, turn = 1, delay = 0, pic = look.pic, fine = 1) {
  const { da, pal } = look,
    p = (t - delay) / 0.38;
  if (p <= 0) return;
  if (STYLES[da]?.sprite) return STYLES[da].sprite(g, pal, name, alt, x, y, size, t, p, turn, pic);
  g.save();
  g.translate(x, y + (1 - easeOut(p)) * 90);
  g.rotate(Math.sin(t * 1.7 + x) * (STYLES[da]?.sway ?? 0.008));
  const k = (size / 700) * (0.72 + 0.28 * back(p));
  g.globalAlpha = clamp(p * 2.5);
  g.scale(k * turn, k);
  g.drawImage(objectOf(da, pal, name, alt, s, pic, fine), -OBJ / 2, -OBJ / 2, OBJ, OBJ);
  g.restore();
}

function drawSubject(g, sc, look, s, t) {
  const q = clamp(t / sc.dur);
  if (sc.role === 'signature') return drawObject(g, look, s, sc.img, false, 540, 400, 380, t + 0.2);
  if (sc.role === 'hook') return drawObject(g, look, s, sc.img, false, 540, 690, 760, t + 0.16);
  if (!sc.fx) return drawObject(g, look, s, sc.img, false, 540, 700, 600, t + 0.1);
  if (sc.fx === 'opposition') {
    drawObject(g, look, s, sc.img, false, 330, 640, 500, t);
    return drawObject(g, look, s, sc.img2 || sc.img, true, 750, 1130, 500, t, sc.img2 ? 1 : -1, 0.3);
  }
  if (sc.fx === 'double') {
    drawObject(g, look, s, sc.img, false, 540, 620, 540, t);
    g.save();
    g.translate(0, 2 * 910);
    g.scale(1, -1); // reflet sous la ligne d'eau
    drawObject(g, look, s, sc.img, true, 540, 620, 540, t, 1, 0.28);
    g.restore();
    return;
  }
  if (sc.fx === 'metaphore') {
    const a = easeInOut((q - 0.32) / 0.4) * Math.PI, // demi-tour : on voit l'autre objet au dos
      second = a > Math.PI / 2;
    return drawObject(
      g,
      look,
      s,
      second ? sc.img2 || sc.img : sc.img,
      second,
      540,
      800,
      740,
      t,
      Math.abs(Math.cos(a)) + 0.02
    );
  }
  drawObject(g, look, s, sc.img, false, 540, 800, 640, t);
}

/** Plan « opposition » : une diagonale assombrit la moitié du bas. */
function drawSplit(g, t) {
  const p = easeOut((t - 0.22) / 0.3);
  if (p <= 0) return;
  const x = W * 1.2 * p;
  poly(
    g,
    [
      [W, H],
      [W, 760],
      [W - x, 760 + x * 0.36],
      [W - x, H],
    ],
    alpha(C.ink, 0.86)
  );
  poly(
    g,
    [
      [W, 748],
      [W, 768],
      [W - x, 768 + x * 0.36],
      [W - x, 748 + x * 0.36],
    ],
    C.a
  );
}

function drawRain(g, t) {
  g.strokeStyle = alpha(C.paper, 0.5);
  g.lineWidth = 3;
  g.beginPath();
  for (let i = 0; i < 46; i++) {
    const v = 1500 + (i % 7) * 160,
      y = ((i * 379 + t * v) % (H + 300)) - 150,
      x = ((i * 241) % (W + 300)) - 60 - (y / H) * 160;
    g.moveTo(x, y);
    g.lineTo(x - 11, y + 90);
  }
  g.stroke();
}

/**
 * Texte, visuel et mentions des styles éditoriaux (`comp`, edit-editorial.js) : le texte est mesuré d'abord, le visuel prend la place
 * qui reste, devant ou derrière. Sert à la vidéo (cam = caméra, parallaxe) et à l'image fixe (cam absente).
 */
function stage(g, look, meta, sc, { h, s, t, n, total, img, cam, fresh }) {
  const { da, entry } = look,
    style = STYLES[da],
    { comp } = style,
    { pic, bare } = meta,
    cut = !!pic?.cut,
    zone = { maxH: bare ? comp.bare(h) : comp.maxText(h), big: sc.role !== 'hook' },
    mute = !sc.words.length, // plan visuel : le fond, le visuel et les mentions, aucun mot
    { fs, lines, T } = mute ? { fs: 0, lines: [], T: style.text } : layout(g, sc, da, zone),
    last = fs * T.pitch,
    textH = mute ? (comp.textAfter ? 0 : h * 0.2) : lines.length * last,
    // un sujet détouré est coupé par le bas du cadre : il descend un peu plus bas que lui, pour les mouvements de caméra
    bleed = cam ? 110 : 0,
    at = comp.place({
      h,
      textH,
      last,
      ar: pic?.ar || 1,
      left: pic?.left,
      right: pic?.right,
      cut,
      bleed,
      hero: sc.role === 'hook',
    }),
    top = bare ? Math.max(at.top * (comp.textAfter ? 0 : 1), (h - textH) / 2 - 20) : at.top;
  const words = () => {
    if (mute) return;
    g.save();
    if (cam) move(g, cam, comp.front ? 0.25 : 0);
    drawText(g, sc, da, entry, t, null, { ...zone, y: top + textH / 2 });
    g.restore();
  };
  const subject = () => {
    if (bare) return;
    g.save();
    // un tirage encadré bouge moins : il ne doit pas sortir de l'image
    if (cam) move(g, cam, comp.front ? (cut ? 1.15 : 0.4) : 0.2);
    const fine = at.size > 760 ? Math.min(1.8, Math.round((at.size / 700) * 5) / 5) : 1,
      // le visuel entre au premier plan, puis reste en place d'un plan à l'autre
      time = cam && fresh ? t + 0.05 : 9,
      put = (alt, dx, dy, k, a) => {
        g.save();
        g.translate(at.x + dx, at.y + dy);
        g.rotate(a);
        g.translate(-at.x, -at.y);
        drawObject(g, look, s, img, alt, at.x, at.y, at.size * k, time, 1, 0, pic, fine);
        g.restore();
      };
    if (comp.twin && !cut) put(true, at.size * 0.4, -at.size * 0.05, 0.7, 0.13);
    put(false, comp.twin && !cut ? -at.size * 0.12 : 0, 0, 1, cut ? 0 : comp.rot || 0);
    g.restore();
  };
  if (comp.front) {
    words();
    subject();
  } else {
    subject();
    words();
  }
  g.save();
  style.credits(g, meta, h, { n, total });
  g.restore();
}

/** Instant qui résume l'edit : le dernier plan, tous les mots posés. */
export const posterTime = board => board.dur - 0.05;

/**
 * Dessine l'edit à l'instant t (secondes) sur un canvas de n'importe quelle taille en 9:16. meta = { artist, title } ;
 * look = { da, pal, entry } (edit-looks.js). Visuel (facultatif) : meta.pic = { key, img, at, credit } remplace l'objet, meta.bare = ni objet
 * ni image, que du texte.
 */
export function drawEdit(ctx, board, look, meta, t) {
  const { da, pal, entry } = look;
  setPalette(pal);
  const s = Math.round((ctx.canvas.width / W) * 1000) / 1000,
    sc = board.scenes.findLast(x => t >= x.start) || board.scenes[0],
    n = board.scenes.indexOf(sc),
    lt = t - sc.start,
    cam = cameraOf(sc, lt),
    style = STYLES[da],
    layers = layersOf(da, pal, board.seed, board.scenes[0].words[0].t.toUpperCase(), s),
    bg = style?.bg ? style.bg(sc.role === 'signature' ? 0 : n) : null,
    place = style?.move || move,
    // sans visuel, le texte se place au centre ; un plan sans texte n'en affiche jamais
    zone = meta.bare
      ? { y: sc.role === 'signature' ? 880 : 930, maxH: 1000 }
      : meta.pic && sc.role === 'signature'
        ? { y: 1040, maxH: 800 } // une image est plus pleine qu'une icône : le texte lui laisse la place
        : null,
    // un plan sur deux est retourné : le même décor donne un autre cadre
    flip = n % 2 ? -1 : 1;
  const layer = ({ c, d, noflip }) => {
    ctx.save();
    place(ctx, cam, d);
    ctx.translate(W / 2, 0);
    ctx.scale(noflip ? 1 : flip, 1);
    ctx.drawImage(c, -W / 2 - MARGE, -MARGE, LW, LH);
    ctx.restore();
  };
  ctx.save();
  ctx.setTransform(ctx.canvas.width / W, 0, 0, ctx.canvas.height / H, 0, 0);
  ctx.fillStyle = bg || C.ink;
  ctx.fillRect(0, 0, W, H);
  layers.filter(l => !l.front).forEach(layer);
  if (style?.comp)
    stage(ctx, look, meta, sc, { h: H, s, t: lt, n, total: board.scenes.length, img: sc.img, cam, fresh: !n });
  else {
    if (sc.fx === 'opposition') drawSplit(ctx, lt);
    ctx.save();
    place(ctx, cam, 0.85);
    if (!meta.bare) drawSubject(ctx, sc, meta.pic ? { ...look, pic: meta.pic } : look, s, lt);
    ctx.restore();
  }
  if (da === 'noir') drawRain(ctx, t);
  layers.filter(l => l.front).forEach(layer);
  if (!style?.comp) {
    if (sc.words.length) drawText(ctx, sc, da, entry, lt, bg, zone);
    if (sc.role === 'signature') drawCredits(ctx, da, meta, lt);
  }
  finish(ctx, da, s, H, Math.floor(t * 12));
  ctx.restore();
}

/** Par-dessus tout : cadre, effet du style, grain (déplacé 12 fois par seconde ; plusieurs passes = plus marqué). h = hauteur. */
function finish(ctx, da, s, h, f) {
  const style = STYLES[da];
  if (da === 'noir') {
    // case de bande dessinée
    ctx.strokeStyle = C.paper;
    ctx.lineWidth = 52;
    ctx.strokeRect(0, 0, W, h);
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 8;
    ctx.strokeRect(30, 30, W - 60, h - 60);
  }
  style?.over?.(ctx, s, h);
  for (let i = style?.grain ?? 1; i > 0; i--) {
    const gx = (f * 97 + (i - 1) * 41) % 256,
      gy = (f * 61 + (i - 1) * 73) % 256;
    ctx.save();
    ctx.translate(-gx, -gy);
    ctx.fillStyle = ctx.createPattern(grainOf(1), 'repeat');
    ctx.fillRect(gx, gy, W, h);
    ctx.restore();
  }
}

/* ───────── image fixe ───────── */
/** Mise en page par format : milieu et côté du visuel, haut du bandeau de crédits. Le texte prend la place entre les deux. */
const POSTER = { post: [300, 460, 1122], carre: [212, 320, 858] };
/**
 * 9:16 : Stories, TikTok et Reels recouvrent le haut (environ 250 px sur 1920) et le bas (environ 420 px). Tout ce qui se lit
 * reprend la mise en page 4:5, posée `y` plus bas : entre les deux, donc. Le décor, lui, remplit toute l'image.
 */
export const STORY = { y: 180, h: 1350 };
/**
 * Décor d'un format plus court que 9:16. Le fond est centré sur le visuel ; pour le premier plan : 'low' = calé en bas, sinon le haut reste en haut et le bas en bas.
 */
const FRONT = { iso: 'low', pixel: 'low' };

/**
 * Image fixe : toute la phrase, le visuel, les crédits. Le canvas a le rapport du format (voir FORMATS), à n'importe quelle taille.
 * Le décor est dessiné directement, sans couche intermédiaire : l'export en grand ne sature pas la mémoire d'un téléphone.
 */
export function drawPoster(ctx, board, look, meta, format) {
  const { da, pal } = look;
  setPalette(pal);
  const h = FORMATS.find(x => x[0] === format)[2],
    s = Math.round((ctx.canvas.width / W) * 1000) / 1000,
    story = format === 'story',
    [py, size, foot] = POSTER[story ? 'post' : format],
    down = story ? STORY.y : 0,
    style = STYLES[da],
    bg = style?.bg ? style.bg(0) : null,
    last = board.scenes.at(-1),
    top = meta.bare ? 90 : py + size / 2 + 40,
    low = foot - (meta.pic?.credit ? 76 : 40),
    zone = { y: (top + low) / 2, maxH: low - top, big: true },
    decor = () => decorOf(da, board.seed, board.scenes[0].words[0].t.toUpperCase()),
    layers = decor();
  const part = (l, y, y0, y1) => {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, y0, W, y1 - y0);
    ctx.clip();
    ctx.translate(0, y);
    l.draw(ctx, s);
    ctx.restore();
  };
  ctx.save();
  ctx.setTransform(ctx.canvas.width / W, 0, 0, ctx.canvas.height / h, 0, 0);
  ctx.fillStyle = bg || C.ink;
  ctx.fillRect(0, 0, W, h);
  // le décor déborde de MARGE : on ne le décale jamais plus
  const dy = style?.comp ? 0 : Math.min(MARGE, Math.max(h - H - MARGE, (meta.bare ? zone.y : py) + down - 690));
  layers.filter(l => !l.front).forEach(l => part(l, dy, 0, h));
  /** Ce qui se lit (visuel, phrase, crédits), dans la zone que les applis laissent libre. */
  const inside = draw => {
    ctx.save();
    ctx.translate(0, down);
    draw();
    ctx.restore();
  };
  const subject = () =>
    meta.bare || inside(() => drawObject(ctx, { ...look, pic: meta.pic }, s, last.img, false, 540, py, size, 1));
  if (style?.comp) {
    inside(() => stage(ctx, look, meta, last, { h: story ? STORY.h : h, s, t: 9, n: 0, total: 0, img: last.img }));
    finish(ctx, da, s, h, 0);
    return ctx.restore();
  }
  if (da !== 'noir') subject();
  layers
    .filter(l => l.front)
    .forEach(l => {
      if (h === H) return part(l, 0, 0, h);
      if (FRONT[da] === 'low') return part(l, h - H, 0, h);
      // deux décors neufs : le même hasard, donc les deux moitiés d'un même dessin
      const i = layers.indexOf(l);
      part(decor()[i], -50, 0, h / 2); // un peu remonté : le visuel est plus haut que dans l'edit
      part(decor()[i], h - H, h / 2, h);
    });
  if (da === 'noir') subject(); // devant les câbles et le lampadaire, qui le barreraient
  inside(() => {
    drawText(ctx, last, da, 'net', 9, bg, zone);
    drawCredits(ctx, da, meta, 9, foot);
  });
  finish(ctx, da, s, h, 0);
  ctx.restore();
}

/** Image PNG en 2160 de large (1080 si l'appareil manque de mémoire, ou avec `scale` = 1 : la taille d'une Story, prête
 * à partager, et plus vite faite). Renvoie { blob, w, h }. */
export async function exportPoster(board, look, meta, format, scale = 2) {
  await editFonts();
  const h = FORMATS.find(x => x[0] === format)[2];
  for (const k of scale === 1 ? [1] : [2, 1]) {
    const c = canvas(W * k, h * k);
    try {
      drawPoster(c.getContext('2d', { alpha: false }), board, look, meta, format);
      const blob = await new Promise(ok => c.toBlob(ok, 'image/png'));
      if (blob) return { blob, w: W * k, h: h * k };
    } catch (e) {
      if (k === 1) throw e;
    } finally {
      c.width = c.height = 0; // rend la mémoire tout de suite
      freeScale(k);
    }
  }
  throw new Error('image');
}

/** Les polices du site doivent être prêtes avant de mesurer le texte (sinon repli sur Impact). */
let fonts;
export const editFonts = () =>
  (fonts ||= Promise.all(
    [
      '400 100px Anton',
      '500 40px "Instrument Sans"',
      '700 40px "Instrument Sans"',
      '600 100px Newsreader',
      '700 100px Caveat',
    ].map(f => document.fonts.load(f, 'AÉ’').catch(() => {}))
  ));

/* ───────── export vidéo ───────── */
const TYPES = ['video/mp4;codecs=avc1.640028', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'];
const AUDIO_TYPES = [
  'video/mp4;codecs=avc1.640028,mp4a.40.2',
  'video/mp4;codecs=avc1.640028,opus',
  'video/webm;codecs=vp9,opus',
  'video/webm',
];
/** Format vidéo que ce navigateur sait enregistrer (MP4 de préférence), ou null. */
export const videoType = sound =>
  typeof MediaRecorder === 'undefined' || !HTMLCanvasElement.prototype.captureStream
    ? null
    : (sound ? AUDIO_TYPES : TYPES).find(t => MediaRecorder.isTypeSupported(t)) || null;

/**
 * Enregistre `c` pendant `dur` secondes, en temps réel : `paint(t)` y dessine chaque image. `signal` annule. Renvoie
 * { blob, ext }. `sound` (facultatif) : son à enregistrer avec l'image (`track.record()`, lib/local-audio.js).
 * L'onglet doit rester affiché : caché, le navigateur ne dessine plus et la vidéo serait figée (erreur « hidden »).
 */
export async function recordCanvas(c, { dur, paint, onProgress, signal, sound }) {
  const type = videoType(!!sound);
  if (!type) throw new Error('unsupported');
  paint(0);
  const stream = c.captureStream(30);
  if (sound) stream.addTrack(sound.media);
  const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 12_000_000 }),
    parts = [];
  rec.ondataavailable = e => e.data.size && parts.push(e.data);
  const stopped = new Promise((ok, ko) => {
    rec.onstop = ok;
    rec.onerror = e => ko(e.error || new Error('recorder'));
  });
  let onHide;
  try {
    rec.start(500);
    await new Promise((ok, ko) => {
      const t0 = performance.now();
      sound?.begin(dur);
      const step = now => {
        if (signal.aborted) return ko(new DOMException('annulé', 'AbortError'));
        const t = Math.max(0, (now - t0) / 1000);
        if (t >= dur) return ok();
        paint(t);
        onProgress(t / dur);
        requestAnimationFrame(step);
      };
      onHide = () => document.hidden && ko(new Error('hidden'));
      document.addEventListener('visibilitychange', onHide);
      requestAnimationFrame(step);
    });
    rec.stop();
    await stopped;
  } finally {
    document.removeEventListener('visibilitychange', onHide);
    if (rec.state !== 'inactive') rec.stop();
    stream.getTracks().forEach(x => x.stop());
    sound?.end();
  }
  return { blob: new Blob(parts, { type: type.split(';')[0] }), ext: type.includes('mp4') ? 'mp4' : 'webm' };
}

/** Enregistre l'edit en 1080 × 1920, dans le navigateur (voir recordCanvas). */
export async function exportEdit(board, look, meta, { onProgress, signal, sound }) {
  if (!videoType(!!sound)) throw new Error('unsupported');
  await editFonts();
  const c = canvas(W, H),
    ctx = c.getContext('2d', { alpha: false });
  board.scenes.forEach(x => drawEdit(ctx, board, look, meta, x.start + x.dur - 0.01)); // prépare décors et objets
  try {
    const paint = t => drawEdit(ctx, board, look, meta, t);
    return await recordCanvas(c, { dur: board.dur, paint, onProgress, signal, sound });
  } finally {
    freeScale(1);
  }
}
