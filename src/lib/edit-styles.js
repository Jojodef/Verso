/* Styles d'edit ajoutés à ceux du moteur (edit25d.js). Chacun fournit :
   decor(seed, mot) → couches { d: profondeur, front, noflip, draw(g, s) } ; object(g, s, tracé, alt, fill) dans une boîte de 100 ;
   word(g, mot, { x, ty, fs, hh, padX, bg }) ; et, au besoin, text (mise en page), tilt, bg, over, grain, sway, move, sprite.
   Couleurs : uniquement celles de la palette en cours (C). Pas d'ombre floue image par image : tout ce qui coûte est en cache. */
import {
  C,
  H,
  LH,
  LW,
  MARGE,
  SHAPES,
  W,
  alpha,
  cached,
  canvas,
  clamp,
  easeOut,
  font,
  linear,
  mix,
  on,
  outline,
  poly,
  random,
  shadow,
} from './edit-kit.js';
import { EDITORIAL } from './edit-editorial.js';
import { pixelPic } from './edit-pics.js';

const TAU = Math.PI * 2;
const X0 = -MARGE,
  X1 = W + MARGE,
  Y1 = H + MARGE;
/** remplit toute la couche */
const flood = (g, color) => {
  g.fillStyle = color;
  g.fillRect(X0, X0, LW, LH);
};
const circle = (g, x, y, r, fill) => {
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.fillStyle = fill;
  g.fill();
};
const star = (x, y, n, r0, r1, a0 = 0) =>
  Array.from({ length: n * 2 }, (_, i) => {
    const a = a0 + (i / n) * Math.PI,
      r = i % 2 ? r1 : r0;
    return [x + Math.cos(a) * r, y + Math.sin(a) * r];
  });
/** trame de points en quinconce ; size(x, y) donne le rayon */
const dots = (g, color, step, y0, y1, size) => {
  g.fillStyle = color;
  g.beginPath();
  for (let y = y0, k = 0; y < y1; y += step, k++)
    for (let x = X0 + (k % 2) * (step / 2); x < X1; x += step) {
      const r = Math.min(step * 0.62, size(x, y));
      if (r < 0.8) continue;
      g.moveTo(x + r, y);
      g.arc(x, y, r, 0, 6.3);
    }
  g.fill();
};
/** petit hasard stable par mot */
const pick = (n, k) => Math.abs(Math.imul(n + 3, 2654435761) >> 7) % k;

/* ───────── affiche brutaliste ───────── */
const affiche = {
  text: {
    gap: 0.17,
    pitch: 1.1,
    maxW: 980,
    left: 50,
    size: { hook: 430, signature: 196 },
    body: 270,
    maxH: 620,
    y: 1300,
  },
  bg: n => [C.a, C.c, C.b][n % 3],
  sway: 0,
  decor(seed) {
    const r = random(seed + 61);
    return [
      {
        d: 0.35,
        draw(g) {
          // bloc « photo » : tour en contre-plongée, passée en trame de lignes
          g.save();
          g.beginPath();
          g.rect(110, 170, 860, 770);
          g.clip();
          g.fillStyle = linear(g, 170, 940, [0, mix(C.ink, C.paper, 0.25)], [1, C.paper]);
          g.fillRect(110, 170, 860, 770);
          const top = 330 + r() * 380;
          poly(
            g,
            [
              [top, 210],
              [top + 90, 190],
              [1040, 940],
              [560, 940],
            ],
            C.ink
          );
          poly(
            g,
            [
              [top, 210],
              [560, 940],
              [150, 940],
            ],
            mix(C.ink, C.paper, 0.55)
          );
          g.strokeStyle = C.paper;
          for (let i = 1; i < 15; i++) {
            const q = (i / 15) ** 1.8,
              y = 210 + q * 730;
            g.lineWidth = 2 + q * 11;
            g.beginPath();
            g.moveTo(top + (150 - top) * q, y);
            g.lineTo(top + (560 - top) * q, y);
            g.stroke();
          }
          g.fillStyle = C.ink;
          for (let y = 170, i = 0; y < 940; y += 14, i++) g.fillRect(110, y, 860, 1.5 + ((i * 7) % 5));
          g.restore();
        },
      },
      {
        d: 1.2,
        front: true,
        draw(g) {
          // deux barres d'encre et la barre oblique de Verso
          g.fillStyle = C.ink;
          g.fillRect(X0, X0, LW, MARGE + 74);
          g.fillRect(X0, 1800, LW, 400);
          poly(
            g,
            [
              [900, 74],
              [1010, 74],
              [850, 420],
              [740, 420],
            ],
            C.paper
          );
        },
      },
    ];
  },
  object(g, s, p, alt, fill) {
    fill(C.ink, 4.5, 4.5);
    g.lineJoin = 'miter';
    g.lineWidth = 5;
    g.strokeStyle = C.ink;
    g.stroke(p);
    fill(alt ? C.a : C.paper);
  },
  word(g, o, { x, ty, fs, hh, bg }) {
    const ink = on(bg);
    // chaque mot porte son aplat : la phrase reste lisible quand elle passe devant le bloc photo
    g.fillStyle = o.hit ? ink : bg;
    g.fillRect(x - fs * 0.09, -hh * 0.88, o.w + fs * 0.18, hh * 1.8);
    g.fillStyle = o.hit ? bg : ink;
    g.fillText(o.t, x, ty);
  },
};

/* ───────── pop art ───────── */
const pop = {
  text: { gap: 0.27, pitch: 1.3, maxW: 900, size: { hook: 300, signature: 136 }, body: 196, maxH: 540, y: 1290 },
  tilt: n => (pick(n, 5) - 2) * 0.012,
  sway: 0.02,
  grain: 0,
  decor(seed) {
    const r = random(seed + 73),
      turn = r();
    return [
      {
        d: 0.25,
        draw(g) {
          flood(g, C.a);
          const light = mix(C.a, C.paper, 0.6);
          for (let i = 0; i < 16; i++) {
            const a = ((i + turn) / 16) * TAU,
              b = a + TAU / 32;
            poly(
              g,
              [
                [540, 690],
                [540 + Math.cos(a) * 1900, 690 + Math.sin(a) * 1900],
                [540 + Math.cos(b) * 1900, 690 + Math.sin(b) * 1900],
              ],
              light
            );
          }
          dots(g, C.b, 44, X0, Y1, (x, y) => (Math.hypot(x - 540, (y - 690) * 0.8) - 560) / 34);
        },
      },
      {
        d: 0.6,
        draw(g) {
          const pts = star(540, 690, 15, 560, 400, turn * 2).map(([x, y], i) => [x + ((i * 37) % 50) - 25, y]);
          poly(
            g,
            pts.map(([x, y]) => [x + 22, y + 26]),
            C.ink
          );
          poly(g, pts, C.paper);
          outline(g, pts, C.ink, 14);
        },
      },
      {
        d: 1.3,
        front: true,
        draw(g) {
          // vague d'encre tramée en bas, éclat en coin
          dots(g, C.ink, 40, 1560, Y1, (x, y) => (y - 1600 - Math.sin(x / 170) * 50) / 13);
          const pts = star(110, 130, 9, 210, 120, turn);
          poly(g, pts, C.c);
          outline(g, pts, C.ink, 12);
        },
      },
    ];
  },
  object(g, s, p, alt, fill) {
    fill(C.ink, 3.2, 3.6);
    g.lineWidth = 9;
    g.strokeStyle = C.ink;
    g.stroke(p);
    fill(alt ? C.c : C.b);
    g.save();
    g.clip(p, 'evenodd');
    g.fillStyle = alpha(C.paper, 0.85);
    g.beginPath();
    for (let y = 0, k = 0; y < 104; y += 4.6, k++)
      for (let x = (k % 2) * 2.3; x < 104; x += 4.6) {
        const q = clamp((118 - x - y) / 60) * 1.9; // lumière en haut à gauche
        if (q > 0.3) {
          g.moveTo(x + q, y);
          g.arc(x, y, q, 0, 6.3);
        }
      }
    g.fill();
    g.restore();
  },
  word(g, o, { x, ty, fs }) {
    g.transform(1, 0, -0.1, 1, 0, 0);
    g.lineJoin = 'round';
    g.strokeStyle = C.ink;
    g.lineWidth = fs * 0.2;
    g.strokeText(o.t, x, ty);
    g.strokeText(o.t, x + fs * 0.05, ty + fs * 0.06);
    g.fillStyle = o.hit ? C.a : C.paper;
    g.fillText(o.t, x, ty);
  },
  over(g, s, h) {
    g.strokeStyle = C.ink;
    g.lineWidth = 36;
    g.strokeRect(0, 0, W, h);
  },
};

/* ───────── pixel art : tout est posé sur une grille de 12 px, sans zoom ni rotation ───────── */
const Q = 12;
const snap = x => Math.round(x / Q) * Q;
/* police bitmap 5 × 7 dessinée pour Verso : 7 lignes de 5 bits, en hexadécimal */
const GLYPHS = Object.fromEntries(
  `A 0E11111F111111,B 1E11111E11111E,C 0E11101010110E,D 1E11111111111E,E 1F10101E10101F,F 1F10101E101010,G 0E11101711110F,H 1111111F111111,I 0E04040404040E,J 0702020202120C,K 11121418141211,L 1010101010101F,M 111B1515111111,N 11111915131111,O 0E11111111110E,P 1E11111E101010,Q 0E11111115120D,R 1E11111E141211,S 0F10100E01011E,T 1F040404040404,U 1111111111110E,V 11111111110A04,W 1111111515150A,X 11110A040A1111,Y 1111110A040404,Z 1F01020408101F,0 0E11131519110E,1 040C040404040E,2 0E11010204081F,3 1F02040201110E,4 02060A121F0202,5 1F101E0101110E,6 0608101E11110E,7 1F010204080808,8 0E11110E11110E,9 0E11110F01020C,. 00000000000C0C,; 000C0C000C0408,! 04040404000004,? 0E110102040004,: 000C0C000C0C00,' 0C040800000000,- 0000001F000000,« 00050A140A0500,» 00140A050A1400,/ 00010204081000,( 02040808080402,) 08040202020408,% 18190204081303,& 0C12140815120D,+ 0004041F040400,@ 0E11010D15150E,… 00000000000015,€ 06091C081C0906,° 0C12120C000000`
    .split(',')
    .map(x => [
      x[0],
      x
        .slice(2)
        .match(/../g)
        .map(h => parseInt(h, 16)),
    ])
);
GLYPHS[','] = [0, 0, 0, 0, 12, 4, 8]; // la virgule sépare la liste ci-dessus
const LOST = [31, 17, 17, 17, 17, 17, 31];
const ACCENTS = { '\u0301': [2, 4], '\u0300': [8, 4], '\u0302': [4, 10], '\u0308': [0, 10], '\u0303': [13, 18] };
/** Texte en capitales, une entrée par case : [lettre, accents]. */
const cells = t => {
  const out = [];
  const flat = t.toUpperCase().replace(/Œ/g, 'OE').replace(/Æ/g, 'AE').replace(/[’‘]/g, "'").replace(/[–—]/g, '-');
  for (const ch of flat.replace(/["“”]/g, "'").normalize('NFD'))
    if (/[\u0300-\u036f]/.test(ch)) out.at(-1)?.push(ch);
    else out.push([ch]);
  return out;
};
/** Tracé d'un texte, en cases ; la ligne de base des capitales est à 7. */
const pixelPath = t =>
  cached(`mot:${t}@px`, () => {
    const p = new Path2D();
    const rows = (list, x, y) =>
      list.forEach((bits, j) => {
        for (let i = 0; i < 5; i++) if (bits & (16 >> i)) p.rect(x + i, y + j, 1, 1);
      });
    cells(t).forEach(([ch, ...marks], n) => {
      if (/\s/.test(ch)) return;
      rows(GLYPHS[ch] || LOST, n * 6, 0);
      marks.forEach(m => (m === '\u0327' ? rows([4, 8], n * 6, 7) : ACCENTS[m] && rows(ACCENTS[m], n * 6, -3)));
    });
    return p;
  });
const pixelWidth = (t, c) => (cells(t).length * 6 - 1) * c;
/** Écrit en police bitmap ; y = milieu des capitales, c = taille d'une case ; réduit si plus large que `max`. */
export function drawPixels(g, t, x, y, c, color, max = Infinity) {
  while (pixelWidth(t, c) > max && c > 2) c--;
  g.save();
  g.translate(Math.round(x), Math.round(y - 3.5 * c));
  g.scale(c, c);
  g.fillStyle = color;
  g.fill(pixelPath(t));
  g.restore();
}
/** Objet en pixels : une case de l'image = un carré de 12 px ; contour, lumière en haut à gauche, ombre en bas à droite. */
const spriteOf = (pal, name, alt, n) =>
  cached(`px:${pal}:${name}:${alt ? 1 : 0}:${n}@px`, () => {
    const m = canvas(n, n),
      q = m.getContext('2d');
    q.scale(n / 100, n / 100);
    q.fill(new Path2D(SHAPES[name]), 'evenodd');
    const a = q.getImageData(0, 0, n, n).data,
      full = (x, y) => x >= 0 && y >= 0 && x < n && y < n && a[(y * n + x) * 4 + 3] > 110;
    const c = canvas(n + 4, n + 4),
      g = c.getContext('2d'),
      base = alt ? C.c : C.a;
    for (let y = -2; y < n + 2; y++)
      for (let x = -2; x < n + 2; x++) {
        let color = null;
        if (full(x, y))
          color = !full(x + 1, y + 1) ? mix(base, C.ink, 0.45) : !full(x - 1, y - 1) ? mix(base, C.paper, 0.6) : base;
        else if ([-1, 0, 1].some(i => [-1, 0, 1].some(j => full(x + i, y + j)))) color = C.ink;
        if (!color) continue;
        g.fillStyle = color;
        g.fillRect(x + 2, y + 2, 1, 1);
      }
    return c;
  });
const pixel = {
  text: {
    size: { hook: 198, signature: 90 },
    body: 126,
    step: 9, // une case de police = fs / 9, toujours entière
    gap: 7 / 9,
    pitch: 1.34,
    maxW: 850,
    maxH: 480,
    y: 1290,
    measure: (t, fs) => pixelWidth(t, fs / 9),
    draw(g, o, x, y, fs) {
      const c = fs / 9;
      drawPixels(g, o.t, x + c, y + c * 1.5, c, mix(C.ink, C.b, 0.55));
      drawPixels(g, o.t, x, y + c * 0.5, c, o.hit ? C.a : C.paper);
    },
    /** boîte de dialogue, à la taille du texte */
    box(g, lines, fs, cy, pitch) {
      const w = snap(Math.max(...lines.map(l => l.w)) / 2 + 60),
        h = snap((lines.length * pitch) / 2 + 48),
        y = snap(cy);
      const frame = (k, color) => {
        g.fillStyle = color;
        g.fillRect(540 - w - k + Q, y - h - k, 2 * (w + k) - 2 * Q, 2 * (h + k));
        g.fillRect(540 - w - k, y - h - k + Q, 2 * (w + k), 2 * (h + k) - 2 * Q);
      };
      frame(24, C.ink);
      frame(12, C.paper);
      frame(0, C.ink);
    },
  },
  grain: 0,
  move: (g, cam, d) => g.translate(-snap(cam.x * d), -snap(cam.y * d)),
  sprite(g, pal, name, alt, x, y, size, t, p, turn, pic) {
    // une image a besoin de détails : cases deux fois plus fines que celles des objets
    const n = Math.round((size * 0.86) / Q) * (pic ? 2 : 1),
      img = pic
        ? cached(`px:${pal}:pic:${pic.key}:${alt ? 1 : 0}:${n}@px`, () => pixelPic(pic, n, alt))
        : spriteOf(pal, name, alt, n),
      w = pic ? (n + 8) * (Q / 2) : (n + 4) * Q,
      k = Math.max(0.25, Math.round(turn * 4) / 4), // demi-tour en quatre images, comme un vieux jeu
      up = snap((1 - easeOut(p)) * 120) + (Math.floor(t * 2.5) % 2) * Q;
    g.save();
    g.imageSmoothingEnabled = false;
    g.translate(snap(x), snap(y) + up);
    g.scale(k, 1);
    g.drawImage(img, -snap(w / 2), -snap(w / 2), w, w);
    g.restore();
  },
  decor(seed) {
    const r = random(seed + 89);
    const px = (g, x, y, w, h, color) => {
      g.fillStyle = color;
      g.fillRect(x * Q, y * Q, w * Q, h * Q);
    };
    const city = (g, base, high, wall, light, odds) => {
      for (let x = -15; x < 105;) {
        const w = 8 + Math.floor(r() * 9),
          y = base - Math.floor(r() * high);
        px(g, x, y, w, 190 - y, wall);
        px(g, x, y, w, 1, mix(wall, C.paper, 0.3));
        if (r() > 0.6) px(g, x + (w >> 1), y - 5, 1, 5, wall);
        for (let j = y + 3; j < base + 40; j += 4)
          for (let i = x + 2; i < x + w - 2; i += 3) if (r() > odds) px(g, i, j, 1, 2, light);
        x += w + (r() > 0.7 ? 1 : 0);
      }
    };
    return [
      {
        d: 0.2,
        draw(g) {
          const sky = [0, 0.18, 0.38, 0.6, 0.85].map(q => mix(C.ink, C.b, q));
          for (let y = -15; y < 176; y++) {
            const q = clamp((y + 15) / 128, 0, 0.999) * 4,
              i = Math.floor(q),
              f = q - i;
            px(g, -15, y, 120, 1, sky[i]);
            // tramage en damier entre deux bandes
            if (f > 0.5) for (let x = -15 + (y & 1); x < 105; x += f > 0.75 ? 2 : 4) px(g, x, y, 1, 1, sky[i + 1]);
          }
          for (let i = 0; i < 46; i++)
            px(g, Math.floor(r() * 120) - 15, Math.floor(r() * 70) - 10, 1, 1, r() > 0.6 ? C.paper : C.c);
          // soleil rayé
          for (let y = -29; y <= 29; y++) {
            if (y > 2 && y % 6 < 2) continue;
            const w = Math.round(Math.sqrt(29.5 ** 2 - y * y));
            px(g, 45 - w, 62 + y, w * 2, 1, y < 0 ? mix(C.a, C.paper, 0.25) : mix(C.a, C.b, 0.3));
          }
        },
      },
      { d: 0.55, draw: g => city(g, 108, 26, mix(C.ink, C.b, 0.42), C.c, 0.72) },
      { d: 1, draw: g => city(g, 128, 16, mix(C.ink, C.b, 0.14), C.a, 0.8) },
      {
        d: 1.4,
        front: true,
        draw(g) {
          // sol en briques
          for (let y = 142; y < 176; y++)
            for (let x = -15; x < 105; x++) {
              const row = Math.floor((y - 142) / 4),
                joint = (y - 142) % 4 === 3 || (x + (row % 2) * 4 + 16) % 8 === 7;
              px(g, x, y, 1, 1, y === 142 ? C.c : joint ? C.ink : mix(C.b, C.ink, 0.35));
            }
        },
      },
    ];
  },
  over(g, s) {
    // fine grille d'écran
    g.drawImage(
      cached(`grille:${C.ink}@${s}`, () => {
        const c = canvas(W * s, H * s),
          q = c.getContext('2d');
        q.scale(s, s);
        q.fillStyle = alpha(C.ink, 0.16);
        for (let y = 0; y < H; y += Q) q.fillRect(0, y, W, 2);
        for (let x = 0; x < W; x += Q) q.fillRect(x, 0, 2, H);
        return c;
      }),
      0,
      0,
      W,
      H
    );
  },
};

/* ───────── collage tactile ───────── */
/** trait de feutre : deux passages légèrement décalés */
const felt = (g, pts, color, w) => {
  g.strokeStyle = alpha(color, 0.8);
  g.lineCap = g.lineJoin = 'round';
  [0, 1].forEach(k => {
    g.lineWidth = w * (1 - k * 0.3);
    g.beginPath();
    pts.forEach(([x, y], i) => {
      const dx = Math.sin(i * 2.3 + k * 4) * w * 0.4,
        dy = Math.cos(i * 1.7 + k * 3) * w * 0.4;
      if (i) g.lineTo(x + dx, y + dy);
      else g.moveTo(x + dx, y + dy);
    });
    g.stroke();
  });
};
/** étoile à cinq branches d'un seul trait */
const doodle = (x, y, r, a = 0) =>
  [0, 2, 4, 1, 3, 0, 2].map(i => [x + Math.sin(a + (i / 5) * TAU) * r, y - Math.cos(a + (i / 5) * TAU) * r]);
/** feuille déchirée : bords en dents irrégulières */
const torn = (r, x, y, w, h, rough) => {
  const pts = [],
    side = (n, f) => {
      for (let i = 0; i < n; i++) pts.push(f(i / n, (r() - 0.5) * rough));
    };
  const nx = Math.max(4, Math.round(w / 34)),
    ny = Math.max(2, Math.round(h / 34));
  side(nx, (q, k) => [x + w * q, y + k]);
  side(ny, (q, k) => [x + w + k, y + h * q]);
  side(nx, (q, k) => [x + w * (1 - q), y + h + k]);
  side(ny, (q, k) => [x + k, y + h * (1 - q)]);
  return pts;
};
const collage = {
  text: {
    font: fs => `600 ${fs}px Newsreader, Georgia, serif`,
    keep: true, // casse d'origine : on dirait une page de carnet
    gap: 0.34,
    pitch: 1.3,
    maxW: 860,
    size: { hook: 250, signature: 124 },
    body: 172,
    y: 1290,
  },
  tilt: n => (pick(n, 7) - 3) * 0.009,
  sway: 0.02,
  grain: 3,
  decor(seed) {
    const r = random(seed + 97);
    return [
      {
        d: 0.25,
        draw(g, s) {
          flood(g, mix(C.paper, C.c, 0.16));
          // fibres et plis du papier
          for (let i = 0; i < 900; i++) {
            const x = X0 + r() * LW,
              y = X0 + r() * LH;
            g.strokeStyle = alpha(r() > 0.5 ? C.ink : C.paper, 0.13);
            g.lineWidth = 1.5;
            g.beginPath();
            g.moveTo(x, y);
            g.lineTo(x + (r() - 0.5) * 60, y + (r() - 0.5) * 26);
            g.stroke();
          }
          [430, 1370].forEach(y => {
            g.fillStyle = linear(
              g,
              y - 50,
              y + 50,
              [0, alpha(C.ink, 0)],
              [0.5, alpha(C.ink, 0.16)],
              [0.52, alpha(C.paper, 0.8)],
              [1, alpha(C.paper, 0)]
            );
            g.fillRect(X0, y - 50, LW, 100);
          });
          g.save();
          shadow(g, s, 24, 10, 0.4);
          poly(g, torn(r, 90, 210, 640, 780, 30), C.a);
          poly(g, torn(r, 470, 900, 720, 560, 30), mix(C.paper, C.b, 0.75));
          g.restore();
        },
      },
      {
        d: 0.6,
        draw(g, s) {
          // deux bandes de pellicule
          const film = (x, y, a) => {
            g.save();
            g.translate(x, y);
            g.rotate(a);
            shadow(g, s, 26, 12, 0.5);
            g.fillStyle = C.ink;
            g.fillRect(-1000, -170, 2000, 340);
            g.shadowColor = 'transparent';
            for (let i = -1000; i < 1000; i += 62) {
              g.fillStyle = C.paper;
              g.fillRect(i, -152, 34, 26);
              g.fillRect(i, 126, 34, 26);
            }
            for (let i = -990; i < 1000; i += 330) {
              g.fillStyle = mix(C.ink, C.paper, 0.35 + r() * 0.4);
              g.fillRect(i, -108, 306, 216);
              // vue de ville, en gris
              for (let k = 0; k < 6; k++) {
                const h = 40 + r() * 130;
                g.fillStyle = mix(C.ink, C.paper, 0.06 + r() * 0.2);
                g.fillRect(i + k * 51, 108 - h, 51, h);
              }
            }
            g.restore();
          };
          film(560, 330, -0.16);
          film(500, 1010, 0.1);
        },
      },
      {
        d: 1.2,
        front: true,
        draw(g) {
          const tape = (x, y, a) => {
            g.save();
            g.translate(x, y);
            g.rotate(a);
            poly(g, torn(r, -130, -36, 260, 72, 9), alpha(mix(C.c, C.paper, 0.35), 0.8));
            g.restore();
          };
          tape(120, 110, -0.6);
          tape(980, 1790, -0.5);
          felt(g, doodle(900, 190, 92, 0.2), C.b, 13);
          felt(g, doodle(150, 1760, 74, -0.3), C.b, 12);
          felt(g, doodle(330, 1800, 38, 0.4), C.ink, 9);
          // ressort et croix
          felt(
            g,
            Array.from({ length: 44 }, (_, i) => [70 + i * 5 + Math.cos(i * 0.75) * 34, 960 + Math.sin(i * 0.75) * 34]),
            C.ink,
            8
          );
          [0, 1].forEach(k => {
            const x = 960,
              y = 890 + k * 84;
            felt(
              g,
              [
                [x - 26, y - 26],
                [x + 26, y + 26],
              ],
              C.b,
              12
            );
            felt(
              g,
              [
                [x + 26, y - 26],
                [x - 26, y + 26],
              ],
              C.b,
              12
            );
          });
        },
      },
    ];
  },
  object(g, s, p, alt, fill) {
    // photo détourée en noir et blanc, puis entourée au feutre
    g.save();
    shadow(g, s, 26, 14, 0.5);
    g.strokeStyle = '#fff';
    g.lineWidth = 8;
    g.lineJoin = 'bevel';
    g.stroke(p);
    g.restore();
    fill(alt ? C.b : mix(C.ink, C.paper, 0.72));
    g.save();
    g.clip(p, 'evenodd');
    g.fillStyle = alt ? C.paper : C.ink;
    g.beginPath();
    for (let y = 0, k = 0; y < 104; y += 2.6, k++)
      for (let x = (k % 2) * 1.3; x < 104; x += 2.6) {
        const q = clamp((x * 0.5 + y - 45) / 100) * 1.75;
        if (q < 0.2) continue;
        g.moveTo(x + q, y);
        g.arc(x, y, q, 0, 6.3);
      }
    g.fill();
    g.restore();
    g.strokeStyle = alpha(alt ? C.a : C.b, 0.85);
    g.lineJoin = 'round';
    [
      [1.6, -1.4, 1.7],
      [-1.2, 1.6, 1.1],
    ].forEach(([dx, dy, w]) => {
      g.save();
      g.translate(dx, dy);
      g.lineWidth = w;
      g.stroke(p);
      g.restore();
    });
  },
  word(g, o, { x, ty, fs, hh, padX }) {
    const pts = torn(random(o.n * 7 + 1), x - padX, -hh, o.w + padX * 2, hh * 2, fs * 0.08);
    poly(
      g,
      pts.map(([a, b]) => [a + 8, b + 12]),
      alpha(C.ink, 0.35)
    );
    poly(g, pts, '#fffdf8');
    if (o.hit) {
      g.fillStyle = C.a; // surligneur
      g.fillRect(x - padX * 0.6, -hh * 0.42, o.w + padX * 1.2, hh * 1.02);
      const n = 9;
      felt(
        g,
        Array.from({ length: n }, (_, i) => [x + (o.w * i) / (n - 1), hh * 0.8 + (i % 2 ? 6 : -6)]),
        C.b,
        fs * 0.05
      );
    }
    g.fillStyle = C.ink;
    g.fillText(o.t, x, ty);
  },
};

/* ───────── maximalisme ───────── */
const maxi = {
  words: true, // le décor contient le mot fort : une version par phrase
  text: { gap: 0.24, pitch: 1.28, maxW: 920, size: { hook: 330, signature: 140 }, body: 204, maxH: 540, y: 1290 },
  tilt: n => (pick(n, 5) - 2) * 0.016,
  sway: 0.03,
  decor(seed, word) {
    const r = random(seed + 113),
      turn = r() * 3;
    return [
      {
        d: 0.2,
        noflip: true,
        draw(g) {
          // le mot fort en géant, une ligne pleine sur deux
          flood(g, C.a);
          g.textBaseline = 'middle';
          g.textAlign = 'left';
          g.font = font(470);
          const w = g.measureText(word).width + 90;
          for (let i = 0, y = 20; y < Y1 + 200; i++, y += 455) {
            for (let x = X0 - ((i * 0.37) % 1) * w; x < X1; x += w) {
              g.fillStyle = [C.b, C.ink, C.c][i % 3];
              if (i % 2) {
                g.strokeStyle = C.ink;
                g.lineWidth = 9;
                g.strokeText(word, x, y);
              } else g.fillText(word, x, y);
            }
          }
        },
      },
      {
        d: 0.55,
        draw(g) {
          circle(g, 560, 690, 420, C.ink);
          circle(g, 540, 670, 420, C.c);
          // damier en bandeau, en travers
          g.save();
          g.translate(540, 960);
          g.rotate(-0.12);
          for (let j = 0; j < 3; j++)
            for (let i = -12; i < 12; i++) {
              g.fillStyle = (i + j) % 2 ? C.ink : C.paper;
              g.fillRect(i * 66, j * 66, 67, 67);
            }
          g.restore();
          const pts = star(880, 330, 16, 170, 128, turn);
          poly(g, pts, C.b);
          circle(g, 880, 330, 92, C.paper);
          poly(g, star(880, 330, 5, 74, 30, -1.57), C.ink);
        },
      },
      {
        d: 1.3,
        front: true,
        noflip: true,
        draw(g) {
          const ribbon = (y, a, bg) => {
            g.save();
            g.translate(540, y);
            g.rotate(a);
            g.fillStyle = bg;
            g.fillRect(-1000, -50, 2000, 100);
            g.fillStyle = on(bg);
            g.font = font(62);
            g.textBaseline = 'middle';
            for (let x = -1000; x < 1000; x += 236) g.fillText('VERSO/', x, 4);
            g.restore();
          };
          ribbon(96, 0.05, C.ink);
          ribbon(1790, 0.05, C.b);
          ribbon(1770, -0.07, C.ink);
        },
      },
    ];
  },
  object(g, s, p, alt, fill) {
    [C.ink, C.c, C.b].forEach((color, i) => fill(color, 8.4 - i * 2.8, 7.2 - i * 2.4));
    g.lineWidth = 5;
    g.strokeStyle = C.ink;
    g.stroke(p);
    fill(alt ? C.b : C.paper);
  },
  word(g, o, { x, ty, fs, hh, padX }) {
    if (o.hit) {
      g.fillStyle = C.ink;
      g.fillRect(x - padX + 10, -hh + 12, o.w + padX * 2, hh * 2);
      g.fillStyle = C.c;
      g.fillRect(x - padX, -hh, o.w + padX * 2, hh * 2);
      g.fillStyle = on(C.c);
      g.fillText(o.t, x, ty);
      return;
    }
    g.lineJoin = 'round';
    [
      [C.b, 0.11, 0.2],
      [C.ink, 0, 0.24],
    ].forEach(([color, d, w]) => {
      g.strokeStyle = color;
      g.lineWidth = fs * w;
      g.strokeText(o.t, x + fs * d, ty + fs * d);
    });
    g.fillStyle = C.paper;
    g.fillText(o.t, x, ty);
  },
};

/* ───────── zine rap : découpé aux ciseaux ───────── */
/** Découpe : bord blanc à facettes (coups de ciseaux), ombre portée, puis la forme. */
const snip = (g, s, pts, fill, border = 34) => {
  g.save();
  shadow(g, s, 26, 12, 0.5);
  outline(g, pts, '#fbfaf6', border, 'bevel');
  g.restore();
  poly(g, pts, fill);
};
/** traces de photocopieuse : poussières et bandes */
const copy = (g, r, n, color) => {
  for (let i = 0; i < n; i++) {
    g.fillStyle = alpha(color, 0.15 + r() * 0.4);
    const k = r() * 5;
    g.fillRect(X0 + r() * LW, X0 + r() * LH, k, k * (0.5 + r()));
  }
};
/** silhouette à capuche, de face, sans visage ; (x, y) = haut de la tête, k = échelle */
const hood = (x, y, k) =>
  [
    [-230, 1100],
    [-215, 330],
    [-176, 226],
    [-92, 182],
    [-104, 96],
    [-78, 26],
    [-26, -8],
    [30, -6],
    [80, 30],
    [104, 98],
    [90, 184],
    [178, 230],
    [218, 336],
    [232, 1100],
  ].map(([a, b]) => [x + a * k, y + b * k]);
const face = (x, y, k) =>
  [
    [-54, 86],
    [-30, 44],
    [4, 34],
    [34, 46],
    [56, 90],
    [44, 148],
    [2, 176],
    [-42, 146],
  ].map(([a, b]) => [x + a * k, y + b * k]);
const ZF = [
  font,
  fs => `700 ${Math.round(fs * 0.86)}px "Instrument Sans", system-ui, sans-serif`,
  fs => `600 ${Math.round(fs * 0.98)}px Newsreader, Georgia, serif`,
];
const zine = {
  text: {
    font: (fs, n = 0) => ZF[[0, 1, 0, 2][pick(n, 4)]](fs),
    gap: 0.36,
    pitch: 1.36,
    maxW: 880,
    size: { hook: 270, signature: 122 },
    body: 172,
    y: 1290,
  },
  tilt: n => (pick(n, 9) - 4) * 0.014,
  sway: 0.015,
  grain: 2,
  decor(seed) {
    const r = random(seed + 131);
    const person = (g, s, x, y, k, color) => {
      snip(g, s, hood(x, y, k), color, 30);
      poly(g, face(x, y, k), mix(color, C.ink, 0.75)); // l'ombre de la capuche, jamais un visage
      outline(
        g,
        [
          [x - 20 * k, y + 200 * k],
          [x - 26 * k, y + 330 * k],
        ],
        mix(color, C.ink, 0.6),
        7 * k
      );
      outline(
        g,
        [
          [x + 26 * k, y + 200 * k],
          [x + 30 * k, y + 310 * k],
        ],
        mix(color, C.ink, 0.6),
        7 * k
      );
    };
    return [
      {
        d: 0.2,
        draw(g, s) {
          flood(g, C.a);
          copy(g, r, 700, C.ink);
          for (let i = 0; i < 5; i++) {
            g.fillStyle = alpha(C.ink, 0.07);
            g.fillRect(X0 + r() * LW, X0, 8 + r() * 40, LH);
          }
          snip(
            g,
            s,
            Array.from({ length: 13 }, (_, i) => {
              const k = 390 + (r() - 0.5) * 40;
              return [540 + Math.cos((i / 13) * TAU) * k, 640 + Math.sin((i / 13) * TAU) * k];
            }),
            C.c
          );
        },
      },
      {
        d: 0.6,
        draw(g, s) {
          // immeubles coupés de travers
          for (let i = 0; i < 7; i++) {
            const x = X0 + 30 + i * 205,
              y = 800 + r() * 260 + (i > 1 && i < 5 ? 180 : 0),
              w = 170 + r() * 60,
              t = (r() - 0.5) * 60;
            snip(
              g,
              s,
              [
                [x, y + t],
                [x + w, y - t],
                [x + w + 12, Y1],
                [x - 10, Y1],
              ],
              i % 2 ? C.b : C.ink
            );
            for (let j = y + 70; j < 1500; j += 80)
              for (let u = x + 30; u < x + w - 40; u += 52)
                if (r() > 0.45) {
                  g.fillStyle = r() > 0.5 ? C.c : '#fbfaf6';
                  g.fillRect(u, j, 24, 34);
                }
          }
        },
      },
      {
        d: 1,
        draw(g, s) {
          [-20, 1090, 230, 850].forEach((x, i) =>
            person(g, s, x, 1150 + (i > 1 ? 130 : 0) + r() * 60, 0.8, i % 2 ? C.b : mix(C.ink, C.paper, 0.25))
          );
        },
      },
      {
        d: 1.6,
        front: true,
        draw(g, s) {
          person(g, s, r() > 0.5 ? 60 : 1010, 1660, 1.2, C.ink);
          // chutes de papier en haut
          snip(
            g,
            s,
            [
              [X0, X0],
              [430, X0],
              [330, 70],
              [120, 40],
              [X0, 150],
            ],
            C.b
          );
          snip(
            g,
            s,
            [
              [700, X0],
              [X1, X0],
              [X1, 210],
              [960, 60],
            ],
            C.c
          );
        },
      },
    ];
  },
  object(g, s, p, alt, fill) {
    g.save();
    shadow(g, s, 30, 16, 0.55);
    g.strokeStyle = '#fbfaf6';
    g.lineJoin = 'bevel';
    g.lineWidth = 11;
    g.stroke(p);
    g.restore();
    g.lineWidth = 1.2;
    g.strokeStyle = alpha(C.ink, 0.5);
    fill(alt ? C.b : C.ink);
    g.save();
    g.clip(p, 'evenodd');
    // passage de photocopieuse : bandes claires, encre qui manque
    g.fillStyle = alpha(alt ? C.paper : C.a, 0.9);
    for (let y = 0; y < 104; y += 3.4) g.fillRect(-4, y, 108, clamp((70 - y) / 40, 0, 1) * 2.1);
    g.restore();
  },
  word(g, o, { x, ty, fs, hh, padX }) {
    const r = random(o.n * 13 + 5),
      j = () => (r() - 0.5) * fs * 0.2,
      bg = o.hit ? C.a : ['#fbfaf6', C.ink, '#fbfaf6', o.plain ? C.ink : C.c][pick(o.n, 4)],
      l = x - padX,
      e = x + o.w + padX;
    const pts = [
      [l + j() * 0.4, -hh + j() * 0.5],
      [x + o.w * 0.5, -hh + j() * 0.6],
      [e + j() * 0.4, -hh + j() * 0.5],
      [e + j() * 0.4, hh + j() * 0.5],
      [x + o.w * 0.4, hh + j() * 0.6],
      [l + j() * 0.4, hh + j() * 0.5],
    ];
    poly(
      g,
      pts.map(([a, b]) => [a + 9, b + 13]),
      alpha(C.ink, 0.4)
    );
    outline(g, pts, '#fbfaf6', 16, 'bevel');
    poly(g, pts, bg);
    g.fillStyle = bg === '#fbfaf6' ? C.ink : on(bg);
    g.fillText(o.t, x, ty);
  },
};

export const STYLES = { affiche, pop, pixel, collage, maxi, zine, ...EDITORIAL };
