/* Pochette ou photo d'artiste à la place de l'objet d'un edit. `loadPic` charge l'image avec CORS (sinon le navigateur
   interdirait l'export), `drawPic` la redessine dans la matière du style choisi, avec les couleurs de la palette en cours (C).
   Le résultat est mis en cache par edit25d.js : l'image d'origine n'est relue ni à chaque image de l'aperçu, ni pendant l'export. */
import { C, alpha, canvas, clamp, mix, outline, poly, random, rgb, shadow } from './edit-kit.js';

const images = new Map(); // adresse → Promise<HTMLImageElement | null>
/** Image prête à être dessinée puis exportée, ou null si elle manque, refuse le CORS ou tarde trop (on pourra réessayer). */
export function loadPic(url) {
  if (!images.has(url))
    images.set(
      url,
      new Promise(done => {
        const im = new Image();
        const end = v => {
          clearTimeout(limit);
          if (!v) images.delete(url);
          done(v);
        };
        const limit = setTimeout(() => end(null), 15000);
        im.crossOrigin = 'anonymous'; // sans accord du serveur : erreur de chargement, jamais un canvas bloqué
        im.onload = () => end(im.naturalWidth ? im : null);
        im.onerror = () => end(null);
        im.src = url;
      })
    );
  return images.get(url);
}

/** L'image en carré de n pixels. at = [x, y, côté] : centre (0 à 1) et côté du carré gardé (part du petit côté). */
function square({ img, at = [0.5, 0.5, 1] }, n) {
  const w = img.naturalWidth,
    h = img.naturalHeight,
    q = Math.min(w, h) * at[2],
    c = canvas(n, n),
    g = c.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingQuality = 'high';
  g.drawImage(
    img,
    clamp(w * at[0] - q / 2, 0, w - q),
    clamp(h * at[1] - q / 2, 0, h - q),
    q,
    q,
    0,
    0,
    c.width,
    c.width
  );
  return c;
}
/** Pixels du carré et leur luminance de 0 à 1, étirée pour qu'une image terne ou sombre reste lisible. */
function read(pic, n) {
  const c = square(pic, n),
    im = c.getContext('2d').getImageData(0, 0, c.width, c.width),
    d = im.data,
    l = new Float32Array(d.length / 4),
    count = new Uint32Array(256);
  for (let i = 0; i < l.length; i++) {
    l[i] = 0.3 * d[i * 4] + 0.59 * d[i * 4 + 1] + 0.11 * d[i * 4 + 2];
    count[l[i] | 0]++;
  }
  const at = part => {
    let sum = 0,
      v = 0;
    while (v < 255 && (sum += count[v]) < l.length * part) v++;
    return v;
  };
  const lo = at(0.03),
    k = 1 / Math.max(40, at(0.97) - lo);
  let sum = 0;
  for (let i = 0; i < l.length; i++) sum += l[i] = clamp((l[i] - lo) * k);
  // photo de concert ou pochette très sombre : on remonte les tons moyens, sans toucher au noir ni au blanc
  const up = Math.max(0.82, Math.min(1.1, Math.log(0.45) / Math.log(clamp(sum / l.length, 0.05, 0.95))));
  for (let i = 0; i < l.length; i++) l[i] **= up;
  return { c, im, l, n: c.width };
}
/** Dégradé de couleurs lu à q (0 à 1) ; `steps` : nombre d'aplats. */
const ramp = (colors, steps = 0) => {
  const list = colors.map(rgb);
  return q => {
    if (steps) q = Math.min(steps - 1, Math.floor(q * steps)) / (steps - 1);
    const x = clamp(q) * (list.length - 1),
      i = Math.min(list.length - 2, Math.floor(x)),
      f = x - i;
    return list[i].map((v, j) => v + (list[i + 1][j] - v) * f);
  };
};
/** Recolore : color(luminance, n° du pixel, x, y) → [r, g, b] ; keep = part de la couleur d'origine conservée. */
function paint(src, color, keep = 0) {
  const { c, im, l, n } = src,
    d = im.data;
  for (let i = 0; i < l.length; i++) {
    const o = color(l[i], i, i % n, (i / n) | 0);
    for (let j = 0; j < 3; j++) d[i * 4 + j] = o[j] * (1 - keep) + d[i * 4 + j] * keep;
  }
  c.getContext('2d').putImageData(im, 0, 0);
  return c;
}
/** Trame de points en quinconce sur 100 × 100 ; size(luminance) = rayon, en part du pas. */
function screen(g, src, step, color, size) {
  const { l, n } = src;
  g.fillStyle = color;
  g.beginPath();
  for (let y = 0, k = 0; y <= 100; y += step / 2, k++)
    for (let x = (k % 2) * (step / 2); x <= 100; x += step) {
      const q = Math.min(n - 1, ((y / 100) * n) | 0) * n + Math.min(n - 1, ((x / 100) * n) | 0),
        r = size(l[q]) * step;
      if (r < step * 0.08) continue;
      g.moveTo(x + r, y);
      g.arc(x, y, r, 0, 6.3);
    }
  g.fill();
}
const box = (g, color, x, y, w, h = w) => {
  g.fillStyle = color;
  g.fillRect(x, y, w, h);
};
const clip = g => {
  g.beginPath();
  g.rect(0, 0, 100, 100);
  g.clip();
};

/* Chaque style dessine dans une boîte de 100, comme les objets ; `n` = côté en pixels réels ; `alt` = seconde version (reflet,
   camp opposé, dos de l'objet). */
const PICS = {
  // feuilles découpées : cinq aplats, bord de papier et ombre
  papier(g, s, pic, alt, n) {
    const a = alt ? C.b : C.a;
    g.save();
    shadow(g, s, 34, 20, 0.55);
    box(g, C.paper, -5, -5, 110);
    g.restore();
    const src = read(pic, n / 2); // demi-définition : contours simplifiés, comme au cutter
    g.drawImage(paint(src, ramp([C.ink, mix(a, C.ink, 0.55), a, mix(a, C.paper, 0.6), C.paper], 5)), 0, 0, 100, 100);
    g.strokeStyle = alpha(C.ink, 0.35);
    g.lineWidth = 0.8;
    g.strokeRect(0, 0, 100, 100);
  },
  // panneau de béton peint, avec son épaisseur (la perspective est déjà posée)
  iso(g, s, pic, alt, n) {
    const a = alt ? C.paper : C.a;
    for (let i = 14; i > 0; i--) box(g, mix(a, C.ink, i > 12 ? 0.75 : 0.58), i, i * 0.6, 100);
    g.drawImage(
      paint(read(pic, n), ramp([C.ink, mix(C.a, C.ink, 0.45), mix(C.a, C.paper, 0.3), C.paper]), 0.25),
      0,
      0,
      100,
      100
    );
    g.strokeStyle = alpha(C.paper, 0.45);
    g.lineWidth = 0.8;
    g.strokeRect(0, 0, 100, 100);
  },
  // noir et blanc tramé dans une case de bande dessinée
  noir(g, s, pic, alt, n) {
    const paper = alt ? C.a : C.paper,
      src = read(pic, n),
      [ink, light] = [rgb(C.ink), rgb(paper)];
    box(g, C.ink, -7, -7, 114);
    box(g, paper, -4.5, -4.5, 109);
    box(g, C.ink, -1.5, -1.5, 103);
    g.save();
    clip(g);
    g.drawImage(
      paint({ ...src, c: canvas(src.n, src.n) }, l => (l < 0.24 ? ink : light)),
      0,
      0,
      100,
      100
    );
    screen(g, src, 1.7, C.ink, l => clamp((0.86 - l) / 0.62) ** 0.75 * 0.4);
    g.restore();
  },
  // photocopie poussée à fond : encre, papier, et des lignes entre les deux
  affiche(g, s, pic, alt, n) {
    const src = read(pic, n),
      [ink, light] = [rgb(C.ink), rgb(alt ? C.a : C.paper)],
      line = Math.max(2, Math.round(n / 90));
    box(g, C.ink, 2, 2, 105);
    box(g, C.ink, -2.5, -2.5, 105);
    g.drawImage(
      paint(src, (l, i, x, y) => (l < 0.34 ? ink : l > 0.6 ? light : (y / line) % 2 < (0.6 - l) * 7 ? ink : light)),
      0,
      0,
      100,
      100
    );
  },
  // trame de comics : aplats, points de couleur, gros contour et décalage d'impression
  pop(g, s, pic, alt, n) {
    const mid = alt ? C.c : C.b,
      src = read(pic, n / 2),
      flat = [rgb(C.ink), rgb(mid), rgb(C.paper)];
    box(g, C.ink, 1, 1.5, 106);
    box(g, C.ink, -4, -4, 108);
    g.save();
    clip(g);
    g.drawImage(
      paint({ ...src, c: canvas(src.n, src.n) }, l => flat[l < 0.27 ? 0 : l < 0.5 ? 1 : 2]),
      0,
      0,
      100,
      100
    );
    screen(g, src, 2.7, mid, l => (l < 0.5 ? 0 : clamp((0.92 - l) / 0.42) * 0.46));
    screen(g, src, 2.7, C.ink, l => (l < 0.27 || l > 0.5 ? 0 : clamp((0.5 - l) / 0.23) * 0.34));
    g.restore();
  },
  // tirage photo : couleurs un peu passées, grain, ruban adhésif et contour au feutre
  collage(g, s, pic, alt, n) {
    const r = random(17),
      fade = ramp([mix(C.ink, C.b, 0.15), mix(C.ink, C.paper, 0.5), C.paper]);
    g.save();
    shadow(g, s, 26, 14, 0.5);
    box(g, '#fffdf8', -5, -5, 110, 118);
    g.restore();
    g.drawImage(
      paint(
        read(pic, n),
        l => {
          const k = (r() - 0.5) * 60; // grain
          return fade(l).map(v => v + k);
        },
        alt ? 0.1 : 0.55
      ),
      0,
      0,
      100,
      100
    );
    [
      [16, -5, -0.5],
      [86, -4, 0.42],
    ].forEach(([x, y, a]) => {
      g.save();
      g.translate(x, y);
      g.rotate(a);
      box(g, alpha(mix(C.c, C.paper, 0.35), 0.86), -13, -4, 26, 8);
      g.restore();
    });
    g.strokeStyle = alpha(alt ? C.a : C.b, 0.85);
    g.lineJoin = 'round';
    [
      [0, 1.5],
      [1.1, 0.9],
    ].forEach(([k, w]) => {
      g.lineWidth = w;
      g.beginPath();
      g.moveTo(-7 + k, -7);
      g.lineTo(107, -6 - k);
      g.lineTo(106 - k, 114);
      g.lineTo(-6, 115 - k);
      g.closePath();
      g.stroke();
    });
  },
  // couleurs d'origine poussées, plaques d'encre décalées derrière
  maxi(g, s, pic, alt, n) {
    [C.ink, C.c, C.b].forEach((color, i) => box(g, color, 8.4 - i * 2.8 - 2, 7.2 - i * 2.4 - 2, 104));
    box(g, C.ink, -2.5, -2.5, 105);
    const tone = ramp([C.ink, alt ? C.b : mix(C.a, C.b, 0.5), alt ? C.c : C.a, C.paper]);
    g.drawImage(paint(read(pic, n), tone, alt ? 0.15 : 0.6), 0, 0, 100, 100);
  },
  // photocopie découpée aux ciseaux : bord blanc à facettes, bandes de toner
  zine(g, s, pic, alt, n) {
    const r = random(23),
      pts = [
        [-1, 2],
        [48, -2],
        [101, 1],
        [98, 47],
        [102, 99],
        [55, 102],
        [1, 98],
        [3, 52],
      ];
    g.save();
    shadow(g, s, 30, 16, 0.55);
    outline(g, pts, '#fbfaf6', 9, 'bevel');
    g.restore();
    poly(g, pts, '#fbfaf6');
    g.save();
    g.clip();
    const tone = ramp([C.ink, C.ink, mix(C.ink, '#fbfaf6', 0.55), '#fbfaf6', '#fbfaf6']);
    g.drawImage(
      paint(read(pic, n), l => {
        const k = (r() - 0.5) * 0.22; // toner irrégulier
        return tone(l + k);
      }),
      -3,
      -3,
      106,
      106
    );
    g.globalCompositeOperation = 'multiply';
    box(g, alpha(alt ? C.a : C.c, alt ? 0.9 : 0.55), -3, alt ? -3 : 62, 106, alt ? 106 : 44);
    g.globalCompositeOperation = 'source-over';
    for (let y = 4; y < 100; y += 9 + r() * 14) box(g, alpha('#fbfaf6', 0.35 + r() * 0.3), -3, y, 106, 0.3 + r() * 0.7);
    g.restore();
  },
};

/** Dessine l'image dans la matière du style `da`, dans une boîte de 100 × 100. px = côté réel de cette boîte, en pixels. */
export const drawPic = (g, s, da, pic, alt, px) =>
  PICS[da](g, s, pic, alt, Math.max(24, Math.min(1400, Math.round(px))));

/** Version pixel art : n × n cases, tramées en damier entre les couleurs de la palette, avec un cadre de jeu. */
export function pixelPic(pic, n, alt) {
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5],
    tones = [C.ink, mix(C.ink, C.b, 0.6), alt ? C.c : C.b, alt ? mix(C.c, C.paper, 0.4) : C.a, C.paper].map(rgb),
    c = canvas(n + 8, n + 8),
    g = c.getContext('2d');
  box(g, C.ink, 0, 0, n + 8);
  box(g, C.paper, 2, 2, n + 4);
  g.drawImage(
    paint(read(pic, n), (l, i, x, y) => {
      const q = l * (tones.length - 1) + (BAYER[(y % 4) * 4 + (x % 4)] / 16 - 0.47);
      return tones[clamp(Math.round(q), 0, tones.length - 1)];
    }),
    4,
    4
  );
  return c;
}
