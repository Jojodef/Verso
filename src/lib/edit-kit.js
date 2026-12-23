/* Outils communs des edits 2.5D : dimensions, palette en cours, couleurs, tracés des objets, cache. Sert à edit25d.js
   (moteur et styles iso et noir) et à edit-styles.js (les autres styles). */
import { PALETTES } from './edit-looks.js';

export const W = 1080;
export const H = 1920;
export const MARGE = 180; // débord des couches : la caméra bouge sans montrer leur bord
export const LW = W + 2 * MARGE;
export const LH = H + 2 * MARGE;

export const INK = '#181918',
  CREAM = '#E6E1D6',
  AMBER = '#C47A44';

/** Palette en cours : { ink, paper, a, b, c }. Posée par drawEdit au début de chaque image ; le dessin est synchrone. */
export const C = {};
export const setPalette = id => {
  const [, ink, paper, a, b, c] = PALETTES[id] || PALETTES.verso;
  Object.assign(C, { ink, paper, a, b, c });
};

export const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
/** mélange de deux couleurs de la palette : p = part de b */
export const mix = (a, b, p) => {
  const x = rgb(a),
    y = rgb(b);
  return (
    '#' +
    x
      .map((v, i) =>
        Math.round(v + (y[i] - v) * p)
          .toString(16)
          .padStart(2, '0')
      )
      .join('')
  );
};
export const alpha = (h, a) => `rgba(${rgb(h).join(',')},${a})`;

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const easeOut = x => 1 - (1 - clamp(x)) ** 3;
export const easeInOut = x => ((x = clamp(x)), x < 0.5 ? 2 * x * x : 1 - (2 - 2 * x) ** 2 / 2);
export const back = x => ((x = clamp(x) - 1), 1 + 2.2 * x ** 3 + 1.2 * x ** 2); // dépasse un peu, puis se pose
/** suite pseudo-aléatoire : même graine, même décor */
export const random = seed => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

/* ───────── objets : tracés SVG dans une boîte de 100 × 100, trous en « evenodd » ───────── */
export const SHAPES = {
  cle: 'M30 26a24 24 0 1 0 22 33h12v11h11V59h7v15h11V43H52A24 24 0 0 0 30 26zM28 42a8 8 0 1 0 .1 0z',
  micro:
    'M50 4a17 17 0 0 1 17 17v24a17 17 0 0 1-34 0V21a17 17 0 0 1 17-17zM22 42h7v4a21 21 0 0 0 42 0v-4h7v4a28 28 0 0 1-24 27.7V86h16v8H30v-8h16V73.7A28 28 0 0 1 22 46z',
  roche: 'M4 96L96 52v44zM40 24a24 24 0 0 1 22 12l2 18-14 17-22 2-13-16 3-22z',
  train:
    'M24 8h52a12 12 0 0 1 12 12v50a12 12 0 0 1-12 12H24a12 12 0 0 1-12-12V20a12 12 0 0 1 12-12zM22 22v24h56V22zM25 57a6 6 0 1 0 .1 0zM75 57a6 6 0 1 0 .1 0zM28 85h10l-8 11H18zM62 85h10l10 11H70z',
  feu: 'M52 4c4 18 28 28 28 56a30 34 0 0 1-60 0c0-14 8-20 12-30 4 6 6 10 6 16 8-10 16-22 14-42zM50 56c-8 10-12 14-12 22a12 12 0 0 0 24 0c0-8-6-14-12-22z',
  contrat: 'M16 4h50l18 18v74H16zM28 30h44v6H28zM28 44h44v6H28zM28 58h28v6H28zM48 76h24v7H48z',
  soleil:
    'M50 28a22 22 0 1 0 .1 0zM46 4h8v15h-8zM46 81h8v15h-8zM4 46h15v8H4zM81 46h15v8H81zM16 22l6-6 10 10-6 6zM68 74l6-6 10 10-6 6zM16 78l10-10 6 6-10 10zM68 26l10-10 6 6-10 10z',
  piece: 'M50 6a44 44 0 1 0 .1 0zM50 15a35 35 0 1 0 .1 0zM50 22a28 28 0 1 0 .1 0zM45 34h10v32H45z',
  vague: 'M2 60c16 0 18-30 44-34 20-2 34 10 34 24-8-10-24-10-26 2-1 8 6 14 14 14 10 0 18-4 30-4v32H2z',
  miroir: 'M50 4a30 34 0 0 1 8 66.500V96H42V70.500A30 34 0 0 1 50 4zM50 12a22 26 0 1 0 .1 0z',
  coeur: 'M50 92C20 68 6 52 6 33A22 22 0 0 1 50 25A22 22 0 0 1 94 33C94 52 80 68 50 92z',
  oeil: 'M2 50S20 20 50 20s48 30 48 30-18 30-48 30S2 50 2 50zM50 32a18 18 0 1 0 .1 0zM50 42a8 8 0 1 0 .1 0z',
  ville:
    'M6 94V44h22v50zM32 94V14h26v80zM62 94V34h16v60zM82 94V56h12v38zM38 24h5v7h-5zM47 24h5v7h-5zM38 40h5v7h-5zM47 40h5v7h-5zM38 56h5v7h-5zM12 54h4v6h-4zM20 54h4v6h-4zM67 44h6v6h-6zM67 60h6v6h-6z',
  route: 'M38 6h24l34 88H4zM47 14h6l1 14h-8zM46 38h8l1 18H45zM44 66h12l1 20H43z',
  brume: 'M28 58a18 18 0 0 1 2-36 24 24 0 0 1 45 4 16 16 0 0 1 1 32zM12 68h64v7H12zM26 82h62v7H26z',
  lune: 'M62 6a44 44 0 1 0 32 62A38 38 0 0 1 62 6z',
  plante: 'M46 96V58C20 58 10 42 10 22c22 0 36 10 40 28C52 28 66 12 90 8c2 26-12 42-36 46v42z',
  barriere: 'M8 44h12v50H8zM22 50L92 14l4 8L24 60z',
  vinyle: 'M50 4a46 46 0 1 0 .1 0zM50 28a22 22 0 1 0 .1 0zM50 34a16 16 0 1 0 .1 0zM50 46a4 4 0 1 0 .1 0z',
  vent: 'M50 46C30 40 30 8 50 8s14 26 4 38zM54 50c6-20 38-20 38 0s-26 14-38 4zM50 54c20 6 20 38 0 38S36 66 46 54zM46 50C40 70 8 70 8 50s26-14 38-4z',
};

/* ───────── petits outils de dessin ───────── */
export const canvas = (w, h) =>
  Object.assign(document.createElement('canvas'), { width: Math.round(w), height: Math.round(h) });
export const poly = (g, pts, fill) => {
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  g.fillStyle = fill;
  g.fill();
};
export const outline = (g, pts, color, w, join = 'miter') => {
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  g.lineJoin = join;
  g.lineWidth = w;
  g.strokeStyle = color;
  g.stroke();
};
export const linear = (g, y0, y1, ...stops) => {
  const l = g.createLinearGradient(0, y0, 0, y1);
  stops.forEach(([p, c]) => l.addColorStop(p, c));
  return l;
};
/** ombre du canvas : en pixels réels, d'où l'échelle s */
export const shadow = (g, s, blur, y, a) => {
  g.shadowColor = `rgba(12,10,8,${a})`;
  g.shadowBlur = blur * s;
  g.shadowOffsetY = y * s;
};

/* couches et objets déjà dessinés, par direction, graine et échelle ; les plus anciens sont oubliés */
export const cache = new Map();
export const LIMIT = 70;
export function cached(key, make) {
  let v = cache.get(key);
  if (!v) v = make();
  cache.delete(key);
  cache.set(key, v);
  if (cache.size > LIMIT) cache.delete(cache.keys().next().value);
  return v;
}
/** Oublie les images d'une échelle (les couches pleine définition de l'export pèsent lourd). */
export const freeScale = s => [...cache.keys()].forEach(k => k.endsWith('@' + s) && cache.delete(k));

/** Oublie une image et tout ce qui en a été tiré (« Ma photo » ne survit pas à la fenêtre). */
export const freePic = key => [...cache.keys()].forEach(k => k.includes(key) && cache.delete(k));

/** luminance perçue, de 0 à 1 */
const lum = h => rgb(h).reduce((t, v, i) => t + (v / 255) ** 2.2 * [0.2126, 0.7152, 0.0722][i], 0);
/** encre ou papier : celui des deux qui se lit le mieux sur la couleur `bg` */
export const on = bg => {
  const l = lum(bg) + 0.05;
  return (lum(C.paper) + 0.05) / l > l / (lum(C.ink) + 0.05) ? C.paper : C.ink;
};
export const font = fs => `400 ${fs}px Anton, Impact, sans-serif`;
